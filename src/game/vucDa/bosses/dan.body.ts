import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Dần · Hổ Vương Tu La; khớp hình trong dan.ts (đo từ lưới ở thế đứng, điểm yếu và chốt đo ở thế lộ giáp / thế quay đầu). */
export const BODY: BossBody = {
  solid: 1.8,
  phases: [
    // Pha 1, chạy thấp bốn chân: điểm yếu là đệm chân phải (nhấc chân lên, tấm đế đồng rơi ra)
    { height: 4.4, parts: [['head', -1.05, 1.4, -4.2, 1.05, 3.8, -1.9], ['body', -1.5, 1.2, -2, 1.5, 4.1, 2.9], ['legs', -2, 0, -1.7, 2, 1.5, 0], ['legs', -1.8, 0, 0.6, 1.8, 1.5, 2.6]], weak: [[0, 2.25, -3.85, 1.15, 3.4, -3.15]] },
    // Pha 2, đứng bốn tay cầm đôi nanh cong: điểm yếu là bả vai trái (nắp giáp vai lật ra)
    {
      height: 7.8, parts: [['head', -1.1, 5.4, -2.6, 1.1, 7.6, -0.2], ['body', -1.7, 1.6, -1.8, 1.7, 6.2, 1.5], ['arm', -2.5, 2.7, -2.1, -1.2, 5.6, 0.4], ['arm', 1.2, 2.9, -2.1, 2.6, 5.6, 0.4], ['legs', -1.8, 0, -1.1, 1.9, 1.6, 1.4]],
      weak: [[-0.5, 3.05, -3.15, 0.75, 4.35, -2.1]],
    },
    // Pha 3, giương bốn vuốt, vòng lửa sau lưng: điểm yếu là vệt trắng trên gáy (gục đầu); k1 là khoá cổ dưới họng
    {
      height: 8, parts: [['head', -1.1, 5.4, -2.6, 1.1, 7.6, -0.2], ['body', -1.7, 1.6, -1.8, 1.7, 6.2, 1.5], ['arm', -2.7, 3.4, -2.4, -1.1, 5.2, 0.3], ['arm', 1.1, 3.5, -2.4, 2.7, 5.2, 0.3], ['arm', -2.9, 5.2, -1.1, -1.7, 7.1, 0.5], ['arm', 1.7, 5.1, -1.1, 2.9, 7.1, 0.5], ['legs', -1.8, 0, -1.1, 1.9, 1.6, 1.4]],
      weak: [[-0.6, 2.3, -3.05, 0.6, 3.45, -2.2]], locks: { k1: [[-0.45, 4.35, -3.5, 0.65, 5.45, -2.5]] },
    },
  ],
};
