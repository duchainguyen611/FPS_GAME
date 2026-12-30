import { hash, type V3 } from '../../saPa/kit';
import { boardUV } from '../atlas';
import type { Forge } from '../forge';
import { scatterPools, tracks } from '../ground';
import { LINK, type Piece } from '../layout';
import { BRICK, CRETE, GLASS, HEWN, IRON, LAMP, LUMP, PAINT, TIN, WOOD } from '../parts';
import { banner, heap, outfit, pennants, shutGate, teaCorner, weighbridge } from '../props';
import { board } from '../structures';
import type { Yard } from '../yard';
import { bolt, both, brickPier, bricks, coping, dimmer, frames, gloom, HALF, item, plaster, pole, reserve, sides, spill, stain, stand, tinSlope } from './khe0';
import type { Own } from './types';

/** Sân 1 Trạm cân: ga cân than kiểu cũ. Nhà cân gạch quét vôi vàng khung gỗ, cửa chớp xanh, mái tôn; tường gạch mũ bê tông sứt; cổng trụ gạch đội đòn cân. */
const VOI = 0xd8b877, WHITE = 0xcfc8b4, FRAME = 0x7c5f48, SHUTTER = 0x4f7a68;

/** Tường gạch: bệ đá, trụ gạch nhô, vôi trắng còn sót từng mảng, mũ bê tông sứt; tường đầu sân cắm mảnh chai. */
function wall(f: Forge, s: Forge, L: number, H: number, T: number, q: number) {
  gloom(f, 0, 0, -T, L, H - 0.05, Math.min(-0.09, -T / 2)); const n = Math.max(1, Math.round(L / 3.2)), w = L / n, C = H - 0.13;
  f.box(HEWN, 0, 0, -T, L, 0.26, 0.03, 0xa09c90, { skip: 'nb', ao: 0.5 }); bricks(f, 0, 0.26, L, C, -0.05, 0xc2b4a8, 0.7, 0.96, q * 0.37);
  for (let i = 0; i < n; i++) {
    const a = i * w, b = a + w, h = hash(i, q, 1);
    if (h < 0.72) plaster(f, CRETE, a + 0.22, b - 0.22, 0.28, C - 0.02, -0.02, 0.03, q + i * 7, WHITE, (_, v) => 0.62 - v * 0.34 + (h - 0.36) * 0.3, 0.2);
    stain(f, 'moss', a + w / 2, 0.42, -0.012, w * 0.94, 0.5, 0.75); stain(f, h < 0.5 ? 'water' : 'rust', a + w * (0.3 + h * 0.4), C - 0.36, -0.011, 0.6 + h * 0.6, 0.72, 0.7);
  }
  for (let i = 0; i <= n; i++) { const x = Math.min(L - 0.2, Math.max(0.2, i * w)); f.box(BRICK, x - 0.19, 0.26, -T, x + 0.19, C, 0.02, 0xbcaea2, { skip: 'nbt', ao: 0.72 }); }
  coping(f, CRETE, L, C, H, -T - 0.03, 0.055, q, 0xb8b4a6, 1.45);
  if (H > 1.8) for (let i = 0, m = Math.floor(L * 5); i < m; i++) { if (hash(i, q, 4) < 0.2) continue; const x = 0.1 + ((i + hash(i, q, 5)) / m) * (L - 0.2), z = -T / 2 + (hash(i, q, 6) - 0.5) * 0.18, k = 0.06 + hash(i, q, 7) * 0.09, a = hash(i, q, 8) * 3.1, c = Math.cos(a) * 0.035, d = Math.sin(a) * 0.035, hex = [0x5f8a62, 0x4c7a70, 0x8a7a48, 0x9ab0a8][Math.floor(hash(i, q, 9) * 4)], O = [0, 0], A: V3 = [x - c, H - 0.02, z - d], B: V3 = [x + c, H - 0.02, z + d], P: V3 = [x + c * 0.4, H + k, z]; s.tri(PAINT, A, B, P, O, O, O, hex, [0.6, 0.6, 1.3]); s.tri(PAINT, B, A, P, O, O, O, hex, [0.6, 0.6, 1.1]); }
}

/** Cửa sổ khung gỗ, sáu ô kính, hai cánh chớp mở áp tường, bệ đá, mái hắt ngói gỗ; tâm (x, y) trên mặt +z. */
function shutters(f: Forge, s: Forge, x: number, y: number, seed: number) {
  const w = 1.2, h = 1.06, t = boardUV('kinh'), z = 0.005;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a = x - w / 2 + (i * w) / 3, b = a + w / 3, c = y - h / 2 + (j * h) / 2, d = c + h / 2, e = hash(i + j * 3, seed), k = e < 0.18 ? 0.1 : 0.5 + e * 0.5, U = (p: number) => t[0] + (t[2] - t[0]) * p, V = (p: number) => t[1] + (t[3] - t[1]) * p; f.quad(GLASS, [a, c, z], [b, c, z], [b, d, z], [a, d, z], [[U(i / 3), V(j / 2)], [U((i + 1) / 3), V(j / 2)], [U((i + 1) / 3), V((j + 1) / 2)], [U(i / 3), V((j + 1) / 2)]], 0xffffff, [k, k, k, k]); }
  for (const [a, b, c, d] of [[-w / 2 - 0.09, h / 2, w / 2 + 0.09, h / 2 + 0.1], [-w / 2 - 0.09, -h / 2, -w / 2, h / 2], [w / 2, -h / 2, w / 2 + 0.09, h / 2]]) f.box(WOOD, x + a, y + b, -0.03, x + c, y + d, 0.05, 0x8d745c, { skip: 'n', rot: d - b < 0.2 });
  f.box(WOOD, x - w / 2, y - 0.02, 0, x + w / 2, y + 0.02, 0.03, 0x8d745c, { skip: 'n', rot: true }); for (const e of [-w / 6, w / 6]) f.box(WOOD, x + e - 0.018, y - h / 2, 0, x + e + 0.018, y + h / 2, 0.028, 0x8d745c, { skip: 'nbt' });
  f.block(HEWN, x - w / 2 - 0.16, y - h / 2 - 0.12, -0.05, x + w / 2 + 0.16, y - h / 2, 0.09, 0.02, 0xb3aea2, { rough: 0.015, seed });
  for (const m of [-1, 1]) {   // cánh chớp
    const x0 = m > 0 ? x + w / 2 + 0.1 : x - w / 2 - 0.1 - w / 2, x1 = x0 + w / 2, tilt = (hash(seed, m) - 0.5) * 0.02, lo = y - h / 2 - 0.02 + tilt, hi = y + h / 2 + 0.05 + tilt;
    f.box(PAINT, x0, lo, 0.028, x1, hi, 0.05, dimmer(SHUTTER, 0.62), { skip: 'n' }); for (const [a, b, c, d] of [[0, 0, 0.055, 1], [w / 2 - 0.055, 0, w / 2, 1]]) f.box(PAINT, x0 + a, lo + b, 0.05, x0 + c, lo + (hi - lo) * d, 0.072, SHUTTER, { skip: 'nb' });
    for (const v of [0, 0.47, 0.94]) f.box(PAINT, x0 + 0.055, lo + (hi - lo) * v, 0.05, x1 - 0.055, lo + (hi - lo) * v + 0.065, 0.07, SHUTTER, { skip: 'new' });
    for (let i = 0; i < 15; i++) { const v = lo + 0.09 + i * 0.07; if (Math.abs(i - 7) < 1 || hash(i, seed, m) < 0.05) continue; f.quad(PAINT, [x0 + 0.055, v, 0.067], [x1 - 0.055, v, 0.067], [x1 - 0.055, v + 0.06, 0.052], [x0 + 0.055, v + 0.06, 0.052], [[0, 0], [1, 0], [1, 1], [0, 1]], SHUTTER, [1.05, 1.05, 0.62, 0.62]); }
    for (const v of [0.16, 0.84]) s.box(IRON, m > 0 ? x0 - 0.06 : x1 - 0.02, lo + (hi - lo) * v, 0.05, m > 0 ? x0 + 0.02 : x1 + 0.06, lo + (hi - lo) * v + 0.035, 0.078, 0x4a4340, { skip: 'n' });
  }
  stain(f, 'water', x - 0.3, y - h / 2 - 0.45, 0.004, 1.2, 0.7, 0.6);
}
/** Nhà cân: khung gỗ, gạch xây, vôi vàng bong từng mảng, mái tôn hai dốc hở kèo, ống khói gạch hoặc cột chuông. */
function house(yd: Yard, p: Piece, no: number) {
  stand(yd, p, p.x < yd.W / 2 ? HALF : -HALF, (f, s, W, D, H) => {
    f.block(HEWN, -W - 0.05, 0, -D - 0.05, W + 0.05, 0.4, D + 0.05, 0.05, 0xa7a396, { ao: 0.5, rough: 0.02, seed: no }); gloom(f, -W + 0.12, 0, -D + 0.12, W - 0.12, H, D - 0.12);
    sides(f, s, W, D, (h, i) => {
      const seed = no * 31 + i * 7, bays = i % 2 ? 4 : 3, w = (h * 2) / bays;
      bricks(f, -h, 0.38, h, H, -0.05, 0xc4b6aa, 0.72, 0.95, seed * 0.21);
      for (let b = 0; b < bays; b++) { const a = -h + b * w; plaster(f, CRETE, a + 0.07, a + w - 0.07, 1.22, H - 0.18, -0.015, 0.035, seed + b, VOI, (u, v) => 0.2 + (1 - v) * 0.3 + Math.abs(u - 0.5) * 0.12, 0.24); if (b) f.box(WOOD, a - 0.075, 0.38, -0.05, a + 0.075, H - 0.14, 0.03, FRAME, { skip: 'nbt', ao: 0.75 }); }
      f.box(WOOD, -h, 1.08, -0.05, h, 1.22, 0.022, dimmer(FRAME, 1.08), { skip: 'new', rot: true }); f.box(WOOD, -h, H - 0.18, -0.05, h, H, 0.036, dimmer(FRAME, 0.92), { skip: 'new', rot: true });
      for (const m of [-1, 1]) f.strut(WOOD, [m * (h - 0.16), 1.24, -0.005], [m * (h - w + 0.1), H - 0.22, -0.005], 0.05, 0.11, dimmer(FRAME, 0.95)); stain(f, 'moss', 0, 0.62, -0.04, h * 1.9, 0.6, 0.7); stain(f, 'water', h * 0.45, 2.5, -0.008, 1.5, 1.6, 0.6);
      if (i % 2) for (const x of [-w, w]) shutters(f, s, x, 2.18, seed + x);
      else if (i === 2) { shutters(f, s, 0, 2.2, seed); for (let k = 0; k < 5; k++) f.pipe(PAINT, [[-2.4 + k * 0.11, 0.4, 0.045], [-2.4 + k * 0.11, 3.3, 0.045]], 0.014, 4, 0x33383a); f.box(PAINT, -2.55, 1.35, -0.02, -1.85, 1.95, 0.085, 0x6d7f7a, { skip: 'n' }); }
    });
    for (const a of [-1, 1]) for (const b of [-1, 1]) { f.box(WOOD, a > 0 ? W - 0.15 : -W - 0.045, 0.36, b > 0 ? D - 0.15 : -D - 0.045, a > 0 ? W + 0.045 : -W + 0.15, H - 0.005, b > 0 ? D + 0.045 : -D + 0.15, dimmer(FRAME, 1.05), { skip: 'bt', ao: 0.7 }); }
    // Mặt cửa: cửa ván hai cánh sơn xanh, khuôn gỗ, bậc đá, biển, đèn chụp men, mặt đồng hồ cân
    f.at(0, 0, D, 0, () => s.at(0, 0, D, 0, () => {
      for (const m of [-1, 1]) { f.box(WOOD, m > 0 ? 0.54 : -0.67, 0.38, -0.04, m > 0 ? 0.67 : -0.54, 2.5, 0.06, 0x8a715a, { skip: 'nb' }); for (let i = 0; i < 4; i++) { const a = m > 0 ? 0.01 + i * 0.132 : -0.538 + i * 0.132; f.box(PAINT, a + 0.004, 0.4, -0.03, a + 0.128, 2.38, 0.02 + (i % 2) * 0.004, dimmer(SHUTTER, 0.86 + hash(i, no, m) * 0.24), { skip: 'nbt', ao: 0.75 }); } for (const y of [0.62, 1.35, 2.1]) f.box(IRON, m > 0 ? 0.05 : -0.52, y, 0.02, m > 0 ? 0.52 : -0.05, y + 0.06, 0.036, 0x4c4642, { skip: 'n' }); s.strut(IRON, [m * 0.07, 1.42, 0.06], [m * 0.07, 1.62, 0.06], 0.024, 0.024, 0x2c2c2c, true); }
      f.box(WOOD, -0.67, 2.38, -0.04, 0.67, 2.52, 0.07, 0x8a715a, { skip: 'n', rot: true }); f.block(HEWN, -0.86, 0, -0.02, 0.86, 0.1, 0.4, 0.03, 0xb0aa9c, { rough: 0.02, seed: no }); f.block(HEWN, -0.76, 0.08, -0.02, 0.76, 0.41, 0.085, 0.03, 0xa8a294, { rough: 0.015, seed: no + 1 });
      board(f, `can${no}`, 0, 2.86, 0.04, 1.5); board(f, no % 2 ? 'mu' : 'noiquy', 1.72, 1.86, 0.03, 0.84); board(f, no % 2 ? 'so' : 'tai', -1.78, 1.9, 0.03, no % 2 ? 1.5 : 1.15);
      f.pipe(IRON, [[0, 3.24, 0], [0, 3.44, 0.22], [0, 3.32, 0.46]], 0.02, 5, 0x3f4448, 0.1); f.lathe(PAINT, 0, 3.12, 0.46, [[0.24, 0], [0.2, 0.05], [0.05, 0.17], [0, 0.19]], 10, 0x2f5a4c); f.lathe('glow', 0, 3.1, 0.46, [[0, 0], [0.09, 0.05]], 8, LAMP);
    }));
    // Đầu hồi: ván đứng quét vôi, mái tôn hai dốc, đầu kèo thò ra
    const E = W + 0.3, top = H + 1.05, len = Math.hypot(E, top - H - 0.02), tilt = Math.atan2(top - H - 0.02, E), Y = (x: number) => H - 0.02 + (top - H) * (1 - Math.abs(x) / E);
    for (const m of [1, -1]) f.at(0, 0, m * D, m > 0 ? 0 : Math.PI, () => {
      const n = 26, w = (W * 2) / n; for (let i = 0; i < n; i++) { const a = -W + i * w, b = a + w - 0.012, k = 0.8 + hash(i, no, m) * 0.3, lo = H - 0.02; f.quad(WOOD, [a, lo, 0.01], [b, lo, 0.01], [b, Y(b) - 0.02, 0.01], [a, Y(a) - 0.02, 0.01], [[a, 0], [b, 0], [b, 1], [a, 1]], 0x9c8568, [k * 0.8, k * 0.8, k, k]); }
      f.drum(PAINT, [0, H + 0.42, 0.0], [0, H + 0.42, 0.05], 0.25, 16, 0x55483a); f.drum(PAINT, [0, H + 0.42, 0.04], [0, H + 0.42, 0.062], 0.215, 16, 0xe6dfc8);
      for (let i = 0; i < 12; i++) { const a = i * 0.5236; f.strut(PAINT, [Math.sin(a) * 0.16, H + 0.42 + Math.cos(a) * 0.16, 0.066], [Math.sin(a) * 0.2, H + 0.42 + Math.cos(a) * 0.2, 0.066], 0.014, 0.008, 0x2a2624); } { const a = no * 1.3 + 0.6; f.strut(PAINT, [0, H + 0.42, 0.07], [Math.sin(a) * 0.17, H + 0.42 + Math.cos(a) * 0.17, 0.07], 0.018, 0.008, 0x231f1e); }
      for (const e of [-1, 1]) f.strut(WOOD, [e * (E + 0.02), H - 0.1, 0.24], [0, top - 0.08, 0.24], 0.13, 0.05, 0x7a6550, true);
    });
    for (const m of [1, -1]) { f.at(m * E, H + 0.02, 0, m * HALF, () => f.at(0, 0, 0, 0, () => tinSlope(f, D + 0.32, len, no * 3 + m, [0x8f6c5a, 0x9c8a7c, 0x7f6455, 0xa07460, 0x8d8f8a]), tilt)); for (let i = 0; i < 9; i++) { const z = -D + (i * D * 2) / 8; f.strut(WOOD, [m * (E - 0.04), H - 0.07, z], [m * (W - 0.05), H + 0.06, z], 0.08, 0.1, 0x7a6550, true); } f.strut(TIN, [m * (E + 0.06), H - 0.02, -D - 0.32], [m * (E + 0.06), H - 0.02, D + 0.32], 0.13, 0.1, 0x8b8f88, true); f.pipe(PAINT, [[m * (E + 0.06), H - 0.06, -D + 0.2], [m * (W + 0.05), H - 0.4, -D + 0.2], [m * (W + 0.05), 0.13, -D + 0.2], [m * (W + 0.09), 0.05, -D + 0.2]], 0.045, 7, 0x7b8480, 0.12); }
    f.strut(TIN, [0, top + 0.03, -D - 0.34], [0, top + 0.03, D + 0.34], 0.36, 0.07, 0x86665a, true);
    if (no % 2) { const z = no === 1 ? 2.3 : -2.3, x = 1.1; f.box(BRICK, x - 0.3, Y(x) - 0.3, z - 0.3, x + 0.3, top + 0.85, z + 0.3, 0xbcaea2, { skip: 'tb' }); f.box(BRICK, x - 0.36, top + 0.62, z - 0.36, x + 0.36, top + 0.8, z + 0.36, 0xc6b8ac, {}); f.block(CRETE, x - 0.38, top + 0.85, z - 0.38, x + 0.38, top + 0.96, z + 0.38, 0.03, 0x9d988c, { rough: 0.03, seed: no }); f.lathe(IRON, x, top + 0.94, z, [[0.15, 0], [0.13, 0.4], [0.24, 0.42], [0.02, 0.62]], 9, 0x5c4c42); }
    else { for (const m of [-1, 1]) f.strut(WOOD, [m * 0.3, Y(0.3) - 0.1, 1.6], [m * 0.24, top + 1.05, 1.6], 0.09, 0.09, FRAME); f.strut(WOOD, [-0.42, top + 1.05, 1.6], [0.42, top + 1.05, 1.6], 0.11, 0.1, FRAME, true); f.lathe('bronze', 0, top + 0.52, 1.6, [[0.2, 0], [0.16, 0.08], [0.12, 0.3], [0.03, 0.4], [0.02, 0.5]], 10, 0xa58a4c); }
    f.shade(() => { for (const m of [1, -1]) f.quad(TIN, [m * E, H - 0.06, -D - 0.3], [m * E, H - 0.06, D + 0.3], [0, top - 0.06, D + 0.3], [0, top - 0.06, -D - 0.3], [UV, UV, UV, UV], 0); if (no % 2) { const z = no === 1 ? 2.3 : -2.3; f.box(BRICK, 0.8, H, z - 0.3, 1.4, top + 1, z + 0.3, 0); } });
  });
}
const UV = [0, 0];
/** Băng chuyền than trên bệ gạch: má gỗ, con lăn, băng cao su trũng, than cục, thùng dỡ hai đầu. */
function belt(yd: Yard, p: Piece) {
  stand(yd, p, 0, (f, s, X, Z, H) => {
    gloom(f, -X + 0.12, 0, -Z + 0.12, X - 0.12, H - 0.2, Z - 0.12); const sd = p.x;
    f.block(HEWN, -X, 0, -Z, X, 0.16, Z, 0.04, 0x9d998c, { ao: 0.5, rough: 0.02, seed: sd });
    sides(f, s, X - 0.05, Z - 0.05, (h, i) => {
      bricks(f, -h, 0.14, h, 0.62, -0.03, 0xbfb1a5, 0.62, 0.9, i * 0.7 + sd); const n = i % 2 ? 5 : 2; for (let k = 0; k <= n; k++) { const x = -h + (k * h * 2) / n, a = Math.max(-h, x - 0.13), b = Math.min(h, x + 0.13); f.box(BRICK, a, 0.14, -0.05, b, 0.62, 0.02, 0xc8baae, { skip: 'nbt', ao: 0.7 }); }
      f.box(CRETE, -h - 0.02, 0.6, -0.1, h + 0.02, 0.68, 0.045, 0xaaa598, { skip: 'n' }); stain(f, 'moss', 0, 0.28, 0.024, h * 1.9, 0.36, 0.7);
      if (i % 2) {   // hai má dài: ván gỗ, đai sắt, con lăn ló ra
        for (const [y, t] of [[0.68, 0], [0.83, 0.012]]) for (let k = 0; k < 3; k++) f.box(WOOD, -h + (k * h * 2) / 3 + 0.006, y + 0.004, -0.06, -h + ((k + 1) * h * 2) / 3 - 0.006, y + 0.142, 0.01 + t, [0x9b8268, 0x87705a, 0xa98f74][(k + i + (t ? 1 : 0)) % 3], { skip: 'n', rot: true });
        for (let k = 0; k < 7; k++) { const x = -h + 0.3 + (k * (h * 2 - 0.6)) / 6; f.box(IRON, x - 0.035, 0.6, 0, x + 0.035, H + 0.01, 0.036, 0x6c5a4e, { skip: 'n' }); bolt(s, x, 0.75, 0.04, 0.02); bolt(s, x, 0.9, 0.04, 0.02); }
      } else { f.box(WOOD, -h, 0.68, -0.05, h, 0.84, 0.01, 0x8c755e, { skip: 'n', rot: true }); f.quad(LUMP, [-h + 0.12, 0.7, 0.03], [h - 0.12, 0.7, 0.03], [h - 0.12, H - 0.06, -0.02], [-h + 0.12, H - 0.06, -0.02], [UV, UV, UV, UV], 0x232528, [0.6, 0.6, 1, 1]); f.drum(IRON, [-h + 0.1, H - 0.2, -0.1], [h - 0.1, H - 0.2, -0.1], 0.13, 12, 0x7b7672); }
    });
    for (const [a, b, c, d] of [[-0.88, -0.03, -0.42, -0.15], [-0.42, -0.15, 0.42, -0.15], [0.42, -0.15, 0.88, -0.03]]) f.quad(LUMP, [a, H + b, Z - 0.1], [c, H + d, Z - 0.1], [c, H + d, -Z + 0.1], [a, H + b, -Z + 0.1], [UV, UV, UV, UV], 0x26282b, [0.9, 0.9, 0.9, 0.9]);
    for (let i = 0; i < 5; i++) heap(i % 2 ? s : f, (hash(i, sd) - 0.5) * 0.2, H - 0.16, -Z + 0.9 + i * 1.55, 0.6, 0.13, 0.72, sd * 10 + i, 7); spill(s, 0, 0.02, 0, X + 0.7, Z + 0.7, 22, sd + 4, 0.06);
  });
}

/** Cổng: hai trụ gạch vuông, dầm thép tán đinh, trên đỉnh là đòn cân khổng lồ với hai đĩa cân treo quả cân và than. */
function gate(f: Forge, s: Forge) {
  const A = LINK.half + 0.02;
  both((m) => {
    const x0 = m > 0 ? A + 0.05 : -A - 0.95, x1 = x0 + 0.9; brickPier(f, x0, -0.42, x1, 0.42, 5.7, m + 5, 0xb9b3a4, 0.5); for (const y of [1.5, 3.9]) f.box(IRON, x0 - 0.02, y, -0.44, x1 + 0.02, y + 0.09, 0.44, 0x6c5a4e, {}); stain(f, 'water', (x0 + x1) / 2, 4.4, 0.426, 0.8, 1.4, 0.7); stain(f, 'moss', (x0 + x1) / 2, 0.75, 0.426, 0.86, 0.6, 0.8);
    // Đĩa cân: treo ba xích, một bên quả cân, một bên than
    const px = m * 3.35, y = 5.95; f.lathe('bronze', px, y, 0, [[0.0, 0], [0.5, 0.05], [0.66, 0.16], [0.68, 0.2], [0.6, 0.15], [0, 0.07]], 16, 0xa08a52); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; f.pipe(IRON, [[px + Math.sin(a) * 0.64, y + 0.18, Math.cos(a) * 0.64], [px, y + 1.55, 0]], 0.016, 4, 0x4a4542); }
    if (m > 0) heap(f, px, y + 0.08, 0, 0.5, 0.34, 0.5, 5, 9); else for (const [a, b, k] of [[-0.18, 0.05, 1], [0.24, 0.1, 0.72], [0.05, -0.28, 0.55]]) { f.lathe(IRON, px + a, y + 0.1, b, [[0.17 * k, 0], [0.18 * k, 0.03], [0.17 * k, 0.3 * k], [0.06 * k, 0.34 * k], [0.05 * k, 0.42 * k], [0.09 * k, 0.46 * k], [0, 0.52 * k]], 10, 0x5d5a58); }
  });
  // Dầm thép tán đinh giữa hai trụ, biển tên sân gắn mặt trước
  for (const y of [4.22, 5.24]) f.box(IRON, -A - 0.2, y, -0.3, A + 0.2, y + 0.12, 0.34, 0x7d6a5d); f.box(IRON, -A, 4.3, -0.02, A, 5.26, 0.06, 0x6a584c, { skip: 'tbew' }); for (let i = 0; i <= 10; i++) { const x = -A + 0.1 + (i * (A * 2 - 0.2)) / 10; for (const z of [0.3, -0.28]) f.box(IRON, x - 0.04, 4.34, z - 0.03, x + 0.04, 5.24, z, 0x86705f, { skip: 'tb' }); bolt(s, x, 4.28, 0.345, 0.024); bolt(s, x, 5.3, 0.345, 0.024); }
  // Trụ đỡ và đòn cân
  f.block(CRETE, -0.6, 5.34, -0.36, 0.6, 5.62, 0.36, 0.05, 0xb0aa9a, { seed: 2 }); f.lathe('bronze', 0, 5.6, 0, [[0.42, 0], [0.3, 0.12], [0.13, 0.3], [0.1, 0.9], [0.16, 1.0], [0.09, 1.1], [0.08, 1.85], [0.17, 1.95], [0.1, 2.1], [0, 2.35]], 12, 0x8f7a48);
  for (const m of [-1, 1]) { f.strut('bronze', [0, 7.44, 0], [m * 1.8, 7.66, 0], 0.2, 0.12, 0xa08a52); f.strut('bronze', [m * 1.8, 7.66, 0], [m * 3.35, 7.5, 0], 0.13, 0.1, 0xa08a52, true); f.strut('bronze', [0, 7.0, 0], [m * 2.2, 7.6, 0], 0.07, 0.06, 0x8f7a48); f.drum('bronze', [m * 3.35, 7.5, -0.08], [m * 3.35, 7.5, 0.08], 0.09, 8, 0xc2a862); }
  f.strut(PAINT, [0, 7.4, 0.1], [0.05, 6.55, 0.12], 0.05, 0.02, 0xd8cfae, true);
}

// ───── Đồ dọc vách ─────
/** Giá quả cân gang xếp theo cỡ. */
const weights = item(1.15, (f, s, q) => { for (const m of [-1, 1]) f.strut(WOOD, [m * 1.0, 1.25, -0.4], [m * 1.0, 2.75, -0.4], 0.12, 0.12, 0x7c6550, true); for (const [y, n, k] of [[1.34, 4, 1], [2.05, 6, 0.68]] as const) { f.box(WOOD, -1.08, y - 0.07, -0.68, 1.08, y, -0.1, 0x8f765e, { rot: true }); for (let i = 0; i < n; i++) { const x = -0.8 + (i * 1.6) / (n - 1), r = 0.2 * k; f.lathe(IRON, x, y, -0.38, [[r, 0], [r * 1.04, 0.03], [r, 0.42 * k], [r * 0.36, 0.48 * k], [r * 0.3, 0.6 * k], [r * 0.55, 0.65 * k], [0, 0.72 * k]], 10, [0x5b5856, 0x6c5a50, 0x4c4b4c][(i + q) % 3]); } } f.box(WOOD, -1.12, 2.7, -0.72, 1.12, 2.76, -0.06, 0x8f765e, { rot: true }); void s; });
/** Cân bàn gang: bệ, trụ, đòn cân chia vạch, bao than đặt trên. */
const platform = item(1.0, (f, s, q) => { f.block(IRON, -0.72, 1.24, -1.0, 0.5, 1.42, -0.12, 0.04, 0x6d6964); f.box(IRON, 0.5, 1.24, -0.72, 0.72, 2.75, -0.42, 0x5d6f6a); f.box('bronze', -0.42, 2.62, -0.52, 0.86, 2.7, -0.46, 0xa58c52); for (let i = 0; i < 9; i++) s.box(PAINT, -0.36 + i * 0.1, 2.64, -0.46, -0.352 + i * 0.1, 2.69, -0.455, 0x2c2826, { skip: 'n' }); f.lathe(IRON, -0.36, 2.28, -0.49, [[0.09, 0], [0.09, 0.14], [0.02, 0.18], [0.015, 0.36]], 8, 0x4c4a4a); for (let i = 0; i < 3; i++) f.pillow('plain', -0.62 + (i % 2) * 0.5, 1.42 + (i > 1 ? 0.3 : 0), -0.92 + (i > 1 ? 0.1 : 0), -0.12 + (i % 2) * 0.5, 1.76 + (i > 1 ? 0.3 : 0), -0.24, [0x9d8c68, 0x8b7b5e, 0xa99874][(i + q) % 3]); });
/** Sọt tre đựng than và đòn gánh dựa tường. */
const baskets = item(1.3, (f, s, q) => { for (let i = 0; i < 3; i++) { const x = -0.9 + i * 0.85, z = -0.5 - (i % 2) * 0.12, y = 1.24; f.lathe(WOOD, x, y, z, [[0.24, 0], [0.34, 0.24], [0.4, 0.5], [0.43, 0.52], [0.43, 0.57], [0.37, 0.55], [0.3, 0.42]], 12, [0xb09258, 0x9a7f4c, 0xc0a468][(i + q) % 3]); for (const h of [0.14, 0.32]) f.lathe(WOOD, x, y + h, z, [[0.3 + h * 0.2, 0], [0.325 + h * 0.2, 0.02], [0.3 + h * 0.21, 0.05]], 12, 0x7d6438); if (i !== 1) heap(s, x, y + 0.4, z, 0.34, 0.24, 0.34, q + i, 6); } f.pipe(WOOD, [[1.12, 1.3, 0.0], [1.0, 2.2, -0.34], [0.72, 3.0, -0.72]], 0.035, 6, 0xb89a60, 0.4); });
/** Chồng gạch xây còn dở, bay thợ, thúng vữa. */
const brickStack = item(1.1, (f, s, q) => { for (let r = 0; r < 4; r++) f.box(BRICK, -0.95 + r * 0.05, 1.24 + r * 0.22, -0.95, 0.35 - r * 0.12, 1.455 + r * 0.22, -0.2 - r * 0.03, r % 2 ? 0xc8bab0 : 0xb5a79c, { rot: r % 2 === 1 }); f.lathe(WOOD, 0.76, 1.24, -0.45, [[0.2, 0], [0.3, 0.2], [0.33, 0.22], [0.26, 0.16], [0, 0.14]], 11, 0xa88c58); for (let i = 0; i < 6; i++) s.at(0.5 + hash(i, q) * 0.4, 1.25, -0.9 + hash(i, q, 1) * 0.2, hash(i, q, 2) * 3, () => s.box(BRICK, -0.11, 0, -0.05, 0.11, 0.065, 0.05, 0xc0b0a4, { skip: 'b' })); });

/** Xe cải tiến chở bao than: hai bánh nan hoa, thùng ván, hai càng gỗ chúi về trước. */
const barrow = item(1.5, (f, s, q) => {
  const y = 1.24, r = 0.36, h = y + r + 0.05; for (const z of [-1.16, -0.26]) { f.pipe(PAINT, Array.from({ length: 19 }, (_, i): V3 => { const a = (i / 18) * 6.28319; return [Math.sin(a) * r - 0.1, y + r + Math.cos(a) * r, z]; }), 0.032, 6, 0x2a2b2d); for (let i = 0; i < 9; i++) { const a = i * 0.6981; s.strut(IRON, [-0.1, y + r, z], [Math.sin(a) * r - 0.1, y + r + Math.cos(a) * r, z], 0.012, 0.012, 0x8a857c); } f.drum(IRON, [-0.1, y + r, z - 0.05], [-0.1, y + r, z + 0.05], 0.055, 9, 0x5d5650); } f.drum(IRON, [-0.1, y + r, -1.16], [-0.1, y + r, -0.26], 0.026, 7, 0x5d5650);
  for (let i = 0; i < 4; i++) f.box(WOOD, -0.98, h, -1.06 + i * 0.18, 0.72, h + 0.045, -0.89 + i * 0.18, dimmer(0x9b8268, 0.85 + hash(i, q) * 0.3), { rot: true }); for (const z of [-1.08, -0.38]) { f.box(WOOD, -0.98, h + 0.04, z, 0.72, h + 0.24, z + 0.04, dimmer(0x9b8268, 0.95), { rot: true, skip: 'b' }); f.strut(WOOD, [-0.98, h - 0.03, z + 0.02], [1.42, h - 0.24, z + 0.02], 0.06, 0.07, 0x7d6650, true); }
  for (let i = 0; i < 4; i++) f.pillow('plain', -0.92 + (i % 3) * 0.54, h + 0.05 + (i > 2 ? 0.28 : 0), -1.0, -0.4 + (i % 3) * 0.54, h + 0.36 + (i > 2 ? 0.28 : 0), -0.42, [0x9d8c68, 0x857658, 0xaa9b78][(i + q) % 3]); heap(s, -0.1, h + 0.3, -0.7, 0.3, 0.16, 0.24, q, 5);
});
/** Bảng tin gỗ có mái ngói ván nhỏ, dán biển `id`. */
const notice = (id: string) => item(0.95, (f, _, q) => { both((m) => f.box(WOOD, m * 0.72 - 0.055, 1.12, -0.44, m * 0.72 + 0.055, 3.02, -0.33, FRAME)); for (let i = 0; i < 6; i++) f.box(WOOD, -0.78, 1.66 + i * 0.2, -0.35, 0.78, 1.852 + i * 0.2, -0.3, dimmer(0x9c8568, 0.82 + hash(i, q) * 0.34), { rot: true, skip: 'n' }); board(f, id, 0, 2.26, -0.285, 1.22); for (const m of [-1, 1]) for (let i = 0; i < 3; i++) f.strut(WOOD, [-0.95, 3.16 - i * 0.08, -0.385 + m * (0.08 + i * 0.13)], [0.95, 3.16 - i * 0.08, -0.385 + m * (0.08 + i * 0.13)], 0.15, 0.03, dimmer(0x8a6f56, 0.9 + i * 0.1), true); });
/** Cột đèn gỗ tròn trên bệ gạch: xà ngang ba sứ, hai cần cong treo chụp sắt tráng men xanh lòng trắng. */
function lamp(f: Forge, s: Forge, q: number) {
  const H = 6.1; f.box(BRICK, -0.21, 1.18, -0.21, 0.21, 1.44, 0.21, 0xc0b2a6, { skip: 'b' }); pole(f, [0, 1.4, 0], [0, H, 0], 0.098, dimmer(0x9a8468, 0.9 + hash(q, 1) * 0.2)); f.box(WOOD, -0.6, H - 0.44, 0.08, 0.6, H - 0.34, 0.17, 0x7a6550, { rot: true }); for (const x of [-0.5, 0, 0.5]) f.lathe(PAINT, x, H - 0.34, 0.125, [[0.055, 0], [0.05, 0.1], [0.02, 0.17]], 6, 0xe6ded0); for (const y of [2.6, 4.4]) f.drum(IRON, [0, y, 0], [0, y + 0.05, 0], 0.112, 8, 0x5a4a40);
  both((m) => { f.pipe(IRON, [[0, H - 1.5, 0.05], [m * 0.42, H - 0.92, 0.1], [m * 0.78, H - 1.2, 0.14]], 0.026, 6, 0x4a4f50, 0.3); f.lathe(PAINT, m * 0.78, H - 1.46, 0.14, [[0.29, 0], [0.26, 0.05], [0.1, 0.17], [0.04, 0.28]], 12, 0x3f6a5e); f.lathe(PAINT, m * 0.78, H - 1.46, 0.14, [[0.09, 0.155], [0.285, 0]], 12, 0xe8e2d0); f.lathe('glow', m * 0.78, H - 1.52, 0.14, [[0, 0], [0.075, 0.06], [0.05, 0.14]], 8, LAMP); s.strut(IRON, [0, H - 1.75, 0.09], [m * 0.36, H - 1.02, 0.1], 0.022, 0.018, 0x4a4f50); });
  f.shade(() => { f.box(WOOD, -0.09, 1.2, -0.09, 0.09, H, 0.09, 0, { skip: 'b' }); both((m) => f.box(WOOD, m * 0.78 - 0.2, H - 1.44, -0.06, m * 0.78 + 0.2, H - 1.3, 0.34, 0)); });
}
/** Đồ thấp dưới chân tường: gạch rơi, mẹt than, ván và xẻng than nằm. */
const low = (f: Forge, s: Forge, q: number) => {
  if (q % 3 === 0) for (let i = 0; i < 9; i++) s.at((hash(i, q) - 0.5) * 1.5, i > 6 ? 0.065 : 0, 0.42 + hash(i, q, 1) * 0.34, hash(i, q, 2) * 3, () => s.block(BRICK, -0.11, 0, -0.052, hash(i, q, 3) < 0.3 ? 0.02 : 0.11, 0.065, 0.052, 0.008, 0xc6b6aa, { rough: 0.012, seed: q + i }));
  else if (q % 3 === 1) { f.lathe(WOOD, 0, 0.01, 0.62, [[0.0, 0], [0.34, 0.01], [0.4, 0.07], [0.41, 0.09], [0.37, 0.08], [0.32, 0.03]], 16, 0xb09258); spill(s, 0.05, 0.03, 0.62, 0.26, 0.24, 14, q, 0.06); spill(s, 0.55, 0, 0.7, 0.4, 0.2, 6, q + 1, 0.05); }
  else { for (let i = 0; i < 3; i++) f.at(0.05 * i, 0, 0.42 + i * 0.17, (hash(i, q) - 0.5) * 0.06, () => f.box(WOOD, -0.95 + i * 0.1, 0.005, -0.075, 0.85, 0.045 + i * 0.006, 0.075, dimmer(0x9b8268, 0.8 + hash(i, q, 1) * 0.4), { rot: true, skip: 'b' })); s.at(0.2, 0.06, 0.55, 0.2, () => { s.strut(WOOD, [-0.7, 0, 0], [0.35, 0, 0], 0.036, 0.034, 0xb89a60, true); s.quad(IRON, [0.35, 0.0, 0.13], [0.66, -0.02, 0.11], [0.66, -0.02, -0.11], [0.35, 0.0, -0.13], [[0, 0], [0.3, 0], [0.3, 0.25], [0, 0.25]], 0x8f8a84); }); }
};

export const own: Own = {
  wall, gate, lamp,
  cover: (yd, p, no) => { if (p.name === 'shed') house(yd, p, no); else if (p.name === 'belt') belt(yd, p); else return false; return true; },
  dress: function* (yd) {
    weighbridge(yd, 24, 18); shutGate(yd); teaCorner(yd, 11.5, 0.62);
    tracks(yd, [[24, 0.8], [23.9, 12], [24.1, 24], [24, 35.5]], 3); tracks(yd, [[26.6, 1.2], [27, 6], [30, 13], [33.4, 17.5], [40, 19.6], [46, 20]], 5, 0.65); tracks(yd, [[21.4, 34.5], [20.8, 29], [17.8, 19.8], [11, 17.6], [3, 21]], 7, 0.65); yield 'vệt xe';
    frames(yd, { trestles: [[1, 8.3, 7.2]], over: [[25, 10.6, 14.2]] }); yield 'cầu than';
    yield* outfit(reserve(yd, [[1, 8.3, 3.9], [-1, 25, 2.1], [1, 25, 2.1]]), { lamps: [4.5, 14, 29, 34], lamp, own: [weights, notice('noiquy'), baskets, platform, barrow, brickStack, notice('mu')], low, cable: [0x26282a, 5.92] });
    banner(yd, 11, true, 'bang1', 8.6); for (const [a, b] of [[20, 6], [28, 42]]) pennants(yd.big(35), [yd.wx(a), 5, yd.wz(35.9)], [yd.wx(b), 4.6, yd.wz(35.9)], 0.5, a);
    return [[22.7, 8.4, 1.2, 0.5, 1.4], [27.2, 29.6, 1.7, 0.75, 0.4], ...scatterPools(yd, 9, 11, 1.6, 46.4, 1.05)];
  },
};
