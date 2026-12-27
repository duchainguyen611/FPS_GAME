import ZOD from './data/zodiac.json';
import RW from './data/rewards.json';
import { ROUTE } from '../../world/kheVong/layout';
import { BOSS_IDS, type BossKind } from './zodiac';

/**
 * Lượt vượt 12 tầng (KheVong_23.md mục 1–4): thứ tự boss, chỉ số theo tầng, ấn, bộ bài quà và vòng đời lượt.
 * Phần thuần, không phụ thuộc Game / Three.
 */
export const FLOORS = BOSS_IDS.length;
/** Bộ sinh số có trạng thái đọc được, để lưu lượt giữa chừng rồi chạy tiếp đúng dãy. */
export class Rng {
  constructor(public s: number) { this.s = s >>> 0; }
  next = (): number => { let a = (this.s = (this.s + 0x6d2b79f5) >>> 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(list: readonly T[], rand: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** active: đang chơi; suspended: đã lưu, chờ tiếp tục; failed: cả đội gục; cleared: hạ đủ 12 boss. Hai trạng thái sau khoá vĩnh viễn. */
export type RunStatus = 'active' | 'suspended' | 'failed' | 'cleared';
export interface Run {
  id: string; seed: number; status: RunStatus; revision: number;
  /** 12 boss theo tầng, đúng thứ tự các sân trên tuyến. */ order: BossKind[];
  weapons: string[]; support: string[];
  /** Ấn đã lấy = số tầng đã qua. */ seals: number;
}
/** Tạo lượt mới: boss theo đúng tuyến sân, bài vũ khí và bài hậu cần xáo riêng theo `seed`. */
export function newRun(seed: number): Run {
  const order = [...BOSS_IDS].sort((a, b) => ROUTE.indexOf(YARDS[a].waves) - ROUTE.indexOf(YARDS[b].waves));
  return { id: `${seed.toString(36)}-tuyen`, seed, status: 'active', revision: 1, order, weapons: shuffle(RW.weapons.map((w) => w.id), new Rng(seed ^ 0x1b873593).next), support: shuffle(RW.support.map((w) => w.id), new Rng(seed ^ 0x52dce729).next), seals: 0 };
}

/** Sân đánh hiệp và sân đánh boss của từng con (mã sân trong layout.ts). Dậu: ba hiệp đẩy toa trên đường ray treo, rồi lên Sân Mặt Trời. */
export const YARDS: Record<BossKind, { waves: number; boss: number }> = {
  than: { waves: 1, boss: 1 }, thiet_giac: { waves: 2, boss: 2 }, ti_snake: { waves: 3, boss: 3 }, hac_long_dia_tam: { waves: 5, boss: 5 },
  ty_rat: { waves: 6, boss: 6 }, suu: { waves: 7, boss: 7 }, dan: { waves: 8, boss: 8 }, mao: { waves: 9, boss: 9 }, ngo: { waves: 10, boss: 10 }, mui: { waves: 11, boss: 11 }, tuat: { waves: 12, boss: 12 }, dau: { waves: 4, boss: 13 },
};
export const half = (v: number) => Math.floor(v + 0.5);
/** Số hiệp thường của tầng 1…12: 3 / 4 / 5. */
export const wavesAt = (floor: number) => ZOD.levels[floor - 1].waves;
/** Máu boss ở tầng (đã nhân độ khó). */
export const bossHpAt = (floor: number, hpTier: number) => { const n = floor - 1; return half(46000 * (1 + 0.095 * n + 0.004 * n * n) * hpTier); };
/** Hệ số sát thương địch và máu quái theo tầng. */
export const damageAt = (floor: number) => 1 + 0.028 * (floor - 1);
export const mobHpAt = (floor: number) => 1 + 0.04 * (floor - 1);
/** Chỉ số người theo số ấn. */
export const sealHp = (seals: number) => RW.baseHP + RW.perSeal.maxHP * seals;
export const sealGun = (seals: number) => 1 + (RW.perSeal.weaponPct / 100) * seals;
export const sealReserve = (seals: number) => 1 + (RW.perSeal.reservePct / 100) * seals;

/** Bốn món mời sau khi qua tầng `floor` (1…11): khắc chế boss kế, vũ khí, hậu cần, chiến lợi phẩm của boss vừa hạ. */
export function offers(run: Run, floor: number): string[] {
  if (floor < 1 || floor >= FLOORS) return [];
  return [RW.counters[run.order[floor]].id, run.weapons[floor - 1], run.support[floor - 1], RW.relics[run.order[floor - 1]].id];
}
