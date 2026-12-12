import * as THREE from 'three';
import { RELIC_DIM, relicAngle, type Relic, type RelicKind } from './layout';
import { box, paint, ridgeBar } from './temple';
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

const BUILD: Record<RelicKind, () => THREE.BufferGeometry[]> = { vac, chum, chau, bia, nghe, den, do: doBoat };

/** Hình tất cả đồ Huế trên lối đi, gộp một khối (màu theo đỉnh). */
export function buildHueRelics(list: Relic[]): THREE.Group | null {
  const geos: THREE.BufferGeometry[] = [];
  for (const rel of list) {
    const a = relicAngle(rel);
    for (const g of BUILD[rel.kind]()) { g.rotateY(a); g.translate(rel.cx, 0, rel.cz); geos.push(g); }
  }
  if (!geos.length) return null;
  return hardSoftMeshes(geos, 'hue-relics-code', 'hue-leaf');
}
