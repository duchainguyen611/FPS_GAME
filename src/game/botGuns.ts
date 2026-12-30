import { isFunGun } from './gunRigs';

/**
 * Chế độ giải trí: phần lượt bot chọn súng mới (17 khẩu Đột Kích) khi nhóm súng có súng mới; các lượt còn lại lấy súng cũ cho đa dạng.
 * Người dùng 2026-12-29: "cho các bot dùng súng mới ở các chế độ giải trí". Vượt ải chỉ bốc súng trường và súng máy
 * (`BOT_POOL` ở vucDa/config.ts).
 */
export const BOT_GUNS = { newShare: 0.75 };

/** Bot bốc một khẩu trong danh sách. Nhóm chỉ có một loại (toàn cũ hoặc toàn mới) thì bốc đều trong cả nhóm. */
export function pickBotGun<T extends string>(ids: readonly T[], rnd: () => number = Math.random): T {
  const fresh = ids.filter((id) => isFunGun(id)), old = ids.filter((id) => !isFunGun(id));
  const from = !fresh.length ? old : !old.length || rnd() < BOT_GUNS.newShare ? fresh : old;
  return from[Math.min(from.length - 1, Math.floor(rnd() * from.length))];
}
