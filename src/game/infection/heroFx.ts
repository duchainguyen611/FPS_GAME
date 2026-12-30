/**
 * Hiệu ứng chiêu của Lưỡi Kiếm và Lôi Kích trong Đại Dịch (người dùng 2026-12-29: "ngầu và đẹp như Hộ Vệ"), một bộ hình trong cảnh dùng cho cả hai góc nhìn.
 * Lưỡi Kiếm: E mỗi nhát phóng một lưỡi sóng kiếm, nhát cuối hai lưỡi chữ X; Q để lại chuỗi bóng mờ và ống gió dọc hướng lướt.
 * Lôi Kích: chuột phải nứt đất; E gọi sét đánh xuống trước mặt rồi nứt đất; Q dựng tấm chắn sét cong phía trước, gạt trúng thì nổ loé.
 * Sóng kiếm và chỗ sét đánh nằm trong tầm của đòn: vệt tới đâu trúng tới đó. Chỉ là hình, luật nằm ở HEROES.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { raycastWorld, type AABB } from '../../world/collision';
import { HEROES, HERO_LOOK, type HeroId } from './config';
import { BONES, creatureGeometry, type FormId } from './creature';
import { COMBO, isDual } from './grip';
import type { InfectionMode } from './mode';
import { disc, flare, glowMat, rnd, shock, Strip } from './morph';
import { strokesOf } from './slashFx';

/** Chân cách mặt đất quá chừng này (m) là đang trên không: tay, vũ khí không chạm đất nên không nứt đất (người dùng 2026-12-29). */
export const SLAM_LOW = 0.5;
export type HeroMove = 'heavy' | 'e' | 'q';
/** Lưới thân đang vẽ của một người (để chép dáng làm bóng mờ); không có thì thôi. */
export type SkinOf = (c: Character) => THREE.SkinnedMesh | null;

/** Số đo của hiệu ứng (m, giây). */
export const HERO_FX = {
  wave: { pool: 10, from: 0.75, fly: 0.17, fade: 0.2, high: 1.18 },
  ghost: { pool: 12, every: 0.042, life: 0.42, echo: 0.3 },
  gust: { pool: 3, fade: 0.24 },
  /** Chỗ sét và rìu nện xuống cách người bao xa, bán kính vết nứt (cộng lại vừa tới chân người đứng cuối tầm); sét cao tối đa. */
  strike: { pool: 4, e: 0.98, heavy: 0.98, crack: { e: 0.66, heavy: 0.62 }, sky: 9, life: 1.25, flash: 0.36 },
  ward: { pool: 3, open: 0.09, close: 0.16, burst: 0.4, half: 1.08, low: 0.12, high: 2.22, radius: 0.98 },
} as const;

const TAU = Math.PI * 2, BLADE = new THREE.Color(HERO_LOOK.blade.glow), THUNDER = new THREE.Color(HERO_LOOK.thunder.glow), WHITE = new THREE.Color(1, 1, 1);
const _v = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export const FLASHY = { transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;   // cộng sáng nhưng vẫn giữ màu trên nền trời
export const NOISE = `float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float zig(float x, float s) { return mix(rnd(vec2(floor(x), s)), rnd(vec2(floor(x) + 1.0, s)), fract(x)); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1.0, 0.0)), f.x), mix(rnd(i + vec2(0.0, 1.0)), rnd(i + vec2(1.0, 1.0)), f.x), f.y); }`;
export const END = `#include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/** Độ sáng từng đỉnh → màu: tối thì ngả màu của Hero, sáng thì trắng nóng. */
export function tint(s: Strip, hue: THREE.Color) {
  const g = s.build(), a = g.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < a.count; i++) { const k = a.getX(i); _c.copy(hue).lerp(WHITE, smooth((k - 0.7) / 1.1)).multiplyScalar(k); a.setXYZ(i, _c.r, _c.g, _c.b); }
  return g;
}

/** Đường gãy khúc: lõi nóng ở giữa, quầng tắt dần ra hai bên. `flat`: nằm trên mặt đất (x, z) thay vì đứng (x, y). */
function jag(s: Strip, p: number[][], wide: (t: number) => number, core: (t: number) => number, glow: number, flat = false) {
  const n = p.length - 1, off = p.map((_, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
  const at = (i: number, r: number) => { const x = p[i][0] + off[i][0] * r, y = p[i][1] + off[i][1] * r; return flat ? [x, 0, y] : [x, y, 0]; };
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, w0 = wide(t0), w1 = wide(t1), c0 = core(t0), c1 = core(t1);
    s.quad(at(i, -w0), at(i + 1, -w1), at(i + 1, w1), at(i, w0), c0, c1, c1, c0);
    if (glow) for (const d of [-1, 1]) s.quad(at(i, d * w0), at(i + 1, d * w1), at(i + 1, d * w1 * glow), at(i, d * w0 * glow), c0 * 0.3, c1 * 0.3, 0, 0);
  }
}
/** Một tia sét cao `high` mét đánh xuống gốc toạ độ, có nhánh. */
export function bolt(seed: number, high: number, hue = THUNDER) {
  const s = new Strip(), big = high > 2, n = big ? 26 : 9, p: number[][] = [], thick = big ? 1 : 0.5;
  for (let i = 0; i <= n; i++) { const t = i / n; p.push([(1 - t) * (rnd(seed, 1) - 0.5) * (big ? 1.7 : 0.7) + (i && i < n ? (rnd(i, seed) - 0.5) * (big ? 0.42 : 0.2) + (rnd(i >> 2, seed + 3) - 0.5) * (big ? 0.5 : 0.1) : 0), (1 - t) * high]); }
  jag(s, p, (t) => (0.013 + 0.014 * t) * thick, (t) => 1.3 + 0.9 * t, big ? 12 : 9);
  for (let b = 0; b < (big ? 9 : 3); b++) {
    const i = 1 + Math.floor(rnd(b, seed + 5) * (n - 3)), d = rnd(b, seed + 7) < 0.5 ? -1 : 1, q = [p[i]], m = 4 + Math.floor(rnd(b, seed + 9) * 3);
    for (let j = 1; j <= m; j++) q.push([q[j - 1][0] + d * thick * (0.04 + 0.2 * rnd(j + b * 9, seed + 11)), Math.max(0, q[j - 1][1] - thick * (0.08 + 0.22 * rnd(j + b * 9, seed + 13)))]);
    jag(s, q, (t) => 0.01 * thick * (1 - 0.8 * t), (t) => 1.15 * (1 - 0.85 * t), 9);
  }
  return tint(s, hue);
}
/** Vết nứt toả ra trên mặt đất, bán kính 1. `dark`: nét đậm hơn, làm rãnh tối nằm dưới nét sáng. */
export function crack(dark: boolean, hue = THUNDER) {
  const s = new Strip(), rays = 10;
  for (let r = 0; r < rays; r++) {
    const a = ((r + 0.6 * (rnd(r, 3) - 0.5)) / rays) * TAU, len = 0.58 + 0.42 * rnd(r, 5), p = [[0, 0]], n = 7;
    for (let i = 1; i <= n; i++) { const t = (i / n) * len, d = a + (rnd(i + r * 11, 7) - 0.5) * (0.75 / (0.6 + i * 0.35)); p.push([Math.sin(d) * t, Math.cos(d) * t]); }
    const wide = (t: number) => (0.034 * (1 - t) ** 0.8 + 0.002) * (dark ? 2.1 : 1), core = (t: number) => (dark ? 1 : 1.9 * (1 - t) + 0.25);
    jag(s, p, wide, core, dark ? 0 : 6, true);
    for (const [i, side] of [[2, 1], [4, -1]]) {
      const q = [p[i]], d = a + side * (0.65 + 0.4 * rnd(r, i));
      for (let j = 1; j <= 4; j++) { const e = d + (rnd(j + r * 7, 9 + i) - 0.5) * 0.8; q.push([q[j - 1][0] + Math.sin(e) * 0.095, q[j - 1][1] + Math.cos(e) * 0.095]); }
      jag(s, q, (t) => wide(t) * 0.55, (t) => core(t) * 0.8 * (dark ? 1.25 : 1 - 0.6 * t), dark ? 0 : 6, true);
    }
  }
  return dark ? s.build() : tint(s, hue);
}
/** Lưỡi sóng kiếm: tấm lưỡi liềm nằm trong mặt chém và một dải mỏng dựng vuông góc theo mép trước, nên nhìn từ sau, từ trước hay từ bên đều thấy. Đầu mũi ở gốc, lao về −Z. */
export function crescent() {
  const pos: number[] = [], uv: number[] = [], sheet: number[] = [], idx: number[] = [], n = 36, half = 1.18, R = 0.92;
  for (const kind of [0, 1]) for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1, a = u * half, thin = Math.cos((u * Math.PI) / 2) ** 0.75, x = Math.sin(a) * R, z = R - Math.cos(a) * R;
    for (const v of [0, 1]) {
      if (kind) pos.push(x * 1.004, (v - 0.5) * 0.23 * thin, z - 0.004); else pos.push(x * (1 - 0.3 * v * thin), 0, z + 0.42 * v * thin);
      uv.push(u, v); sheet.push(kind);
    }
    if (i < n) { const b = pos.length / 3 - 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('sheet', new THREE.Float32BufferAttribute(sheet, 1));
  g.setIndex(idx);
  return g;
}
export const WAVE_VERT = `attribute float sheet; varying vec2 vUv; varying float vSheet;
void main() { vUv = uv; vSheet = sheet; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export const WAVE_FRAG = `uniform float time, fade, seed, gain; uniform vec3 hex, core; varying vec2 vUv; varying float vSheet;
${NOISE}
void main() {
  float x = mix(vUv.y, abs(vUv.y * 2.0 - 1.0), vSheet), ends = 1.0 - pow(abs(vUv.x), 3.0);
  float fiber = noise(vec2(vUv.x * 9.0 + seed, x * 2.2 - time * 9.0)) * 0.6 + noise(vec2(vUv.x * 31.0 - seed, x * 1.4 - time * 14.0)) * 0.4;
  float edge = exp(-x * 13.0), wisp = (1.0 - x) * (1.0 - x) * smoothstep(0.28, 0.85, fiber);
  float a = (edge * 1.5 + wisp * 0.75 + 0.1 * (1.0 - x)) * ends * smoothstep(0.0, 0.03, 1.0 - x);
  a *= smoothstep(fade * 1.4 - 0.4, fade * 1.4, fiber * 0.6 + 0.4 * (1.0 - x)) * (1.0 - fade * fade) * gain;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, clamp(edge * 1.15, 0.0, 1.0)) * a * 1.25, min(1.0, a) * 0.55);
  ${END}
}`;
/** Ống gió: vệt mảnh chạy dọc thân ống, mỗi vệt dài ngắn, nhanh chậm khác nhau. */
export const GUST_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export const GUST_FRAG = `uniform float time, fade, gain, lanes; uniform vec3 hex, core; varying vec2 vUv;
${NOISE}
void main() {
  float x = vUv.x * lanes, id = floor(x), r = rnd(vec2(id, 3.0)), len = 0.22 + 0.5 * rnd(vec2(id, 5.0));
  float s = fract(vUv.y * 0.8 + time * (2.6 + 2.2 * r) + r * 7.0), body = smoothstep(0.0, 0.05, s) * (1.0 - smoothstep(len * 0.3, len, s));
  float wide = 0.05 + 0.13 * rnd(vec2(id, 8.0)), line = 1.0 - smoothstep(wide * 0.3, wide, abs(fract(x) - 0.5));
  float a = line * body * step(0.3, rnd(vec2(id, 11.0))) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(0.0, 0.3, 1.0 - vUv.y) * (1.0 - fade) * gain;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, 0.3 + 0.5 * line * (1.0 - s)) * a, a * 0.4);
  ${END}
}`;
/** Tấm chắn sét: tia điện toả từ chỗ hai rìu bắt chéo ra viền. Nhìn từ trong ra thì giữa để trống cho dễ thấy địch. */
const WARD_VERT = `varying vec2 vUv; varying vec3 vV; void main() { vUv = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = p.xyz; gl_Position = projectionMatrix * p; }`;
const WARD_FRAG = `uniform float time, grow, fade, inside, gain, hit; uniform vec3 hex, core; varying vec2 vUv; varying vec3 vV;
${NOISE}
void main() {
  vec2 p = vUv - vec2(0.0, 0.16), s = abs(vUv - vec2(0.0, 0.1)) / vec2(1.0, vUv.y > 0.1 ? 0.9 : 1.1);
  float e = vUv.y > 0.1 ? 2.6 : 1.45, q = pow(pow(s.x, e) + pow(s.y, e), 1.0 / e), r = length(p);   // dáng cái khiên: trên bầu, dưới nhọn dần
  if (q > 1.0 || r > grow * 1.7) discard;
  float rim = smoothstep(0.8, 0.985, q) * (1.0 - smoothstep(0.985, 1.0, q)), rim2 = 1.0 - smoothstep(0.0, 0.012, abs(q - 0.86));
  float tick = floor(time * 16.0), ang = atan(p.y, p.x) / 6.2832 + 0.5, sum = 0.0;
  for (int i = 0; i < 9; i++) {
    float f = float(i), at = (f + 0.5 * rnd(vec2(f, tick))) / 9.0 + 0.1 * (zig(r * 7.0, tick + f * 5.0) - 0.5) * smoothstep(0.05, 0.4, r), d = abs(fract(ang - at + 0.5) - 0.5) * 6.2832 * max(r, 0.05);
    sum += pow(0.011 / (d + 0.011), 1.3) * step(0.22, rnd(vec2(f + 3.0, tick)));
  }
  float haze = noise(vec2(ang * 24.0, r * 5.0 - time * 3.0)), ring = exp(-pow((r - hit * 1.8) * 6.0, 2.0)) * (1.0 - hit);
  float body = (0.05 + 0.13 * haze * smoothstep(0.1, 1.0, q)) * (1.0 - 0.75 * inside), a = min(1.5, sum) * 0.9 + rim * 1.5 + rim2 * 0.7 + body + ring * 1.6 + (1.0 - hit) * 0.5 * (1.0 - smoothstep(0.0, 0.7, r));
  a += (1.0 - smoothstep(0.0, 0.16, grow * 1.7 - r)) * 0.8 * step(grow, 0.999);
  float side = smoothstep(0.965, 0.72, -normalize(vV).z);
  a *= mix(1.0, 0.1 + 0.75 * side, inside) * (1.0 - fade) * step(fade * 0.9, haze * 0.6 + 0.45) * gain;
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, clamp(sum * 0.8 + rim * 0.5 + ring + 0.4 * (1.0 - hit), 0.0, 1.0)) * a * 1.2, min(1.0, a) * 0.45);
  ${END}
}`;
/** Bóng mờ: chỉ viền thân sáng lên, lòng trong suốt. */
function ghostMat() {
  const m = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRim;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvRim = 1.0 - abs(dot(normalize(transformedNormal), normalize(mvPosition.xyz)));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRim;')
      .replace('#include <opaque_fragment>', 'outgoingLight *= 0.1 + 1.5 * vRim * vRim;\n#include <opaque_fragment>');
  };
  return m;
}

type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
type Fx = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Wave { mesh: Fx; at: number; o: THREE.Vector3; dir: THREE.Vector3; far: number }
interface Ghost { mesh: THREE.SkinnedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; life: number; foot: THREE.Vector3; grow: number; hue: THREE.Color; power: number }
/** Kho bóng mờ đúng dáng người vừa để lại (Lưỡi Kiếm, và quái ở beastFx.ts). */
export class Ghosts {
  private list: Ghost[] = [];
  constructor(parent: THREE.Object3D, pool: number) {
    for (let i = 0; i < pool; i++) {
      const sk = new THREE.Skeleton(BONES.map(() => new THREE.Bone())), mesh = new THREE.SkinnedMesh(creatureGeometry('blade', 'far'), ghostMat());
      mesh.visible = mesh.frustumCulled = mesh.castShadow = mesh.receiveShadow = false; mesh.renderOrder = 3; mesh.userData.noBulletHoles = true;
      sk.computeBoneTexture(); sk.update = () => {};   // dáng chép một lần lúc để lại bóng, không theo xương nào
      mesh.bindMode = THREE.DetachedBindMode; mesh.bind(sk, new THREE.Matrix4()); mesh.matrixAutoUpdate = false;
      parent.add(mesh); this.list.push({ mesh, at: -9, life: 1, foot: new THREE.Vector3(), grow: 0, hue: BLADE, power: 0.62 });
    }
  }
  /** Để lại một bóng đúng dáng `src` đang đứng; `grow`: phình ra bao nhiêu phần khi tan. */
  leave(src: THREE.SkinnedMesh | null, form: FormId, hue: THREE.Color, foot: THREE.Vector3, now: number, life: number, grow = 0, power = grow ? 0.34 : 0.62) {
    if (!src) return;
    const g = this.list.reduce((a, b) => (a.at <= b.at ? a : b)), sk = g.mesh.skeleton;
    src.skeleton.update();
    sk.boneMatrices!.set(src.skeleton.boneMatrices!.subarray(0, BONES.length * 16));
    sk.boneTexture!.needsUpdate = true;
    g.mesh.geometry = creatureGeometry(form, 'far');
    Object.assign(g, { at: now, life, grow, hue, power }); g.foot.copy(foot);
  }
  update(time: number) {
    for (const g of this.list) {
      const k = (time - g.at) / g.life, { mesh, foot } = g;
      mesh.visible = k >= 0 && k < 1;
      if (!mesh.visible) continue;
      const s = 1 + g.grow * (1 - (1 - k) ** 2);
      mesh.matrix.makeTranslation(foot.x, foot.y + 0.9, foot.z).multiply(_m.makeScale(s, 1 + (s - 1) * 0.45, s)).multiply(_m.makeTranslation(-foot.x, -foot.y - 0.9, -foot.z));
      mesh.matrixWorldNeedsUpdate = true;
      mesh.material.color.copy(g.hue).lerp(WHITE, 0.12 * (1 - k)).multiplyScalar(g.power * (1 - k) ** 1.4);
    }
  }
  clear() { for (const g of this.list) { g.at = -9; g.mesh.visible = false; } }
  get active() { return this.list.filter((g) => g.mesh.visible).length; }
  dispose() { for (const g of this.list) g.mesh.skeleton.dispose(); }
}
interface Gust { tube: Fx; ring: Glow; c: Character | null; at: number; p: THREE.Vector3; dir: THREE.Vector3; next: number }
interface Strike { root: THREE.Group; dark: Glow; glow: Glow; ring: Glow; mark: Glow; flash: Glow; bolts: Glow[]; bits: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; /** Người đang vung; đã nện xuống thì null, hình đứng yên tại chỗ. */ c: Character | null; at: number; /** Có sét đánh từ trời xuống. */ big: boolean; /** Vung trên không: không nứt đất. */ air: boolean; /** Chính mình đánh: sét ngay trước mắt nên mảnh và dịu hơn, không che đối thủ. */ mine: boolean; r: number; sky: number }
interface Ward { mesh: Fx; c: Character | null; at: number; off: number; hitAt: number }
/** Một nhát chờ tới giờ; người đó chết hoặc đổi vai trước giờ thì bỏ. */
interface Due { c: Character; hero: HeroId; at: number; go: (now: number) => void }

const BITS = 26;

/** Kho hiệu ứng dùng lại: mọi lưới nằm sẵn trong cảnh từ đầu để shader được nạp trước, hết chỗ thì lấy cái cũ nhất. */
export class HeroFx {
  private waves: Wave[] = [];
  private ghosts: Ghosts;
  private gusts: Gust[] = [];
  private strikes: Strike[] = [];
  private wards: Ward[] = [];
  private due: Due[] = [];
  /** Tia từ trời xuống và tia thấp nhảy trên mặt đất, mỗi loại vài dáng đổi nhau cho ra nhịp chớp. */
  private bolts = { sky: [1, 2, 3, 4].map((i) => bolt(i * 17, HERO_FX.strike.sky)), low: [5, 6, 7].map((i) => bolt(i * 13, 1)) };
  private eye: Character | null = null;
  private calm = false;
  /** Game gán: lưới thân đang vẽ của từng người. */
  skinOf: SkinOf = () => null;
  /** Game gán: hai rìu vừa nện đất (tiếng, rung máy quay); `sky`: đòn E có sét. */
  onSlam: (c: Character, sky: boolean) => void = () => {};

  constructor(parent: THREE.Object3D, private boxes: AABB[]) {
    const add = <T extends THREE.Mesh>(o: T, order = 5): T => { o.visible = false; o.frustumCulled = false; o.renderOrder = order; o.castShadow = o.receiveShadow = false; o.userData.noBulletHoles = true; return o; };
    const shader = (vertexShader: string, fragmentShader: string, hue: THREE.Color, more: Record<string, unknown>) => new THREE.ShaderMaterial({ ...FLASHY, vertexShader, fragmentShader, forceSinglePass: true, uniforms: Object.fromEntries(Object.entries({ time: 0, fade: 0, gain: 1, hex: hue, core: hue.clone().lerp(WHITE, 0.72), ...more }).map(([k, value]) => [k, { value }])) });
    const moon = crescent(), tube = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).rotateX(Math.PI / 2), wave = shock(), ground = disc(), back = flare(), F = HERO_FX;
    for (let i = 0; i < F.wave.pool; i++) { const mesh = add(new THREE.Mesh(moon, shader(WAVE_VERT, WAVE_FRAG, BLADE, { seed: i * 3.7 }))); mesh.rotation.order = 'YXZ'; parent.add(mesh); this.waves.push({ mesh, at: -9, o: new THREE.Vector3(), dir: new THREE.Vector3(), far: 1 }); }
    this.ghosts = new Ghosts(parent, F.ghost.pool);
    for (let i = 0; i < F.gust.pool; i++) {
      const t = add(new THREE.Mesh(tube, shader(GUST_VERT, GUST_FRAG, BLADE, { lanes: 44 }))), ring = add(new THREE.Mesh(wave, glowMat()));
      parent.add(t, ring); this.gusts.push({ tube: t, ring, c: null, at: -9, p: new THREE.Vector3(), dir: new THREE.Vector3(), next: 0 });
    }
    const [dark, lit] = [crack(true), crack(false)], chip = new THREE.OctahedronGeometry(1).scale(0.032, 0.085, 0.032);
    for (let i = 0; i < F.strike.pool; i++) {
      const root = new THREE.Group(), glow = (g: THREE.BufferGeometry, order = 5): Glow => { const o = add(new THREE.Mesh(g, glowMat()), order); root.add(o); return o; };
      const scar = add(new THREE.Mesh(dark, new THREE.MeshBasicMaterial({ color: 0x0b0704, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })), 2);
      root.add(scar);
      const bits = new THREE.InstancedMesh(chip, new THREE.MeshBasicMaterial({ fog: false }), BITS);
      add(bits, 3); root.add(bits);
      for (let j = 0; j < BITS; j++) bits.setColorAt(j, j % 3 ? _c.copy(THUNDER).lerp(WHITE, j % 2 ? 0.1 : 0.6).multiplyScalar(1.7) : _c.setRGB(0.05, 0.04, 0.035));   // hai phần tia lửa, một phần đá vụn
      const s: Strike = { root, dark: scar, glow: glow(lit, 3), ring: glow(wave), mark: glow(ground), flash: glow(back, 6), bolts: [0, 1, 2, 3, 4].map(() => glow(this.bolts.sky[0], 6)), bits, c: null, at: -9, big: false, air: false, mine: false, r: 1, sky: 1 };
      scar.position.y = 0.012; s.glow.position.y = 0.02; s.ring.position.y = 0.03; s.mark.position.y = 0.024;
      // Sét và quầng sáng đứng quay mặt về máy ảnh, chỉ quanh trục đứng
      for (const o of [s.flash, ...s.bolts]) o.onBeforeRender = (_r, _sc, cam) => { const e = cam.matrixWorld.elements, w = o.matrixWorld.elements, x = w[12], y = w[13], z = w[14]; o.matrixWorld.makeRotationY(Math.atan2(e[12] - x, e[14] - z)).scale(o.scale).setPosition(x, y, z); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); };
      root.visible = false; for (const o of root.children) o.visible = true;
      parent.add(root); this.strikes.push(s);
    }
    const W = F.ward, plate = new THREE.CylinderGeometry(W.radius, W.radius, W.high - W.low, 28, 1, true, Math.PI - W.half, 2 * W.half);   // mặt trước là −Z
    for (let i = 0; i < W.pool; i++) { const mesh = add(new THREE.Mesh(plate, shader(WARD_VERT, WARD_FRAG, THUNDER, { grow: 0, inside: 0, hit: 1 })), 4); parent.add(mesh); this.wards.push({ mesh, c: null, at: -9, off: 0, hitAt: -9 }); }
  }

  /** `c` vừa ra đòn: hẹn hiệu ứng đúng lúc từng nhát trúng. */
  play(c: Character, hero: HeroId, move: HeroMove, time: number) {
    if (!isDual(hero)) return;
    const H = HEROES[hero], wait = (at: number, go: (now: number) => void) => this.due.push({ c, hero, at, go });
    if (hero === 'blade') {
      if (move === 'e') H.e.hits.forEach((h, i) => wait(time + h, (now) => this.wave(c, i, H.e.range, now)));
      if (move === 'q') this.dash(c, time);
      return;
    }
    if (move === 'q') this.ward(c, time);
    else {
      const sky = move === 'e', land = (sky ? H.e : H.heavy).hits[0], early = sky && !this.calm ? land * 0.2 : land;   // E: vòng sáng tụ dưới đất từ lúc lấy đà
      wait(time + early, () => Object.assign(this.oldest(this.strikes), { c, big: sky, at: time + land }));
    }
  }
  /** Gạt trúng một nhát: tấm chắn nổ loé. */
  parry(c: Character, time: number) { const w = this.wards.find((x) => x.c === c); if (w) w.hitAt = time; }
  /** Số hiệu ứng đang hiện (cho test). */
  get active() { return this.ghosts.active + [...this.waves.map((w) => w.mesh.visible), ...this.gusts.map((g) => g.tube.visible), ...this.strikes.map((s) => s.root.visible), ...this.wards.map((w) => w.mesh.visible)].filter(Boolean).length; }
  clear() {
    this.due.length = 0;
    this.ghosts.clear();
    for (const x of this.waves) { x.at = -9; x.mesh.visible = false; }
    for (const g of this.gusts) { g.c = null; g.at = -9; g.tube.visible = g.ring.visible = false; }
    for (const s of this.strikes) { s.c = null; s.at = -9; s.root.visible = false; }
    for (const w of this.wards) { w.c = null; w.mesh.visible = false; }
  }

  dispose() { this.ghosts.dispose(); for (const b of [...this.bolts.sky, ...this.bolts.low]) b.dispose(); }

  private oldest<T extends { at: number }>(list: T[]) { return list.reduce((a, b) => (a.at <= b.at ? a : b)); }
  /** Khoảng trống trước mặt, tối đa `max` mét. */
  private room(c: Character, high: number, dir: THREE.Vector3, max: number) { return Math.min(max, (raycastWorld(this.boxes, { x: c.pos.x, y: c.pos.y + high, z: c.pos.z }, dir, max + 0.3)?.t ?? 99) - 0.3); }

  /** Lưỡi Kiếm E, nhát `i`: sóng kiếm bay tới hết tầm của đòn, nghiêng đúng theo nhát chém. */
  private wave(c: Character, i: number, range: number, now: number) {
    const arms = strokesOf('blade', 'e', false, i), last = i === COMBO.blade.e.length - 1, high = HERO_FX.wave.high - 0.4 * c.crouchAmt;
    for (const st of arms) {
      const w = this.oldest(this.waves);
      w.at = now;
      w.dir.set(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch));
      w.o.set(c.pos.x, c.pos.y + high, c.pos.z);
      w.far = Math.max(HERO_FX.wave.from, this.room(c, high, w.dir, range * 0.96));
      w.mesh.rotation.set(c.pitch, c.yaw, st.roll);
      w.mesh.scale.setScalar(last ? 1.25 : st.roll > -0.3 && st.roll < 0.3 ? 1.08 : 0.98);
      w.mesh.material.uniforms.gain.value = (c === this.eye ? 0.72 : 1) * (last ? 1.2 : 1);
    }
    if (c !== this.eye) this.ghost(c, now, HERO_FX.ghost.echo, last ? 0.3 : 0.16);
  }
  /** Để lại một bóng mờ đúng dáng đang đứng; `grow`: phình ra bao nhiêu phần khi tan. */
  private ghost(c: Character, now: number, life: number, grow = 0) {
    if (!this.calm) this.ghosts.leave(this.skinOf(c), 'blade', BLADE, c.pos, now, life, grow);
  }
  /** Lưỡi Kiếm Q: ống gió theo người và chuỗi bóng mờ dọc đường lướt. */
  private dash(c: Character, now: number) {
    const g = this.gusts.find((x) => x.c === c) ?? this.oldest(this.gusts);
    g.c = c; g.at = now; g.next = now; g.p.copy(c.pos); g.dir.set(0, 0, 0);
  }
  /** Đặt chỗ nện đất ngay trước mặt người đang vung, không xuyên tường, sét không xuyên trần. Đang trên không: sét đánh vào đầu rìu, không nứt đất. */
  private place(s: Strike, c: Character) {
    const S = HERO_FX.strike, sky = s.big, dir = _v.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), d = Math.max(0.5, this.room(c, 1.1, dir, sky ? S.e : S.heavy)), x = c.pos.x + dir.x * d, z = c.pos.z + dir.z * d;
    const drop = raycastWorld(this.boxes, { x, y: c.pos.y + 1.1, z }, { x: 0, y: -1, z: 0 }, 4)?.t ?? 9, y = c.pos.y + (drop > 1.1 + SLAM_LOW ? 0.75 : 1.1 - drop);
    s.air = drop > 1.1 + SLAM_LOW; s.mine = c === this.eye;
    s.r = S.crack[sky ? 'e' : 'heavy'];
    s.sky = Math.min(S.sky, raycastWorld(this.boxes, { x, y: y + 0.3, z }, { x: 0, y: 1, z: 0 }, S.sky)?.t ?? S.sky) + 0.2;
    s.root.position.set(x, y, z); s.root.rotation.y = c.yaw + rnd(Math.round(s.at * 100), 2) * 0.8;
  }
  private ward(c: Character, now: number) { const w = this.wards.find((x) => x.c === c) ?? this.oldest(this.wards); Object.assign(w, { c, at: now, off: 0, hitAt: -9 }); }

  /** `eye`: người đang nhìn bằng mắt họ. `calm`: bật Giảm hiệu ứng (không chớp, không bóng mờ, mờ hơn). */
  update(m: InfectionMode, time: number, eye: Character | null, calm: boolean, alpha = 1) {
    this.eye = eye; this.calm = calm;
    const is = (c: Character, h: HeroId) => { const s = m.slot(c); return c.alive && s.role === 'hero' && s.hero === h; };
    for (let i = this.due.length - 1; i >= 0; i--) { const d = this.due[i]; if (!is(d.c, d.hero)) this.due.splice(i, 1); }
    for (const d of this.due.filter((x) => x.at <= time)) { this.due.splice(this.due.indexOf(d), 1); if (time - d.at < 0.25) d.go(d.at); }
    this.drawWaves(time, calm);
    this.drawGusts(time, eye, calm, alpha, (c) => is(c, 'blade'));
    this.ghosts.update(time);
    for (const s of this.strikes) {
      if (s.c && !is(s.c, 'thunder')) { s.c = null; s.at = -9; }
      if (s.c) { this.place(s, s.c); if (time >= s.at) { if (!s.air || s.big) this.onSlam(s.c, s.big); s.c = null; } }
      this.drawStrike(s, time, calm);
    }
    for (const w of this.wards) {
      const c = w.c, W = HERO_FX.ward;
      if (!c) { w.mesh.visible = false; continue; }
      const up = is(c, 'thunder') && m.rules.skillActive(c.id, 'Q'), hot = time - w.hitAt < W.burst;
      if (!w.off && !up && !hot) w.off = time;
      if (!c.alive || time < w.at - 0.05 || (w.off && time - w.off > W.close)) { w.c = null; w.mesh.visible = false; continue; }
      const u = w.mesh.material.uniforms, inside = c === eye;
      w.mesh.visible = true;
      w.mesh.position.copy(c.prevPos).lerp(c.pos, alpha); w.mesh.position.y += (W.low + W.high) / 2 - 0.4 * c.crouchAmt;
      w.mesh.rotation.y = c.yaw;
      w.mesh.scale.setScalar(1 + 0.16 * Math.max(0, 1 - (time - w.hitAt) / 0.12));
      u.time.value = calm ? 0.1 : time; u.grow.value = Math.min(1, (time - w.at) / W.open); u.fade.value = w.off ? (time - w.off) / W.close : 0; u.inside.value = inside ? 1 : 0;
      u.hit.value = calm ? 1 : Math.min(1, Math.max(0, time - w.hitAt) / W.burst); u.gain.value = (calm ? 0.5 : 1) * (inside ? 0.62 : 1);
    }
  }
  private drawWaves(time: number, calm: boolean) {
    const W = HERO_FX.wave;
    for (const w of this.waves) {
      const el = time - w.at, k = el / W.fly;
      w.mesh.visible = el >= 0 && el < W.fly + W.fade;
      if (!w.mesh.visible) continue;
      const u = w.mesh.material.uniforms, go = W.from + (w.far - W.from) * (1 - (1 - Math.min(1, k)) ** 1.7);
      w.mesh.position.copy(w.o).addScaledVector(w.dir, go);
      u.time.value = time; u.fade.value = Math.max(0, (el - W.fly * 0.7) / (W.fade + W.fly * 0.3));
      if (calm) u.gain.value = 0.35;
    }
  }
  private drawGusts(time: number, eye: Character | null, calm: boolean, alpha: number, live: (c: Character) => boolean) {
    const D = HEROES.blade.q.duration, G = HERO_FX.gust;
    for (const g of this.gusts) {
      const c = g.c, el = time - g.at;
      if (!c || !live(c) || el < 0 || el > D + G.fade) { g.c = null; g.tube.visible = g.ring.visible = false; continue; }
      if (_v.copy(c.pos).sub(g.p).setY(0).lengthSq() > 0.0009) g.dir.copy(_v).normalize();
      const on = g.dir.lengthSq() > 0, inside = c === eye;
      if (on && !inside && el < D + 0.05 && time >= g.next) { g.next = Math.max(g.next, time - 0.05) + HERO_FX.ghost.every; this.ghost(c, time, HERO_FX.ghost.life); }
      g.tube.visible = on;
      if (on) {
        const u = g.tube.material.uniforms, wide = inside ? 0.95 : 0.62;
        g.tube.position.copy(c.prevPos).lerp(c.pos, alpha).addScaledVector(g.dir, inside ? 0.9 : -0.55); g.tube.position.y += inside ? 1.5 : 1.02;
        g.tube.rotation.y = Math.atan2(-g.dir.x, -g.dir.z);   // vệt chạy từ trước ra sau người
        g.tube.scale.set(wide, inside ? 0.85 : 1, inside ? 4.2 : 3.1);
        u.time.value = calm ? 0.2 : time; u.fade.value = Math.max(0, (el - D) / G.fade); u.gain.value = (inside ? 0.55 : 1) * (calm ? 0.45 : 1);
      }
      const k = el / (D + G.fade);   // vòng sóng ở chỗ vừa bật đi
      g.ring.visible = true; g.ring.position.set(g.p.x, g.p.y + 0.03, g.p.z); g.ring.scale.setScalar(0.5 + 1.1 * (1 - (1 - k) ** 3));
      g.ring.material.color.copy(BLADE).lerp(WHITE, 0.2).multiplyScalar((calm ? 0.6 : 1.4) * (1 - k) ** 2);
    }
  }
  private drawStrike(s: Strike, time: number, calm: boolean) {
    const S = HERO_FX.strike, el = time - s.at;
    s.root.visible = s.at > 0 && el < S.life && el > (s.big ? -0.4 : 0);
    if (!s.root.visible) return;
    const hit = el >= 0, k = Math.max(0, el / S.life), cool = (1 - k) ** 1.6, flash = hit ? Math.max(0, 1 - el / S.flash) : 0, tick = Math.floor(time * 24), pop = Math.min(1, el / 0.07);
    // Trước lúc nện: vòng sáng tụ dần ở chỗ sét sắp đánh và vài tia dẫn đường
    s.mark.visible = s.big && el < 0.3 && !s.air;
    if (s.mark.visible) { const w = smooth((el + 0.36) / 0.34); s.mark.scale.setScalar(s.r * (hit ? 1 + el * 1.5 : 1.5 - 0.55 * w)); s.mark.rotation.y = time * 2.4; s.mark.material.color.copy(THUNDER).multiplyScalar(hit ? 1.4 * (1 - el / 0.3) : 0.95 * w); }
    s.dark.visible = s.glow.visible = s.ring.visible = s.bits.visible = hit && !s.air;
    if (hit && !s.air) {
      const r = s.r * (0.45 + 0.55 * pop);
      s.dark.scale.setScalar(r); s.glow.scale.setScalar(r);
      s.dark.material.opacity = 0.85 * Math.min(1, (1 - k) * 2.2);
      s.glow.material.color.setScalar(calm ? 0.55 * cool : cool * (1.05 + 0.35 * rnd(tick, 4)) + flash * 0.9);
      const q = Math.min(1, el / 0.42);
      s.ring.scale.setScalar(s.r * (0.25 + 1.05 * (1 - (1 - q) ** 3))); s.ring.material.color.copy(THUNDER).lerp(WHITE, 0.3).multiplyScalar((calm ? 0.7 : 1.9) * (1 - q) ** 1.6);
      // Đá vụn và tia lửa bắn lên rồi rơi xuống
      for (let i = 0; i < BITS; i++) {
        const a = rnd(i, 1) * TAU, v = (0.7 + 1.5 * rnd(i, 2)) * s.r, up = (2 + 2.6 * rnd(i, 3)) * (s.big ? 1.15 : 0.9), t = Math.min(el, 0.95), y = up * t - 5.4 * t * t, size = (i % 3 ? 0.55 + 0.6 * rnd(i, 4) : 1) * Math.min(1, Math.max(0, (0.85 - el) * 4)) * (y < -0.02 ? 0 : 1);
        s.bits.setMatrixAt(i, _m.compose(_v.set(Math.sin(a) * (0.1 + v * t), Math.max(0, y) + 0.03, Math.cos(a) * (0.1 + v * t)), _q.setFromEuler(_e.set(el * 9 * rnd(i, 5) + 0.5, a, el * 7 * rnd(i, 6))), i % 3 ? _s.set(size * 0.6, size * 1.35, size * 0.6) : _s.set(size * 1.25, size * 0.5, size * 1.25)));
      }
      s.bits.instanceMatrix.needsUpdate = true;
    }
    s.flash.visible = flash > 0 && !calm;
    if (s.flash.visible) { s.flash.scale.set(s.r * (0.9 + 0.5 * flash), (s.big ? 1.1 : 0.55) * (0.7 + 0.4 * flash), 1); s.flash.position.y = -0.25; s.flash.material.color.copy(THUNDER).lerp(WHITE, 0.35 * flash).multiplyScalar((s.mine ? 0.3 : 0.62) * flash ** 1.5); }
    s.bolts.forEach((b, i) => {
      // Nhịp chớp: tia lớn ở giữa, hai tia phụ đánh trễ hai bên; tia thấp nhảy từ kẽ nứt
      const low = i > 2 || !s.big, late = low ? 0.05 * (i % 3) : i * 0.055, on = hit ? el - late : -1, live = low ? 0.42 : i ? 0.2 : 0.3;
      let g = on >= 0 && on < live ? (1 - on / live) ** 0.7 * (rnd(tick, i + 20) < 0.16 ? 0.35 : 1) : 0;
      if (!hit && s.big && !i && el > -0.13) g = 0.22 * rnd(tick, 9);   // tia dẫn mờ báo trước
      b.visible = g > 0 && !calm && !(s.air && low);   // trên không: chỉ còn sét từ trời đánh vào rìu, không có tia nhảy từ kẽ nứt
      if (!b.visible) return;
      const a = low ? rnd(i + (tick >> 2), 31) * TAU : 0, r = low ? s.r * (0.25 + 0.5 * rnd(i + (tick >> 2), 33)) : 0, h = low ? 0.5 + 0.75 * rnd(i, tick >> 1) : s.sky / S.sky;
      const kind = low ? this.bolts.low : this.bolts.sky;
      b.geometry = kind[(tick + i) % kind.length];
      b.position.set(low ? Math.sin(a) * r : i === 1 ? -0.42 * s.r : i === 2 ? 0.48 * s.r : 0, 0, low ? Math.cos(a) * r : i ? 0.2 : 0);
      b.scale.set((low ? 1 : i ? 0.8 : hit ? 1.5 : 0.7) * (s.mine ? 0.42 : 1), h, 1);
      b.material.color.copy(THUNDER).lerp(WHITE, Math.min(1, g * 1.3)).multiplyScalar(g * (low ? 0.8 : i ? 0.7 : 1.15));   // tắt dần thì ngả cam chứ không xám
    });
  }
}
