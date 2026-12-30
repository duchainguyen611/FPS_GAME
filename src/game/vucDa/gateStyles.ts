import { CREST_FACETS } from '../../world/kheVong/crest';
import { hash } from '../../world/saPa/kit';
import { LINK } from '../../world/kheVong/layout';
import { CELLS, type Cell, type Forge, type P3 } from './forge';

/**
 * Kiểu cánh cổng nâng của từng sân Vượt ải: cùng cỡ, cùng quãng nâng và độ thưa của song, chỉ khác chất liệu và hoa văn để hợp khung cổng
 * riêng của sân (world/kheVong/own). Mọi kiểu dùng chung vật liệu của {@link Forge} nên mỗi cánh vẫn là một lưới, một lệnh vẽ.
 */
export const GATE_H = 3.8;
const W = LINK.half - 0.22, T = GATE_H, H = Math.PI / 2, TAU = Math.PI * 2;
/** Chất liệu: ô ảnh, màu nhân, độ sáng nhân thêm (trên 1 thì sáng hơn ảnh gốc). */
type Ink = readonly [cell: Cell, tint?: number, lit?: number];
export interface GateStyle {
  /** Đèn báo hai bên cổng. Không dùng đỏ, cam: hai màu đó dành cho báo đòn. */ lamp: number;
  /** Cánh cổng: chân y = 0, rộng ±3,85 m, cao 3,8 m, dày không quá ±0,2 m. `solid`: cánh bịt kín của hầm nối. */ panel(f: Forge, solid: boolean): void;
  /** Ván bịt kín sau song ở hầm nối. */ back: Ink;
  /** Trụ dẫn bên `s` (−1, 1), phần trên xà cổng: y 4,15 … 8,1 quanh x = ±3,97. */ post(f: Forge, s: number): void;
  /** Kim loại của ray dẫn, puli, hộp đèn. */ metal: Ink; rope: Ink;
}

// ───────────── Đồ nghề ─────────────

/** Dựng `draw` bằng chất liệu `k`; `turn`: xoay thớ cho chạy dọc thân (gỗ tròn). */
function ink(f: Forge, k: Ink, draw: (cell: Cell, o: { tint?: number }) => void, turn = false) {
  const c = f['c'], u = f['u'], a = c.length, b = u.length; draw(k[0], { tint: k[1] }); if (k[2]) for (let i = a; i < c.length; i++) c[i] *= k[2];
  if (!turn) return; const i = CELLS.indexOf(k[0]), u0 = ((i % 4) * 256 + 5) / 1024, v0 = 1 - (Math.floor(i / 4) * 256 + 251) / 1024;
  for (let j = b; j < u.length; j += 2) { const p = u[j] - u0, q = u[j + 1] - v0; u[j] = u0 + q; u[j + 1] = v0 + p; }
}
const box = (f: Forge, k: Ink, w: number, h: number, d: number, at: P3, bevel = 0.015, rot?: P3) => ink(f, k, (c, o) => f.box(c, w, h, d, at, rot, { ...o, bevel }));
/** Thanh vuông trong mặt phẳng cổng từ (x0, y0) tới (x1, y1): bề rộng `w`, dày `d`; thớ chạy dọc thanh. */
const beam = (f: Forge, k: Ink, x0: number, y0: number, x1: number, y1: number, w: number, d: number, z = 0, bevel = 0.015) => ink(f, k, (c, o) => f.box(c, Math.hypot(x1 - x0, y1 - y0), w, d, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, Math.atan2(y1 - y0, x1 - x0)], { ...o, bevel }));
const rod = (f: Forge, k: Ink, a: P3, b: P3, r: number, seg = 8) => ink(f, k, (c, o) => f.rod(c, a, b, r, seg, o), k[0] === 'wood');
/** Trụ / chóp đứng có tâm đáy (x, y, z), bán kính r0 → r1. */
const cone = (f: Forge, k: Ink, x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 8, open = false) => ink(f, k, (c, o) => f.cyl(c, r0, r1, h, [x, y + h / 2, z], undefined, seg, { ...o, open }), k[0] === 'wood');
/** Đĩa quay mặt ra ±z. */
const disc = (f: Forge, k: Ink, x: number, y: number, z: number, r: number, h: number, seg = 16) => ink(f, k, (c, o) => f.cyl(c, r, r, h, [x, y, z], [H, 0, 0], seg, o));
const ring = (f: Forge, k: Ink, x: number, y: number, z: number, R: number, r: number, seg = 18, arc = TAU, from = 0, tube = 5) => ink(f, k, (c, o) => f.ring(c, R, r, [x, y, z], undefined, seg, tube, { ...o, arc, from }));
/** Tia nhọn trong mặt phẳng cổng, từ bán kính r0 tới r1 quanh (x, y). */
const ray = (f: Forge, k: Ink, x: number, y: number, z: number, a: number, r0: number, r1: number, w: number, seg = 4) => ink(f, k, (c, o) => f.cyl(c, w, 0.004, r1 - r0, [x + (Math.cos(a) * (r0 + r1)) / 2, y + (Math.sin(a) * (r0 + r1)) / 2, z], [0, 0, a - H], seg, o));
/** Chia bề rộng cổng thành `n` khoảng đều: gọi `draw` ở từng vạch chia bên trong. */
const comb = (n: number, draw: (x: number, i: number) => void) => { for (let i = 1; i < n; i++) draw(-W + (i / n) * W * 2, i); };
const faces = (draw: (q: number) => void) => { draw(1); draw(-1); };
/** Tấm chữ quay ra phía `q`. */
const sign = (f: Forge, cell: Cell, w: number, h: number, x: number, y: number, z: number, q: number, sub?: [number, number, number, number]) => f.plate(cell, w, h, [x, y, q * z], [0, q > 0 ? 0 : Math.PI, 0], sub);
/** Huy hiệu Mắt Khe chạm nổi ở mặt `q` (1 trước, −1 sau), tâm cao `y`, gờ cao `th` tính từ `z`; `eye`: chất của con ngươi. */
const crest = (f: Forge, k: Ink, eye: Ink, y: number, z: number, R: number, th: number, q: number) => { for (const c of CREST_FACETS) { const p = c.p.map(([a, b, d]): P3 => [q * a * R, y + b * R, q * (z + d * th)]), i = c.glow ? eye : k; ink(f, [i[0], i[1], (i[2] ?? 1) * (c.lit ? 1.12 : 0.74)], (cell, o) => f.quad(cell, p[0], p[1], p[2], p[3], o)); } };
/** Hàng đinh tán ở cả hai mặt. */
const studs = (f: Forge, k: Ink, y: number, z: number, n: number, r = 0.022) => faces((q) => { for (let i = 0; i < n; i++) disc(f, k, -W + 0.2 + (i * (W - 0.2) * 2) / (n - 1), y, q * z, r, 0.02, 6); });
/** Khung bốn thanh vuông quanh cánh. */
function frame(f: Forge, k: Ink, d: number, side = 0.18, top = 0.2) { for (const s of [-1, 1]) beam(f, k, s * (W + 0.07 - side / 2), 0, s * (W + 0.07 - side / 2), T, side, d + 0.02, 0, 0.02); for (const y of [top / 2, T - top / 2]) box(f, k, W * 2 - 0.1, top, d, [0, y, 0], 0.02); }
/** Thân trúc có đốt, từ a tới b. */
function culm(f: Forge, k: Ink, a: P3, b: P3, r: number, gap: number, seed: number) {
  rod(f, k, a, b, r, 7); const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / gap), h = 0.015 / L, P = (q: number): P3 => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q];
  for (let i = 0; i < n; i++) { const t = Math.min(0.98, (i + 0.35 + hash(i, seed) * 0.4) / n); rod(f, [k[0], k[1], (k[2] ?? 1) * 0.55], P(t - h), P(t + h), r * 1.17, 7); }
}

// ───────────── Mười hai kiểu ─────────────

const IRON: Ink = ['iron', 0xd0ccc8], RUST: Ink = ['rust', 0xd8cfc6], BRASS: Ink = ['brass', 0xffffff, 1.15], CABLE: Ink = ['cable'], STRAW: Ink = ['cable', 0xe0c890, 1.7];

/** Sân 1 Trạm cân: cổng ga hai cánh sơn xanh kiểu cũ, hàng vòng uốn và mũi giáo, mặt đồng hồ cân ở giữa. */
const station: GateStyle = (() => {
  const G: Ink = ['teal', 0xe6fff2, 1.3], FACE: Ink = ['paint', 0xfff2d4, 2.5], hoop = (f: Forge, x: number) => ring(f, G, x, 3.0, 0, 0.13, 0.016, 12, TAU, 0, 4);
  return { lamp: 0xfff4d6, back: G, metal: G, rope: CABLE,
    panel(f) {
      frame(f, G, 0.14); box(f, G, 0.2, T - 0.3, 0.17, [0, T / 2, 0], 0.02); for (const y of [0.74, 2.76]) box(f, G, W * 2 - 0.2, 0.09, 0.12, [0, y, 0]); box(f, G, W * 2 - 0.3, 0.52, 0.07, [0, 0.44, 0]); studs(f, G, 0.62, 0.04, 24); studs(f, G, 0.27, 0.04, 24);
      comb(20, (x, i) => { if (Math.abs(x) > 0.2) { box(f, G, 0.088, 2.9, 0.05, [x, 2.15, 0], 0.012); cone(f, BRASS, x, 3.38, 0, 0.05, 0, 0.2, 4); } hoop(f, x - W / 20); if (i === 19) hoop(f, x + W / 20); });
      faces((q) => { for (const s of [-1, 1]) sign(f, 'plate', 1.0, 0.38, s * 2, 0.445, 0.042, q, [0, 0.42, 1, 0.96]); });
      disc(f, FACE, 0, 1.8, 0, 0.46, 0.2, 24); faces((q) => { ring(f, BRASS, 0, 1.8, q * 0.09, 0.45, 0.055, 24); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; box(f, IRON, 0.07, i % 3 ? 0.014 : 0.03, 0.01, [Math.cos(a) * 0.35, 1.8 + Math.sin(a) * 0.35, q * 0.103], 0, [0, 0, a]); } beam(f, IRON, 0, 1.72, q * 0.2, 2.06, 0.028, 0.012, q * 0.112, 0); disc(f, BRASS, 0, 1.8, q * 0.11, 0.05, 0.03, 10); });
    },
    post(f, s) { box(f, G, 0.15, 3.95, 0.24, [s * 3.97, 6.1, 0], 0.02); for (const y of [5.6, 7.8]) box(f, G, 0.19, 0.08, 0.28, [s * 3.97, y, 0]); } };
})();

/** Sân 2 Bãi lật toa: ray cũ xếp ngang, thanh khoan thép, tà vẹt ở chân còn sọc báo hiệu, biển số toa. */
const rails: GateStyle = (() => {
  const R: Ink = ['rust', 0xd8cfc6, 1.1], S: Ink = ['iron', 0xb8aca4], TIE: Ink = ['wood', 0x9a8878];
  const track = (f: Forge, y: number) => { box(f, S, W * 2 - 0.12, 0.05, 0.075, [0, y + 0.055, 0], 0.012); box(f, R, W * 2 - 0.12, 0.1, 0.03, [0, y, 0], 0); box(f, R, W * 2 - 0.12, 0.03, 0.16, [0, y - 0.055, 0], 0.006); };
  return { lamp: 0xe9f2f4, back: RUST, metal: R, rope: CABLE,
    panel(f) {
      for (const s of [-1, 1]) { beam(f, R, s * 3.76, 0, s * 3.76, T, 0.17, 0.17, 0, 0.02); for (const y of [1.4, 2.6, 3.62]) faces((q) => { box(f, S, 0.42, 0.11, 0.025, [s * 3.5, y, q * 0.09]); for (const x of [-0.13, 0.13]) disc(f, S, s * 3.5 + x, y, q * 0.11, 0.022, 0.03, 6); }); }
      for (const y of [1.4, 2.6, 3.7]) track(f, y); for (const s of [-1, 1]) beam(f, R, s * 3.6, 0.7, s * 0.75, 3.6, 0.075, 0.03, s * 0.06); comb(20, (x, i) => rod(f, i % 3 ? S : R, [x, 0.5, 0], [x, T - 0.1, 0], 0.032, 6));
      box(f, TIE, W * 2 - 0.2, 0.56, 0.2, [0, 0.36, 0], 0.03); box(f, R, 0.96, 0.56, 0.1, [0, 2.0, 0], 0.02);
      faces((q) => { for (let i = 0; i < 4; i++) sign(f, 'hazard', 1.0, 0.36, -1.5 + i, 0.36, 0.103, q, [0, 0, 1, 0.36]); for (const s of [-1, 1]) box(f, S, 0.12, 0.6, 0.02, [s * 2.9, 0.36, q * 0.107], 0.004); sign(f, 'plate', 0.9, 0.5, 0, 2.0, 0.062, q, [0, 0.3, 1, 0.98]); });
    },
    post(f, s) { for (const [w, d, x] of [[0.05, 0.1, -0.06], [0.1, 0.035, 0], [0.03, 0.2, 0.065]]) box(f, R, w, 3.95, d, [s * (3.97 + x), 6.1, 0], 0.006); for (const y of [5.7, 6.9]) box(f, S, 0.2, 0.09, 0.24, [s * 3.98, y, 0]); } };
})();

/** Sân 3 Nhà bơm: cửa cống bằng ống nước mặt bích, vô lăng vàng, bản thép gờ và gioăng cao su ở chân. */
const sluice: GateStyle = (() => {
  const P: Ink = ['teal', 0xe8ffff, 1.2], S: Ink = ['iron', 0xb8c4c4], Y: Ink = ['yellow', 0xffffff, 1.1];
  return { lamp: 0xe2fbf6, back: S, metal: S, rope: CABLE,
    panel(f) {
      for (const s of [-1, 1]) { rod(f, P, [s * 3.74, 0.1, 0], [s * 3.74, 3.66, 0], 0.1, 12); for (const y of [0.9, 2.9]) cone(f, S, s * 3.74, y, 0, 0.13, 0.13, 0.07, 12); }
      rod(f, P, [-3.74, 3.66, 0], [3.74, 3.66, 0], 0.1, 12); for (const y of [1.25, 2.85]) rod(f, P, [-3.7, y, 0], [3.7, y, 0], 0.055, 9); for (const x of [-2.6, -1.3, 1.3, 2.6]) ink(f, S, (c, o) => f.cyl(c, 0.135, 0.135, 0.07, [x, 3.66, 0], [0, 0, H], 12, o));
      comb(18, (x, i) => { if (Math.abs(x) < 0.3) return; const small = i % 2 > 0; rod(f, small ? S : P, [x, 0.5, 0], [x, 3.6, 0], small ? 0.045 : 0.062, 8); if (!small) for (const y of [0.98, 2.05, 3.2]) cone(f, S, x, y, 0, 0.092, 0.092, 0.045, 10); });
      box(f, S, W * 2 - 0.2, 0.56, 0.08, [0, 0.42, 0]); for (let i = 0; i < 13; i++) box(f, S, 0.05, 0.56, 0.15, [-3.5 + i * (7 / 12), 0.42, 0], 0.01); box(f, P, W * 2 - 0.16, 0.08, 0.17, [0, 0.72, 0]); box(f, ['cable', 0x3a3e40], W * 2 - 0.1, 0.14, 0.13, [0, 0.07, 0], 0.03);
      rod(f, S, [0, 0.7, 0], [0, 3.6, 0], 0.06, 10); faces((q) => { ring(f, Y, 0, 2.05, q * 0.13, 0.5, 0.036, 26, TAU, 0, 6); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; rod(f, Y, [0, 2.05, q * 0.13], [Math.cos(a) * 0.49, 2.05 + Math.sin(a) * 0.49, q * 0.13], 0.024, 6); } disc(f, S, 0, 2.05, q * 0.1, 0.1, 0.12, 12); });
    },
    post(f, s) { rod(f, P, [s * 3.97, 4.15, 0], [s * 3.97, 8.1, 0], 0.085, 12); for (const y of [5.5, 6.9]) cone(f, S, s * 3.97, y, 0, 0.125, 0.125, 0.08, 12); } };
})();

/** Sân 13 Đường Ray Mặt Trời: mặt trời đồng ở giữa, song xoè thành tia, hai vành quầng; khung gỗ chống lò. */
const sun: GateStyle = (() => {
  const L: Ink = ['wood', 0xffdcb0, 1.15], B: Ink = ['brass', 0xffffff, 1.2], R: Ink = ['rust', 0xffe6d0, 1.25], Y = 2.0;
  return { lamp: 0xfff0b8, back: ['wood', 0xb08c68], metal: ['brass', 0xc8a888], rope: CABLE,
    panel(f, solid) {
      const fat = solid ? 1.5 : 1;
      for (const s of [-1, 1]) { rod(f, L, [s * 3.75, 0, 0], [s * 3.75, T, 0], 0.1, 10); for (const y of [0.8, 2.0, 3.2]) cone(f, B, s * 3.75, y, 0, 0.112, 0.112, 0.07, 10); } rod(f, L, [-3.7, 3.7, 0], [3.7, 3.7, 0], 0.1, 10);
      const N = 40, end = (a: number) => Math.min(3.68 / Math.max(1e-3, Math.abs(Math.cos(a))), Math.sin(a) > 0 ? (3.62 - Y) / Math.sin(a) : Math.sin(a) < 0 ? (Y - 0.62) / -Math.sin(a) : 99), to = (a: number, r: number): P3 => [Math.cos(a) * r, Y + Math.sin(a) * r, 0];
      for (let i = 0; i < N; i++) { const a = ((i + 0.5) / N) * TAU, b = ((i + 1) / N) * TAU; rod(f, i % 2 ? B : R, to(a, 0.45), to(a, end(a)), (i % 2 ? 0.032 : 0.028) * fat, 6); if (end(b) > 2.5) rod(f, R, to(b, 1.24), to(b, end(b)), 0.026 * fat, 6); }
      ring(f, B, 0, Y, 0, 1.24, 0.03 * fat, 40); for (const a of [-0.62, Math.PI - 0.62]) ring(f, B, 0, Y, 0, 2.5, 0.028 * fat, 16, 1.24, a);
      disc(f, B, 0, Y, 0, 0.5, 0.16, 28); faces((q) => { ring(f, R, 0, Y, q * 0.08, 0.5, 0.04, 28); crest(f, ['brass', 0xfff0c0, 1.35], ['brass', 0xfff8e0, 2.4], Y, 0.08, 0.38, 0.05, q); });
      for (const y of [0.17, 0.48]) box(f, L, W * 2 - 0.16, 0.29, 0.15, [0, y, 0], 0.025); faces((q) => { for (let i = 0; i < 8; i++) { const x = -3.22 + i * 0.92; box(f, B, 0.07, 0.6, 0.02, [x, 0.33, q * 0.08], 0.004); for (const y of [0.15, 0.5]) disc(f, R, x, y, q * 0.095, 0.022, 0.02, 6); } });
    },
    post(f, s) { rod(f, L, [s * 3.97, 4.15, 0], [s * 3.97, 8.1, 0], 0.095, 10); for (const y of [6.2, 7.2]) cone(f, B, s * 3.97, y, 0, 0.108, 0.108, 0.07, 10); } };
})();

/** Sân 6 Hầm Mộ Đá: cửa sập gỗ mục rêu, chân bịt sắt nhọn, đinh vuông ở mỗi nút, phiến đồng xanh gỉ chạm huy hiệu Mắt Khe. */
const crypt: GateStyle = (() => {
  const O: Ink = ['wood', 0xb6c0a4], I: Ink = ['iron', 0x989c90], D: Ink = ['brass', 0xa8c8a4, 0.95], E: Ink = ['brass', 0xd8e8c0, 1.15], M: Ink = ['green', 0xd8f0a0, 1.15], Y = 1.95;
  return { lamp: 0xd6fff6, back: ['wood', 0x7e8874, 0.85], metal: I, rope: STRAW,
    panel(f) {
      for (const s of [-1, 1]) beam(f, O, s * 3.75, 0.02, s * 3.75, T, 0.2, 0.19, 0, 0.03); for (const y of [1.2, Y, 2.7, 3.66]) box(f, O, W * 2 - 0.12, y > 3 ? 0.24 : 0.1, 0.17, [0, y, 0], 0.02); box(f, O, W * 2 - 0.12, 0.42, 0.19, [0, 0.5, 0], 0.035);
      comb(18, (x) => { beam(f, O, x, 0.26, x, 3.7, 0.088, 0.11, 0, 0.012); cone(f, I, x, 0.03, 0, 0.01, 0.075, 0.26, 4); for (const y of [1.2, 2.7]) faces((q) => disc(f, I, x, y, q * 0.09, 0.045, 0.035, 4)); });
      faces((q) => { for (let i = 0; i < 5; i++) { const x = -3.0 + i * 1.5; box(f, I, 0.1, 0.46, 0.02, [x, 0.5, q * 0.1], 0.004); for (const y of [0.36, 0.64]) disc(f, I, x, y, q * 0.115, 0.024, 0.02, 6); } });
      // Phiến tròn chạm huy hiệu Mắt Khe
      disc(f, D, 0, Y, 0, 0.62, 0.23, 30); faces((q) => { ring(f, D, 0, Y, q * 0.118, 0.6, 0.032, 30, TAU, 0, 4); crest(f, E, ['teal', 0xd0fff4, 2.4], Y, 0.114, 0.47, 0.05, q); });
      for (let i = 0; i < 26; i++) ink(f, M, (c, o) => f.lump(c, [(hash(i, 61) - 0.5) * 7.2, i % 3 ? 0.71 : 1.25, (hash(i, 62) - 0.5) * 0.12], [0.07 + hash(i, 63) * 0.12, 0.025, 0.06], [0, hash(i, 64) * 3, 0], o));
    },
    post(f, s) { beam(f, O, s * 3.97, 4.15, s * 3.97, 8.1, 0.16, 0.24, 0, 0.025); for (let i = 0; i < 4; i++) box(f, STRAW, 0.19, 0.035, 0.27, [s * 3.97, 6.9 + i * 0.04, 0], 0.012); } };
})();

/** Sân 7 Lò Trên Mây: gang đúc ám muội, song nối nhau bằng cung tròn, chân là dãy miệng lò, bánh răng ở giữa. */
const foundry: GateStyle = (() => {
  const K: Ink = ['iron', 0xa09690, 0.95], R: Ink = ['rust', 0xffe2cc, 1.2], C: Ink = ['coal', 0x707070], Y = 2.15;
  return { lamp: 0xfff6cf, back: K, metal: K, rope: ['cable', 0xb0a49a],
    panel(f) {
      frame(f, K, 0.15, 0.2, 0.18); for (const y of [0.76, 1.32, 1.62]) box(f, K, W * 2 - 0.2, 0.065, 0.11, [0, y, 0], 0.01); const p = (W * 2) / 20;
      comb(20, (x) => { rod(f, K, [x, 0.7, 0], [x, 2.98, 0], 0.046, 7); cone(f, K, x, 2.3, 0, 0.068, 0.068, 0.05, 8); }); for (let i = 0; i < 20; i++) { const x = -W + (i + 0.5) * p; if (i > 0 && i < 19) ring(f, K, x, 2.98, 0, p / 2, 0.024, 9, Math.PI, 0, 4); ring(f, K, x, 3.4, 0, 0.12, 0.02, 12, TAU, 0, 4); if (i % 2) ring(f, R, x, 1.47, 0, 0.085, 0.022, 10, TAU, 0, 4); }
      box(f, K, W * 2 - 0.3, 0.56, 0.09, [0, 0.46, 0]); faces((q) => { for (let i = 0; i < 9; i++) { const x = -3.12 + i * 0.78; disc(f, C, x, 0.44, q * 0.047, 0.17, 0.012, 14); box(f, C, 0.34, 0.2, 0.014, [x, 0.33, q * 0.047], 0); ring(f, R, x, 0.44, q * 0.05, 0.19, 0.026, 9, Math.PI, 0, 4); for (const s of [-1, 1]) box(f, R, 0.045, 0.22, 0.03, [x + s * 0.19, 0.33, q * 0.055], 0.006); if (i < 8) disc(f, R, x + 0.39, 0.62, q * 0.055, 0.03, 0.03, 6); } });
      ring(f, R, 0, Y, 0, 0.45, 0.07, 26, TAU, 0, 6); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; box(f, R, 0.12, 0.1, 0.12, [Math.cos(a) * 0.55, Y + Math.sin(a) * 0.55, 0], 0.015, [0, 0, a]); } for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(f, R, 0, Y, Math.cos(a) * 0.44, Y + Math.sin(a) * 0.44, 0.07, 0.07); } disc(f, K, 0, Y, 0, 0.14, 0.2, 14);
    },
    post(f, s) { box(f, K, 0.15, 3.95, 0.22, [s * 3.97, 6.1, 0], 0.02); for (let i = 0; i < 6; i++) faces((q) => disc(f, R, s * 3.97, 5.6 + i * 0.45, q * 0.115, 0.03, 0.03, 6)); } };
})();

/** Sân 8 Rừng Trúc Đỏ: thân trúc đỏ buộc thừng, hai cây chéo góc, vành mây tròn ở giữa. */
const bamboo: GateStyle = (() => {
  const REDS: Ink[] = [['wood', 0xe0846a, 1.15], ['wood', 0xf0a07a, 1.15], ['wood', 0xb8a064, 1.1], ['wood', 0xc87058, 1.1]], at = (i: number) => REDS[Math.floor(hash(i, 81) * 4)], tie = (f: Forge, x: number, y: number, z: number, r = 0.075) => { for (const m of [-1, 1]) beam(f, STRAW, x - r, y - m * r, x + r, y + m * r, 0.034, 0.022, z + m * 0.003, 0); };
  return { lamp: 0xe4f7b4, back: REDS[3], metal: ['wood', 0xa07058], rope: STRAW,
    panel(f) {
      for (const s of [-1, 1]) for (const o of [0, 0.095]) culm(f, REDS[o ? 1 : 0], [s * (3.79 - o), 0, o ? 0.03 : -0.02], [s * (3.79 - o), T, o ? 0.03 : -0.02], 0.052, 0.5, s * 5 + o * 10);
      comb(19, (x, i) => { if (Math.abs(x) < 3.6) culm(f, at(i), [x, 0.1, 0], [x, T - 0.06 - hash(i, 82) * 0.12, 0], 0.036 + hash(i, 83) * 0.008, 0.44, i); });
      for (let i = 0; i < 6; i++) culm(f, at(i + 30), [-3.72, 0.11 + i * 0.106, i % 2 ? 0.055 : -0.055], [3.72, 0.11 + i * 0.106, i % 2 ? 0.055 : -0.055], 0.052, 0.62, i + 30);
      for (const y of [1.5, 2.72, 3.6]) faces((q) => culm(f, at(y * 10 + q), [-3.72, y, q * 0.066], [3.72, y, q * 0.066], 0.033, 0.55, y * 9 + q)); for (const m of [-1, 1]) culm(f, REDS[1], [-m * 3.6, 0.78, m * 0.1], [m * 3.6, 3.52, m * 0.1], 0.036, 0.5, m + 50);
      comb(19, (x, i) => faces((q) => { if (i % 3 === 1) for (const y of [1.5, 2.72, 3.6]) tie(f, x, y, q * 0.105); })); for (const x of [-3, -1, 1, 3]) faces((q) => { for (const o of [-0.03, 0, 0.03]) box(f, STRAW, 0.03, 0.66, 0.02, [x + o, 0.38, q * 0.115], 0); });
      for (const o of [0, 0.05]) ring(f, STRAW, 0, 2.13, 0, 0.5 + o, 0.036, 26); faces((q) => tie(f, 0, 2.13, q * 0.14, 0.1));
    },
    post(f, s) { for (const [x, z, k] of [[0.045, 0.055, 0], [0.045, -0.055, 1], [-0.045, 0, 2]]) culm(f, REDS[k], [s * (3.97 + x), 4.15, z], [s * (3.97 + x), 8.0 + k * 0.05, z], 0.052, 0.6, k + s * 3); for (let i = 0; i < 3; i++) cone(f, STRAW, s * 3.97, 7.4 + i * 0.05, 0, 0.115, 0.115, 0.045, 9); } };
})();

/** Sân 9 Hồ Trăng: song gỗ tiện sơn chàm, vành trăng bạc lớn; cánh kín của hầm nối thì là trăng tròn; mây bạc. */
const moon: GateStyle = (() => {
  const D: Ink = ['wood', 0x7c88c4, 0.95], V: Ink = ['iron', 0xf0eeff, 1.9], P: Ink = ['brass', 0x5c80ff, 9], SEA: Ink = ['brass', 0x5c80ff, 6.2], Y = 2.12, R = 1.2;
  /** Mây cuộn bạc: hai cung lồng nhau và đuôi dài. */
  const scroll = (f: Forge, x: number, y: number, z: number, k: number, m: number) => {
    const A = 4.5, e = A - H, B = 4.2, r = k * 0.55, arc = (cx: number, cy: number, R: number, from: number, len: number, w: number) => ring(f, V, cx, cy, z, R, w, 14, len, m > 0 ? from : Math.PI - from - len, 4);
    arc(x, y, k, -H, A, 0.024); arc(x + m * (k - r) * Math.cos(e), y + (k - r) * Math.sin(e), r, e, B, 0.02); beam(f, V, x, y - k, x - m * k * 2.6, y - k, 0.046, 0.04, z, 0.01); beam(f, V, x - m * k * 1.3, y - k * 0.72, x - m * k * 3.2, y - k * 0.72, 0.034, 0.034, z, 0.01);
  };
  return { lamp: 0xe4dcff, back: ['wood', 0x5a6498, 0.85], metal: ['iron', 0xd0d0ea, 1.2], rope: ['cable', 0xd0ccec, 1.2],
    panel(f, solid) {
      frame(f, D, 0.15, 0.2, 0.2); for (const s of [-1, 1]) for (const y of [0.16, T - 0.16]) faces((q) => box(f, V, 0.34, 0.3, 0.02, [s * 3.7, y, q * 0.085], 0.004)); for (const y of [0.76, 3.42]) box(f, D, W * 2 - 0.3, 0.09, 0.12, [0, y, 0], 0.015);
      const seg = (x: number, y0: number, y1: number) => { if (y1 - y0 > 0.05) rod(f, D, [x, y0, 0], [x, y1, 0], 0.052, 7); };
      comb(20, (x) => { const c = Math.abs(x) < R ? Math.sqrt(R * R - x * x) : 0; if (c && solid) { seg(x, 0.7, Y - c); seg(x, Y + c, 3.7); } else seg(x, 0.7, 3.7); for (const y of [1.15, Y, 3.1]) if (Math.abs(y - Y) > c + 0.05 || !c) { cone(f, V, x, y - 0.05, 0, 0.05, 0.076, 0.05, 7, true); cone(f, V, x, y, 0, 0.076, 0.05, 0.05, 7, true); } });
      ring(f, V, 0, Y, 0, R, 0.075, 44, TAU, 0, 7); if (solid) { disc(f, P, 0, Y, 0, R - 0.04, 0.09, 40); faces((q) => { for (const [i, [x, y, r]] of [[-0.4, 0.42, 0.26], [-0.12, 0.6, 0.17], [-0.6, 0.02, 0.2], [0.42, -0.5, 0.13], [0.3, 0.3, 0.12]].entries()) disc(f, SEA, x * q, Y + y, q * (0.046 + i * 0.0015), r, 0.006, 16); }); }
      faces((q) => { for (const m of [-1, 1]) { scroll(f, m * 1.95, 1.5, q * 0.1, 0.24, -m); scroll(f, m * 2.75, 2.62, q * 0.1, 0.19, -m); } });
      box(f, D, W * 2 - 0.3, 0.54, 0.09, [0, 0.44, 0], 0.01); faces((q) => { for (let i = 0; i < 7; i++) { const x = -3.06 + i * 1.02; for (const s of [-1, 1]) for (const e of [-1, 1]) beam(f, V, x + s * 0.4, 0.44, x, 0.44 + e * 0.18, 0.022, 0.018, q * 0.05, 0); disc(f, V, x, 0.44, q * 0.055, 0.055, 0.03, 10); } });
    },
    post(f, s) { box(f, D, 0.15, 3.95, 0.22, [s * 3.97, 6.1, 0], 0.025); for (const y of [6.8, 7.9]) box(f, V, 0.17, 0.07, 0.24, [s * 3.97, y, 0]); } };
})();

/** Sân 10 Trường Đua Lửa: cửa chuồng ngựa hai cánh, nẹp chéo, bản lề lá sắt, móng ngựa đồng lớn ở giữa. */
const stable: GateStyle = (() => {
  const L: Ink = ['wood', 0xe8b48c], K: Ink = ['wood', 0xb4866a, 0.95], I: Ink = ['iron', 0xa89c94];
  const shoe = (f: Forge, k: Ink, x: number, y: number, z: number, R: number, r: number) => { ring(f, k, x, y, z, R, r, 22, Math.PI * 1.5, -Math.PI * 0.25, 6); for (const s of [-1, 1]) { const a = s > 0 ? -Math.PI * 0.25 : Math.PI * 1.25; box(f, k, r * 2.6, r * 2.2, r * 2, [x + Math.cos(a) * R, y + Math.sin(a) * R, z], 0.006, [0, 0, a]); } };
  return { lamp: 0xfff1c4, back: K, metal: I, rope: STRAW,
    panel(f) {
      for (const s of [-1, 1]) {
        beam(f, L, s * 3.76, 0, s * 3.76, T, 0.18, 0.17, 0, 0.025); beam(f, L, s * 0.1, 0.04, s * 0.1, T, 0.17, 0.16, 0, 0.025); beam(f, L, s * 3.62, 0.76, s * 0.24, 3.5, 0.12, 0.09, 0, 0.02); for (let i = 0; i < 9; i++) { const x = s * (0.52 + i * 0.365); rod(f, I, [x, 0.6, 0], [x, 3.7, 0], 0.028, 7); }
        for (const y of [0.92, 2.86]) faces((q) => { ray(f, I, s * 3.72, y, q * 0.095, s > 0 ? Math.PI : 0, 0, 1.7, 0.075); for (let i = 0; i < 4; i++) disc(f, I, s * (3.55 - i * 0.33), y, q * 0.105, 0.024, 0.03, 6); });
      }
      for (const [y, h] of [[3.69, 0.21], [2.24, 0.1], [0.72, 0.1]]) box(f, L, W * 2 - 0.2, h, 0.13, [0, y, 0], 0.02); for (const y of [0.17, 0.45]) box(f, K, W * 2 - 0.2, 0.27, 0.1, [0, y, 0], 0.02); faces((q) => { for (let i = 0; i < 8; i++) shoe(f, I, -3.15 + i * 0.9, 0.35, q * 0.06, 0.13, 0.026); });
      faces((q) => { shoe(f, BRASS, 0, 1.95, q * 0.12, 0.44, 0.075); for (let i = 0; i < 8; i++) { const a = -Math.PI * 0.2 + (i / 7) * Math.PI * 1.4; disc(f, I, Math.cos(a) * 0.44, 1.95 + Math.sin(a) * 0.44, q * 0.19, 0.022, 0.02, 6); } });
    },
    post(f, s) { beam(f, L, s * 3.97, 4.15, s * 3.97, 8.1, 0.15, 0.22, 0, 0.025); for (const y of [6.1, 7.3]) box(f, I, 0.17, 0.09, 0.24, [s * 3.97, y, 0], 0.008); } };
})();

/** Sân 11 Mỏ Băng: cọc gỗ vót nhọn buộc thừng, tuyết đọng trên đòn ngang, trụ băng rủ, đôi cuốc phá băng bắt chéo. */
const frost: GateStyle = (() => {
  const L: Ink[] = [['wood', 0xb8c8d4, 1.2], ['wood', 0xa8b2b8, 1.15], ['wood', 0xd0dce4, 1.25]], I: Ink = ['iron', 0xd8ecff, 1.6], SNOW: Ink = ['paint', 0xe6f2ff, 3], ICE: Ink = ['paint', 0xb8dcf8, 2.4], HAFT: Ink = ['wood', 0xd89878, 0.9];
  const snow = (f: Forge, y: number, d: number, seed: number) => { for (let i = 0; i < 14; i++) if (hash(i, seed) > 0.22) box(f, SNOW, 0.34 + hash(i, seed, 1) * 0.24, 0.045 + hash(i, seed, 2) * 0.03, d, [-3.45 + i * 0.53, y + 0.02 + i * 0.0004, 0], 0.02); };
  return { lamp: 0xe8f6ff, back: L[1], metal: I, rope: STRAW,
    panel(f) {
      for (const s of [-1, 1]) rod(f, L[0], [s * 3.75, 0, 0], [s * 3.75, 3.62, 0], 0.1, 10); comb(20, (x, i) => { const r = 0.036 + hash(i, 110) * 0.014, h = 3.42 + hash(i, 111) * 0.16; rod(f, L[i % 3], [x, 0.1, 0], [x, h, 0], r, 7); cone(f, L[2], x, h, 0, r, 0.004, 0.2, 7); });
      for (const [y, r] of [[1.42, 0.058], [2.75, 0.058], [3.3, 0.07]]) { rod(f, L[1], [-3.7, y, 0], [3.7, y, 0], r, 8); snow(f, y + r, r * 1.7, y * 10); } for (const [y, k] of [[0.13, 0], [0.37, 1], [0.6, 2]]) rod(f, L[k], [-3.72, y, 0], [3.72, y, 0], 0.125, 10); snow(f, 0.72, 0.2, 7);
      for (let i = 0; i < 46; i++) { const l = 0.1 + hash(i, 113) ** 2 * 0.42; cone(f, ICE, -3.55 + i * 0.158 + (hash(i, 112) - 0.5) * 0.1, [3.24, 2.7, 1.37][i % 3] - l, (hash(i, 114) - 0.5) * 0.06, 0.003, 0.024 + hash(i, 115) * 0.014, l, 5); }
      comb(20, (x, i) => { if (i % 4 === 2) for (const y of [1.42, 2.75]) faces((q) => { for (const m of [-1, 1]) beam(f, STRAW, x - 0.07, y - m * 0.07, x + 0.07, y + m * 0.07, 0.032, 0.022, q * 0.075 + m * 0.003, 0); }); });
      faces((q) => { for (const m of [-1, 1]) { const z = q * (0.1 + m * 0.02); rod(f, HAFT, [-m * 0.55, 1.5, z], [m * 0.57, 2.569, z], 0.036, 7); const a = 0.762, c = (t: number): P3 => [m * (0.224 + Math.cos(t) * 0.45), 2.239 + Math.sin(t) * 0.45, z]; ring(f, I, m * 0.224, 2.239, z, 0.45, 0.04, 9, 1, m > 0 ? a - 0.5 : Math.PI - a - 0.5); for (const e of [-1, 1]) { const p = c(a + e * 0.5), q1 = c(a + e * 0.8); ink(f, I, (cell, o) => f.cyl(cell, 0.04, 0.004, Math.hypot(q1[0] - p[0], q1[1] - p[1]), [(p[0] + q1[0]) / 2, (p[1] + q1[1]) / 2, z], [0, 0, Math.atan2(q1[1] - p[1], q1[0] - p[0]) - H], 6, o)); } box(f, I, 0.13, 0.12, 0.07, [m * 0.55, 2.55, z], 0.015, [0, 0, m * a]); } });
    },
    post(f, s) { rod(f, L[0], [s * 3.97, 4.15, 0], [s * 3.97, 8.1, 0], 0.095, 9); for (let i = 0; i < 4; i++) cone(f, STRAW, s * 3.97, 6.9 + i * 0.05, 0, 0.11, 0.11, 0.045, 9); } };
})();

/** Sân 12 Trạm Sét: lưới thép chéo trong khung thép góc, thanh cái đồng trên sứ cách điện, biển báo điện. */
const storm: GateStyle = (() => {
  const S: Ink = ['iron', 0xffffff, 1.2], C: Ink = ['brass', 0xe0a890, 0.8], N: Ink = ['paint', 0xb08070, 1.15], G: Ink = ['paint', 0xc4d0dc, 1.1];
  /** Một thanh chéo 45° qua (k, 2,18), nghiêng về phía `m`, cắt gọn trong khung. */
  const slat = (f: Forge, k: number, m: number) => { const Y = 2.18, X = 3.62, lo = Math.max(0.72, Y + Math.min(m * (-X - k), m * (X - k))), hi = Math.min(3.64, Y + Math.max(m * (-X - k), m * (X - k))); if (hi - lo > 0.08) beam(f, S, k + m * (lo - Y), lo, k + m * (hi - Y), hi, 0.052, 0.014, m * 0.012, 0); };
  return { lamp: 0xe6f0ff, back: S, metal: S, rope: CABLE,
    panel(f) {
      frame(f, S, 0.16, 0.2, 0.2); for (const x of [-1.28, 1.28]) box(f, S, 0.11, T - 0.3, 0.13, [x, T / 2, 0]); box(f, S, W * 2 - 0.2, 0.08, 0.13, [0, 0.74, 0]); for (const m of [-1, 1]) for (let i = -11; i <= 11; i++) slat(f, i * 0.45, m);
      box(f, G, W * 2 - 0.3, 0.52, 0.08, [0, 0.45, 0]); faces((q) => { for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) box(f, ['iron', 0x303438], 0.72, 0.035, 0.012, [-3.0 + i * 1.2, 0.3 + j * 0.095, q * 0.042], 0); box(f, C, W * 2 - 0.4, 0.05, 0.02, [0, 0.66, q * 0.05], 0.004); });
      faces((q) => { rod(f, C, [-3.5, 3.42, q * 0.17], [3.5, 3.42, q * 0.17], 0.026, 8); for (const x of [-3.2, -1.28, 1.28, 3.2]) for (let i = 0; i < 3; i++) disc(f, N, x, 3.42, q * (0.085 + i * 0.03), 0.095 - i * 0.012, 0.018, 12); for (const s of [-1, 1]) sign(f, 'danger', 0.62, 0.62, s * 2.45, 2.12, 0.046, q); });
      for (const s of [-1, 1]) box(f, G, 0.67, 0.67, 0.08, [s * 2.45, 2.12, 0], 0.01);
    },
    post(f, s) { for (const x of [-0.055, 0.055]) for (const z of [-0.1, 0.1]) box(f, S, 0.035, 3.95, 0.035, [s * 3.97 + x, 6.1, z], 0); for (let i = 0; i < 9; i++) faces((q) => { const y = 4.5 + i * 0.4, m = i % 2 ? 1 : -1; beam(f, S, s * 3.97 - m * 0.055, y, s * 3.97 + m * 0.055, y + 0.4, 0.022, 0.012, q * 0.1, 0); }); } };
})();

/** Sân 5 Giếng Thiên Đồng: đồng xanh gỉ, song hình nụ sen, đôi rồng uốn chầu ngọc, dải sóng nước ở chân. */
const dragon: GateStyle = (() => {
  const P: Ink = ['iron', 0xb0e8cc, 1.7], Q: Ink = ['iron', 0xa4f0d0, 2.5], G: Ink = ['brass', 0xfff0d0, 1.3], D: Ink = ['iron', 0x90c8b0, 1.1];
  return { lamp: 0xf2ffe0, back: D, metal: P, rope: ['cable', 0xc0b890, 1.1],
    panel(f) {
      frame(f, P, 0.15, 0.19, 0.18); for (const y of [0.76, 3.12]) box(f, P, W * 2 - 0.3, 0.07, 0.11, [0, y, 0]);
      comb(20, (x, i) => { const h = i % 2 ? 3.36 : 3.24; if (Math.abs(x) > 0.5) rod(f, P, [x, 0.7, 0], [x, h, 0], 0.05, 7); else { rod(f, P, [x, 0.7, 0], [x, 1.6, 0], 0.05, 7); rod(f, P, [x, 2.4, 0], [x, h, 0], 0.05, 7); for (const y of [1.56, 2.36]) cone(f, G, x, y, 0, 0.065, 0.065, 0.08, 8); } cone(f, G, x, h, 0, 0.048, 0.075, 0.07, 7, true); cone(f, G, x, h + 0.07, 0, 0.075, 0.004, 0.17, 7); });
      // Hai thân rồng uốn sóng, mập dần về đầu, có vây lưng; đầu ngẩng, sừng, râu, chầu viên ngọc
      for (const m of [-1, 1]) {
        const N = 26, A = (t: number): P3 => [m * (3.5 - t * 2.52), 1.98 + Math.sin(t * 11.5) * 0.27 * (1 - t * 0.35), 0], R = (t: number) => 0.026 + 0.07 * Math.min(1, t * 2.4); for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; rod(f, i % 2 ? ['iron', 0x9ce4c4, 2] : Q, A(i / N), A((i + 1.12) / N), R(t), 8); if (i > 4 && i % 2) { const a = A(t); ray(f, G, a[0], a[1], 0, H - m * 0.4, R(t) * 0.8, R(t) + 0.09, 0.025); } }
        const h = (x: number, y: number, z = 0): P3 => [m * (0.86 - x), 2.06 + y, z];   // đầu: x hướng về ngọc
        box(f, Q, 0.3, 0.22, 0.2, h(0, 0), 0.06, [0, 0, -m * 0.12]); box(f, Q, 0.24, 0.1, 0.15, h(0.23, 0.03), 0.03, [0, 0, -m * 0.16]); box(f, Q, 0.2, 0.055, 0.12, h(0.2, -0.1), 0.015, [0, 0, m * 0.22]); box(f, G, 0.07, 0.06, 0.12, h(0.32, 0.1), 0.02); for (let i = 0; i < 5; i++) { const a = m > 0 ? -0.75 + i * 0.42 : Math.PI + 0.75 - i * 0.42; ray(f, G, m * 0.93, 2.06, 0, a, 0.08, 0.36, 0.045); }
        faces((q) => { rod(f, G, h(-0.02, 0.09, q * 0.07), h(-0.2, 0.34, q * 0.11), 0.024, 5); disc(f, G, m * 0.8, 2.12, q * 0.1, 0.038, 0.03, 8); rod(f, G, h(0.3, 0, q * 0.07), h(0.36, 0.26, q * 0.13), 0.012, 4); });
      }
      disc(f, G, 0, 2.0, 0, 0.2, 0.2, 20); disc(f, G, 0, 2.0, 0, 0.155, 0.28, 18); disc(f, G, 0, 2.0, 0, 0.09, 0.33, 14); ring(f, Q, 0, 2.0, 0, 0.29, 0.026, 22); for (let i = 0; i < 6; i++) ray(f, G, 0, 2.0, 0, H + (i % 3 - 1) * 0.6 + (i > 2 ? Math.PI : 0), 0.3, i % 3 === 1 ? 0.54 : 0.44, 0.05);
      box(f, D, W * 2 - 0.3, 0.56, 0.08, [0, 0.45, 0]); faces((q) => { for (let r = 0; r < 2; r++) for (let i = 0; i < 15 - r; i++) for (const k of [0.22, 0.13]) ring(f, k > 0.2 ? P : G, -3.36 + (i + r * 0.5) * 0.48, 0.24 + r * 0.21, q * 0.05, k, 0.02, 7, Math.PI, 0, 3); });
    },
    post(f, s) { rod(f, P, [s * 3.97, 4.15, 0], [s * 3.97, 8.08, 0], 0.08, 10); for (const y of [5.7, 6.9]) cone(f, G, s * 3.97, y, 0, 0.1, 0.1, 0.05, 10); } };
})();

/** Kiểu cổng theo số sân. */
export const GATE_STYLE: Record<number, GateStyle> = { 1: station, 2: rails, 3: sluice, 13: sun, 6: crypt, 7: foundry, 8: bamboo, 9: moon, 10: stable, 11: frost, 12: storm, 5: dragon };

// ───────────── Phần chung của mọi kiểu ─────────────

/** Cao độ điểm cáp bắt vào puli. */
export const EYE = 8.16;
/** Khoảng cách từ giữa cổng tới hai sợi cáp. */
const LUG = 3.5;
/** Cánh cổng của sân `stage`; `solid`: thêm ván bịt kín phía sau song. */
export function drawPanel(f: Forge, stage: number, solid: boolean) {
  const k = GATE_STYLE[stage]; k.panel(f, solid);
  for (const s of [-1, 1]) { box(f, k.metal, 0.2, 0.18, 0.2, [s * LUG, T + 0.05, 0], 0.025); ring(f, k.metal, s * LUG, T + 0.2, 0, 0.075, 0.024, 12); }
  if (solid) for (let i = 0; i < 10; i++) box(f, k.back, T + 0.1, (LINK.half * 2 - 0.1) / 10, 0.016, [-LINK.half + 0.05 + ((i + 0.5) * (LINK.half * 2 - 0.1)) / 10, T / 2, i % 2 ? 0.003 : -0.003], 0, [0, 0, H]);
}
/** Hai sợi cáp dài 1 m, kéo giãn theo quãng tới puli. */
export function drawRopes(f: Forge, stage: number) { for (const s of [-1, 1]) ink(f, GATE_STYLE[stage].rope, (c, o) => f.cyl(c, 0.022, 0.022, 1, [s * LUG, -0.5, 0], undefined, 6, { ...o, size: 0.2 })); }
/** Hai ray dẫn trong lòng cổng, từ sàn tới gầm xà. */
export function drawTracks(f: Forge, stage: number) { for (const s of [-1, 1]) for (const q of [-1, 1]) box(f, GATE_STYLE[stage].metal, 0.09, 4.2, 0.045, [s * 3.83, 2.1, q * 0.215], 0); }
/** Phần đứng yên của cổng: ray dẫn, hộp đèn, hai trụ mảnh có tay đòn và puli. Không có xà ngang nên không che biển tên và hình trên nóc cổng. */
export function drawTower(f: Forge, stage: number) {
  const k = GATE_STYLE[stage], y = EYE, x = LUG + 0.13; drawTracks(f, stage);
  for (const s of [-1, 1]) {
    k.post(f, s); disc(f, k.metal, s * x, y, 0, 0.13, 0.05, 14); disc(f, k.metal, s * 4.11, y, 0, 0.085, 0.06, 10); rod(f, k.rope, [s * x, y + 0.14, 0], [s * 4.11, y + 0.095, 0], 0.02, 5); rod(f, k.rope, [s * 4.2, y, 0], [s * 4.2, 5.75, 0], 0.02, 5);
    for (const q of [-1, 1]) { box(f, k.metal, 0.62, 0.075, 0.025, [s * 3.86, y, q * 0.07], 0.006); disc(f, k.metal, s * x, y, q * 0.034, 0.16, 0.014, 14); box(f, k.metal, 0.28, 0.4, 0.2, [s * (LINK.half + 0.02), 2.96, q * 0.42], 0.03); box(f, k.metal, 0.32, 0.045, 0.29, [s * (LINK.half + 0.02), 3.185, q * 0.46], 0.01); }
  }
}
