import * as THREE from 'three';
import { noiseField as field } from '../flame';

/**
 * Bề mặt của Bản Mây, tính bằng code lúc dựng map (không dùng ảnh ngoài): ảnh màu, ảnh pháp tuyến lấy từ độ cao và độ nhám;
 * mọi ảnh lặp liền mép. Số: mét một ảnh phủ.
 */
export const SKIN_TILE = { planks: 2, stone: 3, rock: 1.6, clay: 3, tiles: 2, paving: 3.6, dirt: 5, straw: 1.1, bark: 1, burlap: 0.44, ceramic: 1, snow: 3.2 } as const;
export type SkinId = keyof typeof SKIN_TILE;
/** Ảnh màu (kênh thứ tư: độ cao, dùng để trộn đất với tuyết), ảnh pháp tuyến, độ nhám. */
export interface Skin { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap?: THREE.Texture }

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Dãy số giả ngẫu nhiên cố định theo hạt giống. */
export function rng(seed: number) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function texture(d: Uint8Array, n: number, m: number, color: boolean): THREE.DataTexture {
  const t = new THREE.DataTexture(d, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(1 / m, 1 / m); t.needsUpdate = true;
  return t;
}
/** Tô từng điểm ảnh: `f` ghi r, g, b (0..255) vào `c`; `h`: độ cao ghi vào kênh thứ tư. */
function paint(n: number, m: number, f: (i: number, c: number[]) => void, h?: Float32Array, color = true) {
  const d = new Uint8Array(n * n * 4), c = [0, 0, 0];
  for (let i = 0, q = 0; i < n * n; i++, q += 4) {
    f(i, c);
    d[q] = c[0] > 255 ? 255 : c[0] < 0 ? 0 : c[0]; d[q + 1] = c[1] > 255 ? 255 : c[1] < 0 ? 0 : c[1]; d[q + 2] = c[2] > 255 ? 255 : c[2] < 0 ? 0 : c[2];
    d[q + 3] = h ? Math.max(0, Math.min(255, h[i] * 255)) : 255;
  }
  return texture(d, n, m, color);
}
/** Ảnh pháp tuyến từ độ cao (0..1); `k`: độ cao thật tính bằng điểm ảnh. */
function normals(h: Float32Array, n: number, m: number, k: number) {
  const d = new Uint8Array(n * n * 4);
  for (let y = 0, q = 0; y < n; y++) {
    const up = ((y + 1) % n) * n, dn = ((y + n - 1) % n) * n, r = y * n;
    for (let x = 0; x < n; x++, q += 4) {
      const dx = (h[r + (x ? x - 1 : n - 1)] - h[r + (x + 1 < n ? x + 1 : 0)]) * k, dy = (h[dn + x] - h[up + x]) * k, l = 127 / Math.sqrt(dx * dx + dy * dy + 1);
      d[q] = 128 + dx * l; d[q + 1] = 128 + dy * l; d[q + 2] = 128 + l; d[q + 3] = 255;
    }
  }
  return texture(d, n, m, false);
}
const rough = (n: number, m: number, f: (i: number) => number) => paint(n, m, (i, c) => { c[0] = 0; c[1] = 255 * clamp(f(i)); c[2] = 0; }, undefined, false);

/**
 * Chia mặt phẳng thành các viên đá to nhỏ khác nhau (ô Voronoi có trọng số, lặp liền mép): `edge` khoảng cách tới mạch
 * (điểm ảnh của ảnh n), `id` viên. `gx`, `gy`: số viên theo hai chiều; `warp`: độ lượn của mạch.
 */
function cells(n: number, gx: number, gy: number, seed: number, vary: number, warp: Float32Array, amp: number) {
  const r = rng(seed), G = gx * gy, X = new Float32Array(G), Y = new Float32Array(G), Wt = new Float32Array(G), sx = n / gx, sy = n / gy, half = n / 2, N = half * half;
  for (let i = 0; i < G; i++) { const j = Math.floor(i / gx); X[i] = ((i % gx) + 0.5 + (j % 2 ? 0.25 : -0.25) + (r() - 0.5) * 0.72) * sx; Y[i] = (j + 0.5 + (r() - 0.5) * 0.62) * sy; Wt[i] = (r() ** 1.6) * vary * Math.min(sx, sy) ** 2; }
  const E = new Float32Array(N), D = new Uint16Array(N);
  for (let y = 0, q = 0; y < half; y++) for (let x = 0; x < half; x++, q++) {
    const wv = (warp[(y * 2) * n + x * 2] - 0.5) * amp, wu = (warp[((y * 2 + (n >> 2)) % n) * n + ((x * 2 + (n >> 1)) % n)] - 0.5) * amp, px = x * 2 + wu, py = y * 2 + wv, ci = Math.floor(px / sx), cj = Math.floor(py / sy);
    let d1 = 1e9, d2 = 1e9, a = 0, ax = 0, ay = 0, bx = 0, by = 0;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      const g = ((j + gy) % gy) * gx + ((i + gx) % gx), ox = X[g] + Math.floor(i / gx) * n, oy = Y[g] + Math.floor(j / gy) * n, dx = px - ox, dy = py - oy, d = dx * dx + dy * dy - Wt[g];
      if (d < d1) { d2 = d1; bx = ax; by = ay; d1 = d; a = g; ax = ox; ay = oy; } else if (d < d2) { d2 = d; bx = ox; by = oy; }
    }
    E[q] = (d2 - d1) / (2 * Math.hypot(ax - bx, ay - by) + 1e-3); D[q] = a;
  }
  const edge = new Float32Array(n * n), id = new Uint16Array(n * n);
  for (let y = 0, q = 0; y < n; y++) {
    const j = y >> 1, k = ((j + 1) % half) * half, fy = (y & 1) * 0.5, j0 = j * half;
    for (let x = 0; x < n; x++, q++) { const i = x >> 1, i1 = (i + 1) % half, fx = (x & 1) * 0.5; edge[q] = (E[j0 + i] * (1 - fx) + E[j0 + i1] * fx) * (1 - fy) + (E[k + i] * (1 - fx) + E[k + i1] * fx) * fy; id[q] = D[j0 + i]; }
  }
  return { edge, id, count: G };
}

let base: { a: Float32Array; b: Float32Array } | null = null;
/** Hai ảnh nhiễu 1024 dùng chung cho mọi bề mặt lớn: `a` mảng to, `b` hạt nhỏ. */
const shared = () => (base ??= { a: field(1024, 4, 4, 5, 5), b: field(1024, 40, 40, 23, 4) });

const MAKE: Record<SkinId, () => Skin> = {
  // Ván gỗ cũ bạc màu: 8 tấm đứng, thớ chạy dọc lượn quanh mắt gỗ, nứt dọc, đầu đinh gỉ
  planks: () => {
    const n = 1024, W = 128, m = SKIN_TILE.planks, { a, b } = shared(), g = field(n, 56, 3, 7, 4), fine = field(n, 256, 10, 9, 2), r = rng(31), h = new Float32Array(n * n), warp = new Float32Array(n * n), dark = new Float32Array(n * n), rust = new Float32Array(n * n);
    const T = Array.from({ length: 8 }, () => [0.8 + r() * 0.34, r(), Math.floor(r() * n)]);
    const put = (x: number, y: number, f: (i: number) => void) => f(((y % n) + n) % n * n + ((x % n) + n) % n);
    for (let i = 0; i < 8; i++) {
      const knots = 1 + Math.floor(r() * 2.4);
      for (let k = 0; k < knots; k++) {
        const kx = i * W + 26 + r() * 76, ky = r() * n, R = 5 + r() * 9, H = Math.ceil(R * 7);
        for (let y = -H; y <= H; y++) for (let x = -Math.min(kx - i * W, 60) | 0; x < Math.min((i + 1) * W - kx, 60); x++) put(Math.floor(kx) + x, Math.floor(ky) + y, (q) => {
          const d = Math.hypot(x, y * 0.55) / R, fall = Math.exp(-((y / (R * 2.6)) ** 2)) * Math.exp(-Math.abs(x) / (R * 2.4));
          warp[q] += (x < 0 ? -1 : 1) * R * 1.6 * fall;
          if (d < 1) { dark[q] = Math.max(dark[q], 0.62 + 0.3 * Math.sin(d * 11 + k)); } else if (d < 1.35) dark[q] = Math.max(dark[q], 0.8 * (1.35 - d) / 0.35);
        });
      }
      for (let k = 0; k < 5; k++) {   // vết nứt dọc thớ
        let x = i * W + 10 + r() * 106; const y0 = Math.floor(r() * n), L = 60 + r() * r() * 460, w = 0.6 + r() * 1.1;
        for (let y = 0; y < L; y++) { x += (r() - 0.5) * 0.7; const v = Math.sin((y / L) * Math.PI) ** 0.5 * w; for (let o = -1; o <= 1; o++) put(Math.floor(x) + o, y0 + y, (q) => { dark[q] = Math.max(dark[q], (o ? 0.45 : 1) * Math.min(1, v)); }); }
      }
      for (const y of [70, 566]) for (const ox of [30, 98]) {   // đinh, vệt gỉ chảy xuống
        const cx = i * W + ox + Math.floor(r() * 6 - 3), cy = y + Math.floor(r() * 20), L = 26 + r() * 70;
        for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) if (u * u + v * v < 15) put(cx + u, cy + v, (q) => { dark[q] = 0.85; });
        for (let v = 4; v < L; v++) for (let u = -3; u <= 3; u++) put(cx + u, cy - v, (q) => { rust[q] = Math.max(rust[q], (1 - v / L) * (1 - Math.abs(u) / 4) * 0.7); });
      }
    }
    const G = new Float32Array(n * n);
    for (let y = 0, q = 0; y < n; y++) for (let x = 0; x < n; x++, q++) {
      const i = x >> 7, l = x & 127, yy = ((y + T[i][2]) % n) * n, gx = (x + Math.round(warp[q]) + n) % n, v = g[yy + gx];
      G[q] = clamp(0.5 + (v - 0.5) * 1.65 + (fine[yy + x] - 0.5) * 0.7);
      const e = Math.min(l, 127 - l), bow = Math.sin((l / 127) * Math.PI);
      h[q] = clamp(0.42 + bow * 0.12 + (G[q] - 0.5) * 0.34 - dark[q] * 0.32) * smooth(-1, 4.5, e);
    }
    return {
      map: paint(n, m, (q, c) => {
        const x = q & 1023, i = x >> 7, l = x & 127, t = T[i], v = G[q], s = smooth(0.42, 0.68, a[(q + t[2] * 7) & 0xfffff]) * 0.75, e = smooth(0, 4, Math.min(l, 127 - l)), k = (0.68 + v * 0.5) * t[0] * (0.4 + 0.6 * e) * (0.9 + b[q] * 0.2) * (1 - dark[q] * 0.72);
        c[0] = (190 - s * 22 + t[1] * 10 + rust[q] * 14) * k; c[1] = (170 - s * 4 - rust[q] * 42) * k; c[2] = (146 + s * 16 - t[1] * 10 - rust[q] * 68) * k;
      }),
      normalMap: normals(h, n, m, 5.5),
    };
  },
  // Tường đá hộc: viên to nhỏ lẫn lộn, mặt đục vát, mạch vữa sâu
  stone: () => {
    const n = 1024, m = SKIN_TILE.stone, { a, b } = shared(), { edge, id, count } = cells(n, 11, 16, 71, 0.55, field(n, 14, 14, 77, 3), 46), h = new Float32Array(n * n), r = rng(73);
    const T = Array.from({ length: count }, () => [0.62 + r() * 0.5, r(), (r() - 0.5) * 0.9, (r() - 0.5) * 0.9, Math.floor(r() * 0xfffff)]);
    for (let q = 0; q < h.length; q++) { const t = T[id[q]], e = edge[q], p = smooth(2.5, 20, e), i = (q + t[4]) & 0xfffff; h[q] = clamp(0.12 + (b[q] - 0.5) * 0.12 + p * (0.52 + (a[i] - 0.5) * 0.75 + (b[i] - 0.5) * 0.34 + ((q & 1023) % 90 / 90 - 0.5) * 0)); }
    return {
      map: paint(n, m, (q, c) => {
        const t = T[id[q]], e = edge[q], j = smooth(1.5, 7, e), i = (q + t[4]) & 0xfffff, v = a[i], w = b[i], k = t[0] * (0.62 + v * 0.42 + (w - 0.5) * 0.7) * (0.72 + 0.28 * smooth(3, 22, e)), o = t[1], li = smooth(0.6, 0.72, a[(q * 3 + 7777) & 0xfffff]) * smooth(0.45, 0.6, w) * 0.45;
        const R = (196 + (o < 0.3 ? 14 : o > 0.8 ? -16 : 0)) * k, Gc = (190 + (o < 0.3 ? 2 : o > 0.8 ? -6 : 0)) * k, B = (180 + (o < 0.3 ? -16 : o > 0.8 ? 6 : 0)) * k, mk = 0.55 + b[q] * 0.62;
        c[0] = (98 * mk) * (1 - j) + (R + (176 - R) * li) * j; c[1] = (91 * mk) * (1 - j) + (Gc + (182 - Gc) * li) * j; c[2] = (80 * mk) * (1 - j) + (B + (150 - B) * li) * j;
      }),
      normalMap: normals(h, n, m, 13),
    };
  },
  // Mặt đá trơn (không mạch): đá xếp, đá góc nhà, bậc, kệ lò
  rock: () => {
    const n = 512, m = SKIN_TILE.rock, a = field(n, 5, 5, 91, 5), b = field(n, 34, 34, 93, 3), f = field(n, 9, 9, 95, 2), h = new Float32Array(n * n);
    for (let q = 0; q < h.length; q++) h[q] = clamp(a[q] * 0.6 + b[q] * 0.32 + Math.abs(f[q] - 0.5) * 0.7);
    return { map: paint(n, m, (q, c) => { const cr = smooth(0.0, 0.028, Math.abs(f[q] - 0.5)), k = (0.6 + (a[q] - 0.5) * 0.7 + (b[q] - 0.5) * 0.85 + 0.28) * (0.72 + 0.28 * cr), l = smooth(0.62, 0.72, a[(q * 2 + 999) & 0x3ffff]) * 0.35; c[0] = 192 * k; c[1] = (188 + l * 8) * k; c[2] = (180 - l * 34) * k; }), normalMap: normals(h, n, m, 9) };
  },
  // Tường trình đất: từng lớp đầm ngang, sỏi, rơm, nứt chân chim, chỗ lở
  clay: () => {
    const n = 1024, m = SKIN_TILE.clay, { a, b } = shared(), s = field(n, 5, 40, 101, 3), h = new Float32Array(n * n), dk = new Float32Array(n * n), r = rng(103), L = n / 6;
    for (let k = 0; k < 2600; k++) { const x = Math.floor(r() * n), y = Math.floor(r() * n), big = r() ** 6, R = 1 + big * 7, v = r() < 0.55 ? 0.28 : -0.3; for (let j = -Math.ceil(R); j <= R; j++) for (let i = -Math.ceil(R); i <= R; i++) if (i * i + j * j < R * R) { const q = ((y + j + n) % n) * n + ((x + i + n) % n); dk[q] = v; } }
    for (let k = 0; k < 900; k++) { let x = r() * n, y = r() * n; const t = r() * 6.28, l = 8 + r() * 26; for (let i = 0; i < l; i++) { x += Math.cos(t); y += Math.sin(t); dk[((Math.floor(y) + n) % n) * n + ((Math.floor(x) + n) % n)] = 0.42; } }
    for (let q = 0; q < h.length; q++) { const y = q >> 10, w = (a[(q + 5000) & 0xfffff] - 0.5) * 34, p = (((y + w) % L) + L) % L, seam = smooth(0, 9, Math.min(p, L - p)), pit = smooth(0.62, 0.72, a[q]); h[q] = clamp(0.25 + seam * 0.3 + (b[q] - 0.5) * 0.4 + (s[q] - 0.5) * 0.2 + dk[q] * 0.3 - pit * 0.26); }
    return { map: paint(n, m, (q, c) => { const y = q >> 10, w = (a[(q + 5000) & 0xfffff] - 0.5) * 34, p = (((y + w) % L) + L) % L, seam = smooth(0, 7, Math.min(p, L - p)), lift = Math.floor((((y + w) % n) + n) % n / L), k = (0.72 + (a[q] - 0.5) * 0.45 + (b[q] - 0.5) * 0.42 + (s[q] - 0.5) * 0.28 + dk[q] * 0.5) * (0.68 + 0.32 * seam) * (0.93 + ((lift * 37) % 11) * 0.013); c[0] = 216 * k; c[1] = 190 * k; c[2] = 154 * k; }), normalMap: normals(h, n, m, 8) };
  },
  // Ngói máng đất nung cũ: sống ngói chạy dọc dốc, từng viên chồng lên nhau, lệch và sứt
  tiles: () => {
    const n = 512, m = SKIN_TILE.tiles, a = field(n, 5, 5, 111, 5), b = field(n, 40, 40, 113, 3), r = rng(117), h = new Float32Array(n * n), N = 8, R = 9, H = n / R, T = Array.from({ length: N * R }, () => [0.62 + r() * 0.52, r(), (r() - 0.5) * 9]);
    const at = (q: number) => { const x = q & 511, y = q >> 9, i = Math.floor(x / 64), l = (x % 64) / 64, yy = y + T[i][2] * 1.4, j = ((Math.floor(yy / H) % R) + R) % R, v = (((yy % H) + H) % H) / H; return { i, l, j, v, t: T[j * N + i] }; };
    for (let q = 0; q < h.length; q++) { const { l, v } = at(q), round = Math.sqrt(Math.max(0, 1 - ((l - 0.5) / 0.36) ** 2)), pan = 0.14 * Math.abs(Math.sin(l * Math.PI)); h[q] = clamp((round > 0 ? 0.3 + round * 0.42 : pan) + (1 - v) * 0.2 + (b[q] - 0.5) * 0.14); }
    return { map: paint(n, m, (q, c) => { const { l, v, t } = at(q), e = Math.abs(l - 0.5), sh = e > 0.36 ? 0.42 + (0.5 - e) * 1.2 : 0.7 + 0.3 * Math.sqrt(1 - (e / 0.36) ** 2), k = t[0] * sh * (0.55 + 0.45 * smooth(0, 0.16, 1 - v)) * (0.66 + a[q] * 0.42 + (b[q] - 0.5) * 0.5), mo = smooth(0.52, 0.66, a[(q + 70000) & 0x3ffff]) * 0.6; c[0] = (178 - t[1] * 34 - mo * 62) * k; c[1] = (132 - t[1] * 4 - mo * 8) * k; c[2] = (112 + t[1] * 10 - mo * 30) * k; }), normalMap: normals(h, n, m, 13) };
  },
  // Đá phiến lát: phiến lớn hình dáng tự nhiên, mạch hẹp đầy đất và rêu, mặt mòn nhẵn
  paving: () => {
    const n = 1024, m = SKIN_TILE.paving, { a, b } = shared(), { edge, id, count } = cells(n, 6, 7, 131, 0.5, field(n, 9, 9, 133, 4), 60), h = new Float32Array(n * n), r = rng(137);
    const T = Array.from({ length: count }, () => [0.72 + r() * 0.34, r(), Math.floor(r() * 0xfffff), (r() - 0.5) * 0.0016, (r() - 0.5) * 0.0016]);
    for (let q = 0; q < h.length; q++) { const t = T[id[q]], i = (q + t[2]) & 0xfffff, lay = Math.floor(a[i] * 9) / 9; h[q] = clamp(0.1 + b[q] * 0.1 + smooth(3, 12, edge[q]) * (0.5 + (lay - 0.5) * 0.3 + (a[i] - 0.5) * 0.22 + (b[i] - 0.5) * 0.12)); }
    return {
      map: paint(n, m, (q, c) => {
        const t = T[id[q]], i = (q + t[2]) & 0xfffff, j = smooth(3.5, 9, edge[q]), k = t[0] * (0.7 + a[i] * 0.36 + (b[i] - 0.5) * 0.4) * (0.86 + 0.14 * smooth(6, 26, edge[q])), o = t[1], mk = 0.6 + b[q] * 0.7, mo = smooth(0.45, 0.62, a[(q + 33333) & 0xfffff]);
        c[0] = (74 - mo * 6) * mk * (1 - j) + (172 + (o < 0.35 ? 12 : 0) - (o > 0.75 ? 14 : 0)) * k * j; c[1] = (70 + mo * 4) * mk * (1 - j) + (172 + (o < 0.35 ? 5 : 0) - (o > 0.75 ? 6 : 0)) * k * j; c[2] = (62 - mo * 18) * mk * (1 - j) + (172 - (o < 0.35 ? 10 : 0) + (o > 0.75 ? 6 : 0)) * k * j;
      }, h),
      normalMap: normals(h, n, m, 7),
    };
  },
  // Đất bùn đóng băng: vồng lõm, sỏi, rễ cỏ khô
  dirt: () => {
    const n = 1024, m = SKIN_TILE.dirt, { a, b } = shared(), v = field(n, 13, 13, 141, 4), h = new Float32Array(n * n), tone = new Float32Array(n * n), r = rng(143);
    for (let q = 0; q < h.length; q++) h[q] = a[q] * 0.42 + v[q] * 0.36 + b[q] * 0.2;
    for (let s = 0; s < 3200; s++) {
      const R = 1.3 + r() ** 5 * 10, cx = Math.floor(r() * n), cy = Math.floor(r() * n), e = 0.6 + r() * 0.4, t = r() < 0.5 ? -0.16 : 0.1 + r() * 0.3, H = 0.03 + R * 0.012, o = Math.ceil(R);
      for (let y = -o; y <= o; y++) for (let x = -o; x <= o; x++) { const d = (x * x + (y * y) / (e * e)) / (R * R); if (d > 1) continue; const q = ((cy + y + n) % n) * n + ((cx + x + n) % n), k = Math.min(1, (1 - d) * 2.2); h[q] += H * Math.sqrt(1 - d); tone[q] += (t - tone[q]) * k; }
    }
    for (let k = 0; k < 1500; k++) { let x = r() * n, y = r() * n, t = r() * 6.28; const l = 10 + r() * 30, c = r() < 0.6 ? 0.34 : -0.2; for (let i = 0; i < l; i++) { t += (r() - 0.5) * 0.25; x += Math.cos(t); y += Math.sin(t); const q = ((Math.floor(y) + n) % n) * n + ((Math.floor(x) + n) % n); tone[q] = c; h[q] += 0.03; } }
    return { map: paint(n, m, (q, c) => { const k = 0.6 + (v[q] - 0.5) * 0.7 + (b[q] - 0.5) * 0.7 + (a[q] - 0.5) * 0.5 + tone[q], w = Math.abs(tone[q]); c[0] = 158 * k; c[1] = (134 + w * 10) * k; c[2] = (110 + w * 22) * k; }, h), normalMap: normals(h, n, m, 11) };
  },
  straw: () => {
    const n = 512, m = SKIN_TILE.straw, r = rng(151), a = field(n, 5, 5, 153, 4), h = new Float32Array(n * n), t = new Float32Array(n * n).fill(0.35);
    for (let i = 0; i < 5200; i++) { let x = r() * n, y = r() * n; const g = (r() - 0.5) * 0.85, l = 18 + r() * 60, c = 0.42 + r() * 0.62, z = 0.25 + (i / 5200) * 0.75, ca = Math.cos(g), sa = Math.sin(g); for (let k = 0; k < l; k++) { x += ca; y += sa; for (let o = 0; o < 2; o++) { const q = ((Math.floor(y + o) % n + n) % n) * n + ((Math.floor(x) % n + n) % n); h[q] = z; t[q] = o ? c * 0.72 : c; } } }
    return { map: paint(n, m, (q, c) => { const k = t[q] * (0.72 + a[q] * 0.5); c[0] = 218 * k; c[1] = 200 * k; c[2] = 164 * k; }), normalMap: normals(h, n, m, 2.2) };
  },
  // Vỏ cây sa mộc: rãnh dọc nứt sâu, mảng bong
  bark: () => {
    const n = 512, m = SKIN_TILE.bark, a = field(n, 6, 6, 161, 4), g = field(n, 46, 7, 163, 4), f = field(n, 128, 26, 165, 2), h = new Float32Array(n * n);
    for (let q = 0; q < h.length; q++) { const c = Math.abs(g[q] - 0.5) * 2; h[q] = clamp(0.12 + smooth(0.0, 0.3, c) * 0.6 + (f[q] - 0.5) * 0.35 + (a[q] - 0.5) * 0.3); }
    return { map: paint(n, m, (q, c) => { const k = 0.46 + h[q] * 0.56 + (f[q] - 0.5) * 0.3, l = smooth(0.5, 0.68, a[q]) * 0.7; c[0] = (168 + l * 8) * k; c[1] = (146 + l * 26) * k; c[2] = (126 + l * 30) * k; }), normalMap: normals(h, n, m, 6) };
  },
  // Bao tải đay: sợi ngang dọc, chỗ sẫm chỗ bạc
  burlap: () => {
    const n = 512, m = SKIN_TILE.burlap, a = field(n, 4, 4, 171, 5), u = field(n, 6, 128, 173, 1), v = field(n, 128, 6, 175, 1), h = new Float32Array(n * n), P = Math.PI * 2;
    for (let q = 0; q < h.length; q++) { const x = q & 511, y = q >> 9, i = Math.sin((x / 8) * P), j = Math.sin((y / 8) * P), o = ((x >> 3) + (y >> 3)) & 1; h[q] = clamp(0.5 + (o ? j * (0.25 + u[q] * 0.3) : i * (0.25 + v[q] * 0.3)) + (a[q] - 0.5) * 0.3); }
    return { map: paint(n, m, (q, c) => { const k = 0.58 + h[q] * 0.26 + (a[q] - 0.5) * 0.6; c[0] = 210 * k; c[1] = 195 * k; c[2] = 170 * k; }), normalMap: normals(h, n, m, 1.5) };
  },
  // Sành nung: vân tay chuốt ngang, đốm tro, men chảy
  ceramic: () => {
    const n = 512, m = SKIN_TILE.ceramic, a = field(n, 6, 6, 181, 5), r0 = field(n, 2, 64, 183, 3), b = field(n, 70, 70, 185, 2), dr = field(n, 26, 2, 187, 3), h = new Float32Array(n * n);
    for (let q = 0; q < h.length; q++) h[q] = clamp(0.5 + (r0[q] - 0.5) * 0.8 + (b[q] - 0.5) * 0.2 + (a[q] - 0.5) * 0.3);
    return { map: paint(n, m, (q, c) => { const k = 0.6 + (a[q] - 0.5) * 0.7 + (r0[q] - 0.5) * 0.35 + (b[q] - 0.5) * 0.35 + 0.18, g = smooth(0.52, 0.64, dr[q]) * 0.35; c[0] = 214 * k * (1 - g); c[1] = 206 * k * (1 - g * 0.8); c[2] = 196 * k * (1 - g * 0.7); }), normalMap: normals(h, n, m, 3.2), roughnessMap: rough(n, m, (q) => 0.52 + (a[q] - 0.5) * 0.7 + (b[q] - 0.5) * 0.3 - smooth(0.52, 0.64, dr[q]) * 0.18) };
  },
  snow: () => {
    const n = 512, m = SKIN_TILE.snow, a = field(n, 4, 4, 191, 4), b = field(n, 60, 60, 193, 3), w = field(n, 3, 12, 195, 3), h = new Float32Array(n * n);
    for (let q = 0; q < h.length; q++) h[q] = a[q] * 0.7 + w[q] * 0.32 + b[q] * 0.13;
    return { map: paint(n, m, (q, c) => { const k = 0.93 + (a[q] - 0.5) * 0.1 + (b[q] - 0.5) * 0.14; c[0] = 246 * k; c[1] = 250 * k; c[2] = 255 * k; }, h), normalMap: normals(h, n, m, 7) };
  },
};

const made = new Map<SkinId, Skin>();
/** Bộ ảnh của một bề mặt (tính một lần). UV của lưới tính bằng mét. */
export function skin(id: SkinId): Skin { let s = made.get(id); if (!s) made.set(id, s = MAKE[id]()); return s; }

let cover: THREE.DataTexture | null = null;
/**
 * Lớp phủ của mặt đất (lặp liền mép): R mảng tuyết to nhỏ, G vết chân và vệt bánh xe (1 = lõm sâu nhất), B chỗ đọng nước
 * đóng băng, A hạt nhỏ.
 */
export function coverMap(): THREE.DataTexture {
  if (cover) return cover;
  const n = 512, a = field(n, 5, 5, 201, 5), p = field(n, 6, 6, 203, 4), f = field(n, 48, 48, 207, 3), t = new Float32Array(n * n), r = rng(211), d = new Uint8Array(n * n * 4);
  const dent = (x: number, y: number, rx: number, ry: number, yaw: number, k: number) => {
    const R = Math.ceil(Math.max(rx, ry)) + 1, ca = Math.cos(yaw), sa = Math.sin(yaw);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * ca + j * sa) / rx, v = (j * ca - i * sa) / ry, e = Math.abs(u) ** 2.4 + Math.abs(v) ** 2.4; if (e > 1) continue; const q = (((Math.floor(y) + j) % n + n) % n) * n + (((Math.floor(x) + i) % n + n) % n); t[q] = Math.max(t[q], k * Math.min(1, (1 - e) * 2.4)); }
  };
  // Ảnh phủ 7,3 m → 70 điểm ảnh một mét: bàn chân 27 × 10 cm, bước dài 62 cm
  for (let w = 0; w < 9; w++) {
    let x = r() * n, y = r() * n, yaw = r() * 6.28;
    for (let i = 0; i < 9; i++) { yaw += (r() - 0.5) * 0.35; const s = i % 2 ? 1 : -1, c = Math.cos(yaw), q = Math.sin(yaw); x += c * 43; y += q * 43; const ox = x - q * s * 8, oy = y + c * s * 8; dent(ox + c * 4.5, oy + q * 4.5, 6, 3.7, yaw, 1); dent(ox - c * 5, oy - q * 5, 4, 3, yaw, 0.95); }
  }
  for (const [y0, k] of [[150, 0.85], [262, 0.85]]) for (let x = 0; x < n; x++) { const y = y0 + Math.sin((x / n) * Math.PI * 2) * 16 + Math.sin((x / n) * Math.PI * 6) * 5; for (let o = -4; o <= 4; o++) { const q = (((Math.floor(y) + o) % n + n) % n) * n + x; t[q] = Math.max(t[q], k * (1 - Math.abs(o) / 5) * (0.6 + 0.4 * ((x >> 2) & 1))); } }
  for (let q = 0; q < n * n; q++) { d[q * 4] = 255 * clamp(0.5 + (a[q] - 0.5) * 1.9); d[q * 4 + 1] = 255 * t[q]; d[q * 4 + 2] = 255 * clamp(0.5 + (p[q] - 0.5) * 2); d[q * 4 + 3] = 255 * f[q]; }
  return cover = texture(d, n, 1, false);
}
