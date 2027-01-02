import dai from './data/giong_dai.json';
import thoai from './data/thoai.json';
import chieu from './data/thoai_chieu.json';
import { OPENING_FILES } from './opening';
import { BOSS_IDS, type BossKind, type Skill } from './zodiac';

/** Lúc boss nói: ra mắt, sang pha 2, sang pha 3, gục. Trùng số thứ tự câu trong data/thoai.json. */
export type Moment = 0 | 1 | 2 | 3;
export const LAST_WORDS = 3;
/** Thoại của 12 boss (người dùng 2026-12-29): mỗi lúc một câu riêng, [giọng tiếng Anh, chữ tiếng Việt cùng nghĩa]. */
export const LINES = thoai as unknown as Record<BossKind, readonly (readonly [en: string, vi: string])[]>;
/** Tên file giọng của một câu (trong public/assets/audio/creatures). */
export const bossLine = (k: BossKind, i: Moment) => `noi/${k}_${i}`;
/**
 * Dịp boss nói thêm giữa trận: ra chiêu A–F và hai đòn boss nào cũng có X, Y; giáp vừa khép lại (`shut`), vừa hạ gục một người (`kill`).
 * Người dùng 2027-01-01: trúng điểm yếu (`hurt`, câu thứ mấy là hình thái thứ mấy), hoá điên (`mad`), gọi quái con ra (`call`).
 */
export type Cue = Skill | 'shut' | 'kill' | 'hurt' | 'mad' | 'call';
/** Câu nói thêm của 12 boss (người dùng 2026-12-30: "nói nhiều hơn, dùng chiêu nói"); chiêu nào hay ra (A, D) thì có hai câu thay nhau. */
export const TAUNTS = chieu as unknown as Record<BossKind, Record<Cue, readonly (readonly [en: string, vi: string])[]>>;
/** Tên file giọng của câu nói thêm thứ `i` ở dịp `c`. */
export const tauntLine = (k: BossKind, c: Cue, i: number) => `noi/${k}_${c}${i + 1}`;
/** Một câu của boss nói mất mấy giây: đo từ chính tệp giọng (tools/creature-voices/cat_giong.mjs ghi), để đồng đội và câu sau không chen vào. */
export const lineSecs = (file: string) => (dai as Record<string, number>)[file.replace('noi/', '')] ?? 2.4;
/** Câu này đã có bản ghi chưa; chưa có thì chỉ hiện chữ. */
export const recorded = (file: string) => file.replace('noi/', '') in dai;
/** Tên file của mọi câu của một boss, kể cả câu chưa thu. */
export const lineNames = (k: BossKind) => [...LINES[k].map((_, i) => bossLine(k, i as Moment)), ...(Object.keys(TAUNTS[k]) as Cue[]).flatMap((c) => TAUNTS[k][c].map((_, i) => tauntLine(k, c, i)))];
/** Mọi tiếng đã thu của một boss, tải lúc vào ải của nó. */
export const lineFiles = (k: BossKind) => lineNames(k).filter(recorded);
/** Tiếng dùng suốt lượt chơi, tải ở màn hình chờ: quái con 12 loài, và phim mở màn. */
export const CREATURE_FILES = [...BOSS_IDS.flatMap((k) => [`${k}_gam`, `${k}_gu`]), ...OPENING_FILES];
