import type { BossBody, Box6 } from '../zodiac';

/**
 * Vùng trúng đạn của Thìn · Hắc Long Thiên Đồng; phải khớp hình trong hac_long_dia_tam.ts.
 * Gốc ở miệng giếng, cao ngang mặt sân; số đo lấy từ khung bao của lưới ở thế đứng (vai, cổ, đầu, hai tay chống bệ).
 * `solid` 0: rồng ở trong giếng, thành giếng đã chặn người.
 */
const TRUNK: [string, ...Box6][] = [
  ['head', -1.7, 14.6, -6.4, 1.7, 18, -1], ['jaw', -1.3, 13, -5.8, 1.3, 14.6, -3], ['neck', -1.2, 10.8, -3, 1.2, 14.6, -0.6],
  ['armor', -3.3, 4.2, -4.4, 3.3, 10.2, -2.4], ['body', -3.2, 0, -2.6, 3.2, 10.9, 2],
  ...([1, -1] as const).flatMap((s) => ([['arm', 2.8, 8.1, -4, 6.6, 11, 0.2], ['arm', 6.4, 7.2, -6.2, 9.9, 11.2, -2.9], ['arm', 7.3, 2.3, -10, 10.2, 7.4, -5.2], ['hand', 7.3, 0, -12.3, 10.6, 2.5, -8.1]] as [string, ...Box6][])
    .map(([id, a, y, z, b, Y, Z]): [string, ...Box6] => (s > 0 ? [id, a, y, z, b, Y, Z] : [id, -b, y, z, -a, Y, Z]))),
];
export const BODY: BossBody = {
  solid: 0,
  phases: [
    // Pha 1: khớp vuốt phải, lúc giáp mở tay phải giơ ra trước ngực
    { height: 19.5, parts: TRUNK, weak: [[3.55, 3.35, -15.2, 5.55, 5.35, -13.3]] },
    // Pha 2: hầu châu dưới hàm, lúc giáp mở rồng ngửa cổ
    { height: 19.5, parts: TRUNK, weak: [[-0.75, 12.1, -3.4, 1.25, 14.05, -1.6]] },
    // Pha 3: lõi mặt trời giữa ngực; chốt là hai khuyên móc xích trên giáp ngọc (k1 bên trái con rồng)
    { height: 19.5, parts: TRUNK, weak: [[-1.35, 5.65, -4.1, 1.35, 8.35, -2.6]], locks: { k1: [[-2.65, 5.95, -4.85, -0.95, 7.65, -3.7]], k2: [[0.95, 5.95, -4.85, 2.65, 7.65, -3.7]] } },
  ],
};
