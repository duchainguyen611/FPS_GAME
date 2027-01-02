/** Luật đếm mạng cho thẻ và huy hiệu hạ gục ở các chế độ bắn người (thuần dữ liệu, test được). */

/** Số mạng trong một vòng Đặt bom thì được ACE: một mình hạ hết đội địch. */
const ACE_KILLS = 5;
/** Từ chừng này mạng trở lên thì thẻ và huy hiệu viền vàng. */
const GOLD_KILLS = 10;
const TITLE = ['', 'HẠ GỤC', 'HẠ ĐÔI', 'HẠ BA', 'HẠ BỐN', 'HẠ NĂM'];

/** Bậc màu 1–6: bạc, xanh, vàng, cam, đỏ, rồi viền vàng nền đỏ. */
export const killTier = (n: number) => (n >= GOLD_KILLS ? 6 : Math.max(1, Math.min(5, n)));
/** Dòng chữ dưới huy hiệu. ACE thay cho tên bậc. */
export const killTitle = (n: number, ace = false) => (ace ? 'ACE' : TITLE[n] ?? `CHUỖI ${n} MẠNG`);
/** Chỉ Đặt bom có ACE; Vua súng, Tử chiến, Đấu đội cứ đếm tiếp (người dùng 2026-12-30). */
export const isAce = (bombMode: boolean, roundKills: number) => bombMode && roundKills === ACE_KILLS;

/** Phần của nhân vật mà bộ đếm cần đọc. */
export interface LifeStats { id: number; kills: number; deaths: number; alive: boolean; roundKills: number }

/**
 * Đặt lõi dùng số mạng trong vòng đã đồng bộ từ máy chủ. Các chế độ hồi sinh
 * đếm từ lần chết gần nhất, kể cả khi đổi người đang xem.
 */
export class LifeKills {
  private seen = new Map<number, { deaths: number; base: number }>();

  /** Trận mới. */
  reset() { this.seen.clear(); }

  of(c: LifeStats, bombMode = false): number {
    if (bombMode) return c.alive ? c.roundKills : 0;
    let r = this.seen.get(c.id);
    if (!r || !c.alive || c.deaths !== r.deaths || c.kills < r.base) this.seen.set(c.id, r = { deaths: c.deaths, base: c.kills });
    return c.alive ? Math.max(c.roundKills, c.kills - r.base) : 0;
  }
}
