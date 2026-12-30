/** Kinh tế giữa các vòng + quy tắc mua đồ (logic thuần, kiểm thử được). */
import type { RoundReason } from './match';
import { isFunGun } from './gunRigs';
import { GRENADE_LIMIT, GRENADE_MAX, isGun, priceOf, WEAPONS, type GrenadeId, type WeaponId } from './weapons';

export const ECON = {
  start: 800,
  /** Giây chờ trước khi bot tự mua giúp người chơi đã nhờ (để đồng đội là người có lúc bấm trước). */
  giftDelay: 1.5,
  max: 16000,           // trần tiền mỗi người (thắng liên tiếp cũng không vượt)
  winElimination: 3250,  // hạ hết địch hoặc hết giờ
  winObjective: 3500,    // bom nổ hoặc gỡ bom
  lossBase: 1400,
  lossStep: 500,
  lossMax: 3400,
  plantTeamBonus: 800,   // phe Tấn công thua nhưng đã đặt được bom
  plantPersonal: 300,
  defusePersonal: 300,
};

/** Tiền thua theo số vòng thua liên tiếp (1 = vòng thua đầu tiên). */
export function lossBonus(streak: number): number {
  return Math.min(ECON.lossMax, ECON.lossBase + ECON.lossStep * Math.max(0, streak - 1));
}

/** Tiền cả đội nhận cuối vòng. */
export function roundIncome(won: boolean, reason: RoundReason, lossStreak: number, side: 'attack' | 'defend', bombPlanted: boolean): number {
  if (won) return reason === 'bomb' || reason === 'defuse' ? ECON.winObjective : ECON.winElimination;
  let m = lossBonus(lossStreak);
  if (side === 'attack' && bombPlanted) m += ECON.plantTeamBonus;
  return m;
}

export const addMoney = (money: number, amount: number) => Math.max(0, Math.min(ECON.max, money + amount));

// ─────────────────────────── Mua đồ ───────────────────────────

export type BuyId = WeaponId | 'vest' | 'vestHelmet' | 'kit';
export type BuyGroup = 'pistol' | 'smg' | 'heavy' | 'rifle' | 'sniper' | 'gear' | 'grenade';

export interface BuyItem { id: BuyId; name: string; group: BuyGroup; side: 'both' | 'attack' | 'defend' }

const gun = (id: WeaponId, group: BuyGroup, side: BuyItem['side']): BuyItem => ({ id, name: WEAPONS[id].name, group, side });

/**
 * Danh sách món bán cho từng phe. Thứ tự trong mỗi nhóm là thứ tự hiển thị.
 */
export const BUY_ITEMS: BuyItem[] = [
  gun('glock18', 'pistol', 'attack'),
  gun('usp_s', 'pistol', 'defend'),
  gun('dual_berettas', 'pistol', 'both'),
  gun('p250', 'pistol', 'both'),
  gun('tec9', 'pistol', 'attack'),
  gun('five_seven', 'pistol', 'defend'),
  gun('deagle', 'pistol', 'both'),
  gun('sawedoff', 'heavy', 'attack'),
  gun('nova', 'heavy', 'defend'),
  gun('xm1014', 'heavy', 'both'),
  gun('mp5sd', 'smg', 'both'),
  gun('mp7', 'smg', 'defend'),
  gun('p90', 'smg', 'both'),
  gun('mac10', 'smg', 'attack'),
  gun('galil', 'rifle', 'attack'),
  gun('famas', 'rifle', 'defend'),
  gun('ak47', 'rifle', 'attack'),
  gun('m4a4', 'rifle', 'defend'),
  gun('m4a1s', 'rifle', 'defend'),
  gun('ssg08', 'sniper', 'both'),
  gun('sg553', 'rifle', 'attack'),
  gun('awp', 'sniper', 'both'),
  { id: 'vest', name: 'Giáp thân', group: 'gear', side: 'both' },
  { id: 'vestHelmet', name: 'Giáp + mũ', group: 'gear', side: 'both' },
  { id: 'kit', name: 'Bộ gỡ lõi', group: 'gear', side: 'defend' },
  { id: 'luuChop', name: 'Lựu chớp', group: 'grenade', side: 'both' },
  { id: 'luuKhoi', name: 'Lựu khói', group: 'grenade', side: 'both' },
  { id: 'luuNo', name: 'Lựu nổ', group: 'grenade', side: 'both' },
  { id: 'luuChay', name: 'Lựu cháy', group: 'grenade', side: 'both' },
  { id: 'luuMoi', name: 'Lựu mồi', group: 'grenade', side: 'both' },
];

/** Những gì người mua đang có — đủ để kiểm tra quy tắc mua. */
export interface Buyer {
  money: number;
  side: 'attack' | 'defend';
  /** Đang ở chế độ giải trí: mua được cả súng chỉ có ở đó. */
  fun?: boolean;
  armor: number;
  helmet: boolean;
  kit: boolean;
  grenades: GrenadeId[];
  primaryId: WeaponId | null;
  secondaryId: WeaponId | null;
}
export interface BuyCheck { ok: boolean; cost: number; reason?: string }

/** Giá thực phải trả (giáp + mũ khi đã có giáp đủ chỉ tính tiền mũ). */
export function costOf(id: BuyId, b: Pick<Buyer, 'side' | 'armor' | 'helmet'>): number {
  if (id === 'vest') return 650;
  if (id === 'vestHelmet') return b.armor >= 100 && !b.helmet ? 350 : 1000;
  if (id === 'kit') return 400;
  return priceOf(id, b.side);
}

/** Mã món có thật, dùng cho lệnh mua gửi qua mạng: món của menu Đặt bom hoặc bất kỳ khẩu súng nào (bán hay không do checkBuy xét theo chế độ). */
export const isBuyId = (id: unknown): id is BuyId => typeof id === 'string' && (BUY_ITEMS.some((i) => i.id === id) || (Object.hasOwn(WEAPONS, id) && isGun(WEAPONS[id as WeaponId])));

export function checkBuy(id: BuyId, b: Buyer): BuyCheck {
  // Chế độ giải trí bán mọi súng cho cả hai phe (người dùng 2026-12-29: Tử chiến không cần chọn phe)
  const item = BUY_ITEMS.find((i) => i.id === id) ?? (b.fun && isWeaponBuy(id) && isGun(WEAPONS[id]) && !WEAPONS[id].forge ? gun(id, 'gear', 'both') : undefined);
  if (isWeaponBuy(id) && WEAPONS[id].forge) return { ok: false, cost: 0, reason: 'Chỉ rèn được trong Vượt ải' };
  if (!item) return { ok: false, cost: 0, reason: isWeaponBuy(id) && isFunGun(id) ? 'Chỉ có ở chế độ giải trí' : 'Không bán' };
  const cost = costOf(id, b);
  if (!b.fun && item.side !== 'both' && item.side !== b.side) return { ok: false, cost, reason: 'Không dành cho phe này' };
  if (id === 'vest' && b.armor >= 100) return { ok: false, cost, reason: 'Đã có giáp' };
  if (id === 'vestHelmet' && b.armor >= 100 && b.helmet) return { ok: false, cost, reason: 'Đã có giáp và mũ' };
  if (id === 'kit' && b.kit) return { ok: false, cost, reason: 'Đã có bộ gỡ lõi' };
  if (item.group === 'grenade') {
    const g = id as GrenadeId;
    if (b.grenades.filter((x) => x === g).length >= GRENADE_LIMIT[g]) return { ok: false, cost, reason: 'Đã đủ loại lựu này' };
    if (b.grenades.length >= GRENADE_MAX) return { ok: false, cost, reason: 'Đã mang tối đa 4 lựu' };
  }
  if (isWeaponBuy(id) && WEAPONS[id].slot === 'primary' && b.primaryId === id) return { ok: false, cost, reason: 'Đang cầm súng này' };
  if (isWeaponBuy(id) && WEAPONS[id].slot === 'secondary' && b.secondaryId === id) return { ok: false, cost, reason: 'Đang cầm súng này' };
  if (b.money < cost) return { ok: false, cost, reason: 'Không đủ tiền' };
  return { ok: true, cost };
}

export const isWeaponBuy = (id: BuyId): id is WeaponId => id in WEAPONS;
