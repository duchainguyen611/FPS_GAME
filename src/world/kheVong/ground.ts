import * as THREE from 'three';
import { hash, noise } from '../saPa/kit';
import { markUV, type Mark } from './atlas';
import { tone } from './forge';
import type { Piece } from './layout';
import { CRETE, GRIT, LUMP, MARK, SOIL } from './parts';
import { clamp, rng, smooth } from './textures';
import type { Work } from './slice';
import type { Yard } from './yard';

/** Mặt đất năm sân: đất đá than ẩm (màu đỉnh theo mảng: lối mòn, vệt than, chân tường sẫm), đá dăm rải, vết bánh xe, vũng nước. Mặt đi lại phẳng đúng y 0 như va chạm. */
type C4 = [number, number, number, number];
const mixInto = (c: number[], hex: number, t: number) => { const m = tone(hex); c[0] += (m.r - c[0]) * t; c[1] += (m.g - c[1]) * t; c[2] += (m.b - c[2]) * t; };
const segDist = (x: number, y: number, a: number, b: number, c: number, d: number) => { const u = c - a, v = d - b, t = clamp(((x - a) * u + (y - b) * v) / (u * u + v * v || 1)); return Math.hypot(x - a - u * t, y - b - v * t); };

/** Lối mòn [x0, y0, x1, y1, nửa bề rộng] và chỗ than vương [x, y, bán kính, độ đậm] của từng sân (toạ độ sân). */
interface Wear { paths: [number, number, number, number, number][]; coal: [number, number, number, number][]; dry: number; damp: number }
const WEAR: Record<number, Wear> = {
  1: { dry: 0xa39a8d, damp: 0x68625b, paths: [[24, 0, 24, 36, 3.4], [15, 10, 24, 14, 1.5], [15, 26, 24, 20, 1.5], [33, 10, 24, 14, 1.5], [33, 26, 24, 20, 1.5]], coal: [[17, 25, 5.2, 1], [31, 25, 5.2, 1], [16, 31, 3.6, 0.9], [32, 31, 3.4, 0.9], [2, 24, 3, 0.7], [46, 25, 3, 0.7], [44, 2, 3, 0.7]] },
  2: { dry: 0x9d958a, damp: 0x635e58, paths: [[29, 0, 29, 46, 3.2], [29, 20, 6, 34, 1.6], [29, 20, 52, 34, 1.6]], coal: [[14, 23, 4.4, 0.75], [44, 23, 4.4, 0.75], [14, 40, 4, 0.9], [44, 5, 4, 0.8], [3, 32, 3.6, 0.9], [55, 33, 3.4, 0.9], [35, 41, 4.4, 0.5], [22, 8, 3.4, 0.5]] },
  3: { dry: 0x7d8784, damp: 0x4b5654, paths: [], coal: [[25, 4, 4, 0.4]] },
  4: { dry: 0x989086, damp: 0x625d57, paths: [[10.2, 0, 10.2, 100, 0.8], [17.8, 0, 17.8, 100, 0.8]], coal: [[14, 12, 4, 0.8], [14, 42, 4, 0.8], [14, 71, 4, 0.8], [14, 94, 3.4, 0.7]] },
  5: { dry: 0xa39a90, damp: 0x67615b, paths: [[32, 0, 32, 22, 3.2], [32, 14, 10, 34, 1.9], [32, 14, 54, 34, 1.9]], coal: [[6, 14, 4, 0.6], [58, 14, 4, 0.6], [32, 23, 5, 0.45]] },
  6: { dry: 0x959388, damp: 0x5b5f58, paths: [[26, 0, 26, 44, 3.2]], coal: [] },
  7: { dry: 0xa1978b, damp: 0x655f59, paths: [[28, 0, 28, 48, 3.2]], coal: [] },
  8: { dry: 0x9c8a80, damp: 0x5f5250, paths: [[26, 0, 26, 52, 3.2]], coal: [] },
  9: { dry: 0x918f92, damp: 0x5c5c63, paths: [[28, 0, 28, 44, 3.2]], coal: [] },
  10: { dry: 0xa89880, damp: 0x6b5e50, paths: [[32, 0, 32, 48, 3.2]], coal: [] },
  11: { dry: 0x98a0a6, damp: 0x606a72, paths: [[26, 0, 26, 48, 3.2]], coal: [] },
  12: { dry: 0x8f8f94, damp: 0x57585f, paths: [[28, 0, 28, 48, 3.2]], coal: [] },
  13: { dry: 0xada08a, damp: 0x6e6353, paths: [[20, 0, 20, 38, 3.2]], coal: [] },
};
const coalAt = (id: number, x: number, y: number) => { let k = 0; for (const [a, b, r, s] of WEAR[id].coal) { const d = Math.hypot(x - a, (y - b) * 0.72) + (noise(x * 0.7, y * 0.7, 31) - 0.5) * r * 0.9; k = Math.max(k, smooth(r, r * 0.25, d) * s); } return k; };

/** Màu đỉnh của đất ở (x, y). */
function soilColor(yd: Yard, x: number, y: number): C4 {
  const w = WEAR[yd.id], n = noise(x * 0.11, y * 0.11, yd.id) * 0.8 + noise(x * 0.27, y * 0.27, yd.id + 7) * 0.2, c = [0, 0, 0]; mixInto(c, w.damp, 1); mixInto(c, w.dry, smooth(0.24, 0.74, n));
  let p = 0; for (const [a, b, e, f, r] of w.paths) p = Math.max(p, smooth(r * 1.25, r * 0.4, segDist(x, y, a, b, e, f) + (noise(x * 0.5, y * 0.5, 13) - 0.5) * 1.4)); mixInto(c, 0xb0a698, p * 0.55);
  mixInto(c, 0x2c2c2f, coalAt(yd.id, x, y) * 0.8);
  // Quái kéo lê từ hang ra: vệt đất xới sẫm
  for (const v of yd.caves) { const dx = Math.abs(yd.wx(x) - v.wall), dz = Math.abs(yd.wz(y) - v.z); mixInto(c, 0x3a3532, smooth(7.5, 0.5, dx) * smooth(2.6, 0.8, dz + (noise(x, y, 5) - 0.5) * 1.6) * 0.62); }
  const wall = Math.min(x, yd.W - x, y, yd.D - y), k = (0.66 + 0.34 * smooth(0, 2.8, wall + (n - 0.5) * 1.6)) * (0.66 + 0.34 * smooth(0, 1.6, yd.toSolid(x, y))) * (0.95 + noise(x * 0.22, y * 0.22, 3) * 0.1);
  return [c[0] * k, c[1] * k, c[2] * k, 1];
}
/** Chia một ô chữ nhật (toạ độ sân) thành lưới `step` m rồi gọi `cell`. */
function grid(x0: number, y0: number, x1: number, y1: number, step: number, cell: (x: number, y: number, a: number, b: number, i: number, j: number) => void) {
  for (let j = 0, m = Math.max(1, Math.round((y1 - y0) / step)); j < m; j++) row(x0, y0, x1, y1, step, j, cell);
}
/** Một hàng ô (thứ `j`) của {@link grid}. */
function row(x0: number, y0: number, x1: number, y1: number, step: number, j: number, cell: (x: number, y: number, a: number, b: number, i: number, j: number) => void) {
  const n = Math.max(1, Math.round((x1 - x0) / step)), m = Math.max(1, Math.round((y1 - y0) / step));
  for (let i = 0; i < n; i++) cell(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * j) / m, x0 + ((x1 - x0) * (i + 1)) / n, y0 + ((y1 - y0) * (j + 1)) / m, i, j);
}
const span = (p: Piece) => [p.x - p.w / 2, p.y - p.d / 2, p.x + p.w / 2, p.y + p.d / 2] as const;

/** Nền đất của một mảng sàn. */
export function* soilFloor(yd: Yard, p: Piece): Work {
  const memo = new Map<string, C4>(), col = (x: number, y: number) => { const k = `${x.toFixed(2)},${y.toFixed(2)}`; let c = memo.get(k); if (!c) memo.set(k, c = soilColor(yd, x, y)); return c; };
  const [x0, y0, x1, y1] = span(p), m = Math.max(1, Math.round((y1 - y0) / 1.6));   // từng hàng một: cùng thứ tự ô như lưới liền
  for (let r = 0; r < m; r++) { if (r % 2) yield 'nền đất'; row(x0, y0, x1, y1, 1.6, r, (x, y, a, b, i, j) => yd.base(y).cell(SOIL, yd.wx(x), yd.wz(b), yd.wx(a), yd.wz(y), 0, [col(x, b), col(a, b), col(a, y), col(x, y)], (i + j) % 2 === 0)); }
}
/** Mặt bê tông: màu loang theo mảng, mạch tấm, nứt, sứt; `y0` cao độ, `hex` màu gốc, `joint` cỡ tấm (m). */
export function creteFloor(yd: Yard, x0: number, y0: number, x1: number, y1: number, top: number, hex: number, joint = 2.6, wet = 0) {
  const m = tone(hex), col = (x: number, y: number): C4 => { const e = Math.min(x - x0, x1 - x, y - y0, y1 - y), n = noise(x * 0.3, y * 0.3, 41), k = (0.74 + n * 0.36 + (noise(x * 1.3, y * 1.3, 43) - 0.5) * 0.16) * (0.78 + 0.22 * smooth(0, 0.9, e)) * (1 - wet * smooth(0.45, 0.7, noise(x * 0.24, y * 0.24, 47)) * 0.4); return [m.r * k, m.g * k, m.b * k * (0.97 + n * 0.06), 1]; };
  grid(x0, y0, x1, y1, 1.5, (x, y, a, b, i, j) => yd.base(y).cell(CRETE, yd.wx(x), yd.wz(b), yd.wx(a), yd.wz(y), top, [col(x, b), col(a, b), col(a, y), col(x, y)], (i + j) % 2 === 0));
  const nx = Math.round((x1 - x0) / joint), ny = Math.round((y1 - y0) / joint), s = Math.round(x0 * 7 + y0 * 3);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const X = x0 + ((i + 0.5) * (x1 - x0)) / nx, Y = y0 + ((j + 0.5) * (y1 - y0)) / ny, w = (x1 - x0) / nx, d = (y1 - y0) / ny, h = hash(i, j, s);
    if (j) decal(yd, 'joint', X, Y - d / 2, w, 0.14, 0, top + 0.006, 0.75); if (i) decal(yd, 'joint', X - w / 2, Y, d, 0.14, Math.PI / 2, top + 0.006, 0.75);
    if (h < 0.3) decal(yd, h < 0.15 ? 'crack' : 'split', X + (hash(i, j, s + 1) - 0.5) * w * 0.4, Y + (hash(i, j, s + 2) - 0.5) * d * 0.4, 1.3 + h * 4, 1.3 + h * 4, h * 40, top + 0.007, 0.8);
    else if (h > 0.86) decal(yd, 'chip', X, Y - d / 2, 0.8 + h * 0.4, 0.5, h * 9, top + 0.008, 0.8); else if (h > 0.72) decal(yd, h > 0.79 ? 'smear' : 'oil', X, Y, 1.6, 1.4, h * 30, top + 0.0065, 0.6);
  }
}
/** Dán một vết lên mặt đất tại (x, y) sân: rộng `w`, dài `d`, xoay `a`. */
export function decal(yd: Yard, m: Mark, x: number, y: number, w: number, d: number, a: number, top: number, k: number, hex = 0xffffff) {
  const c = Math.cos(a), s = Math.sin(a);
  yd.big(y).sheet(MARK, [yd.wx(x), top, yd.wz(y)], [(c * w) / 2, 0, (-s * w) / 2], [(-s * d) / 2, 0, (-c * d) / 2], markUV(m), hex, k);
}
/** Vệt bánh xe chạy qua các điểm (toạ độ sân), hai bánh cách nhau 1,7 m, đậm nhạt thất thường. */
export function tracks(yd: Yard, pts: [number, number][], seed: number, k = 0.8, gauge = 1.7) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, 0, y))), n = Math.max(2, Math.round(curve.getLength() / 1.3)), P = curve.getSpacedPoints(n), t = markUV('tyre');
  const side = P.map((_, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [-(b.z - a.z) / l, (b.x - a.x) / l]; }), fade = (i: number, s: number) => k * smooth(0, 3, Math.min(i, n - i)) * (0.35 + 0.8 * noise(i * 0.35, s * 3, seed));
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const V = (q: number, e: number): [number, number, number] => [yd.wx(P[q].x + side[q][0] * (s * gauge / 2 + e * 0.2)), 0.009, yd.wz(P[q].z + side[q][1] * (s * gauge / 2 + e * 0.2))], a = fade(i, s), b = fade(i + 1, s);
    yd.big(P[i].z).quad(MARK, V(i, 1), V(i, -1), V(i + 1, -1), V(i + 1, 1), [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], 0xffffff, [a, a, b, b]);
  }
}
/** Than cám, đá vụn rải mềm mép quanh chỗ than vương. */
export function coalSpill(yd: Yard) {
  const a = tone(0x34353a);
  for (const [x, y, r] of WEAR[yd.id].coal) {
    const c = (X: number, Y: number): C4 => { const d = Math.hypot(X - x, (Y - y) * 0.72) / r, k = smooth(1, 0.3, d + (noise(X * 0.9, Y * 0.9, 37) - 0.5) * 0.9) * smooth(1, 0.8, d) * 0.95; return [a.r, a.g, a.b, k]; };
    grid(Math.max(0.3, x - r), Math.max(0.2, y - r * 1.38), Math.min(yd.W - 0.3, x + r), Math.min(yd.D - 0.2, y + r * 1.38), 0.95, (X, Y, U, V, i, j) => { if (!floored(yd, (X + U) / 2, (Y + V) / 2)) return; const q = [c(X, V), c(U, V), c(U, Y), c(X, Y)]; if (q.some((e) => e[3] > 0.03)) yd.big(Y).cell(GRIT, yd.wx(X), yd.wz(V), yd.wx(U), yd.wz(Y), 0.005, q, (i + j) % 2 === 0); });
  }
}
/** Chỗ này là mặt đất phẳng y 0 (không phải khe, giếng, bệ). */
export const floored = (yd: Yard, x: number, y: number) => yd.r.pieces.some((p) => p.kind === 'floor' && p.top === 0 && p.name !== 'bridge' && p.name !== 'walk' && p.name !== 'link' && Math.abs(x - p.x) <= p.w / 2 && Math.abs(y - p.y) <= p.d / 2);
/** Đá ba lát dưới ray: dải rải theo tim ray `x`, mép loang vào đất. */
export function ballast(yd: Yard, x: number, y0: number, y1: number, half: number) {
  const O = [-half - 0.6, -half, -half * 0.5, 0, half * 0.5, half, half + 0.6], n = Math.round((y1 - y0) / 1.2), a = tone(0x8f8b85), b = tone(0x55524f);
  const c = (i: number, y: number): C4 => { const t = noise(y * 0.3, i * 1.3, 51), k = i === 0 || i === 6 ? 0 : i === 1 || i === 5 ? 0.45 + t * 0.55 : 1, q = smooth(0.35, 0.8, noise(y * 0.17, i * 0.4, 53)); return [b.r + (a.r - b.r) * q, b.g + (a.g - b.g) * q, b.b + (a.b - b.b) * q, k * smooth(0, 1.5, Math.min(y - y0, y1 - y) + 0.2)]; };
  for (let j = 0; j < n; j++) for (let i = 0; i < 6; i++) { const Y = y0 + ((y1 - y0) * j) / n, V = y0 + ((y1 - y0) * (j + 1)) / n; yd.big(Y).cell(GRIT, yd.wx(x + O[i]), yd.wz(V), yd.wx(x + O[i + 1]), yd.wz(Y), 0.004, [c(i, V), c(i + 1, V), c(i + 1, Y), c(i, Y)], (i + j) % 2 === 0); }
}
/** Sỏi, đá vụn thật nằm rải: dày ở chân tường, chỗ than, thưa ở lối đi. */
export function pebbles(yd: Yard, count: number, seed: number) {
  const r = rng(seed);
  for (let i = 0, n = 0; n < count && i < count * 6; i++) {
    const x = 0.4 + r() * (yd.W - 0.8), y = 0.3 + r() * (yd.D - 0.6), wall = Math.min(x, yd.W - x, y, yd.D - y), c = coalAt(yd.id, x, y), q = r();
    if (q > 0.16 + 0.75 * smooth(2.2, 0, wall) + c * 0.7 || !floored(yd, x, y) || yd.toSolid(x, y) < 0.05) continue;
    n++; const R = 0.018 + r() ** 3 * 0.07 * (wall < 1.4 ? 1.5 : 1); yd.small(y).pebble(c > 0.35 ? LUMP : CRETE, yd.wx(x), 0, yd.wz(y), R, i + seed, c > 0.35 ? 0x26272b : [0x8c8780, 0x6d6a66, 0x9a8f80, 0x55565a][i % 4]);
  }
}

// ───────────── Vũng nước ─────────────

const VS = `
attribute float a; varying float vA; varying vec3 vW;
#include <fog_pars_vertex>
void main() { vA = a; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`;
const FS = `
uniform float uTime; uniform vec3 uSun, uSunCol, uZenith, uMid, uLow, uRock, uMud;
varying float vA; varying vec3 vW;
#include <common>
#include <fog_pars_fragment>
float h(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 37.0); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  // Hình vũng: méo theo nhiễu nhiều cỡ; mép nông thấy bùn ướt, chỉ giữa vũng mới soi trời
  vec2 p = vW.xz; float e = vA * 1.12 + (n(p * 1.15) - 0.5) * 0.75 + (n(p * 2.9) - 0.5) * 0.34 + (n(p * 9.0) - 0.5) * 0.12, cut = smoothstep(0.0, 0.3, vA);
  float water = smoothstep(0.4, 0.72, e) * cut, damp = smoothstep(0.0, 0.62, e) * cut, deep = smoothstep(0.55, 1.05, e) * cut;
  if (damp < 0.01) discard;
  // Gợn rất nhẹ theo gió, xa thì phẳng cho khỏi nhấp nháy
  vec3 v = cameraPosition - vW; float d = length(v); v /= d;
  vec2 g = (vec2(n(p * 5.0 + uTime * 0.5), n(p * 5.0 - uTime * 0.45 + 9.0)) - 0.5) * 0.05 * exp(-d * 0.05);
  vec3 r = reflect(-v, normalize(vec3(g.x, 1.0, g.y))); float f = 0.03 + 0.97 * pow(1.0 - max(v.y, 0.0), 4.5);
  // Trời xám sau mưa, dưới chân trời là vách đá tối nhấp nhô
  float az = atan(r.x, r.z), rim = 0.13 + 0.12 * n(vec2(az * 3.0 + vW.x * 0.03, 1.0 + vW.z * 0.02)) + 0.05 * n(vec2(az * 11.0, 4.0));
  vec3 sky = mix(mix(uLow, uMid, smoothstep(0.2, 0.5, r.y)), uZenith, smoothstep(0.45, 0.95, r.y));
  sky += uSunCol * (pow(max(dot(r, uSun), 0.0), 24.0) * 0.35 + pow(max(dot(r, uSun), 0.0), 700.0) * 5.0);
  sky = mix(sky, uLow * 1.15, 0.3 * smoothstep(0.5, 0.75, n(r.xz / max(r.y, 0.12) * 1.3)));   // mây chiều
  vec3 refl = mix(uRock * (0.6 + 0.8 * n(vec2(az * 18.0, r.y * 30.0))), sky, smoothstep(rim - 0.02, rim + 0.035, r.y));
  vec3 bed = uMud * (0.7 + 0.5 * n(p * 6.0));
  vec3 col = mix(uMud * 0.55, mix(bed * 0.42, refl * 0.52, min(f + 0.17, 0.78) * mix(0.3, 1.0, deep)), water);
  gl_FragColor = vec4(col, mix(damp * 0.55, 0.82, water));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
let wet: THREE.ShaderMaterial | null = null;
/** Vật liệu vũng nước: mép ẩm loang vào đất, lòng vũng soi trời và vách tối. Màu lấy theo không khí của bản đồ. */
function puddleMaterial() {
  if (wet) return wet; const C = (h: number, k = 1) => ({ value: new THREE.Color(h).multiplyScalar(k) });
  wet = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(-50, 70, 35).normalize() }, uSunCol: C(0xffc9a0), uZenith: C(0x6f92bd, 1.15), uMid: C(0xb4c0cc, 1.15), uLow: C(0xe6cdb0, 1.05), uRock: C(0x7d7468, 0.8), uMud: C(0x4a4139, 0.7) }]) });
  wet.name = 'khevong-puddle'; return wet;
}
/** Một vũng: tâm (x, y) sân, bán kính ngang / dọc, góc xoay, cao độ. */
export type Pool = [number, number, number, number, number, number?];
/** Các vũng của một sân, gộp một lưới. */
export function puddles(yd: Yard, list: Pool[]): THREE.Mesh | null {
  if (!list.length) return null;
  const P: number[] = [], A: number[] = [], N = 18;
  list.forEach(([x, y, rx, ry, a, top = 0], s) => {
    const ring = (i: number, k: number) => { const t = (i / N) * Math.PI * 2, w = 0.62 + 0.9 * noise(Math.cos(t) * 1.7 + 9, Math.sin(t) * 1.7 + s * 5, 61), u = Math.cos(t) * rx * w * k, v = Math.sin(t) * ry * w * k; return [yd.wx(x) + u * Math.cos(a) - v * Math.sin(a), top + 0.013, yd.wz(y) + u * Math.sin(a) + v * Math.cos(a)]; };
    const put = (p: number[], q: number) => { P.push(...p); A.push(q); }, R = [[0, 1], [0.7, 0.7], [1.35, 0]];
    for (let i = 0; i < N; i++) for (let j = 0; j + 1 < R.length; j++) { const [r0, a0] = R[j], [r1, a1] = R[j + 1], p = ring(i, r0), q = ring(i + 1, r0), u = ring(i, r1), v = ring(i + 1, r1); put(u, a1); put(p, a0); put(v, a1); if (j) { put(p, a0); put(q, a0); put(v, a1); } }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('a', new THREE.Float32BufferAttribute(A, 1));
  const m = new THREE.Mesh(g, puddleMaterial()); m.name = 'khevong-puddle'; m.renderOrder = -1; m.userData.noBulletHoles = true; m.onBeforeRender = () => { puddleMaterial().uniforms.uTime.value = performance.now() / 1000; };
  return m;
}
/** Quanh (x, y) trong `R` mét chỉ có đất phẳng: không giếng, khe (chừa thêm thềm đá quanh miệng), dốc, đường ray. */
const openGround = (yd: Yard, x: number, y: number, R: number) => onFloor(yd, x, y) && yd.r.pieces.every((p) => { const pad = p.kind === 'void' ? R + 3.3 : p.kind === 'ramp' ? R : p.name === 'rail' || p.name === 'tie' ? R + 0.3 : -1; return pad < 0 || Math.hypot(Math.max(Math.abs(x - p.x) - p.w / 2, 0), Math.max(Math.abs(y - p.y) - p.d / 2, 0)) > pad; });
/** Rải vũng nước vào chỗ trống: `n` vũng, tránh khối đặc, giếng, đường ray, máy, thùng đạn, sát tường. */
export function scatterPools(yd: Yard, n: number, seed: number, x0: number, x1: number, size: number): Pool[] {
  const r = rng(seed), out: Pool[] = [];
  for (let i = 0; i < n * 40 && out.length < n; i++) {
    const x = x0 + r() * (x1 - x0), y = 2 + r() * (yd.D - 4), rx = size * (0.5 + r() * 0.75), ry = rx * (0.34 + r() * 0.4), R = rx * 1.75;   // mép ẩm loang xa nhất
    if (yd.toSolid(x, y) < R + 0.3 || !yd.free(x, y, R + 0.3) || !openGround(yd, x, y, R) || out.some((o) => Math.hypot(o[0] - x, o[1] - y) < o[2] * 1.75 + R + 0.8) || x - R < x0 - 0.5 || x + R > x1 + 0.5) continue;
    out.push([x, y, rx, ry, r() * 3.14]);
  }
  return out;
}
/** Mặt đi lại ở y 0 (đất hoặc lối bê tông) tại (x, y): chỗ đặt được món đồ thấp. */
export const onFloor = (yd: Yard, x: number, y: number) => floored(yd, x, y) || yd.r.pieces.some((p) => p.name === 'walk' && Math.abs(x - p.x) <= p.w / 2 && Math.abs(y - p.y) <= p.d / 2);
