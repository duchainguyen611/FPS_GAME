import { hash, noise, type V3 } from '../saPa/kit';
import type { Forge } from './forge';
import { decal, onFloor } from './ground';
import { CRETE, IRON, LAMP, LUMP, PAINT, SOIL, TIN, WOOD, YELLOW } from './parts';
import { board, HALF, OXIDE, ringOf } from './structures';
import { rng } from './textures';
import { drain, type Work } from './slice';
import { LAMP_CLEAR, type Yard } from './yard';

/**
 * Đồ trang trí của mỏ, không có hộp va chạm nên chỉ đặt ở chỗ không ai đi vào: trên / sau tường lửng, treo phẳng mặt tường, trên cao quá 4,5 m,
 * trong lòng khe, hoặc món thấp dưới 0,25 m sát chân tường. Chừa trống trước 22 miệng hang (Yard.clear) và quanh thùng đạn (Yard.free).
 */
export type Side = -1 | 1;
/** Món đồ riêng của một sân, xen kẽ với đồ mỏ chung dọc hai vách: nửa bề rộng và cách dựng. */
export interface Own { half: number; draw: (yd: Yard, side: Side, y: number, seed: number) => void }
/** Dựng trong khung của vách bên: gốc ở tim tường lửng, +z quay vào sân (mặt trong tường ở z 0,15), x chạy dọc tường. */
export function wallAt(yd: Yard, side: Side, y: number, draw: (f: Forge, s: Forge) => void) {
  const f = yd.big(y), s = yd.small(y), x = yd.wx(side < 0 ? 0.15 : yd.W - 0.15), z = yd.wz(y), a = side < 0 ? HALF : -HALF;
  f.at(x, 0, z, a, () => s.at(x, 0, z, a, () => draw(f, s)));
}
/** Dây võng giữa hai điểm. */
export function wire(f: Forge, a: V3, b: V3, sag: number, r = 0.014, hex = 0x26282a) { const n = 4; f.pipe(PAINT, Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; }), r, 3, hex); }

/** Sổ ghi chỗ đã dùng dọc một vách để đồ không chồng nhau và không lấn miệng hang. */
export class Row {
  private used: [number, number][] = [];
  constructor(private yd: Yard, readonly side: Side) {}
  /** Xin chỗ tâm `y`, nửa rộng `h`; `pad`: cách tâm hang. */
  take(y: number, h: number, pad?: number) { if (this.yd.id > 5 && this.yd.buried(this.side, y, h)) return false; if (y - h < 0.4 || y + h > this.yd.D - 0.4 || !this.yd.clear(this.side, y, (pad ?? 2.8) + h) || this.used.some(([a, b]) => y + h > a && y - h < b)) return false; this.used.push([y - h, y + h]); return true; }
  /** Tìm chỗ trống gần `y` nhất trong tầm `reach`. */
  near(y: number, h: number, reach: number, pad?: number) { for (let d = 0; d <= reach; d += 0.4) for (const m of [1, -1]) if (this.take(y + d * m, h, pad)) return y + d * m; return null; }
}

/** Cột đèn gỗ trên tường lửng: xà ngang, sứ cách điện, tay đèn cong, chụp sắt tráng men, dây chằng. Trả về đầu dây (thế giới). */
function lampPost(yd: Yard, side: Side, y: number): V3[] {
  const H = 6.6, sd = yd.id * 50 + y;
  wallAt(yd, side, y, (f, s) => {
    f.shade(() => { f.strut(WOOD, [0, 1.2, 0], [0, H, 0], 0.16, 0.16, 0); f.strut(WOOD, [-0.62, H - 0.45, 0.12], [0.62, H - 0.45, 0.12], 0.09, 0.09, 0); f.box(WOOD, -0.2, H - 1.2, 1.05, 0.2, H - 1.05, 1.45, 0); });
    f.pipe(WOOD, [[0, 1.2, 0], [0, H, 0]], 0.1, 7, 0x8a7a68); f.lathe(WOOD, 0, H - 0.005, 0, [[0.1, 0], [0, 0.07]], 7, 0x6c5f52); f.box(CRETE, -0.2, 1.24, -0.2, 0.2, 1.46 + hash(sd, 2) * 0.08, 0.2, 0xa2a49c, { skip: 'b' });
    f.box(WOOD, -0.62, H - 0.5, 0.08, 0.62, H - 0.4, 0.17, 0x6b5c4c); s.strut(IRON, [-0.45, H - 0.46, 0.13], [0, H - 0.95, 0.1], 0.03, 0.02, OXIDE); s.strut(IRON, [0.45, H - 0.46, 0.13], [0, H - 0.95, 0.1], 0.03, 0.02, OXIDE);
    for (const x of [-0.52, 0, 0.52]) f.lathe(PAINT, x, H - 0.4, 0.125, [[0.055, 0], [0.05, 0.1], [0.02, 0.17]], 5, 0xe6ded0);
    f.pipe(IRON, [[0, H - 1.25, 0.06], [0, H - 0.75, 0.6], [0, H - 1.0, 1.25]], 0.03, 4, 0x4a4f50, 0.4); f.strut(IRON, [0, H - 1.75, 0.08], [0, H - 0.98, 0.52], 0.03, 0.02, 0x4a4f50);
    f.lathe(PAINT, 0, H - 1.22, 1.25, [[0.3, 0], [0.27, 0.05], [0.1, 0.17], [0.04, 0.28]], 9, 0x3f6a5e); f.lathe(PAINT, 0, H - 1.22, 1.25, [[0.09, 0.16], [0.295, 0]], 9, 0xe8e2d0); f.lathe('glow', 0, H - 1.28, 1.25, [[0, 0], [0.08, 0.06], [0.05, 0.14]], 6, LAMP);
    s.pipe(PAINT, [[0, H - 0.6, -0.08], [0.9, 1.4, -1.3]], 0.01, 3, 0x3a3c3e); s.pipe(PAINT, [[0, H - 0.6, -0.08], [-0.9, 1.4, -1.3]], 0.01, 3, 0x3a3c3e); s.box(PAINT, -0.11, 2.5, 0.09, 0.11, 2.85, 0.19, 0x5b6e72); s.pipe(PAINT, [[0, 2.85, 0.13], [0.03, H - 1.2, 0.1]], 0.012, 3, 0x26282a);
  });
  const x = yd.wx(side < 0 ? 0.275 : yd.W - 0.275); return [-0.52, 0, 0.52].map((o): V3 => [x, H - 0.24, yd.wz(y) + o]);
}
/** Hàng cột đèn hai bên sân, nối nhau bằng ba dây điện. */
function lampRow(yd: Yard, row: Row, spots: number[]) {
  let last: V3[] | null = null;
  for (const w of spots) { const y = row.near(w, 0.35, 5, LAMP_CLEAR); if (y === null) continue; const e = lampPost(yd, row.side, y); if (last) for (let i = 0; i < 3; i++) wire(yd.big(y), last[i], e[i], 0.35 + i * 0.06); last = e; }
}

/** Biển cảnh báo trên hai cọc sau tường lửng. */
const signPost = (yd: Yard, side: Side, y: number, id: string, w = 1.25) => wallAt(yd, side, y, (f) => { for (const m of [-1, 1]) f.strut(IRON, [m * (w / 2 - 0.12), 1.2, -0.06], [m * (w / 2 - 0.12), 2.98, -0.06], 0.05, 0.05, 0x7d6656, true); board(f, id, 0, 2.36, 0, w); });
/** Thùng phuy; `lie`: nằm ngang. */
function barrel(f: Forge, x: number, y: number, z: number, hex: number, lie = false, yaw = 0) { f.at(x, y, z, yaw, () => { f.lathe(PAINT, 0, 0, 0, [[0.28, 0], [0.28, 0.28], [0.3, 0.3], [0.28, 0.33], [0.28, 0.57], [0.3, 0.59], [0.285, 0.88], [0, 0.86]], 8, hex); }, lie ? HALF : 0); }
/** Đống than: gò thấp méo mó cộng vài cục to. */
export function heap(f: Forge, x: number, y: number, z: number, rx: number, h: number, rz: number, seed: number, lumps = 10, hex = 0x222327) {
  const N = 11, R: [number, number][] = [[1, 0], [0.74, 0.45], [0.42, 0.82], [0.12, 1]], P = (i: number, j: number): V3 => { const a = ((i % N) / N) * 6.283, k = R[j][0] * (0.82 + hash(i % N, j, seed) * 0.36); return [x + Math.sin(a) * rx * k, y + h * R[j][1] * (j ? 0.85 + hash(i % N, j, seed + 1) * 0.3 : 1), z + Math.cos(a) * rz * k]; };
  for (let i = 0; i < N; i++) { for (let j = 0; j < 3; j++) { const s = 0.75 + hash(i, j, seed + 2) * 0.5; f.quad(LUMP, P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [[0, 0], [1, 0], [1, 1], [0, 1]], hex, [s, s, s, s]); } f.tri(LUMP, P(i, 3), P(i + 1, 3), [x, y + h * 1.02, z], [0, 0], [1, 0], [0, 1], hex); }
  for (let i = 0; i < lumps; i++) { const a = hash(i, 3, seed) * 6.28, k = 0.2 + hash(i, 4, seed) * 0.95, q = (0.05 + hash(i, 5, seed) * 0.09) * Math.min(1.4, 0.5 + h); f.lump(LUMP, x + Math.sin(a) * rx * k, y + h * Math.max(0, 1 - k * 1.02) + q * 0.3, z + Math.cos(a) * rz * k, q, q * 0.8, q, seed + i * 7, i % 3 ? 0x1d1e22 : 0x303238); }
}
/** Mũ lò có đèn trán. */
function helmet(f: Forge, x: number, y: number, z: number, hex: number, yaw: number) { f.at(x, y, z, yaw, () => { f.lathe(PAINT, 0, 0, 0, [[0.165, 0.01], [0.13, 0.025], [0.12, 0.09], [0.07, 0.145], [0, 0.155]], 8, hex, 0.92, 1.1); f.drum(PAINT, [0, 0.085, 0.12], [0, 0.085, 0.165], 0.03, 6, 0xd9d2a8); }); }
/** Xẻng, cuốc chim treo phẳng trên mặt trong tường lửng, mũ lò để trên gờ. */
function tools(yd: Yard, side: Side, y: number, seed: number) {
  wallAt(yd, side, y, (f, s) => {
    f.box(WOOD, -0.95, 1.0, 0.1, 0.95, 1.08, 0.185, 0x7c6b58, { rot: true });
    const shovel = (x: number, t: number) => s.at(x, 0.98, 0.21, 0, () => { s.strut(WOOD, [0, 0.06, 0], [0, -0.62, 0], 0.035, 0.03, 0x9a8468, true); s.quad(PAINT, [-0.1, -0.88, 0.012], [0.1, -0.88, 0.012], [0.12, -0.62, 0], [-0.12, -0.62, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x6b7074); s.tri(PAINT, [0, -0.94, 0], [0.1, -0.88, 0.012], [-0.1, -0.88, 0.012], [0, 0], [1, 0], [1, 1], 0x858a8c); s.strut(WOOD, [-0.07, 0.07, 0], [0.07, 0.07, 0], 0.03, 0.03, 0x9a8468, true); }, 0, t);
    const pick = (x: number, t: number) => s.at(x, 0.98, 0.21, 0, () => { s.strut(WOOD, [0, 0.02, 0], [0, -0.8, 0], 0.04, 0.03, 0x8d785e, true); for (const m of [-0.3, 0.3]) s.strut(IRON, [0, 0, 0], [m, -0.09, 0], 0.03, 0.05, 0x5a5552, true); }, 0, t);
    shovel(-0.7, 0.06); pick(-0.15, -0.05); shovel(0.4, -0.04); if (hash(seed, 1) > 0.4) pick(0.78, 0.05);
    [0xc9772a, 0xd8d2bf, 0x3f6d86].forEach((c, i) => { if (hash(seed, i, 9) > 0.25) helmet(s, -0.55 + i * 0.5, 1.3, 0, c, hash(seed, i) * 3); });
  });
}
/** Cuộn cáp trên tang gỗ. */
const reel = (yd: Yard, side: Side, y: number, seed: number) => wallAt(yd, side, y, (f) => { for (const m of [-0.34, 0.34]) { f.drum(WOOD, [m - 0.03, 1.86, -0.5], [m + 0.03, 1.86, -0.5], 0.58, 11, 0x8b7961); f.drum(IRON, [m * 1.12 - 0.01, 1.86, -0.5], [m * 1.12 + 0.01, 1.86, -0.5], 0.1, 5, 0x5a4a40); } for (let i = 0; i < 4; i++) f.pipe(LUMP, [[-0.31 + i * 0.155, 1.86, -0.5], [-0.16 + i * 0.155, 1.86, -0.5]], 0.38 + (hash(i, seed) - 0.5) * 0.04, 10, i % 2 ? 0x232527 : 0x2f3235); });
/** Nhóm thùng phuy và bao tải sau tường. */
function stack(yd: Yard, side: Side, y: number, seed: number) {
  wallAt(yd, side, y, (f, s) => {
    const C = [0x4d6b78, 0x8d5638, 0x5b6f56, 0x9a8136, 0x6f4a3a]; for (let i = 0; i < 3; i++) barrel(f, -0.95 + i * 0.63, 1.3 + hash(i, seed) * 0.05, -0.42 - hash(i, seed, 1) * 0.25, C[Math.floor(hash(i, seed, 2) * 5)], false, hash(i, seed, 3) * 3);
    for (let i = 0; i < 5; i++) { const r = i < 3 ? 0 : 1, x = 0.98 + (i < 3 ? i * 0.46 : (i - 3) * 0.46 + 0.22); s.block('plain', x - 0.24, 1.27 + r * 0.2, -0.72 + r * 0.03, x + 0.2, 1.49 + r * 0.2, -0.08, 0.09, [0x9a8a6c, 0x877a62, 0xa89a7c][i % 3], { ao: 0.7, rough: 0.07, seed: seed + i }); }
  });
}
/** Gờ than, đá lở sau tường kèm xẻng cắm. */
const coalBank = (yd: Yard, side: Side, y: number, seed: number) => wallAt(yd, side, y, (f, s) => { heap(f, 0, 1.2, -0.75, 1.7, 0.75, 0.62, seed, 8); s.strut(WOOD, [0.45, 1.75, -0.5], [0.72, 2.75, -0.35], 0.035, 0.035, 0x9a8468, true); s.strut(WOOD, [0.64, 2.77, -0.35], [0.8, 2.74, -0.35], 0.03, 0.03, 0x9a8468, true); });
/** Tủ điện treo cột, có dây xuống. */
const cabinet = (yd: Yard, side: Side, y: number) => wallAt(yd, side, y, (f, s) => { for (const m of [-0.35, 0.35]) f.strut(IRON, [m, 1.2, -0.05], [m, 2.95, -0.05], 0.06, 0.06, 0x6d5c50, true); f.box(PAINT, -0.48, 1.62, -0.02, 0.48, 2.86, 0.14, 0x6b8587); f.box(PAINT, -0.42, 1.68, 0.14, -0.01, 2.8, 0.155, 0x789396); f.box(PAINT, 0.01, 1.68, 0.14, 0.42, 2.8, 0.155, 0x789396); f.strut(TIN, [-0.6, 2.94, 0.06], [0.6, 2.94, 0.06], 0.42, 0.03, OXIDE, true); f.sheet(PAINT, [0.22, 2.35, 0.164], [0.11, 0, 0], [0, 0.1, 0], [0, 0, 1, 1], YELLOW); s.box(IRON, -0.06, 2.1, 0.155, -0.03, 2.26, 0.18, 0x2c2c2c); f.pipe(IRON, [[-0.2, 1.62, 0.05], [-0.2, 1.34, 0.05]], 0.03, 5, 0x33383a); f.pipe(IRON, [[0.2, 2.9, 0.05], [0.2, 4.2, -0.3]], 0.025, 5, 0x33383a); });

/** Bụi cỏ dại, thỉnh thoảng có hoa trắng nhị vàng; gốc ở (x, y, z). */
function weed(f: Forge, x: number, y: number, z: number, h: number, seed: number) {
  const O = [0, 0], n: V3[] = [[0, 1, 0], [0, 1, 0], [0, 1, 0]], two = (a: V3, b: V3, c: V3, hex: number, k0: number, k1: number) => { f.tri('plain', a, b, c, O, O, O, hex, [k0, k0, k1], n); f.tri('plain', b, a, c, O, O, O, hex, [k0, k0, k1], n); };
  for (let i = 0; i < 5; i++) {
    const a = hash(seed, i) * 6.28, l = h * (0.6 + hash(seed, i, 1) * 0.6), b = 0.35 + hash(seed, i, 2) * 0.5, w = 0.014 + h * 0.03, ox = Math.sin(a), oz = Math.cos(a), c = [0x6d7a42, 0x857f4c, 0x56693a, 0x9a8f5a][Math.floor(hash(seed, i, 3) * 4)];
    const t: V3 = [x + ox * l * b, y + l * (1 - b * 0.35), z + oz * l * b], E = (p: V3, s: number): V3 => [p[0] - oz * s, p[1], p[2] + ox * s];
    two(E([x, y - 0.01, z], w * 1.4), E([x, y - 0.01, z], -w * 1.4), t, c, 0.55, 1.15);
    if (i < 2 && hash(seed, 11) < 0.34) { for (let k = 0; k < 5; k++) { const u = (k / 5) * 6.28, v = u + 0.8, r = 0.03; f.tri('plain', [t[0], t[1] + 0.01, t[2]], [t[0] + Math.sin(u) * r, t[1] + 0.02, t[2] + Math.cos(u) * r], [t[0] + Math.sin(v) * r, t[1] + 0.02, t[2] + Math.cos(v) * r], O, O, O, 0xf2efe2, [1, 1, 1], n); } f.pebble('plain', t[0], t[1] + 0.012, t[2], 0.012, Math.floor(seed) + 3, 0xe3b23a); }
  }
}
/** Màu đất đắp sau tường của các sân thêm. */
const BANK: Record<number, number> = { 6: 0x70776a, 8: 0x8a6656, 9: 0x827c8e, 10: 0x806a58, 11: 0xdbe5ec, 12: 0x71747e, 13: 0xa3927a };
/** Đất đá đắp sau tường lửng, thoai thoải vùi vào vách: che khe hở giữa tường và chân núi. */
function backfill(yd: Yard, side: Side) {
  const O = [-0.13, -0.55, -1.2, -2.3], U = [1.24, 1.32, 1.75, 2.9], n = Math.round(yd.D / 1.7), xo = (o: number) => yd.wx(side < 0 ? 0.15 + o : yd.W - 0.15 - o);
  const P = (i: number, y: number): V3 => [xo(O[i]), U[i] + (i ? (noise(y * 0.55, i * 2.1, yd.id * 3 + side) - 0.5) * (0.25 + i * 0.35) : 0), yd.wz(y)];
  for (let j = 0; j < n; j++) {
    const a = (j * yd.D) / n, b = ((j + 1) * yd.D) / n; if (!yd.clear(side, (a + b) / 2, 2.7)) continue;
    for (let i = 0; i < 3; i++) { const k = 0.7 + hash(i, j, yd.id) * 0.4, v = [P(i, a), P(i, b), P(i + 1, b), P(i + 1, a)], hex = noise(a * 0.4, i, yd.id + side) > 0.62 ? 0x3c3c40 : yd.id === 3 ? 0x7c847e : BANK[yd.id] ?? 0x8d8274, q = side < 0 ? v : [v[1], v[0], v[3], v[2]]; yd.base(a).quad(SOIL, q[0], q[1], q[2], q[3], q.map((p) => [p[0] + p[1], p[2]]), hex, [k, k, k * 1.1, k * 1.1]); }
  }
}

/** Đồ thấp sát chân tường (dưới 0,25 m): cuộn cáp, ống, ván, than vãi, bao tải, xẻng nằm. */
function lowItem(yd: Yard, side: Side, y: number, kind: number, seed: number) {
  wallAt(yd, side, y, (f, s) => {
    if (kind === 0) for (let i = 0; i < 4; i++) ringTube(s, 0, 0.045 + i * 0.055, 0.68, 0.4 - (i % 2) * 0.03, 0.032, i % 2 ? 0x2b2d2f : 0x36393b);
    else if (kind === 1) for (const [x, z, h] of [[0, 0.3, 0.07], [0.05, 0.45, 0.07], [-0.1, 0.375, 0.18]]) f.drum(IRON, [x - 1.5, h, z], [x + 1.5, h, z], 0.065, 8, 0x8f6b55);
    else if (kind === 2) for (let i = 0; i < 4; i++) f.at(hash(i, seed) * 0.3, 0, 0.38 + (i % 2) * 0.29, (hash(i, seed, 1) - 0.5) * 0.05, () => f.box(WOOD, -1.1, Math.floor(i / 2) * 0.055 + 0.01, -0.11, 1.1, Math.floor(i / 2) * 0.055 + 0.055, 0.11, [0x9c8a74, 0x84735f, 0xb09d84][i % 3], { rot: true, skip: 'b' }));
    else if (kind === 3) heap(f, 0, -0.02, 0.5, 1.2, 0.24, 0.42, seed, 9);
    else if (kind === 4) for (let i = 0; i < 3; i++) s.block('plain', -0.75 + i * 0.52, 0, 0.25, -0.28 + i * 0.52, 0.2, 0.59, 0.08, [0xa39473, 0x8d8066, 0x9a8b70][i], { ao: 0.6, rough: 0.05, seed: seed + i });
    else { s.at(0.1, 0.03, 0.55, 0.25, () => { s.strut(WOOD, [-0.55, 0, 0], [0.4, 0, 0], 0.035, 0.03, 0x9a8468, true); s.quad(PAINT, [0.4, 0, 0.12], [0.68, 0, 0.1], [0.68, 0.02, -0.1], [0.4, 0.02, -0.12], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x70767a); }); s.lump(LUMP, -0.7, 0.05, 0.5, 0.1, 0.08, 0.09, seed, 0x232428); helmet(s, 0.9, 0, 0.42, 0xc9772a, 1); }
  });
}
/** Vòng cáp / vành van nằm ngang. */
function ringTube(f: Forge, x: number, y: number, z: number, R: number, r: number, hex: number) {
  const N = 14, S = 5, P = (u: number, v: number): [V3, V3] => { const a = (u / N) * 6.2832, b = (v / S) * 6.2832, n: V3 = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; return [[x + Math.sin(a) * R + n[0] * r, y + n[1] * r, z + Math.cos(a) * R + n[2] * r], n]; };
  for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); f.quad(PAINT, a[0], b[0], c[0], d[0], [[0, 0], [0.1, 0], [0.1, 0.1], [0, 0.1]], hex, [1, 1, 1, 1], [a[1], b[1], c[1], d[1]]); }
}

/** Dây cờ đuôi nheo bạc màu mắc trên cao. */
export function pennants(f: Forge, a: V3, b: V3, sag: number, seed: number) {
  wire(f, a, b, sag, 0.01, 0x4a463e); const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.floor(L / 0.75), dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, O = [0, 0];
  for (let i = 1; i < n; i++) { if (hash(i, seed) < 0.12) continue; const t = i / n, y = a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), x = a[0] + (b[0] - a[0]) * t, z = a[2] + (b[2] - a[2]) * t, w = 0.17, h = 0.42 + hash(i, seed, 1) * 0.1, s = (hash(i, seed, 2) - 0.5) * 0.3, c = [0xa84034, 0xc79a3c, 0xb8b0a0, 0x47697c][i % 4], A: V3 = [x - dx * w, y, z - dz * w], B: V3 = [x + dx * w, y, z + dz * w], C: V3 = [x - dz * s, y - h, z + dx * s]; f.tri(PAINT, A, C, B, O, O, O, c, [0.9, 0.7, 0.9]); f.tri(PAINT, B, C, A, O, O, O, c, [0.8, 0.6, 0.8]); }
}

/** Xe goòng chở than, dọc theo x, đứng trên ray tim z = 0. */
function tub(f: Forge, s: Forge, x: number, y: number, z: number, seed: number, coal = true) {
  f.at(x, y, z, 0, () => s.at(x, y, z, 0, () => {
    const B = 0.44, T = 1.36, b = 0.42, t = 0.62, l0 = 0.78, l1 = 1.0, c = hash(seed, 1) < 0.5 ? 0xa8735a : 0x8c7a70, UV = [[0, 0], [1.6, 0], [1.9, 1], [0, 1]], K = [0.6, 0.6, 1, 1];
    for (const m of [-1, 1]) {
      f.quad(IRON, [-l0 * m, B, m * b], [l0 * m, B, m * b], [l1 * m, T, m * t], [-l1 * m, T, m * t], UV, c, K); f.quad(IRON, [m * l0, B, m * b], [m * l0, B, -m * b], [m * l1, T, -m * t], [m * l1, T, m * t], UV, c, K);
      f.strut(IRON, [-l1 - 0.03, T, m * t], [l1 + 0.03, T, m * t], 0.07, 0.07, 0x84685a, true); f.strut(IRON, [m * l1, T, -t], [m * l1, T, t], 0.07, 0.07, 0x84685a); for (const u of [-0.55, 0, 0.55]) f.strut(IRON, [u, B, m * (b + 0.02)], [u * 1.1, T, m * (t + 0.02)], 0.05, 0.04, 0x7a6052);
      for (const u of [-0.5, 0.5]) { f.drum(IRON, [u, 0.2, m * 0.36], [u, 0.2, m * 0.45], 0.2, 12, 0x5e5450); f.drum(IRON, [u, 0.2, m * 0.45], [u, 0.2, m * 0.49], 0.07, 6, 0x3c3836); } f.box(IRON, -0.95, 0.32, m * 0.3 - 0.05, 0.95, 0.44, m * 0.3 + 0.05, 0x5c4c44); f.strut(IRON, [m * 0.9, 0.38, -0.32], [m * 0.9, 0.38, 0.32], 0.1, 0.1, 0x5c4c44); f.strut(IRON, [m * 0.9, 0.37, 0], [m * 1.2, 0.36, 0], 0.09, 0.07, 0x4c4442, true);
    }
    if (coal) heap(s, 0, T - 0.12, 0, l1 * 0.9, 0.36, t * 0.86, seed, 10); f.quad(LUMP, [-l1, T - 0.1, t], [l1, T - 0.1, t], [l1, T - 0.1, -t], [-l1, T - 0.1, -t], [[0, 0], [1, 0], [1, 1], [0, 1]], 0x191a1c);
  }));
}
/** Cầu ray trên cao áp vách bên (đáy trên 4,6 m), chân đứng trên tường lửng, có goòng than. */
function trestle(yd: Yard, side: Side, y: number, len: number, seed: number) {
  wallAt(yd, side, y, (f, s) => {
    const H = 5.1, h = len / 2, n = Math.round(len / 2.4);
    for (let i = 0; i <= n; i++) { const x = -h + (i * len) / n; f.box(IRON, x - 0.08, 1.2, -0.08, x + 0.08, H - 0.3, 0.08, 0x9a755f, { skip: 'bt' }); f.strut(WOOD, [x, H - 0.2, 0.75], [x, H - 0.2, -2.6], 0.2, 0.2, 0x75654f, true); f.strut(IRON, [x, H - 1.4, 0], [x, H - 0.3, 0.66], 0.07, 0.07, 0x86644f); f.strut(IRON, [x, 2.4, 0], [x, H - 0.4, -1.9], 0.09, 0.09, 0x86644f); f.box(CRETE, x - 0.18, 1.22, -0.16, x + 0.18, 1.42, 0.16, 0x9c9e96); if (i < n) f.strut(IRON, [x, i % 2 ? 1.6 : H - 0.5, 0], [x + len / n, i % 2 ? H - 0.5 : 1.6, 0], 0.05, 0.05, 0x86644f); s.strut(IRON, [x, H, 0.72], [x, H + 0.95, 0.72], 0.05, 0.05, OXIDE); }
    const k = Math.round(len / 0.32); for (let i = 0; i < k; i++) if (hash(i, seed) > 0.07) { const x = -h + (i + 0.5) * (len / k); f.box(WOOD, x - 0.145, H - 0.1, -2.5, x + 0.145, H - 0.045 + hash(i, seed, 1) * 0.02, 0.72 + hash(i, seed, 2) * 0.12, [0x8d7c67, 0x78695a, 0xa08e76][i % 3]); }
    for (const z of [-1.22, -0.42]) f.box(IRON, -h, H - 0.04, z - 0.03, h, H + 0.05, z + 0.03, 0x9c8878, { skip: 'b' }); for (const u of [0.5, 0.95]) f.strut(IRON, [-h, H + u, 0.72], [h, H + u, 0.72], 0.045, 0.045, OXIDE); for (const m of [-1, 1]) f.box(WOOD, m * h - 0.12, H, -1.5, m * h + 0.12, H + 0.55, -0.1, 0x6b5a48);
    f.shade(() => { f.box(WOOD, -h, H - 0.12, -2.5, h, H - 0.07, 0.7, 0); for (const x of [-h, -h / 3, h / 3, h]) f.strut(IRON, [x, 1.2, 0], [x, H - 0.3, 0], 0.15, 0.15, 0); for (const x of len > 6.5 ? [-h * 0.42, h * 0.42] : [-h * 0.42]) f.box(IRON, x - 0.85, H + 0.4, -1.3, x + 0.85, H + 1.35, -0.34, 0); });
    tub(f, s, -h * 0.42, H + 0.05, -0.82, seed); if (len > 6.5) tub(f, s, h * 0.42, H + 0.05, -0.82, seed + 1, seed % 2 === 0);
  });
}
/** Cầu băng tải bắc ngang trời từ vách này sang vách kia, chân tháp đứng trên hai tường lửng; hai đầu vùi sâu vào núi. */
function overpass(yd: Yard, y: number, yl: number, yr: number) {
  const f = yd.base(y), Z = yd.wz(y), E = yd.W / 2 + 9, h = (x: number) => yl + ((yr - yl) * (x + E)) / (2 * E), n = Math.round((2 * E) / 3), w = (2 * E) / n, D = 1.1, C = 0x8c6c58, C2 = 0x7a5e4c, U = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let i = 0; i < n; i++) {
    const a = -E + i * w, b = a + w, A = h(a), B = h(b), T = [[a, 0], [b, 0], [b, 1.2], [a, 1.2]];
    for (const m of [-1, 1]) {
      const z = Z + m * D, e = z + m * 0.06; f.strut(IRON, [a, A, z], [b, B, z], 0.16, 0.2, C); f.strut(IRON, [a, A + 2, z], [b, B + 2, z], 0.12, 0.14, C); f.strut(IRON, [a, A, z], [a, A + 2, z], 0.09, 0.09, C2); f.strut(IRON, [a, i % 2 ? A : A + 2, z], [b, i % 2 ? B + 2 : B, z], 0.07, 0.07, C2);
      if (hash(i, y, m) > 0.3) { const q: V3[] = [[a, A + 0.9, e], [b, B + 0.9, e], [b, B + 2, e], [a, A + 2, e]], hex = hash(i, 5, m) < 0.3 ? OXIDE : 0x7f9496; if (m > 0) f.quad(TIN, q[0], q[1], q[2], q[3], T, hex, [0.8, 0.8, 1, 1]); else f.quad(TIN, q[1], q[0], q[3], q[2], T, hex, [0.8, 0.8, 1, 1]); }
    }
    f.quad(LUMP, [a, A + 0.35, Z + 0.7], [b, B + 0.35, Z + 0.7], [b, B + 0.35, Z - 0.7], [a, A + 0.35, Z - 0.7], U, 0x222427); f.quad(LUMP, [b, B + 0.3, Z + 0.7], [a, A + 0.3, Z + 0.7], [a, A + 0.3, Z - 0.7], [b, B + 0.3, Z - 0.7], U, 0x2c2e30); f.strut(IRON, [a, A + 0.02, Z - D], [a, A + 0.02, Z + D], 0.12, 0.12, C2);
    if (hash(i, y, 7) > 0.18) { f.quad(TIN, [a, A + 2.1, Z + D + 0.2], [b, B + 2.1, Z + D + 0.2], [b, B + 2.75, Z], [a, A + 2.75, Z], T, 0x86675a); f.quad(TIN, [b, B + 2.1, Z - D - 0.2], [a, A + 2.1, Z - D - 0.2], [a, A + 2.75, Z], [b, B + 2.75, Z], T, 0x86675a); for (const q of [-1, 1]) { const o: V3[] = [[a, A + 2.08, Z + q * (D + 0.2)], [b, B + 2.08, Z + q * (D + 0.2)], [b, B + 2.73, Z], [a, A + 2.73, Z]]; f.quad(TIN, ...((q > 0 ? [o[1], o[0], o[3], o[2]] : o) as [V3, V3, V3, V3]), T, 0x5b4a40); } }
    for (const q of [-1, 1]) f.strut(IRON, [a, A + 2, Z + q * D], [a, A + 2.7, Z], 0.08, 0.1, C2);   // kèo đỡ mái
  }
  f.shade(() => { f.strut(TIN, [-E, h(-E) + 1.2, Z], [E, h(E) + 1.2, Z], D * 2 - 0.1, 2.3, 0); for (const m of [-1, 1]) for (const q of [-1, 1]) f.strut(IRON, [m * (yd.W / 2 - 0.15), 1.2, Z + q * 1.9], [m * (yd.W / 2 - 0.15), h(m * yd.W / 2), Z + q * D], 0.19, 0.19, 0); });
  for (const m of [-1, 1]) {   // chân tháp trên tim tường lửng
    const x = m * (yd.W / 2 - 0.15), T = h(x), k = 4, z = (u: number) => 1.9 - (0.8 * (u - 1.2)) / (T - 1.2); for (const q of [-1, 1]) { f.strut(IRON, [x, 1.2, Z + q * 1.9], [x, T, Z + q * D], 0.2, 0.2, C); f.strut(IRON, [x, T * 0.6, Z + q * 1.4], [x + m * 5, T * 0.55, Z + q * 1.4], 0.12, 0.12, C2); }
    for (let i = 0; i < k; i++) { const u0 = 1.6 + ((T - 1.8) * i) / k, u1 = 1.6 + ((T - 1.8) * (i + 1)) / k; f.strut(IRON, [x, u1, Z - z(u1)], [x, u1, Z + z(u1)], 0.1, 0.1, C2); f.strut(IRON, [x, u0, Z - z(u0)], [x, u1, Z + z(u1)], 0.06, 0.06, C2); f.strut(IRON, [x, u0, Z + z(u0)], [x, u1, Z - z(u1)], 0.06, 0.06, C2); }
  }
}

/** Bàn cân xe: tám tấm thép gân phẳng mặt đất, viền bê tông, vạch sơn. */
export function weighbridge(yd: Yard, x: number, y: number) {
  const f = yd.big(y), s = yd.small(y), X = yd.wx(x), Z = yd.wz(y), W = 1.65, L = 5.2;
  f.box(CRETE, X - W - 0.32, -0.05, Z - L - 0.32, X + W + 0.32, 0.012, Z + L + 0.32, 0x9da098, { skip: 'b' });
  for (let i = 0; i < 4; i++) for (const m of [-1, 1]) {
    const z0 = Z - L + (i * L) / 2 + 0.02, z1 = z0 + L / 2 - 0.04, a = m < 0 ? X - W : X + 0.02, b = a + W - 0.02; f.box(IRON, a, 0, z0, b, 0.02, z1, [0x7a7671, 0x6d6a66, 0x86817b][(i + (m > 0 ? 1 : 0)) % 3], { skip: 'b' });
    for (const u of [0.08, W - 0.1]) for (const v of [0.1, L / 2 - 0.14]) s.sheet(PAINT, [a + u, 0.0215, z0 + v], [0.022, 0, 0], [0, 0, -0.022], [0, 0, 1, 1], 0x3a3634); for (let q = 0; q < 9; q++) s.box(IRON, a + 0.15, 0.02, z0 + 0.22 + q * 0.26, b - 0.15, 0.026, z0 + 0.25 + q * 0.26, 0x8f8a85, { skip: 'bew' });
  }
  for (const m of [-1, 1]) for (let i = 0; i < 12; i++) if (hash(i, m, 5) > 0.2) f.sheet(PAINT, [X - W - 0.1 + ((i + 0.5) * (W * 2 + 0.2)) / 12, 0.018, Z + m * (L + 0.17)], [(W + 0.1) / 12, 0, 0], [0, 0, -0.11], [0, 0, 1, 1], i % 2 ? 0x2a2c2f : YELLOW, 0.8);
  for (let i = 0; i < 3; i++) decal(yd, i ? 'smear' : 'oil', x + (i - 1) * 1.1, y + (i - 1) * 2.7, 1.8, 1.6, i, 0.028, 0.75);
}
/** Cổng mỏ đóng kín ở đầu sân mở màn của khe (ngoài mép sân): hai cánh thép, biển tên. */
export function shutGate(yd: Yard) {
  const f = yd.base(0), s = yd.small(0), Z = yd.wz(0) + 0.08;
  f.at(0, 0, Z, Math.PI, () => s.at(0, 0, Z, Math.PI, () => {   // +z quay vào sân
    for (const m of [-1, 1]) {
      f.block(CRETE, m * 4.25 - 0.3, 0, -0.45, m * 4.25 + 0.3, 5.0, 0.27, 0.05, 0xa6a89f, { ao: 0.55, rough: 0.03, seed: m + 3 }); for (let i = 0; i < 7; i++) { const a = m < 0 ? -3.95 + i * 0.56 : 0.03 + i * 0.56; f.box(TIN, a, 0.12, -0.12, a + 0.545, 3.6, -0.06, hash(i, m) < 0.25 ? OXIDE : 0x62808a, { skip: 'nb', ao: 0.5 }); }
      for (const u of [0.35, 1.9, 3.4]) f.box(IRON, m < 0 ? -3.95 : 0.03, u, -0.06, m < 0 ? -0.03 : 3.95, u + 0.1, 0, 0x8c6a54, { skip: 'n' }); f.strut(IRON, [m * 0.1, 0.4, -0.03], [m * 3.9, 3.4, -0.03], 0.09, 0.05, 0x8c6a54);
      s.pipe(IRON, [[m * 0.15, 1.5, 0], [m * 0.05, 1.34, 0.05], [-m * 0.15, 1.48, 0]], 0.02, 5, 0x3c3a38, 0.05);
    }
    f.shade(() => { for (const m of [-1, 1]) f.box(CRETE, m * 4.25 - 0.22, 0, -0.4, m * 4.25 + 0.22, 4.9, 0.15, 0); f.box(TIN, -4, 0, -0.2, 4, 3.6, -0.14, 0); f.box(IRON, -4.5, 5, -0.3, 4.5, 6.1, -0.15, 0); });
    s.box(PAINT, -0.07, 1.16, 0, 0.07, 1.34, 0.06, 0xa88a3a);
    f.strut(IRON, [-4.5, 5.0, -0.2], [4.5, 5.0, -0.2], 0.3, 0.24, 0x9a755f, true); f.strut(IRON, [-4.5, 6.1, -0.2], [4.5, 6.1, -0.2], 0.16, 0.16, 0x9a755f, true); for (let i = 0; i < 9; i++) f.strut(IRON, [-4.4 + i * 1.1, 5.05, -0.2], [-4.4 + i * 1.1, 6.1, -0.2], 0.07, 0.07, 0x86644f); board(f, `san${yd.id}`, 0, 5.55, -0.06, 8.2);
  }));
}
/** Băng rôn đỏ trên cọc sau tường đầu sân; `far`: tường cuối sân. */
export function banner(yd: Yard, x: number, far: boolean, id: string, w: number) { const y = far ? yd.D : 0, f = yd.big(y); f.at(yd.wx(x), 0, yd.wz(y), far ? 0 : Math.PI, () => { for (const m of [-1, 0, 1]) f.strut(WOOD, [m * (w / 2 - 0.05), 1.9, -0.05], [m * (w / 2 - 0.05), 3.75, -0.05], 0.07, 0.07, 0x7c6b58, true); board(f, id, 0, 3.25, 0, w); }); }

/** Rải đồ trang trí dọc hai vách bên của một sân. `trestles`: [bên, y, dài]; `over`: [y, cao trái, cao phải]. */
export const dress = (...a: Parameters<typeof dressing>): Row[] => drain(dressing(...a));
/** Như {@link dress} nhưng chia lát. */
export function* dressing(yd: Yard, o: { lamps: number[]; trestles?: [Side, number, number][]; over?: [number, number, number][]; signs: string[]; low?: boolean; own?: Own[] }): Work<Row[]> {
  const rows = ([-1, 1] as Side[]).map((s) => new Row(yd, s)), R = rng(yd.id * 77 + 5); let sign = 0;
  for (const [y, l, r] of o.over ?? []) if (rows.every((q) => q.take(y, 2.1))) overpass(yd, y, l, r);
  for (const [s, y, l] of o.trestles ?? []) if (rows[s < 0 ? 0 : 1].take(y, l / 2 + 0.3)) trestle(yd, s, y, l, yd.id * 3 + s);
  for (const row of rows) {
    const sd = row.side; lampRow(yd, row, o.lamps); yield 'cột đèn'; backfill(yd, sd); yield 'đá lèn';
    for (let y = 2.2 + (sd > 0 ? 1.1 : 0), k = sd > 0 ? 3 : 0; y < yd.D - 1.5; y += 1.3) {
      if (o.own && k % 3 !== 2) { const m = o.own[(k - Math.floor(k / 3)) % o.own.length], c = y + m.half; if (row.take(c, m.half)) { m.draw(yd, sd, c, Math.floor(c * 10) + yd.id * 31); k++; yield 'đồ dọc tường'; continue; } }
      const t = k % 7, half = [0.8, 1.9, 1.15, 0.7, 1.9, 0.6, 1.0][t], c = y + half, q = Math.floor(c * 10) + yd.id * 31; if (R() < 0.34 || !row.take(c, half)) continue; k++;
      if (t === 0) signPost(yd, sd, c, o.signs[sign++ % o.signs.length]); else if (t === 1) stack(yd, sd, c, q); else if (t === 2) tools(yd, sd, c, q); else if (t === 3) reel(yd, sd, c, q); else if (t === 4) coalBank(yd, sd, c, q); else if (t === 5) cabinet(yd, sd, c); else for (let i = 0; i < 3; i++) wallAt(yd, sd, c, (f) => f.lump(CRETE, -0.6 + i * 0.6, 1.4 + hash(i, q) * 0.2, -0.6, 0.45, 0.4, 0.4, q + i, 0x7e7c78)); yield 'đồ dọc tường';
    }
    if (o.low !== false) for (let y = 3 + R() * 2, k = Math.floor(R() * 6); y < yd.D - 2; y += 3.4 + R() * 3) { const x = sd < 0 ? 0.9 : yd.W - 0.9; if (yd.clear(sd, y, 4.4) && yd.free(x, y, 2.3) && onFloor(yd, x, y) && (yd.id < 6 || yd.toSolid(x, y) > 2.4)) lowItem(yd, sd, y, k++ % 6, Math.floor(y * 9)); } yield 'đồ thấp';
    for (let i = 0; i < yd.D * 0.85; i++) { const y = R() * yd.D, up = R() < 0.5, x = up ? 0.02 - R() * 0.7 : 0.34 + R() ** 2 * 0.5, h = (up ? 0.2 : 0.12) + R() * 0.2; if (yd.clear(sd, y, 2.9) && (up || yd.id !== 3) && (yd.id < 6 || yd.id !== 11 && !yd.buried(sd, y, 0.1))) weed(yd.small(y), yd.wx(sd < 0 ? x : yd.W - x), up ? 1.26 + Math.max(0, -x) * 0.2 : 0, yd.wz(y), h, i + yd.id * 100 + sd * 7); } yield 'cỏ';
  }
  return rows;
}
/** Bộ đồ riêng của một sân thêm. `grand`: vật mốc sau tường ở độ sâu y; `low`: món dưới đầu gối sát chân tường (khung wallAt); `grass`: mức cỏ dại. */
export interface Outfit { lamps: number[]; lamp: (f: Forge, s: Forge, q: number) => void; own: Own[]; low: (f: Forge, s: Forge, q: number) => void; grand?: { at: number; half: number; draw: (f: Forge, q: number) => void }; grass?: number; /** Dây nối các cột đèn: màu, cao. */ cable?: [number, number] }
/** Rải bộ đồ riêng dọc hai vách của một sân thêm: không dùng món nào của năm sân gốc, chỉ chung lớp đất đắp và cỏ. */
export function* outfit(yd: Yard, o: Outfit): Work {
  const R = rng(yd.id * 77 + 5), grass = o.grass ?? 0.85;
  for (const sd of [-1, 1] as Side[]) {
    const row = new Row(yd, sd), g = o.grand; if (g && row.take(g.at, g.half)) wallAt(yd, sd, g.at, (f) => g.draw(f, 3 + sd)); let last: V3 | null = null;
    for (const w of o.lamps) { const y = row.near(w, 0.55, 5, LAMP_CLEAR); if (y === null) continue; wallAt(yd, sd, y, (f, s) => o.lamp(f, s, Math.round(y * 3) + yd.id)); if (o.cable) { const e: V3 = [yd.wx(sd < 0 ? 0.15 : yd.W - 0.15), o.cable[1], yd.wz(y)]; if (last) wire(yd.big(y), last, e, 0.45, 0.022, o.cable[0]); last = e; } }
    yield 'cột đèn'; backfill(yd, sd); yield 'đá lèn';
    for (let y = 1.0 + (sd > 0 ? 0.6 : 0), k = sd > 0 ? Math.ceil(o.own.length / 2) : 0; y < yd.D - 1.5;) { const m = o.own[k % o.own.length], c = y + m.half; if (!row.take(c, m.half + 0.1)) { y += 0.5; continue; } m.draw(yd, sd, c, Math.floor(c * 10) + yd.id * 31); k++; y = c + m.half + 0.35 + R() * 1.1; yield 'đồ dọc tường'; }
    for (let y = 2.4 + R() * 2; y < yd.D - 2; y += 3.2 + R() * 2.6) { const x = sd < 0 ? 0.75 : yd.W - 0.75; if (yd.clear(sd, y, 3.6) && yd.free(x, y, 2) && onFloor(yd, x, y) && yd.toSolid(x, y) > 1.5) wallAt(yd, sd, y, (f, s) => o.low(f, s, Math.floor(y * 9))); } yield 'đồ thấp';
    for (let i = 0; i < yd.D * grass; i++) { const y = R() * yd.D, up = R() < 0.6, x = up ? 0.02 - R() * 0.7 : 0.34 + R() ** 2 * 0.4, h = (up ? 0.2 : 0.12) + R() * 0.2; if (yd.clear(sd, y, 2.9) && !yd.buried(sd, y, 0.1)) weed(yd.small(y), yd.wx(sd < 0 ? x : yd.W - x), up ? 1.26 + Math.max(0, -x) * 0.2 : 0, yd.wz(y), h, i + yd.id * 100 + sd * 7); } yield 'cỏ';
  }
}

/** Đường ống trạm bơm số 6 chạy trên cao, vượt trên miệng hang (đáy trên 4,5 m), mặt bích, van tay quay, giá đỡ, ống đứng lên vách. */
export function pumpPipes(yd: Yard) {
  for (const side of [-1, 1] as Side[]) {
    const X = (d: number) => yd.wx(side < 0 ? d : yd.W - d), P = (d: number, h: number, y: number): V3 => [X(d), h, yd.wz(y)], C = 0x9c7a66, G = 0x5f8580, g = yd.big(0), H = 5.05, r = 0.4, M = 0.35;
    g.pipe(IRON, [P(0.15, 1.2, 4), P(0.15, H, 4), P(M, H, 12), P(M, H, 34), P(-3.5, H + 0.6, 34.8)], r, 14, C, 0.9); g.pipe(PAINT, [P(0.1, 6.05, 1.2), P(0.1, 6.05, 43)], 0.15, 9, 0x6b8a86); g.pipe(IRON, [P(0.3, H, 29), P(0, 8, 29), P(-0.6, 11.5, 29), P(-5, 13, 29)], 0.27, 11, 0x8b7466, 1.2);
    for (const y of [7.5, 11, 14.5, 18, 25.2, 28, 31.5]) { const d = y < 12 ? 0.15 + ((y - 4) / 8) * 0.2 : M; for (const o of [-0.09, 0.01]) g.drum(PAINT, P(d, H, y + o), P(d, H, y + o + 0.08), 0.54, 12, G); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28, x = X(d) + Math.sin(a) * 0.48, h = H + Math.cos(a) * 0.48; yd.small(y).strut(IRON, [x, h, yd.wz(y - 0.13)], [x, h, yd.wz(y + 0.13)], 0.045, 0.045, 0x3c3a38, true); } }
    g.shade(() => { g.strut(IRON, P(0.15, H, 4), P(M, H, 12), 0.7, 0.7, 0); g.strut(IRON, P(M, H, 12), P(M, H, 34), 0.7, 0.7, 0); g.strut(IRON, P(0.15, 1.2, 4), P(0.15, H, 4), 0.7, 0.7, 0); });
    // Giá đỡ: trụ trên tường lửng, đai ôm ống, chống xiên vào đá
    for (const y of [9, 15.5, 27, 32.4]) wallAt(yd, side, y, (f) => { f.box(IRON, -0.09, 1.2, -0.09, 0.09, H - 0.42, 0.09, 0x8a6a56, { skip: 'bt' }); f.box(IRON, -0.12, H - 0.5, -0.5, 0.12, H - 0.38, 0.68, 0x8a6a56); f.strut(IRON, [0, 3.0, 0], [0, H - 0.5, -1.4], 0.08, 0.08, 0x7a5e4c); f.strut(IRON, [0, H - 0.45, -0.4], [0, H - 0.45, -2.6], 0.12, 0.12, 0x8a6a56); f.block(CRETE, -0.22, 1.24, -0.16, 0.22, 1.5, 0.16, 0.04, 0x9c9e96); });
    // Van tay quay
    for (const y of [5.9, 26.6]) { const c = P(y < 9 ? 0.2 : M, H, y); g.block(PAINT, c[0] - 0.4, H - 0.46, c[2] - 0.32, c[0] + 0.4, H + 0.5, c[2] + 0.32, 0.1, 0x4c7471); g.pipe(IRON, [[c[0], H + 0.4, c[2]], [c[0], H + 0.95, c[2]]], 0.05, 7, 0x4a4644); ringTube(g, c[0], H + 0.95, c[2], 0.34, 0.035, 0xb03a2c); for (const a of [0, 1.05, 2.1]) g.strut(PAINT, [c[0] - Math.sin(a) * 0.34, H + 0.95, c[2] - Math.cos(a) * 0.34], [c[0] + Math.sin(a) * 0.34, H + 0.95, c[2] + Math.cos(a) * 0.34], 0.035, 0.035, 0xb03a2c); }
    wallAt(yd, side, 13.2, (f) => { board(f, 'bom', 0, 3.3, 0.12, 2.4); for (const m of [-0.9, 0.9]) f.strut(IRON, [m, 1.2, 0.06], [m, H - 0.3, 0.06], 0.06, 0.06, 0x7a5e4c); });
  }
}
/** Cột chống lò bằng gỗ trong lòng khe ải 4 (dưới mặt sàn). */
export function pitProps(yd: Yard) {
  for (const x of [6, 19]) for (let g = 0; g < 6; g++) for (const o of [0.9, 4.5, 8.1]) {
    const y = 8 + g * 15 + o, f = yd.big(y), z = yd.wz(y), a = yd.wx(x), b = yd.wx(x + 3), h = hash(g, o, x);
    for (const [u, r] of [[-1.15 - h * 0.3, 0.12], [-3.7 + h * 0.4, 0.13]] as const) f.pipe(WOOD, [[a - 0.05, u, z], [b + 0.05, u + (h - 0.5) * 0.3, z]], r, 7, [0x8a765e, 0x75644f, 0x9c876c][Math.floor(h * 3)]); for (const e of [a + 0.13, b - 0.13]) f.pipe(WOOD, [[e, -6.95, z - 0.16], [e, -0.35, z - 0.16]], 0.11, 7, h > 0.5 ? 0x7c6a55 : 0x8f7b62);
  }
}
/** Giếng Thiên Đồng: hai tầng hành lang ván có đèn áp vách, tay đỡ cắm vào đá. */
export function galleries(yd: Yard) {
  const n = 12, w = 43 / n, h = w / 2;
  for (const side of [-1, 1] as Side[]) for (const H of [8.6, 13.8]) for (let i = 0; i < n; i++) wallAt(yd, side, 4 + (i + 0.5) * w, (f, s) => {
    const z1 = H > 10 ? 0.3 : 0.75, C = 0x8a6852, D = 0x7d5f4d; f.shade(() => f.box(WOOD, -h, H - 0.12, -4.5, h, H - 0.08, z1 - 0.05, 0, { skip: 'bew' })); for (let k = 0; k < 4; k++) if (hash(i, k, H + side) > 0.06) f.box(WOOD, -h + 0.01, H - 0.06, z1 - 0.42 * (k + 1), h - 0.01, H, z1 - 0.42 * k - 0.03, [0x8d7c67, 0x76675a, 0x9c8a74][(i + k) % 3], { skip: 'ew' }); f.box(WOOD, -h, H - 0.06, -5, h, H - 0.01, z1 - 1.7, 0x6b5d50, { skip: 'new' });
    f.strut(IRON, [-h, H - 0.15, z1 + 0.02], [h, H - 0.15, z1 + 0.02], 0.1, 0.2, C); f.strut(IRON, [-h, H - 0.16, z1], [-h, H - 0.16, -5], 0.14, 0.16, D); f.strut(IRON, [-h, H - 0.2, z1 - 0.1], [-h, H - 2.4, -1.8], 0.12, 0.12, D); f.strut(IRON, [-h, H, z1 - 0.04], [-h, H + 1.05, z1 - 0.04], 0.06, 0.06, C); for (const u of [0.55, 1.05]) f.strut(IRON, [-h, H + u, z1 - 0.04], [h, H + u, z1 - 0.04], 0.045, 0.045, C);
    if (i % 2) { f.lathe('glow', -h, H + 1.12, z1 - 0.04, [[0, 0], [0.09, 0.04], [0.09, 0.18], [0, 0.22]], 7, LAMP); s.lathe(PAINT, -h, H + 1.32, z1 - 0.04, [[0.15, 0], [0.03, 0.1], [0, 0.11]], 8, 0x33474a); }
  });
}
/** Mặt trống đồng khổng lồ khảm vào vách sau giếng: tang trống vùi vào đá, ngồi trên bệ đá xanh sau tường, sao giữa, vành hoa văn nổi, chim bay. */
export function greatDrum(yd: Yard) {
  const y = 47.9, f = yd.base(y), R = 9.2, A = 0x8a8258, B = 0x6c6a4a, T = 0x5b6a54, N = 48, U = [0, 0], V = [1, 0], W = [0, 1], P = (t: number, r: number, z: number): V3 => [Math.sin(t) * r, Math.cos(t) * r, z];
  const Z = yd.wz(y); f.block(CRETE, -5.4, 1.9, Z - 4, 5.4, 3.5, Z + 0.17, 0.14, 0x8f978f, { ao: 0.8, rough: 0.06, seed: 3 }); for (const m of [-1, 1]) { f.block(CRETE, m * 6.5 - 1.2, 1.9, Z - 4, m * 6.5 + 1.2, 6.1, Z + 0.2, 0.16, 0x99a199, { ao: 0.75, rough: 0.07, seed: 8 + m }); f.block(CRETE, m * 8.6 - 0.95, 1.9, Z - 4, m * 8.6 + 0.95, 4.2, Z + 0.15, 0.16, 0x8c948d, { ao: 0.75, rough: 0.07, seed: 12 + m }); }
  f.shade(() => { f.box(CRETE, -7.6, 1.9, Z - 3.8, 7.6, 3.4, Z, 0); f.at(0, 11.4, Z - 0.3, 0, () => { for (let i = 0; i < 16; i++) f.tri('bronze', P(((i + 1) / 16) * 6.28319, R, 0), P((i / 16) * 6.28319, R, 0), [0, 0, 0], U, V, W, 0); }); });
  f.at(0, 11.4, Z, 0, () => {
    for (let i = 0; i < N; i++) { const a = (i / N) * 6.28319, b = ((i + 1) / N) * 6.28319, k = 0.85 + noise(i * 0.5, 3) * 0.3; f.tri('bronze', P(b, R, 0), P(a, R, 0), [0, 0, 0], U, V, W, i % 9 < 3 ? T : B, [k, k, 0.95]); f.quad('bronze', P(a, R, -5), P(a, R, 0.12), P(b, R, 0.12), P(b, R, -5), [U, W, [1, 1], V], B, [0.5, 1, 1, 0.5]); }
    for (const [r, w] of [[R - 0.18, 0.2], [7.6, 0.1], [7.2, 0.06], [5.9, 0.08], [4.0, 0.08], [3.6, 0.05], [2.7, 0.09]]) ringOf(f, 0, 0, 0, r, w, 48, A, 0.12);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28319, c: V3 = [0, 0, 0.2], tip = P(a, 2.35, 0.03); f.tri('bronze', c, P(a + 0.22, 0.85, 0.03), tip, U, V, W, A, [1.2, 0.9, 1.1]); f.tri('bronze', c, tip, P(a - 0.22, 0.85, 0.03), U, V, W, A, [1.2, 1.1, 0.7]); }
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.28319; f.strut('bronze', P(a, 7.85, 0.05), P(a, 8.75, 0.05), 0.12, 0.1, A); if (i % 2) f.strut('bronze', P(a, 2.9, 0.05), P(a, 3.45, 0.05), 0.09, 0.08, A); }
    // Chim bay ngược chiều kim đồng hồ quanh sao
    for (let i = 0; i < 10; i++) f.at(0, 0, 0.09, 0, () => { const Q = (...v: [number, number][]) => { const at = (p: [number, number]): V3 => [p[0], 4.95 + p[1], 0]; for (let k = 1; k + 1 < v.length; k++) f.tri('bronze', at(v[0]), at(v[k]), at(v[k + 1]), U, V, W, A, [1.1, 1.1, 1.1]); }; Q([-0.35, -0.12], [0.5, -0.1], [0.35, 0.14], [-0.35, 0.12]); Q([-1.3, 0.05], [-0.35, -0.1], [-0.35, 0.1]); Q([0.5, -0.1], [1.15, -0.16], [1.2, 0.12], [0.35, 0.14]); Q([-0.2, 0.1], [0.3, 0.12], [0.62, 0.62], [0.2, 0.52]); Q([-0.2, -0.1], [0.12, -0.55], [0.5, -0.62], [0.3, -0.1]); }, 0, (i / 10) * 6.28319);
  });
}
/** Thềm đá quanh miệng giếng: phiến xẻ cũ, mạch hở, chỉ dày vài phân. */
export function wellApron(yd: Yard) {
  const lay = (x0: number, y0: number, x1: number, y1: number, c: number, r: number) => { for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const h = hash(i, j, Math.floor(x0 * 3 + y0)); if (h < 0.05) continue; const a = x0 + ((x1 - x0) * i) / c + 0.02, b = x0 + ((x1 - x0) * (i + 1)) / c - 0.02, p = y0 + ((y1 - y0) * j) / r + 0.02, q = y0 + ((y1 - y0) * (j + 1)) / r - 0.02, t = 0.012 + h * 0.022; yd.base(p).box(CRETE, yd.wx(a), -0.01, yd.wz(q), yd.wx(b), t, yd.wz(p), [0x9da39a, 0x8c938b, 0xaaaea2, 0x838a84][Math.floor(h * 4)], { skip: 'b' }); } };
  lay(15, 21.9, 49, 24.6, 26, 2); lay(15, 24.6, 17.6, 47.8, 2, 18); lay(46.4, 24.6, 49, 47.8, 2, 18);
}
/** Góc nước chè của ca trực: chiếu trải sát tường đầu sân, ấm đất, chén, điếu cày; cao không quá 0,2 m vì không có hộp va chạm. */
export function teaCorner(yd: Yard, x: number, y: number) {
  const f = yd.big(y), s = yd.small(y); f.at(yd.wx(x), 0, yd.wz(y), 0, () => s.at(yd.wx(x), 0, yd.wz(y), 0, () => {
    for (let i = 0; i < 6; i++) f.box(WOOD, -0.84 + i * 0.28, 0, -0.3, -0.565 + i * 0.28, 0.018, 0.3, i % 2 ? 0xb09a68 : 0x9c8658, { skip: 'b' });
    s.box(WOOD, -0.42, 0.018, -0.16, 0.42, 0.045, 0.14, 0x6f5c48, { skip: 'b' }); s.lathe(PAINT, -0.24, 0.045, 0, [[0.07, 0], [0.095, 0.05], [0.085, 0.1], [0.02, 0.135]], 9, 0x7a4f3a); for (const [a, b] of [[0.0, 0.05], [0.12, -0.07], [0.22, 0.06], [0.33, -0.03]]) s.lathe(PAINT, a, 0.045, b, [[0.022, 0], [0.036, 0.045]], 7, 0xe2ddcc); s.pipe(WOOD, [[-0.3, 0.04, -0.23], [0.34, 0.04, -0.22]], 0.022, 6, 0x8a6f3e);
  }));
}
