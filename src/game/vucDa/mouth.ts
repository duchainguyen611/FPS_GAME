import { BOSS_IDS, type BossKind } from './zodiac';

/** Miệng boss lúc đang kêu: `open` 0…1 theo độ to của đúng đoạn tiếng tai đang nghe, `on` 0…1 là mức tiếng làm chủ hàm (vào ra êm). */
export interface Voice { open: number; on: number }

/**
 * Góc hàm (số `jaw` trong dáng của từng boss) lúc ngậm và lúc gầm to nhất; lấy theo dáng gầm có sẵn của con đó.
 * Boss có mặt ở đây thì hàm mở khép theo lời nói; đủ cả mười hai con từ 2026-12-30. Cách nối ở tools/creature-voices/README.md.
 */
export const JAW: Partial<Record<BossKind, [shut: number, wide: number]>> = {
  ty_rat: [0.06, 0.75], suu: [0.1, 0.72], dan: [0.08, 0.8], mao: [0.05, 0.8], hac_long_dia_tam: [0.08, 1], ti_snake: [0.12, 1.1],
  than: [0.12, 0.8], dau: [0.05, 0.8], tuat: [0.08, 0.86], ngo: [0.06, 0.72], mui: [0.08, 0.7], thiet_giac: [0.09, 0.87],
};

/** Các boss đã nối hàm với tiếng. */
export const VOICED = BOSS_IDS.filter((k) => JAW[k]);

/**
 * Góc hàm phải vẽ. Boss đang kêu thì hàm mở khép đúng theo tiếng (người dùng 2026-12-29: "khi boss mở mồm kêu phải thật khít"),
 * không căn giờ bằng tay; không kêu thì giữ nguyên hoạt ảnh `jaw`.
 */
export function singing(kind: BossKind, jaw: number, voice?: Voice | null): number {
  const range = JAW[kind];
  if (!voice || !range) return jaw;
  const [shut, wide] = range;
  return jaw + (shut + (wide - shut) * voice.open - jaw) * voice.on;
}
