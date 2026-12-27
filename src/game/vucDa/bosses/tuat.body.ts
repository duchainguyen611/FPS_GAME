import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Tuất · Tam Thủ Lôi Khuyển; khớp hình trong tuat.ts (đo theo xương ở thế đứng và thế mở giáp). */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: một đầu. Điểm yếu là lõi hàm pin trong họng, lộ khi hạ đầu há miệng.
    { height: 5.3, parts: [['head', -0.7, 3.1, -4.5, 0.7, 5.1, -1.9], ['body', -1.4, 1.5, -2.3, 1.4, 4.1, 2.3], ['legs', -1.35, 0, -1.75, 1.35, 1.5, 2.1]], weak: [[-0.7, 1.3, -3.6, 0.7, 2.7, -2.7]] },
    // Pha 2: ba đầu, cuộn dây sét trên lưng. Điểm yếu là lõi cuộn dây, nhô cao hơn ba đầu khi cúi rạp.
    { height: 5.6, parts: [['head', -0.7, 3.1, -4.5, 0.7, 5.1, -1.9], ['head', -2.25, 2.95, -3.75, 2.25, 4.7, -1.6], ['body', -1.4, 1.5, -2.3, 1.4, 4.1, 2.3], ['body', -0.75, 4.1, -0.75, 0.75, 5.4, 0.75], ['legs', -1.35, 0, -1.75, 1.35, 1.5, 2.1]], weak: [[-0.75, 2.2, -1.15, 0.75, 3.7, 0.4]] },
    // Pha 3: thêm gông đồng và tụ điện. Điểm yếu là tụ điện dưới cổ.
    { height: 5.6, parts: [['head', -0.7, 3.1, -4.5, 0.7, 5.1, -1.9], ['head', -2.25, 2.95, -3.75, 2.25, 4.7, -1.6], ['body', -1.7, 1.4, -2.55, 1.7, 4.1, 2.3], ['body', -0.75, 4.1, -0.75, 0.75, 5.4, 0.75], ['legs', -1.35, 0, -1.75, 1.35, 1.4, 2.1]], weak: [[-0.7, 1.35, -2.85, 0.7, 2.75, -1.9]] },
  ],
};
