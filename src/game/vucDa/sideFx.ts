import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import { PREMUL } from './caveFx';
import { SIDE } from './config';
import type { VucFx } from './mode';
import { matte } from './sculpt';
import type { Side, SideFxKind } from './sideTypes';
import type { VucFxHost } from './visuals';

/**
 * Hiệu ứng của việc riêng từng ải (sự kiện `side`, xem sideTypes.ts): than đổ, vòi nước, xỉ chảy, sóng, chông trúc, băng vỡ, sét, toa lao, hồn bay, luồng trăng.
 * Mọi tấm sáng chung MỘT chương trình shader (chọn kiểu bằng số), mọi vụn đặc chung hai lưới nhân bản; tất cả dựng sẵn và vẽ ép hai khung đầu lúc màn chờ còn che.
 * Lúc không có gì xảy ra: không lệnh vẽ nào. Không dùng đỏ/cam (màu của vạch báo đòn): xỉ nóng vàng nhạt, có bờ đá và vạch lục lam riêng.
 */
const MODE = { ring: 0, pour: 1, jet: 2, beam: 3, frost: 4, wall: 5, coal: 6, foam: 7, orb: 8, guide: 9, bolt: 10 } as const;
type Mode = keyof typeof MODE;

const VS = /* glsl */ `
uniform int uMode; uniform float uW, uDrop; varying vec2 vU; varying float vSoft;
void main() {
  vU = uv; vSoft = 1.0; vec3 p = position;
  if (uMode == 2) { p.xy *= mix(0.13, 1.0, pow(uv.y, 0.8)); p.y -= uv.y * uv.y * uDrop; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  if (uMode == 8) { mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uW; }
  // Màn đứng: mờ dần ở mép cong và khi sát mắt, không để lộ đường viền ống
  if (uMode == 5) { vec3 e = normalize(mv.xyz), n = normalize(mat3(modelViewMatrix) * vec3(position.x, 0.0, position.z)); vSoft = smoothstep(0.0, 0.55, abs(dot(e, n))) * smoothstep(0.8, 3.2, length(mv.xyz)); }
  gl_Position = projectionMatrix * mv;
}`;
const FS = /* glsl */ `
uniform int uMode; uniform float uT, uK, uA, uLen, uW, uRep; uniform vec3 uC, uD; varying vec2 vU; varying float vSoft;
float h2(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float f2(vec2 p) { return n2(p) * 0.62 + n2(p * 2.3 + 7.1) * 0.38; }
void main() {
  // Khử răng cưa có thể đưa uv lệch ra ngoài 0…1 một chút: chặn lại trước khi lấy luỹ thừa, kẻo ra chấm đen ở mép
  // g: độ sáng cộng vào; a: độ che cảnh sau lưng (che bớt nền thì màu không bị đất nâu nhuộm thành cam)
  vec3 c = uC; vec2 dir = vU / max(length(vU), 0.001); float g = 0.0, a = 0.0, s = min(1.0, abs(vU.x - 0.5) * 2.0), y = vU.y * uLen, x = (vU.x - 0.5) * uW;
  if (uMode == 0) {
    float r = length(vU), w = 0.05 / uRep; if (r > 1.0) discard;
    for (float i = 0.0; i < 3.0; i += 1.0) { if (i >= uRep) break; float d = uK - i * 0.15 - r; g += exp(-d * d / (w * w)) + step(0.0, d) * exp(-d * 7.0) * 0.3 * (0.4 + n2(dir * 7.0 + r * 3.0)); }
    g *= uA * smoothstep(1.0, 0.86, r); a = min(0.8, g * 0.75); c = mix(uC, uD, clamp(g - 0.75, 0.0, 0.75));
  } else if (uMode == 1) {
    float e = min((0.5 - abs(vU.x - 0.5)) * uW, 0.15 + y * 0.8) - 0.45 * n2(vec2(y * 0.8, sign(x) * 3.0)) - 0.1 * n2(vec2(y * 3.7, sign(x) * 5.0)), front = smoothstep(uK + 0.004, uK - 0.03, vU.y + 0.05 * (n2(vec2(x * 2.0, 3.0)) - 0.5)); if (e < 0.0 || front < 0.02) discard;
    vec2 fl = vec2(x * 1.9 + 0.8 * n2(vec2(y * 0.7 - uT * 0.4, x * 0.8)), y * 1.05 - uT * 0.7); float q = f2(fl) + 0.16 * (n2(fl * 6.3) - 0.5), crust = smoothstep(0.44, 0.52, q), core = smoothstep(0.05, 0.9, e), vein = 1.0 - smoothstep(0.0, 0.035, abs(n2(fl * 3.1) - 0.5));
    c = mix(mix(uC, uD, smoothstep(0.4, 0.2, q)), vec3(0.05, 0.043, 0.04) * (0.7 + 0.8 * n2(fl * 9.0)), crust * 0.97) + uC * vein * crust * 0.55 * smoothstep(0.75, 0.5, q);
    float bank = 1.0 - smoothstep(0.24, 0.32, e); c = mix(c * (0.55 + 0.6 * core), vec3(0.09, 0.085, 0.085) * (0.6 + n2(vec2(x * 9.0, y * 5.0))), bank);
    c += vec3(0.1, 0.95, 0.78) * smoothstep(0.03, 0.0, abs(e - 0.13) - 0.022) * step(fract(y * 0.5 - uT * 0.35), 0.58) * 1.1;
    a = front * uA; g = a;
  } else if (uMode == 2) {
    float k = n2(vec2(vU.x * 9.0, y * 0.9 - uT * 24.0)) * 0.6 + n2(vec2(vU.x * 23.0, y * 2.4 - uT * 34.0)) * 0.4; a = (1.0 - s * s) * smoothstep(0.18, 0.75, k + 0.35 * (1.0 - vU.y)) * (1.0 - 0.45 * vU.y) * uA * step(vU.y, uK); c = mix(uC, uD, k); g = a;
  } else if (uMode == 3) {
    float dust = 0.55 + 0.45 * f2(vec2(vU.x * 3.0, y * 0.5 - uT * 0.5)); g = (pow(1.0 - s, 2.2) * 0.5 * dust + smoothstep(0.16, 0.0, s) * 0.5) * smoothstep(0.0, 0.03, vU.y) * smoothstep(1.0, 0.94, vU.y) * uA; a = min(0.6, g * 0.6); c = mix(uC, uD, smoothstep(0.3, 0.0, s));
  } else if (uMode == 4) {
    float r = length(vU), v1 = 1.0 - abs(2.0 * n2(vU * 5.0 + dir * 1.5) - 1.0), v2 = 1.0 - abs(2.0 * n2(vU * 13.0 + 4.0) - 1.0), p = pow(v1, 9.0) * 0.8 + pow(v2, 7.0) * 0.5 + 0.35 * n2(vU * 2.6); a = (0.5 + 0.5 * min(1.0, p)) * smoothstep(1.0, 0.7, r + 0.34 * n2(dir * 4.0 + 9.0) + 0.1 * n2(dir * 14.0) - 0.16) * smoothstep(uK + 0.05, uK - 0.12, r) * uA; if (a < 0.01) discard; c = mix(uC, uD, p); g = a; a *= 0.75;
  } else if (uMode == 5) {
    g = pow(max(0.0, 1.0 - vU.y), 2.0) * (0.45 + 0.75 * n2(vec2(vU.x * 60.0, vU.y * 2.0 - uT * 2.5))) * smoothstep(0.0, 0.14, vU.y) * vSoft * uA; a = min(0.6, g * 0.6);
  } else if (uMode == 6) {
    float m = smoothstep(uK, uK - 0.1, vU.y) * smoothstep(1.0, 0.55, s + 0.35 * n2(vec2(y * 0.8, x))) * smoothstep(0.0, 0.05, vU.y) * smoothstep(1.0, 0.85, vU.y); a = m * smoothstep(0.25, 0.65, f2(vec2(x * 1.7, y * 1.7))) * uA; c = uC * (0.6 + 0.8 * n2(vec2(x * 11.0, y * 11.0))); g = a;
  } else if (uMode == 7) {
    a = (1.0 - s) * smoothstep(0.4, 0.75, f2(vec2(x * 2.4, y * 1.4 - uT * 7.0))) * smoothstep(0.05, 0.3, vU.y) * smoothstep(1.0, 0.8, vU.y) * uA; g = a;
  } else if (uMode == 8) {
    float r = length(vU); g = (exp(-r * r * 5.0) * 0.55 + exp(-r * r * 45.0)) * smoothstep(1.0, 0.7, r) * uA; a = min(0.7, g * 0.6); c = mix(uC, uD, exp(-r * r * 30.0));
  } else if (uMode == 9) {
    g = smoothstep(1.0, 0.5, s) * step(fract(y * 0.55 - uT * 0.6), 0.5) * uA; a = g * 0.7;
  } else { g = (smoothstep(0.3, 0.0, s) * 1.5 + pow(1.0 - s, 2.0) * 0.45) * uA; c = mix(uC, uD, smoothstep(0.35, 0.05, s)); }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * g, a);
}`;

type Mat = THREE.ShaderMaterial & { uniforms: { uMode: { value: number }; uT: { value: number }; uK: { value: number }; uA: { value: number }; uLen: { value: number }; uW: { value: number }; uRep: { value: number }; uDrop: { value: number }; uC: { value: THREE.Color }; uD: { value: THREE.Color } } };
const TIME = { value: 0 };
function sheetMat(): Mat {
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, ...PREMUL, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { uMode: { value: 0 }, uT: TIME, uK: { value: 0 }, uA: { value: 0 }, uLen: { value: 1 }, uW: { value: 1 }, uRep: { value: 1 }, uDrop: { value: 0 }, uC: { value: new THREE.Color() }, uD: { value: new THREE.Color() } } });
  m.name = 'vucda-viec-fx'; return m as unknown as Mat;
}

// ───────────────────────── Hình khung ─────────────────────────

/** Dải nằm sàn: rộng 1 (X), dài 1 về −Z, gốc ở đầu dải; v chạy dọc. */
const stripGeo = (n: number) => { const g = new THREE.PlaneGeometry(1, 1, 1, n).rotateX(-Math.PI / 2).translate(0, 0, -0.5); return g; };
/** Ba dải bắt chéo quanh trục −Z: nhìn từ đâu cũng thấy bề dày. */
const starGeo = (n: number) => { const P: number[] = [], U: number[] = []; for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI, c = Math.cos(a) / 2, s = Math.sin(a) / 2; for (let i = 0; i < n; i++) for (const [e, j] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { P.push(c * e, s * e, -(i + j) / n); U.push(e > 0 ? 1 : 0, (i + j) / n); } } return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); };
/** Tấm vuông ±1, uv cũng ±1. */
const squareGeo = (flat: boolean) => { const g = new THREE.PlaneGeometry(2, 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2 - 1, u.getY(i) * 2 - 1); return flat ? g.rotateX(-Math.PI / 2) : g; };
const wallGeo = () => new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, 0.5, 0);

type Shape = 'strip' | 'star' | 'disc' | 'orb' | 'wall';
/** Một tấm sáng đang diễn; `run(k 0…1, giây đã qua)` chỉnh từng khung. */
interface Sheet { shape: Shape; mesh: THREE.Mesh<THREE.BufferGeometry, Mat>; from: number; until: number; run: ((o: Sheet, k: number, age: number) => void) | null; yaw: number; x: number; y: number; z: number }
const POOL: Record<Shape, number> = { strip: 4, star: 3, disc: 5, orb: 6, wall: 3 };

/** Hạt nổ cách mắt người xem ít nhất bấy nhiêu mét. */
const CLEAR = 2.4;
const CHUNKS = 64, SPIKES = 34, BOLT = { segs: 17, cut: 7 }, UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const TEAL = 0x35f0d0, GOLD = 0xffe48c, SOUL = 0x8affd6;
/** Sóng của từng việc: hai màu, bụi, số vành. */
const NOVA: Partial<Record<Side['kind'], { a: number; b: number; dust: number; rep: number }>> = { can: { a: 0xc8d4d8, b: 0xffffff, dust: 0x4a4e54, rep: 1 }, hon: { a: 0x3fe8bc, b: 0xe8fff6, dust: SOUL, rep: 2 }, trong: { a: 0xf0c868, b: 0xfff6d8, dust: 0xe8d090, rep: 3 }, dua: { a: 0xffd75e, b: 0xfff6d0, dust: 0xffe9a0, rep: 2 }, guong: { a: 0xcfe0ff, b: 0xffffff, dust: 0xe4ecff, rep: 2 } };

export class SideFx {
  readonly root = new THREE.Group();
  private sheets: Sheet[] = []; private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = [];
  private chunks: THREE.InstancedMesh; private bits = Array.from({ length: CHUNKS }, () => ({ at: -9, until: -9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, a: 0, w: 0, floor: 0, hits: 0 })); private nextBit = 0; private bitsUntil = -9;
  private spikes: THREE.InstancedMesh; private pins = Array.from({ length: SPIKES }, () => ({ at: -9, until: -9, x: 0, y: 0, z: 0, h: 0, r: 0, lx: 0, lz: 0 })); private nextPin = 0; private pinsUntil = -9;
  private bolt: THREE.Mesh<THREE.BufferGeometry, Mat>; private wires: number[] = []; private boltUntil = -9; private boltAt = 0;
  private guide: THREE.Mesh<THREE.BufferGeometry, Mat>; private guided = '';
  private beam: Sheet; private spot: Sheet; private beamK = 0; private beamPuff = 0;
  private later: { at: number; run: () => void }[] = [];
  private warm = 2; private low = false;
  /** Mắt người đang xem và hướng nhìn: hạt không nổ sát mắt thành mảng che màn hình. */ readonly eye = { x: 0, y: -999, z: 0, yaw: 0 };

  constructor(private host: VucFxHost, private reduced: () => boolean) {
    const g = this.root; g.name = 'vucda-viec-fx'; const quiet = <T extends THREE.Object3D>(o: T, order = 5): T => { o.userData.noBulletHoles = true; o.frustumCulled = false; o.renderOrder = order; g.add(o); return o; }, geo: Record<Shape, THREE.BufferGeometry> = { strip: stripGeo(1), star: starGeo(14), disc: squareGeo(true), orb: squareGeo(false), wall: wallGeo() };
    const sheet = (shape: Shape): Sheet => { const mat = sheetMat(); this.mats.push(mat); return { shape, mesh: quiet(new THREE.Mesh(geo[shape], mat)), from: 0, until: -9, run: null, yaw: 0, x: 0, y: 0, z: 0 }; };
    this.geos.push(...Object.values(geo)); for (const k of Object.keys(POOL) as Shape[]) for (let i = 0; i < POOL[k]; i++) this.sheets.push(sheet(k));
    this.beam = sheet('star'); this.spot = sheet('orb');
    // Vụn đặc: mặt phẳng cạnh, màu riêng từng mảnh. Chông: gốc sẫm, mũi sáng
    const white = (b: THREE.BufferGeometry, tone: (y: number, i: number) => number) => { const n = b.index ? b.toNonIndexed() : b, p = n.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) c.fill(tone(p.getY(i), i), i * 3, i * 3 + 3); n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('uv'); return n; };
    const lump = new THREE.IcosahedronGeometry(1, 0), lp = lump.attributes.position; for (let i = 0; i < lp.count; i++) { const k = 0.75 + hash(Math.round(lp.getX(i) * 9), Math.round(lp.getY(i) * 9), Math.round(lp.getZ(i) * 9)) * 0.45; lp.setXYZ(i, lp.getX(i) * k * 1.2, lp.getY(i) * k, lp.getZ(i) * k * 0.9); }
    const mk = (b: THREE.BufferGeometry, n: number) => { b.computeVertexNormals(); this.geos.push(b); const o = quiet(new THREE.InstancedMesh(b, matte('skin'), n), 0); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.receiveShadow = true; for (let i = 0; i < n; i++) { o.setMatrixAt(i, _m.makeScale(0, 0, 0)); o.setColorAt(i, _c.setHex(0xffffff)); } return o; };
    this.chunks = mk(white(lump, (_, i) => 0.8 + hash(Math.floor(i / 3), 4) * 0.4), CHUNKS); this.spikes = mk(white(new THREE.CylinderGeometry(0.04, 1, 1, 6, 3).translate(0, 0.5, 0), (y) => (y > 0.7 ? 1.5 : 0.6 + y * 0.5)), SPIKES);
    { const b = new THREE.BufferGeometry(), N = BOLT.segs * BOLT.cut * 12, u = new Float32Array(N * 2); for (let i = 0; i < N; i += 6) u.set([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], i * 2); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); b.setAttribute('uv', new THREE.BufferAttribute(u, 2)); const m = sheetMat(); this.mats.push(m); this.geos.push(b); this.bolt = quiet(new THREE.Mesh(b, m), 6); this.tint(m, 'bolt', 0x6ab4ff, 0xf4fbff); }
    { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(54), 3)); b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(36), 2)); const m = sheetMat(); this.mats.push(m); this.geos.push(b); this.guide = quiet(new THREE.Mesh(b, m), 3); this.tint(m, 'guide', TEAL, TEAL); }
    this.tint(this.beam.mesh.material, 'beam', 0x8fa8ff, 0xf2f5ff); this.tint(this.spot.mesh.material, 'orb', 0xa8bcff, 0xffffff);
    // Mức Thấp tắt đổ bóng: khi đó bớt nửa số vụn
    this.guide.onBeforeRender = this.chunks.onBeforeRender = (r: THREE.WebGLRenderer) => { this.low = !r.shadowMap.enabled; };
    g.position.y = -300;
  }
  dispose() { this.root.removeFromParent(); for (const o of [...this.geos, ...this.mats]) o.dispose(); this.chunks.dispose(); this.spikes.dispose(); }

  // ───────────── Đồ nghề ─────────────

  private get few() { return this.low || this.reduced(); }
  private tint(m: Mat, mode: Mode, a: number, b: number, k = 1) { m.uniforms.uMode.value = MODE[mode]; m.uniforms.uC.value.setHex(a).multiplyScalar(k); m.uniforms.uD.value.setHex(b).multiplyScalar(k); }
  /** Lấy một tấm (cũ nhất nếu hết) và cho diễn trong `dur` giây. */
  private show(shape: Shape, mode: Mode, x: number, y: number, z: number, yaw: number, t: number, dur: number, a: number, b: number, run: Sheet['run'], k = 1): Sheet {
    let o: Sheet | null = null; for (const q of this.sheets) if (q.shape === shape && (!o || q.until < o.until)) o = q;
    const s = o!, u = s.mesh.material.uniforms; s.from = t; s.until = t + dur; s.run = run; s.yaw = yaw; s.x = x; s.y = y; s.z = z; s.mesh.position.set(x, y, z); s.mesh.rotation.set(0, yaw, 0); s.mesh.scale.set(1, 1, 1); u.uRep.value = 1; u.uDrop.value = 0; u.uK.value = 0; u.uA.value = 0; this.tint(s.mesh.material, mode, a, b, k); return s;
  }
  private size(o: Sheet, w: number, len: number) { o.mesh.scale.set(w, o.shape === 'star' ? w : 1, len); o.mesh.material.uniforms.uW.value = w; o.mesh.material.uniforms.uLen.value = len; }
  private puff(x: number, y: number, z: number, hex: number, n: number, v: number, s: number, life = 0.7, g = 6) {
    const o = this.eye, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < CLEAR && Math.abs(y - o.y) < 3) { const k = d > 0.4; x = o.x + (k ? dx / d : -Math.sin(o.yaw)) * CLEAR; z = o.z + (k ? dz / d : -Math.cos(o.yaw)) * CLEAR; v = Math.min(v, CLEAR * 1.3); s *= 0.6; }
    this.host.burst(_p.set(x, y, z), UP, hex, n, v, s, life, g);
  }
  private wait(at: number, run: () => void) { this.later.push({ at, run }); }
  /** Vành lan trên sàn từ 0 tới bán kính `r`. */
  private wave(x: number, y: number, z: number, r: number, t: number, dur: number, a: number, b: number, k = 1, rep = 1) {
    const o = this.show('disc', 'ring', x, y + 0.06, z, 0, t, dur, a, b, (q, f) => { const u = q.mesh.material.uniforms; u.uK.value = (1 - (1 - f) ** 2.2) * (1 + (rep - 1) * 0.15); u.uA.value = k * (1 - f) ** 0.7; }); o.mesh.scale.set(r, 1, r); o.mesh.material.uniforms.uRep.value = rep; return o;
  }
  private curtain(x: number, y: number, z: number, r0: number, r1: number, h: number, t: number, dur: number, hex: number, k: number) { this.show('wall', 'wall', x, y, z, 0, t, dur, hex, hex, (q, f) => { const r = r0 + (r1 - r0) * (1 - (1 - f) ** 2.2); q.mesh.scale.set(r, h * (1 - f * 0.5), r); q.mesh.material.uniforms.uA.value = k * (1 - f) ** 1.3; }); }
  private bit(t: number, life: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, hex: number, floor: number) {
    const e = this.eye, ex = e.x - x, ez = e.z - z, d = Math.hypot(ex, ez); if (d < CLEAR * 2 && Math.abs(y - e.y) < 3 && vx * ex + vz * ez > 0.6 * d * Math.hypot(vx, vz)) { vx = -vx; vz = -vz; }   // mảnh lao thẳng vào mắt thì cho văng ngược lại
    const i = this.nextBit++ % CHUNKS, o = this.bits[i]; o.at = t; o.until = t + life; o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.s = s; o.a = Math.random() * 6; o.w = (Math.random() - 0.5) * 16; o.floor = floor; o.hits = 0; this.chunks.setColorAt(i, _c.setHex(hex)); this.chunks.instanceColor!.needsUpdate = true; this.bitsUntil = Math.max(this.bitsUntil, o.until); }
  private pin(at: number, until: number, x: number, y: number, z: number, h: number, r: number, lx: number, lz: number, hex: number) { const i = this.nextPin++ % SPIKES, o = this.pins[i]; o.at = at; o.until = until; o.x = x; o.y = y; o.z = z; o.h = h; o.r = r; o.lx = lx; o.lz = lz; this.spikes.setColorAt(i, _c.setHex(hex)); this.spikes.instanceColor!.needsUpdate = true; this.pinsUntil = Math.max(this.pinsUntil, until); }

  // ───────────── Sự kiện ─────────────

  event(e: VucFx, t: number) {
    const x = e.x as number, y = (e.y ?? 0) as number, z = e.z as number, yaw = (e.yaw ?? 0) as number, X = -Math.sin(yaw), Z = -Math.cos(yaw), few = this.few, calm = this.reduced() ? 0.5 : 1;
    switch (e.e as SideFxKind) {
      case 'step':
        if (e.tx !== undefined) { this.soul(x, y, z, e.tx, e.ty, e.tz, t); break; }
        this.puff(x, y + 0.9, z, TEAL, 14, 3.2, 0.05, 0.5); this.wave(x, y, z, 1.7, t, 0.5, TEAL, 0xe8fffa, 0.8 * calm); break;
      case 'fail': this.puff(x, y + 0.8, z, 0x9aa6ac, 18, 2.6, 0.08, 0.7); this.wave(x, y, z, 2.2, t, 0.6, 0x7f8c96, 0xb4c0c8, 0.5 * calm); break;
      case 'done':
        this.puff(x, y + 1.2, z, GOLD, 26, 4.5, 0.055, 0.9, 4); this.puff(x, y + 0.6, z, TEAL, 14, 3.5, 0.05, 0.8, 2); this.wave(x, y, z, 3.4, t, 0.8, GOLD, 0xffffff, 0.9 * calm); this.curtain(x, y, z, 1.1, 1.7, 2.6, t, 0.8, GOLD, 0.55 * calm); break;
      case 'nova': {
        const N = NOVA[e.s as Side['kind']] ?? NOVA.can!, r = e.r as number, dur = 0.7 + Math.min(0.9, r / 45); this.wave(x, y, z, r, t, dur, N.a, N.b, 1.1 * calm, N.rep); this.curtain(x, y, z, 1.2, Math.min(r, 18), r > 30 ? 3.2 : 2.2, t, dur, N.a, 0.5 * calm); this.host.shake({ x, z }, 1);
        for (let i = 0; i < 3; i++) this.puff(x, y + 0.3 + i * 0.5, z, i % 2 ? N.b : N.dust, 24, 7 + i * 2, 0.1, 0.9, e.s === 'hon' ? 0 : 8);
        if (e.s === 'can') for (let i = 0, n = few ? 12 : 26; i < n; i++) { const a = i * 2.4, v = 3 + Math.random() * 5; this.bit(t, 1.8 + Math.random(), x + Math.sin(a) * 0.5, y + 0.6, z + Math.cos(a) * 0.5, Math.sin(a) * v, 3 + Math.random() * 4, Math.cos(a) * v, 0.07 + Math.random() * 0.1, i % 3 ? 0x24272c : 0x3c4249, y); }
        break;
      }
      case 'dump': {
        const len = e.len as number, w = e.w as number, n = few ? 26 : 56, lag = SIDE.lat.lag * 0.45;
        for (let i = 0; i < n; i++) { const d0 = 1.1 + Math.random() * 0.5, d = 2.4 + Math.sqrt(Math.random()) * (len - 3), u = (Math.random() - 0.5) * 1.9, q = (Math.random() - 0.5) * w * 0.92, T = 0.32 + d * 0.04, h = 0.7 + Math.random() * 0.6, v = (d - d0) / T, s = (q - u) / T, k = 0.09 + Math.random() ** 2 * 0.26; this.bit(t + lag + Math.random() * 0.6, 3.1 + Math.random() * 1.2, x + X * d0 - Z * u, y + h, z + Z * d0 + X * u, X * v - Z * s, 5.5 * T - h / T, Z * v + X * s, k, [0x202328, 0x2d3137, 0x17191c, 0x3f464e][i % 4], y); }
        const o = this.show('strip', 'coal', x + X, y + 0.05, z + Z, yaw, t + lag, 4.4, 0x0c0d0f, 0x0c0d0f, (q, _f, age) => { q.mesh.material.uniforms.uK.value = Math.min(1.1, age / 0.75); q.mesh.material.uniforms.uA.value = 0.85 * Math.min(1, (4.4 - age) / 1.1); }); this.size(o, w, len - 1);
        for (let i = 0; i < 6; i++) { const d = 2 + (i / 5) * (len - 3); this.wait(t + lag + 0.25 + d * 0.045, () => { this.puff(x + X * d, y + 0.4, z + Z * d, i % 2 ? 0x5a5c60 : 0x34363a, 18, 4.2, 0.13, 1, 2.5); if (i === 2) this.host.shake({ x: x + X * d, z: z + Z * d }, 0.8); }); }
        break;
      }
      case 'jet': {
        const len = e.len as number, w = e.w as number, dur = e.dur as number, arc = (e.arc ?? 0) as number, dir = yaw > 0 ? 1 : -1, H0 = 0.98; let next = 0;
        const turn = (o: Sheet, age: number) => { const a = yaw + arc * (Math.min(1, age / dur) - 0.5) * dir; o.mesh.rotation.y = a; return a; };
        const o = this.show('star', 'jet', x, y + H0, z, yaw, t, dur + 0.25, 0x6fb4cc, 0xf2fcff, (q, _f, age) => {
          const a = turn(q, age), u = q.mesh.material.uniforms; q.mesh.position.set(x - Math.sin(a) * 0.86, y + H0, z - Math.cos(a) * 0.86); u.uK.value = Math.min(1.05, age / 0.28); u.uA.value = 0.9 * Math.min(1, age / 0.1) * Math.min(1, Math.max(0, dur + 0.25 - age) / 0.25);
          if (age < next || age > dur) return; next = age + (few ? 0.2 : 0.09); const d = Math.min(1, age / 0.28) * len, k = 0.45 + Math.random() * 0.55; this.puff(x - Math.sin(a) * d * k, y + 0.25, z - Math.cos(a) * d * k, 0xd8f2fa, 9, 4.2, 0.075, 0.55, 9);
        }); this.size(o, w * 0.8, len - 0.86); o.mesh.material.uniforms.uDrop.value = (H0 - 0.1) / (w * 0.8);
        if (!few) { const f = this.show('strip', 'foam', x, y + 0.055, z, yaw, t, dur + 0.9, 0xcfeaf2, 0xffffff, (q, _f, age) => { turn(q, age); q.mesh.material.uniforms.uA.value = 0.6 * Math.min(1, age / 0.3) * Math.min(1, Math.max(0, dur + 0.9 - age) / 0.8); }); this.size(f, w * 1.15, len); }
        break;
      }
      case 'pour': {
        // Đoạn đầu chảy ra từ chân bễ; tới vách thì đoạn hai mới rẽ dọc qua các miệng hang
        const len = e.len as number, w = e.w as number, turn = Math.abs(len - SIDE.lo.len) > 0.01, late = turn ? 0.5 : 0, dur = (e.dur as number) - late, d0 = turn ? 0 : 2.05, run = turn ? 0.75 : 0.6; let next = 0.3;
        const o = this.show('strip', 'pour', x + X * d0, y + (turn ? 0.065 : 0.055), z + Z * d0, yaw, t + late, dur + 0.6, 0xffc637, 0xfff4c4, (q, _f, age) => {
          const u = q.mesh.material.uniforms; u.uK.value = Math.min(1.06, 0.04 + age / run); u.uA.value = Math.min(1, Math.max(0, dur + 0.6 - age) / 1.1);
          if (age < next || age > dur) return; next = age + (few ? 0.7 : 0.26); const d = d0 + Math.random() * Math.min(1, age / run) * (len - d0), s = (Math.random() - 0.5) * w * 0.7; this.puff(x + X * d - Z * s, y + 0.12, z + Z * d + X * s, Math.random() < 0.6 ? 0xffe9a0 : 0x8a8d90, 7, 2.4, 0.05, 0.9, -0.5);
        }, 1.5); this.size(o, w, len - d0); break;
      }
      case 'trap': {
        const r = e.r as number, n = few ? 18 : 30; for (let i = 0; i < n; i++) { const a = i * 2.39996, d = r * Math.sqrt((i + 0.6) / n) * 0.96, S = Math.sin(a), C = Math.cos(a); this.pin(t + d * 0.018, t + 1.5 + Math.random() * 0.3, x + S * d, y, z + C * d, 1.0 + Math.random() * 0.55, 0.06 + Math.random() * 0.03, S * 0.28, C * 0.28, [0xa9b45a, 0x8e9a46, 0xc4b56c][i % 3]); }
        this.puff(x, y + 0.3, z, 0x8a7a5c, 26, 5.5, 0.1, 0.8); this.puff(x, y + 0.6, z, 0xd8cc90, 16, 5, 0.05, 0.7); this.wave(x, y, z, r, t, 0.4, 0xdfe8a8, 0xffffff, 0.6 * calm); this.host.shake({ x, z }, 0.5); break;
      }
      case 'ice': {
        const r = e.r as number, n = few ? 10 : 20; for (let i = 0; i < n; i++) { const a = i * 2.39996 + 0.4, d = r * (0.25 + 0.72 * Math.sqrt((i + 0.5) / n)), S = Math.sin(a), C = Math.cos(a), h = (1.25 - d / r * 0.75) * (0.7 + Math.random() * 0.6); this.pin(t + d * 0.03, t + 2.6 + Math.random() * 0.5, x + S * d, y, z + C * d, h, 0.1 + h * 0.09, S * 0.42, C * 0.42, [0x9fd4ec, 0xcdeefb, 0x74b4d6][i % 3]); }
        for (let i = 0, k = few ? 12 : 26; i < k; i++) { const a = Math.random() * 6.283, v = 2.5 + Math.random() * 5; this.bit(t, 1.5 + Math.random(), x + Math.sin(a) * 0.3, y + 0.4, z + Math.cos(a) * 0.3, Math.sin(a) * v, 2.5 + Math.random() * 5, Math.cos(a) * v, 0.06 + Math.random() * 0.13, i % 2 ? 0xbfe6f6 : 0x8cc8e4, y); }
        const o = this.show('disc', 'frost', x, y + 0.05, z, Math.random() * 6, t, 3.6, 0x86bcd6, 0xf2fbff, (q, _f, age) => { q.mesh.material.uniforms.uK.value = Math.min(1.2, age / 0.22); q.mesh.material.uniforms.uA.value = 0.85 * Math.min(1, (3.6 - age) / 1.2); }); o.mesh.scale.set(r, 1, r);
        this.puff(x, y + 0.5, z, 0xeefaff, 30, 5, 0.09, 0.9, 3); this.host.shake({ x, z }, 0.7); break;
      }
      case 'chain': this.lightning(e.pts as number[], t); break;
      case 'dash': {
        const len = e.len as number, T = len / SIDE.ray.speed, o = this.show('star', 'jet', x + X * (len + 1.5), y + 1.2, z + Z * (len + 1.5), yaw + Math.PI, t, T + 0.5, 0xaeb8ba, 0xf4f8f8, (q, f) => { const u = q.mesh.material.uniforms; u.uK.value = 1.1; u.uA.value = 0.5 * calm * Math.sin(Math.PI * Math.min(1, f * 1.4) ** 0.6); }); this.size(o, 3.4, len + 5);
        for (let i = 0, n = Math.ceil(len / (few ? 2 : 1)); i <= n; i++) { const d = (i / n) * len; this.wait(t + (d / len) * T, () => { for (const s of [-1, 1]) { this.puff(x + X * d - Z * s, y + 0.2, z + Z * d + X * s, 0x8f8a80, 6, 2.6, 0.14, 0.8, 1.5); this.host.burst(_p.set(x + X * d - Z * s, y + 0.1, z + Z * d + X * s), _n.set(-X, 0.5, -Z), 0xfff0b0, 5, 5, 0.035, 0.4, 9); } }); }
        this.host.shake({ x, z }, 0.7); break;
      }
    }
  }
  /** Đốm hồn bay vòng cung từ xác quái về bia. */
  private soul(x: number, y: number, z: number, tx: number, ty: number, tz: number, t: number) {
    let next = 0; const side = Math.random() < 0.5 ? -1 : 1, dx = tz - z, dz = x - tx;
    this.show('orb', 'orb', x, y + 0.8, z, 0, t, 0.95, SOUL, 0xffffff, (q, f, age) => {
      const k = f * f * (3 - 2 * f), w = Math.sin(k * Math.PI), px = x + (tx - x) * k + dx * 0.16 * w * side, py = y + 0.8 + (ty + 1.7 - y - 0.8) * k + 1.1 * w, pz = z + (tz - z) * k + dz * 0.16 * w * side; q.mesh.position.set(px, py, pz); q.mesh.material.uniforms.uW.value = 0.7 * (1 - 0.35 * k); q.mesh.material.uniforms.uA.value = Math.min(1, age * 8) * (f > 0.9 ? (1 - f) * 10 : 1) * 1.5;
      if (age > next) { next = age + 0.07; this.puff(px, py, pz, SOUL, 2, 0.5, 0.04, 0.6, -0.4); }
    });
    this.puff(x, y + 0.7, z, SOUL, 8, 1.8, 0.045, 0.6, -1);
  }
  private lightning(pts: number[], t: number) {
    const W = this.wires; W.length = 0; const at = (i: number) => [pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]] as const, n = Math.floor(pts.length / 3), add = (a: number, b: number) => { if (W.length < BOLT.segs * 6) W.push(...at(a), ...at(b)); };
    for (let i = 0; i < Math.min(3, n); i++) add(i, (i + 1) % Math.min(3, n));
    for (let i = 3; i < n; i++) { const [px, , pz] = at(i); let best = 0, d = Infinity; for (let j = 0; j < 3; j++) { const [qx, , qz] = at(j), v = Math.hypot(px - qx, pz - qz); if (v < d) { d = v; best = j; } } add(best, i); }
    this.boltUntil = t + 0.75; this.boltAt = 0;
    for (let i = 0; i < n; i++) { const [px, py, pz] = at(i); this.puff(px, py, pz, i % 2 ? 0xbfe4ff : 0xffffff, i < 3 ? 22 : 12, 5, 0.045, 0.5, 6); if (i >= 3 && i < 9) this.wave(px, py - 1, pz, 1.5, t, 0.5, 0x8cc4ff, 0xffffff, 0.8); } if (n) this.host.shake({ x: pts[0], z: pts[2] }, 0.9);
  }
  /** Vẽ lại đường sét gãy khúc: hai dải vuông góc nhau cho mỗi khúc. */
  private jag() {
    const a = this.bolt.geometry.attributes.position as THREE.BufferAttribute, W = this.wires, C = BOLT.cut; let k = 0;
    const quad = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, ox: number, oy: number, oz: number) => { a.setXYZ(k++, ax - ox, ay - oy, az - oz); a.setXYZ(k++, ax + ox, ay + oy, az + oz); a.setXYZ(k++, bx + ox, by + oy, bz + oz); a.setXYZ(k++, ax - ox, ay - oy, az - oz); a.setXYZ(k++, bx + ox, by + oy, bz + oz); a.setXYZ(k++, bx - ox, by - oy, bz - oz); };
    for (let i = 0; i < W.length; i += 6) {
      const dx = W[i + 3] - W[i], dy = W[i + 4] - W[i + 1], dz = W[i + 5] - W[i + 2], l = Math.hypot(dx, dz) || 1, amp = Math.min(0.75, 0.1 + l * 0.045), w = 0.24; let px = W[i], py = W[i + 1], pz = W[i + 2];
      for (let j = 1; j <= C; j++) { const f = j / C, q = j < C ? amp : 0, x = W[i] + dx * f + (Math.random() - 0.5) * 2 * q, y = W[i + 1] + dy * f + (Math.random() - 0.5) * 2 * q, z = W[i + 2] + dz * f + (Math.random() - 0.5) * 2 * q; quad(px, py, pz, x, y, z, 0, w, 0); quad(px, py, pz, x, y, z, (-dz / l) * w, 0, (dx / l) * w); px = x; py = y; pz = z; }
    }
    this.bolt.geometry.setDrawRange(0, k); a.needsUpdate = true;
  }

  // ───────────── Mỗi khung ─────────────

  update(s: Side | null, t: number, dt: number) {
    TIME.value = t % 600;
    if (this.warm > 0) { if (--this.warm > 0) return; this.root.position.y = 0; for (const o of this.root.children) o.visible = false; }
    for (let i = 0; i < this.later.length; i++) if (t >= this.later[i].at) { const o = this.later.splice(i--, 1)[0]; if (t - o.at < 1) o.run(); }
    for (const o of this.sheets) { const on = t >= o.from && t < o.until && o.until - t < 60; o.mesh.visible = on; if (on) o.run!(o, (t - o.from) / (o.until - o.from), t - o.from); else if (o.until - t >= 60) o.until = -9; }
    this.tickBits(t, dt); this.tickPins(t);
    const bolt = t < this.boltUntil && this.boltUntil - t < 5; this.bolt.visible = bolt; if (bolt) { if (t >= this.boltAt) { this.boltAt = t + (this.reduced() ? 0.2 : 0.05); this.jag(); } this.bolt.material.uniforms.uA.value = 1.5 * Math.min(1, (this.boltUntil - t) / 0.35); }
    this.tickBeam(s, t, dt); this.tickGuide(s, t);
  }
  private tickBits(t: number, dt: number) {
    const on = t < this.bitsUntil; this.chunks.visible = on; if (!on) return;
    for (let i = 0; i < CHUNKS; i++) {
      const o = this.bits[i]; if (t < o.at || t >= o.until) { this.chunks.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      const rest = o.floor + o.s * 0.6; if (o.hits < 3) { o.vy -= 11 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += o.w * dt; if (o.y < rest) { o.y = rest; o.hits++; o.vy = o.hits < 3 ? -o.vy * 0.3 : 0; o.vx *= 0.45; o.vz *= 0.45; o.w *= 0.5; } }
      // Mảnh bay sát mắt thì thu nhỏ, không che màn hình
      const near = Math.hypot(o.x - this.eye.x, o.y - this.eye.y, o.z - this.eye.z), k = o.s * Math.min(1, (o.until - t) / 0.5) * Math.min(1, Math.max(0, near - 0.5) / 1.6); this.chunks.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.a, o.a * 0.7, i)), _s.set(k, k, k)));
    }
    this.chunks.instanceMatrix.needsUpdate = true;
  }
  private tickPins(t: number) {
    const on = t < this.pinsUntil; this.spikes.visible = on; if (!on) return;
    for (let i = 0; i < SPIKES; i++) {
      const o = this.pins[i], a = t - o.at, left = o.until - t; if (a < 0 || left <= 0) { this.spikes.setMatrixAt(i, _m.makeScale(0, 0, 0)); continue; }
      const up = Math.min(1, a / 0.09), k = (up < 1 ? up : 1 + 0.16 * Math.exp(-(a - 0.09) * 14) * Math.cos((a - 0.09) * 40)) * Math.min(1, left / 0.35); this.spikes.setMatrixAt(i, _m.compose(_p.set(o.x, o.y - 0.05, o.z), _q.setFromEuler(_e.set(o.lz, 0, -o.lx)), _s.set(o.r, o.h * k, o.r)));
    }
    this.spikes.instanceMatrix.needsUpdate = true;
  }
  /** Luồng trăng: đi từ mặt gương (trước ngực người đứng), không từ mắt, để không che tầm nhìn của chính họ. */
  private tickBeam(s: Side | null, t: number, dt: number) {
    const b = s?.beam ?? null; this.beamK += ((b ? 1 : 0) - this.beamK) * Math.min(1, dt * 12); const on = !!b || this.beamK > 0.03; this.beam.mesh.visible = on; this.spot.mesh.visible = on; if (!on) return;
    const o = this.beam.mesh, u = o.material.uniforms, v = this.spot.mesh.material.uniforms;
    if (b) { const dx = b[3] - b[0], dz = b[5] - b[2], l = Math.hypot(dx, dz) || 1, sx = b[0] + (dx / l) * 1.05, sy = b[1] - 0.5, sz = b[2] + (dz / l) * 1.05, len = Math.hypot(b[3] - sx, b[4] - sy, b[5] - sz); o.position.set(sx, sy, sz); o.lookAt(2 * sx - b[3], 2 * sy - b[4], 2 * sz - b[5]); this.size(this.beam, 1.1, len); this.spot.mesh.position.set(b[3], b[4], b[5]); if (t > this.beamPuff) { this.beamPuff = t + (this.few ? 0.35 : 0.14); this.puff(b[3], b[4], b[5], 0xe4ebff, 4, 2, 0.04, 0.5, 1); } }
    u.uA.value = this.beamK * (1.15 + 0.12 * Math.sin(t * 9)); v.uW.value = 1.1; v.uA.value = this.beamK * 0.8;
  }
  /** Vạch nối ba cuộn dây trên sàn: vùng sét sẽ ăn vào. */
  private tickGuide(s: Side | null, t: number) {
    const on = s?.kind === 'set' && s.cool <= t && s.nodes.length > 2; this.guide.visible = on; if (!on) return;
    const n = s!.nodes, key = `${s!.yard}`; this.guide.material.uniforms.uA.value = s!.until ? 0.75 + 0.35 * Math.sin(t * 12) : 0.4; this.guide.material.uniforms.uLen.value = 1; if (key === this.guided) return;
    this.guided = key; const a = this.guide.geometry.attributes.position as THREE.BufferAttribute, u = this.guide.geometry.attributes.uv as THREE.BufferAttribute; let k = 0;
    for (let i = 0; i < 3; i++) { const p = n[i], q = n[(i + 1) % 3], dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, ox = (-dz / l) * 0.08, oz = (dx / l) * 0.08, sx = (dx / l) * 0.9, sz = (dz / l) * 0.9; for (const [e, f] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) { a.setXYZ(k, (f ? q.x - sx : p.x + sx) + ox * e, (f ? q.y : p.y) + 0.05, (f ? q.z - sz : p.z + sz) + oz * e); u.setXY(k++, e > 0 ? 1 : 0, f * (l - 1.8)); } }
    a.needsUpdate = u.needsUpdate = true;
  }
}
