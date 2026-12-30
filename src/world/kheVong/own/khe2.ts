import * as THREE from 'three';
import { hash, noise, type Layer, type V3 } from '../../saPa/kit';
import { markUV, type Mark } from '../atlas';
import type { Forge } from '../forge';
import { floored, onFloor } from '../ground';
import type { Piece } from '../layout';
import { localRect } from '../local';
import { CRETE, GRIT, HEWN, IRON, MARK, PAINT, WOOD } from '../parts';
import { Row, wallAt, type Outfit, type Side } from '../props';
import type { Work } from '../slice';
import { dim } from '../relics';
import { HALF } from '../structures';
import { smooth } from '../textures';
import { LAMP_CLEAR, type Yard } from '../yard';

/** Đồ nghề chung của khe 2 (sân 10, 11, 12, 5): đá xây theo lớp ảnh bất kỳ, gỗ vát cạnh, phù điêu cắt theo hình, thân rồng nổi, ống thon. */
export const TAU = Math.PI * 2;
export const both = (draw: (m: 1 | -1) => void) => { draw(-1); draw(1); };
/** Quay mặt trước về trục giữa sân. */
export const inward = (yd: Yard, p: Piece) => (p.x < yd.W / 2 ? HALF : -HALF);
/** Dựng trong khung đặt ở tâm khối, mặt trước +z quay theo `yaw`; X, Z: nửa rộng, nửa sâu trong khung đó. */
export function stand(yd: Yard, p: Piece, yaw: number, draw: (f: Forge, s: Forge, X: number, Z: number, H: number) => void) {
  const r = localRect(yd.id, p), f = yd.base(p.y), s = yd.small(p.y), turn = Math.abs(Math.sin(yaw)) > 0.5, x = (r.minX + r.maxX) / 2, z = (r.minZ + r.maxZ) / 2;
  f.at(x, 0, z, yaw, () => s.at(x, 0, z, yaw, () => draw(f, s, (turn ? p.d : p.w) / 2, (turn ? p.w : p.d) / 2, p.top)));
}
/** Bốn mặt đứng của khối: `draw` vẽ trong khung có mặt là z = 0, `h` nửa rộng mặt đó, `i` số thứ tự (0 trước, 1 phải, 2 sau, 3 trái). */
export function sides(f: Forge, s: Forge, X: number, Z: number, draw: (h: number, i: number) => void) {
  for (let i = 0; i < 4; i++) { const a = i * HALF, d = i % 2 ? X : Z, x = Math.sin(a) * d, z = Math.cos(a) * d; f.at(x, 0, z, a, () => s.at(x, 0, z, a, () => draw(i % 2 ? Z : X, i))); }
}
export const stain = (f: Forge, m: Mark, x: number, y: number, z: number, w: number, h: number, k: number) => f.sheet(MARK, [x, y, z], [w / 2, 0, 0], [0, h / 2, 0], markUV(m), 0xffffff, k);
export const gloom = (f: Forge, X: number, Z: number, H: number, pad = 0.14) => f.shade(() => f.box(CRETE, -X + pad, 0, -Z + pad, X - pad, H - 0.08, Z - pad, 0, { skip: 'b' }));
/** Đầu đinh tán chóp cụt trên mặt +z. */
export function stud(f: Forge, x: number, y: number, z: number, r = 0.035, hex = 0x6a5c50, l: Layer = IRON) {
  const n = 6, P = (i: number, q: number, o: number): V3 => { const a = (i / n) * TAU; return [x + Math.sin(a) * r * q, y + Math.cos(a) * r * q, z + o]; }, c: V3 = [x, y, z + r * 0.62];
  for (let i = 0; i < n; i++) { const k = 0.72 + 0.55 * Math.max(0, Math.cos(((i + 0.5) / n) * TAU)); f.quad(l, P(i + 1, 1, 0), P(i, 1, 0), P(i, 0.6, r * 0.5), P(i + 1, 0.6, r * 0.5), [[0, 0], [r, 0], [r, r], [0, r]], hex, [k, k, k, k]); f.tri(l, c, P(i + 1, 0.6, r * 0.5), P(i, 0.6, r * 0.5), [0, 0], [r, 0], [0, r], hex, [1.2, 1.1, 1.1]); }
}

/** Mặt xây ở z = 0: viên đá vát cạnh so le, dày mỏng khác nhau, mạch tối phía sau. Như `courses` của relics.ts nhưng chọn được lớp ảnh, và viên to nhỏ lệch hơn. */
export function ashlar(f: Forge, l: Layer, x0: number, x1: number, y0: number, y1: number, rows: number, size: number, seed: number, hex: number, o: { ao?: number; joint?: number; rough?: number; hues?: number[]; skip?: number } = {}) {
  const g = o.joint ?? 0.012, ao = o.ao ?? 0.7, D = 0.06, hs: number[] = []; let sum = 0; for (let r = 0; r < rows; r++) { const h = 0.8 + hash(r, seed, 9) * 0.45; hs.push(h); sum += h; }
  f.quad(l, [x0, y0, -D], [x1, y0, -D], [x1, y1, -D], [x0, y1, -D], [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], dim(hex, 0.3)); let y = y0;
  for (let r = 0; r < rows; r++) {
    const h = (hs[r] / sum) * (y1 - y0), a = y + g, c = y + h - g, b = Math.min(0.04, h * 0.14); y += h; let x = x0, i = 0;
    while (x < x1 - 0.01) {
      const q = hash(i, r, seed); let w = size * (0.6 + q * 0.85); if (i === 0 && r % 2) w *= 0.55; let e = x + w; if (x1 - e < size * 0.4) e = x1;
      const u = x + g, v = e - g, z = -0.02 + hash(i, r, seed + 2) * 0.034, t = [0.84, 1, 1.1, 0.93, 0.76][Math.floor(hash(i, r, seed + 1) * 5)] * (ao + (1 - ao) * Math.min(1, (r + 0.6) / 2.5)), tint = o.hues ? o.hues[Math.floor(hash(i, r, seed + 5) * o.hues.length)] : hex;
      const j = (n: number) => (hash(i * 5 + n, r, seed + 7) - 0.5) * (o.rough ?? 0.025), P: V3[] = [[u + b + j(0), a + b + j(1), z], [v - b + j(2), a + b + j(3), z + j(8)], [v - b + j(4), c - b + j(5), z], [u + b + j(6), c - b + j(7), z + j(9)]], E: V3[] = [[u, a, z - b - 0.02], [v, a, z - b - 0.02], [v, c, z - b - 0.02], [u, c, z - b - 0.02]], sh = seed * 0.37 + i * 0.9 + r * 0.61, U = (p: V3) => [p[0] + sh, p[1] + r * 0.43];
      f.quad(l, P[0], P[1], P[2], P[3], P.map(U), tint, [t * 0.93, t * 0.93, t * 1.03, t * 1.03]);
      for (let n = 0; n < 4; n++) { const m = (n + 1) % 4, k = t * [0.6, 0.86, 1.24, 0.86][n]; f.quad(l, E[n], E[m], P[m], P[n], [U(E[n]), U(E[m]), U(P[m]), U(P[n])], tint, [k, k, k, k]); }
      x = e; i++;
    }
  }
}
/** Bốn mặt xây quanh một khối. */
export const masonry = (f: Forge, s: Forge, l: Layer, X: number, Z: number, y0: number, y1: number, rows: number, size: number, seed: number, hex: number, o: Parameters<typeof ashlar>[10] = {}) => sides(f, s, X, Z, (h, i) => ashlar(f, l, -h, h, y0, y1, rows, size, seed + i * 7, hex, o));

/** Dầm gỗ / thép vát bốn cạnh từ a tới b, rộng `w` dày `h`, vân chạy dọc; hai đầu bịt. */
export function beam(f: Forge, l: Layer, a: V3, b: V3, w: number, h: number, hex: number, c = 0.025, caps = true) {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-6) return; d.divideScalar(len);
  const up = Math.abs(d.y) > 0.95, s = new THREE.Vector3(up ? 1 : -d.z, 0, up ? 0 : d.x).normalize(), t = new THREE.Vector3().crossVectors(d, s).normalize(); if (!up && t.y < 0) { t.negate(); s.negate(); }
  const W = w / 2, H = h / 2, ring: [number, number][] = [[-W + c, -H], [W - c, -H], [W, -H + c], [W, H - c], [W - c, H], [-W + c, H], [-W, H - c], [-W, -H + c]], sg = new THREE.Vector3().crossVectors(s, t).dot(d) > 0 ? 1 : -1, sh = hash(Math.round(a[0] * 31), Math.round(a[1] * 17 + a[2] * 13)) * 3;
  const P = (o: V3, i: number): V3 => { const [u, v] = ring[i]; return [o[0] + s.x * u + t.x * v, o[1] + s.y * u + t.y * v, o[2] + s.z * u + t.z * v]; }; let run = sh;
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, L = Math.hypot(ring[j][0] - ring[i][0], ring[j][1] - ring[i][1]), k = i % 2 ? 1.12 : i === 0 && !up ? 0.7 : 1, uv = [[run, sh], [run + L, sh], [run + L, sh + len], [run, sh + len]]; run += L; const q: V3[] = [P(a, i), P(a, j), P(b, j), P(b, i)]; if (sg > 0) f.quad(l, q[0], q[1], q[2], q[3], uv, hex, [k, k, k, k]); else f.quad(l, q[1], q[0], q[3], q[2], [uv[1], uv[0], uv[3], uv[2]], hex, [k, k, k, k]); }
  if (caps) for (const [o, m] of [[a, -1], [b, 1]] as [V3, number][]) for (let i = 1; i < 7; i++) { const A = P(o, 0), B = P(o, i), C = P(o, i + 1), U = (n: number) => [ring[n][0] * 1.7, ring[n][1] * 0.25]; if (m * sg > 0) f.tri(l, A, B, C, U(0), U(i), U(i + 1), dim(hex, 0.85)); else f.tri(l, A, C, B, U(0), U(i + 1), U(i), dim(hex, 0.85)); }
}

/** Khối cắt theo đường viền kín `pts` (mặt phẳng xy), mặt trước ở z1 vát cạnh `bevel`, thành kéo về z0; `back`: có cả mặt sau. */
export function carve(f: Forge, l: Layer, pts: [number, number][], z0: number, z1: number, hex: number, o: { bevel?: number; back?: boolean; k?: number; /** Vát thẳng từ chân lên mặt, không có thành đứng: rẻ gần một nửa, cho hoạ tiết mỏng. */ soft?: boolean } = {}) {
  let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; }); const P = area < 0 ? [...pts].reverse() : pts, n = P.length, b = o.bevel ?? 0.015, m = o.k ?? 1;
  const I = P.map((p, i): [number, number] => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [c[0] - p[0], c[1] - p[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1, x = -(u[1] / lu + v[1] / lv), y = u[0] / lu + v[0] / lv, q = Math.hypot(x, y) || 1, g = Math.min(2.2, 2 / Math.max(0.5, q)); return [p[0] + (x / q) * b * g, p[1] + (y / q) * b * g]; });
  const T = THREE.ShapeUtils.triangulateShape(I.map(([x, y]) => new THREE.Vector2(x, y)), []), F = (i: number, z: number): V3 => [I[i][0], I[i][1], z];
  for (const [a, c, d] of T) { f.tri(l, F(a, z1), F(c, z1), F(d, z1), I[a], I[c], I[d], hex, [m, m, m]); if (o.back) f.tri(l, F(a, z0), F(d, z0), F(c, z0), I[a], I[d], I[c], hex, [m, m, m]); }
  let run = 0; for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = P[i], c = P[j], L = Math.hypot(c[0] - a[0], c[1] - a[1]), up = (c[0] - a[0]) / (L || 1), k = m * (0.95 - 0.3 * up), zb = o.soft ? z0 : z1 - b, zs = o.back ? z0 + b : z0, w = zb - zs;
    f.quad(l, [a[0], a[1], zb], [c[0], c[1], zb], F(j, z1), F(i, z1), [[run, 0], [run + L, 0], [run + L, b * 1.4], [run, b * 1.4]], hex, [k * 1.12, k * 1.12, k * 1.12, k * 1.12]); if (w > 0.002) f.quad(l, [a[0], a[1], zs], [c[0], c[1], zs], [c[0], c[1], zb], [a[0], a[1], zb], [[run, 0], [run + L, 0], [run + L, w], [run, w]], hex, [k * 0.8, k * 0.8, k, k]); if (o.back) f.quad(l, F(i, z0), F(j, z0), [c[0], c[1], zs], [a[0], a[1], zs], [[run, 0], [run + L, 0], [run + L, b], [run, b]], hex, [k, k, k, k]); run += L;
  }
}
/** Đổi chỗ, phóng, lật ngang một đường viền. */
export const shape = (pts: readonly (readonly [number, number])[], x: number, y: number, k: number, m = 1, turn = 0): [number, number][] => { const c = Math.cos(turn), s = Math.sin(turn); return pts.map(([a, b]) => { const u = a * k * m, v = b * k; return [x + u * c - v * s, y + u * s + v * c]; }); };
/** Lưỡi lửa / lông bờm cong thon dần: gốc (x, y), hướng `ang`, dài `len`, gốc rộng `w`, uốn `curl` radian. */
export function tongue(x: number, y: number, ang: number, len: number, w: number, curl: number, n = 4): [number, number][] {
  const L: [number, number][] = [], R: [number, number][] = []; let px = x, py = y, a = ang; for (let i = 0; i <= n; i++) { const t = i / n, h = (w / 2) * (1 - t) ** 0.8 * (0.75 + 0.6 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5)); if (i === n) L.push([px, py]); else { L.push([px - Math.sin(a) * h, py + Math.cos(a) * h]); R.push([px + Math.sin(a) * h, py - Math.cos(a) * h]); } px += (Math.cos(a) * len) / n; py += (Math.sin(a) * len) / n; a += curl / n; }
  return [...R, ...L.reverse()];
}
/** Móng ngựa nổi trên mặt +z: hở đầu dưới, hàng lỗ đinh tối. */
export function horseshoe(f: Forge, x: number, y: number, z: number, R: number, hex: number, th = 0.05, turn = 0) {
  const n = 14, O: [number, number][] = [], I: [number, number][] = []; for (let i = 0; i <= n; i++) { const a = turn - 2.45 + (4.9 * i) / n, w = R * (0.27 + 0.05 * Math.cos((4.9 * i) / n - 2.45)), e = 1 + 0.12 * Math.cos(a - turn), q = R * 0.82; O.push([x + Math.sin(a) * R * 1, y + Math.cos(a) * R * e]); I.push([x + Math.sin(a) * (R - w), y + Math.cos(a) * (q * e - w * 0.6)]); }
  carve(f, IRON, [...O, ...I.reverse()], z, z + th, hex, { bevel: Math.min(0.02, th * 0.4) }); for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { const a = turn + m * (0.75 + i * 0.5), r = R * 0.86; f.sheet(PAINT, [x + Math.sin(a) * r, y + Math.cos(a) * r * 1.05, z + th + 0.002], [R * 0.035, 0, 0], [0, R * 0.05, 0], [0, 0, 1, 1], 0x17130f, 1); }
}
/** Ống bán kính đổi theo từng điểm, da có vằn sáng tối từng khoanh; không nắp. */
export function tube(f: Forge, l: Layer, pts: V3[], r: number[], seg: number, hex: number, band = 0) {
  const V = pts.map((p) => new THREE.Vector3(...p)), rings: { p: V3[]; n: V3[]; s: number }[] = []; let u = new THREE.Vector3(), run = 0;
  V.forEach((p, i) => { const d = V[Math.min(V.length - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)]).normalize(); if (i === 0) u.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); else run += p.distanceTo(V[i - 1]); u = u.clone().addScaledVector(d, -u.dot(d)).normalize(); const v = new THREE.Vector3().crossVectors(d, u), P: V3[] = [], N: V3[] = []; for (let q = 0; q <= seg; q++) { const t = (q / seg) * TAU, c = Math.cos(t), s = Math.sin(t), nx = u.x * c + v.x * s, ny = u.y * c + v.y * s, nz = u.z * c + v.z * s; P.push([p.x + nx * r[i], p.y + ny * r[i], p.z + nz * r[i]]); N.push([nx, ny, nz]); } rings.push({ p: P, n: N, s: run }); });
  for (let i = 0; i + 1 < rings.length; i++) { const a = rings[i], b = rings[i + 1], k = band ? [1 + band, 1 + band, 1 - band, 1 - band] : [1, 1, 1, 1], w = (Math.max(r[i], 0.05) * TAU) / seg; for (let q = 0; q < seg; q++) f.quad(l, a.p[q], a.p[q + 1], b.p[q + 1], b.p[q], [[q * w, a.s], [q * w + w, a.s], [q * w + w, b.s], [q * w, b.s]], hex, k, [a.n[q], a.n[q + 1], b.n[q + 1], b.n[q]]); }
}

// ───────────── Rồng đá chạm nổi ─────────────
/** Đầu rồng nhìn nghiêng, quay sang +x, cỡ 1: hàm dưới há, môi trên cong vút thành mào. */
const HEAD: readonly (readonly [number, number])[] = [[-0.5, -0.12], [-0.34, -0.3], [-0.06, -0.33], [0.1, -0.26], [0.3, -0.37], [0.52, -0.34], [0.57, -0.24], [0.38, -0.19], [0.17, -0.08], [0.34, -0.02], [0.52, -0.07], [0.62, 0.02], [0.72, 0.2], [0.7, 0.42], [0.58, 0.32], [0.48, 0.17], [0.32, 0.2], [0.24, 0.35], [0.06, 0.4], [-0.16, 0.33], [-0.44, 0.24]];
/** Đầu rồng: `k` cỡ, `m` hướng (±1), nổi từ z0 tới z0 + d; bờm lửa, sừng, râu, mắt sáng. `free`: đứng rời (vẽ cả mặt sau). */
export function dragonHead(f: Forge, l: Layer, x: number, y: number, z0: number, d: number, k: number, m: number, hex: number, turn = 0, free = false, eye = 0xffe08a) {
  const at = (a: number, b: number): [number, number] => shape([[a, b]], x, y, k, m, turn)[0], T = (a: number, b: number, ang: number, len: number, w: number, c: number, z: number, h: number, hue = hex) => carve(f, l, shape(tongue(a, b, ang, len, w, c), x, y, k, m, turn), free ? z0 + d * (0.5 - z / 2) : z0, z0 + d * (free ? 0.5 + z / 2 : z), hue, { bevel: 0.03 * k + 0.004, back: free, k: h, soft: !free });
  for (const [a, b, g, n, w, c] of [[-0.3, 0.26, 2.75, 0.8, 0.2, -0.9], [-0.42, 0.12, 2.95, 0.95, 0.22, -0.7], [-0.46, -0.04, 3.2, 0.9, 0.22, 0.6], [-0.36, -0.2, 3.5, 0.75, 0.2, 0.8]] as const) T(a, b, g, n, w, c, 0.5, 0.86, dim(hex, 0.92));
  T(0.02, 0.36, 2.2, 0.62, 0.13, 0.85, 0.62, 1.1); T(-0.1, -0.3, 4.2, 0.42, 0.16, 0.9, 0.55, 0.9); T(0.42, -0.35, 4.6, 0.3, 0.1, 0.8, 0.5, 0.9);
  carve(f, l, shape(HEAD, x, y, k, m, turn), free ? z0 + d * 0.12 : z0, z0 + d * 0.88, hex, { bevel: 0.035 * k, back: free });
  // Má, sống mũi, mí mắt nổi thêm một lớp
  const over = (p: readonly (readonly [number, number])[], h: number) => { carve(f, l, shape(p, x, y, k, m, turn), z0 + d * 0.8, z0 + d, hex, { bevel: 0.03 * k, k: h, soft: true }); if (free) f.at(0, 0, z0 * 2 + d, Math.PI, () => carve(f, l, shape(p, x, y, k, m, turn).map(([a, b]) => [-a, b] as [number, number]), z0 + d * 0.8, z0 + d, hex, { bevel: 0.03 * k, k: h, soft: true })); };
  over([[-0.42, -0.06], [-0.24, -0.2], [0, -0.18], [0.08, -0.04], [-0.02, 0.08], [-0.28, 0.1]], 1.02); over([[-0.12, 0.18], [0.06, 0.12], [0.26, 0.17], [0.2, 0.27], [0.04, 0.3]], 1.12); over([[0.44, 0.02], [0.56, 0.03], [0.62, 0.14], [0.54, 0.14]], 1.1);
  for (const s of free ? [1, -1] : [1]) { const e = at(0.1, 0.13), z = s > 0 ? z0 + d * 1.0 : z0; f.drum(l, [e[0], e[1], z - 0.004 * s], [e[0], e[1], z + 0.02 * k * s], 0.075 * k, 9, dim(hex, 0.7)); f.drum('glow', [e[0], e[1], z], [e[0], e[1], z + 0.032 * k * s], 0.045 * k, 8, eye); }
  // Răng
  for (const [a, b, u] of [[0.28, -0.02, -1], [0.38, -0.03, -1], [0.48, -0.05, -1], [0.3, -0.2, 1], [0.42, -0.23, 1]] as const) carve(f, l, shape([[a - 0.028, b], [a + 0.028, b], [a, b + u * 0.085]], x, y, k, m, turn), free ? z0 + d * 0.3 : z0 + d * 0.3, z0 + d * 0.7, 0xe6dfcb, { bevel: 0.012 * k, back: free, soft: !free });
}
/** Thân rồng uốn sóng chạm nổi trên mặt z = `z`: nửa ống dẹt theo đường `path`, vảy vằn, vây lưng, bụng. Trả về hướng ở đầu. */
export function serpent(f: Forge, l: Layer, path: [number, number][], r: (t: number) => number, depth: number, z: number, hex: number, o: { fin?: number; side?: number; seg?: number } = {}) {
  const n = path.length, seg = o.seg ?? 5, side = o.side ?? 1, R: { p: V3[]; n: V3[]; s: number; c: [number, number]; d: [number, number]; q: number }[] = []; let run = 0;
  path.forEach((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d: [number, number] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], q = r(i / (n - 1)); if (i) run += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]); const P: V3[] = [], N: V3[] = []; for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI, c = Math.cos(t), e = Math.sin(t); P.push([p[0] - d[1] * c * q, p[1] + d[0] * c * q, z + e * depth * Math.min(1, q / r(0.6))]); const v = new THREE.Vector3(-d[1] * c, d[0] * c, e * 1.3).normalize(); N.push([v.x, v.y, v.z]); } R.push({ p: P, n: N, s: run, c: p, d, q }); });
  for (let i = 0; i + 1 < n; i++) { const a = R[i], b = R[i + 1], k = i % 2 ? [1.14, 1.14, 0.8, 0.8] : [1.05, 1.05, 0.74, 0.74]; for (let s = 0; s < seg; s++) f.quad(l, a.p[s], a.p[s + 1], b.p[s + 1], b.p[s], [[s * 0.1, a.s], [s * 0.1 + 0.1, a.s], [s * 0.1 + 0.1, b.s], [s * 0.1, b.s]], hex, [k[0], k[0], k[2], k[2]], [a.n[s], a.n[s + 1], b.n[s + 1], b.n[s]]);
    if (o.fin && a.q > r(0.6) * 0.35) { const h = o.fin * a.q, nx = -a.d[1] * side, ny = a.d[0] * side, e = b.c, A: [number, number] = [a.c[0] + nx * a.q * 0.8, a.c[1] + ny * a.q * 0.8], B: [number, number] = [e[0] + nx * a.q * 0.8, e[1] + ny * a.q * 0.8], C: [number, number] = [a.c[0] * 0.75 + e[0] * 0.25 - a.d[0] * h * 0.3 + nx * (a.q + h), a.c[1] * 0.75 + e[1] * 0.25 - a.d[1] * h * 0.3 + ny * (a.q + h)], u = depth * 0.35; const tri = (p: V3, q: V3, s: V3) => { const w = (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]); if (w > 0) f.tri(l, p, q, s, [p[0], p[1]], [q[0], q[1]], [s[0], s[1]], hex, [1, 1, 1.15]); else f.tri(l, p, s, q, [p[0], p[1]], [s[0], s[1]], [q[0], q[1]], hex, [1, 1.15, 1]); }; tri([A[0], A[1], z + u], [B[0], B[1], z + u], [C[0], C[1], z + u * 0.6]); } }
  return R[n - 1].d;
}
/** Cụm sóng nước (thuỷ ba): các vành nửa tròn đồng tâm nổi trên mặt +z, chân ở y. */
export function wave(f: Forge, l: Layer, x: number, y: number, z: number, r: number, rings: number, th: number, hex: number, k = 1) {
  const n = 6; for (let q = 0; q < rings; q++) { const R = r * (1 - q / rings), w = (r / rings) * 0.62, zt = z + th * (0.7 + 0.3 * (q / rings)), P = (i: number, e: number, h: number): V3 => { const a = (i / n) * Math.PI; return [x + Math.cos(a) * e, y + Math.sin(a) * e * 0.92, h]; }; for (let i = 0; i < n; i++) { const m = k * (0.9 + 0.2 * Math.sin(((i + 0.5) / n) * Math.PI)), U = [[0, 0], [w, 0], [w, 0.1], [0, 0.1]]; f.quad(l, P(i, R - w, zt), P(i, R, zt - th * 0.45), P(i + 1, R, zt - th * 0.45), P(i + 1, R - w, zt), U, hex, [m, m * 1.15, m * 1.15, m]); if (!q) f.quad(l, P(i, R, zt - th * 0.45), P(i, R + 0.012, z), P(i + 1, R + 0.012, z), P(i + 1, R, zt - th * 0.45), U, hex, [m, m * 0.6, m * 0.6, m]); } }
}
/** Phiến đá đua ra: khối vát kèm mặt gầm (khối thường không có đáy, ngước lên sẽ thấy trời). */
export function slab(f: Forge, l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number, hex: number, o: { rough?: number; seed?: number; ao?: number } = {}) {
  f.block(l, x0, y0, z0, x1, y1, z1, b, hex, o); f.quad(l, [x0 + b, y0 + 0.002, z0 + b * 0.3], [x1 - b, y0 + 0.002, z0 + b * 0.3], [x1 - b * 0.3, y0 + 0.002, z1 - b], [x0 + b * 0.3, y0 + 0.002, z1 - b], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], dim(hex, 0.6));
}
/** Dải cánh sen dọc x: mỗi cánh một phiến vát, úp (`up` = 1 mũi lên, −1 mũi xuống). */
export function lotus(f: Forge, l: Layer, x0: number, x1: number, y: number, h: number, z: number, th: number, hex: number, up: 1 | -1 = 1, w0 = 0.34) {
  const n = Math.max(1, Math.round((x1 - x0) / w0)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const c = x0 + (i + 0.5) * w, a = w * 0.47; carve(f, l, [[-a * 0.92, 0], [a * 0.92, 0], [a, h * 0.6], [0, h], [-a, h * 0.6]].map(([u, v]) => [c + u, y + v * up] as [number, number]), z, z + th, i % 2 ? hex : dim(hex, 0.94), { bevel: Math.min(0.045, w * 0.16), soft: true }); }
}

/** Lớp phủ mềm (tuyết, tro, cát) loang mép quanh (x, y) sân. */
export function drift(yd: Yard, x: number, y: number, r: number, hex: number, k: number, seed: number, gain = 1, h = 0.0045) {
  const c = new THREE.Color(hex).multiplyScalar(gain), q = 0.8, a = (X: number, Y: number) => { const d = Math.hypot(X - x, Y - y) / r; return [c.r, c.g, c.b, smooth(1, 0.35, d + (noise(X * 0.8, Y * 0.8, seed) - 0.5) * 0.9) * smooth(1, 0.82, d) * k]; }, n = Math.ceil(r / q);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const X = x + i * q, Y = y + j * q, U = X + q, V = Y + q; if (X < 0.3 || Y < 0.2 || U > yd.W - 0.3 || V > yd.D - 0.2 || !floored(yd, X + q / 2, Y + q / 2)) continue; const p = [a(X, V), a(U, V), a(U, Y), a(X, Y)]; if (p.some((e) => e[3] > 0.03)) yd.big(Y).cell(GRIT, yd.wx(X), yd.wz(V), yd.wx(U), yd.wz(Y), h, p, (i + j) % 2 === 0); }
}
/** Miếng phẳng trên nền (toạ độ sân), luôn ngửa lên; `k` là độ sáng, riêng lớp mềm GRIT là độ đậm. */
export function flat(yd: Yard, l: Layer, pts: [number, number][], h: number, hex: number, k: number[]) {
  const P = pts.map(([x, y]): V3 => [yd.wx(x), h, yd.wz(y)]), U = P.map((p) => [p[0] * 0.5, p[2] * 0.5]), f = yd.big(pts[0][1]), up = (P[1][2] - P[0][2]) * (P[2][0] - P[0][0]) - (P[1][0] - P[0][0]) * (P[2][2] - P[0][2]) > 0;
  for (let i = 1; i + 1 < P.length; i++) { const [a, b] = up ? [i, i + 1] : [i + 1, i]; f.tri(l, P[0], P[a], P[b], U[0], U[a], U[b], hex, [k[0], k[a], k[b]]); }
}
/** Vạch sơn cũ mòn từng quãng, dọc theo `pts` (cách nhau dưới nửa mét), rộng `w`; sơn ngấm vào nền nên không nổi lên. */
export function wornLine(yd: Yard, pts: [number, number][], w: number, hex: number, k: number, seed: number) {
  const n = pts.length - 1, side = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), at = (i: number, m: number): [number, number] => [pts[i][0] + side[i][0] * m * w / 2, pts[i][1] + side[i][1] * m * w / 2], wear = ([x, y]: [number, number]) => k * smooth(0.3, 0.62, noise(x * 0.8, y * 0.8, seed)) * (0.7 + noise(x * 4, y * 4, seed + 1) * 0.5);
  for (let i = 0; i < n; i++) { const q = [at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1)], e = q.map(wear); if (e.every((v) => v < 0.03) || q.some(([x, y]) => !floored(yd, x, y) || yd.toSolid(x, y) < 0.05)) continue; flat(yd, GRIT, q, 0.0045, hex, e); }
}
/** Dựng trên đỉnh mỏm đá cao 3 m tại (x, y) sân; +z quay theo `yaw`. */
export const crown = (yd: Yard, x: number, y: number, yaw: number, draw: (f: Forge) => void) => { const f = yd.base(y); f.at(yd.wx(x), 2.95, yd.wz(y), yaw, () => draw(f)); };
/** Bốn góc sân đối xứng của (x, y), hướng nhìn vào giữa sân. */
export const corners = (yd: Yard, x: number, y: number, draw: (x: number, y: number, yaw: number, i: number) => void) => [[x, y], [yd.W - x, y], [x, yd.D - y], [yd.W - x, yd.D - y]].forEach(([a, b], i) => draw(a, b, Math.atan2(yd.W / 2 - a, b - yd.D / 2), i));
/** Chia dài thành ô rộng chừng `w`. */
export const bays = (L: number, w: number, draw: (a: number, b: number, i: number, n: number) => void) => { const n = Math.max(1, Math.round(L / w)); for (let i = 0; i < n; i++) draw((L * i) / n, (L * (i + 1)) / n, i, n); };
/** Lõi tường tối sau lớp ốp. */
export const core = (f: Forge, l: Layer, L: number, H: number, T: number, hex: number, front = -0.05) => f.box(l, 0, 0, -T, L, H - 0.02, front, hex, { skip: 'b', ao: 0.55 });
/** Đế đèn đá trên gờ tường. */
export const foot = (f: Forge, hex: number, r = 0.24, h = 0.32, l: Layer = HEWN) => f.block(l, -r, 1.17, -r, r, 1.17 + h, r, 0.05, hex, { rough: 0.02, seed: 3 });
/** Ván ngang ốp mặt z = 0: mỗi tấm dài ngắn, bạc màu khác nhau, khe hở tối. */
export function planks(f: Forge, x0: number, x1: number, y0: number, y1: number, rows: number, seed: number, hues: number[], o: { z?: number; len?: number } = {}) {
  const h = (y1 - y0) / rows, z = o.z ?? 0, len = o.len ?? 3.2; for (let r = 0; r < rows; r++) { let x = x0, i = 0; while (x < x1 - 0.01) { let e = x + len * (0.55 + hash(i, r, seed) * 0.8); if (x1 - e < len * 0.35) e = x1; const k = hash(i, r, seed + 1), q = (k - 0.5) * 0.02; f.box(WOOD, x + 0.006, y0 + r * h + 0.008, z - 0.04, e - 0.006, y0 + (r + 1) * h - 0.008, z + q, hues[Math.floor(hash(i, r, seed + 2) * hues.length)], { rot: true, skip: 'n', ao: r ? 1 : 0.8 }); x = e; i++; } }
}
/** Mặt lưới mềm: P[i][j], i sang phải, j lên trên khi nhìn từ phía ngoài; pháp tuyến nội suy từ lưới. `loop`: cột cuối nối về cột đầu. */
export function skin(f: Forge, l: Layer, P: V3[][], hex: number, o: { k?: (i: number, j: number) => number; uv?: (p: V3, i: number, j: number) => number[]; loop?: boolean } = {}) {
  const n = P.length, m = P[0].length, at = (i: number, j: number) => P[o.loop ? (i + n - (i === n ? n : 0)) % n : Math.max(0, Math.min(n - 1, i))][Math.max(0, Math.min(m - 1, j))], N = P.map((_, i) => P[0].map((__, j): V3 => {
    const a = at(o.loop ? (i + n - 1) % n : i - 1, j), b = at(o.loop ? (i + 1) % n : i + 1, j), c = at(i, j - 1), d = at(i, j + 1), u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]], x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0], q = Math.hypot(x, y, z) || 1; return [x / q, y / q, z / q];
  })), K = o.k ?? (() => 1), run = [0]; for (let i = 1; i <= n; i++) { const a = P[i - 1][0], b = P[i % n][0]; run.push(run[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2], (b[1] - a[1]) * 0.3)); } const U = (i: number, j: number) => { const p = P[i % n][j]; return o.uv ? o.uv(p, i, j) : [run[i], p[1]]; };
  for (let i = 0; i < (o.loop ? n : n - 1); i++) { const e = (i + 1) % n; for (let j = 0; j + 1 < m; j++) f.quad(l, P[i][j], P[e][j], P[e][j + 1], P[i][j + 1], [U(i, j), U(i + 1, j), U(i + 1, j + 1), U(i, j + 1)], hex, [K(i, j), K(e, j), K(e, j + 1), K(i, j + 1)], [N[i][j], N[e][j], N[e][j + 1], N[i][j + 1]]); }
}
/** Như `wallAt` nhưng kéo món đồ ra sát mặt tường: vách đá chỉ cách tâm tường 0,4 m ở tầm 1,5 m và 0,75 m ở tầm 2,5 m, đặt sâu hơn là chìm vào đá. */
export const nook = (yd: Yard, side: Side, y: number, draw: (f: Forge, s: Forge) => void, out = 0.36) => wallAt(yd, side, y, (f, s) => f.at(0, 0, out, 0, () => s.at(0, 0, out, 0, () => draw(f, s))));
/** Rải đồ dọc vách như `outfit` của props.ts nhưng không có lớp đất đắp chung và cỏ: lớp đó hở đầu ở mép hang, đất sẫm thì chìm, tuyết trắng thì lộ. `bank` tự đắp từng đoạn tường [a, b] giữa hai miệng hang. */
export function* rig(yd: Yard, o: Outfit, bank: (side: Side, a: number, b: number) => void): Work {
  for (const sd of [-1, 1] as Side[]) {
    const row = new Row(yd, sd), g = o.grand; if (g && row.take(g.at, g.half)) wallAt(yd, sd, g.at, (f) => g.draw(f, 3 + sd));
    for (const w of o.lamps) { const y = row.near(w, 0.55, 5, LAMP_CLEAR); if (y !== null) wallAt(yd, sd, y, (f, s) => o.lamp(f, s, Math.round(y * 3) + yd.id)); } yield 'cột đèn';
    let a = 0; for (const c of [...yd.caves.filter((v) => v.side === sd).map((v) => yd.D - (v.z - yd.wz(yd.D))).sort((p, q) => p - q), Infinity]) { const b = Math.min(yd.D, c - 2); if (b - a > 0.5) bank(sd, a, b); a = c + 2; } yield 'đá lèn';
    for (let y = 1.0 + (sd > 0 ? 0.6 : 0), k = sd > 0 ? Math.ceil(o.own.length / 2) : 0; y < yd.D - 1.5;) { const m = o.own[k % o.own.length], c = y + m.half; if (!row.take(c, m.half + 0.1)) { y += 0.5; continue; } m.draw(yd, sd, c, Math.floor(c * 10) + yd.id * 31); k++; y = c + m.half + 0.4 + hash(k, sd, yd.id) * 1.0; yield 'đồ dọc tường'; }
    for (let y = 3.2; y < yd.D - 2; y += 3.4 + hash(Math.round(y * 9), sd, 5) * 2.4) { const x = sd < 0 ? 0.75 : yd.W - 0.75; if (yd.clear(sd, y, 3.6) && yd.free(x, y, 2) && onFloor(yd, x, y) && yd.toSolid(x, y) > 1.5) wallAt(yd, sd, y, (f, s) => o.low(f, s, Math.floor(y * 9))); } yield 'đồ thấp';
  }
}
