import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Mão · Nguyệt Miêu Thực Ảnh; phải khớp hình trong mao.ts. */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: điểm yếu là chuông dưới cằm
    { height: 4.6, parts: [['head', -0.9, 2.9, -3, 0.9, 4.6, -1], ['body', -1.6, 1.1, -1.6, 1.6, 3.7, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.1, 1.6]], weak: [[-0.6, 1.8, -1.9, 0.6, 2.9, -1.5]] },
    // Pha 2: điểm yếu là đá tím giữa trán
    { height: 6.4, parts: [['head', -0.9, 4.0, -3, 0.9, 6.4, -1], ['body', -1.6, 1.6, -1.6, 1.6, 5.1, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.6, 1.6]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.0, -1.5]] },
    // Pha 3: điểm yếu là nút thắt giữa hai đuôi
    { height: 7.7, parts: [['head', -0.9, 5.3, -2, 0.9, 7.7, 0.4], ['body', -1.6, 1.6, -1.6, 1.6, 5.3, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.6, 1.6]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.1, -1.5]] },
  ],
};
