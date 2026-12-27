import type { MobBody } from '../zodiac';

/** Vùng trúng đạn của năm loài quái đi cùng boss này; phải khớp hình trong ty_rat.ts (vùng ngắt đo ở thế lấy đà). */
export const BODIES: Record<string, MobBody> = {
  /** Chuột Khoan. Vùng ngắt: đuôi khoan sáng, dựng qua lưng lúc lấy đà. */
  ty_rat_n1: { height: 0.95, radius: 0.42, parts: [['body', -0.29, 0.2, -0.36, 0.29, 0.76, 0.5], ['head', -0.2, 0.28, -0.88, 0.2, 0.72, -0.34], ['legs', -0.34, 0, -0.44, 0.34, 0.3, 0.42], ['tail', -0.15, 0.36, 0.48, 0.15, 0.94, 1.25]], cut: [-0.2, 0.6, 0.04, 0.2, 1.38, 0.52] },
  /** Đèn Vong. Vùng ngắt: bấc lửa ma trong miệng đèn. */
  ty_rat_n2: { height: 1.2, radius: 0.5, fly: 1.4, parts: [['body', -0.36, 0.2, -0.36, 0.36, 0.86, 0.36], ['head', -0.5, 0.8, -0.48, 0.5, 1.16, 0.48]], cut: [-0.26, 0.26, -0.44, 0.26, 0.92, 0.2] },
  /** Phu Chuông. Vùng ngắt: dùi đồng giơ trên đầu. */
  ty_rat_v1: { height: 2.2, radius: 0.55, parts: [['body', -0.4, 0.86, -0.26, 0.4, 1.64, 0.32], ['head', -0.27, 1.5, -0.5, 0.27, 2.16, 0.06], ['legs', -0.32, 0, -0.26, 0.32, 0.9, 0.34], ['arm', 0.24, 0.38, -0.72, 0.6, 1.5, 0.1], ['arm', -0.52, 0.3, -0.3, -0.26, 1.5, 0.14]], cut: [0.1, 2.16, -0.56, 0.7, 2.64, -0.08] },
  /** Quan Tài Bách Cước. Vùng ngắt: hai bản lề đỏ ở mép trước nắp hòm. */
  ty_rat_v2: { height: 2.05, radius: 0.95, parts: [['body', -0.48, 0.68, -0.98, 0.48, 1.5, 0.94], ['stone', -0.36, 0.9, 0.9, 0.36, 2.02, 1.16], ['legs', -0.94, 0, -0.86, -0.56, 1.5, 0.86], ['legs', 0.56, 0, -0.86, 0.94, 1.5, 0.86]], cut: [-0.52, 0.94, -1.12, 0.52, 1.36, -0.72] },
  /** Chuột chũi Cắt Cầu. Vùng ngắt: hai mấu kéo lóe sáng, giơ ngang mặt lúc lấy đà. */
  ty_rat_e: { height: 2.9, radius: 0.95, parts: [['body', -0.88, 0.7, -0.62, 0.88, 2.86, 1.05], ['head', -0.44, 1.5, -1.6, 0.44, 2.36, -0.56], ['legs', -0.7, 0, -0.2, 0.7, 0.75, 0.6], ['arm', 0.4, 0.95, -1.15, 0.95, 2.2, 0.2], ['arm', -0.95, 0.95, -1.15, -0.4, 2.2, 0.2]], cut: [-0.92, 1.68, -1.5, 0.92, 2.2, -0.96] },
};
