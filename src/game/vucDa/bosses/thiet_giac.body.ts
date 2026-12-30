import type { BodyPhase, BossBody } from '../zodiac';

/** Vùng trúng đạn của Hợi · Thiết Trư Hỏa Giác; đo theo hình trong thiet_giac.ts (boarModel). */
const TRUNK: BodyPhase['parts'] = [
  ['head', -1.15, 1.45, -4.35, 1.15, 3.75, -2.6], ['head', -2, 1.8, -4.15, -1.15, 4.1, -3.3], ['head', 1.15, 1.8, -4.15, 2, 4.1, -3.3],
  ['body', -1.7, 1.55, -2.6, 1.7, 4.6, 2.4], ['body', -1.45, 1.6, 2.4, 1.45, 4.05, 3.9], ['body', -0.95, 4.6, -2.1, 0.95, 5.25, 1.3],
  ['body', 1.5, 2.9, -2.15, 2.3, 4.75, -0.35], ['body', -2.3, 2.9, -2.15, -1.5, 4.75, -0.35],
  ['legs', 0.55, 0, -2.1, 1.95, 1.55, -0.7], ['legs', -1.95, 0, -2.1, -0.55, 1.55, -0.7], ['legs', 0.45, 0, 1.6, 1.85, 1.6, 3.1], ['legs', -1.85, 0, 1.6, -0.45, 1.6, 3.1],
];
export const BODY: BossBody = {
  solid: 2,
  phases: [
    // Pha 1: điểm yếu là gốc nanh trái (vị trí lúc mở giáp: đầu ngoảnh phải chìa nanh ra); k1: khóa thép treo ở nanh trái
    { height: 5.2, parts: TRUNK, weak: [[-1.05, 1.2, -4.65, 0, 2.45, -3.2]], locks: { k1: [[-1.85, 0.5, -4.3, -0.9, 1.75, -3.5]] } },
    // Pha 2: điểm yếu là van vai phải (van xoay ra trước khi mở); hai vây vai dựng
    { height: 6.8, parts: [...TRUNK, ['body', -0.3, 5.25, -1.6, 0.3, 6.75, 0.2]], weak: [[1.3, 3.1, -2.2, 2.75, 4.9, -0.7]] },
    // Pha 3: điểm yếu là khe tản nhiệt dọc sống lưng (nhô lên khi mở, thấy từ trước mặt và hai hông); cả hàng vây dựng
    { height: 7.1, parts: [...TRUNK, ['body', -0.28, 5.25, -1.7, 0.28, 7, 0.7], ['body', -0.28, 4.6, 0.7, 0.28, 6, 2.7]], weak: [[-0.6, 3.85, -2.8, 0.6, 5.05, 0.85], [-0.55, 3.6, 0.85, 0.55, 4.8, 2.9]] },
  ],
};
