import type { XYZ } from '../sculpt';
import { bulong, buou, dai, hop, Khung, may, SIDES, tam, thatLung, tien, tru, vong, type Bind, type Nan } from './ty_rat_khung';
import { bongMeo, chanMeo, dauMeo, tayMeo, van, type DaMeo } from './dan_meo';

/** Khuôn Dần · Hổ Vương Tu La: hổ vằn đỏ đeo tràng hạt, giáp đồng xương; pha 2 mọc cặp tay sau cầm đôi nanh cong, pha 3 mang vòng lửa và hai hồn hổ. */
const FUR = 0x88491f, FUR2 = 0x9c5f2c, MARK = 0x17110f, BELLY = 0xb3a488, BRONZE = 0x6f5836, GOLD = 0xa98146, GILT = 0xe2c184, DARK = 0x231b19, RED = 0x8c1b1e, RED2 = 0x5c1216, BONE = 0xd6c7a4, FIRE = 0xff8a1e, FIRE2 = 0xffd768;
export const HO: DaMeo = { fur: FUR, fur2: FUR2, belly: BELLY, mark: MARK, nose: 0x8a4038, eye: 0xffc22e, claw: BONE, metal: BRONZE, gold: GOLD, gilt: GILT, wide: 1.06, snout: 1, fang: 0.86, sharp: false, limb: 1 };
export const TAIL = 9;
const two = (n: string, p: [number, number, number], up?: string): Bind => ({ [n.replace('*', 'L')]: up ? [-p[0], p[1], p[2], up.replace('*', 'L')] : [-p[0], p[1], p[2]], [n.replace('*', 'R')]: up ? [...p, up.replace('*', 'R')] : p });
export const BONES: Bind = {
  hips: [0, 2.55, 1.9], spine: [0, 2.8, 0.7], chest: [0, 2.85, -0.65], neck: [0, 2.95, -1.75], head: [0, 2.9, -2.65], jaw: [0, 2.55, -2.95],
  ...two('sh*', [1.2, 2.75, -1.1]), ...two('el*', [1.5, 1.6, -0.62]), ...two('ha*', [1.42, 0.6, -1.15]), ...two('fi*', [1.42, 0.26, -1.5]),
  ...two('sh*2', [1.1, 3.55, -0.5]), ...two('el*2', [1.5, 2.42, 0.02]), ...two('ha*2', [1.44, 1.36, -0.42]), ...two('fi*2', [1.44, 1.02, -0.77]),
  ...two('hi*', [0.92, 2.35, 1.8]), ...two('kn*', [1.3, 1.55, 1.0]), ...two('fo*', [1.22, 0.72, 2.0]), ...two('tai*', [0.62, 3.62, -2.62], 'head'),
  // nắp đệm chân, nắp bả vai, hai mảng bờm gáy, khoá cổ
  nap1: [1.42, 0.03, -1.55, 'haR'], napB: [-1.2, 2.75, -1.1, 'chest'], ...two('gay*', [0.3, 3.95, -1.6], 'neck'), gay: [0, 3.7, -1.62, 'neck'], k1: [0, 1.32, -2.55, 'neck'],
  taF: [0, 1.7, 0.8, 'spine'], ...two('ta*', [1.0, 2.3, 1.4], 'hips'), ...two('va*', [0.8, 3.95, -0.6], 'chest'), ...two('va*1', [1.35, 3.9, 0.8]),
  ...two('gi*', [1.2, 2.75, -1.1], 'sh*'), kiemL: [0, 0, 0], kiemR: [0, 0, 0], luan: [0, 0, 0], hoL: [0, 0, 0], hoR: [0, 0, 0], bui0: [0, 0, 0], bui1: [0, 0, 0], bui2: [0, 0, 0],
  ...Object.fromEntries(Array.from({ length: TAIL }, (_, i) => ['t' + i, [0, 2.68, 2.85 + i * 0.5] as [number, number, number]])),
};
export const HAND: XYZ = [1.42, 0, -1.75], FOOT: XYZ = [1.22, 0, 1.45];
const T: [number, number, number, number][] = [[2.98, 2.55, 0.3, 0.3], [2.62, 2.55, 0.92, 0.9], [1.9, 2.55, 1.16, 1.12], [0.9, 2.72, 1.08, 1.05], [-0.2, 2.86, 1.38, 1.36], [-1.0, 2.94, 1.44, 1.42], [-1.75, 3.0, 1.12, 1.14], [-2.4, 2.95, 0.86, 0.9], [-2.95, 2.9, 0.5, 0.5]];
/** Điểm trên da thân tại lát cắt z, góc a (0 là sống lưng). */
const da = (z: number, a: number, up = 1.01): XYZ => { let i = 0; while (i < T.length - 2 && T[i + 1][0] > z) i++; const p = T[i], q = T[i + 1], k = Math.min(1, Math.max(0, (p[0] - z) / (p[0] - q[0]))), m = (j: number) => p[j] + (q[j] - p[j]) * k; return [Math.sin(a) * m(2) * up, m(1) + Math.cos(a) * m(3) * up, z]; };

function torso(k: Khung) {
  const chain = ['hips', 'spine', 'chest', 'neck', 'head'], o = { at: [0, 0, 0] as XYZ, r: 0.72 }, s = k.part('than', chain, o);
  s.sweep(FUR, T.map(([z, y, w, h]) => [0, y, z, w, h] as [number, number, number, number, number]), [1, 0, 0], 20, 3, 0.03);
  s.sweep(BELLY, [[0, 2.1, 2.3, 0.4, 0.3], [0, 1.95, 1.6, 0.72, 0.56], [0, 2.05, 0.6, 0.72, 0.5], [0, 2.0, -0.4, 0.95, 0.62], [0, 1.95, -1.1, 0.92, 0.6], [0, 2.2, -1.8, 0.7, 0.5], [0, 2.5, -2.3, 0.4]], [1, 0, 0], 12, 2, 0.08);
  const soc = k.part('than', chain, { ...o, light: 'soc' });
  for (const e of SIDES) {
    const c = k.part('than', 'chest', { at: [0, 0, 0] }); buou(c, FUR, [e * 1.0, 2.95, -1.0], [0.72, 1.0, 0.92], [0, 0, -0.2 * e]); buou(c, FUR2, [e * 0.55, 3.62, -0.55], [0.6, 0.5, 0.75], [0.1, 0, -0.4 * e]);
    buou(c, BELLY, [e * 0.52, 1.9, -1.3], [0.56, 0.42, 0.62], [0.2, 0, 0.22 * e]);
    // vằn lưng sườn: nửa trên là vật liệu sáng (nguội thì đen như vằn thường)
    for (let i = 0; i < 10; i++) { const z = 2.35 - i * 0.4, a0 = i % 2 ? 0.05 : 0.28, a1 = 1.5 + (i % 3) * 0.28; van(i % 2 ? s : soc, i % 2 ? MARK : 0xff7a18, [0, 0.25, 0.5, 0.75, 1].map((u) => da(z + 0.16 * Math.sin(u * 3.2) - 0.1 * u, e * (a0 + (a1 - a0) * u))), 0.115, [0, 0, 1]); if (i % 2 === 0) van(s, MARK, [0, 0.5, 1].map((u) => da(z - 0.2 + 0.1 * u, e * (1.35 + 0.7 * u))), 0.07, [0, 0, 1]); }
    // bờm má, bờm cổ trắng cam
    const m = k.part('than', ['chest', 'neck', 'head'], { at: [0, 0, 0], r: 0.55 });
    for (let i = 0; i < 14; i++) { const r = Math.floor(i / 7), a = 0.3 + (i % 7) * 0.42, z = -2.05 + r * 0.5, x = Math.sin(a) * e, y = Math.cos(a), R = 0.98 + r * 0.16; m.sweep(i % 7 > 4 ? BELLY : i % 3 === 1 ? MARK : i % 2 ? FUR2 : FUR, [[x * R * 0.8, 2.96 + y * R * 0.8, z - 0.32, 0.14], [x * R, 2.96 + y * R, z - 0.02, 0.21, 0.13], [x * R * 1.14, 2.96 + y * R * 1.12, z + 0.35, 0.14, 0.09], [x * R * 1.24, 2.96 + y * R * 1.2, z + 0.72, 0.005]], [y, -x, 0], 7, 2, 0.2); }
    for (let i = 0; i < 4; i++) m.sweep(BELLY, [[e * (0.12 + i * 0.16), 2.2 + i * 0.06, -2.25, 0.13], [e * (0.16 + i * 0.19), 1.82 + i * 0.1, -2.15, 0.15], [e * (0.18 + i * 0.2), 1.35 + i * 0.16, -1.9, 0.008]], [1, 0, 0], 6, 2, 0.2);
  }
  const names = Array.from({ length: TAIL }, (_, i) => 't' + i), t = k.part('than', ['hips', ...names], { at: [0, 0, 0], r: 0.22 });
  t.sweep((u) => (u > 0.88 || (Math.floor(u * 17) % 2 && u > 0.08) ? MARK : u > 0.5 ? FUR2 : FUR), [[0, 2.62, 2.6, 0.34], ...names.map((_, i) => [0, 2.68, 2.85 + i * 0.5, 0.25 - i * 0.004] as [number, number, number, number]), [0, 2.68, 2.85 + TAIL * 0.5, 0.2], [0, 2.68, 3.15 + TAIL * 0.5, 0.02]], [1, 0, 0], 10, 4, 0.06);
}

function stripes(k: Khung) {
  const s = k.part('than', 'head'), W = HO.wide;
  // chữ vương trên trán, vằn má, đốm trắng trên mắt
  for (const [y, z, w] of [[0.92, -0.18, 0.3], [0.82, -0.5, 0.36], [0.66, -0.74, 0.3]] as const) van(s, MARK, [-1, -0.5, 0, 0.5, 1].map((u) => [u * w * 1.3, y + 0.03 - 0.1 * u * u, z + 0.06 * u * u] as XYZ), 0.05, [0, 0.4, 1], 0.045);
  s.sweep(MARK, [[0, 0.97, -0.02, 0.02], [0, 0.94, -0.3, 0.055, 0.035], [0, 0.78, -0.64, 0.05, 0.035], [0, 0.6, -0.84, 0.01]], [1, 0, 0], 5, 2);
  for (const e of SIDES) {
    buou(s, BELLY, [e * 0.36 * W, 0.6, -0.86], [0.17, 0.07, 0.09], [0.6, 0, e * 0.25], 8); buou(s, BELLY, [e * 0.42 * W, 0.1, -1.0], [0.2, 0.09, 0.1], [0, e * -0.4, 0], 8);
    for (let i = 0; i < 4; i++) van(s, MARK, [0, 0.33, 0.66, 1].map((u) => [e * W * (0.6 + 0.28 * u), 0.5 - i * 0.2 + 0.1 * u - (i > 1 ? 0.16 * u : 0), -0.62 + 0.5 * u + i * 0.01] as XYZ), 0.05, [0, 1, 0.3], 0.05);
    van(s, MARK, [0, 0.33, 0.66, 1].map((u) => [e * (0.3 + 0.55 * u) * W, 0.72 + 0.12 * Math.sin(u * 3), -0.72 + 0.6 * u] as XYZ), 0.055, [0, 1, 0.3], 0.05);
  }
  // miếng giáp trán đồng hình lửa
  tam(s, [0, 0.62, -0.92], [0, 0.42, 0.24], [0, 0.5, -0.86], 0.3, 0.05, [[-0.3, 0], [-0.5, 0.45], [-0.2, 0.7], [0, 1.2], [0.2, 0.7], [0.5, 0.45], [0.3, 0], [0, -0.3]], GOLD, GILT, 1.5);
}
/** Mặt hổ đồng (khoá thắt lưng, mặt giáp vai). */
function matHo(s: Nan, at: XYZ, out: XYZ, up: XYZ, r: number) {
  const n = out, u: XYZ = up, v: XYZ = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], p = (x: number, y: number, z: number): XYZ => [at[0] + (v[0] * x + u[0] * y + n[0] * z) * r, at[1] + (v[1] * x + u[1] * y + n[1] * z) * r, at[2] + (v[2] * x + u[2] * y + n[2] * z) * r];
  tien(s, [[0.02, 0.42 * r], [0.5 * r, 0.36 * r], [0.86 * r, 0.12 * r], [1 * r, -0.05 * r]], (i, q) => (i === 2 ? (Math.floor(q * 12) % 2 ? BRONZE : GOLD) : GOLD), at, n, 12); buou(s, GILT, p(0, -0.28, 0.42), [0.28 * r, 0.24 * r, 0.24 * r], [0, 0, 0], 8); buou(s, DARK, p(0, -0.6, 0.38), [0.3 * r, 0.16 * r, 0.16 * r], [0, 0, 0], 8);
  for (const e of SIDES) { buou(s, DARK, p(e * 0.38, 0.12, 0.38), [0.14 * r, 0.1 * r, 0.12 * r], [0, 0, 0], 6); s.sweep(GILT, [[...p(e * 0.1, 0.18, 0.46), 0.07 * r], [...p(e * 0.4, 0.34, 0.42), 0.09 * r], [...p(e * 0.8, 0.6, 0.2), 0.01]], u, 5, 2); buou(s, GOLD, p(e * 0.72, 0.78, 0.02), [0.22 * r, 0.24 * r, 0.12 * r], [0, 0, 0], 7); s.sweep(BONE, [[...p(e * 0.2, -0.42, 0.55), 0.07 * r], [...p(e * 0.22, -0.86, 0.56), 0.006]], u, 5, 1); }
}

function dress(k: Khung) {
  // tràng hạt lớn quanh cổ, vải đỏ quàng vai
  const s = k.part('than', 'chest', { at: [0, 0, 0] });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, y = Math.cos(a), z = -1.55 - 0.42 * (1 - y) * 0.5 * 1.6; buou(s, i % 6 === 3 ? GOLD : i % 2 ? 0x9a865e : 0xa8946c, [Math.sin(a) * 1.42, 2.92 + y * 1.36 - (y < 0 ? 0.22 : 0), z + 0.12], [0.2, 0.17, 0.19], [0, 0, 0], 7); }
  tien(s, [[0.04, 0.2], [0.2, 0.1], [0.24, -0.1], [0.04, -0.34]], GILT, [0, 1.18, -2.32], [0, 1, 0], 10);
  s.sweep((t) => (Math.floor(t * 24) % 3 ? RED : RED2), Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.sin(a) * 1.5, 2.98 + Math.cos(a) * 1.44, -0.95 + 0.25 * Math.sin(a * 3) - 0.25 * (1 - Math.cos(a)), 0.3, 0.09] as [number, number, number, number, number]; }), [0, 0, 1], 8, 2, 0.24);
  for (const e of SIDES) { const R = e > 0 ? 'R' : 'L', c = k.part('than', ['va' + R, 'va' + R + '1'], { at: [0, 0, 0], r: 0.6 }); c.sweep((t) => (Math.floor(t * 11) % 3 ? RED : RED2), [[e * 0.5, 4.25, -0.8, 0.2, 0.05], [e * 0.95, 4.3, -0.2, 0.32, 0.04], [e * 1.35, 4.0, 0.75, 0.3, 0.035], [e * 1.7, 4.15, 1.7, 0.34, 0.03], [e * 2.0, 3.7, 2.6, 0.24, 0.025], [e * 2.2, 3.75, 3.3, 0.01, 0.01]], [0.6, 1, 0], 8, 4, 0.12); }
  // váy giáp, khoá mặt hổ: có từ pha 2
  const b = k.part('p2', ['spine', 'hips'], { at: [0, 0, 0], r: 0.4 }); thatLung(b, BRONZE, 0, 2.66, 0.98, 1.2, 1.16, 0.24, 0.1, 0.08); for (const z of [0.72, 1.24]) thatLung(b, GILT, 0, 2.66, z, 1.2, 1.16, 0.05, 0.13, 0.08);
  matHo(k.part('p2', 'spine', { at: [0, 0, 0] }), [0, 1.42, 0.9], [0, -1, 0], [0, 0, -1], 0.62);
  const f = k.part('p2', 'taF', { at: [0, 0, 0] }); for (const x of [-0.42, 0, 0.42]) for (let i = 0; i < 4; i++) tam(f, [x, 1.5 - i * 0.42, 0.92 - Math.abs(x) * 0.2 - i * 0.03], [x * 0.08, -0.5, -0.04], [x * 0.3, 0.1, -1], 0.38, 0.05, [[-0.48, 0], [-0.5, 0.8], [-0.2, 1], [0.2, 1], [0.5, 0.8], [0.48, 0]], (i + (x ? 1 : 0)) % 2 ? BRONZE : DARK, GOLD, 1.3);
  for (const e of SIDES) { const c = k.part('p2', e < 0 ? 'taL' : 'taR'); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) tam(c, [e * (0.2 - Math.abs(j - 1.5) * 0.05 + i * 0.06), 0.1 - i * 0.44, (j - 1.5) * 0.44], [e * 0.07, -0.52, (j - 1.5) * 0.05], [e, 0.12, (j - 1.5) * 0.12], 0.44, 0.06, [[-0.46, 0], [-0.5, 0.8], [0, 1.05], [0.5, 0.8], [0.46, 0]], (i + j) % 2 ? BRONZE : DARK, GOLD, 1.3); for (const z of [-1.05, 0.95]) c.sweep((t) => (Math.floor(t * 8) % 3 ? RED : RED2), [[e * -0.1, 0.0, z, 0.32, 0.04], [e * 0.1, -0.7, z * 1.04, 0.36, 0.035], [e * 0.0, -1.35, z * 0.98, 0.3, 0.03], [e * 0.15, -1.95, z * 1.1, 0.02, 0.01]], [1, 0, 0.3], 7, 3, 0.15); }
}

function weak(k: Khung) {
  // pha 1: đệm chân phải dưới tấm đế đồng
  const n: XYZ = [0, -1, 0], a = k.part('than', 'haR', { light: 'yeu1', at: [1.42, 0, -1.15] }), b = k.part('than', 'fiR', { light: 'yeu1', at: [1.42, 0, -1.15] }); tien(a, [[0.5, -0.24], [0.46, -0.08], [0.02, -0.04]], 0xf26a0c, [0, 0, -0.3], n, 16, 0.8); tien(a, [[0.28, -0.06], [0.24, -0.02], [0.02, 0.0]], 0xffc040, [0, 0, -0.3], n, 12, 0.8);
  for (let i = 0; i < 4; i++) tien(b, [[0.15, -0.16], [0.13, -0.05], [0.02, -0.02]], i % 2 ? 0xffa028 : 0xf26a0c, [(i - 1.5) * 0.28, 0, -0.78 + Math.abs(i - 1.5) * 0.09], n, 9);
  const c = k.part('than', 'nap1', { at: [1.42, 0, -1.15] }); hop(c, BRONZE, 0.92, 0.05, 0.62, [0, 0.03, -0.36]); hop(c, GOLD, 0.98, 0.06, 0.1, [0, 0.04, -0.02]); for (const x of SIDES) { hop(c, GOLD, 0.08, 0.1, 0.66, [x * 0.46, 0.05, -0.34]); bulong(c, [x * 0.3, 0.0, -0.36], n, 0.05, GILT); }
  // pha 2: bả vai trái dưới nắp giáp vai
  const v: XYZ = [-0.24, 0.2, -0.95], d = k.part('than', 'chest', { light: 'yeu2', at: [-1.2, 2.75, -1.1] }); tien(d, [[0.6, -0.14], [0.52, 0.12], [0.28, 0.24], [0.02, 0.26]], (i, u) => (i === 0 && Math.floor(u * 16) % 2 ? 0xffc040 : i > 1 ? 0xffc040 : 0xf26a0c), [-0.14, 0.14, -0.74], v, 16);
  dai(k.part('than', 'chest', { at: [-1.2, 2.75, -1.1] }), (i) => (i === 2 ? DARK : FUR2), [-0.12, 0.1, -0.66], v, 0.58, 0.2, 0.07, 14);
  const e = k.part('than', 'napB', { at: [-1.2, 2.75, -1.1] }); tien(e, [[0.72, -0.02], [0.66, 0.14], [0.4, 0.3], [0.02, 0.36]], (i, u) => [GOLD, Math.floor(u * 10) % 2 ? BRONZE : DARK, BRONZE][i], [-0.14, 0.12, -0.66], v, 14); vong(e, GILT, 0.6, 0.045, [-0.17, 0.16, -0.78], v, 18, 5);
  // pha 3: vệt trắng trên gáy dưới hai mảng bờm
  const g = k.part('than', 'gay', { light: 'yeu3', at: [0, 0, 0] }); tien(g, [[0.52, -0.16], [0.44, 0.04], [0.22, 0.12], [0.02, 0.14]], (i, u) => (i === 0 ? (Math.floor(u * 14) % 2 ? 0xffc040 : 0xf26a0c) : 0xffc040), [0, 4.02, -1.62], [0, 1, -0.06], 14, 1.25);
  for (const x of SIDES) { const h = k.part('than', x < 0 ? 'gayL' : 'gayR', { at: [0, 0, 0] }); for (let i = 0; i < 5; i++) h.sweep(i % 2 ? FUR2 : i === 2 ? MARK : BELLY, [[x * 0.62, 3.78, -2.2 + i * 0.26, 0.13], [x * 0.4, 4.16, -2.14 + i * 0.27, 0.17, 0.1], [x * 0.12, 4.3, -1.98 + i * 0.28, 0.13, 0.08], [x * -0.1, 4.42, -1.72 + i * 0.3, 0.008]], [0, 0, 1], 7, 2, 0.16); }
}

function phase2(k: Khung) {
  // cặp tay sau, giáp vai bốn lớp, đôi nanh cong
  for (const e of SIDES) {
    const R = e > 0 ? 'R' : 'L'; tayMeo(k, R + '2', e, HO, 'tay');
    const s = k.part('g2', 'gi' + R); for (let i = 0; i < 4; i++) for (let j = -1; j <= 1; j++) { const q = j * 0.62; tam(s, [e * (0.12 + i * 0.13), 0.82 - i * 0.24 - Math.abs(j) * 0.06, Math.sin(q) * 0.82], [e * (0.34 - i * 0.03), -0.42 - i * 0.05, Math.sin(q) * 0.14], [e * 0.8, 0.62, Math.sin(q) * 0.75], 0.62 + i * 0.04, 0.07, [[-0.5, 0], [-0.52, 0.72], [-0.2, 0.92], [0, 1.1], [0.2, 0.92], [0.52, 0.72], [0.5, 0]], j ? BRONZE : i % 2 ? 0x55452f : BRONZE, i === 3 ? GILT : GOLD, 1.3); }
    for (let i = 0; i < 3; i++) s.sweep(BONE, [[e * (0.42 + i * 0.1), 0.72 - i * 0.2, -0.34 + i * 0.34, 0.09], [e * (0.7 + i * 0.1), 1.02 - i * 0.18, -0.4 + i * 0.4, 0.06], [e * (0.86 + i * 0.1), 1.36 - i * 0.2, -0.36 + i * 0.42, 0.005]], [0, 0, 1], 6, 2);
    const w = k.part('g2', 'kiem' + R); w.sweep((t) => (t < 0.12 ? 0x7a5a48 : t > 0.86 ? 0xefe6cf : BONE), [[0, 0.35, 0, 0.1, 0.14], [0, 0.9, 0.05, 0.1, 0.2], [0, 1.6, 0.0, 0.085, 0.2], [0, 2.3, -0.22, 0.06, 0.15], [0, 2.95, -0.62, 0.02, 0.05], [0, 3.15, -0.8, 0.004]], [1, 0, 0], 8, 4, 0.06);
    w.sweep(DARK, [[0, -0.62, 0, 0.075], [0, 0.3, 0, 0.075]], [1, 0, 0], 8, 2); dai(w, (i) => (i === 2 ? BRONZE : GILT), [0, 0.36, 0], [0, 1, 0], 0.13, 0.16, 0.07, 10); hop(w, GOLD, 0.16, 0.1, 0.62, [0, 0.3, 0]); buou(w, GILT, [0, -0.68, 0], [0.13, 0.13, 0.13], [0, 0, 0], 8); for (let i = 0; i < 3; i++) vong(w, GOLD, 0.085, 0.02, [0, -0.4 + i * 0.22, 0], [0, 1, 0], 8, 4);
  }
}

function phase3(k: Khung) {
  // vòng cổ sắt và khoá k1
  const s = k.part('p3', 'neck', { at: [0, 0, 0] }); thatLung(s, 0x4a4440, 0, 2.92, -2.02, 1.04, 1.12, 0.13, 0.09, 0.1); for (const z of [-2.18, -1.86]) thatLung(s, GILT, 0, 2.92, z, 1.04, 1.12, 0.03, 0.11, 0.1); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; bulong(s, [Math.sin(a) * 1.14, 2.92 + Math.cos(a) * 1.22, -2.02 + Math.cos(a) * 0.1], [Math.sin(a), Math.cos(a), 0], 0.06, GILT); }
  const l = k.part('p3', 'k1'), g = k.part('p3', 'k1', { light: 'k1' }); hop(l, BRONZE, 0.72, 0.42, 0.66, [0, -0.22, -0.02]); hop(l, GOLD, 0.8, 0.08, 0.74, [0, -0.02, -0.02]); hop(l, GOLD, 0.8, 0.08, 0.74, [0, -0.42, -0.02]); for (const e of SIDES) { hop(l, GILT, 0.09, 0.46, 0.09, [e * 0.37, -0.22, -0.35]); tru(l, 0x4a4440, 0.06, 0.06, 0.85, [e * 0.22, 0.3, 0.2], [0, 1, 0.55], 8); }
  tien(g, [[0.28, 0], [0.22, 0.06], [0.02, 0.09]], 0xffa628, [0, -0.22, -0.36], [0, 0, -1], 14); tien(g, [[0.26, 0], [0.2, 0.05], [0.02, 0.07]], 0xffa628, [0, -0.47, -0.02], [0, -1, 0], 14);
  // dây vải tay, bao tay thêm
  for (const e of SIDES) for (const n of [(e > 0 ? 'R' : 'L'), (e > 0 ? 'R' : 'L') + '2']) { const c = k.part('p3', 'sh' + n); thatLung(c, RED, e * 0.16, -0.4, 0.14, 0.6, 0.62, 0.02, 0.02); c.sweep((t) => (Math.floor(t * 14) % 3 ? RED : RED2), Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI * 2; return [e * 0.17 + Math.sin(a) * 0.6, -0.5 + 0.1 * Math.sin(a * 2), 0.18 + Math.cos(a) * 0.66, 0.17, 0.05] as [number, number, number, number, number]; }), [0, 1, 0], 6, 1, 0.2); c.sweep(RED, [[e * 0.6, -0.5, 0.4, 0.16, 0.03], [e * 1.0, -0.8, 0.8, 0.2, 0.025], [e * 1.2, -1.3, 1.2, 0.16, 0.02], [e * 1.5, -1.5, 1.7, 0.01]], [0, 1, 0.4], 6, 3, 0.12); }
  // vòng lửa sau lưng
  const w = k.part('p3', 'luan', { light: 'lua' }), z: XYZ = [0, 0, 1];
  vong(w, FIRE, 1.62, 0.07, [0, 0, 0], z, 40, 6); vong(w, FIRE2, 1.18, 0.04, [0, 0, 0], z, 32, 5); vong(w, FIRE, 0.55, 0.05, [0, 0, 0], z, 20, 5);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.sin(a), y = Math.cos(a), m = i % 4 === 0 ? 1.9 : i % 2 ? 0.8 : 1.2; w.sweep(i % 2 ? FIRE : FIRE2, [[x * 1.66, y * 1.66, 0, 0.12, 0.04], [x * (1.66 + 0.18 * m) + y * 0.07, y * (1.66 + 0.18 * m) - x * 0.07, 0, 0.09, 0.04], [x * (1.66 + 0.4 * m), y * (1.66 + 0.4 * m), 0, 0.004]], [y, -x, 0], 6, 2); if (i % 2 === 0) w.sweep(FIRE, [[x * 0.56, y * 0.56, 0, 0.04], [x * 0.88, y * 0.88, 0, 0.07, 0.04], [x * 1.62, y * 1.62, 0, 0.025]], [y, -x, 0], 5, 2); else tien(w, [[0.13, 0], [0.02, 0.06]], FIRE2, [x * 1.4, y * 1.4, 0], [0, 0, -1], 8); }
  // hai hồn hổ lửa: đầu và thân khói
  for (const e of SIDES) { const h = k.part('p3', e < 0 ? 'hoL' : 'hoR', { light: 'hon' }), c = 0xf0500c, c2 = 0xff8c22;
    h.sweep((t) => (t < 0.45 ? c2 : c), [[0, -0.1, -0.62, 0.02], [0, -0.08, -0.56, 0.16, 0.12], [0, 0.04, -0.3, 0.3, 0.25], [0, 0.12, 0, 0.42, 0.38], [0, 0.0, 0.42, 0.34, 0.34], [0, -0.35, 0.95, 0.26, 0.24], [0, -0.75, 1.5, 0.16, 0.12], [0, -0.8, 2.2, 0.005]], [1, 0, 0], 9, 2, 0.2); h.sweep(c, [[0, -0.24, 0.06, 0.24, 0.1], [0, -0.38, -0.24, 0.2, 0.08], [0, -0.44, -0.48, 0.02]], [1, 0, 0], 7, 2);
    for (const x of SIDES) { buou(h, c2, [x * 0.3, 0.46, 0.02], [0.13, 0.15, 0.05], [0, 0, 0], 7); buou(h, 0x3a0c02, [x * 0.2, 0.16, -0.3], [0.09, 0.05, 0.08], [0, 0, x * 0.4], 6); h.sweep(0xfff0c0, [[x * 0.12, -0.14, -0.52, 0.035], [x * 0.12, -0.34, -0.5, 0.004]], [1, 0, 0], 5, 1); for (let i = 0; i < 4; i++) h.sweep(i % 2 ? c2 : c, [[x * 0.28, 0.1 - i * 0.12, 0.05 + i * 0.05, 0.1], [x * 0.5, 0.05 - i * 0.14, 0.35 + i * 0.05, 0.07], [x * 0.55, 0.12 - i * 0.16, 0.85, 0.004]], [0, 1, 0], 5, 2); } }
  // sỏi văng dưới chân bản thật
  for (let i = 0; i < 3; i++) { const c = k.part('bui', 'bui' + i); for (let j = 0; j < 6; j++) { const a = j * 1.05 + i, r = 0.35 + (j % 3) * 0.2; buou(c, j % 2 ? 0x8a7a64 : 0x5a4c40, [Math.sin(a) * r, 0.1 + (j % 4) * 0.16, Math.cos(a) * r], [0.1 + (j % 3) * 0.04, 0.09, 0.1], [j, j * 2, 0], 5); } }
}

let mau: Khung | null = null, bong: Khung | null = null;
export function danHinh(): Khung {
  if (!mau) { const k = new Khung('dan', BONES); torso(k); dauMeo(k, HO); stripes(k); for (const e of SIDES) { tayMeo(k, e > 0 ? 'R' : 'L', e, HO); chanMeo(k, e, HO); } dress(k); weak(k); phase2(k); phase3(k); mau = k.done(); void may; }
  return mau.twin();
}
/** Khung bóng hổ lửa (thưa mảnh). */
export function danBong(): Khung {
  if (!bong) { const k = new Khung('dan-bong', BONES); bongMeo(k, HO, 't', TAIL, 0.24, T.map(([z, y, w, h]) => [0, y, z, w, h])); bong = k.done(); }
  return bong;
}
