import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Dậu · Kim Kê Phá Nhật; phải khớp hình trong dau.ts. */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: điểm yếu là khớp cánh trái
    { height: 4.6, parts: [['head', -0.9, 2.9, -3, 0.9, 4.6, -1], ['body', -1.6, 1.1, -1.6, 1.6, 3.7, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.1, 1.6]], weak: [[-0.6, 1.8, -1.9, 0.6, 2.9, -1.5]] },
    // Pha 2: điểm yếu là khe giáp dưới nách tay cầm đao
    { height: 6.4, parts: [['head', -0.9, 4.0, -3, 0.9, 6.4, -1], ['body', -1.6, 1.6, -1.6, 1.6, 5.1, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.6, 1.6]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.0, -1.5]] },
    // Pha 3: điểm yếu là mặt trời nhỏ trong lồng ngực
    { height: 6.6, parts: [['head', -0.9, 4.1, -3, 0.9, 6.6, -1], ['body', -1.6, 1.6, -1.6, 1.6, 5.3, 1.8], ['legs', -1.5, 0, -1.5, 1.5, 1.6, 1.6]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.1, -1.5]], locks: { k1: [[-1.3, 3.0, -1.9, -0.7, 3.6, -1.5]] } },
  ],
};
