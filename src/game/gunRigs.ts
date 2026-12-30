/**
 * Súng chỉ có ở chế độ giải trí (bộ 17 khẩu kiểu Đột Kích, 2026-12-29): mỗi khẩu có thân súng riêng
 * (`weapons/<id>.glb` người thứ ba, `fp/guns/<id>.glb` góc nhìn thứ nhất — tools/weapon-rebuild/new_gun.py) và MƯỢN tay +
 * hoạt ảnh góc nhìn thứ nhất của một khẩu có sẵn cùng kiểu cầm. Thân được lắp vào node `Weapon_*` của khẩu cho mượn lúc nạp
 * (assets.ts), nên không phải có thêm hai file tay cho mỗi khẩu.
 */
import type { GunId } from './weapons';

export const GUN_RIGS = {
  barrett: 'scar20', m200: 'awp', kar98k: 'ssg08', vsk94: 'scar20',
  scar_l: 'm4a4', scar_h: 'm4a4', xm8: 'm4a4', ktr08: 'ak47', ar70: 'm4a4',
  kriss: 'ump45', kriss_mk5: 'ump45', kriss_dual: 'dual_berettas', thompson: 'ump45',
  gatling: 'm249', m240b: 'm249', m240_tesla: 'm249', rpk: 'ak47',
  forge_crossbow: 'm4a4', forge_cannon: 'ak47', forge_flame: 'm249', forge_drum: 'ak47', forge_ray: 'm4a4',
} as const satisfies Partial<Record<GunId, GunId>>;

export type FunGunId = keyof typeof GUN_RIGS;
/**
 * Người thứ ba (đo bằng scripts/gun-tp-look.mjs), m dọc nòng, + là ra trước; hai tay đi theo nhờ IK của tpHands.ts:
 * - fwd: dời súng trên tay nhân vật cho cuối báng nằm trong vai — báng Kar98k, M240B dài hơn thân người nên thò ra sau lưng;
 * - left: dời chỗ tay trái đỡ ốp — M240B đưa ra trước thì tay với không tới; SCAR Heavy tránh tay nắm đứng dưới ốp đâm vào lòng tay.
 */
export const TP_FIT: Partial<Record<string, { fwd?: number; left?: number }>> = {
  barrett: { fwd: 0.065 }, m200: { fwd: 0.07 }, kar98k: { fwd: 0.09 }, rpk: { fwd: 0.065, left: -0.035 }, ar70: { fwd: 0.03 }, vsk94: { fwd: 0.03 },
  m240b: { fwd: 0.115, left: -0.075 }, m240_tesla: { fwd: 0.115, left: -0.075 }, scar_h: { left: -0.075 }, thompson: { fwd: 0.045 },
  forge_flame: { fwd: 0.075, left: -0.045 },   // súng lò rèn: báng Họng Lửa dài
} satisfies Partial<Record<FunGunId, { fwd?: number; left?: number }>>;
/** Khẩu cho mượn tay của `id`; khẩu thường trả về chính nó. */
export const rigOf = (id: string): string => (GUN_RIGS as Record<string, string>)[id] ?? id;
/** Súng chỉ có ở chế độ giải trí (không bán, không dùng trong Đặt bom). */
export const isFunGun = (id: string): id is FunGunId => id in GUN_RIGS;
