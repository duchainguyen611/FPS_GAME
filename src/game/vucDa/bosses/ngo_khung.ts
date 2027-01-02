import * as THREE from 'three';
import { armorCarving } from '../models';
import { glow, setGlow, type XYZ } from '../sculpt';
import type { BossPose } from '../zodiac';

/**
 * Khung nặn và khớp dùng chung cho ngo, mui, than, dau, tuat: nặn trong hệ trục thân ở tư thế gốc, mỗi mảng gắn vào xương,
 * gộp thành một lưới da mỗi vật liệu (ít lượt vẽ, khớp gối và cổ uốn liền da). Chân, tay tính bằng IK nên bàn chân luôn ở đúng chỗ đặt.
 */
export const TAU = Math.PI * 2;
const X: XYZ = [1, 0, 0], Y: XYZ = [0, 1, 0];
export const v3 = (p: XYZ) => new THREE.Vector3(p[0], p[1], p[2]);
/** Số giả ngẫu nhiên cố định 0…1. */
export const rnd = (a: number, b = 0, c = 0) => { const s = Math.sin(a * 91.7 + b * 247.3 + c * 53.9 + 0.31) * 43758.5453; return s - Math.floor(s); };
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
/** Lên trong [a, b], giữ, xuống trong [c, d]. */
export const bump = (t: number, a: number, b: number, c: number, d: number) => span(t, a, b) - span(t, c, d);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const wrap = (a: number) => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; };
/** Tâm x, y, z, bán trục ngang và (nếu khác) bán trục dày. */
export type Knot = [number, number, number, number, number?];
type Paint = number | ((t: number) => number);
const _c = new THREE.Color(), _d = new THREE.Color();
export const lerpHex = (a: number, b: number, k: number) => _c.setHex(a).lerp(_d.setHex(b), clamp(k)).getHex();
/** Màu chạy qua nhiều mốc chia đều. */
export const ramp = (...hex: number[]) => (t: number) => { const u = clamp(t) * (hex.length - 1), i = Math.min(hex.length - 2, Math.floor(u)); return lerpHex(hex[i], hex[i + 1], u - i); };
export const FIRE = ramp(0xffdf86, 0xffa22a, 0xff5a10, 0xb02206);

/** Ống bầu dục theo đường cong, lấy được điểm và pháp tuyến trên mặt để ốp giáp khít. Góc 0 hướng về `ref`, +90° là phía +X. */
export class Hull {
  private path: THREE.CatmullRomCurve3;
  private side: THREE.Vector3;
  private ref: THREE.Vector3;
  constructor(readonly knots: Knot[], ref: XYZ = Y, readonly axis: XYZ = X) { this.path = new THREE.CatmullRomCurve3(knots.map((k) => new THREE.Vector3(k[0], k[1], k[2]))); this.side = v3(axis); this.ref = v3(ref); }
  mid(t: number) { return this.path.getPoint(clamp(t)); }
  radii(t: number): [number, number] { const last = this.knots.length - 1, u = clamp(t) * last, j = Math.min(last - 1, Math.floor(u)), f = u - j, a = this.knots[j], b = this.knots[j + 1]; return [mix(a[3], b[3], f), mix(a[4] ?? a[3], b[4] ?? b[3], f)]; }
  /** Hai trục của tiết diện: ngang và lên (cùng phía `ref`). */
  frame(t: number): [THREE.Vector3, THREE.Vector3] { const d = this.path.getTangent(clamp(t)), up = d.clone().cross(this.side).normalize(), w = up.clone().cross(d).normalize(); if (up.dot(this.ref) < 0) up.negate(); return [w, up]; }
  at(t: number, a: number, extra = 0) { const [w, h] = this.radii(t), [s, u] = this.frame(t); return this.mid(t).addScaledVector(u, Math.cos(a) * (h + extra)).addScaledVector(s, Math.sin(a) * (w + extra)); }
  out(t: number, a: number) { const [w, h] = this.radii(t), [s, u] = this.frame(t); return u.multiplyScalar(Math.cos(a) / h).addScaledVector(s, Math.sin(a) / w).normalize(); }
  xyz(t: number, a: number, extra = 0): XYZ { return this.at(t, a, extra).toArray() as XYZ; }
  nor(t: number, a: number): XYZ { return this.out(t, a).toArray() as XYZ; }
}

export interface PatchOpts { t?: number; rim?: number; rimR?: number; inside?: XYZ; back?: number; jit?: number; smooth?: boolean; sides?: string }
const UPV = new THREE.Vector3(0, 1, 0);
const turn = (axis: XYZ) => new THREE.Quaternion().setFromUnitVectors(UPV, v3(axis).normalize());

/** Lớp nặn của một boss: {@link armorCarving} (sweep, scale, triangle, add) thêm các khối giáp, băng, xích, bu lông. `worn`: thêm vết sứt rỉ như con lợn. */
export function carver(name: string, worn = true) {
  const Base = armorCarving(name), metal = new Base().mesh().material as THREE.MeshStandardMaterial;
  if (worn) { const old = metal.onBeforeCompile; metal.onBeforeCompile = (s, r) => { s.defines = { ...s.defines, BOAR_ARMOR: 1 }; old.call(metal, s, r); }; }
  return class Carve extends Base {
    static readonly metal = metal;
    /** Khối bất kỳ, mỗi mặt một sắc độ, cạnh sắc. */
    put(g: THREE.BufferGeometry, hex: number, at: XYZ = [0, 0, 0], rot: XYZ = [0, 0, 0], scale: XYZ | number = 1, jit = 0.14) {
      const m = new THREE.Matrix4().compose(v3(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : v3(scale));
      const o = (g.index ? g.toNonIndexed() : g).applyMatrix4(m), p = o.attributes.position, V = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i);
      for (let i = 0; i < p.count; i += 3) this.triangle(V(i), V(i + 1), V(i + 2), shade(hex, 1 + (rnd(i, hex % 977, p.count) - 0.5) * 2 * jit));
      g.dispose(); return this;
    }
    /** Cục đá / bắp cơ đẽo: khối 20 mặt chia nhỏ, méo nhẹ. */
    rock(hex: number, at: XYZ, r: XYZ | number, rot: XYZ = [0, 0, 0], seed = 1, rough = 0.1, detail = 1) {
      const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (rnd(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40) + seed) - 0.5) * 2 * rough; p.setXYZ(i, x * k, y * k, z * k); }
      return this.put(g, hex, at, rot, r, 0.1);
    }
    /** Khối cầu trơn. */
    ball(hex: number, at: XYZ, r: XYZ | number, rot: XYZ = [0, 0, 0], n = 12) { const s = typeof r === 'number' ? [r, r, r] : r; this.add(new THREE.SphereGeometry(1, n, Math.max(6, Math.round(n * 0.7))).applyMatrix4(new THREE.Matrix4().compose(v3(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(s[0], s[1], s[2]))), hex); return this; }
    /** Trụ theo trục `axis`, tâm ở `at`. */
    cyl(hex: number, r0: number, r1: number, h: number, at: XYZ, axis: XYZ = Y, n = 16) { this.add(new THREE.CylinderGeometry(r1, r0, h, n).applyQuaternion(turn(axis)).translate(...at), hex); return this; }
    tor(hex: number, r: number, wire: number, at: XYZ, axis: XYZ = Y, n = 24, m = 5) { this.add(new THREE.TorusGeometry(r, wire, m, n).rotateX(Math.PI / 2).applyQuaternion(turn(axis)).translate(...at), hex); return this; }
    box(hex: number, size: XYZ, at: XYZ, rot: XYZ = [0, 0, 0]) { return this.put(new THREE.BoxGeometry(...size), hex, at, rot, 1, 0.05); }
    bolt(hex: number, at: XYZ, axis: XYZ, r = 0.05) { const d = v3(axis).normalize(); this.cone(shade(hex, 0.45), r * 1.5, r * 1.3, r * 0.6, at, d); return this.cone(hex, r, r * 0.84, r * 1.4, v3(at).addScaledVector(d, r * 0.6).toArray() as XYZ, d); }
    /** Mũ lục giác không đáy (đỡ tam giác cho hàng trăm bu lông). */
    private cone(hex: number, r0: number, r1: number, h: number, at: XYZ, d: THREE.Vector3) { const q = new THREE.Quaternion().setFromUnitVectors(UPV, d), o = v3(at), V = (i: number, r: number, y: number) => new THREE.Vector3(Math.cos(-i * TAU / 6) * r, y, Math.sin(-i * TAU / 6) * r).applyQuaternion(q).add(o), P: number[] = [], I: number[] = []; for (let i = 0; i < 6; i++) { P.push(...V(i, r0, -h / 2).toArray(), ...V(i, r1, h / 2).toArray()); const a = i * 2, b = ((i + 1) % 6) * 2; I.push(a, b, a + 1, a + 1, b, b + 1); if (i > 1) I.push(1, a - 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); this.add(g, hex); return this; }
    /** Dây tròn đều màu qua các điểm. */
    wire(pts: THREE.Vector3[], r: number | ((t: number) => number), hex: Paint, n = 5, closed = false) {
      const N = pts.length, P: number[] = [], I: number[] = [], C: number[] = [], d = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Vector3();
      d.copy(pts[1]).sub(pts[0]).normalize(); u.set(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0);
      for (let i = 0; i < N; i++) {
        const a = pts[closed ? (i + N - 1) % N : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], t = i / (N - 1), R = typeof r === 'number' ? r : r(t);
        d.copy(b).sub(a).normalize(); w.crossVectors(d, u).normalize(); u.crossVectors(w, d).normalize(); _c.setHex(typeof hex === 'number' ? hex : hex(t));
        for (let k = 0; k < n; k++) { const g = (k / n) * TAU; q.copy(pts[i]).addScaledVector(u, Math.cos(g) * R).addScaledVector(w, Math.sin(g) * R); P.push(q.x, q.y, q.z); C.push(_c.r, _c.g, _c.b); }
        if (i || closed) for (let k = 0; k < n; k++) { const j = (k + 1) % n, o = ((i + N - 1) % N) * n, s = i * n; I.push(o + k, s + k, o + j, o + j, s + k, s + j); }
      }
      this.raw(P, C, I); return this;
    }
    /** Thêm lưới có màu từng đỉnh (qua một mảng tam giác). */
    private raw(P: number[], C: number[], I: number[]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); if (C.every((v, i) => v === C[i % 3])) this.add(g, _c.setRGB(C[0], C[1], C[2]).getHex()); else { const V = (i: number) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2]; this.triangle(V(a), V(b), V(c), _c.setRGB(C[a * 3], C[a * 3 + 1], C[a * 3 + 2]).getHex()); } } }
    /** Tấm than sứt cạnh, sống giữa, hai lớp vát (đúng kiểu giáp con lợn). `along`: chiều dài, `out`: hướng ra ngoài. */
    slab(at: XYZ, along: XYZ, out: XYZ, w: number, thick: number, seed: number, tones: number[], bevel: [number, number] = [0x707a82, 0x938575], dark = 0x17161b) {
      const n = v3(out).normalize(), d = v3(along), u = d.clone().cross(n).normalize(), color = tones[Math.floor(rnd(seed, 17) * tones.length)], p = v3(at), center = p.clone().addScaledVector(d, 0.51).addScaledVector(n, 1.35 * thick);
      const O = [[-0.42, 0], [-0.57, 0.51], [-0.37, 0.84], [-0.13, 0.87], [0.04, 1], [0.44, 0.73], [0.51, 0.27], [0.38, 0]];
      const A = O.map(([x, y], i) => p.clone().addScaledVector(u, w * (x + (rnd(i, seed) - 0.5) * 0.16)).addScaledVector(d, y + (rnd(seed, i, 4) - 0.5) * 0.15).addScaledVector(n, thick * (0.4 + 0.44 * rnd(seed, i, 5))));
      const B = A.map((a) => a.clone().lerp(center, 0.12).addScaledVector(n, 0.21 * thick)), D = A.map((a) => a.clone().addScaledVector(n, -thick));
      for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, e = rnd(seed, i, 8) > 0.68 ? bevel[1] : bevel[0]; this.triangle(center, B[j], B[i], shade(color, 0.9 + 0.25 * rnd(seed, i, 2))); this.triangle(B[i], B[j], A[i], e); this.triangle(A[i], B[j], A[j], e); this.triangle(A[i], A[j], D[i], dark); this.triangle(D[i], A[j], D[j], dark); this.triangle(p, D[i], D[j], dark); }
      return this;
    }
    /** Tấm giáp cong theo mặt f(u, v): có bề dày, viền nổi. `inside`: một điểm phía trong; `back`: màu mặt trong nếu nhìn thấy. */
    patch(f: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, hex: number | ((u: number, v: number) => number), o: PatchOpts = {}) {
      const t = o.t ?? 0.06, e = 1e-3, P: THREE.Vector3[][] = [], Q: THREE.Vector3[][] = [], c = o.inside && v3(o.inside), jit = o.jit ?? 0.1, m = f(0.5, 0.5);
      const nrm = (u: number, v: number) => { const a = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v)), b = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e))); return a.cross(b).normalize(); };
      const sign = c ? Math.sign(nrm(0.5, 0.5).dot(m.clone().sub(c))) || 1 : 1;
      for (let j = 0; j <= nv; j++) { P.push([]); Q.push([]); for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), n = nrm(u, v).multiplyScalar(sign); P[j].push(p.clone().addScaledVector(n, t)); Q[j].push(p.addScaledVector(n, -0.02)); } }
      const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, h: number) => (sign > 0 ? this.triangle(a, b, d, h) : this.triangle(a, d, b, h));
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const base = typeof hex === 'number' ? hex : hex((i + 0.5) / nu, (j + 0.5) / nv), h = (k: number) => shade(base, 1 + (rnd(i, j, k + nu) - 0.5) * 2 * jit), odd = (i + j) % 2;
        if (odd) { tri(P[j][i], P[j][i + 1], P[j + 1][i], h(1)); tri(P[j + 1][i], P[j][i + 1], P[j + 1][i + 1], h(2)); } else { tri(P[j][i], P[j][i + 1], P[j + 1][i + 1], h(1)); tri(P[j][i], P[j + 1][i + 1], P[j + 1][i], h(2)); }
        if (o.back !== undefined) { tri(Q[j][i], Q[j + 1][i], Q[j][i + 1], o.back); tri(Q[j + 1][i], Q[j + 1][i + 1], Q[j][i + 1], o.back); }
      }
      const loop: [number, number][] = []; for (let i = 0; i < nu; i++) loop.push([0, i]); for (let j = 0; j < nv; j++) loop.push([j, nu]); for (let i = nu; i > 0; i--) loop.push([nv, i]); for (let j = nv; j > 0; j--) loop.push([j, 0]);
      const edge = shade(typeof hex === 'number' ? hex : hex(0, 0), 0.5);
      loop.forEach(([j, i], k) => { const [l, q] = loop[(k + 1) % loop.length], a = P[j][i], b = P[l][q], a2 = Q[j][i], b2 = Q[l][q]; tri(a, a2, b, edge); tri(a2, b2, b, edge); });
      if (o.rim !== undefined) {
        const r = o.rimR ?? 0.035, s = o.sides ?? 'bird'; // b: v=0, i: v=1 (cuối), r: u=1, d: u=0 (đầu)
        if (s === 'bird') this.wire(loop.map(([j, i]) => P[j][i]), r, o.rim, 5, true);
        else { if (s.includes('b')) this.wire(P[0], r, o.rim); if (s.includes('i')) this.wire(P[nv], r, o.rim); if (s.includes('r')) this.wire(P.map((x) => x[nu]), r, o.rim); if (s.includes('d')) this.wire(P.map((x) => x[0]), r, o.rim); }
      }
      return this;
    }
    /** Tấm giáp ốp trên ống: t0…t1 dọc ống, a0…a1 quanh ống. */
    plate(h: Hull, t0: number, t1: number | ((u: number) => number), a0: number, a1: number, extra: number | ((u: number, v: number) => number), nu: number, nv: number, hex: number | ((u: number, v: number) => number), o: PatchOpts = {}) {
      const end = typeof t1 === 'number' ? () => t1 : t1, ex = typeof extra === 'number' ? () => extra : extra;
      return this.patch((u, v) => h.at(mix(t0, end(u), v), mix(a0, a1, u), ex(u, v)), nu, nv, hex, { inside: h.mid(mix(t0, end(0.5), 0.5)).toArray() as XYZ, ...o });
    }
    /** Đai ôm trọn ống, hai gờ nổi và hàng đinh tán. */
    cuff(h: Hull, t0: number, t1: number, extra: number, hex: number, rim: number, o: { n?: number; rimR?: number; studs?: number; stud?: number; t?: number } = {}) {
      const n = o.n ?? 14, r = o.rimR ?? 0.04; this.plate(h, t0, t1, 0, TAU, extra, n, 1, hex, { t: o.t ?? 0.05 });
      for (const t of [t0, t1]) this.wire(Array.from({ length: n }, (_, i) => h.at(t, (i / n) * TAU, extra + (o.t ?? 0.05))), r, rim, 5, true);
      if (o.studs) for (let i = 0; i < o.studs; i++) { const a = ((i + 0.5) / o.studs) * TAU, t = (t0 + t1) / 2; this.bolt(o.stud ?? rim, h.xyz(t, a, extra + (o.t ?? 0.05)), h.nor(t, a), r * 1.15); }
      return this;
    }
    /** Xích: mắt xen kẽ ngang dọc theo đường cong. */
    links(path: XYZ[], r: number, wire: number, hex: number) {
      const c = new THREE.CatmullRomCurve3(path.map(v3)), n = Math.max(2, Math.round(c.getLength() / (r * 1.55))), z = new THREE.Vector3(0, 0, 1), q = new THREE.Quaternion(), s = new THREE.Quaternion();
      for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), d = c.getTangentAt(i / n); q.setFromUnitVectors(z, d); s.setFromAxisAngle(z, (i % 2) * Math.PI / 2 + 0.3); this.add(new THREE.TorusGeometry(r, wire, 4, 9).scale(0.72, 1, 1).rotateY(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 1, 1.12).applyQuaternion(s).applyQuaternion(q).translate(p.x, p.y, p.z), hex); }
      return this;
    }
    /** Lưỡi lửa / lọn bờm dẹt vuốt nhọn. */
    lock(base: XYZ, dir: XYZ, len: number, w: number, curl: XYZ, hex: Paint, side: XYZ = X, flat = 0.42, n = 7) {
      const b = v3(base), d = v3(dir).normalize(), c = v3(curl), p = (k: number, q: number): XYZ => b.clone().addScaledVector(d, len * k).addScaledVector(c, len * q).toArray() as XYZ;
      this.sweep(hex, [[...p(-0.06, 0), w * 0.5, w * 0.5 * flat], [...p(0.24, 0.1), w, w * flat], [...p(0.55, 0.05), w * 0.78, w * 0.78 * flat], [...p(0.8, 0.28), w * 0.4, w * 0.4 * flat], [...p(1, 0.62), w * 0.02, w * 0.02]], side, n, 2, 0.12);
      return this;
    }
  };
}
export type CarveClass = ReturnType<typeof carver>;
export type Carve = InstanceType<CarveClass>;
const shade = (hex: number, k: number) => { _c.setHex(hex); _c.r = Math.min(1, _c.r * k); _c.g = Math.min(1, _c.g * k); _c.b = Math.min(1, _c.b * k); return _c.getHex(); };
export { shade };

// ───────────────────────── Xương ─────────────────────────

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1);
export class Rig {
  readonly root = new THREE.Group();
  readonly b: Record<string, THREE.Bone> = {};
  /** Vị trí khớp ở tư thế gốc (hệ trục thân). */
  readonly at: Record<string, THREE.Vector3> = {};
  readonly list: THREE.Bone[] = [];
  private up: (THREE.Bone | null)[] = [];
  /** Ma trận trong hệ trục thân của từng xương, tính bằng {@link solve}. */
  private mats = new Map<THREE.Object3D, THREE.Matrix4>();
  private skel: THREE.Skeleton | null = null;
  bone(name: string, at: XYZ, parent?: string): THREE.Bone {
    const o = new THREE.Bone(), p = parent ? this.b[parent] : null; o.name = name; this.at[name] = v3(at); o.position.copy(this.at[name]); if (p) o.position.sub(this.at[parent!]);
    o.userData.rest = o.position.clone(); (p ?? this.root).add(o); this.b[name] = o; this.list.push(o); this.up.push(p); this.mats.set(o, new THREE.Matrix4().setPosition(this.at[name])); return o;
  }
  index(name: string) { const i = this.list.indexOf(this.b[name]); if (i < 0) throw new Error('thiếu xương ' + name); return i; }
  get skeleton() { if (!this.skel) { this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.list); } return this.skel; }
  /** Đưa xương về vị trí nghỉ (thêm độ lệch) và góc xoay. */
  set(name: string, rx = 0, ry = 0, rz = 0, dx = 0, dy = 0, dz = 0) { const o = this.b[name], r = o.userData.rest as THREE.Vector3; o.position.set(r.x + dx, r.y + dy, r.z + dz); o.rotation.set(rx, ry, rz, 'YXZ'); }
  /** Tính ma trận hệ thân cho mọi xương (cha đứng trước con). Gọi sau khi đặt thân, trước khi giải chân tay. */
  solve() { for (let i = 0; i < this.list.length; i++) { const o = this.list[i], p = this.up[i], m = this.mats.get(o)!; m.compose(o.position, o.quaternion, o.scale); if (p) m.premultiply(this.mats.get(p)!); } }
  mat(name: string) { return this.mats.get(this.b[name])!; }
  /** Điểm (toạ độ gốc trong hệ thân) sau khi xương `name` đã chuyển động. */
  carry(name: string, bind: THREE.Vector3, out: THREE.Vector3) { return out.copy(bind).sub(this.at[name]).applyMatrix4(this.mat(name)); }
  /** Hướng quay của xương trong hệ thân. */
  quat(name: string, out: THREE.Quaternion) { this.mat(name).decompose(_p, out, _s); return out; }
}

type Weigh = (p: THREE.Vector3, out: number[]) => void;
/** Gom các mảng nặn theo xương rồi xuất một lưới da cho mỗi vật liệu. */
export class Clay {
  private sets: { c: Carve; w: Weigh; flat: boolean }[] = [];
  private by = new Map<string, Carve>();
  constructor(readonly rig: Rig, private C: CarveClass) {}
  /** Mảng gắn cứng vào một xương. */
  on(bone: string, flat = false): Carve { const key = bone + flat; let c = this.by.get(key); if (!c) { const i = this.rig.index(bone); this.by.set(key, c = new this.C()); this.sets.push({ c, flat, w: (_, o) => { o[0] = i; o[1] = 1; } }); } return c; }
  /** Mảng uốn theo chuỗi xương: trọng số chuyển mượt quanh từng khớp trong khoảng ±r. */
  chain(names: string[], r: number, flat = false): Carve {
    const key = names.join() + r + flat; let c = this.by.get(key); if (c) return c; this.by.set(key, c = new this.C());
    const id = names.map((n) => this.rig.index(n)), J = names.map((n) => this.rig.at[n]), D = J.map((p, i) => (i < J.length - 1 ? J[i + 1].clone().sub(p) : p.clone().sub(J[i - 1])).normalize()), N = D.map((d, i) => (i ? d.clone().add(D[i - 1]).normalize() : d)), q = new THREE.Vector3();
    this.sets.push({ c, flat, w: (p, o) => { let left = 1, n = 0; for (let i = 0; i < id.length; i++) { const k = i < id.length - 1 ? span(q.copy(p).sub(J[i + 1]).dot(N[i + 1]), -r, r) : 0, w = left * (1 - k); if (w > 0.004 && n < 8) { o[n++] = id[i]; o[n++] = w; } left *= k; if (left < 0.004) break; } } });
    return c;
  }
  skin(mat?: THREE.Material): THREE.SkinnedMesh {
    const P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], SI: number[] = [], SW: number[] = [], w: number[] = [], p = new THREE.Vector3(); let m = mat ?? (this.C.metal as THREE.Material);
    for (const s of this.sets) {
      const src = s.c.mesh(m).geometry, n0 = P.length / 3; let g: THREE.BufferGeometry = src; if (!src.attributes.position.count) continue;
      if (s.flat) { g = src.toNonIndexed(); g.computeVertexNormals(); }
      const a = g.attributes.position, b = g.attributes.normal, c = g.attributes.color;
      for (let i = 0; i < a.count; i++) {
        P.push(a.getX(i), a.getY(i), a.getZ(i)); N.push(b.getX(i), b.getY(i), b.getZ(i)); C.push(c.getX(i), c.getY(i), c.getZ(i));
        w.length = 0; s.w(p.fromBufferAttribute(a, i), w); let sum = 0; for (let k = 1; k < w.length; k += 2) sum += w[k];
        for (let k = 0; k < 4; k++) { SI.push(w[k * 2] ?? 0); SW.push((w[k * 2 + 1] ?? 0) / sum); }
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) I.push(n0 + g.index.getX(i)); else for (let i = 0; i < a.count; i++) I.push(n0 + i);
      src.dispose(); if (g !== src) g.dispose();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); g.setIndex(I);
    const o = new THREE.SkinnedMesh(g, m), lit = !(m as THREE.MeshBasicMaterial).isMeshBasicMaterial; o.bind(this.rig.skeleton, new THREE.Matrix4()); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 16); g.boundingSphere = o.boundingSphere;
    o.castShadow = o.receiveShadow = lit; o.userData.noBulletHoles = true; this.rig.root.add(o); return o;
  }
}

// ───────────────────────── Chân tay ─────────────────────────

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3(), _k = new THREE.Vector3(), _h = new THREE.Vector3(), _t = new THREE.Vector3(), _o = new THREE.Vector3(), _z = new THREE.Vector3();
/** Khung quay: trục dọc theo d, mặt gập chứa pole. */
function basis(d: THREE.Vector3, pole: THREE.Vector3, out: THREE.Quaternion) { _a.copy(d).normalize(); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize(); _z.crossVectors(_b, _a).normalize(); _m.makeBasis(_b, _a, _z); return out.setFromRotationMatrix(_m); }
/**
 * Chân hoặc tay 2–3 đoạn, xương đặt thẳng trong hệ thân (không có cha) nên mỗi khung tính lại từ đầu, không trôi.
 * Khớp: gốc, gối, (khoeo), cổ chân. Xương: `<name>0`, `<name>1`, (`<name>2`), `<name>F` (bàn chân / bàn tay).
 */
export class Limb {
  readonly names: string[]; readonly foot: THREE.Bone; readonly ankle = new THREE.Vector3(); readonly hip = new THREE.Vector3();
  private segs: THREE.Bone[]; private len: number[]; private rest: THREE.Quaternion[]; private pole: THREE.Vector3; private bind: THREE.Vector3; private shin = new THREE.Vector3();
  constructor(private rig: Rig, name: string, private socket: string, J: XYZ[], bend: XYZ) {
    const V = J.map(v3); this.bind = V[0]; this.pole = v3(bend).normalize(); this.names = J.slice(0, -1).map((_, i) => name + i); this.segs = this.names.map((n, i) => rig.bone(n, J[i])); this.foot = rig.bone(name + 'F', J[J.length - 1]); this.names.push(name + 'F');
    this.len = this.segs.map((_, i) => V[i].distanceTo(V[i + 1])); this.rest = this.segs.map((_, i) => basis(V[i + 1].clone().sub(V[i]), this.poleOf(i), new THREE.Quaternion()).clone().invert()); if (this.len.length > 2) this.shin.copy(V[2]).sub(V[3]).normalize();
  }
  private poleOf(i: number) { return i === 2 ? _n.copy(this.pole).negate().clone() : this.pole; }
  private place(i: number, p: THREE.Vector3, to: THREE.Vector3, pole: THREE.Vector3) { const o = this.segs[i]; o.position.copy(p); basis(_o.copy(to).sub(p), pole, _q); o.quaternion.copy(_q).multiply(this.rest[i]); }
  /** Đưa cổ chân tới `goal` (hệ thân). `tuck` 0…1: đoạn cuối gập về phía hông khi nhấc chân; `pole`: hướng gối; `stretch`: cho dài thêm tối đa. */
  reach(goal: THREE.Vector3, tuck = 0, pole = this.pole, stretch = 1.03): this {
    const rig = this.rig, L = this.len, three = L.length > 2; rig.carry(this.socket, this.bind, this.hip); _t.copy(goal);
    let knee = _t; const total = L.reduce((a, v) => a + v, 0) * stretch; _k.copy(_t).sub(this.hip); if (_k.length() > total * 0.998) _t.copy(this.hip).addScaledVector(_k.normalize(), total * 0.998);
    if (three) { _h.copy(this.hip).sub(_t).normalize(); _h.lerp(this.shin, 1 - clamp(0.18 + tuck)).normalize(); _h.multiplyScalar(L[2]).add(_t); knee = _h; }
    // Hai đoạn trên: tam giác biết ba cạnh.
    _k.copy(knee).sub(this.hip); const max = (L[0] + L[1]) * stretch, d0 = _k.length(), d = clamp(d0, Math.abs(L[0] - L[1]) + 0.02, max * 0.999); _k.multiplyScalar(1 / Math.max(d0, 1e-5)); if (three && d !== d0) _h.copy(this.hip).addScaledVector(_k, d);
    const s = Math.max(1, d / ((L[0] + L[1]) * 0.999)), a0 = L[0] * s, a1 = L[1] * s, x = (a0 * a0 - a1 * a1 + d * d) / (2 * d), y = Math.sqrt(Math.max(0, a0 * a0 - x * x));
    _n.copy(pole).addScaledVector(_k, -pole.dot(_k)).normalize(); const K = this.kneeP.copy(this.hip).addScaledVector(_k, x).addScaledVector(_n, y), end = this.endP.copy(three ? _h : _t);
    this.ankle.copy(_t); if (!three) this.ankle.copy(this.hip).addScaledVector(_k, d); this.place(0, this.hip, K, pole); this.place(1, K, three ? end : this.ankle, pole); this.segs[0].scale.setScalar(1); if (three) this.place(2, end, this.ankle, this.back.copy(pole).negate());
    this.foot.position.copy(this.ankle); return this;
  }
  private kneeP = new THREE.Vector3(); private endP = new THREE.Vector3(); private back = new THREE.Vector3();
  get knee() { return this.kneeP; }
}

// ───────────────────────── Bước chân ─────────────────────────

export interface Paw { /** Vị trí nhà trong hệ thân. */ x: number; z: number; walk: number; run: number }
interface Step extends Paw { pos: THREE.Vector3; from: THREE.Vector3; s0: number; /** 0 khi đang đặt đất, 0…1 khi đang bước. */ s: number; /** Kết quả trong hệ thân. */ out: THREE.Vector3; lift: number }
const _v = new THREE.Vector3();
/** Bước chân khoá theo mặt đất: chân trụ đứng yên trong thế giới, chân bước bay tới chỗ đón trước hướng chạy → không trượt cả khi chạy, quay, dừng. */
export class Gait {
  readonly feet: Step[]; clock = 0; speed = 0; spin = 0; /** 0…1: đang đi, đang phi. */ move = 0; run = 0;
  /** Độ cao đá thật dưới một điểm thế giới; null: đất phẳng ngang gốc thân. */ ground: ((x: number, z: number) => number) | null = null;
  private was = { x: 0, y: 0, z: 0, yaw: 0 }; private fresh = true; private vel = new THREE.Vector3();
  constructor(feet: Paw[], readonly o: { walk: number; dash: number; lift: number; leap: number; duty: number; fly: number; v0: number; v1: number; arm: number }) { this.feet = feet.map((f) => ({ ...f, pos: new THREE.Vector3(), from: new THREE.Vector3(), s0: 0, s: 0, out: new THREE.Vector3(), lift: 0 })); }
  reset() { this.fresh = true; this.clock = this.speed = this.spin = this.move = this.run = 0; }
  private home(f: Step, x: number, y: number, z: number, yaw: number, out: THREE.Vector3) { const c = Math.cos(yaw), s = Math.sin(yaw); return out.set(x + f.x * c + f.z * s, y, z - f.x * s + f.z * c); }
  update(x: number, y: number, z: number, yaw: number, dt: number) {
    const G = this.ground, w = this.was, o = this.o, h = Math.max(dt, 1e-3), jump = Math.hypot(x - w.x, z - w.z);
    if (this.fresh || jump > 5) { this.fresh = false; for (const f of this.feet) { this.home(f, x, y, z, yaw, f.pos); if (G) f.pos.y = G(f.pos.x, f.pos.z); f.s = 0; } this.speed = this.spin = 0; Object.assign(w, { x, y, z, yaw }); }
    this.vel.set((x - w.x) / h, 0, (z - w.z) / h); const v = this.vel.length(), sp = wrap(yaw - w.yaw) / h; Object.assign(w, { x, y, z, yaw });
    this.speed = damp(this.speed, Math.min(v, 22), 14, dt); this.spin = damp(this.spin, clamp(sp, -6, 6), 12, dt); const eff = Math.max(this.speed, Math.abs(this.spin) * o.arm);
    this.move = span(eff, 0.05, 1.4); this.run = span(this.speed, o.v0, o.v1); const run = this.run, duty = mix(o.duty, o.fly, run), len = mix(o.walk, o.dash, run); let rate = (eff * duty) / len, late = false;
    for (const f of this.feet) if (f.s > 0) late = true;
    for (const f of this.feet) { this.home(f, x, y, z, yaw, _v); _v.y = f.pos.y; if (_v.distanceTo(f.pos) > 0.22) late = true; }
    if (late) rate = Math.max(rate, 1.15); if (rate > 0) this.clock = (this.clock + rate * dt) % 1;
    const c = Math.cos(yaw), s = Math.sin(yaw), ahead = (duty / Math.max(rate, 0.3)) * 0.5;
    for (const f of this.feet) {
      const ph = (this.clock + mix(f.walk, f.run, run)) % 1, air = ph >= duty, k = air ? (ph - duty) / (1 - duty) : 0;
      this.home(f, x, y, z, yaw + this.spin * ahead, _v).addScaledVector(this.vel, ahead); f.lift = 0;
      if (f.s === 0 && air) { const far = Math.hypot(_v.x - f.pos.x, _v.z - f.pos.z); if (far > 0.12 && k < 0.75) { f.from.copy(f.pos); f.s0 = k; f.s = 1e-4; } }
      if (f.s > 0) { f.s = air ? Math.max(f.s, (k - f.s0) / (1 - f.s0)) : 1; if (G) _v.y = G(_v.x, _v.z); if (f.s >= 1) { f.pos.copy(_v); if (!G) f.pos.y = y; f.s = 0; } else { const e = ease(f.s); f.pos.lerpVectors(f.from, _v, e); f.lift = Math.sin(Math.PI * f.s) * mix(o.lift, o.leap, run) * clamp(f.from.distanceTo(_v) / 0.7, 0.35, 1); f.pos.y = (G ? f.pos.y : y) + f.lift; } }
      const dx = f.pos.x - x, dz = f.pos.z - z; f.out.set(dx * c - dz * s, f.pos.y - y, dx * s + dz * c);
    }
  }
}

// ───────────────────────── Tư thế và nhịp chiêu ─────────────────────────

export type Pose<K extends string> = Record<K, number>;
export function chase<T extends Record<string, number>>(q: T, to: T, rate: number, dt: number) { const k = 1 - Math.exp(-rate * dt); for (const n in q) (q as Record<string, number>)[n] += (to[n] - q[n]) * k; }
/** Nhịp đang diễn: `wind` 0…1 lấy đà, `hit` giây kể từ lúc đánh (−1 khi chưa), `on` đang trong chiêu. */
export class Beat {
  on = false; wind = 0; hit = -1; act: BossPose['action'] = ''; el = 0; left = 0; /** Giây còn lại tới lúc đánh. */ due = 9;
  read(b: BossPose, t: number) {
    this.el = t - b.at; this.left = b.until - t; this.on = b.state === 'warn' || b.state === 'active'; this.act = this.on || b.state === 'track' || b.state === 'recover' ? b.action : ''; this.wind = 0; this.hit = -1; this.due = 9;
    if (this.on) { this.due = b.beatFire - t; if (t < b.beatFire) this.wind = clamp((t - b.beatAt) / Math.max(0.2, b.beatFire - b.beatAt)); else { this.hit = t - b.beatFire; this.wind = 1; } }
    else if (b.state === 'recover') this.hit = 0.4 + this.el;
  }
}
/** Góc đầu cần quay để nhìn mục tiêu, đã giới hạn. */
export function gaze(b: BossPose, x: number, z: number, yaw: number, max: number) { if (!b.look) return 0; const dx = b.look.x - x, dz = b.look.z - z; return dx * dx + dz * dz < 1 ? 0 : clamp(wrap(Math.atan2(-dx, -dz) - yaw), -max, max); }
/** Độ hoá hình của từng pha (0…1), chạy 1,7 giây khi sang pha; lần đầu sau reset thì đặt thẳng. */
export class Morph {
  k: [number, number, number] = [1, 0, 0]; /** Pha vừa đổi được bao lâu (giây). */ since = 9; private phase = -1;
  reset() { this.phase = -1; this.since = 9; }
  read(phase: number, dt: number) { if (this.phase < 0) { this.phase = phase; this.k[1] = phase > 0 ? 1 : 0; this.k[2] = phase > 1 ? 1 : 0; } if (phase !== this.phase) { this.phase = phase; this.since = 0; } this.since += dt; for (const i of [1, 2] as const) this.k[i] = clamp(this.k[i] + (phase >= i ? dt : -dt) / 1.7); }
}

// ───────────────────────── Vật liệu sáng ─────────────────────────

/** Vật liệu sáng dùng màu đỉnh. */
export const lit = (k = 1.6) => { const m = glow(0xffffff, k); m.vertexColors = true; return m; };
/** Lửa: màu đỉnh, ngọn (màu ít xanh lá) lay động theo giờ. `clock.value` là giây. */
export function flameMat(clock: { value: number }, k = 1.7, sway = 0.24) {
  const m = lit(k); m.name = 'light'; m.customProgramCacheKey = () => 'vuot-ai-lua';
  m.onBeforeCompile = (s) => { s.uniforms.uClock = clock; s.uniforms.uSway = { value: sway }; s.vertexShader = 'uniform float uClock; uniform float uSway;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float tip = clamp(1.05 - color.g * 1.5, 0.0, 1.0); tip *= tip;
      transformed += uSway * tip * vec3(sin(uClock * 7.3 + position.y * 3.1 + position.z * 2.0), 0.6 * sin(uClock * 9.1 + position.x * 4.0 + position.z * 2.6), cos(uClock * 6.1 + position.y * 2.7 + position.x * 1.7));`); };
  return m;
}
/** Lõi điểm yếu: nhấp nháy vàng cam khi mở, than hồng khi đóng. */
export const pulse = (m: THREE.MeshBasicMaterial, open: number, t: number, idle = 0.3) => setGlow(m, mix(idle, 1.75 + 0.55 * Math.sin(t * 9), open));
/** Đĩa lõi: tâm trắng vàng, rìa đỏ cam (màu đỉnh), quay mặt theo trục. */
export function coreDisc(s: Carve, r: number, at: XYZ, axis: XYZ, tones = [0xfff3c0, 0xffb638, 0xff6a12], n = 20) {
  const q = turn(axis), o = v3(at), R = [0, 0.38, 0.74, 1], V = (i: number, a: number, lift: number) => new THREE.Vector3(Math.cos(a) * R[i] * r, lift, -Math.sin(a) * R[i] * r).applyQuaternion(q).add(o);
  for (let k = 0; k < n; k++) { const a = (k / n) * TAU, b = ((k + 1) / n) * TAU, h = (i: number) => (1 - R[i] * R[i]) * r * 0.28; for (let i = 0; i < 3; i++) { const c = tones[Math.min(i, tones.length - 1)]; if (i) s.triangle(V(i, a, h(i)), V(i + 1, a, h(i + 1)), V(i, b, h(i)), c); s.triangle(V(i, b, h(i)), V(i + 1, a, h(i + 1)), V(i + 1, b, h(i + 1)), c); } }
}
