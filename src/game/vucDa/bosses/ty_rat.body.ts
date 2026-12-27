import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Tý · Phán Quan Âm Phủ; khớp hình trong ty_rat.ts (đo từ lưới ở thế đứng, điểm yếu và chốt đo ở thế lộ giáp / thế mắc kẹt). */
export const BODY: BossBody = {
  solid: 1.8,
  phases: [
    // Pha 1, bò bốn chân: điểm yếu là chốt hàm dưới (ngửa cổ, nắp thép bật ra)
    { height: 4.6, parts: [['head', -1, 1.3, -4.5, 1, 3.5, -1.9], ['body', -1.5, 1.1, -1.9, 1.5, 4.1, 2.8], ['legs', -1.85, 0, -1.9, 1.85, 1.3, -0.5], ['legs', -1.6, 0, 0.5, 1.6, 1.3, 2.2]], weak: [[-0.5, 2.25, -3.95, 0.7, 3.25, -3.3]] },
    // Pha 2, đứng gù: điểm yếu là hai túi sáng sau tai (gục đầu, nắp bật sang hai bên)
    { height: 7.3, parts: [['head', -1.1, 4.7, -3.9, 1.1, 7.2, -0.7], ['body', -1.6, 1.6, -2, 1.6, 5.8, 1.8], ['arm', -2.2, 2.8, -2.6, -0.9, 4.8, -0.9], ['arm', 0.9, 3.2, -2.5, 2.3, 5, -0.8], ['legs', -1.65, 0, -1.2, 1.7, 1.6, 1.3]], weak: [[-1.35, 3.6, -3.5, 1.35, 4.8, -2.4]] },
    // Pha 3, lư hương ở chót đuôi: điểm yếu là ổ trục gốc đuôi (quay lưng, nắp trượt xuống đuôi); k1, k2 là hai khoá đuôi, lộ khi lư chạm đất
    {
      height: 7.3, parts: [['head', -1.1, 4.7, -3.9, 1.1, 7.2, -0.7], ['body', -1.6, 1.6, -2, 1.6, 5.8, 1.8], ['arm', -2.2, 2.8, -2.6, -0.9, 4.8, -0.9], ['arm', 0.9, 3.2, -2.5, 2.3, 5, -0.8], ['legs', -1.65, 0, -1.2, 1.7, 1.6, 1.3]],
      weak: [[0.55, 2.1, -2.75, 1.95, 3.7, -1.6]], locks: { k1: [[0.7, 0.6, -3, 1.75, 1.7, -2]], k2: [[-0.65, 0.5, -4.45, 0.35, 1.8, -3.3]] },
    },
  ],
};
