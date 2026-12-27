import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong than.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Khỉ Đinh. Vùng ngắt: Tránh đầu ra, bắn túi đinh. */
  than_n1: { height: 1.16, radius: 0.4, parts: [['body', -0.23, 0, -0.12, 0.23, 0.81, 0.27], ['head', -0.18, 0.76, -0.39, 0.18, 1.1, 0.03]], cut: [-0.29, 0.57, -0.41, 0, 0.8, -0.17] },
  /** Chuồn Máy. Vùng ngắt: Lùi vuông góc đường kẹp, bắn bộ cánh sau. */
  than_n2: { height: 0.67, radius: 0.5, fly: 1.4, parts: [['body', -0.12, 0.44, -0.23, 0.12, 0.65, 0.53], ['head', -0.11, 0.43, -0.44, 0.11, 0.61, -0.24]], cut: [-0.89, 0.55, 0.19, 0.87, 0.86, 0.86] },
  /** Đười Ươi Trống. Vùng ngắt: Qua ô trống không có dấu, bắn da trống khi tay giơ. */
  than_v1: { height: 2.24, radius: 0.65, parts: [['body', -0.49, 0.6, -0.29, 0.49, 1.74, 0.42], ['legs', -0.42, 0, -0.18, 0.42, 0.84, 0.19], ['armR', 0.25, 0.9, -0.6, 0.71, 1.36, 0.16], ['armL', -0.71, 0.88, -0.6, -0.25, 1.36, 0.16], ['head', -0.24, 1.68, -0.52, 0.24, 2.13, -0.07], ['drum', -0.31, 0.77, -0.66, 0.31, 1.41, -0.28]], cut: [-0.25, 0.96, -0.68, 0.25, 1.45, -0.53] },
  /** Tượng Đối Trọng. Vùng ngắt: Né ra phía sau đường nối hai vòng, bắn khuyên xích. */
  than_v2: { height: 2.3, radius: 0.8, parts: [['body', -0.43, 0.75, -0.35, 0.43, 1.96, 0.46], ['legs', -0.73, 0, -0.27, 0.73, 0.85, 0.12], ['armR', 0.45, 0.84, -0.18, 0.71, 1.59, 0.14], ['armL', -0.71, 0.84, -0.18, -0.45, 1.59, 0.14], ['head', -0.4, 1.66, -0.53, 0.4, 2.14, -0.01]], cut: [-0.27, 1.27, -0.44, 0.16, 1.7, -0.2] },
  /** Khỉ Móc. Vùng ngắt: Bắn đầu móc đang căng, chuyển sang băng còn lại. */
  than_e: { height: 2.91, radius: 0.9, parts: [['body', -0.64, 0.99, -0.43, 0.64, 2.72, 0.45], ['legs', -0.58, 0, -0.28, 0.58, 1.2, 0.3], ['armR', 0.68, 0.99, -0.44, 0.99, 2.13, 0.15], ['armL', -0.99, 0.99, -0.44, -0.68, 2.13, 0.15], ['head', -0.33, 2.23, -0.88, 0.33, 2.72, -0.1]], cut: [0.11, 1.58, -1.04, 0.66, 2.25, -0.74] },
};
