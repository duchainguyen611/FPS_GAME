import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong hac_long_dia_tam.ts (vùng ngắt đo ở thế lấy đà). */
export const BODIES: Record<string, MobBody> = {
  /** Thạch Sùng Kim. Vùng ngắt: túi họng sáng dưới cổ. */
  hac_long_dia_tam_n1: { height: 0.95, radius: 0.5, parts: [['body', -0.3, 0.16, -0.5, 0.3, 0.62, 0.68], ['head', -0.27, 0.36, -1, 0.27, 0.8, -0.38], ['legs', -0.6, 0, -0.56, 0.6, 0.46, 0.45], ['tail', -0.12, 0.24, 0.66, 0.14, 1.08, 1.26]], cut: [-0.24, 0.2, -0.84, 0.24, 0.56, -0.34] },
  /** Cá Chép Lôi Đồng. Vùng ngắt: đôi râu sáng trước miệng. */
  hac_long_dia_tam_n2: { height: 1.05, radius: 0.5, fly: 1.4, parts: [['body', -0.25, 0.22, -0.4, 0.25, 0.92, 0.5], ['head', -0.2, 0.28, -0.8, 0.2, 0.86, -0.36], ['wing', -0.85, 0.46, -0.65, 0.85, 0.66, 0.25], ['tail', -0.08, 0.2, 0.46, 0.08, 1.05, 0.92]], cut: [-0.3, 0.34, -1.2, 0.34, 1.05, -0.5] },
  /** Lính Neo. Vùng ngắt: khuyên vàng nối neo, giơ ngang vai phải lúc lấy đà. */
  hac_long_dia_tam_v1: { height: 2.15, radius: 0.55, parts: [['body', -0.52, 0.9, -0.3, 0.52, 1.66, 0.3], ['head', -0.17, 1.64, -0.24, 0.17, 2.14, 0.22], ['legs', -0.34, 0, -0.3, 0.34, 0.95, 0.2], ['anchor', 0.32, 0.06, -0.32, 0.82, 0.84, 0.2]], cut: [0.5, 1.54, -0.34, 0.98, 2.02, 0.12] },
  /** Quy Tinh. Vùng ngắt: cụm pha lê ngọc trên mai. */
  hac_long_dia_tam_v2: { height: 2.35, radius: 0.92, parts: [['body', -0.92, 0.55, -1.05, 0.92, 1.35, 1.2], ['shell', -0.62, 1.3, -0.72, 0.62, 1.64, 0.82], ['head', -0.26, 0.6, -1.64, 0.26, 1.18, -0.95], ['legs', -0.92, 0, -0.95, 0.92, 0.6, 0.96], ['crystal', -0.34, 1.6, -0.34, 0.34, 2.3, 0.34]], cut: [-0.42, 1.5, -0.42, 0.42, 2.46, 0.5] },
  /** Long Vệ. Vùng ngắt: viên ngọc đầu kích bên tay phải. */
  hac_long_dia_tam_e: { height: 3.1, radius: 0.9, parts: [['body', -0.78, 1.3, -0.42, 0.78, 2.45, 0.42], ['head', -0.3, 2.36, -0.8, 0.3, 3.08, 0.28], ['legs', -0.52, 0, -0.42, 0.52, 1.4, 0.4]], cut: [0.7, 2.45, -0.95, 1.16, 2.98, -0.45] },
};
