import * as THREE from 'three';
import { looseSuppressor } from './assets';
import { handOnTube, hasMuffle, mixFrame, muffleAt, MUFFLE_T, tubeInHand, tubeOnBarrel, type MuffleFrame, type MuffleGun } from './muffleSwap';
import type { TpHands } from './tpHands';
import type { WeaponId } from './weapons';

/**
 * Tháo / lắp ống giảm thanh nhìn từ ngoài (đồng đội, đối thủ, bóng của mình): súng hạ xuống trước bụng, đầu nòng quay chếch sang trái và
 * lên ngang ngực cho vừa tầm tay trái; tay trái úp lên ống, vặn, rút ra rồi cất xuống hông trái. Cùng nhịp với góc nhìn thứ nhất
 * (muffleSwap.ts); chân giữ dáng đang có (đứng, ngồi, chạy).
 */
type V3 = readonly [number, number, number];
/** Hệ nhân vật: +X bên trái, +Y lên, +Z trước mặt; mét, rad. */
export const TP_MUFFLE = {
  /** Hướng nòng (ngóc lên, quay sang trái) và chỗ tay cầm so với xương ngực. */
  gun: {
    usp_s: { aim: [0.35, 0.85], grip: [-0.1, -0.06, 0.29] },
    m4a1s: { aim: [0.52, 0.8], grip: [-0.21, -0.2, 0.13] },
  } as Record<MuffleGun, { aim: readonly [number, number]; grip: V3 }>,
  /** Phần cúi / ngửa người theo góc nhìn được giữ lại lúc đang tháo lắp (ngửa hẳn thì tay phải với không tới báng). */
  lean: 0.35,
  /** Súng lắc theo lực vặn (rad). */
  sway: 0.07,
  /**
   * Chỗ cất ống so với xương hông: tâm ống, hướng +X và +Y của ống (đầu ống chúc xuống, ra sau; lòng tay áp mặt ngoài).
   * `hide`: từ mức cất này ống tụt dần vào trong nắm tay còn `short` chiều dài, để lúc nó biến mất không thấy bật.
   */
  pocket: { at: [0.19, -0.04, 0.03], x: [0, 0.75, -0.66], y: [1, 0, 0], hide: 0.86, short: 0.4 } as { at: V3; x: V3; y: V3; hide: number; short: number },
  /** Đường từ nòng xuống hông vòng ra ngoài người bao nhiêu (m) và theo hướng nào. */
  bow: 0.1, bowDir: [0.6, 0, 0.8] as V3,
  /** Tay rời chỗ cầm đi lên ống: vòng ra bên trái và lên trên súng (hệ súng, m); từ hông về chỗ cầm: vòng ra trước (hệ nhân vật). */
  reach: [0.09, 0.03, 0] as V3, back: [0.05, 0, 0.05] as V3,
  /** Khuỷu tay trái: hướng khi vặn, khi cất xuống hông, và phần tự xoay theo bàn tay cho cổ tay đỡ gập. */
  elbow: { work: [0.95, -0.45, -0.25], stow: [0.45, -0.2, -0.9], follow: 0.35 } as { work: V3; stow: V3; follow: number },
};

/** Gốc nhân vật nhìn về −Z: xoay nửa vòng để dùng hệ +Z trước mặt. */
const FACE = new THREE.Matrix4().makeRotationY(Math.PI), FACE_Q = new THREE.Quaternion().setFromRotationMatrix(FACE);
const V = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const ONE = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
const POCKET_Q = (() => {
  const x = V(TP_MUFFLE.pocket.x).normalize(), y = V(TP_MUFFLE.pocket.y), z = new THREE.Vector3().crossVectors(x, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y.crossVectors(z, x), z));
})();
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _t = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3();
const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _pos = new THREE.Vector3();
const smooth01 = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** Nhịp chung, riêng tay trái đi từ hông về súng thì dùng hết quãng còn lại cho đỡ vội (đường đi dài hơn ở góc nhìn thứ nhất). */
function at(u: number): MuffleFrame {
  const f = muffleAt(u), stowed = MUFFLE_T.carry[1];
  if (u > stowed) f.handW = 1 - smooth01((u - stowed) / (1 - stowed));
  return f;
}
/** Góc vặn quanh trục Y của một phép xoay, −π..π. */
const twistY = (q: THREE.Quaternion) => { const a = 2 * Math.atan2(q.y, q.w); return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; };

interface Bones { chest: THREE.Object3D; hips: THREE.Object3D; upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D }

/** Việc tháo / lắp của một nhân vật. */
export class TpMuffle {
  private f: MuffleFrame | null = null;
  private id: MuffleGun = 'usp_s';
  /** Súng đang bị xoay và chỗ gắn gốc của nó. */
  private held: { gun: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 } | null = null;
  private tube: THREE.Object3D | null = null;
  private bones: Bones | null = null;
  /** Tay trái theo hoạt ảnh gốc, trước khi TpHands kéo vào súng (vai, cẳng tay, bàn tay). */
  private clip = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];

  /** Trả súng về chỗ gắn, cất ống rời. Gọi mỗi khung trước khi đặt lại. */
  release(hands: TpHands | null) {
    if (this.held) {
      hands?.unseat();   // TpHands dời súng chồng lên chỗ đã ngả: trả phần của nó trước
      this.held.gun.quaternion.copy(this.held.q); this.held.gun.position.copy(this.held.p);
      this.held = null;
    }
    if (this.tube) { this.tube.visible = false; this.tube = null; }
    this.f = null;
  }

  /** Tay trái đang ôm ống (để đổi dáng ngón). */
  static gripping(u: number | undefined) { return u !== undefined && at(u).handW > 0.6; }

  /** Hệ số cúi / ngửa thân trên theo góc nhìn. */
  static lean(u: number | undefined) { return u === undefined ? 1 : 1 - (1 - TP_MUFFLE.lean) * at(u).gunW; }

  /** Ngả súng; gọi sau hoạt ảnh, trước IK tay cầm súng (TpHands.solve). `u` undefined = không tháo lắp. */
  tilt(root: THREE.Object3D, gun: THREE.Object3D, hands: TpHands, id: WeaponId, u: number | undefined) {
    if (u === undefined || !hasMuffle(id)) return;
    const b = this.find(root);
    if (!b) return;
    hands.unseat();
    this.id = id;
    const f = at(u), G = TP_MUFFLE.gun[id], near = hands['fade'];
    this.tube = looseSuppressor(gun, id);
    // Quá xa (IK tay đã tắt): súng để yên trong tay, ống nằm trên nòng tới lúc biến mất
    if (this.tube) { this.tube.visible = f.visible; tubeOnBarrel(id, f, _m).decompose(this.tube.position, this.tube.quaternion, this.tube.scale); }
    if (near <= 0) return;
    f.gunW *= near; f.handW *= near;
    this.f = f;
    [b.upper, b.lower, b.hand].forEach((o, i) => this.clip[i].copy(o.quaternion));
    root.updateMatrixWorld(true);
    this.held = { gun, q: gun.quaternion.clone(), p: gun.position.clone() };
    root.getWorldQuaternion(_q).multiply(FACE_Q);
    // Chỗ và hướng muốn có (thế giới), trộn trong hệ của chỗ gắn súng
    b.chest.getWorldPosition(_pos).add(_v.fromArray(G.grip).applyQuaternion(_q));
    _t.setFromEuler(_e.set(-G.aim[0], G.aim[1], -TP_MUFFLE.sway * f.torque, 'YXZ')).premultiply(_q);
    gun.parent!.getWorldQuaternion(_p).invert();
    gun.quaternion.slerp(_t.premultiply(_p), f.gunW);
    gun.position.lerp(gun.parent!.worldToLocal(_pos), f.gunW);
    gun.updateMatrixWorld(true);
  }

  /** Tay trái và ống; gọi sau TpHands.solve. */
  pose(root: THREE.Object3D, gun: THREE.Object3D, hands: TpHands) {
    const f = this.f, id = this.id, b = this.bones;
    if (!f || !b) return;
    gun.updateMatrixWorld(true);
    root.getWorldQuaternion(_q).multiply(FACE_Q);
    const body = _q.clone(), P = TP_MUFFLE.pocket;
    // Trục ống (chưa tính vặn) trong hệ thế giới: thẳng nòng → hông trái
    const pocket = new THREE.Matrix4().compose(b.hips.getWorldPosition(_pos).add(_v.fromArray(P.at).applyQuaternion(body)), _t.copy(body).multiply(POCKET_Q), ONE);
    const axis = mixFrame(_m.copy(gun.matrixWorld).multiply(tubeOnBarrel(id, { ...f, spin: 0 }, new THREE.Matrix4())), pocket, f.carry);
    _v.fromArray(TP_MUFFLE.bowDir).applyQuaternion(body).multiplyScalar(TP_MUFFLE.bow * Math.sin(Math.PI * f.carry));
    const e = axis.elements;
    e[12] += _v.x; e[13] += _v.y; e[14] += _v.z;
    // Tay đi thẳng từ chỗ đang cầm súng tới ống, vòng ra ngoài thân súng, để không quệt ngang qua ốp lót tay
    const on = axis.clone().multiply(handOnTube(id, f.hand, 0.012 * (1 - f.closed))), from = f.handW < 1 && f.handW > 0 ? hands.handWorld('L', new THREE.Matrix4()) : null;
    (from ? mixFrame(from, on, f.handW) : on).decompose(_pos, _q, _s);
    if (from) {
      const k = Math.sin(Math.PI * f.handW);
      _pos.addScaledVector(_v.fromArray(TP_MUFFLE.reach).applyQuaternion(gun.getWorldQuaternion(_t)), k * (1 - f.carry));
      _pos.addScaledVector(_v.fromArray(TP_MUFFLE.back).applyQuaternion(body), k * f.carry);
    }
    if (f.handW > 0) {
      // Giải lại từ dáng gốc: hai lần kéo chồng lên nhau thì độ vặn cẳng tay cộng dồn, lúc rời / về chỗ cầm bị xoay giật
      [b.upper, b.lower, b.hand].forEach((o, i) => o.quaternion.copy(this.clip[i]));
      b.upper.updateMatrixWorld(true);
      hands.reachPose('L', _pos, _q, 1);
    }
    this.bendElbow(b, body, f);
    if (!this.tube || !f.visible) return;
    // Rời nòng thì ống theo đúng bàn tay (tay với hụt thì ống vẫn nằm trong tay)
    const hand = f.carry > 0 ? hands.handWorld('L', new THREE.Matrix4()) : null;
    const straight = axis.multiply(new THREE.Matrix4().makeRotationZ(f.spin));
    const world = hand ? mixFrame(straight, hand.multiply(tubeInHand(id, f)), smooth01(f.carry * 6)) : straight;
    world.premultiply(_m.copy(this.tube.parent!.matrixWorld).invert()).decompose(this.tube.position, this.tube.quaternion, _s);
    this.tube.scale.z = 1 - (1 - P.short) * smooth01((f.carry - P.hide) / (1 - P.hide));
  }

  /** Xoay cả cánh tay trái quanh trục vai – cổ tay cho khuỷu nhấc ra ngoài; bàn tay giữ nguyên chỗ và hướng. */
  private bendElbow(b: Bones, body: THREE.Quaternion, f: MuffleFrame) {
    if (f.handW <= 0) return;
    const E = TP_MUFFLE.elbow, S = b.upper.getWorldPosition(new THREE.Vector3()), W = b.hand.getWorldPosition(new THREE.Vector3()), n = W.clone().sub(S).normalize();
    const cur = b.lower.getWorldPosition(new THREE.Vector3()).sub(S);
    const want = V(E.work).lerp(V(E.stow), f.carry).normalize().applyQuaternion(body);
    const keep = b.hand.getWorldQuaternion(new THREE.Quaternion());
    want.addScaledVector(_v.set(0, 1, 0).applyQuaternion(keep), E.follow);   // ngược chiều ngón = phía cẳng tay nên tới
    for (const v of [cur, want]) v.addScaledVector(n, -v.dot(n));
    if (cur.lengthSq() < 1e-6 || want.lengthSq() < 1e-6) return;
    const turn = Math.atan2(_v.crossVectors(cur, want).dot(n), cur.dot(want)) * f.handW;
    const old = twistY(b.hand.quaternion);
    b.upper.getWorldQuaternion(_q).premultiply(_t.setFromAxisAngle(n, turn));
    b.upper.quaternion.copy(b.upper.parent!.getWorldQuaternion(_p).invert().multiply(_q));
    b.upper.updateMatrixWorld(true);
    // Độ vặn thêm chia đôi cho cẳng tay và cổ tay, như TpHands
    b.hand.quaternion.copy(b.lower.getWorldQuaternion(_p).invert().multiply(keep));
    let more = twistY(b.hand.quaternion) - old;
    if (more > Math.PI) more -= 2 * Math.PI; else if (more < -Math.PI) more += 2 * Math.PI;
    b.lower.quaternion.multiply(_t.setFromAxisAngle(Y, more / 2));
    b.hand.quaternion.premultiply(_t.invert());
    b.lower.updateMatrixWorld(true);
  }

  /** Tìm lại mỗi khung (đổi bộ đồ là đổi cả bộ xương). */
  private find(root: THREE.Object3D): Bones | null {
    const get = (n: string) => root.getObjectByName(n);
    const chest = get('Chest'), hips = get('Hips'), upper = get('UpperArm_L'), lower = get('LowerArm_L'), hand = get('Hand_L');
    return this.bones = chest && hips && upper && lower && hand ? { chest, hips, upper, lower, hand } : null;
  }
}
