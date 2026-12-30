import type { HitGroup } from './damage';

/**
 * Người quỳ đặt / gỡ bom: nhịp quỳ xuống, đứng dậy và vùng trúng đạn theo dáng quỳ. Luật (character.ts, game.ts) và hình
 * (tpBomb.ts, viewmodel.ts) dùng chung nên bắn vào chỗ nào thấy người là trúng chỗ đó (người dùng 2026-12-30).
 */
/** Giây: quỳ xuống lúc gỡ, đứng dậy khi xong hoặc bị ngắt, bật dậy khi vừa thôi đã bắn. `plant`: đặt bom thì quỳ xong ở phần này của thao tác. */
export const KNEEL_TIME = { down: 0.45, up: 0.35, snap: 0.12, plant: 0.2 } as const;
/** Quỳ cách quả bom `near`–`far` m thì tay làm việc vừa tầm; gần quá thì lùi tối đa `back`, xa hơn thì nhích tới tối đa `max` (phủ hết tầm được gỡ). */
export const KNEEL_REACH = { near: 0.35, far: 0.45, back: 0.45, max: 1.5 } as const;

/** Chỗ hình quỳ so với chân nhân vật (thế giới, m) và hướng mặt (rad) khi quỳ hẳn. */
export interface KneelSpot { x: number; y: number; z: number; yaw: number }

/** Một khối trúng đạn của người quỳ, hệ người: `ahead` ra trước, `side` sang phải, nửa bề ngang `hw`, đáy và nóc so với đất (m). `from`: hộp lúc đứng mà nó biến ra. */
export interface KneelZone { group: HitGroup; from: number; ahead: number; side: number; hw: number; y: [number, number] }
/**
 * Đo trên 16 mẫu nhân vật × đặt / gỡ bằng kìm / gỡ bằng bộ (2026-12-30): đầu cao 0,58–0,86 m chìa ra trước 0,40–0,61 m; ngực 0,50–0,76 m;
 * hông 0,32–0,63 m sau chân 0,17 m; chân trái chống bên trái, gối phải và ống chân phải nằm trên đất. Thứ tự: đầu trước như {@link HIT_ZONES}.
 */
export const KNEEL_ZONES: readonly KneelZone[] = [
  { group: 'head', from: 0, ahead: 0.5, side: 0, hw: 0.14, y: [0.58, 0.9] },
  { group: 'chest', from: 1, ahead: 0.19, side: 0, hw: 0.21, y: [0.46, 0.77] },
  { group: 'stomach', from: 2, ahead: -0.13, side: 0, hw: 0.2, y: [0.3, 0.66] },
  { group: 'legs', from: 3, ahead: 0.08, side: -0.28, hw: 0.16, y: [0, 0.58] },
  { group: 'legs', from: 3, ahead: -0.13, side: 0.17, hw: 0.2, y: [0, 0.46] },
];
/** Độ cao đỉnh đầu lúc quỳ hẳn (m): bot nhìn và ngắm người đang quỳ theo mốc này. */
export const KNEEL_TOP = KNEEL_ZONES[0].y[1];

/** Mức quỳ của hình (êm hai đầu) theo mức quỳ đều `k`. */
export const kneelEase = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);

/** Mức quỳ (0 đứng … 1 quỳ hẳn) sau `dt` giây. `acted`: vừa thôi đã bắn (xem {@link WorkBreak}). */
export function kneelStep(k: number, action: { kind: 'plant' | 'defuse'; start: number; end: number } | null, acted: boolean, time: number, dt: number): number {
  if (!action) return Math.max(0, k - dt / (acted ? KNEEL_TIME.snap : KNEEL_TIME.up));
  const t = time - action.start, want = action.kind === 'plant' ? t / Math.max(1e-3, action.end - action.start) / KNEEL_TIME.plant : t / KNEEL_TIME.down;
  return Math.min(Math.max(0, Math.min(1, want)), k + dt * 6);
}

/**
 * Thôi đặt / gỡ bom giữa chừng rồi đánh ngay. Luật cho bắn liền khi vừa thả phím, nên hình phải cầm súng lên liền: không để đạn bay ra
 * lúc tay còn cầm kìm hay người còn quỳ. Dùng chung cho góc nhìn thứ nhất (viewmodel.ts), người thứ ba (tpBomb.ts) và vùng trúng đạn.
 */
export class WorkBreak {
  private at = -Infinity; private end = -Infinity;
  /** Lần vừa rồi bị bỏ dở (chưa làm xong đã thôi). */
  stopped = false;
  /** Gọi mỗi khung hình với giờ trận. true: đã bắn, chém, rút chốt, ngắm hoặc nạp đạn kể từ lúc thôi. */
  step(c: { action: { end: number } | null; lastShotTime: number; pinPulled: boolean; scope: number; isReloading(time: number): boolean }, time: number): boolean {
    if (c.action) { this.at = time; this.end = c.action.end; this.stopped = false; return false; }
    if (time < this.at) this.at = this.end = -Infinity;   // sang trận khác: đồng hồ chạy lại từ đầu
    if (this.at === -Infinity) return false;
    this.stopped = this.end - this.at > 0.05;
    return c.lastShotTime >= this.at || c.pinPulled || c.scope > 0 || c.isReloading(time);
  }
}
