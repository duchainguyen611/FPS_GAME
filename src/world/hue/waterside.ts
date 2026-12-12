import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, C, hipRoof, paint, ridgeBar, upturn } from './temple';

/**
 * Bờ Hào thành phía khu A (thay dãy nhà phố bờ tây):
 * - Trường lang: hành lang mái hai dốc võng lợp ngói đất nung (ngói ống), bờ nóc vôi khảm sành sứ, đầu kìm, hồ lô
 *   giữa nóc, đao cong bốn góc, hồi gỗ son; cột son, vách bức bàn và cửa sổ tròn, quay mặt ra hào. Đặc, không đi
 *   vào được (sau lan can hào), chỉ để nhìn.
 * - Cầu ngói: cầu có mái vắt ngang hào (kiểu cầu ngói Thanh Toàn), vách gỗ chạm hai bên, gian giữa mái hai tầng.
 *   Từ Góc hào (Thủ) và từ Đường hào (Công) đều nhìn được mặt hào, nhưng cầu chắn tầm nhìn dọc mặt nước giữa hai bên.
 * Số đo bằng mét; hộp va chạm ở watersideBoxes (layout.ts đưa vào SOLIDS).
 */
export const WATERSIDE = {
  gallery: {
    /** Mặt trước (giáp lan can hào) và hai đoạn [x sau, z0, z1]. */
    front: 48, recess: 46.6, segments: [[43.5, -33, -6], [45, -6, 0]] as [number, number, number][],
    plinth: 1.0, wallH: 4.15, eaveY: 4.2, eaveOut: 0.8, bay: 3, colR: 0.17,
    /** Mái liền cả dãy: nóc ở x ridgeX cao ridgeY, mép sau backEave, chìa qua hai đầu hồi `over`. */
    ridgeX: 46.7, ridgeY: 6.3, backEave: 44.6, over: 0.3,
    /** Nửa mặt cắt mái võng từ nóc ra mép: [khoảng cách ngang / nửa bề rộng, độ hạ / tổng độ hạ]. */
    profile: [[0, 0], [1 / 3, 0.405], [2 / 3, 0.738], [1, 1]] as [number, number][],
    tile: 0xa04a2c, tileDark: 0x6e2f1c, rib: 0x8a3c22, lime: 0xe6dfcc, gable: 0x7a1c14,
    mosaic: [0x2f6db3, 0x3f9a6a, 0xe0b23a, 0xf0ece0],
    wall: 0xd9b25c, wallTop: 0xb8913f,
  },
  bridge: {
    // Đầu tây cầu ăn vào tận vách trường lang (x 46,6): bịt khe hiên dưới mái, không nhìn dọc hiên sang bên kia
    x0: 46.6, x1: 66, z: -20, hw: 1.6, deckY: 0.85, deckT: 0.25, railH: 0.8, latticeTop: 3.5, eaveY: 3.8,
    roofHz: 2.4, roofRise: 1.5, bay: 3, piers: [54.5, 58.5, 62.5],
    mid: { x: 57, hx: 2.2, hz: 2.6, y: 5.2, rise: 1.4 },
  },
};

export interface WaterBox { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

/** Hộp va chạm (chặn người, đạn, tầm nhìn) của trường lang và cầu ngói. */
export function watersideBoxes(): WaterBox[] {
  const G = WATERSIDE.gallery, B = WATERSIDE.bridge;
  const out: WaterBox[] = [];
  for (const [xb, z0, z1] of G.segments) {
    out.push({ x0: xb, y0: 0, z0, x1: G.recess, y1: G.wallH, z1 });
    out.push({ x0: G.recess, y0: 0, z0, x1: G.front, y1: G.plinth, z1 });
  }
  // Mái liền: ba bậc ôm theo mặt cắt võng + bờ nóc
  const za = G.segments[0][1] - G.over, zb = G.segments[G.segments.length - 1][2] + G.over, ex = G.front + G.eaveOut;
  out.push({ x0: G.backEave, y0: G.eaveY - 0.25, z0: za, x1: ex + 0.06, y1: 4.6, z1: zb });
  out.push({ x0: 45.2, y0: 4.6, z0: za, x1: 48.2, y1: 5.3, z1: zb });
  out.push({ x0: 45.8, y0: 5.3, z0: za, x1: 47.6, y1: 6.1, z1: zb });
  out.push({ x0: G.ridgeX - 0.25, y0: 6.1, z0: za, x1: G.ridgeX + 0.25, y1: G.ridgeY + 0.35, z1: zb });
  out.push({ x0: B.x0, y0: 0, z0: B.z - B.hw, x1: B.x1, y1: B.eaveY, z1: B.z + B.hw });
  out.push({ x0: B.x0, y0: B.eaveY, z0: B.z - B.roofHz + 0.6, x1: B.x1, y1: B.eaveY + B.roofRise, z1: B.z + B.roofHz - 0.6 });
  return out;
}

/** Đánh dấu phần trang trí đạn xuyên qua (đèn lồng): vẽ ở lưới riêng tên vật liệu 'hue-lantern'. */
export function soft(g: THREE.BufferGeometry) { g.userData.soft = true; return g; }

/** Gộp thành hai lưới: phần cứng và phần trang trí mềm (vật liệu `softName`, bỏ qua khi dò lỗ va chạm). */
export function hardSoftMeshes(geos: THREE.BufferGeometry[], name: string, softName: string): THREE.Group {
  const grp = new THREE.Group();
  grp.name = name;
  for (const [list, mat] of [[geos.filter((g) => !g.userData.soft), name], [geos.filter((g) => g.userData.soft), softName]] as const) {
    if (!list.length) continue;
    const m = new THREE.Mesh(mergeGeometries(list as THREE.BufferGeometry[])!, new THREE.MeshLambertMaterial({ vertexColors: true }));
    (m.material as THREE.Material).name = mat;
    m.castShadow = m.receiveShadow = true;
    grp.add(m);
  }
  return grp;
}

function cyl(x: number, y0: number, y1: number, z: number, r: number, col: number) {
  const g = new THREE.CylinderGeometry(r * 0.92, r, y1 - y0, 10);
  g.translate(x, (y0 + y1) / 2, z);
  return paint(g, col);
}

/** Mặt mái theo bốn góc, tự quay mặt lên (up = true) hoặc xuống. */
function sheet(quads: THREE.Vector3[][], up: boolean, col: number) {
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if ((n.y > 0) === up) pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    else pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z);
  };
  for (const [a, b, c, d] of quads) { tri(a, b, c); tri(a, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, col, col);
}

/**
 * Mái trường lang kiểu Huế, một mái liền cả dãy: hai dốc võng (dốc ở nóc, thoải ra mép) lợp ngói đất nung với hàng
 * ngói ống, mặt dưới tối; bờ nóc trát vôi khảm sành sứ màu, hai đầu cuộn đầu kìm, giữa nóc bầu hồ lô; bờ dải vôi
 * chạy theo hai đầu hồi, cuối mỗi bờ một mũi đao cong; đầu hồi gỗ son.
 */
function galleryRoof(): THREE.BufferGeometry[] {
  const G = WATERSIDE.gallery, out: THREE.BufferGeometry[] = [];
  const z0 = G.segments[0][1] - G.over, z1 = G.segments[G.segments.length - 1][2] + G.over;
  const rx = G.ridgeX, drop = G.ridgeY - G.eaveY;
  const half = (sign: number) => (sign > 0 ? G.front + G.eaveOut - rx : rx - G.backEave);
  // Điểm mặt cắt (x, y) của một dốc, từ nóc ra mép
  const prof = (sign: number) => G.profile.map(([u, v]) => [rx + sign * u * half(sign), G.ridgeY - v * drop]);
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (const sign of [1, -1]) {
    const p = prof(sign), top: THREE.Vector3[][] = [], under: THREE.Vector3[][] = [];
    for (let k = 0; k < p.length - 1; k++) {
      const [xa, ya] = p[k], [xb, yb] = p[k + 1];
      top.push([V(xa, ya, z0), V(xb, yb, z0), V(xb, yb, z1), V(xa, ya, z1)]);
      under.push([V(xa, ya - 0.1, z0), V(xb, yb - 0.1, z0), V(xb, yb - 0.1, z1), V(xa, ya - 0.1, z1)]);
    }
    out.push(sheet(top, true, G.tile), sheet(under, false, C.tileUnder));
    // Hàng ngói ống chạy từ nóc xuống mép, cách nhau ~0,42 m
    const n = Math.round((z1 - z0 - 0.6) / 0.42);
    for (let j = 0; j <= n; j++) {
      const z = z0 + 0.3 + j * ((z1 - z0 - 0.6) / n);
      for (let k = 0; k < p.length - 1; k++) out.push(ridgeBar(V(p[k][0], p[k][1] + 0.02, z), V(p[k + 1][0], p[k + 1][1] + 0.02, z), 0.11, G.rib));
    }
    // Diềm mép mái (gỗ sậm) và bờ dải vôi theo hai đầu hồi, chân bờ dải vút thành mũi đao
    const [ex, ey] = p[p.length - 1];
    out.push(box(Math.min(ex, ex - sign * 0.12), ey - 0.2, z0, Math.max(ex, ex - sign * 0.12), ey + 0.04, z1, G.tileDark));
    for (const [zz, sz] of [[z0 + 0.12, -1], [z1 - 0.12, 1]] as const) {
      for (let k = 0; k < p.length - 1; k++) out.push(ridgeBar(V(p[k][0], p[k][1] + 0.04, zz), V(p[k + 1][0], p[k + 1][1] + 0.04, zz), 0.2, G.lime));
      out.push(...upturn(ex, ey + 0.1, zz, sign * 0.6, sz, 0.85, G.lime));
    }
  }
  // Hồi son hai đầu (lấp tam giác dưới mái, chân ngang mép mái)
  const shape = new THREE.Shape();
  const pf = prof(1), pb = prof(-1);
  shape.moveTo(pb[pb.length - 1][0], G.eaveY);
  for (let k = pb.length - 1; k >= 0; k--) shape.lineTo(pb[k][0], pb[k][1] - 0.1);
  for (let k = 1; k < pf.length; k++) shape.lineTo(pf[k][0], pf[k][1] - 0.1);
  shape.lineTo(pf[pf.length - 1][0], G.eaveY);
  for (const zc of [G.segments[0][1], G.segments[G.segments.length - 1][2]]) {
    const gab = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
    gab.translate(0, 0, zc - 0.06);
    out.push(paint(gab, G.gable, G.gable));
  }
  // Bờ nóc vôi, băng sậm dưới chân, mảnh sành sứ khảm hai mặt
  out.push(box(rx - 0.22, G.ridgeY - 0.12, z0 - 0.1, rx + 0.22, G.ridgeY + 0.32, z1 + 0.1, G.lime));
  out.push(box(rx - 0.24, G.ridgeY - 0.14, z0 - 0.1, rx + 0.24, G.ridgeY - 0.02, z1 + 0.1, G.tileDark));
  for (let z = z0 + 0.5, i = 0; z < z1 - 0.4; z += 0.55, i++) {
    const col = G.mosaic[i % G.mosaic.length];
    out.push(box(rx - 0.235, G.ridgeY + 0.06, z - 0.12, rx + 0.235, G.ridgeY + 0.22, z + 0.12, col));
  }
  // Đầu kìm: bờ nóc cuộn vút lên rồi cong vào ở hai đầu
  const curl = [[0, 0.2], [0.22, 0.42], [0.32, 0.72], [0.2, 0.95], [-0.02, 0.98], [-0.12, 0.82]];
  for (const [zc, s] of [[z0 - 0.1, -1], [z1 + 0.1, 1]] as const) {
    for (let k = 0; k < curl.length - 1; k++) {
      out.push(ridgeBar(V(rx, G.ridgeY + curl[k][1], zc + s * curl[k][0]), V(rx, G.ridgeY + curl[k + 1][1], zc + s * curl[k + 1][0]), 0.22 - k * 0.02, G.lime));
    }
    out.push(box(rx - 0.13, G.ridgeY + 0.5, zc + s * 0.2 - 0.08, rx + 0.13, G.ridgeY + 0.66, zc + s * 0.2 + 0.08, G.mosaic[0]));
  }
  // Hồ lô giữa nóc: đế vuông, hai bầu tròn, núm
  const zm = (z0 + z1) / 2;
  out.push(box(rx - 0.3, G.ridgeY + 0.32, zm - 0.3, rx + 0.3, G.ridgeY + 0.5, zm + 0.3, G.lime));
  for (const [r, y] of [[0.3, 0.8], [0.2, 1.22]]) {
    const b = new THREE.SphereGeometry(r, 12, 8);
    b.translate(rx, G.ridgeY + y, zm);
    out.push(paint(b, G.mosaic[2], G.mosaic[2]));
  }
  out.push(box(rx - 0.04, G.ridgeY + 1.4, zm - 0.04, rx + 0.04, G.ridgeY + 1.6, zm + 0.04, C.goldDark));
  // Trần hiên (che phần dưới mái nhìn từ hiên lên) và nắp tường sau phần nhô ra ngoài mái
  out.push(box(G.recess, G.eaveY - 0.15, z0 + G.over, G.front + G.eaveOut - 0.12, G.eaveY, z1 - G.over, C.tileUnder));
  for (const [xb, sz0, sz1] of G.segments) {
    if (xb < G.backEave) out.push(box(xb - 0.05, G.wallH, sz0, G.backEave + 0.1, G.wallH + 0.12, sz1, G.tileDark));
  }
  return out;
}

function gallery(xb: number, z0: number, z1: number): THREE.BufferGeometry[] {
  const G = WATERSIDE.gallery, g: THREE.BufferGeometry[] = [];
  // Thân sau (tường vàng Huế), nền hiên đá trước
  g.push(box(xb, 0, z0, G.recess, G.wallH, z1, G.wall, G.wallTop));
  g.push(box(G.recess, 0, z0, G.front, G.plinth, z1, C.stone, C.stoneTop));
  const n = Math.max(1, Math.round((z1 - z0) / G.bay)), bw = (z1 - z0) / n;
  for (let k = 0; k < n; k++) {
    const za = z0 + k * bw, zb = za + bw;
    // Vách gian: bức bàn gỗ (gian lẻ cửa sổ tròn khung vàng)
    g.push(box(G.recess - 0.02, G.plinth + 0.1, za + 0.25, G.recess + 0.06, G.eaveY - 0.35, zb - 0.25, C.door));
    g.push(box(G.recess + 0.04, G.eaveY - 0.75, za + 0.25, G.recess + 0.09, G.eaveY - 0.55, zb - 0.25, C.gold));
    if (k % 2) {
      const disc = new THREE.CylinderGeometry(0.75, 0.75, 0.08, 20);
      disc.rotateZ(Math.PI / 2); disc.translate(G.recess + 0.08, G.plinth + 1.65, (za + zb) / 2);
      g.push(paint(disc, C.gold, C.gold));
      const inner = new THREE.CylinderGeometry(0.6, 0.6, 0.09, 20);
      inner.rotateZ(Math.PI / 2); inner.translate(G.recess + 0.09, G.plinth + 1.65, (za + zb) / 2);
      g.push(paint(inner, 0x2a1810, 0x2a1810));
      for (const d of [-0.3, 0, 0.3]) {
        g.push(box(G.recess + 0.1, G.plinth + 1.05, (za + zb) / 2 + d - 0.025, G.recess + 0.13, G.plinth + 2.25, (za + zb) / 2 + d + 0.025, C.goldDark));
        g.push(box(G.recess + 0.1, G.plinth + 1.65 + d - 0.025, (za + zb) / 2 - 0.6, G.recess + 0.13, G.plinth + 1.65 + d + 0.025, (za + zb) / 2 + 0.6, C.goldDark));
      }
    } else {
      for (let j = 0; j < 3; j++) {
        const zc = za + 0.45 + (j + 0.5) * ((bw - 0.9) / 3);
        g.push(box(G.recess + 0.06, G.plinth + 0.5, zc - 0.3, G.recess + 0.1, G.eaveY - 0.95, zc + 0.3, C.lacquerDark));
      }
    }
    // Đèn lồng đỏ treo giữa gian (lưới riêng vật liệu đèn lồng: đạn xuyên qua)
    g.push(soft(cyl(G.front - 0.6, G.eaveY - 0.95, G.eaveY - 0.5, (za + zb) / 2, 0.2, 0xc8321e)));
    g.push(soft(box(G.front - 0.62, G.eaveY - 0.5, (za + zb) / 2 - 0.02, G.front - 0.58, G.eaveY - 0.15, (za + zb) / 2 + 0.02, C.goldDark)));
  }
  // Hàng cột son + xà (cột ở chỗ nối hai đoạn chỉ dựng một lần)
  const last = z1 === Math.max(...G.segments.map((sg) => sg[2]));
  for (let k = 0; k <= (last ? n : n - 1); k++) g.push(cyl(G.front - 0.4, G.plinth, G.eaveY, z0 + k * bw + (k === 0 ? 0.25 : k === n ? -0.25 : 0), G.colR, C.lacquer));
  g.push(box(G.recess, G.eaveY - 0.35, z0, G.front - 0.2, G.eaveY - 0.15, z1, C.lacquer, C.lacquerDark));
  g.push(box(G.front - 0.6, G.eaveY - 0.32, z0, G.front - 0.2, G.eaveY - 0.26, z1, C.gold));
  return g;
}

function bridge(): THREE.BufferGeometry[] {
  const B = WATERSIDE.bridge, g: THREE.BufferGeometry[] = [];
  const za = B.z - B.hw, zb = B.z + B.hw, deck = B.deckY + B.deckT;
  // Mố cầu, mặt cầu gỗ
  for (const x of B.piers) g.push(box(x - 0.45, 0, za + 0.2, x + 0.45, B.deckY, zb - 0.2, C.stone, C.stoneTop));
  g.push(box(B.x0, B.deckY, za - 0.1, B.x1, deck, zb + 0.1, 0x6b4a2e, 0x7b5a3a));
  const n = Math.round((B.x1 - B.x0) / B.bay), bw = (B.x1 - B.x0) / n;
  for (const [z, s] of [[za, -1], [zb, 1]] as const) {
    // Lan can gỗ thấp, vách song trên, viền vàng
    g.push(box(B.x0, deck, z - 0.06, B.x1, deck + B.railH, z + 0.06, 0x4a2a1a));
    g.push(box(B.x0, deck + B.railH, z - 0.1, B.x1, deck + B.railH + 0.08, z + 0.1, C.lacquer));
    for (let k = 0; k < n; k++) {
      const xa = B.x0 + k * bw + 0.2, xb = xa + bw - 0.4;
      g.push(box(xa, deck + B.railH + 0.08, z - 0.04, xb, B.latticeTop, z + 0.04, 0x2a1810));
      // Song chéo vàng
      for (let j = 1; j < 6; j++) g.push(box(xa + (j / 6) * (xb - xa) - 0.03, deck + B.railH + 0.1, z + s * 0.05 - 0.02, xa + (j / 6) * (xb - xa) + 0.03, B.latticeTop - 0.02, z + s * 0.05 + 0.02, C.goldDark));
      for (let j = 1; j < 4; j++) {
        const y = deck + B.railH + 0.08 + (j / 4) * (B.latticeTop - deck - B.railH - 0.08);
        g.push(box(xa, y - 0.03, z + s * 0.05 - 0.02, xb, y + 0.03, z + s * 0.05 + 0.02, C.goldDark));
      }
    }
    g.push(box(B.x0, B.latticeTop, z - 0.08, B.x1, B.eaveY, z + 0.08, C.lacquer, C.lacquerDark));
    g.push(box(B.x0, B.latticeTop + 0.06, z + s * 0.09 - 0.02, B.x1, B.latticeTop + 0.16, z + s * 0.09 + 0.02, C.gold));
    for (let k = 0; k <= n; k++) g.push(cyl(B.x0 + k * bw + (k === 0 ? 0.2 : k === n ? -0.2 : 0), deck, B.eaveY, z, 0.15, C.lacquer));
  }
  // Mái chính nóc dọc x, đầu đao bốn góc
  const hx = (B.x1 - B.x0) / 2, cx = (B.x0 + B.x1) / 2;
  g.push(...hipRoof(cx, B.z, B.eaveY, hx, B.roofHz, B.eaveY + B.roofRise, hx - 1.4, 0.01, C.tile, C.tileUnder));
  g.push(ridgeBar(new THREE.Vector3(B.x0 + 1.4, B.eaveY + B.roofRise, B.z), new THREE.Vector3(B.x1 - 1.4, B.eaveY + B.roofRise, B.z), 0.28, C.tileDark));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.push(...upturn(cx + sx * hx, B.eaveY, B.z + sz * B.roofHz, sx * 0.4, sz, 0.9));
  // Gian giữa: cổ diêm + mái tầng hai
  const M = B.mid;
  g.push(box(M.x - M.hx + 0.6, B.eaveY + 0.8, B.z - M.hz + 1.0, M.x + M.hx - 0.6, M.y, B.z + M.hz - 1.0, C.lacquer, C.lacquerDark));
  g.push(...hipRoof(M.x, B.z, M.y, M.hx, M.hz, M.y + M.rise, 0.5, 0.01, C.tile, C.tileUnder));
  g.push(ridgeBar(new THREE.Vector3(M.x - 0.5, M.y + M.rise, B.z), new THREE.Vector3(M.x + 0.5, M.y + M.rise, B.z), 0.26, C.tileDark));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.push(...upturn(M.x + sx * M.hx, M.y, B.z + sz * M.hz, sx, sz, 0.8));
  const gourd = new THREE.SphereGeometry(0.22, 10, 8);
  gourd.translate(M.x, M.y + M.rise + 0.4, B.z);
  g.push(paint(gourd, C.gold, C.gold));
  // Cửa son nhỏ trên mặt tường thành ở đầu cầu
  g.push(box(B.x1 - 0.06, deck, za + 0.4, B.x1 + 0.02, B.latticeTop - 0.2, zb - 0.4, C.door));
  g.push(box(B.x1 - 0.08, B.latticeTop - 0.2, za + 0.25, B.x1 + 0.02, B.latticeTop + 0.05, zb - 0.25, C.gold));
  return g;
}

/** Sen và cá koi phủ khắp Hào thành (nước kín tới chân trường lang). */
export const MOAT_LIFE = {
  x0: 48.5, x1: 65.5, z0: -61, z1: 2.6, waterY: 0.3,
  /** Không đặt lá sen dưới cầu ngói. */
  bridge: [-22.2, -17.8] as [number, number],
  clusters: 34, perCluster: [5, 11] as [number, number], flowerChance: 0.28,
  koi: 40, koiY: 0.17, koiLen: 0.5,
  leaf: [0x3f7a3a, 0x4d8a42, 0x35693a], petal: 0xf090b4, heart: 0xf2d24a,
  koiColors: [0xff7a1a, 0xf5f0e6, 0xd8361e, 0xffb13a],
};
const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

function lotus(): THREE.BufferGeometry[] {
  const L = MOAT_LIFE, out: THREE.BufferGeometry[] = [];
  for (let c = 0; c < L.clusters; c++) {
    const cx = L.x0 + rnd(c, 1) * (L.x1 - L.x0), cz = L.z0 + rnd(c, 2) * (L.z1 - L.z0);
    const n = L.perCluster[0] + Math.floor(rnd(c, 3) * (L.perCluster[1] - L.perCluster[0]));
    for (let j = 0; j < n; j++) {
      const id = c * 31 + j;
      const a = rnd(id, 4) * Math.PI * 2, d = rnd(id, 5) * 2.2;
      const x = Math.min(L.x1, Math.max(L.x0, cx + Math.cos(a) * d)), z = Math.min(L.z1, Math.max(L.z0, cz + Math.sin(a) * d));
      if (z > L.bridge[0] && z < L.bridge[1]) continue;
      const r = 0.28 + rnd(id, 6) * 0.32, notch = 0.35;
      // Lá sen: đĩa mỏng có khe hình nêm, nổi sát mặt nước
      const pad = new THREE.CylinderGeometry(r, r, 0.02, 14, 1, false, notch / 2, Math.PI * 2 - notch);
      pad.rotateY(rnd(id, 7) * Math.PI * 2);
      pad.translate(x, L.waterY + 0.025 + j * 0.0015, z);
      out.push(soft(paint(pad, L.leaf[j % 3])));
      if (rnd(id, 8) < L.flowerChance) {
        // Hoa sen: búp cánh hồng nhô trên cuống ngắn, nhụy vàng
        const fx = x + 0.08, fz = z - 0.05, fy = L.waterY + 0.14 + rnd(id, 9) * 0.14;
        for (let k = 0; k < 6; k++) {
          const petal = new THREE.ConeGeometry(0.06, 0.2, 5);
          petal.translate(0, 0.1, 0); petal.rotateZ(0.5); petal.rotateY((k / 6) * Math.PI * 2);
          petal.translate(fx, fy, fz);
          out.push(soft(paint(petal, L.petal, L.petal)));
        }
        const heart = new THREE.SphereGeometry(0.045, 6, 4);
        heart.translate(fx, fy + 0.06, fz);
        out.push(soft(paint(heart, L.heart, L.heart)));
        const stem = new THREE.CylinderGeometry(0.012, 0.012, fy - L.waterY, 4);
        stem.translate(fx, (fy + L.waterY) / 2, fz);
        out.push(soft(paint(stem, L.leaf[0])));
      }
    }
  }
  return out;
}

/** Đàn cá koi bơi vòng khắp hào (mỗi con một vòng elip riêng, quay đầu theo hướng bơi). */
export function buildMoatKoi(): THREE.InstancedMesh {
  const L = MOAT_LIFE, len = L.koiLen;
  const body = new THREE.SphereGeometry(1, 10, 6);
  body.scale(len * 0.18, len * 0.12, len * 0.5);
  const tail = new THREE.ConeGeometry(len * 0.16, len * 0.32, 4);
  tail.rotateX(-Math.PI / 2); tail.scale(1, 0.25, 1); tail.translate(0, 0, -len * 0.62);
  const fin = new THREE.BoxGeometry(len * 0.5, 0.01, len * 0.12);
  fin.translate(0, -0.01, len * 0.1);
  const parts = [body, tail, fin].map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; });
  const mesh = new THREE.InstancedMesh(mergeGeometries(parts)!, new THREE.MeshLambertMaterial({ color: 0xffffff }), L.koi);
  (mesh.material as THREE.Material).name = 'h2_koi';
  mesh.name = 'hue-moat-koi';
  mesh.frustumCulled = false;   // cá bơi khắp hào: hình gốc ở gốc toạ độ, không cắt khung nhìn theo nó
  const fish = Array.from({ length: L.koi }, (_, i) => {
    const rx = 0.8 + rnd(i, 11) * 3.2, rz = 2 + rnd(i, 12) * 9;
    return {
      cx: L.x0 + rx + 0.3 + rnd(i, 13) * (L.x1 - L.x0 - 2 * rx - 0.6),
      cz: L.z0 + rz + rnd(i, 14) * (L.z1 - L.z0 - 2 * rz),
      rx, rz, w: (0.08 + rnd(i, 15) * 0.12) * (rnd(i, 16) < 0.5 ? -1 : 1), ph: rnd(i, 17) * Math.PI * 2, y: L.koiY - rnd(i, 18) * 0.08,
    };
  });
  fish.forEach((_, i) => mesh.setColorAt(i, new THREE.Color(L.koiColors[i % L.koiColors.length])));
  const o = new THREE.Object3D();
  const place = (t: number) => {
    fish.forEach((f, i) => {
      const a = f.ph + f.w * t;
      o.position.set(f.cx + f.rx * Math.cos(a), f.y, f.cz + f.rz * Math.sin(a));
      // Hướng bơi = đạo hàm vị trí theo thời gian
      const dx = -f.rx * Math.sin(a) * f.w, dz = f.rz * Math.cos(a) * f.w;
      o.rotation.set(0, Math.atan2(dx, dz), Math.sin(t * 6 + i) * 0.06);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  place(0);
  let last = -1;
  mesh.onBeforeRender = () => {
    const t = performance.now() / 1000;
    if (t - last < 1 / 30) return;   // 30 lần / giây đủ mượt cho cá bơi chậm
    last = t; place(t);
  };
  return mesh;
}

/** Hình trường lang + cầu ngói gộp một khối (màu theo đỉnh). */
export function buildWaterside(): THREE.Group {
  const geos: THREE.BufferGeometry[] = [];
  const segs = WATERSIDE.gallery.segments;
  for (const [xb, z0, z1] of segs) geos.push(...gallery(xb, z0, z1));
  // Một mái liền hai dốc cho cả dãy (mép sau x 44,6 chỉ chìa 0,4 m qua tường đoạn nam, không thành cánh trên Hố hào)
  geos.push(...galleryRoof());
  geos.push(...lotus());
  geos.push(...bridge());
  const grp = hardSoftMeshes(geos, 'hue-waterside', 'hue-lantern');
  grp.add(buildMoatKoi());
  return grp;
}
