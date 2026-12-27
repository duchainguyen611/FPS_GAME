import * as THREE from 'three';
import type { Work } from './slice';
import { areaOf, castAt, CONTOUR, height, mix, n2, n3, near, nearest, rnd, sm } from './terrain';

/** Cảnh sau vách mỏ Khe Vọng: đồi đất phủ cỏ bụi, mặt vịnh mờ sương và các lớp núi đá vôi phía xa. */

const lin = (hex: number) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b] as const; };
const GRASS = lin(0x6f8145), DRY = lin(0x968958), SOIL = lin(0x9a7a56), STONE = lin(0xa7a8a4), SEA = lin(0x6f838d), LIME = lin(0xa3a29a), JUNGLE = lin(0x51663a);
const LEAF = [0x566f38, 0x647a3b, 0x7a843d, 0x4c6638, 0x8a8648].map(lin);

/** Hướng nắng của bản đồ; màu trời và màu nắng dùng để tính sẵn ánh sáng cho cây và núi xa. */
export const SUN = [-0.538, 0.753, 0.377] as const;
const SKY = [0.46, 0.5, 0.55], RAY = [1.45, 1.2, 0.95];

/** Bụi cây và khóm cỏ: lá là các mảnh tam giác, nắng tính sẵn vào màu (vật liệu có ánh bóng làm lá ngược nắng trắng xoá). Gộp theo nhóm. */
export class Leaves {
  readonly sets: { p: number[]; c: number[] }[];
  constructor(n: number) { this.sets = Array.from({ length: n }, () => ({ p: [], c: [] })); }
  private set(z: number) { return this.sets[areaOf(z)]; }
  /** Bụi: lõi lá sẫm bên trong, nhiều lá nhọn nhỏ chĩa ra ngoài. */
  bush(x: number, y: number, z: number, r: number, seed: number, lit = 1) {
    const q = this.set(z), own = castAt(z), any = LEAF[Math.floor(rnd(seed, 1, 201) * LEAF.length)], hue = own && rnd(seed, 4, 201) < own.mix ? own.leaf[Math.floor(rnd(seed, 1, 201) * own.leaf.length)] : any, tall = 0.75 + rnd(seed, 2, 201) * 0.5, n = Math.min(34, Math.round(18 + r * 13));
    const put = (px: number, py: number, pz: number, k: number) => { const nx = (px - x) * 0.8, ny = py - y + r * 0.25, nz = (pz - z) * 0.8, l = Math.hypot(nx, ny, nz) || 1, sun = (0.12 + 0.56 * Math.max(0, (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / l)) * lit; q.p.push(px, py, pz); for (let v = 0; v < 3; v++) q.c.push(hue[v] * k * (SKY[v] + RAY[v] * sun)); };
    const ring = [0, 1, 2, 3, 4].map((i) => { const a = (i / 5) * 6.283 + rnd(seed, i, 199), k = r * (0.62 + rnd(seed, i, 200) * 0.3); return [x + Math.cos(a) * k, y + r * tall * (0.25 + rnd(seed, i, 198) * 0.4), z + Math.sin(a) * k] as const; });
    for (let i = 0; i < 5; i++) { const a = ring[i], b = ring[(i + 1) % 5]; put(a[0], a[1], a[2], 0.42); put(x, y + r * tall * 0.9, z, 0.6); put(b[0], b[1], b[2], 0.42); put(b[0], b[1], b[2], 0.42); put(x, y - 0.1, z, 0.2); put(a[0], a[1], a[2], 0.42); }
    for (let i = 0; i < n; i++) {
      const a = rnd(seed, i, 202) * 6.283, e = rnd(seed, i, 203), c = Math.cos(a), s = Math.sin(a), lat = Math.sqrt(1 - e * e * 0.92) * r * (0.55 + 0.45 * rnd(seed, i, 204)), cx = x + c * lat, cy = y + r * tall * (0.1 + e * 0.95), cz = z + s * lat;
      const l = r * (0.17 + rnd(seed, i, 205) * 0.17) + 0.08, w = l * (0.42 + rnd(seed, i, 206) * 0.25), t = a + (rnd(seed, i, 207) - 0.5) * 2.4, up = rnd(seed, i, 208) * 1.2 - 0.45 + e * 0.4, k = (0.5 + e * 0.5) * (0.7 + rnd(seed, i, 209) * 0.55), dx = Math.cos(t), dz = Math.sin(t);
      put(cx - dz * w, cy, cz + dx * w, k * 0.8); put(cx + dz * w, cy + w * 0.6, cz - dx * w, k * 0.85); put(cx + dx * l, cy + up * l, cz + dz * l, k * 1.1);
    }
  }
  grass(x: number, y: number, z: number, h: number, seed: number, lit = 1) {
    const q = this.set(z), n = 6, dry = rnd(seed, 3, 211), own = castAt(z), hue = own ? own.leaf[Math.floor(dry * own.leaf.length)] : GRASS, wan = own ? 1 - own.mix * 0.8 : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd(seed, i, 212) * 1.4, c = Math.cos(a), s = Math.sin(a), r = 0.06 + rnd(seed, i, 213) * 0.16, w = 0.035 + h * 0.05, H = h * (0.6 + rnd(seed, i, 214) * 0.6), lean = H * (0.2 + rnd(seed, i, 215) * 0.55), bx = x + c * r, bz = z + s * r;
      q.p.push(bx - s * w, y, bz + c * w, bx + s * w, y, bz - c * w, bx + c * lean, y + H, bz + s * lean);
      for (let j = 0; j < 3; j++) { const k = j === 2 ? 1 : 0.5; for (let v = 0; v < 3; v++) q.c.push(mix(hue[v], DRY[v], dry * wan) * k * (SKY[v] + RAY[v] * 0.5 * lit)); }
    }
  }
}
/** Xuất cây cỏ của một sân. */
export const leafMesh = (q: Leaves['sets'][number]) => { if (!q.p.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); return g; };

/** Trục chia ô: dày gần mỏ, thưa dần ra xa. */
const axis = (dense: number, end: number, step: number) => { const v = [0]; let s = step; while (v[v.length - 1] < end) { const x = v[v.length - 1] + s; v.push(x); if (x > dense) s = Math.min(14, s * 1.22); } return [...v.slice(1).reverse().map((x) => -x), ...v]; };
/** Đồi sau vách tới bờ vịnh; `rimOf`: khoảng cách ra ngoài đỉnh vách (âm: trong mỏ); đỉnh lưới sát vách được kéo về ngay sau đỉnh vách rồi chìm dưới phần trùm, nên không hở mà cũng không thò ra mặt vách. Nắng tính sẵn vào màu. */
export function* terrain(rimOf: (x: number, z: number) => number, leaves: Leaves): Work<THREE.BufferGeometry> {
  const X = axis(48, 330, 4), Z = axis(180, 390, 4), W = X.length, H = Z.length, y = new Float32Array(W * H), ok = new Uint8Array(W * H), D = new Float32Array(W * H);
  const px = new Float32Array(W * H), pz = new Float32Array(W * H);
  for (let j = 0; j < H; j++) { if (j % 2) yield 'đồi: độ cao'; for (let i = 0; i < W; i++) {
    const q = j * W + i; let x = X[i], z = Z[j], out = rimOf(x, z);
    if (near.d > 0 && out <= 0.9 && out > -4.3) {
      const s = near.s, g = CONTOUR.find((c) => s <= c.s + c.len) ?? CONTOUR[0], t = s - g.s, ax = g.ax + g.dx * t, az = g.az + g.dz * t, l = Math.hypot(x - ax, z - az) || 1, to = near.d + 1 - out;
      x = ax + ((x - ax) / l) * to; z = az + ((z - az) / l) * to; out = rimOf(x, z);
    }
    px[q] = x; pz[q] = z; D[q] = near.d; ok[q] = near.d > 0 && out > 0.4 ? 1 : 0; y[q] = ok[q] ? height(x, z, D[q]) - 2 * (1 - sm(1.5, 7.5, out)) : 0;
  } }
  const t: number[] = [], nor = new Float32Array(W * H * 3);
  for (let j = 0; j + 1 < H; j++) for (let i = 0; i + 1 < W; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; if (ok[a] && ok[b] && ok[c] && ok[d]) { if ((i + j) & 1) t.push(a, c, b, b, c, d); else t.push(a, c, d, a, d, b); } }
  for (let k = 0; k < t.length; k += 3) {   // pháp tuyến theo đúng mặt lưới
    const [a, b, c] = [t[k], t[k + 1], t[k + 2]], ux = px[b] - px[a], uy = y[b] - y[a], uz = pz[b] - pz[a], vx = px[c] - px[a], vy = y[c] - y[a], vz = pz[c] - pz[a], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const v of [a, b, c]) { nor[v * 3] += nx; nor[v * 3 + 1] += ny; nor[v * 3 + 2] += nz; }
  }
  yield 'đồi: mặt'; const col = new Float32Array(W * H * 3), pos = new Float32Array(W * H * 3), uv = new Float32Array(W * H * 2);
  for (let j = 0; j < H; j++) { if (j % 2) yield 'đồi: màu, cây'; for (let i = 0; i < W; i++) {
    const q = j * W + i, x = px[q], z = pz[q]; pos[q * 3] = x; pos[q * 3 + 1] = y[q]; pos[q * 3 + 2] = z; uv[q * 2] = x; uv[q * 2 + 1] = z; if (!ok[q]) continue;
    const d = D[q], l = Math.hypot(nor[q * 3], nor[q * 3 + 1], nor[q * 3 + 2]) || 1, ny = nor[q * 3 + 1] / l, sun = Math.max(0, (nor[q * 3] * SUN[0] + nor[q * 3 + 1] * SUN[1] + nor[q * 3 + 2] * SUN[2]) / l);
    const sea = 1 - sm(-3.2, -0.5, y[q]), steep = 1 - sm(0.7, 0.88, ny + (n2(x / 4, z / 4, 228) - 0.5) * 0.16), bare = sm(0.5, 0.68, n2(x / 9, z / 9, 221) * 0.7 + n2(x / 3.6, z / 3.6, 229) * 0.3), dry = n2(x / 14, z / 14, 222), k = 0.6 + 0.62 * n2(x / 5, z / 5, 223), own = castAt(z);
    for (let v = 0; v < 3; v++) { let c = mix(GRASS[v], DRY[v], dry * 0.8); if (own) c = mix(c, own.leaf[0][v] * 0.8 + own.top[v] * 0.2, own.mix * 0.7); c = mix(c, SOIL[v], bare * 0.8); if (own) c = mix(c, own.top[v], own.k * 0.75); c = mix(c, STONE[v], steep * 0.8); col[q * 3 + v] = mix(c * k, SEA[v], sea) * (SKY[v] + RAY[v] * sun); }
    if (d < 15 && rnd(i, j, 224) < 0.34) { const bx = x + (rnd(i, j, 225) - 0.5) * 2.6, bz = z + (rnd(i, j, 226) - 0.5) * 2.6, n = nearest(bx, bz).d; if (n > 5) leaves.bush(bx, height(bx, bz, n) - 0.25, bz, 0.7 + rnd(i, j, 227) ** 2 * 1.2, i * 311 + j); }
    else if (d < 46 && d > 15 && rnd(i, j, 224) < 0.16) leaves.bush(x, y[q] - 0.4, z, 1.5 + rnd(i, j, 227) * 1.7, i * 311 + j);
  } }
  yield 'đồi: màu, cây'; // Gom lại các đỉnh dùng tới
  const map = new Map<number, number>(), idx: number[] = [], P: number[] = [], U: number[] = [], C: number[] = [];
  for (const v of t) { let n = map.get(v); if (n === undefined) { map.set(v, n = map.size); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); U.push(uv[v * 2], uv[v * 2 + 1]); C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); } idx.push(n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(idx); return g;
}

/** Núi đá vôi kiểu vịnh: tháp đá vách dựng, đỉnh tròn phủ cây, đứng thành hai ba lớp mờ dần. Gộp cả bốn phía vào một lưới. */
export function* karst(): Work<THREE.BufferGeometry> {
  const list: { x: number; z: number; r: number; h: number }[][] = [[], [], [], []];
  // Mỗi cụm: một tháp chính và một hai vai núi thấp hơn dính vào, đặt không đều cho khỏi giống hàng cột
  const put = (g: number, x: number, z: number, r: number, h: number, seed: number) => { list[g].push({ x, z, r, h }); for (let i = 0; i < 1 + Math.floor(rnd(seed, g, 260) * 2); i++) { const a = rnd(seed, i, 261) * 6.28, k = 0.65 + rnd(seed, i, 262) * 0.45; list[g].push({ x: x + Math.cos(a) * r * 1.05, z: z + Math.sin(a) * r * 1.05, r: r * k, h: h * (0.42 + rnd(seed, i, 263) * 0.42) }); } };
  for (const s of [0, 1]) { const sx = s ? 1 : -1; for (let i = 0; i < 9; i++) { const z = -226 + i * 54 + rnd(i, s, 231) * 40; put(s, sx * (126 + rnd(i, s, 232) * 42), z, 15 + rnd(i, s, 233) * 13, 40 + rnd(i, s, 234) ** 1.5 * 62, i); if (i % 2) put(s, sx * (200 + rnd(i, s, 235) * 50), z + 25 * rnd(i, s, 237), 26 + rnd(i, s, 236) * 18, 84 + rnd(i, s, 238) * 66, i + 20); } }
  for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const sz = s ? 1 : -1, x = -118 + i * 55 + rnd(i, s, 239) * 34; put(2 + s, x, sz * (250 + rnd(i, s, 240) * 34), 16 + rnd(i, s, 241) * 14, 46 + rnd(i, s, 242) * 60, i + 40); if (i % 2) put(2 + s, x + 24, sz * (322 + rnd(i, s, 243) * 24), 28 + rnd(i, s, 244) * 16, 92 + rnd(i, s, 253) * 56, i + 60); }
  const grid = (t: { x: number; z: number }) => (Math.abs(t.x) > 185 || Math.abs(t.z) > 300 ? [18, 9] : [24, 12]) as [number, number], HAZE = lin(0x7e8c99);
  const P: number[] = [], U: number[] = [], C: number[] = [], idx: number[] = [];
  for (const [gi, towers] of list.entries()) {
    for (const [ti, t] of towers.entries()) {
      if (ti % 2) yield 'núi xa';
      const [S, R] = grid(t), base = P.length / 3, ta = rnd(gi, ti, 246) * 6.3, lean = (rnd(gi, ti, 245) - 0.5) * 0.3, w = S + 1;
      for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) {
        // Vách gần dựng đứng, vai gồ ghề, chỏm tròn khép kín (mọi hướng gặp nhau ở cùng một đỉnh)
        const a = ((i % S) / S) * Math.PI * 2, f = j / R, c = Math.cos(a), s = Math.sin(a), g = 1 - f ** 3, prof = f < 0.45 ? 1.2 - 0.5 * f : 0.975 * Math.sqrt(Math.max(0, 1 - ((f - 0.45) / 0.55) ** 1.9)), lobes = 0.5 + 1.0 * n3(c * 1.3 + gi * 9 + ti * 3, f * 1.6, s * 1.3, 247), rib = 0.78 + 0.44 * n3(c * 3.6 + ti * 5, f * 4.5, s * 3.6 + gi * 3, 248);
        const r = t.r * prof * lobes * rib * (0.95 + 0.1 * rnd((i % S) + ti * 40, j, gi)), h = t.h * (f + (n2(c * 1.6 + ti * 7, s * 1.6 + gi * 5, 249) - 0.5) * 0.85 * f * g);
        P.push(t.x + c * r + Math.cos(ta) * lean * h * 0.5, h - 4, t.z + s * r + Math.sin(ta) * lean * h * 0.5); U.push((i / S) * t.r * 2.4, h * 0.36);
      }
      for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = base + j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d); }
    }
  }
  yield 'núi xa';
  const towers = list.flat(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(idx); g.computeVertexNormals(); yield 'núi xa: pháp tuyến';
    // Nắng, trời và sương xa tính sẵn: vách đá sáng, chỗ thoải phủ cây, càng xa càng ngả màu trời
    const n = g.getAttribute('normal'); let q = 0;
    for (const [k, t] of towers.entries()) { if (k % 3 === 2) yield 'núi xa: màu'; const haze = mix(0.3, 0.62, sm(110, 330, Math.max(Math.abs(t.x), Math.abs(t.z) - 90))); const [S, R] = grid(t); for (let i = 0; i < (R + 1) * (S + 1); i++, q++) {
      const nx = n.getX(q), ny = n.getY(q), nz = n.getZ(q), y = P[q * 3 + 1], x = P[q * 3], z = P[q * 3 + 2], sun = Math.max(0, nx * SUN[0] + ny * SUN[1] + nz * SUN[2]), green = Math.max(sm(0.16, 0.42, ny + (n3(x / 9, y / 9, z / 9, 250) - 0.5) * 0.6), sm(0.42, 0.56, n3(x / 7, y / 12, z / 7, 251)) * 0.85), k = 0.62 + 0.62 * n3(x / 4, y / 10, z / 4, 252);
      for (let v = 0; v < 3; v++) C.push(mix(mix(LIME[v], JUNGLE[v], green) * k * (SKY[v] + sun * RAY[v]), HAZE[v], haze + 0.2 * (1 - sm(0, 55, y))));
    } }
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.deleteAttribute('normal'); return g;
}
