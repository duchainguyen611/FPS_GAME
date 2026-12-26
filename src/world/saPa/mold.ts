import * as THREE from 'three';
import { hash, Kit, noise, NORMAL, type Face, type Layer, type V3 } from './kit';

interface Buf { p: Float32Array; n: Float32Array; u: Float32Array; c: Float32Array; len: number }
const lin = new Map<number, THREE.Color>();
/** Màu tuyến tính của một mã màu (nhớ lại). */
const tone = (hex: number) => { let c = lin.get(hex); if (!c) lin.set(hex, c = new THREE.Color(hex)); return c; };
const mul = (o: V3, u: V3, a: number, v: V3, b: number): V3 => [o[0] + u[0] * a + v[0] * b, o[1] + u[1] * a + v[1] * b, o[2] + u[2] * a + v[2] * b];
/** Hướng sang phải của người đứng trước mặt `f`. */
export const RIGHT: Record<Face, V3> = { n: [-1, 0, 0], s: [1, 0, 0], e: [0, 0, -1], w: [0, 0, 1] };
const UP: V3 = [0, 1, 0];
/** Bề rộng một tấm ván trong ảnh `planks` (m): 8 tấm trên 2 m. */
const COL = 0.25;
/** Ô UV gọn trong đúng một tấm ván của ảnh gỗ, thớ chạy dọc `along`; không lộ khe ván trên thanh gỗ nhỏ. */
const grain = (seed: number, w: number) => { const c = Math.floor(hash(seed, 3.7) * 8) * COL + 0.02; return [c, c + Math.min(0.21, Math.max(0.05, w)), hash(seed, 9.1) * 2]; };

/** Hàm vị trí theo mặt đứng: `a` dọc mặt (x hoặc z thế giới), `y` cao, `o` nhô ra khỏi mặt `plane`. */
export function onFace(f: Face, plane: number) {
  const n = NORMAL[f], ns = f === 'n' || f === 's';
  return (a: number, y: number, o = 0): V3 => (ns ? [a, y, plane + n[2] * o] : [plane + n[0] * o, y, a]);
}

/**
 * Bộ gom hình của Bản Mây: như {@link Kit} nhưng gom vào mảng số lớn dần (dựng nhanh), thêm các khối dựng chi tiết: tấm ván
 * rời, thanh gỗ đúng thớ, viên đá bo tròn, lưới mềm (tuyết). Hình cố định theo toạ độ.
 */
export class Mold extends Kit {
  private store = new Map<Layer, Buf>();
  private grab(l: Layer): Buf {
    let b = this.store.get(l);
    if (!b) { const k = 6000; this.store.set(l, b = { p: new Float32Array(k * 3), n: new Float32Array(k * 3), u: new Float32Array(k * 2), c: new Float32Array(k * 3), len: 0 }); }
    else if (b.len + 6 > b.p.length / 3) { const g = (a: Float32Array) => { const o = new Float32Array(a.length * 2); o.set(a); return o; }; b.p = g(b.p); b.n = g(b.n); b.u = g(b.u); b.c = g(b.c); }
    return b;
  }
  private vert(b: Buf, p: V3, x: number, y: number, z: number, u: number, v: number, m: THREE.Color, k: number) {
    const i = b.len++, j = i * 3;
    b.p[j] = p[0]; b.p[j + 1] = p[1]; b.p[j + 2] = p[2]; b.n[j] = x; b.n[j + 1] = y; b.n[j + 2] = z; b.u[i * 2] = u; b.u[i * 2 + 1] = v; b.c[j] = m.r * k; b.c[j + 1] = m.g * k; b.c[j + 2] = m.b * k;
  }
  override tri(l: Layer, a: V3, b: V3, c: V3, ua: number[], ub: number[], uc: number[], hex: number, k: number[] = [1, 1, 1], N?: V3[]) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const len = Math.hypot(x, y, z); if (len < 1e-9) return; x /= len; y /= len; z /= len;
    const f = this.grab(l), m = tone(hex);
    this.vert(f, a, N ? N[0][0] : x, N ? N[0][1] : y, N ? N[0][2] : z, ua[0], ua[1], m, k[0]);
    this.vert(f, b, N ? N[1][0] : x, N ? N[1][1] : y, N ? N[1][2] : z, ub[0], ub[1], m, k[1]);
    this.vert(f, c, N ? N[2][0] : x, N ? N[2][1] : y, N ? N[2][2] : z, uc[0], uc[1], m, k[2]);
  }
  override tint(l: Layer, f: (x: number, z: number, c: number[], n: number[], y: number) => number[]) {
    const b = this.store.get(l); if (!b) return;
    for (let i = 0; i < b.len * 3; i += 3) { const r = f(b.p[i], b.p[i + 2], [b.c[i], b.c[i + 1], b.c[i + 2]], [b.n[i], b.n[i + 1], b.n[i + 2]], b.p[i + 1]); b.c[i] = r[0]; b.c[i + 1] = r[1]; b.c[i + 2] = r[2]; }
  }
  override geometry(l: Layer): THREE.BufferGeometry | null {
    const b = this.store.get(l); if (!b) return null;
    const g = new THREE.BufferGeometry(), A = (a: Float32Array, s: number) => new THREE.BufferAttribute(a.slice(0, b.len * s), s);
    g.setAttribute('position', A(b.p, 3)); g.setAttribute('normal', A(b.n, 3)); g.setAttribute('uv', A(b.u, 2)); g.setAttribute('color', A(b.c, 3));
    return g;
  }
  override get layers() { return [...this.store.keys()]; }

  /** Tấm chữ nhật từ góc `o`, cạnh `U`·w (phải) và `V`·h (lên); mặt trước là U × V. `t` = [u0, v0, u1, v1], `turn`: xoay ảnh 90°. */
  sheet(l: Layer, o: V3, U: V3, w: number, V: V3, h: number, t: number[], hex: number, k: number[] = [1, 1, 1, 1], turn = false) {
    this.quad(l, o, mul(o, U, w, V, 0), mul(o, U, w, V, h), mul(o, U, 0, V, h), turn ? [[t[0], t[1]], [t[0], t[3]], [t[2], t[3]], [t[2], t[1]]] : [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], hex, k);
  }

  /** Thanh gỗ hộp: thớ chạy dọc cạnh dài nhất, mỗi thanh một tông màu riêng. `skip` như Kit.box. */
  beam(l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: { skip?: string; ao?: number; vary?: number } = {}) {
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, ax = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2, s = x0 * 3.1 + y0 * 7.3 + z0 * 5.7, sk = o.skip ?? '', j = 1 - (o.vary ?? 0.2) / 2 + hash(s, 1.3) * (o.vary ?? 0.2), a = o.ao ?? 1;
    const f = (id: string, p: V3, U: V3, w: number, V: V3, h: number, uAxis: number, k: number[]) => {
      if (sk.includes(id)) return;
      const run = uAxis === ax, L = run ? w : h, g = grain(s + id.charCodeAt(0) * 0.31, run ? h : w);
      this.sheet(l, p, U, w, V, h, [g[0], g[2], g[1], g[2] + L], hex, k.map((q) => q * j), run);
    };
    const v = [a, a, 1, 1];
    f('s', [x0, y0, z1], [1, 0, 0], dx, UP, dy, 0, v); f('n', [x1, y0, z0], [-1, 0, 0], dx, UP, dy, 0, v);
    f('e', [x1, y0, z1], [0, 0, -1], dz, UP, dy, 2, v); f('w', [x0, y0, z0], [0, 0, 1], dz, UP, dy, 2, v);
    f('t', [x0, y1, z1], [1, 0, 0], dx, [0, 0, -1], dz, 0, [1, 1, 1, 1]); f('b', [x0, y0, z0], [1, 0, 0], dx, [0, 0, 1], dz, 0, [0.6, 0.6, 0.6, 0.6]);
  }

  /** Cột gỗ vát cạnh, đứng thẳng: không nắp trên dưới. */
  post(l: Layer, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, c: number, hex: number) {
    const R: [number, number][] = [[x0 + c, z1], [x1 - c, z1], [x1, z1 - c], [x1, z0 + c], [x1 - c, z0], [x0 + c, z0], [x0, z0 + c], [x0, z1 - c]], s = x0 * 3.7 + z0 * 9.1, g = grain(s, 0.21), v = 0.9 + hash(s, 5) * 0.2;
    for (let i = 0; i < 8; i++) {
      const [ax, az] = R[i], [bx, bz] = R[(i + 1) % 8], w = Math.hypot(bx - ax, bz - az), u = g[0] + (i % 3) * 0.03, wear = i % 2 ? 1.14 : 1;
      this.quad(l, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], [[u, g[2] + i * 0.3], [u + Math.min(w, 0.14), g[2] + i * 0.3], [u + Math.min(w, 0.14), g[2] + i * 0.3 + y1 - y0], [u, g[2] + i * 0.3 + y1 - y0]], hex, [0.78 * v, 0.78 * v, wear * v, wear * v]);
    }
  }

  /**
   * Vách ván đứng: từng tấm rời, rộng hẹp, nhô lệch vài mm, tông màu riêng; phủ khung a0…a1 × y0…y1 của mặt `f`.
   * `out`: độ nhô nhỏ nhất, `rag`: mép dưới so le (m). `shade(y)`: độ tối theo độ cao.
   */
  boards(l: Layer, f: Face, plane: number, a0: number, a1: number, y0: number, y1: number, hex: number, o: { out?: number; w?: number; rag?: number; seed?: number; deep?: number; shade?: (y: number) => number } = {}) {
    const at = onFace(f, plane), R = RIGHT[f], sg = R[0] + R[2], W = o.w ?? 0.245, n = Math.max(1, Math.round((a1 - a0) / W)), S = (o.seed ?? 0) + plane * 1.9 + y0, sh = o.shade ?? (() => 1), cut: number[] = [a0];
    for (let i = 1; i < n; i++) cut.push(a0 + ((a1 - a0) * (i + (hash(i, S, a0) - 0.5) * 0.44)) / n);
    cut.push(a1);
    for (let i = 0; i < n; i++) {
      const s = cut[i] * 13.7 + S * 3.3, d = (o.out ?? 0.004) + hash(s, 2) ** 2 * (o.deep ?? 0.016), g = grain(s, 0.21), v = 0.8 + hash(s, 4) * 0.34, b = y0 + hash(s, 6) * (o.rag ?? 0), l0 = sg > 0 ? cut[i] + 0.002 : cut[i + 1] - 0.002, w = cut[i + 1] - cut[i] - 0.004, h = y1 - b, lean = (hash(s, 8) - 0.5) * 0.008;
      const p = at(l0, b, d), k0 = v * sh(b), k1 = v * sh(y1), q: V3 = at(l0, y1, d + lean), r = mul(q, R, w, UP, 0), e = mul(p, R, w, UP, 0);
      this.quad(l, p, e, r, q, [[g[0], g[2]], [g[1], g[2]], [g[1], g[2] + h], [g[0], g[2] + h]], hex, [k0, k0, k1, k1]);
      if (d > 0.0125) {   // cạnh ván nhô hơn tấm bên: thấy bề dày
        const back = at(l0, b, -0.004), bt = at(l0, y1, -0.004), er = mul(back, R, w, UP, 0), et = mul(bt, R, w, UP, 0);
        this.quad(l, back, p, q, bt, [[g[0], g[2]], [g[0] + 0.02, g[2]], [g[0] + 0.02, g[2] + h], [g[0], g[2] + h]], hex, [k0 * 0.55, k0 * 0.7, k1 * 0.7, k1 * 0.55]);
        this.quad(l, e, er, et, r, [[g[1] - 0.02, g[2]], [g[1], g[2]], [g[1], g[2] + h], [g[1] - 0.02, g[2] + h]], hex, [k0 * 0.7, k0 * 0.55, k1 * 0.55, k1 * 0.7]);
      }
    }
  }

  /** Viên đá bo tròn áp mặt đứng `f`: tâm (a, y), rộng w, cao h, nhô `out`. Hình 6–7 cạnh méo, pháp tuyến mềm. */
  cobble(l: Layer, f: Face, plane: number, a: number, y: number, w: number, h: number, out: number, hex: number, seed = 0, sides = 7) {
    const at = onFace(f, plane), n = NORMAL[f], R = RIGHT[f], sg = R[0] + R[2], s = a * 5.3 + y * 11.9 + seed, k = 0.8 + hash(s, 1) * 0.34, uo = hash(s, 2) * 1.6, vo = hash(s, 3) * 1.6, P: V3[] = [], Q: V3[] = [], N: V3[] = [], M: V3[] = [], T: number[][] = [], B: number[][] = [];
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2 + (hash(s, i, 4) - 0.5) * 0.5, c = Math.cos(t), q = Math.sin(t), m = 1 / Math.max(Math.abs(c) ** 1.35 + Math.abs(q) ** 1.35, 0.6) ** 0.74 * (0.9 + hash(s, i, 5) * 0.16), x = c * m * w * 0.5, z = q * m * h * 0.5, e = 0.74 + hash(s, i, 6) * 0.12;
      P.push(at(a + sg * x, y + z, -0.01)); Q.push(at(a + sg * x * e, y + z * e, out * (0.8 + hash(s, i, 7) * 0.3)));
      N.push([n[0] * 0.35 + R[0] * c, q, n[2] * 0.35 + R[2] * c]); M.push([n[0] + R[0] * c * 0.45, q * 0.45, n[2] + R[2] * c * 0.45]); T.push([uo + x, vo + z]); B.push([uo + x * 1.25, vo + z * 1.25]);
    }
    for (const v of [...N, ...M]) { const d = Math.hypot(...v); v[0] /= d; v[1] /= d; v[2] /= d; }
    const C = at(a, y, out * 1.08);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.quad(l, P[i], P[j], Q[j], Q[i], [B[i], B[j], T[j], T[i]], hex, [k * 0.55, k * 0.55, k, k], [N[i], N[j], M[j], M[i]]); this.tri(l, Q[i], Q[j], C, T[i], T[j], [uo, vo], hex, [k, k, k * 1.04], [M[i], M[j], n]); }
  }

  /** Lưới mềm từ bảng điểm `P[hàng][cột]` (pháp tuyến trơn): tuyết, vải, đống mềm. `flip`: đảo mặt. UV = toạ độ ngang thế giới. */
  soft(l: Layer, P: V3[][], hex: number, flip = false, k?: (p: V3, i: number, j: number) => number) {
    const J = P.length, I = P[0].length, N: V3[][] = P.map((r, j) => r.map((_, i) => {
      const a = P[j][Math.min(I - 1, i + 1)], b = P[j][Math.max(0, i - 1)], c = P[Math.min(J - 1, j + 1)][i], d = P[Math.max(0, j - 1)][i];
      const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2], m = flip ? -1 : 1;
      const x = (uy * vz - uz * vy) * m, y = (uz * vx - ux * vz) * m, z = (ux * vy - uy * vx) * m, len = Math.hypot(x, y, z) || 1;
      return [x / len, y / len, z / len] as V3;
    }));
    const U = (p: V3) => [p[0] + p[1] * 0.3, p[2] + p[1] * 0.7], K = (j: number, i: number) => (k ? k(P[j][i], i, j) : 1);
    for (let j = 0; j + 1 < J; j++) for (let i = 0; i + 1 < I; i++) {
      const a = P[j][i], b = P[j][i + 1], c = P[j + 1][i + 1], d = P[j + 1][i];
      if (flip) this.quad(l, b, a, d, c, [U(b), U(a), U(d), U(c)], hex, [K(j, i + 1), K(j, i), K(j + 1, i), K(j + 1, i + 1)], [N[j][i + 1], N[j][i], N[j + 1][i], N[j + 1][i + 1]]);
      else this.quad(l, a, b, c, d, [U(a), U(b), U(c), U(d)], hex, [K(j, i), K(j, i + 1), K(j + 1, i + 1), K(j + 1, i)], [N[j][i], N[j][i + 1], N[j + 1][i + 1], N[j + 1][i]]);
    }
  }

  /** Khối vát cạnh (đá đẽo, kiện rơm): không mặt đáy, mép hơi méo; `ao`: độ sáng ở chân. `turn`: xoay ảnh mặt trên 90°. */
  block(l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, b: number, hex: number, seed = 0, ao = 0.86, turn = false) {
    const v = 0.84 + hash(seed, 1.7) * 0.28, uo = hash(seed, 2) * 1.6, vo = hash(seed, 3) * 1.6, J = (i: number, j: number) => (hash(seed, i, j) - 0.5) * b * 0.6;
    const ring = (g: number, y: number, j: number): V3[] => ([[x0 + g + b, z1 - g], [x1 - g - b, z1 - g], [x1 - g, z1 - g - b], [x1 - g, z0 + g + b], [x1 - g - b, z0 + g], [x0 + g + b, z0 + g], [x0 + g, z0 + g + b], [x0 + g, z1 - g - b]] as [number, number][]).map(([x, z], i) => [x + (j ? J(i, j) : 0), y + (j ? J(i, j + 5) : 0), z + (j ? J(i, j + 9) : 0)]);
    const A = ring(0, y0, 0), B = ring(0, y1 - b, 1), C = ring(b * 0.8, y1, 2), k0 = ao * v, U = (p: V3, i: number) => (i === 0 || i === 4 ? [uo + p[0], vo + p[1]] : [uo + p[2] + p[0], vo + p[1]]), T = (p: V3) => (turn ? [uo + p[0], vo - p[2]] : [uo + p[2], vo + p[0]]);
    for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; this.quad(l, A[i], A[j], B[j], B[i], [U(A[i], i), U(A[j], i), U(B[j], i), U(B[i], i)], hex, [k0, k0, v, v]); this.quad(l, B[i], B[j], C[j], C[i], [U(B[i], i), U(B[j], i), U(C[j], i), U(C[i], i)], hex, [v * 1.1, v * 1.1, v * 1.1, v * 1.1]); }
    for (let i = 1; i < 7; i++) this.tri(l, C[0], C[i], C[i + 1], T(C[0]), T(C[i]), T(C[i + 1]), hex, [v, v, v]);
  }

  /** Lớp tuyết mềm phủ một mặt phẳng chữ nhật: dày mỏng không đều, mép bo tròn rủ nhẹ. `t`: độ dày lớn nhất, `drop`: mép ngoài hạ xuống bao nhiêu. */
  snowCap(x0: number, z0: number, x1: number, z1: number, y: number, t: number, o: { over?: number; step?: number; drop?: number } = {}) {
    const st = o.step ?? 0.5, low = o.drop ?? 0.012, e = o.over ?? 0.015, nx = Math.max(1, Math.round((x1 - x0) / st)), nz = Math.max(1, Math.round((z1 - z0) / st)), w = Math.min(0.09, (x1 - x0) * 0.25, (z1 - z0) * 0.25);
    const line = (a: number, b: number, n: number) => [a - e, a - e * 0.6, a + w, ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => a + ((b - a) * (i + 1)) / n), b - w, b + e * 0.6, b + e], X = line(x0, x1, nx), Z = line(z0, z1, nz);
    const E = (i: number, n: number) => (i === 0 || i === n - 1 ? -1 : i === 1 || i === n - 2 ? 0.45 : 1);
    this.soft('snow', Z.map((z, j) => X.map((x, i): V3 => {
      const a = E(i, X.length), b = E(j, Z.length), m = Math.min(a, b), th = t * (0.42 + 0.75 * noise(x * 1.7 + 40, z * 1.7 + 40, 3)), wob = (hash(i, j, x0) - 0.5) * 0.02;
      return [x + (i > 1 && i < X.length - 2 ? wob : 0), m < 0 ? y - low : y + th * m, z + (j > 1 && j < Z.length - 2 ? wob : 0)];
    })), 0xffffff, true);
  }
}

/** Các khối dựng theo mặt đứng, dùng cho nhà cửa. */
export class Wall {
  readonly at: (a: number, y: number, o?: number) => V3;
  readonly n: V3; readonly R: V3; readonly sg: number;
  constructor(readonly k: Mold, readonly f: Face, readonly plane: number) { this.at = onFace(f, plane); this.n = NORMAL[f]; this.R = RIGHT[f]; this.sg = this.R[0] + this.R[2]; }
  /** Tấm phẳng a0…a1 × y0…y1 nhô `o`; UV theo mét, tối `k0` ở dưới, `k1` ở trên. */
  flat(l: Layer, a0: number, a1: number, y0: number, y1: number, o: number, hex: number, k0 = 1, k1 = 1, uv = 1) {
    const s = this.sg > 0 ? a0 : a1, u0 = this.sg * s * uv, w = a1 - a0;
    this.k.sheet(l, this.at(s, y0, o), this.R, w, UP, y1 - y0, [u0, y0 * uv, u0 + w * uv, y1 * uv], hex, [k0, k0, k1, k1]);
  }
  /** Ảnh trong ô UV `t` dán lên mặt, nhô `o`. */
  image(l: Layer, a0: number, a1: number, y0: number, y1: number, o: number, t: number[], hex = 0xffffff) {
    this.k.sheet(l, this.at(this.sg > 0 ? a0 : a1, y0, o), this.R, a1 - a0, UP, y1 - y0, t, hex);
  }
  /** Tường trát / xây: chia hàng theo độ cao để chân tường và dưới mái tối dần. */
  course(l: Layer, a0: number, a1: number, y0: number, y1: number, hex: number, shade: (y: number) => number, cuts: number[], uv = 1) {
    const Y = [y0, ...cuts.filter((c) => c > y0 + 0.05 && c < y1 - 0.05), y1];
    for (let i = 0; i + 1 < Y.length; i++) this.flat(l, a0, a1, Y[i], Y[i + 1], 0, hex, shade(Y[i]), shade(Y[i + 1]), uv);
  }
  /** Thanh gỗ áp mặt từ độ nhô o0 tới o1 (bỏ mặt sau). */
  bar(l: Layer, a0: number, a1: number, y0: number, y1: number, o0: number, o1: number, hex: number, o: { ao?: number; vary?: number } = {}) {
    const p = this.at(a0, y0, o0), q = this.at(a1, y1, o1), back = { n: 's', s: 'n', e: 'w', w: 'e' }[this.f], L = a1 - a0, V = y1 - y0, thin = Math.max(Math.min(L, V), Math.abs(o1 - o0)) < 0.125 && Math.max(L, V) > 5 * Math.min(L, V);   // thanh mảnh: hai đầu thường giáp thanh khác, bỏ cho nhẹ
    this.k.beam(l, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), hex, { ...o, skip: back + (thin ? (V > L ? 'tb' : this.f === 'n' || this.f === 's' ? 'ew' : 'ns') : '') });
  }
  /** Tấm bốn điểm tự quay mặt về phía `want`. */
  pane(l: Layer, P: V3[], want: V3, uv: number[][], hex: number, k: number[] = [1, 1, 1, 1]) {
    const [a, b, c] = P, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * v[2] - u[2] * v[1]) * want[0] + (u[2] * v[0] - u[0] * v[2]) * want[1] + (u[0] * v[1] - u[1] * v[0]) * want[2];
    if (d >= 0) this.k.quad(l, P[0], P[1], P[2], P[3], uv, hex, k); else this.k.quad(l, P[1], P[0], P[3], P[2], [uv[1], uv[0], uv[3], uv[2]], hex, [k[1], k[0], k[3], k[2]]);
  }
  /** Bốn má của một hốc sâu `d` (m) thụt vào tường; `kf`, `kb`: độ sáng ở miệng và đáy hốc. */
  reveal(l: Layer, a0: number, a1: number, y0: number, y1: number, d: number, hex: number, kf: number, kb: number, uv = 1) {
    const A = this.at, R = this.R, s = this.sg, neg: V3 = [-R[0] * s, 0, -R[2] * s], pos: V3 = [R[0] * s, 0, R[2] * s], w = a1 - a0, h = y1 - y0, K = [kf, kf, kb, kb];
    this.pane(l, [A(a0, y0), A(a1, y0), A(a1, y0, -d), A(a0, y0, -d)], UP, [[0, 0], [w * uv, 0], [w * uv, d * uv], [0, d * uv]], hex, K);
    this.pane(l, [A(a0, y1), A(a1, y1), A(a1, y1, -d), A(a0, y1, -d)], [0, -1, 0], [[0, 0], [w * uv, 0], [w * uv, d * uv], [0, d * uv]], hex, K.map((v) => v * 0.7));
    this.pane(l, [A(a0, y0), A(a0, y1), A(a0, y1, -d), A(a0, y0, -d)], pos, [[0, 0], [h * uv, 0], [h * uv, d * uv], [0, d * uv]], hex, K);
    this.pane(l, [A(a1, y0), A(a1, y1), A(a1, y1, -d), A(a1, y0, -d)], neg, [[0, 0], [h * uv, 0], [h * uv, d * uv], [0, d * uv]], hex, K);
  }
  /** Viên đá vuông vát cạnh áp mặt (đá góc nhà, đá xây lò). */
  brick(l: Layer, a: number, y: number, w: number, h: number, out: number, hex: number, seed = 0) {
    const b = Math.min(0.035, h * 0.2), s = a * 7.7 + y * 3.1 + seed, v = 0.82 + hash(s, 1) * 0.3, J = (i: number) => (hash(s, i, 2) - 0.5) * 0.02, u = hash(s, 3) * 1.6, q = hash(s, 5) * 1.6, x0 = a - w / 2, x1 = a + w / 2, y0 = y - h / 2, y1 = y + h / 2, [l0, r0] = this.sg > 0 ? [x0, x1] : [x1, x0], g = this.sg * b, A = this.at;
    const O = [A(l0, y0, -0.01), A(r0, y0, -0.01), A(r0, y1, -0.01), A(l0, y1, -0.01)], F = [A(l0 + g + J(1), y0 + b + J(2), out), A(r0 - g + J(3), y0 + b + J(4), out * 0.94), A(r0 - g + J(5), y1 - b + J(6), out), A(l0 + g + J(7), y1 - b + J(8), out * 1.05)], T = [[u, q], [u + w, q], [u + w, q + h], [u, q + h]];
    this.k.quad(l, F[0], F[1], F[2], F[3], T, hex, [v, v, v * 1.05, v * 1.05]);
    const m = [0.62, 0.8, 1.12, 0.8]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.k.quad(l, O[i], O[j], F[j], F[i], [T[i], T[j], [T[j][0], T[j][1] + 0.04], [T[i][0], T[i][1] + 0.04]], hex, [v * m[i] * 0.7, v * m[i] * 0.7, v * m[i], v * m[i]]); }
  }
}
