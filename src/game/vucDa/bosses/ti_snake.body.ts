import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Tỵ · Xà Hậu Tam Ảnh; phải khớp hình trong ti_snake.ts. */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: điểm yếu là ống nọc trái
    { height: 4.6, parts: [['head', -0.9, 2.9, -3, 0.9, 4.6, -1], ['body', -1.6, 1.5, -1.6, 1.6, 3.7, 1.8], ['legs', -2.1, 0, -2.1, 2.1, 1.5, 2.1]], weak: [[-0.6, 1.8, -1.9, 0.6, 2.9, -1.5]] },
    // Pha 2: điểm yếu là đốt bụng thứ ba
    { height: 6.4, parts: [['head', -0.9, 4.0, -3, 0.9, 6.4, -1], ['body', -1.6, 1.5, -1.6, 1.6, 5.1, 1.8], ['legs', -2.1, 0, -2.1, 2.1, 1.5, 2.1]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.0, -1.5]] },
    // Pha 3: điểm yếu là mắt dọc giữa mang
    { height: 6.6, parts: [['head', -0.9, 4.1, -3, 0.9, 6.6, -1], ['body', -1.6, 1.5, -1.6, 1.6, 5.3, 1.8], ['legs', -2.1, 0, -2.1, 2.1, 1.5, 2.1]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.1, -1.5]] },
  ],
};
