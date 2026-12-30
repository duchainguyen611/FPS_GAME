import * as THREE from 'three';
import { hash, noise, type V3 } from '../../saPa/kit';
import { markUV, type Mark } from '../atlas';
import type { Forge } from '../forge';
import { floored } from '../ground';
import type { Piece } from '../layout';
import { localRect } from '../local';
import { BRICK, CRETE, GRIT, IRON, LUMP, MARK, PAINT, TIN, WOOD } from '../parts';
import type { Own as Item, Side } from '../props';
import { dressing, wallAt } from '../props';
import { smooth } from '../textures';
import type { Yard } from '../yard';

/** Đồ nghề dựng hình dùng chung cho bốn sân của khe đầu (san1, san2, san3, san13). Thớ gỗ luôn chạy dọc trục v của ảnh. */
export const HALF = Math.PI / 2, UV0 = [0, 0], RUSTY = 0x97705c;
export type Layer = typeof CRETE;
export const both = (draw: (m: number) => void) => { draw(-1); draw(1); };
/** Vết dán trên mặt +z: tâm (x, y), rộng `w`, cao `h`, đậm `k`. */
export const stain = (f: Forge, m: Mark, x: number, y: number, z: number, w: number, h: number, k: number) => f.sheet(MARK, [x, y, z], [w / 2, 0, 0], [0, h / 2, 0], markUV(m), 0xffffff, k);
/** Khối chỉ để đổ bóng. */
export const gloom = (f: Forge, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => f.shade(() => f.box(CRETE, x0, y0, z0, x1, y1, z1, 0, { skip: 'b' }));
/** Đầu bu lông / đinh tán vuông trên mặt +z. */
export const bolt = (f: Forge, x: number, y: number, z: number, r = 0.028, hex = 0x5b5048) => f.quad(IRON, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], [[0, 0], [r, 0], [r, r], [0, r]], hex, [0.7, 0.7, 1.3, 1.3]);
/** Dựng trong khung ở tâm khối `p`, mặt trước +z quay theo `yaw`; X, Z: nửa rộng, nửa sâu trong khung đó. */
export function stand(yd: Yard, p: Piece, yaw: number, draw: (f: Forge, s: Forge, X: number, Z: number, H: number) => void) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), turn = Math.abs(Math.sin(yaw)) > 0.5, x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
  f.at(x, 0, z, yaw, () => s.at(x, 0, z, yaw, () => draw(f, s, (turn ? p.d : p.w) / 2, (turn ? p.w : p.d) / 2, p.top)));
}
/** Bốn mặt đứng của khối: `draw` vẽ trong khung có mặt là z = 0, `h` nửa rộng mặt đó, `i`: 0 trước, 1 phải, 2 sau, 3 trái. */
export function sides(f: Forge, s: Forge, X: number, Z: number, draw: (h: number, i: number) => void) {
  for (let i = 0; i < 4; i++) { const a = i * HALF, d = i % 2 ? X : Z, x = Math.sin(a) * d, z = Math.cos(a) * d; f.at(x, 0, z, a, () => s.at(x, 0, z, a, () => draw(i % 2 ? Z : X, i))); }
}
/** Món đồ trên vách bên, nửa bề rộng `half` (khung wallAt: mặt trong tường ở z 0,15, đỉnh tường y 1,3). */
export const item = (half: number, draw: (f: Forge, s: Forge, q: number) => void): Item => ({ half, draw: (yd: Yard, side: Side, y: number, seed: number) => wallAt(yd, side, y, (f, s) => draw(f, s, seed)) });
/** Mặt phẳng đứng hướng +z, UV theo mét. */
export const face = (f: Forge, l: Layer, x0: number, y0: number, x1: number, y1: number, z: number, hex: number, k: number[] = [1, 1, 1, 1], u = 0) => f.quad(l, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [[x0 + u, y0], [x1 + u, y0], [x1 + u, y1], [x0 + u, y1]], hex, k);

/** Lớp vữa / vôi trát còn sót trên tường: dày thật, mép vỡ lởm chởm, chỗ rơi lộ gạch phía sau. `miss` 0…1: độ mất (u, v chạy 0…1 theo mặt). */
export function plaster(f: Forge, l: Layer, x0: number, x1: number, y0: number, y1: number, z: number, th: number, seed: number, hex: number, miss: (u: number, v: number) => number, cell = 0.26) {
  const n = Math.max(1, Math.round((x1 - x0) / cell)), m = Math.max(1, Math.round((y1 - y0) / cell)), dx = (x1 - x0) / n, dy = (y1 - y0) / m;
  const P = (i: number, j: number, d = 0): V3 => [x0 + dx * (i + (i > 0 && i < n ? (hash(i, j, seed) - 0.5) * 0.75 : 0)), y0 + dy * (j + (j > 0 && j < m ? (hash(i, j, seed + 1) - 0.5) * 0.75 : 0)), z - d];
  const on = (i: number, j: number) => i < 0 || j < 0 || i >= n || j >= m || noise(i * 0.42 + seed * 1.7, j * 0.42, seed) + (hash(i, j, seed + 5) - 0.5) * 0.12 > miss((i + 0.5) / n, (j + 0.5) / m), U = (p: V3) => [p[0], p[1]];
  const K = (i: number, j: number) => (0.86 + noise(i * 0.3 + seed, j * 0.24, seed + 3) * 0.24) * (0.82 + 0.18 * Math.min(1, j / 2));
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    if (!on(i, j)) continue; const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); f.quad(l, a, b, c, d, [U(a), U(b), U(c), U(d)], hex, [K(i, j), K(i + 1, j), K(i + 1, j + 1), K(i, j + 1)]);
    for (const [q, r, A, B, k] of [[i, j - 1, [i, j], [i + 1, j], 0.55], [i + 1, j, [i + 1, j], [i + 1, j + 1], 0.85], [i, j + 1, [i + 1, j + 1], [i, j + 1], 1.25], [i - 1, j, [i, j + 1], [i, j], 0.85]] as [number, number, [number, number], [number, number], number][]) if (!on(q, r)) { const e = P(...A), g = P(...B), u = P(...A, th), v = P(...B, th); f.quad(l, u, v, g, e, [[0, 0], [dx, 0], [dx, th], [0, th]], hex, [k * 0.8, k * 0.8, k, k]); }
  }
}
/** Mũ tường từng tấm vát cạnh, so le, sứt mẻ; vài tấm mất hẳn một góc. Từ x = 0 tới L. */
export function coping(f: Forge, l: Layer, L: number, y0: number, y1: number, z0: number, z1: number, seed: number, hex: number, size = 1.5, rough = 0.035) {
  const n = Math.max(1, Math.round(L / size)), w = L / n;
  for (let i = 0; i < n; i++) { const h = hash(i, seed, 1), bad = h < 0.16, e = bad ? w * (0.22 + h) : 0, d = (hash(i, seed, 2) - 0.5) * 0.024, c = [hex, dimmer(hex, 0.9), dimmer(hex, 1.08)][Math.floor(hash(i, seed, 3) * 3)]; f.block(l, i * w + 0.006, y0, z0, (i + 1) * w - 0.006 - e, y1 + d, z1, 0.03, c, { rough, seed: seed + i }); if (bad) f.block(l, (i + 1) * w - e, y0 - 0.02, z0 + 0.02, (i + 1) * w - 0.01, y0 + (y1 - y0) * 0.45, z1 - 0.04, 0.03, dimmer(hex, 0.8), { rough: 0.06, seed: seed + i + 50 }); }
}
/** Đổi độ sáng một mã màu. */
export const dimmer = (hex: number, k: number) => { const c = (n: number) => Math.min(255, Math.round(((hex >> n) & 255) * k)); return (c(16) << 16) | (c(8) << 8) | c(0); };
/** Tường gạch hướng +z từ x0 tới x1. */
export const bricks = (f: Forge, x0: number, y0: number, x1: number, y1: number, z: number, hex = 0xc6bab0, lo = 0.72, hi = 1, u = 0) => face(f, BRICK, x0, y0, x1, y1, z, hex, [lo, lo, hi, hi], u);
/** Trụ gạch vuông không đáy, có bệ và mũ. */
export function brickPier(f: Forge, x0: number, z0: number, x1: number, z1: number, H: number, seed: number, cap = 0xb9b3a4, base = 0.4) {
  f.block(CRETE, x0 - 0.05, 0, z0 - 0.05, x1 + 0.05, base, z1 + 0.05, 0.04, dimmer(cap, 0.85), { ao: 0.5, rough: 0.03, seed });
  f.box(BRICK, x0, base - 0.02, z0, x1, H, z1, 0xc6bab0, { skip: 'tb', ao: 0.75 });
  for (const y of [H * 0.52]) f.box(BRICK, x0 - 0.035, y, z0 - 0.035, x1 + 0.035, y + 0.19, z1 + 0.035, 0xb4a698, {}); f.box(BRICK, x0 - 0.04, H - 0.2, z0 - 0.04, x1 + 0.04, H, z1 + 0.04, 0xb8aa9c, { skip: 't' });
  f.block(CRETE, x0 - 0.1, H, z0 - 0.1, x1 + 0.1, H + 0.16, z1 + 0.1, 0.04, cap, { rough: 0.03, seed: seed + 3 });
}
/** Mái tôn sóng một mặt dốc: mép dưới ở z = 0, dốc lên về −z dài `len`, rộng từ −X tới X; khung gọi đã nghiêng sẵn. */
export function tinSlope(f: Forge, X: number, len: number, seed: number, hues: number[], under = 0x4c4640) {
  const n = Math.round((X * 2) / 0.32), w = (X * 2) / n, P = [[0, 0.04], [0.34, 0.04], [0.5, 0], [0.84, 0], [1, 0.04]];
  for (let i = 0; i < n; i++) { const x = -X + i * w, S = Math.floor(i / 4), hex = hues[Math.floor(hash(S, seed) * hues.length)], j = hash(S, seed, 2) * 0.05; for (let q = 0; q < 4; q++) { const [a, c] = P[q], [b, d] = P[q + 1], k = q === 2 ? 0.75 : q === 3 ? 1.08 : 1; f.quad(TIN, [x + a * w, c, j], [x + b * w, d, j], [x + b * w, d, -len], [x + a * w, c, -len], [[x + a * w, S * 0.4], [x + b * w, S * 0.4], [x + b * w, S * 0.4 + len], [x + a * w, S * 0.4 + len]], hex, [k * 0.8, k * 0.8, k, k]); } }
  f.quad(TIN, [X, -0.01, 0], [-X, -0.01, 0], [-X, -0.01, -len], [X, -0.01, -len], [[0, 0], [8, 0], [8, 3], [0, 3]], under, [0.5, 0.5, 0.5, 0.5]);
}
/** Gỗ tròn (thân cây) từ a tới b, hai đầu thấy vòng năm; hơi thon và méo. */
export function pole(f: Forge, a: V3, b: V3, r: number, hex: number, seg = 8, ends = true) {
  f.pipe(WOOD, [a, b], r, seg, hex); if (!ends) return; const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d], up = Math.abs(n[1]) > 0.9, u = up ? [1, 0, 0] : [0, 1, 0], t = u[0] * n[0] + u[1] * n[1], U = [u[0] - n[0] * t, u[1] - n[1] * t, u[2] - n[2] * t], l = Math.hypot(U[0], U[1], U[2]), A = U.map((v) => v / l), B = [n[1] * A[2] - n[2] * A[1], n[2] * A[0] - n[0] * A[2], n[0] * A[1] - n[1] * A[0]];
  for (const [o, m] of [[a, -1], [b, 1]] as [V3, number][]) for (let s = 0; s < seg; s++) { const P = (q: number): V3 => { const w = (q / seg) * 6.28319 * m; return [0, 1, 2].map((e) => o[e] + (A[e] * Math.cos(w) + B[e] * Math.sin(w)) * r) as V3; }; f.tri(WOOD, o, P(s), P(s + 1), [0, 0], [0.05, 0.02], [0.05, 0.05], 0xc9b192, [0.75, 1, 1]); }
}
/** Bánh goòng: vành, gờ, moay ơ; trục theo +z, mặt ngoài ở z. */
export function wheel(f: Forge, x: number, y: number, z: number, r: number, hex = 0x6d625b, seg = 14) {
  f.drum(IRON, [x, y, z - 0.09], [x, y, z - 0.055], r * 1.14, seg, dimmer(hex, 0.8)); f.drum(IRON, [x, y, z - 0.06], [x, y, z], r, seg, hex); f.drum(IRON, [x, y, z - 0.01], [x, y, z + 0.05], r * 0.3, 8, 0x3f3a37);
  for (let i = 0; i < 5; i++) { const a = i * 1.2566 + 0.3; f.strut(IRON, [x + Math.sin(a) * r * 0.26, y + Math.cos(a) * r * 0.26, z + 0.006], [x + Math.sin(a) * r * 0.86, y + Math.cos(a) * r * 0.86, z + 0.006], r * 0.16, 0.03, dimmer(hex, 1.16)); }
}
/** Thanh ray thật (đế, thân, nấm) từ a tới b; `up`: hướng nấm. */
export function rail(f: Forge, a: V3, b: V3, up: V3, hex = 0x8c6e50, k = 1) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]), n = d.map((v) => v / L), s = [n[1] * up[2] - n[2] * up[1], n[2] * up[0] - n[0] * up[2], n[0] * up[1] - n[1] * up[0]];
  const P: [number, number][] = [[-0.065, 0], [-0.065, 0.016], [-0.012, 0.03], [-0.012, 0.085], [-0.035, 0.095], [-0.035, 0.13], [0.035, 0.13], [0.035, 0.095], [0.012, 0.085], [0.012, 0.03], [0.065, 0.016], [0.065, 0]], at = (o: V3, q: number[]): V3 => [0, 1, 2].map((e) => o[e] + (s[e] * q[0] + up[e] * q[1]) * k) as V3;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], w = Math.hypot(q[0] - p[0], q[1] - p[1]); f.quad(IRON, at(a, p), at(a, q), at(b, q), at(b, p), [[0, 0], [w, 0], [w, L], [0, L]], i === 5 ? 0xb4a890 : hex); }
  for (const [o, m] of [[a, 1], [b, -1]] as [V3, number][]) for (const q of [[0, 1, 10, 11], [2, 3, 8, 9], [4, 5, 6, 7]]) { const c = (m > 0 ? q.slice().reverse() : q).map((i) => at(o, P[i])); f.quad(IRON, c[0], c[1], c[2], c[3], [[0, 0], [0.1, 0], [0.1, 0.05], [0, 0.05]], dimmer(hex, 0.9)); }
}
/** Mặt bích ống trục từ a tới b với vòng bu lông. */
export function flange(f: Forge, a: V3, b: V3, r: number, hex: number, seg = 14) { f.drum(PAINT, a, b, r, seg, hex); }
/** Tay quay van: vành ống, nan hoa; tâm (x, y, z), trục theo +z. */
export function handwheel(f: Forge, x: number, y: number, z: number, R: number, hex: number) {
  const n = 14; f.pipe(PAINT, Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * 6.28319; return [x + Math.sin(a) * R, y + Math.cos(a) * R, z]; }), R * 0.09, 5, hex); for (let i = 0; i < 3; i++) { const a = i * 1.0472, c = Math.sin(a) * R, d = Math.cos(a) * R; f.strut(PAINT, [x - c, y - d, z], [x + c, y + d, z], R * 0.1, R * 0.08, hex); } f.drum(PAINT, [x, y, z - R * 0.3], [x, y, z + R * 0.12], R * 0.18, 8, 0x3f4448);
}
/** Thùng goòng (đáy hẹp, miệng loe) không gầm, gốc ở tâm đáy, dài theo x; mở miệng thấy lòng trong. */
export function tubBody(f: Forge, l0: number, l1: number, b0: number, b1: number, h: number, hex: number) {
  const UV = [[0, 0], [l0 * 2, 0], [l1 * 2, h], [0, h]], In = 0x4c4038;
  for (const m of [-1, 1]) {
    const S: V3[] = [[-l0 * m, 0, m * b0], [l0 * m, 0, m * b0], [l1 * m, h, m * b1], [-l1 * m, h, m * b1]], E: V3[] = [[m * l0, 0, m * b0], [m * l0, 0, -m * b0], [m * l1, h, -m * b1], [m * l1, h, m * b1]];
    for (const Q of [S, E]) { f.quad(IRON, Q[0], Q[1], Q[2], Q[3], UV, hex, [0.7, 0.7, 1, 1]); const t = Q.map((p): V3 => [p[0] * 0.965, p[1] + 0.02, p[2] * 0.95]); f.quad(IRON, t[1], t[0], t[3], t[2], UV, In, [0.45, 0.45, 0.85, 0.85]); }
    f.strut(IRON, [-l1 - 0.03, h, m * b1], [l1 + 0.03, h, m * b1], 0.08, 0.07, 0x84685a, true); f.strut(IRON, [m * l1, h, -b1], [m * l1, h, b1], 0.08, 0.07, 0x84685a);
    for (const u of [-0.66, 0, 0.66]) f.strut(IRON, [u * l0, 0.02, m * (b0 + 0.015)], [u * l1, h, m * (b1 + 0.02)], 0.06, 0.05, 0x7a6052); f.strut(IRON, [-l0 - (l1 - l0) * 0.5, h * 0.5, m * ((b0 + b1) / 2 + 0.012)], [l0 + (l1 - l0) * 0.5, h * 0.5, m * ((b0 + b1) / 2 + 0.012)], 0.05, 0.03, 0x7a6052);
  }
  f.quad(IRON, [-l0, 0, -b0], [l0, 0, -b0], [l0, 0, b0], [-l0, 0, b0], [[0, 0], [2, 0], [2, 1], [0, 1]], dimmer(hex, 0.7)); f.quad(IRON, [-l0, 0.02, b0], [l0, 0.02, b0], [l0, 0.02, -b0], [-l0, 0.02, -b0], [[0, 0], [2, 0], [2, 1], [0, 1]], In, [0.5, 0.5, 0.5, 0.5]);
}
/** Gầm goòng: hai dầm, xà ngang, bốn bánh, móc nối; mặt trên ở y = 0, dài theo x. */
export function tubFrame(f: Forge, l: number, b: number, r = 0.22) {
  for (const m of [-1, 1]) { f.box(IRON, -l, -0.14, m * b * 0.62 - 0.05, l, 0, m * b * 0.62 + 0.05, 0x5c4c44); f.strut(IRON, [m * l * 0.94, -0.07, -b * 0.62], [m * l * 0.94, -0.07, b * 0.62], 0.1, 0.12, 0x5c4c44); f.strut(IRON, [m * l, -0.08, 0], [m * (l + 0.24), -0.09, 0], 0.09, 0.07, 0x4c4442, true); for (const u of [-l * 0.55, l * 0.55]) { f.at(u, -0.2, m * b * 0.78, m > 0 ? 0 : Math.PI, () => wheel(f, 0, 0, 0.05, r)); if (m > 0) f.pipe(IRON, [[u, -0.2, -b * 0.8], [u, -0.2, b * 0.8]], 0.035, 6, 0x4c4442); } }
}
/** Than / đá vụn rải thành vệt trên mặt đất phẳng. */
export function spill(f: Forge, x: number, y: number, z: number, rx: number, rz: number, n: number, seed: number, r = 0.07, hexes = [0x1f2024, 0x2b2d31, 0x17181b]) {
  for (let i = 0; i < n; i++) { const a = hash(i, seed) * 6.283, d = Math.sqrt(hash(i, seed, 1)), q = r * (0.45 + hash(i, seed, 2) ** 2 * 1.3); f.lump(LUMP, x + Math.sin(a) * rx * d, y + q * 0.3, z + Math.cos(a) * rz * d, q, q * 0.75, q, seed + i * 3, hexes[i % hexes.length]); }
}
/** Tứ giác nằm trên đất, tự lật cho mặt luôn ngửa lên. */
export function lay(f: Forge, l: Layer | 'iron' | 'bronze', q: V3[], u: number[][], hex: number, k: number[] = [1, 1, 1, 1]) {
  const up = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) > 0, o = up ? [0, 1, 2, 3] : [3, 2, 1, 0]; f.quad(l, q[o[0]], q[o[1]], q[o[2]], q[o[3]], o.map((i) => u[i]), hex, o.map((i) => k[i]));
}
/**
 * Đường ray chạy qua các điểm (toạ độ sân): nền đá dăm, tà vẹt gỗ nứt, tấm đế bắt đinh, hai thanh ray đủ đế, thân, nấm cao 8 cm. Chỉ là hình, không có va chạm.
 * `bed`: màu đá dăm (null: không rải), `gauge`: nửa khổ ray.
 */
export function track(yd: Yard, pts: [number, number][], closed: boolean, seed: number, bed: number | null = 0x5d5348, gauge = 1, tie = 0x8c745e) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y)), closed), L = curve.getLength(), n = Math.round(L / 0.76), at = curve.getSpacedPoints(n), N = closed ? n : n + 1;
  const dir = (i: number) => { const a = at[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = at[closed ? (i + 1) % n : Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; }, P = (i: number, o: number, y: number): V3 => { const p = at[closed ? i % n : i], d = dir(closed ? i % n : i); return [yd.wx(p.x - d[1] * o), y, yd.wz(p.z + d[0] * o)]; };
  if (bed !== null) {   // đá dăm loang mép
    const c = new THREE.Color(bed), q = 0.7, W = gauge + 1, M = Math.max(...pts.map((p) => p[0])), a = (X: number, Y: number) => { let d = 99; for (const p of at) d = Math.min(d, Math.hypot(p.x - X, p.z - Y)); const g = 0.9 + noise(X * 1.3, Y * 1.3, seed) * 0.3; return [c.r * g, c.g * g, c.b * g, smooth(W + 0.55, W - 0.35, d + (noise(X * 0.9, Y * 0.9, seed + 3) - 0.5) * 0.7) * 0.85]; };
    const x0 = Math.max(0.35, Math.min(...pts.map((p) => p[0])) - W - 0.7), x1 = Math.min(yd.W - 0.35, M + W + 0.7), y0 = Math.max(0.3, Math.min(...pts.map((p) => p[1])) - W - 0.7), y1 = Math.min(yd.D - 0.3, Math.max(...pts.map((p) => p[1])) + W + 0.7), I = Math.ceil((x1 - x0) / q), J = Math.ceil((y1 - y0) / q), qx = (x1 - x0) / I, qy = (y1 - y0) / J, G = Array.from({ length: J + 1 }, (_, j) => Array.from({ length: I + 1 }, (_v, i) => a(x0 + i * qx, y0 + j * qy)));
    for (let j = 0; j < J; j++) for (let i = 0; i < I; i++) { const p = [G[j + 1][i], G[j + 1][i + 1], G[j][i + 1], G[j][i]]; if (p.every((e) => e[3] < 0.03) || !floored(yd, x0 + (i + 0.5) * qx, y0 + (j + 0.5) * qy)) continue; yd.big(y0 + j * qy).cell(GRIT, yd.wx(x0 + i * qx), yd.wz(y0 + (j + 1) * qy), yd.wx(x0 + (i + 1) * qx), yd.wz(y0 + j * qy), seed > 32 ? 0.0065 : 0.003, p, (i + j) % 2 === 0); }
  }
  for (let i = 0; i < N; i++) {
    const p = at[i], [dx, dz] = dir(i), h = hash(i, seed), g = hash(i, seed, 1); if (yd.toSolid(p.x, p.z) < 0.2) continue; const f = yd.big(p.z), s = yd.small(p.z), a = Math.atan2(dx, -dz) + (h - 0.5) * 0.07, o = (g - 0.5) * 0.12, w = 0.11 + hash(i, seed, 2) * 0.025, H = 0.012 + h * 0.006;
    f.at(yd.wx(p.x), 0, yd.wz(p.z), a, () => { f.box(WOOD, -gauge - 0.42 + o, -0.02, -w, gauge + 0.42 + o, H, w, dimmer(tie, 0.72 + g * 0.5), { rot: true, skip: 'b' }); });
    s.at(yd.wx(p.x), 0, yd.wz(p.z), Math.atan2(dx, -dz), () => { for (const m of [-1, 1]) { s.box(IRON, m * gauge - 0.13, 0, -0.075, m * gauge + 0.13, 0.0235, 0.075, 0x7a6456, { skip: 'b' }); for (const e of [-1, 1]) { const x = m * gauge + e * 0.1, z = e * 0.035, r = 0.02; lay(s, IRON, [[x - r, 0.034, z + r], [x + r, 0.034, z + r], [x + r, 0.034, z - r], [x - r, 0.034, z - r]], [[0, 0], [r, 0], [r, r], [0, r]], 0x4a3c34); } } });
  }
  for (const m of [-1, 1]) for (let i = 0; i < n; i++) railSpan(yd.big(at[i].z), (e, o, h) => P(i + e, m * (gauge + o), h), 0.76);
}
/** Mặt cắt ray (lệch tim, cao) từ mép ngoài vào mép trong: đế, thân, má nấm gỉ, mặt nấm mòn sáng. Đỉnh 8 cm: đúng chỗ vành bánh toa goòng (mineProps.ts `wagon`) tựa lên. */
export const RAIL: readonly (readonly [number, number, number, number, number, Layer | 'iron'])[] = [[-0.08, 0.004, -0.018, 0.034, 0x7d6250, IRON], [-0.018, 0.034, -0.018, 0.056, 0x5a463a, IRON], [-0.018, 0.056, -0.043, 0.062, 0x4c3b31, IRON], [-0.043, 0.062, -0.043, 0.074, 0x9a8272, IRON], [-0.043, 0.074, -0.03, 0.08, 0xa89a8c, IRON], [-0.03, 0.08, 0.03, 0.08, 0xb9b5ad, 'iron'], [0.03, 0.08, 0.043, 0.074, 0xa89a8c, IRON], [0.043, 0.074, 0.043, 0.062, 0x9a8272, IRON], [0.043, 0.062, 0.018, 0.056, 0x4c3b31, IRON], [0.018, 0.056, 0.018, 0.034, 0x5a463a, IRON], [0.018, 0.034, 0.08, 0.004, 0x7d6250, IRON]];
/** Một khúc ray theo mặt cắt RAIL giữa hai đầu; `P(đầu, lệch tim, cao)`, đầu 0 hoặc 1; `len`: dài khúc. Mặt luôn quay ra ngoài thân ray. */
export function railSpan(f: Forge, P: (e: number, o: number, h: number) => V3, len: number, squash = 1) {
  const a = P(0, 0, 0), b = P(1, 0, 0), r = P(0, 1, 0), flip = (b[0] - a[0]) * (r[2] - a[2]) - (b[2] - a[2]) * (r[0] - a[0]) < 0;
  for (const [o0, h0, o1, h1, hex, l] of RAIL) { const w = Math.hypot(o1 - o0, h1 - h0), q: V3[] = [P(0, o0, h0 * squash), P(1, o0, h0 * squash), P(1, o1, h1 * squash), P(0, o1, h1 * squash)], u = [[0, 0], [0, len], [w, len], [w, 0]], i = flip ? [0, 1, 2, 3] : [3, 2, 1, 0]; f.quad(l, q[i[0]], q[i[1]], q[i[2]], q[i[3]], i.map((n) => u[n]), hex); }
}
/** Mặt đá hộc xếp trên mặt +z: từng viên méo riêng, phồng ra khác nhau, khe sâu tối. `size`: cỡ viên, `bulge`: độ phồng. */
export function rubble(f: Forge, l: Layer, x0: number, x1: number, y0: number, y1: number, z: number, size: number, seed: number, hexes: number[], bulge = 0.07) {
  const R = Math.max(1, Math.round((y1 - y0) / (size * 0.8))), h = (y1 - y0) / R, Y = (j: number, x: number) => y0 + j * h + (j > 0 && j < R ? (noise(x * 2.1, j * 3.1, seed) - 0.5) * h * 0.6 : 0), g = 0.01;
  for (let j = 0; j < R; j++) for (let x = x0, i = 0; x < x1 - 0.01; i++) {
    let w = size * (0.62 + hash(i, j, seed) * 0.85); if (!i && j % 2) w *= 0.55; let e = x + w; if (x1 - e < size * 0.4) e = x1; const a = x + g, b = e - g, t0 = x > x0 ? (hash(i, j, seed + 1) - 0.5) * 0.07 : 0, t1 = e < x1 ? (hash(i + 1, j, seed + 1) - 0.5) * 0.07 : 0; x = e;
    const Q = [[a + t0, Y(j, a) + g], [b + t1, Y(j, b) + g], [b - t1, Y(j + 1, b) - g], [a - t0, Y(j + 1, a) - g]], skip = Math.floor(hash(i, j, seed + 2) * 4), two = hash(i, j, seed + 12) < 0.55 ? (skip + 2) % 4 : -1, P: number[][] = [];
    for (let k = 0; k < 4; k++) { const p = Q[k], q = Q[(k + 3) % 4], r = Q[(k + 1) % 4], c = k === skip || k === two ? 0 : 0.22 + hash(i, j, seed + 3 + k) * 0.14; if (!c) P.push(p); else P.push([p[0] + (q[0] - p[0]) * c, p[1] + (q[1] - p[1]) * c], [p[0] + (r[0] - p[0]) * c, p[1] + (r[1] - p[1]) * c]); }
    const n = P.length, cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n, up = bulge * (0.45 + hash(i, j, seed + 8) * 0.55), hex = dimmer(hexes[Math.floor(hash(i, j, seed + 9) * hexes.length)], 0.86 + hash(i, j, seed + 10) * 0.28), ox = hash(i, j, seed + 11) * 3, U = (p: V3) => [p[0] + ox, p[1] + ox], I = P.map((p, k): V3 => [cx + (p[0] - cx) * 0.66, cy + (p[1] - cy) * 0.66, z + up * (0.72 + hash(k, i, j + seed) * 0.3)]), O = P.map((p): V3 => [p[0], p[1], z - 0.03]);
    for (let k = 0; k < n; k++) { const m = (k + 1) % n, A = O[k], B = O[m], lo = (v: V3) => 0.42 + 0.3 * Math.max(0, (v[1] - cy) / h + 0.5); f.quad(l, A, B, I[m], I[k], [U(A), U(B), U(I[m]), U(I[k])], hex, [lo(A), lo(B), 0.98, 0.98]); if (k && m) f.tri(l, I[0], I[k], I[m], U(I[0]), U(I[k]), U(I[m]), hex, [1.06, 1, 1]); }
  }
}
/** Lưới thép ô vuông căng trên mặt +z. */
export function netting(f: Forge, x0: number, y0: number, x1: number, y1: number, z: number, step: number, hex: number, t = 0.007) {
  const n = Math.round((x1 - x0) / step), m = Math.round((y1 - y0) / step); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; face(f, IRON, x - t, y0, x + t, y1, z, hex, [0.75, 0.75, 1.1, 1.1]); } for (let j = 1; j < m; j++) { const y = y0 + ((y1 - y0) * j) / m; face(f, IRON, x0, y - t, x1, y + t, z + 0.004, hex, [1.1, 1.1, 1.1, 1.1]); }
}
/** Chỉ dựng cầu băng tải bắc ngang (`over`: [y, cao trái, cao phải]) và giàn goòng dọc vách (`trestles`: [bên, y, dài]) của props.ts, không kèm đồ dọc tường dùng chung. */
export function frames(yd: Yard, o: { trestles?: [Side, number, number][]; over?: [number, number, number][] }) { dressing(yd, { lamps: [], signs: [], low: false, ...o }).next(); }
/** Sân nhìn qua danh sách khoảng đã có giàn, cầu ([bên, y, nửa dài]): đồ rải dọc vách và cột đèn tránh các khoảng đó, đá lèn sau tường (hỏi `clear` với lề 2,7 m) thì vẫn liền. */
export const reserve = (yd: Yard, spans: [Side, number, number][]): Yard => Object.create(yd, { clear: { value: (side: number, y: number, pad = 2.8) => yd.clear(side, y, pad) && (pad < 2.75 || spans.every(([s, c, h]) => s !== side || Math.abs(c - y) >= h + pad - 2.8)) } });
