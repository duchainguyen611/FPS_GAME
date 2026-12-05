/** Kinh tế giữa các vòng + quy tắc mua đồ (logic thuần, kiểm thử được). */
import type { RoundReason } from './match';
import { GRENADE_LIMIT, GRENADE_MAX, priceOf, WEAPONS, type GrenadeId, type WeaponId } from './weapons';

export const ECON = {
  start: 800,
  max: 16000,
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

export const BUY_ITEMS: BuyItem[] = [
  gun('ongVoVe', 'pistol', 'attack'),
  gun('sonCa', 'pistol', 'defend'),
  gun('chichChoe', 'pistol', 'both'),
  gun('boCap', 'pistol', 'attack'),
  gun('chuonChuon', 'pistol', 'defend'),
  gun('tacKe', 'pistol', 'both'),
  gun('hoMang', 'pistol', 'both'),
  gun('ongBap', 'smg', 'attack'),
  gun('canhCam', 'smg', 'defend'),
  gun('chimSe', 'smg', 'both'),
  gun('chuotChui', 'smg', 'both'),
  gun('cuMeo', 'smg', 'both'),
  gun('baoDom', 'smg', 'both'),
  gun('buaTa', 'heavy', 'both'),
  gun('riuChien', 'heavy', 'attack'),
  gun('tamSet', 'heavy', 'defend'),
  gun('baoTo', 'heavy', 'both'),
  gun('teGiac', 'heavy', 'both'),
  gun('voiRung', 'heavy', 'both'),
  gun('boTot', 'heavy', 'both'),
  gun('soiXam', 'rifle', 'attack'),
  gun('caoLua', 'rifle', 'defend'),
  gun('daiBang', 'rifle', 'attack'),
  gun('kimUng', 'rifle', 'defend'),
  gun('chimCat', 'rifle', 'attack'),
  gun('haiAu', 'rifle', 'defend'),
  gun('enBac', 'sniper', 'both'),
  gun('dieuHau', 'sniper', 'both'),
  gun('quaDen', 'sniper', 'attack'),
  gun('kenKen', 'sniper', 'defend'),
  { id: 'vest', name: 'Giáp thân', group: 'gear', side: 'both' },
  { id: 'vestHelmet', name: 'Giáp + mũ', group: 'gear', side: 'both' },
  { id: 'kit', name: 'Bộ gỡ bom', group: 'gear', side: 'defend' },
  { id: 'luuNo', name: 'Lựu nổ', group: 'grenade', side: 'both' },
  { id: 'luuKhoi', name: 'Lựu khói', group: 'grenade', side: 'both' },
  { id: 'luuChop', name: 'Lựu chớp', group: 'grenade', side: 'both' },
  { id: 'luuChay', name: 'Lựu cháy', group: 'grenade', side: 'both' },
];

/** Những gì người mua đang có — đủ để kiểm tra quy tắc mua. */
export interface Buyer {
  money: number;
  side: 'attack' | 'defend';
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

export function checkBuy(id: BuyId, b: Buyer): BuyCheck {
  const item = BUY_ITEMS.find((i) => i.id === id);
  if (!item) return { ok: false, cost: 0, reason: 'Không bán' };
  const cost = costOf(id, b);
  if (item.side !== 'both' && item.side !== b.side) return { ok: false, cost, reason: 'Không dành cho phe này' };
  if (id === 'vest' && b.armor >= 100) return { ok: false, cost, reason: 'Đã có giáp' };
  if (id === 'vestHelmet' && b.armor >= 100 && b.helmet) return { ok: false, cost, reason: 'Đã có giáp và mũ' };
  if (id === 'kit' && b.kit) return { ok: false, cost, reason: 'Đã có bộ gỡ bom' };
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
