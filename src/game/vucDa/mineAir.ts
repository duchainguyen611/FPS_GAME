import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';
import { holes, pieceRect, room, toWorld } from '../../world/kheVong/layout';
import { LIGHTING } from '../graphics';
import { PREMUL, pointScale } from './caveFx';

/**
 * Không khí mỏ: bụi than lơ lửng quanh máy quay, tàn than từ giếng ải cuối (một lệnh vẽ, đường
 * bay do card đồ họa tính theo giờ), và vài luồng nắng xiên qua đỉnh vách (một lệnh vẽ). Mức Thấp không vẽ gì.
 * Chỉ dựng hạt của khe / sân đang đánh: gọi {@link MineAir.enter} khi đổi sân. Mỗi sân có thứ bay và số luồng nắng riêng ({@link FALL}).
 */
/** Thứ bay trong không khí từng sân: số hạt quanh máy quay, vận tốc gió (m/s), màu, cỡ (m), `flat`: phiến mỏng lật qua lật lại (lá, cánh hoa); `fire`: tàn lửa bốc từ khối tên này, bao nhiêu hạt. */
export const FALL: Record<number, { n: number; wind: [number, number, number]; color: number; size: number; flat?: boolean; fire?: [string, number]; /** Số luồng nắng xiên qua đỉnh vách. */ shafts: number }> = {
  1: { n: 60, wind: [0.45, -0.1, 0.2], color: 0x6a5c4c, size: 0.03, shafts: 3 },        // bụi đường đất
  2: { n: 130, wind: [1.1, -0.06, 0.4], color: 0x8a7a6a, size: 0.036, shafts: 0 },      // bụi quặng bay ngang
  3: { n: 220, wind: [0.2, -5.2, 0.1], color: 0xa9bcc0, size: 0.022, shafts: 2 },       // mưa bụi, nước rỏ
  5: { n: 50, wind: [0.2, 0.2, 0.1], color: 0xd8b070, size: 0.026, shafts: 6 },         // bụi vàng trên giếng
  6: { n: 130, wind: [0.3, -0.28, 0.12], color: 0xa3b8a6, size: 0.035, shafts: 3 },              // tro lạnh
  7: { n: 90, wind: [0.7, -0.12, 0.25], color: 0x4a4440, size: 0.04, fire: ['block', 60], shafts: 2 },   // than bay, tàn lò
  8: { n: 80, wind: [0.75, -0.7, 0.3], color: 0xa85a3c, size: 0.1, flat: true, shafts: 8 },       // lá trúc
  9: { n: 80, wind: [0.4, -0.38, 0.22], color: 0xb99fdc, size: 0.07, flat: true, shafts: 0 },     // cánh hoa tím
  10: { n: 60, wind: [0.5, 0.25, 0.2], color: 0x5a4a3e, size: 0.035, fire: ['obelisk', 80], shafts: 0 },  // khói sém, tàn lửa
  11: { n: 330, wind: [1.7, -1.7, 0.7], color: 0xe6eef4, size: 0.034, shafts: 0 },                 // tuyết xiên
  12: { n: 150, wind: [2.6, -0.12, 1.0], color: 0x9a948c, size: 0.045, shafts: 0 },                // bụi giông khô
  13: { n: 60, wind: [0.2, -0.05, 0.1], color: 0xe8c88a, size: 0.026, shafts: 7 },     // bụi vàng trong nắng
};
export const AIR = {
  /** Số hạt bụi quanh máy quay và nửa cạnh khối bụi (m). */
  motes: 230, box: [13, 5, 13],
  /** Số tàn than ở giếng sân 5. */
  embers: 90,
  /** Độ đậm của bụi, hơi nước, luồng nắng. */
  mote: 0.5, vapour: 0.13, shaft: 0.055,
} as const;

const VS = /* glsl */ `
attribute vec4 aSeed; attribute float aKind;   // 0 bụi, 1 hơi nước, 2 tàn than, 3 thứ rơi riêng của sân
uniform float uTime, uScale; uniform vec3 uBox, uWind, uFall; uniform vec2 uGrain; uniform float uFade; varying float vA, vKind, vSeed; varying vec3 vCol;
void main() {
  vec3 p; float s; vKind = aKind; vSeed = aSeed.w;
  if (aKind < 0.5) {
    vec3 drift = vec3(0.16, -0.035, 0.09) * uTime * (0.5 + aSeed.w) + vec3(sin(uTime * 0.6 + aSeed.x * 40.0), sin(uTime * 0.43 + aSeed.y * 40.0), cos(uTime * 0.5 + aSeed.z * 40.0)) * 0.22;
    vec3 b = uBox * 2.0, q = aSeed.xyz * b + drift; p = cameraPosition + mod(q - cameraPosition, b) - uBox;   // khối bụi đi theo máy quay, hạt đứng yên trong thế giới
    vec3 e = abs(p - cameraPosition) / uBox; s = 0.013 + aSeed.w * 0.02; vA = (1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)))) * ${AIR.mote.toFixed(2)} * (0.4 + 0.6 * sin(uTime * 1.7 + aSeed.x * 90.0)); vCol = vec3(1.0, 0.86, 0.68);
  } else if (aKind < 1.5) {
    float k = fract(uTime * (0.05 + aSeed.w * 0.035) + aSeed.x); p = position + vec3(sin(uTime * 0.3 + aSeed.y * 20.0) * 0.8 * k + k * 1.1, k * (6.0 + aSeed.z * 4.0), cos(uTime * 0.23 + aSeed.z * 20.0) * 0.8 * k);
    s = 1.0 + 3.2 * k; vA = smoothstep(0.0, 0.18, k) * (1.0 - k) * ${AIR.vapour.toFixed(3)} * 1.8; vCol = vec3(0.80, 0.81, 0.80);
  } else if (aKind > 2.5) {
    vec3 b = uBox * 2.0, q = aSeed.xyz * b + uWind * uTime * (0.7 + 0.6 * aSeed.w) + vec3(sin(uTime * 0.9 + aSeed.x * 40.0), 0.0, cos(uTime * 0.7 + aSeed.z * 40.0)) * 0.3; p = cameraPosition + mod(q - cameraPosition, b) - uBox;
    vec3 e = abs(p - cameraPosition) / uBox; s = uGrain.x * (0.6 + 0.9 * aSeed.w); vA = (1.0 - smoothstep(0.75, 1.0, max(e.x, max(e.y, e.z)))) * 0.85 * smoothstep(0.0, 0.3, p.y); vCol = uFall * (0.7 + 0.6 * aSeed.y);
  } else {
    float k = fract(uTime * (0.07 + aSeed.w * 0.07) + aSeed.x); p = position + vec3(sin(uTime * 0.9 + aSeed.y * 30.0) * 1.3 * k, k * (14.0 + aSeed.z * 8.0), cos(uTime * 0.7 + aSeed.z * 30.0) * 1.3 * k);
    s = 0.05 + 0.05 * aSeed.w; vA = smoothstep(0.0, 0.06, k) * (1.0 - k) * (0.6 + 0.4 * sin(uTime * 9.0 + aSeed.y * 60.0)); vCol = mix(vec3(4.2, 1.5, 0.32), vec3(2.4, 0.45, 0.08), k);
  }
  vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(s * uScale / max(0.3, -mv.z), 1.0, 300.0);
  vA *= aKind < 0.5 || aKind > 2.5 ? smoothstep(0.6, 1.8, -mv.z) : aKind < 1.5 ? smoothstep(2.0, 7.0, -mv.z) : 1.0;
  if (aKind > 0.5) vA *= uFade;   // đang sang sân kế: thứ bay của sân cũ mờ dần, bụi quanh người thì giữ
}`;
const FS = /* glsl */ `
uniform float uTime; uniform vec2 uGrain;
varying float vA, vKind, vSeed; varying vec3 vCol;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 p = gl_PointCoord - 0.5; if (vKind > 2.5 && uGrain.y > 0.5) { float w = vSeed * 40.0 + uTime * (1.2 + vSeed * 2.0), c = cos(w), s = sin(w); p = mat2(c, -s, s, c) * p; p.y /= 0.18 + 0.34 * abs(sin(uTime * (1.7 + vSeed) + vSeed * 90.0)); }
  float r = 1.0 - length(p) * 2.0; if (r <= 0.0 || vA <= 0.002) discard;
  float a = vA * (vKind > 0.5 && vKind < 1.5 ? smoothstep(0.0, 0.9, r) * (0.3 + 0.9 * n(p * 4.0 + vSeed * 50.0)) : vKind > 2.5 ? smoothstep(0.0, uGrain.y > 0.5 ? 0.12 : 0.6, r) : r);
  gl_FragColor = vec4(vCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, vKind > 1.5 && vKind < 2.5 ? 0.0 : a * (vKind < 0.5 ? 0.35 : 1.0));
}`;

/** Luồng nắng: dải mỏng nằm dọc hướng nắng, luôn quay mặt rộng về máy quay. */
const SHAFT_VS = /* glsl */ `
attribute vec4 aShaft; attribute vec2 aUv; uniform vec3 uSun; varying vec2 vUv; varying float vA, vSeed;   // aShaft: nửa rộng, dài, hạt giống
void main() {
  vUv = aUv; vSeed = aShaft.z; vec3 c = position + uSun * aShaft.y * aUv.y, v = normalize(cameraPosition - c), side = cross(uSun, v); float l = length(side);
  c += side / max(l, 0.05) * (aUv.x - 0.5) * 2.0 * aShaft.x; vec4 mv = viewMatrix * vec4(c, 1.0); gl_Position = projectionMatrix * mv; vA = smoothstep(0.12, 0.5, l) * smoothstep(3.0, 11.0, -mv.z);
}`;
const SHAFT_FS = /* glsl */ `
uniform float uTime, uFade; uniform vec3 uCol; varying vec2 vUv; varying float vA, vSeed;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float x = abs(vUv.x * 2.0 - 1.0), a = pow(max(1.0 - x, 0.0), 1.6) * smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
  a *= 0.45 + 0.75 * n(vec2(vUv.x * 5.0 + vSeed * 9.0, vSeed)) * (0.6 + 0.7 * n(vUv * vec2(4.0, 6.0) + vec2(uTime * 0.05, vSeed - uTime * 0.09)));
  gl_FragColor = vec4(uCol, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a * vA * uFade * ${AIR.shaft.toFixed(3)}, 0.0);
}`;

/** Dựng lớp không khí; `update` mỗi khung chỉ đổi giờ. */
export class MineAir {
  readonly root = new THREE.Group();
  private mats: THREE.ShaderMaterial[] = [];
  private t = 0;
  private points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private shafts: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private at = '';
  constructor() {
    const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uTime: { value: 0 }, uScale: { value: 700 }, uBox: { value: new THREE.Vector3(...AIR.box) }, uWind: { value: new THREE.Vector3() }, uFall: { value: new THREE.Color() }, uGrain: { value: new THREE.Vector2() }, uFade: { value: 1 } }, ...PREMUL }); m.name = 'vucda-air';
    const points = this.points = new THREE.Points(new THREE.BufferGeometry(), m), scale = pointScale(m); this.keep(points, (r, s, c) => scale(r, s, c)); points.renderOrder = 7;
    const sm = new THREE.ShaderMaterial({ vertexShader: SHAFT_VS, fragmentShader: SHAFT_FS, uniforms: { uTime: { value: 0 }, uFade: { value: 1 }, uSun: { value: new THREE.Vector3(...LIGHTING.sunPosition).normalize() }, uCol: { value: new THREE.Color(0xffdcae).multiplyScalar(2) } }, ...PREMUL, side: THREE.DoubleSide }); sm.name = 'vucda-shaft';
    const shafts = this.shafts = new THREE.Mesh(new THREE.BufferGeometry(), sm); this.keep(shafts); shafts.renderOrder = 8;
    this.enter(1);
  }
  /** Thứ bay và luồng nắng của sân `stage` với độ rõ `fade` 0…1. */
  show(stage: number, fade: number) { this.enter(stage); for (const m of this.mats) m.uniforms.uFade.value = fade; }
  /** Chuyển sang không khí của sân `stage`: chỉ thay vài trăm đỉnh, không tạo vật liệu. */
  enter(stage: number) {
    const fall = FALL[stage], key = String(stage); if (key === this.at) return; this.at = key;
    const P: number[] = [], S: number[] = [], K: number[] = [], add = (k: number, x: number, y: number, z: number, i: number) => { P.push(x, y, z); S.push(hash(i, 1, k), hash(i, 2, k), hash(i, 3, k), hash(i, 4, k)); K.push(k); };
    for (let i = 0; i < AIR.motes; i++) add(0, 0, 0, 0, i);
    {
      for (let i = 0; i < fall.n; i++) add(3, 0, 0, 0, i);
      const from = fall.fire ? room(stage).pieces.filter((p) => p.name === fall.fire![0]).map((p) => ({ ...pieceRect(stage, p), y: p.top + 0.5 })) : []; for (let i = 0; i < (from.length ? fall.fire![1] : 0); i++) { const q = from[i % from.length], u = 0.35 + hash(i, 7) * 0.3, v = 0.35 + hash(i, 8) * 0.3; add(2, q.minX + (q.maxX - q.minX) * u, q.y, q.minZ + (q.maxZ - q.minZ) * v, i); }
      const u = this.points.material.uniforms; u.uWind.value.set(...fall.wind); u.uFall.value.setHex(fall.color); u.uGrain.value.set(fall.size, fall.flat ? 1 : 0);
    }
    const [well] = holes();
    if (stage === 5) for (let i = 0; i < AIR.embers; i++) add(2, well.minX + 1 + hash(i, 7) * (well.maxX - well.minX - 2), -6.6, well.minZ + 1 + hash(i, 8) * (well.maxZ - well.minZ - 2), i);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));
    this.points.geometry.dispose(); this.points.geometry = g;
    // Luồng nắng: vài dải mỗi sân, chân ở phía vách khuất nắng
    const V: number[] = [], A: number[] = [], U: number[] = [];
    const r = room(stage), n = fall.shafts; for (let i = 0; i < n; i++) {
      const p = toWorld(r.id, r.width * (0.3 + hash(i, r.id, 1) * 0.6), room(r.id).depth * ((i + 0.3 + hash(i, r.id, 2) * 0.4) / n)), w = 1.1 + hash(i, r.id, 3) * 1.7, l = 26 + hash(i, r.id, 4) * 8;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { V.push(p.x, 0, p.z); A.push(w, l, hash(i, r.id, 5) * 10, 0); U.push(u, v); }
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); sg.setAttribute('aShaft', new THREE.Float32BufferAttribute(A, 4)); sg.setAttribute('aUv', new THREE.Float32BufferAttribute(U, 2));
    this.shafts.geometry.dispose(); this.shafts.geometry = sg;
  }
  /** Mức Thấp (không bóng đổ): không vẽ đỉnh nào, nhưng vật liệu vẫn được biên dịch sẵn nên đổi mức giữa trận không khựng. */
  private keep(o: THREE.Points | THREE.Mesh, also?: (r: THREE.WebGLRenderer, s: unknown, c: THREE.Camera) => void) {
    o.frustumCulled = false; o.userData.noBulletHoles = true; this.mats.push(o.material as THREE.ShaderMaterial); this.root.add(o);
    o.onBeforeRender = ((r: THREE.WebGLRenderer, s: unknown, c: THREE.Camera) => { o.geometry.setDrawRange(0, r.shadowMap.enabled ? o.geometry.attributes.position.count : 0); also?.(r, s, c); }) as THREE.Object3D['onBeforeRender'];
  }
  dispose() { this.points.geometry.dispose(); this.shafts.geometry.dispose(); for (const m of this.mats) m.dispose(); }
  update(dt: number) { this.t += Math.min(dt, 0.1); for (const m of this.mats) m.uniforms.uTime.value = this.t; }
}
