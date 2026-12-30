import * as THREE from 'three';

/**
 * Sửa nhẹ hình nhân vật ghép từ khối hộp, chạy một lần lúc nạp (assets.ts, buildRoster). Không sửa file .glb.
 *
 * 1. {@link roundEdges}: khủng bố ghép từ hộp góc nhọn → vát cạnh nhẹ đúng như đặc nhiệm, dáng khớp đặc nhiệm không giáp ({@link FIT})
 *    (người dùng 2026-12-29: "bo ít thôi giống đặc nhiệm", "cả thân nữa, nhìn sao cho dáng 2 bên bằng nhau").
 * 2. {@link tuckWaist}: khối bụng chuyển dần từ xương Hips (thắt lưng) sang xương Chest, nên vặn người thì bụng không đâm thủng lưng
 *    áo giáp / lưng áo.
 * 3. {@link backStraps}: quai áo giáp đặc nhiệm có mảnh nối phía trước mà thiếu phía sau → thêm bản đối xứng ở lưng.
 */

/**
 * Độ vát cạnh, đo từ mẫu đặc nhiệm (police_dn_1_v15): `r` (m) cho khối thường, khối mỏng lấy `thin` phần cạnh ngắn nhất;
 * `lean`: pháp tuyến ở mép mặt phẳng nghiêng về phía cạnh (đặc nhiệm: 0,88 / 0,34 / 0,34) cho ánh sáng chuyển mềm.
 * Khối mỏng hơn `skip` (m: mày, mắt, miệng, sọc áo) giữ nguyên.
 */
export const EDGE = { r: 0.012, thin: 0.3, lean: 0.39, skip: 0.0115 };
/**
 * Dáng khớp đặc nhiệm khi KHÔNG tính áo giáp (người dùng 2026-12-29: "bên đặc nhiệm mặc giáp nên to hơn tí, bạn trừ phần giáp đi chứ").
 * Số đo ở tư thế gắn, m; nửa bề ngang x, nửa bề dày z.
 * - `chest`: thân áo gốc `from` to hơn cả áo giáp đặc nhiệm (0,181 × 0,113) → thu về `to` (áo giáp trừ lớp giáp dày khoảng 1,5–2 cm);
 *   túi, khuy, sọc trên ngực lùi vào cùng. Vai và bụng hai phe vốn đã bằng nhau nên giữ nguyên.
 * - `tall`: chiều cao [dưới, trên] của khối tay, đùi, hông cao hơn `min` — bản gốc ngắn hơn nên gập tay chân là hở khớp.
 * - `belt`: thắt lưng và đồ đeo ở hông nâng lên cho ngang thắt lưng đặc nhiệm.
 * - `hem`: cạp áo riêng (khối Hips rộng hơn `wide`, cao hơn `tall`, đáy trên `from`) bỏ đi, vì khối bụng sau tuckWaist đã bám thắt
 *   lưng, còn cạp cũ xoay theo hông nên lòi góc ra ngoài bụng.
 * - `seam`: đáy thân áo; sọc dài từ ngực xuống bụng (áo thể thao) tách làm hai ở đây, nửa dưới bám bụng.
 */
export const FIT = {
  chest: { from: { x: 0.185, z: 0.105 }, to: { x: 0.166, z: 0.096 }, shoulder: 0.1 },
  min: { UpperArm: 0.25, LowerArm: 0.25, UpperLeg: 0.25, Hips: 0.15 } as Record<string, number>,
  tall: { UpperArm: [1.16, 1.52], LowerArm: [0.9, 1.2], UpperLeg: [0.47, 1.04], Hips: [0.877, 1.08] } as Record<string, [number, number]>,
  belt: 0.04,
  seam: 1.249,
  hem: { wide: 0.25, tall: 0.1, from: 1 },
};

/** Thu một toạ độ: trong thân áo thì co đều, ngoài mặt áo (túi, khuy) thì lùi vào đúng bằng mặt áo. */
const pull = (v: number, from: number, to: number) => (Math.abs(v) <= from ? (v * to) / from : v - Math.sign(v) * (from - to));
/** Chỉnh dáng một khối theo {@link FIT}: 'drop' = bỏ khối, null = giữ nguyên, còn lại là hàm sửa từng điểm. */
function fitBlock(bone: string, box: THREE.Box3, size: THREE.Vector3): 'drop' | null | ((p: THREE.Vector3) => void) {
  const part = bone.replace(/_[LR]$/, ''), C = FIT.chest, H = FIT.hem;
  if (part === 'Chest') {
    if (box.min.x > C.shoulder || box.max.x < -C.shoulder) return null;   // khối vai
    return (p) => { p.x = pull(p.x, C.from.x, C.to.x); p.z = pull(p.z, C.from.z, C.to.z); };
  }
  if (part === 'Hips' && size.x > H.wide && size.y > H.tall && box.min.y > H.from) return 'drop';
  const y = FIT.tall[part];
  if (y && size.y > FIT.min[part]) { const lo = box.min.y; return (p) => { p.y = y[0] + ((p.y - lo) / size.y) * (y[1] - y[0]); }; }
  return part === 'Hips' ? (p) => { p.y += FIT.belt; } : null;
}

/** Một thuộc tính đỉnh đang ghi ra. */
interface Out { src: THREE.BufferAttribute | THREE.InterleavedBufferAttribute; size: number; data: number[] }
const V = () => new THREE.Vector3();

/** Hộp 24 đỉnh: 8 góc theo trục (bit 0 = x, 1 = y, 2 = z), và ở mỗi mặt đỉnh nào nằm ở góc nào. */
interface Hexa { corners: THREE.Vector3[]; /** faces[trục * 2 + phía] : góc → chỉ số đỉnh */ faces: Map<number, number>[] }

/** Nhận ra hộp từ các tam giác `tris` (chỉ số đỉnh); null nếu không phải hộp 6 mặt. */
function readHexa(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, tris: number[], idOf: number[]): Hexa | null {
  if (tris.length !== 36) return null;
  // 6 mặt = 6 nhóm 4 đỉnh nối nhau bằng chỉ số
  const quads: number[][] = [];
  for (let t = 0; t < 36; t += 3) {
    const tri = [tris[t], tris[t + 1], tris[t + 2]], q = quads.find((x) => tri.filter((v) => x.includes(v)).length >= 2);
    if (q) { for (const v of tri) if (!q.includes(v)) q.push(v); } else quads.push(tri);
  }
  if (quads.length !== 6 || quads.some((q) => q.length !== 4)) return null;
  const at = new Map<number, THREE.Vector3>();
  for (const q of quads) for (const v of q) if (!at.has(idOf[v])) at.set(idOf[v], V().fromBufferAttribute(pos, v));
  if (at.size !== 8) return null;
  // Hai góc kề nhau khi cùng nằm trên đúng 2 mặt
  const ids = [...at.keys()], on = (id: number) => quads.filter((q) => q.some((v) => idOf[v] === id));
  const near = (a: number) => ids.filter((b) => b !== a && on(a).filter((q) => q.some((v) => idOf[v] === b)).length === 2);
  const sum = (id: number) => { const p = at.get(id)!; return p.x + p.y + p.z; };
  const p0 = ids.reduce((a, b) => (sum(b) < sum(a) ? b : a));
  const next = near(p0);
  if (next.length !== 3) return null;
  const c: number[] = new Array(8).fill(-1);
  c[0] = p0;
  const rest = [...next];
  for (const [axis, bit] of [['y', 2], ['x', 1], ['z', 4]] as const) {
    const o = at.get(p0)!;
    rest.sort((a, b) => Math.abs(at.get(b)![axis] - o[axis]) / at.get(b)!.distanceTo(o) - Math.abs(at.get(a)![axis] - o[axis]) / at.get(a)!.distanceTo(o));
    c[bit] = rest.shift()!;
  }
  const common = (a: number, b: number) => near(a).find((x) => x !== p0 && near(b).includes(x)) ?? -1;
  c[3] = common(c[1], c[2]); c[5] = common(c[1], c[4]); c[6] = common(c[2], c[4]);
  c[7] = ids.find((x) => !c.includes(x)) ?? -1;
  if (c.includes(-1) || new Set(c).size !== 8) return null;
  const faces: Map<number, number>[] = [];
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
    const want = c.map((_, i) => i).filter((i) => ((i >> a) & 1) === s);
    const q = quads.find((x) => want.every((i) => x.some((v) => idOf[v] === c[i])));
    if (!q) return null;
    faces.push(new Map(want.map((i) => [i, q.find((v) => idOf[v] === c[i])!])));
  }
  return { corners: c.map((id) => at.get(id)!.clone()), faces };
}

/** Ghi hộp vát cạnh vào `outs` / `index`: mỗi mặt 3 × 3 ô, vòng ngoài là nửa phần vát. */
function emitRound(h: Hexa, outs: Record<string, Out>, index: number[]) {
  const c = h.corners, bit = (i: number, a: number) => (i >> a) & 1;
  const len = [0, 1, 2].map((a) => { let s = 0; for (let i = 0; i < 8; i++) if (!bit(i, a)) s += c[i].distanceTo(c[i | (1 << a)]) / 4; return s; });
  const r = Math.min(EDGE.r, Math.min(...len) * EDGE.thin);
  /** Điểm trong hộp theo toạ độ 0..1 của ba trục. */
  const tri = (p: number[]) => { const o = V(); for (let i = 0; i < 8; i++) o.addScaledVector(c[i], [0, 1, 2].reduce((w, a) => w * (bit(i, a) ? p[a] : 1 - p[a]), 1)); return o; };
  const centre = tri([0.5, 0.5, 0.5]);
  const flat = [0, 1, 2].flatMap((a) => [0, 1].map((s) => {
    const u = (a + 1) % 3, v = (a + 2) % 3, at = (x: number, y: number) => { const p = [0, 0, 0]; p[a] = s; p[u] = x; p[v] = y; return tri(p); };
    const n = at(1, 0.5).sub(at(0, 0.5)).cross(at(0.5, 1).sub(at(0.5, 0))).normalize();
    return n.dot(at(0.5, 0.5).sub(centre)) < 0 ? n.negate() : n;
  }));
  /** 4 mốc trên một cạnh: giữa phần vát, mép mặt phẳng, mép mặt phẳng, giữa phần vát. */
  const marks = [{ side: 0, edge: true }, { side: 0, edge: false }, { side: 1, edge: false }, { side: 1, edge: true }];
  const n = V(), a1 = V(), a2 = V();
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) {
    const u = (a + 1) % 3, v = (a + 2) % 3, face = h.faces[a * 2 + s], first = outs.position.data.length / 3, pts: THREE.Vector3[] = [];
    for (const mu of marks) for (const mv of marks) {
      // Cầu nhỏ bán kính r đặt ở góc trong: hướng (mặt này, cạnh u, cạnh v)
      const d = [0, 0, 0], p = [0, 0, 0], k = 1 / Math.sqrt(1 + +mu.edge + +mv.edge);
      d[a] = k; d[u] = mu.edge ? k : 0; d[v] = mv.edge ? k : 0;
      const side = [0, 0, 0]; side[a] = s; side[u] = mu.side; side[v] = mv.side;
      for (let x = 0; x < 3; x++) { const inner = (r * (1 - d[x])) / len[x]; p[x] = side[x] ? 1 - inner : inner; }
      const at = tri(p);
      pts.push(at);
      n.copy(flat[a * 2 + s]).addScaledVector(flat[u * 2 + mu.side], mu.edge ? 1 : EDGE.lean).addScaledVector(flat[v * 2 + mv.side], mv.edge ? 1 : EDGE.lean).normalize();
      // Màu, toạ độ ảnh: nội suy từ 4 góc của mặt gốc; xương: khối gắn cứng nên lấy của một góc
      const w = (i: number) => (bit(i, u) ? p[u] : 1 - p[u]) * (bit(i, v) ? p[v] : 1 - p[v]);
      for (const [name, o] of Object.entries(outs)) {
        if (name === 'position') o.data.push(at.x, at.y, at.z);
        else if (name === 'normal') o.data.push(n.x, n.y, n.z);
        else if (name === 'skinIndex' || name === 'skinWeight') { const src = [...face.values()][0]; for (let j = 0; j < o.size; j++) o.data.push(o.src.getComponent(src, j)); }
        else for (let j = 0; j < o.size; j++) { let x = 0; for (const [i, src] of face) x += w(i) * o.src.getComponent(src, j); o.data.push(x); }
      }
    }
    // Chiều quay của mặt: theo ô giữa, so với pháp tuyến phẳng
    const flip = a1.subVectors(pts[9], pts[5]).cross(a2.subVectors(pts[6], pts[5])).dot(flat[a * 2 + s]) < 0;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const q = first + i * 4 + j, t = q + 4;
      if (flip) index.push(q, q + 1, t, t, q + 1, t + 1); else index.push(q, t, q + 1, t, t + 1, q + 1);
    }
  }
}

/** Gộp đỉnh trùng vị trí và tìm các khối rời: trả về nhóm tam giác theo khối. */
function blocksOf(g: THREE.BufferGeometry): { idOf: number[]; blocks: number[][] } {
  const pos = g.getAttribute('position'), key = new Map<string, number>(), idOf: number[] = [], parent: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 2e4)},${Math.round(pos.getY(i) * 2e4)},${Math.round(pos.getZ(i) * 2e4)}`;
    let id = key.get(k);
    if (id === undefined) { id = parent.length; key.set(k, id); parent.push(id); }
    idOf.push(id);
  }
  const find = (x: number) => { while (parent[x] !== x) x = parent[x] = parent[parent[x]]; return x; };
  const ix = g.index ? Array.from(g.index.array) : idOf.map((_, i) => i);
  for (let t = 0; t < ix.length; t += 3) for (const j of [1, 2]) parent[find(idOf[ix[t + j]])] = find(idOf[ix[t]]);
  const by = new Map<number, number[]>();
  for (let t = 0; t < ix.length; t += 3) {
    const r = find(idOf[ix[t]]);
    let b = by.get(r);
    if (!b) by.set(r, b = []);
    b.push(ix[t], ix[t + 1], ix[t + 2]);
  }
  return { idOf, blocks: [...by.values()] };
}

/** Tên xương nặng nhất của đỉnh `i`. */
function boneOf(m: THREE.SkinnedMesh, i: number): string {
  const J = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight');
  let b = 0;
  for (let j = 1; j < 4; j++) if (W.getComponent(i, j) > W.getComponent(i, b)) b = j;
  return m.skeleton.bones[J.getComponent(i, b)]?.name ?? '';
}

function skinnedOf(root: THREE.Object3D): THREE.SkinnedMesh[] {
  const l: THREE.SkinnedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) l.push(o as THREE.SkinnedMesh); });
  return l;
}

/** Vát cạnh các khối hộp của `root` và chỉnh dáng theo {@link FIT} (thay hình khối của lưới, không đụng hình khối cũ). Trả về số khối đã vát. */
export function roundEdges(root: THREE.Object3D): number {
  let done = 0;
  const box = new THREE.Box3(), size = V(), p = V();
  for (const m of skinnedOf(root)) {
    const g = m.geometry, pos = g.getAttribute('position').clone() as THREE.BufferAttribute;   // chỉnh dáng trên bản sao, lưới gốc giữ nguyên
    if (!g.getAttribute('normal') || !g.getAttribute('skinIndex')) continue;
    const { idOf, blocks } = blocksOf(g), outs: Record<string, Out> = {}, index: number[] = [];
    for (const [name, a] of Object.entries(g.attributes)) outs[name] = { src: name === 'position' ? pos : (a as THREE.BufferAttribute), size: a.itemSize, data: [] };
    let hit = 0;   // có gì thay đổi thì mới thay lưới
    for (const b of blocks) {
      let h: Hexa | null = null;
      const bone = boneOf(m, b[0]);
      if (!bone.startsWith('Hand')) {
        box.makeEmpty();
        for (const i of b) box.expandByPoint(p.fromBufferAttribute(pos, i));
        box.getSize(size);
        const fit = fitBlock(bone, box, size);
        if (fit === 'drop') { hit++; continue; }
        if (fit) for (const i of new Set(b)) { fit(p.fromBufferAttribute(pos, i)); pos.setXYZ(i, p.x, p.y, p.z); hit++; }
        if (Math.min(size.x, size.y, size.z) > EDGE.skip) h = readHexa(pos, b, idOf);
      }
      if (h) { emitRound(h, outs, index); hit++; done++; }
      else if (bone === 'Chest' && box.min.y < FIT.seam - 0.05 && box.max.y > FIT.seam + 0.05) {
        const verts = [...new Set(b)], ys = verts.map((i) => pos.getY(i));
        for (const cut of [Math.min, Math.max]) { verts.forEach((i, k) => pos.setY(i, cut(ys[k], FIT.seam))); copy(b, outs, index); }
        hit++;
      } else copy(b, outs, index);
    }
    if (!hit) continue;
    // Lớp vật liệu (assets.ts, LAYER) đẩy độ sâu theo độ nghiêng: mép khối nằm trong (đầu đùi, đáy ống chân) gần như đứng cạnh trước mắt
    // bị kéo xuyên ra ngoài quần thành vệt mảnh sáng. Chỉ giữ phần đẩy cố định, đủ để xếp thứ tự các mặt trùng nhau.
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.polygonOffsetFactor = 0;
    const ng = new THREE.BufferGeometry();
    for (const [name, o] of Object.entries(outs)) ng.setAttribute(name, new THREE.BufferAttribute(name === 'skinIndex' ? new Uint16Array(o.data) : new Float32Array(o.data), o.size));
    ng.setIndex(index);
    ng.name = g.name;
    m.geometry = ng;
  }
  return done;
}

/** Chép nguyên một khối. */
function copy(tris: number[], outs: Record<string, Out>, index: number[]) {
  const to = new Map<number, number>();
  for (const v of tris) {
    let k = to.get(v);
    if (k === undefined) {
      to.set(v, k = outs.position.data.length / 3);
      for (const o of Object.values(outs)) for (let j = 0; j < o.size; j++) o.data.push(o.src.getComponent(v, j));
    }
    index.push(k);
  }
}

/** Phần trên khối bụng thu vào `shrink` lần để nằm gọn trong áo ; `minWidth` (m): khối bụng là khối Spine rộng hơn mức này. */
export const WAIST = { shrink: 0.93, minWidth: 0.25 };

/**
 * Khối bụng gắn cứng vào Spine, áo giáp / thân áo gắn vào Chest, cạp áo gắn vào Hips: vặn người là góc các khối lòi ra ngoài nhau.
 * Trọng số chuyển dần Hips → Chest theo độ cao của khối bụng (đáy 0, đỉnh 1); túi trên bụng, cạp áo đi cùng một quy luật.
 * `below`: mảnh gắn xương Chest nhưng nằm dưới độ cao này (nắp túi, sọc áo trên bụng) cũng bám bụng.
 */
export function tuckWaist(root: THREE.Object3D, below = 0) {
  const meshes = skinnedOf(root), p = V();
  let lo = Infinity, hi = -Infinity;
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position'), box = new THREE.Box3();
    const was = m.geometry.userData.waist as [number, number] | undefined;   // hình khối dùng chung giữa hai mẫu: đã xử lý rồi
    if (was) { lo = Math.min(lo, was[0]); hi = Math.max(hi, was[1]); continue; }
    for (let i = 0; i < pos.count; i++) if (boneOf(m, i) === 'Spine') box.expandByPoint(p.fromBufferAttribute(pos, i));
    if (!box.isEmpty() && box.max.x - box.min.x > WAIST.minWidth) { lo = Math.min(lo, box.min.y); hi = Math.max(hi, box.max.y); }
  }
  if (!(hi > lo)) return;
  for (const m of meshes) {
    const g = m.geometry, chest = m.skeleton.bones.findIndex((b) => b.name === 'Chest'), hips = m.skeleton.bones.findIndex((b) => b.name === 'Hips');
    if (g.userData.waist || chest < 0 || hips < 0) continue;
    const pos = g.getAttribute('position'), J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), hit: number[] = [];
    for (let i = 0; i < pos.count; i++) { const b = boneOf(m, i); if (b === 'Spine' || (b === 'Hips' && pos.getY(i) > lo) || (b === 'Chest' && pos.getY(i) <= below)) hit.push(i); }
    if (hit.length) g.userData.waist = [lo, hi];
    for (const i of hit) {
      const t = THREE.MathUtils.clamp((pos.getY(i) - lo) / (hi - lo), 0, 1), s = 1 - (1 - WAIST.shrink) * t;
      J.setXYZW(i, hips, chest, 0, 0);
      W.setXYZW(i, 1 - t, t, 0, 0);
      pos.setX(i, pos.getX(i) * s);
      pos.setZ(i, pos.getZ(i) * s);
    }
    if (hit.length) { J.needsUpdate = W.needsUpdate = pos.needsUpdate = true; }
  }
}

/** Mảnh nối quai phía trước ngực áo giáp (tư thế gắn, m) và mặt đối xứng để ra sau lưng. */
const STRAP = { x: [0.08, 0.13], y: [1.42, 1.53], z: [0.085, 0.13], mirror: 0.01 };

/** Thêm mảnh nối quai áo giáp ở lưng (bản đối xứng của mảnh trước). Trả về số tam giác thêm. */
export function backStraps(root: THREE.Object3D): number {
  let added = 0;
  const p = V();
  for (const m of skinnedOf(root)) {
    const g = m.geometry, mats = Array.isArray(m.material) ? m.material : [m.material];
    if (g.userData.straps || !g.index || !mats.some((x) => x.name === 'gear')) continue;
    g.userData.straps = true;
    const pos = g.getAttribute('position'), { blocks } = blocksOf(g);
    const inside = (i: number) => { p.fromBufferAttribute(pos, i); const x = Math.abs(p.x); return x > STRAP.x[0] && x < STRAP.x[1] && p.y > STRAP.y[0] && p.y < STRAP.y[1] && p.z > STRAP.z[0] && p.z < STRAP.z[1]; };
    const pick = blocks.filter((b) => b.every(inside)).flat();
    if (!pick.length) continue;
    const map = new Map<number, number>(), from: number[] = [];
    const extra = pick.map((i) => { let k = map.get(i); if (k === undefined) { k = pos.count + from.length; map.set(i, k); from.push(i); } return k; });
    for (let t = 0; t < extra.length; t += 3) [extra[t + 1], extra[t + 2]] = [extra[t + 2], extra[t + 1]];
    for (const [name, a] of Object.entries(g.attributes)) {
      const n = a.count + from.length, S = a.itemSize, isIndex = name === 'skinIndex', arr = isIndex ? new Uint16Array(n * S) : new Float32Array(n * S);
      const put = (to: number, i: number, flip: boolean) => { for (let j = 0; j < S; j++) { let x = a.getComponent(i, j); if (flip && j === 2) x = name === 'position' ? STRAP.mirror - x : name === 'normal' ? -x : x; arr[to * S + j] = x; } };
      for (let i = 0; i < a.count; i++) put(i, i, false);
      from.forEach((i, k) => put(a.count + k, i, true));
      g.setAttribute(name, new THREE.BufferAttribute(arr, S));
    }
    g.setIndex([...Array.from(g.index.array), ...extra]);
    added += extra.length / 3;
  }
  return added;
}
