import { BALANCE, MOB_KINDS, MOBS, RULES, roundHalfUp, TIERS, UP_MAX, UP_ORDER, type MobKind, type Tier, type UpKind } from './config';

/** Phần luật thuần (không phụ thuộc Game / Three): số ngẫu nhiên theo seed, chia đợt, nâng cấp, điểm. Mục 02–05, 10. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export interface WaveDef { id: string; cap: number; count: Record<MobKind, number> }
export const WAVES: WaveDef[] = BALANCE.waves.map((w) => ({ id: w.id, cap: w.aliveCap, count: w.baseCount as Record<MobKind, number> }));
export const wavesOf = (stage: number) => WAVES.filter((w) => w.id.startsWith(String(stage)));
export const waveSize = (w: WaveDef) => MOB_KINDS.reduce((n, k) => n + w.count[k], 0);
export const TOTAL_MOBS = WAVES.reduce((n, w) => n + waveSize(w), 0);

/** Xáo đợt theo seed, chia nhóm tối đa 4 con, mỗi nhóm tối đa một tinh anh. */
export function planWave(w: WaveDef, rand: () => number): MobKind[][] {
  const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const size = Math.min(BALANCE.spawn.groupSize, w.cap), all = MOB_KINDS.flatMap((k) => Array<MobKind>(w.count[k]).fill(k));
  const elite = shuffle(all.filter((k) => MOBS[k].elite)), rest = shuffle(all.filter((k) => !MOBS[k].elite));
  const groups = Array.from({ length: Math.max(elite.length, Math.ceil(all.length / size)) }, () => [] as MobKind[]);
  // Tinh anh không vào nhóm đầu: đội có lúc nhìn ra đợt gì đang tới
  const late = shuffle(groups.map((_, i) => i).filter((i) => i > 0 || groups.length <= elite.length));
  elite.forEach((k, i) => groups[late[i]].push(k));
  let g = 0;
  for (const k of rest) { while (groups[g].length >= size) g++; groups[g].push(k); }
  return groups.filter((x) => x.length);
}

export const enemyHp = (base: number, tier: Tier) => roundHalfUp(base * TIERS[tier].hp);
export const enemyDamage = (base: number, tier: Tier) => roundHalfUp(base * TIERS[tier].dmg);

export type Ups = Record<UpKind, number>;
export const noUps = (): Ups => ({ fire: 0, life: 0, supply: 0, rescue: 0 });
export const canUp = (u: Ups, k: UpKind) => u[k] < UP_MAX;
/** Lựa chọn thay khi người chơi không chọn. */
export const defaultUp = (u: Ups, order: UpKind[] = UP_ORDER): UpKind => order.find((k) => canUp(u, k)) ?? UP_ORDER.find((k) => canUp(u, k)) ?? 'life';
export const maxHp = (u: Ups) => RULES.hp + 20 * u.life;
export const gunMul = (u: Ups) => 1 + 0.1 * u.fire;
export const reserveMul = (u: Ups) => 1 + 0.25 * u.supply;
export const reviveTime = (u: Ups) => RULES.revive - 0.5 * u.rescue;
export const reviveHp = (u: Ups) => RULES.reviveHp + 10 * u.rescue;

export interface Score { damage: number; rescues: number; objectives: number; stages: number }
export const noScore = (): Score => ({ damage: 0, rescues: 0, objectives: 0, stages: 0 });
export const points = (s: Score) => Math.floor(s.damage / RULES.score.perDamage) + s.rescues * RULES.score.rescue + s.objectives * RULES.score.objective + s.stages * RULES.score.stage;
/** MVP: sát thương, cứu hộ và mục tiêu riêng (không tính điểm qua ải vì ai cũng có). */
export const mvpPoints = (s: Score) => points({ ...s, stages: 0 });

/** Lựu đạn: 360 ở tâm, giảm dần tới mép 4 m. */
export const nadeDamage = (d: number) => (d >= RULES.nade.radius ? 0 : RULES.nade.damage * (1 - d / RULES.nade.radius) ** 0.8);
