import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong tuat.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Cún Hồ Quang. Vùng ngắt: Tách nhau trên 3 m khi có dấu, bắn vòng cổ. */
  tuat_n1: { height: 0.9, radius: 0.42, parts: [['body', -0.14, 0.29, -0.29, 0.14, 0.66, 0.5], ['head', -0.18, 0.53, -0.34, 0.18, 0.79, -0.1], ['legs', -0.18, 0, -0.2, 0.18, 0.38, 0.37], ['tail', -0.23, 0.21, 0.29, 0.23, 0.57, 0.45]], cut: [-0.18, 0.29, -0.4, 0.18, 0.57, -0.14], spark: [0, 0.43, -0.35] },
  /** Sứa Chớp. Vùng ngắt: Qua chính giữa hoặc vòng ngoài, bắn chóp sứa. */
  tuat_n2: { height: 1, radius: 0.42, fly: 1.4, parts: [['body', -0.34, 0.18, -0.29, 0.34, 0.88, 0.17], ['arms', -0.18, -0.48, -0.03, 0.18, 0.84, 0.37]], cut: [-0.22, 0.42, -0.38, 0.2, 0.85, -0.07] },
  /** Cai Ngục Lôi. Vùng ngắt: Đứng trong khe 2,5 m, bắn chân chĩa. */
  tuat_v1: { height: 2.1, radius: 0.55, parts: [['body', -0.53, 0.16, -0.3, 0.53, 1.65, 0.57], ['head', -0.15, 1.64, -0.24, 0.15, 1.99, 0.06], ['legs', -0.27, 0, -0.16, 0.27, 0.86, 0.19], ['armR', 0.27, 1.24, -0.38, 0.64, 1.87, 0.08], ['armL', -0.63, 1.27, -0.2, -0.28, 1.46, 0.13]], cut: [-0.21, 0.95, -0.56, 0.21, 1.34, -0.18], spark: [0, 1.15, -0.49] },
  /** Lồng Sét. Vùng ngắt: Đi qua cửa sáng trắng, bắn cầu chì nóc lồng. */
  tuat_v2: { height: 2.3, radius: 0.7, parts: [['body', -0.58, 0.81, -0.34, 0.58, 2.13, 0.38], ['legR', 0.43, 0.03, -0.47, 0.71, 0.8, 0.52], ['legL', -0.71, 0.03, -0.47, -0.43, 0.8, 0.52]], cut: [-0.21, 1.49, -0.63, 0.2, 1.9, -0.33] },
  /** Khuyển Trạm. Vùng ngắt: Bắn sứ ở một đầu dây hoặc chạy vòng ngoài hình thoi. */
  tuat_e: { height: 3.1, radius: 0.9, parts: [['body', -0.68, 1.02, -0.93, 0.68, 2.19, 0.95], ['pack', -0.59, 1.69, -0.45, 0.59, 2.88, 1.16], ['head', -0.37, 1.92, -1.14, 0.37, 2.67, -0.32], ['legF', -0.53, 0, -0.73, 0.53, 1.59, 0.12], ['legH', -0.75, 0, 0.3, 0.75, 1.01, 0.89], ['tail', -0.18, 1.29, 0.95, 0.18, 1.95, 1.58]], cut: [-0.38, 1.33, -1.02, 0.38, 1.72, -0.63], spark: [0, 1.52, -0.97] },
};
