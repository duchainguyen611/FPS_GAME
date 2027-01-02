import type { BossBody } from '../zodiac';

/** Vùng trúng đạn của Tỵ · Xà Hậu Tam Ảnh; phải khớp hình trong ti_snake.ts. `slump`: đầu gục lệch sang bên khi giáp ngực mở. `legs`: gốc cổ và khúc thân nằm đất ngay sau nó; khúc đuôi bò theo vệt ở xa thì không tính. */
export const BODY: BossBody = {
  solid: 1.6,
  phases: [
    // Pha 1: điểm yếu là ống nọc trái
    { height: 4.6, parts: [['head', -0.9, 2.9, -3, 0.9, 4.6, -1], ['body', -1.6, 1.5, -1.6, 1.6, 3.7, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], slump: [['head', 0.3, 2.65, -2.75, 2.2, 4.6, -0.6], ['body', -1.6, 1.5, -1.6, 1.6, 3.7, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], weak: [[-0.6, 1.8, -1.9, 0.6, 2.9, -1.5]] },
    // Pha 2: điểm yếu là đốt bụng thứ ba
    { height: 6.4, parts: [['head', -0.9, 4.0, -3, 0.9, 6.4, -1], ['body', -1.6, 1.5, -1.6, 1.6, 5.1, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], slump: [['head', -2.2, 3.85, -2.75, -0.3, 5.8, -0.6], ['body', -1.6, 1.5, -1.6, 1.6, 5.1, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.0, -1.5]] },
    // Pha 3: điểm yếu là mắt dọc giữa mang
    { height: 6.6, parts: [['head', -0.9, 4.1, -3, 0.9, 6.6, -1], ['body', -1.6, 1.5, -1.6, 1.6, 5.3, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], slump: [['head', 0.3, 3.9, -2.75, 2.2, 5.85, -0.6], ['body', -1.6, 1.5, -1.6, 1.6, 5.3, 1.1], ['legs', -1.7, 0, -1.2, 1.7, 1.5, 2.7]], weak: [[-0.6, 2.6, -1.9, 0.6, 4.1, -1.5]] },
  ],
};
