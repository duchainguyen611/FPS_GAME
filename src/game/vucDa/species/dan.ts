import type { SpeciesDef } from '../zodiac';
import { banUng, banVuot, chan, DA, dungChan, guong, khop, loai, Nan, nung, so, xoChan, type Vong, type XYZ } from './khungA';

/**
 * Tầng Dần: đàn của Hổ Vương Tu La. Lông cam cháy vằn than, giáp đồng khắc, lụa đỏ, chuỗi hạt đá, nanh ngà; mắt và vằn cháy đỏ cam.
 */
const THAN = 0x2a2124, THAN2 = 0x40332f, THAN3 = 0x5c4a42, HO = 0x9c4c20, HO2 = 0xb9682f, HO3 = 0x74371b, NGA = 0xd8c6a0, NGA2 = 0xa58d68, DONG = 0x79582f, VANG = 0xae823f, SANG = 0xecc378, DO = 0x8a1d1c, DO2 = 0xa82a24, DO3 = 0x5c1416, TRE = 0x8a7838, TRE2 = 0xb19a52, LA = 0x5f6a36, LA2 = 0x858b45, GO = 0x503c2e, GO2 = 0x6d543f, GO3 = 0x8b7157, GO4 = 0x3b2b22, DEN = 0x171216, TRO = 0x4a4448, TRO2 = 0x6a6265, TRO3 = 0x8f8786, BAC = 0xc9bfb2, HAT = 0xb3a488, THEP_ = 0x8d8f94;
const LUA = 0xff4a1c, CAM = 0xff8a2a, NONG = 0xffd08a, HUYET = 0xe0241c, KHE = nung(0xff5a18, 1.3);
/** Mặt của từng màu, theo lông hổ, đồng khắc và lụa đỏ của Hổ Vương. */
const CHAT = { long: [THAN2, THAN3, HO, HO2, HO3, TRO, TRO2, TRO3, BAC], kim: [DONG, VANG, SANG], thep: [THEP_], vai: [DO, DO3], go: [GO, GO2, GO3, GO4, TRE, TRE2] };
const TAU = Math.PI * 2;
/** Lá tre nhọn, gốc ở `at`, dọc theo +Y sau khi xoay. */
const la = (q: Nan, mau: number, at: XYZ, rot: XYZ, d: number) => q.phien(mau, LA2, [[0, 0], [d * 0.11, d * 0.3], [0, d], [-d * 0.11, d * 0.3]], 0.012, { at, rot });
/** Dải lụa đỏ rách buông từ `at` (dấu chung của đàn). */
const lua = (q: Nan, at: XYZ, dai: number, rong: number, ngang: number, sau: number, mau = DO2) => q.vai((t) => (t > 0.7 ? DO3 : mau), 1, 3, (u, v) => [at[0] + (u - 0.5) * rong * (1 - v * 0.5) + ngang * v, at[1] - dai * v, at[2] + sau * v + Math.sin(v * 5 + at[0] * 9) * 0.03 + (u - 0.5) * 0.02], 0.014);
/** Chuỗi hạt đá quanh cổ. */
const chuoi = (q: Nan, tam: XYZ, rx: number, ry: number, rz: number, n: number, r: number) => { for (let i = 0; i < n; i++) { const g = ((i + 0.5) / n - 0.5) * 4.4; q.hon(i === Math.floor(n / 2) ? VANG : i % 2 ? HAT : NGA2, [tam[0] + Math.sin(g) * rx, tam[1] - Math.cos(g) * ry, tam[2] - Math.cos(g) * rz], i === Math.floor(n / 2) ? r * 1.35 : r, [i, i, 0], 0, 0.04); } };

/** N1 Cầy Gai: cầy rừng cam cháy vằn than, đuôi khoanh cuộn cao, hàng gai đỏ rực trên sống lưng (chỗ ngắt chiêu). */
const cayGai = loai({
  chat: CHAT, mau: LUA, do: 1, goc: 1.45,
  nan(sang) {
    const T: Vong[] = [[0, 0.5, 0.52, 0.08, 0.09], [0, 0.49, 0.36, 0.17, 0.17], [0, 0.46, 0.1, 0.15, 0.15], [0, 0.46, -0.18, 0.18, 0.18], [0, 0.52, -0.38, 0.14, 0.15], [0, 0.56, -0.5, 0.1, 0.11]];
    const m = new Nan().khoi((_t, ny) => (ny < -0.4 ? NGA2 : HO), T, { n: 8, meo: 0.06 }).ngoi(T, { hang: 4, cot: 4, tu: 0.92, den: 0.16, goc: [-10, 190], dai: 0.24, rong: 0.21, day: 0.026, mau: [HO3, HO, THAN2, HO2], vien: THAN2, xuoi: -1, venh: 0.2 });
    m.khoi(DO2, [[0, 0.52, -0.34, 0.165, 0.17], [0, 0.545, -0.42, 0.14, 0.15]], { n: 8, meo: 0.04 }); lua(m, [0.1, 0.62, -0.36], 0.3, 0.09, 0.12, 0.34); m.tien((t) => (t < 0.35 ? SANG : VANG), [[0.045, 0], [0.035, 0.03], [0.02, 0.07]], 6, [0, 0.31, -0.42]);
    const g = new Nan(true); for (let i = 0; i < 8; i++) { const z = -0.32 + i * 0.105, h = 0.17 + Math.sin(((i + 0.8) / 8.6) * Math.PI) * 0.2, x = i % 2 ? 0.045 : -0.045; g.khoi((t) => (t < 0.5 ? LUA : NONG), [[x, -0.05, z, 0.036], [x * 1.6, h * 0.55, z + 0.05, 0.025], [x * 1.9, h, z + 0.15, 0]], { n: 4, meo: 0 }); }
    // Đầu cầy: mõm nhọn, mặt nạ trắng đen, tai tròn, răng nanh
    const d = new Nan().khoi((t, ny, k) => (ny < -0.4 ? BAC : k === 2 && t < 0.8 ? THAN2 : t > 0.35 && t < 0.7 ? BAC : HO), [[0, 0, 0.06, 0.105, 0.11], [0, 0.02, -0.07, 0.125, 0.115], [0, -0.01, -0.19, 0.085, 0.07], [0, -0.035, -0.32, 0.042, 0.036]], { n: 8, meo: 0.03 }).hon(DEN, [0, -0.02, -0.335], [0.028, 0.022, 0.022]).khoi(DO3, [[0, -0.08, -0.06, 0.06, 0.03], [0, -0.12, -0.25, 0.028, 0.014]], { n: 5 });
    d.doi((q) => { q.phien(THAN2, HO2, [[-0.05, 0], [0.05, 0], [0.055, 0.08], [0.01, 0.13], [-0.045, 0.08]], 0.03, { at: [0.09, 0.08, 0], rot: [-0.15, -0.35, -0.35] }).gai(NGA, [[0.028, -0.05, -0.28], [0.03, -0.12, -0.29]], 0.014, 4).vay(BAC, NGA, [0.09, 0.04, -0.08], [0.09, -0.12, 0.1], [1, 0.2, -0.3], 0.13, 0.02).gai(NGA2, [[0.04, -0.03, -0.27], [0.2, -0.02, -0.24]], 0.008, 3); });
    const s = new Nan(true).doi((q) => q.hon(CAM, [0.068, 0.035, -0.165], [0.026, 0.02, 0.02], [0, 0.4, 0.3], 0, 0));
    const u = new Nan().khoi((t) => { const i = Math.floor(t * 18); return t > 0.88 ? THAN : i % 4 > 1 ? THAN2 : i % 4 ? HO : HO2; }, [[0, 0, -0.06, 0.06], [0, -0.02, 0.14, 0.08], [0, 0.1, 0.34, 0.1], [0, 0.34, 0.42, 0.11], [0, 0.54, 0.3, 0.105], [0, 0.55, 0.12, 0.09], [0, 0.43, 0.07, 0.03]], { n: 7, min: 3, meo: 0.06 });
    const mauC = (t: number) => (t < 0.4 ? HO : THAN2), cT = (q: Nan) => { q.khoi(mauC, [[0.12, 0.5, -0.27, 0.07, 0.1], [0.14, 0.3, -0.22, 0.05, 0.06], [0.14, 0.12, -0.28, 0.034, 0.038], [0.14, 0.05, -0.29, 0.034]], { n: 6 }).khoi(VANG, [[0.14, 0.22, -0.245, 0.052], [0.14, 0.13, -0.275, 0.044]], { n: 6, meo: 0 }).dat([0.14, 0, -0.3], [0, 0, 0], 1, (w) => banVuot(w, THAN2, NGA, 0.05, 0.12, 0.05, 0.07)); };
    const cS = (q: Nan) => { q.khoi(mauC, [[0.12, 0.52, 0.34, 0.08, 0.13], [0.15, 0.32, 0.28, 0.06, 0.08], [0.15, 0.2, 0.44, 0.034, 0.038], [0.15, 0.05, 0.38, 0.034]], { n: 6 }).dat([0.15, 0, 0.36], [0, 0, 0], 1, (w) => banVuot(w, THAN2, NGA, 0.05, 0.12, 0.05, 0.07)); };
    const cheo = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], cT).dat([0, 0, 0], [0, 0, 0], [-k, 1, 1], cS).luoi(DA());
    const gai = khop([0, 0.64, 0], g.luoi(sang)), dau = khop([0, 0.6, -0.52], d.luoi(DA()), s.luoi(sang)), duoi = khop([0, 0.52, 0.48], u.luoi(DA())), than = khop([0, 0, 0], m.luoi(DA()), gai, dau, duoi), l0 = cheo(1), l1 = cheo(-1);
    return { goc: [than, l0, l1], nodes: { than, gai, dau, duoi, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), c2 = Math.cos(e.g * TAU * 2), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    n.than.position.set(0, c2 * 0.03 * e.r + e.b * 0.006 - e.w * 0.05 + e.h * 0.1, e.w * 0.1 - e.h * 0.2 - danh * 0.2 + keo * 0.08); n.than.rotation.set(-e.w * 0.2 + e.h * 0.25 - danh * 0.1 + c2 * 0.05 * e.r, c * 0.06 * e.r + e.lao * 0.15, e.lao * 0.08);
    n.gai.scale.set(1 + e.w * 0.3, 1 + e.w * 0.5 + e.rung * 0.08 + e.b * 0.03, 1);
    n.dau.rotation.set(e.b * 0.04 + e.w * 0.3 - e.h * 0.2 + danh * 0.3 - e.s * 0.4, Math.sin(e.t * 0.9) * 0.25 * e.o * (1 - e.w) - e.d * 0.3 + e.lao * 0.2, e.lao * 0.2);
    n.duoi.rotation.set(e.r * 0.3 - e.w * 0.25 + e.h * 0.4 + e.d * 0.3, Math.sin(e.t * 1.7) * 0.18 * e.o + e.d * 0.4, e.w0 * Math.sin(e.t * 19) * 0.08);
    const cao = e.w0 * (1 - e.h) * Math.max(0, Math.sin(e.t * 16)) * 0.08; xoChan(n.l0, 0.5, e.g, 0.26, 0.13, e, -e.w * 0.05 - cao, e.d * 0.06, 0.45, e.d * 0.3); xoChan(n.l1, 0.5, e.g + 0.5, 0.26, 0.13, e, -e.w * 0.05, e.d * 0.08, 0.45, e.d * 0.3);
  },
});

/** N2 Ngài Huyết Nhãn: bướm đêm cánh dựng, trên cánh có hai con mắt đỏ mở to khi rải phấn (chỗ ngắt chiêu). */
const ngai = loai({
  chat: { ...CHAT, vai: [DO, DO3, HO3], long: [NGA, NGA2, THAN2, HO, HO2] }, mau: HUYET, do: -1, goc: 1.35, sang: [1.3, 3],
  nan(sang) {
    const m = new Nan().khoi((t, ny) => (Math.floor(t * 9) % 2 ? NGA2 : ny < -0.3 ? THAN2 : HO), [[0, 0.56, 0.02, 0.085, 0.08], [0, 0.44, 0.03, 0.1, 0.095], [0, 0.28, 0.02, 0.085, 0.08], [0, 0.12, -0.02, 0.05, 0.05], [0, 0.02, -0.06, 0, 0]], { n: 8, min: 2 }).khoi(HO, [[0, 0.76, 0, 0.07, 0.07], [0, 0.66, 0.01, 0.13, 0.12], [0, 0.54, 0.02, 0.1, 0.1]], { n: 8 });
    // Cổ lông ngà, đầu, râu lông chim, đai đồng
    for (let i = 0; i < 7; i++) { const g = (i / 7) * TAU, x = Math.sin(g), z = -Math.cos(g); m.vay(i % 2 ? NGA : NGA2, NGA, [x * 0.07, 0.75, z * 0.07], [x * 0.08, -0.17, z * 0.08], [x, 0.4, z], 0.12, 0.022); }
    m.khoi(VANG, [[0, 0.53, 0.025, 0.108, 0.103], [0, 0.48, 0.028, 0.112, 0.106]], { n: 8, meo: 0 });
    m.khoi(THAN2, [[0, 0.74, 0, 0.06], [0, 0.82, -0.03, 0.085, 0.08], [0, 0.9, -0.02, 0.05]], { n: 7 }).gai(NGA2, [[0, 0.77, -0.09], [0, 0.7, -0.13], [0, 0.66, -0.09]], 0.018, 4);
    m.doi((q) => { q.ong(DO3, [[0.03, 0.88, -0.03], [0.1, 1.0, -0.05], [0.24, 1.09, -0.04]], 0.013, 0.006, 4, 1); q.phien(DO2, DO, [[0, 0], [0.05, 0.06], [0.02, 0.13], [0.09, 0.15], [0.07, 0.22], [0.02, 0.27], [-0.03, 0.2], [-0.05, 0.12], [-0.04, 0.05]], 0.012, { at: [0.06, 0.92, -0.04], rot: [0, 0, -0.75] }); for (let i = 0; i < 3; i++) q.khoi(THAN, [[0.06, 0.62 - i * 0.05, -0.08, 0.014], [0.13, 0.56 - i * 0.07, -0.17, 0.012], [0.08, 0.46 - i * 0.08, -0.2, 0]], { n: 4 }); });
    for (const [x, l, k] of [[0.05, 0.3, 0.06], [-0.04, 0.36, -0.03]] as const) lua(m, [x, 0.2, 0.02], l, 0.05, k, 0.06);
    const s = new Nan(true).doi((q) => q.hon(NONG, [0.055, 0.84, -0.09], [0.026, 0.034, 0.02], [0, 0, 0.4], 0, 0));
    // Cánh (gốc khớp ở lưng), mặt trước −Z: nền đỏ gấm, mảng ngà, gân than, vành mắt đen
    const canh = (k: number) => {
      const c = new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => {
        const cong = (x: number) => x * x * 0.12;
        q.phien(DO, HO2, [[0.02, 0.02], [0.34, 0.3], [0.66, 0.42], [0.88, 0.4], [0.8, 0.28], [0.84, 0.17], [0.72, 0.08], [0.7, -0.03], [0.42, -0.1], [0.1, -0.1]], 0.022, { cong });
        q.phien(DO3, HO, [[0.04, -0.04], [0.36, -0.08], [0.54, -0.16], [0.5, -0.27], [0.56, -0.4], [0.42, -0.42], [0.4, -0.56], [0.3, -0.45], [0.14, -0.36]], 0.02, { at: [0, 0, 0.03], cong });
        q.phien(NGA, NGA2, [[0.12, 0.02], [0.36, 0.22], [0.62, 0.33], [0.72, 0.31], [0.52, 0.2], [0.3, 0.06]], 0.016, { at: [0, 0, -0.016], cong }).phien(NGA, NGA2, [[0.2, -0.05], [0.44, -0.05], [0.64, 0.0], [0.67, 0.08], [0.6, 0.04], [0.42, -0.0]], 0.016, { at: [0, 0, -0.016], cong }).phien(NGA2, NGA, [[0.14, -0.1], [0.34, -0.13], [0.44, -0.2], [0.4, -0.36], [0.33, -0.24], [0.18, -0.2]], 0.016, { at: [0, 0, 0.014], cong });
        for (const [x, y] of [[0.72, 0.36], [0.74, 0.12], [0.56, -0.04]]) q.khoi(THAN, [[0.05, 0.02, -0.01, 0.018], [x * 0.55, y * 0.6 + 0.02, cong(x * 0.55) - 0.024, 0.013], [x, y, cong(x) - 0.018, 0]], { n: 4 });
        q.khoi(THAN, [[0, 0, 0, 0.03], [0.34, 0.3, 0.012, 0.024], [0.66, 0.42, 0.05, 0.016], [0.89, 0.4, 0.095, 0]], { n: 5 });
        q.hon(DEN, [0.44, 0.11, 0.005], [0.155, 0.125, 0.04], [0, -0.1, 0.35], 1, 0); lua(q, [0.4, -0.5, 0.05], 0.24, 0.05, 0.03, 0.05, DO);
      });
      const e = new Nan(true).dat([0, 0, 0], [0, 0, 0.35 * k], [k, 1, 1], (q) => q.hon((_t, _n, f) => (f % 3 ? HUYET : LUA), [0, 0, 0], [0.12, 0.085, 0.032], [0, 0, 0], 1, 0).hon(NONG, [0, 0, -0.014], [0.062, 0.066, 0.034], [0, 0, 0], 0, 0).hon(0x240505, [0, 0, -0.03], [0.017, 0.062, 0.03], [0, 0, 0], 0, 0));
      const o = khop([k * 0.44, 0.11, -0.03], e.luoi(sang)); return [khop([k * 0.05, 0.62, 0.05], c.luoi(DA()), o), o] as const;
    };
    const [c0, m0] = canh(1), [c1, m1] = canh(-1), than = khop([0, 0, 0], m.luoi(DA()), s.luoi(sang), c0, c1);
    return { goc: [than], nodes: { than, c0, c1, m0, m1 } };
  },
  dong(n, e) {
    const v = Math.sin(e.t * 9) * (1 - e.w * 0.85) * e.o, danh = Math.max(0, e.a);
    n.than.position.set(Math.sin(e.t * 1.3) * 0.05 * e.o, 0.04 * e.o - v * 0.035 + e.w * 0.05 + e.h * 0.03, e.w * 0.1 - e.h * 0.18 - danh * 0.25); n.than.rotation.set(-e.r * 0.22 + e.w * 0.12 - e.h * 0.25 - danh * 0.3, Math.sin(e.t * 0.8) * 0.12 * e.o * (1 - e.w) + e.lao * 0.3, Math.sin(e.t * 1.9) * 0.06 * e.o + e.lao * 0.3);
    const gap = -0.2 + v * 0.55 + e.w * 0.28 - e.h * 0.45 - e.s * 0.4 - e.d * 0.9, len = v * 0.1 + e.w * 0.1 - e.d * 0.3 - e.s * 0.25;
    n.c0.rotation.set(0, gap, len); n.c1.rotation.set(0, -gap, -len);
    const mo = 0.72 + e.w * 0.62 + e.rung * 0.08 + e.b * 0.04 + e.h * 0.2 - e.d * 0.5; n.m0.scale.set(1 + e.w * 0.18, mo, 1 + e.w * 0.3); n.m1.scale.copy(n.m0.scale);
  },
});

/** V1 Thợ Săn Mặt Nứa: thợ săn gầy nón tre, mặt nạ hổ, áo vằn, lưng cắm tre; ống thổi dài là chỗ ngắt chiêu. */
const thoSan = loai({
  chat: { ...CHAT, vai: [DO, DO3, THAN, THAN2, THAN3] }, mau: CAM, do: 1, goc: 1.45, sang: [0.95, 3.2],
  nan(sang) {
    const TR: Vong[] = [[0, 0.88, 0, 0.19, 0.16], [0, 1.04, 0, 0.165, 0.14], [0, 1.28, -0.01, 0.23, 0.17], [0, 1.46, 0.01, 0.25, 0.16], [0, 1.58, 0.01, 0.1, 0.1]], m = new Nan().khoi((t, _n, k) => ((Math.floor(t * 9) + (k % 3 === 0 ? 1 : 0)) % 2 ? THAN2 : HO3), TR, { n: 8, min: 2, meo: 0.03 });
    // Vạt áo vằn rách gấu, thắt lưng đỏ, khố có hoa văn vàng
    m.vai((t, _n, k) => (t > 0.85 ? THAN3 : (Math.floor(t * 5) + k) % 3 === 0 ? HO : THAN), 12, 4, (u, v) => { const g = u * TAU + 0.001, r = 0.18 + v * 0.17 + Math.sin(g * 5) * 0.02 * v; return [Math.sin(g) * r, 0.98 - v * (0.44 + (v > 0.9 ? so(Math.round(u * 12) % 12, 7) * 0.14 : 0)), Math.cos(g) * r * 0.88]; }, 0.022);
    m.khoi(DO2, [[0, 0.93, 0, 0.215, 0.19], [0, 1.03, 0, 0.195, 0.17]], { n: 9, meo: 0.04 }).vai((t, _n, k) => (t > 0.86 || (k === 1 && Math.floor(t * 9) % 3 === 1) ? SANG : DO), 3, 4, (u, v) => [(u - 0.5) * (0.17 + v * 0.03), 0.97 - v * 0.56, -0.2 - v * 0.17 - Math.sin(v * 3) * 0.02], 0.022).vay(VANG, SANG, [0, 1.06, -0.19], [0, -0.14, -0.02], [0, 0, -1], 0.16, 0.03);
    // Áo choàng xơ trên vai, hai tầng; cành tre cắm lưng, lụa đỏ
    for (let i = 0; i < 9; i++) { const g = (i / 9) * TAU + 0.2, x = Math.sin(g), z = -Math.cos(g); m.vay(i % 2 ? THAN2 : THAN, THAN3, [x * 0.16, 1.56, z * 0.12 + 0.01], [x * 0.17, -0.3 - (z > 0 ? 0.22 : 0), z * 0.15], [x, 0.7, z], 0.24, 0.03); if (i % 2) m.vay(i % 2 ? THAN : DO3, THAN3, [x * 0.24, 1.36, z * 0.2], [x * 0.07, -0.42, z * 0.1], [x, 0.2, z], 0.2, 0.025); }
    m.doi((q, k) => { const c: XYZ[] = [[0.08, 1.1, 0.24], [0.18, 1.6, 0.3], [0.34, 2.02 + k * 0.05, 0.34]]; q.khoi((t) => (Math.floor(t * 12) % 3 ? TRE : TRE2), c.map((p, i) => [...p, 0.022 - i * 0.005] as Vong), { n: 5, min: 2 }); for (let i = 0; i < 4; i++) la(q, i % 2 ? LA : TRE2, [0.2 + i * 0.03, 1.66 + i * 0.07, 0.31 + i * 0.006], [0.5 - (i % 3) * 0.5, 0, -1 - i * 0.28 + (i % 2) * 1.7], 0.26); });
    lua(m, [-0.2, 1.5, 0.22], 0.6, 0.09, -0.2, 0.2); lua(m, [0.24, 0.98, 0.1], 0.5, 0.07, 0.1, 0.1);
    // Ống tên tre bên hông phải, giỏ mây bên trái
    m.dat([0.25, 0.84, 0.04], [0.15, 0, -0.2], 1, (q) => { q.tien((t) => (t < 0.2 || t > 0.8 ? VANG : TRE), [[0.06, -0.16], [0.07, -0.13], [0.065, 0.1], [0.075, 0.13], [0.05, 0.13]], 8); for (let i = 0; i < 4; i++) q.tru(TRE2, 0.011, 0.011, 0.2, [Math.sin(i * 1.6) * 0.03, 0.2 + (i % 2) * 0.03, Math.cos(i * 1.6) * 0.03], [0, 0, 0], 4).gai(DO2, [[Math.sin(i * 1.6) * 0.03, 0.28 + (i % 2) * 0.03, Math.cos(i * 1.6) * 0.03], [Math.sin(i * 1.6) * 0.03, 0.38, Math.cos(i * 1.6) * 0.03]], 0.02, 4); }).hon(TRE, [-0.27, 0.86, -0.02], [0.08, 0.09, 0.08], [0, 0, 0], 0, 0.02);
    // Đầu: mặt nạ hổ cam vằn than viền ngà, nón tre rộng vành
    const d = new Nan().khoi(THAN, [[0, 0, 0.02, 0.08], [0, 0.1, 0.03, 0.125, 0.125], [0, 0.24, 0.03, 0.11, 0.11]], { n: 8 }).khoi((t, ny, k) => (k === 2 || (k % 2 && t > 0.2 && t < 0.6) ? THAN2 : ny < -0.4 ? NGA : t > 0.7 ? NGA : HO2), [[0, 0.12, -0.02, 0.15, 0.15], [0, 0.12, -0.12, 0.135, 0.13], [0, 0.07, -0.2, 0.085, 0.07], [0, 0.055, -0.27, 0.06, 0.045]], { n: 9, meo: 0.02 }).hon(DEN, [0, 0.085, -0.275], [0.03, 0.02, 0.02]);
    d.doi((q) => { q.phien(HO2, NGA, [[-0.04, 0], [0.05, 0], [0.05, 0.06], [0, 0.1], [-0.045, 0.06]], 0.025, { at: [0.12, 0.2, -0.05], rot: [0, 0, -0.7] }).vay(SANG, 0xffe0a0, [0.02, 0.17, -0.15], [0.1, 0.05, 0.03], [0.1, 0.5, -1], 0.05, 0.02).vay(NGA, THAN2, [0.1, 0.13, -0.09], [0.09, -0.12, 0.06], [1, 0, -0.5], 0.12, 0.02).gai(NGA, [[0.035, 0.03, -0.25], [0.04, -0.055, -0.255]], 0.015, 4); });
    d.tien((t, ny) => (ny < -0.2 ? GO : t < 0.18 ? VANG : Math.floor(t * 14) % 2 ? TRE : 0x75653a), [[0.29, 0.19], [0.335, 0.2], [0.24, 0.29], [0.13, 0.39], [0.05, 0.47], [0, 0.49]], 11, [0, 0, 0.01], [0.06, 0, 0.05], 0.015).tien(VANG, [[0.045, 0], [0.03, 0.03], [0, 0.09]], 6, [0, 0.47, 0.03]);
    const ds = new Nan(true).doi((q) => q.hon(CAM, [0.066, 0.135, -0.155], [0.028, 0.017, 0.02], [0, 0.3, 0.3], 0, 0));
    // Hai tay nặn ở thế ngắm (ống ngang miệng), gốc khớp ở vai
    const a = new Nan(); const tay = (V0: XYZ, V1: XYZ, V2: XYZ) => { const giua: XYZ = [(V1[0] + V2[0]) / 2, (V1[1] + V2[1]) / 2, (V1[2] + V2[2]) / 2]; a.khoi(THAN2, [[...V0, 0.085], [...V1, 0.062]], { n: 6, ngang: [0, 1, 0] }).khoi((t) => (Math.floor(t * 4) % 2 ? VANG : GO2), [[...V1, 0.062], [...giua, 0.066], [...V2, 0.045]], { n: 6, min: 2, ngang: [0, 1, 0] }).hon(GO2, V2, [0.05, 0.055, 0.055]); };
    tay([0.25, 0, 0], [0.42, -0.1, -0.24], [0.045, 0.18, -0.44]); tay([-0.25, 0, 0], [-0.32, -0.14, -0.34], [-0.04, 0.17, -0.74]); a.doi((q) => q.vay(DONG, SANG, [0.2, 0.12, 0], [0.16, -0.17, -0.06], [0.7, 0.8, 0], 0.22, 0.03));
    const ONG = (z: number, r: number): Vong => [0, 0.215, z, r]; a.khoi((t) => (Math.floor(t * 8) % 2 ? TRE : TRE2), [ONG(-0.29, 0.024), ONG(-0.6, 0.027), ONG(-1.42, 0.031)], { n: 7, min: 4, meo: 0 }); lua(a, [0.03, 0.2, -1.1], 0.26, 0.04, 0.03, 0.06);
    const s = new Nan(true); for (const z of [-0.56, -0.88, -1.0, -1.12, -1.24]) s.khoi(z === -0.56 ? CAM : LUA, [ONG(z, 0.034), ONG(z - 0.022, 0.044), ONG(z - 0.044, 0.034)], { n: 7, meo: 0 }); s.khoi((t) => (t > 0.7 ? NONG : CAM), [ONG(-1.36, 0.036), ONG(-1.4, 0.058), ONG(-1.46, 0.06), ONG(-1.47, 0.03)], { n: 7, meo: 0 });
    const chanX = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => { q.khoi(THAN, [[0.1, 0.94, 0.01, 0.12], [0.14, 0.52, -0.02, 0.09]], { n: 7 }).khoi((t) => (Math.floor(t * 6) % 2 ? DONG : THAN2), [[0.14, 0.56, -0.02, 0.085], [0.15, 0.36, 0.02, 0.095], [0.16, 0.1, 0.01, 0.06]], { n: 7, min: 2, meo: 0.02 }).vay(DONG, SANG, [0.145, 0.6, -0.08], [0, -0.17, -0.01], [0, 0, -1], 0.13, 0.03); q.dat([0.17, 0, -0.01], [0, -0.15, 0], 1, (w) => banUng(w, THAN2, TRE, 0.07, 0.19, 0.09, 0.12)); }).luoi(DA());
    const dau = khop([0, 1.6, -0.01], d.luoi(DA()), ds.luoi(sang)), tayN = khop([0, 1.45, -0.01], a.luoi(DA()), s.luoi(sang)), than = khop([0, 0, 0], m.luoi(DA()), dau, tayN), l0 = chanX(1), l1 = chanX(-1);
    return { goc: [than, l0, l1], nodes: { than, dau, tay: tayN, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    n.than.position.set(c * 0.02 * e.r, Math.cos(e.g * TAU * 2) * 0.02 * e.r + e.b * 0.008 - e.w * 0.03, e.w * 0.05 + e.h * 0.07 - danh * 0.1); n.than.rotation.set(-e.r * 0.1 + e.w * 0.04 + e.h * 0.1 - danh * 0.12, c * 0.08 * e.r + e.w * 0.06 - keo * 0.5 + danh * 0.45, c * 0.03 * e.r + e.lao * 0.09);
    n.dau.rotation.set(e.b * 0.03 - e.s * 0.35 - e.w * 0.02, -n.than.rotation.y * 0.7 + Math.sin(e.t * 0.8) * 0.18 * e.o * (1 - e.w), e.lao * 0.15 - e.d * 0.2);
    n.tay.rotation.set(-0.82 * (1 - e.w) * (1 - e.h) + e.b * 0.02 + e.h * 0.1 + c * 0.05 * e.r + keo * 0.5 + danh * 0.3 + e.rung * 0.008, e.d * 0.2, 0);
    xoChan(n.l0, 0.92, e.g, 0.33, 0.14, e, -e.w * 0.14, e.d * 0.03, 0.55); xoChan(n.l1, 0.92, e.g + 0.5, 0.33, 0.14, e, e.w * 0.14, e.d * 0.03, 0.55);
  },
});

/** V2 Gốc Ma: gốc cây chết rễ như bàn tay, thân nứt có con mắt gỗ lớn ở ngực (chỗ ngắt chiêu). */
const gocMa = loai({
  chat: CHAT, mau: CAM, do: -1, goc: 1.3, sang: [1.15, 3.3],
  nan(sang) {
    const vo = (t: number, ny: number, k: number) => (ny > 0.6 ? GO3 : (k + Math.floor(t * 4)) % 3 === 0 ? GO : (k + Math.floor(t * 4)) % 3 === 1 ? GO2 : GO4), T: Vong[] = [[0, 0.5, 0.02, 0.4, 0.36], [0, 0.78, 0.02, 0.32, 0.29], [0, 1.12, 0.02, 0.38, 0.32], [0, 1.5, 0.03, 0.46, 0.37], [0, 1.78, 0.04, 0.42, 0.34], [0, 1.92, 0.04, 0.34, 0.28]], m = new Nan().khoi(vo, T, { n: 11, meo: 0.09 });
    // Vỏ cây nứt thành mảng dài, chừa ngực trước; ngọn gãy tua tủa, bọng tối, khe than hồng
    m.ngoi(T, { hang: 3, cot: 6, tu: 0.96, den: 0.3, goc: [135, 405], dai: 0.52, rong: 0.28, day: 0.05, mau: [GO, GO2, GO4], vien: GO3, xuoi: -1, venh: 0.08 });
    for (const [t, a, b] of [[0.74, 60, 34], [0.52, 128, 150], [0.36, 62, 44]] as const) m.khe(KHE, T, [[t, a], [t - 0.07, (a + b) / 2 + 4], [t - 0.13, (a + b) / 2 - 6], [t - 0.2, b]], 0.03, 1.12);
    for (let i = 0; i < 7; i++) { const g = (i / 7) * TAU + 0.2, x = Math.sin(g), z = Math.cos(g), h = 0.18 + so(i, 3) * 0.26; m.khoi(i % 2 ? GO2 : GO, [[x * 0.34, 1.84, 0.04 + z * 0.27, 0.12, 0.07], [x * 0.35, 1.94 + h * 0.4, 0.04 + z * 0.28, 0.08, 0.05], [x * 0.33, 1.95 + h, 0.04 + z * 0.26, 0]], { n: 4 }); } m.tien(DEN, [[0.28, 0], [0.26, 0.02]], 9, [0, 1.93, 0.04]);
    // Gờ mày và mí của con mắt ngực, hai hốc mắt nhỏ phía trên, miệng nứt
    m.hon(DEN, [0, 1.24, -0.3], [0.24, 0.18, 0.09], [0, 0, 0], 0, 0.02); m.doi((q) => { q.vay(GO3, 0xb0967a, [0.02, 1.36, -0.37], [0.24, -0.06, 0.08], [0.1, 0.6, -1], 0.15, 0.05).vay(GO2, GO3, [0.02, 1.1, -0.36], [0.23, 0.08, 0.08], [0.1, -0.5, -1], 0.13, 0.045).hon(DEN, [0.17, 1.62, -0.31], [0.1, 0.07, 0.06], [0, -0.3, 0.4]).vay(GO2, GO3, [0.05, 1.66, -0.36], [0.22, 0.12, 0.08], [0, 0.5, -1], 0.12, 0.05).vay(GO, GO3, [0.06, 1.54, -0.37], [0.03, -0.18, 0.02], [0.3, 0, -1], 0.13, 0.05); });
    // Cành khô mang lá tre, nấm đỏ, lụa đỏ buộc, đai đồng
    m.doi((q, k) => { q.khoi(GO, [[0.3, 1.78, 0.08, 0.1], [0.46, 2.0, 0.12, 0.06], [0.5 + k * 0.04, 2.2, 0.08, 0.04], [0.64, 2.34, 0.1, 0]], { n: 5, min: 2 }).gai(GO2, [[0.47, 2.04, 0.12], [0.62, 2.1, 0.2], [0.74, 2.08, 0.22]], 0.035, 4); for (let i = 0; i < 4; i++) la(q, i % 2 ? LA : TRE2, [0.52 + (i % 3) * 0.05, 2.14 + i * 0.035, 0.1 + (i % 2) * 0.06], [0.3 - (i % 3) * 0.5, 0, -0.9 - i * 0.45 + (i % 2) * 1.4], 0.24); });
    m.tien((t) => (t < 0.35 ? NGA2 : t < 0.8 ? DO2 : 0xc05a48), [[0.03, -0.06], [0.04, 0], [0.15, 0.0], [0.11, 0.06], [0, 0.08]], 8, [0.36, 1.86, -0.14], [-0.2, 0, -0.3]);
    lua(m, [-0.38, 1.76, -0.18], 0.7, 0.1, 0.03, -0.02); lua(m, [0.42, 1.56, -0.16], 0.5, 0.08, 0.02, -0.03); m.khoi(DO2, [[0, 0.72, 0.02, 0.36, 0.33], [0, 0.8, 0.02, 0.36, 0.33]], { n: 10, meo: 0.05 }).vay(VANG, SANG, [0, 0.9, -0.33], [0, -0.26, 0.02], [0, 0, -1], 0.26, 0.05);
    const s = new Nan(true).hon((_t, _n, f) => (f % 4 ? CAM : LUA), [0, 0, 0], [0.17, 0.125, 0.07], [0, 0, 0], 1, 0).hon(NONG, [0, 0, -0.035], [0.08, 0.095, 0.05], [0, 0, 0], 0, 0).hon(0x240a04, [0, 0, -0.055], [0.024, 0.085, 0.042], [0, 0, 0], 0, 0), s2 = new Nan(true).doi((q) => q.hon(CAM, [0.165, 1.62, -0.355], [0.05, 0.022, 0.025], [0, -0.3, 0.4], 0, 0));
    // Cánh tay rễ, bàn tay năm ngón
    const canhTay = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (a) => { a.khoi(vo, [[-0.1, 0.02, 0, 0.16], [0.16, 0.08, 0, 0.14], [0.32, -0.12, -0.04, 0.11], [0.35, -0.42, -0.12, 0.1], [0.33, -0.66, -0.26, 0.12], [0.31, -0.76, -0.33, 0.08]], { n: 7, min: 2, meo: 0.1 }).hon(GO2, [0.35, -0.14, -0.02], [0.13, 0.13, 0.13]).khoi(DONG, [[0.35, -0.38, -0.11, 0.125], [0.345, -0.5, -0.16, 0.13]], { n: 7, meo: 0 }); a.gai(GO, [[0.38, -0.14, 0.02], [0.44, -0.02, 0.1]], 0.05, 4); for (let i = 0; i < 5; i++) { const g = (i - 2) * 0.38, r = i === 0 ? 0.75 : 1; a.gai(i % 2 ? GO2 : GO3, [[0.31 + Math.sin(g) * 0.07, -0.72, -0.3], [0.31 + Math.sin(g) * 0.2 * r, -0.87, -0.42 - Math.cos(g) * 0.05], [0.31 + Math.sin(g) * 0.23 * r, -1.04 * (r * 0.1 + 0.9), -0.4]], 0.045, 4); } lua(a, [0.37, -0.3, -0.16], 0.4, 0.07, -0.02, -0.02); }).luoi(DA());
    // Rễ làm chân: hai cụm so le, mỗi cụm bốn rễ toè sát đất
    const re = (lech: number) => { const q = new Nan(); for (let i = 0; i < 4; i++) { const a = lech + (i / 4) * TAU, x = Math.sin(a), z = Math.cos(a), r = 0.86 + so(i, lech * 7) * 0.1; q.khoi(vo, [[x * 0.16, 0.76, z * 0.14, 0.17], [x * 0.38, 0.5, z * 0.36, 0.13], [x * 0.5, 0.22, z * 0.52, 0.1], [x * r * 0.76, 0.075, z * r * 0.8, 0.072], [x * r, 0, z * r, 0]], { n: 5, meo: 0.06 }); q.gai(GO3, [[x * 0.52, 0.17, z * 0.54], [x * 0.66 + z * 0.12, 0.05, z * 0.66 - x * 0.12], [x * 0.8 + z * 0.2, 0, z * 0.8 - x * 0.2]], 0.05, 4).gai(GO, [[x * 0.44, 0.36, z * 0.44], [x * 0.62 - z * 0.16, 0.12, z * 0.6 + x * 0.16], [x * 0.7 - z * 0.26, 0, z * 0.68 + x * 0.26]], 0.05, 4); } return q.luoi(DA()); };
    const mat = khop([0, 1.24, -0.34], s.luoi(sang)), tay = khop([0.42, 1.46, 0], canhTay(1)), tayT = khop([-0.42, 1.46, 0], canhTay(-1)), than = khop([0, 0, 0], m.luoi(DA()), s2.luoi(sang), mat, tay, tayT), l0 = re(0.45), l1 = re(0.45 + TAU / 8);
    return { goc: [than, l0, l1], nodes: { than, mat, tay, tayT, l0, l1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    n.than.position.set(c * 0.05 * e.r, Math.abs(c) * 0.03 * e.r + e.w * 0.06 - e.h * 0.12, e.w * 0.06 - e.h * 0.1); n.than.rotation.set(e.w * 0.14 - e.h * 0.25 - danh * 0.12, c * 0.1 * e.r + danh * 0.3 - keo * 0.3, c * 0.07 * e.r + e.b * 0.015 + e.lao * 0.09);
    n.mat.scale.set(1 + e.w * 0.18, 0.62 + e.b * 0.05 + e.w * 0.62 + e.rung * 0.05 - e.d * 0.5, 1 + e.w * 0.2);
    n.tay.rotation.set(-c * 0.2 * e.r + e.w * 1.9 - e.h * 0.35 + keo * 1.9 + danh * 0.7 + e.rung * 0.04, 0, e.b * 0.05 + e.w * 0.28 - e.h * 0.25); n.tayT.rotation.set(c * 0.2 * e.r + e.w * 1.9 - e.h * 0.35 + danh * 0.2 + e.rung * 0.04, 0, -e.b * 0.05 - e.w * 0.28 + e.h * 0.25);
    xoChan(n.l0, 0.78, e.g, 0.2, 0.12, e, 0, 0, 0.58, e.d * 0.25); xoChan(n.l1, 0.78, e.g + 0.5, 0.2, 0.12, e, 0, 0, 0.58, e.d * 0.25);
  },
});

/** E Hổ Vằn Tro: hổ xám đứng gù, vằn cháy đỏ, bao tay đồng khắc, hai đao cong; hai nanh kiếm sáng là chỗ ngắt chiêu. */
const CH = chan([0.32, 1.12, 0.26], [0.46, 0.16], 0.62, 0.62, 1, 0.42, 0.24, 1.12), CHT = guong(CH);
const hoTro = loai({
  chat: CHAT, mau: LUA, do: 1, goc: 1.35, sang: [1.1, 3.3],
  nan(sang) {
    const T: Vong[] = [[0, -0.1, 0.36, 0.32, 0.28], [0, 0.18, 0.32, 0.42, 0.36], [0, 0.55, 0.14, 0.5, 0.42], [0, 0.86, -0.2, 0.58, 0.46], [0, 0.98, -0.5, 0.46, 0.4], [0, 0.96, -0.74, 0.3, 0.3]], m = new Nan().khoi((t, ny, k) => (ny < -0.35 ? TRO3 : (k + Math.floor(t * 5)) % 4 === 0 ? THAN2 : TRO), T, { n: 11, meo: 0.05 });
    m.ngoi(T, { hang: 6, cot: 5, tu: 0.97, den: 0.24, goc: [8, 172], dai: 0.42, rong: 0.4, day: 0.06, mau: [TRO, THAN2, TRO2, TRO], vien: TRO3, xuoi: -1, venh: 0.2 });
    // Bờm gáy dựng, đai vải đỏ, mặt hổ đồng ở thắt lưng, giáp hông, chuỗi hạt đá
    for (let i = 0; i < 7; i++) { const t = 0.92 - i * 0.1, z = -0.62 + i * 0.13, y = 1.28 - Math.abs(i - 1.6) * 0.055; m.khoi(i % 2 ? THAN2 : TRO, [[0, y, z, 0.1, 0.07], [i % 2 ? 0.05 : -0.05, y + 0.16, z + 0.08, 0.06, 0.05], [0, y + 0.26 + t * 0.05, z + 0.24, 0]], { n: 5 }); }
    m.khoi(DO2, [[0, 0.06, 0.34, 0.41, 0.36], [0, 0.18, 0.32, 0.45, 0.39]], { n: 10, meo: 0.03 }).vay(VANG, SANG, [0, 0.26, -0.07], [0, -0.3, 0.02], [0, 0, -1], 0.34, 0.07).vai((t, _n, k) => (t > 0.85 || (k === 1 && Math.floor(t * 8) % 3 === 1) ? SANG : DO), 3, 4, (u, v) => [(u - 0.5) * (0.3 - v * 0.04), 0.02 - v * 0.62, -0.04 - Math.sin(v * 2.4) * 0.06], 0.03); chuoi(m, [0, 1.02, -0.52], 0.5, 0.42, 0.2, 11, 0.07);
    m.doi((q) => { q.gai(NGA, [[0.06, 0.16, -0.14], [0.07, 0.06, -0.17]], 0.025, 4).gai(SANG, [[0.1, 0.24, -0.12], [0.19, 0.33, -0.12]], 0.035, 4); q.vay(DONG, SANG, [0.34, 0.12, 0.12], [0.1, -0.4, -0.06], [1, 0.1, -0.4], 0.34, 0.06).vay(DO, DO3, [0.4, 0.1, 0.36], [0.06, -0.5, 0.1], [1, 0, 0.4], 0.3, 0.04); }); lua(m, [0.34, 1.16, -0.1], 0.9, 0.16, 0.2, 0.5); lua(m, [-0.3, 1.16, -0.1], 0.7, 0.16, -0.3, 0.55);
    // Vằn cháy đỏ hai bên lưng, sườn
    for (let i = 0; i < 6; i++) for (const k of [0, 1]) { const t = 0.86 - i * 0.12; m.van(KHE, T, t, k ? 116 : 64, k ? 226 : -46, 0.055 + (i % 2) * 0.014, { noi: 1.2 - i * 0.004, xeo: 0.05, nx: 6 }); }
    // Đầu hổ: trán rộng, má bạc, hàm trên; hàm dưới có khớp
    const HD: Vong[] = [[0, 0.02, 0.2, 0.32, 0.32], [0, 0.08, -0.06, 0.37, 0.33], [0, 0.04, -0.28, 0.3, 0.24], [0, -0.03, -0.48, 0.21, 0.16], [0, -0.05, -0.62, 0.16, 0.11]], d = new Nan().khoi((t, ny, k) => (ny < -0.4 ? BAC : t > 0.6 && k !== 2 && k !== 3 ? TRO3 : TRO2), HD, { n: 10, meo: 0.03 }).hon(0x7a3a38, [0, 0.045, -0.63], [0.075, 0.05, 0.05]).vay(VANG, SANG, [0, 0.42, -0.08], [0, -0.17, -0.2], [0, 0.8, -1], 0.17, 0.05);
    for (const k of [0, 1]) { const g = (a: number) => (k ? 180 - a : a); d.van(THAN, HD, 0.34, g(82), g(30), 0.05, { noi: 1.06 }).van(KHE, HD, 0.22, g(80), g(12), 0.05, { noi: 1.07 }).van(THAN, HD, 0.12, g(74), g(0), 0.05, { noi: 1.07 }); }
    d.doi((q) => { q.khoi(BAC, [[0.1, -0.06, -0.46, 0.11, 0.1], [0.1, -0.08, -0.62, 0.08, 0.075]], { n: 7 }); q.phien(TRO, THAN, [[-0.11, 0], [0.11, 0], [0.12, 0.12], [0.02, 0.23], [-0.1, 0.13]], 0.06, { at: [0.25, 0.3, 0.02], rot: [-0.1, -0.3, -0.5] }); q.vay(THAN2, TRO3, [0.03, 0.22, -0.32], [0.25, 0.08, 0.1], [0.2, 0.6, -1], 0.14, 0.06); for (let i = 0; i < 4; i++) q.vay([BAC, TRO3, BAC, TRO2][i], NGA, [0.28 - i * 0.03, 0.12 - i * 0.12, -0.12 + i * 0.01], [0.24 - i * 0.05, -0.12 - i * 0.05, 0.16], [1, 0.1, -0.6], 0.22, 0.05); });
    const ds = new Nan(true).doi((q) => { q.hon(CAM, [0.185, 0.135, -0.415], [0.075, 0.04, 0.045], [0, 0.45, 0.35], 0, 0); q.khoi((t) => (t < 0.25 ? LUA : t < 0.7 ? CAM : NONG), [[0.115, -0.08, -0.57, 0.052], [0.125, -0.3, -0.63, 0.045], [0.12, -0.52, -0.6, 0.028], [0.11, -0.68, -0.52, 0]], { n: 6, min: 2, meo: 0 }); });
    const h = new Nan().khoi((t, ny) => (ny > 0.5 ? 0x7a2f2c : t > 0.5 ? BAC : TRO2), [[0, 0, 0.06, 0.2, 0.1], [0, -0.04, -0.2, 0.17, 0.075], [0, -0.07, -0.4, 0.1, 0.05]], { n: 8 }).gai(BAC, [[0, -0.1, -0.3], [0, -0.26, -0.3]], 0.08, 5); h.doi((q) => { for (let i = 0; i < 3; i++) q.gai(NGA, [[0.07 + i * 0.03, 0, -0.38 + i * 0.1], [0.075 + i * 0.035, 0.1 - i * 0.02, -0.39 + i * 0.1]], 0.026, 4); });
    // Tay to vằn cháy, bao tay đồng, đao cong
    const TT: Vong[] = [[-0.08, 0.06, 0.04, 0.26], [0.1, -0.22, 0.02, 0.24], [0.17, -0.5, -0.04, 0.17]], canhTay = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (a) => {
      a.khoi(TRO, TT, { n: 8, min: 2 }).khoi(TRO2, [[0.17, -0.44, -0.02, 0.18], [0.14, -0.7, -0.18, 0.18], [0.1, -0.9, -0.3, 0.12]], { n: 7 }).khoi((t) => (t < 0.2 || t > 0.8 ? SANG : DONG), [[0.165, -0.54, -0.08, 0.2], [0.15, -0.68, -0.165, 0.215], [0.12, -0.82, -0.255, 0.17]], { n: 8, min: 2, meo: 0 });
      for (let i = 0; i < 2; i++) a.van(KHE, TT, 0.5 + i * 0.22, 150, -20, 0.08, { noi: 1.08, nx: 5 });
      a.vay(DONG, SANG, [0.08, 0.24, 0], [0.24, -0.36, 0], [1, 0.6, 0], 0.46, 0.08).vay(VANG, SANG, [0.26, -0.06, 0], [0.09, -0.3, 0], [1, 0.2, 0], 0.36, 0.06).gai(SANG, [[0.31, -0.62, -0.1], [0.42, -0.52, -0.08], [0.45, -0.38, -0.04]], 0.05, 5).hon(TRO3, [0.08, -0.98, -0.36], [0.12, 0.12, 0.13]); for (let i = 0; i < 3; i++) a.gai(NGA, [[0.02 + i * 0.06, -1.02, -0.46], [0.02 + i * 0.065, -1.12, -0.46]], 0.025, 4);
      a.dat([0.08, -1.0, -0.38], [0.3, 0, 0], 1, (q) => { q.tru(DO, 0.035, 0.035, 0.34, [0, 0, 0.0], [Math.PI / 2, 0, 0], 6).tien(SANG, [[0.05, -0.03], [0.1, 0], [0.05, 0.03]], 8, [0, 0, -0.18], [Math.PI / 2, 0, 0]).hon(SANG, [0, 0, 0.19], 0.055); q.phien(NGA, SANG, [[0.02, 0.05], [0.24, 0.07], [0.5, 0.0], [0.76, -0.16], [0.98, -0.42], [0.72, -0.3], [0.48, -0.2], [0.24, -0.12], [0.02, -0.06]], 0.05, { at: [0, 0, -0.18], rot: [0, Math.PI / 2, 0], vat: 0.16 }); });
    }).luoi(DA());
    const u = new Nan().khoi((t) => (t > 0.86 ? KHE : Math.floor(t * 14) % 2 ? THAN2 : TRO2), [[0, 0, -0.08, 0.11], [0, -0.16, 0.22, 0.1], [0, -0.1, 0.52, 0.1], [0, 0.2, 0.68, 0.11], [0, 0.5, 0.6, 0.1], [0, 0.66, 0.46, 0]], { n: 7, min: 3 });
    const DU: Vong[] = [[0, 0.12, 0, 0.26, 0.3], [0, -0.2, -0.02, 0.26, 0.29], [0, -0.62, 0, 0.16, 0.18]], dui = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => { q.khoi(TRO, DU, { n: 8, min: 2 }); for (let i = 0; i < 2; i++) q.van(KHE, DU, 0.45 + i * 0.2, 130, -60, 0.05, { noi: 1.06, nx: 6 }); }).luoi(DA()), cang = (g: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => q.khoi(TRO2, [[0, 0.06, 0, 0.17, 0.19], [0, -0.22, 0.03, 0.15, 0.17], [0, -0.52, 0, 0.12]], { n: 7 }).khoi((t) => (t < 0.3 || t > 0.7 ? SANG : DONG), [[0, -0.22, 0.035, 0.18], [0, -0.27, 0.03, 0.185], [0, -0.38, 0.02, 0.17], [0, -0.42, 0.015, 0.155]], { n: 8, meo: 0 }).dat([0, -0.62, 0], [CH.bu, 0, CH.ngh], 1, (z) => banVuot(z, TRO3, NGA, 0.21, 0.4, 0.2, 0.2, 4))).luoi(DA());
    const ham = khop([0, -0.16, -0.1], h.luoi(DA())), dau = khop([0, 1.0, -0.78], d.luoi(DA()), ds.luoi(sang), ham), tay = khop([0.52, 0.86, -0.28], canhTay(1)), tayT = khop([-0.52, 0.86, -0.28], canhTay(-1)), duoi = khop([0, 0.08, 0.6], u.luoi(DA())), than = khop([0, 1.12, 0], m.luoi(DA()), dau, tay, tayT, duoi), g0 = khop([0, -0.62, 0], cang(1)), g1 = khop([0, -0.62, 0], cang(-1)), l0 = khop([0, 0, 0], dui(1), g0), l1 = khop([0, 0, 0], dui(-1), g1);
    return { goc: [than, l0, l1], nodes: { than, dau, ham, tay, tayT, duoi, l0, g0, l1, g1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * TAU), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(c * 0.05 * e.r, 1.12 + Math.cos(e.g * TAU * 2) * 0.035 * e.r + e.b * 0.012 - e.w * 0.2 - e.h * 0.1, e.w * 0.14 - e.h * 0.3 - danh * 0.14); T.rotation.set(e.b * 0.012 - e.r * 0.06 + e.w * 0.06 - e.h * 0.16 - danh * 0.12 + keo * 0.1, c * 0.08 * e.r + danh * 0.3 - keo * 0.3, c * 0.05 * e.r + e.lao * 0.07);
    n.dau.rotation.set(-0.04 + e.b * 0.03 + e.w * 0.24 + e.h * 0.1 - e.s * 0.35 + e.rung * 0.02, Math.sin(e.t * 0.8) * 0.2 * e.o * (1 - e.w) + e.lao * 0.3 - e.d * 0.35, 0); n.ham.rotation.x = -0.12 - e.b * 0.03 - e.w * 0.5 - e.h * 0.3 - danh * 0.3 - e.rung * 0.04;
    n.tay.rotation.set(0.12 + c * 0.14 * e.r - e.w * 0.7 + e.h * 1.35 + keo * 1.7 + danh * 0.5, 0, 0.04 + e.w * 0.3 - e.h * 0.1 - e.d * 0.1); n.tayT.rotation.set(0.12 - c * 0.14 * e.r - e.w * 0.7 + e.h * 1.35 + keo * 0.2 + danh * 0.3, 0, -0.04 - e.w * 0.3 + e.h * 0.1 + e.d * 0.2);
    n.duoi.rotation.set(e.r * 0.15 + e.w * 0.35, Math.sin(e.t * 1.6) * 0.3 * e.o + e.d * 0.6, e.w0 * Math.sin(e.t * 13) * 0.1);
    dungChan(n.l0, n.g0, CH, T, e, e.g, 0.48, 0.2, -e.w * 0.08, e.d * 0.08); dungChan(n.l1, n.g1, CHT, T, e, e.g + 0.5, 0.48, 0.2, e.w * 0.14 + e.h * 0.2, e.d * 0.14);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { dan_n1: cayGai, dan_n2: ngai, dan_v1: thoSan, dan_v2: gocMa, dan_e: hoTro };
