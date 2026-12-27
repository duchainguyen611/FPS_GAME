/** Tính sát thương theo vùng trúng, khoảng cách và giáp (theo kiểu CS:GO). */
export type HitGroup = 'head' | 'chest' | 'stomach' | 'legs';

export const HIT_MULT: Record<HitGroup, number> = { head: 4, chest: 1, stomach: 1.25, legs: 0.75 };

/**
 * Dao: chém thường (chuột trái) và đâm (chuột phải), trước mặt / sau lưng. Sau lưng là chết ngay dù đủ máu, đủ giáp, trúng chân
 * (người dùng 2026-12-25). `backCos`: hai người cùng nhìn lệch nhau chưa tới 60° thì tính là sau lưng. Đại Dịch tính sát thương dao riêng.
 */
export const MELEE = { stab: 65, stabRange: 1.5, back: 300, backCos: 0.5 };
/** Đạn xiên qua người: một viên trúng tối đa chừng này đối thủ đứng cùng hàng, người sau chịu sát thương như người trước (người dùng 2026-12-25). */
export const BODY_PIERCE = { maxVictims: 2 };
/** Viên đạn tới nạn nhân bằng cách nào: thẳng (false), xuyên vật (true), xiên qua người đứng trước ('body'). */
export type Pierce = boolean | 'body';

export const RANGE_UNIT = 12.7; // 500 unit CS ≈ 12,7 m

export interface DamageInput {
  base: number;
  armorPen: number;
  rangeMod: number;
  distance: number;
  group: HitGroup;
  armor: number;
  helmet: boolean;
}

export interface DamageResult { health: number; armor: number }

export function computeDamage(i: DamageInput): DamageResult {
  let dmg = i.base * Math.pow(i.rangeMod, i.distance / RANGE_UNIT) * HIT_MULT[i.group];
  const protectedHit = i.armor > 0 && (i.group === 'head' ? i.helmet : i.group !== 'legs');
  if (!protectedHit) return { health: Math.floor(dmg), armor: 0 };
  let health = dmg * i.armorPen;
  let armor = (dmg - health) * 0.5;
  if (armor > i.armor) {
    // Hết giáp: phần thiếu dồn sang máu
    health = dmg - i.armor * 2;
    armor = i.armor;
  }
  dmg = health;
  return { health: Math.floor(dmg), armor: Math.floor(armor) };
}
