import * as THREE from 'three';
import { armorCarving } from '../models';
import type { XYZ } from '../sculpt';
import type { BossPose } from '../zodiac';

/**
 * Khung xương dùng chung cho Tý, Sửu, Dần, Mão (thú bốn chân đứng dậy được) và Tỵ (chỉ dùng phần khuôn).
 * Da và giáp nặn bằng {@link armorCarving} ở tư thế gốc (bốn chân, mặt nhìn −Z) rồi gắn vào xương: da khớp chuyển mềm, giáp theo đúng một xương,
 * nên không hở khớp và cả con chỉ tốn vài lượt vẽ. Xương nằm phẳng dưới gốc: vị trí và hướng của mỗi xương tính thẳng trong hệ trục thân.
 */
export type Nan = InstanceType<ReturnType<typeof armorCarving>>;
export const clamp = (k: number, a = 0, b = 1) => Math.min(b, Math.max(a, k));
export const ease = (k: number) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const span = (t: number, a: number, b: number) => ease((t - a) / (b - a));
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
export const SIDES = [-1, 1] as const;

const V = () => new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _f = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _eu = new THREE.Euler(0, 0, 0, 'YXZ');
/** Quay theo đầu ngẩng (x), quay trái (y), nghiêng (z), thứ tự YXZ. */
export const quay = (out: THREE.Quaternion, x: number, y = 0, z = 0) => out.setFromEuler(_eu.set(x, y, z, 'YXZ'));

interface Khuon { layer: string; light: string; bones: number[]; r: number; at: THREE.Vector3; carve: Nan }
/** Xương: vị trí ở tư thế gốc, thêm tên xương cha nếu nó chỉ đi theo cha. */
export type Bind = Record<string, [number, number, number, string?]>;

export class Khung {
  readonly root = new THREE.Group();
  readonly bone: Record<string, THREE.Bone> = {};
  readonly bind: Record<string, THREE.Vector3> = {};
  readonly follow: [string, string][] = [];
  readonly meshes: Record<string, THREE.SkinnedMesh[]> = {};
  readonly lights: Record<string, THREE.MeshBasicMaterial> = {};
  metal!: THREE.MeshStandardMaterial;
  private readonly names: string[];
  private skeleton: THREE.Skeleton;
  private molds: Khuon[] = [];
  private readonly Carving: ReturnType<typeof armorCarving>;
  constructor(readonly name: string, private readonly rig: Bind, carving?: ReturnType<typeof armorCarving>) {
    this.Carving = carving ?? armorCarving('vuot-ai-' + name);
    this.names = Object.keys(rig);
    for (const k of this.names) {
      const [x, y, z, up] = rig[k], b = new THREE.Bone();
      b.name = k; b.position.set(x, y, z); this.bone[k] = b; this.bind[k] = new THREE.Vector3(x, y, z); this.root.add(b);
      if (up) this.follow.push([k, up]);
    }
    this.skeleton = new THREE.Skeleton(this.names.map((k) => this.bone[k]), this.names.map((k) => new THREE.Matrix4().makeTranslation(-this.bind[k].x, -this.bind[k].y, -this.bind[k].z)));
  }
  /** Mở một mảng nặn thuộc lớp `layer`. Toạ độ tính từ `at` (mặc định: xương đầu tiên). Nhiều xương: da chuyển mềm qua từng khớp trong bán kính `r`. */
  part(layer: string, bones: string | string[], o: { light?: string; r?: number; at?: XYZ } = {}): Nan {
    const list = typeof bones === 'string' ? [bones] : bones, carve = new this.Carving();
    this.molds.push({ layer, light: o.light ?? '', bones: list.map((k) => { const i = this.names.indexOf(k); if (i < 0) throw new Error('không có xương ' + k); return i; }), r: o.r ?? 0.4, at: o.at ? new THREE.Vector3(...o.at) : this.bind[list[0]], carve });
    return carve;
  }
  /** Gộp mọi mảng cùng lớp, cùng vật liệu vào một lưới gắn xương. */
  done(): this {
    const groups = new Map<string, Khuon[]>();
    for (const m of this.molds) { const k = m.layer + '|' + m.light; if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(m); }
    for (const [key, list] of groups) {
      const [layer, light] = key.split('|'), P: number[] = [], N: number[] = [], C: number[] = [], I: number[] = [], SI: number[] = [], SW: number[] = [];
      for (const m of list) {
        const o = m.carve.mesh(), g = o.geometry, p = g.attributes.position, base = P.length / 3;
        this.metal ??= o.material as THREE.MeshStandardMaterial;
        for (let i = 0; i < p.count; i++) {
          _a.fromBufferAttribute(p, i).add(m.at); P.push(_a.x, _a.y, _a.z);
          N.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); C.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i));
          this.weigh(_a, m, SI, SW);
        }
        for (const i of g.index!.array) I.push(base + i);
        g.dispose();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); geo.setIndex(I);
      this.hang(layer, light, geo);
    }
    this.molds = [];
    // Vân sứt mẻ của giáp than giống con lợn.
    const old = this.metal.onBeforeCompile;
    this.metal.onBeforeCompile = (s, r) => { old.call(this.metal, s, r); s.defines = { ...s.defines, BOAR_ARMOR: 1 }; };
    return this;
  }
  /** Trọng số dọc chuỗi khớp: qua mặt phân giác của mỗi khớp thì chuyển dần sang xương sau. */
  private weigh(p: THREE.Vector3, m: Khuon, SI: number[], SW: number[]) {
    const n = m.bones.length, w: [number, number][] = []; let keep = 1;
    for (let i = 0; i < n; i++) {
      let next = 0;
      if (i + 1 < n) {
        const at = this.bind[this.names[m.bones[i + 1]]], from = this.bind[this.names[m.bones[i]]];
        _b.subVectors(at, from).normalize();
        if (i + 2 < n) _b.add(_c.subVectors(this.bind[this.names[m.bones[i + 2]]], at).normalize()).normalize();
        next = ease((_c.subVectors(p, at).dot(_b) / m.r + 1) / 2);
      }
      w.push([m.bones[i], keep * (1 - next)]); keep *= next;
    }
    w.sort((a, b) => b[1] - a[1]); const sum = w.slice(0, 4).reduce((s, q) => s + q[1], 0) || 1;
    for (let i = 0; i < 4; i++) { SI.push(w[i]?.[0] ?? 0); SW.push((w[i]?.[1] ?? 0) / sum); }
  }
  private hang(layer: string, light: string, geo: THREE.BufferGeometry, mat?: THREE.Material) {
    if (light && !this.lights[light]) { const m = this.lights[light] = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }); m.name = 'light'; }
    const mesh = new THREE.SkinnedMesh(geo, mat ?? (light ? this.lights[light] : this.metal));
    mesh.name = layer; mesh.bind(this.skeleton, new THREE.Matrix4()); mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 16);
    mesh.castShadow = mesh.receiveShadow = !light && !mat; mesh.userData.noBulletHoles = true;
    (this.meshes[layer] ??= []).push(mesh); this.root.add(mesh);
  }
  /** Bản dùng chung lưới, xương và đèn riêng (mỗi trận một bản). `ghost`: chỉ lấy các lớp này, vẽ bằng vật liệu đó. */
  twin(ghost?: { layers: string[]; mat: THREE.Material }): Khung {
    const k = new Khung(this.name, this.rig, this.Carving); k.metal = this.metal.clone(); k.metal.onBeforeCompile = this.metal.onBeforeCompile; k.metal.customProgramCacheKey = this.metal.customProgramCacheKey;
    for (const [layer, list] of Object.entries(this.meshes)) {
      if (ghost && !ghost.layers.includes(layer)) continue;
      for (const m of list) { const light = Object.keys(this.lights).find((n) => this.lights[n] === m.material) ?? ''; if (!ghost || !light) k.hang(layer, light, m.geometry, ghost?.mat); }
    }
    return k;
  }
  show(layer: string, on: boolean) { const l = this.meshes[layer]; if (l) for (const m of l) m.visible = on; }
  light(name: string, k: number) { this.lights[name]?.color.setScalar(k); }
  /** Đặt xương `k` dính vào xương `up` như lúc nặn. */
  hold(k: string, up: string) { const b = this.bone[k], p = this.bone[up]; b.quaternion.copy(p.quaternion); b.position.subVectors(this.bind[k], this.bind[up]).applyQuaternion(p.quaternion).add(p.position); b.scale.set(1, 1, 1); }
  holdAll() { for (const [k, up] of this.follow) this.hold(k, up); }
  /** Gắn lại mọi xương con sau khi vừa nắn xương `up`. */
  tow(up: string) { for (const [k, p] of this.follow) if (p === up) { this.hold(k, up); this.tow(k); } }
  /** Dời xương theo hệ trục riêng của nó, rồi quay thêm. */
  nudge(k: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { const b = this.bone[k]; b.position.add(_a.set(x, y, z).applyQuaternion(b.quaternion)); if (rx || ry || rz) b.quaternion.multiply(quay(_q, rx, ry, rz)); return b; }
}

/** Trục: x theo khúc xương, y theo trục bản lề. */
function basis(d: THREE.Vector3, n: THREE.Vector3, out: THREE.Quaternion) { _d.copy(d).normalize(); _e.copy(n).normalize(); _f.crossVectors(_d, _e).normalize(); _e.crossVectors(_f, _d); return out.setFromRotationMatrix(_m.makeBasis(_d, _e, _f)); }
/** Chi hai khúc: gốc vai / háng, khớp gập, cổ tay / khuỷu chân sau. Độ dài khúc giữ nguyên, không co giãn. */
export class Chi {
  readonly len: number;
  private readonly a: number; private readonly b: number; private readonly qa = new THREE.Quaternion(); private readonly qb = new THREE.Quaternion();
  constructor(k: Khung, readonly up: string, readonly lo: string, readonly end: string) {
    const u = new THREE.Vector3().subVectors(k.bind[lo], k.bind[up]), l = new THREE.Vector3().subVectors(k.bind[end], k.bind[lo]), n = new THREE.Vector3().crossVectors(u, l);
    this.a = u.length(); this.b = l.length(); this.len = this.a + this.b; basis(u, n, this.qa).invert(); basis(l, n, this.qb).invert();
  }
  /** `S` bị dời tới 0,3 m về phía đích khi với quá tầm (vai trượt theo). Trả hướng khúc dưới vào quaternion của xương `lo`. */
  solve(k: Khung, S: THREE.Vector3, W: THREE.Vector3, pole: THREE.Vector3, qe: THREE.Quaternion | null) {
    const up = k.bone[this.up], lo = k.bone[this.lo], end = k.bone[this.end], dir = _a.subVectors(W, S); let d = dir.length();
    if (d < 1e-4) dir.set(0, -1, 0); else dir.divideScalar(d);
    const over = clamp(d - this.len * 0.985, 0, 0.3); S.addScaledVector(dir, over); d -= over;
    d = clamp(d, Math.abs(this.a - this.b) + 0.05, this.len * 0.999);
    const cos = clamp((this.a * this.a + d * d - this.b * this.b) / (2 * this.a * d), -1, 1), sin = Math.sqrt(1 - cos * cos);
    _b.copy(pole).addScaledVector(dir, -pole.dot(dir)); if (_b.lengthSq() < 1e-6) _b.crossVectors(dir, X); _b.normalize();
    up.position.copy(S); lo.position.copy(S).addScaledVector(dir, this.a * cos).addScaledVector(_b, this.a * sin); end.position.copy(S).addScaledVector(dir, d);
    _b.subVectors(lo.position, S); _c.subVectors(end.position, lo.position); const n = _nn.crossVectors(_b, _c); _uu.copy(_b); _ll.copy(_c);
    basis(_uu, n, up.quaternion).multiply(this.qa); basis(_ll, n, lo.quaternion).multiply(this.qb);
    if (qe) end.quaternion.copy(qe);
  }
}
const _nn = V(), _uu = V(), _ll = V();

/**
 * Tư thế của thú đứng được cả bốn chân lẫn hai chân. Góc: radian, dương là ngẩng lên / quay sang trái / nghiêng. Tay chân: l trái, r phải.
 * Đích bàn tay (`x` ra ngoài, `y` cao, `z` ra trước) tính từ ngực theo hướng ngực; `g` 1: đặt xuống đất tại (gx, gz) tính từ gốc thân.
 */
export const THE = {
  x: 0, y: 3, z: 0, pit: 0, yaw: 0, rol: 0, ben: 0, twi: 0, crl: 0, nec: 0, nyw: 0, hp: 0, hy: 0, hr: 0, jaw: 0,
  lx: 1.6, ly: -1.4, lz: 1.1, la: -1.2, lb: 0, lc: 0, lf: 0, lo: 0.5, lg: 1, lgx: 1.5, lgz: 1.5, lu: 0,
  rx: 1.6, ry: -1.4, rz: 1.1, ra: -1.2, rb: 0, rc: 0, rf: 0, ro: 0.5, rg: 1, rgx: 1.5, rgz: 1.5, ru: 0,
  lfx: 1.2, lfz: -1.85, lfy: 0, lfp: 0, rfx: 1.2, rfz: -1.85, rfy: 0, rfp: 0,
};
export type The = typeof THE;
const KEYS = Object.keys(THE) as (keyof The)[];

/** Một bàn chân biết đứng yên: chạm đất thì ghim vào chỗ đó của thế giới tới khi nhấc lên bước tiếp. */
class Ban { x = 0; z = 0; yaw = 0; left = 0; dur = 0.3; up = 0; swing = false; k = 0; /** Vị trí trong hệ trục thân. */ readonly p = V(); turn = 0 }

export class Thu {
  readonly q: The; readonly goal: The; private readonly rest: The;
  readonly feet = [new Ban(), new Ban(), new Ban(), new Ban()];
  speed = 0; move = 0; run = 0; phase = 0; spin = 0;
  /** Nhún, chúi, lắc cộng thẳng vào thân (nhịp chạy, thở, rung), không qua bộ làm mềm. */
  dy = 0; dp = 0; dr = 0;
  /** Cỡ cả con (gốc thân được phóng theo số này); chân vẫn ghim đúng chỗ trong thế giới. */
  size = 1;
  private was = { x: 0, z: 0, yaw: 0, on: false }; private vx = 0; private vz = 0;
  readonly arm: Chi[]; readonly leg: Chi[]; /** Cặp tay sau (xương shL2…fiR2), chỉ Dần có. */ readonly arm2: Chi[] = [];
  private readonly sole: THREE.Vector3[]; private readonly heel: THREE.Vector3[];
  private readonly s = V(); private readonly w = V(); private readonly po = V(); private readonly qe = new THREE.Quaternion(); private readonly qn = new THREE.Quaternion(); private readonly qy = new THREE.Quaternion();
  /** `hand`, `foot`: chỗ chạm đất của bàn tay / bàn chân bên phải ở tư thế gốc. `lift`: độ nhấc chân. */
  constructor(readonly k: Khung, hand: XYZ, foot: XYZ, rest: Partial<The> = {}, readonly gait = { lift: 0.5, side: 1 }) {
    this.q = { ...THE, ...rest }; this.goal = { ...this.q }; this.rest = { ...this.q };
    this.arm = [new Chi(k, 'shL', 'elL', 'haL'), new Chi(k, 'shR', 'elR', 'haR')]; this.leg = [new Chi(k, 'hiL', 'knL', 'foL'), new Chi(k, 'hiR', 'knR', 'foR')];
    if (k.bind.shL2) this.arm2 = [new Chi(k, 'shL2', 'elL2', 'haL2'), new Chi(k, 'shR2', 'elR2', 'haR2')];
    this.sole = [new THREE.Vector3(-hand[0], hand[1], hand[2]), new THREE.Vector3(...hand), new THREE.Vector3(-foot[0], foot[1], foot[2]), new THREE.Vector3(...foot)];
    this.heel = ['haL', 'haR', 'foL', 'foR'].map((n, i) => new THREE.Vector3().subVectors(k.bind[n], this.sole[i]));
  }
  /** Trong trận: cổ nghiêng thì đầu vẫn ngang như thú thật, chỉ nghiêng đúng `hr` (người dùng 2027-01-01: chuột hay bị nghiêng đầu quá). Phim và các thế đặt riêng thì giữ nguyên dáng đã nắn. */
  private flat = 0; private level = 0;
  snap() { this.was.on = false; }
  /** Quên hết trận trước: nhịp chân, đà chạy, tư thế về như vừa nặn. */
  fresh() {
    this.snap(); this.speed = this.move = this.run = this.phase = this.spin = this.vx = this.vz = this.dy = this.dp = this.dr = this.flat = this.level = 0; Object.assign(this.q, this.rest); Object.assign(this.goal, this.rest);
    for (const b of this.feet) { b.x = b.z = b.yaw = b.left = b.up = b.k = b.turn = 0; b.dur = 0.3; b.swing = false; b.p.set(0, 0, 0); }
  }
  /** Kéo tư thế hiện tại về đích; `rate`: độ gắt. */
  blend(rate: number, dt: number) { const { q, goal } = this, k = 1 - Math.exp(-rate * dt); for (const n of KEYS) q[n] += (goal[n] - q[n]) * k; this.flat += (this.level - this.flat) * k; }
  put(o: Partial<The>) { Object.assign(this.goal, o); }
  /** Nhịp nhún theo bước chân và nhịp thở. */
  sway(t: number, quad: number, breath = 1) {
    const a = this.phase * Math.PI * 2, { move, run } = this;
    this.dy = -Math.cos(a * 2) * (0.045 + 0.075 * run) * move + Math.sin(t * 1.9) * 0.028 * breath * (1 - move);
    this.dp = (quad > 0.5 ? Math.sin(a + 0.9) * 0.085 * run : -0.03 * move * Math.cos(a * 2)) + Math.sin(t * 1.9 + 0.7) * 0.008 * breath; this.dr = Math.cos(a) * (0.035 - 0.02 * run) * move - clamp(this.spin * 0.03, -0.08, 0.08);
  }
  /** Bước chân theo quãng đường thật của gốc thân (toạ độ thế giới). `quad` 0…1: có dùng hai tay để chạy không. */
  steps(x: number, z: number, yaw: number, dt: number, quad: number) {
    const h = Math.max(dt, 1e-3), w = this.was, q = this.q, cy = Math.cos(yaw), sy = Math.sin(yaw), jump = !w.on || Math.hypot(x - w.x, z - w.z) > 5;
    const vx = jump ? 0 : (x - w.x) / h, vz = jump ? 0 : (z - w.z) / h;
    this.spin = jump ? 0 : damp(this.spin, wrap(yaw - w.yaw) / h, 10, dt);
    this.vx = jump ? 0 : damp(this.vx, vx, 14, dt); this.vz = jump ? 0 : damp(this.vz, vz, 14, dt); w.x = x; w.z = z; w.yaw = yaw; w.on = true;
    this.speed = Math.min(18, Math.hypot(this.vx, this.vz)); const walking = this.speed > 0.35;
    this.move = damp(this.move, walking ? span(this.speed, 0.2, 1.6) : 0, 12, dt); this.run = damp(this.run, span(this.speed, 4, 10), 10, dt);
    const f = 0.7 + 0.085 * this.speed, T = 1 / f, duty = mix(0.64, quad > 0.5 ? 0.34 : 0.42, this.run); if (walking) this.phase = (this.phase + dt * f) % 1;
    for (let i = 0; i < 4; i++) {
      const b = this.feet[i], hand = i < 2, left = i % 2 === 0, s = left ? -1 : 1;
      const hx = s * this.size * (hand ? (left ? q.lgx : q.rgx) : left ? q.lfx : q.rfx), hz = -this.size * (hand ? (left ? q.lgz : q.rgz) : left ? q.lfz : q.rfz);
      const wx = x + hx * cy + hz * sy, wz = z - hx * sy + hz * cy;   // chỗ chuẩn trong thế giới
      if (jump) { b.x = wx; b.z = wz; b.yaw = yaw; b.up = 0; b.swing = false; }
      // Bốn chân: đi chéo cặp, chạy thì hai chân trước rồi hai chân sau. Hai chân: so le.
      const trot = hand === left ? 0 : 0.5, leap = (hand ? 0 : 0.52) + (left ? 0.13 : 0), off = quad > 0.5 ? mix(trot, leap, this.run) : left ? 0 : 0.5, c = (this.phase + off) % 1;
      let k = 0;
      if (walking) {
        if (c >= duty) { b.swing = true; b.left = (1 - c) * T; b.dur = (1 - duty) * T; const e = b.left + duty * T * 0.5; this.glide(b, wx + this.vx * e, wz + this.vz * e, yaw + this.spin * e * 0.5, dt); k = Math.sin(Math.PI * clamp((c - duty) / (1 - duty))); }
        else b.swing = false;
      } else {
        const far = Math.hypot(b.x - wx, b.z - wz), other = this.feet[i ^ 1], mate = this.feet[i ^ 3];
        if (!b.swing && (far > 0.22 || Math.abs(wrap(b.yaw - yaw)) > 0.24) && !other.swing && (quad < 0.5 || !this.feet[i ^ 2].swing || mate.swing)) { b.swing = true; b.left = b.dur = 0.26; }
        if (b.swing) { b.left -= dt; this.glide(b, wx, wz, yaw, dt); k = Math.sin(Math.PI * clamp(b.left / b.dur)) * clamp(far * 2 + 0.35); if (b.left <= 0) { b.swing = false; k = 0; } }
      }
      b.up = damp(b.up, k * this.gait.lift * (0.55 + 0.45 * this.run) * (walking ? 1 : 0.7), 48, dt); if (!b.swing && b.up < 0.012) b.up = 0;
      b.k = damp(b.k, b.swing ? 1 : 0, 20, dt);
      const dx = (b.x - x) / this.size, dz = (b.z - z) / this.size; b.p.set(dx * cy - dz * sy, b.up / this.size, dx * sy + dz * cy); b.turn = wrap(b.yaw - yaw);
    }
  }
  private glide(b: Ban, x: number, z: number, yaw: number, dt: number) { const s1 = clamp(1 - (b.left - dt) / b.dur), s0 = clamp(1 - b.left / b.dur), k = clamp((ease(s1) - ease(s0)) / Math.max(1e-4, 1 - ease(s0))); b.x += (x - b.x) * k; b.z += (z - b.z) * k; b.yaw += wrap(yaw - b.yaw) * k; }
  /** Xoay `o` quanh hướng mặt của chính nó cho hết đổ sang bên, chỉ còn nghiêng `roll`. Mặt ngửa hoặc cúi gần thẳng đứng thì thôi dần. */
  private upright(o: THREE.Quaternion, roll: number, k: number) {
    const f = _a.set(0, 0, -1).applyQuaternion(o), w = this.flat * k * (1 - span(Math.abs(f.y), 0.82, 0.96)); if (w < 1e-3) return;
    o.slerp(quay(_q2, Math.asin(clamp(f.y, -1, 1)), Math.atan2(-f.x, -f.z), roll), w);
  }
  /** Đặt mọi xương theo `q` và chỗ đặt chân. `air`: cả thân nhấc khỏi đất (nhảy), chân co theo. */
  solve(air = 0) {
    const { q, k } = this, B = k.bone, D = k.bind;
    const set = (n: string, up: string) => B[n].position.subVectors(D[n], D[up]).applyQuaternion(B[up].quaternion).add(B[up].position);
    B.hips.position.set(q.x, q.y + air + this.dy, q.z); quay(B.hips.quaternion, q.pit + this.dp, q.yaw, q.rol + this.dr);
    set('spine', 'hips'); B.spine.quaternion.copy(B.hips.quaternion).multiply(quay(_q, q.ben * 0.5, q.twi * 0.5, q.crl * 0.5));
    set('chest', 'spine'); B.chest.quaternion.copy(B.spine.quaternion).multiply(quay(_q, q.ben * 0.5, q.twi * 0.5, q.crl * 0.5));
    set('neck', 'chest'); B.neck.quaternion.copy(B.chest.quaternion).multiply(quay(_q, q.nec, q.nyw)); this.upright(B.neck.quaternion, q.hr * 0.5, 0.5);
    set('head', 'neck'); B.head.quaternion.copy(B.neck.quaternion).multiply(quay(_q, q.hp, q.hy, q.hr)); this.upright(B.head.quaternion, q.hr, 1);
    set('jaw', 'head'); B.jaw.quaternion.copy(B.head.quaternion).multiply(quay(_q, -q.jaw));
    quay(this.qy, 0, q.yaw + q.twi * 0.8);
    for (let i = 0; i < 2; i++) {
      const L = i === 0, s = L ? -1 : 1, g = L ? q.lg : q.rg, f = this.feet[i], lift = L ? q.lu : q.ru, open = L ? q.lo : q.ro, sh = L ? 'shL' : 'shR', ha = L ? 'haL' : 'haR';
      this.s.subVectors(D[sh], D.chest).applyQuaternion(B.chest.quaternion).add(B.chest.position);
      // Đích lơ lửng theo ngực và đích đặt trên đất.
      this.w.set(s * (L ? q.lx : q.rx), L ? q.ly : q.ry, -(L ? q.lz : q.rz)).applyQuaternion(this.qy).add(B.chest.position);
      quay(_q2, -0.55 * Math.min(1, f.up * 2) - lift * 0.5, f.turn); _b.copy(this.heel[i]).applyQuaternion(_q2).add(f.p); _b.y += air + lift; this.w.lerp(_b, g);
      this.po.set(s * open, -0.25 * (1 - g), 1).applyQuaternion(this.qy);
      this.arm[i].solve(k, this.s, this.w, this.po, null);
      // Bàn tay: trên đất thì phẳng, lơ lửng thì nối tiếp cẳng tay cộng góc cổ tay.
      this.qe.copy(B[L ? 'elL' : 'elR'].quaternion).multiply(quay(_q, L ? q.la : q.ra, s * (L ? q.lb : q.rb), s * (L ? q.lc : q.rc))); B[ha].quaternion.copy(this.qe).slerp(_q2, g);
      const fi = L ? 'fiL' : 'fiR'; if (B[fi]) { set(fi, ha); B[fi].quaternion.copy(B[ha].quaternion).multiply(quay(_q, L ? q.lf : q.rf)); }
    }
    quay(this.qy, 0, q.yaw * 0.7);
    for (let i = 0; i < 2; i++) {
      const L = i === 0, s = L ? -1 : 1, f = this.feet[i + 2], hi = L ? 'hiL' : 'hiR';
      this.s.subVectors(D[hi], D.hips).applyQuaternion(B.hips.quaternion).add(B.hips.position);
      quay(this.qe, -0.8 * Math.min(1, f.up * 1.8) - air * 0.25 + (L ? q.lfp : q.rfp), f.turn); this.w.copy(this.heel[i + 2]).applyQuaternion(this.qe).add(f.p); this.w.y += air * 0.8 + (L ? q.lfy : q.rfy);
      this.po.set(s * 0.32, 0, -1).applyQuaternion(this.qy);
      this.leg[i].solve(k, this.s, this.w, this.po, this.qe);
    }
    k.holdAll();
  }
  /** Chuỗi đốt đuôi / dây: hướng gốc theo xương `from`, mỗi đốt cong thêm. */
  chain(prefix: string, n: number, from: string, pitch: number, yaw: number, curl: number, side: number, wave: number, t: number) {
    const B = this.k.bone, D = this.k.bind; this.qn.copy(B[from].quaternion).multiply(quay(_q, pitch, yaw));
    for (let i = 0; i < n; i++) {
      const b = B[prefix + i], up = i ? B[prefix + (i - 1)] : B[from];
      b.position.subVectors(D[prefix + i], i ? D[prefix + (i - 1)] : D[from]).applyQuaternion(up.quaternion).add(up.position);
      if (i) this.qn.multiply(quay(_q, curl + Math.cos(t * 1.7 - i * 0.55) * wave * 0.4, side + Math.sin(t * 1.3 - i * 0.6) * wave));
      b.quaternion.copy(this.qn); b.scale.set(1, 1, 1);
    }
  }
  /** Nắn lại tay `i` (0 trái, 1 phải) nắm lấy điểm `w`; `along`: trục cán nằm ngang lòng bàn tay. `suf` '2': cặp tay sau. */
  grip(i: 0 | 1, w: THREE.Vector3, along: THREE.Vector3, weight = 1, suf = '') {
    const k = this.k, B = k.bone, L = i === 0, s = L ? -1 : 1, e = (L ? 'L' : 'R') + suf, sh = 'sh' + e, el = 'el' + e, ha = 'ha' + e, fi = 'fi' + e; if (weight < 0.01) return;
    this.s.subVectors(k.bind[sh], k.bind.chest).applyQuaternion(B.chest.quaternion).add(B.chest.position); this.w.copy(B[ha].position).lerp(w, weight);
    quay(this.qy, 0, this.q.yaw + this.q.twi * 0.8); this.po.set(s * (suf ? 1.6 : L ? this.q.lo : this.q.ro), -0.35, suf ? -0.2 : 0.8).applyQuaternion(this.qy);
    (suf ? this.arm2 : this.arm)[i].solve(k, this.s, this.w, this.po, null);
    // Ngón chỉ theo cẳng tay nhưng vuông góc với cán.
    _uu.copy(along).normalize(); if (_uu.dot(_ll.set(1, 0, 0).applyQuaternion(B[el].quaternion)) < 0) _uu.negate();
    _ll.set(0, -1, 0).applyQuaternion(B[el].quaternion); _ll.addScaledVector(_uu, -_ll.dot(_uu)).normalize().negate(); _nn.crossVectors(_uu, _ll);
    this.qe.setFromRotationMatrix(_m.makeBasis(_uu, _ll, _nn)); if (suf) B[ha].quaternion.copy(this.qe); else B[ha].quaternion.slerp(this.qe, weight);
    if (B[fi]) { B[fi].position.subVectors(k.bind[fi], k.bind[ha]).applyQuaternion(B[ha].quaternion).add(B[ha].position); B[fi].quaternion.copy(B[ha].quaternion).multiply(quay(_q, L ? this.q.lf : this.q.rf)); }
    k.tow(sh); k.tow(el); k.tow(ha); if (B[fi]) k.tow(fi);
  }
  /** Tay sau `i` tới điểm (ngang ra ngoài, cao, ra trước) so với ngực; khuỷu chỉ ra ngoài. `la`: cổ tay, `lb`: xoay lòng bàn tay, `lf`: khép ngón. */
  reach2(i: 0 | 1, x: number, y: number, z: number, la: number, lb: number, lf: number, elbow = -0.6) {
    const k = this.k, B = k.bone, s = i ? 1 : -1, e = (i ? 'R' : 'L') + '2', sh = 'sh' + e, ha = 'ha' + e, fi = 'fi' + e;
    quay(this.qy, this.q.pit * 0.15, this.q.yaw + this.q.twi * 0.8); this.s.subVectors(k.bind[sh], k.bind.chest).applyQuaternion(B.chest.quaternion).add(B.chest.position); this.w.set(s * x, y, -z).applyQuaternion(this.qy).add(B.chest.position);
    this.po.set(s * 1.3, elbow, 0.3).applyQuaternion(this.qy); this.arm2[i].solve(k, this.s, this.w, this.po, null);
    B[ha].quaternion.copy(B['el' + e].quaternion).multiply(quay(_q, la, s * lb)); B[fi].position.subVectors(k.bind[fi], k.bind[ha]).applyQuaternion(B[ha].quaternion).add(B[ha].position); B[fi].quaternion.copy(B[ha].quaternion).multiply(quay(_q, lf));
    k.tow(sh); k.tow('el' + e); k.tow(ha); k.tow(fi);
  }
  /** Góc đầu quay về phía mục tiêu, so với hướng thân. */
  aim(b: BossPose, yaw: number, max: number) { const st = b.state; this.level = st === 'intro' || st === 'dead' || st === 'solve' || st === 'exposed' ? 0 : 1; return b.look ? clamp(wrap(Math.atan2(b.x - b.look.x, b.z - b.look.z) - yaw), -max, max) : 0; }
}

/** Nhịp của chiêu đang làm: `up` 0…1 tiến độ lấy đà (từ beatAt tới beatFire), `hit` giây từ lúc ra đòn (âm khi chưa đánh). */
const _n = { up: 0, hit: 0 };
export const nhip = (b: BossPose, t: number) => { _n.up = clamp((t - b.beatAt) / Math.max(0.2, b.beatFire - b.beatAt)); _n.hit = t - b.beatFire; return _n; };
/** Pha cần hiện: lúc biến hình lấy theo máu nếu bộ luật chưa kịp tăng số pha. */
export const phaseOf = (b: BossPose) => (b.state === 'shift' ? Math.max(b.phase || 0, b.frac <= 0.36 ? 2 : b.frac <= 0.71 ? 1 : 0) : b.phase || 0);

/** Vật liệu bóng ma: viền sáng, lõi mờ. */
export function hon(hex: number, k = 1): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, fog: false }); m.name = 'light-hon'; m.userData.surface = -1;
  const tint = new THREE.Color(hex).multiplyScalar(k); m.customProgramCacheKey = () => 'vuot-ai-hon';
  m.onBeforeCompile = (s) => {
    s.uniforms.uHon = { value: tint };
    s.fragmentShader = 'uniform vec3 uHon;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
      float vien = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 1.6);
      outgoingLight = uHon * (0.16 + 1.25 * vien);
      #include <opaque_fragment>
    `);
  };
  return m;
}

// ───────────────────────── Đồ nghề nặn ─────────────────────────

const COAL = 0x25252b, ROCK = 0x41424b, STEEL = 0x707a82, WORN = 0x938575, INK = 0x141318;
const vec = (p: XYZ) => new THREE.Vector3(...p);
const upTo = (g: THREE.BufferGeometry, axis: XYZ, at: XYZ) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec(axis).normalize())).translate(...at);
/** Bướu / bắp thịt tròn. */
export const buou = (s: Nan, c: number, at: XYZ, r: XYZ, rot: XYZ = [0, 0, 0], n = 12) => s.add(new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(...r).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...at), c);
/** Trụ dọc `axis`, tâm tại `at`. */
export const tru = (s: Nan, c: number, r0: number, r1: number, h: number, at: XYZ, axis: XYZ = [0, 1, 0], n = 16) => s.add(upTo(new THREE.CylinderGeometry(r1, r0, h, n), axis, at), c);
export const vong = (s: Nan, c: number, r: number, w: number, at: XYZ, axis: XYZ = [0, 1, 0], n = 24, m = 6) => s.add(upTo(new THREE.TorusGeometry(r, w, m, n).rotateX(Math.PI / 2), axis, at), c);
export const hop = (s: Nan, c: number, w: number, h: number, d: number, at: XYZ, rot: XYZ = [0, 0, 0]) => s.add(new THREE.BoxGeometry(w, h, d).rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...at), c);
/** Bu lông sáu cạnh trên mặt có hướng ra `out`. */
export const bulong = (s: Nan, at: XYZ, out: XYZ, r = 0.05, c = WORN) => tru(s, c, r, r, r * 1.5, at, out, 6);
/**
 * Khối tiện quanh trục: mỗi cạnh của biên dạng là một dải mặt phẳng sắc cạnh. `c` nhận (đoạn, góc 0…1) để kẻ sọc.
 * `ex`: bóp dẹt theo phương ngang thứ hai.
 */
export function tien(s: Nan, prof: [number, number][], c: number | ((i: number, u: number) => number), at: XYZ, axis: XYZ = [0, 1, 0], n = 16, ex = 1, turn = 0, arc = 1) {
  const qd = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vec(axis).normalize()), o = vec(at), seg = Math.round(n * arc);
  // Nắp tròn có tâm nằm trên trục: biên dạng đi xuống thì lật mặt để luôn nhìn ra ngoài.
  const last = prof.length - 1, flip = prof[last][1] < prof[0][1] && Math.min(prof[0][0], prof[last][0]) < 0.1; if (flip) { const f = c; prof = [...prof].reverse(); if (typeof f !== 'number') c = (i, u) => f(last - 1 - i, u); }
  const p = (i: number, j: number) => { const a = turn + (j / n) * Math.PI * 2, [r, y] = prof[i]; return new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r * ex).applyQuaternion(qd).add(o); };
  for (let i = 0; i + 1 < prof.length; i++) for (let j = 0; j < seg; j++) {
    const hex = typeof c === 'number' ? c : c(i, (j + 0.5) / n), a = p(i, j), b = p(i, j + 1), d = p(i + 1, j), e = p(i + 1, j + 1);
    if (prof[i][0] > 1e-4) s.triangle(a, d, b, hex); if (prof[i + 1][0] > 1e-4) s.triangle(b, d, e, hex);
  }
}
/** Đai giáp ôm quanh chi: hai mép vát, mặt giữa. */
export const dai = (s: Nan, c: number | ((i: number, u: number) => number), at: XYZ, axis: XYZ, r: number, h: number, t = 0.09, n = 16, ex = 1, r2 = r) =>
  tien(s, [[r - 0.04, -h / 2], [r + t * 0.6, -h / 2], [r + t, -h / 2 + t * 0.6], [r2 + t, h / 2 - t * 0.6], [r2 + t * 0.6, h / 2], [r2 - 0.04, h / 2]], c, at, axis, n, ex);
/** Tấm giáp vát cạnh theo đường biên `outline` (x theo bề ngang, y theo chiều dài `along`), mặt ngoài hướng `out`. `rise`: sống giữa gồ lên. */
export function tam(s: Nan, at: XYZ, along: XYZ, out: XYZ, w: number, thick: number, outline: [number, number][], c: number, edge = STEEL, rise = 1.35, bevel = 0.12) {
  const n = vec(out).normalize(), d = vec(along), u = d.clone().cross(n).normalize(), p = vec(at);
  let my = 0; for (const [, y] of outline) my += y / outline.length;
  const center = p.clone().addScaledVector(d, my).addScaledVector(n, rise * thick), top = outline.map(([x, y]) => p.clone().addScaledVector(u, x * w).addScaledVector(d, y).addScaledVector(n, thick * 0.6));
  const inset = top.map((a) => a.clone().lerp(center, bevel).addScaledVector(n, thick * 0.35)), base = top.map((a) => a.clone().addScaledVector(n, -thick * 1.2)), mid = base.reduce((v, b) => v.add(b), new THREE.Vector3()).divideScalar(base.length);
  for (let i = 0; i < top.length; i++) { const j = (i + 1) % top.length; s.triangle(center, inset[j], inset[i], c); s.triangle(inset[i], inset[j], top[i], edge); s.triangle(top[i], inset[j], top[j], edge); s.triangle(top[i], top[j], base[i], COAL); s.triangle(base[i], top[j], base[j], COAL); s.triangle(mid, base[i], base[j], INK); }
}
/** Phiến than sứt cạnh như giáp con lợn. */
export function than(s: Nan, at: XYZ, along: XYZ, out: XYZ, w: number, thick: number, seed: number, tones: [number, number, number] = [COAL, ROCK, 0x53545e], edge = STEEL) {
  const r = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5453; return v - Math.floor(v); }, tone = r(seed, 17), c = tone < 0.35 ? tones[0] : tone < 0.75 ? tones[1] : tones[2];
  const o = [[-0.42, 0], [-0.57, 0.51], [-0.37, 0.84], [-0.13, 0.87], [0.04, 1], [0.44, 0.73], [0.51, 0.27], [0.38, 0]].map(([x, y], i) => [x + (r(i, 1) - 0.5) * 0.16, y + (r(2, i) - 0.5) * 0.15] as [number, number]);
  tam(s, at, along, out, w, thick, o, c, r(3, 8) > 0.68 ? WORN : edge, 1.35, 0.114);
}
/** Dây xích đi qua các điểm: mắt xích xoay so le. */
export function xich(s: Nan, pts: XYZ[], r: number, c = 0x6d5a45) {
  const path = new THREE.CatmullRomCurve3(pts.map(vec)), len = path.getLength(), n = Math.max(2, Math.round(len / (r * 2.5)));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, p = path.getPointAt(u), d = path.getTangentAt(u), g = new THREE.TorusGeometry(r, r * 0.3, 4, 8).scale(1.45, 0.92, 1).rotateX(i % 2 ? Math.PI / 2 : 0);
    s.add(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(X, d)).translate(p.x, p.y, p.z), c);
  }
}
/** Vân mây cuộn nổi trên mặt phẳng dựng từ `at`, trục u, v. */
export function may(s: Nan, c: number, at: XYZ, u: XYZ, v: XYZ, r: number, sign: number, w = 0.022) {
  const o = vec(at), a = vec(u), b = vec(v), k: [number, number, number, number][] = [];
  for (let i = 0; i <= 10; i++) { const g = (6.6 * i) / 10, q = r * (0.12 + i / 10), p = o.clone().addScaledVector(a, Math.cos(g) * q).addScaledVector(b, Math.sin(g) * sign * q); k.push([p.x, p.y, p.z, w * (0.4 + i / 10)]); }
  s.sweep(c, k, [0, 1, 0], 4, 1);
}
/** Đai dẹt ôm quanh thân theo hình bầu dục tại mặt cắt z (nghiêng `lean`). */
export function thatLung(s: Nan, c: number, x: number, y: number, z: number, rx: number, ry: number, w: number, h: number, lean = 0, n = 20) {
  const k: [number, number, number, number, number][] = [];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; k.push([x + Math.sin(a) * rx, y + Math.cos(a) * ry, z + Math.cos(a) * lean, w, h]); }
  s.sweep(c, k, [0, 0, 1], 6, 1);
}
/** Mái đình cong bốn góc: `r0`…`r1` là phần từ đỉnh ra diềm, chỉ lấy nửa trái / phải khi `half` khác 0. */
export function mai(s: Nan, at: XYZ, w: number, d: number, h: number, lift: number, c: number, rim: number, half: -1 | 0 | 1 = 0, ridge = 0.12) {
  const N = 6, L = 4, o = vec(at), side: [number, number][] = [];
  for (let i = 0; i < N; i++) side.push([-1 + (2 * i) / N, -1]); for (let i = 0; i < N; i++) side.push([1, -1 + (2 * i) / N]);
  for (let i = 0; i < N; i++) side.push([1 - (2 * i) / N, 1]); for (let i = 0; i < N; i++) side.push([-1, 1 - (2 * i) / N]);
  const p = (u: number, v: number, r: number, up = 0) => { const q = ridge + (1 - ridge) * r, corner = Math.pow(Math.abs(u * v), 3) * lift * r * r * r; return new THREE.Vector3((u * q * w) / 2, h * Math.pow(Math.max(0, 1 - r), 1.45) + corner + up, (v * q * d) / 2).add(o); };
  const ok = (a: [number, number], b: [number, number]) => !half || (a[0] + b[0]) * half > -1e-6;
  for (let i = 0; i < side.length; i++) {
    const a = side[i], b = side[(i + 1) % side.length]; if (!ok(a, b)) continue;
    for (let j = 0; j < L; j++) { const r0 = j / L, r1 = (j + 1) / L, hex = i % 2 ? c : new THREE.Color(c).multiplyScalar(0.78).getHex(); s.triangle(p(...a, r0), p(...b, r0), p(...a, r1), hex); s.triangle(p(...b, r0), p(...b, r1), p(...a, r1), hex); }
    // diềm mái và mặt dưới
    const e = 0.09; s.triangle(p(...a, 1), p(...b, 1), p(...a, 1, -e), rim); s.triangle(p(...b, 1), p(...b, 1, -e), p(...a, 1, -e), rim);
    s.triangle(p(...a, 1, -e), p(...b, 1, -e), p(0, 0, 1, -e * 0.5), INK);
  }
  if (!half) hop(s, rim, w * ridge * 1.5, 0.14, d * ridge * 1.5, [at[0], at[1] + h, at[2]]);
  for (const u of SIDES) for (const v of SIDES) if (!half || u === half) s.sweep(rim, [0.15, 0.5, 0.85, 1.04].map((r, i) => { const q = p(u, v, r, 0.03 + (i === 3 ? 0.07 : 0)); return [q.x, q.y, q.z, i === 3 ? 0.012 : 0.045]; }), [0, 1, 0], 5, 2);
}

/** Bộ số trôi mềm về đích cho phần phụ của từng con. */
export class So<T extends Record<string, number>> {
  readonly q: T; readonly goal: T; private readonly keys: string[];
  constructor(readonly rest: T) { this.q = { ...rest }; this.goal = { ...rest }; this.keys = Object.keys(rest); }
  put(o: Partial<T>) { Object.assign(this.goal, o); }
  home() { Object.assign(this.goal, this.rest); }
  blend(rate: number, dt: number) { const k = 1 - Math.exp(-rate * dt), q = this.q as Record<string, number>, g = this.goal as Record<string, number>; for (const n of this.keys) q[n] += (g[n] - q[n]) * k; }
  snap() { Object.assign(this.q, this.goal); }
}

/** Phần chung của mọi hình: pha đang hiện, độ mở giáp, chốt sáng / vỡ, dịch gốc trong phim ra mắt. */
export abstract class Hinh {
  abstract readonly k: Khung;
  root!: THREE.Group;
  /** Mức đã biến sang pha 2, pha 3 (0…1); mở giáp của pha đang đánh (0…1). */
  m2 = 0; m3 = 0; open = 0; first = true; dead = 0;
  private readonly brokeAt: Record<string, number> = {};
  protected readonly lit: Record<string, number> = {};
  reset() { this.first = true; this.open = this.m2 = this.m3 = this.dead = 0; for (const k of Object.keys(this.brokeAt)) delete this.brokeAt[k]; }
  /** Tính mức biến hình và độ mở giáp, trả pha đang hiện. */
  protected begin(b: BossPose, t: number, dt: number): number {
    const ph = phaseOf(b), el = t - b.at, turn = b.state === 'shift' ? span(el, 0.25, 1.75) : 1;
    this.m2 = ph < 1 ? 0 : ph === 1 ? turn : 1; this.m3 = ph < 2 ? 0 : turn;
    this.open = damp(this.open, b.weak && b.state !== 'dead' ? 1 : 0, b.weak ? 11 : 7, dt); if (this.open < 0.004) this.open = 0;
    this.dead = b.state === 'dead' ? el : 0;
    return ph;
  }
  /** Chốt gắn trên thân: độ sáng 0…1 trôi mềm và số giây từ lúc vỡ (−1: chưa vỡ). */
  protected lock(name: string, b: BossPose, t: number, dt: number): number {
    const s = b.locks[name]; if (s === 'broken') this.brokeAt[name] ??= t; else delete this.brokeAt[name];
    this.lit[name] = damp(this.lit[name] ?? 0, s === 'lit' ? 1 : 0, 10, dt); return s === 'broken' ? t - this.brokeAt[name] : -1;
  }
  /** Độ sáng của điểm yếu đang mở: vàng cam nhấp nháy. */
  protected beat(t: number, k = 2.3) { return this.open * (k + Math.sin(t * 9) * 0.6); }
}

/**
 * Đuôi / dây nhiều đốt, lúc nặn duỗi thẳng theo +Z. Hướng tính theo góc tuyệt đối (ngang so với gốc thân, cao so với mặt đất), đốt nào chạm đất thì trườn trên mặt đất.
 * p: góc nâng ở gốc; c1, c2: nâng thêm mỗi đốt ở nửa đầu / nửa sau; y: hướng ngang ở gốc; s1, s2: bẻ ngang mỗi đốt; w: biên độ lượn.
 */
export class Duoi {
  readonly e: So<{ p: number; c1: number; c2: number; y: number; s1: number; s2: number; w: number }>;
  readonly tip = V(); /** Hướng đốt chót. */ readonly dir = V(); private readonly len: number[] = [];
  constructor(readonly k: Khung, readonly pre: string, readonly n: number, readonly from: string, readonly thick: (i: number) => number, rest: Partial<{ p: number; c1: number; c2: number; y: number; s1: number; s2: number; w: number }> = {}, last = 0.6) {
    this.e = new So({ p: 0, c1: 0, c2: 0, y: 0, s1: 0, s2: 0, w: 0.1, ...rest });
    for (let i = 0; i < n; i++) this.len.push(i + 1 < n ? k.bind[pre + (i + 1)].distanceTo(k.bind[pre + i]) : last);
  }
  put(o: Partial<{ p: number; c1: number; c2: number; y: number; s1: number; s2: number; w: number }>) { this.e.put(o); }
  update(yaw: number, t: number, floor = 0, lag = 0) {
    const { k, e: { q } } = this, B = k.bone, D = k.bind; let a = q.y + yaw, p = q.p; const pos = _a;
    pos.subVectors(D[this.pre + '0'], D[this.from]).applyQuaternion(B[this.from].quaternion).add(B[this.from].position);
    for (let i = 0; i < this.n; i++) {
      const b = B[this.pre + i], half = i < this.n / 2, l = this.len[i], low = floor + this.thick(i);
      if (i) { a += (half ? q.s1 : q.s2) + Math.cos(t * 1.55 - i * 0.62) * q.w * 0.55 - lag * 0.06; p += (half ? q.c1 : q.c2) + Math.cos(t * 1.9 - i * 0.5) * q.w * 0.22; }
      b.position.copy(pos); let up = p; if (pos.y + Math.sin(up) * l < low) { up = Math.asin(clamp((low - pos.y) / l, -0.95, 0.95)); if (Math.cos(p) < 0) up = Math.PI - up; }
      quay(b.quaternion, -up, a); b.scale.set(1, 1, 1); this.dir.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)); pos.set(pos.x + Math.sin(a) * Math.cos(up) * l, pos.y + Math.sin(up) * l, pos.z + Math.cos(a) * Math.cos(up) * l);
    }
    this.tip.copy(pos);
  }
}
/** Lọn đứng theo trọng lực (tà áo, đèn, lư treo): giữ chỗ bám, chỉ xoay theo hướng ngang và đong đưa. */
export const thong = (b: THREE.Bone, yaw: number, sx: number, sz: number) => quay(b.quaternion, sx, yaw, sz);
/** Dải vải hai khúc bay sau vai: `a` khúc gốc (theo thân), `b` khúc ngọn phất thêm. */
export function vai(k: Khung, a: string, b: string, lift: number, t: number, wind = 1) {
  k.nudge(a, 0, 0, 0, lift, 0, 0); const v = k.bone[a], w = k.bone[b]; w.quaternion.copy(v.quaternion); w.position.subVectors(k.bind[b], k.bind[a]).applyQuaternion(v.quaternion).add(v.position);
  w.quaternion.multiply(quay(_q, lift * 0.6 + Math.sin(t * 2.6) * 0.16 * wind, Math.sin(t * 1.9 + 0.6) * 0.2 * wind, 0));
}
/** Tấm bia mộ đầu vòm, có viền và ô khắc. */
export function bia(s: Nan, at: XYZ, along: XYZ, out: XYZ, w: number, thick: number, c: number, edge: number) {
  tam(s, at, along, out, w, thick, [[-0.46, 0], [-0.5, 0.72], [-0.34, 0.9], [-0.14, 1], [0.14, 1], [0.34, 0.9], [0.5, 0.72], [0.46, 0]], c, edge, 0.75, 0.13);
  const n = vec(out).normalize(), d = vec(along), l = d.length(), u = d.clone().cross(n).normalize(), p = vec(at);
  const q = (x: number, y: number, z: number) => p.clone().addScaledVector(u, x * w).addScaledVector(d, y).addScaledVector(n, z);
  for (const y of [0.24, 0.42, 0.6]) { const a = q(-0.22 + (y > 0.5 ? 0.06 : 0), y, thick), b = q(0.22 - (y < 0.3 ? 0.08 : 0), y, thick); s.sweep(edge, [[a.x, a.y, a.z, l * 0.022], [b.x, b.y, b.z, l * 0.022]], [n.x, n.y, n.z], 4, 1); }
}
