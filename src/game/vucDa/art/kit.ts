import * as THREE from 'three';
import { flameNoise, PREMULTIPLIED } from '../../../world/flame';
import type { Breath, Puff } from '../breath';
import { Crowd, LEAST, WEIGHT, type Spot } from './crowd';
import { BOLT_FS, BOLT_VS, DECAL_FS, DECAL_VS, SLASH_FS, SLASH_VS, SPARK_FS, SPARK_VS, SPRITE_FS, SPRITE_VS, WALL_FS, WALL_VS } from './shaders';
import { SOLIDS, solidMaterial, type SolidKind } from './solids';

/**
 * Bộ bút vẽ hiệu ứng chiêu của Vượt ải. Hai cách vẽ:
 *  - Vẽ lại mỗi khung (vết sàn, vệt chém, tia, màn đứng, hình quay mặt, khối đá): gọi hàm trong lúc diễn, hết gọi là hết hiện.
 *    Nhờ vậy hình luôn khớp giờ của luật, chiêu bị huỷ thì hiệu ứng mất ngay, máy chủ và máy khách vẽ như nhau.
 *  - Thả một lần (tia lửa, khói): card đồ họa tự tính đường bay.
 * Mỗi loại một lệnh vẽ, bộ nhớ cấp sẵn.
 */
export type RGB = number;
export interface V3 { x: number; y: number; z: number }
export const DECAL = { crack: 0, claw: 1, burn: 2, frost: 3, acid: 4, shade: 5, shock: 6, volt: 7, eclipse: 8, rune: 9, sun: 10, mud: 11 } as const;
export const SLASH = { blade: 0, flame: 1, volt: 2, gust: 3 } as const;
export const WALL = { flame: 0, volt: 1, snow: 2, soul: 3, earth: 4, wave: 5, light: 6 } as const;
export const SPRITE = { glow: 0, flare: 1, soul: 2, sun: 3, moon: 4, ring: 5, eclipse: 6, bubble: 7, charm: 8 } as const;
export type DecalKind = keyof typeof DECAL; export type SlashKind = keyof typeof SLASH; export type WallKind = keyof typeof WALL; export type SpriteKind = keyof typeof SPRITE;

/** Vết sàn. `len` có: dải từ (x, z) đi theo yaw; không có: hình tròn bán kính r. */
export interface DecalOpt { x: number; y: number; z: number; yaw?: number; r: number; len?: number; /** Góc mở của quạt / cung (rad). */ arc?: number; /** Bán kính trong (m). */ r0?: number; seed?: number; /** Phần đã lan ra 0…1. */ grow?: number; k?: number; hot: RGB; /** Độ chói của phần nóng. */ heat?: number; body: RGB; /** Tham số riêng: số rãnh vuốt, số tia nắng, độ dày bụi. */ n?: number }
export interface SlashOpt { x: number; y: number; z: number; r: number; /** Bề dày vệt (m). */ w: number; from: number; to: number; /** Hướng nhìn của mặt chém, nghiêng quanh trục trước, ngả quanh trục ngang. */ yaw: number; roll?: number; pitch?: number; head: number; tail?: number; k?: number; seed?: number; hot: RGB; body: RGB }
export interface BoltOpt { w: number; jag?: number; k?: number; seed?: number; /** Phần đã phóng tới 0…1. */ reach?: number; /** true: luồng sáng liền; false: sét. */ beam?: boolean; hot: RGB; body: RGB; /** Độ che nền của luồng. */ solid?: number }
export interface WallOpt { x: number; y: number; z: number; yaw: number; /** Cung bán kính r mở `arc`, hoặc đoạn thẳng dài `len` theo hướng yaw. */ r?: number; arc?: number; len?: number; h: number; lean?: number; k?: number; up?: number; seed?: number; hot: RGB; heat?: number; body: RGB }
export interface SpriteOpt { size: number; k?: number; seed?: number; spin?: number; dir?: V3; stretch?: number; hot: RGB; body: RGB }
export interface SparkOpt { n: number; speed: number; /** Độ toả quanh hướng chính 0…1; 1: mọi phía. */ spread?: number; dir?: V3; size?: number; life?: number; grav?: number; drag?: number; trail?: number; hex: RGB; /** Bán kính vùng sinh hạt (m). */ area?: number; floor?: number }
export interface SolidOpt { /** Nhân độ sáng của màu: mỗi khối đậm nhạt một chút cho khỏi đều như nhựa. */ tone?: number; x: number; y: number; z: number; s: number | [number, number, number]; rx?: number; ry?: number; rz?: number; hex: RGB; /** Màu và độ tự sáng ở rìa. */ glow?: RGB; heat?: number; q?: THREE.Quaternion }

/** Số giả ngẫu nhiên cố định theo hạt giống: hai máy cùng một chiêu thì ra cùng một hình. */
export const rnd = (seed: number, i = 0) => { const v = Math.sin(seed * 12.9898 + i * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); };
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Đoạn 0…1 mượt giữa a và b. */
export const span = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Lên nhanh, giữ, rồi tắt: đậm nhạt của một hiệu ứng theo tuổi. */
export const fade = (age: number, up: number, hold: number, down: number) => (age < 0 ? 0 : Math.min(1, age / Math.max(1e-3, up)) * (1 - span(age, up + hold, up + hold + down)));
/** Bật ra nhanh rồi chậm dần. */
export const ease = (k: number) => 1 - (1 - clamp(k)) ** 3;

const _c = new THREE.Color(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** Một lớp nhân bản: mỗi bản `vecs` nhóm bốn số, ghi lại từ đầu mỗi khung. */
class Layer {
  readonly mesh: THREE.Mesh; readonly a: Float32Array; n = 0; private shown = 0;
  private readonly buf: THREE.InstancedInterleavedBuffer; private readonly geo = new THREE.InstancedBufferGeometry(); readonly mat: THREE.ShaderMaterial; readonly w: number;
  constructor(name: string, base: THREE.BufferGeometry, readonly max: number, attrs: string[], vertexShader: string, fragmentShader: string, order: number, floor = false) {
    this.w = attrs.length * 4; this.a = new Float32Array(max * this.w); this.buf = new THREE.InstancedInterleavedBuffer(this.a, this.w); this.buf.setUsage(THREE.DynamicDrawUsage);
    this.geo.index = base.index; this.geo.setAttribute('position', base.attributes.position); attrs.forEach((n, i) => this.geo.setAttribute(n, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4))); this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({ ...PREMULTIPLIED, side: THREE.DoubleSide, forceSinglePass: true, uniforms: { uTime: { value: 0 }, uNoise: { value: flameNoise() } }, vertexShader, fragmentShader, ...(floor ? { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 } : {}) });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.name = `chieu-${name}`; this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.mesh.userData.noBulletHoles = true;
  }
  /** Chỗ ghi của bản kế; hết chỗ thì bỏ (−1). */
  slot() { return this.n < this.max ? this.n++ * this.w : -1; }
  rgb(o: number, hex: number, k: number, w: number) { _c.setHex(hex); const a = this.a; a[o] = _c.r * k; a[o + 1] = _c.g * k; a[o + 2] = _c.b * k; a[o + 3] = w; }
  flush(t: number, warm: boolean) {
    if (warm && !this.n) this.n = 1;
    this.mat.uniforms.uTime.value = t; this.mesh.visible = this.n > 0; this.geo.instanceCount = this.n;
    if (this.n || this.shown) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, Math.max(1, this.n) * this.w); this.buf.needsUpdate = true; }
    this.shown = this.n; this.n = 0;
  }
  dispose() { this.geo.dispose(); this.mat.dispose(); }
}
/** Dải phẳng u 0…1 chia `nu` đoạn, v từ v0 tới 1. */
function strip(nu: number, nv: number, v0 = 0): THREE.BufferGeometry {
  const P: number[] = [], I: number[] = [];
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(i / nu, v0 + ((1 - v0) * j) / nv, 0); if (i < nu && j < nv) { const a = i * (nv + 1) + j, b = a + nv + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3)).setIndex(I);
}

class Solid {
  readonly mesh: THREE.InstancedMesh; readonly glow: THREE.InstancedBufferAttribute; n = 0;
  constructor(kind: SolidKind, mat: THREE.Material) {
    const d = SOLIDS[kind], g = d.build(); this.glow = new THREE.InstancedBufferAttribute(new Float32Array(d.max * 4), 4); this.glow.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aGlow', this.glow);
    this.mesh = new THREE.InstancedMesh(g, mat, d.max); this.mesh.name = `chieu-${kind}`; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.setColorAt(0, _c.setHex(0xffffff)); this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.count = 0; this.mesh.castShadow = !!d.shadow; this.mesh.receiveShadow = !!d.shadow; this.mesh.userData.noBulletHoles = true;
  }
  flush(warm: boolean) {
    if (warm && !this.n) { this.mesh.setMatrixAt(0, _m.makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -300, 0)); this.n = 1; }
    const on = this.n > 0; this.mesh.visible = on; this.mesh.count = this.n;
    if (on) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; this.glow.needsUpdate = true; } this.n = 0;
  }
}

const SPARKS = 900, SW = 16;

export class Brush {
  readonly root = new THREE.Group();
  /** Giây của trận ở khung đang vẽ. */ t = 0; /** Giây của khung. */ dt = 0;
  /** Giảm hiệu ứng: nửa số hạt. */ calm = false;
  private readonly decals = new Layer('san', new THREE.PlaneGeometry(2, 2), 144, ['aPos', 'aBox', 'aAct', 'aHot', 'aBody'], DECAL_VS, DECAL_FS, 3, true);
  private readonly slashes = new Layer('chem', strip(44, 3), 96, ['aC', 'aQ', 'aArc', 'aRun', 'aHot', 'aBody'], SLASH_VS, SLASH_FS, 7);
  private readonly bolts = new Layer('tia', strip(26, 2, -1), 192, ['aA', 'aB', 'aAct', 'aHot', 'aBody'], BOLT_VS, BOLT_FS, 8);
  private readonly walls = new Layer('man', strip(56, 6), 72, ['aPos', 'aBox', 'aAct', 'aHot', 'aBody'], WALL_VS, WALL_FS, 6);
  private readonly sprites = new Layer('hinh', new THREE.PlaneGeometry(2, 2), 240, ['aPos', 'aAct', 'aDir', 'aHot', 'aBody'], SPRITE_VS, SPRITE_FS, 7);
  private readonly solids = {} as Record<SolidKind, Solid>;
  private readonly spark = new Layer('lua', new THREE.PlaneGeometry(2, 2), SPARKS, ['aPos', 'aVel', 'aTint', 'aAct'], SPARK_VS, SPARK_FS, 8);
  /** Màn diễn ngắn tự chạy sau khi được gọi, không cần ai gọi lại mỗi khung. */ private plays: { at: number; life: number; tag: string | null; draw(age: number): void }[] = [];
  /** Chia sáng khi nhiều ấn của mình cùng chạy. */ private readonly crowd = new Crowd(); private tag: string | null = null; private dim = 1; private spill = 1;
  private sparkAt = 0; private sparkEnd = -1; private sparkBuf: THREE.InstancedInterleavedBuffer;

  constructor(private readonly breath: Breath) {
    const mat = solidMaterial(); this.root.name = 'chieu';
    for (const k of Object.keys(SOLIDS) as SolidKind[]) { const s = this.solids[k] = new Solid(k, mat); this.root.add(s.mesh); }
    for (const l of [this.decals, this.slashes, this.bolts, this.walls, this.sprites, this.spark]) this.root.add(l.mesh);
    for (let i = 0; i < SPARKS; i++) this.spark.a[i * SW + 3] = -99;
    this.sparkBuf = (this.spark.mesh.geometry.getAttribute('aPos') as THREE.InterleavedBufferAttribute).data as THREE.InstancedInterleavedBuffer;
  }
  begin(t: number, dt: number, calm: boolean) {
    this.t = t; this.dt = dt; this.calm = calm;
    this.crowd.step(t, dt);
    const now = this.plays; this.plays = [];   // màn diễn gọi thêm màn khác trong lúc vẽ thì rơi vào danh sách mới, không bị mất
    for (const p of now) {
      const age = t - p.at; if (age > p.life || age < -4) continue; this.plays.push(p); if (age < 0) continue;
      this.tag = p.tag; this.dim = this.crowd.share(p.tag); this.spill = Math.max(LEAST, this.dim); p.draw(age);
    }
    this.tag = null; this.dim = 1; this.spill = 1;
  }
  /** Các hình gọi từ đây là của ấn `id` ở mắt chính mình, sáng theo {@link Crowd}; `null`: hình thường, luôn sáng trọn. */
  focus(id: string | null, weight: number = WEIGHT.auto, spot: Spot = 'me') { this.tag = id; this.spill = id === null ? 1 : this.crowd.enter(id, weight, spot, this.t); }
  /** Diễn `draw(tuổi)` trong `life` giây, bắt đầu sau `wait` giây. */
  play(life: number, draw: (age: number) => void, wait = 0) { if (this.plays.length >= 240) return; this.plays.push({ at: this.t + wait, life, tag: this.tag, draw }); if (this.tag !== null) this.crowd.hold(this.tag, this.t + wait + life); }
  /** Bỏ mọi màn diễn đang chạy (sang ải, dựng lại trận). */
  clear() { this.plays.length = 0; this.crowd.clear(); }
  /** Đẩy mọi thứ đã vẽ lên card. `warm`: vẽ mỗi loại một bản lúc màn chờ còn che để dịch sẵn shader. */
  end(warm: boolean) {
    for (const l of [this.decals, this.slashes, this.bolts, this.walls, this.sprites]) l.flush(this.t, warm);
    for (const k in this.solids) this.solids[k as SolidKind].flush(warm);
    const m = this.spark.mesh; m.visible = warm || this.t < this.sparkEnd; (m.geometry as THREE.InstancedBufferGeometry).instanceCount = SPARKS; this.spark.mat.uniforms.uTime.value = this.t;
  }
  dispose() { for (const l of [this.decals, this.slashes, this.bolts, this.walls, this.sprites, this.spark]) l.dispose(); for (const k in this.solids) { const m = this.solids[k as SolidKind].mesh; m.geometry.dispose(); m.dispose(); } }

  // ── Vẽ lại mỗi khung ──
  decal(kind: DecalKind, o: DecalOpt) {
    const k = (o.k ?? 1) * this.dim, i = k > 0.004 ? this.decals.slot() : -1; if (i < 0) return; const a = this.decals.a;
    a[i] = o.x; a[i + 1] = o.y + 0.012 + (this.decals.n % 14) * 0.0022; a[i + 2] = o.z; a[i + 3] = o.yaw ?? 0;
    a[i + 4] = o.r; a[i + 5] = o.len ?? -1; a[i + 6] = o.arc === undefined ? 4 : o.arc / 2; a[i + 7] = o.r0 ? o.r0 / o.r : 0;
    a[i + 8] = DECAL[kind]; a[i + 9] = rnd(o.seed ?? 1) ; a[i + 10] = o.grow ?? 1; a[i + 11] = Math.min(1, k); this.decals.rgb(i + 12, o.hot, 1, o.heat ?? 1); this.decals.rgb(i + 16, o.body, 1, o.n ?? 1);
  }
  slash(kind: SlashKind, o: SlashOpt) {
    const k = (o.k ?? 1) * this.dim, i = k > 0.004 && o.head > 0 ? this.slashes.slot() : -1; if (i < 0) return; const a = this.slashes.a; _q.setFromEuler(_e.set(o.pitch ?? 0, o.yaw, o.roll ?? 0, 'YXZ'));
    a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.z; a[i + 3] = o.r; a[i + 4] = _q.x; a[i + 5] = _q.y; a[i + 6] = _q.z; a[i + 7] = _q.w; a[i + 8] = o.from; a[i + 9] = o.to; a[i + 10] = o.w; a[i + 11] = SLASH[kind];
    a[i + 12] = o.head; a[i + 13] = o.tail ?? 0.8; a[i + 14] = k; a[i + 15] = rnd(o.seed ?? 1); this.slashes.rgb(i + 16, o.hot, 1, 0); this.slashes.rgb(i + 20, o.body, 1, 0);
  }
  bolt(p: V3, q: V3, o: BoltOpt) {
    const k = (o.k ?? 1) * this.dim, i = k > 0.004 ? this.bolts.slot() : -1; if (i < 0) return; const a = this.bolts.a;
    a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = o.w; a[i + 4] = q.x; a[i + 5] = q.y; a[i + 6] = q.z; a[i + 7] = o.jag ?? (o.beam ? 0 : 0.5);
    a[i + 8] = o.beam ? 1 : 0; a[i + 9] = rnd(o.seed ?? 1); a[i + 10] = k; a[i + 11] = o.reach ?? 1; this.bolts.rgb(i + 12, o.hot, 1, 0); this.bolts.rgb(i + 16, o.body, 1, o.solid ?? 0);
  }
  wall(kind: WallKind, o: WallOpt) {
    const k = (o.k ?? 1) * this.dim, i = k > 0.004 ? this.walls.slot() : -1; if (i < 0) return; const a = this.walls.a;
    a[i] = o.x; a[i + 1] = o.y; a[i + 2] = o.z; a[i + 3] = o.yaw; a[i + 4] = o.len ?? o.r ?? 1; a[i + 5] = o.len === undefined ? o.arc ?? Math.PI * 2 : -1; a[i + 6] = o.h; a[i + 7] = o.lean ?? 0;
    a[i + 8] = WALL[kind]; a[i + 9] = rnd(o.seed ?? 1); a[i + 10] = k; a[i + 11] = o.up ?? 1; this.walls.rgb(i + 12, o.hot, 1, o.heat ?? 1); this.walls.rgb(i + 16, o.body, 1, 0);
  }
  sprite(kind: SpriteKind, x: number, y: number, z: number, o: SpriteOpt) {
    const k = (o.k ?? 1) * this.dim, i = k > 0.004 && o.size > 0.001 ? this.sprites.slot() : -1; if (i < 0) return; const a = this.sprites.a, d = o.dir;
    a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = o.size; a[i + 4] = SPRITE[kind]; a[i + 5] = rnd(o.seed ?? 1); a[i + 6] = k; a[i + 7] = o.spin ?? 0; a[i + 8] = d?.x ?? 0; a[i + 9] = d?.y ?? 0; a[i + 10] = d?.z ?? 0; a[i + 11] = o.stretch ?? 0;
    this.sprites.rgb(i + 12, o.hot, 1, 0); this.sprites.rgb(i + 16, o.body, 1, 0);
  }
  solid(kind: SolidKind, o: SolidOpt) {
    const l = this.solids[kind]; if (l.n >= SOLIDS[kind].max) return; const i = l.n++, s = o.s, g = l.glow.array as Float32Array;
    if (typeof s === 'number') _s.setScalar(Math.max(1e-4, s)); else _s.set(Math.max(1e-4, s[0]), Math.max(1e-4, s[1]), Math.max(1e-4, s[2]));
    if (this.dim < 1) _s.multiplyScalar(Math.sqrt(this.dim));   // khối đặc không trong suốt được nên thu nhỏ lại
    l.mesh.setMatrixAt(i, _m.compose(_p.set(o.x, o.y, o.z), o.q ?? _q.setFromEuler(_e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')), _s)); _c.setHex(o.hex); if (o.tone) _c.multiplyScalar(o.tone); l.mesh.setColorAt(i, _c); _c.setHex(o.glow ?? 0);
    g[i * 4] = _c.r; g[i * 4 + 1] = _c.g; g[i * 4 + 2] = _c.b; g[i * 4 + 3] = o.glow === undefined ? 0 : o.heat ?? 1;
  }

  // ── Thả một lần ──
  /** Tia lửa: vệt sáng mảnh bay theo quán tính, rơi rồi nảy nhẹ. */
  sparks(x: number, y: number, z: number, o: SparkOpt) {
    const n = Math.ceil(o.n * (this.calm ? 0.45 : 1) * this.spill), a = this.spark.a, d = o.dir ?? { x: 0, y: 1, z: 0 }, w = o.spread ?? 0.8, L = Math.hypot(d.x, d.y, d.z) || 1; _c.setHex(o.hex);
    for (let j = 0; j < n; j++) {
      const i = this.sparkAt * SW, u = Math.random() * 6.283, c = Math.random() * 2 - 1, s = Math.sqrt(1 - c * c), v = o.speed * (0.35 + 0.65 * Math.random()), life = (o.life ?? 0.6) * (0.6 + 0.6 * Math.random()), R = (o.area ?? 0) * Math.sqrt(Math.random()), b = Math.random() * 6.283;
      a[i] = x + Math.cos(b) * R; a[i + 1] = y; a[i + 2] = z + Math.sin(b) * R; a[i + 3] = this.t; a[i + 4] = ((d.x / L) * (1 - w) + Math.cos(u) * s * w) * v; a[i + 5] = ((d.y / L) * (1 - w * 0.6) + c * w * 0.6) * v; a[i + 6] = ((d.z / L) * (1 - w) + Math.sin(u) * s * w) * v; a[i + 7] = life;
      a[i + 8] = _c.r * 1.6; a[i + 9] = _c.g * 1.6; a[i + 10] = _c.b * 1.6; a[i + 11] = (o.size ?? 0.03) * (0.6 + 0.7 * Math.random()); a[i + 12] = o.grav ?? 9; a[i + 13] = o.drag ?? 1.2; a[i + 14] = o.trail ?? 0.05; a[i + 15] = o.floor ?? -99;
      this.sparkBuf.addUpdateRange(i, SW); this.sparkAt = (this.sparkAt + 1) % SPARKS; this.sparkEnd = Math.max(this.sparkEnd, this.t + life);
    }
    this.sparkBuf.needsUpdate = true;
  }
  /** Khói, lửa, sương mềm. `v`: vận tốc đầu của cả cụm. */
  smoke(what: Puff, x: number, y: number, z: number, n: number, speed: number, size: number, life: number, v?: V3) { this.breath.puff(what, x, y, z, this.t, Math.ceil(n * (this.calm ? 0.5 : 1) * this.spill), speed, size, life, v); }
  /** Số lần xảy ra trong khung này của việc lặp `rate` lần mỗi giây. */
  often(rate: number) { const k = rate * this.dt * (this.calm ? 0.5 : 1); return Math.floor(k) + (Math.random() < k % 1 ? 1 : 0); }
}
