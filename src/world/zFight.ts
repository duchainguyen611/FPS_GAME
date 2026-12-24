import * as THREE from 'three';

/**
 * Chống nhấp nháy (z-fighting) ở hình bản đồ: hai mặt khác màu / khác vật liệu nằm trùng một mặt phẳng, cùng
 * hướng và chồng lên nhau (khung treo sát tường, đáy món đồ nằm sát mặt tủ…) thì card đồ họa không phân được mặt
 * nào trước → từng điểm ảnh đổi qua lại khi camera nhích. Mặt nhỏ hơn được đẩy ra theo pháp tuyến `lift` mét.
 * Tấm mỏng vẽ cả hai mặt (lá sen Huế: mặt trên sáng, mặt dưới tối cùng độ cao) cũng tranh nhau khi nhìn từ trên →
 * tách mỗi mặt `lift / 2` theo hướng của nó.
 * Người dùng 2026-12-09 (ảnh khung bạc nhấp nháy ở tiệm ĐỒ BẠC, Hà Nội).
 */
export const ZFIGHT = {
  /** Hai mặt cách nhau ít hơn chừng này (m) coi là trùng mặt phẳng. */
  planeTol: 0.002,
  /** Pháp tuyến lệch ít hơn chừng này (cos) coi là cùng hướng. */
  normalDot: 0.999,
  /** Chồng lên nhau ít hơn chừng này (m, theo mọi trục tách) coi là chỉ chạm mép → không nhấp nháy. */
  overlapTol: 0.003,
  /**
   * Đẩy mặt nhỏ ra bao nhiêu (m). Camera near = 0,05 m, chiều sâu 24 bit: sai số ≈ z² × 1,2e-6 → 6 mm sạch tới
   * ~70 m; xa hơn món nhỏ chỉ còn vài điểm ảnh.
   */
  lift: 0.006,
  /** Ô lưới (m) để tìm nhanh các tam giác cùng mặt phẳng gần nhau. */
  cell: 1,
};

interface Tri {
  mesh: number;
  /** Chỉ số tam giác trong hình (geometry) của mesh. */
  tri: number;
  /** Nhóm màu: vật liệu + màu đỉnh; hai tam giác cùng nhóm trùng nhau thì nhìn không ra. */
  look: string;
  n: THREE.Vector3;
  /** Khoảng cách mặt phẳng theo pháp tuyến đã quy về một chiều (để mặt trên / mặt dưới chung khóa). */
  d: number;
  /** Vật liệu vẽ cả hai mặt (side = DoubleSide). */
  double: boolean;
  /** Đẩy ra bao xa (m) nếu được chọn. */
  liftBy: number;
  /** Ba đỉnh chiếu xuống mặt phẳng tọa độ (bỏ trục pháp tuyến lớn nhất). */
  p: number[];
  area: number;
  /** Tâm tam giác (thế giới). */
  cx: number; cy: number; cz: number;
}

/** Có trục tách nào giữa hai tam giác 2D (chồng nhau < tol thì coi là tách)? */
function separated(a: number[], b: number[], tol: number): boolean {
  for (const t of [a, b]) {
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const ax = -(t[j * 2 + 1] - t[i * 2 + 1]), ay = t[j * 2] - t[i * 2];
      const len = Math.hypot(ax, ay);
      if (len < 1e-9) continue;
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < 3; k++) {
        const pa = (a[k * 2] * ax + a[k * 2 + 1] * ay) / len, pb = (b[k * 2] * ax + b[k * 2 + 1] * ay) / len;
        a0 = Math.min(a0, pa); a1 = Math.max(a1, pa); b0 = Math.min(b0, pb); b1 = Math.max(b1, pb);
      }
      if (Math.min(a1, b1) - Math.max(a0, b0) < tol) return true;
    }
  }
  return false;
}

const lookOf = (mt: THREE.Material, col: THREE.BufferAttribute | undefined, v: number) =>
  `${mt.uuid}|${col ? `${col.getX(v).toFixed(2)},${col.getY(v).toFixed(2)},${col.getZ(v).toFixed(2)}` : ''}`;

/**
 * Cỡ khối (đường chéo hộp bao, mét thế giới) mà mỗi tam giác thuộc về: khối = các tam giác nối nhau qua đỉnh chung
 * (đỉnh cùng tọa độ cũng tính là chung — hình gộp thường không dùng chung chỉ số đỉnh).
 */
function componentSizes(m: THREE.Mesh): Float32Array {
  const g = m.geometry, pos = g.getAttribute('position'), idx = g.index;
  const triCount = (idx ? idx.count : pos.count) / 3;
  // Gộp đỉnh trùng tọa độ
  const weld = new Int32Array(pos.count), byKey = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    const w = byKey.get(k);
    if (w === undefined) { byKey.set(k, i); weld[i] = i; } else weld[i] = w;
  }
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const vert = (t: number, k: number) => weld[idx ? idx.getX(t * 3 + k) : t * 3 + k];
  for (let t = 0; t < triCount; t++) {
    const a = find(vert(t, 0));
    for (let k = 1; k < 3; k++) { const b = find(vert(t, k)); if (a !== b) parent[b] = a; }
  }
  const boxes = new Map<number, THREE.Box3>(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const r = find(weld[i]);
    let b = boxes.get(r);
    if (!b) { b = new THREE.Box3(); boxes.set(r, b); }
    b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
  }
  const out = new Float32Array(triCount), size = new THREE.Vector3();
  for (let t = 0; t < triCount; t++) out[t] = boxes.get(find(vert(t, 0)))!.getSize(size).length();
  return out;
}

/**
 * Tìm các cặp mặt nhấp nháy dưới `root` (mesh hiện, không trong suốt, không nhân bản) và đẩy mặt nhỏ hơn ra.
 * `skip`: mesh bỏ qua (vết dán đã có polygonOffset…). `onLift`: báo tâm (thế giới) từng tam giác được đẩy — để
 * gỡ lỗi / chụp ảnh kiểm tra. Trả về số tam giác đã đẩy.
 */
export function fixZFighting(
  root: THREE.Object3D,
  skip: (m: THREE.Mesh) => boolean = () => false,
  onLift?: (center: THREE.Vector3, mesh: THREE.Mesh) => void,
): number {
  const it = fixZFightingSteps(root, skip, onLift);
  for (;;) { const r = it.next(); if (r.done) return r.value; }
}

/**
 * Như {@link fixZFighting} nhưng chia bước (generator): mỗi `yield` là chỗ dừng được để nhường luồng, chạy hết
 * thì trả số tam giác đã đẩy. Không được sửa hình dưới `root` giữa các bước.
 * @example const it = fixZFightingSteps(glb); while (!it.next().done) await nextFrame();
 */
export function* fixZFightingSteps(
  root: THREE.Object3D,
  skip: (m: THREE.Mesh) => boolean = () => false,
  onLift?: (center: THREE.Vector3, mesh: THREE.Mesh) => void,
): Generator<void, number, void> {
  const meshes: THREE.Mesh[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.visible || skip(m)) return;
    let p: THREE.Object3D | null = m, vis = true;
    while (p) { if (!p.visible) vis = false; p = p.parent; }
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (vis && !mats.some((mt) => mt.transparent || mt.polygonOffset)) meshes.push(m);
  });

  // Gom tam giác theo mặt phẳng: khóa = pháp tuyến làm tròn + khoảng cách làm tròn (xét thêm ô d kề bên)
  const planes = new Map<string, Tri[]>();
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const dStep = ZFIGHT.planeTol * 2;
  for (let mi = 0; mi < meshes.length; mi++) {
    yield;
    const m = meshes[mi];
    const g = m.geometry, pos = g.getAttribute('position'), col = g.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!pos) continue;
    const idx = g.index, count = (idx ? idx.count : pos.count) / 3;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const groupMat = (t: number) => {
      if (!Array.isArray(m.material)) return m.material;
      for (const gr of g.groups) if (t * 3 >= gr.start && t * 3 < gr.start + gr.count) return mats[gr.materialIndex ?? 0];
      return mats[0];
    };
    for (let t = 0; t < count; t++) {
      if ((t & 2047) === 2047) yield;
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      va.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld);
      vb.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld);
      vc.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
      e1.subVectors(vb, va); e2.subVectors(vc, va);
      const n = new THREE.Vector3().crossVectors(e1, e2);
      const area2 = n.length();
      if (area2 < 1e-6) continue; // tam giác suy biến (đã bị xóa / gộp)
      n.divideScalar(area2);
      const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      const drop = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
      // Quy pháp tuyến về một chiều (thành phần lớn nhất dương): mặt trên và mặt dưới của tấm mỏng chung khóa
      const sg = n.getComponent(drop) >= 0 ? 1 : -1;
      const d = sg * n.dot(va);
      const p: number[] = [];
      for (const v of [va, vb, vc]) { const c = v.toArray(); c.splice(drop, 1); p.push(c[0], c[1]); }
      const key = `${Math.round(sg * n.x * 50)},${Math.round(sg * n.y * 50)},${Math.round(sg * n.z * 50)},${Math.round(d / dStep)}`;
      const mt = groupMat(t);
      const tri: Tri = { mesh: mi, tri: t, look: lookOf(mt, col, i0), n, d, double: mt.side === THREE.DoubleSide, liftBy: 0, p, area: area2 / 2, cx: (va.x + vb.x + vc.x) / 3, cy: (va.y + vb.y + vc.y) / 3, cz: (va.z + vb.z + vc.z) / 3 };
      const list = planes.get(key);
      if (list) list.push(tri); else planes.set(key, [tri]);
    }
  }

  // Trong mỗi mặt phẳng (và mặt phẳng kề bên theo d): tìm cặp chồng nhau khác nhóm màu
  const pairs: [Tri, Tri][] = [];
  const lifted = new Map<number, Map<number, Tri>>();
  const lift = (t: Tri, by: number) => {
    if (onLift && !lifted.get(t.mesh)?.has(t.tri)) onLift(new THREE.Vector3(t.cx, t.cy, t.cz), meshes[t.mesh]);
    t.liftBy = Math.max(t.liftBy, by);
    const s = lifted.get(t.mesh) ?? new Map<number, Tri>();
    s.set(t.tri, t); lifted.set(t.mesh, s);
  };
  let np = 0;
  for (const [key, list] of planes) {
    if ((++np & 255) === 0) yield;
    const parts = key.split(','), dk = Number(parts[3]);
    const others = [list, planes.get(`${parts[0]},${parts[1]},${parts[2]},${dk + 1}`) ?? []];
    const all = others.flat();
    if (all.length < 2) continue;
    // Lưới 2D theo ô `cell`: chỉ so tam giác có hộp bao chung ô
    const grid = new Map<string, number[]>();
    all.forEach((t, i) => {
      const xs = [t.p[0], t.p[2], t.p[4]], ys = [t.p[1], t.p[3], t.p[5]];
      const x0 = Math.floor(Math.min(...xs) / ZFIGHT.cell), x1 = Math.floor(Math.max(...xs) / ZFIGHT.cell);
      const y0 = Math.floor(Math.min(...ys) / ZFIGHT.cell), y1 = Math.floor(Math.max(...ys) / ZFIGHT.cell);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return; // mặt rất lớn (đất): vẫn được xét qua tam giác nhỏ của ô
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const k = `${x},${y}`, c = grid.get(k);
        if (c) c.push(i); else grid.set(k, [i]);
      }
    });
    const seen = new Set<number>();
    for (const cellList of grid.values()) {
      for (let a = 0; a < cellList.length; a++) for (let b = a + 1; b < cellList.length; b++) {
        const ia = cellList[a], ib = cellList[b];
        if (ia >= list.length && ib >= list.length) continue; // cặp thuộc hẳn mặt phẳng kề: xét ở lượt của nó
        const pk = ia < ib ? ia * 1e7 + ib : ib * 1e7 + ia;
        if (seen.has(pk)) continue;
        seen.add(pk);
        const A = all[ia], B = all[ib];
        if (A.look === B.look || Math.abs(A.d - B.d) > ZFIGHT.planeTol) continue;
        const dot = A.n.dot(B.n);
        // Cùng hướng: luôn tranh nhau. Ngược hướng (mặt trên / mặt dưới của tấm mỏng như lá sen): chỉ tranh khi vẽ
        // cả hai mặt, không thì mặt quay lưng đã bị bỏ
        const opposite = dot < -ZFIGHT.normalDot;
        if (!(dot > ZFIGHT.normalDot || (opposite && (A.double || B.double)))) continue;
        if (separated(A.p, B.p, ZFIGHT.overlapTol)) continue;
        if (opposite) { lift(A, ZFIGHT.lift / 2); lift(B, ZFIGHT.lift / 2); } else pairs.push([A, B]);
      }
    }
  }

  // Đẩy vật nhỏ hơn (cả khối liền nhau, không phải tam giác nhỏ hơn: tường chia nhiều tam giác nhỏ mà đẩy ra thì
  // trồi lên che mất tấm trang trí to hơn tam giác của nó)
  const sizes = new Map<number, Float32Array>();
  const sizeOf = (t: Tri) => {
    let s = sizes.get(t.mesh);
    if (!s) { s = componentSizes(meshes[t.mesh]); sizes.set(t.mesh, s); }
    return s[t.tri];
  };
  yield;
  let np2 = 0;
  for (const [A, B] of pairs) {
    if ((++np2 & 63) === 0) yield;
    const sa = sizeOf(A), sb = sizeOf(B);
    lift(sa < sb - 1e-4 || (Math.abs(sa - sb) <= 1e-4 && A.area <= B.area) ? A : B, ZFIGHT.lift);
  }

  // Đẩy đỉnh của tam giác đã chọn ra theo pháp tuyến (tọa độ cục bộ của mesh)
  let total = 0;
  const inv = new THREE.Matrix4(), inv3 = new THREE.Matrix3(), off = new THREE.Vector3();
  for (const [mi, tris] of lifted) {
    yield;
    const m = meshes[mi];
    // Mặt trên / mặt dưới dùng chung đỉnh mà đẩy ngược chiều nhau thì triệt tiêu → tách đỉnh (chỉ số tam giác giữ nguyên)
    if (m.geometry.index && [...tris.values()].some((T) => T.liftBy !== ZFIGHT.lift)) m.geometry = m.geometry.toNonIndexed();
    const g = m.geometry, idx = g.index;
    let pos = g.getAttribute('position') as THREE.BufferAttribute;
    // Tọa độ nén thành số nguyên (KHR_mesh_quantization): dời vài mm sẽ bị làm tròn mất → đổi sang số thực
    if (!(pos.array instanceof Float32Array)) {
      const f = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { f[i * 3] = pos.getX(i); f[i * 3 + 1] = pos.getY(i); f[i * 3 + 2] = pos.getZ(i); }
      pos = new THREE.BufferAttribute(f, 3);
      g.setAttribute('position', pos);
    }
    inv.copy(m.matrixWorld).invert();
    inv3.setFromMatrix4(inv);
    const moved = new Set<number>();
    for (const [t, T] of tris) {
      // Độ dời thế giới → cục bộ (mesh có thể bị co giãn / nén tọa độ)
      const len = off.copy(T.n).multiplyScalar(T.liftBy).applyMatrix3(inv3);
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx.getX(t * 3 + k) : t * 3 + k;
        if (moved.has(vi)) continue;
        moved.add(vi);
        pos.setXYZ(vi, pos.getX(vi) + len.x, pos.getY(vi) + len.y, pos.getZ(vi) + len.z);
      }
      total++;
    }
    pos.needsUpdate = true;
    g.computeBoundingSphere();
    g.computeBoundingBox();
  }
  return total;
}
