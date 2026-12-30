import * as THREE from 'three';
import type { HandPose } from './fpHand';
import { handFrame, track } from './fpReloadHeld';

/**
 * Nhét đạn từng viên cho súng săn (Nova, Sawed-Off, XM1014) góc nhìn thứ nhất — người dùng 2026-12-29: "sửa luôn các súng cũ".
 * Clip gốc đưa tay trái đi xuyên ốp và thân súng (2–2,5 cm), viên đạn nằm ở cổ tay. Ở đây súng vẫn chạy theo clip, chỉ đường tay
 * trái dựng lại: mở ngón, rời ốp → xuống dưới lấy đạn → ngửa tay đưa viên đạn tới cửa nạp dưới thân, ấn vào → viên cuối thì về
 * ốp. Hệ súng: +Z đầu nòng, +Y lên, +X sang TRÁI súng; mét, rad.
 */
type V3 = readonly [number, number, number];
/** Pha nạp: mở nạp, nhét một viên (lặp), đóng nạp; q = tiến độ 0..1 trong pha; last = viên này là viên cuối. */
export interface FeedState { phase: 'start' | 'loop' | 'end'; q: number; last: boolean }
/**
 * port: tâm viên đạn lúc chạm cửa nạp (đáy thân, giữa vành cò và ốp); back: pha đóng nạp, tay tới ốp xong ở [0],
 * ngón khép xong ở [1] (Nova, Sawed-Off còn kéo ốp lên đạn ngay sau đó nên phải nắm xong trước).
 */
export interface FeedSpec { port: V3; back: readonly [number, number] }
export const SHELL_FEED: Record<string, FeedSpec> = {
  nova: { port: [0, -0.033, 0.118], back: [0.36, 0.46] },
  sawedoff: { port: [0, -0.033, 0.118], back: [0.36, 0.46] },
  xm1014: { port: [0, -0.033, 0.135], back: [0.7, 0.92] },
};
/** Kết quả: khung cổ tay trái (hệ súng), mức còn nắm ốp của ngón (1 = nắm), mức tay đã rời ốp, viên đạn trong hệ bàn tay (null = giấu). */
export interface FeedSample { hand: THREE.Matrix4; /** Tư thế ngón: 0 = nắm ốp duỗi ra, 1 = FEED_POSE. */ mix: number; grip: number; away: number; shell: THREE.Matrix4 | null }

/** Tâm viên đạn trong hệ xương bàn tay trái: nằm trên bụng ngón trỏ – ngón giữa. */
export const HOLD: V3 = [-0.012, -0.113, -0.0245];
/** Ngón đỡ viên đạn từ dưới, ngón cái kẹp mặt trên; ngón áp út và út khum gọn. */
export const FEED_POSE: HandPose = { t: [0.45, 0.45, 0.2, 0.3, 0.3], f: [[0.03, 0.22, 0.3, 0.25], [0, 0.26, 0.34, 0.28], [-0.03, 0.55, 0.7, 0.4], [-0.06, 0.75, 0.9, 0.5]] };
/** Tâm viên đạn của mô hình (hệ node Shell): trục +Z, dài 77 mm. */
const SHELL_AT = new THREE.Vector3(0, -0.06, 0.0265);
/** Hướng ngón và hướng lòng bàn tay lúc đưa đạn vào cửa nạp. */
const AIM = { f: [-0.55, 0.35, 0.75] as V3, n: [-0.1, 0.9, -0.42] as V3 };
/** Chỗ lấy đạn (ngoài khung hình, dưới bên trái), so với cửa nạp. */
const POUCH: V3 = [0.1, -0.29, -0.13];
/**
 * Rời / áp ốp: ngón duỗi dọc mặt phải ốp nên tay phải lùi theo pháp tuyến lòng bàn tay (`lift`) rồi hạ thẳng xuống cho đầu ngón qua
 * khỏi đáy ốp (`down`), lúc đó mới xoay và dạt sang trái (m).
 */
const LEAVE = { off: 0.014, lift: 0.03, down: 0.09 } as const;
/** Mốc một viên: đạn hiện, chờ dưới cửa nạp, chạm cửa, ấn vào hết, rút tay xuống. */
export const FEED_T = { show: 0.06, pre: 0.4, touch: 0.54, in: 0.73, off: 0.84 } as const;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const posOf = (m: THREE.Matrix4): V3 => [m.elements[12], m.elements[13], m.elements[14]];
/** Khung bàn tay sao cho tâm viên đạn ở `at`. */
const handAtShell = (at: V3) => handFrame(at, AIM.f, AIM.n, HOLD);
function rotLerp(a: THREE.Matrix4, b: THREE.Matrix4, k: number, p: THREE.Vector3): THREE.Matrix4 {
  const qa = new THREE.Quaternion().setFromRotationMatrix(a), qb = new THREE.Quaternion().setFromRotationMatrix(b);
  return new THREE.Matrix4().compose(p, qa.slerp(qb, k), new THREE.Vector3(1, 1, 1));
}
/** Viên đạn (hệ súng): tâm `at`, đầu chúi lên `tilt`. */
const shellAt = (at: V3, tilt: number) => { const m = new THREE.Matrix4().makeRotationX(-tilt); return m.setPosition(new THREE.Vector3(...at).sub(SHELL_AT.clone().applyMatrix4(m))); };

/** `grip`: khung cổ tay lúc nắm ốp (hệ súng), ốp có thể đang chạy theo clip lên đạn. */
export function shellFeed(spec: FeedSpec, s: FeedState, grip: THREE.Matrix4): FeedSample {
  const T = FEED_T, g = posOf(grip), nz = new THREE.Vector3().setFromMatrixColumn(grip, 2).normalize();
  const back = (k: number, down = 0): V3 => [g[0] + nz.x * k, g[1] + nz.y * k - down, g[2] + nz.z * k];
  const near = back(LEAVE.lift, LEAVE.down), off = back(LEAVE.off);
  const pouch = handAtShell(add(spec.port, POUCH)), aim = handAtShell(spec.port), at = (d: V3) => posOf(handAtShell(add(spec.port, d)));
  if (s.phase === 'start') {
    const p = track([{ u: 0.25, p: off, stop: true }, { u: 0.6, p: near }, { u: 1, p: posOf(pouch) }], Math.max(0.25, s.q)).p;
    if (s.q < 0.25) p.set(...g).lerp(new THREE.Vector3(...off), smooth(0, 0.25, s.q));
    return { hand: rotLerp(grip, pouch, smooth(0.6, 1, s.q), p), mix: smooth(0.6, 1, s.q), grip: 1 - smooth(0, 0.3, s.q), away: smooth(0.1, 0.5, s.q), shell: null };
  }
  if (s.phase === 'end') {
    const [b0, b1] = spec.back, p = new THREE.Vector3(...near).lerp(new THREE.Vector3(...off), smooth(0, b0, s.q));
    if (s.q > b0) p.lerp(new THREE.Vector3(...g), smooth(b0, b1, s.q));
    return { hand: rotLerp(grip, grip, 0, p), mix: 0, grip: smooth(b0, b1, s.q), away: 1 - smooth(b0 * 0.5, b1, s.q), shell: null };
  }
  // Ấn đạn: tay chỉ tới sát đáy thân, viên đạn trượt tiếp vào trong nhờ ngón cái
  const keys = [{ u: 0, p: posOf(pouch), stop: true }, { u: 0.12, p: posOf(pouch), stop: true }, { u: T.pre, p: at([0.012, -0.04, -0.022]) }, { u: T.touch, p: at([0, 0, 0]) }, { u: T.in, p: at([0, 0.002, 0.012]), stop: true },
    { u: T.off, p: at([0.02, -0.05, 0.004]) }, { u: 1, p: s.last ? near : posOf(pouch), stop: true }];
  // Viên cuối: xoay tay về hướng nắm ốp ngay lúc còn ở dưới
  const turn = s.last ? smooth(T.in, 1, s.q) : 0, hand = rotLerp(aim, grip, turn, track(keys, s.q).p);
  const push = smooth(T.touch, T.in, s.q), c = new THREE.Vector3(...HOLD).applyMatrix4(hand);
  const shell = s.q > T.show && s.q < T.in ? hand.clone().invert().multiply(shellAt([c.x, c.y + 0.03 * push, c.z + 0.012 * push], 0.3 * (1 - push))) : null;
  return { hand, mix: 1 - turn, grip: 0, away: 1, shell };
}
