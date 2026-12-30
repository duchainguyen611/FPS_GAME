import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, checker, cloth, COAL, flame, GILDED, GILT, GOLD, hot, IRON, mix, NOBLE, rnd, skirt, span, species, crest, turn, vein, type Carve, type Tone } from './khungB';

/** Đàn của Dậu: lông than và lông ngà, mào đỏ, giáp đồng viền vàng, vầng mặt trời; ánh cam bình minh. */
const PLUME = 0x2a262c, PLUME2 = 0x3b353d, IVORY = 0xc6b795, IVORY2 = 0x978a70, RED = 0x8a1e1a, RED2 = 0x571413, BRONZE = 0x7a4a26, LEG = 0x8c6a34, BONE = 0xd8c9a4, STEEL = 0x767d86, LEATHER = 0x4a3226;
const DAWN = 0xff7a22, F1 = hot(0xffb63a, 1.8), F2 = hot(0xff6a14, 1.5), F3 = hot(0xd8290c, 1.1), FIRE: [number, number, number] = [F1, F2, F3], CORE = hot(0xffa830, 1.7);
const GOLDEN: Tone = { face: [0x8a5f2a, 0x9a6c30, 0x74501f], edge: [GILT, GILT, GOLD], side: 0x2f2115 };
const LIT: [number, number, number] = [0xffffff, 0xffb070, 0xff5040];
const A = new THREE.Vector3(), Q0 = new THREE.Quaternion(), TAU = Math.PI * 2;

/** Bàn chân chim: ba vuốt trước, một vuốt sau; cổ chân ở (x, y, z). */
function talon(s: Carve, bone: string, k: number, hex = LEG, tip = BONE) {
  const [x, y, z] = s.pos(bone); s.on(bone); const c = (t: number) => (t < 0.6 ? hex : tip);
  for (const [a, l] of [[-0.5, 0.9], [0, 1], [0.5, 0.9], [Math.PI, 0.6]] as const) { const dx = Math.sin(a) * k * l, dz = -Math.cos(a) * k * l; s.sweep(c, [[x, y, z, k * 0.2], [x + dx * 0.55, k * 0.2, z + dz * 0.55, k * 0.15], [x + dx, 0.004, z + dz, k * 0.03]], { n: 5, steps: 1, flat: true, even: true }); }
}

/** Gà Than: gà con than hồng, hai cánh là lưỡi dao thép, lăn ngang; ức đỏ là vùng ngắt. */
const gaThan = species({
  hex: DAWN, idle: 1.25, reach: 0.8,
  bones: { body: ['', 0, 0.44, 0.03], head: ['body', 0, 0.64, -0.1], jaw: ['head', 0, 0.66, -0.24], 'w1*': ['body', 0.19, 0.52, 0.0], 'w2*': ['w1*', 0.4, 0.6, 0.04], tail: ['body', 0, 0.5, 0.24], 'l1*': ['body', 0.09, 0.36, 0.04], 'l2*': ['l1*', 0.13, 0.22, 0.14], 'l3*': ['l2*', 0.13, 0.06, 0.0] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], gait: { stride: 1.05, duty: 0.4, lift: 0.12, bob: 0.07, sway: 0.1, lean: 0.12, toe: 0.7 },
  carve(s, g) {
    s.on('body').sweep(PLUME, [[0, 0.46, 0.28, 0.07, 0.08], [0, 0.44, 0.16, 0.19, 0.19], [0, 0.45, 0.0, 0.235, 0.225], [0, 0.49, -0.13, 0.19, 0.19], [0, 0.56, -0.22, 0.09, 0.1]], { n: 10, steps: 1, flute: 0.05, even: true });
    g.on('body').lump(0xffffff, [0, 0.47, -0.18], [0.15, 0.145, 0.12], [0.2, 0, 0], 0.07, 1); for (let i = 0; i < 3; i++) s.on('body').sweep(i === 1 ? GOLD : 0x4a2418, [[-0.15 + i * 0.012, 0.56 - i * 0.075, -0.2 + i * 0.012, 0.012], [0, 0.535 - i * 0.075, -0.312 + Math.abs(i - 1) * 0.012, 0.016], [0.15 - i * 0.012, 0.56 - i * 0.075, -0.2 + i * 0.012, 0.012]], { n: 4, steps: 2, flat: true, even: true }); s.both((k) => { for (let i = 0; i < 3; i++) s.leaf(i % 2 ? RED : PLUME2, [0.14 + i * 0.03, 0.56 - i * 0.05, -0.17 + i * 0.07], [0.04, -0.17 - 0.03 * rnd(i, k), -0.01 + i * 0.03], [0.8, 0.2, -1 + i * 0.4], 0.12, 0.035, i % 2 ? RED2 : PLUME, 0.1); });
    for (let i = 0; i < 3; i++) s.on('body').slab([0, 0.63 - i * 0.035, 0.0 + i * 0.1], [0, -0.03 - i * 0.02, 0.15], [0, 1, 0.2 + i * 0.2], 0.2 - i * 0.02, 0.028, i + 5, i ? COAL : GILDED); checker(s, 0.165, 0.05, 0.02, [0, 0.555, -0.1], [-0.55, 0, 0], 10); vein(s, [[0.16, 0.6, 0.02], [0.225, 0.52, 0.06], [0.21, 0.44, 0.13], [0.2, 0.36, 0.05]], 0.012, F2); vein(s, [[-0.16, 0.6, 0.02], [-0.225, 0.52, 0.06], [-0.21, 0.44, 0.13], [-0.2, 0.36, 0.05]], 0.012, F2);
    // Đầu tròn, mỏ vàng, mào lửa
    s.on('head').sweep(PLUME2, [[0, 0.58, -0.08, 0.13, 0.13], [0, 0.7, -0.12, 0.155, 0.15], [0, 0.81, -0.11, 0.11, 0.11], [0, 0.86, -0.1, 0.03]], { n: 9, steps: 1, flute: 0.05, even: true }); s.sweep(GOLD, [[0, 0.71, -0.22, 0.055, 0.04], [0, 0.7, -0.32, 0.032, 0.03], [0, 0.66, -0.37, 0.004]], { n: 5, steps: 1, flat: true, even: true }); s.on('jaw').sweep(0x8a5f2a, [[0, 0.665, -0.22, 0.045, 0.02], [0, 0.65, -0.32, 0.006]], { n: 5, steps: 1, flat: true, even: true });
    s.on('head'); for (let i = 0; i < 4; i++) flame(s, [0, 0.83 - i * 0.02, -0.16 + i * 0.055], [(i % 2 ? 0.03 : -0.03), 0.2 - i * 0.03, 0.06 + i * 0.03], 0.045, FIRE, i + 3); s.both(() => { s.gem(BLACK, 0.04, 0.034, 0.018, [0.08, 0.735, -0.243], [0.05, -0.5, 0.35]); g.on('head').gem(0xffffff, 0.028, 0.02, 0.018, [0.083, 0.733, -0.253], [0.05, -0.5, 0.35]); s.leaf(BLACK, [0.02, 0.755, -0.265], [0.12, 0.07, 0.06], [0.2, 0.6, -1], 0.035, 0.03, RED2, 0.1);
      // Cánh dao: khớp đồng, lưỡi thép mép nung
      s.on('w1').sweep(BRONZE, [[0.15, 0.5, 0.0, 0.05], [0.28, 0.555, 0.02, 0.042], [0.4, 0.6, 0.04, 0.05]], { n: 5, steps: 1, flat: true, even: true }); s.leaf(PLUME2, [0.2, 0.55, 0.0], [0.16, -0.1, 0.13], [0.2, 1, -0.3], 0.14, 0.03, F2, 0.1);
      s.on('w2').bolt(GILT, 0.035, 0.06, [0.4, 0.6, 0.02], [0, Math.PI, 0]); s.sweep((t) => (t < 0.2 ? IRON : STEEL), [[0.38, 0.6, 0.04, 0.05, 0.014], [0.58, 0.68, 0.05, 0.085, 0.014], [0.78, 0.8, 0.07, 0.05, 0.01], [0.88, 0.91, 0.09, 0.003]], { n: 4, steps: 1, flat: true, even: true, side: [-0.35, 1, 0] }); s.sweep(F2, [[0.44, 0.565, 0.045, 0.012, 0.018], [0.62, 0.61, 0.053, 0.014, 0.018], [0.82, 0.77, 0.075, 0.003]], { n: 4, steps: 1, even: true });
      s.limb(LEG, 'l1', 'l2', 'l3', [0.05, 0.036, 0.026, 0.022, 0.024], { n: 5, steps: 1 }); talon(s, 'l3', 0.13); });
    s.on('tail'); for (let i = 0; i < 3; i++) flame(s, [(i - 1) * 0.04, 0.5, 0.25], [(i - 1) * 0.1, 0.14, 0.17], 0.045, FIRE, i + 21);
  },
  pose(n, b, F) {
    const w = b.W, x = b.X, flap = Math.sin(b.ph * 2) * 0.25 * b.move, lift = 0.3 * Math.sin(Math.min(1, x) * Math.PI) + 0.14 * x, peck = Math.max(0, Math.sin(b.t * 1.7 + b.seed * 20) - 0.85) * 4 * (1 - b.move) * (1 - w);
    n.body.position.y += -0.07 * w + lift + 0.04 * b.B; n.body.position.z += 0.06 * b.B - 0.2 * b.H; turn(n.body, 0.22 * w + 0.3 * b.B - 0.35 * b.H - 0.1 * peck, 0, (w > 0.02 ? 0 : TAU * x) + b.shake * 0.05);
    n.head.rotation.set(-n.body.rotation.x * 0.6 - 0.5 * peck + Math.sin(b.ph * 2) * 0.12 * b.move, Math.sin(b.t * 2.3 + b.seed * 9) * 0.35 * (1 - b.move) * (1 - w), 0); n.jaw.rotation.x = -0.35 * w - 0.4 * b.H - 0.05; n.tail.rotation.x = Math.sin(b.t * 7) * 0.1 - 0.2 * b.run;
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L; p.rotation.set(0, k * (-0.75 + 0.75 * w + 0.7 * x + 0.5 * b.H - 0.25 * b.run), k * (-0.35 + flap + 0.55 * w + 0.2 * x + 0.5 * b.B - 0.4 * b.H + 0.03 * b.br)); q.rotation.set(0, k * (-0.5 * (1 - Math.max(w, x)) + 0.5 * b.H), k * (0.3 * w + flap * 0.6)); }
    for (let i = 0; i < 2; i++) { F[i].air = Math.min(1, x * 1.6); F[i].y += 0.06 * x; F[i].x += (i ? -0.03 : 0.03) * w; }
  },
});

const PANE: [number, number][] = [[0, -0.05], [0.3, -0.14], [0.72, -0.12], [0.86, 0.0], [0.6, 0.13], [0.2, 0.1]];
/** Ve Nhật: ve đồng cánh khảm mặt trời, bụng loé sáng hai nhịp; bụng là vùng ngắt. */
const veNhat = species({
  hex: DAWN, idle: 1.1, reach: 0.9, fly: true, fall: 0.25,
  bones: { body: ['', 0, 0.55, 0], head: ['body', 0, 0.58, -0.2], ab: ['body', 0, 0.52, 0.1], 'w1*': ['body', 0.1, 0.68, -0.02], 'w2*': ['body', 0.1, 0.62, 0.1], 'c*': ['body', 0.09, 0.44, -0.06] },
  carve(s, g) {
    s.on('body').sweep(BRONZE, [[0, 0.56, -0.24, 0.13, 0.1], [0, 0.57, -0.1, 0.185, 0.155], [0, 0.55, 0.08, 0.17, 0.15], [0, 0.53, 0.18, 0.14, 0.12]], { n: 9, steps: 1, flat: true, even: true }); s.slab([0, 0.69, -0.2], [0, 0.03, 0.2], [0, 1, -0.2], 0.26, 0.035, 3, GOLDEN); s.slab([0, 0.72, -0.02], [0, -0.03, 0.18], [0, 1, 0.1], 0.24, 0.035, 5, NOBLE); crest(s, 0.075, [0, 0.755, -0.09], [Math.PI / 2, 0, 0], CORE);
    // Bụng: lưng than khía vòng vàng, mặt dưới sáng
    s.on('ab').sweep((t) => (Math.floor(t * 8) % 2 ? PLUME2 : 0x4a3322), [[0, 0.56, 0.1, 0.15, 0.1], [0, 0.55, 0.26, 0.145, 0.1], [0, 0.5, 0.42, 0.11, 0.08], [0, 0.42, 0.58, 0.05, 0.04], [0, 0.37, 0.66, 0.006]], { n: 8, steps: 2, flat: true, even: true });
    g.on('ab').sweep((t) => (t > 0.85 ? 0xff9050 : 0xffffff), [[0, 0.49, 0.06, 0.13, 0.07], [0, 0.475, 0.2, 0.145, 0.09], [0, 0.435, 0.38, 0.11, 0.075], [0, 0.375, 0.54, 0.05, 0.035]], { n: 8, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.on('ab').sweep(GOLD, [[-0.15 + i * 0.022, 0.51 - i * 0.03, 0.13 + i * 0.13, 0.016], [0, 0.39 - i * 0.022, 0.12 + i * 0.12, 0.018], [0.15 - i * 0.022, 0.51 - i * 0.03, 0.13 + i * 0.13, 0.016]], { n: 4, steps: 2, flat: true, even: true });
    s.on('head').sweep(0x4a3322, [[0, 0.58, -0.2, 0.15, 0.11], [0, 0.57, -0.3, 0.13, 0.09], [0, 0.54, -0.37, 0.05, 0.05]], { n: 8, steps: 1, flat: true, even: true }); s.slab([0, 0.6, -0.36], [0, 0.07, 0.13], [0, 0.9, -1], 0.13, 0.025, 8, GOLDEN);
    s.both(() => { g.on('head').lathe([[0.066, 0], [0.056, 0.036], [0, 0.058]], 8, [0xff8050, 0xffc0a0], [0.13, 0.585, -0.29], [-1.0, 0, -0.95]); s.on('head').band(GOLD, 0.064, 0.022, 0.014, [0.125, 0.582, -0.286], [-1.0, 0, -0.95], 8); s.sweep(GOLD, [[0.05, 0.64, -0.33, 0.01], [0.09, 0.73, -0.4, 0.007], [0.14, 0.75, -0.46, 0.002]], { n: 4, steps: 1, even: true });
      // Cánh gân vàng xếp hình mái, khảm mặt trời
      s.on('w1').panel(PANE, 0.014, [0.1, 0.68, -0.02], [-Math.PI / 2 + 0.25, 0.1, -0.35], 0xa07a4c, 0x7c3a22, 0.2); s.trim(PANE, 0.035, 0.012, [0.1, 0.68, -0.02], [-Math.PI / 2 + 0.25, 0.1, -0.35], GOLD); s.at([0.1, 0.68, -0.02], [-Math.PI / 2 + 0.25, 0.1, -0.35], () => { crest(s, 0.085, [0.56, 0.0, 0.016], [Math.PI, 0, 0], F2); for (const y of [-0.05, 0.05]) s.sweep(GOLD, [[0.04, y * 0.4, 0.006, 0.01], [0.42, y, 0.008, 0.008]], { n: 4, steps: 1, even: true, open: true }); });
      s.on('w2').panel(PANE, 0.014, [0.1, 0.62, 0.1], [-Math.PI / 2 + 0.2, -0.05, -0.75], 0x8f6e48, 0x6b3220, 0.2, true); s.trim(PANE, 0.03, 0.012, [0.1, 0.62, 0.1], [-Math.PI / 2 + 0.2, -0.05, -0.75], GOLD);
      s.on('c'); for (let i = 0; i < 3; i++) s.sweep(0x3b2c22, [[0.08, 0.46, -0.16 + i * 0.1, 0.02], [0.18, 0.42, -0.2 + i * 0.12, 0.018], [0.15, 0.3, -0.22 + i * 0.14, 0.012], [0.17, 0.25, -0.27 + i * 0.14, 0.002]], { n: 4, steps: 1, flat: true, even: true }); });
  },
  // Hai nhịp loé trước khi nổ vòng sóng
  light: (b) => 1.05 + 0.1 * b.br + b.W * (0.9 + 2.1 * Math.max(0, Math.sin(b.W * Math.PI * 3.5))) + b.X * 1.8 + b.H * 0.5,
  pose(n, b) {
    const w = b.W, x = b.X, f = b.t * 1.8 + b.seed * 13, calm = 1 - w, fold = span(b.dead, 0, 0.5), live = 1 - fold, buzz = Math.sin(b.t * 46);
    n.body.position.y += Math.sin(f) * 0.05 * calm + 0.26 * w; n.body.position.x += Math.sin(f * 0.6) * 0.05 * calm; n.body.position.z += -0.24 * w - 0.08 * x + 0.1 * b.B - 0.22 * b.H; turn(n.body, (0.62 - 0.5 * b.run - 0.1 * b.move + 0.8 * w + 0.1 * x + 0.2 * b.B - 0.9 * b.H) * live, 0, Math.sin(f * 0.8) * 0.09 * calm + b.shake * 0.04);
    n.head.rotation.set(-n.body.rotation.x * 0.6, Math.sin(b.t * 1.2 + b.seed * 5) * 0.25 * calm * (1 - b.move), 0); n.ab.rotation.x = (-0.1 + Math.sin(f * 1.4) * 0.06 - 0.3 * w + 0.3 * x) * live; const e = 1 + 0.12 * w * Math.max(0, Math.sin(w * Math.PI * 3.5)) + 0.16 * x; n.ab.scale.set(e, e, 1);
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L, c = k > 0 ? n.cR : n.cL; p.rotation.set(0, k * (-0.35 + 0.35 * w + 0.3 * x), k * ((0.25 + buzz * 0.32 * (1 - 0.6 * w)) * live + 0.3 * w + 0.15 * x - 0.15 * fold)); q.rotation.set(0, k * (-0.45 + 0.25 * w), k * ((0.25 + buzz * 0.28 * (1 - 0.6 * w)) * live + 0.25 * w)); c.rotation.x = -0.3 * b.move + 0.12 * Math.sin(b.t * 2.1 + k) + 0.6 * b.B + 1.1 * b.H; }
  },
});

/** Hạc Tiễn: hạc chân cao mào đỏ, cung vàng dây lửa bắn vồng lên trời; dây cung là vùng ngắt. */
const hacTien = species({
  hex: DAWN, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.22, 0.06], chest: ['body', 0, 1.42, 0.02], neck: ['chest', 0, 1.7, -0.08], head: ['neck', 0, 2.1, -0.16], 'a1*': ['chest', 0.19, 1.62, 0.0], 'a2*': ['a1*', 0.4, 1.36, 0.08], 'a3*': ['a2*', 0.34, 1.2, -0.2], bow: ['a3L', -0.34, 1.18, -0.24], str: ['bow', -0.34, 1.18, 0.02], arw: ['str', -0.34, 1.18, 0.02], 'l1*': ['body', 0.11, 1.16, 0.06], 'l2*': ['l1*', 0.15, 0.62, 0.22], 'l3*': ['l2*', 0.15, 0.07, 0.0], cape: ['chest', 0, 1.6, 0.14] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.4, duty: 0.56, lift: 0.22, bob: 0.03, sway: 0.03, lean: 0.06, toe: 0.9 },
  carve(s, g) {
    s.on('chest').sweep(IVORY, [[0, 1.1, 0.14, 0.13, 0.13], [0, 1.24, 0.07, 0.19, 0.18], [0, 1.45, 0.0, 0.22, 0.18], [0, 1.62, -0.02, 0.17, 0.14], [0, 1.74, -0.06, 0.085, 0.085]], { n: 10, steps: 1, flute: 0.05, even: true, skin: ['body', 0.1, 0.4, 'chest'] });
    s.sweep((t) => (t < 0.55 ? IVORY : t < 0.8 ? 0x6e6456 : PLUME), [[0, 1.66, -0.04, 0.1, 0.09], [0, 1.82, -0.17, 0.066], [0, 1.97, -0.12, 0.055], [0, 2.1, -0.14, 0.065]], { n: 8, steps: 1, even: true, skin: ['chest', 0.05, 0.3, 'neck'] });
    // Giáp ngực đồng, đai sọc, khăn đỏ
    s.on('chest'); s.slab([0, 1.66, -0.15], [0, -0.3, -0.03], [0, 0.1, -1], 0.3, 0.045, 4, GILDED); crest(s, 0.095, [0, 1.53, -0.235], [0, 0, 0], CORE); s.both((k) => { s.slab([0.1, 1.72, 0.0], [0.2, -0.08, 0], [0.45, 1, -0.1], 0.24, 0.045, 7 + k, GOLDEN); });
    s.on('body'); checker(s, 0.19, 0.1, 0.026, [0, 1.25, 0.065], [0, 0, 0], 12); skirt(s, [0, 1.24, 0.06], 0.16, 0.5, 8, [IVORY, RED, IVORY2], 0.15, 0.3, 5.98, 0.3); skirt(s, [0, 1.16, 0.08], 0.13, 0.5, 6, [PLUME, RED2], 0.12, 1.6, 4.7, 0.45); s.leaf(RED, [0.07, 1.22, -0.13], [0.03, -0.56, -0.04], [0, 0.1, -1], 0.11, 0.035, RED2, 0.7);
    for (let i = 0; i < 4; i++) cloth(s, (t) => (t > 0.65 ? PLUME : i % 2 ? RED : IVORY), [[(i - 1.5) * 0.09, 1.62, 0.13], [(i - 1.5) * 0.13, 1.3, 0.29], [(i - 1.5) * 0.17, 0.98, 0.42 + 0.05 * (i % 2)]], (t) => 0.085 * (1.1 - 0.8 * t), [1, 0, 0], ['chest', 0, 0.3, 'cape']);
    // Ống tên sau lưng
    s.on('chest').at([0.1, 1.62, 0.2], [0.2, 0, -0.4], () => { s.rod(LEATHER, 0.065, 0.42, [0, 0, 0], [0, 0, 0], 7, BLACK, 0.08); s.band(GOLD, 0.078, 0.04, 0.014, [0, 0.18, 0], [0, 0, 0], 7); for (let i = 0; i < 3; i++) { s.sweep(BRONZE, [[(i - 1) * 0.035, 0.2, 0, 0.01], [(i - 1) * 0.045, 0.34, 0, 0.01]], { n: 4, steps: 1, even: true, open: true }); s.leaf(RED, [(i - 1) * 0.045, 0.3, 0], [0, 0.13, 0], [0, 0, -1], 0.06, 0.02, RED2, 0.6); } });
    // Đầu hạc: mỏ dài, mắt cam, mào đỏ dựng
    s.on('head').sweep(PLUME, [[0, 2.06, -0.08, 0.065, 0.07], [0, 2.14, -0.15, 0.085, 0.085], [0, 2.12, -0.25, 0.055, 0.05]], { n: 8, steps: 1, even: true }); s.sweep((t) => (t > 0.6 ? BLACK : GOLD), [[0, 2.115, -0.24, 0.04, 0.038], [0, 2.08, -0.42, 0.025, 0.026], [0, 2.02, -0.62, 0.003]], { n: 5, steps: 1, flat: true, even: true }); for (let i = 0; i < 6; i++) s.leaf(i % 2 ? RED : 0xa42a20, [(i % 2 ? 0.015 : -0.015), 2.2 - i * 0.02, -0.19 + i * 0.03], [(i % 2 ? 0.05 : -0.05), 0.17 - i * 0.03, 0.12 + i * 0.03], [1, 0, 0], 0.075, 0.03, RED2, 0.05);
    s.both(() => { s.gem(BLACK, 0.026, 0.022, 0.014, [0.068, 2.15, -0.2], [0, -0.9, 0.2]); g.on('head').gem(0xffffff, 0.019, 0.014, 0.014, [0.073, 2.15, -0.205], [0, -0.9, 0.2]); });
    // Cánh tay lông, chân cao
    s.both((k) => { s.limb(IVORY, 'a1', 'a2', 'a3', [0.075, 0.07, 0.05, 0.045, 0.034], { n: 6, steps: 1 }); for (let i = 0; i < 4; i++) s.on(i < 2 ? 'a1' : 'a2').leaf(i === 3 ? PLUME2 : i % 2 ? IVORY2 : IVORY, [0.25 + (i < 2 ? i * 0.1 : 0.13 - (i - 2) * 0.03), 1.55 - (i < 2 ? i * 0.12 : 0.2 + (i - 2) * 0.05), 0.04 + (i === 3 ? -0.08 : 0.03)], [0.05, -0.38 - 0.05 * rnd(i, k), 0.13], [1, 0.2, 0.2], 0.13, 0.03, i % 2 ? PLUME : RED, 0.1); s.on('a2').band(GOLD, 0.042, 0.08, 0.016, [0.36, 1.25, -0.09], [1.05, 0, 0.2], 7); s.on('a3').lump(LEG, [0.34, 1.19, -0.22], [0.035, 0.038, 0.042], [0, 0, 0], 0.1, 0);
      s.limb((t) => (t < 0.3 ? IVORY2 : LEG), 'l1', 'l2', 'l3', [0.085, 0.055, 0.036, 0.03, 0.03], { n: 6, steps: 1 }); s.on('l2').lump(GOLD, [0.15, 0.62, 0.215], [0.045, 0.05, 0.045], [0, 0, 0], 0.05, 0); s.band(RED, 0.031, 0.09, 0.012, [0.15, 0.3, 0.09], [0.38, 0, 0], 6); talon(s, 'l3', 0.2); });
    // Cung vàng hai cánh lửa; dây sáng gập theo tay kéo, tên lửa
    const x = -0.34, y = 1.18; s.on('bow'); for (const k of [1, -1]) { s.sweep((t) => (t < 0.25 ? RED : t < 0.8 ? GOLD : GILT), [[x, y, -0.26, 0.03], [x, y + k * 0.24, -0.33, 0.034, 0.026], [x, y + k * 0.5, -0.22, 0.026, 0.022], [x, y + k * 0.66, 0.02, 0.018], [x, y + k * 0.76, -0.04, 0.004]], { n: 5, steps: 1, flat: true, even: true }); flame(s, [x, y + k * 0.34, -0.31], [0, k * 0.13, -0.12], 0.035, FIRE, 7 + k); }
    s.band(GILT, 0.034, 0.05, 0.012, [x, y + 0.12, -0.31], [0, 0, 0], 6); g.on('bow').sweep(0xffffff, [[x, y + 0.66, 0.02, 0.014], [x, y, 0.02, 0.02], [x, y - 0.66, 0.02, 0.014]], { n: 4, steps: 2, even: true, skin: ['bow', 0, 0.5, 'str', 0.5, 1, 'bow'] }); g.on('arw').sweep(0xffe0b0, [[x, y, 0.02, 0.014], [x, y, -0.62, 0.014]], { n: 4, steps: 1, even: true }); g.sweep(0xffffff, [[x, y, -0.6, 0.05, 0.02], [x, y, -0.78, 0.003]], { n: 4, steps: 1, flat: true, even: true }); flame(g, [x, y, 0.0], [0, 0.03, 0.18], 0.04, LIT, 9);
  },
  light: (b) => 1.15 + 0.08 * b.br + b.W * 2.4 + b.X * 1.4 + b.H * 0.5 + Math.abs(b.shake) * 0.5,
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = Math.max(span(w, 0, 0.45), x * 0.9), draw = span(w, 0.2, 0.85); n.chest.rotation.set(0.02 * b.br + 0.18 * up + 0.12 * b.B - 0.3 * b.H, st * 0.08 + 0.35 * up - 0.3 * b.H, 0); n.neck.rotation.set(0.04 * b.br + Math.sin(b.ph * 2) * 0.1 * b.move - 0.2 * b.run + 0.15 * up + 0.25 * b.B - 0.7 * b.H, Math.sin(b.t * 0.8 + b.seed * 9) * 0.25 * (1 - b.move) * (1 - up) - 0.3 * up, 0); n.head.rotation.set(-n.neck.rotation.x * 0.7 - n.chest.rotation.x + 0.25 * up, 0, 0);
    n.cape.rotation.x = -0.45 * b.run - 0.15 * b.move + Math.sin(b.t * 1.9 + b.seed) * 0.06 - 0.25 * x;
    // Tay trái giương cung chếch lên, tay phải kéo dây tới má
    r.reach(n, 'a1L', mix(-0.34 - 0.02 * st, -0.06, up), mix(1.2 + 0.01 * b.br, 1.34, up), mix(-0.2 + 0.1 * st, -0.6, up), -0.9, -0.5, 0.3); r.spin(n, 'a3L', Q0); n.bow.quaternion.copy(Q0.invert()); turn(n.bow, mix(-0.25 - 0.1 * b.move, 0.55, up), 0, mix(0.18, -0.06, up)); n.bow.rotation.y += 0.35 * (1 - up);
    n.str.position.z += 0.24 * draw + 0.02 * b.shake; const a = Math.max(0.001, draw); n.arw.scale.set(a, a, a); r.point(n, 'str', [-0.34, 1.18, 0.02], A); const pull = span(w, 0.05, 0.3); r.reach(n, 'a1R', mix(0.34 + 0.05 * x + 0.02 * st, A.x, pull) - 0.2 * b.H, mix(1.2 + 0.25 * x, A.y, pull) + 0.5 * b.B + 0.1 * b.H, mix(-0.2 - 0.12 * st + 0.3 * x, A.z, pull) + 0.1 * b.B - 0.4 * b.H, 0.9, -0.25, 0.6);
    F[0].z += 0.12 * up * (1 - b.move); F[1].z -= 0.14 * up * (1 - b.move);
  },
});

/** Vũ Công Nhật Luân: vũ nữ mặt nạ vàng, hai khiên lông mặt trời khép lại rồi tách thành đĩa; chốt giữa hai khiên là vùng ngắt. */
const vuCong = species({
  hex: DAWN, idle: 1.3, reach: 1.3,
  bones: { body: ['', 0, 1.04, 0.03], chest: ['body', 0, 1.28, 0.02], head: ['chest', 0, 1.74, -0.03], latch: ['chest', 0, 1.36, -0.64], 'a1*': ['chest', 0.2, 1.6, 0.02], 'a2*': ['a1*', 0.4, 1.36, 0.08], 'a3*': ['a2*', 0.5, 1.3, -0.18], 'sh*': ['a3*', 0.56, 1.3, -0.26], 'l1*': ['body', 0.12, 0.98, 0.03], 'l2*': ['l1*', 0.2, 0.55, 0.0], 'l3*': ['l2*', 0.2, 0.09, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.5, duty: 0.55, lift: 0.14, bob: 0.03, sway: 0.05, lean: 0.06, toe: 0.6 },
  carve(s, g) {
    s.on('chest').sweep((t) => (t > 0.75 ? 0x5b4038 : RED2), [[0, 0.98, 0.04, 0.17, 0.14], [0, 1.14, 0.03, 0.135, 0.115], [0, 1.4, 0.0, 0.185, 0.14], [0, 1.58, 0.02, 0.17, 0.115], [0, 1.68, 0, 0.06, 0.06], [0, 1.76, -0.02, 0.055]], { n: 10, steps: 1, even: true, skin: ['body', 0.1, 0.35, 'chest'] });
    s.on('chest'); s.both((k) => { s.slab([0.08, 1.56, -0.1], [0.02, -0.24, -0.02], [0.35, 0.1, -1], 0.17, 0.035, 4 + k, GILDED); for (let i = 0; i < 4; i++) s.leaf(i % 2 ? RED : IVORY, [0.12 + i * 0.03, 1.62, -0.05 + i * 0.04], [0.16, -0.12 - 0.03 * i, -0.06 + i * 0.05], [0.5, 1, -0.2], 0.13, 0.03, i % 2 ? RED2 : IVORY2, 0.1); }); crest(s, 0.07, [0, 1.5, -0.155], [0, 0, 0], CORE);
    // Váy lông nhiều tầng, đai sọc
    s.on('body'); checker(s, 0.15, 0.1, 0.028, [0, 1.08, 0.035], [0, 0, 0], 12, [1.1, 1, 0.95]); crest(s, 0.09, [0, 1.08, -0.14], [0, 0, 0], GILT); skirt(s, [0, 1.06, 0.03], 0.15, 0.68, 10, [RED2, RED, PLUME], 0.14, 0, TAU, 0.5); skirt(s, [0, 1.07, 0.03], 0.17, 0.44, 8, [IVORY, IVORY2], 0.16, 0.5, 5.78, 0.6); s.leaf(GOLD, [0, 1.03, -0.15], [0, -0.52, -0.12], [0, 0.2, -1], 0.13, 0.035, BRONZE, 0.7);
    // Mặt nạ vàng, vầng mặt trời, dải tóc đỏ
    s.on('head').sweep(PLUME, [[0, 1.72, 0.0, 0.07, 0.08], [0, 1.85, 0.0, 0.115, 0.125], [0, 1.97, 0.01, 0.09, 0.1], [0, 2.02, 0.02, 0.03]], { n: 8, steps: 1, even: true }); s.sweep((t) => (t < 0.35 ? 0xa8814a : 0xc49a58), [[0, 1.985, -0.06, 0.07, 0.045], [0, 1.9, -0.09, 0.1, 0.055], [0, 1.8, -0.1, 0.075, 0.05], [0, 1.735, -0.095, 0.02, 0.025]], { n: 8, steps: 1, flat: true, even: true }); s.leaf(GILT, [0, 1.9, -0.14], [0, -0.075, -0.025], [0, 0.3, -1], 0.03, 0.03, GOLD, 0.6); s.gem(RED, 0.026, 0.012, 0.012, [0, 1.79, -0.152]);
    s.hoop(GOLD, 0.17, 0.025, 0.025, [0, 1.93, 0.05], [Math.PI / 2, 0, 0], 12); for (let i = 0; i < 9; i++) { const a = -0.3 + (i / 8) * (Math.PI + 0.6), c = Math.cos(a), d = Math.sin(a), l = i % 2 ? 0.1 : 0.17; s.sweep((t) => (t > 0.5 ? GILT : GOLD), [[c * 0.19, 1.93 + d * 0.19, 0.05, 0.026, 0.012], [c * (0.19 + l), 1.93 + d * (0.19 + l), 0.05, 0.002]], { n: 4, steps: 1, flat: true, even: true, side: [-d, c, 0], open: true }); }
    s.both(() => { s.gem(BLACK, 0.03, 0.015, 0.012, [0.042, 1.885, -0.143], [0, -0.4, 0.25]); g.on('head').gem(0xffffff, 0.022, 0.009, 0.012, [0.043, 1.885, -0.15], [0, -0.4, 0.25]); cloth(s, (t) => (t > 0.6 ? RED2 : RED), [[0.1, 1.86, 0.06], [0.17, 1.72, 0.14], [0.2, 1.5, 0.2], [0.26, 1.34, 0.28]], (t) => 0.03 * (1.1 - t * 0.8), [1, 0, 0.3]);
      // Tay thon, vòng vàng; chân chim giáp ống
      s.limb(0x5b4038, 'a1', 'a2', 'a3', [0.055, 0.05, 0.038, 0.036, 0.028], { n: 6, steps: 1 }); s.on('a2').band(GOLD, 0.036, 0.08, 0.014, [0.46, 1.325, -0.08], [1.4, 0, -0.3], 7); s.on('a3').lump(0x5b4038, [0.51, 1.3, -0.205], [0.032, 0.035, 0.04], [0, 0, 0], 0.1, 0);
      s.limb((t) => (t < 0.5 ? RED2 : LEG), 'l1', 'l2', 'l3', [0.095, 0.08, 0.055, 0.045, 0.036], { n: 6, steps: 1 }); s.on('l2').slab([0.2, 0.54, -0.05], [0, -0.3, 0.05], [0.2, 0.1, -1], 0.13, 0.03, 41, GOLDEN); talon(s, 'l3', 0.19);
      // Khiên lông: vành lông đỏ, vòng lông ngà, giữa là huy hiệu Mắt Khe vàng (mặt quay −Z)
      s.on('sh'); const X0 = 0.56, Y0 = 1.3, Z0 = -0.26; for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU, c = Math.cos(a), d = Math.sin(a); s.leaf(i % 2 ? RED : 0xa02a20, [X0 + c * 0.17, Y0 + d * 0.17, Z0 + 0.012], [c * 0.25, d * 0.25, 0.05], [c * 0.1, d * 0.1, -1], 0.17, 0.02, i % 2 ? RED2 : RED, 0.3); } s.lathe([[0, 0.02], [0.2, 0.015], [0.235, -0.01], [0, -0.02]], 13, [BRONZE, IVORY, IVORY2], [X0, Y0, Z0 - 0.015], [-Math.PI / 2, 0, 0]); crest(s, 0.2, [X0, Y0, Z0 - 0.045], [0, 0, 0], BRONZE, GOLD); s.lathe([[0.075, 0], [0.06, 0.04], [0, 0.055]], 8, [GILT, GOLD], [X0, Y0, Z0 - 0.05], [-Math.PI / 2, 0, 0]); });
    // Chốt sáng: chỉ hiện khi hai khiên khép
    g.on('latch').lathe([[0, -0.05], [0.11, -0.03], [0.125, 0.0], [0.07, 0.06], [0, 0.075]], 10, [0xff9040, 0xffffff, 0xffffff, 0xfff0d0], [0, 1.36, -0.64], [-Math.PI / 2, 0, 0]); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; flame(g, [Math.cos(a) * 0.1, 1.36 + Math.sin(a) * 0.1, -0.64], [Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.0], 0.035, LIT, i + 40, 0.1); }
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, shut = span(w, 0, 0.45), idle = Math.sin(b.t * 1.6 + b.seed * 9), calm = (1 - shut) * (1 - x);
    n.body.position.y += -0.05 * shut; n.body.rotation.y = 0.1 * idle * (1 - b.move) * calm; n.chest.rotation.set(0.02 * b.br + 0.08 * shut - 0.1 * x - 0.12 * b.H, st * 0.14 + 0.12 * idle * calm + 0.4 * b.B - 0.55 * b.H, 0.05 * idle * calm); n.head.rotation.set(-n.chest.rotation.x * 0.7, -(n.chest.rotation.y + n.body.rotation.y) * 0.8, -0.08 * idle * calm);
    const e = Math.max(0.001, shut * (1 + 0.08 * b.shake)); n.latch.scale.set(e, e, e); n.latch.rotation.z = b.t * 2.4;
    for (const k of [1, -1] as const) {
      const R = k > 0, wave = Math.sin(b.t * 1.6 + b.seed * 9 + (R ? 0 : Math.PI)) * 0.06 * calm, hit = R ? b.H : 0, back = R ? b.B : 0;
      r.reach(n, R ? 'a1R' : 'a1L', k * (0.52 - 0.3 * shut + 0.18 * x - 0.3 * hit + 0.1 * back), 1.32 + wave + 0.04 * shut + 0.1 * x + 0.25 * back, -0.16 - k * st * 0.08 - 0.26 * shut - 0.22 * x - 0.34 * hit + 0.2 * back, k * 0.8, -0.6, 0.4);
      const o = R ? n.shR : n.shL; r.spin(n, R ? 'a3R' : 'a3L', Q0); o.quaternion.copy(Q0.invert()); turn(o, 0.05, k * (-0.3 + 0.42 * shut - 0.3 * x + 0.4 * hit), k * (wave * 2 + 1.2 * shut + 5 * x));
    }
    F[0].x += 0.08 * shut; F[1].x -= 0.08 * shut;
  },
});

/** Gà Canh: gà trống than khổng lồ, cổ họng là kèn đồng, mào lửa bùng khi hít hơi gáy; mào là vùng ngắt. */
const gaCanh = species({
  hex: DAWN, idle: 1.35, reach: 1.6,
  bones: { body: ['', 0, 1.5, 0.18], neck: ['body', 0, 1.86, -0.32], head: ['neck', 0, 2.42, -0.56], jaw: ['head', 0, 2.36, -0.74], comb: ['head', 0, 2.62, -0.58], 'w1*': ['body', 0.48, 1.84, -0.06], 'w2*': ['w1*', 0.7, 1.42, 0.24], tail: ['body', 0, 1.84, 0.72], tail2: ['tail', 0, 2.4, 1.16], 'l1*': ['body', 0.27, 1.36, 0.2], 'l2*': ['l1*', 0.36, 0.8, 0.44], 'l3*': ['l2*', 0.36, 0.16, 0.06] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], gait: { stride: 1.95, duty: 0.56, lift: 0.26, bob: 0.035, sway: 0.06, lean: 0.06, toe: 0.5 },
  carve(s, g) {
    s.on('body').sweep(PLUME, [[0, 1.86, 0.82, 0.16, 0.16], [0, 1.66, 0.56, 0.38, 0.36], [0, 1.52, 0.16, 0.5, 0.48], [0, 1.58, -0.22, 0.47, 0.47], [0, 1.78, -0.46, 0.3, 0.32]], { n: 12, steps: 2, flute: 0.05, even: true });
    s.sweep((t) => (t < 0.5 ? PLUME : RED2), [[0, 1.68, -0.24, 0.36, 0.34], [0, 1.98, -0.4, 0.25, 0.25], [0, 2.26, -0.5, 0.17, 0.18], [0, 2.44, -0.56, 0.15, 0.15]], { n: 10, steps: 1, even: true, skin: ['body', 0.05, 0.35, 'neck'] });
    // Áo lông cổ đỏ vàng xoè hai tầng
    s.on('neck'); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, t = i % 2; if (Math.abs(Math.sin(a / 2)) < 0.2) continue; s.leaf(t ? RED : 0x9a6c30, [Math.sin(a) * 0.15, 2.32 - t * 0.16, -0.5 - Math.cos(a) * 0.14 + t * 0.06], [Math.sin(a) * 0.24, -0.48, -Math.cos(a) * 0.2 + 0.08], [Math.sin(a), 0.4, -Math.cos(a)], 0.2, 0.06, t ? RED2 : GOLD, 0.1); }
    // Giáp ngực đồng viền vàng, mặt trời, đai sọc
    s.on('body'); s.both((k) => { s.slab([0.17, 1.82, -0.58], [0.06, -0.46, 0.04], [0.45, 0.05, -1], 0.4, 0.07, 5 + k, GILDED); s.slab([0.36, 1.9, -0.36], [0.12, -0.42, 0.08], [1, 0.3, -0.5], 0.36, 0.07, 7 + k, GOLDEN); s.slab([0.16, 1.36, -0.5], [0.03, -0.3, 0.22], [0.4, -0.3, -1], 0.34, 0.06, 9 + k, NOBLE); vein(s, [[0.42, 1.46, -0.34], [0.5, 1.6, -0.1], [0.49, 1.42, 0.12], [0.46, 1.6, 0.36]], 0.022, F2); }); crest(s, 0.22, [0, 1.6, -0.7], [-0.05, 0, 0], CORE); g.on('body').gem(0xffffff, 0.1, 0.1, 0.07, [0, 1.6, -0.74]); checker(s, 0.485, 0.13, 0.04, [0, 1.53, 0.12], [Math.PI / 2 - 0.05, 0, 0], 16, [1.02, 1, 1]);
    for (let i = 0; i < 4; i++) s.slab([0, 1.98 - Math.abs(i - 1) * 0.02, -0.1 + i * 0.2], [0, 0.0 + i * 0.012, 0.28], [0, 1, 0.0], 0.44 - i * 0.03, 0.07, i + 21, i % 2 ? NOBLE : COAL);
    // Kèn đồng ở cổ họng: loe ra trước dưới mỏ, viền tia nắng
    s.on('neck').lathe([[0.075, 0], [0.09, 0.14], [0.13, 0.28], [0.24, 0.4], [0.25, 0.43], [0.2, 0.41], [0.1, 0.24], [0, 0.2]], 12, [BRONZE, GOLD, 0x9a6c30, GILT, GILT, 0x6a4124, F3], [0, 1.88, -0.5], [-1.42, 0, 0]); g.on('neck').at([0, 1.88, -0.5], [-1.42, 0, 0], () => { g.lathe([[0.16, 0.36], [0.08, 0.45], [0, 0.49]], 9, [0xffa060, 0xffffff]); }); s.band(GILT, 0.09, 0.04, 0.02, [0, 1.9, -0.64], [-1.42, 0, 0], 10); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, c = Math.cos(a), d = Math.sin(a); s.at([0, 1.88, -0.5], [-1.42, 0, 0], () => s.sweep(GILT, [[c * 0.235, 0.425, d * 0.235, 0.034, 0.014], [c * 0.34, 0.45, d * 0.34, 0.002]], { n: 4, steps: 1, flat: true, even: true, open: true, side: [-d, 0, c] })); }
    // Đầu: mỏ quặp vàng, tích đỏ, mắt cam
    s.on('head').sweep(RED2, [[0, 2.38, -0.5, 0.14, 0.14], [0, 2.5, -0.6, 0.165, 0.16], [0, 2.48, -0.74, 0.115, 0.11]], { n: 9, steps: 1, flat: true, even: true }); s.sweep((t) => (t < 0.7 ? GOLD : BONE), [[0, 2.48, -0.72, 0.095, 0.085], [0, 2.47, -0.9, 0.062, 0.062], [0, 2.38, -1.03, 0.03, 0.032], [0, 2.29, -1.05, 0.003]], { n: 7, steps: 1, flat: true, even: true }); s.on('jaw').sweep(0x8a5f2a, [[0, 2.39, -0.7, 0.075, 0.035], [0, 2.35, -0.86, 0.045, 0.026], [0, 2.34, -0.94, 0.004]], { n: 6, steps: 1, flat: true, even: true });
    s.both(() => { s.on('head').gem(BLACK, 0.056, 0.038, 0.022, [0.125, 2.53, -0.69], [0.05, -0.85, 0.3]); g.on('head').gem(0xffffff, 0.04, 0.023, 0.02, [0.132, 2.53, -0.7], [0.05, -0.85, 0.3]); s.leaf(BLACK, [0.05, 2.585, -0.77], [0.15, 0.06, 0.17], [0.3, 0.9, -0.6], 0.06, 0.045, RED2, 0.1); s.leaf(0xa42a20, [0.06, 2.4, -0.72], [0.02, -0.26, -0.02], [0.5, 0, -1], 0.12, 0.07, RED, 0.7); });
    // Mào lửa năm ngọn (vùng ngắt)
    s.on('head').sweep(RED, [[0, 2.6, -0.76, 0.03, 0.05], [0, 2.66, -0.58, 0.04, 0.06], [0, 2.58, -0.4, 0.03, 0.05]], { n: 6, steps: 1, flat: true, even: true }); g.on('comb'); for (let i = 0; i < 5; i++) flame(g, [0, 2.62 + (i === 2 ? 0.03 : 0), -0.76 + i * 0.09], [0, [0.24, 0.32, 0.36, 0.31, 0.22][i], -0.02 + i * 0.055], [0.07, 0.085, 0.09, 0.085, 0.07][i], LIT, i + 61, 0.08);
    // Cánh than nhiều lớp, ngọn cháy
    s.both((k) => {
      s.on('w1').sweep(PLUME2, [[0.4, 1.94, -0.2, 0.11, 0.12], [0.55, 1.78, 0.0, 0.1, 0.15], [0.68, 1.5, 0.2, 0.075, 0.11]], { n: 7, steps: 1, even: true }); s.slab([0.42, 2.04, -0.12], [0.24, -0.26, 0.1], [0.8, 0.9, -0.1], 0.38, 0.06, 31 + k, GOLDEN); for (let i = 0; i < 4; i++) s.leaf(i % 2 ? PLUME : PLUME2, [0.54 + i * 0.03, 1.82 - i * 0.07, -0.16 + i * 0.12], [0.1, -0.46 - 0.05 * rnd(i, k), 0.18], [1, 0.2, 0], 0.22, 0.05, RED2, 0.2);
      s.on('w2'); for (let i = 0; i < 6; i++) { const l = 0.62 - i * 0.04; s.leaf(i % 2 ? PLUME2 : PLUME, [0.7 - i * 0.005, 1.5 - i * 0.02, 0.02 + i * 0.07], [0.08 - i * 0.01, -l, 0.18 + i * 0.07], [1, 0.1, -0.1], 0.17, 0.035, i % 2 ? F3 : F2, 0.1); }
      s.limb((t) => (t < 0.45 ? PLUME : LEG), 'l1', 'l2', 'l3', [[0.2, 0.24], [0.15, 0.17], 0.085, 0.07, 0.07], { n: 8, steps: 1 }); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; s.on('l1').leaf(i % 2 ? PLUME2 : PLUME, [0.33 + Math.sin(a) * 0.1, 1.1, 0.32 - Math.cos(a) * 0.12], [Math.sin(a) * 0.04, -0.34, 0.06], [Math.sin(a), 0.1, -Math.cos(a)], 0.2, 0.05, RED2, 0.1); }
      s.on('l2').slab([0.36, 0.72, 0.31], [0, -0.42, -0.24], [0.15, 0.4, -1], 0.2, 0.05, 51 + k, GOLDEN); s.band(GOLD, 0.075, 0.07, 0.026, [0.36, 0.34, 0.165], [0.53, 0, 0], 8); s.band(GOLD, 0.085, 0.06, 0.026, [0.36, 0.7, 0.385], [0.53, 0, 0], 8); s.sweep(BONE, [[0.36, 0.42, 0.24, 0.035], [0.35, 0.44, 0.38, 0.02], [0.35, 0.5, 0.46, 0.002]], { n: 4, steps: 1, flat: true, even: true }); talon(s, 'l3', 0.4);
    });
    // Đuôi liềm: lông than dài cong, mép rực
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.2, h = 1 - Math.abs(i - 4) * 0.1, q = Math.sin(a); s.on('tail').sweep((t) => (t < 0.7 ? (i % 2 ? PLUME : PLUME2) : i % 2 ? F2 : F3), [[q * 0.12, 1.86, 0.72, 0.05, 0.03], [q * 0.4, 1.95 + 0.42 * h, 0.98, 0.085, 0.02], [q * 0.65, 1.95 + 0.66 * h, 1.24, 0.085, 0.018], [q * 0.85, 1.9 + 0.44 * h, 1.48, 0.05, 0.014], [q * 0.95, 1.86 + 0.1 * h, 1.56, 0.003]], { n: 4, steps: 1, flat: true, even: true, side: [Math.cos(a), 0, -0.3 * q], skin: ['tail', 0.2, 0.5, 'tail2'] }); }
  },
  light: (b) => 1.3 + 0.1 * b.br + b.W * (1.4 + 0.9 * Math.sin(b.t * 20) * b.W) + b.X * 1.9 + b.H * 0.5,
  pose(n, b, F) {
    const w = b.W, x = b.X, step = Math.sin(b.ph * 2) * b.move, peck = b.H, wide = Math.max(0.85 * w, x); n.body.position.y += 0.03 * w + 0.04 * x - 0.06 * peck; n.body.position.z += 0.02 * w - 0.08 * x - 0.16 * peck + 0.08 * b.B; turn(n.body, 0.03 * w + 0.24 * x + 0.1 * b.B - 0.3 * peck, 0, 0);
    // Hít hơi: rụt cổ ưỡn ngực; gáy: vươn cổ, mỏ mở
    n.neck.rotation.set(0.02 * b.br + 0.1 * step - 0.06 * w - 0.12 * x + 0.35 * b.B - 0.75 * peck - 0.05 * b.run, Math.sin(b.t * 0.7 + b.seed * 9) * 0.22 * (1 - b.move) * (1 - w), 0); n.neck.position.z += -0.05 * step; n.head.rotation.set(-n.neck.rotation.x * 0.8 - n.body.rotation.x * 0.6 + 0.25 * w + 0.4 * x + 0.2 * peck, Math.sin(b.t * 1.9 + b.seed * 4) * 0.12 * (1 - w), 0); n.jaw.rotation.x = -0.06 - 0.12 * w - 0.55 * x - 0.35 * peck;
    const e = 1 + 0.03 * b.br + 0.28 * w + 0.2 * x + 0.05 * b.shake; n.comb.scale.set(1 + 0.3 * w, e, 1 + 0.12 * w); n.comb.rotation.x = 0.06 * Math.sin(b.t * 7) - 0.25 * b.run;
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L; p.rotation.set(-0.1 * wide, k * (-0.15 * wide + 0.35 * peck), k * (0.04 + 0.03 * b.br + 0.06 * Math.abs(step) + 0.75 * wide + 0.4 * b.B + 0.05 * b.shake)); q.rotation.set(0, -k * 0.2 * wide, k * (0.02 + 0.5 * wide + 0.3 * b.B)); }
    n.tail.rotation.set(0.05 * step + 0.12 * w - 0.12 * x - 0.15 * b.run, Math.sin(b.t * 1.3 + b.seed * 5) * 0.08, 0); n.tail2.rotation.set(Math.sin(b.t * 1.8) * 0.06 - 0.15 * b.run + 0.12 * w, Math.sin(b.t * 1.3 - 0.8) * 0.1, 0); F[0].z -= 0.08 * w * (1 - b.move); F[1].z += 0.08 * w * (1 - b.move);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { dau_n1: gaThan, dau_n2: veNhat, dau_v1: hacTien, dau_v2: vuCong, dau_e: gaCanh };
