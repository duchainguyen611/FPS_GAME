import type { SpeciesDef } from '../zodiac';
import { banMong, bong, chan, DA, dungChan, guong, khop, loai, matTroi, Nan, nung, so, THEP, xoChan, type Vong, type XYZ } from './khungA';

/**
 * Tầng Sửu: đàn của Ngưu Thần Cõng Núi. Đá nung nâu đỏ, than, sắt rèn, đồng; lõi lò rực cam.
 */
const THAN = 0x29262b, THAN2 = 0x3c383f, THAN3 = 0x55505a, NUNG = 0x4f342b, NUNG2 = 0x694334, NUNG3 = 0x86604a, LONGT = 0x322d35, LONGT2 = 0x453e47, LONGT3 = 0x5c525a, DA_BO = 0x55423a, SAT = 0x555a62, SAT2 = 0x8a919a, DONG = 0x77552b, VANG = 0xb88940, SANG = 0xf0c878, SUNG = 0xc9b890, SUNG2 = 0x6d6152, DO = 0x732825, DEN = 0x1c191d, DA_THIT = 0x8a5e50;
const HONG = 0xff4d12, CAM = 0xff9426, NONG = 0xffd98a, KHE = nung(0xff6a1e, 1.2);
/** Mặt của từng màu, theo da trâu, đồng khắc và núi đá của Ngưu Thần. */
const CHAT = { long: [LONGT, LONGT2, LONGT3], kim: [DONG, VANG, SANG], thep: [SAT, SAT2], vai: [DO] };
const TAU = Math.PI * 2;

/** N1 Bọ Than: bọ hung giáp than, bụng than hồng lộ qua khe hai cánh cứng; khe cánh là chỗ ngắt chiêu. */
const boThan = loai({
  chat: CHAT, mau: HONG, do: 1, goc: 1.45, to: 1.12,
  nan(sang) {
    const m = new Nan().khoi(bong(THAN, THAN2, NUNG), [[0, 0.36, 0.56, 0.1, 0.06], [0, 0.35, 0.4, 0.26, 0.1], [0, 0.34, 0.1, 0.34, 0.13], [0, 0.35, -0.2, 0.29, 0.14], [0, 0.36, -0.34, 0.2, 0.12]], { n: 8 });
    // Ngực giáp: tấm khiên đồng, gờ bu lông
    m.khoi(bong(THAN2, THAN, NUNG), [[0, 0.44, -0.12, 0.3, 0.19], [0, 0.43, -0.28, 0.29, 0.2], [0, 0.4, -0.44, 0.19, 0.14]], { n: 9, meo: 0.03 }).vay(DONG, SANG, [0, 0.645, -0.14], [0, -0.09, -0.31], [0, 1, -0.4], 0.34, 0.04); m.doi((q) => { q.vay(SAT, SAT2, [0.18, 0.59, -0.14], [0.05, -0.12, -0.27], [0.8, 0.8, -0.3], 0.26, 0.04); q.hon(SANG, [0.12, 0.665, -0.18], 0.022); });
    // Đầu có sừng xẻng ngược, càng, râu
    m.khoi(bong(THAN2, THAN, NUNG), [[0, 0.36, -0.42, 0.15, 0.11], [0, 0.33, -0.55, 0.15, 0.1], [0, 0.28, -0.66, 0.09, 0.05]], { n: 7 }).gai(SAT2, [[0, 0.4, -0.55], [0, 0.56, -0.7], [0, 0.76, -0.68]], 0.055, 5, 2);
    m.doi((q) => { q.gai(SAT, [[0.07, 0.27, -0.62], [0.15, 0.22, -0.75], [0.07, 0.2, -0.86]], 0.035, 5); q.ong(THAN3, [[0.1, 0.4, -0.56], [0.2, 0.54, -0.7], [0.33, 0.52, -0.82]], 0.014, 0.009, 4, 1).hon(NUNG2, [0.34, 0.52, -0.83], 0.026); });
    const s = new Nan(true).khoi((t, _n, k) => (k % 3 === 0 ? NONG : t > 0.55 ? HONG : CAM), [[0, 0.38, 0.52, 0.08, 0.06], [0, 0.42, 0.38, 0.21, 0.17], [0, 0.45, 0.14, 0.27, 0.21], [0, 0.45, -0.08, 0.2, 0.18]], { n: 9, meo: 0.12 }); s.doi((q) => q.hon(CAM, [0.115, 0.39, -0.58], [0.035, 0.035, 0.04], [0, 0, 0], 0, 0));
    // Cánh cứng: vỏ cong bằng phiến than, gờ sắt; khớp ở gáy
    const canh = (k: number) => { const q = new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (w) => {
      const f = (u: number, v: number): XYZ => { const g = 0.05 + u * 1.55, r = Math.sin(Math.min(1, 0.32 + v * 1.05) * Math.PI * 0.86) ** 0.7; return [0.012 + Math.sin(g) * 0.37 * r, -0.21 + Math.cos(g) * 0.3 * r, v * 0.72]; };
      w.vai((t, _n, i) => (i === 0 ? SAT : t > 0.8 ? NUNG : (i + Math.floor(t * 4)) % 2 ? THAN2 : THAN), 4, 4, f, 0.035);
      for (let i = 0; i < 3; i++) { const a = f(0.35, 0.08 + i * 0.24), b = f(0.8, 0.02 + i * 0.26); w.vay(THAN2, THAN3, a, [0.02, -0.03 - i * 0.03, 0.27], [0.45, 1, 0], 0.17, 0.03).vay(i % 2 ? THAN3 : THAN2, SAT, b, [0.02, -0.04, 0.27], [1, 0.4, 0], 0.18, 0.03); }
    }); return khop([k * 0.004, 0.52, -0.12], q.luoi(DA())); };
    const chanB = (q: Nan, z: number, tr: number) => q.khoi(THAN2, [[0.22, 0.34, z, 0.055], [0.42, 0.46, z + tr * 0.1, 0.045]], { n: 5 }).khoi(THAN, [[0.4, 0.47, z + tr * 0.09, 0.055], [0.52, 0.25, z + tr * 0.17, 0.04], [0.56, 0.12, z + tr * 0.2, 0.025]], { n: 5 }).gai(SAT, [[0.55, 0.16, z + tr * 0.19], [0.585, 0.06, z + tr * 0.23], [0.6, 0, z + tr * 0.29]], 0.03, 4).gai(SAT, [[0.52, 0.26, z + tr * 0.17], [0.62, 0.26, z + tr * 0.19]], 0.022, 3).hon(DONG, [0.41, 0.465, z + tr * 0.095], 0.055);
    const ba = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => chanB(chanB(q, -0.28, -1), 0.26, 1)).dat([0, 0, 0], [0, 0, 0], [-g, 1, 1], (q) => chanB(q, 0.0, 0.15)).luoi(DA());
    const loi = khop([0, 0, 0], s.luoi(sang)), c0 = canh(1), c1 = canh(-1), than = khop([0, 0, 0], m.luoi(DA()), loi, c0, c1), l0 = ba(1), l1 = ba(-1);
    return { goc: [than, l0, l1], nodes: { than, loi, c0, c1, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), mo = 0.05 + e.w * 0.62 + e.h * 0.35 + Math.max(0, -e.a) * 0.25 + e.s * 0.2 + e.rung * 0.09 + Math.max(0, Math.sin(e.t * 1.3)) * 0.03 * e.o;
    n.than.position.set(0, e.b * 0.01 + Math.abs(c) * 0.02 * e.r - e.w * 0.05 + e.h * 0.09, -Math.max(0, e.a) * 0.24 - e.h * 0.05); n.than.rotation.set(e.w * -0.16 + e.h * 0.28 - e.a * 0.14, c * 0.07 * e.r + e.lao * 0.25, e.lao * 0.1);
    n.c0.rotation.set(-mo * 0.45, mo * 0.75, mo * 0.75); n.c1.rotation.set(-mo * 0.45, -mo * 0.75, -mo * 0.75); n.loi.scale.set(1 + e.w * 0.08 + e.rung * 0.03, 1 + e.w * 0.16 + e.b * 0.02, 1);
    xoChan(n.l0, 0.42, e.g, 0.19, 0.1, e, 0, e.d * 0.12, 0.5, e.d * 0.4); xoChan(n.l1, 0.42, e.g + 0.5, 0.19, 0.1, e, 0, e.d * 0.16, 0.5, e.d * 0.4);
  },
});

/** N2 Hạt Đồng: hạt giống đồng bọc lá giáp, ba cánh quạt trên trục quay sáng; trục quay là chỗ ngắt chiêu. */
const hatDong = loai({
  chat: CHAT, mau: CAM, do: 1, goc: 1.3,
  nan(sang) {
    const m = new Nan().tien((t, ny) => (ny < -0.6 ? NUNG : t < 0.3 ? SAT : DONG), [[0, 0.02], [0.07, 0.16], [0.2, 0.34], [0.265, 0.5], [0.24, 0.64], [0.14, 0.76], [0.1, 0.8]], 9, [0, 0, 0], [0, 0, 0], 0.03);
    // Lá đài đồng ôm thân, chừa khe trước cho mắt
    for (let i = 0; i < 7; i++) { const g = 0.55 + (i / 6) * (TAU - 1.1), x = Math.sin(g), z = -Math.cos(g); m.vay(i % 2 ? DONG : VANG, SANG, [x * 0.1, 0.78, z * 0.1], [x * 0.19, -0.36, z * 0.19], [x, 0.5, z], 0.25, 0.045).vay(i % 2 ? VANG : NUNG2, SANG, [x * 0.25, 0.5, z * 0.25], [x * -0.13, -0.32, z * -0.13], [x, -0.25, z], 0.22, 0.035); }
    m.doi((q) => { q.vay(SAT, SAT2, [0.03, 0.67, -0.22], [0.16, 0.05, 0.06], [0.2, 0.3, -1], 0.13, 0.04); q.vay(SAT, SAT2, [0.02, 0.42, -0.245], [0.16, -0.02, 0.07], [0.2, -0.3, -1], 0.12, 0.035); q.khoi(NUNG2, [[0.22, 0.46, -0.05, 0.04], [0.38, 0.38, -0.16, 0.035], [0.36, 0.22, -0.3, 0.03]], { n: 5 }).gai(SAT2, [[0.36, 0.24, -0.29], [0.3, 0.12, -0.4], [0.2, 0.08, -0.42]], 0.032, 4).gai(SAT2, [[0.37, 0.24, -0.27], [0.42, 0.1, -0.36], [0.36, 0.02, -0.42]], 0.028, 4); });
    m.tien((t) => (t < 0.4 ? SAT : SAT2), [[0.12, 0.79], [0.12, 0.83], [0.05, 0.84], [0.05, 1.0], [0.0, 1.02]], 8);
    const s = new Nan(true).hon(NONG, [0, 0.545, -0.24], [0.085, 0.07, 0.05], [0, 0, 0], 0, 0).hon(HONG, [0, 0.545, -0.225], [0.14, 0.095, 0.045], [0, 0, 0], 0, 0).tien((t) => (t > 0.3 && t < 0.7 ? NONG : CAM), [[0.07, 0.83], [0.135, 0.85], [0.135, 0.93], [0.07, 0.95]], 8).tien(HONG, [[0.0, -0.005], [0.045, 0.1], [0.095, 0.185], [0.0, 0.2]], 7);
    const r = new Nan().tien((t) => (t < 0.5 ? SAT : VANG), [[0.11, -0.02], [0.13, 0.01], [0.11, 0.05], [0.04, 0.1], [0, 0.11]], 8);
    for (let i = 0; i < 3; i++) r.dat([0, 0.02, 0], [0, (i / 3) * TAU, 0], 1, (q) => { q.phien(i % 2 ? DONG : 0x8c6534, SANG, [[0.08, -0.045], [0.35, -0.13], [0.68, -0.12], [0.86, 0.0], [0.6, 0.085], [0.3, 0.07], [0.08, 0.04]], 0.028, { rot: [Math.PI / 2 - 0.22, 0, 0], cong: (x) => -x * x * 0.1, vat: 0.12 }); q.khoi(SAT, [[0.06, 0.0, 0, 0.035], [0.35, 0.02, 0, 0.022], [0.66, 0.05, 0.0, 0.01]], { n: 4, ngang: [0, 0, 1] }); });
    const g = new Nan(); for (let i = 0; i < 4; i++) { const a = 0.8 + i * 1.5, x = Math.sin(a), z = -Math.cos(a); g.vai((t) => (t > 0.7 ? SANG : DO), 1, 3, (u, v) => [x * (0.27 + v * 0.05) + (u - 0.5) * (0.05 + v * 0.05) * z, -v * (0.26 + so(i, 2) * 0.12), z * (0.27 + v * 0.05) - (u - 0.5) * (0.05 + v * 0.05) * x + Math.sin(v * 5 + i) * 0.02], 0.014); }
    const quat = khop([0, 0.95, 0], r.luoi(THEP())), tua = khop([0, 0.5, 0], g.luoi(DA())), than = khop([0, 0, 0], m.luoi(THEP()), s.luoi(sang), quat, tua);
    return { goc: [than], nodes: { than, quat, tua } };
  },
  dong(n, e) {
    n.than.position.set(Math.sin(e.t * 1.1) * 0.04 * e.o, Math.sin(e.t * 2.1) * 0.05 * e.o + e.w * 0.08, e.w * 0.12 - e.h * 0.4 - Math.max(0, e.a) * 0.25); n.than.rotation.set(-e.r * 0.3 - e.w * 0.14 + e.h * 1.15 + e.a * 0.35, e.lao * 0.4 + Math.sin(e.t * 0.7) * 0.2 * e.o * (1 - e.w), Math.sin(e.t * 1.6) * 0.06 * e.o + e.lao * 0.35);
    n.quat.rotation.y = -(e.t * 13 + e.w0 * e.w0 * 22) * e.o; n.quat.scale.setScalar(1 - e.d * 0.25);
    n.tua.rotation.set(e.r * 0.35 - e.w * 0.4, Math.sin(e.t * 1.2) * 0.15 * e.o, 0);
  },
});

/** V1 Thợ Rèn Đầu Bò: thợ rèn lực lưỡng tạp dề da, vác búa tạ nung đỏ; cổ tay cầm búa là chỗ ngắt chiêu. */
const thoRen = loai({
  chat: CHAT, mau: CAM, do: -1, goc: 1.4,
  nan(sang) {
    const m = new Nan(), TR: Vong[] = [[0, 0.7, 0.02, 0.3, 0.26], [0, 0.95, -0.02, 0.4, 0.33], [0, 1.2, 0, 0.44, 0.32], [0, 1.45, 0.02, 0.48, 0.3], [0, 1.62, 0.02, 0.36, 0.24], [0, 1.72, 0, 0.2, 0.18]]; m.khoi(bong(DA_BO, DA_BO, LONGT), TR, { n: 9 });
    // Tạp dề da, đai sắt, đồ nghề; vai lông xù
    m.vai((t, _n, k) => (t > 0.9 ? SANG : k === 0 || k === 3 ? DONG : NUNG), 4, 5, (u, v) => { const x = (u - 0.5) * 2, w = 0.24 + Math.min(0.12, v * 0.3); return [x * w, 1.5 - v * 1.06, -0.3 - Math.sin(v * 2.6) * 0.1 + x * x * 0.1 + (v > 0.6 ? Math.sin(u * 9) * 0.02 : 0)]; }, 0.03).phien(HONG_DAT, SANG, [[0, 0], [0.09, 0.08], [0.06, 0.2], [0.0, 0.3], [-0.05, 0.18], [-0.1, 0.1]], 0.03, { at: [0, 0.6, -0.4] });
    m.vong(SAT, 0.4, 0.05, [0, 0.93, -0.01], [Math.PI / 2, 0, 0], 11, 4); matTroi(m, DONG, SANG, [0, 0.95, -0.45], 0.14);
    m.khe(KHE, TR, [[0.72, 64], [0.6, 40], [0.5, 22], [0.4, 30]], 0.035, 1.08).khe(KHE, TR, [[0.72, 116], [0.62, 142], [0.5, 158]], 0.035, 1.08);
    m.doi((q) => { q.vay(NUNG2, SANG, [0.1, 1.62, -0.17], [0.03, -0.24, -0.1], [0.2, 0.3, -1], 0.09, 0.025); for (let i = 0; i < 3; i++) q.vay([SUNG2, 0x8b8070, SUNG2][i], SUNG, [0.2 + i * 0.05, 1.74 - i * 0.07, 0.03], [0.32 - i * 0.02, -0.12 - i * 0.09, -0.02 + i * 0.05], [0.4 + i * 0.2, 1, -0.2 + i * 0.15], 0.4, 0.05); });
    for (let i = 0; i < 5; i++) { const g = ((i - 2) / 2) * 1.2; m.vay(i % 2 ? SUNG2 : 0x8b8070, SUNG, [Math.sin(g) * 0.3, 1.66, Math.cos(g) * 0.2], [Math.sin(g) * 0.12, -0.34, Math.cos(g) * 0.12], [Math.sin(g), 0.3, Math.cos(g)], 0.3, 0.04); }
    m.xich(SAT, [[0.36, 0.9, -0.2], [0.44, 0.76, -0.12], [0.42, 0.62, -0.06]], 0.04).tru(SAT2, 0.03, 0.05, 0.16, [0.42, 0.55, -0.06]);
    // Tay trái chống hông cầm kìm (liền thân)
    m.khoi(DA_BO, [[-0.46, 1.5, 0, 0.17], [-0.66, 1.26, 0.03, 0.15], [-0.68, 1.08, 0, 0.11]], { n: 7 }).khoi(LONGT2, [[-0.68, 1.12, 0.02, 0.12], [-0.6, 0.98, -0.18, 0.13], [-0.48, 0.96, -0.32, 0.09]], { n: 7, ngang: [0, 1, 0] }).khoi(DONG, [[-0.64, 1.03, -0.1, 0.145], [-0.54, 0.965, -0.25, 0.125]], { n: 7, ngang: [0, 1, 0], meo: 0 }).hon(DA_THIT, [-0.42, 0.97, -0.38], [0.1, 0.09, 0.09]);
    m.ong(SAT, [[-0.4, 1.06, -0.42], [-0.42, 0.84, -0.44], [-0.36, 0.62, -0.46]], 0.022, 0.02, 4, 1).ong(SAT, [[-0.44, 1.06, -0.4], [-0.4, 0.84, -0.44], [-0.46, 0.62, -0.46]], 0.022, 0.02, 4, 1);
    // Đầu bò: trán u, mõm vuông khuyên đồng, sừng ngắn vểnh, râu tết
    const d = new Nan().khoi(bong(LONGT, LONGT2, DA_BO), [[0, 0.02, 0.16, 0.2, 0.19], [0, 0.08, -0.04, 0.22, 0.2], [0, 0.04, -0.22, 0.165, 0.15], [0, -0.06, -0.38, 0.13, 0.11], [0, -0.09, -0.46, 0.1, 0.075]], { n: 8 }).khoi(DA_THIT, [[0, -0.09, -0.4, 0.125, 0.095], [0, -0.1, -0.49, 0.1, 0.07]], { n: 8 }).vong(SANG, 0.05, 0.014, [0, -0.17, -0.48], [0.3, 0, 0], 8, 3);
    d.doi((q) => { q.khoi((t) => (t < 0.3 ? SAT : t < 0.75 ? SUNG2 : SUNG), [[0.14, 0.17, 0, 0.075], [0.3, 0.22, 0.0, 0.07], [0.41, 0.33, -0.05, 0.05], [0.4, 0.5, -0.12, 0]], { n: 6, min: 2 }); q.phien(LONGT2, DA_THIT, [[0, 0], [0.12, 0.05], [0.25, -0.02], [0.13, -0.08]], 0.03, { at: [0.18, 0.07, 0.03], rot: [0.2, 0.3, -0.35] }); q.vay(LONGT, LONGT3, [0.03, 0.16, -0.2], [0.15, 0.03, 0.05], [0.2, 0.5, -1], 0.08, 0.03); q.hon(DEN, [0.05, -0.08, -0.485], [0.022, 0.018, 0.02]); });
    for (let i = 0; i < 3; i++) d.gai(LONGT3, [[(i - 1) * 0.07, -0.16, -0.32], [(i - 1) * 0.08, -0.33 - (i % 2) * 0.08, -0.36]], 0.05, 5); d.vay(LONGT2, LONGT3, [0, 0.26, 0], [0, -0.02, -0.24], [0, 1, -0.4], 0.22, 0.05);
    const ds = new Nan(true); ds.doi((q) => q.hon(CAM, [0.135, 0.09, -0.215], [0.03, 0.022, 0.03], [0, 0.4, 0], 0, 0));
    // Tay phải gập, cổ tay đeo vòng nung sáng
    const p = new Nan().khoi(DA_BO, [[0, 0.02, 0, 0.18], [0.13, -0.18, -0.02, 0.17], [0.15, -0.36, -0.06, 0.12]], { n: 7 }).khoi(LONGT2, [[0.15, -0.32, -0.04, 0.13], [0.12, -0.36, -0.26, 0.14], [0.08, -0.28, -0.42, 0.09]], { n: 7 }).hon(DA_THIT, [0.05, -0.2, -0.53], [0.1, 0.11, 0.1]).khoi(SAT, [[0.13, -0.36, -0.18, 0.15], [0.115, -0.35, -0.28, 0.145]], { n: 8, meo: 0 });
    const ps = new Nan(true).khoi((t) => (t > 0.4 && t < 0.6 ? NONG : CAM), [[0.1, -0.325, -0.34, 0.1], [0.095, -0.315, -0.365, 0.135], [0.085, -0.285, -0.42, 0.13], [0.078, -0.265, -0.45, 0.095]], { n: 8, meo: 0 });
    // Búa tạ: gốc ở bàn tay, đầu búa ở +Y
    const b = new Nan().tru(0x5a3b28, 0.036, 0.032, 1.25, [0, 0.36, 0], [0, 0, 0], 6); for (const y of [-0.22, 0.1, 0.72]) b.tien(DONG, [[0.05, -0.03], [0.055, 0], [0.05, 0.03]], 6, [0, y, 0]);
    b.dat([0, 0.9, 0], [Math.PI / 2, 0, 0], 1, (q) => { q.khoi(SAT, [[0, -0.3, 0, 0.19], [0, -0.27, 0, 0.225], [0, -0.14, 0, 0.225], [0, -0.1, 0, 0.175], [0, 0.1, 0, 0.175], [0, 0.14, 0, 0.225], [0, 0.27, 0, 0.225], [0, 0.3, 0, 0.19]], { n: 4, lech: Math.PI / 4, meo: 0.015 }); q.khoi(SANG, [[0, -0.035, 0, 0.188], [0, 0.035, 0, 0.188]], { n: 4, lech: Math.PI / 4, meo: 0 }); });
    const bs = new Nan(true).dat([0, 0.9, 0], [Math.PI / 2, 0, 0], 1, (q) => { q.khoi(HONG, [[0, -0.32, 0, 0.16], [0, -0.295, 0, 0.2]], { n: 4, lech: Math.PI / 4, meo: 0 }); q.khoi(CAM, [[0, -0.215, 0, 0.231], [0, -0.19, 0, 0.231]], { n: 4, lech: Math.PI / 4, meo: 0 }).khoi(CAM, [[0, 0.19, 0, 0.231], [0, 0.215, 0, 0.231]], { n: 4, lech: Math.PI / 4, meo: 0 }); });
    const chanX = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => { q.khoi(NUNG, [[0.15, 0.92, 0.02, 0.2], [0.21, 0.62, 0, 0.215], [0.22, 0.36, 0.0, 0.16]], { n: 7 }).khoi((t) => (t > 0.4 && t < 0.6 ? SANG : DONG), [[0.22, 0.4, 0, 0.165], [0.225, 0.26, 0, 0.145], [0.225, 0.1, 0, 0.15]], { n: 7, meo: 0 }); q.vay(SAT, SAT2, [0.22, 0.46, -0.14], [0, -0.24, -0.03], [0, 0, -1], 0.22, 0.045); q.dat([0.23, 0, -0.06], [0, -0.14, 0], 1, (w) => { w.khoi(LONGT, [[0, 0.08, 0.17, 0.12, 0.09], [0, 0.1, 0, 0.15, 0.11], [0, 0.07, -0.16, 0.16, 0.08]], { n: 6, meo: 0 }); banMongTruoc(w); }); }).luoi(DA());
    const dau = khop([0, 1.78, -0.1], d.luoi(DA()), ds.luoi(sang)), bua = khop([0.05, -0.2, -0.53], b.luoi(THEP()), bs.luoi(sang)), tay = khop([0.47, 1.5, 0], p.luoi(DA()), ps.luoi(sang), bua), than = khop([0, 0, 0], m.luoi(DA()), dau, tay), l0 = chanX(1), l1 = chanX(-1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay, bua, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    n.than.position.set(c * 0.03 * e.r, Math.cos(e.g * TAU * 2) * 0.02 * e.r + e.b * 0.01 - e.h * 0.06, -e.h * 0.08 - danh * 0.08); n.than.rotation.set(-e.r * 0.05 + e.w * 0.14 - e.h * 0.3 - danh * 0.22 + keo * 0.1, c * 0.08 * e.r - e.w * 0.3 + e.h * 0.25 - keo * 0.3 + danh * 0.35, c * 0.035 * e.r + e.lao * 0.07);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.05 - e.s * 0.35 + e.h * 0.15, -n.than.rotation.y * 0.7 + Math.sin(e.t * 0.6) * 0.12 * e.o, e.lao * 0.15 - e.d * 0.15);
    n.tay.rotation.set(c * 0.06 * e.r + e.w * 1.25 + e.h * 0.35 + keo * 0.9 + danh * 0.35, 0, e.w * 0.1 + 0.02);
    n.bua.rotation.set(0.78 - e.w * 0.75 - e.h * 2.75 + e.rung * 0.03 - keo * 0.3 - danh * 2.5, 0, -0.12 - e.d * 0.3);
    xoChan(n.l0, 0.9, e.g, 0.32, 0.14, e, e.w * 0.1 + e.h * 0.06, e.d * 0.04, 0.58); xoChan(n.l1, 0.9, e.g + 0.5, 0.32, 0.14, e, -e.w * 0.12 - e.h * 0.22, e.d * 0.07, 0.58);
  },
});
const HONG_DAT = 0xa8502c;
function banMongTruoc(q: Nan) { for (const k of [-1, 1]) q.khoi(DEN, [[k * 0.075, 0.07, -0.12, 0.075, 0.075], [k * 0.08, 0.045, -0.27, 0.06, 0.05]], { n: 6, meo: 0 }); }

/** V2 Lò Sống: lò gốm hóa người, bụng là cửa lò hai cánh sắt, lưng ống khói; cửa lò mở là chỗ ngắt chiêu. */
const loSong = loai({
  chat: CHAT, mau: CAM, do: -1, goc: 1.25, to: 0.93,
  nan(sang) {
    const m = new Nan(), LO: Vong[] = [[0, 0.72, 0.04, 0.42, 0.38], [0, 0.9, 0.04, 0.62, 0.54], [0, 1.25, 0.04, 0.7, 0.6], [0, 1.6, 0.05, 0.6, 0.52], [0, 1.84, 0.06, 0.4, 0.36], [0, 1.94, 0.06, 0.26, 0.24]];
    m.khoi((t, ny, k) => (ny > 0.75 ? NUNG3 : (k + Math.floor(t * 5)) % 3 === 0 ? NUNG : (k + Math.floor(t * 5)) % 3 === 1 ? NUNG2 : 0x6a4334), LO, { n: 11, meo: 0.03 });
    // Gạch nung lợp hai bên sườn và lưng, chừa cửa trước
    m.ngoi(LO, { hang: 4, cot: 5, tu: 0.86, den: 0.24, goc: [-180, 0], dai: 0.34, rong: 0.46, day: 0.07, mau: [NUNG, NUNG2, THAN2], vien: NUNG3, xuoi: -1, venh: 0.1 });
    m.doi((q) => { for (let i = 0; i < 3; i++) q.vay([NUNG2, THAN2, NUNG][i], NUNG3, [0.58 - (i === 0 ? 0.06 : 0), 1.72 - i * 0.28, -0.22], [0.05 - i * 0.02, -0.34, -0.04 + i * 0.03], [1, 0.1, -0.7], 0.34, 0.07); });
    // Vành cửa lò sắt, bu lông, mái vòm
    const cz = -0.56, cy = 1.16; m.dat([0, cy, cz], [Math.PI / 2, 0, 0], 1, (q) => q.tien((t, ny) => (ny > 0.5 ? DEN : t < 0.5 ? SAT : SAT2), [[0.42, 0.08], [0.44, -0.08], [0.37, -0.1], [0.33, -0.04], [0.33, 0.1]], 12));
    for (let i = 0; i < 10; i++) { const g = (i / 10) * TAU + 0.15; m.hon(SANG, [Math.cos(g) * 0.4, cy + Math.sin(g) * 0.4, cz - 0.1], 0.028); }
    m.vay(DONG, SANG, [0, cy + 0.38, cz + 0.02], [0, 0.3, 0.14], [0, 0.3, -1], 0.6, 0.07); m.doi((q) => { q.vay(THAN2, NUNG3, [0.05, 1.78, -0.32], [0.22, 0.1, 0.06], [0.2, 0.5, -1], 0.12, 0.05); q.gai(SUNG, [[0.3, 1.78, 0], [0.5, 1.94, -0.04], [0.54, 2.16, -0.12]], 0.08, 5, 2); });
    // Ống khói, mái chùa nhỏ
    m.doi((q) => q.dat([0.3, 1.72, 0.3], [0.18, 0, -0.16], 1, (w) => w.tien((t, ny) => (ny > 0.6 ? DEN : t < 0.6 ? NUNG : SAT), [[0.12, 0], [0.1, 0.42], [0.135, 0.44], [0.135, 0.52], [0.09, 0.52], [0.085, 0.44]], 7)));
    m.tien((t) => (t < 0.3 ? NUNG2 : t < 0.6 ? THAN2 : SANG), [[0.2, 1.9], [0.19, 2.04], [0.33, 2.02], [0.28, 2.08], [0.12, 2.2], [0.1, 2.24], [0.03, 2.36], [0, 2.4]], 6, [0, 0, 0.04]);
    const s = new Nan(true).dat([0, cy, cz + 0.06], [0, 0, 0], 1, (q) => { q.phien(HONG, HONG, Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * TAU) * 0.33, Math.sin((i / 12) * TAU) * 0.33] as [number, number]), 0.02); for (let i = 0; i < 5; i++) q.khoi((t) => (t < 0.35 ? NONG : t < 0.7 ? CAM : HONG), [[(i - 2) * 0.12, -0.26 + Math.abs(i - 2) * 0.05, -0.05, 0.075], [(i - 2) * 0.115, -0.08, -0.07, 0.06], [(i - 2) * 0.1 + 0.02, 0.2 - Math.abs(i - 2) * 0.09 - (i % 2) * 0.06, -0.04, 0]], { n: 5 }); });
    s.doi((q) => { q.hon(NONG, [0.16, 1.79, -0.33], [0.065, 0.035, 0.03], [0, -0.3, 0.35], 0, 0); q.hop(CAM, 0.11, 0.1, 0.02, [0.09, 1.97, -0.14]); });
    // Hai cánh cửa sắt có song, khớp ở mép ngoài
    const cua = (k: number) => khop([k * 0.36, cy, cz - 0.11], new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { q.phien(SAT, SAT2, [[0, -0.2], [-0.12, -0.31], [-0.345, -0.36], [-0.345, -0.24], [-0.1, -0.12], [-0.1, 0.12], [-0.345, 0.24], [-0.345, 0.36], [-0.12, 0.31], [0, 0.2]], 0.045); for (const y of [-0.13, 0, 0.13]) q.hop(THAN2, 0.27, 0.045, 0.05, [-0.215, y, 0]); q.vong(SANG, 0.05, 0.014, [-0.3, 0, -0.045], [0, 0, 0], 7, 3).tru(DONG, 0.035, 0.035, 0.3, [0.01, 0, 0], [0, 0, 0], 6); }).luoi(THEP()));
    // Tay gạch to, nắm đấm than
    const canhTay = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (a) => { a.hon(THAN2, [0, 0, 0], [0.2, 0.2, 0.2]).khoi(NUNG, [[0.06, 0.04, 0, 0.14], [0.16, -0.24, 0, 0.13]], { n: 6 }).khoi((t) => (t < 0.18 ? SAT : t > 0.82 ? SAT2 : NUNG2), [[0.16, -0.2, 0, 0.17], [0.18, -0.36, -0.04, 0.24], [0.17, -0.62, -0.12, 0.22], [0.16, -0.74, -0.16, 0.18]], { n: 7 }); a.vay(NUNG, NUNG3, [0.02, 0.2, 0], [0.26, -0.26, 0], [0.8, 0.8, 0], 0.42, 0.07).vay(NUNG3, SANG, [0.36, -0.3, -0.06], [0.0, -0.34, -0.06], [1, 0, -0.2], 0.3, 0.05); for (let i = 0; i < 3; i++) a.hop(THAN2, 0.095, 0.2, 0.13, [0.05 + i * 0.105, -0.88, -0.26], [0.35, 0, 0]); a.hop(THAN, 0.33, 0.2, 0.24, [0.155, -0.82, -0.16], [0.2, 0, 0]).hop(THAN2, 0.1, 0.18, 0.1, [-0.02, -0.82, -0.22], [0.5, 0, -0.4]); }).luoi(DA());
    const chanD = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { q.khoi(THAN2, [[0.24, 0.82, 0.04, 0.17], [0.31, 0.56, 0.02, 0.16]], { n: 6 }).khoi((t) => (t < 0.2 ? SAT : NUNG), [[0.31, 0.6, 0.02, 0.2], [0.33, 0.42, 0.01, 0.25], [0.34, 0.16, 0, 0.29], [0.34, 0.1, 0, 0.29]], { n: 7, meo: 0.03 }); q.vay(NUNG2, NUNG3, [0.33, 0.5, -0.2], [0.01, -0.32, -0.08], [0, 0.1, -1], 0.34, 0.06); for (let i = 0; i < 3; i++) q.hop(THAN2, 0.17, 0.15, 0.24, [0.34 + (i - 1) * 0.185, 0.075, -0.26 + Math.abs(i - 1) * 0.04]); q.khoi(THAN, [[0.34, 0, 0.02, 0.27, 0.26], [0.34, 0.15, 0.02, 0.28, 0.27]], { n: 7, meo: 0 }); }).luoi(DA());
    const c0 = cua(1), c1 = cua(-1), tay = khop([0.66, 1.5, 0], canhTay(1)), tayT = khop([-0.66, 1.5, 0], canhTay(-1)), than = khop([0, 0, 0], m.luoi(DA()), s.luoi(sang), c0, c1, tay, tayT), l0 = chanD(1), l1 = chanD(-1);
    return { goc: [than, l0, l1], nodes: { than, c0, c1, tay, tayT, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a), mo = 0.12 + Math.max(0, Math.sin(e.t * 1.9)) * 0.08 * e.o + e.w * 2.05 + e.h * 2.1 + e.s * 0.4 + e.rung * 0.05;
    n.than.position.set(c * 0.05 * e.r, Math.cos(e.g * TAU * 2) * 0.025 * e.r + e.b * 0.012 - e.w * 0.04, e.w * 0.08 - e.h * 0.12); n.than.rotation.set(e.w * 0.13 - e.h * 0.2 - danh * 0.14 + keo * 0.08, c * 0.08 * e.r + danh * 0.35 - keo * 0.3, c * 0.06 * e.r + e.lao * 0.07); n.than.scale.setScalar(1 + e.w * 0.025 + e.rung * 0.006);
    n.c0.rotation.y = -mo; n.c1.rotation.y = mo;
    n.tay.rotation.set(-c * 0.25 * e.r - e.w * 0.45 + e.h * 0.2 + keo * 2 + danh * 1.05, 0, 0.06 + e.w * 0.35 + e.h * 0.25); n.tayT.rotation.set(c * 0.25 * e.r - e.w * 0.45 + e.h * 0.2 + danh * 0.2, 0, -0.06 - e.w * 0.35 - e.h * 0.25);
    xoChan(n.l0, 0.8, e.g, 0.26, 0.14, e, 0, e.d * 0.02, 0.6); xoChan(n.l1, 0.8, e.g + 0.5, 0.26, 0.14, e, 0, e.d * 0.02, 0.6);
  },
});

/** E Nghé Từ Lực: nghé đen giáp than, giữa hai sừng kẹp nam châm móng ngựa; đế nam châm quấn dây sáng là chỗ ngắt chiêu. */
const CT = chan([0.42, 1.12, -0.72], [0.46, -0.78], 0.58, 0.58, -1, 0.2, 0.16, 0), CS = chan([0.4, 1.16, 0.72], [0.45, 0.8], 0.6, 0.6, 1, 0.2, 0.16, 0), CTT = guong(CT), CST = guong(CS);
const ngheTu = loai({
  chat: CHAT, mau: CAM, do: 1, goc: 1.42,
  nan(sang) {
    const T: Vong[] = [[0, 1.2, 1.08, 0.26, 0.24], [0, 1.3, 0.86, 0.5, 0.5], [0, 1.3, 0.4, 0.58, 0.56], [0, 1.34, -0.1, 0.6, 0.6], [0, 1.45, -0.6, 0.62, 0.62], [0, 1.52, -0.92, 0.46, 0.5], [0, 1.52, -1.1, 0.34, 0.38]], m = new Nan().khoi(bong(LONGT2, LONGT, DA_BO), T, { n: 9, meo: 0.05 });
    // Phiến than xếp lớp dọc gáy và lưng, yên vải đỏ, đai sắt vạch vàng đen
    m.ngoi(T, { hang: 3, cot: 4, tu: 0.98, den: 0.7, goc: [20, 160], dai: 0.42, rong: 0.5, day: 0.07, mau: [THAN2, THAN3, THAN], vien: 0x7b7680, xuoi: -1, venh: 0.2 }).ngoi(T, { hang: 2, cot: 3, tu: 0.32, den: 0.12, goc: [35, 145], dai: 0.4, rong: 0.5, day: 0.06, mau: [THAN2, THAN3], vien: 0x7b7680, xuoi: -1, venh: 0.12 });
    m.vai((t, _n, k) => (t > 0.86 || t < 0.14 ? SANG : k % 5 === 2 ? 0x8f3a30 : DO), 7, 4, (u, v) => { const g = (u - 0.5) * 3.3; return [Math.sin(g) * 0.66, 1.32 + Math.cos(g) * 0.67 - (Math.abs(u - 0.5) > 0.42 ? 0.1 : 0), -0.22 + v * 0.66]; }, 0.035);
    m.khoi((_t, _n, k) => (k % 2 ? 0x1c1a1e : 0xc98f22), [[0, 1.33, 0.02, 0.69, 0.7], [0, 1.33, 0.16, 0.69, 0.7]], { n: 14, meo: 0 }); m.doi((q) => { q.xich(DONG, [[0.5, 1.5, -0.88], [0.42, 1.16, -1.02], [0.16, 0.98, -1.1], [0, 0.95, -1.12]], 0.06); q.tien((t) => (t < 0.35 ? SANG : DONG), [[0.13, 0], [0.11, 0.06], [0.08, 0.17], [0.02, 0.21]], 7, [0.68, 0.98, 0.09]); q.vay(LONGT2, LONGT3, [0.4, 1.66, -0.5], [0.16, -0.5, 0.05], [1, 0.3, 0], 0.55, 0.08).vay(LONGT2, LONGT3, [0.38, 1.6, 0.62], [0.14, -0.46, 0.06], [1, 0.3, 0], 0.5, 0.08); });
    matTroi(m, DONG, SANG, [0, 1.0, -1.14], 0.17, -0.1); for (const k of [0, 1]) { const g = (a: number) => (k ? 180 - a : a); m.khe(KHE, T, [[0.86, g(28)], [0.74, g(8)], [0.66, g(20)], [0.58, g(-6)]], 0.03, 1.09).khe(KHE, T, [[0.74, g(8)], [0.7, g(-14)], [0.62, g(-30)]], 0.025, 1.08).khe(KHE, T, [[0.24, g(24)], [0.16, g(4)], [0.09, g(16)]], 0.035, 1.1); }
    // Đầu trâu: trán rộng, mũi ướt, tai cụp, sừng cong quấn dây
    const d = new Nan().khoi(bong(LONGT, LONGT2, DA_BO), [[0, 0.02, 0.2, 0.32, 0.34], [0, 0.08, -0.06, 0.34, 0.32], [0, 0.02, -0.32, 0.26, 0.25], [0, -0.12, -0.58, 0.2, 0.18], [0, -0.17, -0.7, 0.16, 0.13]], { n: 9 }).khoi(DA_BO, [[0, -0.17, -0.6, 0.2, 0.16], [0, -0.18, -0.75, 0.16, 0.11]], { n: 8 }).khoi(LONGT2, [[0, -0.24, -0.1, 0.18, 0.1], [0, -0.34, -0.5, 0.12, 0.06]], { n: 6 });
    d.doi((q) => { q.khoi((t) => (t < 0.22 ? DONG : t > 0.78 ? SUNG : Math.floor(t * 16) % 2 ? SUNG2 : 0x584d42), [[0.2, 0.24, 0.02, 0.14], [0.48, 0.26, 0.04, 0.135], [0.74, 0.42, 0, 0.115], [0.8, 0.72, -0.06, 0.08], [0.66, 0.98, -0.1, 0]], { n: 7, min: 3, meo: 0.02 }); q.phien(LONGT2, DA_THIT, [[0, 0], [0.16, 0.08], [0.38, -0.02], [0.2, -0.12]], 0.05, { at: [0.28, 0.05, 0.02], rot: [0.2, 0.35, -0.45] }); q.vay(LONGT, LONGT3, [0.05, 0.2, -0.3], [0.24, 0.04, 0.1], [0.2, 0.6, -1], 0.14, 0.05); q.hon(DEN, [0.085, -0.13, -0.755], [0.035, 0.03, 0.03]); });
    d.vay(THAN2, 0x7b7680, [0, 0.36, -0.12], [0, -0.32, -0.26], [0, 0.6, -1], 0.34, 0.07).vong(SANG, 0.09, 0.022, [0, -0.3, -0.74], [0.35, 0, 0], 9, 4);
    // Nam châm móng ngựa đỏ, hai cực sắt trắng, bệ đồng kẹp giữa sừng
    d.khoi((t) => (t < 0.02 || t > 0.98 ? 0xe2e4e6 : 0x9a2a26), [[-0.3, 0.98, 0.02, 0.1, 0.13], [-0.3, 0.74, 0.02, 0.1, 0.13], [-0.24, 0.54, 0.02, 0.1, 0.13], [-0.1, 0.42, 0.02, 0.1, 0.13], [0.1, 0.42, 0.02, 0.1, 0.13], [0.24, 0.54, 0.02, 0.1, 0.13], [0.3, 0.74, 0.02, 0.1, 0.13], [0.3, 0.98, 0.02, 0.1, 0.13]], { n: 4, lech: Math.PI / 4, meo: 0, ngang: [0, 0, 1] });
    d.doi((q) => { q.khoi(0xcfd4d8, [[0.3, 0.92, 0.02, 0.105, 0.135], [0.3, 1.08, 0.02, 0.105, 0.135]], { n: 4, lech: Math.PI / 4, meo: 0, ngang: [0, 0, 1] }); q.khoi(SAT, [[0.14, 0.24, 0.02, 0.09], [0.2, 0.42, 0.02, 0.075], [0.3, 0.6, 0.02, 0.06]], { n: 6 }); });
    const s = new Nan(true); s.doi((q) => { q.hon(CAM, [0.225, 0.11, -0.3], [0.045, 0.035, 0.05], [0, 0.5, 0], 0, 0); q.vong(CAM, 0.13, 0.03, [0.17, 0.46, 0.02], [0.2, Math.PI / 2, 0.6], 8, 4); }); for (let i = 0; i < 3; i++) s.dat([(i - 1) * 0.1, 0.42, 0.02], [0, Math.PI / 2, 0], 1, (q) => q.vong(i === 1 ? NONG : CAM, 0.145, 0.032, [0, 0, 0], [0, 0, 0], 9, 4));
    s.hon(NONG, [0, 0.42, -0.14], [0.09, 0.1, 0.06], [0, 0, 0], 0, 0);
    const du = new Nan().ong(LONGT, [[0, 0, 0], [0, -0.14, 0.14], [0, -0.5, 0.18], [0, -0.78, 0.14]], 0.07, 0.035, 5, 1).khoi(THAN, [[0, -0.72, 0.15, 0.05], [0, -0.88, 0.14, 0.09], [0, -1.02, 0.1, 0]], { n: 5 }).vong(DONG, 0.06, 0.018, [0, -0.7, 0.15], [Math.PI / 2, 0, 0], 7, 3);
    const dui = (C: typeof CT, sau: boolean, k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi(bong(LONGT2, LONGT, LONGT), sau ? [[0, 0.16, 0.02, 0.24, 0.32], [0.02, -0.16, 0, 0.23, 0.3], [0, -C.L1, 0, 0.14, 0.16]] : [[0, 0.2, 0, 0.24, 0.28], [0.02, -0.16, 0, 0.22, 0.25], [0, -C.L1, 0, 0.14, 0.15]], { n: 7 })).luoi(DA());
    const cang = (C: typeof CT, k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi((t) => (t > 0.55 ? LONGT3 : LONGT), [[0, 0.06, 0, 0.15], [0, -0.16, 0, 0.135], [0, -0.34, 0, 0.115], [0, -C.L2 + 0.14, 0, 0.15]], { n: 7 }).khoi(DONG, [[0, -0.24, 0, 0.145], [0, -0.33, 0, 0.14]], { n: 7, meo: 0 }).dat([0, -C.L2, 0], [C.bu, 0, C.ngh], 1, (w) => banMong(w, DEN, 0.17, 0.2))).luoi(DA());
    const cap = (C: typeof CT, sau: boolean, k: number) => { const g = khop([0, -C.L1, 0], cang(C, k)); return [khop([0, 0, 0], dui(C, sau, k), g), g] as const; };
    const [l0, g0] = cap(CT, false, 1), [l1, g1] = cap(CT, false, -1), [l2, g2] = cap(CS, true, 1), [l3, g3] = cap(CS, true, -1);
    const dau = khop([0, 1.6, -1.12], d.luoi(DA()), s.luoi(sang)), duoi = khop([0, 1.5, 1.06], du.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), dau, duoi);
    return { goc: [than, l0, l1, l2, l3], nodes: { than, dau, duoi, l0, g0, l1, g1, l2, g2, l3, g3 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(0, Math.cos(e.g * TAU * 2) * 0.025 * e.r + e.b * 0.012 - e.w * 0.06, keo * 0.12 - danh * 0.22 - e.h * 0.1); T.rotation.set(c * 0.02 * e.r - e.w * 0.03 + e.h * 0.02, 0, c * 0.035 * e.r + e.lao * 0.06);
    n.dau.rotation.set(0.04 + e.b * 0.03 - e.w * 0.3 - e.rung * 0.02 + e.h * 0.42 - keo * 0.5 + danh * 0.45 - e.s * 0.35 + c * 0.05 * e.r, Math.sin(e.t * 0.7) * 0.14 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.12, e.lao * 0.1);
    n.duoi.rotation.set(e.r * 0.35 + e.w * 0.3, 0, Math.sin(e.t * 2.2) * 0.25 * e.o + e.d * 0.5);
    dungChan(n.l0, n.g0, CT, T, e, e.g, 0.42, 0.2, -e.w * 0.1, e.d * 0.14); dungChan(n.l1, n.g1, CTT, T, e, e.g + 0.5, 0.42, 0.2, -e.w * 0.1, e.d * 0.05); dungChan(n.l2, n.g2, CS, T, e, e.g + 0.6, 0.42, 0.2, e.w * 0.06, e.d * 0.14); dungChan(n.l3, n.g3, CST, T, e, e.g + 0.1, 0.42, 0.2, e.w * 0.06, e.d * 0.05);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { suu_n1: boThan, suu_n2: hatDong, suu_v1: thoRen, suu_v2: loSong, suu_e: ngheTu };
