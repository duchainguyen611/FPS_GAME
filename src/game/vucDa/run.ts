import ZOD from './data/zodiac.json';
import RW from './data/rewards.json';
import AN from './data/an.json';
import type { SealTier } from './an';
import type { Tier } from './config';
import { ROUTE } from '../../world/kheVong/layout';
import { BOSS_IDS, type BossKind } from './zodiac';

/**
 * Lượt vượt 12 tầng (KheVong_23.md mục 1–4): thứ tự boss, chỉ số theo tầng và vòng đời lượt. Ấn được chọn lúc mở màn và sau mỗi ải nằm ở an.ts.
 * Phần thuần, không phụ thuộc Game / Three.
 */
export const FLOORS = BOSS_IDS.length;
/** Bộ sinh số có trạng thái đọc được, để lưu lượt giữa chừng rồi chạy tiếp đúng dãy. */
export class Rng {
  constructor(public s: number) { this.s = s >>> 0; }
  next = (): number => { let a = (this.s = (this.s + 0x6d2b79f5) >>> 0); a = Math.imul(a ^ (a >>> 15), 1 | a); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(list: readonly T[], rand: () => number): T[] { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** active: đang chơi; suspended: bản đã lưu ở thang dây trực thăng, chơi tiếp được; failed: cả đội gục; cleared: hạ đủ 12 boss. Hai trạng thái sau xoá bản lưu và khoá vĩnh viễn. */
export type RunStatus = 'active' | 'suspended' | 'failed' | 'cleared';
export interface Run {
  id: string; seed: number; status: RunStatus; revision: number;
  /** 12 boss theo tầng, đúng thứ tự các sân trên tuyến. */ order: BossKind[];
  /** Số tầng đã qua (chỉ số cộng thêm theo số này; ấn chọn lúc mở màn không tính). */ seals: number;
  /** Mốc ấn của 12 lần chọn: ô 0 là lúc mở màn, ô `f` là sau ải `f` (1…11). */ tiers: SealTier[];
}
/** Lịch 11 mốc cũ, sau ải 1…11: chỉ còn dùng cho lượt lưu từ trước khi có `tiers`. */
export const OLD_TIERS = AN.schedule as SealTier[];
/** Lượt lưu từ trước 2027-01-01 chưa có lần chọn lúc mở màn: chèn ô 0 (đã qua, không dùng tới) để các ải sau giữ đúng mốc cũ. */
export const fullTiers = (tiers: readonly SealTier[] = OLD_TIERS): SealTier[] => (tiers.length < FLOORS ? ['bac', ...tiers] : [...tiers]);
/** Mốc của 12 lần chọn (người dùng 2027-01-01): lần đầu ngay lúc mở màn theo mức chơi (Dễ bạc, Thường vàng, Khó kim cương), các lần sau xáo ngẫu nhiên; cả lượt 5 bạc, 4 vàng, 3 kim cương. */
export function tierPlan(seed: number, tier: Tier): SealTier[] {
  const first = AN.first[tier] as SealTier, rest = (Object.entries(AN.count) as [SealTier, number][]).flatMap(([t, n]) => Array<SealTier>(n).fill(t));
  rest.splice(rest.indexOf(first), 1);
  return [first, ...shuffle(rest, new Rng(seed ^ 0x5ea1b0c5).next)];
}
/** Tạo lượt mới: boss theo đúng tuyến sân; `seed` quyết định các ấn được mời và thứ tự mốc, `tier` quyết định mốc của lần chọn đầu. */
export function newRun(seed: number, tier: Tier = 'thuong'): Run {
  const order = [...BOSS_IDS].sort((a, b) => ROUTE.indexOf(YARDS[a].waves) - ROUTE.indexOf(YARDS[b].waves));
  return { id: `${seed.toString(36)}-tuyen`, seed, status: 'active', revision: 1, order, seals: 0, tiers: tierPlan(seed, tier) };
}

/** Sân đánh hiệp và sân đánh boss của từng con (mã sân trong layout.ts). Mười hai ải, mỗi ải một sân. */
export const YARDS: Record<BossKind, { waves: number; boss: number }> = {
  than: { waves: 1, boss: 1 }, thiet_giac: { waves: 2, boss: 2 }, ti_snake: { waves: 3, boss: 3 }, hac_long_dia_tam: { waves: 5, boss: 5 },
  ty_rat: { waves: 6, boss: 6 }, suu: { waves: 7, boss: 7 }, dan: { waves: 8, boss: 8 }, mao: { waves: 9, boss: 9 }, ngo: { waves: 10, boss: 10 }, mui: { waves: 11, boss: 11 }, tuat: { waves: 12, boss: 12 }, dau: { waves: 13, boss: 13 },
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
/** Băng đang lắp to hơn bao nhiêu lần (người dùng 2026-12-28: tăng đạn là tăng cả băng đang bắn). */
export const sealMag = (seals: number) => 1 + (RW.perSeal.magPct / 100) * seals;
export const sealReserve = (seals: number) => 1 + (RW.perSeal.reservePct / 100) * seals;
