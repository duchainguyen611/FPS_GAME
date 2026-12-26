import * as THREE from 'three';

/**
 * Bề mặt riêng của mỏ Khe Vọng, tính bằng code lúc dựng map; lặp liền mép. Số: mét một ảnh phủ.
 * `dirt`, `granite`, `stone`: tên lớp dùng chung với cliffs.ts; các tên còn lại là lớp riêng của đồ trong sân (parts.ts).
 */
export const MINE_TILE = { stone: 6, dirt: 5, granite: 5, gravel: 1.7, tin: 2, rust: 1.6, wood: 1.3 } as const;
export type Mine = keyof typeof MINE_TILE;
/** Ảnh màu kèm ảnh pháp tuyến, độ nhám (nếu bề mặt cần): mức Cao dùng cả ba, mức thấp chỉ dùng màu. */
export interface MineSkin { map: THREE.Texture; normalMap?: THREE.Texture; roughnessMap?: THREE.Texture }

export const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Chuyển mềm 0..1 khi `v` đi từ a tới b (a > b thì ngược lại). */
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Dãy số giả ngẫu nhiên cố định theo hạt giống. */
export function rng(seed: number) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Nhiễu nhiều tầng 0..1 cho cả ảnh n × n một lượt, lặp liền mép; `fx`, `fy`: số ô ở tầng đầu. */
export function field(n: number, fx: number, fy: number, seed: number, oct: number): Float32Array {
  const out = new Float32Array(n * n), I = new Int32Array(n), K = new Int32Array(n), U = new Float32Array(n); let amp = 0.5, sum = 0;
  for (let o = 0; o < oct; o++, amp *= 0.5) {
    const nx = fx << o, ny = fy << o, r = rng(seed * 31 + o + 1), L = new Float32Array(nx * ny), row = new Float32Array(nx); sum += amp;
    for (let i = 0; i < L.length; i++) L[i] = r();
    for (let x = 0; x < n; x++) { const p = (x * nx) / n, i = Math.floor(p), u = p - i; I[x] = i % nx; K[x] = (i + 1) % nx; U[x] = u * u * (3 - 2 * u); }
    for (let y = 0, q = 0; y < n; y++) {
      const p = (y * ny) / n, j = Math.floor(p), w = p - j, t = w * w * (3 - 2 * w), a = (j % ny) * nx, b = ((j + 1) % ny) * nx;
      for (let i = 0; i < nx; i++) row[i] = (L[a + i] + (L[b + i] - L[a + i]) * t) * amp;
      for (let x = 0; x < n; x++) { const v = row[I[x]]; out[q++] += v + (row[K[x]] - v) * U[x]; }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}
function texture(d: Uint8Array, n: number, id: Mine, color: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / MINE_TILE[id], 1 / MINE_TILE[id]); t.needsUpdate = true; return t;
}
/** Tô từng điểm ảnh: `f` ghi r, g, b (0..255) vào `c`. */
function paint(n: number, id: Mine, f: (i: number, c: number[]) => void, color = true) {
  const d = new Uint8Array(n * n * 4), c = [0, 0, 0];
  for (let i = 0, q = 0; i < n * n; i++, q += 4) { f(i, c); d[q] = c[0] > 255 ? 255 : c[0]; d[q + 1] = c[1] > 255 ? 255 : c[1]; d[q + 2] = c[2] > 255 ? 255 : c[2]; d[q + 3] = 255; }
  return texture(d, n, id, color);
}
/** Ảnh pháp tuyến từ độ cao; `k`: độ dốc. */
function normals(h: Float32Array, n: number, id: Mine, k: number) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0, q = 0; y < n; y++) {
    const up = ((y + 1) % n) * n, dn = ((y + n - 1) % n) * n, r = y * n;
    for (let x = 0; x < n; x++, q += 4) {
      const dx = (h[r + (x ? x - 1 : n - 1)] - h[r + (x + 1 < n ? x + 1 : 0)]) * k, dy = (h[dn + x] - h[up + x]) * k, l = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      d[q] = 128 + dx * l; d[q + 1] = 128 + dy * l; d[q + 2] = 128 + l; d[q + 3] = 255;
    }
  }
  return texture(d, n, id, false);
}
/** Vết nứt: đường gấp khúc đi ngẫu nhiên, nhánh nhỏ; cộng vào mảng `m` (0..1). */
function cracks(m: Float32Array, n: number, count: number, seed: number, len: number) {
  const r = rng(seed);
  const walk = (x: number, y: number, a: number, l: number, w: number, depth: number) => {
    for (let i = 0; i < l; i++) {
      a += (r() - 0.5) * 0.7; x += Math.cos(a); y += Math.sin(a);
      const k = w * (1 - i / l);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const q = (((Math.round(y) + dy) % n + n) % n) * n + (((Math.round(x) + dx) % n + n) % n), v = k * (dx || dy ? 0.42 : 1); if (v > m[q]) m[q] = v; }
      if (depth && r() < 0.012) walk(x, y, a + (r() < 0.5 ? -1 : 1) * (0.6 + r() * 0.6), l * 0.35, w * 0.7, depth - 1);
    }
  };
  for (let i = 0; i < count; i++) walk(r() * n, r() * n, r() * 6.3, len * (0.5 + r()), 0.55 + r() * 0.45, 2);
}

const MAKE: Record<Mine, () => MineSkin> = {
  // Đá phiến của vách: vỉa nằm ngang lượn nhẹ, khe nứt sẫm
  stone: () => {
    const n = 512, w = field(n, 4, 4, 61, 4), v = field(n, 16, 16, 71, 4), e = field(n, 7, 7, 81, 4);
    return { map: paint(n, 'stone', (i, c) => { const y = Math.floor(i / n), band = Math.sin((y / n) * Math.PI * 18 + w[i] * 9) * 0.5 + 0.5, k = (0.62 + band * 0.22 + v[i] * 0.42) * (0.78 + 0.22 * Math.min(1, Math.abs(e[i] - 0.5) / 0.02)); c[0] = 178 * k; c[1] = 176 * k; c[2] = 172 * k; }) };
  },
  // Đất đá than ẩm: nền đất nhiều cỡ hạt, cát thô theo mảng, nứt chân chim, sỏi và mạt than lẫn vào đất (độ đậm lớn do màu đỉnh lo, ground.ts)
  dirt: () => {
    const n = 1024, a = field(n, 3, 3, 11, 4), b = field(n, 20, 20, 17, 4), f = field(n, 210, 210, 19, 2), h = new Float32Array(n * n), tone = new Float32Array(n * n), warm = new Float32Array(n * n), m = new Float32Array(n * n), r = rng(23);
    cracks(m, n, 11, 29, 240);
    for (let i = 0; i < h.length; i++) { const g = (f[i] - 0.5) * (0.35 + 0.65 * smooth(0.4, 0.62, a[i])); tone[i] = g * 0.62 - m[i] * 0.3; h[i] = a[i] * 0.6 + b[i] * 0.7 + g * 0.34 - m[i] * 0.16; }
    for (let s = 0; s < 4800; s++) {
      const big = r() ** 9, R = 0.9 + big * 6 + r() * 0.8, cx = Math.floor(r() * n), cy = Math.floor(r() * n), e = 0.6 + r() * 0.4, an = r() * 3.14, ca = Math.cos(an), sa = Math.sin(an), t = r() < 0.45 ? -0.08 - r() * 0.2 : 0.03 + r() * 0.2, wm = (r() - 0.45) * 0.22, H = 0.04 + R * 0.02, q = Math.ceil(R), w1 = r() * 6, w2 = r() * 6;
      for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) {
        const u = (x * ca + y * sa) / R, v = (y * ca - x * sa) / (R * e), rr = u * u + v * v; if (rr > 1.4) continue; const an2 = R > 2.4 ? Math.atan2(v, u) : 0, d = R > 2.4 ? rr * (1.25 + 0.3 * Math.sin(an2 * 3 + w1) + 0.22 * Math.sin(an2 * 5 + w2)) : rr * 1.2; if (d > 1) continue;   // hạt nhỏ khỏi tính góc
        const i = ((cy + y + n) % n) * n + ((cx + x + n) % n), k = Math.min(0.92, (1 - d) * 2.6);
        h[i] += H * Math.sqrt(1 - d); tone[i] += (t - tone[i]) * k; warm[i] += (wm - warm[i]) * k;
      }
    }
    const wet = (i: number) => smooth(0.5, 0.36, a[i]);
    return {
      map: paint(n, 'dirt', (i, c) => { const w = wet(i), k = (0.84 + (b[i] - 0.5) * 0.62 + (a[i] - 0.5) * 0.1 + tone[i]) * (1 - w * 0.04), g = 1 + warm[i] * 0.3; c[0] = 196 * k * g; c[1] = 191 * k; c[2] = (183 + w * 6) * k * (2 - g); }),
      normalMap: normals(h, n, 'dirt', 2.6),
      roughnessMap: paint(n / 2, 'dirt', (j, c) => { const i = (j % 512) * 2 + ((j >> 9) << 11); c[0] = 0; c[1] = 255 * clamp(0.93 - wet(i) * 0.18 - Math.abs(tone[i]) * 0.35 + (b[i] - 0.5) * 0.3); c[2] = 0; }, false),
    };
  },
  // Bê tông cũ: loang nước, rỗ, trơ cốt liệu, nứt chân chim (mạch tấm vẽ riêng bằng hình)
  granite: () => {
    const n = 1024, a = field(n, 3, 3, 111, 5), s = field(n, 20, 3, 121, 2), b = field(n, 90, 90, 127, 2), m = new Float32Array(n * n), r = rng(131);
    cracks(m, n, 9, 133, 420);
    for (let i = 0; i < 1500; i++) { const R = 0.7 + r() ** 4 * 5, x = Math.floor(r() * n), y = Math.floor(r() * n), q = Math.ceil(R); for (let v = -q; v <= q; v++) for (let u = -q; u <= q; u++) if (u * u + v * v < R * R) m[((y + v + n) % n) * n + ((x + u + n) % n)] = Math.max(0.35, m[((y + v + n) % n) * n + ((x + u + n) % n)]); }
    return { map: paint(n, 'granite', (i, c) => { const stain = smooth(0.52, 0.7, a[i]), k = (0.8 + (a[i] - 0.5) * 0.35 + (s[i] - 0.5) * 0.24 + (b[i] - 0.5) * 0.34) * (1 - stain * 0.2) * (1 - m[i] * 0.72); c[0] = 226 * k; c[1] = (223 - stain * 4) * k; c[2] = (214 - stain * 16) * k; }) };
  },
  // Đá dăm: mỗi viên một ô Voronoi to nhỏ khác nhau, mặt nghiêng riêng, nhiều chỗ lấp cám vụn; dùng cho đá ba lát, than cám
  gravel: () => {
    const n = 512, G = 36, r = rng(211), P = new Float32Array(G * G * 6), h = new Float32Array(n * n), id = new Uint16Array(n * n), f = field(n, 64, 64, 217, 2), dust = field(n, 5, 5, 219, 4);
    for (let i = 0; i < G * G; i++) { P[i * 6] = r() * 0.86; P[i * 6 + 1] = r() * 0.86; P[i * 6 + 2] = 0.55 + r() * 0.5; P[i * 6 + 3] = (r() - 0.5) * 1.4; P[i * 6 + 4] = (r() - 0.5) * 1.4; P[i * 6 + 5] = r(); }
    for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q++) {
      const px = (x * G) / n, py = (y * G) / n, ci = Math.floor(px), cj = Math.floor(py); let d1 = 9, d2 = 9, best = 0, bx = 0, by = 0;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const k = ((j + G) % G) * G + ((i + G) % G), dx = px - i - P[k * 6], dy = py - j - P[k * 6 + 1], d = (dx * dx + dy * dy) * (0.55 + P[k * 6 + 5] * 1.1); if (d < d1) { d2 = d1; d1 = d; best = k; bx = dx; by = dy; } else if (d < d2) d2 = d; }
      const e = clamp((Math.sqrt(d2) - Math.sqrt(d1)) * 2.6); id[q] = best; const v = Math.sqrt(e) * (0.75 + bx * P[best * 6 + 3] * 0.6 + by * P[best * 6 + 4] * 0.6) * P[best * 6 + 2], w = smooth(0.4, 0.62, dust[q] + (0.5 - P[best * 6 + 5]) * 0.34); h[q] = v + (0.3 + f[q] * 0.34 - v) * w;
    }
    return { map: paint(n, 'gravel', (i, c) => { const k = (0.42 + h[i] * 0.62 + (f[i] - 0.5) * 0.2) * (0.72 + P[id[i] * 6 + 2] * 0.38), w = P[id[i] * 6 + 5]; c[0] = (206 + w * 22) * k; c[1] = 208 * k; c[2] = (214 - w * 26) * k; }), normalMap: normals(h, n, 'gravel', 2.4) };
  },
  // Tôn sơn cũ: bạc màu, vệt nước chảy dọc
  tin: () => {
    const n = 512, s = field(n, 36, 2, 311, 4), a = field(n, 5, 5, 317, 5), b = field(n, 60, 60, 319, 2);
    return { map: paint(n, 'tin', (i, c) => { const g = smooth(0.55, 0.75, a[i] * 0.6 + s[i] * 0.4), k = 0.88 + (s[i] - 0.5) * 0.42 + (a[i] - 0.5) * 0.34 + (b[i] - 0.5) * 0.16; c[0] = 232 * k * (1 - g * 0.1); c[1] = 230 * k * (1 - g * 0.3); c[2] = 226 * k * (1 - g * 0.45); }) };
  },
  // Thép gỉ: gần trung tính (màu do đỉnh lo), lốm đốm cam, vệt chảy
  rust: () => {
    const n = 512, a = field(n, 4, 4, 411, 6), b = field(n, 44, 44, 417, 3), s = field(n, 30, 3, 419, 3);
    return { map: paint(n, 'rust', (i, c) => { const o = smooth(0.5, 0.7, a[i] * 0.7 + b[i] * 0.3), k = 0.94 + (b[i] - 0.5) * 0.5 + (s[i] - 0.5) * 0.34; c[0] = (190 + o * 26) * k; c[1] = (187 - o * 12) * k; c[2] = (183 - o * 40) * k; }) };
  },
  // Gỗ xẻ bạc màu mưa nắng: thớ dọc theo v, khe nứt
  wood: () => {
    const n = 256, g = field(n, 44, 1, 511, 3), a = field(n, 6, 2, 517, 4), m = new Float32Array(n * n), r = rng(521);
    for (let i = 0; i < 26; i++) { const x = Math.floor(r() * n), y = Math.floor(r() * n), l = 30 + r() * 110; for (let k = 0; k < l; k++) m[((y + k) % n) * n + x] = 0.7 * Math.sin((k / l) * Math.PI); }
    return { map: paint(n, 'wood', (i, c) => { const k = (0.86 + (g[i] - 0.5) * 0.7 + (a[i] - 0.5) * 0.4) * (1 - m[i] * 0.7); c[0] = 218 * k; c[1] = 206 * k; c[2] = 190 * k; }) };
  },
};
const cached = new Map<Mine, MineSkin>();
/** Bộ ảnh của một bề mặt mỏ; UV của lưới tính bằng mét. */
export function mineSkin(id: Mine): MineSkin { let s = cached.get(id); if (!s) cached.set(id, s = MAKE[id]()); return s; }
/** Ảnh màu của một bề mặt mỏ. */
export const mineSurface = (id: Mine): THREE.Texture => mineSkin(id).map;
