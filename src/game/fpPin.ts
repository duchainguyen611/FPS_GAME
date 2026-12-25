import * as THREE from 'three';
import { HAND, clonePose, findHand, mixPose, POSES, setPose, type FingerHand } from './fpHand';
import { STYLE_POSE, twoBone } from './fpHandRig';

/**
 * Rút chốt lựu góc nhìn thứ nhất (người dùng 2026-12-25: tay phải rút đúng chốt trên quả lựu).
 * Tay phải giữ quả lựu; tay trái đưa ngón cái – trỏ tới đúng khoen, kẹp lại, giật khoen ra theo trục chốt rồi mang khoen
 * ra khỏi khung. Chạy sau AnimationMixer và FpHands; {@link begin} trả xương về như cũ trước khung sau để clip không lệch.
 * Mọi mốc thời gian là giây tính từ lúc bấm ném; phần giật xong đúng lúc game cho ném (PIN_TIME).
 */
export const PIN_PULL = {
  /** Khoen quay quanh nắp chừng này (rad) để chìa về phía tay trái, không nằm khuất sau tay phải. */
  turn: -1.05,
  /** Tay tới khoen, kẹp chặt, giật xong, ra khỏi khung. */
  reach: 0.13, grab: 0.16, pull: 0.28, away: 0.6,
  /** Giật dài (m) dọc trục chốt; chỗ kẹp nằm lệch từ tâm khoen ra mép ngoài (m). */
  length: 0.17, rim: 0.01,
  /** Hệ gốc viewmodel (x phải, y lên, −z trước): tay vào từ đâu, ra ở đâu, vai trái. */
  from: [-0.14, -0.4, -0.4], to: [-0.34, -0.5, -0.34], shoulder: [-0.24, -0.46, 0.02],
  /** Đường tay cong lên một chút lúc tới (m). */
  arc: 0.03,
  /** Hướng ngón và hướng lòng bàn tay. */
  fingers: [0.72, 0.34, -0.6], palm: [0.1, -0.86, 0.5], pole: [-0.5, -0.8, 0.2],
} as const;

const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const V = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const _g = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();

export class FpPin {
  private ring: THREE.Object3D;
  private hand: FingerHand;
  private bones: THREE.Object3D[];
  private saved: { p: THREE.Vector3; q: THREE.Quaternion }[] | null = null;
  private restP = new THREE.Vector3();
  private restQ = new THREE.Quaternion();
  private restS = new THREE.Vector3();
  /** Khoen trong hệ xương tay trái từ lúc kẹp. */
  private held: THREE.Matrix4 | null = null;
  private at = new THREE.Vector3();
  private dir = new THREE.Vector3();
  private pose = clonePose(POSES.relaxed);
  /** Giây từ lúc bấm; −1: không chạy. */
  private t = -1;
  private pulled = false;

  /** null khi cảnh không có khoen hoặc bàn tay 5 ngón. */
  static of(scene: THREE.Object3D): FpPin | null {
    const ring = scene.getObjectByName('PinRing'), hand = findHand(scene, 'L');
    const bones = ['UpperArm_L', 'LowerArm_L', 'Hand_L'].map((n) => scene.getObjectByName(n));
    return ring && hand && bones.every(Boolean) ? new FpPin(ring, hand, bones as THREE.Object3D[]) : null;
  }
  private constructor(ring: THREE.Object3D, hand: FingerHand, bones: THREE.Object3D[]) {
    this.ring = ring; this.hand = hand; this.bones = bones;
    // Quay cả khoen lẫn chốt quanh trục đứng của nắp: chốt vẫn cắm vào nắp
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), PIN_PULL.turn);
    ring.position.applyQuaternion(turn);
    ring.quaternion.premultiply(turn);
    this.restP.copy(ring.position); this.restQ.copy(ring.quaternion); this.restS.copy(ring.scale);
  }
  get active() { return this.t >= 0; }
  /** Đầu ngón cái và đầu ngón trỏ tay trái (thế giới). */
  tips(a: THREE.Vector3, b: THREE.Vector3) { this.hand.j[0][2].localToWorld(a.set(0, -HAND.thumbSeg[2], 0)); this.hand.j[1][2].localToWorld(b.set(0, -HAND.seg[0][2], 0)); }
  /** Mép khoen để kẹp (thế giới). */
  rim(out: THREE.Vector3) { return this.ring.localToWorld(out.set(0, 0, -PIN_PULL.rim)); }

  /** Trước AnimationMixer: trả xương tay trái về tư thế clip của khung trước. */
  begin() {
    if (this.saved) this.bones.forEach((b, i) => { b.position.copy(this.saved![i].p); b.quaternion.copy(this.saved![i].q); });
    this.saved = null;
  }
  /** Cầm lại vũ khí: chốt còn nguyên. */
  reset() { this.t = -1; this.pulled = false; this.held = null; }

  /** Sau FpHands. pinned: đang giữ chốt đã rút; throwing: đang vung tay ném; root: gốc viewmodel. */
  update(root: THREE.Object3D, pinned: boolean, throwing: boolean, dt: number) {
    const K = PIN_PULL, r = this.ring;
    if (pinned && !this.pulled) { this.t = 0; this.pulled = true; this.held = null; } else if (this.t >= 0) this.t += dt;
    if (!pinned && !throwing) { if (this.t < 0 || this.t > K.away) this.pulled = false; if (this.t >= 0 && this.t < K.reach) this.reset(); }
    if (this.t > K.away) this.t = -1;
    r.position.copy(this.restP); r.quaternion.copy(this.restQ); r.scale.copy(this.restS);
    r.visible = !this.pulled || this.t >= 0;
    if (this.t < 0) return;
    this.saved = this.bones.map((b) => ({ p: b.position.clone(), q: b.quaternion.clone() }));
    const t = this.t, [upper, lower, bone] = this.bones;
    root.updateWorldMatrix(true, true);
    // Chỗ kẹp trong hệ gốc viewmodel: bám khoen thật tới lúc kẹp, sau đó giật dọc trục chốt rồi rời khung
    if (t <= K.grab) {
      root.worldToLocal(this.rim(this.at));
      root.worldToLocal(r.localToWorld(this.dir.set(0, 0, -K.rim - 1))).sub(this.at).normalize();
    }
    const k = ease(0, K.reach, t);
    _g.copy(V(K.from)).lerp(this.at, k);
    _g.y += Math.sin(Math.PI * k) * K.arc;
    // Giật: nhích rồi bật nhanh dần
    const u = Math.min(1, Math.max(0, (t - K.grab) / (K.pull - K.grab)));
    _g.addScaledVector(this.dir, K.length * u * u * (2 - u));
    _g.lerp(V(K.to), ease(K.pull, K.away, t));
    root.localToWorld(_p.copy(_g));
    // Hướng bàn tay
    const f = V(K.fingers).normalize(), n = V(K.palm); n.addScaledVector(f, -n.dot(f)).normalize();
    const y = f.negate(), z = n.negate(), x = new THREE.Vector3().crossVectors(y, z);
    _q.setFromRotationMatrix(_m.makeBasis(x, y, z)).premultiply(root.getWorldQuaternion(new THREE.Quaternion()));
    mixPose(POSES.relaxed, STYLE_POSE.pinch, ease(K.reach * 0.45, K.grab, t), this.pose);
    setPose(this.hand, this.pose);
    const pole = V(K.pole).transformDirection(root.matrixWorld);
    _s.copy(V(K.shoulder)); root.localToWorld(_s);
    _w.copy(_p);
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    // Đưa đúng điểm giữa hai đầu ngón tới chỗ kẹp: giải, đo lệch, giải lại
    for (let i = 0; i < 4; i++) {
      upper.position.copy(upper.parent!.worldToLocal(a.copy(_s)));
      upper.updateMatrixWorld(true);
      lower.getWorldPosition(a); const l1 = a.distanceTo(_s); bone.getWorldPosition(b); const len = (l1 + a.distanceTo(b)) * 0.985;
      const far = _s.distanceTo(_w) - len;
      if (far > 0) { upper.position.copy(upper.parent!.worldToLocal(a.copy(_s).addScaledVector(_d.subVectors(_w, _s).normalize(), far))); upper.updateMatrixWorld(true); }
      twoBone(upper, lower, bone, _w, _q, pole, 1);
      bone.updateMatrixWorld(true);
      this.tips(a, b);
      a.add(b).multiplyScalar(0.5);
      if (i < 3) _w.add(_p).sub(a);
    }
    if (t < K.grab) return;
    if (!this.held) this.held = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(r.matrixWorld);
    _n.multiplyMatrices(bone.matrixWorld, this.held).premultiply(_m.copy(r.parent!.matrixWorld).invert()).decompose(r.position, r.quaternion, r.scale);
    r.updateMatrixWorld(true);
  }
}
