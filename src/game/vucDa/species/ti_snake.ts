import type { SpeciesDef } from '../zodiac';
import { DA, khop, khoanh, loai, Nan, nung, so, xoChan, type Vong, type XYZ } from './khungA';

/**
 * Tầng Tỵ: đàn của Xà Hậu. Da ướt lục bảo và than, yếm vảy vàng xếp bậc như bụng boss, đai đồng chạm, ngọc lục, lụa đỏ sẫm; dịch độc sáng lục.
 * Vùng ngắt chiêu của từng loài nằm sẵn trong ti_snake.body.ts: lúc báo đòn, khối sáng đưa đúng vào vùng đó.
 */
const JADE = 0x1b4a3e, JADE2 = 0x2a5a4b, JADE3 = 0x4c7466, INK = 0x14272c, THAN = 0x1e2a2e, DONG = 0x7a5b34, VANG = 0xb48a3e, SANG = 0xeccb82, NGA = 0xd9cda8, NGA2 = 0xb7a982, DO = 0x7d2532, DO2 = 0x9c3a3c, SAN = 0xb8483a, TIA = 0x40283a, TIA2 = 0x5d3a4c, LA = 0x4d6a34, LA2 = 0x6f8440;
const LUC = 0x7dff6a, LUC2 = 0xb2f87c, MAT = nung(0x8cff7a, 1.9), KHE = nung(0x4fae4a, 0.8), TOI = 0x0c1214;
const CHAT = { uot: [JADE2, JADE3, TIA, TIA2, DO2], vay: [JADE, INK, NGA, NGA2], kim: [DONG, VANG, SANG], vai: [DO], go: [LA, LA2] };
const TAU = Math.PI * 2;
/** Yếm vảy vàng xếp bậc từ `a` xuống `b` (dấu chung của đàn, theo bụng Xà Hậu). */
const yem = (q: Nan, vong: Vong[], n: number, tu: number, den: number, dai: number, rong: number, xuoi: 1 | -1, goc = 90) => q.ngoi(vong, { hang: n, cot: 1, tu, den, goc: [goc, goc], dai, rong, day: 0.025, mau: [VANG, DONG], vien: SANG, xuoi, venh: 0.1 });
/** Dải lụa đỏ buông. */
const lua = (q: Nan, at: XYZ, dai: number, rong: number, ngang: number, sau: number) => q.vai((t) => (t > 0.75 ? SANG : DO), 1, 4, (u, v) => [at[0] + (u - 0.5) * rong * (1 - v * 0.35) + ngang * v, at[1] - dai * v, at[2] + sau * v + Math.sin(v * 5 + at[0] * 9) * 0.04 + (u - 0.5) * 0.02], 0.014);
/** Mắt rắn: hốc tối, tròng lục, con ngươi dọc. */
const mat = (q: Nan, at: XYZ, r: number, xoay: number) => q.dat(at, [0, xoay, 0], 1, (w) => w.hon(TOI, [0, 0, r * 0.2], [r * 1.4, r * 0.9, r * 0.7], [0, 0, 0.35], 0, 0).hon(MAT, [0, 0, -r * 0.1], [r * 1.15, r * 0.5, r * 0.6], [0, 0, 0.35], 0, 0).hop(TOI, r * 0.13, r * 0.95, r * 0.2, [0, 0, -r * 0.62]));

/** N1 Cóc Túi: cóc bè ngồi chồm, lưng lợp vảy đồng và mụn độc; bìu họng trong suốt phồng hai nhịp. */
const cocTui = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.5, sang: [1.0, 1.8],
  nan(sang) {
    const T: Vong[] = [[0, 0.24, 0.44, 0.12, 0.1], [0, 0.32, 0.26, 0.32, 0.24], [0, 0.42, 0.0, 0.36, 0.29], [0, 0.52, -0.16, 0.29, 0.22], [0, 0.6, -0.24, 0.2, 0.12]], m = new Nan().khoi((_t, ny) => (ny < -0.2 ? NGA2 : ny > 0.55 ? JADE : JADE2), T, { n: 10, min: 2, meo: 0.05 });
    m.ngoi(T, { hang: 3, cot: 3, tu: 0.8, den: 0.2, goc: [40, 140], dai: 0.25, rong: 0.21, day: 0.035, mau: [INK, JADE, VANG], vien: VANG, xuoi: -1, venh: 0.2 });
    m.doi((q) => { for (let i = 0; i < 3; i++) q.hon(i % 2 ? KHE : JADE3, [0.29 + so(i, 2) * 0.05, 0.36 + (i % 2) * 0.13, 0.26 - i * 0.12], 0.055 + so(i, 5) * 0.02); });
    // Đầu bè: môi dày, mắt lồi có mí đồng, mõm cười rộng
    const d = new Nan().khoi((_t, ny) => (ny < -0.3 ? NGA2 : JADE2), [[0, 0.0, 0.14, 0.24, 0.12], [0, 0.03, -0.04, 0.3, 0.13], [0, 0.01, -0.2, 0.25, 0.095], [0, -0.01, -0.3, 0.13, 0.06]], { n: 10, meo: 0.03 }).khoi(DO2, [[0.29, -0.06, -0.02, 0.03], [0.24, -0.05, -0.2, 0.032], [0.1, -0.045, -0.32, 0.034], [-0.1, -0.045, -0.32, 0.034], [-0.24, -0.05, -0.2, 0.032], [-0.29, -0.06, -0.02, 0.03]], { n: 5, ngang: [0, 1, 0], meo: 0 }).vay(VANG, SANG, [0, 0.13, 0.06], [0, 0.02, -0.26], [0, 1, -0.2], 0.15, 0.035);
    d.doi((q) => { q.hon(JADE, [0.17, 0.13, -0.08], [0.115, 0.105, 0.115], [0, 0, 0], 0, 0.02); mat(q, [0.2, 0.145, -0.15], 0.07, -0.45); q.vay(VANG, SANG, [0.18, 0.24, 0.03], [-0.03, -0.05, -0.23], [0.45, 1, -0.2], 0.2, 0.03).gai(NGA, [[0.12, -0.05, -0.3], [0.125, -0.13, -0.31]], 0.02, 4); });
    const s = new Nan(true).hon((_t, ny) => (ny > 0.3 ? LUC2 : LUC), [0, 0, 0], [0.165, 0.15, 0.15], [0, 0, 0], 1, 0.02), v = new Nan(); for (const i of [-1, 1]) v.khoi(JADE, [[i * 0.03, 0.155, -0.02, 0.012], [i * 0.1, 0.06, -0.135, 0.011], [i * 0.1, -0.06, -0.135, 0.01], [i * 0.02, -0.15, -0.02, 0.008]], { n: 4, meo: 0 });
    const truoc = new Nan().doi((q) => { q.khoi(JADE2, [[0.27, 0.42, -0.08, 0.1], [0.36, 0.24, -0.12, 0.075], [0.33, 0.07, -0.2, 0.05]], { n: 7, min: 2 }).khoi((t) => (t < 0.3 || t > 0.7 ? SANG : DONG), [[0.355, 0.19, -0.14, 0.075], [0.355, 0.18, -0.145, 0.085], [0.345, 0.12, -0.17, 0.08], [0.343, 0.11, -0.175, 0.07]], { n: 7, meo: 0 }); for (let i = -1; i <= 1; i++) q.khoi(JADE3, [[0.33, 0.05, -0.2, 0.035, 0.03], [0.33 + i * 0.07, 0.022, -0.32, 0.018], [0.33 + i * 0.085, 0.024, -0.36, 0.028, 0.022]], { n: 4, meo: 0 }); });
    const sau = new Nan().doi((q) => { q.khoi(JADE2, [[0.22, 0.34, 0.34, 0.13, 0.13], [0.33, 0.33, 0.12, 0.12, 0.14], [0.36, 0.24, 0.0, 0.07, 0.08]], { n: 7, min: 2 }).khoi(JADE, [[0.36, 0.25, 0.0, 0.07], [0.34, 0.1, 0.26, 0.05], [0.33, 0.04, 0.3, 0.05, 0.04]], { n: 6 }); q.vay(INK, VANG, [0.4, 0.42, 0.26], [0.03, -0.12, -0.22], [1, 0.4, 0], 0.2, 0.03).phien(JADE3, DO2, [[-0.05, 0.14], [0.05, 0.14], [0.11, -0.16], [0.045, -0.11], [0, -0.2], [-0.045, -0.11], [-0.09, -0.15]], 0.035, { at: [0.33, 0.018, 0.16], rot: [Math.PI / 2, 0, 0] }); });
    const tui = khop([0, 0.495, -0.345], s.luoi(sang), v.luoi(DA())), dau = khop([0, 0.68, -0.14], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tui), l0 = truoc.luoi(DA()), l1 = sau.luoi(DA());
    return { goc: [than, l0, l1], nodes: { than, dau, tui, l0, l1 } };
  },
  dong(n, e) {
    const nhay = Math.max(0, Math.sin(e.g * TAU - 0.5)), danh = Math.max(0, e.a), phong = e.w * (0.72 + 0.28 * Math.abs(Math.sin(e.w0 * TAU)));
    n.than.position.set(0, nhay * 0.1 * e.r + e.b * 0.008 - e.s * 0.03, -danh * 0.12 - e.h * 0.05); n.than.rotation.set(Math.cos(e.g * TAU) * 0.1 * e.r + e.w * 0.03 - e.h * 0.1, 0, e.lao * 0.1);
    n.dau.rotation.set(e.w * 0.16 + e.b * 0.02 - e.h * 0.25 + danh * 0.3 - e.s * 0.25, Math.sin(e.t * 0.8) * 0.12 * e.o * (1 - e.w), 0); n.tui.scale.set(0.72 + e.b * 0.05 + phong * 0.36 - e.h * 0.2, 0.7 + e.b * 0.05 + phong * 0.36 - e.h * 0.2, 0.72 + phong * 0.36 - e.h * 0.2);
    xoChan(n.l0, 0.42, e.g, 0.17, 0.1, e, 0, 0, 0.5); xoChan(n.l1, 0.34, e.g + 0.2, 0.17, 0.12, e, 0, 0, 0.5);
  },
});

/** N2 Rết San Hô: rết đốt than khoanh vàng, nửa trước dựng lên, hai nhánh râu san hô cúi xuống gõ đất. */
const retSanHo = loai({
  chat: CHAT, mau: 0xff7a55, do: -1, goc: 1.45, sang: [1.0, 2.0],
  nan(sang) {
    const T: Vong[] = [[0, 0.84, -0.1, 0.11, 0.1], [0, 0.62, -0.1, 0.13, 0.1], [0, 0.36, -0.02, 0.145, 0.105], [0, 0.2, 0.2, 0.15, 0.1], [0, 0.17, 0.48, 0.14, 0.095], [0, 0.2, 0.74, 0.1, 0.075], [0, 0.34, 0.92, 0.055, 0.045]], m = new Nan().khoi(khoanh(THAN, DONG, 13), T, { n: 8, min: 2, meo: 0.02 });
    // Mỗi đốt một phiến lưng than viền vàng, yếm vàng ở đoạn dựng
    m.ngoi(T, { hang: 8, cot: 1, tu: 0.02, den: 0.9, goc: [90, 90], dai: 0.21, rong: 0.31, day: 0.04, mau: [INK, INK, JADE], vien: VANG, venh: 0.22 }); yem(m, T, 4, 0.05, 0.36, 0.12, 0.17, 1, -90);
    m.doi((q) => { for (let i = 0; i < 4; i++) q.khoi((t) => (t > 0.5 ? SAN : VANG), [[0.1, 0.74 - i * 0.12, -0.11 + i * 0.015, 0.022], [0.25, 0.76 - i * 0.12, -0.17, 0.018], [0.29, 0.64 - i * 0.11, -0.27, 0]], { n: 4, meo: 0 }); q.gai(SAN, [[0.02, 0.33, 0.9], [0.1, 0.5, 0.98], [0.09, 0.68, 0.92]], 0.03, 4); });
    // Đầu dẹt, càng độc, mắt lục
    const d = new Nan().khoi((_t, ny) => (ny > 0.3 ? INK : THAN), [[0, 0.0, 0.08, 0.1, 0.07], [0, 0.03, -0.04, 0.155, 0.085], [0, 0.0, -0.17, 0.12, 0.06], [0, -0.01, -0.22, 0.05, 0.03]], { n: 8, meo: 0.02 }).vay(VANG, SANG, [0, 0.1, 0.05], [0, -0.03, -0.24], [0, 1, 0], 0.17, 0.03);
    d.doi((q) => { mat(q, [0.115, 0.035, -0.12], 0.042, -0.6); q.gai((t) => (t > 0.55 ? TOI : SAN), [[0.1, -0.03, -0.12], [0.19, -0.06, -0.24], [0.13, -0.09, -0.34], [0.03, -0.1, -0.35]], 0.042, 5); });
    const r = new Nan().doi((q) => { q.ong(SAN, [[0.05, 0, 0], [0.09, 0.12, -0.01], [0.07, 0.26, 0]], 0.026, 0.016, 5, 2).ong(SAN, [[0.09, 0.12, -0.01], [0.15, 0.2, 0.03]], 0.018, 0.013, 4, 1).ong(SAN, [[0.085, 0.19, 0], [0.03, 0.27, -0.04]], 0.015, 0.012, 4, 1).ong(SAN, [[0.13, 0.17, 0.02], [0.135, 0.25, -0.03]], 0.012, 0.01, 4, 1); });
    const s = new Nan(true).doi((q) => { for (const p of [[0.07, 0.3, 0], [0.155, 0.22, 0.035], [0.022, 0.3, -0.05], [0.135, 0.28, -0.04]] as XYZ[]) q.hon((_t, ny) => (ny > 0 ? 0xffd9b8 : 0xff7a55), p, [0.032, 0.045, 0.032], [0, 0, 0], 0, 0); });
    const chanR = (le: number) => { const q = new Nan(); for (let i = 0; i < 6; i++) { const k = (i + le) % 2 ? 1 : -1, z = 0.08 + i * 0.13; q.khoi((t) => (t < 0.4 ? VANG : SAN), [[k * 0.1, 0.18, z, 0.03], [k * 0.27, 0.25, z - 0.01, 0.022], [k * 0.36, 0.12, z - 0.02, 0.017], [k * 0.41, 0, z - 0.03, 0.006]], { n: 5, meo: 0 }); } return q.luoi(DA()); };
    const rau = khop([0, 0.88, -0.18], r.luoi(DA()), s.luoi(sang)), dau = khop([0, 0.86, -0.12], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, rau), l0 = chanR(0), l1 = chanR(1);
    return { goc: [than, l0, l1], nodes: { than, dau, rau, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), go = Math.abs(Math.sin(e.w0 * Math.PI * 4)) * e.w;
    n.than.position.set(0, e.b * 0.004, -danh * 0.08); n.than.rotation.set(0, c * 0.1 * e.r + Math.sin(e.t * 1.6) * 0.05 * e.o * (1 - e.w), c * 0.03 * e.r + e.lao * 0.08);
    n.dau.rotation.set(-e.w * 0.18 - danh * 0.45 - e.h * 0.35 + e.b * 0.04 + Math.max(0, -e.a) * 0.3 - e.s * 0.3, -c * 0.12 * e.r + e.lao * 0.2, 0);
    n.rau.position.y = 0.88 - e.w * 0.08; n.rau.rotation.set(-0.35 + e.b * 0.05 - e.w * (2.02 + go * 0.12) + Math.max(0, -e.a) * 0.3 - danh * 0.6, -n.than.rotation.y, Math.sin(e.t * 2.3) * 0.1 * e.o * (1 - e.w) + e.lao * 0.25);
    xoChan(n.l0, 0.25, e.g, 0.09, 0.05, e, 0, 0, 0.5); xoChan(n.l1, 0.25, e.g + 0.5, 0.09, 0.05, e, 0, 0, 0.5);
  },
});

/** Một bầu nắp ấm treo dưới quai, miệng ở gốc toạ độ; `r` phình, `cao` dài. Phần bụng sáng do nơi gọi thêm. */
const bau = (q: Nan, r: number, cao: number) => {
  q.tien((t) => (t < 0.5 ? DO2 : VANG), [[r * 0.5, -cao * 0.34], [r * 0.42, -cao * 0.2], [r * 0.5, -cao * 0.08], [r * 0.72, -cao * 0.03], [r * 0.62, 0.0]], 9).vay(DO, SANG, [0, 0.05, r * 0.5], [0, 0.1, -r * 1.25], [0, 1, 0.1], r * 1.5, 0.03); q.khoi(LA, [[0, 0.12, r * 0.6, 0.018], [0, 0.1, r * 0.2, 0.022], [0, 0.03, 0, 0.026]], { n: 5 });
  for (let i = 0; i < 4; i++) { const g = (i / 4) * TAU + 0.4, x = Math.sin(g), z = Math.cos(g); q.khoi(i % 2 ? JADE : DO2, [[x * r * 0.48, -cao * 0.3, z * r * 0.48, 0.018, 0.03], [x * r * 1.0, -cao * 0.62, z * r * 1.0, 0.02, 0.032], [x * r * 0.72, -cao * 0.88, z * r * 0.72, 0.018, 0.026], [0, -cao * 1.0, 0, 0]], { n: 4, meo: 0 }); }
};
const bungBau = (r: number, cao: number): [number, number][] => [[0, -cao * 0.97], [r * 0.7, -cao * 0.86], [r * 0.97, -cao * 0.63], [r * 0.72, -cao * 0.42], [r * 0.46, -cao * 0.29]];

/** V1 Bình Nhân: quỷ cây nắp ấm đội nắp đỏ, hai tay xách hai bầu dịch; báo đòn thì nâng riêng một bầu lên trước ngực. */
const binhNhan = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.45, sang: [1.0, 1.75],
  nan(sang) {
    const T: Vong[] = [[0, 0.78, 0.02, 0.17, 0.14], [0, 1.0, 0, 0.14, 0.12], [0, 1.24, 0, 0.21, 0.15], [0, 1.44, 0, 0.26, 0.14], [0, 1.54, 0, 0.1, 0.1]], m = new Nan().khoi((_t, _n, k) => (k % 3 ? JADE2 : LA), T, { n: 9, min: 2, meo: 0.06 });
    yem(m, T, 4, 0.72, 0.2, 0.17, 0.24, -1); m.khe(KHE, T, [[0.75, 40], [0.6, 28], [0.45, 42], [0.3, 30]], 0.05, 1.07).khe(KHE, T, [[0.7, 142], [0.55, 152], [0.4, 138]], 0.05, 1.07);
    // Váy lá hai lớp, đai đồng, lụa đỏ, vai lá
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const g = ((i + r * 0.5) / 6) * TAU, x = Math.sin(g), z = Math.cos(g); m.vay([LA, JADE, LA2][(i + r) % 3], r ? LA2 : JADE3, [x * 0.16, r ? 0.98 : 0.88, z * 0.14], [x * (r ? 0.13 : 0.17), r ? -0.3 : -0.42, z * (r ? 0.12 : 0.15)], [x, 0.35, z], 0.26, 0.025); }
    m.khoi((t) => (t < 0.28 || t > 0.72 ? SANG : DONG), [[0, 0.93, 0.01, 0.18, 0.16], [0, 0.95, 0.01, 0.2, 0.18], [0, 1.03, 0, 0.19, 0.17], [0, 1.05, 0, 0.17, 0.15]], { n: 10, meo: 0 }).hon(MAT, [0, 0.99, -0.18], [0.045, 0.045, 0.03], [0, 0, 0], 0, 0); lua(m, [0.03, 0.94, -0.19], 0.5, 0.11, 0.03, -0.06);
    m.doi((q) => { q.vay(LA2, LA, [0.13, 1.52, 0.0], [0.3, 0.02, 0.02], [0.2, 1, 0], 0.32, 0.04).vay(INK, VANG, [0.17, 1.5, 0], [0.22, -0.12, 0], [0.6, 1, 0], 0.26, 0.04).gai(LA, [[0.2, 1.52, 0.06], [0.34, 1.7, 0.12], [0.44, 1.66, 0.08], [0.4, 1.58, 0.06]], 0.025, 4, 2); });
    // Tay trái xách bầu thấp (dịch nguội)
    m.khoi((t) => (Math.floor(t * 7) % 3 ? LA : JADE2), [[-0.24, 1.46, 0, 0.08], [-0.41, 1.2, 0.03, 0.055], [-0.4, 0.98, -0.12, 0.045]], { n: 6, min: 2 }); m.dat([-0.4, 0.93, -0.13], [0, 0.3, 0], 1, (q) => { bau(q, 0.15, 0.5); q.tien((t) => (t < 0.35 ? LA2 : DO2), bungBau(0.15, 0.5), 9); });
    // Đầu: họng ấm loe, mắt lục, nắp đỏ vành vàng
    const d = new Nan().khoi((t) => (t > 0.7 ? LA2 : JADE2), [[0, -0.04, 0, 0.08], [0, 0.1, -0.01, 0.13, 0.13], [0, 0.24, -0.01, 0.165, 0.155], [0, 0.36, 0, 0.32, 0.29]], { n: 10, meo: 0.03 }).khoi(TOI, [[0.09, 0.07, -0.13, 0.012], [0, 0.05, -0.155, 0.026], [-0.09, 0.07, -0.13, 0.012]], { n: 5, ngang: [0, 1, 0] });
    d.dat([0, 0.37, 0.01], [0.13, 0, 0], 1, (q) => { q.tien((t) => (t < 0.3 ? SANG : t < 0.45 ? VANG : DO), [[0.36, -0.05], [0.43, -0.035], [0.43, 0.01], [0.3, 0.07], [0.04, 0.13]], 12, [0, 0, 0], [0, 0, 0], 0.04); for (let i = 0; i < 6; i++) { const g = (i / 6) * TAU; q.vay(i % 2 ? DO2 : DO, VANG, [Math.sin(g) * 0.07, 0.135, Math.cos(g) * 0.07], [Math.sin(g) * 0.29, -0.09, Math.cos(g) * 0.29], [Math.sin(g) * 0.2, 1, Math.cos(g) * 0.2], 0.17, 0.02); } q.gai(LA2, [[0, 0.1, 0], [0.03, 0.24, 0.02], [0.13, 0.27, 0.03], [0.15, 0.2, 0.02]], 0.035, 5, 2); });
    d.doi((q) => { mat(q, [0.07, 0.17, -0.13], 0.042, -0.4); q.vay(INK, VANG, [0.015, 0.225, -0.15], [0.13, 0.05, 0.05], [0.2, 0.3, -1], 0.06, 0.02).gai(NGA, [[0.04, 0.065, -0.155], [0.045, -0.01, -0.165]], 0.015, 4).ong(SANG, [[0.38, 0.33, 0], [0.38, 0.2, 0]], 0.007, 0.007, 3, 1).hon(MAT, [0.38, 0.17, 0], [0.024, 0.045, 0.024], [0, 0, 0], 0, 0); });
    const a = new Nan().khoi((t) => (Math.floor(t * 7) % 3 ? LA : JADE2), [[0, 0, 0, 0.08], [0.17, -0.22, 0.02, 0.055], [0.2, -0.42, -0.12, 0.045]], { n: 6, min: 2 }).hon(JADE2, [0.2, -0.43, -0.13], 0.055).vong(SANG, 0.055, 0.016, [0.195, -0.36, -0.08], [1.3, 0, 0], 8, 4);
    const b = new Nan(); bau(b, 0.21, 0.63); const s = new Nan(true).tien((t) => (t < 0.55 ? LUC : LUC2), bungBau(0.205, 0.63), 11);
    const cx = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { q.khoi((t) => (Math.floor(t * 8) % 3 ? LA : JADE2), [[0.09, 0.86, 0, 0.09], [0.16, 0.48, -0.03, 0.07], [0.15, 0.12, 0.02, 0.055], [0.15, 0.03, 0.01, 0.08, 0.075]], { n: 7, min: 2 }).vay(INK, VANG, [0.16, 0.56, -0.06], [0, -0.3, 0.0], [0.1, 0, -1], 0.17, 0.035); for (let i = -1; i <= 1; i++) q.gai((t) => (t > 0.6 ? NGA : LA), [[0.15 + i * 0.03, 0.06, 0], [0.15 + i * 0.075, 0.07, -0.11], [0.15 + i * 0.1, 0.0, -0.2]], 0.042, 5); q.gai(LA, [[0.15, 0.05, 0.02], [0.16, 0.04, 0.1], [0.16, 0, 0.16]], 0.035, 4); }).luoi(DA());
    const b0 = khop([0.2, -0.43, -0.13], b.luoi(DA()), s.luoi(sang)), tay = khop([0.24, 1.46, 0], a.luoi(DA()), b0), dau = khop([0, 1.56, 0], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tay), l0 = cx(1), l1 = cx(-1);
    b0.rotation.order = 'ZYX'; return { goc: [than, l0, l1], nodes: { than, dau, tay, b0, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), x = e.w * 1.32 + e.h * 0.35 + danh * 1.2 + keo * 0.5 + c * 0.12 * e.r, z = -e.w * 0.9 + keo * 0.3 - danh * 0.5 + e.b * 0.02;
    n.than.position.set(c * 0.02 * e.r, Math.abs(c) * 0.02 * e.r + e.b * 0.006, -danh * 0.08 - e.h * 0.05); n.than.rotation.set(-e.r * 0.05 - e.h * 0.12 - danh * 0.08, c * 0.07 * e.r + danh * 0.2 - keo * 0.2, c * 0.04 * e.r + e.lao * 0.09);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.12 - e.h * 0.2 - e.s * 0.35, Math.sin(e.t * 0.8) * 0.15 * e.o * (1 - e.w), -c * 0.05 * e.r + e.lao * 0.2); n.tay.rotation.set(x, 0, z);
    n.b0.rotation.set(-x - e.h * 1.5 - danh * 0.6 + Math.sin(e.t * 2.2) * 0.05 * e.o, 0, -z + Math.sin(e.t * 1.7) * 0.05 * e.o, 'ZYX'); n.b0.scale.setScalar(1 + e.w * 0.03 + e.rung * 0.012);
    xoChan(n.l0, 0.86, e.g, 0.2, 0.1, e, 0, 0, 0.55); xoChan(n.l1, 0.86, e.g + 0.5, 0.2, 0.1, e, 0, 0, 0.55);
  },
});

/** V2 Đỉa Tam Chi: khối chân sên ướt bò sát đất, ba cổ đỉa yếm vàng; cổ giữa há miệng răng tròn, trong họng sáng. */
const diaTamChi = loai({
  chat: CHAT, mau: LUC, do: -1, goc: 1.35, sang: [1.0, 1.7],
  nan(sang) {
    // Chân sên: gò thấp, riềm gợn sát đất
    const m = new Nan().vai((t, _n, k) => (t > 0.85 ? JADE : t > 0.55 ? (k % 2 ? TIA2 : TIA) : k % 3 ? TIA : INK), 18, 5, (u, v) => { const g = u * TAU, r = 0.1 + v * 0.53 + Math.sin(g * 6) * 0.085 * v * v, h = 0.74 * (1 - v ** 1.35) + 0.02; return [Math.sin(g) * r, h + Math.sin(g * 3 + v * 5) * 0.02 * (1 - v), Math.cos(g) * r * 1.02]; }, 0.035);
    for (let i = 0; i < 7; i++) { const g = (i / 7) * TAU + 0.45; m.vay(i % 2 ? INK : JADE, VANG, [Math.sin(g) * 0.29, 0.66, Math.cos(g) * 0.29], [Math.sin(g) * 0.24, -0.33, Math.cos(g) * 0.24], [Math.sin(g), 0.8, Math.cos(g)], 0.27, 0.04); m.hon(i % 2 ? KHE : TIA2, [Math.sin(g + 0.4) * 0.52, 0.26, Math.cos(g + 0.4) * 0.52], 0.05 + so(i, 4) * 0.03); }
    m.khoi((t) => (t < 0.3 || t > 0.7 ? SANG : DONG), [[0, 0.62, 0.03, 0.3, 0.29], [0, 0.65, 0.03, 0.33, 0.32], [0, 0.72, 0.03, 0.3, 0.29], [0, 0.74, 0.03, 0.26, 0.25]], { n: 12, meo: 0 });
    /** Một cổ đỉa: ống khoanh, yếm vàng phía trước, môi tròn, vành răng quay vào. */
    const co = (T: Vong[], r: number, chinh: boolean) => {
      const q = new Nan().khoi((t, ny) => (Math.floor(t * 15) % 3 === 0 ? INK : ny > 0.4 ? TIA2 : TIA), T, { n: 9, min: 2, meo: 0.03 }); yem(q, T, chinh ? 6 : 5, 0.1, 0.62, 0.21, chinh ? 0.27 : 0.21, 1); const L = T[T.length - 1], K = T[T.length - 2], ng = Math.atan2(L[1] - K[1], -(L[2] - K[2]));
      q.dat([L[0], L[1], L[2]], [ng, 0, 0], 1, (w) => { w.tien((t) => (t < 0.35 ? TIA2 : t < 0.7 ? DO2 : TOI), [[r * 0.8, -0.05], [r * 1.12, 0.03], [r * 1.08, 0.08], [r * 0.8, 0.09], [r * 0.6, 0.0]], 11, [0, 0, 0], [-Math.PI / 2, 0, 0]); for (let i = 0; i < (chinh ? 9 : 7); i++) { const g = (i / (chinh ? 9 : 7)) * TAU; w.gai(NGA, [[Math.sin(g) * r * 0.92, Math.cos(g) * r * 0.92, -0.07], [Math.sin(g) * r * 0.5, Math.cos(g) * r * 0.5, -0.12]], r * 0.17, 4); } if (!chinh) w.hon(KHE, [0, 0, -0.01], [r * 0.55, r * 0.55, 0.03], [0, 0, 0], 0, 0); w.doi((x) => { mat(x, [r * 0.8, r * 0.62, 0.05], r * 0.24, -0.7); }); });
      return q;
    };
    const G: Vong[] = [[0, -0.12, 0, 0.21, 0.2], [0, 0.35, 0.1, 0.17, 0.17], [0, 0.86, 0.14, 0.15, 0.15], [0, 1.16, -0.04, 0.15, 0.15], [0, 0.9, -0.24, 0.15, 0.15], [0, 0.7, -0.36, 0.16, 0.16], [0, 0.62, -0.5, 0.18, 0.18]], P: Vong[] = [[0, -0.1, 0, 0.16, 0.15], [0.17, 0.25, 0.04, 0.135], [0.33, 0.6, 0.04, 0.115], [0.4, 0.88, -0.08, 0.11], [0.4, 0.92, -0.28, 0.115], [0.4, 0.84, -0.44, 0.13]];
    const mg = khop([0, 0.615, -0.51], new Nan(true).tien((t) => (t > 0.5 ? LUC2 : LUC), [[0.15, -0.02], [0.15, 0.05], [0.08, 0.1], [0, 0.12]], 10, [0, 0, 0], [-Math.PI / 2 - 0.52, 0, 0]).luoi(sang));
    const c2 = khop([0, 0.66, 0.04], co(G, 0.2, true).luoi(DA()), mg), c0 = khop([0.16, 0.6, 0.02], co(P, 0.14, false).luoi(DA())), c1 = khop([-0.16, 0.6, 0.02], co(P.map((v) => [-v[0], v[1], v[2], v[3], v[4]] as Vong), 0.14, false).luoi(DA()));
    const than = khop([0, 0, 0], m.luoi(DA())), tren = khop([0, 0, 0], c0, c1, c2);
    return { goc: [than, tren], nodes: { than, tren, c0, c1, c2, mg } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), l = e.o * (1 - e.w * 0.8);
    n.than.scale.set(1 - c * 0.035 * e.r + e.w * 0.03, 1 + c * 0.04 * e.r + e.b * 0.015, 1 + c * 0.06 * e.r); n.tren.position.set(0, (n.than.scale.y - 1) * 0.6, 0); n.tren.rotation.z = e.lao * 0.08;
    n.c2.rotation.set(e.w * 0.1 + Math.sin(e.t * 1.3) * 0.05 * l + keo * 0.25 - danh * 0.35 - e.h * 0.16 - e.d * 0.2, Math.sin(e.t * 0.9) * 0.14 * l, Math.sin(e.t * 1.1) * 0.05 * l + e.lao * 0.15);
    n.c0.rotation.set(Math.sin(e.t * 1.5 + 1) * 0.08 * l + e.w * 0.3 - e.h * 0.3 - danh * 0.3, -0.12 + Math.sin(e.t * 1.2) * 0.12 * l + e.w * 0.12, Math.sin(e.t * 1.4 + 2) * 0.07 * l - e.w * 0.2 + e.lao * 0.2 + e.d * 0.2); n.c1.rotation.set(Math.sin(e.t * 1.4 + 3) * 0.08 * l + e.w * 0.3 - e.h * 0.3 - danh * 0.3, 0.12 + Math.sin(e.t * 1.1 + 2) * 0.12 * l - e.w * 0.12, Math.sin(e.t * 1.6) * 0.07 * l + e.w * 0.2 + e.lao * 0.2 - e.d * 0.2);
    n.mg.scale.setScalar(0.8 + e.w * 0.3 + e.b * 0.04 + e.h * 0.15 + e.rung * 0.03);
  },
});

/** E Xà Y: hổ mang trắng ngà, thân cuộn dưới đất, mang bành yếm vàng, mão ngọc vành nguyệt; bình thuốc sáng đeo trước ngực. */
const xaY = loai({
  chat: CHAT, mau: LUC, do: 1, goc: 1.42, sang: [1.0, 1.75],
  nan(sang) {
    // Thân cuộn hai vòng, chóp đuôi vểnh, phiến lưng ngọc viền vàng
    const C: Vong[] = []; for (let i = 0; i <= 26; i++) { const u = i / 26, a = -0.6 + u * TAU * 1.75, R = 0.66 - Math.max(0, u - 0.5) * 0.62; C.push([Math.sin(a) * R, u < 0.12 ? 0.1 + (0.12 - u) * 1.2 : 0.2 + Math.max(0, u - 0.42) * 0.72, Math.cos(a) * R + 0.02, 0.03 + Math.min(1, u * 4.5) * 0.175]); }
    const k = new Nan().khoi((t, ny) => (Math.floor(t * 26) % 5 === 4 ? NGA2 : ny < -0.4 ? NGA2 : NGA), C, { n: 9, ngang: [0, 1, 0], meo: 0.02 });
    for (let i = 5; i < 25; i += 2) { const p = C[i], a = Math.atan2(p[0], p[2] - 0.02), x = Math.sin(a), z = Math.cos(a); k.vay(i % 4 === 1 ? JADE : VANG, i % 4 === 1 ? VANG : SANG, [p[0] + x * p[3] * 0.55, p[1] + p[3] * 0.82, p[2] + z * p[3] * 0.55], [x * 0.13, -0.24, z * 0.13], [x, 0.6, z], 0.24, 0.035); }
    // Thân dựng, mang bành, yếm vàng
    const T: Vong[] = [[0, 0.5, 0.16, 0.26, 0.25], [0, 0.95, 0.16, 0.24, 0.23], [0, 1.4, 0.08, 0.23, 0.2], [0, 1.72, 0.05, 0.42, 0.16], [0, 2.05, 0.03, 0.72, 0.13], [0, 2.38, 0, 0.74, 0.13], [0, 2.64, -0.05, 0.46, 0.16], [0, 2.76, -0.1, 0.18, 0.14]], m = new Nan().khoi((t, _n, i) => (t > 0.38 && t < 0.97 && i % 6 !== 2 && i % 6 !== 3 ? (i % 6 === 0 || i % 6 === 5 ? INK : JADE) : NGA), T, { n: 12, min: 2, meo: 0.015 });
    yem(m, T, 10, 0.1, 0.88, 0.25, 0.42, 1);
    m.doi((q) => { for (let i = 0; i < 5; i++) { const y = 1.64 + i * 0.2, w = [0.36, 0.6, 0.7, 0.74, 0.58][i]; q.vay(i % 2 ? VANG : JADE3, SANG, [w * 0.52, y, -0.085], [w * 0.56, 0.14, 0.06], [0.2, 0, -1], 0.2, 0.03); q.vay(NGA, SANG, [w * 0.55, y, 0.13], [w * 0.52, 0.14, -0.06], [0.2, 0, 1], 0.2, 0.03); } q.khe(KHE, T, [[0.5, 20], [0.58, 32], [0.66, 24], [0.74, 34]], 0.03, 1.08); });
    // Đai đồng, lụa đỏ, giá đỡ bình
    m.khoi((t) => (t < 0.28 || t > 0.72 ? SANG : DONG), [[0, 1.13, 0.13, 0.25, 0.23], [0, 1.16, 0.125, 0.28, 0.26], [0, 1.28, 0.105, 0.27, 0.25], [0, 1.31, 0.1, 0.24, 0.22]], { n: 12, meo: 0 }); m.khoi(VANG, [[0, 1.2, -0.1, 0.07, 0.05], [0, 1.2, -0.38, 0.05, 0.04], [0, 1.3, -0.6, 0.06, 0.05]], { n: 6 }).tien((t) => (t < 0.5 ? DONG : SANG), [[0.06, 1.28], [0.17, 1.33], [0.2, 1.38], [0.17, 1.39]], 11, [0, 0, -0.62]);
    m.doi((q) => { q.ong(SANG, [[0.32, 1.98, -0.08], [0.27, 2.02, -0.4], [0.09, 2.1, -0.6]], 0.024, 0.02, 5, 3).hon(DO2, [0.32, 1.98, -0.14], 0.06); lua(q, [0.2, 1.2, -0.12], 0.72, 0.17, 0.2, -0.28); });
    const lu = new Nan().doi((q) => q.vai((t) => (t > 0.85 ? SANG : t > 0.5 ? JADE2 : JADE), 2, 9, (u, v) => [0.2 + v * 0.52 + Math.sin(v * 6) * 0.07, 0.12 - v * 0.95 + Math.sin(v * 5) * 0.2 + (u - 0.5) * 0.2, 0.12 + v * 0.3 + Math.sin(v * 7) * 0.08 + (u - 0.5) * 0.06], 0.016));
    // Đầu hổ mang, mão ngọc
    const HD: Vong[] = [[0, 0.02, 0.14, 0.16, 0.13], [0, 0.07, -0.06, 0.25, 0.155], [0, 0.04, -0.28, 0.21, 0.125], [0, -0.01, -0.46, 0.13, 0.08], [0, -0.02, -0.53, 0.07, 0.045]], d = new Nan().khoi((_t, ny) => (ny < -0.4 ? NGA2 : NGA), HD, { n: 11, meo: 0.015 }).ngoi(HD, { hang: 3, cot: 3, tu: 0.68, den: 0.3, goc: [40, 140], dai: 0.17, rong: 0.16, day: 0.03, mau: [NGA, JADE, NGA2], vien: VANG, xuoi: -1, venh: 0.1 });
    d.doi((q) => { mat(q, [0.175, 0.07, -0.29], 0.062, -0.75); q.vay(VANG, SANG, [0.07, 0.15, -0.38], [0.15, 0.06, 0.2], [0.5, 1, -0.4], 0.1, 0.03).gai(NGA, [[0.09, -0.06, -0.44], [0.095, -0.19, -0.48], [0.085, -0.27, -0.44]], 0.026, 5, 2).ong(SANG, [[0.33, 0.4, 0.04], [0.42, 0.3, 0.02], [0.42, 0.06, 0]], 0.009, 0.009, 4, 1).hon(JADE3, [0.42, 0.02, 0], [0.034, 0.06, 0.034]).gai(VANG, [[0.22, 0.16, 0.02], [0.32, 0.26, 0.03], [0.44, 0.33, 0.03], [0.5, 0.42, 0.05]], 0.04, 5, 2); });
    d.khoi(VANG, [[0, 0.14, 0.09, 0.2, 0.1], [0, 0.2, 0.07, 0.22, 0.12], [0, 0.24, 0.07, 0.19, 0.1]], { n: 11, meo: 0 }).phien(SANG, VANG, [[-0.13, 0], [0.13, 0], [0.09, 0.12], [0, 0.23], [-0.09, 0.12]], 0.045, { at: [0, 0.15, -0.06], rot: [-0.2, 0, 0], vat: 0.2 }).hon(MAT, [0, 0.24, -0.1], [0.045, 0.06, 0.035], [0, 0, 0], 0, 0);
    const V: [number, number][] = []; for (let i = 0; i <= 12; i++) { const g = -0.35 + ((Math.PI + 0.7) * i) / 12; V.push([Math.cos(g) * 0.31, Math.sin(g) * 0.31]); } for (let i = 12; i >= 0; i--) { const g = -0.35 + ((Math.PI + 0.7) * i) / 12; V.push([Math.cos(g) * 0.23, Math.sin(g) * 0.23]); }
    d.phien(VANG, SANG, V, 0.05, { at: [0, 0.2, 0.1] }); for (let i = 0; i < 5; i++) { const g = 0.35 + i * 0.61; d.hon(i === 2 ? DO2 : JADE3, [Math.cos(g) * 0.27, 0.2 + Math.sin(g) * 0.27, 0.07], [0.034, 0.034, 0.024]); }
    d.khoi(DO2, [[0, -0.07, -0.48, 0.012, 0.006], [0, -0.1, -0.6, 0.01, 0.005], [0.03, -0.09, -0.68, 0]], { n: 4 }).khoi(DO2, [[0, -0.1, -0.6, 0.01, 0.005], [-0.03, -0.09, -0.68, 0]], { n: 4 });
    // Bình thuốc: cổ vàng, bốn gân ôm bầu, bụng sáng
    const b = new Nan().tien((t) => (t < 0.35 ? DONG : t < 0.75 ? VANG : SANG), [[0.15, -0.24], [0.09, -0.17], [0.075, -0.06], [0.12, -0.03], [0.12, 0.0], [0.05, 0.03]], 10).hon(DO2, [0, 0.05, 0], [0.06, 0.07, 0.06]); for (let i = 0; i < 6; i++) { const g = ((i + 0.5) / 6) * TAU, x = Math.sin(g), z = Math.cos(g); b.khoi(i % 2 ? VANG : SANG, [[x * 0.13, -0.22, z * 0.13, 0.014], [x * 0.285, -0.46, z * 0.285, 0.016], [x * 0.22, -0.66, z * 0.22, 0.014], [x * 0.1, -0.75, z * 0.1, 0.012]], { n: 4, min: 2, meo: 0 }); }
    const s = new Nan(true).tien((t) => (t < 0.62 ? LUC : LUC2), [[0.1, -0.75], [0.22, -0.65], [0.275, -0.48], [0.22, -0.32], [0.13, -0.22]], 12);
    const binh = khop([0, 2.12, -0.62], b.luoi(DA()), s.luoi(sang)), dau = khop([0, 2.68, -0.14], d.luoi(DA())), dai = khop([0, 1.22, 0.12], lu.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, dai, binh), cuon = khop([0, 0, 0], k.luoi(DA()));
    return { goc: [cuon, than], nodes: { than, cuon, dau, dai, binh } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), l = Math.sin(e.t * 1.1) * e.o * (1 - e.w);
    n.cuon.rotation.y = c * 0.16 * e.r + Math.sin(e.t * 0.7) * 0.04 * e.o; n.cuon.scale.set(1 + c * 0.02 * e.r, 1 + e.b * 0.01, 1 - c * 0.03 * e.r);
    n.than.position.set(c * 0.05 * e.r, e.b * 0.012 + e.w * 0.02, 0); n.than.rotation.set(-e.r * 0.05 + keo * 0.14 - danh * 0.24 - e.h * 0.05, c * 0.08 * e.r + l * 0.05, -c * 0.05 * e.r + l * 0.025 + e.lao * 0.08);
    n.dau.rotation.set(-0.1 + e.w * 0.16 - danh * 0.15 + e.b * 0.03 - e.h * 0.1 - e.s * 0.4, l * 0.18 - n.than.rotation.y * 0.6, e.lao * 0.15 + c * 0.04 * e.r);
    n.dai.rotation.set(-e.r * 0.3 + Math.sin(e.t * 1.9) * 0.06 * e.o, Math.sin(e.t * 1.4) * 0.06 * e.o, 0);
    n.binh.rotation.set(-n.than.rotation.x * 0.6, 0, Math.sin(e.t * 2.4) * 0.03 * e.o * (1 - e.w) + e.w * Math.sin(e.t * 19) * 0.025); n.binh.scale.setScalar(1 + e.w * 0.05 + e.rung * 0.012 + e.h * 0.06);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { ti_snake_n1: cocTui, ti_snake_n2: retSanHo, ti_snake_v1: binhNhan, ti_snake_v2: diaTamChi, ti_snake_e: xaY };
