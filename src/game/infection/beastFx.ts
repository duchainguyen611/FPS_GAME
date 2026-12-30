/**
 * Hiệu ứng đòn mạnh và kỹ năng của 8 quái vật Đại Dịch (người dùng 2026-12-29: "làm tương tự ba Hero"), một bộ hình trong cảnh dùng cho cả hai góc nhìn.
 * Đòn mạnh: Quái Trùm và Vượn Dịch nứt đất, Đột Biến phóng luồng vuốt, Thiết Giáp toé tia thép, Ẩn Ảnh xé chữ X bóng tối, Dược Thi hất nhớt, Hắc Vụ xé khói, Cuồng Thi móc lên kèm sét.
 * Kỹ năng: Cuồng tốc kéo bóng mờ và ống gió; Xung phong đẩy nón gió phía trước; Ẩn thân để lại bóng tan tại chỗ; Siêu nhảy nện đất từng cú; hai quả bom nổ mỗi quả một kiểu. Khiên sét nằm ở heroShield.ts.
 * Luồng vuốt và chỗ nện nằm trong tầm của đòn: hình tới đâu trúng tới đó. Chỉ là hình, luật nằm ở CLAW và SKILL.
 */
import * as THREE from 'three';
import type { Character } from '../character';
import { raycastWorld, type AABB } from '../../world/collision';
import { clawOf, clawRange, IMPULSE, PARASITE, ZOMBIES, type ZombieId } from './config';
import { bolt, crack, crescent, END, FLASHY, Ghosts, GUST_FRAG, GUST_VERT, NOISE, SLAM_LOW, WAVE_FRAG, WAVE_VERT, type SkinOf } from './heroFx';
import type { InfectionMode } from './mode';
import { flare, glowMat, rnd, shock, smokeMat } from './morph';

/** Số đo của hiệu ứng (m, giây). */
export const BEAST_FX = {
  wave: { pool: 6, from: 0.55, fly: 0.15, fade: 0.26, high: 1.2 },
  /** Vết nứt: bán kính theo nguồn, chỗ nện cách người bao xa (phần của tầm đòn); mép nứt của đòn cào vừa tới chân người đứng cuối tầm. */
  quake: { pool: 6, life: 1.25, flash: 0.34, ahead: 0.7, size: { boss: 0.86, ape: 0.75, frenzy: 0.62, hop: 0.72, land: 0.95, blast: 1.5 } },
  spray: { pool: 6, bits: 40, puffs: 16, life: 0.9 },
  bubble: { pool: 3, grow: 0.16, life: 0.55 },
  splat: { pool: 3, radius: 2.3, life: 2.4 },
  gust: { pool: 4, fade: 0.3 },
  ram: { pool: 3, open: 0.14, close: 0.22 },
  ghost: { pool: 14, every: 0.075, life: 0.45 },
} as const;
type QuakeHue = 'boss' | 'ape' | 'frenzy';
type SprayKind = 'steel' | 'volt' | 'goo' | 'burst' | 'smoke' | 'dust' | 'rubble';

const TAU = Math.PI * 2, WHITE = new THREE.Color(1, 1, 1);
const HUE = Object.fromEntries(Object.values(ZOMBIES).map((z) => [z.id, new THREE.Color(z.look.glow)])) as Record<ZombieId, THREE.Color>;
/** Bụi, khói đục: màu tối hơn màu sáng của chủng. */
const DUST: Record<'ape' | 'mist' | 'shade' | 'boss', number> = { ape: 0x8d7a4c, mist: 0x5d656b, shade: 0x2a1a44, boss: 0x4a302a };
const _v = new THREE.Vector3(), _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0);
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** Bọng nổ: nhớt (`kind` 0) là màng thủng dần; xung lực (1) là vỏ sóng mỏng có tia sét chạy. */
const BUBBLE_VERT = 'varying vec3 vP, vN, vV; void main() { vP = position; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = p.xyz; gl_Position = projectionMatrix * p; }';
const BUBBLE_FRAG = `uniform float time, fade, gain, kind, seed; uniform vec3 hex, core; varying vec3 vP, vN, vV;
${NOISE}
void main() {
  vec3 d = normalize(vP); float rim = pow(1.0 - min(1.0, abs(dot(normalize(vN), normalize(vV)))), 2.0), ang = atan(d.z, d.x) / 6.2832 + 0.5;
  float n = noise(vec2(ang * 14.0 + seed, d.y * 5.0 + seed)) * 0.6 + noise(vec2(ang * 34.0, d.y * 13.0 - seed)) * 0.4, a, hot;
  if (kind < 0.5) {
    float edge = n - (fade * 1.15 - 0.12); if (edge < 0.0) discard;
    a = (0.12 + 0.75 * rim + 0.9 * (1.0 - smoothstep(0.0, 0.07, edge))) * (1.0 - fade * 0.6); hot = 0.7 * (1.0 - smoothstep(0.0, 0.04, edge)) + 0.4 * rim;
  } else {
    float tick = floor(time * 18.0), sum = 0.0;
    for (int i = 0; i < 6; i++) { float f = float(i), at = (f + 0.6 * rnd(vec2(f, tick))) / 6.0 + 0.09 * (zig(d.y * 6.0, tick + f * 5.0) - 0.5), k = abs(fract(ang - at + 0.5) - 0.5) * 6.2832 * max(0.15, length(d.xz)); sum += pow(0.012 / (k + 0.012), 1.3) * step(0.3, rnd(vec2(f + 3.0, tick))); }
    a = (rim * 1.25 + min(1.3, sum) * 0.8 + 0.05 * n) * (1.0 - fade) * (1.0 - fade); hot = sum * 0.8 + rim * 0.3;
  }
  a *= gain; if (a < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, clamp(hot, 0.0, 1.0)) * a, min(1.0, a) * mix(0.62, 0.3, kind));
  ${END}
}`;
/** Vũng nhớt loang trên mặt đất: rìa chùm giọt, viền ướt sáng, khô dần từ ngoài vào. */
const SPLAT_FRAG = `uniform float fade, gain, seed, grow; uniform vec3 hex, core; varying vec2 vUv;
${NOISE}
void main() {
  vec2 p = vUv * 2.0 - 1.0; float r = length(p) / max(0.05, grow), a = atan(p.y, p.x), u = a / 6.2832 + 0.5;
  float arm = noise(vec2(u * 22.0, seed)) * 0.6 + noise(vec2(u * 47.0, seed + 4.0)) * 0.4, edge = 0.32 + 0.62 * arm * arm * 1.5 - r;
  vec2 g = p * 7.0 + seed, id = floor(g), q = fract(g) - 0.5; float h = rnd(id), drop = (0.26 * h - length(q + 0.3 * (h - 0.5))) * step(0.62, h) * step(r, 0.95);
  float in1 = max(edge, drop * 1.4) - fade * 0.42; if (in1 < 0.002) discard;
  float rim = 1.0 - smoothstep(0.0, 0.07, in1), wet = noise(p * 6.0 + seed);
  float lit = 0.16 + 0.75 * rim + 0.3 * smoothstep(0.62, 0.8, wet);
  gl_FragColor = vec4(mix(hex, core, 0.35 * smoothstep(0.7, 0.85, wet)) * lit * gain, 0.55 * smoothstep(0.0, 0.03, in1));
  ${END}
}`;
/** Nón gió của Xung phong: vỏ cong trước mặt, vệt sáng toả từ mũi ra viền. Nhìn từ trong ra thì giữa để trống. */
const RAM_FRAG = `uniform float time, grow, fade, inside, gain; uniform vec3 hex, core; varying vec3 vP, vN, vV;
${NOISE}
void main() {
  vec3 d = normalize(vP); float a = acos(clamp(-d.z, -1.0, 1.0)) / 1.25, u = atan(d.y, d.x) / 6.2832 + 0.5; if (a > 1.0) discard;
  float lane = u * 46.0, id = floor(lane), r = rnd(vec2(id, 3.0)), run = fract(a * (0.7 + 0.5 * r) - time * (2.2 + 1.6 * r) + r * 9.0);
  float streak = (1.0 - smoothstep(0.08, 0.4, abs(fract(lane) - 0.5))) * smoothstep(0.35, 0.95, run) * (1.0 - smoothstep(0.95, 1.0, run)) * step(0.25, r) * smoothstep(0.06, 0.3, a);
  float ringA = 0.0; for (int i = 0; i < 3; i++) { float k = fract(time * 1.5 + float(i) / 3.0); ringA += exp(-pow((a - k) * 26.0, 2.0)) * (1.0 - k) * smoothstep(0.0, 0.12, k); }
  float nose = exp(-a * a * 60.0), rim = pow(1.0 - min(1.0, abs(dot(normalize(vN), normalize(vV)))), 2.4);
  float clear = mix(1.0, smoothstep(0.42, 0.8, a) * 0.75, inside);
  float s = (streak * 0.95 + ringA * 0.5 + nose * 0.9 * (1.0 - inside) + rim * 0.45 + 0.035) * clear * (1.0 - smoothstep(0.72, 1.0, a)) * smoothstep(0.0, 0.25, grow * 1.25 - a) * (1.0 - fade) * gain;
  if (s < 0.004) discard;
  gl_FragColor = vec4(mix(hex, core, clamp(streak * 0.5 + nose, 0.0, 1.0)) * s, min(1.0, s) * 0.4);
  ${END}
}`;
const FLAT_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

type Glow = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
type Fx = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
interface Wave { mesh: Fx; at: number; o: THREE.Vector3; dir: THREE.Vector3; far: number; gain: number }
interface Quake { root: THREE.Group; dark: Glow; glow: Glow; ring: Glow; flash: Glow; bolts: Glow[]; at: number; r: number; hue: QuakeHue; sparks: boolean }
interface Spray { bits: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; puffs: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; kind: SprayKind; o: THREE.Vector3; yaw: number; size: number; mine: boolean; seed: number }
interface Blob { mesh: Fx; at: number; r: number }
interface Gust { tube: Fx; c: Character | null; at: number; off: number; next: number; ghosts: boolean }
interface Ram { mesh: Fx; c: Character | null; at: number; off: number }
interface Hop { c: Character; jumps: number; /** Đang ở trên không sau một cú bật. */ up: boolean }
/** Việc chờ tới giờ; con đó chết hoặc đổi chủng trước giờ thì bỏ. */
interface Due { c: Character; cls: ZombieId; at: number; go: (now: number) => void }

/** Từng loại tia: số hạt, số cụm khói, tốc độ, trọng lực, bề ngang và độ dài hạt, thời gian sống. */
const SPRAY: Record<SprayKind, { bits: number; puffs: number; speed: [number, number]; fall: number; wide: number; long: number; life: number }> = {
  steel: { bits: 34, puffs: 0, speed: [2.2, 5.5], fall: 5, wide: 0.011, long: 0.13, life: 0.38 },
  volt: { bits: 40, puffs: 0, speed: [3, 9], fall: 2, wide: 0.013, long: 0.17, life: 0.42 },
  goo: { bits: 30, puffs: 0, speed: [2, 4.6], fall: 9.8, wide: 0.036, long: 0.062, life: 0.8 },
  burst: { bits: 40, puffs: 0, speed: [3, 7.5], fall: 9.8, wide: 0.055, long: 0.095, life: 0.9 },
  smoke: { bits: 0, puffs: 16, speed: [1.4, 3.4], fall: 0, wide: 0, long: 0, life: 0.75 },
  dust: { bits: 0, puffs: 16, speed: [1.6, 3.2], fall: 0, wide: 0, long: 0, life: 0.8 },
  rubble: { bits: 26, puffs: 14, speed: [1.6, 4.2], fall: 9.8, wide: 0.034, long: 0.05, life: 0.9 },
};

/** Kho hiệu ứng dùng lại: mọi lưới nằm sẵn trong cảnh từ đầu để shader được nạp trước, hết chỗ thì lấy cái cũ nhất. */
export class BeastFx {
  private waves: Wave[] = [];
  private quakes: Quake[] = [];
  private sprays: Spray[] = [];
  private bubbles: Blob[] = [];
  private splats: Blob[] = [];
  private gusts: Gust[] = [];
  private rams: Ram[] = [];
  private hops: Hop[] = [];
  private due: Due[] = [];
  private ghosts: Ghosts;
  private cracks: Record<QuakeHue, THREE.BufferGeometry>;
  private bolts: Record<QuakeHue, THREE.BufferGeometry[]>;
  private eye: Character | null = null;
  private calm = false;
  /** Game gán: lưới thân đang vẽ của từng người. */
  skinOf: SkinOf = () => null;
  /** Game gán: vừa nện đất (tiếng, rung máy quay). `zap`: có sét. */
  onSlam: (c: Character, zap: boolean) => void = () => {};

  constructor(parent: THREE.Object3D, private boxes: AABB[]) {
    const F = BEAST_FX, add = <T extends THREE.Mesh>(o: T, order = 5): T => { o.visible = false; o.frustumCulled = false; o.renderOrder = order; o.castShadow = o.receiveShadow = false; o.userData.noBulletHoles = true; return o; };
    const shader = (vertexShader: string, fragmentShader: string, more: Record<string, unknown> = {}) => new THREE.ShaderMaterial({ ...FLASHY, vertexShader, fragmentShader, forceSinglePass: true, uniforms: Object.fromEntries(Object.entries({ time: 0, fade: 0, gain: 1, seed: 0, hex: new THREE.Color(), core: new THREE.Color(), ...more }).map(([k, value]) => [k, { value }])) });
    const pool = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
    const moon = crescent(), wave = shock(), back = flare(), ball = new THREE.IcosahedronGeometry(1, 6), tube = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).rotateX(Math.PI / 2), floor = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    this.ghosts = new Ghosts(parent, F.ghost.pool);
    this.waves = pool(F.wave.pool, (i) => { const mesh = add(new THREE.Mesh(moon, shader(WAVE_VERT, WAVE_FRAG, { seed: i * 3.7 }))); mesh.rotation.order = 'YXZ'; parent.add(mesh); return { mesh, at: -9, o: new THREE.Vector3(), dir: new THREE.Vector3(), far: 1, gain: 1 }; });
    const dark = crack(true), hues: QuakeHue[] = ['boss', 'ape', 'frenzy'];
    this.cracks = Object.fromEntries(hues.map((h) => [h, crack(false, HUE[h])])) as Record<QuakeHue, THREE.BufferGeometry>;
    this.bolts = Object.fromEntries(hues.map((h) => [h, [5, 6, 7].map((i) => bolt(i * 13, 1, HUE[h]))])) as Record<QuakeHue, THREE.BufferGeometry[]>;
    this.quakes = pool(F.quake.pool, () => {
      const root = new THREE.Group(), glow = (g: THREE.BufferGeometry, order = 5): Glow => { const o = add(new THREE.Mesh(g, glowMat()), order); o.visible = true; root.add(o); return o; };
      const scar = add(new THREE.Mesh(dark, new THREE.MeshBasicMaterial({ color: 0x0b0704, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })), 2);
      scar.visible = true; root.add(scar);
      const q: Quake = { root, dark: scar, glow: glow(this.cracks.boss, 3), ring: glow(wave), flash: glow(back, 6), bolts: [0, 1, 2, 3].map(() => glow(this.bolts.boss[0], 6)), at: -9, r: 1, hue: 'boss', sparks: true };
      scar.position.y = 0.012; q.glow.position.y = 0.02; q.ring.position.y = 0.03;
      for (const o of [q.flash, ...q.bolts]) o.onBeforeRender = (_r, _sc, cam) => { const e = cam.matrixWorld.elements, w = o.matrixWorld.elements, x = w[12], y = w[13], z = w[14]; o.matrixWorld.makeRotationY(Math.atan2(e[12] - x, e[14] - z)).scale(o.scale).setPosition(x, y, z); o.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, o.matrixWorld); };
      root.visible = false; parent.add(root);
      return q;
    });
    const bead = new THREE.IcosahedronGeometry(1, 1), puff = new THREE.IcosahedronGeometry(0.34, 2);
    this.sprays = pool(F.spray.pool, () => {
      const bits = add(new THREE.InstancedMesh(bead, new THREE.MeshBasicMaterial({ fog: false }), F.spray.bits), 3), puffs = add(new THREE.InstancedMesh(puff, smokeMat(), F.spray.puffs), 5);
      for (let j = 0; j < F.spray.bits; j++) bits.setColorAt(j, WHITE);
      parent.add(bits, puffs);
      return { bits, puffs, at: -9, kind: 'steel' as SprayKind, o: new THREE.Vector3(), yaw: 0, size: 1, mine: false, seed: 0 };
    });
    this.bubbles = pool(F.bubble.pool, () => { const mesh = add(new THREE.Mesh(ball, shader(BUBBLE_VERT, BUBBLE_FRAG, { kind: 0 })), 4); parent.add(mesh); return { mesh, at: -9, r: 1 }; });
    this.splats = pool(F.splat.pool, () => { const mesh = add(new THREE.Mesh(floor, shader(FLAT_VERT, SPLAT_FRAG, { grow: 1 })), 2); parent.add(mesh); return { mesh, at: -9, r: 1 }; });
    this.gusts = pool(F.gust.pool, () => { const t = add(new THREE.Mesh(tube, shader(GUST_VERT, GUST_FRAG, { lanes: 40 }))); parent.add(t); return { tube: t, c: null, at: -9, off: 0, next: 0, ghosts: false }; });
    this.rams = pool(F.ram.pool, () => { const mesh = add(new THREE.Mesh(ball, shader(BUBBLE_VERT, RAM_FRAG, { grow: 0, inside: 0 })), 4); parent.add(mesh); return { mesh, c: null, at: -9, off: 0 }; });
  }

  private paint(m: THREE.ShaderMaterial, hue: THREE.Color, white = 0.7) { (m.uniforms.hex.value as THREE.Color).copy(hue); (m.uniforms.core.value as THREE.Color).copy(hue).lerp(WHITE, white); }
  private oldest<T extends { at: number }>(list: T[]) { return list.reduce((a, b) => (a.at <= b.at ? a : b)); }
  /** Khoảng trống trước mặt, tối đa `max` mét. */
  private room(c: Character, high: number, dir: THREE.Vector3, max: number) { return Math.min(max, (raycastWorld(this.boxes, { x: c.pos.x, y: c.pos.y + high, z: c.pos.z }, dir, max + 0.3)?.t ?? 99) - 0.3); }
  /** Mặt đất dưới một điểm; null: cao quá `max` mét. */
  private ground(x: number, y: number, z: number, max: number) { const h = raycastWorld(this.boxes, { x, y, z }, { x: 0, y: -1, z: 0 }, max); return h ? y - h.t : null; }

  /** `c` vừa vung đòn mạnh: hẹn hiệu ứng đúng lúc từng nhát trúng. */
  swing(c: Character, cls: ZombieId, time: number) {
    const { hits } = clawOf(cls === 'boss', true), range = clawRange(cls, true), at = (i: number, go: (now: number) => void) => this.due.push({ c, cls, at: time + hits[i], go });
    if (cls === 'boss') at(1, (now) => this.slam(c, 'boss', range * BEAST_FX.quake.ahead, now));
    else if (cls === 'ape') at(0, (now) => this.slam(c, 'ape', range * BEAST_FX.quake.ahead, now));
    else if (cls === 'mutant') at(0, (now) => this.wave(c, cls, 9, 1.2, range, now));
    else if (cls === 'shade') at(0, (now) => { this.wave(c, cls, 50, 0.95, range, now); this.wave(c, cls, -50, 0.95, range, now); });
    else if (cls === 'mist') at(0, (now) => { this.wave(c, cls, 4, 1.05, range * 0.85, now); this.ahead(c, 'smoke', cls, range * 0.8, 1.2, now); });
    else if (cls === 'armored') at(0, (now) => this.ahead(c, 'steel', cls, range * 0.8, 1.28, now));
    else if (cls === 'healer') at(0, (now) => this.ahead(c, 'goo', cls, range * 0.8, 0.95, now));
    else at(0, (now) => { this.wave(c, cls, -46, 1.05, range, now); this.ahead(c, 'volt', cls, range * 0.8, 1.3, now, 0.7); });
  }
  /** `c` vừa dùng kỹ năng E. */
  cast(c: Character, cls: ZombieId, time: number) {
    const kind = ZOMBIES[cls].kind;
    if (kind === 'dash' || kind === 'rush') { const g = this.gusts.find((x) => x.c === c) ?? this.oldest(this.gusts); Object.assign(g, { c, at: time, off: 0, next: time, ghosts: kind === 'dash' }); this.paint(g.tube.material, HUE[cls]); }
    if (kind === 'rush') { const r = this.rams.find((x) => x.c === c) ?? this.oldest(this.rams); Object.assign(r, { c, at: time, off: 0 }); this.paint(r.mesh.material, HUE[cls]); }
    if (kind === 'jump') { this.hops = this.hops.filter((h) => h.c !== c); this.hops.push({ c, jumps: c.jumpCount, up: false }); }
    if (kind === 'shield') this.quake(c.pos.x, c.pos.y, c.pos.z, 'boss', 0.95, time, c.yaw);
    // Ẩn thân: bóng cũ đứng lại rồi tan, không đi theo để khỏi lộ chỗ
    if (kind === 'veil' && c !== this.eye && !this.calm) { this.ghosts.leave(this.skinOf(c), cls, HUE.shade, c.pos, time, 0.75, 0, 0.8); this.ghosts.leave(this.skinOf(c), cls, HUE.shade, c.pos, time, 0.45, 0.5, 0.45); }
  }
  /** Bom của Dược Thi hoặc Cuồng Thi vừa nổ tại `p`: bọng nở đúng bán kính nổ. */
  boom(p: THREE.Vector3, kind: 'parasite' | 'impulse', time: number) {
    const goo = kind === 'parasite', hue = goo ? HUE.healer : HUE.frenzy, b = this.oldest(this.bubbles), y = this.ground(p.x, p.y + 0.15, p.z, 2.2), u = b.mesh.material.uniforms;
    b.at = time; b.r = (goo ? PARASITE : IMPULSE).radius; b.mesh.position.copy(p);
    u.kind.value = goo ? 0 : 1; u.seed.value = (time * 7.7) % 31; this.paint(b.mesh.material, hue, goo ? 0.55 : 0.75);
    this.spray(p, goo ? 'burst' : 'volt', goo ? 'healer' : 'frenzy', time, 0, 1.25);
    if (y === null) return;
    if (goo) { const s = this.oldest(this.splats); s.at = time; s.r = BEAST_FX.splat.radius; s.mesh.position.set(p.x, y + 0.015, p.z); s.mesh.material.uniforms.seed.value = (time * 3.1) % 17; this.paint(s.mesh.material, hue, 0.5); }
    else this.quake(p.x, y, p.z, 'frenzy', BEAST_FX.quake.size.blast, time, time);
  }

  /** Hai tay nện xuống đất trước mặt. Đang trên không, tay không chạm đất: chỉ còn vệt cào ở tay. */
  private slam(c: Character, hue: 'boss' | 'ape', far: number, now: number) {
    const dir = _v.set(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), d = Math.max(0.5, this.room(c, 1.1, dir, far)), x = c.pos.x + dir.x * d, z = c.pos.z + dir.z * d, y = this.ground(x, c.pos.y + 1.1, z, 4);
    if (y === null || c.pos.y - y > SLAM_LOW) return;
    this.quake(x, y, z, hue, BEAST_FX.quake.size[hue], now, c.yaw);
    this.spray(_v.set(x, y + 0.05, z), 'rubble', hue, now, c.yaw, 1, c === this.eye);
    this.onSlam(c, hue === 'boss');
  }
  private quake(x: number, y: number, z: number, hue: QuakeHue, r: number, now: number, yaw: number) {
    const q = this.oldest(this.quakes);
    Object.assign(q, { at: now, r, hue, sparks: hue !== 'ape' });
    q.glow.geometry = this.cracks[hue];
    q.root.position.set(x, y, z); q.root.rotation.y = yaw + rnd(Math.round(now * 100), 2) * 0.8;
  }
  /** Luồng vuốt bay tới hết tầm, nghiêng `deg` độ theo nhát cào. */
  private wave(c: Character, cls: ZombieId, deg: number, size: number, range: number, now: number) {
    const W = BEAST_FX.wave, w = this.oldest(this.waves), high = W.high * Math.sqrt(ZOMBIES[cls].look.scale[1]) - 0.4 * c.crouchAmt;
    w.at = now; w.gain = (c === this.eye ? 0.6 : 0.9) * (cls === 'mist' ? 0.7 : 1);
    w.dir.set(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch)); w.o.set(c.pos.x, c.pos.y + high, c.pos.z);
    w.far = Math.max(W.from, this.room(c, high, w.dir, range * 0.96));
    w.mesh.rotation.set(c.pitch, c.yaw, THREE.MathUtils.degToRad(deg)); w.mesh.scale.setScalar(size);
    this.paint(w.mesh.material, HUE[cls]);
  }
  /** Tia bắn ra ở ngay trước ngực. */
  private ahead(c: Character, kind: SprayKind, cls: ZombieId, far: number, high: number, now: number, size = 1) {
    const dir = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw)), d = Math.max(0.35, this.room(c, high, dir, far));
    this.spray(_v.set(c.pos.x, c.pos.y + high - 0.4 * c.crouchAmt, c.pos.z).addScaledVector(dir, d), kind, cls, now, c.yaw, size, c === this.eye);
  }
  private spray(p: THREE.Vector3, kind: SprayKind, cls: ZombieId, now: number, yaw: number, size = 1, mine = false) {
    const s = this.oldest(this.sprays), hue = HUE[cls], stone = kind === 'rubble';
    s.o.copy(p); Object.assign(s, { at: now, kind, yaw, size, mine, seed: Math.floor((now * 37) % 97) });
    for (let i = 0; i < SPRAY[kind].bits; i++) s.bits.setColorAt(i, stone && i % 2 ? _c.setRGB(0.055, 0.045, 0.038) : _c.copy(hue).lerp(WHITE, (kind === 'goo' || kind === 'burst' ? 0.12 : 0.5) * rnd(i, 8)).multiplyScalar(kind === 'goo' || kind === 'burst' ? 0.35 + 0.6 * rnd(i, 9) : 1.6));
    s.bits.instanceColor!.needsUpdate = true;
    s.puffs.material.color.setHex(DUST[cls as keyof typeof DUST] ?? 0x777777);
  }

  /** Số hiệu ứng đang hiện (cho test). */
  get active() { return this.ghosts.active + [...this.waves, ...this.bubbles, ...this.splats, ...this.rams].filter((x) => x.mesh.visible).length + this.gusts.filter((g) => g.tube.visible).length + this.quakes.filter((q) => q.root.visible).length + this.sprays.filter((s) => s.bits.visible || s.puffs.visible).length; }
  clear() {
    this.due.length = this.hops.length = 0; this.ghosts.clear();
    for (const x of [...this.waves, ...this.bubbles, ...this.splats]) { x.at = -9; x.mesh.visible = false; }
    for (const q of this.quakes) { q.at = -9; q.root.visible = false; }
    for (const s of this.sprays) { s.at = -9; s.bits.visible = s.puffs.visible = false; }
    for (const g of this.gusts) { g.c = null; g.at = -9; g.tube.visible = false; }
    for (const r of this.rams) { r.c = null; r.at = -9; r.mesh.visible = false; }
  }
  dispose() { this.ghosts.dispose(); for (const s of this.sprays) { s.bits.dispose(); s.puffs.dispose(); } for (const g of [...Object.values(this.cracks), ...Object.values(this.bolts).flat()]) g.dispose(); }

  /** `eye`: người đang nhìn bằng mắt họ. `calm`: bật Giảm hiệu ứng (không chớp, không bóng mờ, mờ hơn). */
  update(m: InfectionMode, time: number, eye: Character | null, calm: boolean, alpha = 1) {
    this.eye = eye; this.calm = calm;
    const is = (c: Character, cls: ZombieId) => c.alive && m.isZombie(c) && m.slot(c).cls === cls, using = (c: Character) => c.alive && m.isZombie(c) && m.rules.skillActive(c.id);
    for (let i = this.due.length - 1; i >= 0; i--) if (!is(this.due[i].c, this.due[i].cls)) this.due.splice(i, 1);
    for (const d of this.due.filter((x) => x.at <= time)) { this.due.splice(this.due.indexOf(d), 1); if (time - d.at < 0.25) d.go(d.at); }
    this.drawHops(time, using);
    this.drawWaves(time, calm);
    for (const q of this.quakes) this.drawQuake(q, time, calm);
    for (const s of this.sprays) this.drawSpray(s, time, calm);
    for (const b of this.bubbles) {
      const B = BEAST_FX.bubble, el = time - b.at, k = Math.min(1, Math.max(0, el / B.life));
      b.mesh.visible = el >= 0 && el < B.life;
      if (!b.mesh.visible) continue;
      b.mesh.scale.setScalar(b.r * (0.15 + 0.85 * (1 - (1 - Math.min(1, el / B.grow)) ** 3)) * (1 + 0.04 * k)); b.mesh.rotation.y = time * 0.7;
      const u = b.mesh.material.uniforms; u.time.value = calm ? 0 : time; u.fade.value = smooth((el - B.grow * 0.5) / (B.life - B.grow * 0.5)); u.gain.value = calm ? 0.4 : 1;
    }
    for (const b of this.splats) {
      const S = BEAST_FX.splat, el = time - b.at;
      b.mesh.visible = el >= 0 && el < S.life;
      if (!b.mesh.visible) continue;
      const u = b.mesh.material.uniforms; b.mesh.scale.setScalar(b.r); u.grow.value = 0.25 + 0.75 * (1 - (1 - Math.min(1, el / 0.18)) ** 2); u.fade.value = Math.max(0, (el - S.life * 0.45) / (S.life * 0.55)) * 2.3; u.gain.value = calm ? 0.6 : 1;
    }
    this.drawRush(time, eye, calm, alpha, using);
    this.ghosts.update(time);
  }

  /** Siêu nhảy: mỗi cú bật và mỗi lần chạm đất nện một vòng nứt và bụi vàng. */
  private drawHops(time: number, using: (c: Character) => boolean) {
    this.hops = this.hops.filter((h) => {
      const { c } = h, S = BEAST_FX.quake.size, thud = (r: number) => {
        const y = this.ground(c.pos.x, c.pos.y + 0.3, c.pos.z, 3.2);
        if (y === null) return;
        this.quake(c.pos.x, y, c.pos.z, 'ape', r, time, c.yaw); this.spray(_v.set(c.pos.x, y + 0.05, c.pos.z), 'dust', 'ape', time, c.yaw, r, c === this.eye);
      };
      if (!c.alive) return false;
      if (c.jumpCount > h.jumps) { h.jumps = c.jumpCount; h.up = true; thud(S.hop); } else if (h.up && c.onGround) { h.up = false; thud(S.land); }
      return using(c) || h.up;
    });
  }
  private drawWaves(time: number, calm: boolean) {
    const W = BEAST_FX.wave;
    for (const w of this.waves) {
      const el = time - w.at, k = el / W.fly;
      w.mesh.visible = el >= 0 && el < W.fly + W.fade;
      if (!w.mesh.visible) continue;
      const u = w.mesh.material.uniforms;
      w.mesh.position.copy(w.o).addScaledVector(w.dir, W.from + (w.far - W.from) * (1 - (1 - Math.min(1, k)) ** 1.7));
      u.time.value = time; u.fade.value = Math.max(0, (el - W.fly * 0.7) / (W.fade + W.fly * 0.3)); u.gain.value = w.gain * (calm ? 0.4 : 1);
    }
  }
  private drawQuake(q: Quake, time: number, calm: boolean) {
    const Q = BEAST_FX.quake, el = time - q.at, k = el / Q.life;
    q.root.visible = el >= 0 && k < 1;
    if (!q.root.visible) return;
    const hue = HUE[q.hue], cool = (1 - k) ** 1.6, flash = Math.max(0, 1 - el / Q.flash), tick = Math.floor(time * 24), r = q.r * (0.45 + 0.55 * Math.min(1, el / 0.07)), wide = Math.min(1, el / 0.42);
    q.dark.scale.setScalar(r); q.glow.scale.setScalar(r);
    q.dark.material.opacity = 0.85 * Math.min(1, (1 - k) * 2.2);
    q.glow.material.color.setScalar(calm ? 0.5 * cool : cool * (0.9 + (q.sparks ? 0.35 * rnd(tick, 4) : 0)) + flash * 0.8);
    q.ring.scale.setScalar(q.r * (0.25 + 1.05 * (1 - (1 - wide) ** 3))); q.ring.material.color.copy(hue).lerp(WHITE, 0.3).multiplyScalar((calm ? 0.6 : 1.7) * (1 - wide) ** 1.6);
    // Nện ngay trước chân mình thì chớp dịu lại, không loá mắt
    const mine = this.eye ? Math.max(0, Math.min(1, 2.6 - Math.hypot(this.eye.pos.x - q.root.position.x, this.eye.pos.z - q.root.position.z))) : 0;
    q.flash.visible = flash > 0 && !calm;
    if (q.flash.visible) { q.flash.scale.set(q.r * (0.9 + 0.5 * flash), 0.55 * (0.7 + 0.4 * flash), 1); q.flash.position.y = -0.25; q.flash.material.color.copy(hue).lerp(WHITE, 0.3 * flash).multiplyScalar(0.55 * flash ** 1.5 * (1 - 0.75 * mine)); }
    q.glow.material.color.multiplyScalar(1 - 0.5 * mine);
    q.bolts.forEach((b, i) => {   // tia thấp nhảy từ kẽ nứt
      const on = el - 0.05 * (i % 3), g = q.sparks && on >= 0 && on < 0.46 ? (1 - on / 0.46) ** 0.7 * (rnd(tick, i + 20) < 0.16 ? 0.35 : 1) : 0, a = rnd(i + (tick >> 2), 31) * TAU, far = q.r * (0.25 + 0.5 * rnd(i + (tick >> 2), 33));
      b.visible = g > 0 && !calm;
      if (!b.visible) return;
      b.geometry = this.bolts[q.hue][(tick + i) % 3];
      b.position.set(Math.sin(a) * far, 0, Math.cos(a) * far); b.scale.set(1, 0.5 + 0.8 * rnd(i, tick >> 1), 1);
      b.material.color.copy(hue).lerp(WHITE, Math.min(1, g * 1.3)).multiplyScalar(g * 0.85);
    });
  }
  private drawSpray(s: Spray, time: number, calm: boolean) {
    const P = SPRAY[s.kind], el = time - s.at, on = el >= 0 && el < P.life, k = Math.min(1, Math.max(0, el / P.life)), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), { seed } = s;
    s.bits.visible = on && P.bits > 0; s.puffs.visible = on && P.puffs > 0 && !calm;
    if (!on) return;
    const low = s.kind === 'dust' || s.kind === 'rubble';
    if (s.bits.visible) {
      const n = calm ? P.bits >> 1 : P.bits;
      s.bits.position.copy(s.o); s.bits.count = n;
      for (let i = 0; i < n; i++) {
        const a = rnd(i + seed, 1) * TAU, v = P.speed[0] + (P.speed[1] - P.speed[0]) * rnd(i + seed, 2), t = el * (1 - 0.25 * k);
        // Hướng bay trong hệ người đánh: x sang bên, y lên, −z ra trước
        let x = Math.cos(a), y = Math.sin(a), z = -0.35 * rnd(i, 3);
        if (s.kind === 'goo') { x *= 0.55; y = 0.75 + 0.5 * rnd(i, 4); z = -0.25 - 0.5 * rnd(i, 3); } else if (s.kind === 'burst' || s.kind === 'volt') { const h = rnd(i, 5) * 1.7 - 0.7, w = Math.sqrt(Math.max(0, 1 - h * h * 0.9)); z = y * w; x *= w; y = h + (s.kind === 'burst' ? 0.35 : 0); } else if (low) { z = y * 0.6; x *= 0.6; y = 0.7 + 0.8 * rnd(i, 4); }
        if (s.mine && z > 0) z = -z;   // của chính mình thì bay ra trước, không tạt vào mắt
        const vx = (x * cy + z * sy) * v * s.size, vy = y * v * s.size, vz = (-x * sy + z * cy) * v * s.size, py = vy * t - 0.5 * P.fall * t * t;
        _v.set(vx, vy - P.fall * t, vz).normalize();
        const near = s.mine ? 0.7 : 1, side = s.kind === 'goo' ? (rnd(i + seed, 7) - 0.5) * 0.9 : 0;   // nhớt vung ra theo cả bề rộng hai tay, không dồn một cục
        const big = near * Math.min(1, el * 22 + 0.25) * Math.min(1, (1 - k) * 2.6) * (0.55 + 0.75 * rnd(i, 6)) * (low && s.o.y + py < s.o.y - 0.05 ? 0 : 1);
        s.bits.setMatrixAt(i, _m.compose(_s.set(vx * t + side * cy, py + 0.35 * (Math.abs(side) - 0.2), vz * t - side * sy), _q.setFromUnitVectors(UP, _v), _e2.set(P.wide * big, P.long * big, P.wide * big)));
      }
      s.bits.instanceMatrix.needsUpdate = true;
    }
    if (s.puffs.visible) {
      const out = 1 - (1 - k) ** 2;
      s.puffs.position.copy(s.o); s.puffs.count = P.puffs; s.puffs.material.opacity = (s.mine ? 0.3 : 0.55) * Math.min(1, el * 16) * (1 - k);
      for (let i = 0; i < P.puffs; i++) {
        const a = rnd(i + seed, 1) * TAU, v = (P.speed[0] + (P.speed[1] - P.speed[0]) * rnd(i, 2)) * 0.42 * s.size;
        if (low) _v.set(Math.sin(a) * (0.25 + v * out), 0.08 + 0.45 * out * rnd(i, 4), Math.cos(a) * (0.25 + v * out)); else { const d = i % 2 ? 1 : -1, x = d * (0.1 + v * 1.5 * out), z = -0.3 * rnd(i, 5); _v.set(x * cy + z * sy, (rnd(i, 4) - 0.5) * 0.7, -x * sy + z * cy); }
        s.puffs.setMatrixAt(i, _m.compose(_v, _q.setFromEuler(_e.set(a, a * 1.7 + el, 0)), _s.setScalar((0.35 + 0.75 * out) * (0.7 + 0.6 * rnd(i, 6)) * (low ? s.size : 0.85))));
      }
      s.puffs.instanceMatrix.needsUpdate = true;
    }
  }
  /** Cuồng tốc và Xung phong: ống gió theo người suốt lúc còn chạy nhanh, bóng mờ sau lưng, nón gió phía trước. */
  private drawRush(time: number, eye: Character | null, calm: boolean, alpha: number, using: (c: Character) => boolean) {
    const G = BEAST_FX.gust, R = BEAST_FX.ram;
    for (const g of this.gusts) {
      const c = g.c;
      if (!c) { g.tube.visible = false; continue; }
      if (!g.off && time - g.at > 0.05 && !using(c)) g.off = time;
      if (!c.alive || time < g.at || (g.off && time - g.off > G.fade)) { g.c = null; g.tube.visible = false; continue; }
      const run = Math.min(1, Math.max(0, (c.hSpeed() - 1.5) / 4)), inside = c === eye, u = g.tube.material.uniforms, big = ZOMBIES[g.ghosts ? 'mutant' : 'armored'].look.scale[0];
      g.tube.visible = run > 0.02;
      if (g.ghosts && !inside && !calm && !g.off && run > 0.3 && time >= g.next) { g.next = Math.max(g.next, time - 0.05) + BEAST_FX.ghost.every; this.ghosts.leave(this.skinOf(c), 'mutant', HUE.mutant, c.pos, time, BEAST_FX.ghost.life, 0, 0.4); }
      if (!g.tube.visible) continue;
      const vx = c.vel.x / (c.hSpeed() || 1), vz = c.vel.z / (c.hSpeed() || 1), off = inside ? 0.9 : -0.6;
      g.tube.position.copy(c.prevPos).lerp(c.pos, alpha); g.tube.position.x += vx * off; g.tube.position.z += vz * off; g.tube.position.y += inside ? 1.5 : 1.0;
      g.tube.rotation.y = Math.atan2(-vx, -vz);   // vệt chạy từ trước ra sau người
      g.tube.scale.set(inside ? 1.05 : 0.66 * big, inside ? 0.92 : 1.02, inside ? 4.4 : 3);
      u.time.value = calm ? 0.2 : time * 0.8; u.fade.value = g.off ? (time - g.off) / G.fade : 0; u.gain.value = run * Math.min(1, (time - g.at) / 0.12) * (inside ? 0.4 : 0.85) * (calm ? 0.4 : 1);
    }
    for (const r of this.rams) {
      const c = r.c;
      if (!c) { r.mesh.visible = false; continue; }
      if (!r.off && time - r.at > 0.05 && !using(c)) r.off = time;
      if (!c.alive || time < r.at || (r.off && time - r.off > R.close)) { r.c = null; r.mesh.visible = false; continue; }
      const u = r.mesh.material.uniforms, inside = c === eye;
      r.mesh.visible = true;
      r.mesh.position.copy(c.prevPos).lerp(c.pos, alpha); r.mesh.position.y += (inside ? 1.5 : 1.02) - 0.4 * c.crouchAmt;
      r.mesh.rotation.set(0, c.yaw, 0); r.mesh.scale.set(inside ? 1.15 : 1.05, inside ? 0.95 : 1.12, 1.2 + 0.06 * Math.sin(time * 27));
      u.time.value = calm ? 0.1 : time; u.grow.value = Math.min(1, (time - r.at) / R.open); u.fade.value = r.off ? (time - r.off) / R.close : 0; u.inside.value = inside ? 1 : 0; u.gain.value = (inside ? 0.7 : 1) * (calm ? 0.45 : 1);
    }
  }
}
const _e2 = new THREE.Vector3();
