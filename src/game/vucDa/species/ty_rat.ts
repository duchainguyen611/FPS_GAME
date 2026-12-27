import type { SpeciesDef } from '../zodiac';
import { banVuot, bong, chan, DA, dungChan, guong, khop, loai, Nan, so, THEP, xoChan, type Vong, type XYZ } from './khungA';

/**
 * Tầng Tý: đàn của Phán Quan Âm Phủ. Lông xám than, xương ngà, đồng cũ, vải đỏ bạc màu, giấy vàng mã; lửa ma lục.
 */
const LONG = 0x37323a, LONG2 = 0x4c444b, LONG3 = 0x5f555a, THIT = 0x8a5f5a, XUONG = 0xc4b795, XUONG2 = 0x9d9075, DONG = 0x7a5530, VANG = 0xa97f42, SANG = 0xdcb56a, DO = 0x7a2023, DO2 = 0x4f171b, GIAY = 0xada383, GIAY2 = 0x8a8468, THEP_ = 0x5a6068, THEP2 = 0x8d949c, DEN = 0x201d22, GO = 0x4a2822, GO2 = 0x63382c, BIA = 0x5d6468, BIA2 = 0x858d90;
const MA = 0x3dff94, MA2 = 0xc0ffdc, BAN_LE = 0xff4020;
/** Mặt của từng màu, theo lông than, bia mộ và đồng khắc của Phán Quan. */
const CHAT = { long: [LONG, LONG2, LONG3], kim: [DONG, VANG, SANG], thep: [THEP_, THEP2], go: [GO, GO2], vai: [DO, DO2] };
const TAU = Math.PI * 2;

/** N1 Chuột Khoan: chuột cống gù, đuôi là mũi khoan đồng có rãnh sáng; đuôi khoan là chỗ ngắt chiêu. */
const chuotKhoan = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.5,
  nan(sang) {
    const m = new Nan().khoi(bong(LONG2, LONG, LONG3), [[0, 0.35, 0.5, 0.1, 0.1], [0, 0.4, 0.38, 0.21, 0.19], [0, 0.45, 0.14, 0.26, 0.26], [0, 0.43, -0.12, 0.23, 0.22], [0, 0.4, -0.34, 0.16, 0.16], [0, 0.4, -0.44, 0.12, 0.12]], { n: 8, meo: 0.07 });
    for (let i = 0; i < 4; i++) m.vay(i % 2 ? LONG3 : LONG2, LONG3, [0, 0.62 + Math.sin(i * 1.1) * 0.05, -0.34 + i * 0.17], [0, 0.1, 0.24], [0, 1, -0.3], 0.16, 0.03);
    m.doi((q) => { for (let i = 0; i < 3; i++) q.vay(LONG2, LONG3, [0.2, 0.5 - (i % 2) * 0.05, -0.2 + i * 0.2], [0.08, -0.06, 0.2], [1, 0.5, 0], 0.18, 0.025); });
    // Yên vải đỏ, đồng tiền, đai thép
    m.vai((t) => (t > 0.8 ? SANG : DO), 4, 3, (u, v) => { const g = (u - 0.5) * 3.0; return [Math.sin(g) * 0.28, 0.45 + Math.cos(g) * 0.285, -0.12 + v * 0.26 + Math.sin(u * 14) * 0.02 * v]; }, 0.025);
    m.tien(SANG, [[0.1, 0], [0.1, 0.025], [0.04, 0.03], [0.04, 0.012]], 8, [0, 0.735, 0.03]);
    const d = new Nan().khoi(bong(LONG2, LONG, THIT), [[0, 0, 0.08, 0.12, 0.12], [0, 0.04, -0.07, 0.155, 0.145], [0, 0.01, -0.22, 0.115, 0.1], [0, -0.03, -0.38, 0.06, 0.06], [0, -0.035, -0.45, 0.035, 0.035]], { n: 7 }).hon(THIT, [0, -0.025, -0.46], [0.035, 0.03, 0.03]).khoi(THIT, [[0, -0.08, -0.08, 0.08, 0.05], [0, -0.13, -0.24, 0.055, 0.03], [0, -0.13, -0.33, 0.03, 0.02]], { n: 5 });
    d.doi((q) => {
      q.phien(THIT, LONG3, Array.from({ length: 7 }, (_, i) => [Math.cos((i / 7) * TAU) * 0.12, Math.sin((i / 7) * TAU) * 0.13] as [number, number]), 0.035, { at: [0.16, 0.2, 0.0], rot: [-0.15, -0.35, -0.5], vat: 0.25 });
      q.gai(XUONG, [[0.022, -0.07, -0.4], [0.022, -0.15, -0.42], [0.018, -0.2, -0.39]], 0.022, 4); q.vay(LONG, LONG3, [0.04, 0.13, -0.2], [0.1, 0.04, 0.13], [0.3, 1, -0.4], 0.08, 0.025);
      for (let i = 0; i < 2; i++) q.gai(GIAY, [[0.05, -0.02 - i * 0.02, -0.4], [0.24, 0.03 - i * 0.08, -0.43]], 0.007, 3);
    });
    const ds = new Nan(true); ds.doi((q) => q.hon(MA, [0.112, 0.075, -0.17], [0.026, 0.028, 0.036], [0, 0, 0], 0, 0));
    // Đuôi khoan dọc +Z, tự quay quanh trục
    const k = new Nan().khoi(khoanhDuoi, [[0, 0, -0.08, 0.09], [0, 0, 0.12, 0.085], [0, 0, 0.26, 0.1]], { n: 7 });
    k.dat([0, 0, 0.24], [Math.PI / 2, 0, 0], 1, (q) => q.tien((t) => (t < 0.18 ? DONG : t < 0.3 ? SANG : t < 0.62 ? VANG : 0xcfa968), [[0.1, 0], [0.15, 0.02], [0.15, 0.08], [0.12, 0.1], [0.125, 0.2], [0.085, 0.4], [0.045, 0.6], [0, 0.78]], 7));
    for (let i = 0; i < 6; i++) { const g = i * 1.75, z = 0.4 + i * 0.09, r = 0.135 - i * 0.018; k.gai(DONG, [[Math.cos(g) * r, Math.sin(g) * r, z], [Math.cos(g + 0.6) * (r + 0.05), Math.sin(g + 0.6) * (r + 0.05), z + 0.03]], 0.035, 4); }
    const xoan: XYZ[] = Array.from({ length: 9 }, (_, i) => { const g = i * 1.25, r = 0.14 - i * 0.0135; return [Math.cos(g) * r, Math.sin(g) * r, 0.36 + i * 0.068]; });
    const ks = new Nan(true).ong(MA, xoan, 0.026, 0.012, 4, 1).vong(MA2, 0.125, 0.018, [0, 0, 0.345], [0, 0, 0], 8, 3);
    const chanC = (q: Nan, z: number, tr: number) => { q.khoi(LONG, [[0.15, 0.4, z, 0.1, 0.13], [0.23, 0.26, z + tr * 0.05, 0.075, 0.09], [0.24, 0.13, z + tr * 0.09, 0.042]], { n: 6 }).khoi(THIT, [[0.24, 0.17, z + tr * 0.09, 0.042], [0.245, 0.05, z + 0.02, 0.034]], { n: 5 }); q.dat([0.25, 0, z], [0, -0.2, 0], 1, (w) => banVuot(w, THIT, XUONG, 0.07, 0.17, 0.05, 0.06, 3)); };
    const cheo = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => chanC(q, -0.26, -1)).dat([0, 0, 0], [0, 0, 0], [-g, 1, 1], (q) => chanC(q, 0.3, 1)).luoi(DA());
    const dau = khop([0, 0.43, -0.42], d.luoi(DA()), ds.luoi(sang)), duoi = khop([0, 0.4, 0.47], k.luoi(THEP()), ks.luoi(sang)), l0 = cheo(1), l1 = cheo(-1), than = khop([0, 0, 0], m.luoi(DA()), dau, duoi);
    return { goc: [than, l0, l1], nodes: { than, dau, duoi, l0, l1 } };
  },
  dong(n, e) {
    const s2 = Math.sin(e.g * TAU * 2), c = Math.sin(e.g * TAU);
    n.nga.position.y += e.h * 0.36; n.nga.rotation.x += e.h * 0.4; n.than.position.set(0, Math.abs(c) * 0.03 * e.r + e.b * 0.008 - e.w * 0.07, -Math.max(0, e.a) * 0.2 - e.h * 0.2);
    n.than.rotation.set(-e.w * 0.14 + e.h * 0.12 + e.a * -0.12 + s2 * 0.05 * e.r, c * 0.06 * e.r + e.lao * 0.2, 0);
    n.dau.rotation.set(e.w * 0.05 + e.h * 0.1 + e.a * 0.3 - e.s * 0.4 + Math.sin(e.t * 9) * 0.03 * e.o, -c * 0.08 * e.r + e.lao * 0.3 - e.d * 0.35 + Math.sin(e.t * 0.9) * 0.15 * e.o * (1 - e.r), 0);
    n.duoi.rotation.set(-0.62 - e.w * 1.15 + e.h * 0.2 + e.r * 0.2 + e.d * 0.6 + Math.sin(e.t * 1.6) * 0.06 * e.o, Math.sin(e.t * 1.3) * 0.12 * e.o + c * 0.15 * e.r + e.d * 0.4, e.t * 0.8 * 1 + e.w0 * e.w0 * 26 + e.g * 2);
    xoChan(n.l0, 0.4, e.g, 0.2, 0.09, e, -e.w * 0.06 + e.h * 0.1, e.d * 0.05 + e.h * 0.03, 0.5, e.d * 0.2); xoChan(n.l1, 0.4, e.g + 0.5, 0.2, 0.09, e, e.w * 0.05 - e.h * 0.08, e.d * 0.08 + e.h * 0.08, 0.5, e.d * 0.2);
  },
});
function khoanhDuoi(t: number) { return Math.floor(t * 4) % 2 ? LONG3 : THIT; }

/** N2 Đèn Vong: đèn tang sáu cạnh có hàm răng, trong bụng cháy bấc lửa ma; bấc là chỗ ngắt chiêu. */
const denVong = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.35, to: 1.08,
  nan(sang) {
    const m = new Nan(), goc = (i: number) => (i / 6) * TAU + TAU / 12, R = (y: number) => 0.27 + Math.sin((y - 0.2) * 4.2) * 0.055;
    const P = (i: number, y: number, r = 1): XYZ => [Math.sin(goc(i)) * R(y) * r, y, -Math.cos(goc(i)) * R(y) * r];
    // Sáu vách giấy; ba vách trước chỉ tới môi trên để hở miệng
    for (let i = 0; i < 6; i++) { const truoc = i === 5 ? 1 : i === 0 || i === 4 ? 0.6 : 0, y1 = 0.78, y0 = 0.2 + truoc * 0.31; m.vai((t, _n, k) => (t > 0.86 || (k + i) % 3 === 0 ? GIAY2 : GIAY), 2, 2, (u, v) => { const y = y1 + (y0 - y1) * v, a = P(i, y), b = P(i + 1, y); return [a[0] + (b[0] - a[0]) * u, y, a[2] + (b[2] - a[2]) * u]; }, 0.02); }
    for (let i = 0; i < 6; i++) m.ong(DONG, [P(i, 0.18, 1.05), P(i, 0.48, 1.06), P(i, 0.8, 1.05)], 0.018, 0.018, 4, 1);
    // Mái đèn cong, sáu đầu đao, móc treo
    m.tien((t, ny) => (ny < -0.3 ? DEN : t < 0.4 ? DONG : t < 0.7 ? THEP_ : VANG), [[0.2, 0.76], [0.43, 0.75], [0.44, 0.79], [0.27, 0.85], [0.17, 0.95], [0.19, 0.965], [0.1, 1.0], [0.04, 1.06]], 6, [0, 0, 0], [0, TAU / 12, 0]);
    for (let i = 0; i < 6; i++) { const x = Math.sin(goc(i)), z = -Math.cos(goc(i)); m.gai(SANG, [[x * 0.4, 0.78, z * 0.4], [x * 0.5, 0.8, z * 0.5], [x * 0.53, 0.9, z * 0.53]], 0.03, 4); }
    m.vong(SANG, 0.055, 0.016, [0, 1.1, 0], [0, 0, 0], 8, 3);
    for (let i = 0; i < 5; i++) { const g = -0.95 + i * 0.475, y = 0.515 - (Math.abs(i - 2) === 2 ? 0.1 : 0), r = R(y) * 0.95; m.gai(XUONG, [[Math.sin(g) * r, y + 0.02, -Math.cos(g) * r], [Math.sin(g) * r * 1.03, y - 0.1 - (i % 2) * 0.03, -Math.cos(g) * r * 0.98]], 0.032, 4); }
    m.doi((q) => { q.vay(DEN, DONG, [0.02, 0.63, -0.33], [0.17, 0.08, 0.06], [0.2, 0.2, -1], 0.06, 0.022); });
    // Hàm dưới: chậu đồng xoay quanh bản lề phía sau
    const h = new Nan().tien((t, ny) => (ny > 0.4 ? DEN : t < 0.5 ? DONG : GIAY2), [[0.05, -0.1], [0.2, -0.07], [0.29, 0.02], [0.3, 0.08], [0.24, 0.06], [0.1, 0]], 6, [0, 0, -0.27], [0, TAU / 12, 0]);
    for (let i = 0; i < 6; i++) { const g = -1.1 + i * 0.44; h.gai(XUONG, [[Math.sin(g) * 0.27, 0.06, -0.27 - Math.cos(g) * 0.27], [Math.sin(g) * 0.27, 0.17 + (i % 2) * 0.04, -0.27 - Math.cos(g) * 0.27]], 0.032, 4); }
    h.gai(SANG, [[0, -0.08, -0.27], [0, -0.2, -0.27]], 0.04, 5);
    const s = new Nan(true).khoi((t) => (t < 0.4 ? MA2 : t < 0.75 ? MA : 0x1fc070), [[0, 0.2, -0.04, 0.07], [0, 0.3, -0.06, 0.135], [0.01, 0.43, -0.05, 0.09], [-0.02, 0.62, 0, 0]], { n: 6 }); s.doi((q) => { q.hop(MA, 0.1, 0.035, 0.02, [0.1, 0.615, -0.325], [0, -0.3, 0.45]); q.khoi(MA, [[0.09, 0.26, 0, 0.05], [0.13, 0.36, 0, 0.035], [0.11, 0.46, 0, 0]], { n: 4 }); });
    const g = new Nan(); for (let i = 1; i < 5; i++) { const x = Math.sin(goc(i)), z = -Math.cos(goc(i)), L = 0.24 + so(i, 5) * 0.16; g.vai((t) => (t > 0.75 ? DO : i % 2 ? GIAY : DO2), 1, 3, (u, v) => [x * 0.47 + (u - 0.5) * 0.09 * z, -v * L, z * 0.47 + (u - 0.5) * 0.09 * -x + Math.sin(v * 4 + i) * 0.03], 0.012); }
    const ham = khop([0, 0.2, 0.27], h.luoi(THEP())), dai = khop([0, 0.8, 0], g.luoi(DA())), bac = khop([0, 0, 0], s.luoi(sang)), than = khop([0, 0, 0], m.luoi(DA()), ham, dai, bac);
    return { goc: [than], nodes: { than, ham, dai, bac } };
  },
  dong(n, e) {
    n.than.position.set(0, Math.sin(e.t * 1.7) * 0.07 * e.o + e.w * 0.08, e.w * 0.08 - e.h * 0.22 - e.a * 0.2); n.than.rotation.set(-e.r * 0.22 + e.w * 0.28 - e.h * 0.35 - e.a * 0.25, Math.sin(e.t * 0.8) * 0.15 * e.o, Math.sin(e.t * 1.3) * 0.07 * e.o + e.lao * 0.3);
    const nhai = Math.max(0, Math.sin(e.t * 3.1)) * 0.08 * e.o; n.ham.rotation.x = 0.26 + nhai + e.w * 0.42 - e.h * 0.2 + (e.a < 0 ? -e.a * 0.5 : -e.a * 0.15) + e.s * 0.3 + e.d * 0.2;
    n.dai.rotation.set(e.r * 0.25 - e.h * 0.2, Math.sin(e.t * 1.1) * 0.12 * e.o, Math.sin(e.t * 2) * 0.05 * e.o); n.bac.scale.set(1 + e.rung * 0.06, (1 + Math.sin(e.t * 13) * 0.05) * (1 + e.w * 0.18 - e.h * 0.3) * (1 - e.d * 0.8), 1 + e.rung * 0.06);
  },
});

/** V1 Phu Chuông: phu mộ gầy tay dài, chuông đồng úp thay đầu; dùi đồng tay phải là chỗ ngắt chiêu. */
const phuChuong = loai({
  chat: CHAT, mau: MA, do: -1, goc: 1.45,
  nan(sang) {
    const m = new Nan().khoi(bong(LONG3, XUONG2, LONG), [[0, 0.76, 0.05, 0.17, 0.12], [0, 0.96, 0.08, 0.15, 0.11], [0, 1.2, 0.08, 0.21, 0.16], [0, 1.42, 0, 0.29, 0.17], [0, 1.55, -0.08, 0.2, 0.13], [0, 1.62, -0.2, 0.08, 0.08]], { n: 8 });
    for (let i = 0; i < 3; i++) m.doi((q) => q.ong(XUONG, [[0.02, 1.38 - i * 0.11, -0.16 + i * 0.03], [0.16, 1.4 - i * 0.11, -0.13 + i * 0.03], [0.23, 1.36 - i * 0.11, 0.0 + i * 0.02]], 0.024, 0.014, 4, 1));
    // Áo mộ rách: hai lớp vải, khăn đỏ, đai và tiền đồng
    m.vai((t, _n, k) => (t > 0.85 ? DEN : k % 3 === 0 ? LONG3 : 0x4a4644), 9, 4, (u, v) => { const g = u * TAU * 0.999, r = 0.17 + v * 0.16 + Math.sin(u * 40) * 0.02 * v; return [Math.sin(g) * r, 0.92 - v * (0.48 + Math.sin(u * 31) * 0.07 * v), 0.05 + Math.cos(g) * r * 0.85]; }, 0.02);
    m.vai((t) => (t > 0.9 ? SANG : DO), 2, 4, (u, v) => [0.02 + (u - 0.5) * 0.2 + v * 0.05, 0.95 - v * 0.62, -0.1 - v * 0.17 + Math.sin(u * 3) * -0.02], 0.02).vong(DONG, 0.165, 0.035, [0, 0.93, 0.06], [Math.PI / 2, 0, 0], 8);
    for (let i = 0; i < 5; i++) { const g = ((i - 2) / 2) * 1.35, x = Math.sin(g), z = Math.cos(g); m.vay(i % 2 ? LONG2 : DO2, LONG3, [x * 0.2, 1.54, z * 0.12], [x * 0.2, -0.36, z * 0.13], [x, 0.3, z], 0.26, 0.03); }
    m.xich(DONG, [[-0.2, 1.52, -0.13], [-0.02, 1.2, -0.17], [0.12, 1.0, -0.12]], 0.04).tien(SANG, [[0.07, -0.01], [0.07, 0.012]], 8, [0.1, 0.8, -0.2], [Math.PI / 2, 0, 0]);
    // Đầu: chuông úp có vấu, viền loe, đầu sọ khuất trong bóng
    const d = new Nan().tien((t, ny) => (ny < -0.2 ? DEN : t < 0.62 ? DONG : t < 0.7 ? SANG : VANG), [[0.1, 0.1], [0.2, 0.05], [0.26, 0.02], [0.27, 0.06], [0.215, 0.14], [0.195, 0.24], [0.19, 0.25], [0.18, 0.36], [0.13, 0.46], [0.05, 0.5]], 10, [0, 0, -0.02]);
    for (let i = 0; i < 5; i++) { const g = i * TAU / 5; d.hon(SANG, [Math.sin(g) * 0.205, 0.2, -0.02 - Math.cos(g) * 0.205], 0.026); } d.vong(SANG, 0.05, 0.02, [0, 0.54, -0.02], [0, 0.5, 0], 8, 4).vong(SANG, 0.2, 0.012, [0, 0.3, -0.02], [Math.PI / 2, 0, 0], 10, 3);
    d.khoi(XUONG2, [[0, 0.12, -0.04, 0.12, 0.12], [0, 0.0, -0.07, 0.115, 0.115], [0, -0.08, -0.1, 0.075, 0.07], [0, -0.13, -0.11, 0.045, 0.04]], { n: 7 }).hon(DEN, [0.05, -0.0, -0.165], [0.035, 0.032, 0.03]).hon(DEN, [-0.05, -0.0, -0.165], [0.035, 0.032, 0.03]);
    d.doi((q) => { for (let i = 0; i < 3; i++) q.gai(LONG, [[0.1 + i * 0.02, 0.04, -0.08 + i * 0.07], [0.13 + i * 0.02, -0.12, -0.08 + i * 0.08], [0.12, -0.26 - i * 0.03, -0.06 + i * 0.08]], 0.04, 4); });
    d.vai((t) => (t > 0.85 ? DO2 : DO), 1, 5, (u, v) => [0.03 + v * 0.1 + Math.sin(v * 5) * 0.03, 0.5 - v * 0.42 + (u - 0.5) * 0.02, 0.05 + v * 0.36 + (u - 0.5) * 0.1], 0.015);
    const ds = new Nan(true); ds.doi((q) => q.hon(MA, [0.05, 0.0, -0.188], [0.019, 0.017, 0.012], [0, 0, 0], 0, 0));
    const canhTay = (a: Nan) => { a.khoi(XUONG2, [[0, 0.03, 0, 0.075], [0.06, -0.24, 0.05, 0.055], [0.09, -0.48, 0.07, 0.06]], { n: 6 }).khoi(XUONG, [[0.09, -0.45, 0.07, 0.062], [0.09, -0.74, -0.04, 0.05], [0.08, -0.96, -0.15, 0.04]], { n: 6 }).khoi((t) => (t > 0.35 && t < 0.65 ? SANG : DONG), [[0.09, -0.66, -0.01, 0.066], [0.085, -0.78, -0.06, 0.066], [0.08, -0.88, -0.11, 0.058]], { n: 7 }); };
    const p = new Nan(); canhTay(p); p.vay(DO2, LONG3, [0.0, 0.06, 0], [0.12, -0.24, 0.02], [1, 0.4, 0], 0.24, 0.03).hon(XUONG2, [0.08, -1.0, -0.18], [0.06, 0.055, 0.07]);
    p.dat([0.08, -1.01, -0.19], [-1.35, 0, 0], 1, (q) => { q.tru(GO2, 0.024, 0.028, 0.62, [0, 0.16, 0], [0, 0, 0], 6); q.dat([0, 0.48, 0], [0, 0, 0], 1, (w) => { w.dat([0, 0, 0], [0, 0, Math.PI / 2], 1, (z) => z.tien((t) => (t < 0.2 || t > 0.8 ? SANG : DONG), [[0.1, -0.2], [0.115, -0.17], [0.105, -0.06], [0.105, 0.06], [0.115, 0.17], [0.1, 0.2]], 8)); }); });
    const ps = new Nan(true).dat([0.08, -1.01, -0.19], [-1.35, 0, 0], 1, (q) => q.dat([0, 0.48, 0], [0, 0, Math.PI / 2], 1, (z) => { for (const y of [-0.1, 0.1]) z.tien(MA, [[0.1, y - 0.022], [0.122, y], [0.1, y + 0.022]], 8); for (const k of [-1, 1]) z.hon(MA2, [0, k * 0.2, 0], [0.07, 0.03, 0.07], [0, 0, 0], 0, 0); }));
    const tr = new Nan().dat([0, 0, 0], [0, 0, 0], [-1, 1, 1], (q) => { canhTay(q); q.vay(DO2, LONG3, [0.0, 0.06, 0], [0.12, -0.24, 0.02], [1, 0.4, 0], 0.24, 0.03).hon(XUONG2, [0.08, -1.0, -0.18], [0.055, 0.06, 0.06]); for (let i = 0; i < 4; i++) q.gai(XUONG, [[0.035 + i * 0.03, -1.03, -0.2], [0.02 + i * 0.042, -1.14, -0.25], [0.025 + i * 0.038, -1.24, -0.2]], 0.02, 4); });
    const chanX = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { q.khoi(XUONG2, [[0.1, 0.84, 0.05, 0.06], [0.13, 0.5, -0.05, 0.055], [0.135, 0.44, -0.05, 0.062]], { n: 6 }).khoi(XUONG, [[0.135, 0.46, -0.05, 0.058], [0.14, 0.26, 0.02, 0.042], [0.145, 0.09, 0.03, 0.036]], { n: 6 }).vong(DONG, 0.05, 0.016, [0.142, 0.16, 0.025], [Math.PI / 2, 0, 0], 7, 3); q.dat([0.147, 0, 0.0], [0, -0.15, 0], 1, (w) => banVuot(w, XUONG2, XUONG, 0.075, 0.22, 0.07, 0.085, 3)); }).luoi(DA());
    const dau = khop([0, 1.6, -0.22], d.luoi(THEP()), ds.luoi(sang)), tay = khop([0.3, 1.46, -0.02], p.luoi(DA()), ps.luoi(sang)), tayT = khop([-0.3, 1.46, -0.02], tr.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, tay, tayT), l0 = chanX(1), l1 = chanX(-1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay, tayT, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    n.than.position.set(c * 0.02 * e.r, Math.cos(e.g * TAU * 2) * 0.02 * e.r + e.b * 0.01 - e.h * 0.1, 0); n.than.rotation.set(-e.r * 0.06 + e.w * 0.12 - e.h * 0.28 - danh * 0.12, c * 0.1 * e.r - e.w * 0.2 + e.h * 0.2 + danh * 0.25 - keo * 0.2, e.lao * 0.08 + c * 0.03 * e.r);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.2 - e.s * 0.3, -n.than.rotation.y * 0.6 + e.lao * 0.3, Math.sin(e.t * 1.4) * 0.05 * e.o + c * 0.06 * e.r + e.h * Math.sin(e.t * 30) * 0.05);
    n.tay.rotation.set(-0.06 + c * 0.3 * e.r + e.w * 1.95 + e.h * 0.85 + keo * 1.5 + danh * 0.9, 0, 0.06 - e.w * 0.18); n.tayT.rotation.set(-0.12 - c * 0.4 * e.r + e.w * 0.5 + e.h * 0.4 + danh * 0.3, 0, -0.08 - e.b * 0.02);
    xoChan(n.l0, 0.8, e.g, 0.34, 0.14, e, e.w * 0.1, e.d * 0.05, 0.55, e.d * 0.1); xoChan(n.l1, 0.8, e.g + 0.5, 0.34, 0.14, e, -e.w * 0.14 - e.h * 0.25, e.d * 0.1, 0.55, e.d * 0.1);
  },
});

/** V2 Quan Tài Bách Cước: áo quan sơn son chạy bằng tám chân xương, lưng đội bia; hai bản lề đỏ mép trước là chỗ ngắt chiêu. */
const quanTai = loai({
  chat: CHAT, mau: BAN_LE, do: 1, goc: 1.2,
  nan(sang) {
    const m = new Nan(), Y = 0.72, H = 0.48, W = 0.42, D = 0.84;
    // Thân hòm hở nắp: bốn vách nghiêng, đáy
    m.doi((q) => { q.vai((t) => (t < 0.16 ? GO2 : GO), 4, 2, (u, v) => [W + 0.02 - v * 0.08, Y + H - v * H, -D + u * D * 2], 0.07); for (const z of [-D, -0.28, 0.28, D]) q.hop(z === D || z === -D ? VANG : THEP_, 0.05, H + 0.06, 0.09, [W + 0.02 - 0.04, Y + H / 2, z * 0.985], [0, 0, -0.17]); for (const z of [-0.28, 0.28]) for (const y of [0.1, 0.36]) q.hon(THEP2, [W + 0.045 - (0.46 - y) * 0.17, Y + y, z], 0.03); });
    for (const k of [-1, 1]) m.vai(GO, 2, 2, (u, v) => [(u - 0.5) * 2 * (W - v * 0.08), Y + H - v * H, k * (D - 0.02)], 0.07); m.hop(DEN, W * 1.7, 0.06, D * 1.95, [0, Y + 0.03, 0]);
    m.hop(DEN, W * 1.6, 0.03, D * 1.8, [0, Y + H - 0.2, 0]);
    // Mặt trước: đầu thú đồng ngậm vòng
    m.vay(DONG, SANG, [0, Y + 0.4, -D - 0.02], [0, -0.34, -0.02], [0, 0, -1], 0.4, 0.08).vong(SANG, 0.08, 0.022, [0, Y + 0.06, -D - 0.12], [0.2, 0, 0], 8, 4); m.doi((q) => { q.gai(XUONG, [[0.07, Y + 0.16, -D - 0.1], [0.08, Y + 0.06, -D - 0.16]], 0.03, 4); q.gai(SANG, [[0.13, Y + 0.34, -D - 0.06], [0.24, Y + 0.44, -D - 0.12]], 0.04, 4); });
    // Bia đá dựng sau đuôi hòm, giá sắt
    m.dat([0, Y + 0.2, D + 0.14], [0.1, 0, 0], 1, (q) => { q.phien(BIA, BIA2, [[-0.3, 0], [0.3, 0], [0.31, 0.86], [0.2, 1.04], [0, 1.12], [-0.2, 1.04], [-0.31, 0.86]], 0.16, { vat: 0.1 }); for (const z of [-0.085, 0.085]) { q.hop(DEN, 0.3, 0.07, 0.012, [0, 0.88, z]); for (let i = 0; i < 4; i++) q.hop(DEN, 0.05, 0.11, 0.012, [i % 2 ? 0.07 : -0.07, 0.72 - i * 0.14, z]); } q.hop(THEP_, 0.72, 0.09, 0.22, [0, 0.1, 0]); });
    for (let i = 0; i < 3; i++) m.vai((t) => (t > 0.8 ? DO : GIAY), 1, 2, (u, v) => [W + 0.02 - v * 0.05, Y + 0.36 - v * 0.36, -0.55 + i * 0.55 + (u - 0.5) * 0.1 + v * 0.03], 0.012);
    // Nắp cong, gốc khớp ở mép trước
    const n0 = new Nan().khoi(bong(GO2, GO, DEN), [[0, 0.02, -0.04, 0.47, 0.2], [0, 0.03, 0.2, 0.5, 0.22], [0, 0.03, D * 2 - 0.2, 0.47, 0.2], [0, 0.02, D * 2 + 0.02, 0.44, 0.17]], { n: 8, meo: 0.015, he: [1, 1.05, 1, 1.05, 1, 0.35, 0.18, 0.35] }); for (const z of [0.3, 1.36]) n0.khoi(z < 1 ? DO : DO, [[0, 0.03, z - 0.05, 0.515, 0.235], [0, 0.03, z + 0.05, 0.515, 0.235]], { n: 8, meo: 0, he: [1, 1.05, 1, 1.05, 1, 0.3, 0.1, 0.3] }); n0.hop(SANG, 0.12, 0.05, 1.5, [0, 0.24, 0.86], [0, 0, 0]).tien(SANG, [[0.16, 0], [0.13, 0.05], [0.05, 0.08]], 8, [0, 0.24, 0.84]);
    n0.vay(DONG, SANG, [0, 0.2, 0.05], [0, -0.22, -0.1], [0, 0.4, -1], 0.36, 0.05);
    const s = new Nan(true); s.doi((q) => { q.dat([0.34, Y + H + 0.02, -D - 0.07], [0, 0, Math.PI / 2], 1, (w) => w.tien((t) => (t > 0.35 && t < 0.65 ? 0xff9a6a : BAN_LE), [[0.05, -0.13], [0.085, -0.11], [0.085, -0.03], [0.06, -0.02], [0.06, 0.02], [0.085, 0.03], [0.085, 0.11], [0.05, 0.13]], 7)); q.hon(MA, [0.08, Y + 0.28, -D - 0.1], [0.035, 0.028, 0.03], [0, 0, 0], 0, 0); }); s.hop(MA, W * 1.45, 0.02, D * 1.6, [0, Y + H - 0.17, 0]);
    const cap = (z0: number[], k0: number) => { const q = new Nan(); z0.forEach((z, i) => q.dat([0, 0, 0], [0, 0, 0], [i % 2 ? -k0 : k0, 1, 1], (w) => { const l = z * 0.22, x = 0.86 + Math.abs(z) * 0.03; w.khoi(XUONG2, [[0.34, Y + 0.12, z, 0.07], [0.5, Y + 0.36, z + l * 0.3, 0.05], [0.68, Y + 0.7, z + l * 0.6, 0.065]], { n: 5 }).hon(XUONG, [0.69, Y + 0.71, z + l * 0.6], 0.085).khoi(XUONG, [[0.69, Y + 0.7, z + l * 0.6, 0.065], [x - 0.02, 0.8, z + l * 0.85, 0.045], [x + 0.02, 0.32, z + l, 0.055]], { n: 5 }).vong(DONG, 0.062, 0.018, [x + 0.015, 0.46, z + l * 0.95], [Math.PI / 2, 0, 0], 6, 3).gai(XUONG, [[x + 0.02, 0.34, z + l, 0], [x - 0.02, 0.14, z + l * 1.06, 0], [x - 0.04, 0, z + l * 1.1]].map((p) => [p[0], p[1], p[2]] as XYZ), 0.055, 5); })); return q.luoi(DA()); };
    const nap = khop([0, Y + H + 0.02, -D - 0.02], n0.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), s.luoi(sang), nap), l0 = cap([-0.66, -0.22], 1), l1 = cap([-0.66, -0.22], -1), l2 = cap([0.22, 0.66], 1), l3 = cap([0.22, 0.66], -1);
    return { goc: [than, l0, l1, l2, l3], nodes: { than, nap, l0, l1, l2, l3 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU);
    n.than.position.set(0, e.b * 0.02 + Math.cos(e.g * TAU * 2) * 0.02 * e.r - e.w * 0.12 + e.h * 0.02 - Math.max(0, e.a) * 0.06 - e.d * 0.05, -Math.max(0, e.a) * 0.22 + Math.max(0, -e.a) * 0.12); n.than.rotation.set(e.w * 0.06 - e.h * 0.1 - e.a * 0.1, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.nap.rotation.x = -Math.max(0, Math.sin(e.t * 5)) * 0.03 * e.o * (0.4 + e.r) - e.w * 1.5 - e.rung * 0.02 - e.h * 3.75 - Math.max(0, -e.a) * 0.35 - e.s * 0.2;
    xoChan(n.l0, 0.9, e.g, 0.2, 0.16, e, e.w * 0.05, 0, 0.55, e.d * 0.12); xoChan(n.l1, 0.9, e.g + 0.5, 0.2, 0.16, e, e.w * 0.05, 0, 0.55, e.d * 0.12); xoChan(n.l2, 0.9, e.g + 0.25, 0.2, 0.16, e, 0, 0, 0.55, e.d * 0.12); xoChan(n.l3, 0.9, e.g + 0.75, 0.2, 0.16, e, 0, 0, 0.55, e.d * 0.12);
  },
});

/** E Chuột chũi Cắt Cầu: chuột chũi mù bịt mắt, hai tay là kéo thép; hai mấu kéo lóe sáng là chỗ ngắt chiêu. */
const CC = chan([0.36, 0.92, 0.3], [0.46, 0.2], 0.52, 0.5, 1, 0.42, 0.24, 1), CCT = guong(CC);
const chuotChui = loai({
  chat: CHAT, mau: MA, do: 1, goc: 1.35, to: 1.06,
  nan(sang) {
    const y = (v: number) => v - 1, TC: Vong[] = [[0, y(0.72), 0.56, 0.3, 0.26], [0, y(0.95), 0.46, 0.58, 0.48], [0, y(1.4), 0.32, 0.76, 0.62], [0, y(1.85), 0.02, 0.8, 0.66], [0, y(1.98), -0.34, 0.62, 0.52], [0, y(1.9), -0.62, 0.42, 0.4]], m = new Nan().khoi(bong(LONG2, LONG, LONG3), TC, { n: 9, meo: 0.06 });
    // Lông bết thành mảng than xếp ngói trên lưng
    m.ngoi(TC, { hang: 6, cot: 5, tu: 0.9, den: 0.2, goc: [0, 180], dai: 0.44, rong: 0.52, day: 0.07, mau: [LONG2, LONG3, 0x453e47], vien: 0x7c7078, xuoi: -1, venh: 0.16 });
    // Khăn đỏ rách, bùa đồng, chuông, đai thép có bu lông
    m.vai((t) => (t > 0.88 ? SANG : DO), 5, 2, (u, v) => { const g = (u - 0.5) * 3.3; return [Math.sin(g) * (0.72 + v * 0.1), y(1.98 + Math.cos(g) * 0.54 - v * (0.1 + Math.abs(Math.sin(u * 17)) * 0.14)), -0.34 + v * 0.36 - Math.cos(g) * 0.02]; }, 0.04);
    m.vong(THEP_, 0.62, 0.065, [0, y(0.98), 0.42], [Math.PI / 2 - 0.32, 0, 0], 12, 4); for (let i = 0; i < 6; i++) { const g = (i / 6) * TAU + 0.5; m.hon(SANG, [Math.sin(g) * 0.67, y(0.98) + Math.cos(g) * 0.2, 0.42 + Math.cos(g) * 0.62], 0.055); }
    m.vay(DONG, SANG, [0, y(1.62), -0.62], [0, -0.42, 0.08], [0, 0, -1], 0.34, 0.05); m.doi((q) => q.tien((t) => (t < 0.3 ? SANG : DONG), [[0.11, 0], [0.09, 0.05], [0.07, 0.15], [0.02, 0.18]], 7, [0.4, y(1.36), -0.56]));
    // Đầu nêm: mõm hồng tua sao, băng bịt mắt, răng cửa
    const d = new Nan().khoi(bong(LONG2, LONG, LONG3), [[0, 0.0, 0.2, 0.42, 0.4], [0, 0.0, -0.08, 0.42, 0.37], [0, -0.05, -0.34, 0.32, 0.27], [0, -0.12, -0.56, 0.2, 0.17]], { n: 9 }).khoi((t) => (t > 0.6 ? 0xa8706a : THIT), [[0, -0.1, -0.44, 0.22, 0.17], [0, -0.13, -0.66, 0.15, 0.13], [0, -0.12, -0.8, 0.11, 0.1]], { n: 8 });
    for (let i = 0; i < 9; i++) { const g = (i / 9) * TAU; d.gai(0xb8807a, [[Math.cos(g) * 0.07, -0.12 + Math.sin(g) * 0.065, -0.79], [Math.cos(g) * 0.19, -0.12 + Math.sin(g) * 0.18, -0.87]], 0.035, 4); }
    d.khoi((_t, _n, k) => (k % 2 ? GIAY : GIAY2), [[0, 0.02, -0.12, 0.44, 0.39], [0, 0.015, -0.28, 0.375, 0.325]], { n: 9, meo: 0.01 }).vay(DONG, SANG, [0, 0.36, -0.16], [0, -0.2, -0.14], [0, 0.8, -1], 0.2, 0.04); d.vai((t) => (t > 0.8 ? GIAY2 : GIAY), 1, 3, (u, v) => [-0.42 - v * 0.05, 0.06 - v * 0.42, -0.08 + (u - 0.5) * 0.13 + v * 0.16], 0.02);
    d.khoi(THIT, [[0, -0.26, -0.22, 0.17, 0.08], [0, -0.32, -0.52, 0.09, 0.05]], { n: 6 }); d.doi((q) => { q.gai(XUONG, [[0.045, -0.2, -0.68], [0.05, -0.36, -0.72], [0.04, -0.46, -0.66]], 0.045, 4); for (let i = 0; i < 3; i++) q.gai(GIAY, [[0.1, -0.14 - i * 0.03, -0.66], [0.46, -0.04 - i * 0.14, -0.7]], 0.012, 3); });
    // Tay lực lưỡng, cổ tay đồng, kéo thép: một lưỡi liền tay, một lưỡi có khớp
    const luoi = (q: Nan, k: number) => q.phien(THEP_, THEP2, [[k * -0.04, 0.2], [k * 0.13, 0.12], [k * 0.23, -0.2], [k * 0.2, -0.52], [k * 0.02, -0.98], [k * 0.03, -0.4], [k * -0.05, -0.1]], 0.1, { vat: 0.2 });
    const canhTay = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (a) => { a.khoi(LONG, [[-0.1, 0.05, 0.04, 0.3], [0.1, -0.28, 0, 0.29], [0.16, -0.58, -0.06, 0.2]], { n: 7 }).khoi(LONG2, [[0.16, -0.52, -0.04, 0.22], [0.14, -0.78, -0.22, 0.2], [0.12, -0.96, -0.36, 0.14]], { n: 7 }).khoi((t) => (t > 0.38 && t < 0.62 ? SANG : DONG), [[0.14, -0.78, -0.2, 0.225], [0.13, -0.88, -0.29, 0.22], [0.12, -0.98, -0.37, 0.19]], { n: 8, meo: 0 }); a.vay(LONG2, LONG3, [0.08, 0.2, 0], [0.24, -0.42, 0], [1, 0.5, 0], 0.5, 0.07); a.vay(THEP_, THEP2, [0.2, -0.5, -0.12], [0.03, -0.3, -0.12], [1, 0.2, -0.4], 0.3, 0.05); a.dat([0.12, -1.12, -0.5], [0.25, -0.35, 0], 1, (q) => luoi(q, -1)); });
    const luoi2 = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.dat([0, 0, -0.07], [0, 0, 0], 1, (w) => luoi(w, 1))).luoi(THEP()), mau = () => new Nan(true).dat([0, 0, -0.03], [Math.PI / 2, 0, 0], 1, (q) => q.tien((t) => (t < 0.2 || t > 0.8 ? MA2 : MA), [[0.07, -0.16], [0.115, -0.14], [0.115, 0.14], [0.07, 0.16]], 8)).luoi(sang);
    const tay = khop([0.66, 0.86, -0.12], canhTay(1).luoi(DA())), tayT = khop([-0.66, 0.86, -0.12], canhTay(-1).luoi(DA())), k0 = khop([0.12, -1.12, -0.5], luoi2(1), mau()), k1 = khop([-0.12, -1.12, -0.5], luoi2(-1), mau()); k0.rotation.set(0.25, -0.35, 0); k1.rotation.set(0.25, 0.35, 0); tay.add(k0); tayT.add(k1);
    const dui = (g: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => q.khoi(LONG, [[0, 0.1, 0, 0.3], [0, -0.2, -0.02, 0.29], [0, -0.52, 0, 0.18]], { n: 7 })).luoi(DA()), cang = (g: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => q.khoi(LONG2, [[0, 0.05, 0, 0.19], [0, -0.2, 0.03, 0.17], [0, -0.42, 0, 0.12]], { n: 7 }).khoi(DONG, [[0, -0.24, 0.02, 0.18], [0, -0.33, 0.01, 0.165]], { n: 7, meo: 0 }).dat([0, -0.5, 0], [CC.bu, 0, CC.ngh], 1, (z) => banVuot(z, THIT, XUONG, 0.2, 0.36, 0.2, 0.19, 4))).luoi(DA());
    const dau = khop([0, 0.86, -0.66], d.luoi(DA())), than = khop([0, 1, 0], m.luoi(DA()), dau, tay, tayT), l0 = khop([0, 0, 0], dui(1)), g0 = khop([0, -0.52, 0], cang(1)), l1 = khop([0, 0, 0], dui(-1)), g1 = khop([0, -0.52, 0], cang(-1)); l0.add(g0); l1.add(g1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay, tayT, k0, k1, l0, g0, l1, g1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(c * 0.015 * e.r, 1 + Math.cos(e.g * TAU * 2) * 0.03 * e.r + e.b * 0.012 - e.h * 0.1, -e.h * 0.1 - danh * 0.12); T.rotation.set(e.b * 0.012 + e.w * 0.2 - e.h * 0.22 - danh * 0.18 + keo * 0.1, c * 0.07 * e.r + danh * 0.25 - keo * 0.25, c * 0.02 * e.r + e.lao * 0.07);
    n.dau.rotation.set(Math.sin(e.t * 2.7) * 0.05 * e.o + e.w * 0.12 - e.s * 0.35 + e.h * 0.2, Math.sin(e.t * 1.1) * 0.2 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.3, 0);
    n.tay.rotation.set(0.54 + c * 0.1 * e.r + e.w * 0.5 + e.h * 0.55 + keo * 1.4 + danh * 0.35, e.w * 0.34 + e.h * 0.3, 0.05 - e.w * 0.02 - e.d * 0.2); n.tayT.rotation.set(0.54 - c * 0.1 * e.r + e.w * 0.5 + e.h * 0.55 + keo * 0.3 + danh * 0.3, -e.w * 0.34 - e.h * 0.3, -0.05 + e.w * 0.02 + e.d * 0.2);
    const mo = 0.18 + e.b * 0.05 + e.w * 0.6 - e.h * 0.35 + keo * 0.5 - danh * 0.15 + e.rung * 0.04; n.k0.rotation.set(0.25 + e.w * 1.2 + e.h * 0.3, -0.35, mo); n.k1.rotation.set(0.25 + e.w * 1.2 + e.h * 0.3, 0.35, -mo);
    dungChan(n.l0, n.g0, CC, T, e, e.g, 0.42, 0.18, 0, e.d * 0.08); dungChan(n.l1, n.g1, CCT, T, e, e.g + 0.5, 0.42, 0.18, 0, e.d * 0.14);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { ty_rat_n1: chuotKhoan, ty_rat_n2: denVong, ty_rat_v1: phuChuong, ty_rat_v2: quanTai, ty_rat_e: chuotChui };
