import { isFunGun } from '../game/gunRigs';
import { WEAPONS, type WeaponDef, type WeaponId } from '../game/weapons';

/** Một nhóm trong cửa hàng miễn phí. */
export interface ShopTab { name: string; has: (d: WeaponDef) => boolean }
const MACHINE = new Set<WeaponId>(['m249', 'negev', 'gatling', 'm240b', 'm240_tesla', 'rpk']);
/** Các nhóm súng dùng chung cho cửa hàng Tử chiến, Đại Dịch và Vượt ải (người dùng 2026-12-26: "shop có tất cả súng, lấy ở chỗ đại dịch"). */
export const GUN_TABS: ShopTab[] = [
  { name: 'Súng trường', has: (d) => d.kind === 'rifle' && !MACHINE.has(d.id) },
  { name: 'Tiểu liên', has: (d) => d.kind === 'smg' },
  { name: 'Súng săn', has: (d) => d.kind === 'shotgun' },
  { name: 'Súng ngắm', has: (d) => d.kind === 'sniper' },
  { name: 'Súng máy', has: (d) => MACHINE.has(d.id) },
  { name: 'Súng lục', has: (d) => d.kind === 'pistol' },
];
/** Lớp CSS của hình súng trong bảng: súng sơn tông trầm được nâng sáng để thấy rõ trên nền tối. */
export const iconClass = (id: string) => (isFunGun(id) ? 'fun-ic' : '');
/** Món của từng nhóm; súng lò rèn của Vượt ải chỉ có từ ấn nên không nằm trong cửa hàng nào. */
export const itemsOf = (tabs: readonly ShopTab[]): WeaponId[][] => tabs.map((t) => (Object.keys(WEAPONS) as WeaponId[]).filter((id) => !WEAPONS[id].forge && t.has(WEAPONS[id])));
/** Các nhóm kèm món, đúng dạng bảng súng chung cần (gunShop.ts). */
export const listsOf = (tabs: readonly ShopTab[]) => itemsOf(tabs).map((items, i) => ({ name: tabs[i].name, items }));
