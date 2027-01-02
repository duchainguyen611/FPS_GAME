/**
 * Tiếng cận chiến của Đại Dịch: ba Chiến Giáp chém, tám quái vật cào (người dùng 2027-01-02: đúng logic, ngầu, không chói, không ồn).
 * Mọi miếng nằm chung một dải can_chien.ogg, dựng từ bản thu thật bằng tools/creature-voices/tieng_can_chien.py.
 */
import table from './meleeClips.json';

export type MeleeSound = keyof typeof table;
/** [bắt đầu, dài, lúc mạnh nhất] (giây) của từng bản của mỗi tiếng. */
export const MELEE_CLIPS = table as unknown as Record<MeleeSound, [number, number, number][]>;
export const MELEE_FILE = 'can_chien.ogg';

export const MELEE_MIX = {
  /** Xa hơn chừng này (m) thì không kêu. */ far: 30,
  /** Tiếng của người khác cùng kêu nhiều nhất chừng này: cả bầy vây lại cũng không thành một mớ ồn; con gần giành chỗ con xa. */ most: 4,
  /** Cao độ mỗi lần lệch nhau chừng này (phần), cho khỏi nghe như một tiếng lặp lại. */ drift: 0.035,
  /** Nghe rõ tới đâu (m): gió vung, cú trúng, cú nện đất. */ near: { swing: 2.5, hit: 3.5, slam: 6 },
};

/** Lúc bắt đầu phát để chỗ mạnh nhất rơi đúng `lead` giây nữa: chờ thêm bao lâu, hoặc bỏ bao nhiêu giây đầu của miếng nếu đã muộn. */
export function cueAt(peak: number, lead: number, rate: number): { wait: number; skip: number } {
  const d = lead - peak / rate;
  return d >= 0 ? { wait: d, skip: 0 } : { wait: 0, skip: Math.min(peak, -d * rate) };
}
