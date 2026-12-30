/**
 * Súng bắn bằng file tiếng dựng sẵn: tiếng súng rồi tiếng kéo chốt bắn tiếp (người dùng 2026-12-30, "3z" và Kar98k). File ở
 * public/assets/audio/guns do tools/gun-sounds/make_clips.py tự tạo, không lấy mẫu từ bản thu nào. File chưa tải xong thì dùng
 * tiếng tổng hợp cùng mã súng trong WEAPON_SHOTS.
 */
export interface GunClip {
  /** Tên file tiếng nổ và tiếng kéo chốt (không đuôi). */
  shot: string; bolt: string;
  /** Độ to từng tiếng. */
  shotGain: number; boltGain: number;
  /** Kéo chốt bắt đầu sau phát bắn chừng này giây; phải xong trước phát kế tiếp. */
  boltAt: number;
}
export const GUN_CLIPS: Partial<Record<string, GunClip>> = {
  // Đợi tiếng nổ dịu bớt mới kéo chốt
  barrett: { shot: 'barrett_shot', bolt: 'barrett_bolt', shotGain: 1, boltGain: 0.65, boltAt: 1.12 },
  // Khớp lúc tay phải kéo khoá trong hoạt ảnh (BOLT_PATH ở fpHandRig.ts)
  kar98k: { shot: 'kar98k_shot', bolt: 'kar98k_bolt', shotGain: 1, boltGain: 1, boltAt: 0.36 },
};
/** Mỗi phát lệch cao độ ngẫu nhiên tối đa chừng này, để bắn liền nhau không nghe y hệt. */
export const CLIP_DRIFT = 0.02;
