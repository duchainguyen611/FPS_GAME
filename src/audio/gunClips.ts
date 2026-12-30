/**
 * Súng bắn bằng file tiếng dựng sẵn: tiếng súng, rồi tiếng kéo chốt bắn tiếp nếu có. File ở public/assets/audio/guns do
 * tools/gun-sounds/make_clips.py tự tạo. File chưa tải xong thì dùng tiếng tổng hợp cùng mã súng trong WEAPON_SHOTS.
 * Kar98k dùng hẳn tiếng tổng hợp "ĐOÀNG" (người dùng 2026-12-30).
 */
export interface GunClip {
  /** Tên file tiếng nổ (không đuôi) và độ to. */
  shot: string; shotGain: number;
  /** Tiếng kéo chốt; bắt đầu sau phát bắn `at` giây, phải xong trước phát kế tiếp. */
  bolt?: { file: string; gain: number; at: number };
}
export const GUN_CLIPS: Partial<Record<string, GunClip>> = {
  // Lửa bùng một phát thật mạnh, không kéo chốt (người dùng chọn 2026-12-31)
  barrett: { shot: 'barrett_fire', shotGain: 1 },
};
/** Mỗi phát lệch cao độ ngẫu nhiên tối đa chừng này, để bắn liền nhau không nghe y hệt. */
export const CLIP_DRIFT = 0.02;
