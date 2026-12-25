import * as THREE from 'three';

/** Tên lớp vật liệu của map Sa Pa và Di Tích Cổ (hàng dưới): mỗi lớp gộp thành một lưới (một lệnh vẽ). */
export type Layer = 'planks' | 'stone' | 'clay' | 'tiles' | 'paving' | 'dirt' | 'straw' | 'plain' | 'snow' | 'atlas' | 'glow' | 'far' | 'planksIn' | 'stoneIn' | 'pavingIn'
  | 'moss' | 'brick' | 'plaster' | 'lacquer' | 'bronze' | 'royal' | 'slate' | 'grass' | 'court' | 'granite' | 'deck' | 'gilt' | 'iron';
export type V3 = [number, number, number];
export type Face = 'n' | 's' | 'e' | 'w';
export const NORMAL: Record<Face, V3> = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0] };

/** Số giả ngẫu nhiên cố định theo toạ độ (0..1): dựng lại lúc nào cũng ra cùng một hình. */
export function hash(a: number, b: number, c = 0) {
  const s = Math.sin(a * 91.7 + b * 247.3 + c * 53.9) * 43758.5453;
  return s - Math.floor(s);
}

/** Nhiễu mượt 2 chiều 0..1. */
export function noise(x: number, z: number, seed = 0) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const s = (t: number) => t * t * (3 - 2 * t), a = s(u), b = s(v);
  return (hash(i, j, seed) * (1 - a) + hash(i + 1, j, seed) * a) * (1 - b) + (hash(i, j + 1, seed) * (1 - a) + hash(i + 1, j + 1, seed) * a) * b;
}

/** Điểm trắng trong ảnh gộp (textures.ts): hình phát sáng một màu lấy ảnh ở đây. */
export const WHITE = [0.875, 0.94];

interface Buf { p: number[]; n: number[]; u: number[]; c: number[] }
const cache = new Map<number, THREE.Color>();
const lin = (hex: number) => { let c = cache.get(hex); if (!c) cache.set(hex, c = new THREE.Color(hex)); return c; };

/** Bộ gom hình: thêm hộp, tấm, trụ… vào từng lớp vật liệu rồi xuất mỗi lớp một BufferGeometry. */
export class Kit {
  private bufs = new Map<Layer, Buf>();
  private buf(l: Layer) { let b = this.bufs.get(l); if (!b) this.bufs.set(l, b = { p: [], n: [], u: [], c: [] }); return b; }

  /** Tam giác; `k`: độ sáng nhân vào màu từng đỉnh. */
  tri(l: Layer, a: V3, b: V3, c: V3, ua: number[], ub: number[], uc: number[], hex: number, k: number[] = [1, 1, 1], normals?: V3[]) {
    const o = this.buf(l), col = lin(hex);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz); if (len < 1e-9) return;
    nx /= len; ny /= len; nz /= len;
    [a, b, c].forEach((p, i) => { o.p.push(...p); if (normals) o.n.push(...normals[i]); else o.n.push(nx, ny, nz); o.c.push(col.r * k[i], col.g * k[i], col.b * k[i]); });
    o.u.push(...ua, ...ub, ...uc);
  }

  /** Tấm bốn góc a b c d ngược chiều kim đồng hồ nhìn từ phía trước. */
  quad(l: Layer, a: V3, b: V3, c: V3, d: V3, uv: number[][], hex: number, k: number[] = [1, 1, 1, 1], normals?: V3[]) {
    this.tri(l, a, b, c, uv[0], uv[1], uv[2], hex, [k[0], k[1], k[2]], normals && [normals[0], normals[1], normals[2]]);
    this.tri(l, a, c, d, uv[0], uv[2], uv[3], hex, [k[0], k[2], k[3]], normals && [normals[0], normals[2], normals[3]]);
  }

  /**
   * Hộp, UV theo mét thế giới. `rot`: xoay vân 90° (ván nằm). `ao`: tối dần xuống chân (1 = không).
   * `skip`: mặt bỏ qua ('t' trên, 'b' dưới, n/s/e/w).
   */
  box(l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number, o: { rot?: boolean; ao?: number; skip?: string; top?: number; topLayer?: Layer; faces?: Partial<Record<Face, Layer>> } = {}) {
    const skip = o.skip ?? '', ao = o.ao ?? 1, r = o.rot ?? false;
    const uv = (pts: number[][]) => pts.map(([a, b]) => (l === 'glow' ? WHITE : r ? [b, a] : [a, b])), F = o.faces ?? {};
    const lo = ao, hi = Math.min(1, ao + (y1 - y0) * 0.25), k = [lo, lo, hi, hi];
    if (!skip.includes('s')) this.quad(F.s ?? l, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], uv([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), hex, k);
    if (!skip.includes('n')) this.quad(F.n ?? l, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], uv([[-x1, y0], [-x0, y0], [-x0, y1], [-x1, y1]]), hex, k);
    if (!skip.includes('e')) this.quad(F.e ?? l, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], uv([[-z1, y0], [-z0, y0], [-z0, y1], [-z1, y1]]), hex, k);
    if (!skip.includes('w')) this.quad(F.w ?? l, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], uv([[z0, y0], [z1, y0], [z1, y1], [z0, y1]]), hex, k);
    if (!skip.includes('t')) this.quad(o.topLayer ?? l, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], uv([[x0, z1], [x1, z1], [x1, z0], [x0, z0]]), o.top ?? hex);
    if (!skip.includes('b')) this.quad(l, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], uv([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]), hex, [0.7, 0.7, 0.7, 0.7]);
  }

  /** Tấm phẳng dán trên mặt đứng: tâm (x, z), mặt quay về `face`, uv = [u0, v0, u1, v1]. */
  panel(l: Layer, face: Face, x: number, z: number, y0: number, y1: number, w: number, off: number, uv: number[], hex = 0xffffff) {
    const [nx, , nz] = NORMAL[face], rx = nz, rz = -nx, h = w / 2;
    const px = x + nx * off, pz = z + nz * off;
    this.quad(l, [px - rx * h, y0, pz - rz * h], [px + rx * h, y0, pz + rz * h], [px + rx * h, y1, pz + rz * h], [px - rx * h, y1, pz - rz * h],
      [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]], hex);
  }

  /** Khối tròn xoay quanh trục đứng: `prof` = [bán kính, cao][] từ dưới lên. */
  lathe(l: Layer, x: number, y: number, z: number, prof: number[][], seg: number, hex: number, sx = 1, sz = 1) {
    // Đèn giấy: giữa sáng, hai đầu và nan tối hơn
    const G = (i: number, s: number) => (0.55 + 0.45 * Math.sin((i / (prof.length - 1)) * Math.PI)) * (s % 2 ? 0.86 : 1);
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, h0] = prof[i], [r1, h1] = prof[i + 1];
      const nl = Math.hypot(h1 - h0, r0 - r1) || 1, nr = (h1 - h0) / nl, ny = (r0 - r1) / nl;
      for (let s = 0; s < seg; s++) {
        const a = (s / seg) * Math.PI * 2, b = ((s + 1) / seg) * Math.PI * 2;
        const P = (t: number, r: number, h: number): V3 => [x + Math.sin(t) * r * sx, y + h, z + Math.cos(t) * r * sz];
        const N = (t: number): V3 => [Math.sin(t) * nr, ny, Math.cos(t) * nr];
        const u0 = (s / seg) * 2, u1 = ((s + 1) / seg) * 2;
        this.quad(l, P(a, r0, h0), P(b, r0, h0), P(b, r1, h1), P(a, r1, h1), l === 'glow' ? [WHITE, WHITE, WHITE, WHITE] : [[u0, h0], [u1, h0], [u1, h1], [u0, h1]], hex, l === 'glow' ? [G(i, s), G(i, s), G(i + 1, s), G(i + 1, s)] : [1, 1, 1, 1], [N(a), N(b), N(b), N(a)]);
      }
    }
  }

  /** Trụ nằm từ a tới b, bán kính r; hai đầu màu `cap`. */
  log(l: Layer, a: V3, b: V3, r: number, seg: number, hex: number, cap: number) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(); d.normalize();
    const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u);
    const at = (C: THREE.Vector3, t: number): V3 => { const p = C.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(v, Math.sin(t) * r); return [p.x, p.y, p.z]; };
    const nn = (t: number): V3 => { const p = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t)); return [p.x, p.y, p.z]; };
    for (let s = 0; s < seg; s++) {
      const t0 = (s / seg) * Math.PI * 2, t1 = ((s + 1) / seg) * Math.PI * 2;
      this.quad(l, at(A, t0), at(A, t1), at(B, t1), at(B, t0), [[s * 0.15, 0], [s * 0.15 + 0.15, 0], [s * 0.15 + 0.15, len], [s * 0.15, len]], hex, [1, 1, 1, 1], [nn(t0), nn(t1), nn(t1), nn(t0)]);
      if (cap >= 0) {
        this.tri('plain', a, at(A, t1), at(A, t0), [0, 0], [0, 0], [0, 0], cap);
        this.tri('plain', b, at(B, t0), at(B, t1), [0, 0], [0, 0], [0, 0], cap);
      }
    }
  }

  /** Bao tải / gối phồng: hình bầu dục vuông góc cạnh mềm, vừa khít hộp. */
  pillow(l: Layer, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hex: number) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hy = (y1 - y0) / 2, hz = (z1 - z0) / 2;
    const sq = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p, U = 12, W = 6;
    const pt = (i: number, j: number): [V3, V3] => {
      const a = (i / U) * Math.PI * 2, b = (j / W - 0.5) * Math.PI, c = Math.cos(b);
      const x = sq(Math.sin(a), 0.45) * sq(c, 0.4), z = sq(Math.cos(a), 0.45) * sq(c, 0.4), y = sq(Math.sin(b), 0.8);
      const n = new THREE.Vector3(Math.sin(a) * c / hx, Math.sin(b) / hy, Math.cos(a) * c / hz).normalize();
      return [[cx + x * hx, cy + y * hy, cz + z * hz], [n.x, n.y, n.z]];
    };
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) {
      const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1), m = j < 2 ? 0.8 : 1;
      const uv = [a, b, c, d].map(([p]) => [p[0] + p[2], p[1]]);
      this.quad(l, a[0], b[0], c[0], d[0], uv, hex, [m, m, 1, 1], [a[1], b[1], c[1], d[1]]);
    }
  }

  /** Đổi màu mọi đỉnh của một lớp theo vị trí (màu tuyến tính). */
  tint(l: Layer, f: (x: number, z: number, c: number[], n: number[]) => number[]) {
    const b = this.buf(l);
    for (let i = 0; i < b.c.length; i += 3) [b.c[i], b.c[i + 1], b.c[i + 2]] = f(b.p[i], b.p[i + 2], [b.c[i], b.c[i + 1], b.c[i + 2]], [b.n[i], b.n[i + 1], b.n[i + 2]]);
  }

  /** Xuất hình của một lớp (null nếu trống). */
  geometry(l: Layer): THREE.BufferGeometry | null {
    const b = this.bufs.get(l);
    if (!b) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3));
    return g;
  }
  get layers() { return [...this.bufs.keys()]; }
}
