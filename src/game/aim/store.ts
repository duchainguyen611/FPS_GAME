/** Khởi động: nhớ lựa chọn và kỷ lục trên máy này (localStorage). */
import { WEAPONS, isGun } from '../weapons';
import { AIM_DRILLS, AIM_OPTIONS, DEFAULT_AIM, type AimConfig, type AimOption } from './config';

const KEY = 'diem-nong-aim', BEST = 'diem-nong-aim-best';
const read = (key: string): Record<string, unknown> => {
  try { const v = JSON.parse(globalThis.localStorage?.getItem(key) ?? '{}'); return v && typeof v === 'object' ? v : {}; } catch { return {}; }
};
const write = (key: string, v: unknown) => { try { globalThis.localStorage?.setItem(key, JSON.stringify(v)); } catch { /* chế độ riêng tư: không nhớ được */ } };

/** Bỏ giá trị lạ (bản lưu cũ, súng đã gỡ): thiếu gì lấy mặc định. */
export function cleanAim(raw: Record<string, unknown>): AimConfig {
  const out: Record<string, unknown> = { ...DEFAULT_AIM };
  if (typeof raw.drill === 'string' && raw.drill in AIM_DRILLS) out.drill = raw.drill;
  const gun = typeof raw.gun === 'string' ? WEAPONS[raw.gun as keyof typeof WEAPONS] : undefined;
  if (gun && isGun(gun) && !gun.forge) out.gun = gun.id;
  for (const k of Object.keys(AIM_OPTIONS) as AimOption[]) if (AIM_OPTIONS[k].values.some(([v]) => v === raw[k])) out[k] = raw[k];
  return out as unknown as AimConfig;
}
export const loadAim = (): AimConfig => cleanAim(read(KEY));
export const saveAim = (cfg: AimConfig) => write(KEY, cfg);

/** Kỷ lục nằm riêng theo bài và các lựa chọn làm bài khó dễ khác nhau (ghìm súng: theo cả khẩu súng). */
export function recordKey(c: AimConfig): string {
  if (c.drill === 'clear') return ['clear', c.run, c.move, c.range, c.arc, c.headOnly].join('.');
  if (c.drill === 'reflex') return ['reflex', c.speed, c.lane, c.headOnly].join('.');
  return ['spray', c.gun, c.wall].join('.');
}
export const bestOf = (key: string): number | null => { const v = read(BEST)[key]; return typeof v === 'number' && Number.isFinite(v) ? v : null; };
/** Ghi nếu tốt hơn; trả về true khi là kỷ lục mới. `low`: số nhỏ hơn là tốt hơn. */
export function keepBest(key: string, v: number, low: boolean): boolean {
  const old = bestOf(key);
  if (!Number.isFinite(v) || (old !== null && (low ? v >= old : v <= old))) return false;
  write(BEST, { ...read(BEST), [key]: v });
  return true;
}
