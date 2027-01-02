import * as THREE from 'three';
import { LEDGE, groundY, wallAt, type BodyWorld } from './bodyGround';
import { support, type BodyPart } from './bodyShape';

/**
 * Chỗ nằm của xác (chỉ là hình, không dính luật): giải MỘT LẦN lúc ngã trên đúng mặt đất dưới chân rồi ngã dần vào đó.
 *
 * 1. Chọn kiểu ngã (ngửa / úp, vặn trái / phải, co người), hướng nằm và chỗ nằm: chấm điểm từng phương án bằng 14 điểm trên thân,
 *    tránh tường, mép cao, xác đang nằm và người đang đứng cạnh.
 * 2. Đặt người tựa lên mặt đất: thân nghiêng dọc và ngang theo các điểm đỡ hai bên trọng tâm (mũi bậc thang, dốc, người nằm dưới),
 *    rồi từng khúc đầu, tay, chân hạ xuống cho vừa chạm đất, gập khớp đúng chiều.
 *
 * Xác khác được coi là một phần của mặt đất ({@link Field}), nên khi hết chỗ thì người ngã sau gác lên chứ không xuyên vào.
 * Mọi phép thử làm trên bộ xương nháp riêng, chia nhỏ qua nhiều khung hình ({@link CorpseSolver.plan}) nên không khựng.
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export const CORPSE = {
  /** Thân cách mặt đất (m): đủ để hai mặt không trùng nhau (nháy hình). */
  gap: 0.004,
  /** Ô dò mặt đất (m); bước đi từ tâm ra ngoài khi dò (m); mép thấp hơn chỗ kế bên quá `drop` coi như không có gì đỡ. */
  cell: 0.03, march: 0.2, drop: 1.0,
  /** Nghiêng tối đa của thân theo chiều dọc và chiều ngang (rad). */
  pitch: 0.85, roll: 0.6,
  /** Hướng nằm lệch hướng đứng (rad) và chỗ nằm lệch chỗ đứng (m) được thử. */
  yaws: [0, 0.4, -0.4, 0.8, -0.8, 1.25, -1.25, 1.7, -1.7], slides: [0, 0.25, 0.5, 0.75, 1.0], around: 8,
  /** Quanh đó đã có xác mà vẫn chưa có chỗ tốt: được lệch xa hơn (m). Đống xác cao quá `heap` (m) thì điểm trừ tăng theo độ cao. */
  crowded: [1.4, 1.8], heap: 0.3,
  /** Điểm trừ. `arm`: tay chạm tường gần như không sao vì còn thu tay lại được. `propped`: mỗi mét thân bị kê cao hơn kiểu ngã nằm thấp nhất
   * (Quái Trùm ngã ngửa thì hai cánh kê cả người lơ lửng). `ok`: phương án ngay tại chỗ dưới mức này thì khỏi thử chỗ khác. */
  cost: { wall: 4, arm: 0.12, hole: 2.5, corpse: 2.4, person: 1.2, uneven: 5, slide: 0.7, turn: 0.18, curl: 1.4, luck: 0.35, propped: 12, ok: 0.9 },
  /** Bàn tay dài quá bấy nhiêu (m, đường chéo) là đang liền vũ khí: phải đặt vũ khí nằm xuống. */
  long: 0.5,
  /** Còn cấn thì kê cả người lên rồi hạ tay chân lại, tối đa mấy lần. */
  props: 2,
  /** Còn thò vào tường thì nhích cả người ra tối đa mấy lần. */
  nudges: 3,
  /** Giải thử tối đa bấy nhiêu phương án tốt nhất, dừng khi phần đâm tường dưới `fine` (m). */
  tries: 4, fine: 0.015,
  /** Mili giây mỗi khung hình dành cho việc giải (chung cho mọi xác); ai đã chờ quá `late` giây thì được `rush`. */
  budget: 1.5, late: 0.35, rush: 3,
  /** Giây sau lúc chết: bắt đầu rời hoạt ảnh ngã để vào chỗ nằm, nằm yên hẳn. */
  from: 0.12, to: 0.95, still: 1.3,
  /** Chờ giải quá bấy nhiêu giây thì khuỵu xuống trước, giải xong ngã tiếp vào chỗ nằm. */
  wait: 0.06,
} as const;

/** Khúc thân của một xác đang nằm: hộp theo xương, đo từ đỉnh lưới. */
export interface Slab { inv: THREE.Matrix4; box: THREE.Box3; x: number; z: number; r: number }
export interface Person { x: number; y: number; z: number }

/** Mặt đất quanh chỗ chết (nhớ từng ô đã dò): sàn, bậc thang thật, thềm, và mặt trên của các xác đang nằm. */
export class Field {
  private cells = new Map<number, number>(); private low = new Map<number, number>(); private quads = new Map<number, number>();
  private walls = new Map<number, boolean>();
  private x0: number; private z0: number;
  constructor(private w: BodyWorld, x: number, private y: number, z: number, private slabs: Slab[] = [], readonly cell: number = CORPSE.cell) {
    this.x0 = x; this.z0 = z;
  }
  private key(i: number, j: number) { return (i + 2048) * 4096 + j + 2048; }
  /** Mặt đất thật (không tính xác), dò lan từ tâm ra để đi theo cầu thang mà không nhảy lên tầng trên hay xuyên xuống tầng dưới. */
  ground(x: number, z: number): number { return this.at(Math.round((x - this.x0) / this.cell), Math.round((z - this.z0) / this.cell)); }
  private at(i: number, j: number): number {
    const k = this.key(i, j), had = this.low.get(k);
    if (had !== undefined) return had;
    const d = Math.hypot(i, j), m = CORPSE.march / this.cell;
    const ref = d <= 0.5 ? this.y : d <= m ? this.at(0, 0) : this.at(Math.round(i * (1 - m / d)), Math.round(j * (1 - m / d)));
    const g = groundY(this.w, this.x0 + i * this.cell, ref, this.z0 + j * this.cell, LEDGE, CORPSE.drop) ?? ref - CORPSE.drop;
    this.low.set(k, g);
    return g;
  }
  /** Mặt đỡ ở (x, z), tính cả người nằm bên dưới: cao nhất trong 4 ô quanh điểm, để mũi bậc thang không lọt giữa hai ô dò. */
  top(x: number, z: number): number {
    const u = (x - this.x0) / this.cell, v = (z - this.z0) / this.cell, i = Math.floor(u), j = Math.floor(v), k = this.key(i, j);
    let h = this.quads.get(k);
    if (h === undefined) this.quads.set(k, h = Math.max(this.topAt(i, j), this.topAt(i + 1, j), this.topAt(i, j + 1), this.topAt(i + 1, j + 1)));
    return h;
  }
  private topAt(i: number, j: number): number {
    if (!this.slabs.length) return this.at(i, j);
    const k = this.key(i, j), had = this.cells.get(k);
    if (had !== undefined) return had;
    const g = this.at(i, j), px = this.x0 + i * this.cell, pz = this.z0 + j * this.cell;
    let h = g;
    for (const s of this.slabs) if (Math.hypot(px - s.x, pz - s.z) < s.r) { const t = slabTop(s, px, pz); if (t > h && t < g + 1.2) h = t; }
    this.cells.set(k, h);
    return h;
  }
  corpse(x: number, z: number) { return this.heap(x, z) > 0.03; }
  /** Các xác ở (x, z) chất cao hơn mặt đất bao nhiêu (m). */
  heap(x: number, z: number) { return this.slabs.length ? this.topAt(Math.round((x - this.x0) / this.cell), Math.round((z - this.z0) / this.cell)) - this.ground(x, z) : 0; }
  wall(x: number, z: number, r = 0.08) { return wallAt(this.w, x, this.ground(x, z), z, r); }
  /** Như {@link wall} nhưng nhớ theo ô (để chấm điểm hàng nghìn phương án). */
  wallCell(x: number, z: number) {
    const i = Math.round((x - this.x0) / this.cell), j = Math.round((z - this.z0) / this.cell), k = this.key(i, j);
    let v = this.walls.get(k); if (v === undefined) this.walls.set(k, v = wallAt(this.w, this.x0 + i * this.cell, this.at(i, j), this.z0 + j * this.cell, 0.08));
    return v;
  }
}

const _o = V(), _d = V();
/** Chỗ cao nhất của hộp trên đường thẳng đứng qua (x, z); −∞ nếu không chạm. */
export function slabTop(s: Slab, x: number, z: number): number {
  _o.set(x, 0, z).applyMatrix4(s.inv); _d.set(0, 1, 0).transformDirection(s.inv);
  // transformDirection chuẩn hoá độ dài: hộp có thể bị co giãn theo thân (quái vật to) nên tính lại theo đơn vị thế giới
  const e = s.inv.elements, k = Math.hypot(e[4], e[5], e[6]);
  let lo = -Infinity, hi = Infinity;
  for (const a of ['x', 'y', 'z'] as const) {
    const d = _d[a] * k, o = _o[a];
    if (Math.abs(d) < 1e-9) { if (o < s.box.min[a] || o > s.box.max[a]) return -Infinity; continue; }
    const p = (s.box.min[a] - o) / d, q = (s.box.max[a] - o) / d;
    lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q));
  }
  return hi >= lo ? hi : -Infinity;
}

/**
 * Đường tựa: thanh cứng đặt lên các cột cao `h[i]` ở hoành độ `t[i]` (tăng dần), trọng tâm ở `c`: nằm trên hai cột đỡ hai bên
 * trọng tâm. Trả về độ dốc (tan góc), kẹp trong ±`max`.
 */
export function restSlope(t: number[], h: number[], c: number, max: number): number {
  // Bao trên: cạnh của bao lồi trên nằm ngang qua trọng tâm
  let best = Infinity, slope = 0;
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    if (t[i] > c || t[j] < c) continue;
    const m = (h[j] - h[i]) / (t[j] - t[i]), at = h[i] + m * (c - t[i]);
    if (t.every((x, k) => h[k] <= h[i] + m * (x - t[i]) + 1e-6) && at < best) { best = at; slope = m; }
  }
  return clamp(slope, -max, max);
}

/** Dáng cuối của một kiểu ngã: hông và góc xoay riêng của từng xương. */
export interface EndPose { clip: string; hips: THREE.Vector3; q: Map<string, THREE.Quaternion>; curl?: boolean }
export interface Rest { clip: string; at: THREE.Vector3; yaw: number; hips: THREE.Vector3; q: Map<string, THREE.Quaternion>; slabs: Slab[]; /** Đo lại sau khi giải (m). */ sink: number; wall: number; /** Dời cả người theo hướng này (m) thì chỗ đâm tường sâu nhất ra khỏi tường. */ push: THREE.Vector3 }

const OUTLINE = ['Head', 'Neck', 'Chest', 'Hips', 'LowerArm_L', 'Hand_L', 'LowerArm_R', 'Hand_R', 'LowerLeg_L', 'Foot_L', 'LowerLeg_R', 'Foot_R'] as const;
const TORSO = ['Hips', 'Spine', 'Chest'] as const;
/** Điểm quan trọng (đầu, thân) nặng hơn tay chân khi chấm điểm; điểm thứ 13, 14: đỉnh đầu và mũi chân. */
const WEIGHT = [1.6, 1.3, 1.6, 1.6, 0.7, 0.7, 0.7, 0.7, 1, 0.8, 1, 0.8, 1.6, 0.8];
/** Chỗ nối của khúc sau so với khúc trước (để biết khúc thân hướng về đâu); đầu và bàn chân lấy theo hình. */
const TIP: Record<string, THREE.Vector3> = { Head: V(0, 0.2, 0), Neck: V(0, 0.2, 0), Foot_L: V(0, 0, 0.18), Foot_R: V(0, 0, 0.18) };

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _m = new THREE.Matrix4(), _v = V(), _a = V(), _b = V(), UP = V(0, 1, 0), X = V(1, 0, 0);
const _dp = V(), _ds = V();
/** Hướng thế giới đọc thẳng từ ma trận đang đúng (getWorldQuaternion tính lại cả chuỗi xương cha mỗi lần hỏi). */
const rotOf = (o: THREE.Object3D, out: THREE.Quaternion) => { o.matrixWorld.decompose(_dp, out, _ds); return out; };
interface Try { pose: EndPose; yaw: number; x: number; z: number; score: number }

/**
 * Phần thân đỡ được người khác nằm lên, theo từng xương (hệ xương, m: thấp nhất rồi cao nhất): rộng hơn người mặc giáp dày một chút. Cánh, đuôi, gai,
 * vũ khí của quái vật và Hero thò ra ngoài mức này thì không tính: hộp bao cả cánh gần như rỗng, người khác sẽ nằm lơ lửng trên đó.
 */
const LIMB = [-0.13, -0.5, -0.13, 0.13, 0.08, 0.13];
const CORE: Record<string, number[]> = {
  Hips: [-0.25, -0.24, -0.22, 0.25, 0.24, 0.22], Spine: [-0.27, -0.1, -0.24, 0.27, 0.3, 0.24], Chest: [-0.31, -0.1, -0.28, 0.31, 0.36, 0.26], Neck: [-0.14, -0.1, -0.14, 0.14, 0.16, 0.14],
  Head: [-0.2, -0.08, -0.2, 0.2, 0.36, 0.22], Hand: [-0.09, -0.24, -0.09, 0.09, 0.06, 0.09], Foot: [-0.1, -0.13, -0.14, 0.1, 0.12, 0.27],
};
const coreOf = (bone: string) => { const [a, b, c, d, e, f] = CORE[bone.split('_')[0]] ?? LIMB; return new THREE.Box3(V(a, b, c), V(d, e, f)); };

const NAMES = ['Hips', 'Spine', 'Chest', 'Neck', 'Head', 'UpperArm_L', 'LowerArm_L', 'Hand_L', 'UpperArm_R', 'LowerArm_R', 'Hand_R', 'UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R'];
export class CorpseSolver {
  /** Bộ xương nháp: chép vị trí khớp, tỉ lệ của bộ xương thật; thử dáng ở đây, không đụng tới hình đang vẽ. */
  private bones = new Map<string, THREE.Object3D>(); private root = new THREE.Object3D();
  /** Xương thật theo tên, tìm một lần lúc dựng. */
  private real = new Map<string, THREE.Object3D>();
  private pts = new Map<THREE.Object3D, THREE.Vector3[]>(); private few = new Map<THREE.Object3D, THREE.Vector3[]>();
  private field: Field | null = null;
  constructor(liveRoot: THREE.Object3D, live: THREE.Object3D, parts: BodyPart[]) {
    const twin = new Map<THREE.Object3D, THREE.Object3D>([[liveRoot, this.root]]);
    const copy = (o: THREE.Object3D): THREE.Object3D => {
      let t = twin.get(o); if (t) return t;
      t = new THREE.Object3D(); t.position.copy(o.position); t.quaternion.copy(o.quaternion); t.scale.copy(o.scale); t.name = o.name;
      t.quaternion._onChange(() => { /* bộ xương nháp chỉ dùng quaternion: khỏi đổi sang góc Euler ở mỗi lần thử */ });
      twin.set(o, t); copy(o.parent!).add(t);
      return t;
    };
    live.updateMatrixWorld(true);
    const real = this.real;
    for (const n of NAMES) { const b = live.getObjectByName(n); if (b) { real.set(n, b); this.bones.set(n, copy(b)); } }
    // Điểm của vật gắn cứng (bàn tay 5 ngón) quy về xương gần nhất
    for (const { bone, points } of parts) {
      let b: THREE.Object3D | null = bone; while (b && real.get(b.name) !== b) b = b.parent;
      if (!b) continue;
      const t = twin.get(b)!, list = this.pts.get(t) ?? []; this.pts.set(t, list);
      if (b === bone) list.push(...points); else { _m.copy(b.matrixWorld).invert().multiply(bone.matrixWorld); for (const p of points) list.push(p.clone().applyMatrix4(_m)); }
    }
    for (const [b, p] of this.pts) this.few.set(b, support(p));
  }
  get ready() { return this.bones.size === NAMES.length; }
  /** Xương thật ứng với một tên. */
  bone(n: string) { return this.real.get(n)!; }

  /** Đặt bộ xương vào dáng cuối của một kiểu ngã, chân ở (x, y, z). */
  private put(p: EndPose, x: number, y: number, z: number, yaw: number) {
    this.root.position.set(x, y, z); this.root.rotation.set(0, yaw, 0);
    for (const [n, b] of this.bones) { const q = p.q.get(n); if (q) b.quaternion.copy(q); }
    this.bones.get('Hips')!.position.copy(p.hips);
    this.root.updateMatrixWorld(true);
  }

  /** Các điểm của thân (hệ root, nằm trên đất phẳng) ở dáng cuối: để chấm điểm chỗ nằm mà chưa phải giải. */
  private outline(p: EndPose): [number, number][] {
    this.put(p, 0, 0, 0, 0);
    const at = (o: THREE.Object3D, tip?: THREE.Vector3): [number, number] => { _v.copy(tip ?? _a.set(0, 0, 0)).applyMatrix4(o.matrixWorld); return [_v.x, _v.z]; };
    const out = OUTLINE.map((n) => at(this.bones.get(n)!));
    out.push(at(this.bones.get('Head')!, _b.set(0, 0.24, 0)), at(this.bones.get('Foot_L')!, _b.set(0, 0, 0.16)));
    return out;
  }

  /** Dáng co người: dời hông cho cả người nằm cân quanh chỗ đứng (chỗ hẹp thì lệch vài phân là chạm tường). */
  private centered(p: EndPose): [number, number][] {
    const o = this.outline(p); if (!p.curl) return o;
    const mid = (k: 0 | 1) => (Math.min(...o.map((v) => v[k])) + Math.max(...o.map((v) => v[k]))) / 2, x = mid(0), z = mid(1);
    const hips = this.bones.get('Hips')!; _v.set(x, 0, z).applyQuaternion(hips.parent!.getWorldQuaternion(_pq).invert()).divide(hips.parent!.getWorldScale(_b));
    p.hips.sub(_v);
    return o.map(([a, b]) => [a - x, b - z]);
  }

  /** Mỗi kiểu ngã, nằm trên đất phẳng thì hông và ngực cao hơn đất bao nhiêu (m, trung bình) khi thân vừa chạm đất. */
  private heights(poses: EndPose[]): number[] {
    return poses.map((p) => {
      this.put(p, 0, 0, 0, 0);
      let low = Infinity; for (const n of TORSO) { const b = this.bones.get(n)!; for (const q of this.few.get(b) ?? []) low = Math.min(low, _v.copy(q).applyMatrix4(b.matrixWorld).y); }
      return Number.isFinite(low) ? (_v.setFromMatrixPosition(this.bones.get('Hips')!.matrixWorld).y + _a.setFromMatrixPosition(this.bones.get('Chest')!.matrixWorld).y) / 2 - low : 0;
    });
  }

  private score(f: Field, o: [number, number][], t: Try, x0: number, z0: number, people: Person[], turn: number, luck: number): number {
    const c = CORPSE.cost, s = Math.sin(t.yaw), co = Math.cos(t.yaw), hs: number[] = [], us: number[] = [];
    let score = Math.hypot(t.x - x0, t.z - z0) * c.slide + Math.abs(turn) * c.turn + luck * c.luck + (t.pose.curl ? c.curl : 0);
    const [hx, hz] = o[3], ax = o[12][0] - hx, az = o[12][1] - hz, al = Math.hypot(ax, az) || 1;
    for (let i = 0; i < o.length; i++) {
      const [lx, lz] = o[i], px = t.x + lx * co + lz * s, pz = t.z - lx * s + lz * co, g = f.ground(px, pz);
      if (f.wallCell(px, pz)) score += c.wall * (i >= 4 && i < 8 ? c.arm : WEIGHT[i]);
      const heap = f.heap(px, pz); if (heap > 0.03) score += c.corpse * WEIGHT[i] * Math.max(1, heap / CORPSE.heap);
      for (const m of people) if (Math.abs(m.y - g) < 1 && Math.hypot(m.x - px, m.z - pz) < 0.32) score += c.person * WEIGHT[i];
      hs.push(g); us.push(((lx - hx) * ax + (lz - hz) * az) / al);
    }
    // Mặt đất lệch khỏi một mặt nghiêng đều dọc theo thân: mép cao, gờ thềm, nằm vắt ngang bậc
    const n = hs.length, mu = us.reduce((a, b) => a + b, 0) / n, mh = hs.reduce((a, b) => a + b, 0) / n;
    let suu = 0, suh = 0; for (let i = 0; i < n; i++) { suu += (us[i] - mu) ** 2; suh += (us[i] - mu) * (hs[i] - mh); }
    const k = clamp(suh / Math.max(1e-6, suu), -1, 1);
    for (let i = 0; i < n; i++) { const e = Math.abs(hs[i] - mh - k * (us[i] - mu)); if (e > 0.5) score += c.hole * WEIGHT[i]; else if (e > 0.08) score += (e - 0.08) * c.uneven; }
    return score;
  }

  /**
   * Giải chỗ nằm, chia thành nhiều bước nhỏ: `yield` tên kiểu ngã ngay khi chọn xong hướng (để hoạt ảnh ngã bắt đầu), rồi `yield`
   * rỗng giữa các bước nặng; trả về dáng nằm. `rnd`: số ngẫu nhiên 0..1 có hạt giống (máy nào cũng ra như nhau).
   */
  *plan(w: BodyWorld, x: number, y: number, z: number, yaw: number, poses: EndPose[], slabs: Slab[], people: Person[], rnd: () => number): Generator<string, Rest | null> {
    if (!this.ready || !poses.length) return null;
    const y0 = groundY(w, x, y, z, 0.3, 12) ?? y, near = slabs.filter((s) => Math.hypot(s.x - x, s.z - z) < 2.6 + s.r);
    const rough = new Field(w, x, y0, z, near, 0.1), field = this.field = new Field(w, x, y0, z, near), lines = poses.map((p) => this.centered(p));
    // Thử thêm hướng song song tường (tường bản đồ hầu hết theo trục x, z)
    const quarter = Math.PI / 2, axis = Math.round(yaw / quarter) * quarter - yaw, turns = [...CORPSE.yaws, axis, axis - quarter, axis + quarter];
    const high = this.heights(poses), least = Math.min(...high), all: Try[] = [];
    // Đồng xu cho kiểu ngã, cộng phần bị kê lên cao (quá 5 cm mới tính: người thường ngửa hay úp đều như nhau)
    const luck = poses.map((_, i) => rnd() + Math.max(0, high[i] - least - 0.05) * CORPSE.cost.propped / CORPSE.cost.luck);
    let low = Infinity;
    for (const slide of near.length ? [...CORPSE.slides, ...CORPSE.crowded] : CORPSE.slides) {
      for (let k = 0; k < (slide ? CORPSE.around : 1); k++) {
        const a = yaw + k * Math.PI * 2 / CORPSE.around, tx = x + Math.sin(a) * slide, tz = z + Math.cos(a) * slide;
        // Chỗ nằm phải trống và đường tới đó không bị chắn
        if (slide && [1, 0.5].some((m) => rough.wall(x + (tx - x) * m, z + (tz - z) * m, 0.12))) continue;
        for (const [i, pose] of poses.entries()) {
          for (const turn of turns) { const t = { pose, yaw: yaw + turn, x: tx, z: tz, score: 0 }; t.score = this.score(rough, lines[i], t, x, z, people, turn, luck[i] + 0.3 * rnd()); low = Math.min(low, t.score); all.push(t); }
          yield '';
        }
      }
      if (low < CORPSE.cost.ok) break;
    }
    all.sort((a, b) => a.score - b.score);
    yield all[0].pose.clip;
    let best: Rest | null = null, from = all[0];
    const better = (r: Rest, t: Try) => { if (!best || r.wall + r.sink < best.wall + best.sink - 0.005) { best = r; from = t; return true; } return false; };
    for (const t of all.slice(0, CORPSE.tries)) { better(yield* this.drape(field, t, rnd), t); if (best!.wall < CORPSE.fine) break; }
    // Vẫn thò vào tường, thành bệ: nhích cả người ra đúng phần thò rồi đặt lại
    for (let k = 0; k < CORPSE.nudges && best!.wall >= CORPSE.fine; k++) {
      const { push } = best! as Rest, t = { ...from, x: from.x + push.x, z: from.z + push.z };
      if (field.wall(t.x, t.z, 0.08) || !better(yield* this.drape(field, t, rnd), t)) break;
    }
    return best;
  }

  /**
   * Lúc đang ngã: giữ cho thân, đầu gối, bàn chân, tay không chui xuống đất (nâng hông, gập thêm gối, nâng tay). Chạy trên dáng
   * hiện tại của bộ xương thật rồi ghi kết quả vào nó; dùng ít điểm nên mỗi khung hình chỉ tốn một phần nhỏ mili giây.
   * Chỉ gọi khi {@link plan} đã xong (dùng chung bộ xương nháp).
   */
  guard(liveRoot: THREE.Object3D) {
    const f = this.field; if (!f) return;
    const B = this.bones, hips = B.get('Hips')!, liveHips = this.bone('Hips');
    this.root.position.copy(liveRoot.position); this.root.quaternion.copy(liveRoot.quaternion);
    for (const [n, b] of B) b.quaternion.copy(this.bone(n).quaternion);
    hips.position.copy(liveHips.position);
    this.root.updateMatrixWorld(true);
    this.light = true;
    const low = this.clear(f, ['Hips', 'Spine', 'Chest', 'Neck', 'Head']);
    if (low < 0) { hips.position.y -= low / this.root.scale.y; hips.updateMatrixWorld(true); }
    for (const s of ['L', 'R']) {
      const leg = [`LowerLeg_${s}`, `Foot_${s}`], arm = [`LowerArm_${s}`, `Hand_${s}`];
      if (this.clear(f, [`UpperLeg_${s}`]) < 0) this.settle(f, `UpperLeg_${s}`, [`UpperLeg_${s}`], 0, 1.4);
      if (this.clear(f, leg) < 0) { this.bend(f, leg[0], leg, 1, 2.5, true); if (this.clear(f, leg) < -0.01) this.settle(f, `UpperLeg_${s}`, [`UpperLeg_${s}`, ...leg], 0, 1.4); }
      if (this.clear(f, [`UpperArm_${s}`, ...arm]) < 0) this.settle(f, `UpperArm_${s}`, [`UpperArm_${s}`, ...arm], 0, 1.6);
    }
    this.light = false;
    for (const [n, b] of B) this.bone(n).quaternion.copy(b.quaternion);
    liveHips.position.copy(hips.position);
  }
  /** Đo bằng ít điểm (lúc đang ngã). */
  private light = false;

  /**
   * Khoảng hở nhỏ nhất (m, âm = lún) của các khúc thân so với mặt đỡ. Đo các đỉnh nhô nhất trước; đã lún thì dừng ở đó (chỉ cần
   * biết là chưa đạt), chưa lún mới đo hết mặt bên. `all`: luôn đo hết.
   */
  private clear(f: Field, names: readonly string[], all = false): number {
    let low = Infinity;
    for (const set of [this.few, this.pts]) {
      for (const n of names) { const b = this.bones.get(n)!, m = b.matrixWorld; for (const p of set.get(b) ?? []) { _v.copy(p).applyMatrix4(m); low = Math.min(low, _v.y - f.top(_v.x, _v.z)); } }
      if (this.light || (!all && low < CORPSE.gap)) return low;
    }
    return low;
  }

  /** Xoay một xương quanh trục thế giới `axis` góc `a` tính từ hướng gốc `q0` (thế giới). */
  private aim(b: THREE.Object3D, axis: THREE.Vector3, a: number, q0: THREE.Quaternion) {
    rotOf(b.parent!, _pq).invert();
    b.quaternion.copy(_pq.multiply(_q.setFromAxisAngle(axis, a)).multiply(q0));
    b.updateMatrixWorld(true);
  }

  /** Hạ (hoặc nâng) một khúc quanh khớp của nó cho vừa chạm mặt đỡ: góc thấp nhất mà `names` không lún. */
  private settle(f: Field, name: string, names: readonly string[], down: number, up: number) {
    const b = this.bones.get(name)!, q0 = b.getWorldQuaternion(new THREE.Quaternion()), dir = (TIP[name] ?? _a.set(0, -1, 0)).clone().applyQuaternion(q0).normalize(), axis = V().crossVectors(dir, UP);
    if (axis.lengthSq() < 0.02) axis.copy(X).applyQuaternion(q0); axis.normalize();
    this.sweep((a) => this.aim(b, axis, a, q0), () => this.clear(f, names), -down, up);
  }

  /** Gập khớp gối / khuỷu quanh trục X của chính nó, chỉ theo chiều gập được (`sign`), từ thẳng tới `max` rad. */
  private bend(f: Field, name: string, names: readonly string[], sign: number, max: number, more = false) {
    const b = this.bones.get(name)!, now = Math.abs(2 * Math.atan2(b.quaternion.x, b.quaternion.w)), side = b.quaternion.clone().multiply(_q2.setFromAxisAngle(X, -sign * now));
    const set = (a: number) => { b.quaternion.copy(side).multiply(_q2.setFromAxisAngle(X, sign * a)); b.updateMatrixWorld(true); };
    // Gập thêm thì khúc này đi lên hay đi xuống?
    const tip = (names.length > 1 ? this.bones.get(names[1])! : b), h = (a: number) => { set(a); return _v.setFromMatrixPosition(tip.matrixWorld).y; }, lifts = h(now + 0.1) > h(Math.max(0, now - 0.1));
    if (more) this.sweep(set, () => this.clear(f, names), now, max);
    else if (lifts) this.sweep(set, () => this.clear(f, names), 0.02, max);
    else this.sweep((a) => set(-a), () => this.clear(f, names), -max, -0.02);
  }

  /** Tìm góc nhỏ nhất trong [lo, hi] (khúc thấp nhất) mà không lún; không có thì lấy góc lún ít nhất. */
  private sweep(set: (a: number) => void, clear: () => number, lo: number, hi: number) {
    const N = 10;
    let ok = NaN, bad = lo, least = -Infinity, at = lo;
    for (let i = 0; i <= N; i++) {
      const a = lo + (hi - lo) * i / N; set(a);
      const c = clear();
      if (c > least) { least = c; at = a; }
      if (c >= CORPSE.gap) { ok = a; break; }
      bad = a;
    }
    if (Number.isNaN(ok)) { set(at); return; }
    if (ok > lo) for (let i = 0; i < 6; i++) { const m = (ok + bad) / 2; set(m); if (clear() >= CORPSE.gap) ok = m; else bad = m; }
    set(ok);
  }

  /** Đầu gục xuống, tay rơi, chân duỗi; mỗi bên lệch nhau một chút. */
  private *limbs(f: Field, t: Try, rnd: () => number): Generator<string, void> {
    this.settle(f, 'Neck', ['Neck', 'Head'], 0.55, 0.75);
    yield '';
    for (const s of ['L', 'R']) {
      const roll = this.lay(f, s); yield* this.arm(f, s, rnd); this.share(f, s, roll);
      yield '';
      const leg = [`UpperLeg_${s}`, `LowerLeg_${s}`, `Foot_${s}`];
      this.settle(f, leg[0], leg, 0.9, 1.1);
      this.bend(f, leg[1], [leg[1], leg[2]], 1, t.pose.curl ? 2.2 : 1.1);
      yield '';
    }
  }

  /** Đặt người ở phương án `t` nằm tựa lên mặt đỡ. */
  private *drape(f: Field, t: Try, rnd: () => number): Generator<string, Rest> {
    const B = this.bones, hips = B.get('Hips')!;
    this.put(t.pose, t.x, f.ground(t.x, t.z), t.z, t.yaw);
    // Hướng dọc thân (hông → đầu) và hướng ngang, trên mặt phẳng nằm
    const c = _a.setFromMatrixPosition(hips.matrixWorld).clone(), head = V().setFromMatrixPosition(B.get('Neck')!.matrixWorld), al = V(head.x - c.x, 0, head.z - c.z).normalize(), side = V(al.z, 0, -al.x);
    const h = (u: number, v: number) => f.top(c.x + al.x * u + side.x * v, c.z + al.z * u + side.z * v);
    const us: number[] = [], hu: number[] = []; for (let u = -0.14; u <= 0.661; u += 0.04) { us.push(u); hu.push(Math.max(h(u, -0.14), h(u, 0), h(u, 0.14))); }
    const pitch = Math.atan(restSlope(us, hu, 0.2, Math.tan(CORPSE.pitch)));
    const vs = [-0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2], hv = vs.map((v) => Math.max(...[0, 0.15, 0.3, 0.45].map((u) => h(u, v) - Math.tan(pitch) * u)));
    const roll = Math.atan(restSlope(vs, hv, 0, Math.tan(CORPSE.roll)));
    // Nghiêng cả thân: đầu lên theo độ dốc dọc, sườn lên theo độ dốc ngang
    const tilt = new THREE.Quaternion().setFromAxisAngle(V().crossVectors(al, UP).normalize(), pitch).multiply(_q.setFromAxisAngle(al, -roll)), hq = hips.getWorldQuaternion(new THREE.Quaternion()).premultiply(tilt);
    hips.quaternion.copy(hips.parent!.getWorldQuaternion(_pq).invert().multiply(hq));
    hips.updateMatrixWorld(true);
    // Hạ xuống cho thân vừa chạm (mỗi lần dời độ cao thì chỗ chạm không đổi vì mặt đỡ chỉ phụ thuộc x, z)
    const raise = (d: number) => { hips.position.addScaledVector(_v.set(0, 1, 0).applyQuaternion(hips.parent!.getWorldQuaternion(_pq).invert()), d / hips.parent!.getWorldScale(_b).y); hips.updateMatrixWorld(true); };
    raise(CORPSE.gap - this.clear(f, TORSO, true));
    // Hạ đầu, tay, chân; còn khúc nào cấn (giáp vai, hông to nằm dưới thân) thì kê cả người lên bấy nhiêu rồi hạ lại
    const flat = new Map([...B].map(([n, b]) => [n, b.quaternion.clone()]));
    for (let k = 0; ; k++) {
      yield* this.limbs(f, t, rnd);
      const low = this.clear(f, NAMES, true);
      if (k >= CORPSE.props || low > -CORPSE.gap) break;
      for (const [n, b] of B) if (n !== 'Hips') b.quaternion.copy(flat.get(n)!);
      raise(Math.min(0.12, -low));
    }
    yield '';
    const q = new Map([...B].map(([n, b]) => [n, b.quaternion.clone()])), names = [...B.keys()];
    let wall = 0; const push = V();
    for (const n of names) { yield ''; const b = B.get(n)!; for (const p of this.pts.get(b) ?? []) {
      _v.copy(p).applyMatrix4(b.matrixWorld); if (!f.wall(_v.x, _v.z, 0)) continue;
      const d = this.depth(f, _v.x, _v.z, t.x, t.z); if (d > wall) { wall = d; push.set(t.x - _v.x, 0, t.z - _v.z).normalize().multiplyScalar(d + 0.012); }
    } }
    return { clip: t.pose.clip, at: this.root.position.clone(), yaw: t.yaw, hips: hips.position.clone(), q, slabs: this.slabs(), sink: Math.max(0, -this.clear(f, names, true)), wall, push };
  }

  /** Tay: thử vài góc dang để không thò vào tường, rồi hạ vai và khuỷu cho chạm đất. */
  private *arm(f: Field, s: string, rnd: () => number): Generator<string, void> {
    const n = [`UpperArm_${s}`, `LowerArm_${s}`, `Hand_${s}`], b = this.bones.get(n[0])!, el = this.bones.get(n[1])!, q0 = b.getWorldQuaternion(new THREE.Quaternion()), e0 = el.quaternion.clone(), first = (rnd() - 0.3) * 0.5 * (s === 'L' ? 1 : -1);
    let best = Infinity, keep: [THREE.Quaternion, THREE.Quaternion] | null = null;
    for (const a of [first, 0, -0.45, 0.45, -0.9, 0.9]) {
      el.quaternion.copy(e0); this.aim(b, UP, a, q0);
      this.settle(f, n[0], n, 0.9, 1.2); this.bend(f, n[1], [n[1], n[2]], -1, 1.3);
      let bad = 0; for (const x of n) { const o = this.bones.get(x)!; for (const p of this.pts.get(o) ?? []) { _v.copy(p).applyMatrix4(o.matrixWorld); if (f.wall(_v.x, _v.z, 0)) bad++; } }
      if (bad < best) { best = bad; keep = [b.quaternion.clone(), el.quaternion.clone()]; }
      if (!bad) break;
      yield '';
    }
    if (keep) { b.quaternion.copy(keep[0]); el.quaternion.copy(keep[1]); b.updateMatrixWorld(true); }
  }

  /**
   * Vũ khí dài liền bàn tay (kiếm, rìu của Hero): xoay bàn tay quanh trục cẳng tay cho vũ khí nằm song song mặt đất, trước khi hạ tay
   * xuống. Trả về góc đã xoay (0: tay không).
   */
  private lay(f: Field, s: string): number {
    const hand = this.bones.get(`Hand_${s}`)!, pts = this.few.get(hand);
    if (!pts?.length || new THREE.Box3().setFromPoints(pts).getSize(_v).length() < CORPSE.long) return 0;
    const q0 = hand.quaternion.clone(), N = 36;
    const set = (a: number) => { hand.quaternion.copy(q0).multiply(_q2.setFromAxisAngle(UP, a)); hand.updateMatrixWorld(true); };
    let at = 0, least = Infinity;
    for (let i = 0; i < N; i++) {
      const a = (i > N / 2 ? i - N : i) * Math.PI * 2 / N; set(a);
      let lo = Infinity, hi = -Infinity; for (const p of pts) { _v.copy(p).applyMatrix4(hand.matrixWorld); const h = _v.y - f.ground(_v.x, _v.z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const spread = hi - lo + 0.03 * Math.abs(a);
      if (spread < least) { least = spread; at = a; }
    }
    set(at);
    return at;
  }
  /** Chia tới nửa góc xoay bàn tay cho cẳng tay để cổ tay đỡ bị vặn, miễn cẳng tay không cấn đất; bàn tay và vũ khí đứng yên. */
  private share(f: Field, s: string, roll: number) {
    if (!roll) return;
    const el = this.bones.get(`LowerArm_${s}`)!, hand = this.bones.get(`Hand_${s}`)!, e0 = el.quaternion.clone(), h0 = hand.quaternion.clone();
    for (const k of [0.5, 0.35, 0.2, 0]) {
      el.quaternion.copy(e0).multiply(_q2.setFromAxisAngle(UP, roll * k)); hand.quaternion.copy(h0).premultiply(_q2.setFromAxisAngle(UP, -roll * k));
      el.updateMatrixWorld(true);
      if (this.clear(f, [el.name]) >= CORPSE.gap) return;
    }
  }

  /** Điểm (x, z) nằm trong tường sâu bao nhiêu, đo theo đường về chỗ nằm. */
  private depth(f: Field, x: number, z: number, cx: number, cz: number) {
    const d = Math.hypot(cx - x, cz - z) || 1;
    for (let s = 0.01; s < 0.4; s += 0.01) if (!f.wall(x + (cx - x) / d * s, z + (cz - z) / d * s, 0)) return s;
    return 0.4;
  }

  /** Hộp theo xương của dáng hiện tại, cho người ngã sau. */
  private slabs(): Slab[] {
    const out: Slab[] = [];
    for (const b of this.bones.values()) {
      const pts = this.pts.get(b); if (!pts?.length) continue;
      const box = new THREE.Box3().setFromPoints(pts).intersect(coreOf(b.name)); if (box.isEmpty()) continue;
      const c = box.getCenter(V()), k = b.getWorldScale(V()), r = box.getSize(V()).multiply(k).length() / 2;
      c.applyMatrix4(b.matrixWorld);
      out.push({ inv: new THREE.Matrix4().copy(b.matrixWorld).invert(), box, x: c.x, z: c.z, r });
    }
    return out;
  }
}

/** Dáng cuối đọc từ khung cuối của clip ngã. */
export function endOf(clip: THREE.AnimationClip): EndPose {
  const q = new Map<string, THREE.Quaternion>(); let hips = V(0, 0.15, 0);
  for (const t of clip.tracks) {
    const [bone, what] = t.name.split('.'), n = t.getValueSize(), v = Array.from(t.values.slice(-n));
    if (what === 'quaternion') q.set(bone, new THREE.Quaternion().fromArray(v)); else if (bone === 'Hips') hips = V().fromArray(v);
  }
  return { clip: clip.name, hips, q };
}
/** Co người nằm nghiêng (chỗ hẹp không đủ duỗi thẳng): từ dáng ngã, xoay hông sang một bên, đùi và gối gập lại, tay trước ngực. */
export function curlOf(p: EndPose, side: number): EndPose {
  const e = (x: number, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), q = new Map(p.q);
  q.set('Hips', e(-Math.PI / 2).premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), side * 1.35)));
  q.set('Spine', e(0.5)); q.set('Chest', e(0.45)); q.set('Neck', e(0.35)); q.set('Head', e(0.3));
  for (const [s, k] of [['L', 1], ['R', -1]] as const) {
    const under = k === side ? 0.15 : 0;
    q.set(`UpperLeg_${s}`, e(-1.75 + under)); q.set(`LowerLeg_${s}`, e(2.25 - under)); q.set(`Foot_${s}`, e(0.45));
    q.set(`UpperArm_${s}`, e(-0.9)); q.set(`LowerArm_${s}`, e(-1.3)); q.set(`Hand_${s}`, e(0));
  }
  return { clip: p.clip, hips: V(p.hips.x, 0.2, p.hips.z * 0.4), q, curl: true };
}

/** Bộ số ngẫu nhiên có hạt giống (mulberry32): cùng người, cùng lúc chết thì máy nào cũng ra một dáng. */
export function seeded(seed: number): () => number {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
