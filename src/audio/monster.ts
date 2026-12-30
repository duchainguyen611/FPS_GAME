/**
 * Giọng quái vật (người dùng 2026-12-29): boss Vượt ải và quái vật Đại Dịch nói tiếng Anh bằng cùng một giọng quái, chữ tiếng Việt
 * hiện ở bộ đàm; tiếng loài vật thì để cho quái con, nhỏ và có hướng. File tạo bằng tools/creature-voices.
 */
/** Tên file của một câu quái vật Đại Dịch nói bộ đàm, suy từ chính câu tiếng Anh. */
export const hordeLine = (en: string) => `noi/quai_${en.toLowerCase().replace(/[^a-z0-9 ]/g, '').trim().split(/ +/).join('_')}`;

/**
 * Quái con Vượt ải kêu đúng một lần, lúc từ trong hang ra, không kêu liên tục (người dùng 2026-12-29); con nào cũng to ngang tiếng bước chân.
 * `level` độ to phát ra ở quãng to nhất, `ref` tầm nghe (m), `secs` dài nhất, `gap`: hai con kêu cách nhau ít nhất chừng này giây.
 */
export const MOB_CRY = { level: 0.15, ref: 5, secs: 1.1, gap: 0.3 } as const;
/** Quái con kêu cao hơn khi nhỏ người hơn: tốc độ phát theo cỡ [nhỏ, vừa, to]. */
export const MOB_RATE = [1.32, 1.14, 0.96] as const;
/** Chuột, rắn, khỉ dùng bản thu thật để nguyên nên gần như không đổi cao độ (người dùng 2026-12-29: "nghe tự nhiên"). */
export const NATURAL_RATE = [1.06, 1, 0.96] as const, NATURAL: ReadonlySet<string> = new Set(['ty_rat', 'ti_snake', 'than']);
