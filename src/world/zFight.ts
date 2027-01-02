import * as THREE from 'three';

/**
 * Chống nhấp nháy (z-fighting) ở hình bản đồ: hai mặt khác màu / khác vật liệu nằm trùng một mặt phẳng, cùng
 * hướng và chồng lên nhau (khung treo sát tường, đáy món đồ nằm sát mặt tủ…) thì card đồ họa không phân được mặt
 * nào trước → từng điểm ảnh đổi qua lại khi camera nhích. Mặt nhỏ hơn được đẩy ra theo pháp tuyến `lift` mét.
 * Tấm mỏng vẽ cả hai mặt (lá sen Huế: mặt trên sáng, mặt dưới tối cùng độ cao) cũng tranh nhau khi nhìn từ trên →
 * tách mỗi mặt `lift / 2` theo hướng của nó. Khối kê trên nền lát từng ô thì chỉ dời đáy khối: nhấc riêng một ô nền là hở khe quanh ô,
 * nhìn xuống thành vạch sáng (người dùng 2027-01-02, chân khối che Phố Biển).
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

/** Số mặt phẳng song song tối đa theo một hướng trong khóa tìm kiếm (mỗi mặt cách 2 × planeTol → đủ cho bản đồ rộng 16 km). */
const PLANES = 4e6;

/** Hộp bao của tam giác trong mặt phẳng của nó. */
const boxOf = ({ p }: Tri) => [Math.min(p[0], p[2], p[4]), Math.max(p[0], p[2], p[4]), Math.min(p[1], p[3], p[5]), Math.max(p[1], p[3], p[5])] as const;

interface Tri {
  mesh: number;
  /** Chỉ số tam giác trong hình (geometry) của mesh. */
  tri: number;
  /** Nhóm màu: vật liệu + màu đỉnh; hai tam giác cùng nhóm trùng nhau thì nhìn không ra. */
  look: string;
  n: THREE.Vector3;
  /**
   * Lớp ưu tiên vẽ (polygonOffset, 0 = không có; số nhỏ hơn nằm trước). Khác lớp mà trùng mặt phẳng thì lớp trước được nhấc ra thật: nhìn
   * chéo từ xa, tọa độ làm tròn của hai hình lệch nhau nhiều hơn phần polygonOffset bù (biển quán trên bảng gỗ vẫn nháy, 2027-01-02).
   */
  layer: number;
  /** Khoảng cách mặt phẳng theo pháp tuyến đã quy về một chiều (để mặt trên / mặt dưới chung khóa). */
  d: number;
  /** Khóa mặt phẳng trong bảng tra, và chiều của pháp tuyến so với chiều tăng của `d`. */
  plane: number; sg: number;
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

/** Nhóm màu của một đỉnh. Tam giác kề nhau hầu hết cùng vật liệu, cùng màu: nhớ kết quả vừa tính, khỏi ghép lại chuỗi cho từng tam giác. */
function lookReader() {
  let mat: THREE.Material | null = null, r = 0, g = 0, b = 0, had = false, look = '';
  return (mt: THREE.Material, col: THREE.BufferAttribute | undefined, v: number) => {
    const x = col ? col.getX(v) : 0, y = col ? col.getY(v) : 0, z = col ? col.getZ(v) : 0;
    if (mt === mat && !!col === had && x === r && y === g && z === b) return look;
    mat = mt; r = x; g = y; b = z; had = !!col;
    return look = `${mt.uuid}|${col ? `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}` : ''}`;
  };
}

/**
 * Cỡ khối (đường chéo hộp bao, mét thế giới) mà mỗi tam giác thuộc về: khối = các tam giác nối nhau qua đỉnh chung
 * (đỉnh cùng tọa độ cũng tính là chung — hình gộp thường không dùng chung chỉ số đỉnh). Hình gộp của cả bản đồ có hàng trăm
 * nghìn đỉnh nên cũng chia bước.
 */
function* componentSizes(m: THREE.Mesh): Generator<void, Float32Array, void> {
  const g = m.geometry, pos = g.getAttribute('position'), idx = g.index;
  const triCount = (idx ? idx.count : pos.count) / 3;
  // Gộp đỉnh trùng tọa độ
  // Đỉnh nào trùng tọa độ (làm tròn 0,1 mm) thì trỏ về đỉnh đầu tiên: bảng băm số, ghép chuỗi làm khóa thì chậm gấp nhiều lần
  const weld = new Int32Array(pos.count), at = new Float64Array(pos.count * 3);
  let bits = 4;
  while ((1 << bits) < pos.count * 2) bits++;
  const mask = (1 << bits) - 1, slots = new Int32Array(1 << bits);   // chỉ số đỉnh + 1; 0 = trống
  for (let i = 0; i < pos.count; i++) {
    if ((i & 8191) === 8191) yield;
    const x = Math.round(pos.getX(i) * 1e4), y = Math.round(pos.getY(i) * 1e4), z = Math.round(pos.getZ(i) * 1e4);
    at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z;
    let h = Math.imul(Math.imul(Math.imul(x | 0, 73856093) ^ (y | 0), 19349663) ^ (z | 0), 83492791);
    h = (h ^ (h >>> 15)) & mask;
    for (;; h = (h + 1) & mask) {
      const j = slots[h] - 1;
      if (j < 0) { slots[h] = i + 1; weld[i] = i; break; }
      if (at[j * 3] === x && at[j * 3 + 1] === y && at[j * 3 + 2] === z) { weld[i] = j; break; }
    }
  }
  const parent = new Int32Array(pos.count);
  for (let i = 0; i < parent.length; i++) parent[i] = i;
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const vert = (t: number, k: number) => weld[idx ? idx.getX(t * 3 + k) : t * 3 + k];
  for (let t = 0; t < triCount; t++) {
    if ((t & 8191) === 8191) yield;
    const a = find(vert(t, 0));
    for (let k = 1; k < 3; k++) { const b = find(vert(t, k)); if (a !== b) parent[b] = a; }
  }
  const boxes = new Map<number, THREE.Box3>(), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    if ((i & 8191) === 8191) yield;
    const r = find(weld[i]);
    let b = boxes.get(r);
    if (!b) { b = new THREE.Box3(); boxes.set(r, b); }
    b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld));
  }
  const out = new Float32Array(triCount), size = new THREE.Vector3();
  yield;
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
    if (vis && !mats.some((mt) => mt.transparent)) meshes.push(m);
  });

  // Gom tam giác theo mặt phẳng: khóa = pháp tuyến làm tròn + khoảng cách làm tròn (xét thêm ô d kề bên)
  const planes = new Map<number, Tri[]>(), lookOf = lookReader();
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
      if ((t & 511) === 511) yield;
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
      const p = drop === 0 ? [va.y, va.z, vb.y, vb.z, vc.y, vc.z] : drop === 1 ? [va.x, va.z, vb.x, vb.z, vc.x, vc.z] : [va.x, va.y, vb.x, vb.y, vc.x, vc.y];
      const key = ((Math.round(sg * n.x * 50) + 50) * 101 + Math.round(sg * n.y * 50) + 50) * 101 + Math.round(sg * n.z * 50) + 50;
      const plane = key * PLANES + Math.round(d / dStep) + PLANES / 2;
      const mt = groupMat(t);
      const tri: Tri = { mesh: mi, tri: t, look: lookOf(mt, col, i0), n, plane, sg, layer: mt.polygonOffset ? mt.polygonOffsetFactor || mt.polygonOffsetUnits : 0, d, double: mt.side === THREE.DoubleSide, liftBy: 0, p, area: area2 / 2, cx: (va.x + vb.x + vc.x) / 3, cy: (va.y + vb.y + vc.y) / 3, cz: (va.z + vb.z + vc.z) / 3 };
      const list = planes.get(plane);
      if (list) list.push(tri); else planes.set(plane, [tri]);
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
  let np = 0, compared = 0;
  for (const [key, list] of planes) {
    if ((++np & 63) === 0) yield;
    const beside = planes.get(key + 1);
    if (list.length + (beside?.length ?? 0) < 2) continue;
    const all = beside ? [...list, ...beside] : list;
    // Lưới 2D theo ô `cell`: chỉ so tam giác có hộp bao chung ô
    const grid = new Map<number, number[]>();
    all.forEach((t, i) => {
      const xs = [t.p[0], t.p[2], t.p[4]], ys = [t.p[1], t.p[3], t.p[5]];
      const x0 = Math.floor(Math.min(...xs) / ZFIGHT.cell), x1 = Math.floor(Math.max(...xs) / ZFIGHT.cell);
      const y0 = Math.floor(Math.min(...ys) / ZFIGHT.cell), y1 = Math.floor(Math.max(...ys) / ZFIGHT.cell);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 400) return; // mặt rất lớn (đất): vẫn được xét qua tam giác nhỏ của ô
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
        const k = (x + 5e5) * 1e6 + y + 5e5, c = grid.get(k);
        if (c) c.push(i); else grid.set(k, [i]);
      }
    });
    // Diện tích cả mảng liền nhau (cùng màu, cùng hướng, chạm mép) chứa `t`: ô nền thuộc mặt đường rộng, đáy khối chỉ vài mét vuông
    const regions = new Map<Tri, number>();
    const regionOf = (t0: Tri) => {
      const known = regions.get(t0);
      if (known !== undefined) return known;
      const todo = [t0], part = new Set(todo), gap = 0.01;
      let area = 0;
      for (let t = todo.pop(); t; t = todo.pop()) {
        area += t.area;
        const [x0, x1, y0, y1] = boxOf(t);
        for (let x = Math.floor((x0 - gap) / ZFIGHT.cell); x <= Math.floor((x1 + gap) / ZFIGHT.cell); x++) for (let y = Math.floor((y0 - gap) / ZFIGHT.cell); y <= Math.floor((y1 + gap) / ZFIGHT.cell); y++) {
          for (const i of grid.get((x + 5e5) * 1e6 + y + 5e5) ?? []) {
            const o = all[i];
            if (part.has(o) || o.look !== t.look || o.n.dot(t.n) < ZFIGHT.normalDot) continue;
            const [u0, u1, v0, v1] = boxOf(o);
            if (u0 > x1 + gap || u1 < x0 - gap || v0 > y1 + gap || v1 < y0 - gap) continue;
            part.add(o); todo.push(o);
          }
        }
      }
      for (const t of part) regions.set(t, area);
      return area;
    };
    const seen = new Set<number>();
    for (const cellList of grid.values()) {
      if ((compared += cellList.length * cellList.length) > 2e4) { compared = 0; yield; }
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
        if (opposite && A.layer !== B.layer) continue;
        if (!(dot > ZFIGHT.normalDot || (opposite && (A.double || B.double)))) continue;
        if (separated(A.p, B.p, ZFIGHT.overlapTol)) continue;
        if (opposite) {
          const ra = regionOf(A), rb = regionOf(B);
          if (Math.abs(ra - rb) <= 1e-3 * Math.max(ra, rb)) { lift(A, ZFIGHT.lift / 2); lift(B, ZFIGHT.lift / 2); } else lift(ra < rb ? A : B, ZFIGHT.lift);
        } else if (A.layer !== B.layer) lift(A.layer < B.layer ? A : B, ZFIGHT.lift); else pairs.push([A, B]);
      }
    }
  }

  // Đẩy vật nhỏ hơn (cả khối liền nhau, không phải tam giác nhỏ hơn: tường chia nhiều tam giác nhỏ mà đẩy ra thì
  // trồi lên che mất tấm trang trí to hơn tam giác của nó)
  const sizes = new Map<number, Float32Array>();
  for (const mi of new Set(pairs.flatMap(([A, B]) => [A.mesh, B.mesh]))) sizes.set(mi, yield* componentSizes(meshes[mi]));
  const sizeOf = (t: Tri) => sizes.get(t.mesh)![t.tri];
  yield;
  let np2 = 0;
  for (const [A, B] of pairs) {
    if ((++np2 & 63) === 0) yield;
    const sa = sizeOf(A), sb = sizeOf(B);
    lift(sa < sb - 1e-4 || (Math.abs(sa - sb) <= 1e-4 && A.area <= B.area) ? A : B, ZFIGHT.lift);
  }
  // Cả hai mặt của một cặp cùng bị đẩy (mỗi mặt còn trùng một mặt thứ ba: hai mái bạt gối nhau) thì vẫn trùng → đẩy mặt nhỏ thêm một nấc
  for (const [A, B] of pairs) if (A.liftBy === B.liftBy) lift(sizeOf(A) < sizeOf(B) ? A : B, A.liftBy + ZFIGHT.lift);

  // Mặt bị đẩy có thể tới đúng chỗ (hoặc vượt qua) một mặt vốn nằm trước nó vài mm: tấm biển trước bảng gỗ ở Thủ Đô, Thành Phố. Mặt
  // nằm trước ấy (kể cả khi nó có polygonOffset) phải dời theo cùng quãng, giữ nguyên thứ tự trước sau (người dùng 2027-01-02)
  for (let queue = [...lifted.values()].flatMap((l) => [...l.values()]), round = 0; queue.length && round < 4; round++) {
    const next: Tri[] = [];
    for (const T of queue) {
      if ((++np2 & 63) === 0) yield;
      const sg = T.sg, c = [0, 1].map((k) => [Math.min(T.p[k], T.p[k + 2], T.p[k + 4]), Math.max(T.p[k], T.p[k + 2], T.p[k + 4])]);
      const reach = T.liftBy + ZFIGHT.planeTol;
      for (let k = 0; k <= Math.ceil(reach / dStep) + 1; k++) for (const O of planes.get(T.plane + sg * k) ?? []) {
        const gap = sg * (O.d - T.d);
        if (O.look === T.look || gap <= ZFIGHT.planeTol || gap + O.liftBy > reach || O.liftBy >= T.liftBy) continue;
        if (O.n.dot(T.n) < ZFIGHT.normalDot || [0, 1].some((j) => Math.min(O.p[j], O.p[j + 2], O.p[j + 4]) > c[j][1] || Math.max(O.p[j], O.p[j + 2], O.p[j + 4]) < c[j][0])) continue;
        if (separated(T.p, O.p, ZFIGHT.overlapTol)) continue;
        lift(O, T.liftBy); next.push(O);
      }
    }
    queue = next;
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
