import { WEAPONS, type WeaponDef, type WeaponId } from '../game/weapons';

/** Một nhóm trong cửa hàng miễn phí (bấm số để mở nhóm, bấm số nữa để lấy súng). */
export interface ShopTab { name: string; has: (d: WeaponDef) => boolean }
const MACHINE = new Set<WeaponId>(['m249', 'negev']);
/** Các nhóm súng dùng chung cho cửa hàng Đại Dịch và Vực Đá (người dùng 2026-12-26: "shop có tất cả súng, lấy ở chỗ đại dịch"). */
export const GUN_TABS: ShopTab[] = [
  { name: 'Súng trường', has: (d) => d.kind === 'rifle' && !MACHINE.has(d.id) },
  { name: 'Tiểu liên', has: (d) => d.kind === 'smg' },
  { name: 'Súng săn', has: (d) => d.kind === 'shotgun' },
  { name: 'Súng ngắm', has: (d) => d.kind === 'sniper' },
  { name: 'Súng máy', has: (d) => MACHINE.has(d.id) },
  { name: 'Súng lục', has: (d) => d.kind === 'pistol' },
];
/** Món của từng nhóm, theo thứ tự phím. */
export const itemsOf = (tabs: readonly ShopTab[]): WeaponId[][] => tabs.map((t) => (Object.keys(WEAPONS) as WeaponId[]).filter((id) => t.has(WEAPONS[id])));
/** Thời gian tối thiểu giữa hai nấc lăn chuột (ms): bàn di chuột bắn nhiều sự kiện cho một lần vuốt. */
export const WHEEL_GAP = 70;
