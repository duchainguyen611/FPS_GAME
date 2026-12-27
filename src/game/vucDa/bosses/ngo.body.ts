import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Ngọ · Thiên Mã Phần Thiên; khớp hình trong ngo.ts (đo bằng vuot-ai-view --box). */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: ngựa đứng bốn chân. Điểm yếu là móng sau phải, khi khuỵu thì chìa ra hông phải.
    { height: 5.6, parts: [['head', -0.65, 2.5, -3.95, 0.65, 5.5, -1.8], ['body', -1.25, 1.65, -2.4, 1.25, 4.1, 2.4], ['legs', -1.25, 0, -1.75, 1.25, 1.65, 2.1]], weak: [[1.3, 0, -0.95, 2.5, 1.2, 0.5]] },
    // Pha 2: thêm đôi bánh xe hai bên hông. Điểm yếu là khoá lò của đai hông, khi ngồi phịch thì ngửa ra trước.
    { height: 6.2, parts: [['head', -0.65, 2.5, -3.95, 0.65, 6.1, -1.3], ['body', -1.25, 1.65, -2.4, 1.25, 4.6, 2.4], ['body', -1.75, 1.85, -0.85, 1.75, 5.05, 2.3], ['legs', -1.25, 0, -1.75, 1.25, 1.65, 2.1]], weak: [[-0.65, 0.7, -1.2, 0.65, 1.95, 0.1]] },
    // Pha 3: dựng trên hai chân sau, bánh xe sau vai. Điểm yếu là tim lửa dưới ức.
    { height: 7.4, parts: [['head', -0.75, 4.6, -2.7, 0.75, 7.3, -0.4], ['body', -1.25, 1.8, -1.9, 1.25, 5.4, 1.4], ['body', -1.9, 2.6, -1.1, 1.9, 6.5, 2.0], ['legs', -1.2, 3.0, -3.0, 1.2, 4.9, -1.5], ['legs', -1.2, 0, -0.5, 1.2, 1.8, 1.4]], weak: [[-0.65, 2.7, -2.2, 0.65, 4.0, -1.1]] },
  ],
};
