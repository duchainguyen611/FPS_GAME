import { BOMB_BLAST, RULES } from '../../game/match';
import { MEMORY } from '../config';

/**
 * Chạy khỏi bom sắp nổ (logic thuần, kiểm thử được).
 * Sát thương nổ: damage · exp(−d² / 2σ²). Bán kính an toàn = nơi sát thương còn ≤ `BOMB_ESCAPE.maxDamage`.
 */
export const BOMB_ESCAPE = {
  /** Sát thương bom chấp nhận được ở điểm an toàn (trước giáp). */
  maxDamage: 15,
};

/** Sát thương bom (trước giáp) ở khoảng cách d mét. */
export const bombDamageAt = (d: number) => BOMB_BLAST.damage * Math.exp(-(d * d) / (2 * BOMB_BLAST.sigma * BOMB_BLAST.sigma));

/** Khoảng cách (m) từ bom mà sát thương còn ≤ maxDamage. */
export const bombSafeRadius = (maxDamage = BOMB_ESCAPE.maxDamage) =>
  BOMB_BLAST.sigma * Math.sqrt(2 * Math.log(BOMB_BLAST.damage / maxDamage));

export interface EscapeInput {
  side: 'attack' | 'defend';
  bombTimeLeft: number;
  /** Mét phải chạy (theo đường đi) tới chỗ an toàn; 0 nếu đã an toàn. */
  runDist: number;
  /** Có người đang gỡ bom mà sẽ gỡ xong trước khi nổ. */
  defuseWillFinish: boolean;
  /** Bên Thủ còn người (đang sống) kịp chạy tới gỡ xong trước khi nổ. */
  defuseStillPossible: boolean;
}

/**
 * Có nên bỏ hết để chạy khỏi bom không — chỉ khi bên Thủ không còn cách nào gỡ kịp:
 * - Bên Thủ còn người kịp gỡ (hoặc đang gỡ sẽ xong): bom có thể không nổ → cả hai bên ở lại đấu súng
 *   (Thủ gỡ / yểm trợ, Công cản gỡ).
 * - Hết ai kịp gỡ: bom chắc chắn nổ → ai đang trong bán kính nổ chạy ra xa (Thủ giữ mạng, Công khỏi chết oan).
 */
export function shouldEscape(i: EscapeInput): boolean {
  if (i.runDist <= 0 || i.defuseWillFinish) return false;
  return !i.defuseStillPossible;
}

/** Thời gian cần để một người tới bom và gỡ xong (giây). */
export const defuseNeed = (distToBomb: number, kit: boolean) =>
  (kit ? RULES.defuseKitTime : RULES.defuseTime) + distToBomb / MEMORY.runSpeed + 0.5;
