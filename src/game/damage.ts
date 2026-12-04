/** Tính sát thương theo vùng trúng, khoảng cách và giáp (theo kiểu CS:GO). */
export type HitGroup = 'head' | 'chest' | 'stomach' | 'legs';

export const HIT_MULT: Record<HitGroup, number> = { head: 4, chest: 1, stomach: 1.25, legs: 0.75 };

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
