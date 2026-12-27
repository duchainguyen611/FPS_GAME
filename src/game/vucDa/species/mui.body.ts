import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong mui.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Nhím Tuyết. Vùng ngắt: Đứng giữa hai tia, bắn bụng lúc duỗi. */
  mui_n1: { height: 1.03, radius: 0.42, parts: [['body', -0.37, 0, -0.23, 0.37, 0.75, 0.54], ['head', -0.15, 0.29, -0.55, 0.15, 0.63, -0.2]], cut: [-0.18, 0.17, -0.2, 0.18, 0.74, 0.19] },
  /** Cú Bấc. Vùng ngắt: Đứng về hướng mắt nhìn, bắn lông mày đen. */
  mui_n2: { height: 1.05, radius: 0.45, fly: 1.4, parts: [['body', -0.17, 0.26, -0.25, 0.17, 0.73, 0.15], ['head', -0.16, 0.71, -0.25, 0.16, 1.01, 0.02], ['wing', -0.66, 0.44, -0.02, 0.66, 0.81, 0.21]], cut: [-0.26, 0.89, -0.21, 0.27, 1.19, 0.03] },
  /** Vượn Băng. Vùng ngắt: Đứng giữa chữ V, bắn kẽ ngón tay. */
  mui_v1: { height: 2, radius: 0.75, parts: [['body', -0.55, 0.69, -0.53, 0.55, 1.73, 0.51], ['legF', -0.72, 0, -0.56, 0.72, 1, -0.02], ['legH', -0.37, 0, 0.09, 0.37, 0.96, 0.49], ['head', -0.21, 1.48, -0.8, 0.21, 1.93, -0.28]], cut: [-0.42, 1.3, -1.04, 0.42, 1.61, -0.76] },
  /** Thầy Kèn Sương. Vùng ngắt: Bước qua cạnh ngắn, bắn miệng kèn. */
  mui_v2: { height: 2.26, radius: 0.6, parts: [['body', -0.39, 0.42, -0.25, 0.39, 1.81, 0.33], ['legs', -0.24, 0, -0.16, 0.24, 0.99, 0.13], ['armR', 0.25, 1.13, -0.27, 0.49, 1.65, 0.08], ['armL', -0.49, 1.13, -0.27, -0.25, 1.65, 0.08], ['head', -0.2, 1.65, -0.23, 0.2, 2.22, 0.1]], cut: [-0.23, 1.9, -1.15, 0.23, 2.35, -0.69] },
  /** Dê Đá. Vùng ngắt: Bắn sừng lam khi niệm hoặc phá lõi băng sau đó, đi lạch khác nếu đang cứu. */
  mui_e: { height: 3.03, radius: 0.9, parts: [['body', -0.65, 1.38, -0.92, 0.65, 2.3, 1.01], ['legF', -0.66, 0, -0.73, 0.66, 1.46, -0.3], ['legH', -0.58, 0, 0.35, 0.58, 1.48, 0.97], ['head', -0.84, 1.66, -1.42, 0.84, 2.94, -0.58]], cut: [-0.91, 2.29, -1.17, 0.92, 3.33, -0.33] },
};
