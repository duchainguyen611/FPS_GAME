import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { enamelFrieze, lotusCrest, place } from './mosaic';
import { box, C, hipRoof, paint, ridgeBar, upturn } from './prims';

export { box, C, hipRoof, paint, ridgeBar, upturn } from './prims';

/**
 * Chính điện Sân Điện (khu A, Huế v4), kiểu dáng HƯ CẤU, không chép công trình có thật nào (người dùng 2026-12-30):
 * - nền đá thấp trên bệ, hàng hiên cột gỗ nâu phía trước (mặt tây, nhìn ra Sân Điện), cột quanh hai đầu hồi;
 * - thân điện tường vôi ngà, mỗi gian một bộ cửa gỗ bốn cánh, nửa trên là song gỗ dán giấy;
 * - hai tầng mái ngói đất nung võng nhẹ có hàng ngói ống, giữa là dải ô pháp lam; bờ mái quét vôi khảm men, đầu đao cong;
 * - giữa bờ nóc là bông sen khảm sành.
 *
 * Đo theo khung riêng: nền ở y 0, tâm ở gốc, mặt tiền quay về −x. Bệ đá đặc (layout.ts, đỉnh 3,6 m) là của khu A;
 * người không lên được bệ nên va chạm chỉ cần ba hộp bao (templeBoxes).
 *
 * Cũng ở đây: gác ba tầng mái (pavilionGeometry) của cảnh nền xa cũ (landmarks.ts, không còn dùng).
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
  /** Dải gỗ giữa hai tầng mái. */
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

/** Mặt cắt mái võng: [phần đường từ mép vào nóc, phần độ cao]. */
const SAG: [number, number][] = [[0, 0], [0.5, 0.4], [1, 1]];

/**
 * Mái ngói đất nung võng nhẹ, tham số như {@link hipRoof}: hai đoạn dốc, hàng ngói ống chạy từ mép lên nóc, bờ dải quét
 * vôi ở bốn sống mái, đầu đao dài `tip` ở bốn góc.
 */
export function tiledRoof(cx: number, cz: number, y0: number, hx: number, hz: number, y1: number, ix: number, iz: number, tip: number): THREE.BufferGeometry[] {
  const out = hipRoof(cx, cz, y0, hx, hz, y1, ix, iz, C.tile, C.tileUnder).slice(1);
  const X = (t: number) => hx + (ix - hx) * t, Z = (t: number) => hz + (iz - hz) * t;
  const Y = (t: number) => { const k = t <= SAG[1][0] ? 0 : 1, [a, ya] = SAG[k], [b, yb] = SAG[k + 1]; return y0 + (y1 - y0) * (ya + ((t - a) / (b - a)) * (yb - ya)); };
  for (let k = 0; k < SAG.length - 1; k++) {
    const a = SAG[k][0], b = SAG[k + 1][0];
    out.push(hipRoof(cx, cz, Y(a), X(a), Z(a), Y(b), X(b), Z(b), C.tile, C.tileUnder)[0]);
  }
  /** Các đoạn ngói theo mặt mái từ mép tới `end`. */
  const run = (at: (t: number) => THREE.Vector3, end: number, w: number, col: number) => {
    const ts = [0, ...SAG.slice(1, -1).map((q) => q[0]).filter((t) => t < end - 0.02), end];
    for (let k = 0; k < ts.length - 1; k++) out.push(ridgeBar(at(ts[k]), at(ts[k + 1]), w, col));
  };
  const step = 0.46;
  for (const s of [-1, 1]) {
    for (let k = 0, n = Math.floor((2 * hx) / step); k <= n; k++) {
      const x = (k - n / 2) * step, end = Math.min(1, (hx - Math.abs(x)) / (hx - ix));
      if (end > 0.06) run((t) => new THREE.Vector3(cx + x, Y(t), cz + s * Z(t)), end, 0.1, C.tileRib);
    }
    for (let k = 0, n = Math.floor((2 * hz) / step); k <= n; k++) {
      const z = (k - n / 2) * step, end = Math.min(1, (hz - Math.abs(z)) / (hz - iz));
      if (end > 0.06) run((t) => new THREE.Vector3(cx + s * X(t), Y(t), cz + z), end, 0.1, C.tileRib);
    }
    for (const q of [-1, 1]) {
      run((t) => new THREE.Vector3(cx + s * X(t), Y(t), cz + q * Z(t)), 1, 0.2, C.lime);
      out.push(...upturn(cx + s * hx, y0, cz + q * hz, s, q, tip, C.lime));
    }
  }
  return out;
}

/** Bờ nóc quét vôi từ a tới b (song song trục x hoặc z): ô khảm men hai bên, hai đầu cong lên, giữa là bông sen khảm cỡ `k`. */
export function limeRidge(a: THREE.Vector3, b: THREE.Vector3, k = 0.62): THREE.BufferGeometry[] {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length(), m = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  d.normalize();
  const axis = Math.abs(d.x) > 0.5 ? 'z' : 'x', n = Math.max(3, Math.round(len / 0.62));
  const out = [ridgeBar(a, b, 0.36, C.lime), ...upturn(a.x, a.y + 0.2, a.z, -d.x, -d.z, 0.9, C.lime), ...upturn(b.x, b.y + 0.2, b.z, d.x, d.z, 0.9, C.lime)];
  for (const s of [-1, 1] as const) out.push(...place(enamelFrieze(len - 0.2, 0.24, n), m.x + (axis === 'x' ? s * 0.18 : 0), m.y - 0.01, m.z + (axis === 'z' ? s * 0.18 : 0), axis, s));
  return [...out, ...place(lotusCrest(k), m.x, m.y + 0.26, m.z, axis, 1)];
}

/**
 * Bộ cửa gỗ bốn cánh trên mặt tường: nửa dưới ván, nửa trên song gỗ dán giấy ngà. (x, y, z) là giữa chân cửa trên mặt
 * tường, `axis` là trục pháp tuyến, `s` là phía quay ra (±1).
 */
export function latticeDoors(x: number, y: number, z: number, w: number, h: number, axis: 'x' | 'z', s: 1 | -1, leaves = 4): THREE.BufferGeometry[] {
  const out = [box(-w / 2, 0, 0, w / 2, h, 0.05, C.woodDark)], lw = (w - 0.12) / leaves, sill = h * 0.4;
  for (let k = 0; k < leaves; k++) {
    const x0 = -w / 2 + 0.06 + k * lw + 0.05, x1 = x0 + lw - 0.1, mid = (x0 + x1) / 2;
    out.push(box(x0, 0.08, 0.04, x1, sill, 0.09, C.wood), box(x0, sill + 0.08, 0.04, x1, h - 0.08, 0.065, C.paper));
    out.push(box(mid - 0.025, sill + 0.08, 0.06, mid + 0.025, h - 0.08, 0.09, C.wood));
    for (let j = 1; j < 4; j++) { const yy = sill + 0.08 + (j / 4) * (h - sill - 0.16); out.push(box(x0, yy - 0.025, 0.06, x1, yy + 0.025, 0.085, C.wood)); }
  }
  return place(out, x, y, z, axis, s);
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
    g.push(paint(c, C.wood, C.wood));
    g.push(box(x - 0.24, BASE_TOP, z - 0.24, x + 0.24, BASE_TOP + 0.16, z + 0.24, C.stone, C.stoneTop));   // chân tảng
    g.push(box(x - 0.2, EAVE1 - 0.35, z - 0.2, x + 0.2, EAVE1 - 0.2, z + 0.2, C.gold));                   // đầu cột
  };
  for (let z = -T.cols.hz; z <= T.cols.hz + 1e-6; z += T.cols.stepZ) { col(cx - T.cols.hx, cz + z); col(cx + T.cols.hx, cz + z); }
  for (let x = -T.cols.hx + T.cols.stepX; x < T.cols.hx - 1e-6; x += T.cols.stepX) { col(cx + x, cz - T.cols.hz); col(cx + x, cz + T.cols.hz); }
  // Xà đầu cột chạy quanh (gỗ sẫm, viền vàng)
  const bx = T.cols.hx + 0.15, bz = T.cols.hz + 0.15, y0 = EAVE1 - 0.2, y1 = EAVE1;
  g.push(box(cx - bx, y0, cz - bz, cx + bx, y1, cz - bz + 0.3, C.woodDark), box(cx - bx, y0, cz + bz - 0.3, cx + bx, y1, cz + bz, C.woodDark));
  g.push(box(cx - bx, y0, cz - bz, cx - bx + 0.3, y1, cz + bz, C.woodDark), box(cx + bx - 0.3, y0, cz - bz, cx + bx, y1, cz + bz, C.woodDark));
  g.push(box(cx - bx - 0.02, y0 - 0.12, cz - bz, cx - bx + 0.3, y0, cz + bz, C.gold));
  // Thân điện: tường vôi ngà, chân tường gỗ, dải vàng dưới xà
  const hx0 = cx + T.hall.x0, hx1 = cx + T.hall.x1, hz = T.hall.hz, doorH = EAVE1 - BASE_TOP - 0.65;
  g.push(box(hx0, BASE_TOP, cz - hz, hx1, EAVE1 - 0.2, cz + hz, C.ivory, C.ivoryDark));
  g.push(box(hx0 - 0.04, BASE_TOP, cz - hz - 0.04, hx1 + 0.04, BASE_TOP + 0.45, cz + hz + 0.04, C.woodDark));
  g.push(box(hx0 - 0.03, EAVE1 - 0.55, cz - hz - 0.03, hx1 + 0.03, EAVE1 - 0.4, cz + hz + 0.03, C.gold));
  // Mặt tiền năm gian, mỗi gian một bộ cửa bốn cánh; hai đầu hồi mỗi bên hai bộ
  const bays = 5, bayW = (2 * hz) / bays;
  for (let k = 0; k < bays; k++) g.push(...latticeDoors(hx0 - 0.04, BASE_TOP, cz - hz + (k + 0.5) * bayW, bayW - 0.5, doorH, 'x', -1));
  for (const s of [-1, 1] as const) for (const u of [0.27, 0.73]) g.push(...latticeDoors(hx0 + (hx1 - hx0) * u, BASE_TOP, cz + s * (hz + 0.04), 3, doorH, 'z', s));
  // Mái dưới (tầng 1)
  g.push(...tiledRoof(cx, cz, EAVE1, T.roof1.hx, T.roof1.hz, SHOULDER1, T.roof1.inHx, T.roof1.inHz, 1.2));
  // Dải gỗ giữa hai tầng mái có hàng ô pháp lam
  g.push(box(cx - T.band.hx, SHOULDER1 - 0.05, cz - T.band.hz, cx + T.band.hx, EAVE2, cz + T.band.hz, C.wood, C.woodDark));
  for (const s of [-1, 1] as const) {
    g.push(...place(enamelFrieze(2 * T.band.hz - 0.4, 0.55, 14), cx + s * T.band.hx, SHOULDER1 + 0.2, cz, 'x', s));
    g.push(...place(enamelFrieze(2 * T.band.hx - 0.4, 0.55, 7), cx, SHOULDER1 + 0.2, cz + s * T.band.hz, 'z', s));
  }
  // Mái trên (tầng 2), nóc dọc z
  g.push(...tiledRoof(cx, cz, EAVE2, T.roof2.hx, T.roof2.hz, RIDGE, 0, T.roof2.ridgeHz, 1.1));
  g.push(...limeRidge(new THREE.Vector3(cx, RIDGE, cz - T.roof2.ridgeHz), new THREE.Vector3(cx, RIDGE, cz + T.roof2.ridgeHz), 0.95));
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

/** Gác gỗ ba tầng mái của cảnh nền xa cũ (không còn dùng trong map). Khung riêng: nền ở y 0, tâm ở gốc, mặt tiền quay về +z. */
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
