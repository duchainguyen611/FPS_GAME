import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong ngo.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Thỏ Tàn Lửa. Vùng ngắt: Nhìn vòng có ba vạch, bước ra và bắn gốc tai. */
  ngo_n1: { height: 1.08, radius: 0.4, parts: [['body', -0.23, 0, -0.28, 0.23, 0.64, 0.58], ['head', -0.16, 0.43, -0.47, 0.16, 0.83, -0.11]], cut: [-0.25, 0.53, -0.25, 0.24, 0.87, 0.01] },
  /** Móng Độc Nhãn. Vùng ngắt: Thoát theo cung khuyết, bắn mắt. */
  ngo_n2: { height: 1.1, radius: 0.45, fly: 1.4, parts: [['body', -0.48, 0.24, -0.17, 0.48, 0.99, 0.14]], cut: [-0.18, 0.39, -0.19, 0.19, 0.78, 0.06] },
  /** Xa Luân. Vùng ngắt: Cắt vào tâm sau khi khóa, bắn trục bánh. */
  ngo_v1: { height: 2.24, radius: 0.6, parts: [['body', -0.33, 0.64, -0.96, 0.33, 1.75, 0.72], ['armR', 0.23, 1.38, -0.33, 0.5, 1.81, 0.13], ['armL', -0.5, 1.38, -0.33, -0.23, 1.81, 0.13], ['head', -0.18, 1.76, -0.29, 0.18, 2.1, 0.23], ['wheel', -0.17, 0.13, -0.59, 0.17, 1.35, 0.59]], cut: [-0.37, 0.6, -0.04, 0.37, 0.88, 0.29] },
  /** Quản Mã. Vùng ngắt: Lách vào gần người cầm roi, bắn cuộn roi. */
  ngo_v2: { height: 2.27, radius: 0.6, parts: [['body', -0.45, 0.58, -0.33, 0.45, 1.86, 0.31], ['legs', -0.32, 0, -0.2, 0.32, 0.77, 0.14], ['armR', 0.34, 0.73, -0.41, 0.65, 1.37, 0.05], ['armL', -0.61, 0.97, -0.24, -0.34, 1.64, 0.09], ['head', -0.1, 1.7, -0.37, 0.1, 2.22, 0.21]], cut: [0.37, 1.29, -0.45, 0.77, 2.16, 0.19] },
  /** Kỵ Ảnh. Vùng ngắt: Bắn móng trước sáng, rút qua đường cắt không cháy. */
  ngo_e: { height: 3.1, radius: 0.8, parts: [['body', -0.37, 1.08, -0.71, 0.37, 1.78, 0.9], ['legF', -0.33, 0, -0.72, 0.33, 1.13, -0.39], ['legH', -0.34, 0, 0.31, 0.34, 1.29, 0.79], ['head', -0.14, 1.6, -1.45, 0.14, 2.38, -0.3], ['rider', -0.42, 1.13, -0.18, 0.42, 2.56, 0.31]], cut: [-0.38, 0, -0.76, 0.38, 0.23, -0.34] },
};
