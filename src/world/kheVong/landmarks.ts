import { hash, type V3 } from '../saPa/kit';
import type { Forge } from './forge';
import { CRETE, IRON, LUMP, PAINT, WOOD } from './parts';
import { crystal, dim, flame, sunDisc, plume } from './relics';
import { eave, fireWheel, teslaHead } from './style';
import { anvil, bell, censer, hideDrum, sledge } from './wares';

/**
 * Vật mốc lớn của từng sân thêm. Sân có mỏm đá: hai chiếc đứng trên hai mỏm góc phía boss (gốc ở đỉnh mỏm, cao 3 m).
 * Sân không có mỏm: dựng sau tường lửng giữa hai miệng hang (khung wallAt: z âm là phía vách). Đều ngoài chỗ người đi và trên tầm bắn.
 */
type Draw = (f: Forge, q: number) => void;
const both = (draw: (m: number) => void) => { draw(-1); draw(1); };
const O = [0, 0], U4 = [[0, 0], [1, 0], [1, 1], [0, 1]];
const gloom = (f: Forge, w: number, y0: number, y1: number, d: number, z = 0) => f.shade(() => f.box(CRETE, -w, y0, z - d, w, y1, z + d, 0, { skip: 'b' }));

/** Trên mỏm đá góc sân, mặt +z quay vào giữa sân. */
export const CROWN: Record<number, Draw> = {
  // Lư đồng khổng lồ, khói xanh ngọc
  6: (f, q) => { f.block(CRETE, -1.7, -0.5, -1.7, 1.7, 0.3, 1.7, 0.14, 0x727c74, { rough: 0.06, seed: q }); f.block(CRETE, -1.4, 0.26, -1.4, 1.4, 0.62, 1.4, 0.1, 0x88928a, { rough: 0.04, seed: q + 1 }); censer(f, 0, 0.6, 0, 1.55); gloom(f, 1.1, 1.2, 4.3, 1.1); },
  // Đe khổng lồ, phôi thép nung trắng, búa tạ gác mặt đe
  7: (f, q) => { f.block(CRETE, -2.1, -0.5, -1.3, 2.1, 0.4, 1.3, 0.12, 0x6c6058, { rough: 0.06, seed: q }); anvil(f, 0.38, 0, 2.3, 0x77716c); f.block('glow', -0.5, 2.55, -0.2, 0.75, 2.78, 0.2, 0.05, 0xffe6a0); f.at(0.75, 3.05, 0, 0.35, () => sledge(f, 2.0), 0, -1.05); gloom(f, 1.4, 0.4, 2.5, 0.6); },
  // Trống da vằn hổ, đường kính hơn 3 m, khung gỗ sơn
  8: (f, q) => { both((m) => { for (const z of [-0.95, 0.95]) f.strut(WOOD, [m * 1.95, -0.4, z * 1.25], [m * 1.6, 4.5, z * 0.55], 0.26, 0.26, 0x5c3a30, true); f.strut(WOOD, [m * 1.86, 1.0, -1.05], [m * 1.86, 1.0, 1.05], 0.18, 0.2, 0x6b463a, true); f.strut(WOOD, [m * 1.62, 4.35, -0.75], [m * 1.62, 4.35, 0.75], 0.24, 0.24, 0x7a3a2e, true); }); f.strut(WOOD, [-2.2, 4.55, 0], [2.2, 4.55, 0], 0.34, 0.3, 0x7a3a2e, true); hideDrum(f, 0, 2.45, 0, 1.62, 1.5, q); both((m) => { f.pipe(LUMP, [[m * 1.1, 4.45, 0], [m * 1.0, 3.75, 0]], 0.05, 5, 0xa89268); f.at(m * 2.2, 4.55, 0, 0, () => { for (let i = 0; i < 3; i++) f.tri(PAINT, [0, -0.1, -0.1 + i * 0.1], [0, 0.12, -0.1 + i * 0.1], [m * 0.6, 0.45, -0.1 + i * 0.1], O, O, O, 0xd8c08c); for (let i = 0; i < 3; i++) f.tri(PAINT, [0, 0.12, -0.1 + i * 0.1], [0, -0.1, -0.1 + i * 0.1], [m * 0.6, 0.45, -0.1 + i * 0.1], O, O, O, 0xb89c6c); }); }); gloom(f, 1.6, 0.9, 4.0, 0.7); },
  // Bánh xe lửa cao hơn 5 m
  10: (f, q) => { f.block(CRETE, -1.6, -0.5, -1.0, 1.6, 0.45, 1.0, 0.12, 0x6f6259, { rough: 0.06, seed: q }); both((m) => { for (const z of [-0.75, 0.75]) f.strut(IRON, [m * 1.25, 0.4, z], [0, 2.75, z * 0.75], 0.2, 0.2, 0x3a3432); }); f.drum(IRON, [0, 2.75, -0.85], [0, 2.75, 0.85], 0.16, 10, 0x5d4c42); fireWheel(f, 0, 2.75, 0, 2.05, 13, q, 0.2); gloom(f, 1.5, 1.2, 4.3, 0.3); },
  // Tháp sét ba đầu
  12: (f, q) => { f.block(CRETE, -1.5, -0.5, -1.2, 1.5, 0.5, 1.2, 0.12, 0x7b7f86, { rough: 0.05, seed: q }); for (const x of [-0.55, 0.55]) for (const z of [-0.55, 0.55]) f.strut(IRON, [x * 1.5, 0.45, z * 1.3], [x * 0.7, 3.4, z * 0.6], 0.14, 0.14, 0x6c6864); for (let i = 0; i < 3; i++) { const a = 0.6 + i * 0.95, w = 0.78 - i * 0.12; for (const z of [-1, 1]) f.strut(IRON, [-w, a, z * w * 0.86], [w - 0.1, a + 0.95, z * (w - 0.1) * 0.86], 0.07, 0.07, 0x5c5854); both((m) => f.strut(IRON, [m * w, a, -w * 0.86], [m * (w - 0.1), a + 0.95, (w - 0.1) * 0.86], 0.07, 0.07, 0x5c5854)); } f.block(IRON, -1.75, 3.35, -0.45, 1.75, 3.62, 0.45, 0.06, 0x77716d); teslaHead(f, 0, 3.6, 1.15); both((m) => { f.strut(IRON, [m * 0.5, 2.2, 0], [m * 1.45, 3.4, 0], 0.12, 0.12, 0x6c6864); teslaHead(f, m * 1.3, 3.6, 0.72); }); gloom(f, 0.7, 0.4, 3.4, 0.6); },
};
/** Sau tường lửng, giữa hai miệng hang: nửa bề rộng và cách dựng. */
export const WALLSIDE: Record<number, { half: number; draw: Draw }> = {
  // Tháp chuông đồng mái cong
  9: { half: 1.75, draw: (f) => { both((m) => { f.block(CRETE, m * 1.4 - 0.36, 1.0, -1.45, m * 1.4 + 0.36, 1.75, -0.35, 0.08, 0x8f8a9e, { rough: 0.04, seed: m + 2 }); for (const z of [-1.25, -0.55]) f.block(CRETE, m * 1.4 - 0.17, 1.7, z - 0.17, m * 1.4 + 0.17, 5.1, z + 0.17, 0.05, 0xa49fb2, { ao: 0.8 }); f.box('bronze', m * 1.4 - 0.2, 3.3, -1.44, m * 1.4 + 0.2, 3.42, -0.36, 0x9d98ac, { skip: '' }); }); f.block(CRETE, -1.85, 5.05, -1.5, 1.85, 5.4, -0.3, 0.07, 0xb4afc0); f.at(0, 0, -0.9, 0, () => { eave(f, 2.5, 5.4, 1.15, 0.85, 0x6a6482); f.lathe('bronze', 0, 6.3, 0, [[0.2, 0], [0.26, 0.14], [0.1, 0.34], [0.14, 0.44], [0, 0.72]], 8, 0xb4aeb0); }); f.pipe(IRON, [[0, 5.1, -0.9], [0, 4.75, -0.9]], 0.05, 6, 0x4a4658); bell(f, 0, 4.75, -0.9, 0.98, 2.3); gloom(f, 1.7, 1.2, 6.0, 0.6, -0.9); } },
  // Thác đóng băng tràn từ vách xuống sau tường
  11: { half: 3.1, draw: (f, q) => {
    const N = 15; for (let i = 0; i < N; i++) { const t = i / (N - 1), x = -2.75 + t * 5.5, e = 1 - Math.abs(t * 2 - 1) ** 2.2, r = 0.24 + hash(i, q) * 0.2, H = 5.0 + e * 3.6 + hash(i, q, 1) * 1.1, z0 = -0.95 - (i % 2) * 0.35 - (1 - e) * 0.4, n = 7, hex = [0x7fa9ba, 0x92b7c4, 0xa6c6d0, 0x6f9db2][Math.floor(hash(i, q, 2) * 4)], R: [number, number, number][] = [[r * 1.35, 0, 0], [r * 0.95, 0.16, -0.05], [r * 1.25, 0.34, -0.28], [r * 0.85, 0.52, -0.7], [r * 1.1, 0.7, -1.2], [r * 0.8, 0.86, -1.9], [r * 1.0, 1, -2.9]], P = (j: number, k: number): V3 => { const a = (k / n) * 6.2832 + i, w = R[j][0] * (0.85 + hash(i, j * n + (k % n), q) * 0.3); return [x + Math.sin(a) * w, 1.0 + R[j][1] * H, z0 + R[j][2] + Math.cos(a) * w]; };
      for (let j = 0; j + 1 < R.length; j++) for (let k = 0; k < n; k++) { const c = 0.72 + R[j][1] * 0.35 + (hash(i, j, k + q) - 0.5) * 0.24; f.quad(PAINT, P(j, k), P(j, k + 1), P(j + 1, k + 1), P(j + 1, k), U4, hex, [c, c, c * 1.12, c * 1.12]); }
      if (i % 2) for (const [h, o] of [[0.42, -0.5], [0.66, -1.05]] as const) f.lathe(PAINT, x + 0.12, 1.0 + h * H - 0.9, z0 + o + r * 0.9, [[0, 0], [0.06, 0.45], [0.12, 0.95]], 5, 0xb4d0da); }
    for (let i = 0; i < 7; i++) f.lump(PAINT, -2.6 + i * 0.87, 1.35, -0.6 - hash(i, q, 5) * 0.3, 0.5, 0.32, 0.34, q + i, 0xaebcc4); for (let i = 0; i < 6; i++) crystal(f, -2.7 + i * 1.08, 1.1, -0.45, 0.14, 0.7 + hash(i, q, 6) * 0.8, (i - 2.5) * 0.12, 0.12, q + i * 3); gloom(f, 2.5, 1.2, 6.5, 0.4, -1.3);
  } },
  // Đàn tế bậc cấp đội mặt trời đồng xoè lông
  13: { half: 2.4, draw: (f, q) => { for (let i = 0; i < 5; i++) { const w = 2.3 - i * 0.36, d = 1.0 - i * 0.13; f.block(CRETE, -w, 1.0 + i * 0.52, -1.1 - d, w, 1.56 + i * 0.52, -1.1 + d, 0.05, [0xa99b80, 0xb5a688, 0x9c8f76, 0xb0a283, 0xbcae8e][i], { rough: 0.03, seed: q + i }); f.box('bronze', -w + 0.16, 1.2 + i * 0.52, -1.1 + d - 0.01, w - 0.16, 1.3 + i * 0.52, -1.1 + d + 0.018, 0xae9668, { skip: 'nb' }); } for (let i = 0; i < 7; i++) { const u = (i - 3) * 0.34; plume(f, u, 3.9, -1.3, 3.5 - Math.abs(i - 3) * 0.36, 0.32, u * 1.5, i % 2 ? 0xae9668 : 0xc2a46a); } f.at(0, 4.75, -1.0, 0, () => { sunDisc(f, 0, 0, 0.12, 1.3, 20, 0xbd9a5e); f.drum('bronze', [0, 0, -0.05], [0, 0, 0.12], 1.0, 20, 0x7d6540); f.drum('glow', [0, 0, 0.16], [0, 0, 0.24], 0.32, 12, dim(0xffd870, 0.95)); }); both((m) => { f.lathe('bronze', m * 1.85, 2.08, -0.7, [[0.1, 0], [0.3, 0.16], [0.3, 0.22], [0.2, 0.2]], 8, 0xae9668); flame(f, m * 1.85, 2.22, -0.7, 0.2, 0.7, q + m); }); gloom(f, 1.6, 1.2, 3.4, 0.7, -1.1); } },
};
