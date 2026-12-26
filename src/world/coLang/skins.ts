import * as THREE from 'three';

/**
 * Ảnh bề mặt nhiều lớp của Di Tích Cổ: màu, pháp tuyến và độ nhám tính thẳng từ một ảnh độ cao (không dùng ảnh ngoài).
 * Mọi ảnh lặp liền mép. Nhiễu nền dựng một lần rồi đọc lại nên cả bộ ảnh chỉ tốn vài phần mười giây.
 */
export interface Skin3 { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture }
/** Số mét một ảnh phủ (UV của lưới tính bằng mét); `tile` và `clay` dùng UV riêng (ô ngói). */
export const SPAN = { ashlar: 4.2, block: 3.2, slab: 2.2, vo: 2.9, lime: 4.4, court: 3, turf: 4.2, floor: 2.4, son: 1.5, chest: 1.3, tile: 1, clay: 1, verdigris: 1.3, bark: 0.9 } as const;
export type SkinId = keyof typeof SPAN;

const N = 1024, M = N - 1;
/** Dãy số cố định theo hạt giống (xorshift). */
export function dice(seed: number) {
  let s = (Math.imul(seed + 1, 2654435761) >>> 0) || 7;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
/** Nhiễu nhiều tầng lặp mép, `fx`, `fy` ô ở tầng đầu; kết quả 0..1, trung bình 0,5. */
function field(fx: number, fy: number, oct: number, seed: number, gain = 0.5): Float32Array {
  const out = new Float32Array(N * N), ix = new Uint16Array(N), wx = new Float32Array(N);
  let amp = 1, sum = 0;
  for (let o = 0, nx = fx, ny = fy; o < oct; o++, nx *= 2, ny *= 2) {
    const R = dice(seed + o * 17), g = new Float32Array(nx * ny), row = new Float32Array(nx + 1);
    for (let i = 0; i < g.length; i++) g[i] = R();
    for (let x = 0; x < N; x++) { const p = (x * nx) / N, i = p | 0, f = p - i; ix[x] = i; wx[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < N; y++) {
      const p = (y * ny) / N, j = p | 0, f = p - j, t = f * f * (3 - 2 * f), a = j * nx, b = ((j + 1) % ny) * nx;
      for (let i = 0; i < nx; i++) row[i] = (g[a + i] + (g[b + i] - g[a + i]) * t) * amp;
      row[nx] = row[0];
      for (let x = 0, k = y * N; x < N; x++, k++) { const i = ix[x]; out[k] += row[i] + (row[i + 1] - row[i]) * wx[x]; }
    }
    sum += amp; amp *= gain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
let noises: { A: Float32Array; B: Float32Array; C: Float32Array; V: Float32Array } | null = null;
/** A: mảng lớn; B: loang vừa; C: hạt mịn; V: vệt dọc. */
const base = () => (noises ??= { A: field(4, 4, 6, 3), B: field(16, 16, 5, 41), C: field(128, 128, 3, 77, 0.6), V: field(64, 4, 4, 113) });
/** Bước mềm 0..1 giữa `a` và `b`. */
const st = (v: number, a: number, b: number) => { const t = v <= a ? 0 : v >= b ? 1 : (v - a) / (b - a); return t * t * (3 - 2 * t); };

/** Một điểm ảnh đang vẽ: màu sRGB 0..255, độ cao 0..1, độ nhám 0..1. */
const P = { r: 0, g: 0, b: 0, h: 0, q: 0.9 };
const put = (r: number, g: number, b: number) => { P.r = r; P.g = g; P.b = b; };
const mixTo = (r: number, g: number, b: number, k: number) => { P.r += (r - P.r) * k; P.g += (g - P.g) * k; P.b += (b - P.b) * k; };
const mul = (k: number) => { P.r *= k; P.g *= k; P.b *= k; };

function tex(d: Uint8Array, n: number, span: number, srgb: boolean, rg = false) {
  const t = new THREE.DataTexture(d as Uint8Array<ArrayBuffer>, n, n, rg ? THREE.RGFormat : THREE.RGBAFormat);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.repeat.set(1 / span, 1 / span); t.needsUpdate = true;
  return t;
}
/** Vẽ một ảnh cạnh `n` điểm; `depth`: độ gồ của pháp tuyến. */
function bake(n: 512 | 1024, span: number, depth: number, paint: (x: number, y: number, i: number) => void): Skin3 {
  const s = N / n, m = n - 1, c = new Uint8Array(n * n * 4), h = new Float32Array(n * n), nm = new Uint8Array(n * n * 4), hn = n >> 1, q = new Uint8Array(hn * hn * 2);
  const u8 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
    paint(x * s, y * s, y * s * N + x * s);
    const o = k * 4; c[o] = u8(P.r); c[o + 1] = u8(P.g); c[o + 2] = u8(P.b); c[o + 3] = 255; h[k] = P.h;
    if (!((x | y) & 1)) { const j = ((y >> 1) * hn + (x >> 1)) * 2; q[j] = 255; q[j + 1] = u8(P.q * 255); }
  }
  const z = 1 / (depth * (n / 512));
  for (let y = 0, k = 0; y < n; y++) {
    const up = ((y + 1) & m) * n, dn = ((y - 1) & m) * n, at = y * n;
    for (let x = 0; x < n; x++, k++) {
      const a = h[at + ((x - 1) & m)] - h[at + ((x + 1) & m)], b = h[dn + x] - h[up + x], l = 127.5 / Math.sqrt(a * a + b * b + z * z), o = k * 4;
      nm[o] = a * l + 127.5; nm[o + 1] = b * l + 127.5; nm[o + 2] = z * l + 127.5; nm[o + 3] = 255;
    }
  }
  return { map: tex(c, n, span, true), normalMap: tex(nm, n, span, false), roughnessMap: tex(q, hn, span, false, true) };
}

// ───────────── Hàng khối xây to nhỏ ─────────────

interface Course { row: Uint8Array; dy: Float32Array; up: Float32Array; dx: Float32Array[]; id: Uint16Array[]; k: Float32Array }
/** Hàng cao `rows` (tỉ lệ), viên dài `w0`..`w1` điểm; thỉnh thoảng một viên bổ đôi theo chiều cao không có ở đây. */
function courses(rows: number[], w0: number, w1: number, seed: number): Course {
  const R = dice(seed), sum = rows.reduce((a, b) => a + b, 0), row = new Uint8Array(N), dy = new Float32Array(N), up = new Float32Array(N), dx: Float32Array[] = [], id: Uint16Array[] = [], k: number[] = [];
  let y = 0, n = 0;
  rows.forEach((h, r) => {
    const a = Math.round((y / sum) * N), b = Math.round(((y += h) / sum) * N);
    for (let p = a; p < b; p++) { row[p] = r; dy[p] = Math.min(p - a, b - 1 - p); up[p] = (p - a) / (b - a); }
    const cuts: number[] = [], start = R() * N; let at = 0;
    while (at < N - w0) { cuts.push(at); at += w0 + R() * (w1 - w0); }
    const scale = N / Math.max(at, 1), D = new Float32Array(N), I = new Uint16Array(N);
    cuts.push(at);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const p = Math.round(cuts[i] * scale), q = Math.round(cuts[i + 1] * scale);
      for (let x = p; x < q; x++) { const t = (x + (start | 0)) & M; D[t] = Math.min(x - p, q - 1 - x); I[t] = n; }
      n++; k.push(R(), R(), R(), R());
    }
    dx.push(D); id.push(I);
  });
  return { row, dy, up, dx, id, k: new Float32Array(k) };
}
/** Khoảng cách tới mạch (điểm ảnh), góc viên bo bán kính `r`. */
const gapDist = (a: number, b: number, r: number) => (a < r && b < r ? r - Math.hypot(r - a, r - b) : Math.min(a, b));

/** Rêu phủ: `k` 0..1. */
function moss(k: number, fine: number, dry: number) { if (k > 0) { const v = 0.6 + fine * 0.8; mixTo((64 + dry * 34) * v, (70 + dry * 20) * v, (38 + dry * 16) * v, k); P.q += (0.98 - P.q) * k; } }

interface Rubble { cell: Uint16Array; col: Uint8Array; row: Uint8Array; gx: number; x: number[]; y: number[]; w: number[]; h: number[]; k: Float32Array }
/** Đá xếp không hàng lối trên lưới `gx` × `gy` ô lặp mép: viên to `sizes` = [rộng, cao, số viên] đặt trước, kẽ còn lại chèn viên nhỏ. */
function rubble(gx: number, gy: number, sizes: number[][], seed: number): Rubble {
  const R = dice(seed), cell = new Int16Array(gx * gy).fill(-1), x: number[] = [], y: number[] = [], w: number[] = [], h: number[] = [], k: number[] = [];
  const cuts = (n: number) => { const v = Array.from({ length: n }, () => 0.8 + R() * 0.4), t = v.reduce((a, b) => a + b, 0); let q = 0; return v.map((e) => { const o = Math.round((q / t) * N); q += e; return o; }); }, X = cuts(gx), Y = cuts(gy);
  const free = (i: number, j: number, a: number, b: number) => { for (let q = 0; q < b; q++) for (let p = 0; p < a; p++) if (cell[((j + q) % gy) * gx + ((i + p) % gx)] >= 0) return false; return true; };
  const lay = (i: number, j: number, a: number, b: number) => { for (let q = 0; q < b; q++) for (let p = 0; p < a; p++) cell[((j + q) % gy) * gx + ((i + p) % gx)] = x.length; x.push(X[i]); y.push(Y[j]); w.push(((X[(i + a) % gx] - X[i]) & M) || N); h.push(((Y[(j + b) % gy] - Y[j]) & M) || N); k.push(R(), R(), R(), R()); };
  for (const [a, b, c] of sizes) for (let t = 0, n = 0; t < 300 && n < c; t++) { const i = (R() * gx) | 0, j = (R() * gy) | 0; if (free(i, j, a, b)) { lay(i, j, a, b); n++; } }
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) if (free(i, j, 1, 1)) { let a = 1; while (a < 3 && free((i + a) % gx, j, 1, 1) && R() < 0.85) a++; lay(i, j, a, 1); }
  const at = (C: number[]) => { const o = new Uint8Array(N); for (let p = 0, i = 0; p < N; p++) { while (i + 1 < C.length && p >= C[i + 1]) i++; o[p] = i; } return o; };
  return { cell: Uint16Array.from(cell), col: at(X), row: at(Y), gx, x, y, w, h, k: new Float32Array(k) };
}
function stone(big: boolean): Skin3 {
  const { A, B, C, V } = base();
  const L = big ? rubble(9, 8, [[4, 2, 2], [3, 2, 3], [2, 2, 3], [3, 1, 5]], 9) : rubble(16, 14, [[5, 2, 5], [4, 2, 7], [3, 2, 7], [2, 2, 8], [4, 1, 7]], 5), jag = big ? 11 : 13;
  return bake(1024, big ? SPAN.block : SPAN.ashlar, big ? 2.4 : 3, (x, y, i) => {
    const c = L.cell[L.row[y] * L.gx + L.col[x]], lx = (x - L.x[c]) & M, ly = (y - L.y[c]) & M, b = c * 4, k0 = L.k[b], k1 = L.k[b + 1], k2 = L.k[b + 2], k3 = L.k[b + 3], j = ((y + 311) & M) * N + ((x + 577) & M), top = ly / L.h[c];
    const d = gapDist(Math.min(lx, L.w[c] - 1 - lx), Math.min(ly, L.h[c] - 1 - ly), 14) - (B[i] - 0.37) * jag - (A[j] > 0.6 ? (A[j] - 0.6) * 60 * k2 : 0), e = st(d, -2, 5), body = st(d, 3, 24);
    P.h = e * (0.56 + k0 * 0.36) + body * 0.12 + (B[i] - 0.5) * 0.9 * e + (C[i] - 0.5) * 0.3 + (lx / L.w[c] - 0.5) * (k3 - 0.5) * 0.5 * e;
    const v = (0.72 + k1 * 0.34) * (0.72 + B[i] * 0.56) * (0.9 + C[j] * 0.2), warm = k2 * k2;           // vài viên ngả vàng nâu, vài viên xám lạnh
    if (big) put((150 + warm * 18) * v, (150 + warm * 6) * v, (147 - warm * 14) * v); else put((134 + warm * 24) * v, (135 + warm * 9) * v, (132 - warm * 14) * v);
    P.q = 0.88 - k0 * 0.08;
    mixTo(168, 166, 146, st(B[j], 0.66, 0.74) * st(C[i], 0.42, 0.6) * 0.5);                       // địa y trắng xám
    mul(1 - 0.24 * st(V[i], 0.54, 0.74) * (0.3 + 0.7 * top));                                       // vệt nước mờ chảy từ mép trên viên
    mul(0.52 + 0.48 * e); if (e < 0.7) mixTo(52, 48, 37, 0.5 * (1 - e));
    const damp = A[i] + (1 - e) * 0.2 + (top - 0.5) * 0.06 + (B[j] - 0.5) * 0.3;                    // rêu bám kẽ và mép trên trước
    const g = st(damp, big ? 0.62 : 0.585, big ? 0.8 : 0.74) * (0.35 + 0.65 * st(C[j], 0.36, 0.58));
    P.h += g * 0.12; moss(g * 0.8, C[i], k1 * 0.6);
  });
}

const PAINT: Record<SkinId, () => Skin3> = {
  ashlar: () => stone(false),
  block: () => stone(true),
  // Đá thanh liền khối: bậc, mũ tường, tượng, bệ cột
  slab: () => {
    const { A, B, C, V } = base();
    return bake(512, SPAN.slab, 2.2, (x, y, i) => {
      const j = ((y + 411) & M) * N + ((x + 177) & M), pit = st(C[j], 0.7, 0.8), crack = Math.abs(A[j] - 0.5) < 0.004 ? 1 : 0;
      P.h = B[i] * 0.9 + C[i] * 0.4 - pit * 0.22 - crack * 0.3;
      const v = 0.68 + B[i] * 0.4 + (C[i] - 0.5) * 0.34; put(164 * v, 163 * v, 155 * v); P.q = 0.8 + C[i] * 0.12;
      mixTo(188, 186, 168, st(B[j], 0.64, 0.74) * 0.4); mul(1 - 0.34 * st(V[i], 0.54, 0.74)); mul(1 - pit * 0.3 - crack * 0.4);
      moss(st(A[i] + (B[j] - 0.5) * 0.5, 0.63, 0.78) * 0.7 * st(C[j], 0.3, 0.56), C[i], 0.5);
    });
  },
  // Gạch vồ cũ: viên non viên già lửa, viên rụng, viên thụt, mốc đen và muối trắng loang từng mảng
  vo: () => {
    const { A, B, C, V } = base(), H = dice(19), L = courses(Array.from({ length: 23 }, () => 0.9 + H() * 0.2), 84, 116, 21);
    return bake(1024, SPAN.vo, 3.6, (x, y, i) => {
      const r = L.row[y], b = L.id[r][x] * 4, k0 = L.k[b], k1 = L.k[b + 1], k2 = L.k[b + 2], k3 = L.k[b + 3], j = ((y + 93) & M) * N + ((x + 611) & M), n = ((y + 540) & M) * N + ((x + 270) & M), gone = k2 > 0.94 ? 0.75 : k2 > 0.84 ? 0.3 : 0, burnt = k3 < 0.14 ? 0.32 : k3 > 0.86 ? -0.16 : 0;
      const d = gapDist(L.dx[r][x], L.dy[y], 7) - (B[i] - 0.4) * 10 - (A[n] > 0.58 ? (A[n] - 0.58) * 44 : 0) - 0.6, e = st(d, 0, 5);
      P.h = e * (0.6 - gone + k0 * 0.42 + (L.up[y] - 0.5) * (k3 - 0.5) * 0.5) + (C[i] - 0.5) * 0.24 + (B[j] - 0.5) * 0.5; P.q = 0.93;
      const v = (0.62 + k1 * 0.46) * (0.7 + B[i] * 0.58) * (1 - burnt); put((132 + k0 * 30) * v, (94 + k0 * 22 + k1 * 8) * v, (76 + k0 * 16 + k1 * 10) * v);
      if (e < 1) mixTo(98, 92, 78, (1 - e) * 0.85); mul(1 - gone * 0.72 - (1 - e) * 0.34);
      mixTo(172, 166, 148, st(B[j] + (A[n] - 0.5) * 0.5, 0.6, 0.76) * 0.42);                         // muối trắng
      mul(1 - 0.34 * st(V[i], 0.5, 0.72) * st(A[j], 0.42, 0.62)); mixTo(40, 41, 32, st(A[j] + (B[i] - 0.5) * 0.5, 0.55, 0.72) * 0.62);
      moss(st(A[i] + (1 - e) * 0.16 + (B[j] - 0.5) * 0.3, 0.57, 0.74) * 0.85 * st(C[j], 0.34, 0.58), C[i], 0.4);
    });
  },
  // Tường quét vôi vàng: phai, ố nước, bong lộ lớp hồ trắng rồi tới gạch
  lime: () => {
    const { A, B, C, V } = base();
    return bake(1024, SPAN.lime, 2.6, (x, y, i) => {
      const j = ((y + 700) & M) * N + ((x + 260) & M), lift = A[i] + (B[j] - 0.5) * 0.22 + (C[i] - 0.5) * 0.05, open = st(lift, 0.672, 0.682), coat = st(lift, 0.63, 0.64) * (1 - open);
      const fade = st(A[j], 0.36, 0.68), v = 0.8 + B[i] * 0.34;
      put((198 - fade * 2) * v, (148 + fade * 20) * v, (78 + fade * 40) * v); P.h = 0.8 + (B[i] - 0.5) * 0.4 + (C[i] - 0.5) * 0.14; P.q = 0.86;
      if (Math.abs(B[j] - 0.5) < 0.006 && A[i] > 0.52) { mul(0.72); P.h -= 0.12; }                     // rạn chân chim
      mixTo(196, 184, 156, coat * 0.8); P.h -= coat * 0.1;
      if (open > 0) {
        const r = (y / 29) | 0, bx = ((x + (r & 1) * 42) % 85) - 42.5, by = (y % 29) - 14.5, e = st(Math.min(42.5 - Math.abs(bx), 14.5 - Math.abs(by)), 1.5, 5), t = 0.7 + ((r * 7 + (((x + (r & 1) * 42) / 85) | 0) * 13) % 10) * 0.035;
        mixTo((100 + e * 34) * t, (84 + e * 2) * t, (66 - e * 2) * t, open); P.h -= open * (0.42 - e * 0.16); P.q = 0.95;
      }
      mul(1 - 0.36 * st(V[i], 0.5, 0.72) * st(A[((y >> 1) & M) * N + x], 0.4, 0.62));                    // vệt nước mưa
      mixTo(70, 66, 46, st(V[j] + (A[j] - 0.5) * 0.5, 0.6, 0.78) * 0.5);                                // rêu đen
    });
  },
  // Gạch Bát Tràng lát sân: mòn mặt, sứt góc, nứt, mạch đất rêu, chỗ đọng ẩm sẫm và bóng
  court: () => {
    const { A, B, C } = base(), R = dice(31), T = 10, W = N / T, k = Array.from({ length: T * T * 5 }, () => R());
    return bake(1024, SPAN.court, 3.2, (x, y, i) => {
      const cx = (x / W) | 0, cy = (y / W) | 0, t = (cy * T + cx) * 5, k0 = k[t], k1 = k[t + 1], k2 = k[t + 2], j = ((y + 402) & M) * N + ((x + 731) & M);
      const lx = x - cx * W - (k[t + 3] - 0.5) * 3, ly = y - cy * W - (k[t + 4] - 0.5) * 3, chip = k2 > 0.72 ? 26 : 9;
      const d = gapDist(Math.min(lx, W - 1 - lx), Math.min(ly, W - 1 - ly), 11) - 1.5 - (B[i] - 0.42) * chip, e = st(d, 0, 5);
      const crack = k1 < 0.22 && Math.abs(A[j] + (B[i] - 0.5) * 0.12 - 0.5) < 0.0045 ? 1 : 0, sunk = k0 > 0.92 ? 0.3 : 0;
      P.h = e * (0.62 + k0 * 0.14 - sunk) + st(d, 4, 40) * 0.05 + (B[i] - 0.5) * 0.5 + (C[i] - 0.5) * 0.24 - crack * 0.25;
      const v = (0.7 + k1 * 0.36) * (0.8 + B[i] * 0.4) * (0.92 + C[j] * 0.16); put((148 + k0 * 18) * v, (121 + k2 * 16) * v, (101 + k2 * 18) * v);
      mixTo(158, 150, 136, st(B[j], 0.46, 0.7) * 0.5); mul(1 - crack * 0.5);                          // bụi, mòn bạc
      mixTo(52, 47, 36, (1 - e) * 0.86); P.q = 0.84 - st(d, 6, 30) * 0.1;
      moss(st(B[j] + (A[i] - 0.5) * 0.9 + (1 - e) * 0.24, 0.62, 0.8) * (0.3 + 0.7 * (1 - e)) * 0.95, C[i], 0.3);
      const wet = st(A[i], 0.57, 0.7); mul(1 - wet * 0.34); P.q -= wet * 0.42 * (0.6 + 0.4 * (1 - st(P.h, 0.5, 0.9)));
    });
  },
  // Đất ẩm, cỏ thấp, lá mục
  turf: () => {
    const { A, B, C } = base(), R = dice(57), blade = new Float32Array(N * N), tone = new Float32Array(N * N);
    for (let n = 0; n < 15000; n++) {
      const a = 1.57 + (R() - 0.5) * 2.4, l = 7 + R() * 17, c = Math.cos(a), s = Math.sin(a), x0 = R() * N, y0 = R() * N, t = R();
      if (A[((y0 | 0) & M) * N + ((x0 | 0) & M)] < 0.36 + R() * 0.16) continue;
      for (let q = 0; q < l; q++) { const w = 1 - q / l, p = (((y0 + s * q) & M) * N) + ((x0 + c * q + (q * q * (t - 0.5)) / 26) & M); if (blade[p] < 0.3 + w * 0.5) { blade[p] = 0.3 + w * 0.5 + t * 0.2; tone[p] = t; if (w > 0.4) { const e = (p & ~M) | ((p + 1) & M); blade[e] = 0.3; tone[e] = t; } } }
    }
    return bake(1024, SPAN.turf, 2.6, (x, y, i) => {
      const j = ((y + 512) & M) * N + ((x + 300) & M), g = st(A[i] + (B[i] - 0.5) * 0.4, 0.33, 0.5), v = 0.62 + B[i] * 0.5 + (C[i] - 0.5) * 0.5;
      put((112 - g * 34) * v, (98 - g * 2) * v, (74 - g * 28) * v); P.h = B[i] * 0.4 + C[i] * 0.4 + g * 0.1; P.q = 0.95;
      mixTo(120, 112, 96, st(C[j], 0.72, 0.8) * (1 - g) * 0.7); mixTo(92, 62, 36, st(B[j], 0.63, 0.7) * st(C[i], 0.5, 0.64) * 0.55);
      const b = blade[i]; if (b > 0) { const t = tone[i], m = 0.6 + b * 0.6; put((78 + t * 60) * m, (96 + t * 34) * m, (44 + t * 22) * m); P.h += b * 0.5; }
      const wet = st(A[j], 0.6, 0.72); mul(1 - wet * 0.3); P.q -= wet * (1 - g) * 0.4;
    });
  },
  // Sàn gỗ lim cũ
  floor: () => {
    const { A, B, C } = base(), G = field(4, 128, 3, 201), R = dice(61), T = 9, H = N / T, k = Array.from({ length: T * 3 }, () => R());
    return bake(512, SPAN.floor, 2.4, (x, y, i) => {
      const r = (y / H) | 0, ly = y - r * H, cut = Math.abs(((x + k[r * 3] * N) & M) - 512), d = Math.min(ly, H - 1 - ly, cut) - (B[i] - 0.5) * 4, e = st(d, 0, 4), gi = ((y + r * 91) & M) * N + ((x + ((k[r * 3 + 1] * N) | 0)) & M), g = G[gi];
      P.h = e * 0.6 + (g - 0.5) * 0.5 + (C[i] - 0.5) * 0.06 - st(d, 0, 40) * 0.05;
      const v = (0.64 + k[r * 3 + 2] * 0.34) * (0.6 + g * 0.8), worn = st(B[i] + (A[i] - 0.5) * 0.8, 0.5, 0.72);
      put(112 * v, 74 * v, 48 * v); mixTo(138 * v, 116 * v, 92 * v, worn * 0.6); mul(0.22 + e * 0.78); P.q = 0.62 + worn * 0.26;
      const nail = Math.hypot(cut - 14, Math.abs(ly - H / 2) - H * 0.26); if (nail < 3.6) { put(34, 30, 28); P.h -= 0.1; }
    });
  },
  // Gỗ sơn son lâu năm: nước sơn xỉn, sứt mảng lộ lớp lót và gỗ, rạn dọc thớ
  son: () => {
    const { A, B, C } = base(), G = field(128, 4, 3, 251);
    return bake(512, SPAN.son, 1.6, (x, y, i) => {
      const j = ((y + 222) & M) * N + ((x + 480) & M), g = G[i], v = 0.74 + B[i] * 0.36 + (g - 0.5) * 0.36, lift = A[j] + (B[i] - 0.5) * 0.34 + (g - 0.5) * 0.34 + (C[i] - 0.5) * 0.1, open = st(lift, 0.6, 0.625), coat = st(lift, 0.565, 0.58) * (1 - open), crack = 1 - st(g, 0.2, 0.27);
      put((116 + B[j] * 16) * v, (42 + B[j] * 12) * v, (33 + B[j] * 9) * v); P.h = 0.7 + (g - 0.5) * 0.22 - open * 0.3 - coat * 0.12 - crack * 0.22; P.q = 0.6 + B[j] * 0.18 + (C[i] - 0.5) * 0.1;
      mixTo(150 * v, 96 * v, 70 * v, coat * 0.7);                                                    // lớp lót son phai
      mixTo(118 * v, 92 * v, 68 * v, open * 0.95); P.q += (open + coat * 0.6) * 0.26; mul(1 - crack * 0.42 - (open > 0.02 && open < 0.7 ? 0.22 : 0)); mixTo(74, 60, 48, st(B[i], 0.56, 0.76) * 0.42);
    });
  },
  // Ván hòm
  chest: () => {
    const { A, B, C } = base(), G = field(4, 128, 3, 291), R = dice(71), T = 5, H = N / T, k = Array.from({ length: T * 2 }, () => R());
    return bake(512, SPAN.chest, 2, (x, y, i) => {
      const r = (y / H) | 0, ly = y - r * H, d = Math.min(ly, H - 1 - ly) - (B[i] - 0.5) * 5, e = st(d, 1, 8), g = G[((y + r * 133) & M) * N + ((x + r * 270) & M)], v = (0.7 + k[r * 2] * 0.36) * (0.6 + g * 0.8);
      put(142 * v, 104 * v, 66 * v); P.h = e * 0.6 + (g - 0.5) * 0.5; mixTo(92, 84, 70, st(A[i], 0.52, 0.72) * 0.5); mul(0.24 + 0.76 * e); mul(1 - 0.3 * st(B[i], 0.58, 0.74)); P.q = 0.8 + C[i] * 0.1;
    });
  },
  tile: () => tiles([70, 116, 108], [150, 128, 74], 0.3, 301),
  clay: () => tiles([104, 86, 70], [84, 84, 62], 0.85, 331),
  // Đồng cổ lên teng xanh
  verdigris: () => {
    const { A, B, C, V } = base();
    return bake(512, SPAN.verdigris, 1.4, (x, y, i) => {
      const j = ((y + 90) & M) * N + ((x + 333) & M), v = 0.7 + B[i] * 0.6, g = st(A[i] + (B[j] - 0.5) * 0.6 + (V[i] - 0.5) * 0.4, 0.52, 0.72);
      put(116 * v, 88 * v, 50 * v); P.q = 0.36 + B[j] * 0.2; P.h = B[i] * 0.3 + C[i] * 0.16; mixTo(74 * v, 118 * v, 98 * v, g * 0.72); P.q += g * 0.36; P.h += g * 0.12; mul(1 - 0.16 * st(C[j], 0.66, 0.8));
    });
  },
  // Vỏ cây già: rạn dọc, sẹo lá, địa y
  bark: () => {
    const { A, B, C } = base(), G = field(32, 8, 4, 371);
    return bake(512, SPAN.bark, 3, (x, y, i) => {
      const g = G[i], j = ((y + 610) & M) * N + ((x + 90) & M), rift = 1 - st(Math.abs(g - 0.5), 0.01, 0.05), v = 0.62 + g * 0.5 + (C[i] - 0.5) * 0.4;
      put(136 * v, 122 * v, 104 * v); P.h = (1 - rift) * 0.6 + B[i] * 0.3 + C[i] * 0.16; mul(1 - rift * 0.55); mixTo(158, 160, 142, st(B[j], 0.6, 0.72) * 0.5); moss(st(A[i], 0.56, 0.72) * 0.55 * st(C[j], 0.36, 0.6), C[i], 0.3); P.q = 0.92;
    });
  },
};
/**
 * Ngói ống: nửa trái ảnh là lòng một ống ngói (u ngang ống), nửa phải là máng ngói âm giữa hai ống; 8 lớp theo chiều dốc.
 * `rgb` men, `old` men đã phai, `bare`: mức mất men (ngói đất nung).
 */
function tiles(rgb: number[], old: number[], bare: number, seed: number): Skin3 {
  const { A, B, C } = base(), R = dice(seed), k = Array.from({ length: 64 }, () => R());
  return bake(512, 1, 2.4, (x, y, i) => {
    const roll = x < 512, r = (y >> 7) & 7, fy = (y & 127) / 128, u = roll ? x / 512 : (x - 512) / 512, t = r * 4 + (roll ? 0 : 2), j = ((y + 133) & M) * N + ((x + 215) & M), v = (0.72 + k[t] * 0.42) * (0.82 + B[i] * 0.36);
    const lip = 1 - st(fy, 0.03, 0.075), aged = Math.max(0, k[t + 1] - 0.45) * 1.3;
    put((rgb[0] + (old[0] - rgb[0]) * aged) * v, (rgb[1] + (old[1] - rgb[1]) * aged) * v, (rgb[2] + (old[2] - rgb[2]) * aged) * v);
    P.h = roll ? 0.5 + (1 - fy) * 0.3 - lip * 0.5 : 0.3 + (1 - fy) * 0.24 + (1 - Math.cos((u - 0.5) * 6.28)) * 0.1; P.h += (C[i] - 0.5) * 0.08; P.q = 0.22 + bare * 0.6 + B[j] * 0.16;
    const chip = st(B[j] + (C[i] - 0.5) * 0.3 + (fy < 0.2 ? 0.08 : 0), 0.62, 0.68) * (0.4 + bare * 0.5); mixTo(126 * v, 92 * v, 70 * v, chip); P.q += chip * 0.4;
    mul(1 - lip * 0.6); if (!roll) mul(0.62 + 0.2 * Math.abs(u - 0.5));
    moss(st(A[i] + (B[j] - 0.5) * 0.5 + (roll ? -0.06 : 0.1) + lip * 0.12, 0.62, 0.8) * 0.8, C[i], 0.5);
  });
}

const done = new Map<SkinId, Skin3>();
/** Bộ ảnh của một bề mặt (vẽ một lần). */
export function skin3(id: SkinId): Skin3 { let s = done.get(id); if (!s) done.set(id, s = PAINT[id]()); return s; }
/** Bỏ ảnh nhiễu nền khi đã vẽ xong mọi bề mặt (khoảng 16 MB). */
export const dropNoise = () => { noises = null; };
