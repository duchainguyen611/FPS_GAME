import { hash, type Layer, type V3 } from '../../saPa/kit';
import { markUV, type Mark } from '../atlas';
import { tone, type Forge } from '../forge';
import type { Piece } from '../layout';
import { localRect } from '../local';
import { CRETE, MARK, WOOD } from '../parts';
import { n3, sm } from '../terrain';
import type { Yard } from '../yard';

/**
 * Đồ nghề nặn hình của khe 1 (sân 6 đến 9): đá mòn cạnh có rêu, tường đá xếp khan, rễ cây, thân trúc, lá, ngói ống.
 * Khác bộ khối hộp của relics.ts ở chỗ mỗi đỉnh có màu và pháp tuyến riêng, nên cạnh tròn, rêu loang và chân sẫm liền mạch.
 */
export type RGB = [number, number, number];
export const HALF = Math.PI / 2, TAU = Math.PI * 2;
export const rgb = (hex: number): RGB => { const c = tone(hex); return [c.r, c.g, c.b]; };
export const lerp = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const norm = (x: number, y: number, z: number): V3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** Tam giác có pháp tuyến và màu riêng từng đỉnh (Forge chỉ nhận một màu cho cả mặt nên ghi thẳng vào bộ gom). */
export function tri3(f: Forge, l: Layer, a: Vtx, b: Vtx, c: Vtx) { const s = f['grab'](l); for (const v of [a, b, c]) f['vert'](s, v.p, v.n[0], v.n[1], v.n[2], v.u, v.v, v.c[0], v.c[1], v.c[2], 1); }
export interface Vtx { p: V3; n: V3; u: number; v: number; c: RGB }
/** Lưới (nu × nv ô) từ hàm đỉnh; mặt trước nhìn theo hướng u × v. */
export function grid(f: Forge, l: Layer, nu: number, nv: number, at: (i: number, j: number) => Vtx) {
  let prev = Array.from({ length: nu + 1 }, (_, i) => at(i, 0));
  for (let j = 1; j <= nv; j++) { const row = Array.from({ length: nu + 1 }, (_, i) => at(i, j)); for (let i = 0; i < nu; i++) { const a = prev[i], b = prev[i + 1], c = row[i + 1], d = row[i]; if ((i + j) % 2) { tri3(f, l, a, b, c); tri3(f, l, a, c, d); } else { tri3(f, l, a, b, d); tri3(f, l, b, c, d); } } prev = row; }
}

/** Khung ở tâm khối, mặt trước +z quay theo `yaw`; X, Z nửa rộng, nửa sâu trong khung đó. */
export function stand(yd: Yard, p: Piece, yaw: number, draw: (f: Forge, s: Forge, X: number, Z: number, H: number) => void) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), turn = Math.abs(Math.sin(yaw)) > 0.5, x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
  f.at(x, 0, z, yaw, () => s.at(x, 0, z, yaw, () => draw(f, s, (turn ? p.d : p.w) / 2, (turn ? p.w : p.d) / 2, p.top)));
}
/** Quay mặt trước về trục giữa sân. */
export const inward = (yd: Yard, p: Piece) => (p.x < yd.W / 2 ? HALF : -HALF);
/** Bốn mặt đứng của khối: khung có mặt là z = 0, `h` nửa rộng mặt đó, `i`: 0 trước, 1 phải, 2 sau, 3 trái. */
export function sides(f: Forge, s: Forge, X: number, Z: number, draw: (h: number, i: number) => void) {
  for (let i = 0; i < 4; i++) { const a = i * HALF, d = i % 2 ? X : Z, x = Math.sin(a) * d, z = Math.cos(a) * d; f.at(x, 0, z, a, () => s.at(x, 0, z, a, () => draw(i % 2 ? Z : X, i))); }
}
/** Vết loang (rêu, nước, nứt, khói…) dán trên mặt +z. */
export const stain = (f: Forge, m: Mark, x: number, y: number, z: number, w: number, h: number, k: number, hex = 0xffffff) => f.sheet(MARK, [x, y, z], [w / 2, 0, 0], [0, h / 2, 0], markUV(m), hex, k);
export const gloom = (f: Forge, X: number, Z: number, H: number, pad = 0.14) => f.shade(() => f.box(CRETE, -X + pad, 0, -Z + pad, X - pad, H - 0.08, Z - pad, 0, { skip: 'b' }));

const MOSS = rgb(0x84983f), LICHEN = rgb(0xc2c4a0);
export interface RockOpt { seed: number; hex: number; /** Cỡ ô lưới (m). */ cell?: number; /** Bán kính mòn cạnh. */ r?: number; /** Lõm sâu nhất vào trong (m). */ amp?: number; freq?: number; /** Độ sáng ở chân. */ ao?: number; /** Rêu: 0 … 1. */ moss?: number; /** Mặt khỏi dựng: t b n s e w (n: −z, s: +z). Mặc định bỏ đáy. */ skip?: string; /** Màu rêu. */ green?: RGB; /** Cao độ chân thật (tính vệt sẫm chân) khi khối kê trên cao. */ foot?: number }
/**
 * Khối đá mòn: hộp bo cạnh, mặt lồi lõm theo nhiễu ba chiều, chỉ lõm vào trong nên không bao giờ thò khỏi hộp.
 * Cạnh nối liền pháp tuyến; rêu bám mặt ngửa và chỗ lõm, chân sẫm. Trả về độ sâu z của mặt +z tại (x, y), để đặt nét khắc nằm đúng trên đá.
 */
export function rock(f: Forge, l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, o: RockOpt) {
  const lo = [x0, y0, z0], hi = [x1, y1, z1], size = hi.map((v, i) => v - lo[i]), R = Math.min(o.r ?? 0.09, Math.min(...size) * 0.42), amp = o.amp ?? 0.05, q = o.freq ?? 1.5, sx = hash(o.seed, 1) * 40, sy = hash(o.seed, 2) * 40, base = rgb(o.hex), ao = o.ao ?? 1, moss = o.moss ?? 0, green = o.green ?? MOSS, skip = o.skip ?? 'b', cell = o.cell ?? 0.45, foot = o.foot ?? y0;
  const N = (x: number, y: number, z: number) => { const a = n3(x * q + sx, y * q + sy, z * q, 301), b = n3(x * q * 2.7 + sy, y * q * 2.7, z * q * 2.7 + sx, 302); return a * a * 1.15 + b * 0.35; };
  const steps = (len: number) => { const n = Math.max(1, Math.round((len - R * 2) / cell)), t = [0, R]; for (let i = 1; i <= n; i++) t.push(R + ((len - R * 2) * i) / n); t.push(len); return t; };
  for (const [face, ax, u, v, m] of [['s', 2, 0, 1, 1], ['n', 2, 0, 1, -1], ['e', 0, 2, 1, 1], ['w', 0, 2, 1, -1], ['t', 1, 0, 2, 1], ['b', 1, 0, 2, -1]] as [string, number, number, number, number][]) {
    if (skip.includes(face)) continue;
    const U = steps(size[u]), W = steps(size[v]), flip = (ax === 2 ? 1 : -1) * m < 0;
    grid(f, l, U.length - 1, W.length - 1, (i, j) => {
      const p = [0, 0, 0]; p[ax] = m > 0 ? hi[ax] : lo[ax]; p[u] = lo[u] + U[flip ? U.length - 1 - i : i]; p[v] = lo[v] + W[j];
      const c = p.map((w, k) => Math.min(hi[k] - R, Math.max(lo[k] + R, w))), n = norm(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
      if (y0 <= foot && ax !== 1 && p[1] === lo[1]) { c[1] = lo[1]; [n[0], n[1], n[2]] = norm(p[0] - c[0], 0, p[2] - c[2]); }   // chân ngồi trên đất: không bo mép dưới
      const e = 0.12, h = N(c[0], c[1], c[2]), g = [N(c[0] + e, c[1], c[2]) - h, N(c[0], c[1] + e, c[2]) - h, N(c[0], c[1], c[2] + e) - h].map((w) => (w / e) * amp * 1.7), dot = g[0] * n[0] + g[1] * n[1] + g[2] * n[2], d = amp * clamp(h);
      const nn = norm(n[0] + g[0] - n[0] * dot, n[1] + g[1] - n[1] * dot, n[2] + g[2] - n[2] * dot), P: V3 = [c[0] + n[0] * (R - d), c[1] + n[1] * (R - d), c[2] + n[2] * (R - d)];
      const rise = sm(0, 0.7, P[1] - foot), spot = n3(P[0] * 1.9 + sy, P[1] * 1.9, P[2] * 1.9 + sx, 303), k = (ao + (1 - ao) * rise) * (0.82 + n3(P[0] * 3.1, P[1] * 3.1 + sx, P[2] * 3.1, 304) * 0.42) * (1 - clamp(h) * 0.28) * (0.94 + 0.12 * Math.max(0, nn[1]));
      const mo = moss * clamp((Math.max(0, nn[1]) * 0.85 + (1 - rise) * 0.6 + clamp(h) * 0.35 + 0.1) * sm(0.34, 0.6, spot + moss * 0.16)), li = moss * 0.5 * sm(0.66, 0.8, n3(P[0] * 2.6, P[1] * 2.6, P[2] * 2.6 + sx, 305)) * (1 - mo);
      return { p: P, n: nn, u: (ax === 0 ? P[2] : P[0]) + sx * 0.31, v: (ax === 1 ? P[2] : P[1]) + sy * 0.17, c: mul(lerp(lerp(base, green, mo), LICHEN, li), k) };
    });
  }
  return (x: number, y: number) => z1 - amp * clamp(N(x, y, z1 - R));
}
/** Rãnh khắc / vết cào chạy theo các điểm (x, y) trên mặt có độ sâu `z(x, y)`: hai mép vát, lòng sẫm, thon hai đầu. */
export function groove(f: Forge, l: Layer, pts: [number, number][], w: number, z: (x: number, y: number) => number, hex: number, lift = 0.004) {
  const n = pts.length - 1, col = rgb(hex), rows = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1, e = w * Math.sin(Math.PI * Math.min(0.97, Math.max(0.03, i / n))) ** 0.6, nx = -dy / q, ny = dx / q; return [-1, -0.35, 0.35, 1].map((k, j): Vtx => { const x = p[0] + nx * e * k, y = p[1] + ny * e * k; return { p: [x, y, z(x, y) + lift], n: norm(-nx * [-0.2, -1.3, 1.3, 0.2][j], -ny * [-0.2, -1.3, 1.3, 0.2][j], 1), u: x, v: y, c: mul(col, [1.25, 0.3, 0.26, 1.1][j]) }; }); });
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const a = rows[i][k], b = rows[i + 1][k], c = rows[i + 1][k + 1], d = rows[i][k + 1]; tri3(f, l, a, b, c); tri3(f, l, a, c, d); }
}
/** Dây thừng theo các điểm: một ống, thớ chạy chéo quanh thân nên nhìn như sợi xoắn. */
export function rope(f: Forge, pts: V3[], r: number, hex: number, seg = 5) { limb(f, WOOD, pts, r * 1.15, r * 1.15, seg, hex, { smooth: 1, seed: Math.round(r * 1000), skew: 1.7 }); }
/** Gờ chỉ chạy quanh một khối chữ nhật nửa cạnh (X, Z): dãy [thụt vào, cao độ] từ dưới lên. */
export function mold(f: Forge, l: Layer, X: number, Z: number, prof: [number, number][], hex: number, o: { ao?: number; cap?: boolean } = {}) {
  let run = 0; const y0 = prof[0][1], y1 = prof[prof.length - 1][1];
  for (let i = 0; i + 1 < prof.length; i++) { const [a, b] = prof[i], [c, d] = prof[i + 1], len = Math.hypot(c - a, d - b), k = (y: number) => (o.ao ?? 1) + (1 - (o.ao ?? 1)) * clamp((y - y0) / Math.max(0.3, y1 - y0)); for (let s = 0; s < 4; s++) { const h = s % 2 ? Z : X, e = s % 2 ? X : Z; f.at(0, 0, 0, s * HALF, () => f.quad(l, [-h + a, b, e - a], [h - a, b, e - a], [h - c, d, e - c], [-h + c, d, e - c], [[-h + a + s, run], [h - a + s, run], [h - c + s, run + len], [-h + c + s, run + len]], hex, [k(b), k(b), k(d), k(d)])); } run += len; }
  if (o.cap) { const t = prof[prof.length - 1][0]; f.quad(l, [-X + t, y1, Z - t], [X - t, y1, Z - t], [X - t, y1, -Z + t], [-X + t, y1, -Z + t], [[-X, Z], [X, Z], [X, -Z], [-X, -Z]], hex); }
}
/** Mặt chữ nhật (x ±h, y0 … y1) tại z = 0 khoét lỗ tròn bán kính R tâm (0, cy), kèm thành lỗ sâu `deep`. */
export function roundFace(f: Forge, l: Layer, h: number, y0: number, y1: number, R: number, cy: number, deep: number, hex: number, k: [number, number] = [0.8, 1], N = 32) {
  const K = (y: number) => k[0] + (k[1] - k[0]) * clamp((y - y0) / (y1 - y0)), O = (a: number): V3 => { const c = Math.cos(a), s = Math.sin(a), t = Math.min(c > 1e-6 ? h / c : c < -1e-6 ? -h / c : 1e9, s > 1e-6 ? (y1 - cy) / s : s < -1e-6 ? (y0 - cy) / s : 1e9); return [c * t, cy + s * t, 0]; }, I = (a: number, z = 0): V3 => [Math.cos(a) * R, cy + Math.sin(a) * R, z];
  const cut = [Math.atan2(y1 - cy, h), Math.atan2(y1 - cy, -h), Math.atan2(y0 - cy, -h) + TAU, Math.atan2(y0 - cy, h) + TAU], ang = [...Array.from({ length: N }, (_, i) => (i / N) * TAU), ...cut].sort((a, b) => a - b); ang.push(ang[0] + TAU);
  for (let i = 0; i + 1 < ang.length; i++) { const a = ang[i], b = ang[i + 1]; if (b - a < 1e-5) continue; const p = I(a), q = O(a), r = O(b), s = I(b); f.quad(l, p, q, r, s, [p, q, r, s].map((v) => [v[0], v[1]]), hex, [K(p[1]), K(q[1]), K(r[1]), K(s[1])]); if (deep > 0) f.quad(l, I(a, -deep), I(a), I(b), I(b, -deep), [[a * R, 0], [a * R, deep], [b * R, deep], [b * R, 0]], hex, [0.45, 0.85, 0.85, 0.45]); }
}
/** Mây cuộn khắc nổi: một xoáy và đuôi dài, tâm (x, y), mặt nền z; `m`: chiều cuộn. */
export function cloud(f: Forge, l: Layer, x: number, y: number, z: number, r: number, m: number, hex: number, tail = 1.6) {
  const pts: V3[] = []; for (let i = 0; i <= 13; i++) { const t = i / 13, a = -HALF + t * 8.2, q = r * (1 - t * 0.82); pts.push([x + m * Math.cos(a) * q, y + Math.sin(a) * q, z]); } limb(f, l, [[x - m * r * tail, y - r * 0.72, z - 0.012], [x - m * r * 0.8, y - r * 1.04, z], ...pts], r * 0.13, r * 0.09, 5, hex, { smooth: 1 });
}

/**
 * Tường đá xếp khan trên mặt z = 0 (x từ x0 tới x1, y từ y0 tới y1): mỗi viên sáu cạnh méo, mặt phồng nhẹ, khe sâu tối phía sau.
 * Đỉnh viên dùng chung với viên kề nên khe luôn đều.
 */
export function rubble(f: Forge, l: Layer, x0: number, x1: number, y0: number, y1: number, o: { rows: number; size: number; seed: number; hex: number; /** Độ sâu khe. */ deep?: number; moss?: number; ao?: number; gap?: number; tones?: number[]; dark?: number }) {
  const D = o.deep ?? 0.08, g = o.gap ?? 0.016, H = (y1 - y0) / o.rows, base = rgb(o.hex), n = Math.max(1, Math.round((x1 - x0) / o.size)), w = (x1 - x0) / n, moss = o.moss ?? 0, ao = o.ao ?? 0.55;
  f.quad(CRETE, [x0, y0, -D], [x1, y0, -D], [x1, y1, -D], [x0, y1, -D], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], o.dark ?? 0x24261f);
  const node = (i: number, j: number): [number, number] => {   // i: nửa viên, j: hàng mạch
    const x = x0 + (i * w) / 2, edge = x <= x0 + 1e-4 || x >= x1 - 1e-4; return [Math.min(x1, Math.max(x0, x)) + (edge ? 0 : (hash(i, j, o.seed) - 0.5) * w * 0.36), y0 + j * H + (j === 0 || j === o.rows ? 0 : (hash(i, j, o.seed + 1) - 0.5) * H * 0.62)];
  };
  for (let r = 0; r < o.rows; r++) for (let q = r % 2 ? -1 : 0; q < n * 2; q += 2) {
    const a = Math.max(0, q), b = Math.min(n * 2, q + 2), mid = q + 1; if (b <= a) continue;
    const ring: [number, number][] = a === mid || b === mid ? [node(a, r), node(b, r), node(b, r + 1), node(a, r + 1)] : [node(a, r), node(mid, r), node(b, r), node(b, r + 1), node(mid, r + 1), node(a, r + 1)];
    const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cy = ring.reduce((t, p) => t + p[1], 0) / ring.length, s = o.seed + q * 7 + r * 131, z = -hash(s, 3) * 0.035, t = 0.8 + hash(s, 4) * 0.42, tint = o.tones ? rgb(o.tones[Math.floor(hash(s, 5) * o.tones.length)]) : base, tilt = (hash(s, 6) - 0.5) * 0.16, tip = (hash(s, 7) - 0.4) * 0.16, uo = hash(s, 8) * 3;
    const V = (p: [number, number], k: number, zz: number, lean: number): Vtx => {
      const dx = p[0] - cx, dy = p[1] - cy, len = Math.hypot(dx, dy) || 1, m = Math.max(0, 1 - (g + k) / len), x = cx + dx * m, y = cy + dy * m, low = ao + (1 - ao) * sm(0, 0.75, y - y0), up = lean * (dy / len), mo = moss * clamp((0.35 + up * 0.8 + (1 - sm(0, 0.6, y - y0)) * 0.6) * sm(0.36, 0.62, n3(x * 1.7, y * 1.7, o.seed, 306)));
      return { p: [x, y, zz], n: norm((dx / len) * lean + tilt, (dy / len) * lean + tip, 1), u: x + uo, v: y + uo, c: mul(lerp(tint, MOSS, mo), t * low * (lean > 0.5 ? 0.86 : 1)) };
    };
    const E = ring.map((p) => V(p, 0, z - 0.06, 1.5)), I = ring.map((p) => V(p, Math.min(0.05, H * 0.16), z, 0.32)), C: Vtx = { ...V([cx + 0.001, cy], 0, z + 0.008, 0), p: [cx, cy, Math.min(0.012, z + 0.012)] };
    for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; tri3(f, l, E[i], E[j], I[j]); tri3(f, l, E[i], I[j], I[i]); tri3(f, l, I[i], I[j], C); }
  }
}

/** Thân / rễ / cành thon dần uốn theo các điểm; vân gỗ chạy dọc thân. */
export function limb(f: Forge, l: Layer, pts: V3[], r0: number, r1: number, seg: number, hex: number, o: { seed?: number; smooth?: number; knot?: number; ao?: [number, number]; tip?: number; /** Thớ chạy chéo (dây thừng). */ skew?: number } = {}) {
  const sub = o.smooth ?? 2, path: V3[] = []; const P = (i: number) => pts[Math.min(pts.length - 1, Math.max(0, i))];
  for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k < sub; k++) { const t = k / sub, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); path.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)) as V3); }
  path.push(pts[pts.length - 1]); const base = rgb(hex), tip = o.tip === undefined ? base : rgb(o.tip); let run = 0, ux = 0.31, uy = 0.2, uz = 0.93;
  const rows = path.map((p, i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], d = norm(b[0] - a[0], b[1] - a[1], b[2] - a[2]), dot = ux * d[0] + uy * d[1] + uz * d[2]; [ux, uy, uz] = norm(ux - d[0] * dot, uy - d[1] * dot, uz - d[2] * dot);
    const vx = d[1] * uz - d[2] * uy, vy = d[2] * ux - d[0] * uz, vz = d[0] * uy - d[1] * ux, t = i / (path.length - 1), r = (r0 + (r1 - r0) * t) * (1 + (hash(i, o.seed ?? 1) - 0.5) * (o.knot ?? 0)); if (i) run += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1], p[2] - path[i - 1][2]);
    const k = o.ao ? o.ao[0] + (o.ao[1] - o.ao[0]) * t : 1, col = lerp(base, tip, t);
    return Array.from({ length: seg + 1 }, (_, s): Vtx => { const w = (s / seg) * TAU, c = Math.cos(w), e = Math.sin(w), n: V3 = [ux * c + vx * e, uy * c + vy * e, uz * c + vz * e]; return { p: [p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, u: (s / seg) * r0 * 6.28 * (o.skew ? 2 : 1) + hash(o.seed ?? 1, 9) + run * (o.skew ?? 0), v: run, c: mul(col, k * (0.9 + 0.14 * n[1]) * (0.92 + hash(i, s % seg, o.seed ?? 1) * 0.16)) }; });
  });
  for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < seg; s++) { const a = rows[i][s], b = rows[i][s + 1], c = rows[i + 1][s + 1], d = rows[i + 1][s]; tri3(f, l, a, b, c); tri3(f, l, a, c, d); }
}
/** Chùm lá / cỏ nhọn mọc từ (x, y, z). */
export function tuft(f: Forge, x: number, y: number, z: number, h: number, n: number, seed: number, hues: number[], spread = 0.7, w = 0.03) {
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed) * TAU, l = h * (0.6 + hash(i, seed, 1) * 0.6), o = l * spread * (0.4 + hash(i, seed, 2) * 0.8), dx = Math.sin(a), dz = Math.cos(a), c = rgb(hues[Math.floor(hash(i, seed, 3) * hues.length)]), M: V3 = [x + dx * o * 0.45, y + l * 0.72, z + dz * o * 0.45], T: V3 = [x + dx * o, y + l * 0.82, z + dz * o], n0: V3 = [dx * -0.3, 0.9, dz * -0.3];
    const V = (p: V3, k: number): Vtx => ({ p, n: n0, u: 0, v: 0, c: mul(c, k) }), A = V([x - dz * w * 0.6, y, z + dx * w * 0.6], 0.45), B = V([x + dz * w * 0.6, y, z - dx * w * 0.6], 0.45), L = V([M[0] - dz * w, M[1], M[2] + dx * w], 0.95), Q = V([M[0] + dz * w, M[1], M[2] - dx * w], 0.95), E = V(T, 1.15);
    for (const [p, q, r] of [[A, B, Q], [A, Q, L], [L, Q, E], [A, Q, B], [A, L, Q], [L, E, Q]] as Vtx[][]) tri3(f, 'plain', p, q, r);
  }
}

/** Thân trúc: đốt phồng, gờ sẫm dưới đốt, phấn trắng trên đốt; vân dọc thân. `half`: chỉ dựng nửa trước (+z) cho hàng rào. */
export function culm(f: Forge, x: number, y: number, z: number, h: number, r: number, lx: number, lz: number, seed: number, hex: number, o: { seg?: number; half?: boolean; node?: number; thin?: number; ao?: number; /** Đốt gọn hơn (thân nhỏ, ở xa). */ lite?: boolean; /** Vẽ mặt cắt trên đỉnh, màu ruột tre. */ cut?: number } = {}) {
  const gap = o.node ?? 0.42, n = Math.max(1, Math.round(h / gap)), seg = o.seg ?? 6, base = mul(rgb(hex), 1.12), dark = mul(base, 0.3), dusk = mul(base, 0.5), pale = lerp(base, [0.72, 0.6, 0.45], 0.4), thin = o.thin ?? 0.55, span = o.half ? Math.PI : TAU, turn = o.half ? 0 : hash(seed, 2) * TAU;
  const C = (t: number): V3 => [x + lx * t * t, y + h * t, z + lz * t * t], slope = norm(lx, h, lz), rows: Vtx[][] = [];
  const ring = (t: number, k: number, c: RGB) => { const p = C(t), q = r * (1 - thin * t) * k, d = (o.ao ?? 0.55) + (1 - (o.ao ?? 0.55)) * clamp((t * h) / 0.9); rows.push(Array.from({ length: seg + 1 }, (_, s): Vtx => { const a = turn + (s / seg) * span, cx = Math.cos(a), sz = Math.sin(a); return { p: [p[0] + cx * q, p[1], p[2] + sz * q], n: norm(cx, -slope[0] * cx - slope[2] * sz, sz), u: (s / seg) * r * span * 0.32 + hash(seed, 5) * 1.5, v: t * h * 0.2 + hash(seed, 6) * 1.5, c: mul(c, d * (0.9 + 0.16 * hash(s % seg, seed)) * (o.half && (s === 0 || s === seg) ? 0.42 : 1)) }; })); };
  ring(0, 1, base); for (let i = 1; i <= n; i++) { const t = i / n, e = 0.035 / h; if (i === n) { ring(1, 0.98, base); break; } if (o.lite) { ring(t - e * 0.7, 0.97, base); ring(t - e * 0.2, 1.1, dusk); ring(t + e * 0.8, 1, pale); } else { ring(t - e, 0.95, base); ring(t, 1.14, dark); ring(t + e, 0.97, pale); } }
  for (let i = 0; i + 1 < rows.length; i++) for (let s = 0; s < seg; s++) { const a = rows[i][s], b = rows[i][s + 1], c = rows[i + 1][s + 1], d = rows[i + 1][s]; tri3(f, WOOD, a, c, b); tri3(f, WOOD, a, d, c); }
  if (o.cut !== undefined) { const top = rows[rows.length - 1], c = rgb(o.cut), W = (q: Vtx, k: number): Vtx => ({ p: q.p, n: [0, 1, 0], u: q.p[0], v: q.p[2], c: mul(c, k) }); for (let s = 1; s + 1 <= seg; s++) tri3(f, WOOD, W(top[0], 1.1), W(top[s + 1], 1.1), W(top[s], 0.8)); }
  return C;
}
/** Tán lá trúc: từng chùm lá nhỏ thon rủ ở các mắt cành quanh thân `C` (tham số 0 … 1). */
export function leaves(f: Forge, C: (t: number) => V3, from: number, n: number, seed: number, hues: number[], size = 0.34, reach = 0.75) {
  for (let i = 0; i < n; i++) {
    const t = from + (1 - from) * ((i + hash(seed, i)) / n), c = C(t), a = i * 2.4 + hash(seed, i, 1) * 1.2, e = reach * (0.35 + hash(seed, i, 2) * 0.75) * (1.15 - t * 0.5), kx = c[0] + Math.sin(a) * e, ky = c[1] + 0.12 + hash(seed, i, 3) * 0.3, kz = c[2] + Math.cos(a) * e;
    for (let j = 0; j < 5; j++) {
      const b = a + (j - 2) * 0.62 + (hash(seed, i, j) - 0.5) * 0.5, l = size * (0.7 + hash(seed, i, j + 9) * 0.65), dx = Math.sin(b), dz = Math.cos(b), w = l * 0.11, drop = l * (0.35 + hash(seed, i, j + 5) * 0.6), col = rgb(hues[Math.floor(hash(seed, i, j + 3) * hues.length)]), k = 0.72 + t * 0.4, n0: V3 = norm(dx * 0.35, 0.9, dz * 0.35);
      const V = (p: V3, q: number): Vtx => ({ p, n: n0, u: 0, v: 0, c: mul(col, q * k) }), A = V([kx, ky, kz], 0.7), L = V([kx + dx * l * 0.45 - dz * w, ky - drop * 0.25, kz + dz * l * 0.45 + dx * w], 1), R = V([kx + dx * l * 0.45 + dz * w, ky - drop * 0.25, kz + dz * l * 0.45 - dx * w], 0.92), T = V([kx + dx * l, ky - drop, kz + dz * l], 1.12);
      for (const [p, q, r] of [[A, L, T], [A, T, R], [A, T, L], [A, R, T]] as Vtx[][]) tri3(f, 'plain', p, q, r);
    }
  }
}
/** Nút dây buộc chéo quanh (x, y) trên mặt +z. */
export function lash(f: Forge, x: number, y: number, z: number, r: number, hex: number) { for (const m of [-1, 1]) for (const o of [-0.35, 0, 0.35]) f.strut(WOOD, [x - r, y - m * r + o * r * 0.7, z], [x + r, y + m * r + o * r * 0.7, z], 0.022, 0.018, hex); }

/** Diềm mái ngói ống dọc theo x (0 … L): mái dốc hai phía, hàng ngói úp nửa tròn, đầu ngói tròn, bờ nóc. y: chân mái, `w`: nửa rộng, `h`: cao. */
export function tiles(f: Forge, L: number, y: number, z: number, w: number, h: number, hex: number, seed: number, o: { pitch?: number; back?: boolean; ridge?: number } = {}) {
  const n = Math.max(2, Math.round(L / (o.pitch ?? 0.2))), p = L / n, r = p * 0.34, col = rgb(hex), S = 4;
  for (const m of o.back === false ? [1] : [1, -1]) {
    const E: V3 = [0, y, z + m * w], T: V3 = [0, y + h, z + m * 0.05], nx = norm(0, w, m * h), A = (x: number, e: V3): V3 => [x, e[1], e[2]], q = m > 0 ? [[0, E], [L, E], [L, T], [0, T]] : [[L, E], [0, E], [0, T], [L, T]];
    f.quad(CRETE, ...(q.map(([x, e]) => A(x as number, e as V3)) as [V3, V3, V3, V3]), [[0, 0], [L, 0], [L, h * 1.6], [0, h * 1.6]], hex, [0.5, 0.5, 0.34, 0.34]);
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * p, k = 0.8 + hash(i, seed, m + 2) * 0.4, V = (s: number, e: V3, q2: number): Vtx => { const a = Math.PI * (s / S), cx = -Math.cos(a) * m, up = Math.sin(a), n0 = norm(cx, nx[1] * up, nx[2] * up); return { p: [c + cx * r, e[1] + nx[1] * up * r, e[2] + nx[2] * up * r], n: n0, u: c + cx * r, v: q2 * h * 2 + i, c: mul(col, k * (q2 ? 0.8 : 1.06)) }; };
      for (let s = 0; s < S; s++) { const a = V(s, E, 0), b = V(s + 1, E, 0), c1 = V(s + 1, T, 1), d = V(s, T, 1); tri3(f, CRETE, a, b, c1); tri3(f, CRETE, a, c1, d); }
      f.at(c, y + 0.005, z + m * (w + 0.004), m > 0 ? 0 : Math.PI, () => { const O: V3 = [0, 0, 0.004]; for (let s = 0; s < 6; s++) { const a = (s / 6) * TAU, b = ((s + 1) / 6) * TAU; f.tri(CRETE, O, [Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 0], [Math.cos(b) * r * 1.12, Math.sin(b) * r * 1.12, 0], [0, 0], [0.05, 0], [0.05, 0.05], hex, [1.25, 0.85, 0.85]); } });
    }
  }
  if (o.ridge !== 0) f.pipe(CRETE, [[0, y + h + 0.01, z], [L, y + h + 0.01, z]], o.ridge ?? 0.075, 7, hex);
}
/** Mặt phẳng tại z = 0, rộng ±h, từ y0 tới y1, chừa ô cửa cuốn rộng ±R (chân ở `sill`, tâm cung `cy`); `k`: độ sáng chân, đỉnh. */
export function archFace(f: Forge, l: Layer, h: number, y0: number, y1: number, R: number, sill: number, cy: number, hex: number, k: [number, number] = [0.7, 1], N = 8) {
  const K = (y: number) => k[0] + (k[1] - k[0]) * clamp((y - y0) / (y1 - y0)), Q = (a: number, b: number, c: number, d: number) => { if (c - a > 1e-3 && d - b > 1e-3) f.quad(l, [a, b, 0], [c, b, 0], [c, d, 0], [a, d, 0], [[a, b], [c, b], [c, d], [a, d]], hex, [K(b), K(b), K(d), K(d)]); };
  Q(-h, y0, -R, y1); Q(R, y0, h, y1); Q(-R, y0, R, sill); const P = (i: number): [number, number] => { const a = Math.PI - (i / N) * Math.PI; return [Math.cos(a) * R, cy + Math.sin(a) * R]; };
  for (let i = 0; i < N; i++) { const [a, b] = P(i), [c, d] = P(i + 1); f.quad(l, [a, b, 0], [c, d, 0], [c, y1, 0], [a, y1, 0], [[a, b], [c, d], [c, y1], [a, y1]], hex, [K(b), K(d), K(y1), K(y1)]); }
}
/** Vành gạch / đá xếp nan quạt quanh cung tròn từ góc `a0` tới `a1` (0: bên phải, ngược chiều kim đồng hồ): mặt trước z1, dày về z0. */
export function voussoirs(f: Forge, l: Layer, x: number, y: number, r0: number, r1: number, z0: number, z1: number, a0: number, a1: number, n: number, seed: number, hex: number, o: { inner?: boolean; gap?: number } = {}) {
  const g = (o.gap ?? 0.012) / r0;
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n + g, b = a0 + ((a1 - a0) * (i + 1)) / n - g, k = 0.78 + hash(i, seed) * 0.4, zz = z1 - hash(i, seed, 2) * 0.012, P = (t: number, r: number, z: number): V3 => [x + Math.cos(t) * r, y + Math.sin(t) * r, z], c = 0.016, R0 = r0 + c, R1 = r1 - c, u = i * 0.37, U = [[u, 0], [u, r1 - r0], [u + (b - a) * r1, r1 - r0], [u + (b - a) * r1, 0]];
    f.quad(l, P(a, R0, zz), P(a, R1, zz), P(b, R1, zz), P(b, R0, zz), U, hex, [k, k * 1.05, k * 1.05, k]);
    f.quad(l, P(b, R1, zz), P(a, R1, zz), P(a, r1, zz - c), P(b, r1, zz - c), U, hex, [k * 1.2, k * 1.2, k, k]); f.quad(l, P(a, R0, zz), P(b, R0, zz), P(b, r0, zz - c), P(a, r0, zz - c), U, hex, [k * 0.8, k * 0.8, k * 0.6, k * 0.6]);
    f.quad(l, P(b, r1, z0), P(b, r1, zz - c), P(a, r1, zz - c), P(a, r1, z0), U, hex, [k * 0.8, k, k, k * 0.8]); if (o.inner !== false) f.quad(l, P(a, r0, z0), P(a, r0, zz - c), P(b, r0, zz - c), P(b, r0, z0), U, hex, [k * 0.4, k * 0.72, k * 0.72, k * 0.4]);
  }
}
