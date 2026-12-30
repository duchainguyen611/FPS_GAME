import * as THREE from 'three';
import { BOMB_BOTTOM, BOMB_CENTER_Z, BOMB_LED_OFF, BOMB_LED_ON, BOMB_SCREEN_IDLE, BOMB_SCREEN_ON, BOMB_WIRE_CUT_Z, BOMB_WIRE_X, BOMB_WIRE_Y, buildBombBody, defuseLid, setBombLid, setBombWires, wireSpring } from './bombModel';
import { bodyWorld, groundY } from './bodyGround';
import { bodyParts } from './bodyShape';
import type { Character } from './character';
import {
  BOMB_BOXES, CARRY, DEFUSE_BOXES, HOLD, KIT_BOXES, KIT_GRIP, KIT_STEPS, OPEN, PLANT_BOMB_FORWARD, PLIER_BOXES, PLIER_GRIP, TYPE,
  cutPose, gripMatrix, indexTip, kitPose, kneelSpot, plantPose, solveGrip, type Box, type Grip,
} from './fpBombHands';
import { kneelStep, WorkBreak } from './kneel';
import { POSES, clonePose, mixPose, type HandPose, type Side } from './fpHand';
import type { TpHands } from './tpHands';

/**
 * Đặt / gỡ bom nhìn từ ngoài (bot, đồng đội, người chơi khác, bóng của mình), làm đúng việc của hai tay góc nhìn thứ nhất:
 * - quỳ gối phải, chân trái chống rộng cạnh bom, cúi người nhìn xuống bom (mắt cao cỡ KNEEL_EYE của góc nhìn thứ nhất);
 * - đặt: hai tay bưng quả bom hạ xuống đất, ngón trỏ phải gõ từng phím theo {@link plantPose}, đèn mã sáng từng nấc, buông tay;
 * - gỡ: tay trái giữ mép bom, nắp lật ra, tay phải cầm kìm cắt từng dây ({@link cutPose}) hoặc áp bộ gỡ ({@link kitPose}).
 * Cách cầm, dáng ngón tay, nhịp lấy thẳng từ fpBombHands.ts nên hai góc nhìn không lệch nhau. Chỉ là hình.
 *
 * Hệ "người": gốc ở chân, +Z trước mặt, +X bên trái (hệ của mô hình .glb). Hệ root của nhân vật quay nửa vòng: (−x, y, −z).
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const ease = (t: number) => { const x = clamp(t, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

/** Dáng quỳ (hệ người, m và rad). `pitch`: gập ra trước thêm ở từng khớp; `knee`: hướng đầu gối; chân phải chống mũi giày. */
export const KNEEL = {
  hips: V(0, 0.425, -0.18), pitch: { Hips: 0.62, Spine: 0.42, Chest: 0.42, Neck: -0.2, Head: -0.15 },
  L: { ankle: V(0.29, 0.085, 0.1), knee: V(0.38, 0.7, 0.6), foot: [0, 0.35] },
  R: { ankle: V(-0.19, 0.19, -0.32), knee: V(-0.12, -0.36, 0.9), foot: [1.0, -0.1] },
  /** Đứng dậy tới mức quỳ này thì mới cầm súng lên. */
  draw: 0.45,
} as const;
/** Quỳ hẳn thì bom nằm trước chân `stand` m (chỗ quỳ: {@link kneelSpot}); `turn`: giây bắt đầu và kết thúc lúc người gỡ xoay bom về phía mình. */
const REACH = { stand: PLANT_BOMB_FORWARD, turn: [0.2, 0.55] } as const;
/** Bưng bom trước ngực lúc bắt đầu đặt (hệ root), nghiêng mặt phím về phía mặt. */
const CARRY_AT = V(0, 0.98, -0.34), CARRY_TILT = 0.3;
/**
 * Cầm hai đầu bom đang nằm trên đất (hệ thân bom): như cách cầm của góc nhìn thứ nhất nhưng bàn tay nằm ngang hơn, ngón áp mặt
 * bên và dừng ở mặt đất (nhìn từ ngoài thấy cả gầm bom, ngón quặp xuống đáy sẽ cắm vào đất).
 */
const GROUND: Record<Side, Grip> = {
  L: { H: V(0.1, -0.2, -0.97), N: V(0.9, -0.42, 0), C: V(-0.122, 0.034, -0.02) },
  R: { H: V(-0.1, -0.2, -0.97), N: V(-0.9, -0.42, 0), C: V(0.122, 0.034, -0.02) },
};
const FLOOR: Box = [V(-1, -1, -1), V(1, -BOMB_BOTTOM + 0.002, 1)];
/** Hướng ngón trỏ phải khi gõ phím (hệ bom: x phải, −z xa người): tay đi từ vai xuống. */
const TYPE_H = V(-0.16, -0.62, -0.77).normalize();
/** Kìm: hàm chúc xuống dây; bộ gỡ: chỗ đặt trên bảng dây (hệ thân bom). Chỗ lấy dụng cụ: cạnh đùi phải (hệ root). */
const PLIER_TILT = -1.25, PLIER_YAW = 0.35, JAW_TIP = V(0, 0, -0.07), KIT_AT = V(0.095, 0.076, -0.035), POUCH = V(0.3, 0.42, -0.02);
const TOOL_ABOVE = 0.12, TOOL_DESCEND = 0.6, TOOL_HOP = 0.05;
/** Lúc các dây đứt (phần thời gian gỡ), như góc nhìn thứ nhất: kìm cắt lần lượt, bộ gỡ bật cả ba ở cuối. */
export const cutTimes = (kit: boolean) => [0, 1, 2].map((i) => (kit ? 0.97 : 0.12 + 0.86 * (i + 0.85) / 3));

// ---------- Dáng ngón tay (giải một lần, dùng chung) ----------
let fingers: Record<string, HandPose> | null = null;
/** Giải sẵn dáng ngón ôm bom, kìm, bộ gỡ (gọi lúc tải để lần đặt bom đầu tiên không phải giải giữa trận). */
export function bombFingers(): Record<string, HandPose> {
  if (fingers) return fingers;
  const kit = solveGrip('R', gripMatrix(KIT_GRIP), KIT_BOXES, OPEN), press = clonePose(kit);
  press.t[0] += 0.25; press.t[3] += 0.6; press.t[4] += 0.8;
  const set = { L: solveGrip('L', gripMatrix(GROUND.L), [...BOMB_BOXES, FLOOR], HOLD), R: solveGrip('R', gripMatrix(GROUND.R), [...BOMB_BOXES, FLOOR], HOLD) };
  return fingers = {
    carryL: solveGrip('L', gripMatrix(CARRY.L), BOMB_BOXES, HOLD), carryR: solveGrip('R', gripMatrix(CARRY.R), BOMB_BOXES, HOLD),
    setL: set.L, setR: set.R, holdL: solveGrip('L', gripMatrix(GROUND.L), [...DEFUSE_BOXES, FLOOR], HOLD), point: TYPE, half: mixPose(set.R, TYPE, 0.5, clonePose(TYPE)),
    plier: solveGrip('R', gripMatrix(PLIER_GRIP), PLIER_BOXES, OPEN), kit, press, relaxed: POSES.relaxed,
  };
}

// ---------- Dụng cụ gỡ: cùng khối, cùng cỡ với viewmodel.buildDefuse ----------
const toolMats = new Map<number, THREE.MeshStandardMaterial>();
const toolMat = (color: number) => {
  let m = toolMats.get(color);
  if (!m) toolMats.set(color, m = new THREE.MeshStandardMaterial({ color, roughness: color === 0xa8adb4 ? 0.4 : 0.75, metalness: color === 0xa8adb4 ? 0.7 : 0 }));
  return m;
};
interface Tools { pliers: THREE.Group; jaws: [THREE.Group, THREE.Group]; kit: THREE.Group; leds: THREE.Mesh[]; screen: THREE.Mesh; button: THREE.Mesh }
function buildTools(): Tools {
  const box = (color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, to: THREE.Object3D) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), toolMat(color)); m.position.set(x, y, z); m.castShadow = true; to.add(m); return m;
  };
  const pliers = new THREE.Group(), jaws: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  jaws.forEach((j, i) => { box(0xa8adb4, 0.011, 0.013, 0.06, 0, 0, -0.03, j); j.position.set(i ? 0.006 : -0.006, 0, -0.02); pliers.add(j); });
  box(0xa8adb4, 0.02, 0.016, 0.02, 0, 0, -0.018, pliers);
  box(0xb03030, 0.014, 0.014, 0.1, -0.013, -0.004, 0.04, pliers).rotation.y = 0.12;
  box(0xb03030, 0.014, 0.014, 0.1, 0.013, -0.004, 0.04, pliers).rotation.y = -0.12;
  const kit = new THREE.Group();
  box(0xd8a520, 0.08, 0.035, 0.11, 0, 0, 0, kit);
  const screen = box(0x0e2a12, 0.055, 0.004, 0.035, 0, 0.019, -0.02, kit) as THREE.Mesh, leds: THREE.Mesh[] = [];
  screen.material = BOMB_SCREEN_IDLE;
  for (let i = 0; i < KIT_STEPS; i++) { const l = box(0x2a0d0d, 0.008, 0.004, 0.008, -0.024 + i * 0.012, 0.019, 0.02, kit) as THREE.Mesh; l.material = BOMB_LED_OFF; leds.push(l); }
  const button = box(0xc0302a, 0.016, 0.008, 0.02, 0.031, 0.022, -0.045, kit);
  for (const x of [-0.02, 0.02]) box(0x222222, 0.006, 0.006, 0.06, x, 0.004, -0.08, kit).rotation.x = 0.35;
  for (const g of [pliers, kit]) { g.visible = false; g.matrixAutoUpdate = false; }
  return { pliers, jaws, kit, leds, screen, button };
}

// ---------- Quả bom của thế giới lúc đang bị gỡ ----------
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Hướng quay mặt của người ở (x, z) nhìn về bom. */
const faceTo = (x: number, z: number, b: THREE.Vector3) => Math.atan2(-(b.x - x), -(b.z - z));
/**
 * Hình quả bom đã đặt theo người đang gỡ `who` (null: không ai gỡ): người gỡ xoay bom về phía mình, lật nắp, dây đứt từng sợi.
 * Góc nhìn thứ nhất cũng vẽ bom quay về người gỡ, nên hai góc nhìn cùng một cảnh. `yaw0`: hướng bom trước khi xoay.
 */
export function poseDefusedBomb(bomb: THREE.Object3D, who: Character | null, time: number) {
  const a = who?.action?.kind === 'defuse' ? who.action : null, u = bomb.userData as { turn?: { at: number; from: number; to: number } };
  if (!a || !who) { u.turn = undefined; setBombLid(bomb, 0); setBombWires(bomb, []); return; }
  if (u.turn?.at !== a.start) {
    const yaw = Math.hypot(bomb.position.x - who.pos.x, bomb.position.z - who.pos.z) > 0.12 ? faceTo(who.pos.x, who.pos.z, bomb.position) : who.yaw;
    const from = bomb.rotation.y;
    u.turn = { at: a.start, from, to: from + angle(yaw - from) };
  }
  bomb.rotation.y = u.turn!.from + (u.turn!.to - u.turn!.from) * smooth((time - a.start - REACH.turn[0]) / (REACH.turn[1] - REACH.turn[0]));
  const dur = Math.max(1e-3, a.end - a.start), p = (time - a.start) / dur;
  setBombLid(bomb, defuseLid(p));
  setBombWires(bomb, cutTimes(who.kit).map((t) => wireSpring((p - t) * dur)));
}

// ---------- Chân: IK hai khớp trong hệ người ----------
const THIGH = 0.44, SHIN = 0.43, HIP_AT = { L: V(0.1, -0.04, 0), R: V(-0.1, -0.04, 0) };
const _n = V(0, 0, 0), _p = V(0, 0, 0), _k = V(0, 0, 0), _x = V(0, 0, 0), _y = V(0, 0, 0), _z = V(0, 0, 0), _h = V(0, 0, 0), _mm = new THREE.Matrix4();
/** Hướng đùi và cẳng chân (hệ người) để cổ chân tới `ankle` khi khớp háng ở `hip`, gối chỉ về `knee`. Trả về khoảng với hụt (m). */
export function solveLeg(hip: THREE.Vector3, ankle: THREE.Vector3, knee: THREE.Vector3, thigh: THREE.Quaternion, shin: THREE.Quaternion): number {
  const far = hip.distanceTo(ankle), d = clamp(far, 0.08, THIGH + SHIN - 1e-3);
  _n.subVectors(ankle, hip).normalize();
  _p.copy(knee).addScaledVector(_n, -knee.dot(_n)).normalize();
  const c = clamp((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d), -1, 1);
  _k.copy(_n).multiplyScalar(THIGH * c).addScaledVector(_p, THIGH * Math.sqrt(1 - c * c));
  _x.crossVectors(_p, _n);
  const seg = (dir: THREE.Vector3, out: THREE.Quaternion) => { _y.copy(dir).normalize().negate(); _z.crossVectors(_x, _y); out.setFromRotationMatrix(_mm.makeBasis(_x, _y, _z)); };
  seg(_k, thigh);
  seg(_h.copy(_n).multiplyScalar(d).sub(_k), shin);
  return Math.max(0, far - d);
}

/** Bước chân lúc quỳ xuống / đứng dậy (0 chỗ đứng … 1 chỗ quỳ) theo mức quỳ `k`: hai chân nhấc ở hai nửa khác nhau. */
export const stepOf = (side: Side, k: number) => smooth(side === 'L' ? k / 0.5 : (k - 0.5) / 0.5);

const TORSO = ['Hips', 'Spine', 'Chest', 'Neck', 'Head'] as const, LEGS = ['UpperLeg_L', 'LowerLeg_L', 'Foot_L', 'UpperLeg_R', 'LowerLeg_R', 'Foot_R'] as const;
type BoneName = typeof TORSO[number] | typeof LEGS[number];
const X = V(1, 0, 0), UP = V(0, 1, 0), ONE = V(1, 1, 1);
const _q = new THREE.Quaternion(), _qt = new THREE.Quaternion(), _qs = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _e = new THREE.Euler();
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _hm = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = V(0, 0, 0), _v2 = V(0, 0, 0), _sc = V(0, 0, 0), _key = V(0, 0, 0), _tip = V(0, 0, 0);
const _g: Grip = { H: V(0, 0, 0), N: V(0, 0, 0), C: V(0, 0, 0) };

/** Dáng quỳ, quả bom đang đặt và dụng cụ gỡ của một nhân vật. */
export class TpBomb {
  /** 0 đứng … 1 quỳ hẳn. */
  k = 0;
  /** Hình nhích khỏi chỗ đứng (thế giới, nhân với `k`) và hướng mặt khi quỳ hẳn: xoay chuột lúc đang làm thì tay vẫn ở trên bom. */
  private shift = V(0, 0, 0); private face = 0;
  private from = -1;
  private lift = { ankleL: 0, ankleR: 0, bomb: 0 };
  /** Đệm gối, đế giày của mẫu này dày bao nhiêu: hông và hai cổ chân nhấc thêm cho gối, giày vừa chạm đất (m). */
  private pad: { hips: number; L: number; R: number } | null = null;
  private bones = {} as Record<BoneName, THREE.Object3D>;
  private base = new Map<THREE.Object3D, THREE.Quaternion>(); private hipsAt = V(0, 0, 0); private touched = false;
  private bomb: { g: THREE.Group; body: THREE.Group; leds: THREE.Mesh[]; screen: THREE.Mesh } | null = null;
  private tools: Tools | null = null;
  /** Tư thế hai tay khung hình cuối (thế giới): buông dần về dáng thường khi thao tác vừa dứt. */
  private last: Record<Side, { at: THREE.Vector3; q: THREE.Quaternion; w: number }> = { L: { at: V(0, 0, 0), q: new THREE.Quaternion(), w: 0 }, R: { at: V(0, 0, 0), q: new THREE.Quaternion(), w: 0 } };
  /** Chỗ với hụt lớn nhất của hai tay ở khung hình này (m), để kiểm. */
  miss = 0;

  private constructor(private root: THREE.Object3D, private body: THREE.Object3D) {}
  static from(root: THREE.Object3D, body: THREE.Object3D): TpBomb | null {
    const t = new TpBomb(root, body);
    for (const n of [...TORSO, ...LEGS]) { const b = body.getObjectByName(n); if (!b) return null; t.bones[n] = b; t.base.set(b, new THREE.Quaternion()); }
    return t;
  }
  dispose() { for (const o of [this.bomb?.g, this.tools?.pliers, this.tools?.kit]) o?.removeFromParent(); }

  /** Tiến độ và mức quỳ lúc thao tác dừng lại: đặt bom bị ngắt thì hai tay bưng bom theo về ngực. */
  private stop = { p: 0, k: 1 };
  private brk = new WorkBreak(); private acted = false;
  /**
   * Vật cầm của clip phải ẩn: đang làm, đang bưng bom đứng dậy vì bị ngắt (bom do {@link plant} vẽ), hoặc còn quỳ thấp
   * (rút súng ra lúc này thì nòng chọc xuống đất).
   */
  hides(bombInHand: boolean) { return !this.acted && (this.from >= 0 || (this.k > 0 && (bombInHand ? !!this.bomb : this.k > KNEEL.draw))); }

  /** Trả xương về dáng hoạt ảnh (gọi ngay trước mixer.update). */
  restore() {
    if (!this.touched) return;
    for (const [b, q] of this.base) b.quaternion.copy(q);
    this.bones.Hips.position.copy(this.hipsAt);
    this.touched = false;
  }

  /** Đầu khung hình: mức quỳ, chỗ quỳ. Gọi sau khi root đã đặt theo vị trí nhân vật; dời root luôn. */
  step(c: Character, target: THREE.Object3D | null, time: number, dt: number) {
    const a = c.alive ? c.action : null;
    this.acted = this.brk.step(c, time);
    if (!a) {
      this.from = -1;
      this.k = c.alive ? kneelStep(this.k, null, this.acted, time, dt) : 0;
      this.hide();
    } else {
      if (this.from !== a.start) { this.from = a.start; this.plan(c, a.kind === 'defuse' ? target : null); }
      this.k = kneelStep(this.k, a, false, time, dt);
      this.stop.p = clamp((time - a.start) / Math.max(1e-3, a.end - a.start), 0, 1); this.stop.k = Math.max(this.k, 1e-3);
    }
    if (this.k <= 0) return;
    const e = ease(this.k);
    this.root.position.addScaledVector(this.shift, e);
    this.root.rotation.y += angle(this.face - this.root.rotation.y) * e;
  }

  /** Đo một lần: ở dáng quỳ trên sàn phẳng, gối phải và hai giày của mẫu này thấp hơn sàn bao nhiêu. */
  private measurePad() {
    const parts = bodyParts(this.body), low = (bone: BoneName, at: THREE.Vector3, q: THREE.Quaternion) => {
      let y = Infinity;
      for (const { bone: b, points } of parts) if (b === this.bones[bone]) for (const p of points) y = Math.min(y, _v.copy(p).applyQuaternion(q).y + at.y);
      return y;
    };
    const pad = { hips: 0, L: 0, R: 0 }, hipQ = new THREE.Quaternion().setFromAxisAngle(X, KNEEL.pitch.Hips), knee = V(0, 0, 0), ankle = V(0, 0, 0);
    for (const s of ['L', 'R'] as Side[]) { _qf.setFromEuler(_e.set(KNEEL[s].foot[0], KNEEL[s].foot[1], 0, 'YXZ')); const y = low(`Foot_${s}`, KNEEL[s].ankle, _qf); pad[s] = Number.isFinite(y) ? clamp(0.003 - y, -0.03, 0.06) : 0; }
    for (let i = 0; i < 8; i++) {
      const hip = V(0, 0, 0).copy(HIP_AT.R).applyQuaternion(hipQ).add(KNEEL.hips); hip.y += pad.hips;
      ankle.copy(KNEEL.R.ankle); ankle.y += pad.R;
      solveLeg(hip, ankle, KNEEL.R.knee, _qt, _qs);
      knee.set(0, -THIGH, 0).applyQuaternion(_qt).add(hip);
      const y = Math.min(low('LowerLeg_R', knee, _qs), low('UpperLeg_R', hip, _qt));
      if (Number.isFinite(y)) pad.hips = clamp(pad.hips + 0.011 - y, -0.03, 0.08);
    }
    return pad;
  }

  /** Chọn chỗ quỳ một lần cho mỗi thao tác ({@link kneelSpot}, cùng chỗ với vùng trúng đạn); đo độ cao đất dưới gối, bàn chân, bom. */
  private plan(c: Character, target: THREE.Object3D | null) {
    const { x, y, z } = c.pos, w = bodyWorld;
    this.pad ??= this.measurePad();
    const spot = kneelSpot(w, c.pos, c.yaw, target?.position ?? null), yaw = this.face = spot.yaw;
    this.shift.set(spot.x, spot.y, spot.z);
    const s = Math.sin(yaw), co = Math.cos(yaw), px = x + this.shift.x, pz = z + this.shift.z;
    // Độ cao đất (so với chân) ở một điểm trong hệ người: trái +x, trước +z
    const at = (lx: number, lz: number) => clamp((groundY(w, px - co * lx - s * lz, y, pz + s * lx - co * lz) ?? y) - y, -0.25, 0.25);
    const g = spot.y;
    this.lift.ankleL = at(0.3, 0.17) - g;
    this.lift.ankleR = (at(-0.14, 0.12) + at(-0.15, -0.35)) / 2 - g;
    this.lift.bomb = at(0, REACH.stand) - g;
  }

  /** Dáng quỳ đè lên hoạt ảnh (sau mixer.update). */
  poseBody(time: number) {
    if (this.k <= 0) return;
    const e = ease(this.k), B = this.bones, hips = B.Hips;
    for (const [b, q] of this.base) q.copy(b.quaternion);
    this.hipsAt.copy(hips.position);
    this.touched = true;
    // Chỗ hai cổ chân của hoạt ảnh (hệ người) trước khi đổi
    const start = (['L', 'R'] as Side[]).map((s) => {
      _q.copy(hips.quaternion);
      const at = HIP_AT[s].clone().applyQuaternion(_q).add(hips.position);
      _q.multiply(B[`UpperLeg_${s}`].quaternion); at.add(_v.set(0, -THIGH, 0).applyQuaternion(_q));
      _q.multiply(B[`LowerLeg_${s}`].quaternion); at.add(_v.set(0, -SHIN, 0).applyQuaternion(_q));
      return { at, foot: _q.clone().multiply(B[`Foot_${s}`].quaternion) };
    });
    // Hông xuống trước, người cúi theo sau một chút; nhịp thở nhẹ
    const breathe = 0.012 * Math.sin(time * 1.7), lean = smooth((this.k - 0.15) / 0.85);
    _v.copy(KNEEL.hips); _v.y += this.pad?.hips ?? 0;
    hips.position.lerp(_v, e);
    for (const n of TORSO) B[n].quaternion.slerp(_q.setFromAxisAngle(X, KNEEL.pitch[n] + (n === 'Chest' ? breathe : 0)), n === 'Hips' ? e : lean);
    (['L', 'R'] as Side[]).forEach((s, i) => {
      const K = KNEEL[s], hip = _v2.copy(HIP_AT[s]).applyQuaternion(hips.quaternion).add(hips.position);
      _v.copy(K.ankle); _v.y += (s === 'L' ? this.lift.ankleL : this.lift.ankleR) + (this.pad?.[s] ?? 0);
      // Bước lần lượt: chân trái chống ra trước, rồi chân phải lùi xuống quỳ; lúc nào cũng còn một chân đỡ người
      const t = stepOf(s, this.k);
      _v.lerpVectors(start[i].at, _v, t); _v.y += 0.05 * Math.sin(Math.PI * t);
      _sc.set(0, 0, 1).lerp(K.knee, e);
      solveLeg(hip, _v, _sc, _qt, _qs);
      _qf.setFromEuler(_e.set(K.foot[0], K.foot[1], 0, 'YXZ'));
      _qf.copy(_q.copy(start[i].foot).slerp(_qf, t));
      B[`UpperLeg_${s}`].quaternion.copy(_qh.copy(hips.quaternion).invert().multiply(_qt));
      B[`LowerLeg_${s}`].quaternion.copy(_qh.copy(_qt).invert().multiply(_qs));
      B[`Foot_${s}`].quaternion.copy(_qh.copy(_qs).invert().multiply(_qf));
    });
  }

  /** Bom, dụng cụ và hai tay (sau poseBody và sau IK cầm súng). `held`: vật đang gắn ở tay phải lúc bắt đầu đặt. */
  poseHands(c: Character, hands: TpHands, target: THREE.Object3D | null, held: THREE.Object3D | null, time: number) {
    if (this.k <= 0) return;
    this.miss = 0;
    this.root.updateMatrixWorld(true);
    const a = c.action;
    if (!a && held && this.bomb) {   // đặt dở thì bị ngắt: nhấc bom lên theo đường cũ, về đúng chỗ clip đang cầm
      const f = plantPose(this.stop.p, _key), left = clamp(this.k / this.stop.k, 0, 1), hand = smooth(1 - (1 - left) / 0.3);
      f.down *= ease(left); f.reach *= hand; f.lift *= hand; f.press = f.settle = f.digits = 0;
      this.plant(hands, held, f, 1 - smooth(left / 0.45), smooth(left / 0.3), false);
      return;
    }
    if (!a && this.acted) return;   // đang bắn: hai tay ở trên súng
    if (!a) {   // vừa xong hoặc bị ngắt: hai tay rời chỗ cũ về dáng thường
      for (const s of ['L', 'R'] as Side[]) { const l = this.last[s]; hands.reachPose(s, l.at, l.q, l.w * smooth(this.k)); }
      return;
    }
    const t = time - a.start, dur = Math.max(1e-3, a.end - a.start), p = clamp(t / dur, 0, 1);
    if (a.kind === 'plant') this.plant(hands, held, plantPose(p, _key), 1 - smooth(t / 0.18), smooth(t / 0.16), p >= 0.9); else this.defuse(hands, target, p, t, c.kit);
  }

  /** Bom và hai tay ở dáng `f` ({@link plantPose}; `_key` là chỗ đầu ngón). `clip`: bom nằm ở chỗ clip cầm mấy phần; `w`: tay bám mấy phần. */
  private plant(hands: TpHands, held: THREE.Object3D | null, f: ReturnType<typeof plantPose>, clip: number, w: number, armed: boolean) {
    if (!this.bomb) {
      const g = new THREE.Group(), b = buildBombBody(); g.add(b.body); this.root.add(g);
      this.bomb = { g, body: b.body, leds: b.leds, screen: b.screen };
    }
    const b = this.bomb, F = bombFingers();
    b.g.visible = true;
    // Bưng từ ngực xuống đất, vòng ra trước tránh đầu gối; ba khung hình đầu đi từ chỗ tay phải đang cầm
    const d = f.down, g = b.g;
    g.position.lerpVectors(CARRY_AT, _v.set(0, BOMB_BOTTOM + this.lift.bomb - 0.004 * f.settle, -REACH.stand + BOMB_CENTER_Z), d);
    g.position.z -= 0.07 * Math.sin(Math.PI * d); g.position.y += 0.05 * Math.sin(Math.PI * d) * (1 - d);
    g.rotation.set(CARRY_TILT * (1 - smooth(d * 1.4)), 0, 0);
    if (held && clip > 0) { this.root.worldToLocal(held.getWorldPosition(_v)); g.position.lerp(_v, clip); }
    b.leds.forEach((l, i) => { l.material = i < f.digits ? BOMB_LED_ON : BOMB_LED_OFF; });
    b.screen.material = armed ? BOMB_SCREEN_ON : BOMB_SCREEN_IDLE;
    g.updateMatrixWorld(true);
    for (const side of ['L', 'R'] as Side[]) {
      const from = CARRY[side], to = GROUND[side];
      _g.H.lerpVectors(from.H, to.H, d).normalize(); _g.N.copy(to.N); _g.C.lerpVectors(from.C, to.C, d);
      gripMatrix(_g, _hm);
      const type = side === 'R' ? f.reach : 0;
      if (type > 0.001) {
        // Ngón trỏ trên phím: đầu ngón đúng chỗ phím, bàn tay đi từ trên xuống; ấn thì hạ cả cổ tay
        _g.H.copy(TYPE_H).addScaledVector(UP, -0.08 * f.press).normalize(); _g.N.set(0, -1, 0).addScaledVector(_g.H, _g.H.y).normalize(); _g.C.set(0, 0, 0);
        gripMatrix(_g, _m2).setPosition(0, 0, 0);
        indexTip('R', TYPE, _tip).applyMatrix4(_m2);
        _m2.setPosition(_key.x - _tip.x, _key.y - _tip.y + 0.004 + 0.022 * (1 - f.press), _key.z - _tip.z);
        blend(_hm, _m2, type);
      }
      if (f.lift > 0) { _hm.elements[12] += (side === 'R' ? 0.05 : -0.05) * f.lift; _hm.elements[13] += 0.15 * f.lift; _hm.elements[14] += 0.13 * f.lift; }
      hands.setFingers(side, f.lift > 0.4 ? 'bomb:relaxed' : type > 0.75 ? 'bomb:point' : type > 0.3 ? 'bomb:half' : d < 0.5 ? `bomb:carry${side}` : `bomb:set${side}`,
        f.lift > 0.4 ? F.relaxed : type > 0.75 ? F.point : type > 0.3 ? F.half : F[(d < 0.5 ? 'carry' : 'set') + side]);
      this.reach(hands, side, g.matrixWorld, w);
    }
  }

  private defuse(hands: TpHands, bomb: THREE.Object3D | null, p: number, t: number, kit: boolean) {
    if (!this.tools) { this.tools = buildTools(); this.root.add(this.tools.pliers, this.tools.kit); }
    const T = this.tools, F = bombFingers();
    // Thân bom (thế giới). Không thấy bom (máy khách vừa vào): làm trên chỗ bom đáng lẽ nằm trước mặt
    if (bomb) { bomb.updateWorldMatrix(true, false); _m.copy(bomb.matrixWorld); } else _m.copy(this.root.matrixWorld).multiply(_m2.makeTranslation(0, 0, -REACH.stand));
    _m.multiply(_m2.makeTranslation(0, BOMB_BOTTOM, BOMB_CENTER_Z));
    const world = _bomb.copy(_m), work = clamp((p - 0.12) / 0.86, 0, 1), w = smooth((t - 0.12) / 0.38);
    const rest = _rest.copy(POUCH).applyMatrix4(this.root.matrixWorld).applyMatrix4(_inv.copy(world).invert());
    let squeeze = 0;
    if (!kit) {
      const seg = Math.min(2, Math.floor(work * 3)), local = work * 3 - seg, cut = p < 0.12 ? cutPose(0) : cutPose(local);
      const reach = p < 0.12 ? 0 : seg === 0 ? ease(local / 0.35) : 1;
      _at.set(BOMB_WIRE_X[seg] + 0.004, BOMB_WIRE_Y + 0.012, BOMB_WIRE_CUT_Z);
      if (seg && local < 0.25) { _at.x += (BOMB_WIRE_X[seg - 1] - BOMB_WIRE_X[seg]) * (1 - ease(local / 0.25)); _at.y += Math.sin(local / 0.25 * Math.PI) * TOOL_HOP; }
      _q.setFromEuler(_e.set(PLIER_TILT, PLIER_YAW, cut.roll, 'XYZ'));
      _at.sub(_v.copy(JAW_TIP).applyQuaternion(_q));
      toolPath(rest, _at, reach, _v2);
      _v2.y += cut.tug; _v2.z += cut.tug * 0.6;
      T.jaws[0].rotation.y = cut.open; T.jaws[1].rotation.y = -cut.open;
      squeeze = cut.squeeze;
      gripMatrix(PLIER_GRIP, _hm);
      hands.setFingers('R', 'bomb:plier', F.plier);
    } else {
      const clip = ease((p - 0.1) / 0.1), k = kitPose(work), lay = clamp(clip / TOOL_DESCEND, 0, 1);
      toolPath(rest, KIT_AT, clip, _v2);
      _v2.y -= 0.006 * k.push * clip;
      _q.setFromEuler(_e.set(-0.7 * (1 - lay), -0.2, k.roll * clip, 'XYZ'));
      T.button.position.y = 0.022 - 0.005 * k.thumb * clip;
      const lit = Math.min(KIT_STEPS, Math.floor(work * KIT_STEPS + 1e-6));
      T.leds.forEach((l, i) => { l.material = i < lit ? BOMB_LED_ON : BOMB_LED_OFF; });
      T.screen.material = p >= 0.97 ? BOMB_SCREEN_ON : BOMB_SCREEN_IDLE;
      squeeze = k.push * clip;
      gripMatrix(KIT_GRIP, _hm);
      const press = k.thumb * clip > 0.5;
      hands.setFingers('R', press ? 'bomb:press' : 'bomb:kit', press ? F.press : F.kit);
    }
    const tool = kit ? T.kit : T.pliers;
    T.pliers.visible = !kit && w > 0.05; T.kit.visible = kit && w > 0.05;
    _tool.compose(_v2, _q, ONE).premultiply(world);
    tool.matrix.copy(_inv.copy(this.root.matrixWorld).invert()).multiply(_tool);
    tool.matrixWorldNeedsUpdate = true;
    this.reach(hands, 'R', _tool, w);
    // Tay trái giữ mép trái, đè bom xuống theo lực bóp kìm / ấn nút
    gripMatrix(GROUND.L, _hm); _hm.elements[13] -= 0.003 * squeeze;
    hands.setFingers('L', 'bomb:holdL', F.holdL);
    this.reach(hands, 'L', world, w);
    // Dụng cụ đi theo bàn tay thật khi tay còn đang đưa vào, hoặc bom xa hơn tầm với
    if (w < 0.999 || this.miss > 0.004) { const h = hands.handWorld('R', _m2); if (h) { tool.matrix.copy(_inv).multiply(h).multiply(_m.copy(gripMatrix(kit ? KIT_GRIP : PLIER_GRIP, _hm)).invert()); } }
  }

  /** Đưa tay tới `on` × _hm (khung bàn tay trong hệ vật cầm). */
  private reach(hands: TpHands, side: Side, on: THREE.Matrix4, w: number) {
    _m2.multiplyMatrices(on, _hm).decompose(_v, _q, _sc);
    const l = this.last[side]; l.at.copy(_v); l.q.copy(_q); l.w = w;
    this.miss = Math.max(this.miss, hands.reachPose(side, _v, _q, w));
  }

  private hide() {
    if (this.bomb) this.bomb.g.visible = false;
    if (this.tools) this.tools.pliers.visible = this.tools.kit.visible = false;
  }
}
const _bomb = new THREE.Matrix4(), _tool = new THREE.Matrix4(), _rest = V(0, 0, 0), _at = V(0, 0, 0), _above = V(0, 0, 0), _rise = V(0, 0, 0), _p1 = V(0, 0, 0), _p2 = V(0, 0, 0), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
/** a ← trộn a → b theo t (vị trí thẳng, hướng slerp). */
function blend(a: THREE.Matrix4, b: THREE.Matrix4, t: number) { a.decompose(_p1, _q1, _sc); b.decompose(_p2, _q2, _sc); a.compose(_p1.lerp(_p2, t), _q1.slerp(_q2, t), ONE); }
/** Đường đưa dụng cụ như góc nhìn thứ nhất: nhấc lên, đưa ngang tới trên dây, hạ thẳng xuống. */
function toolPath(rest: THREE.Vector3, at: THREE.Vector3, k: number, out: THREE.Vector3) {
  _above.copy(at).addScaledVector(UP, TOOL_ABOVE);
  if (k >= TOOL_DESCEND) return out.lerpVectors(_above, at, ease((k - TOOL_DESCEND) / (1 - TOOL_DESCEND)));
  _rise.set(rest.x, Math.max(rest.y, _above.y), rest.z);
  const h = k / TOOL_DESCEND;
  return h < 0.5 ? out.lerpVectors(rest, _rise, ease(h / 0.5)) : out.lerpVectors(_rise, _above, ease((h - 0.5) / 0.5));
}

/** Mẫu mọi vật chỉ hiện lúc đặt / gỡ (bom trong tay, kìm, bộ gỡ): cho vào lượt biên dịch đầu trận để lần đặt bom đầu không khựng. */
export function bombWorkSamples(): THREE.Object3D {
  const g = new THREE.Group(), t = buildTools();
  bombFingers();
  g.add(buildBombBody().body, t.pliers, t.kit);
  t.pliers.visible = t.kit.visible = true;
  return g;
}
