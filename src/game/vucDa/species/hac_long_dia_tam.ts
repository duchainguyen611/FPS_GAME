import { CREST_LOW } from '../../../world/kheVong/crest';
import type { SpeciesDef } from '../zodiac';
import { banVuot, bong, chan, DA, dungChan, guong, khop, loai, Nan, nung, so, THEP, xoChan, type Vong } from './khungA';

/**
 * Tầng Thìn: đàn của Hắc Long. Thân đá bazan xanh than phủ vảy, giáp đồng và viền vàng, ngọc lục, mạch dung nham đỏ cam.
 * Bộ phận ngắt chiêu của cả đàn sáng vàng ngọc để khác mạch đỏ.
 */
const DEN = 0x1b1f2d, BAZAN = 0x2c3246, TIM = 0x3a435b, DA_XAM = 0x465068, VIEN = 0x7f8aa6, DONG = 0x7e4a28, VANG = 0xb27c44, SANG = 0xf0bd74, SUNG = 0xd9c39a, NGOC = 0x23574c, NGOC2 = 0x2e6f5f;
const LUA = 0xff4a16, LUA2 = 0xff8a2a, MAT = 0xffe9b0, NHAN = 0xffb52e, THACH = 0x46f0c0, KHE = nung(0xffa02c, 1.15), BOM = 0xb4bfd4, BOM2 = 0x7f8ba6, LUC = 0x173f38, LUC2 = 0x1e5148;

/** Mặt của từng màu, theo thân vảy bazan và vành đồng khắc của Hắc Long. */
const CHAT = { vay: [BAZAN, TIM], kim: [DONG, VANG, SANG], long: [BOM, BOM2], vai: [LUC, LUC2] };
/** N1 Thạch Sùng Kim: thằn lằn vàng bám đất, đuôi cuộn đầu đuôi có hòn lửa, họng phồng sáng là chỗ ngắt chiêu. */
const thachSung = loai({
  chat: CHAT, mau: NHAN, do: 1, goc: 1.5,
  nan(sang) {
    const m = new Nan().khoi(bong(VANG, BAZAN, DONG), [[0, 0.33, 0.62, 0.09, 0.09], [0, 0.34, 0.42, 0.18, 0.14], [0, 0.35, 0.14, 0.25, 0.19], [0, 0.37, -0.16, 0.23, 0.18], [0, 0.42, -0.38, 0.17, 0.15], [0, 0.47, -0.52, 0.13, 0.12]], { n: 8 });
    for (let i = 0; i < 5; i++) { const z = -0.42 + i * 0.21, y = 0.55 - Math.abs(i - 1) * 0.015 - (i > 2 ? (i - 2) * 0.035 : 0); m.vay(i % 2 ? VANG : 0xa8702f, SANG, [0, y - 0.02, z], [0, 0.07, 0.28], [0, 1, -0.2], 0.24, 0.035); }
    m.doi((q) => { for (let i = 0; i < 4; i++) q.vay(i % 2 ? DA_XAM : BAZAN, DONG, [0.13, 0.49 - i * 0.012, -0.36 + i * 0.22], [0.11, -0.02, 0.23], [0.75, 0.7, 0], 0.2, 0.03); });
    const d = new Nan().khoi(bong(0xa06c36, BAZAN, DONG), [[0, 0, 0.08, 0.12, 0.11], [0, 0.03, -0.1, 0.23, 0.14], [0, 0.03, -0.24, 0.2, 0.11], [0, 0.015, -0.4, 0.14, 0.065], [0, 0.005, -0.5, 0.06, 0.035]], { n: 8 })
      .khoi(DONG, [[0, -0.07, 0.02, 0.14, 0.05], [0, -0.085, -0.2, 0.17, 0.04], [0, -0.07, -0.43, 0.08, 0.025]], { n: 6 });
    d.doi((q) => { q.hon(DEN, [0.16, 0.11, -0.17], [0.085, 0.085, 0.095], [0, 0, 0], 0, 0); q.gai(SUNG, [[0.09, 0.12, -0.02], [0.17, 0.22, 0.09], [0.2, 0.36, 0.13]], 0.045, 4); q.gai(SANG, [[0.19, 0.05, -0.02], [0.3, 0.07, 0.1], [0.34, 0.16, 0.2]], 0.04, 4); q.vay(SANG, 0xffdca0, [0.09, 0.15, -0.31], [0.1, 0.05, 0.2], [0.2, 1, -0.1], 0.1, 0.022); });
    const ds = new Nan(true).hon(NHAN, [0, -0.13, -0.05], [0.13, 0.1, 0.16], [0, 0, 0], 1, 0.04); ds.doi((q) => { q.hon(LUA2, [0.2, 0.125, -0.2], [0.05, 0.055, 0.06], [0, 0, 0], 0, 0); });
    d.doi((q) => { q.hon(DEN, [0.232, 0.13, -0.225], [0.026, 0.05, 0.016], [0, 0.9, 0], 0, 0); });
    const t = new Nan().khoi((k) => (Math.floor(k * 11) % 3 === 0 ? SANG : k > 0.55 ? DONG : BAZAN), [[0, 0, -0.06, 0.1], [0.02, -0.02, 0.22, 0.095], [0.04, 0.1, 0.5, 0.08], [0.02, 0.36, 0.64, 0.065], [-0.02, 0.62, 0.56, 0.05], [-0.04, 0.7, 0.36, 0.04]], { n: 6, min: 2 });
    for (let i = 0; i < 2; i++) t.gai(SUNG, [[0.03, 0.08 + i * 0.13, 0.42 + i * 0.06], [0.03, 0.12 + i * 0.16, 0.58 + i * 0.05]], 0.03, 4);
    const ts = new Nan(true).hon((_t, ny) => (ny > 0 ? NHAN : LUA2), [-0.045, 0.7, 0.31], [0.075, 0.075, 0.1], [0.4, 0, 0], 0, 0.05);
    const chanTL = (q: Nan, z: number, tr: number) => { q.khoi(TIM, [[0.13, 0.37, z, 0.08], [0.34, 0.41, z + tr * 0.06, 0.07], [0.42, 0.36, z + tr * 0.08, 0.055]], { n: 6 }).khoi((k) => (k > 0.4 && k < 0.8 ? VANG : BAZAN), [[0.41, 0.4, z + tr * 0.08, 0.06], [0.44, 0.3, z + tr * 0.05, 0.058], [0.47, 0.2, z - 0.02, 0.05], [0.47, 0.05, z - 0.06, 0.045]], { n: 6 }); for (let i = 0; i < (tr < 0 ? 4 : 3); i++) { const a = tr < 0 ? -0.9 + i * 0.6 : -0.75 + i * 0.75, x = 0.47 + Math.sin(a) * 0.15, zz = z - 0.06 - Math.cos(a) * 0.17; q.khoi(DONG, [[0.47, 0.045, z - 0.06, 0.03], [x, 0.022, zz, 0.024]], { n: 4, meo: 0 }).tien(SANG, [[0.045, 0], [0.03, 0.035]], 4, [x, 0, zz]); } };
    const cheo = (k: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => chanTL(q, -0.3, -1)).dat([0, 0, 0], [0, 0, 0], [-k, 1, 1], (q) => chanTL(q, 0.32, 1)).luoi(DA());
    const dau = khop([0, 0.5, -0.5], d.luoi(DA()), ds.luoi(sang)), duoi = khop([0, 0.34, 0.58], t.luoi(DA()), ts.luoi(sang)), l0 = cheo(1), l1 = cheo(-1), than = khop([0, 0, 0], m.luoi(DA()), dau, duoi);
    return { goc: [than, l0, l1], nodes: { than, dau, duoi, l0, l1 } };
  },
  dong(n, e) {
    n.than.position.y = Math.abs(Math.sin(e.g * Math.PI * 2)) * 0.025 * e.r + e.b * 0.008 - e.w * 0.08 + e.h * 0.1;
    n.than.position.z = -e.h * 0.25 - Math.max(0, e.a) * 0.22; n.than.rotation.set(e.w * 0.1 + e.h * -0.12, Math.sin(e.g * Math.PI * 2) * 0.1 * e.r + e.lao * 0.2, 0);
    n.dau.rotation.set(0.12 + e.w * 0.42 + e.a * 0.28 - e.s * 0.35 + e.b * 0.03, Math.sin(e.g * Math.PI * 2) * -0.14 * e.r + e.lao * 0.3 - e.d * 0.35, 0);
    n.duoi.rotation.set(e.w * -0.25 + e.r * 0.25, e.d * 0.35 + Math.sin(e.g * Math.PI * 2 + 1) * 0.35 * e.r + Math.sin(e.t * 1.7) * 0.12 * e.o + e.rung * 0.22, e.rung * 0.1);
    n.duoi.scale.setScalar(1 - e.h * 0.85);   // đuôi rụng lúc bung rồi mọc lại
    xoChan(n.l0, 0.4, e.g, 0.2, 0.09, e, e.w * 0.05 - e.h * 0.12, e.d * 0.06, 0.5, e.d * 0.5); xoChan(n.l1, 0.4, e.g + 0.5, 0.2, 0.09, e, e.w * 0.05 + e.h * 0.1, e.d * 0.1, 0.5, e.d * 0.5);
  },
});

/** N2 Cá Chép Lôi Đồng: cá chép vảy đồng, hai vây ngực thành cánh, râu nối sét là chỗ ngắt chiêu. */
const caChep = loai({
  chat: CHAT, mau: NHAN, do: -1, goc: 1.45,
  nan(sang) {
    const cy = 0.5, m = new Nan().khoi(bong(BAZAN, DONG, SUNG), [[0, cy - 0.02, -0.72, 0.09, 0.09], [0, cy, -0.6, 0.15, 0.17], [0, cy + 0.02, -0.38, 0.2, 0.25], [0, cy + 0.03, -0.08, 0.21, 0.27], [0, cy + 0.03, 0.24, 0.15, 0.2], [0, cy + 0.05, 0.5, 0.07, 0.11]], { n: 8 });
    m.vong(SANG, 0.075, 0.03, [0, cy - 0.03, -0.75], [0, 0, 0], 8);
    m.doi((q) => {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const g = 0.75 - r * 0.62, z = -0.28 + i * 0.145 + (r % 2) * 0.07, w = 0.215 - Math.max(0, i - 2) * 0.03, x = Math.cos(g) * w, y = cy + 0.025 + Math.sin(g) * w * 1.27; q.vay(r === 0 ? ((i + r) % 2 ? DA_XAM : BAZAN) : (i + r) % 2 ? VANG : DONG, SANG, [x * 0.97, y, z], [Math.cos(g) * -0.01, 0.015, 0.19], [Math.cos(g), Math.sin(g), -0.15], 0.17, 0.018); }
      q.vay(NGOC, SANG, [0.13, cy + 0.03, -0.56], [0.075, 0.02, 0.22], [1, 0.1, -0.2], 0.24, 0.03); q.hon(DEN, [0.135, cy + 0.09, -0.57], [0.045, 0.065, 0.065], [0, 0, 0], 0, 0);
      q.phien(VANG, SANG, [[0, 0], [0.09, -0.16], [0.24, -0.2], [0.17, 0]], 0.018, { at: [0.1, cy - 0.2, 0.15], rot: [0, -1.2, -0.35] });
    });
    m.phien(DONG, SANG, [[-0.3, 0], [-0.22, 0.22], [-0.12, 0.14], [-0.02, 0.24], [0.08, 0.13], [0.2, 0.17], [0.34, -0.02]], 0.022, { at: [0, cy + 0.26, -0.04], rot: [0, -Math.PI / 2, 0] });
    m.gai(SUNG, [[0, cy + 0.2, -0.52], [0, cy + 0.36, -0.46], [0, cy + 0.42, -0.34]], 0.05, 5);
    m.tru(DONG, 0.012, 0.012, 0.1, [0, cy - 0.28, -0.3]).tien(VANG, [[0.085, 0], [0.075, 0.03], [0.055, 0.1], [0.02, 0.13]], 8, [0, cy - 0.44, -0.3]);
    const s = new Nan(true); s.doi((q) => { q.hon(LUA2, [0.172, cy + 0.095, -0.585], [0.02, 0.036, 0.036], [0, 0, 0], 0, 0); q.ong(NHAN, [[0.06, cy - 0.05, -0.72], [0.19, cy - 0.02, -0.9], [0.24, cy + 0.1, -1.04], [0.16, cy + 0.22, -1.12]], 0.022, 0.012, 4); q.hon(MAT, [0.15, cy + 0.24, -1.13], 0.05, [0, 0, 0], 0, 0); q.ong(NHAN, [[0.05, cy - 0.1, -0.7], [0.12, cy - 0.2, -0.82], [0.1, cy - 0.3, -0.9]], 0.018, 0.008, 4); });
    const canh = (k: number) => khop([k * 0.17, cy + 0.03, -0.24], new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => {
      for (let i = 0; i < 6; i++) { const L = 0.98 - i * 0.11; q.phien(i % 2 ? VANG : DONG, SANG, [[0, -0.05], [L * 0.6, -0.09], [L, 0.02], [L * 0.62, 0.075], [0, 0.05]], 0.02, { at: [0.02, -i * 0.014, i * 0.04], rot: [Math.PI / 2 - 0.2, 0, -0.5 + i * 0.28], cong: (x) => -x * x * 0.3 }); }
      q.khoi(BAZAN, [[-0.03, 0, 0.03, 0.08, 0.06], [0.2, 0.05, -0.05, 0.06, 0.05], [0.45, 0.1, -0.2, 0.02, 0.02]], { n: 5, ngang: [0, 0, 1] });
    }).luoi(DA()));
    const f = new Nan().khoi(DONG, [[0, 0, -0.06, 0.05, 0.1], [0, 0, 0.14, 0.03, 0.1]], { n: 6 });
    for (const [g, L] of [[1, 0.56], [0.55, 0.44], [0.05, 0.32], [-0.45, 0.42], [-0.9, 0.5]] as const) f.dat([0, 0, 0.04], [-g, 0, 0], 1, (q) => q.phien(Math.abs(g) > 0.7 ? VANG : 0x9a5f30, SANG, [[0, -0.045], [L * 0.65, -0.1], [L, 0.02], [L * 0.6, 0.085], [0, 0.045]], 0.02, { rot: [0, -Math.PI / 2, 0] }));
    const than = khop([0, 0, 0], m.luoi(THEP()), s.luoi(sang)), c0 = canh(1), c1 = canh(-1), duoi = khop([0, cy + 0.05, 0.5], f.luoi(DA())); than.add(c0, c1, duoi);
    return { goc: [than], nodes: { than, c0, c1, duoi } };
  },
  dong(n, e) {
    const v = Math.sin(e.t * (4 + e.r * 5)), vo = (0.35 * v - 0.1) * e.o + e.w * 0.5 - e.h * 0.8 - e.d * 0.2;
    n.than.position.set(0, (Math.sin(e.t * 1.9) * 0.06 - v * 0.02) * e.o, -e.h * 0.2 - e.a * 0.16 + e.w * 0.1); n.than.rotation.set(e.r * -0.18 + e.w * 0.2 - e.h * 0.32 - e.a * 0.2, Math.sin(e.t * 2.4) * 0.07 * e.o + e.lao * 0.3, e.lao * 0.25);
    const gap = e.r * 0.25 + e.w * 0.3 + e.d * 0.95; n.c0.rotation.set(0, -gap, vo); n.c1.rotation.set(0, gap, -vo); n.c0.scale.setScalar(1 - e.d * 0.5); n.c1.scale.setScalar(1 - e.d * 0.5);
    n.duoi.rotation.set(0, Math.sin(e.t * (3 + e.r * 6)) * (0.25 + e.r * 0.2) * e.o, 0);
  },
});

/** V1 Lính Neo: thủy binh bazan khoác áo tơi phiến than, tay phải xách neo; khuyên nối neo là chỗ ngắt chiêu. */
const CV1 = chan([0.17, 0.93, 0.02], [0.21, -0.03], 0.5, 0.48, 1, 0.24, 0.1, 0.95);
const linhNeo = loai({
  chat: CHAT, mau: NHAN, do: -1, goc: 1.45,
  nan(sang) {
    const VAI = LUC, TN: Vong[] = [[0, -0.1, 0, 0.2, 0.15], [0, 0.08, 0, 0.19, 0.14], [0, 0.28, -0.01, 0.25, 0.17], [0, 0.48, -0.03, 0.35, 0.21], [0, 0.63, 0, 0.3, 0.17], [0, 0.72, 0, 0.12, 0.11]], m = new Nan().khoi(bong(TIM, BAZAN, BAZAN), TN, { n: 8 });
    m.khe(KHE, TN, [[0.72, 100], [0.6, 82], [0.5, 100], [0.36, 86]], 0.04, 1.09).khe(KHE, TN, [[0.6, 82], [0.55, 50], [0.42, 44]], 0.035, 1.09).khe(KHE, TN, [[0.66, 150], [0.52, 138], [0.4, 156]], 0.035, 1.09);
    m.doi((q) => { q.vay(TIM, DA_XAM, [0.03, 0.56, -0.17], [0.13, -0.17, -0.02], [0.1, 0.1, -1], 0.25, 0.045); q.hon(BAZAN, [0.34, 0.57, 0], [0.14, 0.14, 0.14]); });
    // Đầu: mặt nạ đá, búi tóc, băng trán đồng
    m.khoi((_t, ny, k) => (ny > 0.6 ? DEN : k >= 1 && k <= 2 ? 0x75636f : TIM), [[0, 0.7, -0.03, 0.08, 0.08], [0, 0.78, -0.07, 0.095, 0.11], [0, 0.9, -0.05, 0.125, 0.14], [0, 1.01, -0.01, 0.11, 0.13], [0, 1.08, 0.02, 0.05, 0.06]], { n: 8 });
    m.vong(VANG, 0.128, 0.022, [0, 0.965, -0.03], [Math.PI / 2 + 0.12, 0, 0], 8).vay(SANG, 0xffdca0, [0, 0.93, -0.165], [0, 0.12, 0.03], [0, 0.1, -1], 0.09, 0.02);
    m.khoi(DEN, [[0, 1.06, 0.03, 0.05], [0, 1.13, 0.05, 0.075], [0, 1.2, 0.05, 0.03]], { n: 6 }).ong(BOM, [[0, 1.1, 0.1], [-0.04, 1.02, 0.27], [-0.1, 0.84, 0.34], [-0.08, 0.62, 0.44]], 0.06, 0.012, 5); m.vay(DEN, DA_XAM, [0, 0.83, -0.16], [0, -0.2, -0.03], [0, 0, -1], 0.13, 0.03); m.doi((q) => q.vay(DEN, 0x75636f, [0.012, 0.925, -0.185], [0.1, 0.035, 0.03], [0.1, 0.2, -1], 0.035, 0.016));
    // Áo tơi: ba tầng phiến than ôm vai và lưng
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - r; i++) { const g = ((i - (5 - r) / 2) / (5 - r)) * (2.7 - r * 0.35), x = Math.sin(g), z = Math.cos(g); m.vay((i + r) % 3 ? DA_XAM : BAZAN, VIEN, [x * (0.27 + r * 0.045), 0.7 - r * 0.2, z * 0.16 + 0.02], [x * 0.15, -0.3, z * 0.12 + 0.02], [x, 0.25, z], 0.27, 0.035); }
    // Giáp váy ngọc và đai đồng
    m.vong(DONG, 0.2, 0.04, [0, 0.02, 0], [Math.PI / 2, 0, 0], 9); m.tien(SANG, [[0.075, -0.02], [0.05, 0.02]], 8, [0, 0.02, -0.19], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 9; i++) { const g = (i / 9) * Math.PI * 2, x = Math.sin(g), z = -Math.cos(g); m.vay(i % 2 ? NGOC : VAI, i % 2 ? VANG : VIEN, [x * 0.18, 0.02, z * 0.14], [x * 0.13, (i ? -0.42 : -0.6) - (i % 2) * 0.07, z * 0.11], [x, 0.1, z], i ? 0.2 : 0.24, 0.025); }
    // Tay trái ghì cuộn xích vắt qua ngực
    m.khoi(BAZAN, [[-0.36, 0.56, 0, 0.1], [-0.45, 0.4, 0, 0.1], [-0.48, 0.27, -0.06, 0.075]], { n: 6 }).khoi(TIM, [[-0.48, 0.3, -0.04, 0.08], [-0.36, 0.28, -0.2, 0.075], [-0.24, 0.3, -0.27, 0.055]], { n: 6, ngang: [0, 1, 0] }).khoi(DONG, [[-0.44, 0.29, -0.1, 0.088], [-0.34, 0.285, -0.21, 0.08]], { n: 6, ngang: [0, 1, 0] }).hon(BAZAN, [-0.2, 0.31, -0.29], [0.075, 0.065, 0.06]);
    m.xich(0x8c5a34, [[-0.2, 0.18, -0.28], [-0.16, 0.36, -0.3], [0.04, 0.55, -0.27], [0.22, 0.7, -0.1], [0.24, 0.68, 0.1]], 0.05);
    const s = new Nan(true); s.doi((q) => q.hop(LUA2, 0.05, 0.02, 0.02, [0.048, 0.9, -0.187], [0, -0.3, 0.25]));
    // Tay phải
    const p = new Nan().khoi(BAZAN, [[0, 0.02, 0, 0.11], [0.06, -0.14, 0.01, 0.105], [0.1, -0.3, 0, 0.078]], { n: 6 }).khoi(TIM, [[0.1, -0.27, 0, 0.085], [0.13, -0.42, -0.03, 0.085], [0.14, -0.58, -0.07, 0.055]], { n: 6 }).khoi(DONG, [[0.12, -0.38, -0.02, 0.095], [0.14, -0.52, -0.05, 0.078]], { n: 6 }).hon(BAZAN, [0.14, -0.64, -0.08], [0.06, 0.075, 0.075]);
    // Neo treo thẳng đứng dưới bàn tay
    const a = new Nan().xich(0x8c5a34, [[0, 0, 0], [0, -0.13, 0]], 0.045);
    a.khoi(DEN, [[0, -0.26, 0, 0.05], [0, -0.36, 0, 0.045], [0, -0.68, 0, 0.055]], { n: 6 }).khoi(DONG, [[-0.24, -0.36, 0, 0.03], [0, -0.36, 0, 0.045], [0.24, -0.36, 0, 0.03]], { n: 6 }); a.doi((q) => q.hon(SANG, [0.24, -0.36, 0], 0.045));
    a.doi((q) => { q.khoi(DA_XAM, [[0, -0.7, 0, 0.055, 0.075], [0.16, -0.66, 0, 0.05, 0.06], [0.29, -0.52, 0, 0.04, 0.04]], { n: 6, ngang: [0, 0, 1] }); q.phien(VIEN, SUNG, [[0.22, -0.56], [0.39, -0.52], [0.31, -0.3], [0.24, -0.42]], 0.12, { vat: 0.3 }); });
    const as = new Nan(true).vong(NHAN, 0.075, 0.026, [0, -0.2, 0], [0, 0, 0], 10, 5);
    const dui = (k: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi(bong(0x24343c, 0x24343c, DEN), [[0, 0.06, 0, 0.13], [0.01, -0.2, 0, 0.13], [0, -0.5, 0, 0.085]], { n: 7 }).vay(DA_XAM, VIEN, [0, -0.42, -0.075], [0, -0.15, -0.02], [0, 0, -1], 0.16, 0.035)).luoi(DA());
    const cang = (k: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => q.khoi((t) => (t > 0.5 && t < 0.75 ? VANG : t < 0.4 ? 0x24343c : BAZAN), [[0, 0.02, 0, 0.09], [0, -0.13, 0.025, 0.1], [0, -0.28, 0.01, 0.075], [0, -0.36, 0, 0.07], [0, -0.43, 0, 0.055]], { n: 7 }).dat([0, -0.48, 0], [CV1.bu, 0, CV1.ngh], 1, (z) => banVuot(z, BAZAN, SUNG, 0.1, 0.24, 0.1, 0.11, 3))).luoi(DA());
    const neo = khop([0.14, -0.7, -0.08], a.luoi(THEP()), as.luoi(sang)), tay = khop([0.36, 0.57, 0], p.luoi(DA()), neo), than = khop([0, 0.95, 0], m.luoi(DA()), s.luoi(sang), tay), l0 = khop([0, 0, 0], dui(1)), g0 = khop([0, -0.5, 0], cang(1)), l1 = khop([0, 0, 0], dui(-1)), g1 = khop([0, -0.5, 0], cang(-1)); l0.add(g0); l1.add(g1);
    return { goc: [than, l0, l1], nodes: { than, tay, neo, l0, g0, l1, g1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * Math.PI * 2), T = n.than;
    T.position.set(0, 0.95 - e.r * 0.035 + Math.cos(e.g * Math.PI * 4) * 0.02 * e.r + e.b * 0.006 - e.w * 0.03 - e.h * 0.12, -e.h * 0.1 - Math.max(0, e.a) * 0.1);
    T.rotation.set(-0.08 - e.r * 0.1 + e.w * 0.16 - e.h * 0.42 - e.a * 0.12 - e.s * 0.2, c * 0.1 * e.r + e.w * -0.3 + e.h * 0.25 + e.a * 0.35, e.lao * 0.1 - e.w * 0.05);
    const gio = c * 0.28 * e.r + e.w * 2.35 + e.h * 1.05 + (e.a < 0 ? e.a * 0.7 : e.a * 1.5) + e.b * 0.02; n.tay.rotation.set(gio, 0, 0.06 + e.w * 0.12);
    n.neo.rotation.set(-gio - T.rotation.x + c * 0.12 * e.r + e.rung * 0.05 + (e.a > 0 ? e.a * 0.9 : 0), 0.75 - e.w * 0.6, -T.rotation.z); n.neo.position.y = -0.7 + e.w * 0.02;
    dungChan(n.l0, n.g0, CV1, T, e, e.g, 0.4, 0.17, e.w * 0.12 - e.h * 0.1, e.d * 0.12); dungChan(n.l1, n.g1, CV1T, T, e, e.g + 0.5, 0.4, 0.17, -e.w * 0.16 - e.h * 0.26, e.d * 0.05);
  },
});
const CV1T = guong(CV1);

/** V2 Quy Tinh: rùa đá đội cụm pha lê ngọc xoay; pha lê là chỗ ngắt chiêu. */
const quyTinh = loai({
  chat: CHAT, mau: THACH, do: 1, goc: 1.05,
  nan(sang) {
    const m = new Nan().dat([0, 0, 0.05], [0, 0, 0], [0.95, 1, 1.22], (q) => {
      q.tien((t, ny) => (ny < -0.3 ? DONG : t < 0.45 ? BAZAN : NGOC), [[0, 0.55], [0.6, 0.6], [0.86, 0.82], [0.88, 0.94], [0.72, 1.2], [0.42, 1.42], [0, 1.5]], 10, [0, 0, 0], [0, 0, 0], 0.04);
      for (let i = 0; i < 10; i++) { const g = ((i + 0.5) / 10) * Math.PI * 2, x = Math.sin(g), z = -Math.cos(g); q.vay(i % 2 ? DONG : 0x6b4526, SANG, [x * 0.76, 1.0, z * 0.76], [x * 0.2, -0.24, z * 0.2], [x, 0.7, z], 0.5, 0.06); }
      for (let i = 0; i < 8; i++) { const g = (i / 8) * Math.PI * 2, x = Math.sin(g), z = -Math.cos(g); q.vay(i % 2 ? NGOC : NGOC2, VIEN, [x * 0.45, 1.41, z * 0.45], [x * 0.36, -0.36, z * 0.36], [x * 0.8, 1, z * 0.8], 0.52, 0.075); }
      for (let i = 0; i < 8; i++) { const g = ((i + 0.5) / 8) * Math.PI * 2, x = Math.sin(g), z = -Math.cos(g); q.khoi(KHE, [[x * 0.5, 1.42, z * 0.5, 0.012], [x * 0.66, 1.31, z * 0.66, 0.03, 0.018], [x * 0.84, 1.08, z * 0.84, 0.014], [x * 0.9, 0.99, z * 0.9, 0]], { n: 3 }); }
      for (let i = 0; i < 5; i++) { const g = (i / 5) * Math.PI * 2 + 0.3, x = Math.sin(g), z = -Math.cos(g); q.vay(DA_XAM, VIEN, [x * 0.12, 1.5, z * 0.12], [x * 0.38, -0.09, z * 0.38], [x * 0.3, 1, z * 0.3], 0.44, 0.07); }
    });
    m.khoi(bong(BAZAN, TIM, DONG), [[0, 0.72, 0.95, 0.14, 0.1], [0, 0.66, 1.2, 0.09, 0.07], [0.03, 0.56, 1.42, 0.0]], { n: 6 });
    for (let i = 0; i < 6; i++) { const g = (i / 6) * Math.PI * 2 + 0.2, r = 0.3 + so(i, 7) * 0.08; m.hon(DA_XAM, [Math.sin(g) * r, 1.52, Math.cos(g) * r], [0.13, 0.12, 0.12], [i, i, 0]); }
    m.vong(VANG, 0.3, 0.035, [0, 1.56, 0], [Math.PI / 2, 0, 0], 12);
    // Đầu rùa mỏ vuốt, mào đồng
    const d = new Nan().khoi(bong(BAZAN, TIM, DONG), [[0, -0.02, 0.25, 0.2, 0.18], [0, 0, -0.02, 0.17, 0.16], [0, 0.06, -0.18, 0.2, 0.17], [0, 0.07, -0.38, 0.19, 0.15], [0, 0.03, -0.55, 0.12, 0.1], [0, -0.05, -0.65, 0.04, 0.05]], { n: 8 }).khoi(DONG, [[0, -0.1, -0.12, 0.14, 0.06], [0, -0.11, -0.38, 0.13, 0.05], [0, -0.1, -0.56, 0.06, 0.035]], { n: 6 });
    d.doi((q) => { q.vay(DONG, SANG, [0.05, 0.2, -0.42], [0.13, 0.03, 0.3], [0.4, 1, -0.2], 0.17, 0.045); q.gai(SUNG, [[0.14, 0.16, -0.16], [0.24, 0.26, -0.04], [0.27, 0.4, 0.05]], 0.05, 5); q.hon(DEN, [0.17, 0.1, -0.38], [0.05, 0.06, 0.08], [0, 0, 0], 0, 0); }); for (let i = 0; i < 3; i++) d.vay(BAZAN, VIEN, [0, 0.16 - i * 0.01, -0.2 + i * 0.14], [0, 0.07, 0.16], [0, 1, -0.3], 0.2, 0.04);
    const ds = new Nan(true); ds.doi((q) => q.hon(LUA2, [0.2, 0.105, -0.4], [0.025, 0.035, 0.045], [0, 0, 0], 0, 0));
    const tinh = (q: Nan, x: number, z: number, h: number, r: number, ng: number, xo: number) => q.dat([x, 0, z], [ng * Math.cos(xo), 0, ng * Math.sin(xo)], 1, (w) => w.khoi((t, _ny, k) => (t > 0.7 ? 0xc8fff0 : [0x1f9c7c, 0x2fd0a8, 0x25b490, 0x3fe6bd, 0x1a8a70, 0x34c8a0][k % 6]), [[0, -0.05, 0, r * 0.7], [0, h * 0.55, 0, r], [0, h, 0, 0]], { n: 6, meo: 0.06 }));
    const c = new Nan(true); tinh(c, 0, 0, 0.78, 0.17, 0.05, 1); for (let i = 0; i < 5; i++) { const g = (i / 5) * Math.PI * 2; tinh(c, Math.sin(g) * 0.17, Math.cos(g) * 0.17, 0.36 + so(i, 3) * 0.2, 0.08, 0.45, Math.atan2(-Math.sin(g), Math.cos(g))); }
    const chanR = (k: number, f: number) => new Nan().dat([0, 0, 0], [0, 0, 0], [k, 1, 1], (q) => { const x = 0.6, z = f * 0.66 + 0.05; q.khoi(bong(TIM, BAZAN, BAZAN), [[x - 0.14, 0.88, z, 0.23, 0.27], [x + 0.03, 0.6, z, 0.24, 0.27], [x + 0.07, 0.22, z, 0.2, 0.22]], { n: 7 }); q.dat([x + 0.07, 0, z - 0.02], [0, -0.15 * f, 0], 1, (w) => banVuot(w, DEN, SUNG, 0.19, 0.3, 0.17, 0.2, 4)); for (let i = 0; i < 2; i++) q.vay(i ? DA_XAM : NGOC, VIEN, [x + 0.24, 0.76 - i * 0.24, z - 0.04], [0.02, -0.28, 0], [1, 0.2, -0.35], 0.32, 0.05); q.vay(NGOC2, SANG, [x + 0.03, 0.64, z - 0.26], [0.02, -0.32, 0.03], [0.1, 0.1, -1], 0.26, 0.045); }).luoi(DA());
    const dau = khop([0, 0.82, -0.98], d.luoi(DA()), ds.luoi(sang)), pha = khop([0, 1.54, 0], c.luoi(sang)), than = khop([0, 0, 0], m.luoi(DA()), dau, pha), l0 = chanR(1, -1), l1 = chanR(-1, 1), l2 = chanR(-1, -1), l3 = chanR(1, 1);
    return { goc: [than, l0, l1, l2, l3], nodes: { than, dau, pha, l0, l1, l2, l3 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * Math.PI * 2);
    n.than.position.set(c * 0.03 * e.r, e.b * 0.012 + Math.cos(e.g * Math.PI * 4) * 0.015 * e.r - e.w * 0.1 + e.h * 0.05, -e.h * 0.08 - Math.max(0, e.a) * 0.12); n.than.rotation.set(e.w * 0.05 - e.h * 0.07 + e.a * -0.05, 0, c * 0.04 * e.r + e.lao * 0.05);
    n.dau.position.set(0, 0.82 - e.d * 0.05, -0.98 + e.w * 0.2 - e.h * 0.1 - Math.max(0, e.a) * 0.18); n.dau.rotation.set(0.1 + e.b * 0.05 - e.w * 0.25 + e.h * 0.4 + (e.a < 0 ? -e.a * 0.3 : -e.a * 0.25) - e.s * 0.3, Math.sin(e.t * 0.6) * 0.15 * e.o + e.lao * 0.3 - e.d * 0.3, 0);
    n.pha.position.y = 1.54 + e.w * 0.12 + e.h * 0.05; n.pha.rotation.y = e.t * 0.35 + e.w0 * e.w0 * 9; n.pha.scale.setScalar(1 + e.w * 0.12 + e.h * 0.15);
    xoChan(n.l0, 0.8, e.g, 0.26, 0.13, e, -e.w * 0.05, e.d * 0.06, 0.62, e.d * 0.1); xoChan(n.l1, 0.8, e.g + 0.25, 0.26, 0.13, e, 0, e.d * 0.06, 0.62, e.d * 0.1); xoChan(n.l2, 0.8, e.g + 0.5, 0.26, 0.13, e, -e.w * 0.05, e.d * 0.06, 0.62); xoChan(n.l3, 0.8, e.g + 0.75, 0.26, 0.13, e, 0, e.d * 0.06, 0.62);
  },
});
/** E Long Vệ: tướng đầu rồng giáp phiến, kích đồng gắn ngọc; viên ngọc đầu kích là chỗ ngắt chiêu. */
const CE = chan([0.25, 1.36, 0.02], [0.35, -0.02], 0.72, 0.72, 1, 0.34, 0.14, 1.4), CET = guong(CE);
const longVe = loai({
  chat: CHAT, mau: THACH, do: -1, goc: 1.42,
  nan(sang) {
    const VAI = LUC, TE: Vong[] = [[0, -0.16, 0, 0.27, 0.2], [0, 0.06, 0, 0.26, 0.19], [0, 0.34, -0.02, 0.36, 0.25], [0, 0.6, -0.05, 0.5, 0.3], [0, 0.8, -0.02, 0.42, 0.26], [0, 0.93, 0, 0.19, 0.17]], m = new Nan().khoi(bong(TIM, BAZAN, BAZAN), TE, { n: 8 });
    for (const k of [0, 1]) { const g = (a: number) => (k ? 180 - a : a); m.khe(KHE, TE, [[0.76, g(52)], [0.66, g(30)], [0.57, g(36)], [0.46, g(14)]], 0.035, 1.08).khe(KHE, TE, [[0.66, g(30)], [0.62, g(8)], [0.54, g(-6)]], 0.03, 1.08); }
    // Giáp ngực ngọc với phiến đồng khắc huy hiệu Mắt Khe; bụng phiến xếp lớp
    m.doi((q) => { q.vay(NGOC, VANG, [0.04, 0.8, -0.2], [0.24, -0.34, -0.12], [0.35, 0.15, -1], 0.42, 0.06); q.vay(NGOC2, VANG, [0.12, 0.52, -0.29], [0.13, -0.26, 0.07], [0.45, 0, -1], 0.3, 0.045); });
    m.tien((t) => (t < 0.3 ? DONG : t < 0.6 ? SANG : VANG), [[0.2, -0.06], [0.2, 0], [0.165, 0.035], [0.15, 0.015], [0, 0.02]], 14, [0, 0.6, -0.36], [-Math.PI / 2 - 0.08, 0, 0]);
    for (const q of CREST_LOW) m.phien(q.glow ? 0xfff2cc : 0xffe2a0, SANG, [...q.l, ...q.r.slice(1, -1).reverse()].map(([x, y]) => [x * 0.15, y * 0.15] as [number, number]), 0.03, { at: [0, 0.6, -0.385], rot: [0.08, 0, 0] });
    for (let r = 0; r < 2; r++) for (let i = -1; i <= 1; i++) m.vay((i + r) % 2 ? BAZAN : DA_XAM, VANG, [i * 0.14, 0.36 - r * 0.17, -0.25 + Math.abs(i) * 0.045 + r * 0.04], [i * 0.01, -0.22, 0.03], [i * 0.4, 0.1, -1], 0.18, 0.035);
    // Đai mặt thú và giáp váy phiến dài
    m.vong(DONG, 0.265, 0.05, [0, 0.0, 0], [Math.PI / 2, 0, 0], 10).vay(SANG, 0xffe2a0, [0, 0.1, -0.24], [0, -0.22, -0.02], [0, 0, -1], 0.22, 0.06);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const g = ((i + r * 0.5) / 9) * Math.PI * 2, x = Math.sin(g), z = -Math.cos(g); m.vay((i + r) % 2 ? DA_XAM : BAZAN, r ? VANG : DONG, [x * (0.24 + r * 0.07), -0.02 - r * 0.26, z * (0.18 + r * 0.07)], [x * 0.12, -0.36, z * 0.13], [x, 0.25, z], 0.27, 0.035); }
    m.vai((t, _ny, k) => (k === 0 || k === 2 || t > 0.88 ? VANG : VAI), 3, 4, (u, v) => [(u - 0.5) * (0.24 + v * 0.05), -0.05 - v * (0.86 - Math.abs(u - 0.5) * 0.24), -0.25 - v * 0.1 + Math.sin(u * 3.1) * -0.03], 0.03);
    // Vai rồng ba lớp, gai sừng
    m.doi((q) => { for (let i = 0; i < 3; i++) q.vay([DONG, VANG, BAZAN][i], SANG, [0.3 + i * 0.08, 0.95 - i * 0.12, 0], [0.42 - i * 0.05, -0.04 - i * 0.14, 0], [0.45 + i * 0.3, 1, 0], 0.62 - i * 0.05, 0.075); q.gai(SUNG, [[0.5, 0.94, -0.02], [0.66, 1.08, 0.02], [0.68, 1.28, 0.05]], 0.06, 5); q.gai(SUNG, [[0.4, 0.94, 0.1], [0.47, 1.08, 0.16], [0.46, 1.2, 0.22]], 0.045, 4); });
    const ao = new Nan().vai((t, _ny, k) => (t > 0.86 ? VANG : k % 2 ? VAI : LUC2), 6, 5, (u, v) => { const x = (u - 0.5) * 2, w = 0.42 + v * 0.26; return [x * w, 0.04 - v * (1.92 + (v > 0.9 ? Math.sin(u * 23) * 0.12 : 0)), 0.2 + v * 0.26 - x * x * 0.16 + Math.sin(u * 18.8) * 0.055 * (0.3 + v)]; }, 0.03);
    // Đầu rồng: mõm dài, hàm hé, gạc, bờm, râu
    const d = new Nan().khoi(bong(BAZAN, TIM, DONG), [[0, -0.16, 0.06, 0.17, 0.16], [0, 0.04, 0.03, 0.14, 0.15], [0, 0.2, 0, 0.15, 0.16]], { n: 7 }).khoi(bong(DEN, BAZAN, TIM), [[0, 0.22, 0.14, 0.13, 0.13], [0, 0.26, -0.04, 0.19, 0.17], [0, 0.23, -0.22, 0.165, 0.13], [0, 0.18, -0.42, 0.11, 0.08], [0, 0.185, -0.56, 0.1, 0.07], [0, 0.16, -0.64, 0.04, 0.035]], { n: 8 }).khoi(TIM, [[0, 0.1, -0.02, 0.13, 0.07], [0, 0.03, -0.26, 0.1, 0.05], [0, 0, -0.5, 0.05, 0.03]], { n: 6 });
    d.doi((q) => {
      q.vay(DONG, SANG, [0.04, 0.35, -0.27], [0.15, 0.08, 0.24], [0.3, 1, -0.4], 0.15, 0.045); q.hon(VANG, [0.06, 0.225, -0.6], [0.045, 0.04, 0.05]); q.vay(TIM, VANG, [0.13, 0.16, -0.12], [0.11, -0.03, 0.26], [1, 0.1, -0.3], 0.2, 0.04);
      q.gai(SUNG, [[0.09, 0.38, 0.02], [0.2, 0.5, 0.14], [0.22, 0.61, 0.2], [0.17, 0.72, 0.18]], 0.055, 5, 2).gai(SUNG, [[0.21, 0.53, 0.15], [0.33, 0.6, 0.12], [0.37, 0.7, 0.08]], 0.032, 4); q.gai(DA_XAM, [[0.16, 0.24, 0.06], [0.3, 0.24, 0.2], [0.36, 0.32, 0.32]], 0.06, 4).gai(DA_XAM, [[0.14, 0.12, 0.08], [0.27, 0.06, 0.2], [0.33, 0.08, 0.32]], 0.055, 4);
      q.ong(VANG, [[0.09, 0.17, -0.57], [0.22, 0.16, -0.7], [0.33, 0.02, -0.66], [0.36, -0.14, -0.72]], 0.018, 0.006, 4); for (let i = 0; i < 3; i++) q.gai(SUNG, [[0.085 - i * 0.012, 0.13, -0.36 - i * 0.09], [0.09 - i * 0.014, 0.05 - (i === 2 ? 0.03 : 0), -0.37 - i * 0.09]], 0.018, 4); q.gai(DA_XAM, [[0.05, 0.0, -0.3], [0.06, -0.14, -0.3], [0.04, -0.26, -0.24]], 0.035, 4);
    });
    for (let i = 0; i < 11; i++) { const g = ((i - 5) / 5) * 1.5, x = Math.sin(g), y = Math.cos(g), l = 0.9 + so(i, 5) * 0.4; d.khoi(i % 3 ? BOM : BOM2, [[x * 0.12, 0.24 + y * 0.12, 0.02, 0.05, 0.035], [x * 0.24, 0.27 + y * 0.18, 0.2 * l, 0.055, 0.03], [x * 0.34, 0.2 + y * 0.14, 0.4 * l, 0.035, 0.02], [x * 0.38, 0.06 + y * 0.1, 0.56 * l, 0]], { n: 5, meo: 0.03 }); }
    const ds = new Nan(true); ds.doi((q) => q.hon(LUA2, [0.152, 0.27, -0.2], [0.03, 0.028, 0.05], [0, 0.2, 0.3], 0, 0)); ds.hon(LUA, [0, 0.09, -0.24], [0.075, 0.035, 0.16], [0.15, 0, 0], 0, 0);
    // Tay phải gập, cầm kích dựng đứng; tay trái vuốt mở
    const canhTay = (tr: boolean) => new Nan().dat([0, 0, 0], [0, 0, 0], [tr ? 1 : -1, 1, 1], (a) => { a.khoi(BAZAN, [[0, 0.04, 0, 0.15], [0.09, -0.18, 0.02, 0.14], [0.14, -0.38, 0.04, 0.1]], { n: 6 }); if (tr) a.khoi(TIM, [[0.14, -0.34, 0.06, 0.11], [0.17, -0.48, -0.16, 0.12], [0.18, -0.58, -0.38, 0.075]], { n: 6 }).khoi((t) => (t > 0.4 && t < 0.6 ? SANG : DONG), [[0.155, -0.43, -0.07, 0.135], [0.17, -0.5, -0.19, 0.13], [0.18, -0.55, -0.31, 0.1]], { n: 7 }).hon(BAZAN, [0.18, -0.6, -0.44], [0.085, 0.09, 0.1]);
      else { a.khoi(TIM, [[0.14, -0.34, 0.04, 0.11], [0.19, -0.56, -0.06, 0.12], [0.18, -0.76, -0.16, 0.075]], { n: 6 }).khoi((t) => (t > 0.4 && t < 0.6 ? SANG : DONG), [[0.17, -0.46, -0.01, 0.135], [0.185, -0.58, -0.07, 0.13], [0.18, -0.7, -0.13, 0.1]], { n: 7 }).hon(BAZAN, [0.18, -0.83, -0.2], [0.085, 0.09, 0.09]); for (let i = 0; i < 4; i++) a.gai(SUNG, [[0.11 + i * 0.045, -0.87, -0.23], [0.1 + i * 0.05, -0.98, -0.29], [0.11 + i * 0.045, -1.05, -0.24]], 0.028, 4); }
      a.vay(DA_XAM, VANG, [0.1, 0.0, -0.05], [0.12, -0.3, 0], [1, 0.3, -0.4], 0.28, 0.045); });
    const k = new Nan().tru(0x3a2a22, 0.034, 0.032, 2.3, [0, -0.24, 0], [0, 0, 0], 6); for (const y of [-1.3, -0.3, 0.3, 0.66]) k.tien(y < -1 ? DONG : VANG, [[0.045, -0.05], [0.055, 0], [0.045, 0.05]], 6, [0, y, 0]);
    k.dat([0, 0.86, 0], [0, 0.55, 0], 1.08, (q) => {
      q.phien(DONG, SANG, [[0.05, -0.12], [0.3, -0.3], [0.44, -0.1], [0.46, 0.12], [0.34, 0.36], [0.29, 0.14], [0.2, 0.05], [0.05, 0.09]], 0.055, { vat: 0.16 }); q.phien(VANG, SANG, [[-0.05, -0.07], [-0.24, -0.02], [-0.3, 0.1], [-0.19, 0.07], [-0.05, 0.07]], 0.05, { vat: 0.2 });
      q.phien(0xc9b48a, 0xfff0c8, [[0, 0.56], [0.075, 0.28], [0.045, 0.06], [-0.045, 0.06], [-0.075, 0.28]], 0.06, { vat: 0.3 }); for (let i = 0; i < 4; i++) q.dat([0, 0, 0], [0, i * Math.PI / 2 + 0.785, 0], 1, (w) => w.gai(SANG, [[0.06, -0.14, 0], [0.15, -0.02, 0], [0.08, 0.13, 0]], 0.026, 4));
    });
    const ks = new Nan(true).hon((_t, ny) => (ny > 0.3 ? 0xb8ffe8 : THACH), [0, 0.86, 0], 0.125, [0, 0, 0], 1, 0);
    const dui = (g: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => q.khoi(BAZAN, [[0, 0.06, 0, 0.18], [0.02, -0.25, -0.01, 0.18], [0, -0.72, 0, 0.115]], { n: 7 }).vay(DA_XAM, VANG, [0.02, -0.24, -0.13], [0, -0.34, 0.02], [0, 0, -1], 0.26, 0.05).vay(DONG, SANG, [0, -0.6, -0.1], [0, -0.2, -0.03], [0, 0, -1], 0.21, 0.06)).luoi(DA());
    const cang = (g: 1 | -1) => new Nan().dat([0, 0, 0], [0, 0, 0], [g, 1, 1], (q) => q.khoi((t) => (t > 0.78 ? BAZAN : TIM), [[0, 0.03, 0, 0.12], [0, -0.2, 0.04, 0.135], [0, -0.45, 0.02, 0.09], [0, -0.64, 0, 0.075]], { n: 7 }).vay(DONG, SANG, [0, -0.08, -0.09], [0, -0.42, 0.03], [0, 0, -1], 0.2, 0.05).khoi(VANG, [[0, -0.5, 0.01, 0.1], [0, -0.56, 0.005, 0.1]], { n: 7 }).dat([0, -0.72, 0], [CE.bu, 0, CE.ngh], 1, (z) => banVuot(z, BAZAN, SUNG, 0.14, 0.34, 0.14, 0.17, 3))).luoi(DA());
    const kich = khop([0.18, -0.6, -0.46], k.luoi(THEP()), ks.luoi(sang)), tay = khop([0.53, 0.72, 0], canhTay(true).luoi(DA()), kich), trai = canhTay(false).luoi(DA());
    const tayT = khop([-0.53, 0.72, 0], trai), aoN = khop([0, 0.86, 0], ao.luoi(DA())), dau = khop([0, 0.98, -0.04], d.luoi(DA()), ds.luoi(sang)), than = khop([0, 1.4, 0], m.luoi(DA()), aoN, dau, tay, tayT);
    const l0 = khop([0, 0, 0], dui(1)), g0 = khop([0, -0.72, 0], cang(1)), l1 = khop([0, 0, 0], dui(-1)), g1 = khop([0, -0.72, 0], cang(-1)); l0.add(g0); l1.add(g1);
    return { goc: [than, l0, l1], nodes: { than, ao: aoN, dau, tay, tayT, kich, l0, g0, l1, g1 } };
  },
  dong(n, e) {
    const c = Math.sin(e.g * Math.PI * 2), T = n.than, danh = Math.max(0, e.a), keo = Math.max(0, -e.a);
    T.position.set(c * 0.03 * e.r, 1.4 - e.r * 0.04 + Math.cos(e.g * Math.PI * 4) * 0.025 * e.r + e.b * 0.008 - e.h * 0.16 - danh * 0.08, -e.h * 0.12 - danh * 0.16); T.rotation.set(-e.r * 0.08 + e.w * 0.1 - e.h * 0.3 - danh * 0.22 + keo * 0.08 - e.s * 0.15, c * 0.09 * e.r - e.w * 0.2 + keo * -0.35 + danh * 0.4 + e.h * 0.15, e.lao * 0.08);
    n.dau.rotation.set(e.b * 0.03 + e.w * 0.18 - e.s * 0.4 + e.h * 0.2 - e.d * 0.2, -T.rotation.y * 0.7 + Math.sin(e.t * 0.5) * 0.12 * e.o, e.lao * 0.15);
    n.ao.rotation.set(-0.04 - e.r * 0.28 - e.h * 0.3 - danh * 0.25 - Math.sin(e.t * 2.3) * 0.035 * e.o + e.d * 0.08, 0, c * 0.05 * e.r);
    const gio = c * 0.1 * e.r + e.w * 0.5 + e.h * 0.35 + keo * 0.9 + danh * 0.55; n.tay.rotation.set(gio, 0, 0.04 + e.w * 0.1);
    n.kich.rotation.set(-gio - T.rotation.x - e.w * 0.3 - e.h * 0.75 + keo * 0.45 - danh * 1.25 + e.rung * 0.02, danh * 0.6, -T.rotation.z - 0.04 - e.d * 0.05); n.kich.position.y = -0.6 + 0.04 * e.r;
    n.tayT.rotation.set(-c * 0.35 * e.r + e.w * 1.35 + e.h * 0.9 - danh * 0.4, 0, -0.08 - e.w * 0.25);
    dungChan(n.l0, n.g0, CE, T, e, e.g, 0.56, 0.22, e.w * 0.14 + danh * 0.12, e.d * 0.12); dungChan(n.l1, n.g1, CET, T, e, e.g + 0.5, 0.56, 0.22, -e.w * 0.12 - e.h * 0.28 - danh * 0.26, e.d * 0.04);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { hac_long_dia_tam_n1: thachSung, hac_long_dia_tam_n2: caChep, hac_long_dia_tam_v1: linhNeo, hac_long_dia_tam_v2: quyTinh, hac_long_dia_tam_e: longVe };
