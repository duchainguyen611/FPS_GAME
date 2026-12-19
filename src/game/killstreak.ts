/**
 * Tiếng xướng chuỗi hạ gục cho Tử chiến (người dùng 2026-12-19, tham khảo kiểu server CS 1.6).
 * Câu xướng do giọng dẫn trận đọc + tiếng nhấn tổng hợp; không dùng file âm thanh của game khác.
 */
export const STREAK = {
  /** Hạ liên tiếp trong khoảng này (giây) thì tính là hạ nhiều (Double, Multi…). */
  multiWindow: 4,
  /** Số mạng trong một loạt → câu xướng. */
  multi: { 2: 'Double kill!', 3: 'Multi kill!', 4: 'Ultra kill!', 5: 'Monster kill!' } as Record<number, string>,
  /** Số mạng hạ liên tiếp chưa chết → câu xướng. */
  spree: { 3: 'Killing spree!', 5: 'Rampage!', 7: 'Dominating!', 9: 'Unstoppable!', 11: 'Godlike!', 15: 'Wicked sick!' } as Record<number, string>,
  firstBlood: 'First blood!',
  headshot: 'Headshot!',
  knife: 'Humiliation!',
};

/** Câu xướng → file giọng (public/assets/audio/announcer/<tên>.wav, tự tạo bằng giọng máy + hiệu ứng). */
export const STREAK_VOICE: Record<string, string> = {
  'Double kill!': 'double_kill', 'Multi kill!': 'multi_kill', 'Ultra kill!': 'ultra_kill', 'Monster kill!': 'monster_kill',
  'Killing spree!': 'killing_spree', 'Rampage!': 'rampage', 'Dominating!': 'dominating', 'Unstoppable!': 'unstoppable',
  'Godlike!': 'godlike', 'Wicked sick!': 'wicked_sick', 'First blood!': 'first_blood', 'Headshot!': 'headshot', 'Humiliation!': 'humiliation',
};

export interface StreakState { lastKillAt: number; multi: number }
export const newStreak = (): StreakState => ({ lastKillAt: -Infinity, multi: 0 });

export interface KillInfo {
  /** Thời gian game (giây). */
  time: number;
  /** Số mạng hạ từ lần hồi sinh gần nhất, đã tính lượt này. */
  streak: number;
  head: boolean;
  knife: boolean;
  /** Lượt hạ đầu tiên của cả trận. */
  firstOfMatch: boolean;
}

/** Câu xướng cho một lượt hạ (một câu, ưu tiên cái hiếm hơn) và cấp tiếng nhấn 1–5. Không có gì thì null. */
export function streakCall(s: StreakState, k: KillInfo): { text: string; level: number } | null {
  s.multi = k.time - s.lastKillAt <= STREAK.multiWindow ? s.multi + 1 : 1;
  s.lastKillAt = k.time;
  const multi = s.multi >= 2 ? STREAK.multi[Math.min(5, s.multi)] : undefined;
  if (multi) return { text: multi, level: Math.min(5, s.multi) };
  const spree = STREAK.spree[k.streak];
  if (spree) return { text: spree, level: Math.min(5, 1 + Object.keys(STREAK.spree).indexOf(String(k.streak))) };
  if (k.firstOfMatch) return { text: STREAK.firstBlood, level: 2 };
  if (k.knife) return { text: STREAK.knife, level: 2 };
  if (k.head) return { text: STREAK.headshot, level: 1 };
  return null;
}
