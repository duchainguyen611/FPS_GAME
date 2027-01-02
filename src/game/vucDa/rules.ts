import { MOBS, RULES, squad, type MobKind } from './config';
import { shuffle } from './run';
import { ROLES, type BossKind, type Role } from './zodiac';

/** Phần luật thuần của Vượt ải (không phụ thuộc Game / Three): số ngẫu nhiên theo seed, đợt quái, điểm (KheVong_23.md mục 2, 3). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Số con theo vai và trần cùng sống của hiệp 1…5, và của ba pha boss. */
export interface Squad { count: Record<Role, number>; cap: number }
const S = (n1: number, n2: number, v1: number, v2: number, e: number, cap: number): Squad => ({ count: { N1: n1, N2: n2, V1: v1, V2: v2, E: e }, cap });
export const WAVES: readonly Squad[] = [S(6, 5, 2, 0, 0, 7), S(5, 5, 3, 2, 0, 8), S(6, 5, 3, 2, 1, 8), S(6, 6, 3, 4, 0, 9), S(7, 6, 4, 3, 0, 10)];
export const PHASE_ADDS: readonly Squad[] = [S(4, 3, 2, 0, 0, 8), S(3, 3, 2, 1, 1, 8), S(4, 3, 1, 1, 0, 8)];
/** Đợt ra thêm trong trận boss mỗi khi sân đã vãn quái, tới khi boss đổi hình thái hoặc gục. */
export const PHASE_MORE: Squad = S(3, 2, 1, 0, 0, 8);
/** Đợt quái ở tầng `floor`: cứ `every` tầng thêm một con (xoay vòng N1, N2, V1) và nới trần cùng sống; Hộ vệ vẫn một con. `extra`: thêm theo độ khó, trần nới nửa số đó. */
export function squadAt(w: Squad, floor: number, every: number = RULES.foe.more, room: number = RULES.foe.cap, extra = 0): Squad {
  const more = Math.floor((floor - 1) / every) + extra, part = (i: number) => Math.floor((more + 2 - i) / 3), c = w.count;
  return { count: { ...c, N1: c.N1 + part(0), N2: c.N2 + part(1), V1: c.V1 + part(2) }, cap: w.cap + Math.floor((floor - 1) / room) + Math.ceil(extra / 2) };
}
export const squadSize = (w: Squad) => ROLES.reduce((n, r) => n + w.count[r], 0);
/** Xáo đợt theo seed rồi chia nhóm tối đa 3 con; Hộ vệ không nằm trong đây (ra theo luật riêng). */
export function planGroups(boss: BossKind, w: Squad, rand: () => number): MobKind[][] {
  const all = shuffle(ROLES.filter((r) => r !== 'E').flatMap((r) => Array<MobKind>(w.count[r]).fill(squad(boss, r))), rand), out: MobKind[][] = [];
  while (all.length) out.push(all.splice(0, RULES.spawn.group));
  return out;
}
export const isElite = (k: MobKind) => MOBS[k].size === 'elite';

export interface Score { damage: number; rescues: number; objectives: number; stages: number }
export const noScore = (): Score => ({ damage: 0, rescues: 0, objectives: 0, stages: 0 });
export const points = (s: Score) => Math.floor(s.damage / RULES.score.perDamage) + s.rescues * RULES.score.rescue + s.objectives * RULES.score.objective + s.stages * RULES.score.stage;
/** MVP: sát thương, cứu hộ và mục tiêu riêng (không tính điểm qua tầng vì ai cũng có). */
export const mvpPoints = (s: Score) => points({ ...s, stages: 0 });

/** Lựu đạn: 360 ở tâm, giảm dần tới mép 4 m. */
export const nadeDamage = (d: number) => (d >= RULES.nade.radius ? 0 : RULES.nade.damage * (1 - d / RULES.nade.radius) ** 0.8);
