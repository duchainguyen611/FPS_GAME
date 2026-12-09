import { lossBonus } from '../../game/economy';
import { ECO } from '../config';

/** Một người trong đội khi tính tiền: tiền đang có, còn giữ súng tốt không, giáp còn đủ không. */
export interface BuyMember { money: number; hasGood: boolean; armorOk: boolean }

export interface BuyPlanInput {
  members: BuyMember[];
  /** Giá một bộ đầy đủ: súng trường + giáp + lựu. */
  fullCost: number;
  /** Chuỗi thua hiện tại của đội (để tính tiền thưởng thua vòng này). */
  lossStreak: number;
  /** Tiền không mang sang vòng sau (vòng cuối hiệp, vòng quyết định trận): dồn hết vào vòng này. */
  lastChance: boolean;
}

export type BuyMode = 'full' | 'force' | 'eco';

export interface BuyPlan {
  /** Luật chọn gì. */
  mode: BuyMode;
  /** Đủ full buy ngay vòng này. */
  fullNow: boolean;
  /** Eco vòng này (và thua) thì vòng sau đủ full buy. */
  fullNext: boolean;
  /** Ca lưỡng lự giữa force và eco: để bộ học quyết (xem Learner.chooseBuy). */
  contested: boolean;
  /** Khoá tình huống cho bộ học. */
  key: string;
}

/**
 * Đội đủ full buy không: ít nhất ECO.minReady người có (hoặc mua / được drop) súng tốt + giáp,
 * tiền dư của người giàu bù được chỗ thiếu của người nghèo (mỗi người giàu drop được một khẩu).
 */
export function teamCanFull(members: BuyMember[], fullCost: number, extra = 0): boolean {
  const need = (m: BuyMember) => (m.hasGood ? (m.armorOk ? 0 : 650) : fullCost);
  const money = members.map((m) => m.money + extra);
  let ready = 0;
  const surplus: number[] = [];
  const short: number[] = [];
  members.forEach((m, i) => {
    const d = money[i] - need(m);
    if (d >= 0) { ready++; surplus.push(d); } else short.push(-d);
  });
  // Người giàu nhất drop cho người thiếu ít nhất trước
  surplus.sort((a, b) => b - a);
  short.sort((a, b) => a - b);
  for (const s of surplus) {
    const k = short.findIndex((x) => x <= s);
    if (k < 0) break;
    short.splice(k, 1);
    ready++;
  }
  return ready >= Math.min(ECO.minReady, members.length);
}

/**
 * Đội mua gì vòng này (người dùng 2026-12-09: bot KHÔNG eco nữa — đội vừa thắng mà vẫn eco trông rất vô lý):
 * - Đủ full buy → full.
 * - Không đủ → force: mua được gì mua nấy (súng rẻ / SMG / súng lục + giáp), không bao giờ ngồi giữ tiền.
 * fullNext / key vẫn tính để ghi nhật ký; không còn ca lưỡng lự cho bộ học.
 */
export function buyPlan(inp: BuyPlanInput): BuyPlan {
  const { members, fullCost, lossStreak } = inp;
  const avg = members.reduce((s, m) => s + m.money, 0) / Math.max(1, members.length);
  const fullNow = teamCanFull(members, fullCost);
  const income = lossBonus(Math.min(5, lossStreak + 1));
  const fullNext = teamCanFull(members.map((m) => ({ ...m, money: Math.max(0, m.money - ECO.ecoSpend) })), fullCost, income);
  const tier = avg >= fullCost ? 'rich' : avg >= ECO.forceMin ? 'mid' : 'poor';
  const key = `${fullNext ? 'next' : 'far'}|${tier}`;
  return { mode: fullNow ? 'full' : 'force', fullNow, fullNext, contested: false, key };
}
