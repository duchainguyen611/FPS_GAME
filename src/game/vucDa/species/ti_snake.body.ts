import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong ti_snake.ts. */
export const BODIES: Record<string, MobBody> = {
  /** Cóc Túi. Vùng ngắt: Rời vòng thứ hai, bắn túi má. */
  ti_snake_n1: { height: 0.9, radius: 0.42, parts: [['body', -0.42, 0.1, -0.22, 0.42, 0.68, 0.5], ['head', -0.33, 0.52, -0.48, 0.33, 0.9, 0], ['legs', -0.52, 0, -0.5, 0.52, 0.46, 0.34]], cut: [-0.17, 0.36, -0.52, 0.17, 0.63, -0.17], spark: [0, 0.49, -0.5] },
  /** Rết San Hô. Vùng ngắt: Lùi vào tâm đảo, bắn đầu râu. */
  ti_snake_n2: { height: 1, radius: 0.42, parts: [['body', -0.28, 0.12, -0.24, 0.28, 0.78, 0.26], ['head', -0.24, 0.7, -0.43, 0.24, 1.02, 0.03], ['legs', -0.36, 0, -0.02, 0.36, 0.42, 0.86], ['horn', -0.21, 1, -0.38, 0.21, 1.28, -0.12]], cut: [-0.17, 0.4, -0.52, 0.17, 0.7, -0.17] },
  /** Bình Nhân. Vùng ngắt: Di chuyển về phía vòi thấp, bắn bầu cao. */
  ti_snake_v1: { height: 2.1, radius: 0.55, parts: [['body', -0.42, 0.45, -0.34, 0.42, 1.54, 0.32], ['head', -0.38, 1.52, -0.38, 0.38, 2.12, 0.3], ['legs', -0.32, 0, -0.22, 0.32, 0.7, 0.16], ['jug', 0.32, 0.38, -0.28, 0.64, 1.3, 0.06], ['jug', -0.64, 0.38, -0.28, -0.32, 1.3, 0.06]], cut: [-0.22, 0.84, -0.65, 0.22, 1.47, -0.22], spark: [0.03, 1.1, -0.6] },
  /** Đỉa Tam Chi. Vùng ngắt: Cắt đường nhìn, ra ngoài 9 m hoặc bắn miệng giữa. */
  ti_snake_v2: { height: 2.3, radius: 0.7, parts: [['body', -0.7, 0, -0.68, 0.7, 0.86, 0.68], ['head', -0.25, 1, -0.62, 0.25, 1.8, 0.3], ['neck', 0.16, 0.84, -0.46, 0.74, 2.06, 0.42], ['neck', -0.74, 0.84, -0.46, -0.16, 2.06, 0.42]], cut: [-0.28, 0.92, -0.8, 0.28, 1.61, -0.28], spark: [0, 1.3, -0.64] },
  /** Xà Y. Vùng ngắt: Bắn bầu thuốc, sau đó ưu tiên con đang chặn dốc. */
  ti_snake_e: { height: 3.1, radius: 0.9, parts: [['body', -0.72, 0.86, -0.44, 0.72, 2.56, 0.38], ['head', -0.42, 2.46, -0.8, 0.42, 3.2, 0.12], ['coil', -0.92, 0, -0.92, 0.92, 0.98, 0.9], ['jug', -0.25, 1.4, -0.9, 0.25, 2.12, -0.4]], cut: [-0.36, 1.24, -1, 0.36, 2.17, -0.36] },
};
