import type { SpeciesDef } from '../zodiac';
import { banVuot, chan, DA, dungChan, guong, khop, loai, Nan, nung, so, xoChan, type Vong, type XYZ } from './khungA';

/**
 * Tầng Mão: đàn của Nguyệt Miêu Thực Ảnh. Lông trắng bạc, giáp tím sẫm viền vàng khắc, lụa đỏ mận, chuông vàng, ngọc trai; mắt và lõi sáng tím trăng.
 */
const TRANG = 0xcdc6d6, TRANG2 = 0xa9a1b8, BAC = 0x8c86a0, TIM = 0x463660, TIM2 = 0x655084, TIM3 = 0x8a74ab, TIMD = 0x251c36, DEN = 0x15111f, DONG = 0x735638, VANG = 0xac874a, SANG = 0xebcd90, DO = 0x7a1c30, DO2 = 0x982a3e, SU = 0xddd4dc, GUONG = 0x9aa0c4, GUONG2 = 0xc3c8e2, THIT = 0xa8788c;
const TRANG_S = 0xe6d8ff, TIM_S = 0xa85cff, TIM_S2 = 0xc99aff, MAT = nung(0xb56cff, 2.2), KHE = nung(0x9a52ff, 1.5);
/** Mặt của từng màu, theo lông trắng, giáp khắc và lụa của Nguyệt Miêu. */
const CHAT = { long: [TRANG, TRANG2, TIM3], kim: [DONG, VANG, SANG], thep: [BAC, GUONG, GUONG2], vai: [DO, TIM, TIM2, TIMD] };
const TAU = Math.PI * 2;
/** Dải lụa buông từ `at` (dấu chung của đàn). */
const lua = (q: Nan, at: XYZ, dai: number, rong: number, ngang: number, sau: number, mau = DO2, duoi = DO) => q.vai((t) => (t > 0.66 ? duoi : mau), 1, 3, (u, v) => [at[0] + (u - 0.5) * rong * (1 - v * 0.6) + ngang * v, at[1] - dai * v, at[2] + sau * v + Math.sin(v * 5 + at[0] * 9) * 0.04 + (u - 0.5) * 0.02], 0.014);
/** Chuông vàng treo dưới `at`. */
const chuong = (q: Nan, at: XYZ, r: number) => q.tien((t) => (t < 0.3 ? SANG : VANG), [[r, -r * 1.7], [r * 0.85, -r * 1.1], [r * 0.6, -r * 0.2], [0, 0]], 7, at).hon(DEN, [at[0], at[1] - r * 1.75, at[2]], r * 0.36);
/** Hình lưỡi liềm trong mặt phẳng: cung ngoài R, bụng khoét lệch, từ góc g0 tới g1 (rad). */
const liem = (R: number, day: number, g0: number, g1: number, n: number): [number, number][] => { const o: [number, number][] = []; for (let i = 0; i <= n; i++) { const g = g0 + ((g1 - g0) * i) / n; o.push([Math.cos(g) * R, Math.sin(g) * R]); } for (let i = n - 1; i > 0; i--) { const g = g0 + ((g1 - g0) * i) / n, r = R - day * Math.sin((Math.PI * i) / n); o.push([Math.cos(g) * r, Math.sin(g) * r]); } return o; };

/** N1 Miêu Giấy: mèo gấp bằng giấy bạc, mặt phẳng lớn gãy cạnh; nếp gấp sáng sau gáy là chỗ ngắt chiêu. */
const mieuGiay = loai({
  chat: { ...CHAT, vai: [...CHAT.vai, TRANG, TRANG2], long: [] }, mau: TIM_S2, do: 1, goc: 1.5,
  nan(sang) {
    const P = { phang: true, meo: 0.03 }, T: Vong[] = [[0, 0.38, 0.4, 0.08, 0.1], [0, 0.44, 0.26, 0.2, 0.2], [0, 0.45, -0.08, 0.15, 0.17], [0, 0.55, -0.28, 0.14, 0.17], [0, 0.66, -0.34, 0.07, 0.08]], m = new Nan(false, 0.2).khoi((_t, _n, k) => [TRANG, TRANG2, TRANG, SU, BAC][k % 5], T, { n: 5, ...P, lech: Math.PI / 10 });
    // Vạt giấy gấp hai bên vai, hông, ngực; nếp tím sáng mờ ở mép
    m.doi((q) => { q.phien(TRANG, TIM3, [[0, 0], [0.36, -0.1], [0.3, -0.34], [0.06, -0.26]], 0.014, { at: [0.09, 0.68, -0.34], rot: [0, -Math.PI / 2 + 0.3, -0.12] }).phien(TIM2, SANG, [[0, 0], [0.28, 0.02], [0.2, -0.24]], 0.014, { at: [0.17, 0.6, -0.12], rot: [0, -Math.PI / 2 + 0.2, 0] }).phien(TRANG2, TIM3, [[0, 0.06], [0.24, 0], [0.26, -0.26], [0.02, -0.22]], 0.014, { at: [0.19, 0.58, 0.1], rot: [0, -Math.PI / 2 - 0.12, -0.1] }); }).khe(KHE, T, [[0.24, 92], [0.4, 88], [0.58, 92], [0.72, 88]], 0.03, 1.05);
    m.khoi(DO2, [[0, 0.6, -0.31, 0.135, 0.14], [0, 0.655, -0.335, 0.11, 0.115]], { n: 6, meo: 0 }); chuong(m, [0, 0.53, -0.47], 0.05); lua(m, [0.08, 0.66, -0.24], 0.26, 0.09, 0.1, 0.3);
    // Đầu gấp giấy: mặt hình thoi, tai nhọn, mắt tím
    const d = new Nan(false, 0.2).khoi((t, _n, k) => (t > 0.6 ? SU : [TRANG, SU, TRANG2, BAC, TRANG2, SU][k % 6]), [[0, 0.02, 0.14, 0.1, 0.1], [0, 0.04, -0.03, 0.235, 0.17], [0, -0.03, -0.2, 0.1, 0.075], [0, -0.05, -0.25, 0.03, 0.03]], { n: 6, ...P });
    d.doi((q) => { q.phien(TRANG, TIM2, [[-0.09, 0], [0.09, -0.02], [0.05, 0.26]], 0.03, { at: [0.13, 0.12, 0.0], rot: [-0.12, -0.25, -0.22] }).phien(THIT, TIM3, [[-0.045, 0.02], [0.05, 0.01], [0.035, 0.17]], 0.012, { at: [0.13, 0.12, -0.022], rot: [-0.12, -0.25, -0.22] }); q.phien(MAT, MAT, [[-0.045, 0], [0, -0.022], [0.05, 0.022], [0.005, 0.032]], 0.016, { at: [0.088, 0.035, -0.158], rot: [0, -0.5, 0.15] }); q.phien(TRANG2, TIM3, [[0, 0], [0.13, 0.03], [0.15, -0.09], [0.03, -0.1]], 0.012, { at: [0.13, 0.01, -0.08], rot: [0, -0.8, 0] }); }); d.vay(VANG, SANG, [0, 0.19, -0.06], [0, -0.07, -0.08], [0, 0.6, -1], 0.09, 0.02);
    // Nếp gấp sau gáy: ba tam giác xoè sáng
    const s = new Nan(true); for (let i = -1; i <= 1; i++) s.phien(i ? TIM_S : TRANG_S, TRANG_S, [[-0.07, 0], [0.07, 0], [0.03 * i, 0.3 - Math.abs(i) * 0.06]], 0.03, { at: [i * 0.075, -0.02, Math.abs(i) * 0.03], rot: [0.35, i * -0.4, i * -0.42] });
    const u = new Nan(false, 0.2); const D: XYZ[] = [[0, 0, 0], [0, -0.16, 0.24], [0, 0.12, 0.4], [0, 0.44, 0.3], [0, 0.56, 0.46]]; for (let i = 0; i < 4; i++) u.khoi((_t, _n, k) => (k % 2 ? TRANG2 : i === 3 ? TIM2 : TRANG), [[...D[i], 0.05 - i * 0.004, 0.07], [...D[i + 1], 0.045 - i * 0.01, i === 3 ? 0.012 : 0.065]], { n: 4, meo: 0 });
    const chanG = (q: Nan, x: number, z: number, z2: number, w: number) => q.khoi((_t, _n, k) => (k % 2 ? TRANG : TRANG2), [[x * 0.8, 0.46, z, w, w * 1.3], [x, 0.18, z2, w * 0.6, w * 0.7], [x, 0, z2, w * 0.5, w * 0.6]], { n: 4, meo: 0 }).khoi(SU, [[x, 0.045, z2 + 0.03, w * 0.6, 0.045], [x, 0.03, z2 - 0.1, w * 0.62, 0.03]], { n: 4, meo: 0, lech: Math.PI / 4 }).khoi(VANG, [[x, 0.17, z2, w * 0.86], [x, 0.11, z2, w * 0.86]], { n: 5, meo: 0 });
    const cheo = (k: number) => new Nan(false, 0.2).dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => chanG(q, 0.11, -0.24, -0.25, 0.075)).dat([0, 0, 0], [0, 0, 0], [-k, 1, 1], (q) => chanG(q, 0.14, 0.26, 0.3, 0.09)).luoi(DA());
    const nep = khop([0, 0.7, -0.24], s.luoi(sang)), dau = khop([0, 0.72, -0.42], d.luoi(DA())), duoi = khop([0, 0.42, 0.36], u.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), nep, dau, duoi), l0 = cheo(1), l1 = cheo(-1);
    return { goc: [than, l0, l1], nodes: { than, nep, dau, duoi, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), c2 = Math.cos(e.g * TAU * 2), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), det = Math.min(0.9, e.w * 0.62 + e.h * 0.3 + e.d * 0.35);
    n.than.position.set(0, c2 * 0.03 * e.r + e.b * 0.006 + e.h * 0.05, -e.h * 0.22 - danh * 0.2 + keo * 0.08); n.than.rotation.set(-e.w * 0.08 + e.h * 0.12 - danh * 0.12 + c2 * 0.05 * e.r, c * 0.05 * e.r + e.lao * 0.15 + e.w0 * Math.sin(e.t * 21) * 0.05, e.lao * 0.08); n.than.scale.set(1 - det, 1 + det * 0.12, 1 + det * 0.1);
    n.nep.scale.set((0.8 + e.w * 0.7) / (1 - det), 0.75 + e.w * 0.75 + e.b * 0.03 + e.rung * 0.06, 1); n.dau.rotation.set(e.b * 0.03 - e.w * 0.12 + danh * 0.3 - e.s * 0.4 - e.h * 0.2, Math.sin(e.t * 0.9) * 0.28 * e.o * (1 - e.w) - e.d * 0.2, e.lao * 0.2);
    n.duoi.rotation.set(e.w * 0.3 - e.h * 0.5, Math.sin(e.t * 1.6) * 0.25 * e.o * (1 - e.w) + e.d * 0.3, 0);
    xoChan(n.l0, 0.46, e.g, 0.26, 0.13, e, 0, 0, 0.45, Math.min(0.9, det + e.d * 0.2)); xoChan(n.l1, 0.46, e.g + 0.5, 0.26, 0.13, e, 0, 0, 0.45, Math.min(0.9, det + e.d * 0.2));
  },
});

/** N2 Ngư Trăng: cá trắng bạc uốn cong như trăng khuyết, lưng gắn liềm vàng, vây lụa tím; đuôi bạc sáng là chỗ ngắt chiêu. */
const nguTrang = loai({
  chat: { ...CHAT, vay: [TRANG, TRANG2], long: [] }, mau: TIM_S2, do: -1, goc: 1.35,
  nan(sang) {
    const T: Vong[] = [[0, 0.3, -0.64, 0.035], [0, 0.36, -0.52, 0.12, 0.13], [0, 0.5, -0.28, 0.165, 0.2], [0, 0.6, 0.0, 0.15, 0.19], [0, 0.57, 0.26, 0.095, 0.13], [0, 0.44, 0.44, 0.05, 0.07]], m = new Nan().khoi((t, ny) => (ny < -0.3 ? SU : t < 0.24 ? TRANG2 : TRANG), T, { n: 9, min: 2, meo: 0.03 });
    m.ngoi(T, { hang: 4, cot: 3, tu: 0.42, den: 0.86, goc: [25, 155], dai: 0.15, rong: 0.15, day: 0.022, mau: [TIM2, TIM, TIM3], vien: VANG, venh: 0.15 });
    // Mặt nạ vàng, mắt, râu ngọc, liềm trăng vàng ôm lưng
    m.khoi((t) => (t < 0.3 || t > 0.7 ? SANG : VANG), [[0, 0.44, -0.37, 0.158, 0.18], [0, 0.46, -0.34, 0.17, 0.2], [0, 0.49, -0.29, 0.175, 0.21], [0, 0.51, -0.26, 0.17, 0.2]], { n: 9, meo: 0 }).vay(VANG, SANG, [0, 0.53, -0.46], [0, -0.13, -0.13], [0, 1, -0.6], 0.13, 0.03);
    m.doi((q) => { q.hon(DEN, [0.1, 0.4, -0.51], [0.036, 0.045, 0.05], [0, 0, 0], 0, 0).hon(MAT, [0.112, 0.405, -0.52], [0.034, 0.03, 0.036], [0, 0, 0], 0, 0); q.ong(SANG, [[0.05, 0.29, -0.6], [0.15, 0.2, -0.68], [0.17, 0.06, -0.62]], 0.012, 0.007, 4, 1).hon(SU, [0.17, 0.04, -0.62], 0.028); });
    m.phien(VANG, SANG, liem(0.5, 0.15, -0.25, Math.PI + 0.35, 10), 0.05, { at: [0, 0.54, 0.06], rot: [0, -Math.PI / 2, 0], vat: 0.12 }); for (const g of [0.6, 1.5, 2.4]) m.hon(SU, [0, 0.54 + Math.sin(g) * 0.53, 0.06 + Math.cos(g) * 0.53], 0.034);
    m.vai((t) => (t > 0.75 ? TIM3 : TIM), 3, 2, (u, v) => [Math.sin(u * 7) * 0.03 * v, 0.38 - v * (0.3 + 0.12 * Math.sin(u * 3)), -0.2 + u * 0.5 + v * 0.18], 0.014); lua(m, [0, 0.36, -0.3], 0.4, 0.07, 0.04, 0.3);
    const vay = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.vai((t, _n, i) => (t > 0.8 ? SANG : i % 2 ? TIM2 : TIM3), 4, 3, (u, v) => [v * (0.56 - u * 0.16), -v * v * 0.2 + Math.sin(u * 9) * 0.02 * v - u * 0.08 * v, -0.1 + u * 0.24 + v * (0.06 + u * 0.42)], 0.014).khoi(VANG, [[0, 0, -0.1, 0.022], [0.3, -0.06, -0.07, 0.016], [0.57, -0.2, -0.03, 0]], { n: 4 })).luoi(DA());
    // Đuôi: hai dải lụa tím và lưỡi trăng bạc sáng
    const u = new Nan().doi((q) => q.vai((t) => (t > 0.7 ? TIM3 : TIM2), 2, 3, (a, v) => [0.02 + v * (0.12 + a * 0.12) + Math.sin(v * 4 + a) * 0.02, -v * (0.2 + a * 0.34), v * 0.36 + (a - 0.5) * 0.08], 0.013)).khoi(VANG, [[0, 0.03, -0.05, 0.065], [0, -0.01, 0.03, 0.06]], { n: 7, meo: 0 });
    const s = new Nan(true).phien(TIM_S, TRANG_S, liem(0.3, 0.13, -1.75, 1.95, 9), 0.07, { at: [0, 0.02, 0.02], rot: [0, -Math.PI / 2, 0], vat: 0.2 }).hon(TRANG_S, [0, 0.0, 0.2], [0.06, 0.075, 0.075], [0, 0, 0], 0, 0);
    const duoi = khop([0, 0.42, 0.46], u.luoi(DA()), s.luoi(sang)), v0 = khop([0.13, 0.46, -0.16], vay(1)), v1 = khop([-0.13, 0.46, -0.16], vay(-1)), than = khop([0, 0, 0], m.luoi(DA()), duoi, v0, v1);
    return { goc: [than], nodes: { than, duoi, v0, v1 } };
  },
  dong(n, e) {
    const v = Math.sin(e.t * 4.2) * e.o, danh = Math.max(0, e.a), c = Math.sin(e.t * 3.1 + 1) * e.o;
    n.than.position.set(0, 0.05 * Math.sin(e.t * 1.7) * e.o + e.w * 0.04, e.w * 0.1 - e.h * 0.2 - danh * 0.3); n.than.rotation.set(-e.r * 0.08 + e.w * 0.3 - e.h * 0.45 - danh * 0.2, c * 0.12 * (1 - e.w) + e.lao * 0.3, Math.sin(e.t * 1.3) * 0.08 * e.o + e.lao * 0.35);
    n.duoi.rotation.set(-e.w * 1.25 + e.h * 0.9 - e.d * 0.2, -c * 0.45 * (1 - e.w * 0.7) + e.rung * 0.08, 0); n.duoi.scale.setScalar(1 + e.w * 0.25);
    n.v0.rotation.set(0, e.r * -0.3, v * 0.35 + 0.1 + e.w * 0.4 - e.h * 0.6 - e.d * 0.5); n.v1.rotation.set(0, e.r * 0.3, -v * 0.35 - 0.1 - e.w * 0.4 + e.h * 0.6 + e.d * 0.5);
  },
});

/** V1 Rối Quạt Tím: rối sứ mặc lụa, trên đầu có giá dây rối, tay cầm quạt; khớp quạt sáng là chỗ ngắt chiêu. */
const roiQuat = loai({
  chat: { ...CHAT, long: [] }, mau: TIM_S2, do: 1, goc: 1.48,
  nan(sang) {
    const TR: Vong[] = [[0, 0.9, 0, 0.15, 0.13], [0, 1.06, 0, 0.12, 0.105], [0, 1.26, 0, 0.175, 0.13], [0, 1.4, 0, 0.2, 0.115], [0, 1.49, 0, 0.075, 0.075]], m = new Nan().khoi(TIM2, TR, { n: 9, meo: 0.02 });
    // Vạt áo chéo, thắt lưng đỏ mận, khoá vàng, váy lụa nhiều nếp
    m.doi((q) => q.phien(TIMD, SANG, [[0, 0], [0.14, 0.32], [0.2, 0.3], [0.07, -0.02]], 0.02, { at: [-0.035, 1.12, -0.135], rot: [0.05, 0.12, 0] })).khoi((t) => (t < 0.25 || t > 0.75 ? VANG : DO2), [[0, 0.97, 0, 0.155, 0.14], [0, 1.0, 0, 0.16, 0.145], [0, 1.1, 0, 0.145, 0.13], [0, 1.13, 0, 0.14, 0.125]], { n: 9, meo: 0 }).vay(VANG, SANG, [0, 1.14, -0.12], [0, -0.17, -0.01], [0, 0, -1], 0.15, 0.035); lua(m, [0.03, 0.98, -0.16], 0.62, 0.11, 0.05, -0.2); chuong(m, [-0.07, 0.95, -0.17], 0.04);
    m.vai((t, _n, k) => (t > 0.86 ? VANG : k % 4 === 1 ? TIM3 : k % 4 === 3 ? TIMD : t > 0.5 ? TIM2 : TIM), 14, 4, (u, v) => { const g = u * TAU, r = 0.14 + v * v * 0.34 + v * 0.06 + Math.sin(g * 7) * 0.035 * v; return [Math.sin(g) * r, 1.0 - v * (0.8 + Math.sin(g * 7) * 0.03), -Math.cos(g) * r * 0.94 + v * v * 0.05]; }, 0.02);
    // Tay trái duỗi, tay áo rộng; ngọc trai
    m.khoi(TIM2, [[-0.19, 1.4, 0, 0.075], [-0.36, 1.24, -0.04, 0.065]], { n: 6, ngang: [0, 1, 0] }).khoi(SU, [[-0.36, 1.24, -0.04, 0.045], [-0.52, 1.26, -0.2, 0.034]], { n: 6, ngang: [0, 1, 0] }).hon(SANG, [-0.36, 1.24, -0.04], 0.058); for (let i = 0; i < 3; i++) m.gai(SU, [[-0.52, 1.26, -0.2], [-0.58 - i * 0.012, 1.3 - i * 0.03, -0.27], [-0.63, 1.26 - i * 0.035, -0.31]], 0.017, 3);
    m.vai((t) => (t > 0.8 ? SANG : t > 0.4 ? TIM3 : TIM2), 3, 3, (u, v) => [-0.25 - u * 0.27, 1.34 - u * 0.06 - v * (0.3 + u * 0.34), -0.02 - u * 0.13 + Math.sin(u * 6 + v * 3) * 0.04 * v + v * 0.06], 0.016);
    // Giá dây rối trên đầu
    m.hop(DONG, 0.94, 0.035, 0.045, [0, 2.16, 0], [0, 0.35, 0.03]).hop(DONG, 0.045, 0.035, 0.7, [0, 2.17, 0], [0, 0.35, 0]).hon(VANG, [0, 2.18, 0], 0.055); for (const [a, b] of [[[-0.44, 2.15, 0.16], [-0.52, 1.28, -0.2]], [[0.44, 2.17, -0.16], [0.3, 1.36, -0.1]], [[0.1, 2.15, 0.3], [0.05, 1.7, 0.08]], [[-0.1, 2.15, -0.3], [-0.05, 1.74, -0.02]]] as [XYZ, XYZ][]) m.khoi(SU, [[...a, 0.006], [...b, 0.006]], { n: 3, meo: 0 }); m.doi((q) => { q.ong(SANG, [[0.46, 2.15, 0], [0.46, 2.02, 0]], 0.008, 0.008, 3, 1).hon(TIM3, [0.46, 1.99, 0], [0.022, 0.05, 0.022]); });
    // Đầu: mặt sứ, tóc búi, trâm vàng, hoa đỏ mận, vết nứt
    const HD: Vong[] = [[0, 0.02, -0.03, 0.05, 0.05], [0, 0.07, -0.055, 0.085, 0.09], [0, 0.17, -0.045, 0.105, 0.115], [0, 0.25, -0.02, 0.09, 0.1], [0, 0.29, 0, 0.03]], d = new Nan().khoi(SU, [[0, -0.12, 0.01, 0.04], [0, 0.05, 0, 0.04]], { n: 6 }).khoi(SU, HD, { n: 10, meo: 0 }).khoi(DEN, [[0, 0.04, 0.05, 0.08, 0.06], [0, 0.17, 0.045, 0.125, 0.105], [0, 0.29, 0.015, 0.115, 0.115], [0, 0.35, 0.02, 0.05]], { n: 9 }).hon(DEN, [0, 0.38, 0.05], [0.095, 0.08, 0.085], [0, 0, 0], 0, 0.04);
    d.doi((q) => { q.phien(MAT, MAT, [[-0.028, 0], [0, -0.01], [0.034, 0.014], [0.004, 0.018]], 0.012, { at: [0.045, 0.165, -0.158], rot: [0, -0.35, 0.12] }).khoi(DEN, [[0.02, 0.2, -0.158, 0.007], [0.08, 0.215, -0.13, 0.004]], { n: 3 }); q.khoi(DEN, [[0.1, 0.28, -0.03, 0.045, 0.05], [0.13, 0.12, 0, 0.035, 0.04], [0.12, -0.03, 0.02, 0]], { n: 5 }); q.gai(SANG, [[0.05, 0.4, 0.04], [0.2, 0.45, 0.02], [0.26, 0.52, 0.0]], 0.016, 4).ong(SANG, [[0.22, 0.45, 0.01], [0.23, 0.33, 0]], 0.007, 0.007, 3, 1).hon(SU, [0.23, 0.31, 0], 0.024); });
    d.hon(DO2, [0, 0.055, -0.143], [0.018, 0.013, 0.012]).phien(VANG, SANG, liem(0.1, 0.05, 0.1, Math.PI - 0.1, 6), 0.02, { at: [0, 0.33, -0.09], rot: [-0.25, 0, 0] }).hon(DO2, [-0.11, 0.34, -0.06], [0.055, 0.05, 0.045]).khe(KHE, HD, [[0.62, 128], [0.52, 118], [0.42, 134], [0.32, 126]], 0.05, 1.03);
    // Tay phải và quạt (hai nửa quạt xoè quanh khớp sáng)
    const a = new Nan().khoi(TIM2, [[0, 0, 0, 0.075], [0.15, -0.18, -0.05, 0.065]], { n: 6 }).khoi(SU, [[0.15, -0.18, -0.05, 0.045], [0.12, -0.16, -0.32, 0.034]], { n: 6, ngang: [0, 1, 0] }).hon(SANG, [0.15, -0.18, -0.05], 0.058).hon(SU, [0.12, -0.15, -0.36], [0.045, 0.05, 0.05]).vai((t) => (t > 0.8 ? SANG : t > 0.4 ? TIM3 : TIM2), 3, 3, (u, v) => [0.13 + Math.sin(u * 6 + v * 3) * 0.04 * v + v * 0.05, -0.08 - u * 0.08 - v * (0.3 + u * 0.24), -0.02 - u * 0.26 + v * 0.05], 0.016);
    const nua = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { const R = 0.56, O: [number, number][] = []; for (let i = 0; i <= 4; i++) { const g = Math.PI / 2 + 0.56 - i * 0.28; O.push([Math.cos(g) * R * (i % 2 ? 0.97 : 1), Math.sin(g) * R * (i % 2 ? 0.97 : 1)]); } q.phien(TIM2, SANG, [...O, [Math.cos(1.01) * 0.2, Math.sin(1.01) * 0.2], [Math.cos(2.13) * 0.2, Math.sin(2.13) * 0.2]], 0.014, { at: [0, 0, k * 0.012] }).phien(DO, VANG, [[-0.14, 0.4], [0, 0.44], [0.14, 0.4], [0, 0.34]], 0.012, { at: [0, 0, k * 0.012 - 0.012] }); for (let i = 0; i < 5; i++) { const g = Math.PI / 2 + 0.56 - i * 0.28; q.khoi(i % 4 ? VANG : SANG, [[0, 0, k * 0.012 - 0.012, 0.012], [Math.cos(g) * R * 1.02, Math.sin(g) * R * 1.02, k * 0.012 - 0.012, 0.009]], { n: 3, meo: 0 }); } }).luoi(DA());
    const s = new Nan(true).hon(TRANG_S, [0, 0, -0.03], [0.055, 0.055, 0.05], [0, 0, 0], 1, 0).vong(TIM_S, 0.085, 0.022, [0, 0, -0.03], [0, 0, 0], 10, 4);
    const chanX = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi(SU, [[0.06, 0.9, 0, 0.07], [0.08, 0.5, 0, 0.055], [0.085, 0.12, 0.02, 0.034]], { n: 6 }).khoi(TIM2, [[0.085, 0.07, 0.07, 0.036, 0.04], [0.085, 0.055, -0.03, 0.045, 0.05], [0.085, 0.03, -0.15, 0.025, 0.028]], { n: 6, meo: 0 }).khoi(VANG, [[0.085, 0.2, 0.017, 0.05], [0.085, 0.15, 0.018, 0.05]], { n: 6, meo: 0 }).hop(DEN, 0.07, 0.03, 0.2, [0.085, 0.015, -0.03])).luoi(DA());
    const q0 = khop([0, 0, 0], nua(1)), q1 = khop([0, 0, 0], nua(-1)), quat = khop([0.12, -0.12, -0.39], s.luoi(sang), q0, q1), tay = khop([0.19, 1.4, 0], a.luoi(DA()), quat), dau = khop([0, 1.5, 0], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tay), l0 = chanX(1), l1 = chanX(-1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay, quat, q0, q1, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), giat = Math.sin(Math.floor(e.t * 5) * 2.4) * 0.05 * e.o;
    n.than.position.set(c * 0.03 * e.r, Math.abs(c) * 0.03 * e.r + e.b * 0.01 + e.w * 0.02, e.w * 0.05 - e.h * 0.1 - danh * 0.08); n.than.rotation.set(-e.r * 0.06 + e.w * 0.08 - e.h * 0.14 - danh * 0.1, c * 0.08 * e.r + giat * 0.6 - e.w * 0.18 + e.h * 0.4 - keo * 0.4 + danh * 0.5, c * 0.04 * e.r + e.lao * 0.09);
    n.dau.rotation.set(e.b * 0.03 - e.s * 0.4 - e.w * 0.08, -n.than.rotation.y * 0.6 + giat, giat * 1.6 + e.w * 0.16 + e.lao * 0.25 - e.d * 0.25);
    n.tay.rotation.set(0.1 + c * 0.1 * e.r + e.w * 0.75 + e.h * 0.5 + keo * 0.9 + danh * 0.35, e.w * -0.15 + e.h * 0.4 + danh * 0.5, 0.05 + e.w * 0.32); n.quat.rotation.set(-n.tay.rotation.x * 0.85 + e.h * -0.8 - danh * 0.9, 0, -n.tay.rotation.z - 0.2 + e.w * 0.2);
    const xoe = 0.1 + e.b * 0.03 + e.w * 0.48 + e.h * 0.5 + keo * 0.2 + danh * 0.4 + e.rung * 0.02; n.q0.rotation.z = -xoe; n.q1.rotation.z = xoe;
    xoChan(n.l0, 0.88, e.g, 0.2, 0.1, e, 0, e.d * 0.02, 0.55); xoChan(n.l1, 0.88, e.g + 0.5, 0.2, 0.1, e, e.w * 0.04, e.d * 0.02, 0.55);
  },
});

/** V2 Liêm Ảnh: bóng áo choàng cao, mặt sứ trong mũ trùm, vác lưỡi hái trăng treo đèn; đèn là chỗ ngắt chiêu. */
const liemAnh = loai({
  chat: { ...CHAT, long: [DEN] }, mau: TIM_S2, do: -1, goc: 1.45,
  nan(sang) {
    const TH: Vong[] = [[0, 0.12, 0.06, 0.36, 0.32], [0, 0.6, 0.02, 0.28, 0.25], [0, 1.1, 0, 0.235, 0.19], [0, 1.48, 0, 0.3, 0.2], [0, 1.68, 0.01, 0.24, 0.17], [0, 1.78, 0.01, 0.1, 0.1]], m = new Nan().khoi((_t, _n, k) => (k % 3 ? TIMD : DEN), TH, { n: 11, meo: 0.04 });
    // Tà áo rách hai tầng chạm đất, mép tím; vai phiến giáp viền vàng; chuỗi ngọc
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const g = ((i + r * 0.5) / 9) * TAU, x = Math.sin(g), z = Math.cos(g), y0 = r ? 1.02 : 0.62, l = r ? 0.62 : 0.6 - so(i, 3) * 0.08; m.vay(r ? (i % 2 ? TIM : TIMD) : i % 2 ? TIMD : DEN, r ? TIM2 : TIM, [x * (r ? 0.23 : 0.3), y0, z * (r ? 0.2 : 0.27) + 0.02], [x * (r ? 0.17 : 0.24), -l, z * (r ? 0.16 : 0.22)], [x, 0.25, z], r ? 0.26 : 0.34, 0.03); }
    m.doi((q) => { for (let i = 0; i < 3; i++) q.vay([TIM2, TIM, TIM2][i], SANG, [0.14 + i * 0.07, 1.76 - i * 0.08, 0], [0.26 - i * 0.03, -0.08 - i * 0.1, 0], [0.4 + i * 0.25, 1, 0], 0.4 - i * 0.03, 0.045); });
    m.khoi((t) => (t < 0.3 || t > 0.7 ? VANG : DO2), [[0, 1.04, 0, 0.25, 0.205], [0, 1.08, 0, 0.255, 0.21], [0, 1.16, 0, 0.25, 0.205], [0, 1.2, 0, 0.255, 0.21]], { n: 11, meo: 0 }); m.phien(VANG, SANG, liem(0.12, 0.06, -0.3, Math.PI + 0.3, 8), 0.035, { at: [0, 1.13, -0.23] }); lua(m, [0.05, 1.05, -0.2], 0.7, 0.12, 0.05, -0.14); for (let i = 0; i < 7; i++) { const u = i / 6 - 0.5; m.hon(SU, [u * 0.42, 1.56 - (0.25 - u * u) * 0.9, -0.2 - (0.25 - u * u) * 0.12], 0.026, [0, 0, 0], 0, 0); }
    m.khe(KHE, TH, [[0.52, 62], [0.44, 72], [0.36, 58], [0.26, 66]], 0.03, 1.12).khe(KHE, TH, [[0.5, 124], [0.4, 112], [0.3, 126]], 0.03, 1.12);
    // Tay trái giơ bàn tay xương
    m.khoi(TIMD, [[-0.27, 1.58, 0, 0.1], [-0.4, 1.32, -0.06, 0.1], [-0.42, 1.24, -0.3, 0.13]], { n: 7, min: 2 }).khoi(DEN, [[-0.42, 1.24, -0.29, 0.1], [-0.42, 1.25, -0.33, 0.06]], { n: 7 }); for (let i = 0; i < 4; i++) m.gai(SU, [[-0.46 + i * 0.03, 1.26, -0.3], [-0.5 + i * 0.045, 1.31, -0.42], [-0.5 + i * 0.045, 1.24, -0.52]], 0.018, 4);
    // Đầu: mũ trùm, mặt sứ dài, tóc đen dài, trâm trăng
    const HD: Vong[] = [[0, -0.02, -0.06, 0.035, 0.03], [0, 0.06, -0.075, 0.075, 0.08], [0, 0.17, -0.06, 0.095, 0.1], [0, 0.27, -0.03, 0.08, 0.08]], d = new Nan().khoi(SU, HD, { n: 9, meo: 0 }).khoi(TIMD, [[0, -0.1, 0.05, 0.17, 0.14], [0, 0.05, 0.05, 0.15, 0.12], [0, 0.2, 0.045, 0.155, 0.13], [0, 0.32, 0.02, 0.12, 0.13], [0, 0.42, 0.06, 0.035]], { n: 9, meo: 0.03 });
    d.doi((q) => { q.phien(MAT, MAT, [[-0.03, 0], [0, -0.012], [0.038, 0.02], [0.004, 0.022]], 0.014, { at: [0.042, 0.165, -0.158], rot: [0, -0.35, 0.2] }); q.vay(TIM, SANG, [0.02, 0.36, -0.12], [0.13, -0.26, 0.05], [0.7, 0.3, -1], 0.12, 0.03); q.khoi(DEN, [[0.09, 0.24, -0.09, 0.03], [0.125, 0.02, -0.12, 0.03, 0.025], [0.13, -0.28, -0.14, 0.022], [0.17, -0.5, -0.12, 0]], { n: 4 }); }); d.phien(VANG, SANG, liem(0.15, 0.06, 0.25, Math.PI - 0.25, 8), 0.03, { at: [0, 0.27, -0.1], rot: [-0.1, 0, 0] }); d.khe(KHE, HD, [[0.86, 64], [0.7, 72], [0.55, 60]], 0.06, 1.03);
    // Dải bóng lượn sau lưng
    const y = new Nan(); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.13, l = 0.95 + so(i, 9) * 0.35; y.vai((t) => (t > 0.75 ? TIM3 : t > 0.4 ? TIM2 : TIMD), 2, 5, (u, v) => [x + (u - 0.5) * 0.17 * (1 - v * 0.75) + (i - 2) * 0.1 * v + Math.sin(v * 6 + i * 2) * 0.05 * v, -v * l * 0.92, 0.04 + v * 0.36 + Math.sin(v * 5 + i) * 0.08 * v], 0.016); }
    // Tay phải và lưỡi hái
    const a = new Nan().khoi(TIMD, [[0, 0, 0, 0.11], [0.13, -0.22, -0.04, 0.1], [0.13, -0.3, -0.26, 0.13]], { n: 7, min: 2 }).khoi(DEN, [[0.13, -0.3, -0.25, 0.1], [0.13, -0.3, -0.3, 0.06]], { n: 7 }).hon(SU, [0.13, -0.3, -0.36], [0.05, 0.065, 0.055]);
    const l = new Nan().khoi((t) => (Math.floor(t * 9) % 3 === 1 ? VANG : BAC), [[0, -1.14, 0, 0.022], [0, 0.0, 0, 0.026], [0, 0.96, 0, 0.026]], { n: 6, min: 3, meo: 0 }).gai(VANG, [[0, -1.1, 0], [0, -1.22, 0]], 0.03, 5);
    for (const v of [-0.7, 0.42, 0.86]) l.tien(SANG, [[0.035, -0.04], [0.052, 0], [0.035, 0.04]], 7, [0, v, 0]);
    l.dat([0, 0.94, 0], [0, -0.55, 0], 1, (q) => { q.phien(BAC, SU, liem(0.66, 0.2, 0.12, Math.PI * 0.62, 9).map(([x, v]) => [x - 0.05, v - 0.55] as [number, number]), 0.05, { vat: 0.16 }).phien(VANG, SANG, [[-0.24, 0.09], [-0.12, 0.17], [0.09, 0.1], [0.12, -0.04], [-0.06, -0.08]], 0.075, { vat: 0.15 }).gai(VANG, [[-0.1, 0.02, 0], [-0.24, -0.06, 0], [-0.3, -0.2, 0]], 0.035, 5); q.ong(VANG, [[0.42, 0.04, 0], [0.42, -0.12, 0]], 0.01, 0.01, 4, 1); });
    // Đèn lồng treo dưới lưỡi hái
    const k = new Nan().tien((t) => (t < 0.5 ? VANG : SANG), [[0.09, -0.12], [0.1, -0.09], [0.04, -0.03], [0.01, 0]], 8).tien((t) => (t < 0.5 ? DONG : VANG), [[0.03, -0.42], [0.09, -0.39], [0.08, -0.35]], 8).ong(DO2, [[0, -0.42, 0], [0, -0.62, 0.01]], 0.022, 0.03, 5, 1); for (let i = 0; i < 5; i++) { const g = (i / 5) * TAU; k.khoi(VANG, [[Math.sin(g) * 0.085, -0.11, Math.cos(g) * 0.085, 0.009], [Math.sin(g) * 0.135, -0.24, Math.cos(g) * 0.135, 0.011], [Math.sin(g) * 0.08, -0.37, Math.cos(g) * 0.08, 0.009]], { n: 3, meo: 0 }); }
    const ks = new Nan(true).tien((t) => (t > 0.3 && t < 0.7 ? TRANG_S : TIM_S2), [[0.06, -0.38], [0.11, -0.31], [0.122, -0.24], [0.11, -0.17], [0.06, -0.1]], 9);
    const den = khop([0.36, 0.82, 0.22], k.luoi(DA()), ks.luoi(sang)), liemN = khop([0.13, -0.3, -0.37], l.luoi(DA()), den), tay = khop([0.27, 1.58, 0], a.luoi(DA()), liemN), dau = khop([0, 1.8, 0], d.luoi(DA())), dai = khop([0, 1.62, 0.14], y.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, dai, tay);
    return { goc: [than], nodes: { than, dau, dai, tay, liem: liemN, den } };
  },
  dong(n, e) {
    const danh = Math.max(0, e.a), keo = Math.max(0, -e.a), lan = Math.sin(e.g * TAU);
    n.than.position.set(lan * 0.05 * e.r, (0.03 + e.b * 0.02) * e.o + e.w * 0.05, e.w * 0.06 - e.h * 0.1); n.than.rotation.set(-e.r * 0.12 + e.w * 0.06 - e.h * 0.12, -e.w * 0.5 + e.h * 1.1 - keo * 0.5 + danh * 0.8 + lan * 0.05 * e.r, lan * 0.03 * e.r + e.lao * 0.09); n.than.scale.set(1, 1 + e.b * 0.006, 1);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.1 - e.s * 0.35 + 0.05, -n.than.rotation.y * 0.75 + Math.sin(e.t * 0.6) * 0.14 * e.o * (1 - e.w), e.lao * 0.2 - e.d * 0.2);
    n.dai.rotation.set(-e.r * 0.45 - e.h * 0.4 - Math.sin(e.t * 2.1) * 0.06 * e.o - 0.05, Math.sin(e.t * 1.4) * 0.08 * e.o - e.h * 0.5, Math.sin(e.t * 1.7) * 0.07 * e.o); n.dai.scale.setScalar(1 - e.d * 0.1);
    n.tay.rotation.set(e.w * 0.6 + e.h * 0.9 + keo * 0.9 + danh * 0.7, 0, e.w * 0.12); n.liem.rotation.set(-n.tay.rotation.x - e.w * 0.15 - e.h * 0.95 - danh * 0.9 + keo * 0.3, e.h * 0.6, -n.tay.rotation.z - n.than.rotation.z * 0.8 - e.d * 0.08); n.liem.position.y = -0.3 + e.w * 0.02;
    n.den.rotation.set(-n.liem.rotation.x - n.tay.rotation.x + Math.sin(e.t * 2.3) * 0.12 * e.o + e.rung * 0.05, 0, Math.sin(e.t * 1.9) * 0.1 * e.o); n.den.scale.setScalar(1 + e.w * 0.35);
  },
});

/** E Miêu Kính: linh miêu trắng giáp tím viền vàng, lưng cõng gương bạc tròn; lõi bạc của gương là chỗ ngắt chiêu. */
const CT = chan([0.36, 1.04, -0.6], [0.4, -0.66], 0.55, 0.55, -1, 0.3, 0.2), CS = chan([0.33, 1.06, 0.66], [0.39, 0.72], 0.57, 0.57, 1, 0.3, 0.2), CTT = guong(CT), CST = guong(CS);
const mieuKinh = loai({
  chat: { ...CHAT, vai: [DO] }, mau: TRANG_S, do: 1, goc: 1.4,
  nan(sang) {
    const T: Vong[] = [[0, 1.06, 1.0, 0.2, 0.2], [0, 1.12, 0.78, 0.38, 0.4], [0, 1.1, 0.32, 0.38, 0.4], [0, 1.16, -0.18, 0.44, 0.47], [0, 1.28, -0.6, 0.43, 0.46], [0, 1.4, -0.9, 0.3, 0.34]], m = new Nan().khoi((_t, ny) => (ny < -0.35 ? SU : TRANG), T, { n: 11, min: 2, meo: 0.03 });
    // Lông sườn, giáp tím xếp lớp vai và hông, đai vàng, lụa đỏ mận, chuông
    m.ngoi(T, { hang: 3, cot: 5, tu: 0.66, den: 0.2, goc: [-20, 200], dai: 0.38, rong: 0.36, day: 0.045, mau: [TRANG, TRANG2, TRANG], vien: SU, xuoi: -1, venh: 0.12 });
    m.doi((q) => { for (let i = 0; i < 3; i++) q.vay([TIM, TIM2, TIM][i], VANG, [0.2 + i * 0.09, 1.72 - i * 0.12, -0.5 + i * 0.02], [0.24 - i * 0.04, -0.2 - i * 0.12, 0.06], [0.6 + i * 0.25, 1, 0], 0.62 - i * 0.05, 0.07); for (let i = 0; i < 2; i++) q.vay([TIM2, TIM][i], VANG, [0.2 + i * 0.1, 1.48 - i * 0.12, 0.72], [0.2 - i * 0.04, -0.24 - i * 0.12, 0.04], [0.7 + i * 0.3, 1, 0], 0.52, 0.06); q.gai(SANG, [[0.36, 1.68, -0.42], [0.5, 1.86, -0.34], [0.48, 2.06, -0.26]], 0.05, 5); lua(q, [0.4, 1.36, 0.1], 0.7, 0.14, 0.12, 0.3); });
    m.khoi((t) => (t < 0.28 || t > 0.72 ? SANG : DONG), [[0, 1.13, -0.02, 0.45, 0.47], [0, 1.13, 0.02, 0.47, 0.49], [0, 1.12, 0.16, 0.46, 0.48], [0, 1.12, 0.2, 0.44, 0.46]], { n: 12, meo: 0 }).khoi(DO2, [[0, 1.36, -0.76, 0.38, 0.42], [0, 1.4, -0.86, 0.35, 0.38]], { n: 11, meo: 0.03 }); chuong(m, [0, 1.04, -0.98], 0.13);
    // Đuôi xù cong ngược
    m.khoi((t) => (t > 0.8 ? TIM3 : Math.floor(t * 9) % 3 === 2 ? TRANG2 : TRANG), [[0, 1.14, 0.94, 0.12], [0, 1.2, 1.2, 0.15], [0.06, 1.5, 1.36, 0.19], [0.1, 1.86, 1.24, 0.18], [0.08, 2.0, 1.02, 0.1], [0.06, 1.98, 0.9, 0]], { n: 7, min: 2, meo: 0.06 });
    // Đầu linh miêu: má xù, tai chùm lông, mũ trán vàng khắc, mắt tím
    const HD: Vong[] = [[0, 0.0, 0.2, 0.26, 0.26], [0, 0.07, -0.05, 0.34, 0.29], [0, 0.04, -0.26, 0.28, 0.21], [0, -0.03, -0.42, 0.18, 0.13], [0, -0.05, -0.52, 0.12, 0.085]], d = new Nan().khoi((t, ny) => (ny < -0.4 || t > 0.7 ? SU : TRANG), HD, { n: 11, meo: 0.02 }).hon(THIT, [0, 0.02, -0.53], [0.055, 0.035, 0.04]).khoi(SU, [[0, -0.14, 0, 0.17, 0.07], [0, -0.19, -0.26, 0.11, 0.05], [0, -0.17, -0.42, 0.05, 0.03]], { n: 7 }).vay(VANG, SANG, [0, 0.4, -0.02], [0, -0.22, -0.24], [0, 0.8, -1], 0.26, 0.06).phien(SANG, VANG, liem(0.13, 0.06, 0.2, Math.PI - 0.2, 8), 0.03, { at: [0, 0.32, -0.2], rot: [-0.3, 0, 0] });
    d.doi((q) => { q.phien(TRANG, TIM2, [[-0.12, 0], [0.11, 0], [0.09, 0.16], [0.03, 0.34], [-0.07, 0.18]], 0.06, { at: [0.22, 0.24, 0.02], rot: [-0.1, -0.3, -0.38] }).phien(THIT, TIM3, [[-0.06, 0.02], [0.06, 0.02], [0.02, 0.24]], 0.02, { at: [0.225, 0.24, -0.025], rot: [-0.1, -0.3, -0.38] }).gai(DEN, [[0.35, 0.53, 0.0], [0.39, 0.64, 0.02], [0.37, 0.74, 0.05]], 0.028, 4); q.hon(DEN, [0.155, 0.105, -0.335], [0.085, 0.045, 0.045], [0, 0.45, 0.3], 0, 0).hon(MAT, [0.158, 0.108, -0.352], [0.07, 0.03, 0.042], [0, 0.45, 0.3], 0, 0); for (let i = 0; i < 4; i++) q.vay([TRANG, SU, TRANG2, SU][i], SU, [0.25 - i * 0.03, 0.08 - i * 0.09, -0.12 + i * 0.01], [0.22 - i * 0.03, -0.1 - i * 0.07, 0.12], [1, 0.1, -0.6], 0.18, 0.035); q.gai(SU, [[0.07, -0.1, -0.46], [0.075, -0.24, -0.48]], 0.024, 4).gai(SU, [[0.09, -0.06, -0.48], [0.36, -0.03, -0.46]], 0.007, 3).gai(SU, [[0.09, -0.08, -0.48], [0.35, -0.14, -0.44]], 0.007, 3); q.ong(SANG, [[0.33, 0.12, -0.02], [0.36, -0.12, -0.04]], 0.01, 0.01, 3, 1).hon(TIM3, [0.36, -0.19, -0.04], [0.04, 0.085, 0.04]); });
    // Gương: vành vàng khắc, ngọn lửa bạc quanh vành, mặt gương tím bạc nhiều mảnh
    const g = new Nan(), cy = 0.72, R = 0.52; g.dat([0, cy, 0], [-Math.PI / 2, 0, 0], 1, (q) => q.tien((t, ny) => (ny < -0.9 ? TIM : t < 0.35 ? DONG : t < 0.7 ? SANG : VANG), [[R - 0.04, -0.07], [R + 0.07, -0.05], [R + 0.09, 0.02], [R + 0.03, 0.08], [R - 0.05, 0.05], [R - 0.05, 0.02]], 16)); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, b = ((i + 1) / 12) * TAU, r = R - 0.04; g.phien(i % 3 === 0 ? GUONG2 : i % 3 === 1 ? GUONG : TIM3, GUONG, [[Math.sin(a) * 0.17, Math.cos(a) * 0.17], [Math.sin(a) * r, Math.cos(a) * r], [Math.sin(b) * r, Math.cos(b) * r], [Math.sin(b) * 0.17, Math.cos(b) * 0.17]], 0.03, { at: [0, cy, -0.045 - (i % 2) * 0.008] }); }
    for (let i = 0; i < 9; i++) { const a = ((i - 4) / 4) * 2.15, x = Math.sin(a), y = Math.cos(a); g.gai(i % 2 ? SANG : BAC, [[x * (R + 0.05), cy + y * (R + 0.05), 0], [x * (R + 0.13) + y * 0.04, cy + y * (R + 0.11), 0.01], [x * (R + 0.16) - y * 0.03 * Math.sign(x || 1), cy + y * (R + (i === 4 ? 0.24 : 0.18)), 0.02]], 0.05, 5); } g.phien(VANG, SANG, liem(0.36, 0.16, 0.5, Math.PI * 1.75, 10), 0.03, { at: [0, cy, 0.09] }).khoi(DONG, [[0, -0.06, 0.02, 0.2, 0.12], [0, 0.1, 0.01, 0.13, 0.08], [0, 0.22, 0, 0.17, 0.07]], { n: 8 }).vay(VANG, SANG, [0, 0.26, -0.07], [0, -0.26, -0.06], [0, 0.1, -1], 0.24, 0.05);
    const s = new Nan(true).dat([0, 0, 0], [-Math.PI / 2, 0, 0], 1, (q) => q.tien((t) => (t > 0.5 ? TRANG_S : TIM_S), [[0.17, 0.02], [0.18, 0.06], [0.11, 0.1], [0, 0.13]], 12)); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; s.khoi(TIM_S, [[Math.sin(a) * 0.16, Math.cos(a) * 0.16, -0.06, 0.02, 0.012], [Math.sin(a) * 0.42, Math.cos(a) * 0.42, -0.06, 0]], { n: 4, meo: 0 }); }
    const dui = (C: typeof CT, sau: boolean, k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { q.khoi(TRANG, sau ? [[0, 0.12, 0.02, 0.19, 0.27], [0.02, -0.16, 0, 0.19, 0.25], [0, -C.L1, 0, 0.12, 0.14]] : [[0, 0.16, 0, 0.19, 0.23], [0.02, -0.16, 0, 0.18, 0.21], [0, -C.L1, 0, 0.12, 0.13]], { n: 8 }); q.vay(TIM, VANG, [0.13, -0.02, -0.06], [0.04, -0.42, 0.0], [1, 0.1, -0.4], 0.32, 0.05); }).luoi(DA());
    const cang = (C: typeof CT, k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi(TRANG, [[0, 0.05, 0, 0.13], [0, -0.18, 0, 0.115], [0, -C.L2 + 0.1, 0, 0.11]], { n: 8 }).khoi((t) => (t < 0.22 || t > 0.78 ? SANG : DONG), [[0, -0.1, 0, 0.145], [0, -0.13, 0, 0.155], [0, -0.32, 0, 0.14], [0, -0.35, 0, 0.13]], { n: 9, meo: 0 }).vay(TIM2, VANG, [0, -0.0, -0.13], [0, -0.3, -0.01], [0, 0, -1], 0.2, 0.045).dat([0, -C.L2, 0], [C.bu, 0, C.ngh], 1, (w) => banVuot(w, SU, VANG, 0.17, 0.3, 0.17, 0.17, 4))).luoi(DA());
    const cap = (C: typeof CT, sau: boolean, k: number) => { const c = khop([0, -C.L1, 0], cang(C, k)); return [khop([0, 0, 0], dui(C, sau, k), c), c] as const; }, [l0, g0] = cap(CT, false, 1), [l1, g1] = cap(CT, false, -1), [l2, g2] = cap(CS, true, 1), [l3, g3] = cap(CS, true, -1);
    const loi = khop([0, cy, -0.06], s.luoi(sang)), kinh = khop([0, 1.58, 0.12], g.luoi(DA()), loi), dau = khop([0, 1.52, -1.04], d.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, kinh);
    return { goc: [than, l0, l1, l2, l3], nodes: { than, dau, kinh, loi, l0, g0, l1, g1, l2, g2, l3, g3 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(0, Math.cos(e.g * TAU * 2) * 0.03 * e.r + e.b * 0.012 - e.w * 0.08 + e.h * 0.03, keo * 0.12 - danh * 0.22 + e.w * 0.05 - e.h * 0.08); T.rotation.set(c * 0.02 * e.r + e.w * 0.03 - danh * 0.05, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.dau.rotation.set(e.b * 0.03 - e.w * 0.24 + e.h * 0.2 + danh * 0.3 - keo * 0.2 - e.s * 0.35 + c * 0.04 * e.r, Math.sin(e.t * 0.7) * 0.2 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.35, e.lao * 0.1);
    n.kinh.rotation.set(0.42 - e.w * 0.36 - e.h * 0.12 + e.b * 0.01 + e.rung * 0.012 + e.r * 0.05, 0, e.s * Math.sin(e.t * 9) * 0.06); n.loi.rotation.z = e.t * 0.4 + e.w0 * e.w0 * 7; n.loi.scale.setScalar(0.85 + e.w * 0.4 + e.b * 0.03 + e.h * 0.2);
    dungChan(n.l0, n.g0, CT, T, e, e.g, 0.44, 0.2, -e.w * 0.08, e.d * 0.14); dungChan(n.l1, n.g1, CTT, T, e, e.g + 0.5, 0.44, 0.2, -e.w * 0.08, e.d * 0.05); dungChan(n.l2, n.g2, CS, T, e, e.g + 0.6, 0.44, 0.2, e.w * 0.05, e.d * 0.14); dungChan(n.l3, n.g3, CST, T, e, e.g + 0.1, 0.44, 0.2, e.w * 0.05, e.d * 0.05);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { mao_n1: mieuGiay, mao_n2: nguTrang, mao_v1: roiQuat, mao_v2: liemAnh, mao_e: mieuKinh };
