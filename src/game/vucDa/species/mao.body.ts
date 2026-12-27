import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong mao.ts (vùng ngắt đo ở thế lấy đà). */
export const BODIES: Record<string, MobBody> = {
  /** Miêu Giấy. Vùng ngắt: nếp gấp sáng sau gáy, xoè rộng khi thân ép mỏng. */
  mao_n1: { height: 1, radius: 0.42, parts: [['body', -0.22, 0.28, -0.46, 0.22, 0.72, 0.44], ['head', -0.23, 0.6, -0.68, 0.23, 1.02, -0.3], ['legs', -0.22, 0, -0.36, 0.22, 0.4, 0.38], ['tail', -0.07, 0.22, 0.4, 0.13, 0.98, 0.82]], cut: [-0.3, 0.66, -0.4, 0.3, 1.14, -0.1] },
  /** Ngư Trăng. Vùng ngắt: đuôi trăng bạc. */
  mao_n2: { height: 1.1, radius: 0.5, fly: 1.4, parts: [['body', -0.2, 0.04, -0.68, 0.2, 0.84, 0.46], ['crown', -0.09, 0.82, -0.46, 0.09, 1.12, 0.56], ['wing', 0.18, 0.34, -0.3, 0.73, 0.58, 0.46], ['wing', -0.73, 0.34, -0.3, -0.18, 0.58, 0.46]], cut: [-0.16, 0.1, 0.4, 0.16, 0.8, 1.05] },
  /** Rối Quạt Tím. Vùng ngắt: khớp quạt sáng ở tay phải. */
  mao_v1: { height: 2.2, radius: 0.55, parts: [['body', -0.44, 0.2, -0.42, 0.44, 1.5, 0.42], ['head', -0.22, 1.48, -0.2, 0.26, 2.02, 0.16], ['legs', -0.16, 0, -0.17, 0.16, 0.24, 0.1]], cut: [0.3, 1.48, -0.2, 0.64, 1.86, 0.1] },
  /** Liêm Ảnh. Vùng ngắt: đèn lồng treo dưới lưỡi hái. */
  mao_v2: { height: 2.3, radius: 0.7, parts: [['body', -0.46, 0.04, -0.42, 0.46, 1.78, 0.44], ['head', -0.18, 1.76, -0.2, 0.18, 2.25, 0.2]], cut: [0.62, 1.9, 0.1, 1.05, 2.38, 0.55] },
  /** Miêu Kính. Vùng ngắt: lõi bạc giữa gương trên lưng. */
  mao_e: { height: 2.95, radius: 0.9, parts: [['body', -0.5, 0.66, -1.06, 0.5, 1.72, 1.02], ['head', -0.42, 1.16, -1.6, 0.42, 2.1, -0.92], ['legs', -0.6, 0, -0.96, 0.6, 0.9, -0.3], ['legs', -0.58, 0, 0.34, 0.58, 0.9, 0.96], ['back', -0.62, 1.62, 0.02, 0.62, 2.88, 0.62]], cut: [-0.4, 1.82, -0.06, 0.4, 2.62, 0.3] },
};
