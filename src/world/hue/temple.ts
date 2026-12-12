import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Chính điện Sân Điện (khu A, Huế v4) dựng theo dáng Thế Miếu trong Đại Nội Huế (thu nhỏ cho vừa bệ đá), thay khối
 * điện đỏ mái nâu của bản cũ:
 * - nền đá thấp trên bệ, hàng hiên cột gỗ sơn son phía trước (mặt tây, nhìn ra Sân Điện), cột quanh hai đầu hồi;
 * - thân điện vách gỗ đỏ son, cửa bức bàn khung vàng;
 * - mái "trùng thiềm điệp ốc": hai tầng mái ngói hoàng lưu ly (vàng) chồng nhau, giữa là dải cổ diêm có ô hộc;
 * - đầu đao cong vút ở các góc mái, bờ nóc có "lưỡng long chầu nhật" (hai rồng chầu mặt trời ở giữa).
 *
 * Đo theo khung riêng: nền ở y 0, tâm ở gốc, mặt tiền quay về −x. Bệ đá đặc (layout.ts, đỉnh 3,6 m) là của khu A;
 * người không lên được bệ nên va chạm chỉ cần ba hộp bao (templeBoxes).
 *
 * Cũng ở đây: Hiển Lâm Các (gác ba tầng mái trước Thế Miếu) làm công trình nền xa (landmarks.ts).
 */
export const TEMPLE = {
  /** Tâm và cao độ nền trong khung riêng. */
  cx: 0, cz: 0, y: 0,
  /** Nền đá (nửa cạnh x, z) và độ dày. */
  base: { hx: 5.6, hz: 9.3, h: 0.25 },
  /** Hàng cột: khung cột (nửa cạnh), bước cột, bán kính, chiều cao tới đầu cột. */
  cols: { hx: 4.7, hz: 8.5, stepZ: 2.125, stepX: 2.35, r: 0.17, h: 3.3 },
  /** Thân điện (lùi sau hiên trước 1,3 m). */
  hall: { x0: -3.4, x1: 4.5, hz: 8.4 },
  /** Mái dưới: mép giọt (nửa cạnh) ở độ cao chân mái → vai mái. */
  roof1: { hx: 6.3, hz: 10.1, rise: 1.5, inHx: 4.0, inHz: 7.6 },
  /** Cổ diêm giữa hai tầng mái. */
  band: { hx: 3.9, hz: 7.5, h: 0.95 },
  /** Mái trên: mép giọt, nóc chạy dọc z dài 2·ridgeHz, cao thêm `rise`. */
  roof2: { hx: 5.0, hz: 8.6, rise: 2.6, ridgeHz: 5.0 },
} as const;

const T = TEMPLE;
const BASE_TOP = T.y + T.base.h;
const EAVE1 = BASE_TOP + T.cols.h;
const SHOULDER1 = EAVE1 + T.roof1.rise;
const EAVE2 = SHOULDER1 + T.band.h;
const RIDGE = EAVE2 + T.roof2.rise;

/** Hộp va chạm của điện (thân + mái dưới + mái trên), khi đặt nền ở (cx, y, cz), mặt tiền quay về −x. */
export function templeBoxes(cx: number, y: number, cz: number): { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }[] {
  return [
    { x0: cx - T.cols.hx - 0.2, y0: y, z0: cz - T.cols.hz - 0.2, x1: cx + T.cols.hx + 0.2, y1: y + EAVE1, z1: cz + T.cols.hz + 0.2 },
    { x0: cx - T.roof1.hx, y0: y + EAVE1, z0: cz - T.roof1.hz, x1: cx + T.roof1.hx, y1: y + EAVE2, z1: cz + T.roof1.hz },
    { x0: cx - T.roof2.hx, y0: y + EAVE2, z0: cz - T.roof2.hz, x1: cx + T.roof2.hx, y1: y + RIDGE + 0.4, z1: cz + T.roof2.hz },
  ];
}

export const C = {
  stone: 0xb9b2a2, stoneTop: 0xcfc8b6,
  lacquer: 0x8e1f16, lacquerDark: 0x5e140e,
  gold: 0xd6a63a, goldDark: 0x9a7424,
  tile: 0xd9a52b, tileDark: 0xa87a1c, tileUnder: 0x4a2a18,
  door: 0x6e1a12, plaster: 0xd8c9a2,
  dragon: 0x3f8a6a, sun: 0xf0c040,
};

/** Tô màu theo đỉnh (mặt hướng lên dùng `top`), bỏ uv để gộp được với hình khác. */
export function paint(g: THREE.BufferGeometry, side: number, top = side): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  n.deleteAttribute('uv');
  if (!n.getAttribute('normal')) n.computeVertexNormals();
  const nor = n.getAttribute('normal'), cs = new THREE.Color(side), ct = new THREE.Color(top);
  const arr = new Float32Array(nor.count * 3);
  for (let i = 0; i < nor.count; i++) {
    const c = nor.getY(i) > 0.5 ? ct : cs;
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return n;
}

export function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, side: number, top = side) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return paint(g, side, top);
}

/**
 * Mái tứ giác: mép giọt (hình chữ nhật nửa cạnh hx × hz ở y0) lên vai mái (nửa cạnh ix × iz ở y1). ix = 0 là mái
 * có nóc chạy dọc z. Mặt trên màu ngói, thêm mặt dưới tối (nhìn từ dưới hiên lên).
 */
export function hipRoof(cx: number, cz: number, y0: number, hx: number, hz: number, y1: number, ix: number, iz: number, top: number, under: number) {
  const o = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => new THREE.Vector3(cx + x, y0, cz + z));
  const i = [[-ix, -iz], [ix, -iz], [ix, iz], [-ix, iz]].map(([x, z]) => new THREE.Vector3(cx + x, y1, cz + z));
  const pos: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    // Mặt ngoài nhìn lên trên/ra ngoài: thứ tự ngược chiều kim đồng hồ nhìn từ ngoài
    tri(o[k], i[k2], o[k2]); tri(o[k], i[k], i[k2]);
  }
  if (ix > 0) { tri(i[0], i[2], i[1]); tri(i[0], i[3], i[2]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  const topG = paint(g, top, top);
  // Mặt dưới mái (gầm hiên): đáy phẳng ở mép giọt, hơi dày
  const underG = box(cx - hx, y0 - 0.18, cz - hz, cx + hx, y0, cz + hz, under, under);
  // Diềm mái (viền mép giọt, ngói ống màu sẫm hơn)
  const fascia = [
    box(cx - hx - 0.05, y0 - 0.22, cz - hz - 0.05, cx + hx + 0.05, y0 + 0.06, cz - hz + 0.12, C.tileDark),
    box(cx - hx - 0.05, y0 - 0.22, cz + hz - 0.12, cx + hx + 0.05, y0 + 0.06, cz + hz + 0.05, C.tileDark),
    box(cx - hx - 0.05, y0 - 0.22, cz - hz, cx - hx + 0.12, y0 + 0.06, cz + hz, C.tileDark),
    box(cx + hx - 0.12, y0 - 0.22, cz - hz, cx + hx + 0.05, y0 + 0.06, cz + hz, C.tileDark),
  ];
  return [topG, underG, ...fascia];
}

/** Bờ (sống) mái nối hai điểm: thanh vuông màu ngói sẫm. */
export function ridgeBar(a: THREE.Vector3, b: THREE.Vector3, w: number, col: number) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.BoxGeometry(w, w, L);
  g.lookAt(d);
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2 + w * 0.3, (a.z + b.z) / 2);
  return paint(g, col, col);
}

/** Đầu đao: mũi cong vút lên ở góc mái, hướng chéo ra ngoài (dx, dz = ±1). */
export function upturn(x: number, y: number, z: number, dx: number, dz: number, len: number, col = C.tileDark) {
  // Một chuỗi thanh nối liền nhau theo đường cong p(t) = góc + hướng·len·t + lên·0,55·len·t², bắt đầu lùi vào trong
  // mép mái một đoạn (t < 0) để chân đao ăn vào góc diềm, không có khe hở nào giữa các đoạn
  const out: THREE.BufferGeometry[] = [];
  const dir = new THREE.Vector3(dx, 0, dz).normalize();
  const at = (t: number) => new THREE.Vector3(x, y - 0.08, z).addScaledVector(dir, len * t).add(new THREE.Vector3(0, 0.55 * len * Math.max(t, 0) ** 2, 0));
  const ts = [-0.25, 0.1, 0.35, 0.6, 0.82, 1];
  for (let k = 0; k < ts.length - 1; k++) out.push(ridgeBar(at(ts[k]), at(ts[k + 1]), 0.24 - k * 0.03, col));
  return out;
}

/** Rồng chầu ở đầu bờ nóc (thân uốn lượn bằng các khối, đầu ngóc về phía mặt trời ở giữa), sign = hướng về tâm. */
function dragon(x: number, y: number, z: number, sign: 1 | -1) {
  const out: THREE.BufferGeometry[] = [];
  const pts = [[0, 0], [0.35, 0.25], [0.7, 0.55], [1.0, 0.75], [1.3, 0.7], [1.55, 0.95], [1.75, 1.2]];
  for (let k = 0; k < pts.length - 1; k++) {
    const a = new THREE.Vector3(x, y + pts[k][1], z + sign * pts[k][0]);
    const b = new THREE.Vector3(x, y + pts[k + 1][1], z + sign * pts[k + 1][0]);
    out.push(ridgeBar(a, b, 0.24 - k * 0.015, C.dragon));
  }
  // Đầu rồng, bờm vàng, đuôi cuộn ở chân
  const hx = x, hy = y + 1.28, hz = z + sign * 1.85;
  out.push(box(hx - 0.16, hy - 0.12, hz - 0.2, hx + 0.16, hy + 0.14, hz + 0.2, C.dragon));
  out.push(box(hx - 0.04, hy + 0.14, hz - 0.12, hx + 0.04, hy + 0.36, hz + 0.08, C.gold));
  // Đuôi cuộn: chân cắm xuống tới mặt mái (mái dốc dần ra ngoài đầu nóc)
  out.push(box(x - 0.06, y - 0.6, z - sign * 0.25 - 0.12, x + 0.06, y + 0.5, z - sign * 0.25 + 0.12, C.dragon));
  return out;
}

/** Mặt trời (mặt nhật) giữa bờ nóc: đĩa vàng trên đế, tia lửa quanh. */
function sun(x: number, y: number, z: number) {
  const out: THREE.BufferGeometry[] = [];
  out.push(box(x - 0.15, y, z - 0.25, x + 0.15, y + 0.35, z + 0.25, C.goldDark));
  const disc = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20);
  disc.rotateZ(Math.PI / 2);
  disc.translate(x, y + 0.85, z);
  out.push(paint(disc, C.sun, C.sun));
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const g = new THREE.BoxGeometry(0.08, 0.26, 0.08);
    g.translate(0, 0.55, 0);
    g.rotateX(a);
    g.translate(x, y + 0.85, z);
    out.push(paint(g, C.gold, C.gold));
  }
  return out;
}

/** Hình điện gộp một khối (position, normal, color theo đỉnh; không uv): nền ở y 0, tâm ở gốc, mặt tiền quay về −x. */
export function templeGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  const { cx, cz } = T;
  // Nền đá + bậc thềm đá viền
  g.push(box(cx - T.base.hx, T.y, cz - T.base.hz, cx + T.base.hx, BASE_TOP, cz + T.base.hz, C.stone, C.stoneTop));
  g.push(box(cx - T.base.hx - 0.25, T.y, cz - T.base.hz - 0.25, cx + T.base.hx + 0.25, T.y + 0.1, cz + T.base.hz + 0.25, C.stone, C.stoneTop));
  // Cột: hàng hiên trước (tây) và sau, cột hai đầu hồi
  const col = (x: number, z: number) => {
    const c = new THREE.CylinderGeometry(T.cols.r, T.cols.r * 1.08, T.cols.h, 10);
    c.translate(x, BASE_TOP + T.cols.h / 2, z);
    g.push(paint(c, C.lacquer, C.lacquer));
    g.push(box(x - 0.24, BASE_TOP, z - 0.24, x + 0.24, BASE_TOP + 0.16, z + 0.24, C.stone, C.stoneTop));   // chân tảng
    g.push(box(x - 0.2, EAVE1 - 0.35, z - 0.2, x + 0.2, EAVE1 - 0.2, z + 0.2, C.gold));                   // đầu cột
  };
  for (let z = -T.cols.hz; z <= T.cols.hz + 1e-6; z += T.cols.stepZ) { col(cx - T.cols.hx, cz + z); col(cx + T.cols.hx, cz + z); }
  for (let x = -T.cols.hx + T.cols.stepX; x < T.cols.hx - 1e-6; x += T.cols.stepX) { col(cx + x, cz - T.cols.hz); col(cx + x, cz + T.cols.hz); }
  // Xà đầu cột chạy quanh (đỏ son, viền vàng)
  const bx = T.cols.hx + 0.15, bz = T.cols.hz + 0.15, y0 = EAVE1 - 0.2, y1 = EAVE1;
  g.push(box(cx - bx, y0, cz - bz, cx + bx, y1, cz - bz + 0.3, C.lacquerDark), box(cx - bx, y0, cz + bz - 0.3, cx + bx, y1, cz + bz, C.lacquerDark));
  g.push(box(cx - bx, y0, cz - bz, cx - bx + 0.3, y1, cz + bz, C.lacquerDark), box(cx + bx - 0.3, y0, cz - bz, cx + bx, y1, cz + bz, C.lacquerDark));
  g.push(box(cx - bx - 0.02, y0 - 0.12, cz - bz, cx - bx + 0.3, y0, cz + bz, C.gold));
  // Thân điện: vách gỗ đỏ son, trên có dải vàng
  const hx0 = cx + T.hall.x0, hx1 = cx + T.hall.x1, hz = T.hall.hz;
  g.push(box(hx0, BASE_TOP, cz - hz, hx1, EAVE1 - 0.2, cz + hz, C.lacquer, C.lacquerDark));
  g.push(box(hx0 - 0.03, EAVE1 - 0.75, cz - hz - 0.03, hx1 + 0.03, EAVE1 - 0.55, cz + hz + 0.03, C.gold));
  // Cửa bức bàn mặt tiền: 7 gian, khung vàng, cánh gỗ sẫm, ô song phía trên
  const bays = 7, bayW = (2 * hz) / bays;
  for (let k = 0; k < bays; k++) {
    const z0 = cz - hz + k * bayW + 0.18, z1 = z0 + bayW - 0.36, xf = hx0 - 0.04;
    g.push(box(xf - 0.03, BASE_TOP + 0.15, z0 - 0.08, xf + 0.02, EAVE1 - 0.85, z1 + 0.08, C.gold));
    g.push(box(xf - 0.06, BASE_TOP + 0.25, z0, xf - 0.01, EAVE1 - 1.6, z1, C.door));
    for (let j = 0; j < 4; j++) {
      const zz = z0 + ((j + 0.5) / 4) * (z1 - z0);
      g.push(box(xf - 0.07, EAVE1 - 1.5, zz - 0.06, xf - 0.02, EAVE1 - 0.95, zz + 0.06, C.goldDark));
    }
  }
  // Vách hồi hai đầu: ô hộc vàng
  for (const s of [-1, 1]) {
    const zf = cz + s * (hz + 0.03);
    for (let k = 0; k < 3; k++) {
      const x0 = hx0 + 0.5 + k * ((hx1 - hx0 - 1) / 3), x1 = x0 + (hx1 - hx0 - 1) / 3 - 0.4;
      g.push(box(x0, BASE_TOP + 0.8, zf - 0.03, x1, EAVE1 - 1.2, zf + 0.03, C.lacquerDark));
      g.push(box(x0 + 0.15, EAVE1 - 1.1, zf - 0.04, x1 - 0.15, EAVE1 - 0.85, zf + 0.04, C.gold));
    }
  }
  // Mái dưới (tầng 1)
  g.push(...hipRoof(cx, cz, EAVE1, T.roof1.hx, T.roof1.hz, SHOULDER1, T.roof1.inHx, T.roof1.inHz, C.tile, C.tileUnder));
  // Cổ diêm: dải gỗ đỏ có ô hộc vàng
  g.push(box(cx - T.band.hx, SHOULDER1 - 0.05, cz - T.band.hz, cx + T.band.hx, EAVE2, cz + T.band.hz, C.lacquer, C.lacquerDark));
  for (let z = -T.band.hz + 0.6; z < T.band.hz - 0.4; z += 1.25) {
    for (const s of [-1, 1]) g.push(box(cx + s * (T.band.hx + 0.02) - 0.03, SHOULDER1 + 0.2, cz + z, cx + s * (T.band.hx + 0.02) + 0.03, EAVE2 - 0.2, cz + z + 0.8, C.gold));
  }
  // Mái trên (tầng 2), nóc dọc z
  g.push(...hipRoof(cx, cz, EAVE2, T.roof2.hx, T.roof2.hz, RIDGE, 0, T.roof2.ridgeHz, C.tile, C.tileUnder));
  // Bờ nóc, bờ dải (bốn sống mái chéo) mái trên; bờ góc mái dưới
  const r0 = new THREE.Vector3(cx, RIDGE, cz - T.roof2.ridgeHz), r1 = new THREE.Vector3(cx, RIDGE, cz + T.roof2.ridgeHz);
  g.push(ridgeBar(r0, r1, 0.34, C.tileDark));
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const top = sz < 0 ? r0 : r1;
    g.push(ridgeBar(top, new THREE.Vector3(cx + sx * T.roof2.hx, EAVE2, cz + sz * T.roof2.hz), 0.22, C.tileDark));
    g.push(ridgeBar(new THREE.Vector3(cx + sx * T.roof1.inHx, SHOULDER1, cz + sz * T.roof1.inHz),
      new THREE.Vector3(cx + sx * T.roof1.hx, EAVE1, cz + sz * T.roof1.hz), 0.2, C.tileDark));
    // Đầu đao hai tầng mái
    g.push(...upturn(cx + sx * T.roof2.hx, EAVE2, cz + sz * T.roof2.hz, sx, sz, 1.1));
    g.push(...upturn(cx + sx * T.roof1.hx, EAVE1, cz + sz * T.roof1.hz, sx, sz, 1.2));
  }
  // Lưỡng long chầu nhật
  g.push(...dragon(cx, RIDGE + 0.2, cz - T.roof2.ridgeHz - 0.1, 1), ...dragon(cx, RIDGE + 0.2, cz + T.roof2.ridgeHz + 0.1, -1));
  g.push(...sun(cx, RIDGE + 0.25, cz));
  return mergeGeometries(g)!;
}

/** Chính điện đặt trên bệ Sân Điện: nền ở (cx, y, cz), mặt tiền quay về −x (nhìn ra giữa sân). */
export function buildHueTemple(cx: number, y: number, cz: number): THREE.Mesh {
  const geo = templeGeometry();
  geo.translate(cx, y, cz);
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = 'hue-temple';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/**
 * Hiển Lâm Các: gác gỗ ba tầng mái đứng trước Thế Miếu — tầng dưới có hiên cột vây quanh, hai tầng trên thu nhỏ dần,
 * mái ngói vàng có đầu đao, nóc có bầu rượu (hồ lô) đồng. Khung riêng: nền ở y 0, tâm ở gốc, mặt tiền quay về +z.
 * Kích thước thật ~13 × 10 m, cao ~17 m.
 */
export function pavilionGeometry(): THREE.BufferGeometry {
  const g: THREE.BufferGeometry[] = [];
  g.push(box(-7.2, 0, -5.6, 7.2, 0.9, 5.6, C.stone, C.stoneTop));
  g.push(box(-7.8, 0, -6.2, 7.8, 0.3, 6.2, C.stone, C.stoneTop));
  // [nửa cạnh x, nửa cạnh z của thân; chân tầng; cao thân; mái nhô; mái cao]
  const tiers: [number, number, number, number, number, number][] = [
    [5.2, 3.9, 0.9, 4.2, 1.6, 1.5],
    [3.9, 2.9, 0, 2.6, 1.4, 1.3],
    [2.8, 2.1, 0, 2.3, 1.3, 2.2],
  ];
  let y = 0.9;
  tiers.forEach(([hx, hz, , h, over, rise], i) => {
    // Hiên cột tầng dưới: cột sơn son vây quanh thân
    if (i === 0) {
      for (let x = -hx - 0.9; x <= hx + 0.9 + 1e-6; x += (2 * hx + 1.8) / 6)
        for (const z of [-hz - 0.9, hz + 0.9]) {
          const c = new THREE.CylinderGeometry(0.2, 0.22, h, 10); c.translate(x, y + h / 2, z); g.push(paint(c, C.lacquer));
        }
      for (const x of [-hx - 0.9, hx + 0.9]) for (let z = -hz + 0.5; z < hz; z += (2 * hz - 1) / 3) {
        const c = new THREE.CylinderGeometry(0.2, 0.22, h, 10); c.translate(x, y + h / 2, z); g.push(paint(c, C.lacquer));
      }
    }
    g.push(box(-hx, y, -hz, hx, y + h, hz, C.lacquer, C.lacquerDark));
    // Cửa bức bàn mặt tiền và mặt sau, viền vàng dưới chân mái
    for (const sz of [-1, 1]) for (let k = 0; k < 4; k++) {
      const x0 = -hx + 0.35 + k * ((2 * hx - 0.7) / 4), x1 = x0 + (2 * hx - 0.7) / 4 - 0.25;
      g.push(box(x0, y + 0.3, sz * hz - 0.04, x1, y + h - 0.6, sz * hz + 0.04, C.door));
      g.push(box(x0, y + h - 0.5, sz * hz - 0.05, x1, y + h - 0.25, sz * hz + 0.05, C.gold));
    }
    const ex = hx + over + (i === 0 ? 0.9 : 0), ez = hz + over + (i === 0 ? 0.9 : 0);
    const top = y + h + rise, last = i === tiers.length - 1;
    g.push(...hipRoof(0, 0, y + h, ex, ez, top, last ? 1.2 : hx * 0.75, last ? 0.01 : hz * 0.75, i === 1 ? 0x3f7a52 : C.tile, C.tileUnder));
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.push(...upturn(sx * ex, y + h, sz * ez, sx, sz, 1.2));
    y = top - 0.1;
  });
  // Bờ nóc và hồ lô đồng trên đỉnh
  g.push(ridgeBar(new THREE.Vector3(-1.3, y + 0.1, 0), new THREE.Vector3(1.3, y + 0.1, 0), 0.3, C.tileDark));
  const gourd = [[0.3, 0.5], [0.42, 1.0], [0.2, 1.25], [0.3, 1.6], [0.06, 2.1]];
  let gy = y + 0.2;
  for (const [r, h] of gourd) {
    const c = new THREE.SphereGeometry(r, 10, 8); c.translate(0, gy + r, 0); g.push(paint(c, C.gold));
    gy = y + 0.2 + h - r;
  }
  return mergeGeometries(g)!;
}
