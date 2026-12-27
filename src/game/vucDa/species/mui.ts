import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, checker, cloth, GILDED, GILT, GOLD, hot, IRON, mix, NOBLE, rnd, skirt, span, species, sun, turn, vein, type Carve, type P3, type Tone } from './khungB';

/** Đàn của Mùi: lông xám tuyết, đá phiến chạm viền vàng, sừng và gai băng lam, đai sọc vàng đen của mỏ. */
const FUR = 0x8b96a2, FUR2 = 0x66717e, SNOW = 0xc9d4dd, PALE = 0xa7b3be, SLATE = 0x4c5560, DEEP = 0x262c35, LEATHER = 0x46362e, BRONZE = 0x7a4a26, ROBE = 0x2f3b55, ROBE2 = 0x222b40, RAG = 0x8f897e;
const GLOW = 0x4cc8ff, ICE = hot(0x2f7fb8, 0.6), ICE2 = hot(0x62b2e0, 0.5), RIME = 0xd6ebf5, LINE = hot(0x5cd0ff, 1.5);
const FROST: Tone = { face: [0x4f8cb4, 0x6ea6c8, 0x3f7aa4], edge: [0xdcf0fa, 0xa8d2e8], side: 0x264e6e };
const STONE: Tone = { face: [0x434b56, 0x535d69, 0x606b77], edge: [GOLD, 0x938575, GILT], side: 0x22272f };
/** Tinh thể băng: gốc lam, ngọn trắng. */
const shard = (s: Carve, at: P3, d: P3, r: number, n = 5) => s.sweep((t) => (t < 0.3 ? ICE : t < 0.8 ? ICE2 : RIME), [[...at, r * 0.8], [at[0] + d[0] * 0.45, at[1] + d[1] * 0.45, at[2] + d[2] * 0.45, r], [at[0] + d[0], at[1] + d[1], at[2] + d[2], 0.004]], { n, steps: 1, flat: true, even: true, open: true });
/** Cột băng nhỏ rủ xuống. */
const icicle = (s: Carve, at: P3, l: number, r = 0.022) => s.sweep(RIME, [[...at, r], [at[0], at[1] - l, at[2], 0.003]], { n: 4, steps: 1, flat: true, even: true, open: true });
const bell = (s: Carve, at: P3, k = 1) => { s.lathe([[0.062 * k, -0.09 * k], [0.05 * k, -0.02 * k], [0.03 * k, 0.03 * k], [0, 0.045 * k]], 7, [GILT, GOLD, GOLD], at); s.lathe([[0, 0], [0.06 * k, 0]], 7, BLACK, [at[0], at[1] - 0.075 * k, at[2]], [Math.PI, 0, 0]); };
const A = new THREE.Vector3(), TAU = Math.PI * 2;

/** Nhím Tuyết: lưng gai băng, cuộn tròn rồi đứng duỗi phô bụng sáng; bụng là vùng ngắt. */
const nhim = species({
  hex: GLOW, idle: 1.15, reach: 0.7,
  bones: { body: ['', 0, 0.38, 0.1], head: ['body', 0, 0.42, -0.24], q1: ['body', 0, 0.42, -0.04], q2: ['body', 0, 0.42, 0.24], 'f1*': ['body', 0.1, 0.42, -0.12], 'f2*': ['f1*', 0.21, 0.26, -0.04], 'f3*': ['f2*', 0.16, 0.055, -0.18], 'h1*': ['body', 0.11, 0.42, 0.24], 'h2*': ['h1*', 0.23, 0.26, 0.14], 'h3*': ['h2*', 0.17, 0.055, 0.28] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1, duty: 0.42, lift: 0.08, bob: 0.05, sway: 0.05, lean: 0.03, toe: 0.5 },
  carve(s, g) {
    s.on('body').sweep(FUR2, [[0, 0.36, 0.46, 0.06], [0, 0.39, 0.32, 0.2, 0.18], [0, 0.42, 0.1, 0.245, 0.215], [0, 0.41, -0.12, 0.2, 0.18], [0, 0.42, -0.27, 0.13, 0.13]], { n: 10, steps: 1, flute: 0.06, even: true });
    g.on('body').sweep((t) => (t < 0.2 || t > 0.85 ? 0x6fa8c8 : 0xffffff), [[0, 0.27, 0.34, 0.07, 0.03], [0, 0.215, 0.18, 0.15, 0.05], [0, 0.21, -0.04, 0.15, 0.05], [0, 0.27, -0.22, 0.08, 0.05]], { n: 8, steps: 1, flat: true, even: true });
    // Sáu hàng gai xếp lệch, gai giữa sống lưng cao nhất
    for (let i = 0; i < 6; i++) { const m = [5, 6, 7, 6, 5, 4][i], z = -0.18 + i * 0.115, R = [0.17, 0.215, 0.23, 0.22, 0.18, 0.11][i]; s.on(i < 3 ? 'q1' : 'q2'); for (let j = 0; j < m; j++) { const a = ((j + 0.5) / m - 0.5) * 2.7, l = (0.24 + 0.16 * Math.cos(a)) * (0.88 + 0.3 * rnd(i, j)), x = Math.sin(a), y = Math.cos(a); shard(s, [x * R, 0.4 + y * R * 0.92, z], [x * l, y * l * 0.95, 0.06 + i * 0.045 + 0.05 * rnd(j, i)], 0.05, 4); } }
    s.both((k) => { s.on('body'); for (let i = 0; i < 5; i++) s.leaf(i % 2 ? SNOW : PALE, [0.2 - Math.abs(i - 2) * 0.012, 0.37, -0.18 + i * 0.12], [0.05, -0.15 - 0.03 * rnd(i, k), 0.06], [1, 0.3, 0], 0.13, 0.04, i % 2 ? FUR : FUR2, 0.1); });
    // Đai cổ sọc của mỏ, đầu mõm nhọn, trán ốp đồng viền vàng
    s.on('head'); checker(s, 0.145, 0.055, 0.016, [0, 0.42, -0.235], [Math.PI / 2, 0, 0], 10);
    s.sweep((t) => (t > 0.8 ? FUR2 : PALE), [[0, 0.42, -0.2, 0.135, 0.13], [0, 0.43, -0.32, 0.13, 0.12], [0, 0.39, -0.43, 0.07, 0.065], [0, 0.395, -0.54, 0.03, 0.028]], { n: 8, steps: 1, even: true }); s.lump(BLACK, [0, 0.405, -0.55], [0.032, 0.026, 0.026], [0, 0, 0], 0.05, 0); s.slab([0, 0.465, -0.45], [0, 0.09, 0.14], [0, 1, -0.7], 0.13, 0.025, 4, GILDED);
    for (let i = 0; i < 3; i++) shard(s, [(i - 1) * 0.07, 0.53, -0.28], [(i - 1) * 0.08, 0.2, 0.08], 0.04, 4);
    s.both(() => { s.gem(BLACK, 0.038, 0.032, 0.018, [0.083, 0.455, -0.4], [0.15, -0.7, 0.25]); g.on('head').gem(0xffffff, 0.026, 0.02, 0.016, [0.09, 0.457, -0.411], [0.15, -0.7, 0.25]); s.leaf(FUR2, [0.1, 0.5, -0.27], [0.07, 0.09, 0], [0, 0.2, -1], 0.09, 0.03, FUR, 0.6); s.leaf(SNOW, [0.1, 0.4, -0.32], [0.06, -0.06, 0.13], [1, 0.1, -0.2], 0.12, 0.03, FUR, 0.1);
      s.limb(FUR2, 'f1', 'f2', 'f3', [0.07, 0.06, 0.045, 0.036, 0.034], { n: 5, steps: 1 }); s.on('f3').lump(DEEP, [0.16, 0.03, -0.2], [0.045, 0.032, 0.06], [0, 0, 0], 0.1, 0); s.limb(FUR2, 'h1', 'h2', 'h3', [0.09, 0.08, 0.05, 0.038, 0.036], { n: 5, steps: 1 }); s.on('h3').lump(DEEP, [0.17, 0.03, 0.25], [0.048, 0.032, 0.07], [0, 0, 0], 0.1, 0); });
  },
  light: (b) => 1.1 + 0.1 * b.br + 2.2 * span(b.W, 0.3, 0.8) + Math.abs(b.shake) * 0.5 + b.X * 1.4,
  pose(n, b, F) {
    const w = b.W, x = b.X, curl = span(w, 0, 0.3) * (1 - span(w, 0.32, 0.58)), up = span(w, 0.32, 0.6), sniff = Math.sin(b.t * 11) * 0.03 * (1 - b.move);
    n.body.position.y += -0.08 * curl + 0.1 * up + 0.2 * x + 0.06 * b.B; n.body.position.z += 0.02 * up + 0.12 * b.B - 0.26 * b.H; turn(n.body, 1.05 * up - 0.12 * curl + 0.1 * x + 0.3 * b.B - 0.3 * b.H, 0, b.shake * 0.05);
    n.head.rotation.set(-0.95 * curl - 0.75 * up + sniff + 0.25 * b.H - 0.2 * b.B - 0.1 * x, Math.sin(b.t * 1.4 + b.seed * 15) * 0.3 * (1 - b.move) * (1 - w), 0);
    // Gai dựng: rung lúc niệm, xoè bung lúc bắn
    const e = 1 + 0.1 * curl + 0.06 * up + 0.42 * x + 0.02 * b.br; n.q1.scale.set(e, e, e); n.q2.scale.set(e, e, e); n.q1.rotation.x = 0.3 * curl + 0.15 * b.run + b.shake * 0.06; n.q2.rotation.x = 0.12 * b.run - 0.3 * curl - b.shake * 0.06;
    for (let i = 0; i < 4; i++) { F[i].air = Math.max(x, i < 2 ? Math.max(up, b.B) : 0); if (i < 2) { F[i].z += -0.05 * up; F[i].y += 0.08 * up; F[i].x += (i ? -0.05 : 0.05) * up; } }
  },
});

/** Cú Bấc: cú tuyết sải cánh viền băng, đầu xoay một vòng khi lấy đà; đôi mày sáng là vùng ngắt. */
const cu = species({
  hex: GLOW, idle: 1.3, reach: 0.9, fly: true, fall: 1,
  bones: { body: ['', 0, 0.52, 0], head: ['body', 0, 0.76, -0.05], 'w1*': ['body', 0.15, 0.66, 0.02], 'w2*': ['w1*', 0.45, 0.78, 0.0], tail: ['body', 0, 0.32, 0.14], 'c*': ['body', 0.09, 0.32, -0.06] },
  carve(s, g) {
    s.on('body').sweep(FUR, [[0, 0.22, 0.14, 0.07, 0.06], [0, 0.36, 0.07, 0.17, 0.155], [0, 0.55, 0.0, 0.205, 0.18], [0, 0.72, -0.02, 0.15, 0.14]], { n: 10, steps: 1, even: true });
    for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) { const a = (j - 1.5 + (r % 2) * 0.3) * 0.5; s.leaf((r + j) % 2 ? SNOW : PALE, [Math.sin(a) * 0.18, 0.69 - r * 0.13, 0.0 - Math.cos(a) * (0.13 + (r === 1 ? 0.02 : 0))], [Math.sin(a) * 0.03, -0.17, -0.03 + r * 0.03], [Math.sin(a), 0.2, -Math.cos(a)], 0.14, 0.035, r === 2 ? FUR2 : FUR, 0.3); }
    // Yếm đồng viền vàng gắn sao, đai cổ sọc
    checker(s, 0.15, 0.05, 0.02, [0, 0.695, -0.02], [0.1, 0, 0], 10); s.leaf(BRONZE, [0, 0.67, -0.19], [0, -0.2, -0.02], [0, 0.05, -1], 0.2, 0.05, GOLD, 0.35); sun(s, 0.07, [0, 0.575, -0.245], [0, 0, 0], 6, LINE);
    // Đầu tròn, hai đĩa mặt, mỏ quặp, mày sáng vút thành tai
    s.on('head').sweep(PALE, [[0, 0.68, -0.03, 0.13, 0.12], [0, 0.8, -0.05, 0.195, 0.17], [0, 0.92, -0.03, 0.15, 0.135], [0, 0.985, -0.01, 0.05]], { n: 10, steps: 1, even: true });
    s.leaf(DEEP, [0, 0.815, -0.225], [0, -0.1, -0.035], [0, 0.35, -1], 0.06, 0.07, BLACK, 0.1);
    s.both(() => { s.gem(SNOW, 0.092, 0.092, 0.022, [0.083, 0.805, -0.196], [0.05, -0.42, 0], 9); s.gem(DEEP, 0.058, 0.058, 0.03, [0.083, 0.81, -0.205], [0.05, -0.42, 0], 8); g.on('head').gem(0xd8f4ff, 0.04, 0.04, 0.036, [0.083, 0.81, -0.21], [0.05, -0.42, 0], 7); s.gem(BLACK, 0.015, 0.02, 0.046, [0.084, 0.81, -0.211], [0.05, -0.42, 0], 5);
      s.leaf(BLACK, [0.005, 0.835, -0.225], [0.2, 0.17, 0.1], [0.25, 0.3, -1], 0.1, 0.045, BLACK, 0.1); g.leaf(0xffffff, [0.012, 0.845, -0.25], [0.21, 0.2, 0.1], [0.25, 0.3, -1], 0.07, 0.045, 0x9ad8ff, 0.1);
      // Cánh: xương cánh, lông bao, lông vũ ngọn băng
      s.on('w1').sweep(FUR, [[0.1, 0.63, 0.02, 0.085, 0.06], [0.28, 0.73, 0.02, 0.07, 0.05], [0.46, 0.79, 0, 0.05, 0.045]], { n: 6, steps: 1, even: true }); s.on('w2').sweep(PALE, [[0.42, 0.78, 0, 0.055, 0.045], [0.6, 0.8, -0.01, 0.04, 0.035], [0.74, 0.76, 0, 0.012]], { n: 6, steps: 1, even: true });
      for (let i = 0; i < 4; i++) { s.on('w1').leaf(i % 2 ? FUR : PALE, [0.17 + i * 0.085, 0.67 + i * 0.035, 0.045], [0.02 + i * 0.012, -0.29 - i * 0.02, 0.2], [0, 0.55, 1], 0.12, 0.025, 0x6da4c4, 0.45); s.leaf(SNOW, [0.17 + i * 0.085, 0.7 + i * 0.035, 0.0], [0.03, -0.15, 0.06], [0, 0.3, -1], 0.12, 0.03, FUR, 0.4); }
      for (let i = 0; i < 6; i++) { const a = -1.32 + i * 0.29, l = 0.34 + 0.05 * Math.sin(i * 0.7); s.on('w2').leaf(i % 2 ? FUR : PALE, [0.48 + i * 0.045, 0.78, 0.02], [Math.cos(a) * l * 0.95, Math.sin(a) * l, 0.17 - i * 0.02], [0.1, 0.5, 1], 0.1, 0.022, ICE2, 0.2); }
      // Chân lông, vuốt quặp
      s.on('c').sweep(SNOW, [[0.09, 0.36, -0.03, 0.07], [0.095, 0.24, -0.08, 0.05], [0.095, 0.17, -0.1, 0.03]], { n: 6, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.sweep(DEEP, [[0.095 + (i - 1) * 0.022, 0.18, -0.11, 0.02], [0.095 + (i - 1) * 0.05, 0.15, -0.17, 0.016], [0.095 + (i - 1) * 0.055, 0.09, -0.185, 0.002]], { n: 4, steps: 1, flat: true, even: true });
    });
    for (let i = 0; i < 5; i++) s.on('tail').leaf(i % 2 ? FUR : SNOW, [(i - 2) * 0.03, 0.33, 0.13], [(i - 2) * 0.09, -0.24 + Math.abs(i - 2) * 0.02, 0.24], [0, 0.6, 0.6], 0.11, 0.025, ICE2, 0.3);
  },
  pose(n, b) {
    const w = b.W, x = b.X, f = b.t * 7.5 + b.seed * 20, up = Math.sin(f), calm = (1 - w) * (1 - x), fold = span(b.dead, 0, 0.6);
    n.body.position.y += -Math.sin(f - 0.5) * 0.045 * calm + 0.1 * w - 0.06 * x; n.body.position.z += 0.08 * w - 0.1 * x + 0.1 * b.B - 0.2 * b.H;
    turn(n.body, -0.5 * b.run - 0.2 * b.move + 0.28 * w - 0.2 * x + 0.45 * b.B + 0.35 * b.H, 0, Math.sin(b.t * 1.1 + b.seed * 7) * 0.07 * calm + b.shake * 0.03);
    // Đầu xoay trọn vòng ở nửa đầu lấy đà rồi ghim về mục tiêu
    n.head.rotation.set(-n.body.rotation.x * 0.85, (x > 0.01 ? 0 : TAU * span(w, 0, 0.55)) + Math.sin(b.t * 0.9 + b.seed * 11) * 0.5 * (1 - b.move) * calm, Math.sin(b.t * 0.7) * 0.12 * calm);
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L; p.rotation.set(-0.15 * up * calm, k * (-0.55 * w + 0.95 * x + 0.3 * b.H), k * (0.05 + 0.42 * up * calm + 0.42 * w - 0.25 * x + 0.4 * b.B - 0.3 * b.H + b.shake * 0.1)); if (b.dead > 0) p.rotation.set(-0.2, k * mix(p.rotation.y * k, -0.95, fold), k * mix(p.rotation.z * k, -0.75, fold)); q.rotation.set(0, k * (-0.25 * w + 0.6 * x - 0.5 * fold), k * (0.05 + 0.4 * Math.sin(f - 0.9) * calm + 0.25 * w - 0.1 * x)); const c = k > 0 ? n.cR : n.cL; c.rotation.x = -0.7 * b.move + 0.2 * Math.sin(b.t * 2 + k) + 1.1 * b.B + 0.9 * b.H + 0.2 * w; }
    n.tail.rotation.x = 0.2 + 0.12 * Math.sin(f - 1.2) - 0.2 * w + 0.3 * b.move;
  },
});

/** Vượn Băng: khỉ đột lông tuyết đi bằng nắm tay, hai cẳng tay mọc băng; kẽ nắm đấm sáng là vùng ngắt. */
const vuon = species({
  hex: GLOW, idle: 1.35, reach: 1.3,
  bones: { body: ['', 0, 1.0, 0.28], chest: ['body', 0, 1.3, -0.02], head: ['chest', 0, 1.62, -0.4], 'f1*': ['chest', 0.4, 1.46, -0.16], 'f2*': ['f1*', 0.62, 0.92, -0.02], 'f3*': ['f2*', 0.53, 0.32, -0.32], 'h1*': ['body', 0.2, 0.92, 0.32], 'h2*': ['h1*', 0.32, 0.54, 0.1], 'h3*': ['h2*', 0.28, 0.14, 0.42] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 1.7, duty: 0.48, lift: 0.16, bob: 0.04, sway: 0.05, lean: 0.02, toe: 0.35 },
  carve(s, g) {
    s.on('chest').sweep(FUR, [[0, 0.88, 0.56, 0.17, 0.16], [0, 0.98, 0.38, 0.3, 0.28], [0, 1.16, 0.12, 0.37, 0.33], [0, 1.36, -0.14, 0.47, 0.36], [0, 1.5, -0.34, 0.33, 0.27], [0, 1.6, -0.44, 0.2, 0.19]], { n: 12, steps: 1, flute: 0.05, even: true, skin: ['body', 0.15, 0.45, 'chest'] });
    s.both((k) => { s.on('chest').lump(SLATE, [0.15, 1.24, -0.38], [0.19, 0.17, 0.12], [-0.5, 0.25, 0], 0.08, 0);
      // Áo lông vai: chùm dài, trên cùng phiến đá viền vàng
      for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.46; s.leaf(i % 2 ? SNOW : PALE, [0.27 + 0.1 * Math.cos(a), 1.62 - Math.abs(i - 2) * 0.03, -0.16 + Math.sin(a) * 0.24], [0.24, -0.3 - 0.08 * rnd(i, k), Math.sin(a) * 0.12], [0.8, 0.75, Math.sin(a) * 0.4], 0.24, 0.07, FUR, 0.1); }
      s.slab([0.2, 1.7, -0.18], [0.32, -0.14, 0.02], [0.45, 1, -0.1], 0.4, 0.07, 8 + k, STONE); for (let i = 0; i < 3; i++) s.on(i > 1 ? 'body' : 'chest').leaf(i % 2 ? FUR : SNOW, [0.12, 1.56 - i * 0.15, 0.04 + i * 0.16], [0.1, -0.2, 0.2], [0.35, 1, 0.5], 0.26, 0.07, FUR2, 0.1); });
    for (let i = 0; i < 5; i++) shard(s.on(i > 3 ? 'body' : 'chest'), [(i % 2 ? 0.11 : -0.11) * (1 + (i % 3) * 0.3), 1.58 - i * 0.075, -0.04 + i * 0.1], [(i % 2 ? 0.1 : -0.1), 0.3 - i * 0.025, 0.14], 0.075, 4);
    s.on('chest').sweep(LEATHER, [[-0.36, 1.6, -0.22, 0.05, 0.025], [-0.1, 1.3, -0.49, 0.05, 0.025], [0.2, 1.05, -0.3, 0.05, 0.025]], { n: 4, steps: 1, flat: true, even: true }); sun(s, 0.1, [-0.05, 1.27, -0.53], [-0.5, 0, 0], 6, LINE);
    // Đầu: mặt đá xám, u mày, hàm răng, bờm tuyết
    s.on('head').sweep(SLATE, [[0, 1.62, -0.38, 0.17, 0.17], [0, 1.76, -0.48, 0.18, 0.17], [0, 1.7, -0.62, 0.145, 0.13], [0, 1.58, -0.72, 0.115, 0.09]], { n: 8, steps: 1, flat: true, even: true }); s.sweep(BRONZE, [[-0.17, 1.77, -0.62, 0.035], [0, 1.785, -0.73, 0.05, 0.04], [0.17, 1.77, -0.62, 0.035]], { n: 5, steps: 1, flat: true, even: true }); s.sweep(GILT, [[-0.16, 1.8, -0.635, 0.014], [0, 1.815, -0.75, 0.018], [0.16, 1.8, -0.635, 0.014]], { n: 4, steps: 1, flat: true, even: true, open: true });
    s.sweep(DEEP, [[0, 1.52, -0.55, 0.12, 0.06], [0, 1.48, -0.73, 0.1, 0.045]], { n: 6, steps: 1, flat: true, even: true }); s.sweep(hot(0x2a6a94, 0.6), [[-0.09, 1.535, -0.735, 0.02], [0.09, 1.535, -0.735, 0.02]], { n: 4, steps: 1, even: true });
    for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.42; s.leaf(i % 2 ? PALE : SNOW, [Math.sin(a) * 0.12, 1.83 - Math.abs(a) * 0.05, -0.5 + Math.abs(a) * 0.05], [Math.sin(a) * 0.17, 0.17 - Math.abs(a) * 0.08, 0.2], [Math.sin(a), 1, -0.5], 0.16, 0.06, FUR, 0.1); }
    s.both(() => { s.gem(BLACK, 0.052, 0.034, 0.022, [0.074, 1.715, -0.735], [0.35, -0.35, 0.2]); g.on('head').gem(0xffffff, 0.036, 0.02, 0.02, [0.076, 1.715, -0.752], [0.35, -0.35, 0.2]); s.leaf(RIME, [0.065, 1.5, -0.755], [0.01, 0.1, -0.015], [0, 0, -1], 0.045, 0.03); s.gem(BLACK, 0.018, 0.014, 0.01, [0.03, 1.635, -0.8], [0.4, 0, 0], 5); s.leaf(SNOW, [0.15, 1.64, -0.5], [0.12, -0.24, 0.06], [1, 0.2, -0.3], 0.2, 0.05, FUR2, 0.1);
      // Tay: bắp lông, vỏ băng nhọn quanh cẳng, nắm đấm đá bốn ngón, kẽ ngón phát sáng
      s.limb((t) => (t < 0.45 ? FUR : SLATE), 'f1', 'f2', 'f3', [[0.2, 0.22], [0.185, 0.19], 0.14, 0.125, 0.11], { n: 8, steps: 1 }); s.on('f2'); for (let i = 0; i < 3; i++) s.slab([0.69 - i * 0.05, 0.88 - i * 0.03, -0.0 - i * 0.12 + (i === 2 ? 0.02 : 0)], [-0.05, -0.38, -0.18], [i === 2 ? 0 : 1, 0.1, i === 0 ? 0.7 : i === 1 ? -0.4 : -1], 0.27, 0.07, i + 5, FROST);
      for (let i = 0; i < 5; i++) { const a = -2.1 + i * 0.9, y = 0.76 - (i % 3) * 0.13, z = -0.1 - (0.92 - y) * 0.5; shard(s, [0.6 + Math.sin(a) * 0.1 - (0.92 - y) * 0.12, y, z - Math.cos(a) * 0.1], [Math.sin(a) * 0.2 + 0.04, 0.24, -Math.cos(a) * 0.17], 0.075, 4); }
      checker(s, 0.115, 0.075, 0.03, [0.538, 0.385, -0.29], [0.42, 0, -0.12], 10);
      s.on('f3').sweep(SLATE, [[0.53, 0.36, -0.31, 0.12, 0.1], [0.52, 0.2, -0.36, 0.17, 0.13], [0.52, 0.08, -0.35, 0.15, 0.12]], { n: 7, steps: 1, flat: true, even: true }); for (let i = 0; i < 4; i++) { const x = 0.52 + (i - 1.5) * 0.095; s.sweep((t) => (t < 0.3 ? 0x76818c : i % 2 ? SLATE : 0x5a646f), [[x, 0.25, -0.38, 0.036, 0.05], [x, 0.18, -0.53, 0.038, 0.055], [x, 0.065, -0.5, 0.034, 0.05], [x, 0.045, -0.4, 0.03, 0.04]], { n: 5, steps: 1, flat: true, even: true }); }
      g.on('f3').box(0xffffff, 0.31, 0.13, 0.12, [0.52, 0.14, -0.47], [0.1, 0, 0]); for (let i = 0; i < 3; i++) g.sweep((t) => (t < 0.5 ? 0xffffff : 0xa8dcff), [[0.52 + (i - 1) * 0.095, 0.2, -0.47, 0.034], [0.52 + (i - 1) * 0.115, 0.34, -0.55, 0.003]], { n: 4, steps: 1, flat: true, even: true, open: true });
      s.limb(FUR, 'h1', 'h2', 'h3', [[0.17, 0.2], [0.16, 0.19], 0.115, 0.09, 0.075], { n: 7, steps: 1 }); s.on('h3').sweep(SLATE, [[0.28, 0.13, 0.47, 0.075, 0.08], [0.285, 0.08, 0.32, 0.095, 0.07], [0.29, 0.045, 0.16, 0.085, 0.04]], { n: 6, steps: 1, flat: true, even: true });
    });
    // Khố rách, chuông
    s.on('body').sweep(LEATHER, [[-0.36, 1.12, 0.14, 0.05, 0.03], [-0.2, 0.86, -0.02, 0.05, 0.03], [0.2, 0.86, -0.02, 0.05, 0.03], [0.36, 1.12, 0.14, 0.05, 0.03]], { n: 5, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.leaf(i % 2 ? RAG : 0x5e5048, [(i - 1) * 0.12, 0.88, -0.02], [(i - 1) * 0.03, -0.34 + 0.05 * i, 0.05], [0, 0.1, -1], 0.17, 0.04, LEATHER, 0.4); bell(s, [0.2, 0.76, -0.07]);
  },
  pose(n, b, F) {
    const w = b.W, x = b.X, up = span(w, 0, 0.5); n.body.position.y += 0.06 * up - 0.1 * x; n.body.position.z += 0.06 * up - 0.12 * x - 0.1 * b.H; turn(n.body, 0.42 * up - 0.12 * x + 0.12 * b.B - 0.12 * b.H, 0.25 * b.B - 0.3 * b.H, b.shake * 0.015);
    n.chest.rotation.set(0.025 * b.br + 0.18 * up - 0.18 * x, Math.sin(b.ph) * 0.09 * b.move, 0); n.head.rotation.set(-(n.body.rotation.x + n.chest.rotation.x) * 0.8 + 0.1 * Math.sin(b.t * 1.2) * (1 - w) + 0.25 * x, Math.sin(b.t * 0.8 + b.seed * 8) * 0.28 * (1 - b.move) * (1 - w), 0);
    // Chụm hai nắm đấm trước ngực rồi giáng chữ V xuống đất
    for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, c = F[i]; c.x += k * (-0.29 * up + 0.05 * x); c.y += 1.05 * up + 0.03 * b.shake * up; c.z += -0.38 * up - 0.42 * x; c.pitch += 1.05 * up; }
    F[0].y += 0.85 * b.B + 0.42 * b.H; F[0].z += 0.2 * b.B - 0.7 * b.H; F[0].x -= 0.3 * b.H; F[0].pitch += 0.5 * b.B + 0.9 * b.H;
  },
});

/** Thầy Kèn Sương: thầy cúng khoác lông rách, thổi tù và sừng băng; miệng kèn là vùng ngắt. */
const thay = species({
  hex: GLOW, idle: 1.25, reach: 1.2,
  bones: { body: ['', 0, 1.02, 0.02], chest: ['body', 0, 1.3, 0.02], head: ['chest', 0, 1.84, -0.04], horn: ['chest', 0, 1.83, -0.24], 'a1*': ['chest', 0.27, 1.66, 0], 'a2*': ['a1*', 0.46, 1.38, 0.05], 'a3*': ['a2*', 0.34, 1.2, -0.2], 'l1*': ['body', 0.13, 0.98, 0.02], 'l2*': ['l1*', 0.17, 0.54, -0.05], 'l3*': ['l2*', 0.17, 0.12, 0.05], cape: ['chest', 0, 1.7, 0.18], cape2: ['cape', 0, 1.1, 0.4], hair: ['head', 0, 2.06, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.45, duty: 0.6, lift: 0.12, bob: 0.02, sway: 0.03, lean: 0.05, toe: 0.4 },
  carve(s, g) {
    s.on('chest').sweep(ROBE, [[0, 1.0, 0.03, 0.22, 0.18], [0, 1.18, 0.02, 0.21, 0.17], [0, 1.46, 0.01, 0.27, 0.19], [0, 1.66, 0.01, 0.24, 0.17], [0, 1.78, -0.01, 0.1, 0.1]], { n: 10, steps: 1, even: true, skin: ['body', 0.1, 0.4, 'chest'] });
    s.both((k) => { s.sweep(GOLD, [[0.18, 1.72, -0.08, 0.045, 0.02], [0.1, 1.5, -0.19, 0.05, 0.02], [-0.04, 1.2, -0.17, 0.045, 0.02]], { n: 4, steps: 1, flat: true, even: true }); s.slab([0.17, 1.8, 0.0], [0.24, -0.1, 0], [0.4, 1, -0.2], 0.3, 0.05, 14 + k, STONE); });
    s.on('body'); checker(s, 0.215, 0.12, 0.028, [0, 1.09, 0.02], [0, 0, 0], 12, [1, 1, 0.86]); sun(s, 0.095, [0, 1.09, -0.2], [0, 0, 0], 6, LINE); bell(s, [0.15, 0.97, -0.21], 0.85);
    // Áo hai lớp: trong xanh chàm, ngoài dải rách bạc
    skirt(s, [0, 1.06, 0.01], 0.2, 0.82, 9, [ROBE, ROBE2], 0.18, 0, TAU, 0.27); skirt(s, [0, 1.08, 0.01], 0.23, 0.62, 7, [RAG, 0x6f6b66], 0.21, 0.75, 5.53, 0.36);
    // Áo choàng lông vai, vạt sau rách bay
    for (let i = 0; i < 11; i++) { const a = 0.55 + (i / 10) * (TAU - 1.1); s.on('chest').leaf(i % 2 ? SNOW : PALE, [Math.sin(a) * 0.2, 1.76, 0.01 - Math.cos(a) * 0.13], [Math.sin(a) * 0.2, -0.24 - 0.06 * rnd(i, 3), -Math.cos(a) * 0.14], [Math.sin(a) * 0.8, 1, -Math.cos(a) * 0.8], 0.2, 0.07, FUR, 0.1); }
    for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.12; cloth(s, (t) => (t < 0.3 ? FUR : t < 0.7 ? RAG : 0x68645f), [[x, 1.7, 0.17], [x * 1.4, 1.4, 0.3], [x * 1.8, 1.05, 0.42], [x * 2.1, 0.6 - 0.14 * rnd(i, 5), 0.62 + 0.08 * (i % 2)]], (t) => 0.14 * (1 - 0.6 * t), [1, 0, 0], ['cape', 0.45, 0.65, 'cape2']); }
    // Đầu: mặt hốc hác, băng trán có sừng dê, tóc búi, râu dài
    s.on('head').sweep(0x6d757e, [[0, 1.78, -0.04, 0.09, 0.1], [0, 1.9, -0.09, 0.12, 0.13], [0, 2.02, -0.06, 0.125, 0.135], [0, 2.1, -0.02, 0.06]], { n: 8, steps: 1, flat: true, even: true }); s.leaf(0x7b838c, [0, 1.98, -0.2], [0, -0.1, -0.05], [0, 0.4, -1], 0.05, 0.05, 0x6d757e, 0.6); s.band(BRONZE, 0.128, 0.05, 0.016, [0, 2.02, -0.055], [0.12, 0, 0], 9, [1, 1, 1.08]); s.gem(LINE, 0.022, 0.03, 0.02, [0, 2.035, -0.21], [0, 0, 0]);
    for (let i = 0; i < 3; i++) s.leaf(i === 1 ? SNOW : PALE, [(i - 1) * 0.055, 1.83, -0.17 + Math.abs(i - 1) * 0.03], [(i - 1) * 0.03, -0.36 + Math.abs(i - 1) * 0.1, -0.03], [(i - 1) * 0.4, 0.1, -1], 0.11, 0.05, FUR, 0.1);
    s.both(() => { s.gem(BLACK, 0.034, 0.02, 0.014, [0.052, 1.945, -0.202], [0, -0.35, 0.2]); g.on('head').gem(0xffffff, 0.024, 0.012, 0.014, [0.054, 1.945, -0.212], [0, -0.35, 0.2]); s.leaf(SNOW, [0.02, 1.965, -0.215], [0.1, 0.035, 0.04], [0, 0.3, -1], 0.035, 0.03, FUR, 0.1); s.sweep((t) => (t > 0.6 ? RIME : SLATE), [[0.11, 2.05, -0.06, 0.036], [0.2, 2.16, -0.02, 0.032], [0.23, 2.24, 0.08, 0.02], [0.2, 2.2, 0.17, 0.003]], { n: 5, steps: 1, flat: true, even: true }); s.leaf(SNOW, [0.1, 1.98, -0.02], [0.05, -0.32, 0.06], [1, 0, 0], 0.12, 0.05, FUR, 0.1); });
    s.lump(SNOW, [0, 2.12, 0.06], [0.07, 0.06, 0.07], [0, 0, 0], 0.15, 0); s.on('hair'); for (let i = 0; i < 3; i++) s.leaf(i % 2 ? FUR : SNOW, [0, 2.12, 0.08], [(i - 1) * 0.1, -0.1 - 0.05 * i, 0.32], [0, 1, 0.3], 0.08, 0.04, FUR2, 0.05);
    // Tay áo loe, bàn tay
    s.both(() => { s.limb(ROBE, 'a1', 'a2', 'a3', [0.105, 0.1, 0.085, 0.085, 0.07], { n: 6, steps: 1 }); s.on('a2').sweep((t) => (t > 0.6 ? GOLD : ROBE2), [[0.44, 1.34, 0.0, 0.09], [0.39, 1.24, -0.1, 0.11, 0.14], [0.35, 1.16, -0.17, 0.12, 0.17]], { n: 7, steps: 1, flat: true, even: true }); s.on('a3').lump(0x6d757e, [0.33, 1.19, -0.23], [0.045, 0.05, 0.055], [0, 0, 0], 0.1, 0);
      s.limb(0x2f3440, 'l1', 'l2', 'l3', [0.11, 0.1, 0.08, 0.07, 0.055], { n: 6, steps: 1 }); s.on('l3').sweep(LEATHER, [[0.17, 0.1, 0.11, 0.06, 0.07], [0.175, 0.06, -0.02, 0.07, 0.06], [0.18, 0.04, -0.16, 0.06, 0.035]], { n: 6, steps: 1, flat: true, even: true }); });
    // Tù và băng: đặt sẵn ở thế đang thổi
    s.on('horn').sweep((t) => (t < 0.12 ? GOLD : t < 0.5 ? 0x4c7f9f : ICE2), [[0, 1.83, -0.23, 0.024], [0, 1.75, -0.4, 0.045], [0, 1.71, -0.62, 0.075], [0, 1.77, -0.85, 0.115], [0, 1.9, -1.03, 0.17]], { n: 8, steps: 2, flat: true, even: true, open: true });
    s.band(GOLD, 0.056, 0.05, 0.016, [0, 1.735, -0.44], [-1.35, 0, 0], 8); s.band(GOLD, 0.085, 0.045, 0.018, [0, 1.715, -0.66], [-1.65, 0, 0], 8); for (let i = 0; i < 3; i++) shard(s, [(i - 1) * 0.08, 1.8, -0.88], [(i - 1) * 0.1, 0.16 - Math.abs(i - 1) * 0.08, 0.06], 0.04, 4); s.sweep(LEATHER, [[0, 1.68, -0.44, 0.012], [0.03, 1.5, -0.55, 0.012], [0, 1.63, -0.66, 0.012]], { n: 4, steps: 1, even: true }); icicle(s, [0, 1.63, -0.78], 0.12); icicle(s, [0.05, 1.68, -0.88], 0.1);
    g.on('horn').lathe([[0.155, -0.06], [0.175, 0], [0.215, 0.035], [0.2, 0.05], [0.14, 0.0], [0, -0.05]], 10, [0x8fd0f0, 0xffffff, 0xffffff, 0xd0f0ff, 0x9adcff], [0, 1.9, -1.03], [-0.95, 0, 0]);
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, k = Math.max(span(w, 0, 0.45), span(x, 0, 0.3)), low = 1 - k; n.body.rotation.y = st * 0.07 + (b.B - b.H) * -0.3;
    n.chest.rotation.set(0.02 * b.br + 0.2 * w - 0.22 * x + 0.1 * b.B - 0.2 * b.H, -st * 0.1, 0); n.head.rotation.set(-n.chest.rotation.x * 0.6 + 0.02 * b.br, (1 - k) * Math.sin(b.t * 0.7 + b.seed * 9) * 0.22 * (1 - b.move), 0);
    // Kèn: ôm chéo trước bụng khi đi, đưa lên môi khi thổi, bổ xuống khi đánh gần
    const hit = b.H, back = b.B; n.horn.position.x += 0.1 * low; n.horn.position.y += low * (-0.52 + 0.02 * b.br + 0.45 * back + 0.3 * hit) - 0.02 * k; n.horn.position.z += low * (-0.1 * hit); n.horn.rotation.set(low * (-0.5 + 1.2 * back - 0.25 * hit) + 0.12 * w * k - 0.06 * x + b.shake * 0.015, low * -0.55 * (1 - back) * (1 - hit) + Math.sin(b.t * 14) * 0.05 * x, 0);
    r.point(n, 'horn', [0.06, 1.72, -0.42], A); r.reach(n, 'a1R', A.x, A.y, A.z, 0.9, -0.5, 0.4); r.point(n, 'horn', [-0.08, 1.68, -0.62], A); r.reach(n, 'a1L', A.x, A.y, A.z, -0.9, -0.5, 0.3);
    n.cape.rotation.x = -0.15 * b.run - 0.12 * b.move + Math.sin(b.t * 1.8 + b.seed) * 0.05 - 0.3 * x; n.cape2.rotation.x = -0.35 * b.run - 0.12 * b.move + Math.sin(b.t * 2.3 - 0.8) * 0.09 - 0.35 * x; n.hair.rotation.x = 0.25 * b.run + Math.sin(b.t * 2.1) * 0.08 + 0.3 * x; n.hair.rotation.y = Math.sin(b.t * 1.6) * 0.15;
    F[0].z += 0.1 * k * (1 - b.move); F[1].z -= 0.12 * k * (1 - b.move);
  },
});

/** Dê Đá: dê núi bằng đá phiến phủ tuyết, cặp sừng băng cuộn; sừng là vùng ngắt. */
const deDa = species({
  hex: GLOW, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.6, 0.12], neck: ['body', 0, 1.85, -0.6], head: ['neck', 0, 2.42, -0.98], beard: ['head', 0, 2.14, -1.26], tail: ['body', 0, 1.78, 1.02], 'f1*': ['body', 0.4, 1.52, -0.52], 'f2*': ['f1*', 0.5, 0.96, -0.4], 'f3*': ['f2*', 0.48, 0.36, -0.56], 'h1*': ['body', 0.34, 1.52, 0.68], 'h2*': ['h1*', 0.44, 1.02, 0.46], 'h3*': ['h2*', 0.4, 0.42, 0.84] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.2, duty: 0.56, lift: 0.22, bob: 0.025, sway: 0.03, lean: 0.02, toe: 0.55 },
  carve(s, g) {
    const HULL = 0x55606c;
    s.on('body').sweep(HULL, [[0, 1.8, -0.88, 0.2, 0.28], [0, 1.66, -0.6, 0.42, 0.48], [0, 1.6, -0.14, 0.46, 0.46], [0, 1.62, 0.36, 0.41, 0.41], [0, 1.66, 0.78, 0.36, 0.36], [0, 1.74, 1.04, 0.16, 0.18]], { n: 12, steps: 2, flute: 0.06, even: true });
    s.sweep(FUR, [[0, 1.8, -0.5, 0.33, 0.44], [0, 2.1, -0.76, 0.25, 0.33], [0, 2.4, -0.96, 0.19, 0.21]], { n: 10, steps: 2, flute: 0.08, even: true, skin: ['body', 0.05, 0.35, 'neck'] });
    // Mai đá phiến viền vàng trên lưng và vai, tuyết phủ, băng rủ
    s.on('body'); for (let i = 0; i < 5; i++) { const z = -0.52 + i * 0.32; s.slab([0, 2.1 - Math.abs(i - 1) * 0.035, z], [0, -0.02, 0.4], [0, 1, -0.12], 0.5 - i * 0.03, 0.09, i + 3, STONE); s.leaf(SNOW, [(i % 2 ? 0.05 : -0.06), 2.2 - Math.abs(i - 1) * 0.035, z + 0.04], [0.02, -0.01, 0.28], [0, 1, 0], 0.3, 0.05, 0xe2ecf3, 0.6); }
    s.both((k) => {
      s.on('body'); s.slab([0.24, 2.08, -0.62], [0.42, -0.42, 0.04], [0.75, 1, -0.2], 0.62, 0.12, 21 + k, STONE); s.slab([0.28, 2.02, -0.14], [0.34, -0.44, 0.05], [0.9, 0.9, 0], 0.56, 0.1, 23 + k, STONE); s.slab([0.26, 1.98, 0.34], [0.3, -0.42, 0.06], [1, 0.8, 0.1], 0.5, 0.09, 25 + k, STONE); s.slab([0.22, 1.98, 0.72], [0.28, -0.44, 0.14], [1, 0.7, 0.3], 0.46, 0.08, 27 + k, STONE); s.leaf(SNOW, [0.27, 2.19, -0.6], [0.2, -0.15, 0.02], [0.75, 1, 0], 0.42, 0.06, 0xe2ecf3, 0.7);
      sun(s, 0.15, [0.6, 1.93, -0.56], [0.0, -Math.PI / 2 + 0.2, 0.75], 6, LINE);
      for (let i = 0; i < 7; i++) icicle(s, [0.66 - Math.abs(i - 1.5) * 0.02 - (i > 3 ? 0.06 : 0), 1.68 - (i > 3 ? 0.05 : 0), -0.76 + i * 0.17], 0.16 + 0.14 * rnd(i, k), 0.03); shard(s, [0.3, 2.12, -0.3], [0.16, 0.36, 0.1], 0.1); shard(s, [0.24, 2.08, 0.1], [0.12, 0.3, 0.14], 0.085); shard(s, [0.2, 2.02, 0.5], [0.1, 0.24, 0.16], 0.07);
      vein(s, [[0.4, 1.42, -0.42], [0.47, 1.52, -0.16], [0.44, 1.38, 0.1], [0.44, 1.5, 0.36], [0.37, 1.36, 0.6]], 0.024, LINE);
      // Lông cổ rủ dài
      s.on('neck'); for (let i = 0; i < 6; i++) { const t = i / 5, z = -1.02 + t * 0.34; s.leaf(i % 2 ? SNOW : PALE, [0.12 + t * 0.13, 2.26 - t * 0.12, z], [0.05, -0.56 - 0.14 * rnd(i, k), -0.06 + t * 0.06], [0.5 + t, 0.1, -1 + t], 0.2, 0.07, FUR2, 0.1); }
    }); s.leaf(SNOW, [0, 2.2, -1.1], [0, -0.7, -0.02], [0, 0.1, -1], 0.26, 0.08, FUR, 0.1);
    s.on('neck'); checker(s, 0.27, 0.12, 0.05, [0, 2.06, -0.86], [0.75, 0, 0], 14, [1, 1, 1.12]); bell(s, [0.17, 1.8, -1.2], 1.5); bell(s, [-0.17, 1.78, -1.2], 1.7);
    // Đầu dê: mặt đá dài, trán ốp đồng viền vàng, mắt lam
    s.on('head').sweep(0x66717d, [[0, 2.42, -0.88, 0.16, 0.18], [0, 2.52, -1.04, 0.19, 0.19], [0, 2.4, -1.24, 0.14, 0.15], [0, 2.24, -1.42, 0.1, 0.105], [0, 2.17, -1.5, 0.08, 0.07]], { n: 8, steps: 1, flat: true, even: true }); s.slab([0, 2.32, -1.44], [0, 0.34, 0.28], [0, 0.8, -1], 0.24, 0.06, 41, GILDED); s.sweep(DEEP, [[0, 2.2, -1.2, 0.08, 0.05], [0, 2.09, -1.44, 0.06, 0.04]], { n: 6, steps: 1, flat: true, even: true });
    s.on('beard'); for (let i = 0; i < 3; i++) s.leaf(i === 1 ? SNOW : PALE, [(i - 1) * 0.06, 2.14, -1.32 + Math.abs(i - 1) * 0.05], [(i - 1) * 0.03, -0.42 + Math.abs(i - 1) * 0.14, 0.0], [(i - 1) * 0.5, 0, -1], 0.13, 0.06, FUR2, 0.05);
    s.both(() => {
      s.on('head').gem(BLACK, 0.055, 0.036, 0.022, [0.135, 2.46, -1.22], [0.1, -0.95, 0.25]); g.on('head').gem(0xffffff, 0.04, 0.02, 0.02, [0.143, 2.46, -1.232], [0.1, -0.95, 0.25]); s.gem(BLACK, 0.024, 0.018, 0.012, [0.045, 2.21, -1.54], [0.3, -0.5, 0.4], 5); s.leaf(FUR2, [0.17, 2.44, -0.98], [0.24, -0.12, 0.04], [0, 0.4, -1], 0.13, 0.05, FUR, 0.1); s.leaf(DEEP, [0.04, 2.5, -1.27], [0.16, 0.05, 0.12], [0.2, 0.7, -1], 0.07, 0.05);
      // Sừng băng cuộn một vòng rưỡi, đai vàng và vành tuyết đóng theo khía
      const H: P3[] = [[0.12, 2.6, -1.0], [0.27, 2.84, -0.92], [0.52, 2.86, -0.74], [0.74, 2.66, -0.64], [0.83, 2.36, -0.72], [0.78, 2.14, -0.94], [0.7, 2.14, -1.18], [0.68, 2.3, -1.3], [0.72, 2.42, -1.24]], W = [0.13, 0.165, 0.165, 0.15, 0.13, 0.11, 0.085, 0.055, 0.005];
      g.sweep((t) => [0x9fc4d8, 0xffffff, 0xc4e6f6][Math.round(t * 16) % 3], H.map((p, i) => [...p, W[i], W[i] * 0.86]), { n: 7, steps: 2, flat: true, even: true, open: true });
      for (let i = 1; i < 7; i++) { const a = H[i - 1], b = H[i + 1], d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); s.band(i % 3 === 1 ? GOLD : i % 3 === 2 ? RIME : 0x7fa4b8, W[i] * 0.9, 0.05, W[i] * 0.2, H[i], [e.x, e.y, e.z], 7); }
      s.lump(SLATE, [0.13, 2.58, -1.0], [0.17, 0.1, 0.16], [0, 0, -0.5], 0.12, 0);
      // Chân: bắp đá, phiến che, cổ chân tuyết, móng chẻ
      s.limb(HULL, 'f1', 'f2', 'f3', [[0.21, 0.29], [0.185, 0.22], 0.15, 0.125, 0.115], { n: 8, steps: 2, flute: 0.06 }); s.limb(HULL, 'h1', 'h2', 'h3', [[0.21, 0.32], [0.185, 0.25], 0.14, 0.115, 0.105], { n: 8, steps: 2, flute: 0.06 });
      s.on('f1').slab([0.56, 1.5, -0.52], [0.06, -0.42, 0.06], [1, 0.2, -0.5], 0.42, 0.08, 51, STONE); s.on('f2').slab([0.5, 0.98, -0.5], [0, -0.42, -0.1], [0.25, 0.1, -1], 0.34, 0.08, 52, GILDED); s.slab([0.6, 0.94, -0.38], [0.01, -0.4, -0.08], [1, 0.1, 0], 0.3, 0.06, 53, STONE); s.on('h1').slab([0.5, 1.5, 0.62], [0.08, -0.42, -0.06], [1, 0.25, 0], 0.46, 0.08, 54, STONE); s.on('h2').slab([0.44, 0.98, 0.36], [0, -0.36, 0.2], [0.35, 0.1, -1], 0.28, 0.06, 55, NOBLE);
      for (const [q, x, y, z] of [['f3', 0.48, 0.34, -0.56], ['h3', 0.4, 0.4, 0.83]] as const) { s.on(q); s.band(IRON, 0.115, 0.07, 0.03, [x, y + 0.07, z], [q === 'f3' ? 0.2 : -0.5, 0, 0], 8); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; s.leaf(i % 2 ? SNOW : PALE, [x + Math.sin(a) * 0.09, y + 0.04, z - Math.cos(a) * 0.09], [Math.sin(a) * 0.09, -0.22, -Math.cos(a) * 0.09], [Math.sin(a), 0.3, -Math.cos(a)], 0.16, 0.05, FUR2, 0.2); } const c = q === 'h3' ? 0.74 : -0.62; for (const m of [-1, 1]) s.sweep(m > 0 ? DEEP : 0x323b46, [[x + m * 0.05, y, z - 0.01, 0.075, 0.09], [x + m * 0.075, 0.12, c, 0.08, 0.13], [x + m * 0.08, 0.004, c, 0.085, 0.17]], { n: 6, steps: 1, flat: true, even: true }); }
    });
    s.on('tail').leaf(SNOW, [0, 1.84, 1.02], [0, -0.1, 0.26], [0, 1, 0.3], 0.2, 0.09, FUR, 0.2); s.leaf(FUR, [0, 1.8, 1.02], [0, -0.3, 0.14], [0, 0.4, 1], 0.2, 0.08, FUR2, 0.1);
  },
  pose(n, b, F) {
    const w = b.W, x = b.X, rear = span(w, 0.15, 0.7), hit = b.H; n.body.position.y += 0.12 * rear - 0.08 * x; n.body.position.z += 0.1 * rear - 0.1 * x + 0.14 * b.B - 0.32 * hit; turn(n.body, 0.26 * rear - 0.09 * x + 0.05 * b.B - 0.1 * hit, 0, b.shake * 0.008);
    n.neck.rotation.x = 0.02 * b.br + Math.sin(b.ph * 2 + 0.5) * 0.04 * b.move - 0.24 * rear - 0.32 * x + 0.22 * b.B - 0.55 * hit - 0.08 * b.run; n.neck.rotation.y = Math.sin(b.t * 0.6 + b.seed * 8) * 0.18 * (1 - b.move) * (1 - w); n.head.rotation.x = -0.12 * rear + 0.12 * x - 0.35 * hit + 0.1 * b.B - 0.03 * b.br;
    n.beard.rotation.x = -n.neck.rotation.x * 0.8 + Math.sin(b.t * 1.7) * 0.06 + 0.15 * b.move; n.tail.rotation.set(0.1 * Math.sin(b.t * 2), Math.sin(b.t * 3.1) * 0.2, 0);
    // Nhấc hai móng trước rồi dậm xuống dựng tường băng
    for (let i = 0; i < 2; i++) { F[i].air = rear * 0.6; F[i].y += (i ? 0.16 : 0.32) * rear; F[i].z += -0.16 * rear - 0.1 * x; F[i].pitch += -0.45 * rear; }
  },
});

export const SPECIES: Record<string, SpeciesDef> = { mui_n1: nhim, mui_n2: cu, mui_v1: vuon, mui_v2: thay, mui_e: deDa };
