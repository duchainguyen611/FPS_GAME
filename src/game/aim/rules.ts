/** Khởi động: phần tính thuần (chọn chỗ hiện bia, đếm trúng trượt, chấm loạt đạn, chỗ chấm dẫn). Không đụng tới cảnh hay giao diện. */
import { AIM, type AimConfig } from './config';
import { bestOf, recordKey } from './store';

export interface Spot { x: number; y: number; z: number }
const RAD = Math.PI / 180;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Góc (độ, 0..180) giữa hướng `yaw` (0 = nhìn về −Z) và hướng từ `from` tới `to`. */
export function offAngle(from: { x: number; z: number }, to: { x: number; z: number }, yaw: number): number {
  const d = Math.atan2(-(to.x - from.x), -(to.z - from.z)) - yaw;
  return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / RAD;
}

/**
 * Chọn chỗ hiện bia kế tiếp trong `spots`: đúng cự ly, đúng cung, không sát bia đang sống, không ngay chỗ vừa hạ, và `sees` (mắt
 * người chơi nhìn thấy cả người). Không còn chỗ nào thật vừa ý thì bỏ dần điều kiện cách chỗ cũ; hết hẳn thì trả null.
 */
export function pickSpot(spots: readonly Spot[], o: {
  eye: Spot; yaw: number; range: AimConfig['range']; arc: AimConfig['arc']; taken: readonly Spot[]; last: Spot | null; sees: (s: Spot) => boolean; rnd: () => number;
}): Spot | null {
  const [near, far] = AIM.ranges[o.range];
  const fit = spots.filter((s) => { const d = flat(o.eye, s); return d >= near && d <= far && offAngle(o.eye, s, o.yaw) <= AIM.arcs[o.arc] && o.taken.every((t) => flat(t, s) >= AIM.spacing); });
  // Bốc theo cự ly trước rồi mới tới chỗ: bốc thẳng theo diện tích thì bia xa luôn nhiều gấp mấy lần bia gần
  const order = fit.map((s) => ({ s, k: Math.abs(flat(o.eye, s) - (near + (far - near) * o.rnd())) + o.rnd() * 1.5 })).sort((a, b) => a.k - b.k).map((v) => v.s);
  for (const fresh of [AIM.freshSpacing, 0]) for (const s of order) if ((!o.last || flat(o.last, s) >= fresh) && o.sees(s)) return s;
  return null;
}

/** Đếm phát bắn. Một phát súng săn nhiều viên bi vẫn là một phát, trúng một lần. */
export class Tally {
  shots = 0; hits = 0; kills = 0; heads = 0;
  private counted = -1;
  shot() { this.shots++; }
  /** `no`: mã phát súng. */
  hit(no: number) { if (no !== this.counted) { this.counted = no; this.hits++; } }
  kill(head: boolean) { this.kills++; if (head) this.heads++; }
  /** Phần trăm phát trúng và phần trăm mạng hạ bằng phát vào đầu (0 khi chưa có gì để tính). */
  get accuracy() { return this.shots ? Math.min(100, (this.hits / this.shots) * 100) : 0; }
  get headRate() { return this.kills ? (this.heads / this.kills) * 100 : 0; }
}

/** Bán kính vòng tính trúng (m) theo khoảng cách tới bảng. */
export const ringAt = (meters: number) => AIM.spray.ring * meters / 10;
/** Chấm một loạt: `points` là độ lệch (m) của từng viên so với tâm bảng, `ring` là bán kính vòng tính trúng. */
export function scoreSpray(points: readonly { x: number; y: number }[], ring: number): { shots: number; mean: number; inside: number } {
  const n = points.length;
  if (!n) return { shots: 0, mean: 0, inside: 0 };
  let sum = 0, inside = 0;
  for (const p of points) { const d = Math.hypot(p.x, p.y); sum += d; if (d <= ring) inside++; }
  return { shots: n, mean: sum / n, inside: (inside / n) * 100 };
}

/**
 * Chấm dẫn: hướng (rad) mà tâm màn hình phải nhìn để viên kế tiếp vào đúng `yaw`, `pitch`. Viên đạn lệch đủ `ry`, `rp` độ còn máy quay
 * chỉ nảy một nửa, nên tâm màn hình nằm lệch nửa độ giật về phía ngược lại.
 */
export const guideAngles = (yaw: number, pitch: number, [ry, rp]: readonly [number, number]): [number, number] => [yaw + ry * 0.5 * RAD, pitch - rp * 0.5 * RAD];

const one = (v: number) => v.toFixed(v < 10 ? 2 : 1).replace('.', ',');
export const seconds = (v: number) => `${one(v)} giây`;
/** Bài này so kỷ lục theo số nhỏ hơn (thời gian) hay lớn hơn; `null`: không ghi kỷ lục. */
export const recordLow = (c: AimConfig): boolean | null => (c.drill === 'clear' ? (c.run === 'free' ? null : c.run === 'kills') : false);
/** Chữ của một thành tích. */
export function scoreText(c: AimConfig, v: number): string {
  if (c.drill === 'clear') return c.run === 'kills' ? seconds(v) : `${Math.round(v)} mạng`;
  if (c.drill === 'reflex') return `${Math.round(v)}/${AIM.reflex.count} lần trúng`;
  return `${Math.round(v)}% trong vòng`;
}
export function bestText(c: AimConfig): string {
  if (recordLow(c) === null) return 'Không tính kỷ lục';
  const v = bestOf(recordKey(c));
  return v === null ? 'Chưa có kỷ lục' : `Kỷ lục: ${scoreText(c, v)}`;
}
