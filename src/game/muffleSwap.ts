import * as THREE from 'three';
import type { HandPose } from './fpHand';
import { handFrame } from './handFrame';
import type { ReloadSample } from './fpReloadApi';
import { SUPPRESSORS, type WeaponId } from './weapons';

/**
 * Tháo / lắp ống giảm thanh (người dùng 2026-12-31): tay trái đưa lên nắm ống, vặn ba lượt có nắm lại, rút ống khỏi nòng, cất xuống hông.
 * Lắp là đúng trình tự ấy chạy ngược. Góc nhìn thứ nhất và thứ ba dùng chung một nhịp ({@link muffleAt}); chỉ khác chỗ cất ống và cách ngả súng.
 *
 * `u`: 0 = ống còn trên nòng, tay ở chỗ cầm; 1 = đã cất ống, tay về chỗ cầm. Hệ súng: +Z đầu nòng, +Y lên, +X sang TRÁI súng; mét, rad.
 * Gốc của ống (node Suppressor, dựng ở assets.ts) nằm giữa ống, trên trục nòng.
 */
export type MuffleGun = keyof typeof SUPPRESSORS;
export const hasMuffle = (id: WeaponId): id is MuffleGun => id in SUPPRESSORS;
export const SUPPRESSOR_NODE = 'Suppressor';

type V3 = readonly [number, number, number];
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const ONE = new THREE.Vector3(1, 1, 1);

/** Mốc theo u. */
export const MUFFLE_T = {
  letGo: [0, 0.04], reach: [0.03, 0.175], close: [0.14, 0.185],
  twists: [[0.18, 0.29], [0.37, 0.48], [0.56, 0.67]],
  pull: [0.665, 0.735], carry: [0.725, 0.855], back: [0.85, 0.97], regrip: [0.96, 1], gun: [0, 0.16, 0.82, 1],
} as const;
/** Vặn: tay xoay từ `from` tới `to` quanh trục nòng (rad) mỗi lượt; mỗi lượt ống nhích ra `creep`, rút hẳn thêm `pull` (m). */
const TWIST = { from: 0.6, to: 1.7, creep: 0.003, pull: 0.055 } as const;

/** Trục nòng, tâm và bán kính ống của từng khẩu (đo từ .glb), cách ngả súng, chỗ cất ống và độ vòng của tay [sang trái, lên xuống, đứng xa ống lúc đang tới] (m) ở góc nhìn thứ nhất. */
export const MUFFLE_GUN: Record<MuffleGun, { y: number; z: number; r: number; move: V3; turn: V3; pivot: V3; stow: V3; fore: V3; bow: readonly [number, number, number] }> = {
  usp_s: { y: 0.054, z: 0.258, r: 0.0168, move: [-0.03, 0.02, 0.03], turn: [0.16, 0.72, 0.1], pivot: [0.17, -0.2, -0.42], stow: [0.26, -0.22, 0.12], fore: [-0.72, 0.42, 0.55], bow: [0.08, -0.03, 0.08] },
  m4a1s: { y: 0.062, z: 0.6025, r: 0.0179, move: [0.02, -0.02, 0.17], turn: [0.28, 0.78, 0.08], pivot: [0.17, -0.2, -0.42], stow: [0.34, -0.24, 0.4], fore: [-0.72, 0.42, 0.55], bow: [0.11, -0.17, 0.12] },
};
export const tubeCenter = (id: MuffleGun, out: THREE.Vector3) => out.set(0, MUFFLE_GUN[id].y, MUFFLE_GUN[id].z);

export interface MuffleFrame {
  /** Ống so với chỗ nằm trên nòng: dịch ra trước (m) và góc xoay quanh trục nòng (rad). */
  out: number; spin: number;
  /** 0 = ống còn thẳng nòng, 1 = ở chỗ cất. */
  carry: number;
  /** Góc tay quanh ống (rad), mức tay rời chỗ cầm, mức ngón khép quanh ống, mức súng ngả ra (0..1). */
  hand: number; handW: number; closed: number; gunW: number;
  /** Mức ngón đã buông chỗ cầm (0..1): ngón mở trước khi tay rời súng, về tới nơi mới khép. */
  free: number;
  /** Lực vặn đang đặt lên súng (0..1), để súng lắc theo. */
  torque: number;
  visible: boolean;
}

/** Nhịp chung ở tiến độ `u`. */
export function muffleAt(u: number): MuffleFrame {
  const T = MUFFLE_T, full = TWIST.to - TWIST.from;
  let turned = 0, torque = 0, hand: number = TWIST.from, open = 0;
  T.twists.forEach(([a, b], i) => {
    const k = smooth(a, b, u);
    turned += k;
    torque += Math.sin(Math.PI * clamp01((u - a) / (b - a)));
    if (u >= a) hand = TWIST.from + full * k;
    const next = T.twists[i + 1];
    if (next && u > b && u < next[0]) {
      const r = (u - b) / (next[0] - b);
      hand = TWIST.to - full * smooth(0.12, 0.88, r);
      open = Math.sin(Math.PI * r);
    }
  });
  return {
    out: turned * TWIST.creep + smooth(T.pull[0], T.pull[1], u) * TWIST.pull, spin: turned * full, carry: smooth(T.carry[0], T.carry[1], u),
    free: smooth(T.letGo[0], T.letGo[1], u) * (1 - smooth(T.regrip[0], T.regrip[1], u)),
    hand, handW: smooth(T.reach[0], T.reach[1], u) * (1 - smooth(T.back[0], T.back[1], u)),
    closed: smooth(T.close[0], T.close[1], u) * (1 - 0.75 * open) * (1 - smooth(T.carry[1], T.back[0] + 0.03, u)),
    gunW: smooth(T.gun[0], T.gun[1], u) * (1 - smooth(T.gun[2], T.gun[3], u)), torque, visible: u < T.carry[1] + 0.005,
  };
}

/** Các mốc kêu khi đi từ p0 tới p1 (tiến độ 0..1 theo thời gian; `on`: đang lắp): tần số tiếng lách cách mỗi lượt vặn, tiếng ống rời / vào nòng. */
export function muffleBeats(p0: number, p1: number, on: boolean): number[] {
  const a = on ? 1 - p1 : p0, b = on ? 1 - p0 : p1, hit = (x: number) => x > a && x <= b;
  const out: number[] = MUFFLE_T.twists.filter(([s, e]) => hit((s + e) / 2)).map((_, i) => 2600 + i * 250);
  if (hit(MUFFLE_T.pull[0])) out.push(1300);
  return out;
}

/** Ống trong hệ súng khi còn thẳng nòng. */
export const tubeOnBarrel = (id: MuffleGun, f: MuffleFrame, out: THREE.Matrix4) => out.makeRotationZ(f.spin).setPosition(0, MUFFLE_GUN[id].y, MUFFLE_GUN[id].z + f.out);

/**
 * Khung cổ tay trái so với ống CHƯA xoay (hệ bàn tay fpHand.ts). Người dùng 2026-12-31: "úp tay xuống mà xoay ra" — bàn tay úp lên ống,
 * ngón vòng qua nóc sang mặt phải, ngón cái về phía người. `angle` = 0: lòng tay ở bên trái ống, π/2: ở ngay trên ống.
 */
export function handOnTube(id: MuffleGun, angle: number, lift = 0): THREE.Matrix4 {
  const c = Math.cos(angle), s = Math.sin(angle), r = MUFFLE_GUN[id].r + lift;
  return handFrame([c * r, s * r, -0.005], [-s, c, 0.12], [-c, -s, 0], [0, -0.079, -0.0125]);
}
const _r = new THREE.Matrix4();
/** Ống trong hệ bàn tay đang nắm (ống theo đúng tay sau khi rời nòng). */
export const tubeInHand = (id: MuffleGun, f: MuffleFrame) => handOnTube(id, f.hand).invert().multiply(_r.makeRotationZ(f.spin));

/**
 * Ngón ôm ống (bán kính 17,9 mm) và lúc nới ra để nắm lại. Giải bằng máy theo khối bàn tay fpHand.ts: ngón và lòng tay cách mặt ống
 * ~0,5 mm, không cắm vào ống ở mọi mức khép giữa hai tư thế (kèm nhấc tay {@link LIFT}). Đo lại: scripts/gun-hand-clash.mjs --ong.
 */
export const TUBE_HOLD: HandPose = { t: [0.98, 0.86, 0.9, 0, 0], f: [[0.03, 1.054, 1.069, 0.983], [0, 1.036, 1.135, 1.19], [-0.03, 0.731, 1.477, 0.517], [-0.07, 0.498, 0.705, 1.199]] };
export const TUBE_OPEN: HandPose = { t: [1.1, 0.7, 0.607, 0.136, 0.149], f: [[0.06, 0.3, 0.42, 0.25], [0.02, 0.32, 0.44, 0.25], [-0.03, 0.34, 0.46, 0.27], [-0.08, 0.38, 0.5, 0.28]] };
/** Lòng tay nhấc khỏi ống khi ngón mở hẳn (m). */
export const LIFT = 0.018;
const mixP = (a: HandPose, b: HandPose, k: number): HandPose => ({ t: a.t.map((x, i) => x + (b.t[i] - x) * k), f: a.f.map((q, i) => q.map((x, j) => x + (b.f[i][j] - x) * k)) });

/** Trộn hai khung: vị trí thẳng, hướng slerp. */
export function mixFrame(a: THREE.Matrix4, b: THREE.Matrix4, k: number): THREE.Matrix4 {
  const pa = new THREE.Vector3(), qa = new THREE.Quaternion(), pb = new THREE.Vector3(), qb = new THREE.Quaternion(), s = new THREE.Vector3();
  a.decompose(pa, qa, s); b.decompose(pb, qb, s);
  return new THREE.Matrix4().compose(pa.lerp(pb, k), qa.slerp(qb, k), ONE);
}

const STOW_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, -0.5, 0));
/** Góc nhìn thứ nhất: hai tay, ống và cách ngả súng ở tiến độ `u`, cùng dạng với style nạp đạn (fpReloadApi.ts). */
export function sampleMuffle(id: MuffleGun, u: number): ReloadSample {
  const G = MUFFLE_GUN[id], f = muffleAt(u);
  const straight = new THREE.Matrix4().makeTranslation(0, G.y, G.z + f.out), stow = new THREE.Matrix4().compose(V(G.stow), STOW_Q, ONE);
  const axis = mixFrame(straight, stow, f.carry);
  // Ống rời nòng thì đi vòng ra ngoài bên trái, không quệt ngược qua thân súng
  const e = axis.elements;
  e[12] += 0.05 * Math.sin(Math.PI * f.carry);
  const inHand = tubeInHand(id, f);
  const hand = axis.clone().multiply(handOnTube(id, f.hand, LIFT * (1 - f.closed) + G.bow[2] * (1 - f.handW) ** 0.7));
  const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
  hand.decompose(pos, quat, new THREE.Vector3());
  // Đi và về: rời thân súng (hạ xuống cho ngón thoát khỏi ốp) TRƯỚC, rồi mới vòng sang trái và xoay cổ tay; tới ống thì đi từ phía trái.
  // Khung tay thật = chỗ cầm·(1−w) + đích·w, nên độ dời muốn có phải chia cho w.
  const k = f.handW;
  if (k > 1e-3 && k < 1) { pos.x += G.bow[0] * Math.sin(Math.PI * k ** 0.8) / k; pos.y += G.bow[1] * Math.sin(Math.PI * k ** 0.55) / k; }
  const P = V(G.pivot), t = G.turn, w = f.gunW, rot = new THREE.Euler(t[0] * w, t[1] * w, t[2] * w - 0.05 * f.torque);
  return {
    gunRot: rot, gunOffset: V(G.move).multiplyScalar(w).add(P).sub(P.clone().applyEuler(rot)),
    leftTarget: f.handW > 1e-3 ? { pos, quat, w: f.handW } : null, leftFree: f.free, leftPose: mixP(TUBE_OPEN, TUBE_HOLD, f.closed), leftPoseW: smooth(0.35, 0.75, f.handW), leftFore: V(G.fore).normalize(),
    parts: [{ name: SUPPRESSOR_NODE, m: axis.multiply(_r.makeRotationZ(f.spin)), inHand, k: smooth(0, 0.15, f.carry), visible: f.visible }], magPos: null, magVisible: true,
  };
}
