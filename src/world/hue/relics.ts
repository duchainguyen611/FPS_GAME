import * as THREE from 'three';
import { LOTUS_JARS, RELIC_DIM, relicAngle, type Relic, type RelicKind } from './layout';
import { lotusMosaic } from './mosaic';
import { box, C, paint } from './prims';
import { hardSoftMeshes, soft } from './waterside';

/**
 * Hình đồ Huế sát tường lối đi (vị trí, hộp va chạm: layout.ts — RELICS, relicLocalBoxes). Mỗi món dựng trong
 * khung riêng: u (trục x) dọc tường, v (trục z) từ tường ra lối đi, tâm đáy ở gốc; rồi xoay + dời ra chỗ đặt.
 */
export const RELIC_COLOR = {
  basin: 0x8f9a90, basinTop: 0xb4bcae, water: 0x2c5a50, lotus: 0xd9739a, lotusPale: 0xf0c3d2,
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

/** Cánh sen nổi quanh thân tròn: `n` cánh, tâm cánh ở bán kính r, độ cao y. */
function petals(n: number, r: number, y: number, w: number, h: number, col: number): THREE.BufferGeometry[] {
  return Array.from({ length: n }, (_, k) => {
    const g = new THREE.SphereGeometry(1, 8, 6);
    g.scale(w, h, 0.06); g.translate(0, y, r); g.rotateY((k / n) * Math.PI * 2);
    return paint(g, col);
  });
}

/** Bể sen đá: chân loe, thân khắc cánh sen, miệng tròn đầy nước, lá và hoa sen nổi trên mặt. */
function beSen(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.beSen, r = D.w / 2 * 0.95, h = D.h, water = h - 0.1;
  const out = [
    lathe([[0, 0], [r * 0.8, 0], [r * 0.8, 0.12], [r * 0.62, 0.22], [r * 0.7, 0.38], [r * 0.93, 0.66], [r * 0.97, 0.98], [r, 1.04], [r, h], [r * 0.88, h], [r * 0.86, water]], K.basin, K.basinTop, 26),
    ...petals(12, r * 0.86, 0.62, 0.2, 0.26, K.basinTop),
  ];
  const band = new THREE.CylinderGeometry(r * 0.985, r * 0.985, 0.07, 26, 1, true);
  band.translate(0, 0.98, 0);
  out.push(paint(band, K.stone), cyl(0, water - 0.03, water, 0, r * 0.87, r * 0.87, K.water, 26));
  for (const [x, z, q] of [[-0.36, 0.2, 0.27], [0.3, 0.32, 0.22], [0.22, -0.34, 0.25]]) out.push(cyl(x, water, water + 0.025, z, q, q, K.leaf2, 12));
  // Hoa sen nở: nhô khỏi miệng bể nên để đạn xuyên qua như tán cây
  for (let k = 0; k < 8; k++) {
    const g = new THREE.SphereGeometry(1, 7, 5), a = (k / 8) * Math.PI * 2;
    g.scale(0.055, 0.13, 0.03); g.translate(0, 0.1, 0); g.rotateX(k % 2 ? 0.75 : 0.35); g.rotateY(a); g.translate(-0.05, water + 0.02, -0.04);
    out.push(soft(paint(g, k % 2 ? K.lotus : K.lotusPale)));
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

/** Chậu sứ men lam trên đôn đá; cây cảnh trong chậu dựng ở trees/ (relicBonsai). */
function chau(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.chau, out: THREE.BufferGeometry[] = [];
  out.push(box(-D.w / 2, 0, -D.d / 2, D.w / 2, 0.3, D.d / 2, K.stone, K.stoneTop));
  out.push(lathe([[0, 0.3], [0.38, 0.3], [0.5, 0.45], [0.55, 0.78], [0.53, 0.98], [0.56, D.h], [0.5, D.h], [0, D.h - 0.04]], K.porcelain, K.soil));
  const band = new THREE.CylinderGeometry(0.552, 0.552, 0.14, 20, 1, true);
  band.translate(0, 0.7, 0);
  out.push(paint(band, K.blue));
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

/** Đò gỗ kéo lên bờ: thân gỗ thon hai đầu, mui tre khum giữa. */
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

/** Hàng hũ sứ men lam trên bệ đá: bệ có gờ và ô chìm, hai cánh đá thấp; hũ bầu vẽ cánh sen, nắp gỗ có núm. */
function huSen(): THREE.BufferGeometry[] {
  const K = RELIC_COLOR, D = RELIC_DIM.huSen, Q = LOTUS_JARS, hw = D.w / 2, hd = D.d / 2, out: THREE.BufferGeometry[] = [];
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
    // Thân hũ; nắp rộng bằng miệng thân để hình lấp hết hộp va chạm
    const body = lathe([[0, 0], [r * 0.72, 0], [r * 0.74, 0.08], [r * 0.9, 0.24], [r, 0.52], [r * 0.98, 0.78], [r * 0.88, 0.98], [r * 0.84, 1.06]], K.porcelain, K.porcelain, 26);
    const lid = lathe([[r * 0.84, 1.06], [r, 1.1], [r, 1.17], [r * 0.84, 1.26], [r * 0.45, 1.35], [r * 0.12, 1.38]], K.lid, K.lid, 20);
    const g = [body, lid, blob(0, h - 0.07, 0, 0.1, 0.08, 0.1, K.trunk), ...petals(10, r * 0.88, 0.34, 0.2, 0.28, K.blue)];
    for (const [v, k, t] of [[0.74, 0.992, 0.05], [0.84, 0.965, 0.03]]) { const band = new THREE.CylinderGeometry(r * k, r * k, t, 26, 1, true); band.translate(0, v, 0); g.push(paint(band, K.blue)); }
    for (const q of g) { q.translate(u, y, 0); out.push(q); }
  }
  return out;
}

const BUILD: Record<RelicKind, () => THREE.BufferGeometry[]> = { beSen, chum, chau, bia, nghe, den, do: doBoat, binhPhong, huSen };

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
