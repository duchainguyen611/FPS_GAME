import * as THREE from 'three';
import { bodyWorld, clearAhead, groundY, type BodyWorld } from './bodyGround';
import { KNEEL_REACH, type KneelSpot } from './kneel';
import { HAND, LIMIT, POSES, clonePose, findHand, mixPose, setPose, type FingerHand, type HandPose, type Side } from './fpHand';

/**
 * Bàn tay 5 ngón cầm bom ở góc nhìn thứ nhất (cầm, đặt, gỡ bom).
 *
 * Cánh tay mượn của tay lựu nổ .glb đúng phe: ống tay, găng hoặc tay trần, và bàn tay 5 ngón đã lắp sẵn lúc tải.
 * Quả lựu bị ẩn. Xương do IK hai khớp đặt: hai cánh tay duỗi thẳng (khuỷu ≈ 5°, cổ tay thẳng), vai ảo lùi dọc trục
 * bàn tay ra ngoài màn hình. Ngón co dần tới khi chạm hộp bao của vật cầm (bom, kìm, bộ gỡ bom), nên không xuyên vật
 * và không lơ lửng.
 *
 * Hệ bàn tay theo xương Hand_* (fpHand.ts): ngón duỗi theo −Y, lòng bàn tay quay về −Z, ngón cái tay phải ở +X,
 * tay trái ở −X.
 */

/** Hộp bao [min, max] trong hệ của vật cầm. */
export type Box = readonly [THREE.Vector3, THREE.Vector3];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => [V(x0, y0, z0), V(x1, y1, z1)];

/**
 * Cách cầm, trong hệ vật cầm:
 * - H: trục bàn tay (cổ tay → khớp gốc ngón).
 * - N: hướng lòng bàn tay quay tới.
 * - C: điểm lòng bàn tay chạm vật. Đó là điểm `palm` của hệ bàn tay, mặc định giữa lòng, sát mặt da.
 */
export interface Grip { H: THREE.Vector3; N: THREE.Vector3; C: THREE.Vector3; palm?: THREE.Vector3 }
/** Giữa lòng bàn tay, trên mặt da (lòng dày 2,8 cm, mặt lòng ở z = −1,2 cm, gò ngón cái nhô tới −2,2 cm). */
const PALM = V(0, -0.05, -0.016);

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

/** Ma trận bàn tay (trong hệ vật cầm) theo cách cầm. */
export function gripMatrix(g: Grip, out = new THREE.Matrix4()): THREE.Matrix4 {
  const Y = _a.copy(g.H).normalize().negate();
  const Z = _b.copy(g.N).addScaledVector(Y, -g.N.dot(Y)).normalize().negate();
  const X = _c.crossVectors(Y, Z);
  out.makeBasis(X, Y, Z);
  const p = _d.copy(g.palm ?? PALM).applyMatrix4(out);
  return out.setPosition(g.C.x - p.x, g.C.y - p.y, g.C.z - p.z);
}

// ---------- Ngón co tới khi chạm ----------
const _T = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const _R = new THREE.Matrix4(), _tr = new THREE.Matrix4(), _eu = new THREE.Euler(), _p = new THREE.Vector3();
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

function inside(p: THREE.Vector3, boxes: readonly Box[]) {
  for (const [a, b] of boxes) if (p.x > a.x && p.x < b.x && p.y > a.y && p.y < b.y && p.z > a.z && p.z < b.z) return true;
  return false;
}
/** Vị trí các hàng điểm mẫu dọc đốt (0 = khớp, 1 = đầu đốt). */
const SEG_T = [0.15, 0.45, 0.75, 1];
/**
 * Đốt dài `len` (theo −Y của khung T), rộng `w`, dày `thick`: có điểm nào của mặt lòng (z = −dày/2, ba cột: hai mép và
 * giữa) hay của mặt đầu ngón nằm trong vật. Xét cả hai mép nên đốt nằm chéo trên mặt vật cũng không lún góc.
 */
function segHit(T: THREE.Matrix4, from: number, len: number, w: number, thick: number, boxes: readonly Box[], tip: boolean) {
  const hx = w * 0.45;
  for (const t of SEG_T) {
    const y = -(from + (len - from) * t);
    for (let i = -1; i <= 1; i++) { _p.set(i * hx, y, -thick / 2).applyMatrix4(T); if (inside(_p, boxes)) return true; }
  }
  if (tip) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { _p.set(i * hx, -len, j * thick / 2).applyMatrix4(T); if (inside(_p, boxes)) return true; }
  return false;
}
function fingerFK(side: Side, f: number, hand: THREE.Matrix4, spread: number, a: number[]) {
  const s = side === 'R' ? 1 : -1;
  _T[0].copy(hand).multiply(_tr.makeTranslation(s * HAND.knuckleX[f], HAND.knuckleY[f], 0.002))
    .multiply(_R.makeRotationFromEuler(_eu.set(a[0], 0, s * spread, 'ZYX')));
  _T[1].copy(_T[0]).multiply(_tr.makeTranslation(0, -HAND.seg[f][0], 0)).multiply(_R.makeRotationX(a[1]));
  _T[2].copy(_T[1]).multiply(_tr.makeTranslation(0, -HAND.seg[f][1], 0)).multiply(_R.makeRotationX(a[2]));
}
function thumbFK(side: Side, hand: THREE.Matrix4, t: number[]) {
  const s = side === 'R' ? 1 : -1;
  _T[0].copy(hand).multiply(_tr.makeTranslation(s * HAND.thumbAt.x, HAND.thumbAt.y, HAND.thumbAt.z))
    .multiply(_R.makeRotationFromEuler(_eu.set(t[0], s * t[1], s * t[2], 'XZY')));
  _T[1].copy(_T[0]).multiply(_tr.makeTranslation(0, -HAND.thumbSeg[0], 0)).multiply(_R.makeRotationX(clamp(t[3], -0.2, 1.1)));
  _T[2].copy(_T[1]).multiply(_tr.makeTranslation(0, -HAND.thumbSeg[1], 0)).multiply(_R.makeRotationX(clamp(t[4], -0.3, 1.3)));
}

/** Bước co (radian) và tỉ lệ co 3 khớp ngón (gốc, giữa, đầu) và ngón cái (gập, gốc, đầu); giới hạn mở / co. */
const STEP = 0.03;
const RATES = [1, 1.1, 0.8];
const THUMB_RATES = [0.5, 1, 0.9];
const FINGER_MIN = LIMIT.c.map((c) => c[0]), FINGER_MAX = LIMIT.c.map((c) => c[1]);
const THUMB_MIN = [-0.3, -0.2, -0.3], THUMB_MAX = [1.6, 1.1, 1.3];

/**
 * Hai bước, 3 khớp mỗi ngón:
 * 1. Tư thế xuất phát đã lún vào vật thì mở dần khớp của đốt lún (khớp đó hết mức mở thì mở khớp trước nó) tới khi
 *    không còn đốt nào lún.
 * 2. Co dần (rates) cho tới khi đốt chạm vật: đốt k chạm thì giữ khớp 0..k, các khớp sau co tiếp (ôm theo vật).
 * `hit(a, k0)` trả về đốt đầu tiên (≥ k0) chạm vật, −1 nếu không chạm.
 */
function sweep(a: number[], min: number[], max: number[], rates: number[], hit: (a: number[], k0: number) => number) {
  for (let it = 0; it < 60; it++) {
    const h = hit(a, 0);
    if (h < 0) break;
    let k = h;
    while (k >= 0 && a[k] <= min[k] + 1e-9) k--;
    if (k < 0) break;
    a[k] = Math.max(min[k], a[k] - rates[k] * STEP);
  }
  let frozen = hit(a, 0);
  for (let it = 0; it < 90 && frozen < 2; it++) {
    const prev = [...a];
    let moved = false;
    for (let k = frozen + 1; k < 3; k++) { const n = Math.min(max[k], a[k] + rates[k] * STEP); if (n > a[k] + 1e-9) { a[k] = n; moved = true; } }
    if (!moved) break;
    const h = hit(a, frozen + 1);
    if (h >= 0) { for (let k = frozen + 1; k <= h; k++) a[k] = prev[k]; frozen = h; }
  }
  return a;
}

/**
 * Tư thế ngón ôm vật: từ `from`, mọi ngón (trừ các ngón trong `keep`: 0 cái, 1 trỏ … 4 út) co tới khi chạm `boxes`.
 * `hand`: ma trận bàn tay trong hệ của các hộp bao.
 */
export function solveGrip(side: Side, hand: THREE.Matrix4, boxes: readonly Box[], from: HandPose, keep: readonly number[] = []): HandPose {
  const out = clonePose(from);
  for (let f = 0; f < 4; f++) {
    if (keep.includes(f + 1)) continue;
    const sp = from.f[f][0];
    const W = HAND.fingerW[f], Wk = [W, W * 0.94, W * 0.88], T = [HAND.fingerT, HAND.fingerT, HAND.fingerT * 0.9];
    const a = sweep([from.f[f][1], from.f[f][2], from.f[f][3]], FINGER_MIN, FINGER_MAX, RATES, (a, k0) => {
      fingerFK(side, f, hand, sp, a);
      for (let k = k0; k < 3; k++) if (segHit(_T[k], 0, HAND.seg[f][k], Wk[k], T[k], boxes, k === 2)) return k;
      return -1;
    });
    out.f[f][1] = a[0]; out.f[f][2] = a[1]; out.f[f][3] = a[2];
  }
  if (!keep.includes(0)) {
    // Thử vài độ dạng / độ xoay quanh tư thế xuất phát, giữ cách ngón cái nằm áp vật nhất (không dựng lơ lửng)
    let best = from.t, score = Infinity;
    for (const d2 of THUMB_TRY_ABD) for (const d1 of THUMB_TRY_ROLL) {
      const t = [...from.t];
      t[1] += d1; t[2] += d2;
      const a = sweep([t[0], t[3], t[4]], THUMB_MIN, THUMB_MAX, THUMB_RATES, (a, k0) => {
        t[0] = a[0]; t[3] = a[1]; t[4] = a[2];
        thumbFK(side, hand, t);
        for (let k = k0; k < 3; k++) if (segHit(_T[k], k === 0 ? HAND.thumbHidden : 0, HAND.thumbSeg[k], HAND.thumbW[k], HAND.thumbT[k], boxes, k === 2)) return k;
        return -1;
      });
      t[0] = a[0]; t[3] = a[1]; t[4] = a[2];
      const sc = thumbGap(side, hand, t, boxes) + 0.002 * (Math.abs(d1) + Math.abs(d2));
      if (sc < score) { score = sc; best = t; }
    }
    out.t = [...best];
  }
  return out;
}

/** Độ dạng (t[2]) và độ xoay (t[1]) ngón cái thử thêm quanh tư thế xuất phát. */
const THUMB_TRY_ABD = [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3];
const THUMB_TRY_ROLL = [-0.3, 0, 0.3, 0.6];

/** Khoảng cách tới hộp gần nhất (0 nếu ở trong). */
function gap(p: THREE.Vector3, boxes: readonly Box[]) {
  let d = Infinity;
  for (const [a, b] of boxes) {
    const dx = Math.max(a.x - p.x, 0, p.x - b.x), dy = Math.max(a.y - p.y, 0, p.y - b.y), dz = Math.max(a.z - p.z, 0, p.z - b.z);
    d = Math.min(d, Math.sqrt(dx * dx + dy * dy + dz * dz));
  }
  return d;
}
/** Khe hở trung bình giữa mặt lòng hai đốt ngoài của ngón cái và vật: 0 là nằm áp hẳn, lớn là dựng lơ lửng. */
function thumbGap(side: Side, hand: THREE.Matrix4, t: number[], boxes: readonly Box[]) {
  thumbFK(side, hand, t);
  let sum = 0, n = 0;
  for (let k = 1; k < 3; k++) for (const u of SEG_T) {
    _p.set(0, -HAND.thumbSeg[k] * u, -HAND.thumbT[k] / 2).applyMatrix4(_T[k]);
    sum += gap(_p, boxes); n++;
  }
  return sum / n;
}

/** Đầu ngón trỏ (giữa mặt đầu ngón) trong hệ bàn tay, với tư thế `p`. */
export function indexTip(side: Side, p: HandPose, out: THREE.Vector3) {
  fingerFK(side, 0, _R.identity(), p.f[0][0], [p.f[0][1], p.f[0][2], p.f[0][3]]);
  return out.set(0, -HAND.seg[0][2], 0).applyMatrix4(_T[2]);
}

// ---------- Cánh tay: IK hai khớp, duỗi thẳng ----------
interface Arm { upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D; fh: FingerHand; l1: number; l2: number }
/**
 * Khoảng cách vai ảo → cổ tay so với tổng chiều dài cánh tay. 0,999 cho khuỷu ≈ 5°, trùng với mức tay súng
 * (fpHandRig STRAIGHT.reach).
 */
const REACH = 0.999;
const _m = new THREE.Matrix4(), _w = new THREE.Vector3(), _qh = new THREE.Quaternion(), _sc = new THREE.Vector3();
const _h = new THREE.Vector3(), _s = new THREE.Vector3(), _pl = new THREE.Vector3(), _el = new THREE.Vector3(), _xh = new THREE.Vector3();
const _qu = new THREE.Quaternion(), _ql = new THREE.Quaternion(), _t1 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _bm = new THREE.Matrix4();
/** Quaternion có trục −Y theo `dir` và trục X gần `xHint` nhất. */
function boneQ(out: THREE.Quaternion, dir: THREE.Vector3, xHint: THREE.Vector3) {
  const Y = _a.copy(dir).negate();
  const X = _b.copy(xHint).addScaledVector(Y, -xHint.dot(Y));
  if (X.lengthSq() < 1e-8) X.set(Y.y, -Y.x, 0);
  X.normalize();
  const Z = _c.crossVectors(X, Y);
  return out.setFromRotationMatrix(_bm.makeBasis(X, Y, Z));
}

/**
 * Điểm neo vai trong hệ camera khi cần khuỷu gập (lúc ném, lúc buông bom, lúc dụng cụ đang xoay). Nó thấp hơn nhiều
 * so với FP_SHOULDER.real của tay súng (±0,2, −0,34, 0,08). Khoảng cách tới cổ tay bị kẹp ≤ chiều dài tay, nên vai
 * thực tế nằm trên đường cổ tay → điểm neo. Neo thấp thì cánh tay đi lên từ dưới đáy màn hình. Lúc ném, bom lên cao
 * sát mắt mà bắp tay trên không thò vào góc màn hình.
 */
const REAL: Record<Side, THREE.Vector3> = { L: V(-0.22, -0.72, 0.1), R: V(0.22, -0.72, 0.1) };
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const _hc = new THREE.Vector3(), _rs = new THREE.Vector3(), _qc = new THREE.Quaternion();

/** Hai cánh tay .glb (bàn tay 5 ngón) do code đặt tư thế. */
export class BombArms {
  private rootInv = new THREE.Matrix4();
  /** Hệ nhóm chứa → camera và ngược lại (nhóm chứa nằm trong root của viewmodel). */
  private toCam = new THREE.Matrix4();
  private fromCam = new THREE.Matrix4();
  /** 0..1: kéo vai về vai thật, khuỷu được gập (lúc ném bom tay vung theo). */
  private bend = 0;
  private constructor(readonly scene: THREE.Object3D, private arms: Record<Side, Arm>) {
    // Ẩn quả lựu (và ổ cắm tay trái), chỉ giữ cánh tay
    for (const n of ['WeaponSocket', 'WeaponSocket_L']) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
    // Hệ của node Root so với nhóm chứa cảnh (thường là đơn vị)
    const root = scene.getObjectByName('Root');
    const chain = new THREE.Matrix4();
    for (let o: THREE.Object3D | null = root ?? null; o; o = o === scene ? null : o.parent) { o.updateMatrix(); chain.premultiply(o.matrix); }
    this.rootInv.copy(chain).invert();
  }
  /** Lắp từ cảnh fp (tay lựu .glb đã có bàn tay 5 ngón); null nếu thiếu xương hay bàn tay. */
  static from(scene: THREE.Object3D): BombArms | null {
    const arms = {} as Record<Side, Arm>;
    for (const s of ['L', 'R'] as Side[]) {
      const upper = scene.getObjectByName('UpperArm_' + s), lower = scene.getObjectByName('LowerArm_' + s), hand = scene.getObjectByName('Hand_' + s);
      const fh = findHand(scene, s);
      if (!upper || !lower || !hand || !fh) return null;
      arms[s] = { upper, lower, hand, fh, l1: lower.position.length(), l2: hand.position.length() };
    }
    return new BombArms(scene, arms);
  }
  /**
   * Khung của khung hình: `vm` = ma trận root của viewmodel trong hệ camera (nhóm chứa cảnh tay nằm ở gốc root).
   * `bend` 0..1: kéo vai về vai thật, khuỷu được gập (lúc ném bom).
   */
  frame(vm: THREE.Matrix4, bend = 0) {
    this.toCam.copy(vm);
    this.fromCam.copy(vm).invert();
    this.bend = bend;
  }
  /**
   * Đặt tay `side`: ma trận bàn tay `m` (gốc xương Hand = cổ tay) trong hệ nhóm chứa cảnh, tư thế ngón `pose`.
   * Vai ảo đặt lùi dọc trục bàn tay cách cổ tay REACH × chiều dài tay → cánh tay thẳng, cổ tay thẳng; khuỷu chùng nhẹ
   * xuống dưới, ra ngoài. Khi trục bàn tay chúc xuống hay quay ngược về camera (lúc dụng cụ đang xoay), vai ảo sẽ
   * thò vào khung nhìn. Lúc đó, và lúc ném bom, vai kéo dần về vai thật: cánh tay luôn đi ra từ dưới, sau camera.
   */
  place(side: Side, m: THREE.Matrix4, pose: HandPose, bend = 0) {
    const a = this.arms[side];
    _m.multiplyMatrices(this.rootInv, m).decompose(_w, _qh, _sc);
    const H = _h.set(0, -1, 0).applyQuaternion(_qh);
    const len = a.l1 + a.l2;
    const S = _s.copy(_w).addScaledVector(H, -REACH * len);
    // Trục bàn tay trong hệ camera: chĩa ra trước, không chúc xuống → giữ vai ảo (tay thẳng)
    this.toCam.decompose(_rs, _qc, _sc);
    const hc = _hc.copy(H).applyQuaternion(_qc);
    const w = Math.max(1 - smooth(0.3, 0.6, -hc.z) * smooth(-0.45, -0.2, hc.y), this.bend, bend);
    if (w > 0.001) {
      _rs.copy(REAL[side]).applyMatrix4(this.fromCam).applyMatrix4(this.rootInv);
      S.lerp(_rs, w);
    }
    // Khoảng vai → cổ tay: không quá REACH × chiều dài (thẳng), không ngắn hơn 0,35 × chiều dài
    let d = _t1.subVectors(_w, S).length();
    const dc = clamp(d, 0.35 * len, REACH * len);
    if (Math.abs(dc - d) > 1e-6) { S.copy(_w).addScaledVector(_t1.normalize(), -dc); d = dc; }
    const dir = _t1.subVectors(_w, S).normalize();
    const sg = side === 'R' ? 1 : -1;
    const pole = _pl.set(0.45 * sg, -1, 0.1);
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const along = (a.l1 * a.l1 - a.l2 * a.l2 + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, a.l1 * a.l1 - along * along));
    const E = _el.copy(S).addScaledVector(dir, along).addScaledVector(pole, out);
    const xh = _xh.set(1, 0, 0).applyQuaternion(_qh);
    boneQ(_qu, _t1.subVectors(E, S).normalize(), xh);
    boneQ(_ql, _t2.subVectors(_w, E).normalize(), xh);
    a.upper.position.copy(S);
    a.upper.quaternion.copy(_qu);
    a.lower.quaternion.copy(_qu).invert().multiply(_ql);
    a.hand.quaternion.copy(_ql).invert().multiply(_qh);
    setPose(a.fh, pose);
  }
  /**
   * Đặt tay theo hướng khuỷu cho sẵn (băng bó: cẳng tay nằm ngang trước mặt, không theo trục bàn tay như place).
   * `m`: ma trận bàn tay (gốc = cổ tay); `elbow`: điểm cẳng tay hướng về; `shoulder`: điểm bắp tay hướng về. Hệ nhóm chứa cảnh;
   * chiều dài hai đoạn giữ đúng của xương.
   */
  placeAt(side: Side, m: THREE.Matrix4, pose: HandPose, elbow: THREE.Vector3, shoulder: THREE.Vector3) {
    const a = this.arms[side];
    _m.multiplyMatrices(this.rootInv, m).decompose(_w, _qh, _sc);
    const lo = _t1.subVectors(_w, _s.copy(elbow).applyMatrix4(this.rootInv)).normalize();
    const E = _el.copy(_w).addScaledVector(lo, -a.l2);
    const up = _t2.subVectors(E, _s.copy(shoulder).applyMatrix4(this.rootInv)).normalize();
    const xh = _xh.set(1, 0, 0).applyQuaternion(_qh);
    boneQ(_ql, lo, xh);
    boneQ(_qu, up, xh);
    a.upper.position.copy(E).addScaledVector(up, -a.l1);
    a.upper.quaternion.copy(_qu);
    a.lower.quaternion.copy(_qu).invert().multiply(_ql);
    a.hand.quaternion.copy(_ql).invert().multiply(_qh);
    setPose(a.fh, pose);
  }
  /** Xương cẳng tay / bàn tay để gắn vật (băng quấn, cuộn băng). */
  bone(side: Side, part: 'lower' | 'hand') { return this.arms[side][part]; }
}

// ---------- Bom ----------
/**
 * Hộp bao thân bom (hệ thân bom của viewmodel.ts):
 * - 4 thỏi thuốc nổ và 2 tấm kẹp;
 * - bàn phím, phím, màn hình;
 * - dây điện mép phải.
 */
export const BOMB_BOXES: readonly Box[] = [
  bx(-0.125, -0.0425, -0.145, 0.125, 0.0425, 0.025),
  bx(-0.095, 0.0375, -0.125, 0.055, 0.071, -0.005),
  bx(0.088, 0.025, -0.14, 0.122, 0.055, 0.02),
];
/** Thân bom lúc gỡ: như trên, thêm bảng dây và nẹp ở mặt trên. */
export const DEFUSE_BOXES: readonly Box[] = [
  bx(-0.125, -0.0425, -0.145, 0.125, 0.0425, 0.025),
  bx(-0.105, 0.04, -0.135, 0.105, 0.072, 0.005),
];
/** Bó cán kìm (hệ nhóm kìm) và hộp bộ gỡ bom (hệ nhóm bộ gỡ). */
export const PLIER_BOXES: readonly Box[] = [bx(-0.026, -0.012, -0.006, 0.026, 0.004, 0.095)];
export const KIT_BOXES: readonly Box[] = [bx(-0.04, -0.0175, -0.055, 0.04, 0.0175, 0.055)];

/** Tay mở hờ làm điểm xuất phát cho ngón co tới khi chạm vật (ngón hơi duỗi ngửa để không kẹt vào vật ngay từ đầu). */
export const OPEN: HandPose = { t: [0.15, 0.6, 0.45, 0, 0], f: [[0.04, -0.1, 0, 0], [0.01, -0.1, 0, 0], [-0.02, -0.1, 0, 0], [-0.05, -0.1, 0, 0]] };
/**
 * Như OPEN, cho tay ôm mặt đầu khối bom: ngón cái dạng cao (0,9 rad) trong mặt phẳng lòng bàn tay, xoay ít (0,3 rad).
 * Đốt gốc ngón cái vượt lên khỏi mép trên rồi hai đốt sau mới gập xuống, nằm trên mặt trên khối (bên phải: trên bó dây).
 * Dạng ít thì ngón cái dựng đứng bên cạnh mép trên, lơ lửng ngoài khối.
 */
export const HOLD: HandPose = { t: [0, 0.3, 0.9, 0, 0], f: OPEN.f };
/** Tay phải bấm phím: ngón trỏ duỗi, ba ngón còn lại nắm lại, ngón cái gập ép bên ngón giữa. */
/** Ngón trỏ cong nhẹ ba khớp (như người bấm phím thật, không duỗi cứng như que). */
export const TYPE: HandPose = { t: [0.75, 0.85, 0.15, 0.45, 0.5], f: [[0, 0.14, 0.2, 0.12], [0, 1.45, 1.6, 1.0], [-0.02, 1.45, 1.6, 1.0], [-0.05, 1.4, 1.55, 1.0]] };

/**
 * Cầm bom: lòng bàn tay áp hai mặt đầu khối, ngón cái vắt lên mặt trên, bốn ngón ôm lên mép trước và quặp vào mặt
 * trước. Trục bàn tay gần nằm ngang, chếch lên một chút, song song mặt đầu khối. Bàn tay ở hai bên nên mắt thấy rõ,
 * hai cánh tay thẳng chìa ra từ hai góc dưới màn hình. Lòng bàn tay đỡ dưới đáy thì bị chính khối bom che khuất.
 */
export const CARRY: Record<Side, Grip> = {
  R: { H: V(0, 0.12, -1), N: V(-1, 0, 0), C: V(0.125, -0.008, -0.055) },
  L: { H: V(0, 0.12, -1), N: V(1, 0, 0), C: V(-0.125, -0.008, -0.055) },
};
/**
 * Bom đã đặt: thân nghiêng 1,1 rad, mặt phím ngửa về phía mắt. Tay vẫn cầm như trên: lòng bàn tay áp mặt đầu khối,
 * ngón cái phía trên, bốn ngón quặp mặt đáy. Trong hệ thân bom, trục bàn tay chếch xuống mặt đáy. Trong hệ camera
 * trục ấy vẫn gần nằm ngang trước mặt, nên cánh tay vẫn thẳng từ vai ra.
 */
const SET: Record<Side, Grip> = {
  L: { H: V(0, -0.75, -0.66), N: V(1, 0, 0), C: V(-0.125, 0.0, -0.06) },
  R: { H: V(0, -0.75, -0.66), N: V(-1, 0, 0), C: V(0.125, 0.0, -0.06) },
};

/**
 * Cách cầm giữa CARRY (t = 0) và SET (t = 1). Lòng bàn tay vẫn áp mặt đầu khối. Trục bàn tay quay ngược với độ
 * nghiêng của thân, nên trong hệ camera tay gần như đứng yên.
 */
/** Số nấc giải sẵn tư thế ngón giữa CARRY và SET. */
const ROLL_STEPS = 8;
function rollGrip(side: Side, t: number, out: Grip): Grip {
  const a = CARRY[side], b = SET[side];
  out.H.lerpVectors(a.H, b.H, t).normalize();
  out.N.lerpVectors(a.N, b.N, t).normalize();
  out.C.lerpVectors(a.C, b.C, t);
  return out;
}

/** Vai thật (hệ camera) dùng để chọn hướng cánh tay phải khi bấm phím: lệch phải để cẳng tay vào từ góc dưới phải. */
const TYPE_SHOULDER = V(0.3, -0.36, 0.05);
/** Mức kéo vai phải về vai thật khi bấm phím / cầm dụng cụ gỡ (0 = tay thẳng theo trục bàn tay, 1 = vai thật). */
const ARM_DIAG = 0.85;
/** Buông bom (đặt xong): hai tay rút xuống, về phía người, ra khỏi khung nhìn. Giơ lên thì trông như giơ tay đầu hàng. */
const LIFT: Record<Side, THREE.Vector3> = { L: V(-0.05, -0.12, 0.14), R: V(0.05, -0.12, 0.14) };

const _g: Grip = { H: new THREE.Vector3(), N: new THREE.Vector3(), C: new THREE.Vector3() };
const _gm = new THREE.Matrix4(), _hm = new THREE.Matrix4(), _tm = new THREE.Matrix4();
const _k = new THREE.Vector3(), _kn = new THREE.Vector3(), _tip = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const _pose = clonePose(POSES.relaxed);

const copyPose = (a: HandPose, out: HandPose) => { for (let i = 0; i < 5; i++) out.t[i] = a.t[i]; for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) out.f[f][i] = a.f[f][i]; return out; };

/** Tay cầm bom và đặt bom. pose() tính tư thế, apply() đặt xương (sau khi root của viewmodel đã xong khung hình). */
export class BombHands {
  private cache = new Map<string, HandPose>();
  private mid: Record<Side, HandPose> = { L: clonePose(POSES.relaxed), R: clonePose(POSES.relaxed) };
  private mats: Record<Side, THREE.Matrix4> = { L: new THREE.Matrix4(), R: new THREE.Matrix4() };
  private poses: Record<Side, HandPose> = { L: clonePose(POSES.relaxed), R: clonePose(POSES.relaxed) };
  /** Mức buông bom lúc đặt xong: hai tay rút về theo vai thật (khuỷu gập), không giơ thẳng lên trời. */
  private lift = 0;
  private reach = 0;
  constructor(readonly arms: BombArms) {}
  /** Đặt xương hai tay theo tư thế pose() vừa tính; vm: ma trận root viewmodel (hệ camera), bend: xem BombArms.frame. */
  apply(vm: THREE.Matrix4, bend = 0) {
    this.arms.frame(vm, Math.max(bend, this.lift));
    this.arms.place('L', this.mats.L, this.poses.L);
    // Tay phải bấm phím: vai kéo về vai thật thấp bên phải → cánh tay đi chéo lên từ góc dưới phải, không nằm ngang che màn hình
    this.arms.place('R', this.mats.R, this.poses.R, ARM_DIAG * this.reach);
  }

  /** Tư thế ngón ở nấc `i` (0 = CARRY … ROLL_STEPS = SET), giải một lần rồi nhớ. */
  private roll(side: Side, i: number): HandPose {
    const key = side + i;
    let p = this.cache.get(key);
    if (!p) {
      const g = rollGrip(side, i / ROLL_STEPS, { H: new THREE.Vector3(), N: new THREE.Vector3(), C: new THREE.Vector3() });
      p = solveGrip(side, gripMatrix(g), BOMB_BOXES, HOLD);
      this.cache.set(key, p);
    }
    return p;
  }

  /**
   * Đặt hai tay theo thân bom.
   * - body: ma trận thân bom trong hệ nhóm chứa cảnh tay.
   * - down 0..1: đang cầm → bom đã đặt xuống đất.
   * - reach 0..1: tay phải giữ mép phải → ngón trỏ trên phím; key: phím (hệ thân bom); press 0..1: nhấn xuống.
   * - lift 0..1: buông bom, hai tay đưa lên khỏi màn hình.
   */
  pose(body: THREE.Matrix4, down: number, reach: number, key: THREE.Vector3, press: number, lift: number) {
    this.lift = lift;
    this.reach = reach;
    for (const side of ['L', 'R'] as Side[]) {
      // Tay giữ bom (đỡ đáy → áp mặt đầu)
      const t = down <= 0.001 ? 0 : down >= 0.999 ? 1 : down;
      gripMatrix(rollGrip(side, t, _g), _gm);
      // Ngón: trộn hai nấc đã giải sẵn kề nhau (không giải lại mỗi khung hình)
      const n = t * ROLL_STEPS, i = Math.min(ROLL_STEPS - 1, Math.floor(n));
      let pose = n - i < 1e-6 ? this.roll(side, i) : mixPose(this.roll(side, i), this.roll(side, i + 1), n - i, this.mid[side]);
      _hm.multiplyMatrices(body, _gm);
      if (side === 'R' && reach > 0.001) {
        // Ngón trỏ tới phím: cổ tay lùi từ phím theo hướng vai → phím (cánh tay thẳng), lòng bàn tay úp xuống
        _k.copy(key).add(_kn.set(0, 0.004 + 0.022 * (1 - press), 0)).applyMatrix4(body);
        // Cổ tay gập xuống một chút khi ấn (lực đi từ cổ tay ra đầu ngón), không chỉ cả cánh tay tịnh tiến
        const H = _p1.subVectors(_k, TYPE_SHOULDER).normalize();
        H.y -= 0.08 * press; H.normalize();
        const N = _p2.set(0, -1, 0).addScaledVector(H, H.y).normalize();
        _g.H.copy(H); _g.N.copy(N); _g.C.set(0, 0, 0); _g.palm = undefined;
        gripMatrix(_g, _tm);
        indexTip('R', TYPE, _tip).applyMatrix4(_tm.clone().setPosition(0, 0, 0));
        _tm.setPosition(_k.x - _tip.x, _k.y - _tip.y, _k.z - _tip.z);
        // Trộn: vị trí theo đường thẳng, hướng quay theo slerp
        _hm.decompose(_p1, _q1, _sc);
        _tm.decompose(_p2, _q2, _sc);
        _p1.lerp(_p2, reach);
        _q1.slerp(_q2, reach);
        _hm.compose(_p1, _q1, _one);
        pose = mixPose(pose, TYPE, reach, _pose);
      }
      if (lift > 0.001) {
        _hm.decompose(_p1, _q1, _sc);
        _p1.addScaledVector(LIFT[side], lift);
        _hm.compose(_p1, _q1, _one);
        pose = mixPose(pose, POSES.relaxed, lift, side === 'R' && reach > 0.001 ? _pose : this.mid[side]);
      }
      this.mats[side].copy(_hm);
      copyPose(pose, this.poses[side]);
    }
  }
}

/**
 * Cách cầm kìm (hệ nhóm kìm): lòng bàn tay áp cán phải, bốn ngón vòng qua mặt trên bó cán, ôm sang cán trái.
 * Bóp hai cán vào nhau như cầm kìm thật. Ngón cái nằm trên, chỉ về phía hàm. Trục bàn tay đi lên khỏi mặt bó cán
 * và về phía hàm: theo hướng kìm lúc cắt, trong hệ camera đó là phía trước, hơi lên, chếch trái. Vì vậy cánh tay
 * thẳng vào từ góc dưới phải.
 */
export const PLIER_GRIP: Grip = { H: V(-0.07, 0.72, -0.69), N: V(-1, 0, 0), C: V(0.026, -0.004, 0.05) };
/** Cách cầm bộ gỡ bom (hệ nhóm bộ gỡ): lòng bàn tay áp mặt phải hộp, ngón cái phía trên, bốn ngón quặp mặt dưới. */
export const KIT_GRIP: Grip = { H: V(0, -0.75, -0.66), N: V(-1, 0, 0), C: V(0.04, 0, 0.012) };

/** Tay gỡ bom: tay trái giữ mép trái thân bom, tay phải cầm kìm hoặc bộ gỡ. */
export class DefuseHands {
  private cache = new Map<string, HandPose>();
  constructor(readonly arms: BombArms) {}
  private solved(key: string, side: Side, g: Grip, boxes: readonly Box[], from = OPEN) {
    let p = this.cache.get(key);
    if (!p) { p = solveGrip(side, gripMatrix(g, _gm), boxes, from); this.cache.set(key, p); }
    return p;
  }
  /**
   * body: ma trận thân bom trong hệ nhóm chứa cảnh tay; inL: độ lệch tay trái lúc đưa vào (hệ nhóm chứa);
   * tool: ma trận kìm hoặc bộ gỡ; kit: đang dùng bộ gỡ; vm: ma trận root viewmodel (hệ camera).
   */
  private thumbPose = clonePose(POSES.relaxed);
  /** thumb 0..1: ngón cái ấn nút trên bộ gỡ (chỉ khi kit). */
  pose(body: THREE.Matrix4, inL: THREE.Vector3, tool: THREE.Matrix4, kit: boolean, vm: THREE.Matrix4, thumb = 0) {
    this.arms.frame(vm);
    const pl = this.solved('L', 'L', SET.L, DEFUSE_BOXES, HOLD);
    _hm.multiplyMatrices(body, gripMatrix(SET.L, _gm));
    _hm.decompose(_p1, _q1, _sc);
    _hm.compose(_p1.add(inL), _q1, _one);
    this.arms.place('L', _hm, pl);
    const g = kit ? KIT_GRIP : PLIER_GRIP;
    let pr = this.solved(kit ? 'kit' : 'plier', 'R', g, kit ? KIT_BOXES : PLIER_BOXES);
    if (kit && thumb > 0) {
      // Ấn nút: ngón cái gập hai đốt ngoài xuống mặt hộp
      pr = copyPose(pr, this.thumbPose);
      pr.t[3] += 0.6 * thumb; pr.t[4] += 0.8 * thumb; pr.t[0] += 0.25 * thumb;
    }
    _hm.multiplyMatrices(tool, gripMatrix(g, _gm));
    this.arms.place('R', _hm, pr, ARM_DIAG);
  }
}

// ---------- Nhịp đặt bom / cắt dây (thuần, không cần WebGL) ----------
const easeIO = (t: number) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Thứ tự phím gõ (0..8, bàn phím 3×3), như mã thật (không lần lượt trái sang phải), mỗi bước sang phím kề để ngón rê ngắn. */
export const PLANT_KEYS = [6, 4, 1, 5, 8, 7, 3];
/** Phím `k` của bàn phím trong hệ thân bom (khớp với lưới phím của viewmodel.ts). */
export const keyPos = (k: number, out: THREE.Vector3) => out.set(-0.06 + (k % 3) * 0.035, 0.072, -0.03 - Math.floor(k / 3) * 0.03);

/**
 * Bom đặt xong nằm trước mũi chân người đặt PLANT_BOMB_FORWARD mét (cùng chỗ bom dưới đất của mô hình người thứ ba,
 * tpBomb.ts). Chỉ là chỗ vẽ: vị trí luật của bom (bán kính gỡ, nổ) vẫn là chỗ người đứng.
 */
export const PLANT_BOMB_FORWARD = 0.35;
/** Lúc quỳ đặt / gỡ bom camera quay dần nhìn vào bom dưới đất, bom nằm thấp hơn tâm màn hình ngần này (rad). Chỉ là hình. */
export const PLANT_LOOK_BELOW = 0.42;
/** Người quỳ cần bấy nhiêu mét trống trước mặt cho đầu, tay và quả bom. */
export const PLANT_ROOM = 0.54;
/** Đặt bom sát tường: cả người (hình) lẫn bom lùi lại bấy nhiêu (thế giới, m) để đầu và bom không thò vào tường. */
export function plantBack(pos: { x: number; y: number; z: number }, yaw: number, out: THREE.Vector3, w: BodyWorld = bodyWorld): THREE.Vector3 {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), back = PLANT_ROOM - clearAhead(w, pos.x, pos.y, pos.z, fx, fz, PLANT_ROOM, 0.13, 0.6);
  if (back <= 0) return out.set(0, 0, 0);
  const s = Math.min(back, clearAhead(w, pos.x, pos.y, pos.z, -fx, -fz, back, 0.25));
  return out.set(-fx * s, 0, -fz * s);
}
/**
 * Chỗ quỳ của người ở `pos` (chân), quay mặt `yaw`. Gỡ bom (`bomb`: chỗ quả bom nằm): quay về bom, nhích tới vừa tầm tay nếu lối đi
 * trống, đứng sát quá thì lùi lại. Đặt bom (`bomb` null): lùi khỏi tường trước mặt. Hình và vùng trúng đạn cùng quỳ ở đây.
 */
export function kneelSpot(w: BodyWorld, pos: { x: number; y: number; z: number }, yaw: number, bomb: { x: number; z: number } | null): KneelSpot {
  const { x, y, z } = pos, out: KneelSpot = { x: 0, y: 0, z: 0, yaw };
  if (bomb) {
    const bx = bomb.x - x, bz = bomb.z - z, R = KNEEL_REACH;
    if (Math.hypot(bx, bz) > 0.12) out.yaw = Math.atan2(-bx, -bz);   // giẫm ngay trên bom thì khỏi quay, chỉ lùi lại
    const fx = -Math.sin(out.yaw), fz = -Math.cos(out.yaw), d = bx * fx + bz * fz;
    const go = d < R.near ? -clearAhead(w, x, y, z, -fx, -fz, Math.min(R.near - d, R.back), 0.3) : d > R.far ? clearAhead(w, x, y, z, fx, fz, Math.min(d - R.far, R.max), 0.2) : 0;
    out.x = fx * go; out.z = fz * go;
  } else { const b = plantBack(pos, yaw, new THREE.Vector3(), w); out.x = b.x; out.z = b.z; }
  out.y = clamp((groundY(w, x + out.x, y, z + out.z) ?? y) - y, -0.3, 0.3);
  return out;
}
/** Chỗ bom nằm dưới đất (thế giới) khi người đứng ở `pos` (chân), quay mặt `yaw`: nằm trên mặt đất thật, không thò vào tường trước mặt. */
export function plantSpot(pos: { x: number; y: number; z: number }, yaw: number, out: THREE.Vector3): THREE.Vector3 {
  plantBack(pos, yaw, out);
  const x = pos.x + out.x - Math.sin(yaw) * PLANT_BOMB_FORWARD, z = pos.z + out.z - Math.cos(yaw) * PLANT_BOMB_FORWARD;
  return out.set(x, pos.y + clamp((groundY(bodyWorld, x, pos.y, z) ?? pos.y) - pos.y, -0.25, 0.25), z);
}

/** Một khung hình đặt bom. */
export interface PlantFrame {
  /** 0..1: đang cầm → bom nằm dưới đất. */
  down: number;
  /** 0..1: tay phải giữ mép → ngón trỏ trên phím. */
  reach: number;
  /** 0..1: đầu ngón ấn phím xuống. */
  press: number;
  /** 0..1: buông bom, rút tay về. */
  lift: number;
  /** 0..1..0: bom chạm đất thì lún nhẹ rồi đứng yên. */
  settle: number;
  /** Số chữ số đã nhập (đèn sáng). */
  digits: number;
}
/**
 * Nhịp đặt bom theo tiến độ p (0..1), độc lập thời lượng (game đặt 3 s):
 * - 0–0,22: hai tay hạ bom xuống đất (ease vào/ra kiểu nặng), 0,2–0,26 chạm đất lún nhẹ;
 * - 0,24–0,9: mỗi chữ số một nhịp: rê ngón sang phím mới (nhấc cao, 0–28%), ấn (30–52%, nhanh dần),
 *   giữ (52–60%), nhả (60–84%), đèn sáng lúc ấn chạm đáy;
 * - 0,9–1: buông bom, rút tay.
 * `key` nhận vị trí đầu ngón nhắm tới (hệ thân bom, đã cộng độ nhấc khi rê).
 */
export function plantPose(p: number, key: THREE.Vector3, n = PLANT_KEYS.length): PlantFrame {
  const down = easeIO(p / 0.22);
  const sp = clamp((p - 0.2) / 0.07, 0, 1);
  const settle = sp > 0 && sp < 1 ? Math.sin(Math.PI * sp) * (1 - sp) * 2 : 0;
  const lift = easeIO((p - 0.9) / 0.1);
  const reach = easeIO((p - 0.19) / 0.07) * (1 - lift);
  const typing = clamp((p - 0.24) / 0.66, 0, 1);
  const beat = Math.min(n - 1e-6, typing * n);
  const i = Math.floor(beat), u = beat - i;
  const cur = PLANT_KEYS[i % PLANT_KEYS.length], prev = PLANT_KEYS[Math.max(0, i - 1) % PLANT_KEYS.length];
  const tr = i === 0 ? 1 : easeIO(u / 0.28);
  keyPos(prev, _a);
  keyPos(cur, key).sub(_a).multiplyScalar(tr).add(_a);
  key.y += 0.012 * Math.sin(Math.PI * clamp(u / 0.28, 0, 1)) * (i === 0 ? 0 : 1);
  let press = 0;
  if (p > 0.24 && p < 0.9) {
    if (u >= 0.3 && u < 0.52) press = Math.pow((u - 0.3) / 0.22, 2);
    else if (u >= 0.52 && u < 0.6) press = 1;
    else if (u >= 0.6 && u < 0.84) press = 1 - easeIO((u - 0.6) / 0.24);
  }
  const digits = p >= 0.9 ? n : Math.min(n, i + (p > 0.24 && u >= 0.52 ? 1 : 0));
  return { down, reach, press, lift, settle, digits };
}

/** Một khung hình cắt một dây bằng kìm. */
export interface CutFrame {
  /** Độ mở mỗi hàm kìm (rad). */
  open: number;
  /** Xoay cổ tay quanh trục kìm (rad): dò dây thì lắc nhẹ, bóp thì vặn theo lực tay. */
  roll: number;
  /** Giật kìm lùi lại sau khi cắt (m, dọc hệ camera: lên và về phía người). */
  tug: number;
  /** 0..1: lực bóp (tay trái đè bom xuống theo). */
  squeeze: number;
}
/**
 * Nhịp cắt một dây theo `local` (0..1 trong đoạn của dây): đưa kìm tới với hàm mở (0–35%), dò dây (35–74%, lắc cổ tay
 * nhẹ), bóp (74–85%, dây đứt ở 85% như CUT_AT), giữ một chút, nhả hàm và giật kìm ra (85–100%).
 */
export function cutPose(local: number): CutFrame {
  const OPEN = 0.35;
  if (local < 0.35) return { open: OPEN, roll: 0, tug: 0, squeeze: 0 };
  if (local < 0.74) {
    const w = (local - 0.35) / 0.39;
    return { open: 0.31 + 0.04 * Math.cos(w * Math.PI * 4), roll: 0.07 * Math.sin(w * Math.PI * 3), tug: 0, squeeze: 0 };
  }
  if (local < 0.85) {
    const s = Math.pow((local - 0.74) / 0.11, 1.6);
    return { open: 0.35 * (1 - s), roll: 0.22 * s, tug: 0, squeeze: s };
  }
  const r = (local - 0.85) / 0.15;
  const hold = r < 0.25 ? 1 : 1 - easeIO((r - 0.25) / 0.75);
  return { open: OPEN * (1 - hold), roll: 0.22 * hold, tug: 0.018 * Math.sin(Math.PI * clamp(r * 1.3, 0, 1)), squeeze: hold };
}

/** Một khung hình thao tác bộ gỡ bom. */
export interface KitFrame {
  /** 0..1: ngón cái ấn nút. */
  thumb: number;
  /** Xoay cổ tay quanh trục hộp (rad): vặn chỉnh như dò tín hiệu. */
  roll: number;
  /** 0..1: ấn hộp đè vào bảng dây (theo nhịp ấn nút). */
  push: number;
}
/** Số bước của bộ gỡ (bằng số đèn trên hộp). */
export const KIT_STEPS = 5;
/**
 * Nhịp bộ gỡ theo `work` (0..1, phần thời gian thao tác): mỗi bước (1 đèn) ấn nút một lần (0–12% ấn, giữ tới 22%, nhả
 * tới 40%), rồi vặn cổ tay qua lại một lượt chậm (40–100%) như chỉnh kẹp cho khớp dây. Bước cuối không vặn nữa.
 */
export function kitPose(work: number): KitFrame {
  if (work <= 0 || work >= 1) return { thumb: 0, roll: 0, push: 0 };
  const b = work * KIT_STEPS, i = Math.floor(b), u = b - i;
  const thumb = u < 0.12 ? easeIO(u / 0.12) : u < 0.22 ? 1 : u < 0.4 ? 1 - easeIO((u - 0.22) / 0.18) : 0;
  const roll = i < KIT_STEPS - 1 && u >= 0.4 ? 0.12 * Math.sin(Math.PI * 2 * (u - 0.4) / 0.6) * Math.sin(Math.PI * (u - 0.4) / 0.6) : 0;
  return { thumb, roll, push: thumb };
}
