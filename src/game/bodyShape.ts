import * as THREE from 'three';

/**
 * Hình khối của từng khúc thân, đo từ chính đỉnh lưới của mô hình (không ước lượng): mỗi xương giữ các đỉnh nhô ra xa nhất theo
 * 26 hướng. Nhờ vậy biết đầu gối có miếng đệm dày bao nhiêu, ba lô, giáp nhô tới đâu, để người quỳ và xác nằm vừa chạm đất
 * chứ không lún. Tính một lần cho mỗi hình khối rồi nhớ lại; mỗi lần dùng chỉ còn vài trăm điểm.
 */
export interface BodyPart { bone: THREE.Object3D; points: THREE.Vector3[] }

const DIRS: THREE.Vector3[] = [];
for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());

/** Đỉnh xa nhất theo 26 hướng của một đám điểm (bỏ điểm trùng). */
export function support(points: THREE.Vector3[]): THREE.Vector3[] {
  const out = new Set<THREE.Vector3>();
  for (const d of DIRS) {
    let best: THREE.Vector3 | null = null, far = -Infinity;
    for (const p of points) { const s = p.dot(d); if (s > far + 1e-6) { far = s; best = p; } }
    if (best) out.add(best);
  }
  return [...out];
}

/** Đốt dọc khúc thân và hướng quanh trục để rải điểm mặt bên. */
const RINGS = 7, AROUND = 8;
/**
 * Thêm điểm ở mặt bên của khúc thân dài (mô hình hình hộp chỉ có đỉnh ở hai đầu: vật đè vào giữa đùi sẽ lọt giữa các đỉnh):
 * nối đỉnh xa nhất của nửa đầu này với nửa đầu kia theo 8 hướng quanh trục dài rồi chia đều, thêm đường giữa mỗi mặt.
 */
export function withSides(points: THREE.Vector3[]): THREE.Vector3[] {
  const box = new THREE.Box3().setFromPoints(points), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
  if (size[ax] < 0.12) return points;
  const [u, v] = (['x', 'y', 'z'] as const).filter((a) => a !== ax), out = [...points], lines: [THREE.Vector3, THREE.Vector3][] = [];
  for (let k = 0; k < AROUND; k++) {
    const cu = Math.cos(k * Math.PI * 2 / AROUND), cv = Math.sin(k * Math.PI * 2 / AROUND), ends: (THREE.Vector3 | null)[] = [null, null], far = [-Infinity, -Infinity];
    for (const p of points) { const e = p[ax] > mid[ax] ? 1 : 0, s = p[u] * cu + p[v] * cv + (e ? p[ax] : -p[ax]) * 0.2; if (s > far[e]) { far[e] = s; ends[e] = p; } }
    const last = lines[lines.length - 1];
    if (ends[0] && ends[1] && !(last && last[0] === ends[0] && last[1] === ends[1])) lines.push([ends[0], ends[1]]);
  }
  const at = (a: THREE.Vector3, b: THREE.Vector3, from: number) => { for (let r = from; r < RINGS - from; r++) out.push(new THREE.Vector3().lerpVectors(a, b, r / (RINGS - 1))); };
  lines.forEach(([a, b], k) => {
    at(a, b, 1);
    const [c, d] = lines[(k + 1) % lines.length];   // giữa mặt bên, kể cả hai đầu
    if (c !== a || d !== b) at(new THREE.Vector3().addVectors(a, c).multiplyScalar(0.5), new THREE.Vector3().addVectors(b, d).multiplyScalar(0.5), 0);
  });
  return out;
}

const skinCache = new WeakMap<THREE.BufferGeometry, Map<number, THREE.Vector3[]>>(), rigidCache = new WeakMap<THREE.BufferGeometry, THREE.Vector3[]>();
/** Đỉnh nhô xa nhất của từng xương (hệ của xương đó) trong một lưới có xương; đỉnh thuộc xương kéo nó mạnh nhất. */
function skinParts(m: THREE.SkinnedMesh): Map<number, THREE.Vector3[]> {
  let c = skinCache.get(m.geometry);
  if (c) return c;
  const P = m.geometry.getAttribute('position'), J = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight');
  const all = new Map<number, THREE.Vector3[]>(), to = new Map<number, THREE.Matrix4>();
  for (let i = 0; i < P.count; i++) {
    let j = 0, w = -1;
    for (let k = 0; k < 4; k++) { const v = W.getComponent(i, k); if (v > w) { w = v; j = J.getComponent(i, k); } }
    let t = to.get(j); if (!t) to.set(j, t = new THREE.Matrix4().multiplyMatrices(m.skeleton.boneInverses[j], m.bindMatrix));
    let a = all.get(j); if (!a) all.set(j, a = []);
    a.push(new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(t));
  }
  c = new Map([...all].map(([j, pts]) => [j, support(pts)]));
  skinCache.set(m.geometry, c);
  return c;
}
function rigidPoints(g: THREE.BufferGeometry): THREE.Vector3[] {
  let c = rigidCache.get(g);
  if (!c) {
    const P = g.getAttribute('position'), pts: THREE.Vector3[] = [];
    for (let i = 0; i < P.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(P, i));
    rigidCache.set(g, c = support(pts));
  }
  return c;
}

/**
 * Các khúc thân đang hiện của một nhân vật (`body`: gốc mô hình có bộ xương): lưới có xương và bàn tay 5 ngón gắn cứng.
 * Bỏ vỏ viền đỏ, mức vẽ xa, đồ đang ẩn. `skip`: xương không tính (khối tay cũ đã dồn về một điểm).
 */
export function bodyParts(body: THREE.Object3D, skip: (bone: string) => boolean = () => false): BodyPart[] {
  const parts = new Map<THREE.Object3D, THREE.Vector3[]>();
  const add = (bone: THREE.Object3D, pts: THREE.Vector3[]) => { const a = parts.get(bone); if (a) a.push(...pts); else parts.set(bone, [...pts]); };
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const m = o as THREE.SkinnedMesh, mat = m.isMesh ? (Array.isArray(m.material) ? m.material[0] : m.material) : null;
    if (mat && mat.side !== THREE.BackSide) {
      if (m.isSkinnedMesh) { for (const [j, pts] of skinParts(m)) { const b = m.skeleton.bones[j]; if (b && !skip(b.name)) add(b, pts); } }
      else add(o, rigidPoints(m.geometry));
    }
    const kids = (o as THREE.LOD).isLOD ? [(o as THREE.LOD).levels[0].object] : o.children;
    for (const k of kids) walk(k);
  };
  walk(body);
  return [...parts].map(([bone, pts]) => ({ bone, points: withSides(pts.length > 26 ? support(pts) : pts) }));
}
