import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong ti_snake.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Cóc Túi. Vùng ngắt: Rời vòng thứ hai, bắn túi má. */
  ti_snake_n1: { height: 0.9, radius: 0.42, parts: [['body', -0.42, 0, -0.42, 0.42, 0.65, 0.42], ['head', -0.21, 0.65, -0.42, 0.21, 0.9, 0.17]], cut: [-0.168, 0.36, -0.52, 0.168, 0.63, -0.17] },
  /** Rết San Hô. Vùng ngắt: Lùi vào tâm đảo, bắn đầu râu. */
  ti_snake_n2: { height: 1, radius: 0.42, parts: [['body', -0.42, 0, -0.42, 0.42, 0.72, 0.42], ['head', -0.21, 0.72, -0.42, 0.21, 1, 0.17]], cut: [-0.168, 0.40, -0.52, 0.168, 0.70, -0.17] },
  /** Bình Nhân. Vùng ngắt: Di chuyển về phía vòi thấp, bắn bầu cao. */
  ti_snake_v1: { height: 2.1, radius: 0.55, parts: [['body', -0.55, 0, -0.55, 0.55, 1.51, 0.55], ['head', -0.275, 1.51, -0.55, 0.275, 2.1, 0.22]], cut: [-0.22000000000000003, 0.84, -0.65, 0.22000000000000003, 1.47, -0.22] },
  /** Đỉa Tam Chi. Vùng ngắt: Cắt đường nhìn, ra ngoài 9 m hoặc bắn miệng giữa. */
  ti_snake_v2: { height: 2.3, radius: 0.7, parts: [['body', -0.7, 0, -0.7, 0.7, 1.66, 0.7], ['head', -0.35, 1.66, -0.7, 0.35, 2.3, 0.28]], cut: [-0.27999999999999997, 0.92, -0.7999999999999999, 0.27999999999999997, 1.61, -0.28] },
  /** Xà Y. Vùng ngắt: Bắn bầu thuốc, sau đó ưu tiên con đang chặn dốc. */
  ti_snake_e: { height: 3.1, radius: 0.9, parts: [['body', -0.9, 0, -0.9, 0.9, 2.23, 0.9], ['head', -0.45, 2.23, -0.9, 0.45, 3.1, 0.36]], cut: [-0.36000000000000004, 1.24, -1, 0.36000000000000004, 2.17, -0.36] },
};
