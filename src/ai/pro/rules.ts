import { PRO } from './config';

/**
 * Phần tính toán thuần của não pro (không đụng thế giới game, test được): cẩm nang Phần D2, F2, N3.
 * Mọi đầu vào là thông tin hợp lệ (C-FAIR-01): số người sống và bom ai cũng thấy trên HUD, tiền / súng địch chỉ
 * theo những gì đội đã thấy.
 */

export interface GuideWinInput {
  side: 'attack' | 'defend';
  my: number;
  enemy: number;
  /** Giây còn lại của vòng. */
  timeLeft: number;
  planted: boolean;
  /** Giây còn lại trước khi bom nổ. */
  bombTimeLeft: number;
  /** Phòng thủ: giây cần để tới bom và gỡ (có kit nhanh hơn). */
  defuseNeed: number;
  /** Phòng thủ có ai mang kit không (Công không biết: false = chưa thấy kit). */
  defKit: boolean;
  /** Giá súng chính trung bình phe mình / phe địch (địch: theo súng đã thấy). */
  myGun: number;
  enemyGun: number;
  /** Lựu còn trong tay phe mình − số lựu địch đã ném ít hơn kỳ vọng (dương: mình nhiều utility hơn). */
  utilEdge: number;
  /** Số địch đang biết vị trí (tin còn mới) − số người mình đang bị địch thấy. */
  infoEdge: number;
}

/**
 * D2: xác suất thắng vòng ước lượng nhanh. Bắt đầu 50 %, cộng trừ theo bảng D2, rồi áp luật thời gian B1
 * (Công không đủ giờ vào đặt bom, Thủ không kịp gỡ → 0).
 */
export function guideWinProb(i: GuideWinInput): number {
  if (i.my <= 0) return 0;
  if (i.enemy <= 0) return 1;
  const k = PRO.winProb;
  let p = k.base + (i.my - i.enemy) * k.perMan;
  const gunGap = i.myGun - i.enemyGun;
  if (gunGap >= k.econGap) p += k.econBonus;
  else if (gunGap <= -k.econGap) p -= k.econBonus;
  // Bom: lợi cho Công, càng gần nổ càng lợi
  if (i.planted) {
    const frac = 1 - Math.min(1, Math.max(0, i.bombTimeLeft / 40));
    const b = k.plantedMin + (k.plantedMax - k.plantedMin) * frac;
    p += i.side === 'attack' ? b : -b;
    if (!i.defKit && i.bombTimeLeft < k.noKitTime) p += i.side === 'attack' ? k.noKitBonus : -k.noKitBonus;
  }
  p += Math.max(-k.utilMax, Math.min(k.utilMax, i.utilEdge * k.perUtil));
  if (i.infoEdge > 0) p += k.infoBonus;
  else if (i.infoEdge < 0) p -= k.infoBonus;
  // B1: thời gian là điều kiện thắng
  if (i.side === 'attack' && !i.planted && i.timeLeft < k.attackNeedTime) p = Math.min(p, 0.02);
  if (i.side === 'defend' && i.planted && i.bombTimeLeft < i.defuseNeed) p = Math.min(p, 0.02);
  return Math.min(1, Math.max(0, p));
}

export type SaveVerdict = 'save' | 'play';

/**
 * F2: save khi CẢ HAI đúng — P(thắng) < 20 % và súng đáng giữ. Không bao giờ save khi P ≥ 30 % hoặc vòng quyết định
 * (L6 / F-SAVE-02). Khoảng giữa: giữ nguyên quyết định cũ (không lật qua lật lại).
 */
export function saveVerdict(p: number, valuableGun: boolean, keyRound: boolean, current: SaveVerdict): SaveVerdict {
  if (keyRound || p >= PRO.save.never) return 'play';
  if (p < PRO.save.below && valuableGun) return 'save';
  return current;
}

/**
 * N3: trừ điểm lối chơi vừa dùng. `history`: lối đã chơi ở các vòng trước cùng phe (mới nhất cuối mảng).
 * Dùng 2 vòng liền → trừ nặng (N-ANTI-01: không làm một việc quá 2 vòng liền); chỉ vòng trước → trừ nhẹ.
 */
export function antiReadPenalty(play: string, history: readonly string[]): number {
  const n = history.length;
  if (n >= 2 && history[n - 1] === play && history[n - 2] === play) return -PRO.antiRead.repeatPenalty;
  if (n >= 1 && history[n - 1] === play) return -PRO.antiRead.lastPenalty;
  return 0;
}

/** Điểm D1 bổ sung của não pro (cộng vào điểm của não cũ). */
export interface ProDuelInput {
  /** Số người sống mình − địch. */
  advantage: number;
  hp: number;
  matesAlive: number;
  /** Không đánh thì mất khu / bom / hết giờ. */
  mustFight: boolean;
  /** P(thắng) của đội theo D2. */
  winProb: number;
}

export function proDuelBonus(i: ProDuelInput): number {
  const d = PRO.duel;
  let s = 0;
  if (!i.mustFight && i.advantage >= d.aheadBy) s += d.aheadPenalty;          // L-ADV-01
  if (i.hp < d.lowHp && i.matesAlive > 0) s += d.lowHpPenalty;               // F-SURV-04
  if (i.winProb < d.desperateBelow && i.advantage < 0) s += d.desperateBonus; // Q-WIN-05
  return s;
}
