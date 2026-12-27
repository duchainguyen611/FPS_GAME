import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { checker, cloth, COAL, flame, GILDED, hot, NOBLE, rnd, skirt, species, sun, turn, vein } from './khungB';

/** Đàn của Ngọ: màu lấy đúng của boss (da than nâu, giáp đồng viền vàng, sọc vàng đen, mặt trời vàng, vải đỏ, lửa). */
const HIDE = 0x46322e, DARK = 0x2e2325, IRON = 0x53535a, WORN = 0x938575, BRONZE = 0x7a4a26, GOLD = 0xd09a4a, CLOTH = 0x7c1d1a, CLOTH2 = 0x541714, BLACK = 0x141318, BONE = 0xd8c9a4, OCHRE = 0xe79715, STRAW = 0x8a6a3c;
const HOT = 0xff7414, F1 = hot(0xffb63a, 1.8), F2 = hot(0xff6a14, 1.5), F3 = hot(0xd8290c, 1.1), FIRE: [number, number, number] = [F1, F2, F3];
/** Lửa trên lưới sáng riêng: trắng ở gốc, cam đỏ ở ngọn (nhân với màu phát sáng). */
const LIT: [number, number, number] = [0xffffff, 0xffb070, 0xff5040];

/** Thỏ Tàn Lửa: hai tai là hai ngọn lửa, đuôi than hồng; gốc tai là vùng ngắt. */
const tho = species({
  hex: HOT, idle: 1.35, reach: 0.8,
  bones: { body: ['', 0, 0.4, 0.1], head: ['body', 0, 0.53, -0.22], 'ear*': ['head', 0.065, 0.66, -0.2], tail: ['body', 0, 0.44, 0.4], 'f1*': ['body', 0.1, 0.36, -0.13], 'f2*': ['f1*', 0.13, 0.22, -0.08], 'f3*': ['f2*', 0.12, 0.07, -0.16], 'h1*': ['body', 0.14, 0.42, 0.22], 'h2*': ['h1*', 0.2, 0.24, 0.02], 'h3*': ['h2*', 0.18, 0.12, 0.3] },
  legs: [['f1', 'f2', 'f3', 0, 0.1], ['h1', 'h2', 'h3', 0.5, 0.56]], gait: { stride: 1.9, duty: 0.32, lift: 0.16, bob: 0.1, sway: 0, lean: 0.05, toe: 0.4 },
  carve(s, g) {
    s.on('body').sweep(HIDE, [[0, 0.4, 0.42, 0.08], [0, 0.43, 0.3, 0.185, 0.19], [0, 0.44, 0.1, 0.18, 0.17], [0, 0.43, -0.1, 0.145, 0.15], [0, 0.48, -0.24, 0.1, 0.11]], { n: 10, steps: 2, flute: 0.05 });
    for (let i = 0; i < 5; i++) { const z = -0.2 + i * 0.125, y = [0.57, 0.585, 0.61, 0.62, 0.58][i]; s.slab([0, y, z], [0, 0.035 - i * 0.022, 0.18], [0, 1, -0.3], 0.18 + (i === 2 || i === 3 ? 0.04 : 0), 0.03, i + 3); if (i) s.both((k) => s.slab([0.115, y - 0.05, z + 0.03], [0.03, -0.035, 0.17], [0.85, 0.7, -0.1], 0.17, 0.026, i * 3 + 20 + k)); }
    s.both(() => { vein(s, [[0.13, 0.4, -0.12], [0.175, 0.46, 0.02], [0.185, 0.38, 0.12], [0.18, 0.46, 0.26]], 0.012, F2); });
    checker(s, 0.125, 0.06, 0.016, [0, 0.45, -0.17], [-1.25, 0, 0], 10, [1, 1, 1.08]); s.leaf(BRONZE, [0, 0.45, -0.25], [0, -0.16, 0.06], [0, -0.1, -1], 0.17, 0.05, GOLD, 0.4); sun(s, 0.055, [0, 0.385, -0.285], [0.25, 0, 0], 6);
    s.on('tail').lump(0x2a2022, [0, 0.45, 0.43], [0.085, 0.085, 0.08], [0, 0, 0], 0.2, 0); flame(s, [0, 0.47, 0.44], [0, 0.17, 0.2], 0.06, FIRE, 2); flame(s, [0.03, 0.43, 0.46], [0.07, 0.05, 0.2], 0.045, FIRE, 5); flame(s, [-0.03, 0.44, 0.46], [-0.08, 0.1, 0.16], 0.045, FIRE, 7);
    // Đầu: sọ tròn, má bạnh, hàm gặm đá, hai răng cửa
    s.on('head').sweep(HIDE, [[0, 0.53, -0.18, 0.105, 0.11], [0, 0.55, -0.29, 0.125, 0.12], [0, 0.52, -0.39, 0.09, 0.085], [0, 0.49, -0.46, 0.05, 0.05]], { n: 9, steps: 2 }); s.slab([0, 0.6, -0.4], [0, 0.08, 0.14], [0, 1, -0.7], 0.13, 0.024, 9);
    s.gem(0x2b1a18, 0.026, 0.02, 0.02, [0, 0.505, -0.468]); s.box(BONE, 0.05, 0.055, 0.016, [0, 0.445, -0.452], [0.15, 0, 0]);
    s.both(() => {
      s.gem(BLACK, 0.045, 0.038, 0.016, [0.088, 0.572, -0.375], [0.1, -0.75, 0.3]); g.on('head').gem(0xffffff, 0.03, 0.022, 0.016, [0.095, 0.57, -0.385], [0.1, -0.75, 0.3]); s.leaf(DARK, [0.02, 0.6, -0.415], [0.11, 0.06, 0.07], [0.3, 0.8, -0.8], 0.05, 0.03);
      for (let i = 0; i < 2; i++) s.leaf(0x54403a, [0.1, 0.5 - i * 0.045, -0.32], [0.07, -0.03, 0.11], [1, 0.2, -0.2], 0.09, 0.03, HIDE, 0.1);
      // Tai: vành than ở lưng tai, gốc tai và lòng tai rực sáng, ngọn tan thành lửa
      s.on('ear').sweep(DARK, [[0.065, 0.64, -0.18, 0.045, 0.03], [0.1, 0.78, -0.13, 0.06, 0.025], [0.13, 0.92, -0.05, 0.025, 0.012]], { n: 5, steps: 1, flat: true, even: true });
      g.on('ear').sweep((t) => (t < 0.42 ? 0xffffff : t < 0.8 ? 0xffa860 : 0xff4a30), [[0.06, 0.63, -0.21, 0.05, 0.045], [0.085, 0.72, -0.2, 0.062, 0.045], [0.12, 0.86, -0.12, 0.05, 0.03], [0.15, 0.99, 0.0, 0.028, 0.018], [0.15, 1.08, 0.12, 0.004]], { n: 5, steps: 1, even: true }); flame(g, [0.12, 0.82, -0.13], [0.1, 0.13, 0.05], 0.028, LIT, 4);
      s.limb(HIDE, 'f1', 'f2', 'f3', [[0.05, 0.075], 0.05, 0.035, 0.03, 0.028], { n: 5, steps: 1 }); s.on('f3').sweep((t) => (t > 0.5 ? F2 : DARK), [[0.12, 0.05, -0.14, 0.035, 0.035], [0.12, 0.02, -0.24, 0.034, 0.02]], { n: 5, steps: 1, flat: true, even: true });
      s.limb(HIDE, 'h1', 'h2', 'h3', [[0.09, 0.14], [0.1, 0.135], 0.07, 0.04, 0.034], { n: 6, steps: 1 }); s.on('h3').sweep((t) => (t > 0.8 ? F2 : DARK), [[0.18, 0.1, 0.32, 0.035], [0.18, 0.04, 0.2, 0.038, 0.035], [0.185, 0.02, 0.02, 0.042, 0.02]], { n: 5, steps: 1, flat: true, even: true });
      s.on('h1').slab([0.225, 0.42, 0.08], [0.02, -0.12, 0.13], [1, 0.2, 0], 0.17, 0.026, 41);
    });
  },
  light: (b) => 1.35 + b.W * (0.9 + 1.5 * Math.max(0, Math.sin(b.W * Math.PI * 5.5))) + b.X * 1.8 + b.H * 0.5,
  pose(n, b, F) {
    const hop = Math.max(0, -Math.cos(b.ph * 2)) * b.move, w = b.W, x = b.X, nib = Math.sin(b.t * 9) * 0.03 * (1 - b.move);
    n.body.position.y += hop * 0.05 - 0.08 * w + 0.34 * x; n.body.position.z += 0.05 * w - 0.12 * x - 0.1 * b.H + 0.05 * b.B; turn(n.body, Math.sin(b.ph - 0.6) * 0.2 * b.move + 0.08 * w + 0.32 * x * (1 - x * 0.3) - 0.25 * b.H + 0.2 * b.B);
    n.head.rotation.x = -n.body.rotation.x * 0.7 + nib - 0.12 * w + 0.3 * b.H - 0.2 * b.B; n.head.rotation.y = Math.sin(b.t * 1.3 + b.seed * 20) * 0.35 * (1 - b.move) * (1 - w);
    // Tai dựng và loé ba nhịp khi lấy đà, dạt về sau khi chạy, nhảy
    for (const k of [1, -1] as const) { const e = k > 0 ? n.earR : n.earL, fl = Math.sin(b.t * 7 + k + b.seed * 9) * 0.07; e.rotation.set(-0.12 - 0.6 * b.run * (0.8 + 0.2 * Math.sin(b.ph * 2)) + 0.32 * w - 0.75 * x + fl, 0, -k * (0.12 + 0.1 * Math.sin(b.t * 1.7 + k) - 0.12 * w)); }
    n.tail.rotation.set(Math.sin(b.t * 8) * 0.12, Math.sin(b.t * 6.3) * 0.2, 0);
    for (let i = 0; i < 4; i++) { F[i].air = x * 0.95; F[i].z += (i < 2 ? -0.12 : 0.16) * x; F[i].y += (i < 2 ? 0.05 : -0.02) * x; }
  },
});

/** Móng Độc Nhãn: móng ngựa sắt nung treo ngược, giữa lòng là con mắt; mắt là vùng ngắt. */
const mongMat = species({
  hex: 0xff8a1e, idle: 1.4, reach: 0.8, fly: true, fall: 1,
  bones: { body: ['', 0, 0.56, 0], eye: ['body', 0, 0.56, 0], lidT: ['body', 0, 0.56, 0], lidB: ['body', 0, 0.56, 0], 'c1*': ['body', 0.27, 0.22, 0], 'c2*': ['c1*', 0.28, 0.08, 0], bell: ['body', 0, 0.12, 0] },
  carve(s, g) {
    // Móng chữ U tiết diện chữ nhật, gót gập, lỗ đinh
    const U: [number, number][] = [[-0.26, 1.0], [-0.36, 0.84], [-0.4, 0.62], [-0.36, 0.4], [-0.22, 0.22], [0, 0.15], [0.22, 0.22], [0.36, 0.4], [0.4, 0.62], [0.36, 0.84], [0.26, 1.0]];
    s.on('body').sweep((t) => (t < 0.06 || t > 0.94 ? IRON : 0x41424b), U.map(([x, y]) => [x, y, 0, 0.085, 0.075]), { n: 4, steps: 1, flat: true, side: [0, 0, 1], even: true, twist: 0 });
    s.sweep(F2, U.slice(1, -1).map(([x, y]) => [x * 0.94, 0.56 + (y - 0.56) * 0.94, -0.058, 0.02, 0.016]), { n: 4, steps: 1, side: [0, 0, 1], even: true });
    s.both(() => { s.box(BRONZE, 0.15, 0.09, 0.17, [0.255, 0.98, 0], [0, 0, 0.5], GOLD); s.box(OCHRE, 0.155, 0.03, 0.175, [0.285, 0.93, 0], [0, 0, 0.5]); for (const [x, y, a] of [[0.36, 0.84, 0.3], [0.4, 0.62, 0], [0.36, 0.4, -0.5]] as const) s.at([x, y, 0], [0, 0, a], () => { s.bolt(WORN, 0.03, 0.025, [0.035, 0, -0.06], [0, Math.PI, 0]); s.bolt(WORN, 0.03, 0.025, [0.035, 0, 0.06]); }); s.sweep(WORN, [[0.43, 0.72, 0, 0.045], [0.53, 0.78, 0, 0.03], [0.58, 0.88, 0, 0.004]], { n: 5, steps: 1, flat: true, even: true }); s.sweep(WORN, [[0.38, 0.38, 0, 0.045], [0.48, 0.33, 0, 0.03], [0.56, 0.36, 0, 0.004]], { n: 5, steps: 1, flat: true, even: true }); });
    // Hốc mắt sắt giằng vào móng bằng bốn càng
    s.hoop(IRON, 0.2, 0.11, 0.05, [0, 0.56, 0.01], [Math.PI / 2, 0, 0], 12); s.both(() => { s.sweep(DARK, [[0.2, 0.62, 0, 0.035], [0.3, 0.68, 0, 0.03], [0.38, 0.68, 0, 0.045]], { n: 5, steps: 1, flat: true, even: true }); s.sweep(DARK, [[0.14, 0.42, 0, 0.035], [0.18, 0.34, 0, 0.03], [0.22, 0.26, 0, 0.045]], { n: 5, steps: 1, flat: true, even: true }); });
    s.lathe([[0.19, 0], [0.12, 0.09], [0, 0.12]], 10, [DARK, BLACK], [0, 0.56, 0.05], [Math.PI / 2, 0, 0]);
    // Lửa bốc giữa hai gót
    for (let i = 0; i < 5; i++) flame(s, [-0.17 + i * 0.085, 0.76 - Math.abs(i - 2) * 0.02, 0.02], [(i - 2) * 0.03, 0.2 + (2 - Math.abs(i - 2)) * 0.07, 0.03], 0.055, FIRE, i + 11);
    // Nhãn cầu, đồng tử khe, mí sắt
    g.on('eye').lathe([[0.1, 0.15], [0.145, 0.115], [0.185, 0.05], [0.18, -0.02]], 12, [0xffffff, 0xff9030, 0xd8401c], [0, 0.56, 0], [-Math.PI / 2, 0, 0], false); g.lathe([[0.1, 0.15], [0, 0.165]], 12, 0xfff0c0, [0, 0.56, 0], [-Math.PI / 2, 0, 0], false);
    s.on('eye').gem(BLACK, 0.028, 0.115, 0.02, [0, 0.56, -0.163], [0, 0, 0], 6);
    const lid = (sg: number) => s.lathe([[0.0, 0.215], [0.12, 0.18], [0.19, 0.095], [0.212, 0.0]], 9, [BRONZE, 0x5c3a22, BRONZE], [0, 0.56, 0.01], [0, 0, 0], true, [1, sg, 1]); s.on('lidT'); lid(1); s.sweep(DARK, [[-0.2, 0.57, -0.07, 0.02], [0, 0.6, -0.22, 0.035], [0.2, 0.57, -0.07, 0.02]], { n: 5, steps: 2, flat: true, even: true }); s.on('lidB'); lid(-1);
    // Xích treo khoen và chuông
    s.both(() => { s.on('c1').chain(IRON, [[0.27, 0.22, 0], [0.28, 0.08, 0]], 0.034, 3); s.on('c2').hoop(BRONZE, 0.045, 0.03, 0.02, [0.28, 0.02, 0], [Math.PI / 2, 0, 0], 8); });
    s.on('bell').rod(IRON, 0.018, 0.09, [0, 0.09, 0]); s.lathe([[0.075, -0.09], [0.06, -0.03], [0.045, 0.02], [0, 0.05]], 8, [GOLD, BRONZE, BRONZE], [0, 0.03, 0]); s.lathe([[0, 0], [0.075, 0]], 8, BLACK, [0, -0.055, 0], [Math.PI, 0, 0]);
  },
  pose(n, b) {
    const w = b.W, x = b.X, f = b.t * 1.9 + b.seed * 9; n.body.position.y += Math.sin(f) * 0.05 + 0.06 * w - 0.05 * x; n.body.position.z += -0.12 * b.H + 0.08 * b.B; n.body.rotation.set(-0.22 * b.run - 0.12 * b.move + 0.14 * w - 0.25 * x - 0.7 * b.H + 0.35 * b.B, Math.sin(f * 0.5) * 0.12 * (1 - w), Math.sin(f * 0.7) * 0.08 + b.shake * 0.08 + (b.B - b.H) * 0.3);
    // Mí khép lại còn một khe khi lấy đà, mở trừng khi nổ
    const blink = Math.max(0, Math.sin(b.t * 0.9 + b.seed * 30) - 0.985) * 60, shut = Math.min(1, 0.62 * w + blink) - 0.45 * x; n.lidT.rotation.x = 0.78 - 0.72 * shut - 0.05 * b.br; n.lidB.rotation.x = -0.95 + 0.8 * shut; const e = 1 - 0.1 * w + 0.12 * x; n.eye.scale.set(e, e, 1 + 0.2 * x); n.eye.rotation.y = Math.sin(b.t * 1.7 + b.seed * 5) * 0.25 * (1 - w) * (1 - x); n.eye.rotation.x = Math.sin(b.t * 1.1) * 0.1 * (1 - w);
    for (const k of [1, -1] as const) { const c = k > 0 ? n.c1R : n.c1L, d = k > 0 ? n.c2R : n.c2L, s = Math.sin(f * 1.3 + k) * 0.2; c.rotation.set(0.5 * b.move + s * 0.6 - n.body.rotation.x, 0, s * 0.6 - n.body.rotation.z); d.rotation.set(0.25 * b.move + s, 0, s * 0.5); }
    n.bell.rotation.set(0.45 * b.move + Math.sin(f * 1.6) * 0.18 - n.body.rotation.x + b.shake * 0.3, 0, Math.sin(f * 1.1) * 0.15 - n.body.rotation.z);
  },
});

const R = 0.66;
/** Xa Luân: quỷ chiến xa nửa thân cắm trên một bánh gai lửa; trục bánh hai bên là vùng ngắt. */
const xaLuan = species({
  hex: HOT, idle: 1.35, reach: 1.1, fall: 1,
  bones: { body: ['', 0, 0.74, 0], wheel: ['body', 0, 0.74, 0], torso: ['body', 0, 1.42, 0.14], head: ['torso', 0, 1.82, -0.08], 'a1*': ['torso', 0.27, 1.72, 0.06], 'a2*': ['a1*', 0.47, 1.52, 0.04], 'a3*': ['a2*', 0.4, 1.42, -0.28], flag: ['torso', 0.2, 2.0, 0.34], flag2: ['flag', 0.2, 1.98, 0.66] },
  arms: [['a1', 'a2', 'a3']], gait: { stride: 2, duty: 0.5, lift: 0, bob: 0, sway: 0, lean: 0 },
  carve(s, g) {
    // Bánh: vành sắt hai gờ, sọc nứt lửa, gai, nan đồng
    s.on('wheel').at([0, 0.74, 0], [0, 0, -Math.PI / 2], () => {
      s.lathe([[R - 0.17, -0.12], [R - 0.05, -0.17], [R, -0.1], [R - 0.03, 0], [R, 0.1], [R - 0.05, 0.17], [R - 0.17, 0.12], [R - 0.17, -0.12]], 14, [GOLD, BRONZE, IRON, IRON, BRONZE, GOLD, F2]);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; s.at([0, 0, 0], [0, a, 0], () => { s.sweep(WORN, [[0, (i % 2 ? 1 : -1) * 0.06, R - 0.04, 0.05], [0, (i % 2 ? 1 : -1) * 0.06, R + 0.08, 0.004]], { n: 4, steps: 1, flat: true, even: true }); }); }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.at([0, 0, 0], [0, a, 0], () => { s.sweep(BRONZE, [[0, 0, 0.1, 0.05, 0.06], [0, 0, R - 0.14, 0.032, 0.05]], { n: 4, steps: 1, flat: true, even: true, open: true }); flame(s, [0, 0, R - 0.18], [0.17, 0, -0.17], 0.05, [F2, F1, F2], i); }); }
      s.lathe([[0.14, -0.15], [0.16, -0.1], [0.16, 0.1], [0.14, 0.15]], 10, [IRON, BRONZE, IRON]);
    });
    // Trục bánh sáng hai bên, càng xe ôm bánh
    s.both(() => {
      g.on('body').lathe([[0, 0.34], [0.07, 0.33], [0.115, 0.27], [0.115, 0.16]], 9, [0xffffff, 0xffe0b0, 0xffa060], [0, 0.74, 0], [0, 0, Math.PI / 2], true, [1, -1, 1]);
      s.on('body').hoop(IRON, 0.118, 0.07, 0.05, [0.235, 0.74, 0], [0, 0, Math.PI / 2], 9); s.sweep(0x43302b, [[0.235, 0.86, 0.0, 0.05, 0.075], [0.255, 1.14, 0.05, 0.045, 0.07], [0.22, 1.42, 0.12, 0.05, 0.08]], { n: 4, steps: 1, flat: true, even: true }); s.sweep(IRON, [[0.24, 0.78, 0.1, 0.035], [0.25, 1.05, 0.4, 0.03], [0.17, 1.36, 0.42, 0.035]], { n: 4, steps: 1, flat: true, even: true }); s.sweep(IRON, [[0.24, 0.8, -0.1, 0.035], [0.25, 1.05, -0.36, 0.03], [0.18, 1.42, -0.34, 0.035]], { n: 4, steps: 1, flat: true, even: true });
      s.bolt(WORN, 0.04, 0.03, [0.3, 1.14, 0.05], [0, Math.PI / 2, 0]);
    });
    // Chắn bùn bằng phiến than, mặt sọ ngựa sắt phía trước
    s.on('body'); for (let i = 0; i < 5; i++) { const a = -0.95 + i * 0.5; s.slab([0, 0.74 + Math.cos(a) * (R + 0.13), Math.sin(a) * (R + 0.13)], [0, -Math.sin(a) * 0.38, Math.cos(a) * 0.38], [0, Math.cos(a), Math.sin(a)], 0.44, 0.05, i + 4, NOBLE); }
    s.sweep(0x6d6157, [[0, 1.36, -0.62, 0.14, 0.13], [0, 1.24, -0.78, 0.145, 0.13], [0, 1.02, -0.88, 0.09, 0.09], [0, 0.86, -0.92, 0.075, 0.06]], { n: 7, steps: 1, flat: true, even: true }); s.both(() => { s.gem(BLACK, 0.045, 0.06, 0.02, [0.1, 1.22, -0.86], [-0.3, -0.7, 0.3]); s.gem(F1, 0.026, 0.032, 0.02, [0.106, 1.22, -0.872], [-0.3, -0.7, 0.3]); s.sweep(BONE, [[0.1, 1.38, -0.7, 0.045], [0.24, 1.5, -0.74, 0.035], [0.3, 1.66, -0.68, 0.004]], { n: 5, steps: 1, flat: true, even: true }); s.gem(BLACK, 0.02, 0.026, 0.01, [0.04, 0.9, -0.985], [0.1, -0.3, 0]); });
    // Thân quỷ: ngực trần nứt lửa, yên sắt
    s.on('torso').rod(IRON, 0.25, 0.12, [0, 1.38, 0.12], [0, 0, 0], 10, WORN, 0.24); checker(s, 0.25, 0.09, 0.02, [0, 1.39, 0.12], [0, 0, 0], 12); sun(s, 0.085, [0, 1.66, -0.125], [0.2, 0, 0], 8); s.sweep(HIDE, [[0, 1.38, 0.13, 0.17, 0.14], [0, 1.54, 0.12, 0.2, 0.155], [0, 1.7, 0.08, 0.255, 0.18], [0, 1.81, 0.02, 0.15, 0.13], [0, 1.86, -0.02, 0.09]], { n: 10, steps: 2, flute: 0.04, even: true });
    vein(s, [[0.02, 1.5, -0.035], [-0.05, 1.6, -0.06], [0.05, 1.68, -0.105], [0, 1.78, -0.12]], 0.016, F2); s.sweep(CLOTH, [[-0.25, 1.78, 0.02, 0.05, 0.02], [-0.02, 1.62, -0.115, 0.06, 0.02], [0.2, 1.46, -0.03, 0.05, 0.02]], { n: 4, steps: 1, flat: true, side: [0.5, 1, 0], even: true });
    skirt(s, [0, 1.42, 0.12], 0.22, 0.3, 6, [CLOTH, CLOTH2], 0.19, 1.2, 5.1, 0.45);
    for (let i = 0; i < 4; i++) s.slab([0, 1.8 - i * 0.12, 0.22 + i * 0.015], [0, -0.14, 0.1], [0, 0.4, 1], 0.27, 0.035, i + 30);
    // Đầu: mặt nạ sắt sừng cong, bờm lửa
    s.on('head').sweep(0x5b4640, [[0, 1.84, -0.0, 0.09, 0.11], [0, 1.9, -0.1, 0.115, 0.12], [0, 1.85, -0.21, 0.09, 0.09], [0, 1.79, -0.28, 0.055, 0.05]], { n: 7, steps: 1, flat: true, even: true }); s.leaf(IRON, [0, 1.98, -0.12], [0, -0.17, -0.18], [0, 0.6, -1], 0.13, 0.04, WORN, 0.3);
    for (let i = 0; i < 4; i++) flame(s, [0, 1.98 - i * 0.05, -0.05 + i * 0.045], [(i % 2 ? 0.05 : -0.05), 0.12 - i * 0.03, 0.2], 0.055, FIRE, i + 21);
    s.both(() => { s.gem(BLACK, 0.04, 0.024, 0.016, [0.07, 1.89, -0.2], [0, -0.6, 0.35]); g.on('head').gem(0xffffff, 0.028, 0.013, 0.014, [0.075, 1.888, -0.21], [0, -0.6, 0.35]); s.sweep((t) => (t > 0.5 ? BONE : IRON), [[0.08, 1.96, -0.08, 0.036], [0.2, 2.0, -0.12, 0.032], [0.27, 2.1, -0.16, 0.004]], { n: 5, steps: 1, flat: true, even: true }); s.leaf(BONE, [0.035, 1.81, -0.27], [0.01, -0.07, -0.01], [0, 0, -1], 0.03, 0.02);
      s.limb(HIDE, 'a1', 'a2', 'a3', [0.1, 0.085, 0.062, 0.06, 0.045], { n: 6, steps: 1 }); s.on('a1').slab([0.22, 1.8, 0.02], [0.2, -0.1, 0.02], [0.5, 1, -0.1], 0.22, 0.04, 55); s.on('a2').band(BRONZE, 0.056, 0.13, 0.014, [0.43, 1.465, -0.14], [1.25, 0, 0.22], 7); s.on('a3').lump(DARK, [0.4, 1.42, -0.3], [0.05, 0.05, 0.055], [0, 0, 0], 0.1, 0); s.on('body').sweep(IRON, [[0.17, 1.44, -0.34, 0.028], [0.3, 1.46, -0.36, 0.024], [0.48, 1.42, -0.27, 0.026]], { n: 5, steps: 1, flat: true, even: true }); });
    // Cờ đuôi nheo sau lưng
    s.on('torso').rod(BRONZE, 0.018, 0.75, [0.2, 1.76, 0.3], [0.06, 0, 0], 5); s.on('torso').sweep(GOLD, [[0.2, 2.1, 0.32, 0.035], [0.2, 2.24, 0.33, 0.004]], { n: 4, steps: 1, flat: true }); cloth(s, (t) => (t > 0.7 ? CLOTH2 : CLOTH), [[0.2, 1.99, 0.33], [0.22, 2.0, 0.5], [0.18, 1.96, 0.66], [0.22, 1.92, 0.84], [0.2, 1.9, 1.0]], (t) => 0.13 * (1 - t * 0.85), [0, 1, 0], ['flag', 0.35, 0.6, 'flag2']);
  },
  pose(n, b, _F, r) {
    const w = b.W, x = b.X, rock = Math.sin(b.t * 1.8 + b.seed * 6) * 0.05 * (1 - b.move), roll = (b.ph / (Math.PI * 2)) * (2 / (R + 0.08)); n.wheel.rotation.x = -(roll + rock * 1.4 + w * w * 2.2 + x * 5 + b.t * 0 + (w > 0 ? Math.sin(b.t * 40) * 0.04 * w : 0));
    n.body.position.z += -rock * 0.9 + 0.1 * w - 0.2 * x - 0.14 * b.H + 0.1 * b.B; n.body.rotation.set(-0.12 * b.run - 0.06 * b.move + 0.14 * w - 0.22 * x - 0.16 * b.H + 0.12 * b.B, 0, Math.sin(b.t * 1.3 + b.seed * 9) * 0.035 + Math.sin(b.ph * 0.5) * 0.04 * b.move + b.shake * 0.02);
    n.torso.rotation.set(rock * 0.8 + 0.12 * w - 0.4 * x - 0.35 * b.H + 0.2 * b.B - 0.08 * b.run, (b.B - b.H) * 0.4, -n.body.rotation.z * 1.4); n.head.rotation.set(-n.torso.rotation.x * 0.7 + 0.03 * b.br - 0.1 * w, Math.sin(b.t * 0.8 + b.seed * 12) * 0.25 * (1 - b.move) * (1 - w), 0);
    n.flag.rotation.y = Math.sin(b.t * 3.1 + b.seed) * 0.3; n.flag.rotation.x = -0.1 * b.move; n.flag2.rotation.y = Math.sin(b.t * 3.1 - 1.1) * 0.45;
    r.point(n, 'body', [0.42, 1.44, -0.29], A); r.reach(n, 'a1L', -A.x + 2 * n.body.position.x, A.y, A.z, -0.7, -0.1, 0.6); A.y += 0.42 * b.B; A.z += 0.2 * b.B - 0.45 * b.H; A.y += 0.1 * b.H; r.reach(n, 'a1R', A.x, A.y, A.z, 0.7, -0.1, 0.6);
  },
});

/** Quản Mã: cai ngựa đeo mặt nạ sắt, áo choàng rơm, tay phải cầm cuộn roi lửa; cuộn roi là vùng ngắt. */
const quanMa = species({
  hex: HOT, idle: 1.4, reach: 1.6,
  bones: { body: ['', 0, 1.02, 0.02], chest: ['body', 0, 1.32, 0.03], head: ['chest', 0, 1.86, -0.06], 'a1*': ['chest', 0.35, 1.68, 0], 'a2*': ['a1*', 0.52, 1.36, 0.06], 'a3*': ['a2*', 0.5, 1.08, -0.16], w1: ['a3R', 0.5, 0.98, -0.3], w2: ['w1', 0.52, 0.56, -0.4], w3: ['w2', 0.6, 0.18, -0.52], w4: ['w3', 0.84, 0.05, -0.62], w5: ['w4', 1.04, 0.05, -0.4], 'l1*': ['body', 0.17, 0.96, 0.02], 'l2*': ['l1*', 0.23, 0.54, -0.04], 'l3*': ['l2*', 0.23, 0.13, 0.05] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.55, duty: 0.6, lift: 0.14, bob: 0.025, sway: 0.05, lean: 0.05, toe: 0.45 },
  carve(s, g) {
    s.on('chest').sweep(HIDE, [[0, 1.02, 0.03, 0.24, 0.2], [0, 1.2, 0.0, 0.29, 0.25], [0, 1.45, 0.0, 0.34, 0.25], [0, 1.66, 0.02, 0.33, 0.2], [0, 1.78, 0, 0.15, 0.14], [0, 1.86, -0.02, 0.1]], { n: 12, steps: 1, flute: 0.03, even: true, skin: ['body', 0.05, 0.3, 'chest'] });
    vein(s, [[-0.1, 1.62, -0.19], [-0.02, 1.5, -0.245], [-0.08, 1.38, -0.25], [0.03, 1.28, -0.255]], 0.018, F2);
    // Vạt áo đỏ hai bên ngực, đai to, móng ngựa đồng, tạp dề da vảy
    s.both(() => { s.sweep((t) => (t > 0.5 ? CLOTH2 : CLOTH), [[0.2, 1.75, -0.12, 0.09, 0.03], [0.22, 1.5, -0.235, 0.1, 0.03], [0.14, 1.2, -0.26, 0.09, 0.03]], { n: 4, steps: 1, flat: true, even: true }); s.sweep(CLOTH, [[0.24, 1.72, 0.14, 0.12, 0.03], [0.24, 1.4, 0.23, 0.14, 0.03], [0.14, 1.1, 0.22, 0.14, 0.03]], { n: 4, steps: 1, flat: true, even: true }); });
    s.on('body'); checker(s, 0.27, 0.13, 0.03, [0, 1.09, 0.01], [0, 0, 0], 14, [1.02, 1, 0.9]); sun(s, 0.11, [0, 1.09, -0.285], [0, 0, 0], 8);
    skirt(s, [0, 1.06, 0.01], 0.25, 0.62, 9, [CLOTH, CLOTH2, 0x74241a], 0.22, 0.55, 5.73, 0.32); s.leaf(0x43302a, [0, 1.06, -0.24], [0, -0.55, -0.06], [0, 0.1, -1], 0.3, 0.05, 0x54403a, 0.8); for (let i = 0; i < 4; i++) s.leaf(i % 2 ? BRONZE : 0x5a4a44, [0, 0.98 - i * 0.11, -0.275 - i * 0.012], [0, -0.13, -0.03], [0, 0.2, -1], 0.2, 0.025, GOLD, 0.5);
    s.sweep(BRONZE, [[-0.07, 0.96, -0.31, 0.024], [-0.075, 0.86, -0.33, 0.026], [0, 0.79, -0.34, 0.028], [0.075, 0.86, -0.33, 0.026], [0.07, 0.96, -0.31, 0.024]], { n: 4, steps: 1, flat: true, even: true, side: [0, 0, 1] });
    // Vai rơm xù và giáp than
    s.both((k) => { for (let i = 0; i < 6; i++) { const a = -0.5 + i * 0.5; s.on('chest').leaf(i % 2 ? STRAW : 0x7e5c30, [0.24 + Math.sin(a) * 0.05, 1.77, 0.02 - Math.cos(a) * 0.1], [0.2 + Math.sin(a) * 0.1, -0.2 - rnd(i, k) * 0.07, -Math.cos(a) * 0.14], [0.6, 0.9, -Math.cos(a) * 0.4], 0.14, 0.04, 0x5c4022, 0.1); } s.slab([0.18, 1.84, -0.0], [0.26, -0.07, 0], [0.35, 1, -0.15], 0.32, 0.05, 6 + k, GILDED); });
    // Đầu: mặt nạ ngựa bằng sắt, búi tóc lửa, dây cương
    s.on('head').sweep(0x4b2a22, [[0, 1.82, -0.02, 0.1, 0.11], [0, 1.95, -0.05, 0.13, 0.14], [0, 2.07, -0.03, 0.11, 0.12], [0, 2.13, 0, 0.04]], { n: 8, steps: 1, even: true });
    s.sweep((t) => (t > 0.75 ? IRON : 0x6f6a6c), [[0, 2.09, -0.12, 0.09, 0.05], [0, 1.99, -0.19, 0.115, 0.075], [0, 1.86, -0.26, 0.08, 0.075], [0, 1.74, -0.31, 0.066, 0.06], [0, 1.7, -0.32, 0.045, 0.04]], { n: 7, steps: 1, flat: true, even: true }); s.sweep(GOLD, [[0, 2.1, -0.16, 0.02], [0, 1.99, -0.268, 0.024], [0, 1.82, -0.345, 0.018]], { n: 4, steps: 1, flat: true, even: true }); s.band(BRONZE, 0.082, 0.035, 0.012, [0, 1.8, -0.285], [0.42, 0, 0], 8, [1, 1, 0.95]);
    s.both(() => { s.gem(BLACK, 0.045, 0.026, 0.016, [0.075, 1.985, -0.24], [0, -0.55, 0.3]); g.on('head').gem(0xffffff, 0.031, 0.014, 0.014, [0.078, 1.983, -0.252], [0, -0.55, 0.3]); s.gem(BLACK, 0.014, 0.02, 0.01, [0.036, 1.755, -0.372], [0.2, -0.3, 0]); s.leaf(IRON, [0.07, 2.08, -0.06], [0.06, 0.13, -0.01], [0.3, 0, -1], 0.07, 0.03, WORN, 0.1); });
    s.rod(GOLD, 0.05, 0.05, [0, 2.14, 0.02], [0.3, 0, 0], 6); for (let i = 0; i < 4; i++) flame(s, [0, 2.15, 0.03], [(i - 1.5) * 0.05, 0.12 - i * 0.02, 0.1 + i * 0.05], 0.05, FIRE, i + 3); s.leaf(0x26262c, [0, 1.72, -0.24], [0, -0.17, 0.0], [0, 0, -1], 0.13, 0.06, 0x3a3a42, 0.2);
    // Tay, bao cổ tay, quần phồng, giày quấn
    s.both(() => {
      s.limb(HIDE, 'a1', 'a2', 'a3', [0.13, 0.125, 0.09, 0.085, 0.06], { n: 7, steps: 1 }); s.on('a2').lathe([[0.075, -0.1], [0.1, -0.08], [0.112, 0.09], [0.085, 0.11]], 7, [BRONZE, 0x3a2520, BRONZE], [0.51, 1.2, -0.06], [0.66, 0, 0.05]); s.on('a3').sweep(DARK, [[0.5, 1.12, -0.13, 0.055], [0.5, 1.04, -0.19, 0.07, 0.065], [0.49, 0.98, -0.23, 0.045]], { n: 6, steps: 1, flat: true });
      s.limb((t) => (t < 0.7 ? 0x2f2224 : 0x4a352b), 'l1', 'l2', 'l3', [[0.15, 0.17], [0.165, 0.17], [0.15, 0.15], 0.1, 0.075], { n: 7, steps: 1 }); for (let i = 0; i < 3; i++) s.on('l2').band(i % 2 ? 0x5a4030 : 0x3a2a24, 0.09 - i * 0.004, 0.06, 0.014, [0.23, 0.38 - i * 0.085, 0.0 + i * 0.013], [-0.2, 0, 0], 7);
      s.on('l3').sweep(0x2a1f1d, [[0.23, 0.12, 0.12, 0.075, 0.09], [0.235, 0.08, 0.0, 0.085, 0.08], [0.24, 0.045, -0.17, 0.08, 0.045]], { n: 6, steps: 1, flat: true, even: true }); s.box(BRONZE, 0.17, 0.045, 0.1, [0.24, 0.07, -0.15], [0.2, 0, 0], GOLD); s.box(BLACK, 0.17, 0.04, 0.34, [0.235, 0.02, -0.03]);
    });
    // Cán roi, cuộn roi rực (vùng ngắt), thân roi thả xuống đất
    s.on('a3R').rod(0x3a2520, 0.032, 0.34, [0.5, 1.03, -0.2], [1.1, 0, 0], 6, GOLD); g.on('a3R').at([0.5, 1.0, -0.3], [0.25, 0.3, 0], () => { for (let i = 0; i < 2; i++) g.hoop(i ? 0xffc890 : 0xffffff, 0.125 - i * 0.012, 0.05, 0.05, [0, -0.09 - i * 0.02, i * 0.055 - 0.03], [Math.PI / 2 + i * 0.2, 0, 0.12 * i], 10, [1, 1, 1.25]); });
    s.on('w1').sweep((t) => (t < 0.5 ? F1 : t < 0.8 ? F2 : F3), [[0.5, 0.98, -0.3, 0.036], [0.5, 0.78, -0.37, 0.036], [0.52, 0.56, -0.4, 0.036], [0.54, 0.34, -0.44, 0.034], [0.6, 0.16, -0.52, 0.034], [0.72, 0.055, -0.6, 0.032], [0.86, 0.045, -0.62, 0.03], [1.0, 0.045, -0.52, 0.028], [1.04, 0.045, -0.36, 0.024], [0.96, 0.045, -0.24, 0.018], [0.84, 0.045, -0.22, 0.003]], { n: 5, steps: 1, even: true, skin: ['w1', 0.13, 0.27, 'w2', 0.33, 0.47, 'w3', 0.53, 0.67, 'w4', 0.72, 0.86, 'w5'] });
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move; n.body.rotation.y = st * 0.08 - 0.25 * w + 0.4 * x; n.chest.rotation.set(0.02 * b.br + 0.1 * w - 0.2 * x - 0.12 * b.H + 0.06 * b.B, -st * 0.14 - 0.5 * w + 0.75 * x - 0.4 * b.B + 0.5 * b.H, 0); n.head.rotation.set(-0.02 - n.chest.rotation.x * 0.7, -(n.chest.rotation.y + n.body.rotation.y) * 0.8 + Math.sin(b.t * 0.7 + b.seed * 9) * 0.18 * (1 - b.move) * (1 - w), 0);
    // Vung roi: tay phải đưa ra sau trên đầu, rồi quất ngang ra trước
    const up = Math.max(w, b.B), hit = Math.max(x, b.H); A.set(0.5 + 0.12 * up - 0.12 * hit + 0.01 * b.br, 1.08 + 0.72 * up + 0.32 * hit + st * 0.03, -0.16 + 0.3 * up - 0.42 * hit - st * 0.16); r.reach(n, 'a1R', A.x, A.y, A.z, 0.9, -0.3, 0.5 - hit * 0.3);
    r.reach(n, 'a1L', -0.5 - 0.02 * b.br - 0.1 * up, 1.06 + 0.1 * up, -0.14 + st * 0.18 - 0.2 * up + 0.1 * hit, -0.9, -0.2, 0.5);
    // Thân roi luôn rủ thẳng xuống dù tay xoay: triệt góc cẳng tay rồi uốn thêm từng đốt
    r.spin(n, 'a3R', Q0); n.w1.quaternion.copy(Q0.invert()); const wave = (i: number) => Math.sin(b.t * 9 - i * 1.1), idle = Math.sin(b.t * 1.5 + b.seed) * 0.04, drag = 0.35 * b.run + 0.18 * b.move;
    turn(n.w1, 0, 0, 0); E0.set(idle - drag + (-0.9 * up + 0.95 * hit), 0, 0.5 * up - 0.2 * hit); Q0.setFromEuler(E0); n.w1.quaternion.multiply(Q0); n.w2.rotation.set(-drag - 0.55 * up + 0.35 * hit + wave(1) * 0.22 * (up + hit), 0, 0.3 * up); n.w3.rotation.set(-0.45 * up + 0.25 * hit + wave(2) * 0.3 * (up + hit), 0, 0.2 * up); n.w4.rotation.set(-0.3 * up + wave(3) * 0.35 * (up + hit), idle * 2 + 0.6 * hit, 0); n.w5.rotation.set(wave(4) * 0.3 * (up + hit), idle * 3 + 0.8 * hit, 0);
    n.w1.position.y += 0.07 * Math.min(1, b.move + b.stun); F[0].z += 0.1 * w - 0.1 * x; F[1].z += -0.12 * w + 0.08 * x;
  },
});
const A = new THREE.Vector3(), Q0 = new THREE.Quaternion(), E0 = new THREE.Euler();

/** Kỵ Ảnh: kỵ sĩ không đầu, cổ phụt lửa, cưỡi chiến mã giáp than bờm lửa; hai móng trước rực là vùng ngắt. */
const kyAnh = species({
  hex: HOT, idle: 1.35, reach: 1.7,
  bones: { body: ['', 0, 1.36, 0.1], neck: ['body', 0, 1.62, -0.55], head: ['neck', 0, 2.12, -0.98], tail: ['body', 0, 1.62, 0.86], tail2: ['tail', 0, 1.2, 1.14], 'f1*': ['body', 0.21, 1.28, -0.5], 'f2*': ['f1*', 0.24, 0.8, -0.42], 'f3*': ['f2*', 0.23, 0.3, -0.54], 'h1*': ['body', 0.21, 1.34, 0.6], 'h2*': ['h1*', 0.27, 0.92, 0.42], 'h3*': ['h2*', 0.24, 0.48, 0.78], rider: ['body', 0, 1.78, 0.14], 'a1*': ['rider', 0.27, 2.42, 0.12], 'a2*': ['a1*', 0.42, 2.14, 0.16], 'a3*': ['a2*', 0.36, 1.95, -0.1], spear: ['rider', 0.44, 1.98, -0.12], cape: ['rider', 0, 2.46, 0.28], cape2: ['cape', 0, 1.95, 0.62], fire: ['rider', 0, 2.56, 0.1] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], arms: [['a1', 'a2', 'a3']], gait: { stride: 2.5, duty: 0.52, lift: 0.3, bob: 0.03, sway: 0.03, lean: 0.03, toe: 0.7 },
  carve(s, g) {
    // Chiến mã: thân than nâu, mạch lửa, giáp phiến
    s.on('body').sweep(DARK, [[0, 1.42, -0.72, 0.18, 0.22], [0, 1.38, -0.5, 0.29, 0.35], [0, 1.36, -0.1, 0.31, 0.34], [0, 1.4, 0.34, 0.28, 0.29], [0, 1.44, 0.68, 0.29, 0.3], [0, 1.5, 0.9, 0.14, 0.17]], { n: 12, steps: 2, flute: 0.05, even: true });
    s.sweep(DARK, [[0, 1.42, -0.46, 0.22, 0.3], [0, 1.72, -0.7, 0.155, 0.25], [0, 1.98, -0.88, 0.115, 0.19], [0, 2.14, -0.96, 0.1, 0.13]], { n: 9, steps: 1, even: true, skin: ['body', 0.05, 0.3, 'neck'] });
    for (let i = 0; i < 4; i++) s.on('neck').slab([0, 1.42 + i * 0.17, -0.86 - i * 0.075 - (i > 0 ? 0.02 : 0)], [0, 0.2, -0.05], [0, 0.35, -1], 0.36 - i * 0.05, 0.04, i + 12, i ? NOBLE : GILDED);
    s.on('body'); s.both((k) => {
      for (let i = 0; i < 3; i++) s.slab([0.29, 1.6 - i * 0.02, 0.28 + i * 0.2], [0.05, -0.28, 0.07], [1, 0.35, 0], 0.3, 0.045, i + 20 + k); s.slab([0.26, 1.62, -0.56], [0.06, -0.36, 0.06], [1, 0.25, -0.45], 0.4, 0.055, 31 + k); s.slab([0.3, 1.32, -0.44], [0.0, -0.27, 0.05], [1, 0, -0.3], 0.32, 0.045, 33 + k);
      vein(s, [[0.24, 1.2, -0.4], [0.31, 1.32, -0.14], [0.28, 1.2, 0.1], [0.29, 1.34, 0.34], [0.26, 1.22, 0.56]], 0.018, F2);
      // Yên phủ vải đỏ
      s.leaf(CLOTH, [0.2, 1.72, 0.12], [0.16, -0.5, 0.03], [1, 0.5, 0], 0.56, 0.05, CLOTH2, 0.8); s.leaf(GOLD, [0.335, 1.36, 0.12], [0.03, -0.16, 0.01], [1, 0.3, 0], 0.4, 0.04, BRONZE, 0.7); sun(s, 0.12, [0.315, 1.5, 0.12], [0, -Math.PI / 2, 0.3], 8);
    }); s.sweep(0x3a2520, [[0, 1.73, -0.22, 0.17, 0.06], [0, 1.72, 0.12, 0.2, 0.05], [0, 1.84, 0.4, 0.17, 0.06]], { n: 6, steps: 1, flat: true, even: true });
    for (let i = 0; i < 3; i++) s.slab([0, 1.74 - i * 0.05, 0.46 + i * 0.16], [0, -0.05, 0.22], [0, 1, 0.15], 0.34 - i * 0.05, 0.045, i + 44);
    // Bờm lửa, đuôi lửa
    s.on('neck'); for (let i = 0; i < 7; i++) flame(s, [(i % 2 ? 0.02 : -0.02), 2.22 - i * 0.1, -0.9 + i * 0.085], [(i % 2 ? 0.08 : -0.08), 0.2 - i * 0.012, 0.3], 0.085, FIRE, i + 31, 0.12);
    s.on('tail').sweep((t) => (t < 0.2 ? DARK : t < 0.6 ? F1 : t < 0.85 ? F2 : F3), [[0, 1.6, 0.82, 0.05], [0, 1.6, 1.0, 0.085, 0.07], [0.02, 1.35, 1.14, 0.12, 0.08], [-0.02, 1.02, 1.2, 0.12, 0.07], [0.03, 0.74, 1.3, 0.004]], { n: 5, steps: 1, flat: true, even: true, skin: ['tail', 0.4, 0.6, 'tail2'] }); s.on('tail2'); flame(s, [0.02, 1.2, 1.18], [0.12, -0.3, 0.2], 0.07, FIRE, 50); flame(s, [-0.02, 1.15, 1.18], [-0.13, -0.38, 0.12], 0.06, FIRE, 52);
    // Đầu ngựa: mặt nạ sắt, sừng nhỏ, dây cương đồng
    s.on('head').sweep(DARK, [[0, 2.14, -0.86, 0.1, 0.13], [0, 2.2, -1.0, 0.115, 0.14], [0, 2.08, -1.18, 0.085, 0.105], [0, 1.94, -1.34, 0.065, 0.075], [0, 1.87, -1.43, 0.055, 0.055]], { n: 8, steps: 1, even: true }); for (let i = 0; i < 3; i++) s.slab([0, 1.99 + i * 0.105, -1.38 + i * 0.13], [0, 0.12, 0.17], [0, 1, -0.95], 0.13 + i * 0.035, 0.03, i + 60, { ...COAL, face: [0x55565f, 0x656771] });
    s.sweep(F2, [[0, 1.86, -1.18, 0.05, 0.012], [0, 1.815, -1.36, 0.035, 0.01]], { n: 4, steps: 1, even: true }); s.band(BRONZE, 0.078, 0.035, 0.012, [0, 1.985, -1.29], [0.7, 0, 0], 8, [1, 1, 1.12]);
    s.both(() => { s.gem(BLACK, 0.045, 0.034, 0.018, [0.092, 2.15, -1.1], [0.2, -1.1, 0.35]); g.on('head').gem(0xffffff, 0.034, 0.02, 0.016, [0.1, 2.15, -1.108], [0.2, -1.1, 0.35]); s.leaf(DARK, [0.07, 2.28, -0.93], [0.05, 0.19, -0.03], [0.5, 0, -1], 0.09, 0.035, 0x4f322c, 0.1); s.sweep(WORN, [[0.03, 2.3, -1.03, 0.026], [0.06, 2.42, -1.12, 0.004]], { n: 4, steps: 1, flat: true }); s.gem(BLACK, 0.016, 0.02, 0.01, [0.045, 1.9, -1.455], [0, -0.5, 0]); s.sweep(0x3a2520, [[0.09, 1.98, -1.26, 0.014], [0.17, 1.86, -0.7, 0.014], [0.16, 1.92, -0.2, 0.014]], { n: 4, steps: 1, even: true, skin: ['head', 0.2, 0.5, 'neck', 0.7, 1, 'body'] }); });
    // Chân ngựa: bắp, ống giáp, cổ chân xù lửa; móng trước là vùng ngắt
    s.both(() => {
      s.limb(DARK, 'f1', 'f2', 'f3', [[0.14, 0.2], [0.115, 0.14], 0.08, 0.062, 0.056], { n: 7, flute: 0.05 }); s.limb(DARK, 'h1', 'h2', 'h3', [[0.16, 0.27], [0.145, 0.21], 0.095, 0.07, 0.062], { n: 7, flute: 0.05 }, 0.02);
      s.on('f2').slab([0.24, 0.79, -0.5], [0, -0.3, -0.04], [0.2, 0.1, -1], 0.18, 0.035, 71, GILDED); s.on('h2').slab([0.27, 0.95, 0.32], [0, -0.26, 0.12], [0.4, 0.1, -1], 0.2, 0.035, 72);
      s.on('f3').sweep(DARK, [[0.23, 0.31, -0.54, 0.056], [0.23, 0.16, -0.59, 0.052], [0.23, 0.13, -0.6, 0.06]], { n: 6, steps: 1, even: true, open: true }); g.on('f3').lathe([[0.135, 0], [0.12, 0.09], [0.075, 0.17], [0, 0.18]], 8, [0xffffff, 0xffd8a8, 0xffa860], [0.23, 0, -0.62], [0, 0, 0], true, [1, 1, 1.15]); g.lathe([[0, 0], [0.135, 0]], 8, 0xffa060, [0.23, 0.002, -0.62], [Math.PI, 0, 0], true, [1, 1, 1.15]); s.band(IRON, 0.06, 0.05, 0.022, [0.23, 0.2, -0.575], [0.3, 0, 0], 7); for (let i = 0; i < 3; i++) flame(g, [0.23 + (i - 1) * 0.05, 0.15, -0.54], [(i - 1) * 0.08, 0.17, 0.15], 0.04, LIT, i + 80);
      s.on('h3').sweep(DARK, [[0.24, 0.5, 0.78, 0.062], [0.24, 0.26, 0.72, 0.05], [0.24, 0.15, 0.68, 0.058]], { n: 6, steps: 1, even: true, open: true }); s.lathe([[0, 0], [0.13, 0], [0.115, 0.09], [0.07, 0.16], [0, 0.17]], 7, [BLACK, BLACK, IRON, 0x4a332c], [0.24, 0, 0.65], [0, 0, 0], true, [1, 1, 1.15]); s.band(IRON, 0.058, 0.05, 0.02, [0.24, 0.22, 0.705], [0.25, 0, 0], 7);
    });
    // Kỵ sĩ: giáp ngực than đồng, cổ cụt phụt lửa, chân kẹp yên
    s.on('rider').sweep(0x2c2427, [[0, 1.78, 0.14, 0.2, 0.16], [0, 1.98, 0.13, 0.17, 0.14], [0, 2.24, 0.1, 0.245, 0.17], [0, 2.42, 0.1, 0.22, 0.15], [0, 2.5, 0.1, 0.12, 0.11], [0, 2.56, 0.1, 0.115, 0.105]], { n: 10, steps: 1, even: true }); s.lathe([[0.1, 0], [0.145, 0.03], [0.15, 0.07], [0.11, 0.075], [0.08, 0.02], [0, 0.01]], 9, [IRON, BRONZE, GOLD, BLACK, F1], [0, 2.52, 0.1]);
    for (let i = 0; i < 3; i++) s.slab([0, 2.42 - i * 0.16, -0.045 - (i === 0 ? 0.0 : i === 1 ? 0.025 : -0.01)], [0, -0.2, 0.0], [0, 0.2, -1], 0.4 - i * 0.07, 0.045, i + 90, GILDED); sun(s, 0.1, [0, 2.29, -0.12], [0, 0, 0], 8, F1); s.band(BRONZE, 0.185, 0.07, 0.02, [0, 1.9, 0.135], [0, 0, 0], 10, [1, 1, 0.85]); skirt(s, [0, 1.88, 0.13], 0.17, 0.3, 8, [0x33292c, CLOTH2, 0x453437], 0.15, 0.6, 5.7, 0.55);
    s.on('fire'); for (let i = 0; i < 6; i++) { const a = i * 1.05; flame(s, [Math.sin(a) * 0.05, 2.54, 0.1 + Math.cos(a) * 0.05], [Math.sin(a) * 0.09, 0.34 + rnd(i, 3) * 0.17, 0.14 + Math.cos(a) * 0.06], 0.07, FIRE, i + 100, 0.14); }
    s.both((k) => {
      s.on('rider'); for (let i = 0; i < 2; i++) s.slab([0.17 + i * 0.05, 2.5 - i * 0.09, 0.1], [0.24, -0.09 - i * 0.05, 0], [0.4 + i * 0.3, 1, 0], 0.32, 0.05, 110 + i + k);
      s.limb(0x33292c, 'a1', 'a2', 'a3', [0.09, 0.08, 0.06, 0.06, 0.045], { n: 6, steps: 1 }); s.on('a2').band(BRONZE, 0.058, 0.13, 0.016, [0.39, 2.04, 0.03], [1.0, 0, 0.2], 7); s.on('a3').lump(IRON, [0.36, 1.94, -0.12], [0.05, 0.055, 0.06], [0, 0, 0], 0.1, 0);
      s.on('rider').sweep(0x33292c, [[0.13, 1.82, 0.1, 0.11], [0.32, 1.66, -0.12, 0.09], [0.36, 1.38, -0.02, 0.07], [0.35, 1.16, 0.02, 0.055]], { n: 6, steps: 1, even: true }); s.slab([0.38, 1.7, -0.19], [0.01, -0.32, 0.07], [0.6, 0.2, -1], 0.18, 0.04, 120); s.sweep(BLACK, [[0.35, 1.14, 0.07, 0.05], [0.36, 1.08, -0.03, 0.06, 0.05], [0.36, 1.07, -0.18, 0.04, 0.03]], { n: 5, steps: 1, flat: true, even: true });
    });
    // Áo choàng rách và thương cờ
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.13; cloth(s, (t) => (t > 0.6 ? CLOTH2 : CLOTH), [[x, 2.47, 0.24], [x * 1.4, 2.2, 0.42], [x * 1.8, 1.92, 0.62], [x * 2.1, 1.6 - rnd(i, 2) * 0.1, 0.86], [x * 2.3, 1.38 - rnd(i, 4) * 0.15, 1.02]], (t) => 0.085 + 0.03 * t - (t > 0.8 ? 0.09 : 0), [1, 0, 0], ['cape', 0.3, 0.6, 'cape2']); }
    s.on('spear').rod(0x43302a, 0.022, 1.9, [0.44, 1.98, -0.12], [0, 0, 0], 5); s.sweep(WORN, [[0.44, 2.86, -0.12, 0.012], [0.44, 2.94, -0.12, 0.055, 0.018], [0.44, 3.1, -0.12, 0.003]], { n: 4, steps: 1, flat: true, even: true }); s.rod(GOLD, 0.04, 0.05, [0.44, 2.84, -0.12], [0, 0, 0], 6); cloth(s, (t) => (t > 0.6 ? CLOTH2 : CLOTH), [[0.45, 2.7, -0.08], [0.47, 2.72, 0.14], [0.43, 2.66, 0.34], [0.47, 2.64, 0.56]], (t) => 0.11 * (1 - t * 0.9), [0, 1, 0]);
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, rear = 0.42 * x + 0.16 * b.B, paw = Math.max(0, Math.sin(b.t * 9)) * w; n.body.position.y += 0.2 * x + 0.05 * b.B - 0.06 * w; n.body.position.z += 0.1 * w - 0.12 * x - 0.22 * b.H; turn(n.body, rear - 0.05 * w - 0.12 * b.H, 0, b.shake * 0.01);
    n.neck.rotation.x = Math.sin(b.ph * 2 + 0.6) * 0.05 * b.move - 0.3 * w + 0.12 * x - 0.25 * b.H + 0.15 * b.B + 0.02 * b.br - 0.12 * b.run; n.head.rotation.x = -n.neck.rotation.x * 0.6 - 0.12 * w - 0.2 * x + 0.03 * Math.sin(b.t * 1.3); n.neck.rotation.y = Math.sin(b.t * 0.6 + b.seed * 9) * 0.16 * (1 - b.move) * (1 - w);
    n.tail.rotation.set(0.35 * b.run + 0.12 * b.move + 0.2 * x, Math.sin(b.t * 1.9 + b.seed * 6) * 0.2, 0); n.tail2.rotation.set(0.3 * b.run + Math.sin(b.t * 2.6) * 0.1, Math.sin(b.t * 1.9 - 0.9) * 0.3, 0);
    F[0].y += 0.22 * paw; F[0].z += -0.16 * paw + 0.1 * w * (1 - paw); for (let i = 0; i < 2; i++) { F[i].air = Math.max(x, b.B * 0.7); F[i].y += (i ? 0.16 : 0.3) * x + 0.16 * b.B; F[i].z += (i ? -0.02 : -0.16) * x; F[i].pitch += -0.7 * x; }
    n.rider.rotation.set(-rear * 0.75 - 0.05 * w + 0.12 * b.B - 0.2 * b.H + Math.sin(b.ph * 2) * 0.03 * b.move, (b.B - b.H) * 0.35, 0); n.rider.position.y += Math.abs(Math.sin(b.ph)) * 0.02 * b.move;
    n.fire.rotation.set(0.5 * b.run + 0.2 * b.move + Math.sin(b.t * 6) * 0.08, 0, Math.sin(b.t * 7.3) * 0.08); n.fire.scale.set(1, 1 + Math.sin(b.t * 11) * 0.08 + 0.12 * w, 1);
    n.cape.rotation.x = 0.1 - 0.35 * b.run - 0.18 * b.move + Math.sin(b.t * 2.1) * 0.04 + 0.35 * rear; n.cape2.rotation.x = 0.12 - 0.3 * b.run - 0.15 * b.move + Math.sin(b.t * 2.6 - 0.8) * 0.09;
    // Thương: chống bên hông; vung thì đâm chúc ra trước
    n.spear.rotation.set(-1.15 * b.H + 0.4 * b.B - 0.45 * x + 0.04 * Math.sin(b.ph * 2) * b.move, 0, -0.05); n.spear.position.y += 0.12 * b.B; n.spear.position.z += 0.12 * b.B - 0.3 * b.H; r.point(n, 'spear', [0.42, 1.96, -0.11], A); r.reach(n, 'a1R', A.x, A.y, A.z, 0.8, -0.2, 0.7);
    r.point(n, 'rider', [-0.2, 1.93, -0.2 + 0.04 * Math.sin(b.ph * 2) * b.move], A); r.reach(n, 'a1L', A.x, A.y, A.z, -0.8, -0.2, 0.7);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { ngo_n1: tho, ngo_n2: mongMat, ngo_v1: xaLuan, ngo_v2: quanMa, ngo_e: kyAnh };
