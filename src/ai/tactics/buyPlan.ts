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
  /** Vòng thứ 2 của hiệp và đội vừa thắng / thua vòng súng lục (null = không phải vòng 2). */
  afterPistol?: 'won' | 'lost' | null;
  /** Tiền trung bình ước của đội địch (đoán từ trang bị thấy ở bảng Tab và bậc tiền thua). */
  enemyAvg?: number;
  /** Vòng trước đội thua nhưng đã đặt được bom (có thêm tiền). */
  plantedLastLoss?: boolean;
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

/** Lý do chọn kiểu mua (ghi nhật ký, bot báo đội). */
export type BuyReason = 'full' | 'lastChance' | 'antiEco' | 'pistolLoss' | 'enemyBroke' | 'maxLoss' | 'planted' | 'forceOk' | 'forceTrap' | 'tooPoor';

/**
 * Đội mua gì vòng này — theo Setup Cong Thu.md mục 7 (người dùng 2026-12-20, thay quyết định "không eco" ngày 2026-12-09):
 * - Đủ full buy → full (cả đội cùng mua).
 * - Phải tiêu hết dù ít tiền (7c): vòng cuối hiệp / trận / đối thủ ở match point, vòng 2 thắng súng lục (anti-eco),
 *   địch đang yếu tiền, bậc tiền thua đã tối đa, vòng trước thua nhưng đã đặt bom → force.
 * - Không nên force (7d): vòng 2 thua súng lục → eco; còn lại chỉ force khi
 *   tiền − tiền force + tiền thua ≥ tiền full buy vòng sau ("bẫy force"), không thì eco cả đội.
 */
export function buyPlan(inp: BuyPlanInput): BuyPlan & { reason: BuyReason } {
  const { members, fullCost, lossStreak } = inp;
  const avg = members.reduce((s, m) => s + m.money, 0) / Math.max(1, members.length);
  const fullNow = teamCanFull(members, fullCost);
  const income = lossBonus(Math.min(ECO.maxLossStep, lossStreak + 1));
  const fullNext = teamCanFull(members.map((m) => ({ ...m, money: Math.max(0, m.money - ECO.ecoSpend) })), fullCost, income);
  const tier = avg >= fullCost ? 'rich' : avg >= ECO.forceMin ? 'mid' : 'poor';
  const key = `${fullNext ? 'next' : 'far'}|${tier}`;
  const out = (mode: BuyMode, reason: BuyReason) => ({ mode, fullNow, fullNext, contested: false, key, reason });
  if (fullNow) return out('full', 'full');
  if (inp.lastChance) return out('force', 'lastChance');
  if (inp.afterPistol === 'won') return out('force', 'antiEco');
  if (inp.afterPistol === 'lost') return out('eco', 'pistolLoss');
  if (inp.enemyAvg !== undefined && inp.enemyAvg < ECO.enemyBroke && avg >= ECO.forceMin) return out('force', 'enemyBroke');
  if (lossStreak >= ECO.maxLossStep - 1) return out('force', 'maxLoss');   // thua vòng này vẫn nhận mức tối đa
  if (inp.plantedLastLoss && avg >= ECO.forceMin) return out('force', 'planted');
  if (avg < ECO.forceMin) return out('eco', 'tooPoor');
  // Bẫy force: force thua thì vòng sau vẫn phải đủ full buy
  return avg - ECO.forceSpend + income >= fullCost ? out('force', 'forceOk') : out('eco', 'forceTrap');
}
