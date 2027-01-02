import * as THREE from 'three';
import { span } from '../films/film';
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { Way } from '../films/way';

/**
 * Đường vào sân và lịch diễn của Thiết Trư trong phim ra mắt: chạy như đầu tàu đứt phanh dọc đỉnh vách trái, lao khỏi mép, nện xuống ray, húc bay toa quặng.
 * Dáng thân, hiệu ứng và máy quay cùng đọc một bảng giờ ở đây nên luôn khớp nhau.
 */
/** Giờ phim: rời mép vách, chạm đất, nanh chạm toa, toa rơi xuống, dừng hẳn. */
export const OFF = 0.3, LAND = 1.6, RAM = 2.42, CRASH = RAM + 0.86, HALT = 3.5;
/** Phần câu: hai nhát cào, cắm nanh, hất đầu, dậm hai móng. */
export const SCRAPE = [0.165, 0.3] as const, STAB = 0.5, HEAVE = 0.705, STAMP = 0.868;
/** Hai nhịp phi nước đại mỗi giây phim lúc chạy trên vách; nhịp 0,80 là lúc hai chân sau đạp khỏi đất. */
const STRIDE = 2.35;
export const WAY = new Way([
  { t: -3.6, x: -41, y: -31, h: 31.4 }, { t: -2.9, x: -30, y: -23 }, { t: -2.5, x: -25, y: -18.5 }, { t: -2.13, x: -20, y: -14 }, { t: -1.5, x: -17, y: -6 }, { t: -1, x: -15, y: 2 }, { t: -0.63, x: -13.5, y: 8 },
  { t: -0.36, x: -12.4, y: 12.2 }, { t: -0.14, x: -10.9, y: 15 }, { t: 0.05, x: -8.5, y: 17 }, { t: OFF, x: -4.8, y: 18.7, h: 16.5 },
  { t: LAND, x: 14, y: 26.5, h: 0, by: 'leap', up: 5.2 },
  { t: 2, x: 19.3, y: 28.45, h: 0 }, { t: RAM, x: 23.8, y: 30.1, h: 0 }, { t: 2.8, x: 26.9, y: 31.3, h: 0 }, { t: 3.15, x: 28.5, y: 31.85, h: 0 }, { t: HALT, x: 29, y: 32, h: 0 },
], new Rock(ROCKS.thiet_giac));
type At = { x: number; y: number; z: number; yaw: number };
/** Chân trước, chân sau cách gốc thân (m), nửa bề ngang hai chân. */ const FORE = 1.36, HIND = 2.28, HALF = 1.2;
/** Mặt đá dưới bốn chân lúc chạy trên vách, tính từ chỗ đứng cuối `b`: gốc thân cao bao nhiêu, cả con ngóc và nghiêng theo dốc. Lấy trung bình dọc một quãng ngắn nên thân không xóc theo từng hòn đá; chân trước thò qua mép vực thì thân vẫn nằm trên mép. */
export function footing(b: At, i: number) {
  let y = 0, tip = 0, bank = 0; const N = 2; i = Math.min(i, OFF);
  for (let n = -N; n <= N; n++) {
    const t = Math.min(OFF, i + 0.035 * n), p = WAY.at(b, t), s = Math.sin(p.yaw), c = Math.cos(p.yaw), at = (x: number, z: number) => WAY.under(b, p.x + x * c + z * s, p.z - x * s + z * c);
    const hl = at(-HALF, HIND), hr = at(HALF, HIND), lip = Math.max(hl, hr) - 1.2, fl = Math.max(lip, at(-HALF, -FORE)), fr = Math.max(lip, at(HALF, -FORE)), f = (fl + fr) / 2, h = (hl + hr) / 2;
    y += h + ((f - h) * HIND) / (FORE + HIND); tip += Math.atan2(f - h, FORE + HIND); bank += Math.atan2(fr + hr - fl - hl, 4 * HALF);
  }
  const k = 1 / (2 * N + 1); return { y: y * k, tip: tip * k, bank: 0.75 * bank * k };
}
/** Một chân phải duỗi thêm (dương) hay co lại bao nhiêu mét để móng đặt đúng mặt đá ở điểm thế giới (x, y, z); thò ra ngoài mép vực thì để dài như thường. */
export const stretch = (b: At, x: number, y: number, z: number) => { const g = y - WAY.under(b, x, z); return Math.max(-0.9, Math.min(0.9, g)) * (1 - span(g, 1.1, 1.9)); };
/** Nhịp chân theo giờ phim: chạy trên vách, khựng lúc bay, lấy lại hai bước nhảy trước khi húc. */
export const gaitAt = (i: number) => { const g = i < LAND ? 0.8 - Math.max(0, OFF - i) * STRIDE : 0.74 - Math.max(0, RAM - i) * 1.9; return g - Math.floor(g); };
export const galloping = (i: number) => (i < OFF ? 1 : i > LAND + 0.33 && i < RAM ? 0.8 : 0);

/** Một khớp theo giờ: các mốc [giờ, trị], nối bằng đường cong trơn không vọt quá mốc. */
export type Track = readonly (readonly [number, number])[];
const slope = (k: Track, i: number) => { if (i === 0 || i === k.length - 1) return 0; const a = (k[i][1] - k[i - 1][1]) / (k[i][0] - k[i - 1][0]), b = (k[i + 1][1] - k[i][1]) / (k[i + 1][0] - k[i][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
export function key(t: number, k: Track) {
  const n = k.length - 1; if (t <= k[0][0]) return k[0][1]; if (t >= k[n][0]) return k[n][1];
  let i = 1; while (k[i][0] < t) i++;
  const T = k[i][0] - k[i - 1][0], u = (t - k[i - 1][0]) / T, q = u * u, c = q * u;
  return (2 * c - 3 * q + 1) * k[i - 1][1] + (c - 2 * q + u) * T * slope(k, i - 1) + (3 * q - 2 * c) * k[i][1] + (c - q) * T * slope(k, i);
}

/** Đường vào: đầu, thân, chân theo giờ phim. `tip`: cả con chúi (âm) hay ngóc; `fore`, `hind`: chân trước, chân sau vươn tới (dương) hay duỗi ra sau. */
export const COME = {
  head: [[-0.1, 0.2], [0.18, 0.32], [0.5, -0.24], [1.15, -0.16], [1.5, 0.08], [LAND + 0.02, 0.05], [1.74, 0.55], [2.05, 0.4], [2.36, 0.62], [2.44, 0.5], [2.58, -0.72], [2.8, -0.5], [3.1, 0.25], [3.5, 0.5], [3.85, 0.42], [4.3, -0.2], [4.58, 0]],
  pitch: [[0.05, 0], [0.18, -0.1], [0.34, 0.12], [1.2, 0.04], [LAND, 0], [1.72, -0.12], [2.05, 0.02], [2.34, -0.1], [2.56, 0.24], [2.85, 0.06], [3.2, -0.08], [3.6, -0.06], [4.25, 0.07], [4.58, 0]],
  crouch: [[-0.05, 0.1], [0.16, 0.34], [0.33, -0.12], [1.4, -0.06], [LAND, 0.1], [1.7, 0.8], [1.98, 0.26], [2.3, 0.34], [2.5, -0.05], [2.85, 0.2], [3.3, 0.5], [3.8, 0.42], [4.3, -0.06], [4.58, 0]],
  surge: [[0.05, 0], [0.2, 0.3], [0.36, -0.3], [1.3, -0.1], [LAND, 0], [1.75, -0.3], [2.3, 0.35], [2.44, -0.5], [2.8, 0], [3.15, 0.45], [3.6, 0.25], [4.4, 0]],
  tip: [[OFF, 0], [0.48, 0.14], [0.78, 0.02], [1.2, -0.24], [LAND, -0.3], [1.73, 0]],
  bank: [[OFF, 0], [0.9, 0.17], [1.45, 0.02], [LAND, 0]],
  fly: [[OFF, 0], [OFF + 0.08, 1], [LAND - 0.03, 1], [LAND + 0.02, 0]],
  fore: [[0.22, 0], [0.55, 0.86], [0.95, 0.78], [1.3, 0.35], [1.5, 0.24], [LAND, 0.3], [1.78, 0.42], [1.95, 0.1], [2.42, 0], [2.62, 0.1], [2.85, 0.4], [3.3, 0.36], [3.8, 0.1], [4.3, 0]],
  hind: [[0.2, 0], [0.32, -0.8], [0.62, -1.02], [1, -0.72], [1.35, 0.1], [LAND, 0.3], [1.8, 0.2], [1.95, 0], [2.42, 0], [2.52, -0.35], [2.85, 0.2], [3.3, 0.22], [3.8, 0]],
  glow: [[-3, 0.8], [0.3, 1], [1.5, 1.2], [3, 0.8], [3.5, 0.5], [4.2, 1], [4.6, 0]],
  vent: [[0.2, 1.1], [0.9, 2.2], [1.6, 1.4], [2.6, 1.8], [3.5, 0.6], [3.72, 2.4], [4.1, 1.4], [4.55, 0]],
} satisfies Record<string, Track>;
/** "This mine will be your grave!" theo phần câu: cào đất hai nhát, chồm lên cắm nanh xẻ mộ, hất tung phiến đá rồi dậm hai móng. */
export const SAY = {
  head: [[0, 0], [0.07, 0.3], [0.13, 0.34], [0.2, 0.22], [0.3, 0.4], [0.37, 0.1], [0.455, -0.5], [STAB, 0.7], [0.56, 0.76], [0.66, 0.68], [HEAVE, 0.64], [0.762, -0.78], [0.825, -0.6], [STAMP, 0.3], [0.91, 0.52], [1, 0.4]],
  pitch: [[0, 0], [0.13, -0.05], [0.34, -0.05], [0.455, 0.26], [STAB, -0.2], [0.66, -0.16], [HEAVE, -0.14], [0.77, 0.44], [0.825, 0.48], [STAMP, -0.13], [0.93, -0.05], [1, -0.05]],
  crouch: [[0, 0], [0.11, 0.24], [0.34, 0.28], [0.455, -0.36], [STAB, 0.62], [0.68, 0.55], [0.77, -0.58], [0.825, -0.66], [STAMP, 0.55], [0.94, 0.34], [1, 0.3]],
  kneel: [[0.455, 0], [STAB, 0.62], [0.67, 0.55], [0.74, 0]],
  surge: [[0, 0], [0.12, 0.2], [0.34, 0.34], [0.455, 0.7], [STAB, -0.45], [0.64, -1.15], [HEAVE, -0.8], [0.78, 0.45], [0.83, 0.35], [STAMP, -0.3], [1, -0.05]],
  turn: [[0.02, 0], [0.13, -0.16], [0.22, -0.1], [0.34, -0.15], [0.42, 0], [0.515, 0], [0.555, 0.15], [0.605, -0.15], [0.655, 0.1], [HEAVE, 0]],
  roll: [[0.04, 0], [0.12, -0.07], [0.2, 0.03], [0.26, -0.07], [0.34, 0.03], [0.42, 0], [0.52, 0], [0.555, 0.05], [0.605, -0.05], [0.66, 0]],
  rear: [[0.38, 0], [0.45, 0.42], [STAB, 0], [0.72, 0], [0.775, 0.94], [0.83, 1], [STAMP, 0]],
  paw: [[0.07, 0], [0.13, 1.5], [0.15, 1.5], [0.2, -1.1], [0.225, -0.9], [0.272, 1.5], [0.29, 1.5], [0.345, -1.2], [0.37, -0.9], [0.42, 0]],
  hoof: [[0.07, 0], [0.115, 0.75], [0.142, 0.6], [0.155, 0], [0.205, 0], [0.245, 0.75], [0.278, 0.6], [0.293, 0], [0.355, 0], [0.385, 0.3], [0.42, 0]],
  vent: [[0, 0], [0.05, 2], [0.13, 0.5], [0.455, 1.2], [0.6, 2.2], [0.76, 2.6], [0.87, 2.8], [1, 1.3]],
} satisfies Record<string, Track>;

const UP = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), q = new THREE.Quaternion(), arm = new THREE.Vector3();
/** Toa đi bao xa (phải, về phía đội), cao bao nhiêu, đã lật bao nhiêu. */
const FAR = [9.2, 4.4, 2.9] as const;
/** Đặt toa quặng theo giờ phim: nằm yên trên ray (rung theo nền), bị hất lộn nhào, nảy một cái rồi nằm nghiêng. `b`: chỗ đứng cuối của boss. */
export function cartAt(o: THREE.Object3D, b: { x: number; y: number; z: number }, i: number) {
  if (i < RAM) { const k = Math.max(0, i + 3.4) / 5.8, j = 0.012 * k * k; o.position.set(b.x, b.y + j * Math.abs(Math.sin(i * 47)), b.z); o.rotation.set(j * Math.sin(i * 53), 0, j * Math.sin(i * 41)); return; }
  const T = CRASH - RAM, f = i - RAM, u = Math.min(1, f / T), g = Math.max(0, Math.min(1, (f - T) / 0.42)), len = Math.hypot(FAR[0], FAR[1]), dx = FAR[0] / len, dz = FAR[1] / len;
  const go = u * len + FAR[2] * (1 - (1 - g) ** 1.6), h = u < 1 ? 1 + 9.6 * u * (1 - u) : 1 + 2.1 * g * (1 - g), turn = Math.PI * (1.5 * u + 1 * (1 - (1 - g) ** 1.4));
  axis.set(dz, 0, -dx); q.setFromAxisAngle(UP, -Math.atan2(dz, dx) * u); o.quaternion.setFromAxisAngle(axis, turn).multiply(q); arm.set(0, -1, 0).applyQuaternion(o.quaternion);
  o.position.set(b.x + dx * go + arm.x, b.y + h + arm.y, b.z + dz * go + arm.z);
}
