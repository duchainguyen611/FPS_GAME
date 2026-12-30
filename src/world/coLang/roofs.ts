import { hash, type Face, type Kit, type Layer, type V3 } from '../saPa/kit';
import { roofBoxes, type Roof } from './layout';
import { ATLAS } from './textures';
import { add, block, quadN, sheet, tube, unit } from './shape';

/**
 * Mái Di Tích Cổ: ngói ống từng hàng thật, dốc võng, góc hất, bờ nóc và đầu đao cong. Mặt mái nhấp nhô quanh hộp dốc va chạm;
 * mái thấp với tới được chỉ lệch vài cm, mái cao (trên 4 m) mới võng và hất nhiều.
 */
const CRYSTAL = 0x7fe6e0, TAU = 6.28319;
/** Một hàng ngói ống + máng ngói cạnh nó dọc theo các điểm `P(s, t, lên)`; `T`: mốc chia theo dốc. */
function row(k: Kit, l: Layer, P: (s: number, t: number, up: number) => V3, N: (t: number) => V3, S: V3, s: number, w: number, rr: number, T: number[], len: number, id: number) {
  const v0 = Math.floor(hash(id, 3) * 8) / 8, g = 214 + (hash(id, 5) * 41 | 0), hex = (g << 16) | (g << 8) | g, J = 3, off = (hash(id, 7) - 0.5) * 0.012, c = Array.from({ length: J + 1 }, (_, j) => { const a = (j / J) * Math.PI; return [-Math.cos(a), Math.sin(a)]; });
  for (let i = 0; i + 1 < T.length; i++) {
    const [t0, t1] = [T[i], T[i + 1]], n0 = N(t0), n1 = N(t1), a0 = (t0 * len) / 2 + v0, a1 = (t1 * len) / 2 + v0;
    for (let j = 0; j < J; j++) {
      const [x0, y0] = c[j], [x1, y1] = c[j + 1], m = (n: V3, x: number, y: number): V3 => unit([n[0] * y + S[0] * x, n[1] * y + S[1] * x, n[2] * y + S[2] * x]);
      quadN(k, l, [P(s + off + x0 * rr, t0, 0.012 + y0 * rr), P(s + off + x1 * rr, t0, 0.012 + y1 * rr), P(s + off + x1 * rr, t1, 0.012 + y1 * rr), P(s + off + x0 * rr, t1, 0.012 + y0 * rr)], [[j / J / 2, a0], [(j + 1) / J / 2, a0], [(j + 1) / J / 2, a1], [j / J / 2, a1]], [m(n0, x0, y0), m(n0, x1, y1), m(n1, x1, y1), m(n1, x0, y0)], hex);
    }
    quadN(k, l, [P(s + rr, t0, 0), P(s + w - rr, t0, 0), P(s + w - rr, t1, 0), P(s + rr, t1, 0)], [[0.52, a0], [0.98, a0], [0.98, a1], [0.52, a1]], [n0, n0, n1, n1], hex, [0.8, 0.8, 0.8, 0.8]);
  }
  return hex;
}
export function roof(k: Kit, r: Roof) {
  const [p] = roofBoxes(r), X = r.ridge === 'x', royal = r.tier !== 'plain', cover: Layer = royal ? 'royal' : 'slate', high = r.y > 4;
  const lo = X ? r.x0 : r.z0, hi = X ? r.x1 : r.z1, mid = X ? p.maxZ : p.maxX, half = X ? p.maxZ - p.minZ : p.maxX - p.minX, y0 = r.y, y1 = p.maxY, L = Math.hypot(half, y1 - y0), sag = high ? 0.16 : 0.05, lift = high ? 0.36 : 0.1, reach = Math.min(2.2, (hi - lo) * 0.24);
  const corner = (s: number) => { const e = 1 - Math.min(1, Math.max(0, Math.min(s - lo, hi - s)) / reach); return e * e * lift; };
  const Y = (s: number, t: number) => y0 + (y1 - y0) * t - sag * 4 * t * (1 - t) + corner(s) * (1 - t) ** 2;
  const at = (s: number, t: number, side: number, up = 0): V3 => { const o = mid + side * half * (1 - t), y = Y(s, t) + up; return X ? [s, y, o] : [o, y, s]; };
  const S: V3 = X ? [1, 0, 0] : [0, 0, 1], out = (side: number): V3 => (X ? [0, 0, side] : [side, 0, 0]);
  const T = high ? [0, 0.22, 0.56, 1] : [0, 0.45, 1], n = Math.round((hi - lo) / 0.29), w = (hi - lo) / n, rr = 0.073;
  for (const side of [1, -1]) {
    const o = out(side), N = (t: number): V3 => { const dy = (y1 - y0) - sag * 4 * (1 - 2 * t), v = unit([o[0] * dy, half, o[2] * dy]); return v; };
    for (let i = 0; i < n; i++) {
      const s = lo + (i + 0.5) * w - w / 2 + rr, id = i + (side > 0 ? 0 : 500) + lo * 7 + r.z0 * 3, hex = row(k, cover, (a, t, up) => at(Math.min(hi, a), t, side, up), N, S, s, w, rr, T, L, id);
      // Đầu ngói tròn ở diềm và lá ngói rủ giữa hai ống
      const c = at(s, 0, side, 0.012), F = (a: number, m: number): V3 => add(add(c, S, Math.cos(a) * m), [o[0] * 0.012, Math.sin(a) * m, o[2] * 0.012]);
      for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU, b = ((j + 1) / 5) * TAU, u = F(a, 0.07), v = F(b, 0.07), z = F(0, 0), uv = [[0.25, 0.4], [0.25 + Math.cos(a) * 0.2, 0.4 + Math.sin(a) * 0.05], [0.25 + Math.cos(b) * 0.2, 0.4 + Math.sin(b) * 0.05]]; if ((X ? side > 0 : side < 0)) k.tri(cover, z, u, v, uv[0], uv[1], uv[2], hex, [1.25, 0.8, 0.8]); else k.tri(cover, z, v, u, uv[0], uv[2], uv[1], hex, [1.25, 0.8, 0.8]); }
      const d0 = at(Math.min(hi, s + rr), 0, side, 0.01), d1 = at(Math.min(hi, s + w - rr), 0, side, 0.01), d2 = add(at(Math.min(hi, s + w / 2), 0, side, -0.07), o, 0.01);
      if ((X ? side > 0 : side < 0)) k.tri(cover, d0, d2, d1, [0.6, 0.3], [0.75, 0.25], [0.9, 0.3], hex); else k.tri(cover, d0, d1, d2, [0.6, 0.3], [0.9, 0.3], [0.75, 0.25], hex);
    }
    // Diềm gỗ sơn son lượn theo góc hất, chỉ vàng
    const M = Math.max(6, Math.round((hi - lo) / 1.2));
    for (let i = 0; i < M; i++) { const a = lo + ((hi - lo) * i) / M, b = lo + ((hi - lo) * (i + 1)) / M, e = 0.02, V = (s: number, y: number, d: number): V3 => { const v = at(s, 0, side); return [v[0] - o[0] * d, y, v[2] - o[2] * d]; }, ya = y0 - 0.07 + corner(a) * 0.55, yb = y0 - 0.07 + corner(b) * 0.55; quadN(k, 'lacquer', [V(a, ya, e), V(b, yb, e), V(b, Y(b, 0) + 0.01, e), V(a, Y(a, 0) + 0.01, e)], [[a, 0], [b, 0], [b, 0.2], [a, 0.2]].map(([u, v]) => [v, u]), [o, o, o, o], 0xe8dcd4); quadN(k, 'gilt', [V(a, ya + 0.02, e - 0.008), V(b, yb + 0.02, e - 0.008), V(b, yb + 0.042, e - 0.008), V(a, ya + 0.042, e - 0.008)], [[0, 0], [0, 0], [0, 0], [0, 0]], [o, o, o, o], 0xb48a44); }
  }
  // Trần dưới mái + rui
  sheet(k, 'lacquer', [r.x0, y0, r.z0], [r.x1, y0, r.z0], [r.x0, y0, r.z1], [0, -1, 0], (v) => (X ? [v[0], v[2]] : [v[2], v[0]]), 0xa89088, 2);
  for (let s = lo + 0.3; s < hi - 0.1; s += 0.68) if (X) k.box('lacquer', s - 0.045, y0 - 0.085, r.z0 + 0.06, s + 0.045, y0 - 0.002, r.z1 - 0.06, 0x8c7468, { skip: 't' }); else k.box('lacquer', r.x0 + 0.06, y0 - 0.085, s - 0.045, r.x1 - 0.06, y0 - 0.002, s + 0.045, 0x8c7468, { skip: 't' });
  // Đầu hồi: ván sơn, xà chồng, ván diềm cong, tấm tròn chạm
  for (const [e, dir] of [[lo, -1], [hi, 1]]) {
    const nn: V3 = X ? [dir, 0, 0] : [0, 0, dir], f: Face = X ? (dir < 0 ? 'w' : 'e') : dir < 0 ? 'n' : 's', G = [0, 0.12, 0.3, 0.55, 0.8, 1], rise = y1 - y0, V = (o: number, y: number, d: number): V3 => (X ? [e + dir * d, y, mid + o] : [mid + o, y, e + dir * d]);
    for (const side of [1, -1]) for (let i = 0; i + 1 < G.length; i++) {
      const a = side * half * (1 - G[i]), b = side * half * (1 - G[i + 1]), ya = Y(e, G[i]), yb = Y(e, G[i + 1]);
      quadN(k, 'lacquer', [V(a, y0, 0), V(b, y0, 0), V(b, yb, 0), V(a, ya, 0)], [[a, y0], [b, y0], [b, yb], [a, ya]], [nn, nn, nn, nn], 0x9a8078);
      quadN(k, 'lacquer', [V(a, ya - 0.2, 0.05), V(b, yb - 0.2, 0.05), V(b, yb + 0.02, 0.05), V(a, ya + 0.02, 0.05)], [[0, a], [0, b], [0.2, b], [0.2, a]], [nn, nn, nn, nn], 0xf0e4dc);
      quadN(k, 'gilt', [V(a, ya - 0.18, 0.054), V(b, yb - 0.18, 0.054), V(b, yb - 0.15, 0.054), V(a, ya - 0.15, 0.054)], [[0, 0], [0, 0], [0, 0], [0, 0]], [nn, nn, nn, nn], 0xa8803c);
      quadN(k, 'lacquer', [V(a, ya - 0.2, 0), V(b, yb - 0.2, 0), V(b, yb - 0.2, 0.05), V(a, ya - 0.2, 0.05)], [[0, a], [0, b], [0.05, b], [0.05, a]], [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], 0x8c7468);
    }
    const beam = (o0: number, o1: number, ya: number, yb: number, d: number, hex: number) => (X ? k.box('lacquer', Math.min(e, e + dir * d), ya, mid + o0, Math.max(e, e + dir * d), yb, mid + o1, hex, { rot: o1 - o0 > yb - ya, skip: dir < 0 ? 'e' : 'w' }) : k.box('lacquer', mid + o0, ya, Math.min(e, e + dir * d), mid + o1, yb, Math.max(e, e + dir * d), hex, { rot: o1 - o0 > yb - ya, skip: dir < 0 ? 's' : 'n' }));
    for (const t of rise > 1.6 ? [0.02, 0.36, 0.64] : [0.02, 0.5]) { const o = half * (1 - t) - 0.18; beam(-o, o, y0 + rise * t * 0.94, y0 + rise * t * 0.94 + 0.13, 0.035, 0xd0bcb0); }
    for (const s of [-1, 1]) beam(s * half * 0.42 - 0.06, s * half * 0.42 + 0.06, y0 + 0.12, y0 + rise * 0.36, 0.03, 0xc0aca0);
    if (rise > 0.9) { const d = Math.min(1.1, rise * 0.42), c = V(0, 0, 0); k.panel('atlas', f, c[0], c[2], y0 + rise * 0.5 - d / 2, y0 + rise * 0.5 + d / 2, d, 0.045, ATLAS.lotus); }
  }
  // Bờ nóc: thân vữa vôi xám, hai đầu cong lên, úp ngói; cuộn mây ở đầu
  const R = (s: number) => { const e = 1 - Math.min(1, Math.max(0, Math.min(s - lo, hi - s)) / (reach * 1.15)); return e * e * (high ? 0.34 : 0.14); }, V = (s: number, o: number, y: number): V3 => (X ? [s, y, mid + o] : [mid + o, y, s]), M = Math.max(8, Math.round((hi - lo) / 1.3)), bh = high ? 0.36 : 0.26, tint = 0xd8d2c0;
  for (let i = 0; i < M; i++) { const a = lo + ((hi - lo) * i) / M, b = lo + ((hi - lo) * (i + 1)) / M; for (const s of [1, -1]) { const o = out(s); quadN(k, 'granite', [V(a, s * 0.12, y1 - 0.12 + R(a) * 0.4), V(b, s * 0.12, y1 - 0.12 + R(b) * 0.4), V(b, s * 0.1, y1 + bh + R(b)), V(a, s * 0.1, y1 + bh + R(a))], [[a, 0], [b, 0], [b, bh], [a, bh]], [o, o, o, o], tint); quadN(k, 'gilt', [V(a, s * 0.118, y1 + bh * 0.62 + R(a)), V(b, s * 0.118, y1 + bh * 0.62 + R(b)), V(b, s * 0.116, y1 + bh * 0.72 + R(b)), V(a, s * 0.116, y1 + bh * 0.72 + R(a))], [[0, 0], [0, 0], [0, 0], [0, 0]], [o, o, o, o], 0x8f7038); } }
  tube(k, cover, Array.from({ length: M + 1 }, (_, i) => { const s = lo + ((hi - lo) * i) / M; return V(s, 0, y1 + bh + R(s) + 0.02); }), Array(M + 1).fill(0.125), 6, 0xffffff, 0.5, true);
  const scroll = (c: number, y: number, dir: number, big: number, hex: number, l: Layer) => tube(k, l, Array.from({ length: 10 }, (_, i) => { const t = i / 9, a = -1.4 + t * 6.6, m = big * (1 - t * 0.72); return V(c + dir * (Math.cos(a) * m), 0, y + big * 0.9 + Math.sin(a) * m); }), Array.from({ length: 10 }, (_, i) => big * 0.27 * (1 - (i / 9) * 0.62)), 5, hex, 1, true);
  for (const [e, d] of [[lo, 1], [hi, -1]]) scroll(e + d * 0.26, y1 + bh + R(e) - 0.02, -d, high ? 0.3 : 0.2, 0xd4d0be, 'granite');
  // Bờ dải theo mép hồi, hất thành đầu đao
  for (const [sx, e] of [[-1, lo], [1, hi]]) for (const side of [1, -1]) {
    const pts: V3[] = [], rad: number[] = [], big = high ? 1 : 0.62, c0 = at(e - sx * 0.02, 0, side, 0.07);
    for (const t of [1, 0.6, 0.28, 0]) { pts.push(at(e - sx * 0.02, t, side, 0.07)); rad.push(0.085); }
    for (let i = 1; i <= 5; i++) { const t = i / 5, a = sx * (0.5 * t + 0.12 * Math.sin(t * 3.1)) * big, b = side * 0.42 * t * big, y = (0.12 * t + 0.66 * t ** 2.2) * big; pts.push(X ? [c0[0] + a, c0[1] + y, c0[2] + b] : [c0[0] + b, c0[1] + y, c0[2] + a]); rad.push(0.085 * (1 - t * 0.8)); }
    tube(k, 'granite', pts, rad, 5, 0xccc8b6, 1, true);
  }
  if (!royal || hi - lo < 6) return;
  // Đỉnh nóc hư cấu: viên pha lê trên trăng khuyết, mây cuộn thấp dần hai bên
  const c = (lo + hi) / 2, b = Math.min(1, (hi - lo) / 13), top = y1 + bh + 0.06, gem = V(c, 0, top + 0.3 * b);
  k.lathe('glow', gem[0], gem[1], gem[2], [[0, 0], [0.17 * b, 0.28 * b], [0.12 * b, 0.46 * b], [0, 0.8 * b]], 6, CRYSTAL);
  tube(k, 'gilt', Array.from({ length: 13 }, (_, i) => { const a = Math.PI * (1.06 + (i / 12) * 0.88); return V(c + Math.cos(a) * 0.52 * b, 0, top + (0.56 + Math.sin(a) * 0.52) * b); }), Array.from({ length: 13 }, (_, i) => (0.022 + 0.07 * Math.sin((i / 12) * Math.PI)) * b), 7, 0xc8b070);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) scroll(c + s * (0.95 + i * 0.72) * b, top - 0.06, s, (0.3 - i * 0.07) * b, i % 2 ? 0x9fb4b0 : 0xd4d0be, 'granite');
}

/** Mũ ngói tường bao: mái hai dốc thấp dọc nóc tường (chỉ mặt trong sân có từng hàng ngói). */
export function rimCap(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, face: Face) {
  const X = face === 'n' || face === 's', sgn = face === 's' || face === 'e' ? 1 : -1, a = X ? x0 : z0, b = X ? x1 : z1, inner = X ? (sgn > 0 ? z1 : z0) : sgn > 0 ? x1 : x0, mid = X ? (z0 + z1) / 2 : (x0 + x1) / 2, rise = 0.4, e = 0.14, half = Math.abs(inner - mid) + e, o: V3 = X ? [0, 0, sgn] : [sgn, 0, 0], S: V3 = X ? [1, 0, 0] : [0, 0, 1];
  const P = (s: number, t: number, up: number): V3 => { const q = mid + sgn * half * (1 - t), h = y + 0.02 + rise * t - 0.03 * 4 * t * (1 - t) + up; return X ? [s, h, q] : [q, h, s]; }, N = unit([o[0] * rise, half, o[2] * rise]), n = Math.round((b - a) / 0.38), w = (b - a) / n, rr = 0.082;
  for (let i = 0; i < n; i++) {
    const s = a + i * w + rr, hex = row(k, 'slate', P, () => N, S, s, w, rr, [0, 1], Math.hypot(half, rise), i + a * 3 + sgn), c = P(s, 0, 0.01);
    for (let j = 0; j < 4; j++) { const u = (j / 4) * TAU, v = ((j + 1) / 4) * TAU, F = (q: number): V3 => add(add(c, S, Math.cos(q) * 0.078), [o[0] * 0.012, Math.sin(q) * 0.078, o[2] * 0.012]), g = add(c, o, 0.012); if ((X ? sgn > 0 : sgn < 0)) k.tri('slate', g, F(u), F(v), [0.25, 0.4], [0.3, 0.42], [0.3, 0.4], hex, [1.1, 0.7, 0.7]); else k.tri('slate', g, F(v), F(u), [0.25, 0.4], [0.3, 0.42], [0.3, 0.4], hex, [1.1, 0.7, 0.7]); }
  }
  const back = X ? [[a, y, mid - sgn * half], [b, y, mid - sgn * half]] : [[mid - sgn * half, y, a], [mid - sgn * half, y, b]], tp = X ? [[a, y + rise, mid], [b, y + rise, mid]] : [[mid, y + rise, a], [mid, y + rise, b]], no: V3 = unit([-o[0] * rise, half, -o[2] * rise]);
  quadN(k, 'slate', [back[0], back[1], tp[1], tp[0]] as V3[], [[0.52, a / 2], [0.52, b / 2], [0.98, b / 2], [0.98, a / 2]], [no, no, no, no], 0xc8c8c8);
  // Mặt dưới mũ + bờ nóc
  quadN(k, 'granite', [X ? [a, y + 0.01, inner] : [inner, y + 0.01, a], X ? [b, y + 0.01, inner] : [inner, y + 0.01, b], P(b, 0, -0.01), P(a, 0, -0.01)], [[a, 0], [b, 0], [b, 0.2], [a, 0.2]], [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], 0x8c8878);
  for (let s = a; s < b - 0.1; s += 4) { const t = Math.min(b, s + 4); if (X) block(k, 'granite', s, y + rise - 0.1, mid - 0.09, t, y + rise + 0.13, mid + 0.09, 0xc8c4b2, { c: 0.04, skip: 'b', step: 2 }); else block(k, 'granite', mid - 0.09, y + rise - 0.1, s, mid + 0.09, y + rise + 0.13, t, 0xc8c4b2, { c: 0.04, skip: 'b', step: 2 }); }
}

