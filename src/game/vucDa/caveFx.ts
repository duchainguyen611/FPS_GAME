import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import { CAVE, CAVES, type Cave } from '../../world/kheVong/layout';
import { RULES } from './config';

/**
 * Báo quái sắp ra khỏi hang: đất đá rơi từ vòm, bụi than phun ra, những đôi mắt sáng tiến dần từ trong bóng tối, ánh đỏ
 * hắt ra miệng hang. Chỉ dành cho nhóm quái thường và tinh nhuệ (sự kiện `door`); trùm không chui từ hang ra (người dùng
 * 2026-12-26), nên không gọi lớp này lúc trùm ra mắt hay chết.
 * Mọi thứ dựng sẵn từ đầu trận và dùng xoay vòng: không tạo vật thể, không thêm đèn, không biên dịch shader giữa trận
 * (khung đầu vẽ hết một lượt rồi mới ẩn, xem {@link CaveFx.update}).
 */
export const CAVE_FX = {
  /** Số hang báo cùng lúc. */
  slots: 6,
  /** Số hạt bụi, số cục đá rơi mỗi lần báo. */
  dust: 640, rocks: 15,
  /** Màu mắt và ánh hắt: nhóm thường, nhóm có quái tinh anh. */
  eyes: { small: 0xffb43a, big: 0xff3018 }, glow: { small: 0xff5a1e, big: 0xff2410 },
  /** Độ sáng tới đỉnh sau bao nhiêu phần thời gian báo, tắt dần trong bao lâu sau khi quái ra (giây). */
  rise: 0.35, fade: 0.9,
  /** Mắt trong bóng tối tắt dần trong bao lâu khi quái thật đã hiện ra (giây). */
  hand: 0.6,
  /** Bụi chân lúc quái chạy qua miệng hang: tối đa bao nhiêu nhịp mỗi giây cho một con, trong bao nhiêu mét quanh miệng. */
  steps: 9, stepRange: 3.2,
} as const;

// ───────────────────────── Bụi, tàn lửa (máy tính đồ họa tự tính đường bay) ─────────────────────────

const DUST_VS = /* glsl */ `
attribute vec3 aVel, aCol; attribute vec4 aLife, aLook;   // aLife: lúc sinh, tuổi thọ, cản gió, trọng lực; aLook: cỡ đầu, cỡ cuối, độ đậm (âm: phát sáng), hạt giống
uniform float uTime, uScale;
varying vec4 vC; varying float vGlow, vSeed;
void main() {
  float t = uTime - aLife.x, k = t / aLife.y;
  if (t < 0.0 || k >= 1.0) { gl_Position = vec4(0.0, 0.0, -2.0, 1.0); gl_PointSize = 0.0; vC = vec4(0.0); vGlow = 0.0; vSeed = 0.0; return; }
  vec3 p = position + aVel * (1.0 - exp(-aLife.z * t)) / aLife.z + vec3(0.0, -0.5 * aLife.w * t * t, 0.0);
  p.y = max(p.y, 0.04);
  vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  float s = mix(aLook.x, aLook.y, 1.0 - (1.0 - k) * (1.0 - k)); gl_PointSize = clamp(s * uScale / max(0.2, -mv.z), 1.0, 420.0);
  float a = abs(aLook.z) * smoothstep(0.0, 0.1, k) * (1.0 - k) * (1.0 - k * 0.4) * smoothstep(0.5, 2.2, -mv.z);
  vC = vec4(aCol, a); vGlow = step(aLook.z, 0.0); vSeed = aLook.w;
}`;
const DUST_FS = /* glsl */ `
varying vec4 vC; varying float vGlow, vSeed;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = gl_PointCoord - 0.5; float r = length(p) * 2.0; if (r > 1.0) discard;
  float soft = 1.0 - r, puff = smoothstep(0.0, 0.75, soft) * (0.35 + 0.95 * n(p * 5.0 + vSeed * 37.0)) , a = vC.a * mix(puff, pow(soft, 1.6), vGlow);
  // Trộn sẵn: bụi che nền, tàn lửa cộng sáng, cùng một lệnh vẽ
  gl_FragColor = vec4(vC.rgb * (vGlow > 0.5 ? 3.0 : 0.82 + 0.3 * soft - p.y * 0.35), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vGlow));
}`;
/** Trộn màu đã nhân sẵn độ đậm; giữ nguyên kênh trong suốt của ảnh cảnh. */
export const PREMUL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
const _c = new THREE.Color(), _size = new THREE.Vector2();
/** Đổi cỡ hạt từ mét sang điểm ảnh theo máy quay đang vẽ. */
export function pointScale(m: THREE.ShaderMaterial) { return (r: THREE.WebGLRenderer, _s: unknown, cam: THREE.Camera) => { const rt = r.getRenderTarget(), h = rt ? rt.height : r.getDrawingBufferSize(_size).y; m.uniforms.uScale.value = h * 0.5 * (cam as THREE.PerspectiveCamera).projectionMatrix.elements[5]; m.uniformsNeedUpdate = true; }; }

/** Bể hạt bụi: chỉ ghi lúc sinh, đường bay tính trên card đồ họa. */
class Dust {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private a: Record<'position' | 'aVel' | 'aCol' | 'aLife' | 'aLook', THREE.BufferAttribute>;
  private list: THREE.BufferAttribute[];
  private i = 0; private from = 0; private n = 0;
  constructor(private N: number) {
    const g = new THREE.BufferGeometry(), mk = (k: number) => new THREE.BufferAttribute(new Float32Array(N * k), k).setUsage(THREE.DynamicDrawUsage);
    this.a = { position: mk(3), aVel: mk(3), aCol: mk(3), aLife: mk(4), aLook: mk(4) }; this.list = Object.values(this.a);
    for (const [k, v] of Object.entries(this.a)) g.setAttribute(k, v);
    for (let i = 0; i < N; i++) this.a.aLife.setXYZW(i, -99, 1, 1, 0);
    const m = new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: { uTime: { value: 0 }, uScale: { value: 700 } }, ...PREMUL }); m.name = 'vucda-dust';
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.renderOrder = 5; this.points.onBeforeRender = pointScale(m) as THREE.Points['onBeforeRender'];
  }
  /** Sinh một hạt lúc `t`; `op` âm: tàn lửa phát sáng. */
  add(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, hex: number, s0: number, s1: number, life: number, op: number, drag = 2, g = 0) {
    const i = this.i, a = this.a; this.i = (i + 1) % this.N; this.n++;
    _c.setHex(hex); a.position.setXYZ(i, x, y, z); a.aVel.setXYZ(i, vx, vy, vz); a.aCol.setXYZ(i, _c.r, _c.g, _c.b); a.aLife.setXYZW(i, t, life, drag, g); a.aLook.setXYZW(i, s0, s1, op, Math.random());
  }
  /** Đưa các hạt mới sinh lên card (chỉ đoạn vừa ghi; three tự xoá đoạn sau khi chép). */
  flush() {
    if (!this.n) return;
    for (const v of this.list) { const k = v.itemSize; if (this.n >= this.N) v.addUpdateRange(0, this.N * k); else if (this.i >= this.from) v.addUpdateRange(this.from * k, (this.i - this.from) * k); else { v.addUpdateRange(this.from * k, (this.N - this.from) * k); if (this.i) v.addUpdateRange(0, this.i * k); } v.needsUpdate = true; }
    this.from = this.i; this.n = 0;
  }
}

// ───────────────────────── Ánh hắt và mắt trong hang ─────────────────────────

/** Toạ độ riêng của hang: x dọc miệng, +z ra sân, −z vào hang. aKind 0: vệt sáng trên sàn; 1: màn sương đỏ trong lòng hang; 2: quầng quay về máy quay. */
const GLOW_VS = /* glsl */ `
attribute float aKind; attribute vec2 aUv; uniform float uSize;
varying vec2 vUv; varying float vKind, vNear;
void main() {
  vUv = aUv; vKind = aKind; vec4 mv;
  if (aKind > 1.5) { mv = modelViewMatrix * vec4(0.0, 1.7, 0.35, 1.0); mv.xy += (aUv - 0.5) * vec2(7.4, 5.6) * uSize; mv.z += 0.6; } else mv = modelViewMatrix * vec4(position, 1.0);
  vNear = smoothstep(1.0, 5.0, -mv.z); gl_Position = projectionMatrix * mv;
}`;
const GLOW_FS = /* glsl */ `
uniform vec3 uCol; uniform float uK, uTime, uSeed; varying vec2 vUv; varying float vKind, vNear;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = vUv * 2.0 - 1.0; float a, flick = 0.78 + 0.32 * n(vec2(uTime * 5.0, uSeed)), smoke = n(vUv * vec2(3.0, 2.4) + vec2(uSeed, -uTime * 0.7)) * 0.7 + n(vUv * 7.0 - uTime * 0.5) * 0.3;
  if (vKind < 0.5) { float w = mix(0.62, 1.0, vUv.y); a = smoothstep(1.0, 0.15, abs(p.x) / w) * pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.08, vUv.y) * (0.5 + 0.7 * n(vUv * 9.0 + uSeed)) * 0.7; }
  else if (vKind < 1.5) { float r = length(p * vec2(0.92, 0.85) + vec2(0.0, 0.18)); a = smoothstep(1.0, 0.1, r) * (0.1 + 0.9 * smoke * smoke) * 0.2 * (0.45 + 0.9 * smoothstep(0.75, 0.0, vUv.y)); }
  else { float r = length(p); a = pow(max(1.0 - r, 0.0), 2.4) * (0.6 + 0.5 * smoke) * 0.2 * vNear; }
  gl_FragColor = vec4(uCol * 1.6, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a * flick * uK, 0.0);
}`;
/** Sáu đôi mắt: chỗ đứng ngang, độ cao, cỡ (nhóm thường / nhóm có con to). */
const EYES: { lane: [number, number]; h: [number, number]; s: [number, number]; d: number }[] = [
  { lane: [0.15, 0], h: [1.62, 2.72], s: [0.5, 1.15], d: 0 }, { lane: [-0.95, -1.25], h: [0.62, 0.7], s: [0.42, 0.46], d: 0.35 }, { lane: [1.1, 1.3], h: [0.78, 1.55], s: [0.44, 0.52], d: 0.6 },
  { lane: [-0.35, -0.75], h: [1.18, 1.62], s: [0.42, 0.5], d: 1.1 }, { lane: [0.72, 0.8], h: [1.5, 0.66], s: [0.46, 0.42], d: 1.5 }, { lane: [-1.2, 1.0], h: [1.72, 2.15], s: [0.44, 0.6], d: 1.9 },
];
const EYE_VS = /* glsl */ `
attribute vec4 aSmall, aBig; attribute vec2 aUv; attribute float aSeed;   // x dọc miệng, cao, cỡ, tụt lại (m)
uniform float uBig, uTime, uP, uFrom, uTo; varying vec2 vUv; varying float vA, vSeed;
void main() {
  vec4 e = mix(aSmall, aBig, uBig); vUv = aUv * 2.0 - 1.0; vSeed = aSeed;
  float go = clamp(uP * 1.15 - aSeed * 0.22, 0.0, 1.0); go = go * go * (3.0 - 2.0 * go);
  vec3 c = vec3(e.x + sin(uTime * 2.1 + aSeed * 40.0) * 0.07 * (1.0 - go), e.y + abs(sin(uTime * (5.0 + aSeed * 3.0) + aSeed * 9.0)) * 0.07 * go, mix(uFrom, uTo - e.w * 0.55, go));
  float blink = smoothstep(0.0, 0.05, abs(fract(uTime * 0.37 + aSeed * 5.3) - 0.5)); vA = smoothstep(0.02 + aSeed * 0.3, 0.16 + aSeed * 0.3, uP) * (0.15 + 0.85 * blink);
  vec4 mv = modelViewMatrix * vec4(c, 1.0); mv.xy += (aUv - 0.5) * vec2(1.0, 0.62) * e.z * 2.1; mv.z += 0.15; gl_Position = projectionMatrix * mv;
}`;
const EYE_FS = /* glsl */ `
uniform vec3 uCol; uniform float uK; varying vec2 vUv; varying float vA, vSeed;
void main() {
  // Hai mắt xếch: lõi trắng nóng, viền màu, quầng mờ quanh
  vec2 p = vec2(abs(vUv.x) - 0.34, vUv.y * 0.62); p = mat2(0.93, -0.36, 0.36, 0.93) * p;
  float d = length(p * vec2(1.0, 2.1)), core = smoothstep(0.17, 0.09, d), halo = pow(max(1.0 - d / 0.62, 0.0), 3.0) * 0.5; float rim = smoothstep(1.0, 0.7, length(vUv));
  gl_FragColor = vec4(mix(uCol * 5.0, vec3(9.0, 7.6, 5.0), smoothstep(0.1, 0.0, d)) * core + uCol * halo * rim * 2.2, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * vA * uK, 0.0);
}`;

function glowGeometry(): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], K: number[] = [], q = (k: number, a: number[], b: number[], c: number[], d: number[]) => { for (const [v, u, w] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [a, 0, 0], [c, 1, 1], [d, 0, 1]] as [number[], number, number][]) { P.push(...v); U.push(u, w); K.push(k); } };
  const w = CAVE.width / 2, h = CAVE.height;
  q(0, [-w * 1.5, 0.05, -0.6], [w * 1.5, 0.05, -0.6], [w * 1.5, 0.05, 5.2], [-w * 1.5, 0.05, 5.2]);
  for (const z of [-1.2, -2.6, -4.2]) q(1, [-w, 0, z], [w, 0, z], [w, h, z], [-w, h, z]);
  q(2, [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1)); return g;
}
function eyeGeometry(): THREE.BufferGeometry {
  const P: number[] = [], U: number[] = [], A: number[] = [], B: number[] = [], S: number[] = [];
  EYES.forEach((e, i) => { for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { P.push(0, 0, 0); U.push(u, v); A.push(e.lane[0], e.h[0], e.s[0], e.d); B.push(e.lane[1], e.h[1], e.s[1], e.d); S.push(i / EYES.length); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aUv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aSmall', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aBig', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(S, 1)); return g;
}

type Quads = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Slot { root: THREE.Group; glow: Quads; eyes: Quads; from: number; until: number; big: boolean; cave: Cave | null; x: number; z: number; puff: number; fall: number; /** Lúc con quái đầu tiên hiện ra trong hang (0: chưa). */ seen: number }
interface Rock { x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; w: number; s: number; end: number; hit: number }
const COAL_DUST = [0x8d8375, 0x6f675d, 0xa1937f, 0x59534c];

/** Hang gần điểm (x, z) nhất nếu điểm ở trong hang hoặc ngay trước miệng. */
export function caveNear(x: number, z: number): Cave | null {
  let best: Cave | null = null, bd = 5.5;
  for (const c of CAVES) { const out = (x - c.wall) * -c.side, dx = out > 0 ? out : Math.max(0, -out - CAVE.depth), d = Math.hypot(dx, Math.max(0, Math.abs(z - c.z) - CAVE.width / 2)); if (d < bd) { bd = d; best = c; } }
  return best;
}

/** Hiệu ứng báo quái ở miệng hang; gọi `update` mỗi khung. */
export class CaveFx {
  readonly root = new THREE.Group();
  private dust = new Dust(CAVE_FX.dust);
  private slots: Slot[] = [];
  private rocks: Rock[] = [];
  private stones: THREE.InstancedMesh;
  private clock = 0; private next = 0; private moving = 0; private warm = true;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private p = new THREE.Vector3(); private s = new THREE.Vector3();
  private steps = new Map<number, number>();
  constructor() {
    const g = glowGeometry(), y = eyeGeometry(), quiet = <T extends THREE.Object3D>(o: T, order: number) => { o.frustumCulled = false; o.renderOrder = order; o.userData.noBulletHoles = true; return o; };
    for (let i = 0; i < CAVE_FX.slots; i++) {
      const gm = new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uTime: { value: 0 }, uSeed: { value: i * 3.7 }, uSize: { value: 1 } }, ...PREMUL, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const em = new THREE.ShaderMaterial({ vertexShader: EYE_VS, fragmentShader: EYE_FS, uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uTime: { value: 0 }, uP: { value: 0 }, uBig: { value: 0 }, uFrom: { value: -6.4 }, uTo: { value: -4 } }, ...PREMUL, side: THREE.DoubleSide });
      gm.name = 'vucda-cave-glow'; em.name = 'vucda-cave-eyes';
      const s: Slot = { root: new THREE.Group(), glow: quiet(new THREE.Mesh(g, gm), 3), eyes: quiet(new THREE.Mesh(y, em), 6), from: 0, until: -9, big: false, cave: null, x: 0, z: 0, puff: 0, fall: 0, seen: 0 };
      s.root.add(s.glow, s.eyes); s.root.position.y = -300; this.root.add(s.root); this.slots.push(s);
    }
    const n = CAVE_FX.slots * CAVE_FX.rocks, geo = new THREE.IcosahedronGeometry(1, 0), pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { const k = 0.72 + hash(Math.round(pos.getX(i) * 30), Math.round(pos.getY(i) * 30), Math.round(pos.getZ(i) * 30)) * 0.5; pos.setXYZ(i, pos.getX(i) * k * 1.15, pos.getY(i) * k * 0.8, pos.getZ(i) * k); } geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ color: 0x575451, flatShading: true }); mat.name = 'vucda-rubble'; mat.userData.surface = -1;
    this.stones = quiet(new THREE.InstancedMesh(geo, mat, n), 0); this.stones.receiveShadow = true;
    for (let i = 0; i < n; i++) { this.rocks.push({ x: 0, y: -300, z: 0, vx: 0, vy: 0, vz: 0, a: 0, w: 0, s: 0, end: -1, hit: 0 }); this.stones.setMatrixAt(i, this.m.makeTranslation(0, -300, 0)); }
    this.root.add(this.stones, quiet(this.dust.points, 5));
  }
  dispose() { this.stones.dispose(); for (const s of this.slots) { s.glow.material.dispose(); s.eyes.material.dispose(); } this.dust.points.material.dispose(); (this.stones.material as THREE.Material).dispose(); }

  /** Hang ứng với điểm (x, z) sắp có quái ra sau `warn` giây. Điểm không ở hang nào (quái gọi thêm giữa sân): đất phồng lên, bụi phun tại chỗ. */
  alarm(x: number, z: number, warn: number, big: boolean) {
    const c = caveNear(x, z), same = c ? this.slots.find((o) => o.cave === c && this.clock < o.until) : undefined, s = same ?? this.slots.reduce((a, b) => (b.until < a.until ? b : a));
    s.cave = c; s.x = c ? c.wall : x; s.z = c ? c.z : z; s.big = big || (!!same && s.big); if (!same) { s.from = this.clock; s.puff = s.fall = s.seen = 0; } s.until = Math.max(same ? s.until : 0, this.clock + warn);
    s.root.position.set(s.x, 0, s.z); s.root.rotation.y = c ? (c.side < 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
    const u = s.eyes.material.uniforms, v = s.glow.material.uniforms; u.uCol.value.setHex(s.big ? CAVE_FX.eyes.big : CAVE_FX.eyes.small); v.uCol.value.setHex(s.big ? CAVE_FX.glow.big : CAVE_FX.glow.small); v.uSize.value = c ? (s.big ? 1.25 : 1) : 0.55;
    u.uBig.value = s.big ? 1 : 0; u.uFrom.value = -(CAVE.depth - 0.5); { const deep = c ? (x - c.wall) * c.side : 0; u.uTo.value = c ? -(deep > 1 ? Math.min(CAVE.depth - 1.5, deep) : CAVE.from) : 0; }   // dừng ở chỗ con quái sẽ hiện ra
  }
  /** Con quái vừa hiện ra ở (x, z): bụi bung quanh nó. */
  arrive(x: number, z: number, big: boolean) { const c = caveNear(x, z), s = c && this.slots.find((o) => o.cave === c && this.clock < o.until); if (s && !s.seen) s.seen = this.clock; const n = big ? 9 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28; this.dust.add(this.clock, x + Math.cos(a) * 0.3, 0.25, z + Math.sin(a) * 0.3, Math.cos(a) * 1.6, 0.7, Math.sin(a) * 1.6, COAL_DUST[i % 4], 0.4, big ? 2.2 : 1.4, 1.1, 0.4, 2.4); } }
  /** Bụi chân khi quái `id` chạy (vận tốc vx, vz) qua miệng hang. */
  step(id: number, x: number, z: number, vx: number, vz: number, big: boolean) {
    if (this.clock < (this.steps.get(id) ?? 0)) return;
    const c = caveNear(x, z); if (!c || Math.abs(x - c.wall) > CAVE_FX.stepRange) { this.steps.set(id, this.clock + 0.2); return; }
    if (this.steps.size > 90) this.steps.clear(); this.steps.set(id, this.clock + 1 / CAVE_FX.steps);
    for (let i = 0; i < (big ? 3 : 2); i++) this.dust.add(this.clock, x + (Math.random() - 0.5) * 0.7, 0.12, z + (Math.random() - 0.5) * 0.7, vx * 0.18 + (Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 0.6, vz * 0.18 + (Math.random() - 0.5) * 0.9, COAL_DUST[(this.next++) % 4], 0.22, big ? 1.7 : 1.05, 0.9 + Math.random() * 0.4, 0.34, 2.2);
  }

  update(dt: number) {
    const t = this.clock += Math.min(dt, 0.1);
    this.dust.points.material.uniforms.uTime.value = t;
    // Khung đầu: vẽ hết một lượt ở dưới lòng đất cho card biên dịch xong shader, từ khung sau mới ẩn
    if (this.warm) { this.warm = false; return; }
    for (const s of this.slots) {
      const on = t < s.until + CAVE_FX.fade; s.root.visible = on; if (!on) { s.cave = null; continue; }
      const len = Math.max(0.2, s.until - s.from), p = Math.min(1, (t - s.from) / len), gone = Math.max(0, t - s.until), up = Math.min(1, p / CAVE_FX.rise), k = (gone > 0 ? Math.max(0, 1 - gone / CAVE_FX.fade) ** 2 : up * (0.72 + 0.28 * Math.sin(t * 13 + s.x))) * (s.big ? 1.45 : 1.1);
      const u = s.eyes.material.uniforms, v = s.glow.material.uniforms; v.uK.value = k; v.uTime.value = u.uTime.value = t; const dim = s.seen ? Math.max(0, 1 - (t - s.seen) / CAVE_FX.hand) : 1;   // quái thật đã hiện: mắt vẽ nhường chỗ cho mắt của nó
      u.uP.value = Math.min(1, (t - s.from) / Math.max(0.25, len - CAVE.from / RULES.lair.rush)); u.uK.value = Math.max(0, 1 - gone / 0.22) * dim; s.eyes.visible = !!s.cave && gone < 0.22 && dim > 0;
      if (gone > 0) continue;
      this.spew(s, t, p, dt); s.fall += (dt * (s.cave ? CAVE_FX.rocks : 6)) / len; while (s.fall > 1) { s.fall--; this.drop(s); }
    }
    this.roll(t, Math.min(dt, 0.05)); this.dust.flush();
  }
  /** Bụi than: rơi lả tả từ vòm, rồi phun ra cuộn sát đất, lẫn vài tàn đỏ. */
  private spew(s: Slot, t: number, p: number, dt: number) {
    const c = s.cave, ox = c ? -c.side : 0, R = Math.random, d = this.dust;
    for (s.puff += dt * (c ? 44 + 30 * p : 46); s.puff > 1; s.puff--) {
      const hex = COAL_DUST[(this.next++) % 4], r = R();
      if (!c) { const a = r * 6.28; d.add(t, s.x + Math.cos(a) * 0.5, 0.1, s.z + Math.sin(a) * 0.5, Math.cos(a) * 1.4, 1.6 + R() * 1.6, Math.sin(a) * 1.4, hex, 0.3, 1.5, 0.9, 0.42, 1.8, 1.5); continue; }
      const z = c.z + (R() - 0.5) * CAVE.width * 0.9;
      if (r < 0.45) d.add(t, c.wall + ox * (R() * 0.7 - 0.3), CAVE.height - 0.1 + R() * 0.3, z, ox * R() * 0.3, -0.3, 0, hex, 0.16, 1.0, 1.1 + R() * 0.5, 0.6, 1.2, 3.2);
      else if (r < 0.92) d.add(t, c.wall - ox * (0.4 + R() * 1.4), 0.3 + R() * 1.5, z * 0.8 + c.z * 0.2, ox * (2.4 + R() * 3.6), 0.25 + R() * 0.5, (z - c.z) * 0.7, hex, 0.7, 3.1, 1.4 + R() * 0.7, 0.44 - 0.14 * p, 1.4);
      else d.add(t, c.wall - ox * 1.2, 0.4 + R() * 1.4, z, ox * (1.6 + R() * 2.4), 0.9 + R(), (R() - 0.5) * 1.6, s.big ? 0xff4a1a : 0xff8a30, 0.05, 0.03, 0.9, -1, 0.9, -0.3);
    }
  }
  private drop(s: Slot) {
    const r = this.rocks[this.moving++ % this.rocks.length], c = s.cave, R = Math.random;
    if (c) { r.x = c.wall - c.side * (R() * 0.8 - 0.25); r.y = CAVE.height - 0.05 + R() * 0.35; r.z = c.z + (R() - 0.5) * (CAVE.width - 0.3); r.vx = -c.side * (0.3 + R() * 1.3); r.vy = -0.5; r.vz = (R() - 0.5) * 0.7; }
    else { r.x = s.x + (R() - 0.5) * 0.8; r.y = 0.1; r.z = s.z + (R() - 0.5) * 0.8; r.vx = (R() - 0.5) * 3.4; r.vy = 2.6 + R() * 2.4; r.vz = (R() - 0.5) * 3.4; }
    r.s = 0.045 + R() * R() * (s.big ? 0.24 : 0.17); r.a = R() * 6; r.w = 4 + R() * 9; r.end = this.clock + 3.4 + R(); r.hit = 0;
  }
  private roll(t: number, dt: number) {
    let any = false;
    for (let i = 0; i < this.rocks.length; i++) {
      const r = this.rocks[i]; if (r.end < 0) continue; any = true;
      if (t >= r.end) { r.end = -1; this.stones.setMatrixAt(i, this.m.makeTranslation(0, -300, 0)); continue; }
      const low = r.s * 0.55;
      if (r.y > low || r.vy > 0) { r.vy -= 11 * dt; r.y += r.vy * dt; r.x += r.vx * dt; r.z += r.vz * dt; r.a += r.w * dt; if (r.y <= low) { r.y = low; if (r.hit++ < 2 && r.vy < -1) { if (r.s > 0.09) this.dust.add(t, r.x, 0.08, r.z, 0, 0.4, 0, 0x8d8375, 0.15, 0.7, 0.7, 0.35); r.vy *= -0.28; r.vx *= 0.6; r.vz *= 0.6; r.w *= 0.5; } else r.vy = 0; } }
      const sink = Math.max(0, 1 - (r.end - t) / 0.7) * r.s * 1.6;
      this.stones.setMatrixAt(i, this.m.compose(this.p.set(r.x, r.y - sink, r.z), this.q.setFromEuler(this.e.set(r.a, r.a * 0.7, 0)), this.s.setScalar(r.s)));
    }
    if (any) this.stones.instanceMatrix.needsUpdate = true;
    this.stones.visible = any;
  }
}
