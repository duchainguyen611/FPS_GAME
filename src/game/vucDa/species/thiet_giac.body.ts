import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong thiet_giac.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Heo Xẻng. Vùng ngắt: Bước ngang mõm, bắn vành xẻng. */
  thiet_giac_n1: { height: 0.98, radius: 0.42, parts: [['body', -0.27, 0, -0.28, 0.27, 0.91, 0.55], ['head', -0.2, 0.22, -0.8, 0.2, 0.84, -0.29]], cut: [-0.26, 0, -0.82, 0.24, 0.38, -0.48] },
  /** Tê Tê Sắt. Vùng ngắt: Đứng sau điểm nảy, bắn bụng sau khi mở giáp. */
  thiet_giac_n2: { height: 0.9, radius: 0.45, parts: [['body', -0.3, 0, -0.48, 0.3, 0.82, 0.9], ['head', -0.1, 0.36, -0.81, 0.1, 0.6, -0.4]], cut: [-0.19, 0.18, -0.46, 0.19, 0.68, 0.07] },
  /** Phu Xỉ. Vùng ngắt: Sang ray khô, bắn quai nồi. */
  thiet_giac_v1: { height: 2.12, radius: 0.6, parts: [['body', -0.53, 0.64, -0.59, 0.53, 1.83, 0.55], ['legs', -0.44, 0, -0.26, 0.44, 0.8, 0.17], ['armR', 0.38, 0.9, -0.39, 0.66, 1.48, 0.11], ['armL', -0.66, 0.9, -0.39, -0.38, 1.48, 0.11], ['head', -0.17, 1.57, -0.37, 0.17, 2.09, 0.07], ['pot', -0.16, 0.6, -1.16, 0.4, 0.93, -0.74]], cut: [-0.2, 0.98, -1.13, 0.45, 1.48, -0.95] },
  /** Máy Đục Hơi. Vùng ngắt: Né sang bên cạnh hàng ô, bắn ống hơi lưng máy. */
  thiet_giac_v2: { height: 2.29, radius: 0.75, parts: [['body', -0.67, 0.08, -0.64, 0.67, 1.73, 0.67], ['legs', -0.71, 0, -0.6, 0.71, 0.68, 0.64], ['armR', 0.42, 0.67, -0.72, 0.83, 1.67, 0.07], ['armL', -0.83, 0.67, -0.72, -0.42, 1.67, 0.07], ['head', -0.25, 1.6, -0.4, 0.25, 2.29, 0.21]], cut: [0.13, 1.63, -0.01, 0.49, 2.07, 0.66] },
  /** Nanh Đen. Vùng ngắt: Bắn bản lề vai đỏ để hạ khiên, đánh dấu trụ khác cho người dẫn. */
  thiet_giac_e: { height: 3.1, radius: 0.9, parts: [['body', -0.8, 1.25, -0.87, 0.8, 2.83, 1.23], ['legF', -0.77, 0, -0.7, 0.77, 1.43, -0.27], ['legH', -0.7, 0, 0.35, 0.7, 1.49, 0.95], ['head', -0.49, 1.44, -1.73, 0.49, 2.31, -0.85]], cut: [0.73, 1.83, -0.87, 1.03, 2.33, -0.48] },
};
