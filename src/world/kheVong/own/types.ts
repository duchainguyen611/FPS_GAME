import type { Forge } from '../forge';
import type { Pool } from '../ground';
import type { Piece } from '../layout';
import type { Work } from '../slice';
import type { Yard } from '../yard';

/**
 * Hình riêng của một sân Vượt ải (`san1.ts` … `san13.ts`): mỗi sân tự dựng vật che, tường, cổng, cột đèn, đồ dọc vách của mình.
 * Bỏ trống mục nào thì sân dùng bản chung cũ. Chỉ là hình: va chạm luôn lấy từ layout.json / yards.json, nên hình phải
 * ôm sát hộp va chạm (thò ra hoặc hụt vào không quá 10 cm trong tầm thân người, y 0 … 2 m; phần nhô cao trên 2,3 m thì tự do hơn).
 */
export interface Own {
  /** Khối `solid` / `ramp` / bục của sân: true nếu đã dựng. `no`: số thứ tự của nhà kho (`shed`), từ 1. */
  cover?: (yd: Yard, p: Piece, no: number) => boolean;
  /** Tường dọc và tường hai đầu (`edge`, `wall`): dài L từ x = 0, cao H, dày T về phía −z; mặt nhìn từ sân là z = 0. `s`: bộ gom đồ nhỏ. */
  wall?: (f: Forge, s: Forge, L: number, H: number, T: number, q: number) => void;
  /** Khung cổng: tâm x = 0, mặt trước z = +0,4; lòng cổng phải trống rộng 8 m, cao 4,1 m. */
  gate?: (f: Forge, s: Forge) => void;
  /** Cột đèn trên tường lửng (khung wallAt): gốc y = 1,2, đứng gọn trong ±0,1 m. */
  lamp?: (f: Forge, s: Forge, q: number) => void;
  /** Đồ trang trí cả sân, thay hẳn DRESS / TRIM; trả về danh sách vũng nước. */
  dress?: (yd: Yard) => Work<Pool[]>;
}
