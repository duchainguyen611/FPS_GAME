import * as THREE from 'three';
import { CUU_DINH, RELIC_DIM, relicAngle, type Relic, type RelicKind } from './layout';
import { box, C, paint, ridgeBar } from './temple';
import { hardSoftMeshes, soft } from './waterside';

/**
 * Hình đồ Huế sát tường lối đi (vị trí, hộp va chạm: layout.ts — RELICS, relicLocalBoxes). Mỗi món dựng trong
 * khung riêng: u (trục x) dọc tường, v (trục z) từ tường ra lối đi, tâm đáy ở gốc; rồi xoay + dời ra chỗ đặt.
 */
export const RELIC_COLOR = {
  bronze: 0x5a4127, bronzeBand: 0x8f7436, ash: 0x2e231a,
  clay: 0x6b4628, clayLip: 0x47301d, clayDark: 0x1f1813, lid: 0x5d4630,
  porcelain: 0xe6e3d8, blue: 0x2d4f8e, soil: 0x3a2a1c, trunk: 0x5a4030, leaf: 0x3e6b34, leaf2: 0x4f7d3c,
  stone: 0x9c978c, stoneTop: 0xb3aea2,
  stele: 0x7f857c, steleText: 0x5d625a,
  lampWin: 0x2a2018,
  hull: 0x4a3322, hullTop: 0x6b4a2e, canopy: 0xa88a52, canopyDark: 0x7d6438,
};

function lathe(profile: [number, number][], side: number, top: number, seg = 22) {
  return paint(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg), side, top);
}
function cyl(x: number, y0: number, y1: number, z: number, r0: number, r1: number, col: number, seg = 10) {
  const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, seg);
  g.translate(x, (y0 + y1) / 2, z);
  return paint(g, col);
}
function blob(x: number, y: number, z: number, rx: number, ry: number, rz: number, col: number) {
  const g = new THREE.SphereGeometry(1, 9, 6);
  g.scale(rx, ry, rz); g.translate(x, y, z);
  return paint(g, col, col);
}

/** Vạc đồng Đại Nội: thân bầu, miệng loe, ba chân, hai quai, đai hoa văn. */
function vac(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.vac, r = D.w / 2 * 0.95, h = D.h;
  const out = [lathe([[0, 0.3], [r * 0.55, 0.31], [r * 0.85, 0.42], [r * 0.97, 0.72], [r * 0.95, 0.98], [r * 0.88, 1.08], [r, 1.2], [r, h], [r * 0.9, h], [r * 0.84, 1.14], [0, 1.14]], K.bronze, K.ash)];
  const band = new THREE.CylinderGeometry(r * 0.975, r * 0.975, 0.12, 22, 1, true);
  band.translate(0, 0.82, 0);
  out.push(paint(band, K.bronzeBand));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    out.push(cyl(Math.cos(a) * r * 0.55, 0, 0.42, Math.sin(a) * r * 0.55, 0.11, 0.09, K.bronze, 8));
  }
  for (const s of [-1, 1]) {
    const ear = new THREE.TorusGeometry(0.16, 0.045, 6, 12, Math.PI);
    ear.translate(s * r * 0.95, h - 0.02, 0);
    out.push(paint(ear, K.bronze));
  }
  return out;
}

/** Ba chum sành men nâu sát tường, một chum đậy nắp gỗ. */
function chum(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, h = RELIC_DIM.chum.h, out: THREE.BufferGeometry[] = [];
  [-0.95, 0, 0.95].forEach((u, i) => {
    const r = 0.45;
    const g = lathe([[0, 0], [r * 0.62, 0], [r * 0.86, h * 0.18], [r, h * 0.47], [r * 0.94, h * 0.75], [r * 0.7, h * 0.9], [r * 0.48, h * 0.95], [r * 0.5, h], [r * 0.42, h], [r * 0.38, h * 0.96], [0, h * 0.96]], K.clay, K.clayDark);
    g.translate(u, 0, 0);
    out.push(g);
    if (i === 1) out.push(cyl(u, h - 0.01, h + 0.04, 0, 0.27, 0.27, K.lid, 14));
  });
  return out;
}

/** Chậu sứ men lam trên đôn đá, cây cảnh dáng trực (thân cong, ba tầng tán). */
function chau(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.chau, out: THREE.BufferGeometry[] = [];
  out.push(box(-D.w / 2, 0, -D.d / 2, D.w / 2, 0.3, D.d / 2, K.stone, K.stoneTop));
  out.push(lathe([[0, 0.3], [0.38, 0.3], [0.5, 0.45], [0.55, 0.78], [0.53, 0.98], [0.56, D.h], [0.5, D.h], [0, D.h - 0.04]], K.porcelain, K.soil));
  const band = new THREE.CylinderGeometry(0.552, 0.552, 0.14, 20, 1, true);
  band.translate(0, 0.7, 0);
  out.push(paint(band, K.blue));
  const pts = [[0, D.h], [0.08, 1.35], [-0.06, 1.65], [0.05, 1.95], [0, 2.2]].map(([x, y]) => new THREE.Vector3(x, y, 0.02));
  for (let k = 0; k < pts.length - 1; k++) out.push(soft(ridgeBar(pts[k], pts[k + 1], 0.12 - k * 0.02, K.trunk)));
  // Thân và tán cây: lưới riêng vật liệu lá (đạn xuyên qua, không cần hộp va chạm)
  out.push(soft(blob(0.25, 1.5, 0.05, 0.42, 0.14, 0.34, K.leaf)), soft(blob(-0.22, 1.8, -0.02, 0.36, 0.13, 0.3, K.leaf2)), soft(blob(0.05, 2.18, 0, 0.3, 0.14, 0.26, K.leaf)));
  return out;
}

/** Bia đá: đế đá, tấm bia đầu tròn, ô chữ khắc lõm. */
function bia(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.bia, out: THREE.BufferGeometry[] = [];
  out.push(box(-D.w / 2, 0, -D.d / 2, D.w / 2, 0.4, D.d / 2, K.stone, K.stoneTop));
  out.push(box(-0.5, 0.4, -0.11, 0.5, D.h - 0.3, 0.11, K.stele));
  // Đầu bia tròn: nửa đĩa đứng (θ π/2…3π/2 nằm phía trên sau khi xoay trục đĩa theo v)
  const top = new THREE.CylinderGeometry(0.5, 0.5, 0.22, 16, 1, false, Math.PI / 2, Math.PI);
  top.rotateX(Math.PI / 2);
  top.translate(0, D.h - 0.5, 0);
  out.push(paint(top, K.stele, K.stele));
  out.push(box(-0.36, 0.6, 0.1, 0.36, D.h - 0.55, 0.125, K.steleText));
  for (let k = 0; k < 4; k++) out.push(box(-0.27 + k * 0.17, 0.72, 0.12, -0.21 + k * 0.17, D.h - 0.68, 0.135, 0x4a4e48));
  return out;
}

/** Nghê đá ngồi trên bệ, mặt quay ra lối đi (+v). */
function nghe(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.nghe, out: THREE.BufferGeometry[] = [];
  const st = K.stone, top = K.stoneTop;
  out.push(box(-D.w / 2, 0, -D.d / 2, D.w / 2, 0.6, D.d / 2, st, top));
  out.push(box(-0.26, 0.6, -0.5, 0.26, 0.98, 0.2, st));            // thân ngồi
  out.push(box(-0.22, 0.6, 0.15, -0.08, 0.95, 0.55, st), box(0.08, 0.6, 0.15, 0.22, 0.95, 0.55, st)); // hai chân trước
  out.push(box(-0.24, 0.9, 0.0, 0.24, 1.22, 0.42, st));            // ngực
  out.push(box(-0.22, 1.1, 0.12, 0.22, D.h - 0.05, 0.6, st, top)); // đầu
  out.push(box(-0.15, 1.18, 0.6, 0.15, 1.3, 0.66, 0x6f6a60));       // miệng
  out.push(box(-0.16, 1.34, 0.6, -0.06, 1.39, 0.62, 0x2b2a26), box(0.06, 1.34, 0.6, 0.16, 1.39, 0.62, 0x2b2a26));
  out.push(box(-0.28, 1.0, -0.05, 0.28, D.h, 0.12, 0x8d887d));       // bờm
  out.push(box(-0.08, 0.8, -0.62, 0.08, 1.25, -0.48, 0x8d887d));     // đuôi cuộn
  return out;
}

/** Đèn đá: đế, trụ tròn, bầu đèn ô cửa tối, mái chóp bốn mặt. */
function den(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.den, out: THREE.BufferGeometry[] = [];
  out.push(box(-D.w / 2, 0, -D.d / 2, D.w / 2, 0.25, D.d / 2, K.stone, K.stoneTop));
  out.push(cyl(0, 0.25, 1.1, 0, 0.18, 0.15, K.stone));
  out.push(box(-0.3, 1.1, -0.3, 0.3, 1.2, 0.3, K.stone, K.stoneTop));
  out.push(box(-0.24, 1.2, -0.24, 0.24, 1.58, 0.24, K.stone));
  for (const [x, z, w, d] of [[0, 0.245, 0.24, 0.01], [0, -0.245, 0.24, 0.01], [0.245, 0, 0.01, 0.24], [-0.245, 0, 0.01, 0.24]])
    out.push(box(x - w / 2 - 0.005, 1.27, z - d / 2 - 0.005, x + w / 2 + 0.005, 1.5, z + d / 2 + 0.005, K.lampWin));
  const roof = new THREE.ConeGeometry(0.5, 0.32, 4, 1);
  roof.rotateY(Math.PI / 4); roof.translate(0, 1.74, 0);
  out.push(paint(roof, K.stone, K.stoneTop));
  out.push(blob(0, D.h - 0.08, 0, 0.08, 0.1, 0.08, K.stone));
  return out;
}

/** Đò sông Hương kéo lên bờ: thân gỗ thon hai đầu, mui tre khum giữa. */
function doBoat(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.do, hw = D.w / 2, out: THREE.BufferGeometry[] = [];
  out.push(box(-1.6, 0.05, -0.62, 1.6, 0.72, 0.62, K.hull, K.hullTop));
  out.push(box(-1.5, 0.0, -0.4, 1.5, 0.06, 0.4, K.hull));
  for (const s of [-1, 1]) {
    // Mũi / lái: hai khúc thu nhỏ, cong lên
    out.push(box(s > 0 ? 1.6 : -2.0, 0.18, -0.45, s > 0 ? 2.0 : -1.6, 0.76, 0.45, K.hull, K.hullTop));
    out.push(box(s > 0 ? 2.0 : -hw, 0.32, -0.22, s > 0 ? hw : -2.0, 0.84, 0.22, K.hull, K.hullTop));
  }
  out.push(box(-1.55, 0.6, -0.55, 1.55, 0.66, 0.55, 0x2a1d14)); // khoang tối
  // Mui: nửa ống trục dọc thân đò (θ 0…π quay lên trên sau khi đặt trục ống theo u)
  const mui = new THREE.CylinderGeometry(0.66, 0.66, 1.8, 14, 1, true, 0, Math.PI);
  mui.rotateZ(Math.PI / 2);
  mui.translate(0, 0.74, 0);
  out.push(paint(mui, K.canopy, K.canopy));
  for (const u of [-0.9, -0.3, 0.3, 0.9]) {
    const rib = new THREE.TorusGeometry(0.665, 0.025, 4, 12, Math.PI);
    rib.rotateY(Math.PI / 2); rib.translate(u, 0.74, 0);
    out.push(paint(rib, K.canopyDark));
  }
  return out;
}

/** Số giả ngẫu nhiên cố định 0..1 theo hai số nguyên (mảnh sành luôn như nhau mỗi lần mở game). */
const chip = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * Tranh khảm sành hoa sen trên mặt `s` (±1) của bình phong, mặt thân ở v = ±t: từng mảnh sành lệch cạnh, lệch màu, chừa mạch vữa.
 * Các lớp cách nhau ≥ 1 cm để nhìn xa không nhấp nháy; lớp ngoài cùng vẫn nằm trong hộp va chạm.
 */
function lotusMosaic(s: number, t: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  type P = [number, number];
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
  // Nền sành trắng ngà
  const NX = 18, NY = 9, X0 = 2.5, Y0 = 1.05, H = 2.3;
  const knot = (i: number, k: number): P => [-X0 + (2 * X0 * i) / NX + (i % NX ? (chip(i, k) - 0.5) * 0.13 : 0), Y0 + (H * k) / NY + (k % NY ? (chip(k, i + 40) - 0.5) * 0.12 : 0)];
  for (let i = 0; i < NX; i++) for (let k = 0; k < NY; k++) {
    const rim = i === 0 || k === 0 || i === NX - 1 || k === NY - 1;
    shard([knot(i, k), knot(i + 1, k), knot(i + 1, k + 1), knot(i, k + 1)], 0.057, rim ? [0x2d4f8e, 0x35609f, 0x274577] : [0xe6e3d8, 0xdcd9cc, 0xe9e4d2, 0xd3dcdc]);
  }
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
    flat(Array.from({ length: K }, (_, i) => q(i, 1.05)), 0.07, 0x1f4a35);
    for (let i = 0; i < K; i++) { shard([q(i, 0.5), q(i, 1), q(i + 1, 1), q(i + 1, 0.5)], 0.082, GREEN); shard([q(i, 0.08), q(i, 0.5), q(i + 1, 0.5), q(i + 1, 0.08)], 0.082, GREEN); }
  };
  const stem = (pts: P[], w: number) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]]; flat([[a[0] - w, a[1]], [a[0] + w, a[1]], [b[0] + w, b[1]], [b[0] - w, b[1]]], 0.07, 0x3f7d56); } };
  /** Bông sen nở: ba lớp cánh, đài vàng. */
  const bloom = (x: number, y: number, k: number) => {
    const wine = 0x8c3049;
    for (const d of [-78, 78, -52, 52]) petal(x, y, d, 0.98 * k, 0.2 * k, 0.085, wine, PINK);
    for (const d of [-27, 27, 0]) petal(x, y, d, 1.14 * k, 0.23 * k, 0.1, wine, PINK);
    for (const d of [-64, 64, -38, 38]) petal(x, y - 0.04 * k, d, 0.74 * k, 0.19 * k, 0.115, wine, PINK);
    for (const d of [-14, 14]) petal(x, y - 0.04 * k, d, 0.78 * k, 0.2 * k, 0.13, wine, PINK);
  };
  /** Nụ sen. */
  const bud = (x: number, y: number, deg: number, k: number) => { for (const d of [-16, 16]) petal(x, y, deg + d, 0.5 * k, 0.12 * k, 0.085, 0x8c3049, PINK); petal(x, y, deg, 0.56 * k, 0.13 * k, 0.1, 0x8c3049, PINK); };
  // Sóng nước hai hàng dưới chân
  for (const [k, y] of [[0, 1.36], [1, 1.5]]) for (let i = 0; i < 20; i++) {
    const wave = (j: number): P => [-2.2 + j * 0.22, y + 0.045 * Math.sin(j * 1.57 + k * 1.57)], a = wave(i), b = wave(i + 1);
    shard([a, b, [b[0], b[1] + 0.07], [a[0], a[1] + 0.07]], 0.07, [0x2d4f8e, 0x3d6fae]);
  }
  stem([[0.05, 1.4], [-0.03, 1.65], [0, 1.95]], 0.035);
  stem([[-1.25, 1.4], [-1.32, 1.9], [-1.22, 2.45]], 0.028);
  stem([[1.25, 1.4], [1.36, 1.9], [1.24, 2.3]], 0.028);
  leaf(-1.62, 1.8, 0.56, 0.26); leaf(1.62, 1.72, 0.58, 0.25);
  bloom(0, 1.92, 1.1);
  bud(-1.22, 2.42, -8, 1.15); bud(1.24, 2.28, 10, 1.05);
  return out;
}

/** Bình phong đá: bệ, thân vôi vàng có khung, ô khảm sành hoa sen ở cả hai mặt, mái ngói nhỏ trên đỉnh. */
function binhPhong(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.binhPhong, hw = D.w / 2, hd = D.d / 2, out: THREE.BufferGeometry[] = [];
  const wall = 0xc2a468, frame = 0x8d877b, t = 0.3;
  out.push(box(-hw, 0, -hd, hw, 0.45, hd, K.stone, K.stoneTop), box(-hw + 0.08, 0.45, -hd + 0.07, hw - 0.08, 0.62, hd - 0.07, frame, K.stoneTop));
  out.push(box(-hw + 0.3, 0.62, -t, hw - 0.3, 3.75, t, wall));
  for (const s of [-1, 1]) out.push(box(s * (hw - 0.38) - 0.3, 0.62, -hd + 0.07, s * (hw - 0.38) + 0.3, 3.75, hd - 0.07, K.stone, K.stoneTop));   // hai trụ đầu
  out.push(box(-hw + 0.05, 3.75, -hd + 0.04, hw - 0.05, 3.93, hd - 0.04, frame, K.stoneTop));
  // Mái ngói hai dốc, bờ nóc và hai đầu đao: nằm gọn trong hộp va chạm
  for (let k = 0; k < 4; k++) { const z = hd - k * 0.1, y = 3.93 + k * 0.1; out.push(box(-hw + k * 0.04, y, -z, hw - k * 0.04, y + 0.1, z, k % 2 ? C.tileDark : C.tile, C.tile)); }
  out.push(box(-hw + 0.2, 4.33, -0.1, hw - 0.2, 4.42, 0.1, C.tileDark));
  for (const s of [-1, 1]) out.push(box(s * (hw - 0.35) - 0.15, 4.3, -0.12, s * (hw - 0.35) + 0.15, 4.5, 0.12, K.blue));
  for (const s of [-1, 1]) {
    /** Tấm nổi trên mặt `s` của thân, dày từ mặt thân ra `e` mét. */
    const face = (x0: number, y0: number, x1: number, y1: number, e: number, col: number) => out.push(box(x0, y0, s > 0 ? t - 0.02 : -t - e, x1, y1, s > 0 ? t + e : -t + 0.02, col));
    face(-2.7, 0.85, 2.7, 3.55, 0.03, frame);
    face(-2.55, 1.0, 2.55, 3.4, 0.045, 0xa9a596);   // vữa giữa các mảnh sành
    out.push(...lotusMosaic(s, t));
  }
  return out;
}

/** Hàng đỉnh đồng trên bệ đá (kiểu Cửu Đỉnh): bệ có gờ và ô chìm, hai cánh đá thấp; đỉnh thân bầu có đai, ba chân, hai quai đứng. */
function cuuDinh(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.cuuDinh, Q = CUU_DINH, hw = D.w / 2, hd = D.d / 2, out: THREE.BufferGeometry[] = [];
  /** Khối bệ: chân và mặt bệ đúng mép hộp va chạm, thân thụt 5 cm. */
  const plinth = (x0: number, z0: number, x1: number, z1: number) => {
    out.push(box(x0, 0, z0, x1, 0.2, z1, K.stone, K.stoneTop), box(x0 + 0.05, 0.2, z0 + 0.05, x1 - 0.05, Q.base - 0.14, z1 - 0.05, 0x8b867b), box(x0, Q.base - 0.14, z0, x1, Q.base, z1, K.stone, K.stoneTop));
  };
  plinth(-hw, -hd, hw, hd);
  for (const s of [-1, 1]) plinth(s > 0 ? hw - Q.wingW : -hw, hd, s > 0 ? hw : -hw + Q.wingW, hd + Q.wing);
  // Ô chìm viền nổi ở hai mặt dài
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const w = (s > 0 ? D.w - 2 * Q.wingW : D.w) / 4, x = -2 * w + (i + 0.5) * w, z = s * (hd - 0.035);
    out.push(box(x - w / 2 + 0.12, 0.32, z - 0.03, x + w / 2 - 0.12, 1.04, z + 0.03, K.stone), box(x - w / 2 + 0.22, 0.42, z - 0.034, x + w / 2 - 0.22, 0.94, z + 0.034, 0x767166));
  }
  const r = Q.r, y = Q.base, h = D.h - Q.base;
  for (const u of [-Q.gap, 0, Q.gap]) {
    const g = lathe([[0, 0.3], [r * 0.5, 0.31], [r * 0.82, 0.42], [r * 0.97, 0.66], [r * 0.95, 0.88], [r * 0.84, 1.0], [r * 0.88, 1.08], [r, 1.14], [r, 1.2], [r * 0.88, 1.2], [r * 0.8, 1.08], [0, 1.08]], K.bronze, K.ash, 26);
    g.translate(u, y, 0);
    out.push(g);
    for (const [v, t] of [[0.56, 0.05], [0.8, 0.07]]) { const band = new THREE.CylinderGeometry(r * 0.985, r * 0.985, t, 26, 1, true); band.translate(u, y + v, 0); out.push(paint(band, K.bronzeBand)); }
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + Math.PI / 6; out.push(cyl(u + Math.cos(a) * r * 0.58, y, y + 0.46, Math.sin(a) * r * 0.58, 0.13, 0.1, K.bronze, 9)); }
    // Quai đứng trên miệng
    for (const s of [-1, 1]) { const x = u + s * r * 0.86; out.push(box(x - 0.05, y + 1.16, -0.2, x + 0.05, y + h, -0.12, K.bronze), box(x - 0.05, y + 1.16, 0.12, x + 0.05, y + h, 0.2, K.bronze), box(x - 0.05, y + h - 0.08, -0.2, x + 0.05, y + h, 0.2, K.bronze)); }
  }
  return out;
}

const BUILD: Record<RelicKind, () => THREE.BufferGeometry[]> = { vac, chum, chau, bia, nghe, den, do: doBoat, binhPhong, cuuDinh };

/** Hình tất cả đồ Huế trên lối đi, gộp một khối (màu theo đỉnh). */
export function buildHueRelics(list: Relic[]): THREE.Group | null {
  const geos: THREE.BufferGeometry[] = [];
  for (const rel of list) {
    const a = relicAngle(rel);
    for (const g of BUILD[rel.kind]()) { g.rotateY(a); g.translate(rel.cx, rel.y ?? 0, rel.cz); geos.push(g); }
  }
  if (!geos.length) return null;
  return hardSoftMeshes(geos, 'hue-relics-code', 'hue-leaf');
}
