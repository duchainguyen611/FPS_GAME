import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Mùi · Băng Sơn Hộ Pháp; khớp hình trong mui.ts (đo theo xương ở thế đứng và thế mở giáp). */
export const BODY: BossBody = {
  solid: 1.7,
  phases: [
    // Pha 1: chống bốn chi. Điểm yếu là lõi ở chân sừng phải, quay ra trước khi gục nghiêng đầu.
    { height: 5.1, parts: [['head', -0.85, 2.0, -3.7, 0.85, 4.3, -1.7], ['head', -2.1, 3.3, -2.6, 2.1, 5.0, -1.7], ['body', -1.7, 1.3, -1.8, 1.7, 4.3, 2.2], ['legs', -2.1, 0, -2.4, 2.1, 1.8, -0.8], ['legs', -1.2, 0, 0.6, 1.2, 1.3, 1.9]], weak: [[0.35, 1.8, -2.8, 1.5, 3.0, -1.9]] },
    // Pha 2: đứng thẳng cầm rìu. Điểm yếu là lõi cụm tinh thể vai phải, chúi ra trước khi quỳ một tay.
    { height: 7.3, parts: [['head', -0.85, 4.9, -2.7, 0.85, 6.6, -0.4], ['head', -2.1, 5.6, -1.1, 2.1, 7.3, -0.2], ['body', -1.9, 2.3, -1.5, 1.9, 5.6, 1.3], ['legs', -1.3, 0, -0.8, 1.3, 2.3, 0.9]], weak: [[0.25, 3.25, -2.3, 1.5, 4.45, -1.2]] },
    // Pha 3: thêm ba tháp băng trên lưng. Điểm yếu là ấn dưới râu; k1 là mặt nạ băng trước mặt lúc vận chiêu C.
    { height: 7.6, parts: [['head', -0.85, 4.7, -2.8, 0.85, 6.6, -0.3], ['head', -2.1, 5.5, -1.3, 2.1, 7.3, -0.1], ['body', -1.9, 2.3, -1.5, 1.9, 5.6, 1.3], ['body', -2.5, 5.0, 0.2, 2.5, 7.6, 1.8], ['legs', -1.3, 0, -0.8, 1.3, 2.3, 0.9]], weak: [[-0.65, 2.8, -1.55, 0.65, 4.15, -0.9]], locks: { k1: [[-0.8, 4.5, -3.1, 0.8, 6.1, -2.3]] } },
  ],
};
