import { RETREAT } from '../config';

/** Một bên tham chiến khi tính lực lượng cục bộ. */
export interface ForceUnit {
  x: number;
  z: number;
  /** Máu 0..100 (địch chưa rõ máu: 100). */
  hp: number;
  armor: boolean;
  /** Loại súng (rifle, sniper, smg, pistol…). Địch chưa rõ: 'rifle'. */
  weapon: string;
  /** Độ tin cậy của tin về đơn vị này (đồng đội: 1). */
  conf?: number;
}

/** Sức mạnh = (máu/100) × (giáp ? 1,15 : 1) × hệ số súng (§7.1). */
export function strength(u: ForceUnit): number {
  return (u.hp / 100) * (u.armor ? RETREAT.armorFactor : 1) * (RETREAT.weaponFactor[u.weapon] ?? 1);
}

/** Độ gần: 1 trong khoảng 35% bán kính (đủ gần để giao tranh ngay), rồi giảm dần tới 0,2 ở rìa. */
function proximity(d: number, radius: number) {
  if (d >= radius) return 0;
  const full = radius * 0.35;
  return d <= full ? 1 : Math.max(0.2, 1 - (d - full) / (radius - full));
}

/**
 * Tỉ lệ lực lượng cục bộ R = ally / max(enemy, 0,01) quanh `self` (§7.1).
 * `allies` không gồm bản thân. Trả về Infinity nếu không có địch nào.
 */
export function localForceRatio(self: ForceUnit, allies: ForceUnit[], enemies: ForceUnit[]): number {
  let ally = strength(self);
  for (const a of allies) {
    const p = proximity(Math.hypot(a.x - self.x, a.z - self.z), RETREAT.allyRadius);
    if (p > 0) ally += strength(a) * p;
  }
  let enemy = 0;
  for (const e of enemies) {
    const p = proximity(Math.hypot(e.x - self.x, e.z - self.z), RETREAT.enemyRadius);
    if (p > 0) enemy += strength(e) * (e.conf ?? 1) * p;
  }
  if (enemy <= 0) return Infinity;
  return ally / Math.max(enemy, 0.01);
}

/** Ngưỡng rút lui theo tính cách: người liều lĩnh chịu được thế yếu hơn. */
export function retreatThreshold(aggression: number): number {
  return RETREAT.ratio * (1.25 - aggression * 0.5);
}

export interface FallbackInput {
  /** Số đồng đội còn sống (không tính bản thân). */
  matesAlive: number;
  /** Tỉ lệ lực lượng cục bộ (localForceRatio). */
  R: number;
  aggression: number;
  /** Hệ số ngưỡng (lối chơi thận trọng > 1, liều < 1, người mang bom…). */
  bias?: number;
  /** Máu thấp đang đấu súng với địch chưa bị thương. */
  lowHp?: boolean;
  /** Đang đấu súng ở cự ly rất gần (< 8 m): quay lưng chạy là chết, phải bắn. */
  engagedClose?: boolean;
  /** Người mang bom đi lẻ bị bắn tầm xa. */
  exposedCarrier?: boolean;
}

/**
 * Nên rút hay đánh (§7.1):
 * - Còn đồng đội sống: địch đông / mình yếu trước mặt thì lùi về phía đồng đội để đánh cùng nhau
 *   (trừ khi đang đấu súng sát mặt).
 * - Chỉ còn mình (clutch): lùi chẳng có ai đỡ, chỉ phí thời gian → không rút, ra bắn
 *   (bên Công phải vào đặt bom, bên Thủ phải giữ / gỡ bom).
 * Trả về lý do rút, hoặc null nếu đánh tiếp.
 */
export function fallbackReason(i: FallbackInput): 'carrier' | 'lowHp' | 'odds' | null {
  if (i.matesAlive <= 0) return null;
  if (i.exposedCarrier) return 'carrier';
  if (i.engagedClose) return null;
  if (i.lowHp) return 'lowHp';
  return i.R < retreatThreshold(i.aggression) * (i.bias ?? 1) ? 'odds' : null;
}

export interface WinInput {
  side: 'attack' | 'defend';
  my: number;
  enemy: number;
  /** Giây còn lại của vòng. */
  timeLeft: number;
  planted: boolean;
  /** Giây còn lại trước khi bom nổ (khi đã đặt). */
  bombTimeLeft: number;
  /** Phòng thủ: thời gian cần để chạy tới bom và gỡ (giây). */
  defuseNeed?: number;
}

/**
 * Ước lượng xác suất thắng vòng (đơn giản, giải thích được): theo luật bình phương Lanchester
 * về quân số, nhân hệ số thời gian (phe Tấn công cần thời gian đặt bom; phe Phòng thủ cần kịp gỡ).
 */
export function estimateWinProb(w: WinInput): number {
  if (w.my <= 0) return 0;
  if (w.enemy <= 0) return 1;
  const a = w.my * w.my, b = w.enemy * w.enemy;
  let p = a / (a + b);
  if (w.side === 'attack' && !w.planted) {
    // Cần đủ thời gian đi vào khu và đặt bom
    p *= Math.min(1, Math.max(0, (w.timeLeft - 4) / 25));
  } else if (w.side === 'defend' && w.planted) {
    const need = w.defuseNeed ?? 12;
    if (w.bombTimeLeft < need) p = 0;
    else p *= Math.min(1, (w.bombTimeLeft - need) / 10 + 0.3);
  }
  return Math.min(1, Math.max(0, p));
}
