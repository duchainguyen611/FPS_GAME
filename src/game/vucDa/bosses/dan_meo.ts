import type { XYZ } from '../sculpt';
import { bulong, buou, dai, Khung, may, SIDES, vong, type Nan } from './ty_rat_khung';

/** Bộ phận họ mèo dùng chung cho Dần (hổ) và Mão (mèo): đầu, chi, vằn và bóng ma thưa mảnh. */
export interface DaMeo {
  fur: number; fur2: number; belly: number; mark: number; nose: number; eye: number; claw: number; metal: number; gold: number; gilt: number;
  /** Bề ngang mặt, độ dài mõm, độ dài nanh, tai nhọn. */ wide: number; snout: number; fang: number; sharp: boolean; /** Bề dày chi. */ limb: number; /** Mắt to thêm mấy lần. */ big?: number;
}
/** Một vằn ôm mặt cong: các điểm đã nằm trên da, to ở giữa, nhọn hai đầu. */
export const van = (s: Nan, c: number, p: XYZ[], w: number, side: XYZ, th = 0.03, steps = 2) => s.sweep(c, p.map(([x, y, z], i) => [x, y, z, Math.max(0.006, w * Math.sin(Math.PI * Math.min(0.93, (i + 0.5) / p.length))), i === 0 || i === p.length - 1 ? 0.006 : th] as [number, number, number, number, number]), side, 4, steps);

export function dauMeo(k: Khung, d: DaMeo) {
  const s = k.part('than', 'head'), eye = k.part('than', 'head', { light: 'mat' }), W = d.wide, L = d.snout, M = d.big ?? 1;
  s.sweep(d.fur, [[0, 0.02, 0.68, 0.46 * W, 0.46], [0, 0.17, 0.15, 0.86 * W, 0.78], [0, 0.16, -0.38, 0.84 * W, 0.74], [0, 0.03, -0.8, 0.63 * W, 0.56], [0, -0.1, -1.08 * L, 0.45 * W, 0.36], [0, -0.13, -1.3 * L, 0.3 * W, 0.23], [0, -0.13, -1.4 * L, 0.03]], [1, 0, 0], 16, 3, 0.05);
  s.sweep(d.fur2, [[0, 0.72, -0.52, 0.26, 0.1], [0, 0.42, -0.98, 0.21, 0.1], [0, 0.14, -1.24 * L, 0.17, 0.09], [0, -0.01, -1.42 * L, 0.13, 0.06]], [1, 0, 0], 8, 2);
  buou(s, d.nose, [0, -0.04, -1.45 * L], [0.16 * W, 0.09, 0.08]); buou(s, 0x120c0e, [0, -0.17, -1.44 * L], [0.03, 0.08, 0.05]);
  for (const e of SIDES) {
    buou(s, d.belly, [e * 0.19 * W, -0.24, -1.24 * L], [0.27 * W, 0.19, 0.27]);   // má mõm
    // gò mày, hốc mắt, mắt xếch
    s.sweep(d.fur, [[e * 0.1, 0.5, -0.98, 0.09], [e * 0.34, 0.52, -0.98, 0.13], [e * 0.6 * W, 0.6, -0.8, 0.13], [e * 0.8 * W, 0.7, -0.42, 0.02]], [0, 1, 0], 7, 3, 0.1);
    buou(s, 0x0c080a, [e * 0.4 * W, 0.3, -0.86], [0.24 * (0.5 + M / 2), 0.15 * M, 0.17], [0, e * -0.45, e * 0.3]);
    eye.sweep(d.eye, [[e * 0.2 * W, 0.2, -1.06, 0.01], [e * 0.36 * W, 0.28, -1.04, 0.1 * M, 0.06], [e * 0.52 * W, 0.36, -0.95, 0.09 * M, 0.06], [e * 0.66 * W, 0.45, -0.8, 0.01]], [0, 1, 0], 8, 2);
    s.sweep(0x0c080a, [[e * 0.4 * W, 0.2, -1.09, 0.02, 0.02], [e * 0.42 * W, 0.31, -1.1, 0.035, 0.03], [e * 0.43 * W, 0.42, -1.05, 0.015, 0.02]], [1, 0, 0], 5, 1);   // con ngươi dọc
    // vành râu má xoè hai bên
    for (let i = 0; i < 5; i++) { const y = 0.12 - i * 0.2, r = 1 - Math.abs(i - 2) * 0.08; s.sweep(i % 2 ? d.belly : i < 3 ? d.fur2 : d.belly, [[e * 0.5 * W, y, -0.66 + i * 0.05, 0.1], [e * 0.76 * W, y - 0.03, -0.42 + i * 0.05, 0.19, 0.13], [e * 0.98 * W * r, y - 0.12, -0.06 + i * 0.05, 0.13, 0.09], [e * 1.12 * W * r, y - 0.3, 0.3 + i * 0.03, 0.006]], [0, 1, 0], 7, 2, 0.2); }
    // râu mép
    for (let i = 0; i < 4; i++) s.sweep(0xd8d2c4, [[e * 0.3 * W, -0.2 - i * 0.05, -1.3 * L + i * 0.05, 0.014], [e * (0.85 + i * 0.04) * W, -0.1 + (i - 2) * 0.13, -1.38 * L + i * 0.1, 0.012], [e * (1.4 + i * 0.03) * W, -0.24 + (i - 2) * 0.26, -1.08 * L + i * 0.14, 0.003]], [0, 1, 0], 4, 3);
    // tai: hổ tròn có đốm trắng sau, mèo nhọn cao
    const t = k.part('than', e < 0 ? 'taiL' : 'taiR');
    if (d.sharp) { t.sweep(d.fur, [[e * -0.02, -0.12, 0.05, 0.36, 0.15], [e * 0.06, 0.28, 0.04, 0.31, 0.12], [e * 0.17, 0.68, 0.06, 0.15, 0.07], [e * 0.24, 0.96, 0.12, 0.006]], [1, 0, e * 0.3], 9, 3, 0.04); t.sweep(d.nose, [[e * 0.0, -0.02, -0.07, 0.24, 0.05], [e * 0.07, 0.3, -0.07, 0.21, 0.04], [e * 0.16, 0.62, 0.0, 0.08, 0.03], [e * 0.21, 0.8, 0.06, 0.006]], [1, 0, e * 0.3], 7, 2); for (let i = 0; i < 3; i++) t.sweep(d.belly, [[e * (-0.2 + i * 0.05), -0.08, -0.1, 0.06], [e * (-0.1 + i * 0.07), 0.2 + i * 0.04, -0.16, 0.045], [e * (0.02 + i * 0.07), 0.42 + i * 0.06, -0.1, 0.005]], [1, 0, 0], 5, 1); vong(t, d.gilt, 0.09, 0.022, [e * 0.36, 0.06, 0.02], [1, 0, 0], 12, 4); }
    else { const r: XYZ = [-0.2, e * -0.4, e * -0.25]; buou(t, d.mark, [e * 0.08, 0.18, 0.05], [0.32, 0.34, 0.12], r, 12); buou(t, d.nose, [e * 0.07, 0.17, -0.04], [0.23, 0.25, 0.08], r, 10); buou(t, d.belly, [e * 0.1, 0.16, 0.15], [0.12, 0.12, 0.05], r, 8); for (let i = 0; i < 3; i++) t.sweep(d.belly, [[e * (-0.16 + i * 0.07), -0.04, -0.1, 0.06], [e * (-0.08 + i * 0.08), 0.14 + i * 0.03, -0.16, 0.045], [e * (0.02 + i * 0.07), 0.3 + i * 0.03, -0.12, 0.005]], [1, 0, 0], 5, 1); }
    // nanh trên, răng cửa
    s.sweep((t2) => (t2 < 0.25 ? 0x9a6a5a : d.claw), [[e * 0.27 * W, -0.3, -1.26 * L, 0.1], [e * 0.29 * W, -0.42, -1.29 * L, 0.095, 0.105], [e * 0.29 * W, -0.42 - d.fang * 0.55, -1.27 * L, 0.066, 0.075], [e * 0.27 * W, -0.42 - d.fang, -1.12 * L, 0.004]], [1, 0, 0], 8, 3);
    for (let i = 0; i < 2; i++) s.sweep(d.claw, [[e * (0.05 + i * 0.09) * W, -0.36, -1.4 * L, 0.035], [e * (0.05 + i * 0.09) * W, -0.48, -1.41 * L, 0.004]], [1, 0, 0], 5, 1);
  }
  const j = k.part('than', 'jaw'); j.sweep(d.belly, [[0, 0.1, 0.45, 0.42 * W, 0.24], [0, -0.03, 0, 0.46 * W, 0.26], [0, -0.1, -0.55 * L, 0.34 * W, 0.2], [0, -0.1, -0.92 * L, 0.24 * W, 0.14], [0, -0.07, -1.02 * L, 0.02]], [1, 0, 0], 11, 3, 0.08);
  j.sweep(0x7c2b30, [[0, 0.14, 0.2, 0.26 * W, 0.12], [0, 0.07, -0.35 * L, 0.24 * W, 0.12], [0, 0.03, -0.82 * L, 0.13 * W, 0.08], [0, 0.03, -0.92 * L, 0.01]], [1, 0, 0], 8, 2);
  for (const e of SIDES) { j.sweep(d.claw, [[e * 0.18 * W, -0.0, -0.88 * L, 0.07], [e * 0.19 * W, 0.2, -0.93 * L, 0.055], [e * 0.18 * W, 0.2 + d.fang * 0.3, -0.86 * L, 0.004]], [1, 0, 0], 6, 2); for (let i = 0; i < 3; i++) j.sweep(d.belly, [[e * (0.12 + i * 0.1) * W, -0.12, -0.5 * L + i * 0.24, 0.1], [e * (0.15 + i * 0.13) * W, -0.34, -0.4 * L + i * 0.26, 0.085], [e * (0.14 + i * 0.15) * W, -0.6 + i * 0.05, -0.22 * L + i * 0.28, 0.005]], [1, 0, 0], 6, 2, 0.18); }
}

/** Một tay: `n` hậu tố xương ('L', 'R', 'L2', 'R2'), `e` bên. Bàn chân to, vuốt cong; bao tay kim loại chạm nổi. */
export function tayMeo(k: Khung, n: string, e: number, d: DaMeo, layer = 'than', at?: { bracer?: number }) {
  const thin = n.length > 1, G = d.limb, D = k.bind, S = D['sh' + n], E = D['el' + n], H = D['ha' + n], rel = (p: typeof S): XYZ => [p.x - S.x, p.y - S.y, p.z - S.z], u = rel(E), h = rel(H);
  const a = k.part(layer, ['sh' + n, 'el' + n, 'ha' + n], { r: 0.34 }), mid = (p: XYZ, q: XYZ, t: number, o: XYZ = [0, 0, 0]): XYZ => [p[0] + (q[0] - p[0]) * t + o[0], p[1] + (q[1] - p[1]) * t + o[1], p[2] + (q[2] - p[2]) * t + o[2]], O: XYZ = [0, 0, 0];
  a.sweep(d.fur, [[-e * 0.36, 0.38, 0, 0.34 * G], [...O, 0.6 * G, 0.72 * G], [...mid(O, u, 0.5, [0, 0, 0.02]), 0.5 * G, 0.56 * G], [...u, 0.36 * G, 0.4 * G], [...mid(u, h, 0.42), 0.41 * G, 0.44 * G], [...h, 0.29 * G, 0.31 * G]], [1, 0, 0], thin ? 10 : 13, thin ? 2 : 3, 0.05);
  buou(a, d.fur2, [e * 0.18, 0.04, 0], [0.5 * G, 0.62 * G, 0.6 * G], [0, 0, e * 0.2]);
  if (!thin) for (let i = 0; i < 4; i++) { const p = mid(O, u, 0.72 + i * 0.09), z = p[2] + 0.36 * G; a.sweep(i % 2 ? d.fur2 : d.fur, [[p[0] + e * 0.1 * (i - 1.5), p[1] + 0.1, z - 0.12, 0.1 * G], [p[0] + e * 0.12 * (i - 1.5), p[1] - 0.1, z + 0.08, 0.09 * G], [p[0] + e * 0.14 * (i - 1.5), p[1] - 0.36, z + 0.26, 0.005]], [1, 0, 0], 6, 2, 0.15); }
  // vằn vai và cánh tay
  if (d.mark !== d.fur) for (let i = 0; i < 4; i += thin ? 1.4 : 1) for (const f of SIDES) { const c = mid(O, u, 0.05 + i * 0.27), r = (0.66 - i * 0.08) * G; van(a, d.mark, [0, 1, 2, 3, 4].map((j) => { const g = 0.15 + j * 0.42; return [c[0] + e * Math.cos(g) * r * 0.98, c[1] + (j - 2) * -0.05 * f + 0.02, c[2] + f * Math.sin(g) * r * 1.1] as XYZ; }), 0.075, [0, 1, 0], 0.03, 1); }
  const ax: XYZ = [u[0] - h[0], u[1] - h[1], u[2] - h[2]], l = Math.hypot(...ax), f = k.part(layer, 'el' + n), w = at?.bracer ?? 0.62, c: XYZ = [(h[0] - u[0]) * 0.55, (h[1] - u[1]) * 0.55, (h[2] - u[2]) * 0.55], out: XYZ = [0, ax[2] / l, -ax[1] / l].map((q) => -q) as XYZ;
  dai(f, (i) => (i === 2 ? d.metal : d.gold), c, ax, 0.37 * G, w, 0.09, 14, 1, 0.45 * G); dai(f, (i) => (i === 2 ? d.gold : d.gilt), [c[0] - ax[0] / l * w * 0.42, c[1] - ax[1] / l * w * 0.42, c[2] - ax[2] / l * w * 0.42], ax, 0.385 * G, 0.13, 0.13, 14); dai(f, (i) => (i === 2 ? d.gold : d.gilt), [c[0] + ax[0] / l * w * 0.42, c[1] + ax[1] / l * w * 0.42, c[2] + ax[2] / l * w * 0.42], ax, 0.45 * G, 0.12, 0.13, 14);
  const face: XYZ = [c[0], c[1] - out[1] * -0.5 * G, c[2] - Math.abs(out[2]) * 0.5 * G]; for (const v of SIDES) may(f, d.gilt, [face[0] + v * 0.14, c[1] + 0.12 * -1, c[2] - 0.5 * G - 0.02], [1, 0, 0], [0, 0.86, 0.5], 0.13, v, 0.024); for (const v of SIDES) for (const y of [-0.2, 0.22]) bulong(f, [c[0] + v * 0.42 * G, c[1] + y * ax[1] / l - 0.02, c[2] - 0.2 * G + y * ax[2] / l], [v, 0, -0.5], 0.05, d.gilt);
  bamMeo(k, 'ha' + n, 'fi' + n, e, d, layer, H.y, 1, thin);
}
/** Bàn chân mèo: mu dày, bốn ngón tròn, vuốt cong lớn. Gót nằm cách xương `y` mét phía trên đất. */
function bamMeo(k: Khung, ha: string, fi: string, e: number, d: DaMeo, layer: string, y: number, big = 1, thin = false) {
  const G = d.limb * big, h = k.part(layer, [ha, fi], { r: 0.16 }), g = k.part(layer, fi), F = k.bind[fi], H = k.bind[ha], dy = -Math.min(y, 0.62);
  h.sweep(d.fur, [[0, 0.14, 0.04, 0.29 * G], [0, dy * 0.4, 0.0, 0.38 * G, 0.34 * G], [0, dy + 0.27, -0.24, 0.5 * G, 0.25], [0, dy + 0.25, -0.5, 0.48 * G, 0.2]], [1, 0, 0], 12, 3, 0.05);
  const oy = H.y - F.y + dy, oz = H.z - F.z;
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.27 * G, o = Math.abs(i - 1.5) * 0.09; g.sweep(i % 2 ? d.fur2 : d.fur, [[x * 0.88, oy + 0.24, oz - 0.32 + o, 0.16 * G, 0.17], [x, oy + 0.27, oz - 0.58 + o, 0.165 * G, 0.19], [x * 1.08, oy + 0.18, oz - 0.8 + o, 0.13 * G, 0.15], [x * 1.1, oy + 0.13, oz - 0.88 + o, 0.03]], [1, 0, 0], thin ? 6 : 8, 2); g.sweep((t) => (t < 0.75 ? d.claw : 0x5c4a38), [[x * 1.08, oy + 0.24, oz - 0.78 + o, 0.075 * G, 0.09], [x * 1.12, oy + 0.27, oz - 0.98 + o, 0.062 * G, 0.08], [x * 1.16, oy + 0.18, oz - 1.16 + o, 0.042 * G, 0.055], [x * 1.17, oy + 0.03, oz - 1.24 + o, 0.004]], [1, 0, 0], thin ? 5 : 6, 2); }
  k.part(layer, ha).sweep((t) => (t < 0.4 ? d.fur2 : d.claw), [[-e * 0.3 * G, dy + 0.42, 0.0, 0.11], [-e * 0.47 * G, dy + 0.36, -0.12, 0.1], [-e * 0.54 * G, dy + 0.28, -0.28, 0.06], [-e * 0.52 * G, dy + 0.12, -0.4, 0.004]], [0, 1, 0], 7, 2);
}
export function chanMeo(k: Khung, e: number, d: DaMeo) {
  const G = d.limb, R = e > 0 ? 'R' : 'L', D = k.bind, S = D['hi' + R], K = D['kn' + R], F = D['fo' + R], kn: XYZ = [K.x - S.x, K.y - S.y, K.z - S.z], fo: XYZ = [F.x - S.x, F.y - S.y, F.z - S.z];
  const l = k.part('than', ['hi' + R, 'kn' + R, 'fo' + R], { r: 0.3 });
  l.sweep(d.fur, [[-e * 0.3, 0.42, 0.2, 0.4 * G], [0, 0.08, 0.06, 0.66 * G, 0.92 * G], [kn[0] * 0.6, kn[1] * 0.55, kn[2] * 0.55, 0.55 * G, 0.68 * G], [...kn, 0.37 * G, 0.4 * G], [(kn[0] + fo[0]) / 2, (kn[1] + fo[1]) / 2 + 0.04, (kn[2] + fo[2]) / 2 + 0.06, 0.3 * G, 0.35 * G], [...fo, 0.22 * G, 0.25 * G]], [1, 0, 0], 13, 3, 0.05);
  if (d.mark !== d.fur) for (let i = 0; i < 5; i++) for (const f of SIDES) { const t = -0.1 + i * 0.24, r = (0.68 - i * 0.055) * G, c: XYZ = [kn[0] * t, kn[1] * t, kn[2] * t]; van(l, d.mark, [0, 1, 2, 3, 4].map((j) => { const g = 0.1 + j * 0.36; return [c[0] + e * Math.cos(g) * r * 0.99, c[1] - j * 0.03, c[2] + f * Math.sin(g) * r * 1.32] as XYZ; }), 0.075, [0, 1, 0], 0.03, 1); }
  // giáp ống chân
  const s = k.part('than', 'kn' + R), ax: XYZ = [kn[0] - fo[0], kn[1] - fo[1], kn[2] - fo[2]], c: XYZ = [-ax[0] * 0.62, -ax[1] * 0.62, -ax[2] * 0.62]; dai(s, (i) => (i === 2 ? d.metal : d.gold), c, ax, 0.27 * G, 0.5, 0.08, 12, 1, 0.33 * G); dai(s, (i) => (i === 2 ? d.gold : d.gilt), [c[0] + ax[0] * 0.2, c[1] + ax[1] * 0.2, c[2] + ax[2] * 0.2], ax, 0.33 * G, 0.12, 0.12, 12);
  const o = k.part('than', 'fo' + R), y = -F.y; o.sweep(d.fur, [[0, 0.12, 0.02, 0.21 * G, 0.23 * G], [0, y + 0.42, 0.02, 0.24 * G, 0.26 * G], [0, y + 0.24, -0.24, 0.33 * G, 0.22], [0, y + 0.2, -0.6, 0.4 * G, 0.19], [0, y + 0.17, -0.78, 0.34 * G, 0.14]], [1, 0, 0], 10, 2, 0.05);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.21 * G, q = Math.abs(i - 1.5) * 0.06; o.sweep((t) => (t < 0.55 ? d.fur2 : d.claw), [[x, y + 0.2, -0.62 + q, 0.13 * G, 0.15], [x * 1.08, y + 0.2, -0.88 + q, 0.12 * G, 0.14], [x * 1.12, y + 0.17, -1.02 + q, 0.06], [x * 1.14, y + 0.12, -1.16 + q, 0.045], [x * 1.15, y + 0.02, -1.24 + q, 0.004]], [1, 0, 0], 7, 2); }
}
/** Bóng ma thưa mảnh (khoảng 4.000 tam giác): chỉ thân, đầu, chi, đuôi; xương trùng tên với thân thật. */
export function bongMeo(k: Khung, d: DaMeo, tail: string, n: number, thick: number, body: [number, number, number, number, number][]) {
  const s = k.part('than', ['hips', 'spine', 'chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.7 }), h = k.part('than', 'head'), j = k.part('than', 'jaw'), W = d.wide, G = d.limb;
  s.sweep(0xffffff, body, [1, 0, 0], 10, 2, 0.08); h.sweep(0xffffff, [[0, 0.1, 0.5, 0.7 * W], [0, 0.17, 0, 0.88 * W, 0.8], [0, 0.03, -0.75, 0.66 * W, 0.56], [0, -0.13, -1.25 * d.snout, 0.34 * W, 0.28], [0, -0.13, -1.4 * d.snout, 0.03]], [1, 0, 0], 10, 2, 0.05); j.sweep(0xffffff, [[0, 0, 0.3, 0.4 * W, 0.24], [0, -0.1, -0.6, 0.3 * W, 0.18], [0, -0.08, -1 * d.snout, 0.02]], [1, 0, 0], 8, 2);
  for (const e of SIDES) {
    const R = e > 0 ? 'R' : 'L', t = k.part('than', 'tai' + R); if (d.sharp) t.sweep(0xffffff, [[0, -0.1, 0, 0.34, 0.12], [e * 0.1, 0.4, 0.04, 0.25, 0.1], [e * 0.24, 0.95, 0.1, 0.01]], [1, 0, 0], 6, 1); else buou(t, 0xffffff, [e * 0.08, 0.18, 0], [0.32, 0.34, 0.12], [0, 0, 0], 8);
    for (let i = 0; i < 4; i++) h.sweep(0xffffff, [[e * 0.6 * W, 0.1 - i * 0.24, -0.4, 0.16], [e * 0.95 * W, -0.02 - i * 0.22, 0, 0.12], [e * 1.2 * W, -0.2 - i * 0.2, 0.4, 0.005]], [0, 1, 0], 5, 1); h.sweep(0xffffff, [[e * 0.28 * W, -0.32, -1.24, 0.09], [e * 0.28 * W, -0.42 - d.fang, -1.12, 0.004]], [1, 0, 0], 5, 2);
    for (const [a, b, c, w] of [['sh', 'el', 'ha', 0.62], ['hi', 'kn', 'fo', 0.66]] as const) { const S = k.bind[a + R], E = k.bind[b + R], H = k.bind[c + R], p = k.part('than', [a + R, b + R, c + R], { at: [0, 0, 0], r: 0.3 }); p.sweep(0xffffff, [[S.x - e * 0.3, S.y + 0.35, S.z, 0.35 * G], [S.x, S.y, S.z, w * G, w * 1.25 * G], [E.x, E.y, E.z, 0.38 * G], [H.x, H.y, H.z, 0.27 * G]], [1, 0, 0], 8, 2, 0.06); const f = k.part('than', c + R, { at: [H.x, 0, H.z] }); f.sweep(0xffffff, [[0, H.y, 0, 0.27 * G], [0, 0.28, -0.1, 0.4 * G, 0.28], [0, 0.18, -0.75, 0.46 * G, 0.16], [0, 0.12, -1, 0.3 * G, 0.06]], [1, 0, 0], 8, 2); for (let i = 0; i < 4; i++) f.sweep(0xffffff, [[(i - 1.5) * 0.25 * G, 0.2, -0.85, 0.07], [(i - 1.5) * 0.28 * G, 0.03, -1.25, 0.004]], [1, 0, 0], 4, 2); }
  }
  const T = Array.from({ length: n }, (_, i) => tail + i); k.part('than', ['hips', ...T], { at: [0, 0, 0], r: 0.25 }).sweep(0xffffff, [...T.map((q, i) => [k.bind[q].x, k.bind[q].y, k.bind[q].z, thick * (1 - i * 0.03)] as [number, number, number, number]), [k.bind[T[n - 1]].x, k.bind[T[n - 1]].y, k.bind[T[n - 1]].z + 0.5, 0.02]], [1, 0, 0], 7, 2);
}
