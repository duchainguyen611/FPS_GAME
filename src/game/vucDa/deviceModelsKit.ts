import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import { Forge, forgeMaterial, type Cell, type Opt, type P3 } from './forge';
import { matte, Sculpt } from './sculpt';

/**
 * Bàn thợ nặn đạo cụ của Vượt ải (deviceModels.ts). Một đạo cụ gồm: phần đứng yên, các phần cử động, lưới tín hiệu (mọi thứ phát sáng
 * gộp vào MỘT lượt vẽ, đổi màu theo nhóm), viền dáng (chỉ hiện lúc đang cần) và một lớp mờ (bóng, luồng đèn, màn sáng).
 */
export type { Cell, P3 };
const mat4 = (at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], sc: P3 | number = 1) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : new THREE.Vector3(...sc));
const raw = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

// ───────────────────────── Tín hiệu phát sáng ─────────────────────────

/**
 * Nhóm tín hiệu, mỗi nhóm một màu riêng từng đạo cụ. lamp: đèn, viền theo trạng thái; use: vòng nét đứt dưới chân máy giữ F; aim: vòng ngắm luôn quay về mắt;
 * rim: viền rộng của chỗ đứng / chỗ dụ; crack: vết nứt hiện dần theo máu mất; clock: vòng đếm giờ quay về mắt; tell: dấu hiệu cái đúng; heat: phần nóng, điện, chất lỏng riêng từng loại.
 */
export const K = { lamp: 0, use: 1, aim: 2, rim: 3, crack: 4, clock: 5, tell: 6, heat: 7 } as const;
export type Kind = (typeof K)[keyof typeof K];

export class Signal {
  private p: number[] = []; private s: number[] = []; private b: number[] = [];
  /** Khớp mà các đỉnh thêm từ đây đi theo: 0 đứng yên trên sàn, 1 thân, 2 và 3 phần cử động, 4 xác vỡ. */ bone = 1;
  merge(o: Signal) { this.p = this.p.concat(o.p); this.s = this.s.concat(o.s); this.b = this.b.concat(o.b); }
  private put(x: number, y: number, z: number, k: Kind, t: number, spin = 0, push = 0, ox = 0, oy = 0, nx = 0, ny = 0) { this.p.push(x, y, z); this.s.push(k + 8 * this.bone, t, spin, push); this.b.push(ox, oy, nx, ny); }
  geo(k: Kind, g: THREE.BufferGeometry, at?: P3, rot?: P3, sc: P3 | number = 1, t = 0): this {
    const a = raw(g).attributes.position, m = mat4(at, rot, sc), v = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); this.put(v.x, v.y, v.z, k, t); }
    return this;
  }
  box(k: Kind, w: number, h: number, d: number, at: P3, rot?: P3, t = 0) { return this.geo(k, new THREE.BoxGeometry(w, h, d), at, rot, 1, t); }
  ball(k: Kind, r: number, at: P3, t = 0, sc: P3 | number = 1) { return this.geo(k, new THREE.SphereGeometry(r, 8, 5), at, undefined, sc, t); }
  /** Que sáng vuông nối hai điểm. */
  bar(k: Kind, a: P3, b: P3, w: number, t = 0) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    return this.box(k, w, l, w, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], t);
  }
  quad(k: Kind, a: P3, b: P3, c: P3, d: P3, t = 0) { for (const v of [a, b, c, a, c, d]) this.put(v[0], v[1], v[2], k, t); return this; }
  tri(k: Kind, a: P3, b: P3, c: P3, t = 0) { for (const v of [a, b, c]) this.put(v[0], v[1], v[2], k, t); return this; }
  /** Vành phẳng trong mặt XY của khung (xoay −90° quanh X để nằm sàn): `n` đoạn, mỗi đoạn chiếm `fill`; `up` > 0: thêm thành đứng ngoài. */
  ring(k: Kind, r0: number, r1: number, at: P3, rot: P3 | undefined, n: number, fill = 1, up = 0, cut = 1) {
    const m = mat4(at, rot), P = (a: number, r: number, z = 0): P3 => { const v = new THREE.Vector3(Math.sin(a) * r, Math.cos(a) * r, z).applyMatrix4(m); return [v.x, v.y, v.z]; };
    for (let i = 0; i < n; i++) for (let j = 0; j < cut; j++) { const w = (Math.PI * 2) / n, a = i * w + (w * fill * j) / cut, b = i * w + (w * fill * (j + 1)) / cut; this.quad(k, P(a, r0), P(b, r0), P(b, r1), P(a, r1), i / n); if (up) this.quad(k, P(a, r1), P(b, r1), P(b, r1, -up), P(a, r1, -up), i / n); }
    return this;
  }
  /** Đai đứng quanh trục Y. */
  band(k: Kind, r: number, h: number, at: P3, n = 12, t = 0) { return this.geo(k, new THREE.CylinderGeometry(r, r, h, n, 1, true), at, undefined, 1, t); }
  /** Dải uốn theo các điểm, bản rộng `w`, quay mặt theo `n`; t tăng dần từ t0 tới t1 dọc dải. */
  line(k: Kind, pts: P3[], w: number, n: P3, t0 = 0, t1 = 0, taper = false) {
    const N = new THREE.Vector3(...n), V = pts.map((p) => new THREE.Vector3(...p)), side = V.map((_, i) => new THREE.Vector3().subVectors(V[Math.min(V.length - 1, i + 1)], V[Math.max(0, i - 1)]).cross(N).normalize().multiplyScalar(w * 0.5 * (taper ? 1 - (i / (V.length - 1)) * 0.85 : 1))), at = (i: number, s: number): P3 => { const v = V[i], d = side[i]; return [v.x + d.x * s, v.y + d.y * s, v.z + d.z * s]; };
    for (let i = 0; i + 1 < V.length; i++) this.quad(k, at(i, -1), at(i + 1, -1), at(i + 1, 1), at(i, 1), t0 + ((t1 - t0) * i) / (V.length - 1));
    return this;
  }
  /** Vành luôn quay về mắt người nhìn, tâm `at`: nét dày thêm khi đứng xa; `spin` rad/s; `push`: nhích về phía mắt (m) để không chìm trong vật. */
  dial(k: Kind, at: P3, r: number, w: number, n: number, fill: number, cut: number, spin: number, push: number) {
    for (let i = 0; i < n; i++) for (let j = 0; j < cut; j++) {
      const q = (Math.PI * 2) / n, a = i * q + (q * fill * j) / cut, b = i * q + (q * fill * (j + 1)) / cut, v = (t: number, s: number) => this.put(...at, k, i / n, spin, push, Math.sin(t) * r, Math.cos(t) * r, Math.sin(t) * w * 0.5 * s, Math.cos(t) * w * 0.5 * s);
      v(a, -1); v(b, -1); v(b, 1); v(a, -1); v(b, 1); v(a, 1);
    }
    return this;
  }
  /** Bốn vạch chữ thập của vòng ngắm. */
  cross(k: Kind, at: P3, r0: number, r1: number, w: number, push: number) {
    for (let i = 0; i < 4; i++) { const x = [0, 1, 0, -1][i], y = [1, 0, -1, 0][i], v = (r: number, s: number) => this.put(...at, k, 0, 0, push, x * r, y * r, y * w * 0.5 * s, -x * w * 0.5 * s); v(r0, -1); v(r1, -1); v(r1, 1); v(r0, -1); v(r1, 1); v(r0, 1); }
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aSig', new THREE.Float32BufferAttribute(this.s, 4)); g.setAttribute('aBill', new THREE.Float32BufferAttribute(this.b, 4));
    return g;
  }
}

/** Đồng hồ chung của mọi tín hiệu (giây), đặt trong `update`. */
export const CLOCK = { value: 0 };
export type SignalMat = THREE.ShaderMaterial & { uniforms: { uC: { value: THREE.Color[] }; uGo: { value: number }; uCrack: { value: number }; uFill: { value: number }; uRun: { value: number }; uB: { value: THREE.Matrix4[] }; uT: { value: number } } };
/** Vật liệu tín hiệu riêng từng đạo cụ (chung một chương trình): tắt nhóm nào thì đỉnh của nhóm đó bị ném ra ngoài khung hình. */
export function signalMat(): SignalMat {
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uC: { value: Array.from({ length: 8 }, () => new THREE.Color(0, 0, 0)) }, uGo: { value: 1 }, uCrack: { value: 0 }, uFill: { value: 1 }, uRun: { value: 0 }, uB: { value: Array.from({ length: 5 }, () => new THREE.Matrix4()) }, uT: CLOCK },
    vertexShader: /* glsl */ `
attribute vec4 aSig, aBill;
uniform vec3 uC[8]; uniform mat4 uB[5]; uniform float uGo, uCrack, uFill, uRun, uT;
varying vec3 vC;
void main() {
  int id = int(aSig.x + 0.5), k = id % 8; mat4 bone = uB[id / 8]; vec3 c = uC[k] * step(0.5, bone[3][3]);
  if (k == 3 && aSig.y > 1.0) c *= step(1.5, uGo);                                                  // mũi tên chỉ chỗ: chỉ lúc đang cần
  else if (k == 1 || k == 3 || k == 5) c *= aSig.y < uGo ? 1.0 : 0.07;                              // vòng cạn dần theo giờ còn lại
  else if (k == 4) c *= step(aSig.y, uCrack);                                                       // nứt dần
  else if (k == 6) c *= 0.3 + 0.7 * pow(0.5 + 0.5 * cos(6.2832 * (aSig.y - uT * 0.9)), 3.0);        // dấu hiệu chạy thành nhịp
  else if (k == 7) c *= step(aSig.y, uFill) * mix(1.0, 0.12 + 0.88 * pow(1.0 - fract(uT * 1.1 - aSig.y * 2.0), 2.0), uRun);
  vC = c;
  vec4 mv = modelViewMatrix * bone * vec4(position, 1.0);
  if (aSig.w > 0.0) {
    float d = -mv.z, a = uT * aSig.z, s = sin(a), q = cos(a); vec2 o = aBill.xy * clamp(d / 15.0, 1.0, 1.7) + aBill.zw * clamp(d / 8.0, 1.0, 3.6);
    mv.xy += vec2(o.x * q - o.y * s, o.x * s + o.y * q); mv.xyz *= 1.0 - min(aSig.w, d * 0.5) / max(d, 0.01);
  }
  gl_Position = projectionMatrix * mv;
  if (max(c.r, max(c.g, c.b)) < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: /* glsl */ `
varying vec3 vC;
void main() {
  gl_FragColor = vec4(vC, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  m.name = 'light'; return m as unknown as SignalMat;
}

// ───────────────────────── Viền dáng ─────────────────────────

/** Khối thô bao dáng đạo cụ; vật liệu phình nó ra vài phân và đẩy lùi chiều sâu nên chỉ thấy đường viền ngoài. */
export class Hull {
  private p: number[] = []; /** Chỗ đặt của phần đang nặn. */ base = new THREE.Matrix4();
  get empty() { return !this.p.length; }
  add(g: THREE.BufferGeometry, at?: P3, rot?: P3, sc: P3 | number = 1): this {
    const a = raw(g).attributes.position, m = mat4(at, rot, sc).premultiply(this.base), v = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); } return this;
  }
  box(w: number, h: number, d: number, at: P3, rot?: P3) { return this.add(new THREE.BoxGeometry(w, h, d), at, rot); }
  cyl(r0: number, r1: number, h: number, at: P3, rot?: P3, seg = 10) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), at, rot); }
  rod(a: P3, b: P3, r: number, seg = 5) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.cyl(r, r, l, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], seg); }
  geometry(): THREE.BufferGeometry {   // pháp tuyến gộp theo vị trí để khối phình không hở góc
    const p = this.p, sum = new Map<string, THREE.Vector3>(), key = (i: number) => `${Math.round(p[i] * 500)},${Math.round(p[i + 1] * 500)},${Math.round(p[i + 2] * 500)}`, a = new THREE.Vector3(), b = new THREE.Vector3(), n: number[] = [];
    for (let i = 0; i < p.length; i += 9) { a.set(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]); b.set(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]); a.cross(b).normalize(); for (let j = 0; j < 9; j += 3) { const k = key(i + j), v = sum.get(k); if (v) v.add(a); else sum.set(k, a.clone()); } }
    for (let i = 0; i < p.length; i += 3) { const v = sum.get(key(i))!, l = v.length() || 1; n.push(v.x / l, v.y / l, v.z / l); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.computeBoundingSphere(); g.boundingSphere!.radius += 0.3; return g;
  }
}
export type HullMat = THREE.ShaderMaterial & { uniforms: { uColor: { value: THREE.Color }; uPush: { value: number } } };
export function hullMat(push: number): HullMat {
  const m = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color() }, uPush: { value: push } },
    vertexShader: /* glsl */ `
uniform float uPush;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalMatrix * normal; float l = length(n.xy);
  mv.xy += n.xy / max(l, 0.001) * min(1.0, l * 2.5) * (0.014 + 0.0021 * -mv.z);
  gl_Position = projectionMatrix * mv; vec4 q = projectionMatrix * (mv - vec4(0.0, 0.0, uPush, 0.0)); gl_Position.z = q.z / q.w * gl_Position.w;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  m.name = 'light'; return m as unknown as HullMat;
}

// ───────────────────────── Lớp mờ ─────────────────────────

/** Lưới mờ có độ đậm từng đỉnh: bóng dưới chân gương, bóng chuông trên tường, luồng đèn pha, màn sáng quanh chỗ đứng. */
export class Veil {
  private p: number[] = []; private c: number[] = [];
  get empty() { return !this.p.length; }
  private v(q: P3, hex: THREE.Color, a: number) { this.p.push(...q); this.c.push(hex.r, hex.g, hex.b, a); }
  tri(a: P3, b: P3, c: P3, k: [number, number, number], hex = 0xffffff) { const o = new THREE.Color(hex); this.v(a, o, k[0]); this.v(b, o, k[1]); this.v(c, o, k[2]); return this; }
  quad(a: P3, b: P3, c: P3, d: P3, k: [number, number, number, number], hex = 0xffffff) { return this.tri(a, b, c, [k[0], k[1], k[2]], hex).tri(a, c, d, [k[0], k[2], k[3]], hex); }
  /** Màn đứng tan dần lên trên, dọc theo đường gấp khúc khép kín trên sàn. */
  curtain(pts: [number, number][], y: number, h: number, k: number) { pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + h, q[1]], [p[0], y + h, p[1]], [k, k, 0, 0]); }); return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 4)); g.computeBoundingSphere(); return g; }
}
export const veilMat = (dark: boolean) => { const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); m.name = 'light'; return m; };

// ───────────────────────── Bàn thợ ─────────────────────────

export interface Layer { geo: THREE.BufferGeometry; mat: THREE.Material }
export interface PartGeo { at: P3; layers: Layer[] }
type O = Opt & { /** Có vẽ vào viền dáng không (mặc định: khối đủ to). */ hull?: boolean };
export type Tint = number | ((t: number, j: number) => number);

let silver: THREE.MeshStandardMaterial | null = null;
/** Mặt gương: kim loại nhẵn bắt ảnh trời. */
export function mirrorMat() { if (!silver) { silver = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, metalness: 0.92, roughness: 0.1, emissive: 0x2a2450, emissiveIntensity: 0.5 }); silver.name = 'vucda-mirror'; silver.userData.surface = -1; } return silver; }

/** Một cụm hình đang nặn: `f` thép sơn, gỗ, đồng theo ảnh ghép của mỏ; `flat(...)` đá, gốm, băng phẳng cạnh; `sig` phần phát sáng. */
export class Bench {
  readonly f = new Forge(); readonly sig = new Signal();
  private flats = new Map<THREE.Material, Sculpt>(); private extra: Layer[] = [];
  constructor(readonly hull: Hull) {}
  flat(m: 'skin' | 'metal' | 'wet' | 'mirror' = 'skin'): Sculpt { const k = m === 'mirror' ? mirrorMat() : matte(m); let s = this.flats.get(k); if (!s) this.flats.set(k, s = new Sculpt()); return s; }
  /** Thêm hình có sẵn (đã theo vật liệu xưởng đúc). */
  ready(geo: THREE.BufferGeometry, mat: THREE.Material = forgeMaterial()) { this.extra.push({ geo, mat }); return this; }
  box(c: Cell, w: number, h: number, d: number, at: P3, rot?: P3, o: O = {}): this { this.f.box(c, w, h, d, at, rot, o); const q = [w, h, d].sort((a, b) => b - a); if (o.hull ?? (q[0] > 0.3 && q[1] > 0.085)) this.hull.box(w, h, d, at, rot); return this; }
  cyl(c: Cell, r0: number, r1: number, h: number, at: P3, rot?: P3, seg = 12, o: O & { open?: boolean } = {}): this { this.f.cyl(c, r0, r1, h, at, rot, seg, o); if (o.hull ?? (Math.max(r0, r1) > 0.05 && Math.max(r0 * 2, h) > 0.3)) this.hull.cyl(r0, r1, h, at, rot, Math.min(seg, 14)); return this; }
  rod(c: Cell, a: P3, b: P3, r: number, seg = 6, o: Opt = {}): this { this.f.rod(c, a, b, r, seg, o); return this; }
  /** Xích mắt to, mỗi mắt 36 tam giác. */
  chain(c: Cell, a: P3, b: P3, link = 0.2, sag = 0, o: Opt = {}): this {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / (link * 0.78))), P = (t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t);
    for (let i = 0; i < n; i++) { const p = P((i + 0.5) / n), d = P((i + 1) / n).sub(P(i / n)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); if (i % 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)); const e = new THREE.Euler().setFromQuaternion(q); this.f.ring(c, link * 0.3, link * 0.11, [p.x, p.y, p.z], [e.x, e.y, e.z], 6, 3, { ...o, sy: 1.75 }); }
    return this;
  }
  /** Vết nứt đen chạy theo các điểm trên mặt quay về `n`. */
  scar(pts: P3[], w: number, n: P3): this { for (const [a, b, c, d] of ribbon(pts, w, n)) this.f.quad('coal', a, b, c, d, { tint: 0x2c2826 }); return this; }
  /** Bóng đèn báo trong chụp thép. */
  lamp(at: P3, r = 0.09, rot?: P3): this { const v = new THREE.Vector3(0, -r * 0.7, 0).applyEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))); this.f.cyl('iron', r * 1.25, r * 1.15, r * 0.8, [at[0] + v.x, at[1] + v.y, at[2] + v.z], rot, 8); this.sig.ball(K.lamp, r, at); return this; }
  layers(): Layer[] {
    const out = [...this.extra]; if (this.f.mark) out.push({ geo: this.f.geometry(), mat: forgeMaterial() });
    for (const [mat, s] of this.flats) out.push({ geo: s.mesh(mat).geometry, mat }); return out;
  }
}

// ───────────────────────── Hình phẳng cạnh ─────────────────────────

/** Dải răng cưa dọc các điểm: rộng ở giữa, nhọn hai đầu, mặt quay về `n`. */
function ribbon(pts: P3[], w: number, n: P3): P3[][] {
  const N = new THREE.Vector3(...n), V = pts.map((p) => new THREE.Vector3(...p)), S = V.map((_, i) => new THREE.Vector3().subVectors(V[Math.min(V.length - 1, i + 1)], V[Math.max(0, i - 1)]).cross(N).normalize().multiplyScalar(w * 0.5 * (i === 0 || i === V.length - 1 ? 0.12 : 0.7 + (i % 2) * 0.5))), at = (i: number, s: number): P3 => [V[i].x + S[i].x * s, V[i].y + S[i].y * s, V[i].z + S[i].z * s];
  return V.slice(1).map((_, i) => [at(i, 1), at(i + 1, 1), at(i + 1, -1), at(i, -1)]);
}
/** Vết nứt đen cho khối phẳng cạnh. */
export function scarOf(pts: P3[], w: number, n: P3, hex = 0x17110d) { const r = new Raw(1); for (const [a, b, c, d] of ribbon(pts, w, n)) r.quad(a, b, c, d, hex, 0); return r.geo(); }
/** Khối bê tông: mỗi mặt chia mảng sáng tối, góc sứt. */
export function concrete(w: number, h: number, d: number, hex: number, seed: number, cut = 0.09, n: [number, number, number] = [2, 3, 2]) {
  const g = raw(new THREE.BoxGeometry(w, h, d, ...n)), p = g.attributes.position, r = new Raw(seed), q = (i: number): P3 => { const v: P3 = [p.getX(i), p.getY(i), p.getZ(i)], e = [w, h, d].map((s, k) => Math.abs(Math.abs(v[k]) - s / 2) < 1e-4), edge = e.filter(Boolean).length; if (edge > 1) { const k = cut * hash(Math.round(v[0] * 40) + Math.round(v[1] * 90), Math.round(v[2] * 40), seed) * (edge > 2 ? 1 : 0.45); return v.map((x, i2) => (e[i2] ? x - Math.sign(x) * k : x)) as P3; } return v; };
  for (let i = 0; i < p.count; i += 3) r.tri(q(i), q(i + 1), q(i + 2), hex, 0.07); return r.geo();
}

const _c = new THREE.Color();
class Raw {
  P: number[] = []; C: number[] = []; private n = 0;
  constructor(private seed: number) {}
  tri(a: P3, b: P3, c: P3, hex: number, jit = 0.13) { _c.setHex(hex); const k = 1 + (hash(this.n++, this.seed, 3) - 0.5) * 2 * jit; for (const v of [a, b, c]) { this.P.push(...v); this.C.push(_c.r * k, _c.g * k, _c.b * k); } }
  quad(a: P3, b: P3, c: P3, d: P3, hex: number, jit?: number) { this.tri(a, b, c, hex, jit); this.tri(a, c, d, hex, jit); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3)); return g; }
}
const tone = (h: Tint, t: number, j: number) => (typeof h === 'number' ? h : h(t, j));
/** Khối tròn xoay từ dưới lên theo [bán kính, cao]; `wob`: méo ngẫu nhiên; `jag`: mép trên cùng răng cưa. */
export function lathe(hex: Tint, prof: [number, number][], seg: number, o: { wob?: number; seed?: number; jag?: number; sx?: number; sz?: number } = {}) {
  const r = new Raw(o.seed ?? 1), w = o.wob ?? 0, last = prof.length - 1, P = (i: number, j: number): P3 => { const a = ((i % seg) / seg) * Math.PI * 2, q = 1 + (hash(i % seg, j, (o.seed ?? 1) + 5) - 0.5) * 2 * w, y = prof[j][1] * (j ? 1 + (hash(i % seg, j, (o.seed ?? 1) + 9) - 0.5) * w * 1.4 : 1) - (j === last && o.jag ? hash(i % seg, 7, o.seed ?? 1) * o.jag : 0); return [Math.sin(a) * prof[j][0] * q * (o.sx ?? 1), y, Math.cos(a) * prof[j][0] * q * (o.sz ?? 1)]; };
  for (let j = 0; j < last; j++) for (let i = 0; i < seg; i++) { const c = tone(hex, (j + 0.5) / last, i); if (prof[j][0] < 1e-3) r.tri(P(i, j), P(i + 1, j + 1), P(i, j + 1), c); else if (prof[j + 1][0] < 1e-3) r.tri(P(i, j), P(i + 1, j), P(i, j + 1), c); else r.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), c); }
  return r.geo();
}
/** Ống thon đi qua tâm `at(t)` với bán kính `rad(t)`: `n` khúc, `seg` cạnh; `hex(t, cạnh)`. */
export function pipe(at: (t: number) => P3, rad: (t: number) => number, n: number, seg: number, hex: Tint, o: { seed?: number; flat?: number; caps?: boolean } = {}) {
  const r = new Raw(o.seed ?? 2), up = new THREE.Vector3(0, 1, 0), rings = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, c = new THREE.Vector3(...at(t)), d = new THREE.Vector3(...at(Math.min(1, t + 0.01))).sub(new THREE.Vector3(...at(Math.max(0, t - 0.01)))).normalize(), x = new THREE.Vector3().crossVectors(Math.abs(d.y) > 0.97 ? new THREE.Vector3(0, 0, 1) : up, d).normalize(), y = new THREE.Vector3().crossVectors(d, x), q = rad(t);
    return Array.from({ length: seg }, (_, j): P3 => { const a = (j / seg) * Math.PI * 2, u = Math.cos(a) * q, v = Math.sin(a) * q * (o.flat ?? 1); return [c.x + x.x * u + y.x * v, c.y + x.y * u + y.y * v, c.z + x.z * u + y.z * v]; });
  });
  for (let i = 0; i < n; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; r.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], tone(hex, (i + 0.5) / n, j)); }
  if (o.caps !== false) for (let j = 1; j + 1 < seg; j++) { r.tri(rings[0][0], rings[0][j + 1], rings[0][j], tone(hex, 0, j)); r.tri(rings[n][0], rings[n][j], rings[n][j + 1], tone(hex, 1, j)); }
  return r.geo();
}
/** Thanh tinh thể sáu cạnh đầu nhọn lệch, gốc ở y = 0. */
export function prism(r0: number, h: number, hex: (k: number) => number, seed: number, seg = 6) {
  const r = new Raw(seed), tip: P3 = [(hash(seed, 1) - 0.5) * r0, h, (hash(seed, 2) - 0.5) * r0], P = (j: number, k: number): P3 => { const a = ((j % seg) / seg) * Math.PI * 2 + seed, q = r0 * (k ? 1.08 : 0.78) * (0.9 + hash(j % seg, seed) * 0.2); return [Math.sin(a) * q, k ? h * (0.66 + hash(j % seg, seed, 4) * 0.14) : 0, Math.cos(a) * q]; };
  for (let j = 0; j < seg; j++) { r.quad(P(j, 0), P(j + 1, 0), P(j + 1, 1), P(j, 1), hex(0.35 + (j % 2) * 0.2), 0.1); r.tri(P(j, 1), P(j + 1, 1), tip, hex(0.75 + (j % 3) * 0.12), 0.1); }
  return r.geo();
}
/** Tấm phẳng dày `t` theo đường viền [x, y] ngược chiều kim đồng hồ (lồi hoặc hình sao quanh tâm), mặt trước +Z. */
export function slabOf(o: [number, number][], t: number, hex: number, seed = 1, side = hex) {
  const r = new Raw(seed), cx = o.reduce((a, p) => a + p[0], 0) / o.length, cy = o.reduce((a, p) => a + p[1], 0) / o.length;
  o.forEach((p, i) => { const q = o[(i + 1) % o.length]; r.tri([cx, cy, t / 2], [p[0], p[1], t / 2], [q[0], q[1], t / 2], hex); r.tri([cx, cy, -t / 2], [q[0], q[1], -t / 2], [p[0], p[1], -t / 2], hex); r.quad([p[0], p[1], -t / 2], [q[0], q[1], -t / 2], [q[0], q[1], t / 2], [p[0], p[1], t / 2], side); });
  return r.geo();
}
