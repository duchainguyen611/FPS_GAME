/**
 * Giọng quái vật (người dùng 2026-12-29): boss Vượt ải và quái vật Đại Dịch nói tiếng Anh bằng cùng một giọng quái, chữ tiếng Việt
 * hiện ở bộ đàm; tiếng loài vật thì để cho quái con, nhỏ và có hướng. File tạo bằng tools/creature-voices.
 */
/** Tên file của một câu quái vật Đại Dịch nói bộ đàm, suy từ chính câu tiếng Anh. */
export const hordeLine = (en: string) => `noi/quai_${en.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/ +/).join('_')}`;

/**
 * Quái con Vượt ải kêu hai lần: lúc từ trong hang ra và lúc gục, cùng một tiếng (người dùng 2026-12-31), không kêu liên tục; con nào cũng to ngang tiếng bước chân.
 * `level` độ to phát ra ở quãng to nhất, `ref` tầm nghe (m), `secs` dài nhất, `gap`: hai con ra hang kêu cách nhau ít nhất chừng này giây.
 * `dieGap`: hai con gục kêu cách nhau ít nhất chừng này giây; `dieWait`: phải chờ lâu hơn thế thì thôi, kêu muộn không còn khớp với cú gục.
 */
export const MOB_CRY = { level: 0.15, ref: 5, secs: 1.1, gap: 0.3, dieGap: 0.15, dieWait: 0.45 } as const;
/** Hàng chờ tiếng gục: con gục lúc `t` được kêu lúc nào, biết con trước kêu lúc `last`; null: chờ quá lâu nên bỏ. */
export function dieCryAt(t: number, last: number): number | null { const at = Math.max(t, last + MOB_CRY.dieGap); return at - t > MOB_CRY.dieWait + 1e-6 ? null : at; }
/** Quái con kêu cao hơn khi nhỏ người hơn: tốc độ phát theo cỡ [nhỏ, vừa, to]. */
export const MOB_RATE = [1.32, 1.14, 0.96] as const;
/** Chuột, rắn, khỉ dùng bản thu thật để nguyên nên gần như không đổi cao độ (người dùng 2026-12-29: "nghe tự nhiên"). */
export const NATURAL_RATE = [1.06, 1, 0.96] as const, NATURAL: ReadonlySet<string> = new Set(['ty_rat', 'ti_snake', 'than']);
