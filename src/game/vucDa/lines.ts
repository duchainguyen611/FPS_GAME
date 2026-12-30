import thoai from './data/thoai.json';
import { BOSS_IDS, type BossKind } from './zodiac';

/** Lúc boss nói: ra mắt, sang pha 2, sang pha 3, gục. Trùng số thứ tự câu trong data/thoai.json. */
export type Moment = 0 | 1 | 2 | 3;
export const LAST_WORDS = 3;
/** Thoại của 12 boss (người dùng 2026-12-29): mỗi lúc một câu riêng, [giọng tiếng Anh, chữ tiếng Việt cùng nghĩa]. */
export const LINES = thoai as unknown as Record<BossKind, readonly (readonly [en: string, vi: string])[]>;
/** Tên file giọng của một câu (trong public/assets/audio/creatures). */
export const bossLine = (k: BossKind, i: Moment) => `noi/${k}_${i}`;
/** Bốn câu của một boss, tải lúc vào ải của nó. */
export const lineFiles = (k: BossKind) => LINES[k].map((_, i) => bossLine(k, i as Moment));
/** Tiếng dùng suốt lượt chơi, tải ở màn hình chờ: quái con 12 loài. */
export const CREATURE_FILES = [...BOSS_IDS.flatMap((k) => [`${k}_gam`, `${k}_gu`])];
