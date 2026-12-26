import * as THREE from 'three';
import { hash, Kit, type Layer, type V3 } from '../saPa/kit';

interface Buf { p: Float32Array; n: Float32Array; u: Float32Array; c: Float32Array; len: number; size: 3 | 4 }
const PHI = 1.618, ICO: V3[] = ([[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]] as V3[]).map(([x, y, z]) => [x / 1.902, y / 1.902, z / 1.902]);
const FACE = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
const lin = new Map<number, THREE.Color>();
/** Màu tuyến tính của một mã màu (nhớ lại). */
export const tone = (hex: number) => { let c = lin.get(hex); if (!c) lin.set(hex, c = new THREE.Color(hex)); return c; };

/**
 * Bộ gom hình của đồ trong sân: như Kit nhưng gom vào mảng số lớn dần (dựng nhanh hơn), dựng được theo khung xoay (`at`),
 * và lớp trong suốt có độ đậm riêng từng đỉnh (`soft`). Mọi hình đều cố định theo toạ độ.
 * Hình thường không đổ bóng; bóng do các khối đơn giản dựng trong `shade` đổ, gộp chung một lưới nên mỗi tầng bóng chỉ tốn một lệnh vẽ.
 */
export class Forge extends Kit {
  private store = new Map<Layer, Buf>();
  private e: number[] | null = null;
  private stack: (number[] | null)[] = [];
  private dark = false;
  /** Toạ độ các tam giác chỉ dùng để đổ bóng. */
  readonly shadow: number[] = [];
  /** `soft`: các lớp có màu 4 kênh (kênh cuối là độ đậm). */
  constructor(private soft: ReadonlySet<Layer>) { super(); }
  private grab(l: Layer): Buf {
    let b = this.store.get(l);
    if (!b) { const size = this.soft.has(l) ? 4 : 3, cap = 1536; this.store.set(l, b = { p: new Float32Array(cap * 3), n: new Float32Array(cap * 3), u: new Float32Array(cap * 2), c: new Float32Array(cap * size), len: 0, size }); }
    else if (b.len + 3 > b.p.length / 3) { const g = (a: Float32Array) => { const o = new Float32Array(a.length * 2); o.set(a); return o; }; b.p = g(b.p); b.n = g(b.n); b.u = g(b.u); b.c = g(b.c); }
    return b;
  }
  private vert(b: Buf, p: V3, x: number, y: number, z: number, u: number, v: number, r: number, g: number, bl: number, a: number) {
    const i = b.len++, j = i * 3, e = this.e;
    if (e) { b.p[j] = e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]; b.p[j + 1] = e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]; b.p[j + 2] = e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]; b.n[j] = e[0] * x + e[4] * y + e[8] * z; b.n[j + 1] = e[1] * x + e[5] * y + e[9] * z; b.n[j + 2] = e[2] * x + e[6] * y + e[10] * z; }
    else { b.p[j] = p[0]; b.p[j + 1] = p[1]; b.p[j + 2] = p[2]; b.n[j] = x; b.n[j + 1] = y; b.n[j + 2] = z; }
    b.u[i * 2] = u; b.u[i * 2 + 1] = v; const q = i * b.size; b.c[q] = r; b.c[q + 1] = g; b.c[q + 2] = bl; if (b.size === 4) b.c[q + 3] = a;
  }
  /** Dựng `draw` thành khối đổ bóng (không nhìn thấy). */
  shade(draw: () => void) { this.dark = true; draw(); this.dark = false; }
  override tri(l: Layer, a: V3, b: V3, c: V3, ua: number[], ub: number[], uc: number[], hex: number, k: number[] = [1, 1, 1], normals?: V3[]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const len = Math.hypot(x, y, z); if (len < 1e-9) return;
    if (this.dark) { const e = this.e; for (const p of [a, b, c]) if (e) this.shadow.push(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14]); else this.shadow.push(...p); return; }
    x /= len; y /= len; z /= len;
    const f = this.grab(l), m = tone(hex), N = normals, s = f.size === 4;   // lớp mềm: k là độ đậm, lớp thường: k là độ sáng
    this.vert(f, a, N ? N[0][0] : x, N ? N[0][1] : y, N ? N[0][2] : z, ua[0], ua[1], m.r * (s ? 1 : k[0]), m.g * (s ? 1 : k[0]), m.b * (s ? 1 : k[0]), k[0]);
    this.vert(f, b, N ? N[1][0] : x, N ? N[1][1] : y, N ? N[1][2] : z, ub[0], ub[1], m.r * (s ? 1 : k[1]), m.g * (s ? 1 : k[1]), m.b * (s ? 1 : k[1]), k[1]);
    this.vert(f, c, N ? N[2][0] : x, N ? N[2][1] : y, N ? N[2][2] : z, uc[0], uc[1], m.r * (s ? 1 : k[2]), m.g * (s ? 1 : k[2]), m.b * (s ? 1 : k[2]), k[2]);
  }
  /** Ô đất nằm phẳng (toạ độ thế giới, UV theo mét): `c` = màu [r, g, b, đậm] ở bốn góc (x0 z0, x1 z0, x1 z1, x0 z1). */
  cell(l: Layer, x0: number, z0: number, x1: number, z1: number, y: number, c: number[][], flip = false) {
    // Đảo đường chéo xen kẽ cho mảng màu không kéo thành vệt chéo
    for (const t of flip ? [[3, 2, 0], [2, 1, 0]] : [[3, 2, 1], [3, 1, 0]]) { const f = this.grab(l); for (const i of t) { const x = i === 1 || i === 2 ? x1 : x0, z = i > 1 ? z1 : z0; this.vert(f, [x, y, z], 0, 1, 0, x, z, c[i][0], c[i][1], c[i][2], c[i][3]); } }
  }
  /** Dựng `draw` trong khung dời tới (x, y, z), xoay quanh trục đứng `yaw`, ngửa `pitch`, nghiêng `roll`. */
  at(x: number, y: number, z: number, yaw: number, draw: () => void, pitch = 0, roll = 0) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z);
    if (this.e) m.premultiply(new THREE.Matrix4().fromArray(this.e));
    this.stack.push(this.e); this.e = m.elements.slice(); draw(); this.e = this.stack.pop()!;
  }
  /** Thanh thép / gỗ vuông từ a tới b: rộng `w`, dày `h`; `caps` vẽ cả hai đầu. */
  strut(l: Layer, a: V3, b: V3, w: number, h: number, hex: number, caps = false) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); if (len < 1e-6) return; d.divideScalar(len);
    const s = new THREE.Vector3(Math.abs(d.y) > 0.95 ? 0 : -d.z, 0, Math.abs(d.y) > 0.95 ? 1 : d.x).normalize(), t = new THREE.Vector3().crossVectors(s, d).normalize(), k = 0.82;
    for (const [n, hn, hv] of [[s, w / 2, h / 2], [t, h / 2, w / 2], [s.clone().negate(), w / 2, h / 2], [t.clone().negate(), h / 2, w / 2]] as [THREE.Vector3, number, number][]) {
      const v = new THREE.Vector3().crossVectors(n, d), P = (o: V3, m: number): V3 => [o[0] + n.x * hn + v.x * hv * m, o[1] + n.y * hn + v.y * hv * m, o[2] + n.z * hn + v.z * hv * m];
      this.quad(l, P(a, -1), P(b, -1), P(b, 1), P(a, 1), [[0, 0], [0, len], [hv * 2, len], [hv * 2, 0]], hex, [1, 1, 1, 1].map((q) => (n.y < -0.5 ? q * k : q)));
    }
    if (caps) for (const [o, m] of [[a, -1], [b, 1]] as [V3, number][]) { const P = (i: number, j: number): V3 => [o[0] + s.x * i * w / 2 + t.x * j * h / 2, o[1] + s.y * i * w / 2 + t.y * j * h / 2, o[2] + s.z * i * w / 2 + t.z * j * h / 2], q = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)], r = m > 0 ? [q[3], q[2], q[1], q[0]] : q; this.quad(l, r[0], r[1], r[2], r[3], [[0, 0], [w, 0], [w, h], [0, h]], hex); }
  }
  /** Khối vát cạnh đứng và mép trên (bê tông, đá): không mặt đáy. `rough`: độ sứt mép. */
  block(l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number, hex: number, o: { ao?: number; rough?: number; seed?: number } = {}) {
    const ring = (g: number, y: number, j: number): V3[] => { const a = x0 + g, c = x1 - g, d = z0 + g, e = z1 - g, r = o.rough ?? 0, q = (i: number) => (r ? (hash(i, j, o.seed ?? 1) - 0.5) * r : 0); return ([[a + b, e], [c - b, e], [c, e - b], [c, d + b], [c - b, d], [a + b, d], [a, d + b], [a, e - b]] as [number, number][]).map(([x, z], i) => [x + q(i), y + q(i + 9) * 0.6, z + q(i + 18)]); };
    const low = ring(0, y0, 0).map((p) => [p[0], y0, p[2]] as V3), mid = ring(0, y1 - b, 1), top = ring(b * 0.8, y1, 2), k = o.ao ?? 1, h = Math.min(1, k + (y1 - y0) * 0.3);
    const U = (p: V3, i: number) => (i === 0 || i === 4 ? [p[0], p[1]] : [p[2] + p[0], p[1]]);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.quad(l, low[i], low[j], mid[j], mid[i], [U(low[i], i), U(low[j], i), U(mid[j], i), U(mid[i], i)], hex, [k, k, h, h]); this.quad(l, mid[i], mid[j], top[j], top[i], [U(mid[i], i), U(mid[j], i), U(top[j], i), U(top[i], i)], hex, [1.06, 1.06, 1.06, 1.06]); }
    const T = (p: V3) => [p[0], p[2]]; for (let i = 1; i < 7; i++) this.tri(l, top[0], top[i], top[i + 1], T(top[0]), T(top[i]), T(top[i + 1]), hex);
  }
  /** Cục đá / than: khối 20 mặt méo ngẫu nhiên. */
  lump(l: Layer, x: number, y: number, z: number, rx: number, ry: number, rz: number, seed: number, hex: number) {
    const a = hash(seed, 3) * 6.28, ca = Math.cos(a), sa = Math.sin(a), P = ICO.map(([p, q, r], i): V3 => { const k = 0.72 + hash(seed, i, 5) * 0.5, u = (p * ca + r * sa) * rx * k, v = (r * ca - p * sa) * rz * k; return [x + u, y + q * ry * k, z + v]; });
    for (const [i, j, k] of FACE) { const m = (P[i][1] + P[j][1] + P[k][1]) / 3; if (m < y - ry * 0.55) continue; const s = 0.82 + hash(seed, i + j * 13 + k * 7) * 0.36; this.tri(l, P[i], P[j], P[k], [P[i][0], P[i][2] + P[i][1]], [P[j][0], P[j][2] + P[j][1]], [P[k][0], P[k][2] + P[k][1]], hex, [s, s, s]); }
  }
  /** Viên sỏi nhỏ nửa chìm trong đất (10 mặt). */
  pebble(l: Layer, x: number, y: number, z: number, r: number, seed: number, hex: number) {
    const a = hash(seed, 1) * 6.28, e = 0.6 + hash(seed, 2) * 0.5, h = r * (0.5 + hash(seed, 4) * 0.5), R = (k: number, q: number, o: number): V3[] => [0, 1, 2, 3].map((i) => { const t = a + (i / 4) * 6.28 + (hash(seed, i, o) - 0.5) * 0.7; return [x + Math.sin(t) * r * k, y + q, z + Math.cos(t) * r * k * e]; }), lo = R(1, -0.01, 6), hi = R(0.62, h, 7);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(l, lo[i], lo[j], hi[j], hi[i], [[lo[i][0], lo[i][2]], [lo[j][0], lo[j][2]], [hi[j][0], hi[j][2]], [hi[i][0], hi[i][2]]], hex, [0.7, 0.7, 1, 1]); }
    this.quad(l, hi[0], hi[1], hi[2], hi[3], hi.map((p) => [p[0], p[2]]), hex, [1.1, 1.1, 1.1, 1.1]);
  }
  /** Ống uốn theo các điểm (góc bo mềm bán kính `bend`), không nắp. */
  pipe(l: Layer, pts: V3[], r: number, seg: number, hex: number, bend = 0) {
    const V = pts.map((p) => new THREE.Vector3(...p)), path: THREE.Vector3[] = [V[0]];
    for (let i = 1; i + 1 < V.length; i++) { const a = V[i - 1].clone().sub(V[i]), b = V[i + 1].clone().sub(V[i]), m = Math.min(bend, a.length() * 0.49, b.length() * 0.49); if (m < 1e-3) { path.push(V[i]); continue; } a.normalize().multiplyScalar(m).add(V[i]); b.normalize().multiplyScalar(m).add(V[i]); for (let q = 0; q <= 3; q++) { const t = q / 3; path.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(V[i], 2 * t * (1 - t)).addScaledVector(b, t * t)); } }
    path.push(V[V.length - 1]);
    let u = new THREE.Vector3(), run = 0; const rings: { p: V3[]; n: V3[]; s: number }[] = [];
    path.forEach((p, i) => {
      const d = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      if (i === 0) u.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0); else run += p.distanceTo(path[i - 1]);
      u = u.clone().addScaledVector(d, -u.dot(d)).normalize(); const v = new THREE.Vector3().crossVectors(d, u), P: V3[] = [], N: V3[] = [];
      for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, c = Math.cos(t), q = Math.sin(t), nx = u.x * c + v.x * q, ny = u.y * c + v.y * q, nz = u.z * c + v.z * q; P.push([p.x + nx * r, p.y + ny * r, p.z + nz * r]); N.push([nx, ny, nz]); }
      rings.push({ p: P, n: N, s: run });
    });
    const w = (r * 6.28) / seg;
    for (let i = 0; i + 1 < rings.length; i++) { const a = rings[i], b = rings[i + 1]; for (let s = 0; s < seg; s++) this.quad(l, a.p[s], a.p[s + 1], b.p[s + 1], b.p[s], [[s * w, a.s], [s * w + w, a.s], [s * w + w, b.s], [s * w, b.s]], hex, [1, 1, 1, 1], [a.n[s], a.n[s + 1], b.n[s + 1], b.n[s]]); }
  }
  /** Đĩa / bánh xe trục ngang từ a tới b, có hai mặt cùng màu tối hơn. */
  drum(l: Layer, a: V3, b: V3, r: number, seg: number, hex: number) {
    this.pipe(l, [a, b], r, seg, hex);
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).addScaledVector(d, -(Math.abs(d.y) > 0.9 ? d.x : d.y)).normalize(), v = new THREE.Vector3().crossVectors(d, u);
    for (const [o, m] of [[a, -1], [b, 1]] as [V3, number][]) for (let s = 0; s < seg; s++) { const P = (t: number): V3 => { const c = Math.cos(t) * r, q = Math.sin(t) * r * m; return [o[0] + u.x * c + v.x * q, o[1] + u.y * c + v.y * q, o[2] + u.z * c + v.z * q]; }, t0 = (s / seg) * 6.2832, t1 = ((s + 1) / seg) * 6.2832; this.tri(l, o, P(t0), P(t1), [0, 0], [Math.cos(t0) * r, Math.sin(t0) * r], [Math.cos(t1) * r, Math.sin(t1) * r], hex, [0.9, 0.9, 0.9]); }
  }
  /** Tấm phẳng tâm `c`, nửa cạnh theo hai vectơ `u` (phải), `v` (lên); mặt trước là u × v. `k`: độ sáng (lớp mềm: độ đậm). */
  sheet(l: Layer, c: V3, u: V3, v: V3, t: number[], hex: number, k = 1) {
    const P = (a: number, b: number): V3 => [c[0] + u[0] * a + v[0] * b, c[1] + u[1] * a + v[1] * b, c[2] + u[2] * a + v[2] * b];
    this.quad(l, P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], hex, [k, k, k, k]);
  }
  override geometry(l: Layer): THREE.BufferGeometry | null {
    const b = this.store.get(l); if (!b) return null;
    const g = new THREE.BufferGeometry(), A = (a: Float32Array, s: number) => new THREE.BufferAttribute(a.slice(0, b.len * s), s);
    g.setAttribute('position', A(b.p, 3)); g.setAttribute('normal', A(b.n, 3)); g.setAttribute('uv', A(b.u, 2)); g.setAttribute('color', A(b.c, b.size));
    return g;
  }
  override get layers() { return [...this.store.keys()]; }
  /** Số tam giác từng lớp (để soát ngân sách). */
  count() { let n = 0; for (const b of this.store.values()) n += b.len / 3; return n; }
}
