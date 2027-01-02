import * as THREE from 'three';
import type { HandPose } from './fpHand';
import { handFrame, handAt, mat, track, type HandKey, type Key } from './fpReloadHeld';
import { registerReloadStyle } from './fpReloadApi';

/**
 * Nạp súng đôi góc nhìn thứ nhất (Bọ Ngựa, Cua Đá) — 2026-12-31. Clip cũ hạ cả hai khẩu khỏi màn hình rồi đứng yên ~3 giây.
 *
 * Trình tự (u = tiến độ nạp 0..1, thời gian do luật chơi quyết định): hai khẩu hất lên, hai băng cũ rơi → khẩu trái cất xuống,
 * tay trái cầm băng mới lên cắm vào khẩu phải rồi vỗ đáy băng → khẩu phải cất xuống, tay phải làm y vậy cho khẩu trái → hai khẩu
 * về chỗ cầm. Tay chỉ đổi từ báng sang băng khi đã ở dưới mép màn hình, nên không có lúc nào ngón quét qua súng.
 *
 * Mọi khoá viết cho KHẨU PHẢI / tay trái phục vụ; khẩu trái là ảnh gương qua mặt phẳng giữa súng (đổi dấu x).
 * Hệ camera: +X phải, +Y lên, −Z ra trước. Hệ súng: +Z đầu nòng, +Y lên, +X sang trái súng. Mét, rad.
 */
type V3 = readonly [number, number, number];

/** Mốc thời gian: nhả băng, cửa sổ lắp băng [bắt đầu, dài] của khẩu phải / trái, lúc tay phải về báng. */
export const DUAL_T = { drop: 0.075, right: [0.18, 0.33], left: [0.56, 0.32] } as const;
/** Mốc trong một cửa sổ lắp băng (0..1): thẳng ổ, chạm đáy báng, ngón mở, lòng bàn tay ở dưới, vỗ, nảy ra. */
const V = { line: 0.4, touch: 0.54, open: 0.61, under: 0.71, slap: 0.77, off: 0.83 } as const;

/**
 * Riêng từng khẩu. axis: trục trượt của băng (đo từ độ ngả thật của băng, chiều tụt ra); base: tâm đáy băng khi đã lắp (hệ súng); clear: băng rời hẳn miệng ổ khi tụt xuống chừng này (m, dọc trục ổ);
 * touch: băng còn thò ra chừng này thì tay phải buông để vỗ; top: chỉ nắm phần băng thấp hơn độ cao này (hệ súng) cho ngón
 * không chạm báng / miệng ổ; mid: chỗ dời khẩu đang nạp vào giữa màn hình (hệ camera, so với chỗ cầm).
 */
export interface DualSpec { axis: V3; base: V3; clear: number; touch: number; top: number; mid: V3; /** Chỉnh thêm gốc ngón cái lúc nắm băng (rad, âm = dạng ra) cho đốt ngoài khỏi lún băng. */ thumb?: number }
export const DUAL_SPEC: Record<string, DualSpec> = {
  dual_berettas: { axis: [0, -0.9593, -0.2823], base: [0, -0.1075, -0.048], clear: 0.115, touch: 0.045, top: -0.052, mid: [-0.105, 0.102, -0.03], thumb: -0.06 },
  kriss_dual: { axis: [0, -0.9974, 0.0719], base: [0, -0.159, 0.095], clear: 0.085, touch: 0.016, top: -0.098, mid: [-0.1, 0.112, -0.05], thumb: -0.04 },
};

/** Cách nắm băng đã giải chạm của tay trái (fpHandRig magGrip): khung cổ tay hệ băng, tư thế ngón, khung băng lúc nghỉ (hệ súng). */
export interface DualGrasp { frame: THREE.Matrix4; pose: HandPose; rest: THREE.Matrix4 }
/** Tay đang phục vụ khẩu bên kia: khung cổ tay (hệ khẩu đó), ngón, hướng cẳng tay khuỷu → cổ tay (hệ camera). */
export interface DualHand { m: THREE.Matrix4; pose: HandPose; fore: THREE.Vector3 }
export interface DualSide {
  /** Dời / xoay khẩu quanh chỗ nắm báng (hệ camera). */
  p: THREE.Vector3; q: THREE.Quaternion;
  /** Khung băng (hệ súng) và có hiện không. */
  mag: THREE.Matrix4; magOn: boolean;
  /** Bàn tay bên này đang lắp băng cho khẩu bên kia (null = đang nắm báng khẩu của mình). */
  hand: DualHand | null;
}
export interface DualSample { R: DualSide; L: DualSide }

const LOW: V3 = [0.02, -0.36, 0.06], LOW_R: V3 = [-0.55, 0, 0];
const TILT: V3 = [0.4, 0.12, -0.62];
/** Đường đi khẩu phải: hất lên nhả băng → vào giữa màn hình chờ lắp → cất xuống → về chỗ cầm. */
const gunR = (s: DualSpec): Key[] => {
  const [t0, w] = DUAL_T.right, at = (v: number) => t0 + v * w, m = s.mid;
  const k = (u: number, dy: number, rx = 0, stop = false): Key => ({ u, p: [m[0], m[1] + dy, m[2]], r: [TILT[0] + rx, TILT[1], TILT[2]], stop });
  return [
    { u: 0, p: [0, 0, 0] },
    { u: 0.055, p: [-0.012, 0.03, 0.01], r: [0.3, 0.04, -0.2] },
    { u: 0.095, p: [-0.018, 0.05, 0], r: [0.46, 0.06, -0.3] },
    k(at(0.18), 0), k(at(0.46), -0.004),
    k(at(V.touch), 0.004, 0.02), k(at(V.under), -0.002),
    k(at(V.slap), 0.016, 0.07), k(at(V.off), 0.003, 0.01), k(at(0.98), 0),
    { u: 0.555, p: LOW, r: LOW_R, stop: true },
    { u: 0.88, p: LOW, r: LOW_R, stop: true },
    { u: 0.94, p: [-0.004, 0.006, 0.002], r: [-0.05, 0.005, -0.02] },
    { u: 1, p: [0, 0, 0] },
  ];
};
/** Khẩu trái, viết như ảnh gương (đổi dấu x lúc dùng). */
const gunL = (s: DualSpec): Key[] => {
  const [t0, w] = DUAL_T.left, at = (v: number) => t0 + v * w, m = s.mid;
  const k = (u: number, dy: number, rx = 0, stop = false): Key => ({ u, p: [m[0], m[1] + dy, m[2]], r: [TILT[0] + rx, TILT[1], TILT[2]], stop });
  return [
    { u: 0, p: [0, 0, 0] },
    { u: 0.06, p: [-0.012, 0.03, 0.01], r: [0.3, 0.04, -0.2] },
    { u: 0.1, p: [-0.018, 0.045, 0], r: [0.44, 0.06, -0.3] },
    { u: 0.18, p: LOW, r: LOW_R, stop: true },
    { u: 0.51, p: LOW, r: LOW_R, stop: true },
    k(at(0.14), 0), k(at(0.46), -0.004),
    k(at(V.touch), 0.004, 0.02), k(at(V.under), -0.002),
    k(at(V.slap), 0.016, 0.07), k(at(V.off), 0.003, 0.01),
    { u: 0.94, p: [-0.02, 0.022, -0.004], r: [0.1, 0.03, -0.12] },
    { u: 1, p: [0, 0, 0] },
  ];
};
const GUNS = new Map<string, { R: Key[]; L: Key[] }>();

const FLAT: HandPose = { t: [0.15, 0.2, 0.5, 0.1, 0.1], f: [[0.05, 0.06, 0.1, 0.06], [0.01, 0.05, 0.1, 0.06], [-0.03, 0.06, 0.1, 0.06], [-0.07, 0.08, 0.12, 0.08]] };
const OPEN: HandPose = { t: [0.05, 0.1, 0.65, 0, 0], f: [[0.06, 0.1, 0.18, 0.12], [0.02, 0.1, 0.18, 0.12], [-0.03, 0.12, 0.2, 0.14], [-0.08, 0.16, 0.24, 0.16]] };
/** Chỗ lòng bàn tay chạm đáy băng (hệ xương tay): gần gốc ngón để gò ngón cái không đè vào mép đáy băng. */
const PALM: V3 = [0, -0.07, -0.015];
/** Cẳng tay trái (hệ camera): lúc cầm băng, lúc vỗ đáy băng. */
const FORE_MAG = new THREE.Vector3(0.36, 0.62, -0.7).normalize(), FORE_SLAP = new THREE.Vector3(0.34, 0.86, -0.38).normalize();

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Dời dọc trục ổ (m, dương = tụt xuống) rồi lệch thêm. */
const along = (ax: V3, d: number, x = 0, y = 0, z = 0): V3 => [ax[0] * d + x, ax[1] * d + y, ax[2] * d + z];

/** Băng của khẩu phải trong cửa sổ lắp: độ tụt còn lại và khung (hệ súng). */
function freshMag(s: DualSpec, g: DualGrasp, v: number): THREE.Matrix4 {
  const a = s.axis;
  if (v < V.touch) {
    const k = track([
      { u: 0, p: along(a, 0.42, 0.05, 0, -0.05), r: [0.5, 0, 0.25] },
      { u: 0.22, p: along(a, 0.21, 0.018, 0, -0.015), r: [0.22, 0, 0.1] },
      { u: V.line, p: along(a, s.clear), r: [0, 0, 0], stop: true },
      { u: V.touch, p: along(a, s.touch), r: [0, 0, 0], stop: true },
    ], v);
    return mat(k.p, k.r).multiply(g.rest);
  }
  const d = v < V.slap ? Math.min(s.touch, Math.max(0, palmGap(s, v))) : 0;   // vỗ xong thì khớp hẳn, không theo tay ra
  return new THREE.Matrix4().makeTranslation(...along(a, d)).multiply(g.rest);
}
/** Lòng bàn tay cách chỗ đáy băng (đã lắp hết) bao xa dọc trục ổ. */
const palmGap = (s: DualSpec, v: number) => track([
  { u: V.under, p: [s.touch + 0.05, 0, 0], stop: true }, { u: V.slap, p: [0, 0, 0], stop: true },
  { u: V.off, p: [0.05, 0, 0] }, { u: 1, p: [0.4, 0, 0] },
], v).p.x;

/** Tay trái phục vụ khẩu phải (hệ khẩu phải). */
function serve(s: DualSpec, g: DualGrasp, v: number): { m: THREE.Matrix4; pose: HandPose } {
  if (v < V.touch) return { m: freshMag(s, g, v).multiply(g.frame), pose: g.pose };
  const a = s.axis, held = new THREE.Matrix4().makeTranslation(...along(a, s.touch)).multiply(g.rest).multiply(g.frame);
  const palm = (gap: number) => { const o = along(a, gap); return handFrame([s.base[0] + o[0], s.base[1] + o[1], s.base[2] + o[2]], [-0.72, 0, 0.7], [-a[0], -a[1], -a[2]], PALM); };
  const off = new THREE.Matrix4().makeTranslation(...along(a, 0.02, 0.045, 0, -0.01)).multiply(held);
  if (v >= V.under) return { m: palm(palmGap(s, v)), pose: FLAT };
  const keys: HandKey[] = [{ u: V.touch, m: held, pose: g.pose }, { u: V.open, m: off, pose: OPEN }, { u: V.under, m: palm(palmGap(s, V.under)), pose: FLAT }];
  return handAt(keys, v);
}

const FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);
const mirror = (m: THREE.Matrix4) => m.premultiply(FLIP).multiply(FLIP);

/** Mẫu một khung: hai khẩu, hai băng, hai tay. `g`: cách tay trái nắm băng khẩu phải. */
export function sampleDual(weapon: string, u: number, dur: number, g: DualGrasp): DualSample {
  const s = DUAL_SPEC[weapon], K = GUNS.get(weapon) ?? { R: gunR(s), L: gunL(s) };
  GUNS.set(weapon, K);
  const side = (left: boolean): DualSide => {
    const k = track(left ? K.L : K.R, u), [t0, w] = left ? DUAL_T.left : DUAL_T.right, v = (u - t0) / w, m = left ? -1 : 1;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(k.r.x, k.r.y * m, k.r.z * m, 'ZXY'));
    // Băng cũ: bấm nút là tuột dọc ổ rồi rơi nhanh dần; khẩu trái nhả trễ hơn một nhịp
    const tf = Math.max(0, u - DUAL_T.drop - (left ? 0.012 : 0)) * dur, fall = 0.5 * tf + 5.5 * tf * tf, old = v < 0;
    const mag = old ? new THREE.Matrix4().makeTranslation(...along(s.axis, fall)).multiply(g.rest) : freshMag(s, g, Math.min(1, v));
    if (left) mirror(mag);
    // Tay bên này phục vụ khẩu BÊN KIA trong cửa sổ của khẩu đó
    const [o0, ow] = left ? DUAL_T.right : DUAL_T.left, ov = (u - o0) / ow;
    let hand: DualHand | null = null;
    if (ov >= 0 && ov < 1) {
      const h = serve(s, g, ov), fore = FORE_MAG.clone().lerp(FORE_SLAP, smooth(V.touch, V.under, ov)).normalize();
      if (!left) { mirror(h.m); fore.x *= -1; }
      hand = { m: h.m, pose: h.pose, fore };
    }
    return { p: k.p.setX(k.p.x * m), q, mag, magOn: !old || fall < 0.6, hand };
  };
  return { R: side(false), L: side(true) };
}

/** Rig đọc thẳng {@link sampleDual}; style này chỉ báo cho viewmodel bỏ clip nạp gốc (`held`) và không cho nhịp đổi băng chung chạy. */
registerReloadStyle({ weapons: Object.keys(DUAL_SPEC), held: true, sample: () => ({ parts: [] }) });
