import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../../world/saPa/kit';
import { armorCarving, type DragonModel } from '../models';
import { muotLuoi } from '../species/muotLuoi';
import { hanMat } from './muot';
import { LEGS, LongChan, pounce } from './hac_long_dia_tam_chan';

/**
 * Rồng bay trong phim ra mắt: thân dài vô tận lượn vòng trên sân rồi đổ xuống giếng, sau đó mới trồi lên thành thân đứng trong trận.
 * Đầu là đúng cái đầu của trận (cả bờm, râu, mắt), hai tay trước cũng là hai tay của trận; thân là một chuỗi khúc vảy nhân bản, khúc nào cũng đi đúng chỗ đầu vừa qua.
 * Mọi chỗ tính thẳng từ giờ phim. Hệ toạ độ ở đây là hệ của rồng lúc đứng (−Z về phía đội, +X bên phải nó), gốc ở chỗ đứng cuối.
 */
/** Giờ phim các mốc: bụng lướt qua đầu, cuộn vòng trên trời, áp mặt, lao xuống, đầu chạm dung nham, đuôi lút, mặt giếng phẳng lại, tay trái đập, tay phải đập, rướn lên từ `rise`, đứng lại, hiện tên. */
export const M = { belly: -2.62, ring: -1.72, face: -0.5, dive: 0.27, plunge: 1.05, gone: 2.5, still: 3.1, left: 3.6, right: 3.95, rise: 3.86, top: 5, stood: 5.15, calm: 5.6, hush: 5.9, title: 6.1 } as const;
/** Phần của câu nói: mắt rực, vươn hết cỡ (`up`), hai tay lần lượt bổ xuống bệ (`dig`: tay trái, tay phải), ngửa cổ hút hơi, hút đầy, quật đầu tới, phun (từ, tới), ngậm miệng. */
export const C = { blaze: 0.165, up: 0.25, dig: [0.335, 0.415], top: 0.46, draw: 0.56, full: 0.735, whip: 0.79, blow: [0.782, 0.9], shut: 0.94 } as const;
/** Chỗ đứng cuối trong sân 5 và mặt dung nham. */
export const HOME = [32, 36.5] as const, LAVA = -6.9;
/** Đường đầu rồng bay qua, toạ độ sân: từ sau lưng đội qua cổng, chếch sang phải, vòng qua vách sau, sang trái, qua trước mặt rồi cắm xuống giếng. */
const ROUTE: readonly (readonly [number, number, number])[] = [
  [10, -128, 54], [17, -88, 44], [24, -50, 34], [28.4, -22, 22], [32.2, -4, 14], [37.6, 12, 12.6], [42.4, 26, 17], [39, 38, 22], [28, 42.5, 25.5], [17, 38.5, 27], [11.5, 28, 27.5], [12, 16, 28], [18, 6.5, 29], [28, 3.4, 30.5], [37, 6.5, 31], [40, 14, 27], [38.6, 21.5, 18], [36.6, 28, 7.5], [35, 33, -3], [34.4, 35, -9], [34, 36.5, -18], [34, 37, -40], [34, 37, -190],
];
/** Tốc độ bay theo giờ phim (m mỗi giây phim). Đội thấy chậm hơn vì phim quay chậm. */
const PACE: readonly (readonly [number, number])[] = [[-4, 42], [-0.6, 42], [0.2, 34], [1.05, 54], [1.5, 74], [2.6, 84]];
const STEP = 0.5, /** Thân dài từng này mét. */ LONG = 110;
const { sin, cos, PI, max, min } = Math, TAU = PI * 2;
const clamp = (k: number, a = 0, b = 1) => min(b, max(a, k)), span = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Chỗ luồng lửa chạm sân ở phần `s` của câu, toạ độ sân: quét từ bên phải màn hình sang trái, ngay trước mặt đội. */
export const aim = (s: number): [number, number] => { const k = clamp((s - C.blow[0] - 0.008) / (C.blow[1] - C.blow[0] - 0.008)); return [45.5 - 28 * k, 19.2 - 1.6 * sin(PI * k)]; };
/** Bán kính thân ở cách đầu `d` mét: cổ thon, lưng dày, đuôi vuốt nhọn. */
const girth = (d: number) => mix(1.34, 2.62, span(d, 1, 27)) * (1 - 0.9 * span(d, 62, LONG + 6));
const _t = new THREE.Vector3(), _u = new THREE.Vector3(), _x = new THREE.Vector3(), _z = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4();

/** Đường bay chia đều nửa mét, kèm hướng lưng ở từng chỗ (xoay ít nhất, hơi nghiêng vào tâm vòng lượn). */
class Track {
  private readonly p: Float32Array; private readonly u: Float32Array; readonly n: number; /** Đường tới mặt dung nham dài bao nhiêu. */ readonly fall: number;
  constructor() {
    const c = new THREE.CatmullRomCurve3(ROUTE.map(([x, y, h]) => new THREE.Vector3(HOME[0] - x, h, y - HOME[1])), false, 'centripetal'); c.arcLengthDivisions = 1600;
    const n = this.n = Math.ceil(c.getLength() / STEP), p = this.p = new Float32Array(n * 3), u = this.u = new Float32Array(n * 3), o = new Float32Array(n * 3); c.getSpacedPoints(n - 1).forEach((v, i) => v.toArray(p, i * 3));
    for (let k = 0; k < 60; k++) { o.set(p); for (let i = 3; i < n * 3 - 3; i++) p[i] = (o[i - 3] + 2 * o[i] + o[i + 3]) / 4; }   // vuốt cho chỗ rẽ không gãy
    const t = new THREE.Vector3(), was = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion(), want = new THREE.Vector3(); let fall = 0;
    for (let i = 0; i < n; i++) {
      const a = max(0, i - 1) * 3, b = min(n - 1, i + 1) * 3; t.set(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]).normalize(); up.applyQuaternion(turn.setFromUnitVectors(was, t));
      const k = 0.07 * span(1 - Math.abs(t.y), 0.25, 0.6); want.set((t.x - was.x) * 7, 1, (t.z - was.z) * 7); want.addScaledVector(t, -want.dot(t)).normalize(); up.lerp(want, k); up.addScaledVector(t, -up.dot(t)).normalize(); up.toArray(u, i * 3); was.copy(t);
      if (!fall && p[i * 3 + 1] < LAVA) fall = i * STEP;
    }
    this.fall = fall;
  }
  private read(a: Float32Array, s: number, out: THREE.Vector3) { const v = clamp(s / STEP, 0, this.n - 1.001), i = Math.floor(v), f = v - i, j = i * 3; return out.set(mix(a[j], a[j + 3], f), mix(a[j + 1], a[j + 4], f), mix(a[j + 2], a[j + 5], f)); }
  spot(s: number, out: THREE.Vector3) { return this.read(this.p, s, out); }
  up(s: number, out: THREE.Vector3) { return this.read(this.u, s, out).normalize(); }
}
/** Đầu rồng đã bay bao nhiêu mét kể từ giờ `PACE[0]`. */
function flown(i: number) { let d = 0; for (let k = 1; k < PACE.length; k++) { const [a, v] = PACE[k - 1], [b, w] = PACE[k]; if (i <= a) break; const t = min(i, b) - a, e = v + ((w - v) * t) / (b - a); d += ((v + e) / 2) * t; } return i > PACE[PACE.length - 1][0] ? d + (i - PACE[PACE.length - 1][0]) * PACE[PACE.length - 1][1] : d; }
const DIVE = flown(M.plunge);

/** Chỗ các khúc thân: cách đầu bao xa, to bao nhiêu. */
function links() { const d: number[] = [], r: number[] = []; for (let at = 0.9; at < LONG; ) { const g = girth(at); d.push(at); r.push(g); at += 0.66 * g; } return { d, r }; }

/** Một khúc thân bán kính 1, dài 0,66: hai hàng vảy lợp so le, phiến bụng, khe lửa giữa các phiến, vây lưng viền vàng và hai lọn bờm bạc. */
function segment(skin: THREE.Material): THREE.BufferGeometry {
  const Carve = armorCarving('hac-long'), c = new Carve(), hot = new Carve(), L = 0.66, at = (a: number, r: number, z: number): [number, number, number] => [sin(a) * r, cos(a) * r, z];
  c.sweep(0x090e16, [[0, 0, -0.5, 0.95], [0, 0, 0, 0.95], [0, 0, 0.5, 0.95]], [1, 0, 0], 20, 1);
  for (let row = 0; row < 2; row++) for (let i = 0; i < 11; i++) {
    const a = (i - 5 + (row ? 0.25 : -0.25)) * 0.415, z = -L / 2 + (row * L) / 2, edge = Math.abs(i - 5) === 5; c.scale(edge ? 0x7e4820 : hash(i, row, 5) < 0.4 ? 0x181d27 : hash(i, row, 7) < 0.8 ? 0x282e39 : 0x464758, at(a, 0.95, z), [sin(a) * 0.05, cos(a) * 0.05, 0.6 + 0.07 * hash(row, i)], [sin(a), cos(a), 0], 0.285, 0.105);
  }
  for (const s of [-1, 1]) { const a = PI - s * 0.56; c.scale(0x7e4820, at(a, 0.93, -L / 2), [0, 0, 0.72], [sin(a), cos(a), 0], 0.27, 0.1); }
  c.scale(0x554237, [0, -0.91, -L / 2 - 0.03], [0, -0.03, 0.8], [0, -1, 0], 0.5, 0.11);
  c.sweep(0xc58b42, [[-0.34, -1.0, L / 2 - 0.02, 0.016], [0, -1.07, L / 2 + 0.11, 0.02], [0.34, -1.0, L / 2 - 0.02, 0.016]], [0, 0, 1], 5, 2);
  // Khe lửa: viền sau mỗi phiến bụng, và hai đường nứt chạy dọc sườn
  hot.sweep(0xffffff, Array.from({ length: 11 }, (_, j): [number, number, number, number, number] => { const a = PI + (j - 5) * 0.2; return [...at(a, 0.985, L / 2 + 0.1 - 0.05 * Math.abs(j - 5) / 5), 0.075, 0.03]; }), [0, 0, 1], 5, 1);
  for (const s of [-1, 1]) for (const [a0, w] of [[1.92, 0.034], [1.02, 0.02]]) hot.sweep(0xffffff, Array.from({ length: 6 }, (_, j): [number, number, number, number] => [...at(s * (a0 + 0.11 * sin((j / 5) * TAU)), 1.055, -L / 2 + (L * j) / 5), w * (0.6 + 0.8 * hash(j % 5, 3))]), [0, 1, 0], 4, 1);
  const horn = (t: number) => (t < 0.45 ? 0x171b26 : t < 0.7 ? 0x4a2a1c : t < 0.86 ? 0xc58b42 : 0xffda8a);
  c.sweep(horn, [[0, 0.9, -0.24, 0.07, 0.24], [0, 1.24, -0.06, 0.075, 0.25], [0, 1.56, 0.22, 0.05, 0.17], [0, 1.74, 0.6, 0.006, 0.006]], [1, 0, 0], 6, 3, 0.12);
  for (const s of [-1, 1]) { const q = s > 0 ? 0xefe8df : 0xc1bbbe; c.sweep(q, [[s * 0.1, 1.0, -0.2, 0.06], [s * 0.24, 1.3, 0.12, 0.12, 0.08], [s * 0.34, 1.42, 0.52, 0.1, 0.06], [s * 0.3, 1.34, 0.9, 0.05, 0.03], [s * 0.38, 1.42, 1.18, 0.003]], [1, 0, 0], 7, 2, 0.28); }
  const body = muotLuoi(hanMat(c.mesh(skin).geometry), 0.014), glow = hot.mesh(skin).geometry, k = glow.attributes.color as THREE.BufferAttribute; for (let i = 0; i < k.count; i++) k.setXYZ(i, -1, 0, 0);
  const g = mergeGeometries([body, glow])!; body.dispose(); glow.dispose(); return g;
}
/** Chùm lông đuôi: lọn bạc toả quanh ba lưỡi gai đen. */
function tuft(skin: THREE.Material) {
  const c = new (armorCarving('hac-long'))();
  for (let i = 0; i < 13; i++) { const a = i * 2.4, r = 0.5 + 0.5 * hash(i, 3), l = 3.4 + 2.6 * hash(i, 5), x = cos(a) * r, y = sin(a) * r * 1.5; c.sweep([0xc1bbbe, 0xefe8df, 0x787584][i % 3], [[0, 0, -0.3, 0.1], [x * 0.7, y * 0.7, l * 0.22, 0.26, 0.14], [x * 1.25, y * 1.25, l * 0.52, 0.2, 0.1], [x * 1.2, y * 1.2, l * 0.8, 0.1, 0.05], [x * 1.7, y * 1.7, l, 0.004]], [0, 1, 0], 7, 3, 0.28); }
  for (const s of [-1, 0, 1]) c.sweep(0x171b26, [[0, 0, -0.5, 0.2], [s * 0.25, 0.3, 0.9, 0.18, 0.1], [s * 0.6, 0.55, 2.3, 0.004]], [0, 1, 0], 6, 3);
  return c.mesh(skin).geometry;
}
export class LongBay {
  readonly root = new THREE.Group(); readonly track = new Track(); private readonly link = links(); private readonly body: THREE.InstancedMesh; /** Bốn chân. */ readonly legs: LongChan; private readonly tail: THREE.Mesh;
  /** Chỗ của đầu. */ readonly head = new THREE.Vector3(); /** Hướng đầu. */ readonly turn = new THREE.Quaternion(); /** Nghiêng theo vòng lượn, −1…1. */ bank = 0;
  constructor(m: DragonModel, skin: THREE.Material) {
    const many = (g: THREE.BufferGeometry, n: number) => { const o = new THREE.InstancedMesh(g, skin, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.dress(o); return o; };
    this.body = many(segment(skin), this.link.d.length); this.legs = new LongChan(m, skin, (g) => { const o = mergeGeometries(g)!; for (const v of g) v.dispose(); return o; }, (o) => this.dress(o)); this.tail = this.dress(new THREE.Mesh(tuft(skin), skin)); this.root.add(this.body, this.legs.root, this.tail); this.root.visible = false;
  }
  private dress<T extends THREE.Mesh>(o: T) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.userData.noBulletHoles = true; return o; }
  /** Đầu rồng đã đi bao nhiêu mét trên đường bay. */
  reach(i: number) { return this.track.fall + flown(i) - DIVE; }
  /** Điểm trên trục thân cách đầu `d` mét, kèm độ uốn lượn chạy dọc thân như rắn bơi; gần miệng giếng thì thôi uốn để cả thân chui đúng một lỗ. */
  spine(s: number, d: number, i: number, out: THREE.Vector3) {
    const at = s - d, k = span(d, 3, 24) * span(this.track.fall - at, 16, 44); this.track.spot(at, out); if (k < 1e-3) return out;
    const a = (d / 31) * TAU - i * 2.3; this.track.up(at, _a); this.track.spot(at + 0.8, _b).sub(this.track.spot(at - 0.8, _x)).cross(_a).normalize();
    return out.addScaledVector(_b, 1.15 * k * sin(a)).addScaledVector(_a, 0.7 * k * sin(a * 0.8 + 1));
  }
  /** Khung của thân cách đầu `d` mét: gốc, trục lùi về đuôi (Z), lưng (Y). */
  frame(s: number, d: number, i: number, out: THREE.Matrix4) {
    this.spine(s, d, i, _p); this.spine(s, d - 1.1, i, _t).sub(this.spine(s, d + 1.1, i, _z)).normalize(); this.track.up(s - d, _u); _z.copy(_t).negate(); _x.crossVectors(_u, _z).normalize(); _u.crossVectors(_z, _x); return out.makeBasis(_x, _u, _z).setPosition(_p);
  }
  /** Đặt cả thân ở giờ phim `i`; mọi chỗ tính từ chính cái đầu. */
  pose(i: number) {
    const s = this.reach(i), { d, r } = this.link; let n = 0; this.root.visible = true; this.frame(s, 0, i, _m); this.head.setFromMatrixPosition(_m); this.turn.setFromRotationMatrix(_m); this.bank = _m.elements[1];
    this.root.position.copy(this.head).negate();
    for (let j = 0; j < d.length; j++) { this.frame(s, d[j], i, _m); if (_m.elements[13] < LAVA - 3.4) continue; this.body.setMatrixAt(n++, _m.scale(_a.setScalar(r[j]))); }
    this.body.count = n; this.body.instanceMatrix.needsUpdate = true;
    this.legs.clear(); const dive = pounce(i, M.dive);
    for (const [j, { at }] of LEGS.entries()) { this.frame(s, at, i, _m); if (_m.elements[13] < LAVA - 6) continue; for (const e of [1, -1] as const) this.legs.pose(j, e, _m, girth(at), i, dive); }
    this.frame(s, LONG - 0.4, i, this.tail.matrix); this.tail.matrixAutoUpdate = false; this.tail.matrix.multiply(M2.makeRotationY(0.16 * sin(i * 6))); this.tail.visible = this.tail.matrix.elements[13] > LAVA - 6;
  }
}
const M2 = new THREE.Matrix4();
