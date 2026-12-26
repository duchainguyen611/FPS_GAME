import type { Halo, Fire } from '../flame';
import { ATLASF } from './foliage';
import { hash, type Face, type Layer, type V3 } from './kit';
import { HALLS, TRUNK, type Prop } from './layout';
import { Mold, Wall } from './mold';
import { ATLAS } from './textures';

/** Đồ vật làm chỗ nấp: hình vừa khít hộp va chạm (layout.ts), lõi đặc tối bên trong để đạn không lọt qua khe. */
const cells = (a: number, b: number, s: number) => { const n = Math.max(1, Math.round((b - a) / s)); return Array.from({ length: n }, (_, i) => [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n]); };
/** Điểm nằm dưới mái nhà vào được (không có tuyết). */
export const indoors = (x: number, z: number) => Object.values(HALLS).some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1);
const FACES: Face[] = ['n', 's', 'e', 'w'];
/** Bốn mặt đứng của một hộp. */
const sides = (k: Mold, x0: number, z0: number, x1: number, z1: number) => FACES.map((f) => ({ w: new Wall(k, f, f === 'n' ? z0 : f === 's' ? z1 : f === 'e' ? x1 : x0), a0: f === 'n' || f === 's' ? x0 : z0, a1: f === 'n' || f === 's' ? x1 : z1 }));
const pick = (list: number[], h: number) => list[Math.floor(h * list.length) % list.length];

/** Thùng gỗ: nan ngang rời nhau, nẹp đứng hai đầu, thanh chéo; chỉ dựng mặt nhìn thấy. */
function crates(k: Mold, p: Prop, y0: number, y1: number) {
  const { x0, z0, x1, z1 } = p, WOOD = [0xead2b0, 0xd8bc98, 0xf2dcbc];
  k.box('planks', x0 + 0.03, y0, z0 + 0.03, x1 - 0.03, y1 - 0.02, z1 - 0.03, 0x3a2b20, { skip: 'b' });
  for (const { w, a0, a1 } of sides(k, x0, z0, x1, z1)) for (const [a, b] of cells(a0, a1, 1.1)) for (const [e, f] of cells(y0, y1, 1.1)) {
    const s = a * 3.1 + e * 7.7 + w.plane, hex = pick(WOOD, hash(s, 1)), n = 5, A = a + 0.008, B = b - 0.008, T = f - 0.012;
    for (let i = 0; i < n; i++) { const y = e + ((T - e) * i) / n + 0.006, h = (T - e) / n - 0.012, c = Math.floor(hash(s, i, 2) * 8) * 0.25 + 0.02, v = hash(s, i, 3) * 2, m = (0.76 + hash(s, i, 4) * 0.3) * (0.72 + 0.28 * Math.min(1, (y - y0) / 0.6)); k.sheet('planks', w.at(w.sg > 0 ? A : B, y, -0.018 + hash(s, i, 5) * 0.008), w.R, B - A, [0, 1, 0], h, [c, v, c + 0.2, v + B - A], hex, [m, m, m * 1.06, m * 1.06], true); }
    for (const [u, q] of [[A, A + 0.1], [B - 0.1, B]]) w.bar('planks', u, q, e, T, -0.016, 0, hex, { ao: 0.72 });
    for (const [u, q] of [[e, e + 0.09], [T - 0.09, T]]) w.bar('planks', A + 0.1, B - 0.1, u, q, -0.016, -0.001, hex, { ao: 0.8 });
    if (hash(s, 8) < 0.45) { const d = hash(s, 9) < 0.5 ? 1 : -1, q = 0.055, yA = e + 0.09, yB = T - 0.09, u0 = d > 0 ? A + 0.1 : B - 0.1, u1 = d > 0 ? B - 0.1 : A + 0.1; w.pane('planks', [w.at(u0, yA, -0.006), w.at(u0 + d * q * 1.4, yA, -0.006), w.at(u1, yB, -0.006), w.at(u1 - d * q * 1.4, yB, -0.006)], w.n, [[0.27, 0], [0.4, 0], [0.4, 1.3], [0.27, 1.3]], hex, [0.86, 0.86, 1, 1]); }
  }
  for (const [a, b] of cells(x0, x1, 1.1)) for (const [c, d] of cells(z0, z1, 1.1)) for (let i = 0; i < 5; i++) { const x = a + 0.01 + ((b - a - 0.02) * i) / 5, w = (b - a - 0.02) / 5 - 0.008, q = Math.floor(hash(x, c, 2) * 8) * 0.25 + 0.02, v = 0.8 + hash(x, c) * 0.25; k.sheet('planks', [x, y1 - 0.012, d - 0.01], [1, 0, 0], w, [0, 0, -1], d - c - 0.02, [q, 0, q + 0.2, d - c], 0xe6ceae, [v, v, v, v]); }
  if (!indoors((x0 + x1) / 2, (z0 + z1) / 2)) k.snowCap(x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03, y1 - 0.014, 0.085, { over: 0.02 });
}

/** Đống gỗ tròn: vỏ sần, đầu gỗ có vân năm, cây to nhỏ xen nhau. */
function logs(k: Mold, p: Prop, y0: number, y1: number, alongX: boolean) {
  const { x0, z0, x1, z1 } = p, S = x0 * 2.3 + z0, span = alongX ? z1 - z0 : x1 - x0, base = alongX ? z0 : x0, l0 = alongX ? x0 : z0, l1 = alongX ? x1 : z1, n = Math.floor(span / 0.27), rr = span / n / 2, rows = Math.max(1, Math.ceil((p.h - 2 * rr) / (1.84 * rr)) + 1), st = (p.h - 2 * rr) / Math.max(1, rows - 1), G = ATLAS.ring;
  k.box('plain', x0 + 0.09, y0, z0 + 0.09, x1 - 0.09, y1 - 0.12, z1 - 0.09, 0x120d0a, { skip: 'b' });
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const outer = j === rows - 1 || i === 0 || i === n - 1, r = rr * (0.96 + hash(i, j, S) * 0.12), o = base + rr + i * 2 * rr, y = y0 + rr + j * st - (rr - r), a = l0 + 0.004 + hash(i, j, S + 1) * 0.09, b = l1 - 0.004 - hash(j, i, S + 2) * 0.09, N = 9, v = 0.76 + hash(i, j, 5) * 0.36, t0 = hash(i, j, 6) * 6, bend = (hash(i, j, 7) - 0.5) * 0.02;
    const pt = (l: number, q: number, m = 1): V3 => { const g = t0 + (q / N) * Math.PI * 2, R = r * m * (0.95 + 0.08 * hash(q % N, i, j)), c = Math.cos(g) * R + (l > l0 + 0.2 && l < l1 - 0.2 ? bend : 0), s = y + Math.sin(g) * R; return alongX ? [l, s, o + c] : [o + c, s, l]; }, nn = (q: number): V3 => { const g = t0 + (q / N) * Math.PI * 2; return alongX ? [0, Math.sin(g), Math.cos(g)] : [Math.cos(g), Math.sin(g), 0]; };
    if (outer) { const cut = [a, (a + b) / 2, b]; for (let s = 0; s < 2; s++) for (let q = 0; q < N; q++) { const A = pt(cut[s], q), B = pt(cut[s], q + 1), C = pt(cut[s + 1], q + 1), D = pt(cut[s + 1], q), u = q * 0.09 + i * 0.3, V = [cut[s] + j * 0.37, cut[s + 1] + j * 0.37]; if (alongX) k.quad('moss', B, A, D, C, [[u + 0.09, V[0]], [u, V[0]], [u, V[1]], [u + 0.09, V[1]]], 0xe2ccb0, [v, v, v, v], [nn(q + 1), nn(q), nn(q), nn(q + 1)]); else k.quad('moss', A, B, C, D, [[u, V[0]], [u + 0.09, V[0]], [u + 0.09, V[1]], [u, V[1]]], 0xe2ccb0, [v, v, v, v], [nn(q), nn(q + 1), nn(q + 1), nn(q)]); } }
    // Đầu gỗ: vành vỏ sẫm, lõi có vân
    const cu = (G[0] + G[2]) / 2, cv = (G[1] + G[3]) / 2, su = (G[2] - G[0]) / 2, sv = (G[3] - G[1]) / 2, w = 0.74 + hash(i, j, 8) * 0.34;
    for (const [l, d] of [[a, -1], [b, 1]]) for (let q = 0; q < N; q++) { const g0 = t0 + (q / N) * 6.2832, g1 = t0 + ((q + 1) / N) * 6.2832, A = pt(l, q), B = pt(l, q + 1), C: V3 = alongX ? [l + d * 0.004, y, o] : [o, y, l + d * 0.004], ua = [cu + Math.cos(g0) * su, cv + Math.sin(g0) * sv], ub = [cu + Math.cos(g1) * su, cv + Math.sin(g1) * sv]; if ((d > 0) === alongX) k.tri('atlas', C, B, A, [cu, cv], ub, ua, 0xffffff, [w, w * 0.9, w * 0.9]); else k.tri('atlas', C, A, B, [cu, cv], ua, ub, 0xffffff, [w, w * 0.9, w * 0.9]); }
  }
  k.snowCap(x0 + 0.1, z0 + 0.1, x1 - 0.1, z1 - 0.1, y1 - 0.02, 0.08, { over: 0.04, step: 0.3, drop: 0.11 });
}

/** Bao tải đay nằm: thân phồng xệ, hai đầu túm, so le từng hàng. */
function sack(k: Mold, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, s: number) {
  const X = x1 - x0 >= z1 - z0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, L = (X ? x1 - x0 : z1 - z0) / 2, W = (X ? z1 - z0 : x1 - x0) / 2, H = (y1 - y0) / 2, U = 6, V = 7, sq = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p;
  const P: V3[][] = Array.from({ length: U + 1 }, (_, i) => { const t = i / U * 2 - 1, e = (1 - Math.abs(t) ** 4.5) ** 0.42, ear = Math.abs(t) > 0.99 ? 0.12 : e; return Array.from({ length: V + 1 }, (_, j) => { const g = (j / V) * Math.PI * 2, d = 1 + (hash(i, j % V, s) - 0.5) * 0.1, c = sq(Math.cos(g), 0.62) * W * Math.max(ear, 0.5 * e + 0.25) * d, q = sq(Math.sin(g), 0.72), y = q * H * ear * (q > 0 ? 0.94 + 0.1 * hash(i, s) : 1), l = t * L * (0.985 + 0.02 * hash(j % V, s, 3)); return X ? [cx + l, cy + y, cz + c] : [cx + c, cy + y, cz + l]; }); });
  const N = P.map((r, i) => r.map((p, j): V3 => { const a = P[Math.min(U, i + 1)][j], b = P[Math.max(0, i - 1)][j], c = P[i][(j + 1) % V], d = P[i][(j + V - 1) % V], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, o = (n[0] * (p[0] - cx) + n[1] * (p[1] - cy) + n[2] * (p[2] - cz)) < 0 ? -1 : 1; return [n[0] * o / l, n[1] * o / l, n[2] * o / l]; }));
  const w = 0.82 + hash(s, 7) * 0.3, K = (p: V3) => w * (0.5 + 0.5 * Math.min(1, (p[1] - y0) / (y1 - y0) * 2)), uo = hash(s, 8), flip = !X;   // bao nằm dọc z: đảo thứ tự đỉnh để mặt quay ra ngoài
  for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], o = flip ? [1, 0, 3, 2] : [0, 1, 2, 3], G = (m: number) => { const [a, b] = q[o[m]]; return { p: P[a][b], n: N[a][b], u: [uo + (a / U) * L * 2, (b / V) * (W + H) * 3.2 + uo] }; }, a = G(0), b = G(1), c = G(2), d = G(3);
    k.quad('plaster', a.p, b.p, c.p, d.p, [a.u, b.u, c.u, d.u], hex, [K(a.p), K(b.p), K(c.p), K(d.p)], [a.n, b.n, c.n, d.n]);
  }
}

/** Chum sành: đáy thon, vai phình, cổ ngắn, miệng loe; nắp vải đỏ buộc lạt. */
function jar(k: Mold, x: number, y: number, z: number, h: number, sx: number, sz: number, s: number, snow: boolean) {
  const hex = pick([0x8c5c40, 0x6c4c3c, 0xa07048, 0x5c5048], hash(s, 1)), R = 0.5, N = 15;
  k.lathe('brick', x, y, z, [[R * 0.6, 0], [R * 0.84, h * 0.2], [R * 0.98, h * 0.44], [R * 0.97, h * 0.64], [R * 0.72, h * 0.81], [R * 0.55, h * 0.87], [R * 0.66, h * 0.93]], N, hex, sx, sz);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + hash(s, 2); k.lathe('brick', x + Math.sin(a) * R * 0.8 * sx, y + h * 0.735, z + Math.cos(a) * R * 0.8 * sz, [[0, 0], [0.036, 0.024], [0, 0.05]], 5, hex); }
  const red = pick([0x9c3028, 0x8a2c30, 0x3c4c74], hash(s, 3)); k.lathe('plaster', x, y, z, [[R * 0.78, h * 0.86], [R * 0.69, h * 0.915], [R * 0.62, h * 0.97], [0, h * 0.985]], 12, red, sx, sz); k.lathe('straw', x, y, z, [[R * 0.73, h * 0.9], [R * 0.72, h * 0.924]], 12, 0xc8a870, sx, sz);
  if (snow) k.lathe('snow', x, y, z, [[R * 0.6, h * 0.965], [R * 0.56, h], [R * 0.3, h + 0.035], [0, h + 0.045]], 10, 0xffffff, sx, sz);
}

/** Thùng gỗ tròn: từng thanh ván một tông, đai sắt nổi, nắp lõm. */
function barrel(k: Mold, X: number, e: number, Z: number, h: number, sx: number, sz: number, s: number, snow: boolean) {
  const N = 15, prof = [[0.84, 0], [0.955, h * 0.26], [1, h * 0.5], [0.955, h * 0.74], [0.84, h]];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, c = Math.floor(hash(i, s) * 8) * 0.25 + 0.03, v = 0.72 + hash(i, s, 2) * 0.4, o = hash(i, s, 3) * 2, m = (a + b) / 2;
    for (let j = 0; j < 4; j++) { const [r0, h0] = prof[j], [r1, h1] = prof[j + 1], P = (t: number, r: number, y: number): V3 => [X + Math.sin(t) * r * sx, e + y, Z + Math.cos(t) * r * sz], n = (t: number): V3 => { const q = m + (t - m) * 0.55; return [Math.sin(q), (r0 - r1) * sx / (h1 - h0), Math.cos(q)]; }; k.quad('planks', P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), [[c, o + h0], [c + 0.19, o + h0], [c + 0.19, o + h1], [c, o + h1]], 0xd8b088, [v * (j ? 1 : 0.68), v * (j ? 1 : 0.68), v, v], [n(a), n(b), n(b), n(a)]); }
  }
  for (const [u, r] of [[0.07, 0.868], [0.3, 0.966], [0.88, 0.886]]) k.lathe('plain', X, e + h * u, Z, [[r + 0.012, 0], [r + 0.013, 0.05]], 15, 0x4a4440, sx, sz);
  k.lathe('planks', X, e + h - 0.035, Z, [[0.8, 0.035], [0.78, 0], [0, 0.001]], 14, 0xb48c68, sx, sz);
  if (snow) k.lathe('snow', X, e + h - 0.03, Z, [[0.8, 0], [0.78, 0.045], [0.45, 0.075 + hash(s, 5) * 0.03], [0, 0.085]], 12, 0xffffff, sx, sz);
}

/** Tường đá xếp khan: từng viên to nhỏ áp bốn mặt, hàng đá mặt, tuyết đọng. */
function drystone(k: Mold, p: Prop, y0: number, y1: number, alongX: boolean) {
  const { x0, z0, x1, z1 } = p, S = x0 + z0 * 3, d = 0.055, HEX = [0xc8c2b8, 0xb0aca6, 0xd2c8b8, 0xa09c98];
  k.box('granite', x0 + d, y0, z0 + d, x1 - d, y1 - 0.1, z1 - d, 0x4c4842, { skip: 'b' });
  for (const { w, a0, a1 } of sides(k, x0 + d, z0 + d, x1 - d, z1 - d)) for (let y = y0 - 0.02, r = 0; y < y1 - 0.14; r++) {
    const h = Math.min(0.22 + hash(r, w.plane, S) * 0.12, y1 - 0.1 - y); let a = a0 - d * 0.7 - hash(r, S, w.plane) * 0.1;
    while (a < a1 + d * 0.5) { const l = 0.27 + hash(a, r, S) * 0.36, b = Math.min(a + l, a1 + d * 0.8), c0 = Math.max(a, a0 - d * 0.8); if (b - c0 > 0.07) w.k.cobble('granite', w.f, w.plane, (c0 + b) / 2, y + h / 2, (b - c0) * 1.06, h * 1.1, d * (0.72 + hash(a, r, 2) * 0.5), pick(HEX, hash(a, r, 3)), S, 6); a += l; }
    y += h;
  }
  for (const [a, b] of cells(alongX ? x0 : z0, alongX ? x1 : z1, 0.52)) {
    const t = y1 - 0.02 - hash(a, S) * 0.035, j = hash(a, S, 2) * 0.02; k.block('granite', alongX ? a + 0.004 : x0 + j, y1 - 0.16, alongX ? z0 + j : a + 0.004, alongX ? b - 0.004 : x1 - j, t, alongX ? z1 - j : b - 0.004, 0.035, pick(HEX, hash(a, 4)), S + a);
  }
  if (!indoors((x0 + x1) / 2, (z0 + z1) / 2)) k.snowCap(x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, y1 - 0.045, 0.11, { over: 0.025, step: 0.36 });
}

export function prop(k: Mold, p: Prop, out: { halos: Halo[]; fires: Fire[] }) {
  const y0 = p.y0 ?? 0, y1 = y0 + p.h, { x0, z0, x1, z1 } = p, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, alongX = x1 - x0 >= z1 - z0, sd = x0 * 2.3 + z0, inside = indoors(cx, cz);
  switch (p.t) {
    case 'crates': crates(k, p, y0, y1); break;
    case 'logs': logs(k, p, y0, y1, alongX); break;
    case 'drystone': drystone(k, p, y0, y1, alongX); break;
    case 'hay':
      k.box('straw', x0 + 0.06, y0, z0 + 0.06, x1 - 0.06, y1 - 0.06, z1 - 0.06, 0x5c4a30, { skip: 'b' });
      for (const [e, f] of cells(y0, y1, 0.42)) for (const [a, b] of cells(x0, x1, 0.9)) for (const [c, d] of cells(z0, z1, 0.9)) {
        const g = 0.008 + hash(a, c, e) * 0.022, hex = pick([0xfff0d0, 0xecd8b0, 0xffe6ba], hash(a, e, c));
        k.block('straw', a + g, e, c + g, b - g, f - 0.01, d - g, 0.05, hex, a + c * 3 + e, 0.7, alongX);
        for (const q of [0.28, 0.72]) { const s = 0.011; if (alongX) { const x = a + (b - a) * q; for (const n of ['n', 's'] as Face[]) new Wall(k, n, n === 'n' ? c + g : d - g).flat('straw', x - s, x + s, e + 0.02, f - 0.03, 0.007, 0x8a6a3c); k.quad('straw', [x - s, f - 0.003, d - g - 0.03], [x + s, f - 0.003, d - g - 0.03], [x + s, f - 0.003, c + g + 0.03], [x - s, f - 0.003, c + g + 0.03], [[0, 0], [0.02, 0], [0.02, 0.8], [0, 0.8]], 0x8a6a3c); } else { const z = c + (d - c) * q; for (const n of ['e', 'w'] as Face[]) new Wall(k, n, n === 'e' ? b - g : a + g).flat('straw', z - s, z + s, e + 0.02, f - 0.03, 0.007, 0x8a6a3c); } }
      }
      k.snowCap(x0 + 0.04, z0 + 0.04, x1 - 0.04, z1 - 0.04, y1 - 0.018, 0.084, { over: 0.02 });
      break;
    case 'jars':
      for (const [a, b] of cells(alongX ? x0 : z0, alongX ? x1 : z1, 0.24)) if (alongX) k.beam('planks', a + 0.004, y0, z0, b - 0.004, y0 + 0.1, z1, 0xb89474); else k.beam('planks', x0, y0, a + 0.004, x1, y0 + 0.1, b - 0.004, 0xb89474);
      for (const [a, b] of cells(x0, x1, 0.62)) for (const [c, d] of cells(z0, z1, 0.62)) jar(k, (a + b) / 2, y0 + 0.1, (c + d) / 2, p.h - 0.1, (b - a) * 0.985, (d - c) * 0.985, a * 3 + c, !inside && hash(a, c, 6) < 0.8);
      break;
    case 'barrels':
      for (const [e, f] of cells(y0, y1, 1.1)) for (const [a, b] of cells(x0, x1, 0.9)) for (const [c, d] of cells(z0, z1, 0.9)) barrel(k, (a + b) / 2, e, (c + d) / 2, f - e, (b - a) / 2 * 0.985, (d - c) / 2 * 0.985, a * 5 + c * 3 + e, !inside && f > y1 - 0.01);
      break;
    case 'sacks':
      cells(y0, y1, 0.3).forEach(([e, f], j, rows) => {
        const half = j % 2, C = cells(alongX ? x0 : z0, alongX ? x1 : z1, 0.84), D = cells(alongX ? z0 : x0, alongX ? z1 : x1, 0.5), L = C[0][1] - C[0][0], A = half ? [[C[0][0], C[0][0] + L * 0.52], ...C.slice(0, -1).map(([a, b]) => [a + L / 2, b + L / 2]), [C[C.length - 1][1] - L * 0.52, C[C.length - 1][1]]] : C;
        for (const [q, [c, d]] of D.entries()) for (const [m, [a, b]] of A.entries()) { if (j < rows.length - 1 && q > 0 && q < D.length - 1 && m > 0 && m < A.length - 1) continue;   // bao nằm giữa đống, không ai thấy
          const s = a * 3.1 + c * 7 + e * 11, hex = pick([0xe6d2ac, 0xd4bc94, 0xf0dcb8, 0xc8b08c], hash(s, 1)); if (alongX) sack(k, a, e - 0.02, c, b, f + 0.03, d, hex, s); else sack(k, c, e - 0.02, a, d, f + 0.03, b, hex, s); }
      });
      k.box('plaster', x0 + 0.12, y0, z0 + 0.12, x1 - 0.12, y1 - 0.09, z1 - 0.12, 0x5a4a34, { skip: 'b' });
      if (!inside) k.snowCap(x0 + 0.09, z0 + 0.09, x1 - 0.09, z1 - 0.09, y1 + 0.004, 0.072, { over: 0.01, step: 0.32, drop: 0.11 });
      break;
    case 'trough': {
      const w = 0.16, W = (l: Layer, a: number, c: number, b: number, d: number) => k.block(l, a, y0, c, b, y1, d, 0.03, 0xd0cac0, a + c, 0.7);
      W('granite', x0, z0, x1, z0 + w); W('granite', x0, z1 - w, x1, z1); W('granite', x0, z0 + w + 0.002, x0 + w, z1 - w - 0.002); W('granite', x1 - w, z0 + w + 0.002, x1, z1 - w - 0.002);
      k.quad('lacquer', [x0 + w, y1 - 0.09, z1 - w], [x1 - w, y1 - 0.09, z1 - w], [x1 - w, y1 - 0.09, z0 + w], [x0 + w, y1 - 0.09, z0 + w], [[0.875, 0.94], [0.875, 0.94], [0.875, 0.94], [0.875, 0.94]], 0x6e8c98);
      for (const [a, b] of [[z0 + w, z0 + 1.1], [z1 - 1.3, z1 - w]]) k.snowCap(x0 + w, a, x1 - w - 0.1, b, y1 - 0.092, 0.05, { over: 0 });
      k.snowCap(x0 + 0.02, z0 + 0.02, x0 + w - 0.01, z1 - 0.02, y1 - 0.006, 0.07, { over: 0.01 }); k.snowCap(x1 - w + 0.01, z0 + 0.4, x1 - 0.02, z1 - 0.9, y1 - 0.006, 0.05, { over: 0.01 });
      break;
    }
    case 'planks': {
      const n = Math.round(p.h / 0.118), D0 = cells(alongX ? z0 : x0, alongX ? z1 : x1, 0.66);
      k.box('planks', x0 + 0.06, y0, z0 + 0.06, x1 - 0.06, y1 - 0.05, z1 - 0.06, 0x2c2018, { skip: 'b' });
      for (let i = 0; i < n; i++) { const cut = (v: number, q: number) => (q === 0 || q === D0.length ? v : v + (hash(i, q, sd + 3) - 0.5) * 0.28), D = D0.map(([c, d], q) => [cut(c, q), cut(d, q + 1)]); D.forEach(([c, d], q) => {   // ván rộng hẹp khác nhau, mạch không thẳng hàng
        const gap = i % 5 === 4 && i < n - 1 ? 0.05 : 0.01, e = y0 + (p.h * i) / n, f = y0 + (p.h * (i + 1)) / n - gap, a = hash(i, sd, q) * 0.055, b = hash(i, sd + 1, q) * 0.055, hex = pick([0xe8cca4, 0xd4b48c, 0xf0d8b4, 0xc8ac8c], hash(i, q, sd)), end = q === 0 || q === D.length - 1, top = i === n - 1, c1 = c + 0.004 + hash(i, q, 5) * 0.012, d1 = d - 0.004 - hash(i, q, 6) * 0.012;
        const skip = alongX ? `bew${top ? '' : 't'}${end ? (q ? 'n' : 's') : 'ns'}` : `bns${top ? '' : 't'}${end ? (q ? 'w' : 'e') : 'ew'}`, R = ATLAS.ring, u0 = R[0] + (R[2] - R[0]) * (0.08 + hash(i, q, 7) * 0.1), v0 = R[1] + (R[3] - R[1]) * (0.12 + hash(i, q, 8) * 0.5), uv = [u0, v0, u0 + (R[2] - R[0]) * 0.72, v0 + (R[3] - R[1]) * 0.24], w = 0.72 + hash(i, q, 9) * 0.36, tone = [0xf0e6d6, 0xd8ccba, 0xc0b4a4, 0xe4d6c0][Math.floor(hash(i, q, 10) * 4)];
        for (const n of (alongX ? ['e', 'w'] : ['n', 's']) as Face[]) { const W = new Wall(k, n, n === 'e' ? x1 - b : n === 'w' ? x0 + a : n === 's' ? z1 - b : z0 + a); k.sheet('atlas', W.at(W.sg > 0 ? c1 : d1, e, 0), W.R, d1 - c1, [0, 1, 0], f - e, uv, tone, [w * 0.8, w * 0.8, w, w]); }   // đầu ván có vân cắt ngang
        if (alongX) k.beam('planks', x0 + a, e, c1, x1 - b, f, d1, hex, { skip }); else k.beam('planks', c1, e, z0 + a, d1, f, z1 - b, hex, { skip });
      }); }
      // Thanh kê giữa các lớp ván cho thoáng: khe hở nằm ngang, đầu thanh ló ra
      for (let i = 4; i < n - 1; i += 5) { const t = y0 + (p.h * (i + 1)) / n; for (const m of [0.14, 0.5, 0.86]) { const c = alongX ? x0 + (x1 - x0) * m : z0 + (z1 - z0) * m; if (alongX) k.beam('planks', c - 0.03, t - 0.05, z0 + 0.01, c + 0.03, t, z1 - 0.01, 0xd8c4a8, { skip: 'tb' }); else k.beam('planks', x0 + 0.01, t - 0.05, c - 0.03, x1 - 0.01, t, c + 0.03, 0xd8c4a8, { skip: 'tb' }); } }
      k.snowCap(x0 + 0.05, z0 + 0.04, x1 - 0.05, z1 - 0.04, y1 - 0.02, 0.085, { over: 0.02 });
      break;
    }
    case 'cart': cart(k, p, y0, y1, cx, cz); break;
    case 'stall': stall(k, p, y0, y1); break;
    case 'bench': {
      // Tủ / quầy gỗ nặng: thân ván đứng, nẹp, mặt dày
      const t = y1 - 0.07;
      k.box('planks', x0 + 0.05, y0, z0 + 0.05, x1 - 0.05, t, z1 - 0.05, 0x3c2e22, { skip: 'b' });
      for (const { w, a0, a1 } of sides(k, x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05)) { k.boards('planks', w.f, w.plane, a0, a1, y0, t, 0xc8a480, { seed: sd, shade: (y) => 0.68 + 0.32 * Math.min(1, y / 0.5) }); w.bar('planks', a0 - 0.02, a1 + 0.02, y0, y0 + 0.12, 0, 0.036, 0x8c6a4c); w.bar('planks', a0 - 0.02, a1 + 0.02, t - 0.1, t, 0, 0.034, 0x9c7858); for (const a of [a0 - 0.02, a1 - 0.06]) w.bar('planks', a, a + 0.08, y0 + 0.12, t - 0.1, 0, 0.034, 0x9c7858); }
      for (const [c, d] of cells(alongX ? z0 : x0, alongX ? z1 : x1, 0.35)) if (alongX) k.beam('planks', x0, t, c + 0.002, x1, y1, d - 0.002, 0xc09870); else k.beam('planks', c + 0.002, t, z0, d - 0.002, y1, z1, 0xc09870);
      if (inside) {
        k.lathe('plain', cx - 0.2, y1, cz, [[0.08, 0], [0.12, 0.05], [0.11, 0.1], [0.05, 0.145], [0.055, 0.155], [0.02, 0.18]], 12, 0x34383a); k.log('plain', [cx - 0.1, y1 + 0.06, cz], [cx - 0.02, y1 + 0.13, cz], 0.012, 5, 0x34383a, 0x222222);
        for (const s of [-1, 1]) k.lathe('brick', cx + 0.2, y1, cz + s * 0.2, [[0.026, 0], [0.042, 0.055], [0.036, 0.056], [0.02, 0.01]], 9, 0xf0e8d8);
        k.lathe('plain', cx + 0.12, y1, cz + 0.62, [[0.05, 0], [0.055, 0.012], [0.02, 0.02], [0.018, 0.1], [0, 0.1]], 10, 0xe8dcc0); out.fires.push({ kind: 'candle', x: cx + 0.12, y: y1 + 0.095, z: cz + 0.62, w: 0.05, h: 0.09, k: 1.1 }); out.halos.push({ x: cx + 0.12, y: y1 + 0.14, z: cz + 0.62, r: 0.55, hex: 0xff9a4a, k: 0.32, flick: 0.8 });
        for (const [o, h, c] of [[-0.55, 0.2, 0x8c5c40], [-0.72, 0.14, 0x5c5048]]) k.lathe('brick', cx + 0.1, y1, cz + o, [[0.05, 0], [0.085, h * 0.4], [0.07, h * 0.75], [0.035, h * 0.88], [0.045, h]], 11, c);
      } else k.snowCap(x0 + 0.03, z0 + 0.03, x1 - 0.03, z1 - 0.03, y1 - 0.004, 0.09, { over: 0.02 });
      break;
    }
    case 'peach': peach(k, p, y0, y1, cx, cz, sd); break;
    case 'pot': break;
    case 'lamp': {
      // Đèn đá: chân bệ, thân vát, lồng đèn khung gỗ giấy dó, mái đá đội tuyết
      k.block('granite', x0, y0, z0, x1, y0 + 0.24, z1, 0.03, 0xc0bab0, sd, 0.66); k.block('granite', x0 + 0.055, y0 + 0.24, z0 + 0.055, x1 - 0.055, y0 + 2.08, z1 - 0.055, 0.035, 0xccc6bc, sd + 1, 0.8); k.block('granite', x0 + 0.005, y0 + 2.08, z0 + 0.005, x1 - 0.005, y0 + 2.2, z1 - 0.005, 0.025, 0xc4beb4, sd + 2);
      const i = 0.055;
      k.box('glow', x0 + i, y0 + 2.2, z0 + i, x1 - i, y0 + 2.68, z1 - i, 0xffc06a, { skip: 'tb' });
      for (const x of [x0 + 0.02, x1 - 0.06]) for (const z of [z0 + 0.02, z1 - 0.06]) k.beam('planks', x, y0 + 2.2, z, x + 0.04, y0 + 2.68, z + 0.04, 0x6a4c38, { skip: 'tb' });
      for (const { w, a0, a1 } of sides(k, x0 + i, z0 + i, x1 - i, z1 - i)) { w.bar('planks', (a0 + a1) / 2 - 0.009, (a0 + a1) / 2 + 0.009, y0 + 2.2, y0 + 2.68, 0, 0.012, 0x5a4030); w.bar('planks', a0, a1, y0 + 2.43, y0 + 2.448, 0, 0.01, 0x5a4030); }
      k.lathe('granite', cx, y0 + 2.68, cz, [[0.3, 0], [0.31, 0.03], [0.2, 0.13], [0.07, 0.2], [0, 0.21]], 4, 0xc0bab0); k.lathe('snow', cx, y0 + 2.71, cz, [[0.29, 0], [0.27, 0.05], [0.15, 0.155], [0.05, 0.235], [0, 0.245]], 8, 0xffffff);
      out.halos.push({ x: cx, y: y0 + 2.44, z: cz, r: 0.95, hex: 0xffa850, k: 0.34, flick: 0.25 });
      break;
    }
  }
}

/** Xe thồ: thùng gỗ ván rời, bánh nan hoa hai bên, chất đầy bao. */
function cart(k: Mold, p: Prop, y0: number, y1: number, cx: number, cz: number) {
  const { x0, z0, x1, z1 } = p;
  k.box('planks', x0 + 0.12, y0 + 0.3, z0 + 0.14, x1 - 0.12, y1 - 0.12, z1 - 0.14, 0x3c2e22);
  for (const { w, a0, a1 } of sides(k, x0 + 0.1, z0 + 0.12, x1 - 0.1, z1 - 0.12)) for (let i = 0; i < 3; i++) w.bar('planks', a0, a1, y0 + 0.28 + i * 0.165, y0 + 0.435 + i * 0.165, -0.02, 0.004 + hash(i, a0) * 0.012, 0xb08a68);
  k.beam('planks', x0, y0 + 0.77, z0 + 0.06, x1, y0 + 0.83, z0 + 0.16, 0x9a7656); k.beam('planks', x0, y0 + 0.77, z1 - 0.16, x1, y0 + 0.83, z1 - 0.06, 0x9a7656);
  for (const z of [z0 + 0.05, z1 - 0.05]) {
    const R = 0.44, y = y0 + R, N = 20;
    for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2, P = (t: number, r: number): V3 => [cx + Math.cos(t) * r, y + Math.sin(t) * r, z]; k.log('moss', P(a, R - 0.045), P(b, R - 0.045), 0.042, 6, 0xa88464, -1); if (i % 2 === 0) k.log('planks', P(a, 0.05), P(a, R - 0.06), 0.02, 5, 0xa88464, -1); }
    k.log('planks', [cx, y, z - 0.05], [cx, y, z + 0.05], 0.085, 10, 0x6a5040, 0x3a2e26); k.log('plain', [cx, y, z - 0.055], [cx, y, z + 0.055], 0.035, 8, 0x2a2725, 0x2a2725);
  }
  for (const s of [x0 + 0.08, x1 - 0.2]) k.beam('planks', s, y0, cz - 0.4, s + 0.1, y0 + 0.3, cz + 0.4, 0x9a7656);
  for (const [a, b] of cells(x0, x1, 0.6)) for (const [c, d] of cells(z0 + 0.06, z1 - 0.06, 0.74)) for (const [e, f] of cells(y0 + 0.8, y1, 0.28)) sack(k, a, e - 0.02, c, b, f + 0.015, d, pick([0xe6d2ac, 0xd4bc94], hash(a, c, e)), a * 5 + c * 3 + e);
  k.snowCap(x0 + 0.1, z0 + 0.12, x1 - 0.1, z1 - 0.12, y1 - 0.045, 0.08, { over: 0, step: 0.34, drop: 0.06 });
}

/** Sạp hàng: bàn phủ thổ cẩm chạm đất, mẹt quả, chồng vải, nồi gốm, túi thuốc lá rừng. */
function stall(k: Mold, p: Prop, y0: number, y1: number) {
  const { x0, z0, x1, z1 } = p, t = y1 - 0.26, i = z0 > 0 ? 0 : 2;
  k.box('plain', x0 + 0.03, y0, z0 + 0.03, x1 - 0.03, t, z1 - 0.03, 0x2c1418, { skip: 'b' });
  for (const { w, a0, a1 } of sides(k, x0, z0, x1, z1)) {
    // Vải rủ gợn sóng: nhiều dải hẹp nhô lùi so le
    const n = Math.round((a1 - a0) / 0.1), O = (j: number) => -0.02 + Math.sin(j * 1.9 + a0) * 0.012 + (hash(j, a0) - 0.5) * 0.008;
    for (let r = 0; r < 2; r++) { const uv = ATLAS.brocade[i + r], u = (a: number) => uv[0] + (uv[2] - uv[0]) * Math.min(1, (a - a0) / 4), ya = y0 + 0.02 + r * (t - y0 - 0.02) / 2, yb = y0 + 0.02 + (r + 1) * (t - y0 - 0.02) / 2; for (let j = 0; j < n; j++) { const a = a0 + ((a1 - a0) * j) / n, b = a0 + ((a1 - a0) * (j + 1)) / n, s = r ? 0.5 : 1, m = 0.82 + (O(j + 1) - O(j)) * 9, [A, B, ja, jb] = w.sg > 0 ? [a, b, j, j + 1] : [b, a, j + 1, j]; k.quad('atlas', w.at(A, ya, O(ja) * 1), w.at(B, ya, O(jb) * 1), w.at(B, yb, O(jb) * s), w.at(A, yb, O(ja) * s), [[u(A), uv[1]], [u(B), uv[1]], [u(B), uv[3]], [u(A), uv[3]]], 0xffffff, [m * (r ? 1 : 0.8), m * (r ? 1 : 0.8), m, m]); } }
  }
  for (const [c, d] of cells(z0, z1, 0.3)) k.beam('planks', x0, t, c + 0.002, x1, t + 0.045, d - 0.002, 0xd8b48c);
  const T = t + 0.045;
  for (const [a, b] of cells(x0 + 0.05, x1 - 0.05, 0.46)) for (const [c, d] of cells(z0 + 0.05, z1 - 0.05, 0.5)) {
    const X = (a + b) / 2, Z = (c + d) / 2, r = hash(a, c, 6), s = a * 7 + c * 3;
    if (r < 0.42) {   // mẹt tre đầy quả
      k.lathe('straw', X, T, Z, [[0.14, 0], [0.205, 0.075], [0.215, 0.08], [0.2, 0.082], [0.13, 0.045]], 14, 0xd0a870);
      const fr = pick([0xc23a28, 0xdc8a2c, 0x8aa044, 0xd8b84c], hash(a, c, 7));
      for (let q = 0; q < 10; q++) { const g = q * 2.4, m = q < 7 ? 0.115 : q < 9 ? 0.05 : 0, y = T + (q < 7 ? 0.05 : q < 9 ? 0.1 : 0.135), v = 0.038 + hash(q, s) * 0.006; k.lathe('plain', X + Math.cos(g) * m, y, Z + Math.sin(g) * m, [[v * 0.7, v * 0.2], [v, v], [0, v * 1.9]], 6, fr); }
    } else if (r < 0.72) {   // chồng vải thổ cẩm gấp
      for (let q = 0; q < 4; q++) { const o = (hash(q, s) - 0.5) * 0.03; k.block('plaster', a + 0.05 + o, T + q * 0.048, c + 0.07, b - 0.05 + o, T + 0.045 + q * 0.048, d - 0.07, 0.014, [0x9c2844, 0x2c4c84, 0xe0a83c, 0x3c7a68, 0x5c3a74][(q + Math.floor(r * 40)) % 5], s + q); }
    } else k.lathe('brick', X, T, Z, [[0.07, 0], [0.115, 0.055], [0.12, 0.09], [0.09, 0.145], [0.05, 0.17], [0.062, 0.195], [0.055, 0.196]], 12, pick([0x7c8c94, 0x9c6444, 0xe0d8c8], hash(a, c, 8)));
  }
}

/** Cây đào trong bồn đá: thân đúng bằng hộp chặn, cành cong và chùm hoa trên 2,1 m. */
function peach(k: Mold, p: Prop, y0: number, y1: number, cx: number, cz: number, sd: number) {
  const { x0, z0, x1, z1 } = p, w = 0.2;
  for (const [a, c, b, d] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0 + w + 0.002, x0 + w, z1 - w - 0.002], [x1 - w, z0 + w + 0.002, x1, z1 - w - 0.002]]) { const X = b - a > d - c; for (const [e, f] of cells(X ? a : c, X ? b : d, 0.52)) for (const [g, h] of cells(y0, y1, 0.35)) k.block('granite', X ? e + 0.004 : a, g, X ? c : e + 0.004, X ? f - 0.004 : b, h - 0.006, X ? d : f - 0.004, 0.022, pick([0xc4beb4, 0xb4aea6, 0xd0c8ba], hash(e, g, c)), e + g, g < 0.1 ? 0.62 : 0.9); }
  k.quad('straw', [x0 + w, y1 - 0.08, z1 - w], [x1 - w, y1 - 0.08, z1 - w], [x1 - w, y1 - 0.08, z0 + w], [x0 + w, y1 - 0.08, z0 + w], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], 0x4a3c30);
  k.snowCap(x0 + w, z0 + w, x1 - w, z1 - w, y1 - 0.1, 0.11, { over: 0, step: 0.22 }); k.snowCap(x0 + 0.02, z0 + 0.02, x1 - 0.5, z0 + w - 0.02, y1 - 0.01, 0.06, { over: 0.01 }); k.snowCap(x0 + 0.02, z0 + 0.5, x0 + w - 0.02, z1 - 0.02, y1 - 0.01, 0.06, { over: 0.01 });
  const limb = (pts: V3[], r0: number, r1: number, seg: number) => { for (let i = 0; i + 1 < pts.length; i++) k.log('moss', pts[i], pts[i + 1], r0 + ((r1 - r0) * i) / (pts.length - 1), seg, 0xa88c7c, -1); };
  const top = TRUNK.top; limb([[cx, y1 - 0.1, cz], [cx + 0.012, y1 + 0.5, cz - 0.01], [cx - 0.015, y1 + 1, cz + 0.012], [cx, top + 0.1, cz]], TRUNK.half, 0.115, 10); k.lathe('moss', cx, y1 - 0.09, cz, [[0.2, 0], [0.135, 0.12]], 10, 0xa08474);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + sd, l = 0.75 + hash(i, sd) * 0.8, y = top - 0.05 + hash(i, sd, 2) * 0.2, up = 0.5 + hash(i, sd, 3) * 0.85, P = (t: number): V3 => [cx + Math.cos(a + t * 0.5) * l * t, y + up * (t ** 0.72) , cz + Math.sin(a + t * 0.5) * l * t], pts = [0, 0.3, 0.6, 1].map(P);
    limb(pts, 0.055, 0.016, 6);
    for (let q = 0; q < 3; q++) { const o = P(0.45 + q * 0.2), g = a + (q % 2 ? 1 : -1) * (0.7 + hash(i, q) * 0.5), m = 0.32 + hash(q, i) * 0.25; k.log('moss', o, [o[0] + Math.cos(g) * m, o[1] + 0.12 + hash(i, q, 4) * 0.2, o[2] + Math.sin(g) * m], 0.011, 4, 0xa08474, -1); }
    // Chùm hoa: thẻ ảnh cắt trong suốt, xoay mọi hướng quanh cành
    for (let q = 0; q < 15; q++) {
      const t = 0.32 + hash(i, q, sd) * 0.8, c = P(t), s = 0.2 + hash(q, i, 4) * 0.17, g = hash(i, q, 5) * 6.28, e = (hash(i, q, 6) - 0.5) * 1.8, o = (n: number) => (hash(i * 31 + q, n, sd) - 0.5) * 0.46, C: V3 = [c[0] + o(1), Math.max(top + 0.12 + s * 0.6, c[1] + o(2)), c[2] + o(3)], U: V3 = [Math.cos(g), 0, Math.sin(g)], V: V3 = [-Math.sin(g) * Math.sin(e), Math.cos(e), Math.cos(g) * Math.sin(e)], cell = ATLASF.blossom[(i + q) % 2], v = 0.86 + 0.3 * hash(i, q, 9), N: V3 = [(C[0] - cx) * 0.5, 0.75, (C[2] - cz) * 0.5], L = Math.hypot(...N), nn: V3 = [N[0] / L, N[1] / L, N[2] / L];
      const Q = (x: number, yy: number): V3 => [C[0] + U[0] * x * s + V[0] * yy * s, C[1] + V[1] * yy * s, C[2] + U[2] * x * s + V[2] * yy * s]; k.quad('grass', Q(-1, -1), Q(1, -1), Q(1, 1), Q(-1, 1), [[cell[0], cell[1]], [cell[2], cell[1]], [cell[2], cell[3]], [cell[0], cell[3]]], 0xffffff, [v, v, v, v], [nn, nn, nn, nn]);
    }
  }
}

/** Dây cờ vải và đèn giấy căng ngang sân chợ, thấp nhất 3,3 m (cao hơn đầu người nhảy). */
export function bunting(k: Mold, halos: Halo[]) {
  const lines: [V3, V3][] = [
    [[-7, 4.15, 11], [7, 4.15, 13.5]], [[-7, 4.15, 16.5], [7, 4.15, 14.5]], [[-7, 4.15, -11], [7, 4.15, -13.5]], [[-7, 4.15, -16.5], [7, 4.15, -14.5]],
    [[-7, 3.55, 2.5], [-3.2, 3.5, 5.8]], [[7, 3.55, -2.5], [3.2, 3.5, -5.8]],
  ];
  lines.forEach(([a, b], li) => {
    const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.42), sag = li < 4 ? 0.45 : 0.1;
    const at = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) {
      const p = at(i / n), q = at((i + 1) / n);
      k.log('plain', p, q, 0.011, 3, 0x3a2c22, -1);
      if (li % 2 === 0) {
        // Mảnh vải may tay: bạc màu, hơi vặn theo gió, mép dưới cong
        const hex = [0xb84038, 0xd8a848, 0x4a7c68, 0x44688c, 0xdcd4c4][i % 5], tw = (hash(i, li) - 0.5) * 0.16, m: V3 = [(p[0] + q[0]) / 2 + 0.03 + tw * 0.4, Math.min(p[1], q[1]) - 0.27 - hash(i, li, 2) * 0.05, (p[2] + q[2]) / 2 + 0.05 + tw], c: V3 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.1, (p[2] + q[2]) / 2 + tw * 0.7];
        for (const [x, y, z] of [[p, c, q], [p, m, c], [c, m, q]] as V3[][]) { k.tri('plaster', x, y, z, [x[0], x[1]], [y[0], y[1]], [z[0], z[1]], hex); k.tri('plaster', z, y, x, [z[0], z[1]], [y[0], y[1]], [x[0], x[1]], hex, [0.8, 0.8, 0.8]); }
      } else if (i % 4 === 2) {
        const hex = i % 8 === 2 ? 0xff8248 : 0xffbe5c;
        k.lathe('glow', p[0], p[1] - 0.36, p[2], [[0.05, 0], [0.128, 0.06], [0.155, 0.165], [0.128, 0.27], [0.05, 0.33]], 12, hex);
        for (const [y, r] of [[-0.05, 0.055], [-0.365, 0.052]]) k.lathe('plain', p[0], p[1] + y, p[2], [[r, 0], [r, 0.028], [0, 0.03]], 10, 0x4a2c1c);
        if (li < 4) k.log('plain', [p[0], p[1] - 0.39, p[2]], [p[0], p[1] - 0.53, p[2]], 0.012, 4, 0xa83428, -1);   // hai dây thấp: không tua, đèn cao hơn đầu người nhảy
        halos.push({ x: p[0], y: p[1] - 0.21, z: p[2], r: 0.5, hex, k: 0.16, flick: 0.2 });
      }
    }
  });
}
