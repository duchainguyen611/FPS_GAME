import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong tuat.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Cún Hồ Quang. Vùng ngắt: Tách nhau trên 3 m khi có dấu, bắn vòng cổ. */
  tuat_n1: { height: 0.9, radius: 0.42, parts: [['body', -0.42, 0, -0.42, 0.42, 0.65, 0.42], ['head', -0.21, 0.65, -0.42, 0.21, 0.9, 0.17]], cut: [-0.168, 0.36, -0.52, 0.168, 0.63, -0.17] },
  /** Sứa Chớp. Vùng ngắt: Qua chính giữa hoặc vòng ngoài, bắn chóp sứa. */
  tuat_n2: { height: 1, radius: 0.42, fly: 1.4, parts: [['body', -0.42, 0, -0.42, 0.42, 0.72, 0.42], ['head', -0.21, 0.72, -0.42, 0.21, 1, 0.17]], cut: [-0.168, 0.40, -0.52, 0.168, 1, -0.17] },
  /** Cai Ngục Lôi. Vùng ngắt: Đứng trong khe 2,5 m, bắn chân chĩa. */
  tuat_v1: { height: 2.1, radius: 0.55, parts: [['body', -0.55, 0, -0.55, 0.55, 1.51, 0.55], ['head', -0.275, 1.51, -0.55, 0.275, 2.1, 0.22]], cut: [-0.22000000000000003, 0.84, -0.65, 0.22000000000000003, 1.47, -0.22] },
  /** Lồng Sét. Vùng ngắt: Đi qua cửa sáng trắng, bắn cầu chì nóc lồng. */
  tuat_v2: { height: 2.3, radius: 0.7, parts: [['body', -0.7, 0, -0.7, 0.7, 1.66, 0.7], ['head', -0.35, 1.66, -0.7, 0.35, 2.3, 0.28]], cut: [-0.27999999999999997, 0.92, -0.7999999999999999, 0.27999999999999997, 2.3, -0.28] },
  /** Khuyển Trạm. Vùng ngắt: Bắn sứ ở một đầu dây hoặc chạy vòng ngoài hình thoi. */
  tuat_e: { height: 3.1, radius: 0.9, parts: [['body', -0.9, 0, -0.9, 0.9, 2.23, 0.9], ['head', -0.45, 2.23, -0.9, 0.45, 3.1, 0.36]], cut: [-0.36000000000000004, 1.24, -1, 0.36000000000000004, 2.17, -0.36] },
};
