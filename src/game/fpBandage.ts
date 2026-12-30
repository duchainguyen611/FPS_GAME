import * as THREE from 'three';
import { gripMatrix, solveGrip, type BombArms, type Box, type Grip } from './fpBombHands';
import { POSES, clonePose, mixPose, type HandPose } from './fpHand';
import { RULES } from './vucDa/config';

/**
 * Tự băng bó (Vượt ải, phím G): cất súng, tay trái đưa ngang trước mặt ở nửa dưới màn hình, tay phải cầm cuộn băng quấn
 * quanh cẳng tay trái, kéo chặt, hạ tay rồi rút súng lại. Trọn trong thời gian băng bó của luật (RULES.medkit.time):
 * hết động tác thì súng đã nằm đúng chỗ, bắn được ngay.
 *
 * Phần nhịp (`bandagePose`) là hàm thuần theo tiến độ 0..1, góc nhìn thứ nhất, người thứ ba và tiếng dùng chung.
 */

// ---------- Nhịp ----------
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

/** Mốc của động tác, theo tiến độ 0..1. */
export const BANDAGE = {
  /** Cất súng xong. */ stow: 0.11,
  /** Hai tay đưa lên: bắt đầu, tới chỗ. */ rise: [0.07, 0.25],
  /** Quấn: bắt đầu, xong. */ wrap: [0.22, 0.76],
  /** Kéo chặt: bắt đầu, căng nhất, buông. */ tug: [0.76, 0.82, 0.9],
  /** Hai tay hạ xuống: bắt đầu, khuất hẳn. */ drop: [0.86, 0.96],
  /** Rút súng lên lại: bắt đầu (xong ở 1). */ draw: 0.9,
  /** Số vòng tay phải đi quanh cẳng tay. */ turns: 2.3,
  /** Góc bắt đầu quấn (độ; 0 = phía trên cẳng tay, 90 = phía xa mắt). */ from: -115,
} as const;

/** Một khung hình băng bó. */
export interface BandageFrame {
  /** 0..1: súng đã cất khỏi màn hình. */ stow: number;
  /** 0..1: hai tay còn khuất dưới màn hình (1 = khuất hẳn). */ sink: number;
  /** Số vòng băng đã quấn. */ turns: number;
  /** 0..1: lực kéo chặt. */ tug: number;
}
export const bandageFrame = (): BandageFrame => ({ stow: 0, sink: 1, turns: 0, tug: 0 });

/** Nhịp băng bó theo tiến độ `p` (0..1). */
export function bandagePose(p: number, out: BandageFrame = bandageFrame()): BandageFrame {
  const B = BANDAGE;
  out.stow = p < B.draw ? ease(p / B.stow) : 1 - ease((p - B.draw) / (1 - B.draw));
  out.sink = p < B.drop[0] ? 1 - ease((p - B.rise[0]) / (B.rise[1] - B.rise[0])) : ease((p - B.drop[0]) / (B.drop[1] - B.drop[0]));
  // Vào vòng đầu từ từ, sau đó đều tay, hãm nhẹ ở vòng cuối
  const w = clamp((p - B.wrap[0]) / (B.wrap[1] - B.wrap[0]), 0, 1), k = 0.12;
  out.turns = B.turns * (w < k ? w * w / (2 * k) : w > 1 - k ? 1 - k - (1 - w) * (1 - w) / (2 * k) : w - k / 2) / (1 - k);
  out.tug = p < B.tug[1] ? ease((p - B.tug[0]) / (B.tug[1] - B.tug[0])) : 1 - ease((p - B.tug[1]) / (B.tug[2] - B.tug[1]));
  return out;
}

/** Tiếng của động tác: xé băng, sột soạt mỗi lần tay vòng qua phía trên cẳng tay, rít vải lúc kéo chặt. `p`: tiến độ. */
export const BANDAGE_BEATS: readonly { p: number; k: 'tear' | 'rub' | 'cinch' }[] = (() => {
  const beats: { p: number; k: 'tear' | 'rub' | 'cinch' }[] = [{ p: 0.15, k: 'tear' }], f = bandageFrame();
  let next = -BANDAGE.from / 360;   // lần đầu tay lên tới phía trên
  for (let p = 0; p < BANDAGE.tug[0]; p += 0.002) if (bandagePose(p, f).turns >= next) { beats.push({ p, k: 'rub' }); next += 0.5; }
  beats.push({ p: BANDAGE.tug[0], k: 'cinch' });
  return beats;
})();

// ---------- Hình khối dùng chung ----------
/** Bề rộng dải băng, bán kính cuộn băng lúc mới và lúc quấn xong (m). */
const BAND_W = 0.05, ROLL_R = 0.029, ROLL_END = 0.021;
const TURN = Math.PI * 2, SEG = 32;

/**
 * Màu vải (tuyến tính) cho từng góc nhìn. Đèn trong game ngả màu nên vải trắng đúng nghĩa sẽ ra màu be; màu ở đây bù phần ngả ấy để
 * điểm ảnh ra trắng thật. Tay mình có đèn riêng, không đổi theo sân: `fp` là số đo trên màn hình (2026-12-29), sáng vừa dưới ngưỡng
 * quầng sáng (bloom) nên không bao giờ phát sáng. Người thứ ba đứng dưới nắng của sân: `tp` do {@link balanceGauze} đặt lại theo sân.
 */
const CLOTH: { fp: [number, number, number]; tp: [number, number, number] } = { fp: [0.465, 0.592, 0.907], tp: [0.62, 0.73, 0.95] };
/** Phần nắng và phần trời trên một mặt vải được chiếu; phần ngả vàng của lớp chỉnh màu cuối; độ trắng của vải (độ sáng phản chiếu); kênh cao nhất được phép. */
const WHITE = { sun: 0.45, sky: 1, grade: [1, 1.04, 1.2], albedo: 0.7, max: 0.92 };
/** Đặt lại màu vải của người thứ ba theo nắng và trời của sân, để nắng vàng hay trời lạnh thì băng vẫn trắng. Độ sáng theo đèn của sân. */
export function balanceGauze(sun: number, sunK: number, sky: number, skyK: number) {
  const a = new THREE.Color(sun).multiplyScalar(sunK * WHITE.sun), b = new THREE.Color(sky).multiplyScalar(skyK * WHITE.sky);
  const g = WHITE.grade, c = [g[0] / (a.r + b.r), g[1] / (a.g + b.g), g[2] / (a.b + b.b)], k = WHITE.albedo / (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]);
  for (let i = 0; i < 3; i++) CLOTH.tp[i] = Math.min(WHITE.max, c[i] * k);
  mats.tp?.color.fromArray(CLOTH.tp);
}
const mats: Partial<Record<keyof typeof CLOTH, THREE.MeshStandardMaterial>> = {};
/** Vải băng: trắng, nhám, sợi dệt thưa. Cuộn băng, đoạn đang kéo và vòng đã quấn dùng chung một vật liệu. */
export function gauze(view: keyof typeof CLOTH): THREE.MeshStandardMaterial {
  const had = mats[view];
  if (had) return had;
  let map: THREE.Texture | null = (mats.fp ?? mats.tp)?.map ?? null;
  if (!map && typeof document !== 'undefined') {
    const c = document.createElement('canvas'), n = c.width = c.height = 64, g = c.getContext('2d');
    if (g) {
      g.fillStyle = '#fff'; g.fillRect(0, 0, n, n);
      for (let i = 0; i < n; i += 4) {
        g.fillStyle = `rgba(112,116,122,${0.07 + 0.05 * ((i * 7) % 3)})`; g.fillRect(i, 0, 1, n);
        g.fillStyle = `rgba(112,116,122,${0.05 + 0.05 * ((i * 5) % 3)})`; g.fillRect(0, i, n, 1);
      }
      map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    }
  }
  const mat = mats[view] = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.95, metalness: 0 });
  mat.color.fromArray(CLOTH[view]);
  mat.name = 'gauze';
  return mat;
}

/** Lưới hình khối nhỏ: đỉnh, pháp tuyến, màu, uv. */
class Build {
  p: number[] = []; n: number[] = []; c: number[] = []; u: number[] = []; i: number[] = [];
  quad(v: readonly (readonly number[])[], n: readonly number[], shade: readonly number[], uv: readonly (readonly number[])[]) {
    const b = this.p.length / 3;
    for (let k = 0; k < 4; k++) { this.p.push(...v[k]); this.n.push(...n); this.c.push(shade[k], shade[k], shade[k]); this.u.push(...uv[k]); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    return g;
  }
}

/** Cuộn băng: trụ bán kính 1, cao 1 (trục Y), hai mặt đầu có vân cuộn. */
let roll: THREE.BufferGeometry | null = null;
export function rollGeometry(): THREE.BufferGeometry {
  if (roll) return roll;
  const b = new Build(), N = 20, RINGS = [0.2, 0.36, 0.42, 0.58, 0.64, 0.8, 0.86, 1];
  for (let k = 0; k < N; k++) {
    const a = k / N * TURN, c = (k + 1) / N * TURN, m = (a + c) / 2;
    b.quad([[Math.sin(a), -0.5, Math.cos(a)], [Math.sin(c), -0.5, Math.cos(c)], [Math.sin(c), 0.5, Math.cos(c)], [Math.sin(a), 0.5, Math.cos(a)]], [Math.sin(m), 0, Math.cos(m)], [1, 1, 1, 1], [[k / 5, 0], [(k + 1) / 5, 0], [(k + 1) / 5, 1.6], [k / 5, 1.6]]);
    for (const y of [0.5, -0.5]) for (let r = 0; r < RINGS.length; r++) {
      const r0 = r ? RINGS[r - 1] : 0, r1 = RINGS[r], s = r === 0 ? 0.25 : r % 2 ? 0.92 : 0.6;
      const q = [[Math.sin(a) * r0, y, Math.cos(a) * r0], [Math.sin(a) * r1, y, Math.cos(a) * r1], [Math.sin(c) * r1, y, Math.cos(c) * r1], [Math.sin(c) * r0, y, Math.cos(c) * r0]];
      b.quad(y > 0 ? q : q.reverse(), [0, Math.sign(y), 0], [s, s, s, s], [[0, 0], [0, 0], [0, 0], [0, 0]]);
    }
  }
  return roll = b.done();
}

/** Nửa bề ngang (x), nửa bề dày phía mu (+z) và phía lòng (−z) của cẳng tay ở độ cao `y` (hệ xương cẳng tay, −Y về cổ tay). */
export type Section = (y: number) => readonly [number, number, number];
/** Khoảng cách từ trục cẳng tay tới mặt băng theo góc `a` (0 = phía mu, 90° = +x): hình chữ nhật bo góc. */
export function wrapRadius(sec: readonly [number, number, number], a: number) {
  const s = Math.abs(Math.sin(a)) / sec[0], c = Math.cos(a), k = Math.abs(c) / (c > 0 ? sec[1] : sec[2]);
  return 1 / (s ** 10 + k ** 10) ** 0.1;
}
/**
 * Dải băng quấn xoắn quanh cẳng tay (hệ xương cẳng tay): từ góc `a0`, `turns` vòng, tâm dải đi từ `y0` tới `y1`.
 * Mỗi đoạn góc là 3 mặt (mặt ngoài, hai mép có độ dày), xếp theo thứ tự quấn: setDrawRange để hiện dần.
 */
export function wrapGeometry(sec: Section, a0: number, turns: number, y0: number, y1: number, width = BAND_W, layer = 0.0012): THREE.BufferGeometry {
  const b = new Build(), n = Math.round(turns * SEG), LIP = 0.006;
  const at = (k: number, e: number, inset: number) => {
    const t = k / SEG, a = a0 + t * TURN, y = y0 + (y1 - y0) * (t / turns) + e * width / 2, r = wrapRadius(sec(y), a) + layer * (1 + t) - inset;
    return [Math.sin(a) * r, y, Math.cos(a) * r];
  };
  for (let k = 0; k < n; k++) {
    const A = at(k, -1, 0), B = at(k + 1, -1, 0), C = at(k + 1, 1, 0), D = at(k, 1, 0), nx = -(B[2] - A[2]), nz = B[0] - A[0], l = Math.hypot(nx, nz) || 1;
    const sh = 0.94 + 0.06 * Math.sin(k * 2.4);   // vải nhăn nhẹ
    b.quad([A, B, C, D], [nx / l, 0, nz / l], [0.8 * sh, 0.8 * sh, sh, sh], [[k / 4, 0], [(k + 1) / 4, 0], [(k + 1) / 4, 1.8], [k / 4, 1.8]]);
    for (const e of [-1, 1]) {
      const q = [at(k, e, 0), at(k + 1, e, 0), at(k + 1, e, LIP), at(k, e, LIP)];
      b.quad(e > 0 ? q : q.reverse(), [0, e, 0], [0.72, 0.72, 0.5, 0.5], [[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]);
    }
  }
  return b.done();
}
/** Số chỉ số hình của `turns` vòng trong wrapGeometry (cho setDrawRange). */
export const wrapCount = (turns: number) => Math.max(0, Math.round(turns * SEG)) * 18;

/** Đoạn băng căng từ cẳng tay tới cuộn: hộp mỏng 1 × 1 (x = bề rộng, y = chiều dài từ 0 tới 1). */
let strip: THREE.BufferGeometry | null = null;
export function stripGeometry(): THREE.BufferGeometry {
  if (strip) return strip;
  const g = new THREE.BoxGeometry(1, 1, 0.0016).translate(0, 0.5, 0);
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.95), 3));
  return strip = g;
}
const _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3(), _sm = new THREE.Matrix4();
/** Căng đoạn băng `m` từ `a` tới `b`, bề rộng nằm dọc `wide` (vectơ đơn vị), tất cả trong hệ cha của `m`. */
export function stretch(m: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, wide: THREE.Vector3, width: number) {
  _sy.subVectors(b, a); const l = _sy.length() || 1e-4; _sy.divideScalar(l);
  _sx.copy(wide).addScaledVector(_sy, -wide.dot(_sy)).normalize(); _sz.crossVectors(_sx, _sy);
  m.quaternion.setFromRotationMatrix(_sm.makeBasis(_sx, _sy, _sz)); m.position.copy(a); m.scale.set(width, l, 1);
}

// ---------- Góc nhìn thứ nhất ----------
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/**
 * Chỗ đặt hai tay (hệ camera, mét). Cẳng tay trái đi từ góc dưới trái vào giữa màn hình, mu tay ngửa về phía mắt; tay phải vào từ
 * góc dưới phải. Cả vòng quấn nằm dưới tâm ngắm.
 */
const FP = {
  /** Khuỷu trái, hướng cẳng tay (khuỷu → cổ tay), vai trái. */
  elbowL: V(-0.3, -0.27, -0.44), axis: V(0.93, 0.2, -0.3).normalize(), shoulderL: V(-0.24, -0.6, 0.08),
  /** Nghiêng mu tay trái về phía mắt (rad). */ roll: 0.45,
  /** Tâm dải băng dọc cẳng tay tính từ khuỷu (m): lúc bắt đầu, lúc xong. */ along: [0.13, 0.215],
  /** Bán kính vòng tay phải: giữa, và phần xa hơn ở phía gần mắt (m). */ ring: 0.098, near: 0.016,
  elbowR: V(0.4, -0.275, -0.47), shoulderR: V(0.26, -0.7, 0.08),
  /** Trục cuộn băng lệch trục bàn tay phải (rad); cổ tay phải nhấc ra xa cẳng tay (rad), lúc ở phía trên thì bớt cho cổ tay thẳng hơn. */ skew: 0.6, lift: 0.12, flat: 0.17,
  /** Kéo chặt: tay phải kéo ra (m). */ pull: V(0.055, 0.035, 0.02),
  /** Tay khuất dưới màn hình: độ lệch từng tay (m). */ sinkL: V(-0.12, -0.3, 0.06), sinkR: V(0.14, -0.32, 0.08),
} as const;
/** Cẳng tay .glb góc nhìn thứ nhất (cảnh sát và khủng bố cùng cỡ, đo 2026-12-29), chừa chỗ cho vật nhỏ đeo trên mu tay. */
const FP_ARM: Section = (y) => { const t = clamp(-y / 0.315, 0, 1); return [0.054 - 0.005 * t, 0.0545 - 0.0005 * t, 0.054 - 0.009 * t]; };
/** Tâm cuộn băng trong hệ bàn tay phải: giữa bốn ngón và ngón cái. */
const HELD = V(0.002, -0.13, -0.041);
const UP = V(0, 1, 0);

/** Bàn tay và cuộn băng góc nhìn thứ nhất. Nhóm `g` nằm trong hệ camera. */
export class BandageRig {
  readonly g = new THREE.Group();
  private wrap: THREE.Mesh;
  private strip: THREE.Mesh;
  private rollM: THREE.Mesh;
  private holdR: HandPose;
  private poseL = clonePose(POSES.relaxed);
  private U = new THREE.Vector3(); private F = new THREE.Vector3();
  /** Góc 0 của vòng quấn (phía trên) đổi sang góc quanh xương cẳng tay. */
  private a0 = BANDAGE.from * Math.PI / 180 + FP.roll;
  constructor(readonly arms: BombArms) {
    this.U.copy(UP).addScaledVector(FP.axis, -UP.dot(FP.axis)).normalize();
    this.F.crossVectors(this.U, FP.axis);
    const m = gauze('fp');
    this.wrap = new THREE.Mesh(wrapGeometry(FP_ARM, this.a0 - 1, BANDAGE.turns + 1 / TURN, -FP.along[0], -FP.along[1]), m);
    this.rollM = new THREE.Mesh(rollGeometry(), m);
    this.strip = new THREE.Mesh(stripGeometry(), m);
    for (const o of [this.wrap, this.rollM, this.strip]) { o.frustumCulled = false; o.receiveShadow = true; }
    arms.bone('L', 'lower').add(this.wrap);
    this.rollM.position.copy(HELD); this.rollM.rotation.z = FP.skew;
    arms.bone('R', 'hand').add(this.rollM);
    this.g.add(arms.scene, this.strip);
    // Ngón phải co tới khi chạm cuộn băng (trụ xấp xỉ bằng ba hộp), giải một lần
    const boxes: Box[] = [22.5, 45, 67.5].map((d) => { const x = ROLL_R * Math.cos(d * Math.PI / 180), z = ROLL_R * Math.sin(d * Math.PI / 180); return [V(-x, -BAND_W / 2, -z), V(x, BAND_W / 2, z)]; });
    const inRoll = new THREE.Matrix4().makeRotationZ(FP.skew).setPosition(HELD).invert();
    this.holdR = solveGrip('R', inRoll, boxes, { t: [0.1, 0.5, 0.35, 0, 0], f: [[0.03, -0.05, 0, 0], [0.01, -0.05, 0, 0], [-0.01, -0.05, 0, 0], [-0.04, -0.05, 0, 0]] });
  }

  /** Đặt hai tay, cuộn băng và dải băng theo khung hình `f`; `sink` 0..1: hai tay rút xuống (dùng cả khi bị ngắt giữa chừng). */
  pose(f: BandageFrame, sink = f.sink) {
    const k = f.turns / BANDAGE.turns, th = BANDAGE.from * Math.PI / 180 + f.turns * TURN, s = Math.sin(th), c = Math.cos(th);
    const A = FP.axis, U = this.U, F = this.F;
    // Tay trái: cẳng tay lắc nhẹ ngược chiều tay quấn, ghì xuống lúc kéo chặt
    const E = _E.copy(FP.elbowL).addScaledVector(U, -0.004 * c - 0.012 * f.tug).addScaledVector(F, -0.004 * s).addScaledVector(FP.sinkL, sink);
    const W = _W.copy(E).addScaledVector(A, 0.32);
    const z = _z.copy(U).multiplyScalar(Math.cos(FP.roll)).addScaledVector(F, -Math.sin(FP.roll));   // hướng mu tay
    _g.H.copy(A).addScaledVector(z, -0.12).normalize(); _g.N.copy(z).negate(); _g.C.copy(W); _g.palm = ORIGIN;
    mixPose(POSES.relaxed, POSES.fist, 0.45 + 0.4 * f.tug, this.poseL);
    this.arms.placeAt('L', gripMatrix(_g, _hm), this.poseL, E, _S.copy(FP.shoulderL).addScaledVector(FP.sinkL, sink));
    // Tay phải: cuộn băng đi quanh cẳng tay, lòng bàn tay xoay theo trong tầm cổ tay xoay được (úp → ngửa)
    const R = FP.ring - FP.near * s;
    const at = _C.copy(E).addScaledVector(A, FP.along[0] + (FP.along[1] - FP.along[0]) * k).addScaledVector(U, R * c).addScaledVector(F, R * s);
    at.addScaledVector(FP.pull, f.tug).addScaledVector(_d.subVectors(FP.sinkR, FP.sinkL), sink);
    const phi = 1.05 - 1.1 * c + 0.35 * s, cp = Math.cos(phi), sp = Math.sin(phi);
    _g.N.copy(U).multiplyScalar(-cp).addScaledVector(F, -sp);
    _g.H.copy(A).multiplyScalar(-Math.cos(FP.skew)).addScaledVector(F, Math.sin(FP.skew) * cp).addScaledVector(U, -Math.sin(FP.skew) * sp).addScaledVector(_g.N, FP.lift - FP.flat * Math.max(0, c)).normalize();
    _g.C.copy(at); _g.palm = HELD;
    _d.copy(U).multiplyScalar(c).addScaledVector(F, s);
    const Er = _E2.copy(FP.elbowR).addScaledVector(_d, 0.05).addScaledVector(FP.pull, f.tug).addScaledVector(FP.sinkR, sink);
    this.arms.placeAt('R', gripMatrix(_g, _hm), this.holdR, Er, _S.copy(FP.shoulderR).addScaledVector(FP.sinkR, sink));
    // Cuộn băng nhỏ dần, lăn theo chiều nhả băng
    const r = ROLL_R + (ROLL_END - ROLL_R) * k;
    this.rollM.scale.set(r, BAND_W, r);
    // Dải băng: phần đã nằm trên tay dừng ở chỗ tiếp xúc, phần còn lại căng tới cuộn
    const lag = Math.acos(clamp(0.052 / Math.hypot(R, 0.02), 0, 1));
    this.wrap.geometry.setDrawRange(0, wrapCount(f.turns + (1 - lag) / TURN));
    this.wrap.scale.set(1 - 0.02 * f.tug, 1, 1 - 0.02 * f.tug);
    this.strip.visible = sink < 0.35;
    if (!this.strip.visible) return;
    const ta = th - lag, y = FP.along[0] + (FP.along[1] - FP.along[0]) * k, ra = wrapRadius(FP_ARM(-y), ta + FP.roll) + 0.002;
    _a.copy(E).addScaledVector(A, y).addScaledVector(U, ra * Math.cos(ta)).addScaledVector(F, ra * Math.sin(ta));
    _d.subVectors(at, _a).normalize(); _a.addScaledVector(_d, -0.008);   // chân đoạn băng nằm lút vào vòng đã quấn, không hở
    _b.crossVectors(A, _d).normalize();   // cạnh ngoài của cuộn, phía băng nhả ra
    _b.multiplyScalar(_b.dot(U) * Math.cos(ta) + _b.dot(F) * Math.sin(ta) > 0 ? r : -r).add(at);
    stretch(this.strip, _a, _b, A, BAND_W * 0.96);
  }
}
const ORIGIN = V(0, 0, 0);
const _g: Grip = { H: V(0, 0, 0), N: V(0, 0, 0), C: V(0, 0, 0) };
const _E = V(0, 0, 0), _E2 = V(0, 0, 0), _W = V(0, 0, 0), _z = V(0, 0, 0), _S = V(0, 0, 0), _C = V(0, 0, 0), _d = V(0, 0, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), _hm = new THREE.Matrix4();

/** Thời gian hạ tay và rút súng lại khi bị ngắt giữa chừng (giây). */
const CANCEL = { sink: 0.2, draw: 0.16 };
/**
 * Đồng hồ của động tác theo trạng thái luật: `end` là lúc băng xong (giây trận), −1 khi không băng. Bị ngắt thì tay rút xuống mềm
 * từ đúng chỗ đang dừng rồi súng mới lên lại.
 */
export class BandageClock {
  readonly f = bandageFrame();
  /** 0..1: mức tay đang khuất và mức súng đang cất (đã tính cả lúc bị ngắt). */
  sink = 1; stow = 0;
  private end = -1;
  /** Trả về true khi động tác còn trên màn hình (tay hoặc súng chưa về chỗ). */
  step(end: number, time: number, dt: number, dur = RULES.medkit.time): boolean {
    if (end > time) {
      if (Math.abs(end - this.end) > 0.25) this.end = end;   // máy khách nhận lại mốc mỗi gói tin, lệch vài ms: giữ mốc cũ cho hình đều
      bandagePose(clamp(1 - (this.end - time) / dur, 0, 1), this.f);
      this.sink = this.f.sink; this.stow = this.f.stow;
      return true;
    }
    this.end = -1;
    if (this.sink >= 1 && this.stow <= 0) return false;
    this.sink = Math.min(1, this.sink + dt / CANCEL.sink);
    if (this.sink > 0.6) this.stow = Math.max(0, this.stow - dt / CANCEL.draw);
    return this.sink < 1 || this.stow > 0;
  }
  /** Bỏ ngay (đổi người đang xem). */
  reset() { this.end = -1; this.sink = 1; this.stow = 0; }
}
