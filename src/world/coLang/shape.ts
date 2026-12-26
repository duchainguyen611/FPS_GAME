import { hash, noise, type Kit, type Layer, type V3 } from '../saPa/kit';
import { leafUv, type LeafCell } from './leaves';

/** Mảnh hình dùng chung của Di Tích Cổ: khối đá bo cạnh, thân tiện, ống cong, tấm lá. Mọi thứ đổ vào bộ gom hình Kit. */
const own = (name: string) => name as unknown as Layer;
/** Lớp riêng (lá đều không đổ bóng): lá cây trong sân, lá khác (cỏ, dây leo, bèo, cây ngoài tường), thông xa, vỏ cây, chi tiết đá nhỏ (không đổ bóng). */
export const LEAF = own('leaf'), LITTER = own('litter'), PINE = own('pine'), BARK = own('bark'), FINE = own('fine');

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const smooth = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Tấm bốn góc theo pháp tuyến cho trước: tự đảo thứ tự góc để mặt trước quay đúng phía pháp tuyến. */
export function quadN(k: Kit, l: Layer, p: V3[], uv: number[][], n: V3[], hex: number, s: number[] = [1, 1, 1, 1]) {
  const m = add(add(n[0], n[1]), add(n[2], n[3]));
  if (dot(cross(sub(p[2], p[0]), sub(p[3], p[1])), m) >= 0) k.quad(l, p[0], p[1], p[2], p[3], uv, hex, s, n);
  else k.quad(l, p[0], p[3], p[2], p[1], [uv[0], uv[3], uv[2], uv[1]], hex, [s[0], s[3], s[2], s[1]], [n[0], n[3], n[2], n[1]]);
}
/** Tấm phẳng chia ô không quá `step` mét (đủ đỉnh để loang màu); a → b ngang, a → d dọc. */
export function sheet(k: Kit, l: Layer, a: V3, b: V3, d: V3, n: V3, uvAt: (p: V3) => number[], hex: number, step = 1.1) {
  const U = sub(b, a), V = sub(d, a), nu = Math.max(1, Math.ceil(Math.hypot(...U) / step)), nv = Math.max(1, Math.ceil(Math.hypot(...V) / step)), P = (i: number, j: number) => add(add(a, U, i / nu), V, j / nv), N = [n, n, n, n];
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; quadN(k, l, q, q.map(uvAt), N, hex); }
}
export interface BlockOpts { c?: number; step?: number; skip?: string; top?: Layer; topHex?: number; edge?: Layer; shift?: number }
const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
/**
 * Khối hộp bo cạnh (rộng cạnh `c`), mặt chia ô; pháp tuyến cạnh chuyển mềm nên bắt sáng như đá mòn. `skip`: bỏ mặt (t, b, n, s, e, w).
 * `edge`: lớp của dải cạnh bo khi mặt trên khác vật liệu. `shift` dời ảnh để hai khối cạnh nhau không trùng vân.
 */
export function block(k: Kit, l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: BlockOpts = {}) {
  const c = Math.min(o.c ?? 0.025, (x1 - x0) * 0.4, (z1 - z0) * 0.4, (y1 - y0) * 0.45), skip = o.skip ?? '', w = o.shift ?? 0, step = o.step ?? 1.3;
  const top = !skip.includes('t'), yt = top ? y1 - c : y1, T = o.top ?? l, E = o.edge ?? l, th = o.topHex ?? hex;
  const uvOf = (n: V3) => (p: V3) => (n[1] ? [p[0] + w, p[2]] : n[0] ? [p[2] * -n[0] + w, p[1]] : [p[0] * n[2] + w, p[1]]);
  const F: [string, V3, V3, V3][] = [['s', [0, 0, 1], [x0 + c, 0, z1], [x1 - c, 0, z1]], ['n', [0, 0, -1], [x1 - c, 0, z0], [x0 + c, 0, z0]], ['e', [1, 0, 0], [x1, 0, z1 - c], [x1, 0, z0 + c]], ['w', [-1, 0, 0], [x0, 0, z0 + c], [x0, 0, z1 - c]]];
  for (const [id, n, a, b] of F) if (!skip.includes(id)) {
    const uv = uvOf(n);
    sheet(k, l, [a[0], y0, a[2]], [b[0], y0, b[2]], [a[0], yt, a[2]], n, uv, hex, step);
    if (top) { const p = [[a[0], yt, a[2]], [b[0], yt, b[2]], [b[0] - n[0] * c, y1, b[2] - n[2] * c], [a[0] - n[0] * c, y1, a[2] - n[2] * c]] as V3[]; quadN(k, E, p, p.map((q, i) => { const u = uv(q); return [u[0], u[1] + (i > 1 ? c : 0)]; }), [n, n, UP, UP], hex); }
  }
  for (const [f, g, sx, sz] of [['s', 'e', 1, 1], ['s', 'w', -1, 1], ['n', 'e', 1, -1], ['n', 'w', -1, -1]] as [string, string, number, number][]) if (!skip.includes(f) && !skip.includes(g)) {
    const X = sx > 0 ? x1 : x0, Z = sz > 0 ? z1 : z0, na: V3 = [0, 0, sz], nb: V3 = [sx, 0, 0], a: V3 = [X - sx * c, y0, Z], b: V3 = [X, y0, Z - sz * c], ua = uvOf(na)([a[0], y0, a[2]])[0];
    quadN(k, l, [a, b, [b[0], yt, b[2]], [a[0], yt, a[2]]], [[ua, y0], [ua + c * 1.4, y0], [ua + c * 1.4, yt], [ua, yt]], [na, nb, nb, na], hex);
    if (top) { const p: V3[] = [[a[0], yt, a[2]], [b[0], yt, b[2]], [X - sx * c, y1, Z - sz * c]], uv = [[ua, yt], [ua + c, yt], [ua, yt + c]], cr = cross(sub(p[1], p[0]), sub(p[2], p[0])); if (dot(cr, [sx, 1, sz]) > 0) k.tri(E, p[0], p[1], p[2], uv[0], uv[1], uv[2], hex, [1, 1, 1], [na, nb, UP]); else k.tri(E, p[0], p[2], p[1], uv[0], uv[2], uv[1], hex, [1, 1, 1], [na, UP, nb]); }
  }
  if (top) sheet(k, T, [x0 + c, y1, z1 - c], [x1 - c, y1, z1 - c], [x0 + c, y1, z0 + c], UP, uvOf(UP), th, step);
  if (!skip.includes('b')) sheet(k, l, [x0, y0, z0], [x1, y0, z0], [x0, y0, z1], DOWN, uvOf(UP), hex, 4);
}
/** Hàng phiến đá mũ to nhỏ không đều dọc một tường: khe hở nhỏ, cao thấp lệch vài mm, bo cạnh. */
export function coping(k: Kit, l: Layer, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, hex: number, len = 0.95, o: BlockOpts = {}) {
  const X = x1 - x0 >= z1 - z0, a = X ? x0 : z0, b = X ? x1 : z1;
  len *= 1.25;
  for (let t = a, i = 0; t < b - 0.01; i++) {
    let e = t + len * (0.72 + hash(t, x0 + z0, 3) * 0.6); if (b - e < len * 0.5) e = b;
    const g = 0.006, d = (hash(i, t, 5) - 0.5) * 0.016, s = 0.94 + hash(i, t, 7) * 0.1, h = Math.min(255, Math.round((hex >> 16) * s)) * 65536 + Math.min(255, Math.round(((hex >> 8) & 255) * s)) * 256 + Math.min(255, Math.round((hex & 255) * s)), opt = { c: 0.022, step: 2.2, shift: hash(i, t) * 5, ...o, skip: (o.skip ?? '') + (y0 < 1 ? 'b' : '') };
    if (X) block(k, l, t + g, y0, z0 + d * 0.5, e - g, y1 + d * 0.5, z1 + d * 0.5, h, opt); else block(k, l, x0 + d * 0.5, y0, t + g, x1 + d * 0.5, y1 + d * 0.5, e - g, h, opt);
    t = e;
  }
}

export interface TurnOpts { wrap?: number; sx?: number; sz?: number; v?: number; fold?: (a: number, t: number) => number; yaw?: number }
/** Khối tiện mượt: `prof` = [bán kính, cao][] từ dưới lên; góc gắt giữ sắc. `wrap`: số vòng ảnh quanh thân, `fold` làm méo bán kính theo góc. */
export function turn(k: Kit, l: Layer, x: number, y: number, z: number, prof: number[][], seg: number, hex: number, o: TurnOpts = {}) {
  const { wrap = 1, sx = 1, sz = 1, v = 1, fold, yaw = 0 } = o, S: number[][] = [], n = prof.length, run = [0];
  for (let i = 0; i + 1 < n; i++) { const dr = prof[i][0] - prof[i + 1][0], dh = prof[i + 1][1] - prof[i][1], q = Math.hypot(dr, dh) || 1; S.push([dh / q, dr / q]); run.push(run[i] + q); }
  const at = (i: number, j: number) => { const a = S[i], b = S[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.6) return a; const q = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / q, (a[1] + b[1]) / q]; };
  for (let i = 0; i + 1 < n; i++) {
    const n0 = at(i, i - 1), n1 = at(i, i + 1), [r0, h0] = prof[i], [r1, h1] = prof[i + 1];
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * 6.28319 + yaw, b = ((s + 1) / seg) * 6.28319 + yaw, f = (q: number, t: number) => (fold ? fold(q - yaw, t) : 1), e = 0.06;
      const P = (q: number, r: number, h: number, t: number): V3 => { const m = r * f(q, t); return [x + Math.sin(q) * m * sx, y + h, z + Math.cos(q) * m * sz]; };
      const N = (q: number, m: number[], t: number): V3 => { const d = fold ? (f(q + e, t) - f(q - e, t)) / (2 * e) : 0, c = Math.cos(q), w = Math.sin(q); return unit([(w - c * d) * m[0] / sx, m[1], (c + w * d) * m[0] / sz]); };
      const t0 = i / (n - 1), t1 = (i + 1) / (n - 1), u0 = (s / seg) * wrap, u1 = ((s + 1) / seg) * wrap;
      if (r0 < 1e-4) k.tri(l, P(a, r0, h0, t0), P(b, r1, h1, t1), P(a, r1, h1, t1), [u0, run[i] * v], [u1, run[i + 1] * v], [u0, run[i + 1] * v], hex, [1, 1, 1], [N(a, n0, t0), N(b, n1, t1), N(a, n1, t1)]);
      else if (r1 < 1e-4) k.tri(l, P(a, r0, h0, t0), P(b, r0, h0, t0), P(a, r1, h1, t1), [u0, run[i] * v], [u1, run[i] * v], [u0, run[i + 1] * v], hex, [1, 1, 1], [N(a, n0, t0), N(b, n0, t0), N(a, n1, t1)]);
      else k.quad(l, P(a, r0, h0, t0), P(b, r0, h0, t0), P(b, r1, h1, t1), P(a, r1, h1, t1), [[u0, run[i] * v], [u1, run[i] * v], [u1, run[i + 1] * v], [u0, run[i + 1] * v]], hex, [1, 1, 1, 1], [N(a, n0, t0), N(b, n0, t0), N(b, n1, t1), N(a, n1, t1)]);
    }
  }
}
/** Ống theo đường gấp khúc, bán kính đổi dần; pháp tuyến mượt. `flat`: ép dẹt theo trục thứ hai. */
export function tube(k: Kit, l: Layer, pts: V3[], radii: number[], seg: number, hex: number, wrap = 1, cap = false) {
  let u: V3 = [1, 0, 0]; const rings: { p: V3; n: V3 }[][] = [], run = [0];
  pts.forEach((p, i) => {
    const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
    if (!i && Math.abs(d[0]) > 0.8) u = [0, 0, 1];
    u = unit(sub(u, [d[0] * dot(u, d), d[1] * dot(u, d), d[2] * dot(u, d)])); const w = cross(d, u);
    rings.push(Array.from({ length: seg + 1 }, (_, s) => { const a = (s / seg) * 6.28319, n = add([u[0] * Math.cos(a), u[1] * Math.cos(a), u[2] * Math.cos(a)], w, Math.sin(a)); return { p: add(p, n, radii[i]), n }; }));
    if (i) run.push(run[i - 1] + Math.hypot(...sub(p, pts[i - 1])));
  });
  for (let i = 0; i + 1 < pts.length; i++) for (let s = 0; s < seg; s++) {
    const a = rings[i][s], b = rings[i][s + 1], c = rings[i + 1][s + 1], d = rings[i + 1][s], u0 = (s / seg) * wrap, u1 = ((s + 1) / seg) * wrap;
    k.quad(l, a.p, b.p, c.p, d.p, [[u0, run[i]], [u1, run[i]], [u1, run[i + 1]], [u0, run[i + 1]]], hex, [1, 1, 1, 1], [a.n, b.n, c.n, d.n]);
  }
  if (cap) for (const e of [0, pts.length - 1]) { const n = unit(sub(pts[e], pts[e ? e - 1 : 1])); for (let s = 0; s < seg; s++) { const a = rings[e][s].p, b = rings[e][s + 1].p; if (e) k.tri(l, pts[e], a, b, [0, 0], [0.1, 0], [0.1, 0.1], hex, [1, 1, 1], [n, n, n]); else k.tri(l, pts[e], b, a, [0, 0], [0.1, 0], [0.1, 0.1], hex, [1, 1, 1], [n, n, n]); } }
}
/** Tấm ảnh lá bốn góc (dưới trái, dưới phải, trên phải, trên trái). */
export function card(k: Kit, l: Layer, cell: LeafCell, p: V3[], hex: number, n: V3 | V3[] = UP, s: number[] = [1, 1, 1, 1], flip = false) {
  const [u0, v0, u1, v1] = leafUv(cell), a = flip ? u1 : u0, b = flip ? u0 : u1;
  k.quad(l, p[0], p[1], p[2], p[3], [[a, v0], [b, v0], [b, v1], [a, v1]], hex, s, Array.isArray(n[0]) ? (n as V3[]) : [n as V3, n as V3, n as V3, n as V3]);
}
/** Một lá dài hai đốt cong rũ: gốc `t`, hướng `a`, ngóc lên `rise`, đầu rũ `drop`. */
export function longLeaf(k: Kit, l: Layer, cell: LeafCell, t: V3, a: number, len: number, w: number, rise: number, drop: number, hex: number, n: V3) {
  const [u0, v0, u1, v1] = leafUv(cell), c = Math.cos(a), s = Math.sin(a), at = (q: number, y: number, e: number): V3 => [t[0] + c * len * q - s * e * w, t[1] + y, t[2] + s * len * q + c * e * w], vm = (v0 + v1) / 2, N = [n, n, n, n];
  const y1 = rise * len * 0.5, y2 = rise * len * 0.62 - drop * len;
  k.quad(l, at(0, 0, 0.5), at(0, 0, -0.5), at(0.5, y1, -0.5), at(0.5, y1, 0.5), [[u0, v0], [u1, v0], [u1, vm], [u0, vm]], hex, [0.72, 0.72, 1, 1], N);
  k.quad(l, at(0.5, y1, 0.5), at(0.5, y1, -0.5), at(0.96, y2, -0.5), at(0.96, y2, 0.5), [[u0, vm], [u1, vm], [u1, v1], [u0, v1]], hex, [1, 1, 1.05, 1.05], N);
}

/** Phong hoá theo chỗ (màu tuyến tính nhân vào ảnh): loang lớn, chân ẩm, mặt trên bám rêu. Trả [r, g, b]. */
export type Weather = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => V3;
const macro = (x: number, y: number, z: number, f: number, s: number) => noise(x * f + y * f * 0.8 + 31, z * f - y * f * 0.6 + 17, s);
export const oldStone: Weather = (x, y, z, _nx, ny) => {
  const a = macro(x, y, z, 0.27, 5), b = macro(x, y, z, 0.9, 6), foot = 1 - smooth(y + (b - 0.5) * 0.5, 0.02, 0.85), m = ny > 0.6 ? smooth(a * 0.6 + b * 0.5, 0.5, 0.78) * 0.8 : foot * 0.5 * smooth(b, 0.3, 0.7), k = (0.88 + a * 0.42) * (0.9 + b * 0.22) * (1 - foot * 0.3 * (ny > 0.6 ? 0 : 1));
  return [k * (1.02 - m * 0.36), k * (1 - m * 0.16), k * (0.98 - m * 0.5)];
};
export const oldLime: Weather = (x, y, z) => {
  const a = macro(x, y, z, 0.35, 8), b = macro(x, y, z, 1.3, 9), foot = 1 - smooth(y + (b - 0.5) * 0.7, 0.35, 1.15), k = (0.84 + a * 0.28) * (1 - foot * 0.34);
  return [k * (1 - foot * 0.16), k, k * (0.98 - foot * 0.06)];
};
export const oldWood: Weather = (x, y, z) => { const k = 0.82 + macro(x, y, z, 0.8, 12) * 0.32; return [k, k * 0.99, k * 0.97]; };
export const oldRoof: Weather = (x, y, z) => { const a = macro(x, y, z, 0.33, 14), b = macro(x, y, z, 1.6, 15), m = smooth(a * 0.7 + b * 0.4, 0.56, 0.86) * 0.7, k = 0.78 + b * 0.36; return [k * (1 + m * 0.1), k * (1 - m * 0.06), k * (1 - m * 0.45)]; };
