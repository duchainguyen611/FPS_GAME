import * as THREE from 'three';
import { LIGHTING } from '../../game/graphics';
import { hash, noise, type Kit, type V3 } from '../saPa/kit';
import { CAGE, CL, HALL, HUTS, MOUND, POND, POND_BRIDGE, solidBoxes, SOLIDS, type Solid } from './layout';
import { leafUv } from './leaves';
import { add, BARK, block, card, FINE, LEAF, LITTER, longLeaf, PINE, sheet, smooth, tube, unit } from './shape';

/** Cây cối, cỏ, hồ sen, rừng và núi của Di Tích Cổ. Chỉ là hình: trong sân không gì cao quá 0,25 m ngoài những gì có hộp va chạm. */
const TAU = 6.28319, UP: V3 = [0, 1, 0], SUN = LIGHTING.sunPosition;
const low = SOLIDS.filter((s) => s.y0 < 0.2).flatMap((s) => (s.stairs ? [{ minX: s.x0, maxX: s.x1, minZ: s.z0, maxZ: s.z1 }] : solidBoxes(s)));
export const inPond = (x: number, z: number, m = 0) => x > POND.x0 - m && x < POND.x1 + m && z > POND.z0 - m && z < POND.z1 + m;
/** Trong nhà (điện, hầm, miếu, nhà bia, cũi): không cỏ, không lá rụng. */
const ROOMS = [HALL, MOUND, ...HUTS, CAGE].map((r) => ({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }));
const indoor = (x: number, z: number) => ROOMS.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
/** Khoảng cách tới chân tường / khối gần nhất (m), tối đa 9. */
export function wallGap(x: number, z: number): number {
  let d = Math.min(9, CL.halfX - Math.abs(x), CL.halfZ - Math.abs(z));
  for (const b of low) { const q = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ)); if (q < d) d = q; }
  return d;
}

/** Cây sứ (đại) cổ thụ trong bồn đá: thân xoắn, chạc cụt, lá dài xoè hoa thị ở đầu cành, hoa trắng. Tán từ 2,9 m, rộng dưới 2 m. */
export function plumeria(k: Kit, s: Solid) {
  const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, sd = x * 1.7 + z, H = (i: number, j = 0) => hash(i, sd, j), B = 0xd8d0c0, y0 = s.y1 - 0.06;
  tube(k, BARK, [0, 0.12, 0.35, 0.62, 0.85, 1].map((t) => [x + Math.sin(t * 5 + sd) * 0.045 * Math.sin(t * 3.1), y0 + t * (2.62 - y0), z + Math.cos(t * 4.2 + sd) * 0.045 * Math.sin(t * 3.1)] as V3), [0.27, 0.205, 0.175, 0.165, 0.17, 0.15], 9, B, 1);
  const tips: { p: V3; d: V3 }[] = [];
  const grow = (p: V3, a: number, up: number, len: number, r: number, lv: number, id: number) => {
    const q = add(p, [Math.cos(a) * len, up * len, Math.sin(a) * len]), m = add(add(p, sub3(q, p), 0.5), [H(id, 1) * 0.12 - 0.06, -0.05 * len, H(id, 2) * 0.12 - 0.06]);
    tube(k, BARK, [p, m, q], [r, r * 0.86, r * 0.8], lv ? 6 : 4, B, 1);
    if (!lv) { tips.push({ p: q, d: [Math.cos(a), up, Math.sin(a)] }); return; }
    const n = lv === 2 ? 2 : 2 + (H(id, 3) < 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) grow(q, a + (n === 2 ? (i ? 0.62 : -0.62) : (i - 1) * 0.95) + (H(id * 7 + i, 4) - 0.5) * 0.5, 0.42 + H(id * 5 + i, 5) * 0.6, len * (0.66 + H(id * 3 + i, 6) * 0.16), r * 0.68, lv - 1, id * 4 + i + 1);
  };
  for (let i = 0; i < 4; i++) grow([x, 2.5 + i * 0.02, z], i * 1.57 + sd, 0.62 + H(i, 7) * 0.35, 0.62 + H(i, 8) * 0.12, 0.115, 2, i + 1);
  tips.forEach(({ p, d }, i) => {
    const n = 8 + (H(i, 9) * 4 | 0), out: V3 = unit([p[0] - x, 0.9, p[2] - z]), shade = 0.62 + 0.42 * smooth(p[1], 3, 4.3);
    for (let q = 0; q < n; q++) {
      const a = q * 2.4 + i, inner = q / n, old = H(i * 31 + q, 10) < 0.09, L = (0.4 + H(i * 17 + q, 11) * 0.16) * (1 - inner * 0.25), t = 0.7 + H(q, i) * 0.4, g = Math.min(255, 255 * shade * t) | 0;
      longLeaf(k, LEAF, old ? 'leafOld' : 'leaf', p, a, L, L * 0.36, 0.25 + inner * 1.5, 0.12 + (1 - inner) * 0.2, (g << 16) | (g << 8) | g, unit([out[0] * 0.6 + Math.cos(a) * 0.3, 0.8, out[2] * 0.6 + Math.sin(a) * 0.3]));
    }
    if (H(i, 12) < 0.5) { const f = 0.17, c = add(p, [d[0] * 0.06, 0.13 + H(i, 13) * 0.05, d[2] * 0.06]), e = H(i, 14) * 6, u: V3 = [Math.cos(e) * f, 0.05, Math.sin(e) * f], v: V3 = [-Math.sin(e) * f, 0.03, Math.cos(e) * f]; card(k, LEAF, 'flower', [add(add(c, u, -1), v), add(add(c, u), v), add(add(c, u), v, -1), add(add(c, u, -1), v, -1)], 0xffffff, UP); }
  });
}
const sub3 = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Cây cổ thụ ngoài tường: gốc bạnh, cành vươn, tán nhiều tầng, rễ phụ thả xuống. */
function elder(k: Kit, x: number, z: number, h: number, r: number, sd: number) {
  const H = (i: number, j = 0) => hash(i, sd, j), B = 0x9c9080, fork = h * 0.36;
  tube(k, BARK, [[x, -0.5, z], [x + 0.1, fork * 0.3, z], [x + H(1) * 0.7 - 0.35, fork * 0.7, z + H(2) * 0.7 - 0.35], [x, fork, z]], [r * 0.2, r * 0.13, r * 0.11, r * 0.12], 9, B, 3);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + sd, up = 0.35 + H(i, 3) * 0.95, l = r * (0.5 + H(i, 4) * 0.4), q: V3 = [x + Math.cos(a) * l, fork + up * l * 0.95, z + Math.sin(a) * l], m: V3 = [x + Math.cos(a + 0.2) * l * 0.5, fork + up * l * 0.34, z + Math.sin(a + 0.2) * l * 0.5];
    tube(k, BARK, [[x, fork - 0.3, z], m, q], [r * 0.075, r * 0.045, r * 0.02], 5, B, 2);
    if (i % 3 === 0) for (let j = 0; j < 3; j++) { const t = 0.45 + j * 0.2, p: V3 = [x + Math.cos(a) * l * t, fork + up * l * t * 0.8, z + Math.sin(a) * l * t]; tube(k, BARK, [p, [p[0] + 0.1, p[1] * 0.5, p[2]], [p[0], 0, p[2]]], [0.035, 0.03, 0.05], 3, B, 1); }
  }
  for (let i = 0; i < 46; i++) {   // tán: tấm cụm lá xếp theo vỏ một khối bầu dục, quay nhiều hướng
    const a = i * 2.39996, v = 1 - (i / 45) * 1.35, e = Math.sqrt(Math.max(0, 1 - v * v)), w = r * (0.62 + H(i, 5) * 0.34), c: V3 = [x + Math.cos(a) * e * r * 0.82, fork + h * 0.3 + v * h * 0.27 + (H(i, 6) - 0.5) * h * 0.1, z + Math.sin(a) * e * r * 0.82], n = unit([c[0] - x, (c[1] - fork - h * 0.24) * 1.6, c[2] - z]);
    const b = H(i, 7) * TAU, u: V3 = [Math.cos(b) * w * 0.5, (H(i, 8) - 0.5) * w * 0.3, Math.sin(b) * w * 0.5], d: V3 = [-u[2] * 0.35, w * 0.44, u[0] * 0.35], g = (120 + smooth(v, -0.6, 0.9) * 120 + H(i, 9) * 16) * (1 - 0.42 * Math.max(0, (n[1] * SUN[1] + n[0] * SUN[0] + n[2] * SUN[2]) / 93)) | 0, hex = ((g * 0.74 | 0) << 16) | (g << 8) | (g * 0.96 | 0);
    card(k, LITTER, 'clump', [add(add(c, u, -1), d, -1), add(add(c, u), d, -1), add(add(c, u), d), add(add(c, u, -1), d)], hex, n, [0.82, 0.82, 1.08, 1.08], H(i, 10) < 0.5);
  }
}

// ───────────── Cảnh ngoài tường ─────────────

/** Mép trong của vùng ngoài tường theo góc `a` (ô bầu dục vuông góc ôm tường bao). */
const ring = (a: number) => { const c = Math.abs(Math.cos(a)) / 45, s = Math.abs(Math.sin(a)) / 38; return (c ** 5 + s ** 5) ** -0.2; };
const hill = (a: number, d: number) => (d < 4 ? 0 : (d - 4) * 0.15 * (0.4 + noise(Math.cos(a) * 3 + 9, Math.sin(a) * 3 + 9, 2)) + noise(Math.cos(a) * 9 + 4, Math.sin(a) * 9 + d * 0.05, 3) * Math.min(6, d * 0.12));
const at = (a: number, r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
/** Màu sương chân trời lúc chạng vạng (tuyến tính), núi xa tan dần vào đây. */
export const HAZE = [0.27, 0.2, 0.225];
/** Đồi, rừng thông nhiều lớp, cây cổ thụ sát tường, bốn lớp núi. */
export function scenery(k: Kit) {
  const N = 112, D = [-6, 0, 5, 12, 22, 36, 54, 78];
  const G = (a: number, d: number): [V3, number] => { const q = (a + TAU) % TAU; return [at(a, ring(q) + d, d < 0 ? -0.1 : hill(q, d) - 0.1), 0.62 + 0.6 * noise(Math.cos(q) * 13 + d * 0.13, Math.sin(q) * 13 - d * 0.09, 7)]; };
  for (let s = 0; s < N; s++) for (let j = 0; j + 1 < D.length; j++) { const a = (s / N) * TAU, b = ((s + 1) / N) * TAU, p = [G(a, D[j]), G(b, D[j]), G(b, D[j + 1]), G(a, D[j + 1])]; k.quad('far', p[0][0], p[1][0], p[2][0], p[3][0], p.map(() => [0, 0]), 0x4c5238, p.map((q) => q[1])); }
  // Thông: gần thì hai tấm bắt chéo, xa một tấm quay vào sân; càng xa càng thấp trong sương
  for (let i = 0; i < 640; i++) {
    const a = hash(i, 11) * TAU, f = hash(i, 12), d = 4 + f ** 1.25 * 74, [x, , z] = at(a, ring(a) + d, 0), y = hill(a, d) - 0.5, h = (11 + hash(i, 13) * 8) * (d > 40 ? 1.12 : 1), w = h * 0.36, v = (hash(i, 14) * 3) | 0, u0 = v / 3 + 0.004, u1 = (v + 1) / 3 - 0.004, g = 0.52 + hash(i, 15) * 0.4, side = hash(i, 16);
    for (let c = 0; c < (d < 26 ? 2 : 1); c++) { const b = a + 1.5708 + (c ? 1.35 : (hash(i, 17) - 0.5) * 0.5), dx = Math.cos(b) * w / 2, dz = Math.sin(b) * w / 2, flip = dz * SUN[2] + dx * SUN[0] > 0, A = flip ? u1 : u0, B = flip ? u0 : u1; k.quad(PINE, [x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, y + h, z + dz], [x - dx, y + h, z - dz], [[A, 0], [B, 0], [B, 1], [A, 1]], 0xffffff, [g * 0.6, g * 0.6, g * (1.05 + side * 0.2), g * (1.05 + side * 0.2)]); }
  }
  for (const [x, z, h, r, s] of [[-46.5, -18, 15, 7.4, 3], [-45.5, 15, 13, 6.6, 5], [-20, 39.8, 14.5, 7, 7], [17, 40.6, 12.5, 6.4, 9], [46.4, 25, 14, 7, 11], [46, -9, 13.5, 6.6, 13], [25, -40.4, 15, 7.2, 15], [-14, -39.8, 12.6, 6.2, 17], [47, -30, 12, 6, 19], [-47, 36, 13, 6.6, 21]]) elder(k, x, z, h, r, s);
  // Núi: bốn lớp nhấp nhô, sườn trên tối, chân chìm trong sương
  const ridge = (q: number, f: number, s: number) => { let v = 0, m = 0.5, g = f; for (let o = 0; o < 5; o++) { v += m * (1 - Math.abs(2 * noise(Math.cos(q) * g + 40 + o * 9, Math.sin(q) * g + 40, s + o) - 1) * (o ? 1 : 0.5)); m *= 0.48; g *= 2.1; } return v; };
  for (const [R, lo, hi, f, sd, mist, hex] of [[104, 7, 16, 3.4, 21, 0.5, 0x3a4636], [146, 12, 34, 2.8, 27, 0.68, 0x45524e], [210, 22, 62, 2.4, 33, 0.8, 0x4e5a68], [290, 40, 98, 2.1, 39, 0.88, 0x5a6480]]) {
    const M = 180, rows = [0, 0.3, 0.62, 1];
    const P = (q: number, t: number): V3 => { const a = ((q % M) / M) * TAU, top = lo + (hi - lo) * smooth(ridge(a, f, sd), 0.42, 0.92), y = -6 + (top + 6) * t; return at((q / M) * TAU, R + 16 * t + (noise(Math.cos(a) * f * 5 + 9, Math.sin(a) * f * 5 + t * 4, sd) - 0.5) * 9 * t * (1 - t) * 4, y); };
    for (let q = 0; q < M; q++) for (let j = 0; j < 3; j++) {
      const p = [P(q, rows[j]), P(q + 1, rows[j]), P(q + 1, rows[j + 1]), P(q, rows[j + 1])], m = [rows[j], rows[j], rows[j + 1], rows[j + 1]], u = sub3(p[1], p[0]), v = sub3(p[3], p[0]), n = unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
      // Lớp màu nền là mức sáng 0..1, phần sương pha ở bước cuối (tintFar) theo toạ độ: mã sương nằm trong hệ số đỉnh
      far.push([p, m.map((t) => Math.min(0.97, mist + (1 - mist) * (1 - t) ** 1.5 * 0.9)), 0.7 + 0.5 * Math.max(0, -n[0] * 0.6 + n[1] * 0.5 + n[2] * 0.3), hex]);
    }
  }
}
/** Mảnh núi chờ pha sương: [bốn góc, sương từng góc, sáng, màu]. */
const far: [V3[], number[], number, number][] = [];
/** Hình núi (màu đỉnh đã pha sương): dựng riêng vì Kit chỉ nhân sáng, không trộn màu. */
export function mountains(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], q = new THREE.Color();
  for (const [v, m, l, hex] of far) { q.setHex(hex).multiplyScalar(l * 0.6); for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...v[i]); const t = m[i]; c.push(q.r + (HAZE[0] - q.r) * t, q.g + (HAZE[1] - q.g) * t, q.b + (HAZE[2] - q.b) * t); } }
  far.length = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
/** Dải sương vắt ngang chân rừng, chân núi: màu kèm độ đậm từng đỉnh. */
export function mistGeometry(): THREE.BufferGeometry {
  const p: number[] = [], c: number[] = [], N = 56;
  for (const [R, y0, y1, k] of [[58, 2, 12, 0.3], [72, 3, 17, 0.42], [92, 4, 22, 0.55], [130, 4, 30, 0.66]]) for (let s = 0; s < N; s++) {
    const V = (i: number, t: number) => { const a = (i / N) * TAU, w = 0.55 + 0.9 * noise(Math.cos(a) * 4 + R, Math.sin(a) * 4 + 7, 3); return { p: at(a, R, y0 + (y1 - y0) * t * w), a: t === 0 ? 0 : t === 1 ? 0 : k * w }; };
    for (const [t0, t1] of [[0, 0.35], [0.35, 1]]) { const q = [V(s, t0), V(s + 1, t0), V(s + 1, t1), V(s, t1)]; for (const i of [0, 1, 2, 0, 2, 3]) { p.push(...q[i].p); c.push(HAZE[0] * 1.12, HAZE[1] * 1.1, HAZE[2] * 1.12, Math.min(0.75, q[i].a)); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 4));
  return g;
}

// ───────────── Hồ sen ─────────────

/** Hồ sen: lòng bùn dốc thoải ở mép, đá kè lô nhô, lá sen nhiều cỡ (nằm trên nước và nhô thấp), bèo, hoa. */
export function lotusPond(k: Kit) {
  const P = POND, f = P.floor, uv = (p: V3) => [p[0], p[2]], blockAt = (x: number, z: number, m: number) => low.some((b) => x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m);
  for (const [a, b] of [[P.x0, POND_BRIDGE.x0], [POND_BRIDGE.x1, P.x1]]) {
    sheet(k, 'grass', [a, f, P.z1], [b, f, P.z1], [a, f, P.z0], UP, uv, 0x6e6552, 1);
    // Bờ bùn: dải dốc hẹp từ mép xuống đáy
    const lip = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.round(L / 0.8); for (let i = 0; i < n; i++) { const V = (t: number): [V3, V3] => { const x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, w = 0.16 + 0.26 * noise(x * 1.3, z * 1.3, 5); return [[x, -0.05 - 0.05 * noise(x * 2, z * 2, 6), z], [x + nx * w, f + 0.004, z + nz * w]]; }, p = V(i / n), q = V((i + 1) / n), g = [p[0], q[0], q[1], p[1]], u = sub3(g[1], g[0]), v = sub3(g[3], g[0]), c = u[2] * v[0] - u[0] * v[2]; const o = c > 0 ? g : [g[0], g[3], g[2], g[1]]; k.quad('grass', o[0], o[1], o[2], o[3], o.map(uv), 0x7a6c54, o.map((e) => (e[1] > -0.2 ? 0.9 : 0.6))); } };
    lip(a, P.z0, b, P.z0, 0, 1); lip(b, P.z1, a, P.z1, 0, -1); if (a === P.x0) lip(a, P.z1, a, P.z0, 1, 0); if (b === P.x1) lip(b, P.z0, b, P.z1, -1, 0);
  }
  // Đá kè mép hồ: phiến dài ngắn, sát mặt đất
  const edge = (x0: number, z0: number, x1: number, z1: number) => { const X = Math.abs(x1 - x0) > Math.abs(z1 - z0), L = X ? x1 - x0 : z1 - z0; for (let t = 0, i = 0; t < L - 0.05; i++) { const e = Math.min(L, t + 0.35 + hash(i, x0 + z0, 4) * 0.5), h = 0.012 + hash(i, z1, 5) * 0.032, g = 0.012, w = 0.24 + hash(i, x1, 6) * 0.1, q = 0xb4b2a4 - (hash(i, x0, 7) * 36 | 0) * 0x010101; if (X) block(k, FINE, x0 + t + g, f, z0 - (z0 === P.z0 ? w : 0.03), x0 + e - g, h, z0 + (z0 === P.z0 ? 0.03 : w), q, { c: 0.02, skip: 'b' }); else block(k, FINE, x0 - (x0 === P.x0 ? w : 0.03), f, z0 + t + g, x0 + (x0 === P.x0 ? 0.03 : w), h, z0 + e - g, q, { c: 0.02, skip: 'b' }); t = e; } };
  for (const [a, b] of [[P.x0, POND_BRIDGE.x0], [POND_BRIDGE.x1, P.x1]]) { edge(a, P.z0, b, P.z0); edge(a, P.z1, b, P.z1); }
  edge(P.x0, P.z0, P.x0, P.z1); edge(P.x1, P.z0, P.x1, P.z1);
  const [u0, v0, u1, v1] = leafUv('lotus'), uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
  for (let i = 0; i < 190; i++) {
    const cl = noise(hash(i, 1) * 9, hash(i, 2) * 9, 8), x = P.x0 + 0.5 + hash(i, 1) * (P.x1 - P.x0 - 1), z = P.z0 + 0.5 + hash(i, 2) * (P.z1 - P.z0 - 1), r = 0.13 + hash(i, 3) ** 1.6 * 0.36;
    if (cl < 0.36 || (x > POND_BRIDGE.x0 - r && x < POND_BRIDGE.x1 + r) || blockAt(x, z, r * 0.8)) continue;
    const up = hash(i, 4) < 0.34 ? 0.05 + hash(i, 5) * 0.14 : 0, y = P.water + 0.012 + up + (i % 7) * 0.0016, a0 = hash(i, 6) * TAU, tx = up ? (hash(i, 7) - 0.5) * 0.5 : 0.02, tz = up ? (hash(i, 8) - 0.5) * 0.5 : 0, dip = up ? r * 0.22 : 0.004, g = 150 + hash(i, 9) * 95 | 0, hex = hash(i, 10) < 0.12 ? 0xd8b878 : (g << 16) | (g << 8) | (g * 0.9 | 0), S = 10, E = (s: number): [V3, number[]] => { const a = a0 + (s / S) * TAU, c = Math.cos(a), w = Math.sin(a); return [[x + c * r, y + dip + (c * tx + w * tz) * r + (up ? Math.sin(a * 3 + i) * 0.012 : 0), z + w * r], [uc + Math.cos(a - a0) * (u1 - uc), vc + Math.sin(a - a0) * (v1 - vc)]]; };
    if (up) tube(k, 'plain', [[x, P.water - 0.12, z], [x + 0.01, y, z]], [0.008, 0.006], 4, 0x4c5c38);
    for (let s = 0; s < S; s++) { const [p, up0] = E(s), [q, uq] = E(s + 1); k.tri(LITTER, [x, y, z], q, p, [uc, vc], uq, up0, hex, [0.86, 1, 1], [UP, UP, UP]); }
    if (hash(i, 11) < 0.2) lotus(k, x + r * 0.7, z + r * 0.3, P.water + 0.13 + hash(i, 12) * 0.2, hash(i, 13), i);
  }
  for (let i = 0; i < 26; i++) { const x = P.x0 + 0.6 + hash(i, 21) * (P.x1 - P.x0 - 1.2), z = hash(i, 22) < 0.5 ? P.z0 + 0.4 + hash(i, 23) * 1.8 : P.z1 - 0.4 - hash(i, 23) * 1.8, w = 0.35 + hash(i, 24) * 0.5; if ((x > POND_BRIDGE.x0 - w && x < POND_BRIDGE.x1 + w) || blockAt(x, z, 0.1)) continue; flat(k, 'weed', x, P.water + 0.006, z, w, w * 0.8, hash(i, 25) * 6, 0xd8dcc0); }
}
/** Bông sen: cánh ngửa hai lớp quanh gương vàng. */
function lotus(k: Kit, x: number, z: number, y: number, open: number, sd: number) {
  tube(k, 'plain', [[x, POND.water - 0.12, z], [x + 0.02, y - 0.1, z], [x, y, z]], [0.01, 0.009, 0.008], 4, 0x4c6038);
  for (const [n, tilt, L] of [[7, 0.5 + open * 0.5, 0.16], [6, 0.24 + open * 0.3, 0.15]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + sd + tilt, c = Math.cos(a), s = Math.sin(a), w = 0.045, P = (t: number, e: number): V3 => { const o = Math.sin(tilt) * L * t * (1.25 - 0.35 * t), h = Math.cos(tilt) * L * t; return [x + c * o - s * e * w, y + h, z + s * o + c * e * w]; }, [u0, v0, u1, v1] = leafUv('petal'), N = unit([-c * 0.4, 0.8, -s * 0.4]), vm = (v0 + v1) / 2;
    k.quad(LITTER, P(0, 0.5), P(0, -0.5), P(0.55, -1), P(0.55, 1), [[u0, v0], [u1, v0], [u1, vm], [u0, vm]], 0xffffff, [0.8, 0.8, 1, 1], [N, N, N, N]); k.quad(LITTER, P(0.55, 1), P(0.55, -1), P(1, -0.7), P(1, 0.7), [[u0, vm], [u1, vm], [u1, v1], [u0, v1]], 0xffffff, [1, 1, 1, 1], [N, N, N, N]);
  }
  k.lathe('plain', x, y + 0.01, z, [[0.012, 0], [0.026, 0.05], [0, 0.054]], 6, 0xd8b04c);
}
/** Tấm lá nằm bẹt trên mặt đất / mặt nước, xoay `a`. */
export function flat(k: Kit, cell: Parameters<typeof card>[2], x: number, y: number, z: number, w: number, h: number, a: number, hex: number, tilt = 0) {
  const c = Math.cos(a), s = Math.sin(a), P = (u: number, v: number): V3 => [x + c * u * w - s * v * h, y + tilt * u, z + s * u * w + c * v * h];
  card(k, LITTER, cell, [P(-1, 1), P(1, 1), P(1, -1), P(-1, -1)], hex, UP);
}

// ───────────── Cỏ, lá rụng, dây leo ─────────────

/** Lá rụng, dây leo trên tường, dương xỉ chân tường, đất cỏ lấn mép sân gạch. `paved`: ô 1 m lát gạch. */
export function litter(k: Kit, paved: (x: number, z: number) => boolean) {
  const trees = SOLIDS.filter((s) => s.shape === 'tree').map((s) => [(s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2]), X = CL.halfX, Z = CL.halfZ;
  for (let i = 0; i < 1500; i++) {
    const near = i < 620, t = trees[i % trees.length], a = hash(i, 31) * TAU, d = 1 + hash(i, 32) ** 0.7 * 2.8, x = near ? t[0] + Math.cos(a) * d : (hash(i, 33) - 0.5) * 2 * (X - 0.4), z = near ? t[1] + Math.sin(a) * d : (hash(i, 34) - 0.5) * 2 * (Z - 0.4);
    if (Math.abs(x) > X - 0.2 || Math.abs(z) > Z - 0.2 || inPond(x, z, 0.4) || indoor(x, z) || (!near && hash(i, 35) > smooth(noise(x * 0.35, z * 0.35, 16), 0.35, 0.75) + 0.12) || wallGap(x, z) < 0.12) continue;
    const s = 0.024 + hash(i, 36) * 0.024, g = 190 + hash(i, 37) * 65 | 0;
    flat(k, (['fall0', 'fall1', 'fall2', 'fall3'] as const)[(hash(i, 38) * 4) | 0], x, 0.014 + hash(i, 39) * 0.018, z, s, s * 1.9, hash(i, 40) * TAU, (g << 16) | (g << 8) | g, (hash(i, 41) - 0.5) * 0.024);
  }
  // Đất cỏ lấn lên gạch
  for (let x = -X; x < X; x++) for (let z = -Z; z < Z; z++) {
    const cx = x + 0.5, cz = z + 0.5; if (!paved(cx, cz) || inPond(cx, cz, 0.6)) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!paved(cx + dx, cz + dz) && Math.abs(cx + dx) < X && Math.abs(cz + dz) < Z && !inPond(cx + dx, cz + dz) && !low.some((b) => cx + dx * 0.7 > b.minX && cx + dx * 0.7 < b.maxX && cz + dz * 0.7 > b.minZ && cz + dz * 0.7 < b.maxZ)) {
      const w = 0.26 + hash(x, z, 5) * 0.22, bx = cx + dx * 0.54, bz = cz + dz * 0.54, tx = -dz * 0.5, tz = dx * 0.5, [u0, v0, u1, v1] = leafUv('spill'), q = ((dx ? z : x) & 1) * 0.5, U0 = u0 + (u1 - u0) * q, U1 = U0 + (u1 - u0) * 0.5, y = 0.005 + (dx ? (dx + 1) / 2 : 2 + (dz + 1) / 2) * 0.0015;   // mỗi hướng một độ cao: hai mảng đè nhau ở góc mà cùng độ cao thì nhấp nháy
      k.quad(LITTER, [bx - tx, y, bz - tz], [bx + tx, y, bz + tz], [bx + tx - dx * w * 2, y, bz + tz - dz * w * 2], [bx - tx - dx * w * 2, y, bz - tz - dz * w * 2], [[U0, v0], [U1, v0], [U1, v1], [U0, v1]], 0xe6e2cc, [1, 1, 1, 1], [UP, UP, UP, UP]);
    }
  }
  // Dây leo rủ từ mũ tường bao
  const vine = (x: number, z: number, nx: number, nz: number, top: number, w: number, h: number, i: number) => { const tx = nz, tz = -nx, o = 0.05 + hash(i, 51) * 0.03, P = (e: number, y: number, d: number): V3 => [x + tx * e * w / 2 + nx * d, y, z + tz * e * w / 2 + nz * d], g = 190 + hash(i, 52) * 65 | 0; card(k, LITTER, hash(i, 53) < 0.6 ? 'ivy' : 'ivyLow', [P(-1, top - h, o), P(1, top - h, o), P(1, top + 0.04, o + 0.03), P(-1, top + 0.04, o + 0.03)], (g << 16) | (g << 8) | (g * 0.92 | 0), unit([nx, 0.35, nz]), [0.8, 0.8, 1, 1], hash(i, 54) < 0.5); };
  for (let i = 0; i < 104; i++) { const s = i % 4, t = (hash(i, 55) - 0.5) * 2, w = 1.1 + hash(i, 56) * 1.5, h = 1 + hash(i, 57) * 2.1; if (s < 2) vine(t * (X - 1), s ? Z : -Z, 0, s ? -1 : 1, CL.rim.h, w, h, i); else vine(s > 2 ? X : -X, t * (Z - 1), s > 2 ? -1 : 1, 0, CL.rim.h, w, h, i); }
  for (let i = 0; i < 230; i++) {   // dương xỉ, cỏ khô chân tường: cao dưới 0,22 m; mỗi bụi xoay lệch một chút, hai bụi chồng nhau không nằm cùng mặt phẳng
    const s = i % 4, t = (hash(i, 61) - 0.5) * 2, x = s < 2 ? t * (X - 0.5) : (s > 2 ? 1 : -1) * (X - 0.09), z = s < 2 ? (s ? 1 : -1) * (Z - 0.09) : t * (Z - 0.5); if (inPond(x, z, 0.3) || low.some((b) => x > b.minX - 0.1 && x < b.maxX + 0.1 && z > b.minZ - 0.1 && z < b.maxZ + 0.1)) continue;
    const w = 0.2 + hash(i, 62) * 0.12, h = 0.13 + hash(i, 63) * 0.08, a = (s < 2 ? 0 : 1.5708) + (hash(i, 65) - 0.5) * 0.5, c = Math.cos(a) * w, q = Math.sin(a) * w; card(k, LITTER, hash(i, 64) < 0.6 ? 'fern' : 'tuftDry', [[x - c, 0, z - q], [x + c, 0, z + q], [x + c, h, z + q], [x - c, h, z - q]], 0xe0e0d0, UP, [0.6, 0.6, 1, 1]);
  }
}
/** Bụi cỏ thấp (< 0,2 m) rải trên đất: một lưới nhân bản, chỉ ở mức Cao trở lên. */
export function grassField(material: THREE.Material, paved: (x: number, z: number) => boolean): THREE.InstancedMesh {
  const M: THREE.Matrix4[] = [], C: THREE.Color[] = [], X = CL.halfX, Z = CL.halfZ, q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 26000 && M.length < 3700; i++) {
    const x = (hash(i, 71) - 0.5) * 2 * (X - 0.15), z = (hash(i, 72) - 0.5) * 2 * (Z - 0.15); if (inPond(x, z, 0.3) || indoor(x, z)) continue;
    const p = paved(Math.floor(x) + 0.5, Math.floor(z) + 0.5), gap = wallGap(x, z); if (gap < 0.05) continue;
    const den = noise(x * 0.42 + 5, z * 0.42 + 5, 18), foot = 1 - smooth(gap, 0.1, 0.7);
    if (hash(i, 73) > (p ? foot * 0.1 + (den > 0.72 ? 0.025 : 0) : smooth(den, 0.24, 0.6) * 0.95 + foot * 0.5)) continue;
    const s = (p ? 0.42 : 0.62) + hash(i, 74) * 0.42 + (p ? 0 : foot * 0.1);
    M.push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.008, z), q.setFromEuler(e.set(0, hash(i, 75) * TAU, 0)), new THREE.Vector3(s * (0.85 + hash(i, 76) * 0.4), Math.min(1, s), s * (0.85 + hash(i, 76) * 0.4)))); const g = 0.6 + den * 0.5, d = hash(i, 77); C.push(new THREE.Color(g * (0.86 + d * 0.3), g * 0.94, g * (0.72 + d * 0.16)));
  }
  const P: number[] = [], N: number[] = [], U: number[] = [], K: number[] = [], w = 0.25, h = 0.185;
  for (const [a, cell] of [[0.2, 'tuft'], [1.72, 'tuftDry']] as const) { const [u0, v0, u1, v1] = leafUv(cell), c = Math.cos(a) * w, s = Math.sin(a) * w; for (const [e0, y, u, v, k] of [[-1, 0, u0, v0, 0.7], [1, 0, u1, v0, 0.7], [1, h, u1, v1, 1], [-1, 0, u0, v0, 0.7], [1, h, u1, v1, 1], [-1, h, u0, v1, 1]]) { P.push(c * e0, y, s * e0); N.push(0, 1, 0); U.push(u, v); K.push(k, k, k); } }
  const g = new THREE.BufferGeometry(); for (const [n, d, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', K, 3]] as const) g.setAttribute(n, new THREE.Float32BufferAttribute(d as number[], s));
  const o = new THREE.InstancedMesh(g, material, M.length); M.forEach((m, i) => { o.setMatrixAt(i, m); o.setColorAt(i, C[i]); });
  o.name = 'colang-co'; o.receiveShadow = true; o.frustumCulled = false; o.userData.noBulletHoles = true; o.userData.hq = true;
  return o;
}
