import * as THREE from 'three';
import { box, C, paint } from './prims';

/**
 * Nét trang trí Huế dùng chung ở Cung Đình: tranh khảm sành sứ hoa sen, ô pháp lam, bờ mái khảm, trụ biểu búp sen.
 * Người dùng 2026-12-30: "vẫn có chất của Huế mà không có thật": chỉ mượn chất liệu và hoạ tiết, không chép công trình nào.
 */
type P = [number, number];
/** Số giả ngẫu nhiên 0…1 cố định theo (i, k). */
const chip = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Tranh khảm sành hoa sen trên mặt `s` (±1) của bình phong, mặt thân ở v = ±t: từng mảnh sành lệch cạnh, lệch màu, chừa mạch vữa.
 * Các lớp cách nhau ≥ 1 cm để nhìn xa không nhấp nháy; lớp ngoài cùng vẫn nằm trong hộp va chạm.
 */
export function lotusMosaic(s: number, t: number): THREE.BufferGeometry[] {
  const M = mosaicKit(s, t);
  M.ground(18, 9, 2.5, 1.05, 2.3);
  // Sóng nước hai hàng dưới chân
  M.waves([1.36, 1.5], 2.2, 20);
  M.stem([[0.05, 1.4], [-0.03, 1.65], [0, 1.95]], 0.035);
  M.stem([[-1.25, 1.4], [-1.32, 1.9], [-1.22, 2.45]], 0.028);
  M.stem([[1.25, 1.4], [1.36, 1.9], [1.24, 2.3]], 0.028);
  M.leaf(-1.62, 1.8, 0.56, 0.26); M.leaf(1.62, 1.72, 0.58, 0.25);
  M.bloom(0, 1.92, 1.1);
  M.bud(-1.22, 2.42, -8, 1.15); M.bud(1.24, 2.28, 10, 1.05);
  return M.out;
}

/** Các cánh cùng một lớp đè lên nhau ở gốc: cánh sau nhô hơn cánh trước chừng này (m), nằm cùng mặt phẳng thì nhấp nháy. */
const APART = 0.0015;
/** Bộ vẽ mảnh sành trên mặt `s` (±1), mặt tường ở v = ±t. */
function mosaicKit(s: number, t: number) {
  const out: THREE.BufferGeometry[] = [];
  /** Một mảnh phẳng quay ra ngoài, nổi `e` mét trên mặt thân. */
  const flat = (pts: P[], e: number, col: number) => {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    if (s < 0) g.rotateY(Math.PI);
    g.translate(0, 0, s * (t + e));
    out.push(paint(g, col));
  };
  let n = 0;
  const shard = (q: P[], e: number, cols: number[]) => {
    n++;
    const cx = q.reduce((a, p) => a + p[0], 0) / q.length, cy = q.reduce((a, p) => a + p[1], 0) / q.length;
    const col = new THREE.Color(cols[Math.floor(chip(n, 1) * cols.length)]).multiplyScalar(0.92 + chip(n, 2) * 0.12);
    flat(q.map(([x, y]) => [cx + (x - cx) * 0.88, cy + (y - cy) * 0.88]), e, col.getHex());
  };
  /** Nền sành trắng ngà NX × NY ô, viền men lam: rộng 2·X0, từ Y0 cao H. */
  const ground = (NX: number, NY: number, X0: number, Y0: number, H: number) => {
    const knot = (i: number, k: number): P => [-X0 + (2 * X0 * i) / NX + (i % NX ? (chip(i, k) - 0.5) * 0.13 : 0), Y0 + (H * k) / NY + (k % NY ? (chip(k, i + 40) - 0.5) * 0.12 : 0)];
    for (let i = 0; i < NX; i++) for (let k = 0; k < NY; k++) {
      const rim = i === 0 || k === 0 || i === NX - 1 || k === NY - 1;
      shard([knot(i, k), knot(i + 1, k), knot(i + 1, k + 1), knot(i, k + 1)], 0.057, rim ? [0x2d4f8e, 0x35609f, 0x274577] : [0xe6e3d8, 0xdcd9cc, 0xe9e4d2, 0xd3dcdc]);
    }
  };
  /** Cánh nhọn từ gốc (x, y), nghiêng `deg` độ so với phương đứng: lót sẫm rồi các mảnh từ gốc ra ngọn. */
  const petal = (x: number, y: number, deg: number, len: number, w: number, e: number, back: number, cols: number[][]) => {
    const a = (deg * Math.PI) / 180, R = 6, at = (u: number, side: number): P => {
      const v = u * len, h = side * w * Math.sin(Math.PI * Math.min(1, u) ** 0.8) ** 0.85;
      return [x + h * Math.cos(a) + v * Math.sin(a), y - h * Math.sin(a) + v * Math.cos(a)];
    };
    const us = Array.from({ length: 13 }, (_, i) => i / 12);
    flat([...us.map((u) => at(u, 1.1)), ...us.slice(1, -1).reverse().map((u) => at(u, -1.1))], e, back);
    for (let r = 0; r < R; r++) for (const d of [-1, 1]) {
      const u0 = r / R, u1 = (r + 1) / R;
      shard([at(u0, 0), at(u0, d), at(u1, d), at(u1, 0)].filter((p, i, l) => !i || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 1e-4) as P[], e + 0.01, cols[Math.min(cols.length - 1, Math.floor((r / R) * cols.length))]);
    }
  };
  const PINK = [[0xf0d3d0, 0xeac3c4], [0xe09aa6, 0xd98a99], [0xc9566f, 0xbf4a66]], GREEN = [0x3f7d56, 0x4c8c5f, 0x2f6a49, 0x5a9a68];
  /** Lá sen: các mảnh hình quạt quanh tâm, mép lượn. */
  const leaf = (x: number, y: number, rx: number, ry: number) => {
    const K = 14, q = (i: number, r: number): P => { const a = (i / K) * Math.PI * 2, m = r * (1 + (r > 0.9 ? 0.05 * Math.cos(a * 5) : 0)); return [x + Math.cos(a) * rx * m, y + Math.sin(a) * ry * m]; };
    flat(Array.from({ length: K }, (_, i) => q(i, 1.05)), 0.073, 0x1f4a35);
    for (let i = 0; i < K; i++) { shard([q(i, 0.5), q(i, 1), q(i + 1, 1), q(i + 1, 0.5)], 0.082, GREEN); shard([q(i, 0.08), q(i, 0.5), q(i + 1, 0.5), q(i + 1, 0.08)], 0.082, GREEN); }
  };
  const stem = (pts: P[], w: number, e = 0.068) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; flat([[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]], e, 0x3f7d56); } };
  /** Bông sen nở: ba lớp cánh, đài vàng. */
  const bloom = (x: number, y: number, k: number) => {
    const wine = 0x8c3049, ring = (ds: number[], dy: number, len: number, w: number, e: number) => ds.forEach((d, i) => petal(x, y - dy * k, d, len * k, w * k, e + i * APART, wine, PINK));
    ring([-78, 78, -52, 52], 0, 0.98, 0.2, 0.085);
    ring([-27, 27, 0], 0, 1.14, 0.23, 0.1);
    ring([-64, 64, -38, 38], 0.04, 0.74, 0.19, 0.115);
    ring([-14, 14], 0.04, 0.78, 0.2, 0.13);
  };
  /** Nụ sen. */
  const bud = (x: number, y: number, deg: number, k: number) => { [-16, 16].forEach((d, i) => petal(x, y, deg + d, 0.5 * k, 0.12 * k, 0.085 + i * APART, 0x8c3049, PINK)); petal(x, y, deg, 0.56 * k, 0.13 * k, 0.1, 0x8c3049, PINK); };
  /** Các hàng sóng nước ở độ cao `ys`, rộng 2·hx, mỗi hàng n mảnh. */
  const waves = (ys: number[], hx: number, n: number) => ys.forEach((y, k) => {
    for (let i = 0; i < n; i++) {
      const wave = (j: number): P => [-hx + (j * 2 * hx) / n, y + 0.045 * Math.sin(((j * 2 * hx) / n) * 7.14 + k * 1.57)], a = wave(i), b = wave(i + 1);
      shard([a, b, [b[0], b[1] + 0.07], [a[0], a[1] + 0.07]], 0.063, [0x2d4f8e, 0x3d6fae]);
    }
  });
  return { out, flat, shard, ground, petal, leaf, stem, bloom, bud, waves };
}

/** Tranh sen dáng đứng (rộng w, cao h, chân ở y 0) cho ô tường hẹp: một bông, một nụ, hai lá trên sóng nước. */
export function lotusScroll(s: number, t: number, w: number, h: number): THREE.BufferGeometry[] {
  const M = mosaicKit(s, t), hx = w / 2, base = 0.42;
  M.ground(Math.round(w / 0.27), Math.round(h / 0.27), hx, 0, h);
  M.waves([base - 0.1, base + 0.04], hx - 0.3, 12);
  // Cuống nằm dưới lá và bắt đầu trên mặt nước, hai lá không chờm nhau: không có hai mặt nào trùng nhau (nháy hình)
  const water = base + 0.17;
  M.stem([[0.02, water], [-0.02, h * 0.38], [0, h * 0.5]], 0.028, 0.063);
  M.stem([[0.28, water], [0.38, h * 0.5], [0.34, h * 0.74]], 0.022, 0.063);
  M.leaf(-0.45 * hx, water + 0.2, 0.27, 0.14); M.leaf(0.4 * hx, water + 0.15, 0.24, 0.12);
  M.bloom(-0.02, h * 0.48, 0.56 * hx);
  M.bud(0.34, h * 0.72, 8, 0.7);
  return M.out;
}

/** Đưa hình dựng trong khung riêng (mặt quay ra +z) tới (x, y, z) trên mặt tường có pháp tuyến `axis`, phía `s`. */
export function place(list: THREE.BufferGeometry[], x: number, y: number, z: number, axis: 'x' | 'z', s: 1 | -1): THREE.BufferGeometry[] {
  for (const g of list) { g.rotateY(axis === 'x' ? s * Math.PI / 2 : s > 0 ? 0 : Math.PI); g.translate(x, y, z); }
  return list;
}

/** Bốn màu men của ô pháp lam: lam, vàng, hồng cánh sen, ngọc. */
export const ENAMEL = [0x2c549c, 0xdcaa38, 0xc25a78, 0x3d8c78] as const;

/** Dải ô pháp lam (khung riêng, giữa đáy ở gốc): `n` ô men xen màu, viền vàng, mỗi ô một bông hoa sáu cánh. */
export function enamelFrieze(w: number, h: number, n: number): THREE.BufferGeometry[] {
  const out = [box(-w / 2, 0, -0.02, w / 2, h, 0.03, C.goldDark)], M = mosaicKit(1, 0.045), cw = w / n, gap = Math.min(0.07, cw * 0.1);
  for (let k = 0; k < n; k++) {
    const x = -w / 2 + (k + 0.5) * cw, hw = cw / 2 - gap, hh = h / 2 - gap, y = h / 2, r = Math.min(hw, hh) * 0.82, col = ENAMEL[k % 4];
    out.push(box(x - hw, y - hh, 0.02, x + hw, y + hh, 0.045, col));
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI * 2 + Math.PI / 2, c = Math.cos(a), d = Math.sin(a), p = (u: number, v: number): P => [x + (u * c - v * d) * r, y + (u * d + v * c) * r];
      M.flat([p(0.15, 0), p(0.5, 0.25), p(0.8, 0.26), p(1.02, 0), p(0.8, -0.26), p(0.5, -0.25)], 0.012, k % 4 === 1 ? 0x9c3550 : 0xf2ead2);
    }
    M.flat(Array.from({ length: 8 }, (_, q): P => [x + Math.cos((q / 8) * Math.PI * 2) * r * 0.24, y + Math.sin((q / 8) * Math.PI * 2) * r * 0.24]), 0.024, k % 4 === 1 ? 0x2c549c : 0xe6bd4a);
  }
  return [...out, ...M.out];
}

/** Bông sen khảm đứng giữa bờ nóc, nhìn được từ hai mặt (khung riêng, chân ở gốc, mặt quay ±z), cao khoảng 1,2·k m. */
export function lotusCrest(k: number): THREE.BufferGeometry[] {
  const out = [box(-0.42 * k, 0, -0.13, 0.42 * k, 0.16 * k, 0.13, C.lime), box(-0.3 * k, 0.16 * k, -0.1, 0.3 * k, 0.24 * k, 0.1, ENAMEL[0])];
  for (const s of [1, -1]) { const M = mosaicKit(s, -0.02); M.bloom(0, 0.2 * k, k); out.push(...M.out); }
  return out;
}

/** Trụ biểu: trụ vuông quét vôi có ô khảm bốn mặt, đầu trụ là búp sen. Chân ở (x, y, z), thân cao h, cạnh w. */
export function lotusPillar(x: number, y: number, z: number, w: number, h: number): THREE.BufferGeometry[] {
  const hw = w / 2, out = [
    box(x - hw - 0.08, y, z - hw - 0.08, x + hw + 0.08, y + 0.16, z + hw + 0.08, C.stone, C.stoneTop), box(x - hw, y + 0.16, z - hw, x + hw, y + h, z + hw, C.lime),
    box(x - hw - 0.09, y + h, z - hw - 0.09, x + hw + 0.09, y + h + 0.12, z + hw + 0.09, C.stone, C.stoneTop),
  ];
  for (const [axis, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]] as const) out.push(...place(enamelFrieze(w - 0.12, h - 0.4, 1), x + (axis === 'x' ? s * hw : 0), y + 0.28, z + (axis === 'z' ? s * hw : 0), axis, s));
  const top = y + h + 0.12, core = new THREE.SphereGeometry(1, 10, 8);
  core.scale(hw * 0.62, hw * 1.5, hw * 0.62); core.translate(x, top + hw * 1.45, z);
  out.push(paint(core, 0xe3a3b2));
  for (const [tilt, ph, len, col] of [[0.34, 0, 1.25, 0xecd2d2], [0.8, 0.5, 0.95, 0xcf6b86]] as const) for (let i = 0; i < 7; i++) {
    const g = new THREE.SphereGeometry(1, 7, 5);
    g.scale(hw * 0.5, hw * len, hw * 0.14); g.translate(0, hw * len, hw * 0.2); g.rotateX(tilt); g.rotateY(((i + ph) / 7) * Math.PI * 2); g.translate(x, top, z);
    out.push(paint(g, col));
  }
  return out;
}
