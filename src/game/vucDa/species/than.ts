import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, checker, GILDED, GILT, GOLD, hot, IRON, mix, NOBLE, OCHRE, rnd, skirt, span, species, crest, turn, vein, WORN, type Carve, type P3, type Tone } from './khungB';

/** Đàn của Thân: da than nâu, bờm vàng rơm, giáp vàng chạm, ròng rọc, xích và quả cân của mỏ; ánh hổ phách. */
const HIDE = 0x3a302f, FUR = 0x4a3a34, FUR2 = 0x654c3e, MANE = 0xc4882c, FACE = 0x965c42, PELT = 0x54433b, PELT2 = 0x7c5f4c, LEATHER = 0x4a3428, BRONZE = 0x7a4a26, YEL = 0x9a7426, YEL2 = 0x6b4f1e, RED = 0x7c1d1a, BONE = 0xd8c9a4, STEEL = 0x3b3c44;
const AMBER = 0xffae2a, CORE = hot(0xffb63a, 1.7), LINE = hot(0xff9a1e, 1.4);
/** Vàng chạm sáng của tinh nhuệ. */
const GOLDEN: Tone = { face: [0x8a5f2a, 0x9a6c30, 0x74501f], edge: [GILT, GILT, GOLD], side: 0x2f2115 };
const A = new THREE.Vector3(), Q0 = new THREE.Quaternion();

/** Đầu khỉ quanh gốc sọ: `k` cỡ, `fur` lông sọ, `skin` da mặt. */
function ape(s: Carve, g: Carve, at: P3, k: number, fur: number, skin: number, brow = 0x2a2020) {
  s.on('head'); g.on('head'); s.at(at, [0, 0, 0], () => g.at(at, [0, 0, 0], () => {
    s.sweep(fur, [[0, -0.1, 0.1, 0.11, 0.1], [0, 0.04, 0.06, 0.165, 0.165], [0, 0.12, -0.03, 0.15, 0.13], [0, 0.13, -0.11, 0.09, 0.06]], { n: 9, steps: 1, even: true });
    s.sweep(skin, [[0, 0.1, -0.1, 0.105, 0.07], [0, 0.0, -0.13, 0.125, 0.08], [0, -0.09, -0.16, 0.09, 0.085], [0, -0.16, -0.16, 0.05, 0.05]], { n: 7, steps: 1, flat: true, even: true }); s.lump(skin, [0, -0.08, -0.225], [0.078, 0.05, 0.055], [0, 0, 0], 0.06, 0);
    s.both(() => s.sweep(brow, [[0.0, 0.058, -0.212, 0.016], [0.06, 0.082, -0.2, 0.02], [0.13, 0.108, -0.135, 0.008]], { n: 4, steps: 1, flat: true, even: true, open: true })); s.gem(BLACK, 0.058, 0.02, 0.024, [0, -0.118, -0.25], [0, 0, 0]);
    s.both(() => { s.gem(BLACK, 0.042, 0.03, 0.016, [0.055, 0.032, -0.203], [0, -0.3, 0.25]); g.gem(0xffffff, 0.031, 0.019, 0.018, [0.056, 0.032, -0.212], [0, -0.3, 0.25]); s.lump(skin, [0.17, 0.02, 0.01], [0.022, 0.055, 0.045], [0, 0.3, 0], 0.08, 0); s.leaf(BONE, [0.038, -0.105, -0.262], [0.004, -0.05, -0.004], [0, 0, -1], 0.024, 0.018); for (let i = 0; i < 2; i++) s.leaf(i ? MANE : FUR2, [0.125 - i * 0.02, 0.05 - i * 0.07, -0.085], [0.1 - i * 0.03, -0.1 - i * 0.05, 0.06], [0.8, 0.2, -0.7], 0.11, 0.04, FUR2, 0.05); s.gem(BLACK, 0.011, 0.011, 0.008, [0.02, -0.06, -0.272], [0, 0, 0], 4); });
  }, k), k);
}

const nail = (s: Carve, at: P3, d: P3, hex = WORN, r = 0.013) => s.sweep(hex, [[at[0] + d[0], at[1] + d[1], at[2] + d[2], r * 1.9], [at[0] + d[0] * 0.86, at[1] + d[1] * 0.86, at[2] + d[2] * 0.86, r], [...at, 0.002]], { n: 4, steps: 1, flat: true, even: true });
/** Khỉ Đinh: khỉ nhỏ lanh lẹ, túi đinh sáng đeo hông, giơ túi lên lắc rồi vãi đinh; túi là vùng ngắt. */
const khiDinh = species({
  hex: AMBER, idle: 1.15, reach: 0.9,
  bones: { body: ['', 0, 0.46, 0.08], chest: ['body', 0, 0.6, 0.04], head: ['chest', 0, 0.82, -0.08], 'a1*': ['chest', 0.16, 0.74, -0.01], 'a2*': ['a1*', 0.3, 0.55, 0.05], 'a3*': ['a2*', 0.24, 0.37, -0.14], bag: ['chest', 0, 0.62, -0.2], tail: ['body', 0, 0.44, 0.18], tail2: ['tail', 0, 0.7, 0.44], 'l1*': ['body', 0.1, 0.44, 0.08], 'l2*': ['l1*', 0.22, 0.29, -0.07], 'l3*': ['l2*', 0.19, 0.07, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.4, lift: 0.13, bob: 0.06, sway: 0.06, lean: 0.3, toe: 0.6 },
  carve(s, g) {
    s.on('chest').sweep(FUR, [[0, 0.4, 0.12, 0.1, 0.09], [0, 0.55, 0.05, 0.125, 0.115], [0, 0.7, -0.01, 0.16, 0.125], [0, 0.8, -0.05, 0.09, 0.09]], { n: 9, steps: 1, flute: 0.05, even: true, skin: ['body', 0.1, 0.45, 'chest'] }); s.lump(FACE, [0, 0.64, -0.075], [0.09, 0.1, 0.06], [0.2, 0, 0], 0.06, 0);
    s.sweep(LEATHER, [[-0.13, 0.78, -0.03, 0.022, 0.012], [0, 0.66, -0.145, 0.022, 0.012], [0.12, 0.5, -0.05, 0.022, 0.012]], { n: 4, steps: 1, flat: true, even: true }); s.both((k) => s.slab([0.09, 0.8, -0.03], [0.14, -0.05, 0], [0.5, 1, -0.2], 0.15, 0.028, 5 + k, GILDED));
    s.on('body'); checker(s, 0.118, 0.055, 0.016, [0, 0.47, 0.085], [0.25, 0, 0], 10); skirt(s, [0, 0.46, 0.09], 0.11, 0.2, 6, [YEL, YEL2], 0.1, 0.6, 5.68, 0.6);
    s.on('head'); ape(s, g, [0, 0.92, -0.12], 1, FUR, FACE); checker(s, 0.158, 0.035, 0.016, [0, 1.005, -0.085], [-0.35, 0, 0], 10); for (let i = 0; i < 3; i++) s.leaf(MANE, [(i - 1) * 0.05, 1.04, -0.12], [(i - 1) * 0.05, 0.1 - Math.abs(i - 1) * 0.03, 0.1], [0, 1, -0.6], 0.07, 0.03, FUR2, 0.05);
    s.on('tail').sweep((t) => (t > 0.75 ? MANE : FUR), [[0, 0.44, 0.16, 0.036], [0, 0.48, 0.36, 0.03], [0, 0.7, 0.48, 0.028], [0, 0.92, 0.4, 0.028], [0, 0.93, 0.27, 0.026], [0, 0.84, 0.25, 0.014]], { n: 5, steps: 1, even: true, skin: ['tail', 0.3, 0.55, 'tail2'] });
    // Túi đinh: ruột sáng, đai da khoá vàng, đinh thò miệng túi
    g.on('bag').lathe([[0.03, -0.095], [0.08, -0.08], [0.094, -0.01], [0.07, 0.065]], 8, [0xffa050, 0xffffff, 0xffd890], [0, 0.6, -0.2], [0, 0, 0], true, [1.15, 1, 0.8]); g.lathe([[0.07, 0], [0, 0.01]], 8, 0xffffff, [0, 0.665, -0.2], [0, 0, 0], true, [1.15, 1, 0.8]);
    s.on('bag'); for (const x of [-0.05, 0.05]) s.sweep(LEATHER, [[x, 0.665, -0.2, 0.014, 0.012], [x, 0.61, -0.282, 0.014, 0.012], [x, 0.52, -0.262, 0.014, 0.012], [x, 0.5, -0.2, 0.014, 0.012]], { n: 4, steps: 1, flat: true, even: true, open: true }); s.box(GOLD, 0.045, 0.04, 0.018, [0, 0.6, -0.282], [0, 0, 0], GILT); for (let i = 0; i < 4; i++) nail(s, [(i - 1.5) * 0.03, 0.63, -0.2], [(i - 1.5) * 0.025, 0.12, (i % 2) * 0.05 - 0.03]);
    s.both(() => { s.limb(FUR, 'a1', 'a2', 'a3', [0.055, 0.05, 0.036, 0.04, 0.026], { n: 5, steps: 1 }); s.on('a2').band(GOLD, 0.034, 0.05, 0.014, [0.255, 0.425, -0.08], [0.85, 0, 0.2], 7); s.on('a3').lump(FACE, [0.24, 0.345, -0.16], [0.032, 0.035, 0.04], [0, 0, 0], 0.1, 0); s.leaf(FACE, [0.24, 0.345, -0.17], [0, -0.05, -0.05], [0, 0.5, -1], 0.055, 0.025);
      s.limb(FUR, 'l1', 'l2', 'l3', [[0.07, 0.085], 0.062, 0.042, 0.034, 0.028], { n: 5, steps: 1 }); s.on('l3').sweep(FACE, [[0.19, 0.07, 0.12, 0.03], [0.195, 0.035, 0.03, 0.038, 0.03], [0.205, 0.02, -0.1, 0.042, 0.018]], { n: 5, steps: 1, flat: true, even: true }); });
    s.on('a3R'); for (let i = 0; i < 3; i++) nail(s, [0.24 + (i - 1) * 0.04, 0.3, -0.27], [(1 - i) * 0.025, 0.05, 0.12], WORN, 0.011);
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.4), rat = Math.sin(b.t * 34) * w;
    n.body.position.y += -0.05 * w + 0.1 * x - 0.03 * b.B; n.body.position.z += 0.05 * w - 0.1 * x - 0.12 * b.H; n.chest.rotation.set(0.03 * b.br + 0.12 * w - 0.3 * x - 0.2 * b.H + 0.1 * b.B, st * 0.15 + 0.35 * w - 0.6 * x + 0.4 * b.B - 0.5 * b.H, 0);
    n.head.rotation.set(-n.chest.rotation.x * 0.7 - n.body.rotation.x * 0.9, -n.chest.rotation.y * 0.8 + Math.sin(b.t * 1.9 + b.seed * 12) * 0.4 * (1 - b.move) * (1 - w), Math.sin(b.t * 1.3) * 0.12 * (1 - w)); n.tail.rotation.set(0.35 * b.run - 0.2 * w, Math.sin(b.t * 2.2 + b.seed * 5) * 0.3, 0); n.tail2.rotation.set(-0.3 * b.run + Math.sin(b.t * 2.7) * 0.15, Math.sin(b.t * 2.2 - 0.9) * 0.4, 0);
    // Túi: đeo hông phải; niệm thì tay trái giơ ra trước mặt lắc
    n.bag.position.x += mix(0.14, -0.04 + rat * 0.02, up); n.bag.position.y += mix(-0.1, 0.1 + rat * 0.035, up); n.bag.position.z += mix(0.16 + 0.02 * st, -0.17, up); n.bag.rotation.set(-0.15 * up, mix(-1.2, 0, up), rat * 0.22 + st * 0.12);
    r.point(n, 'bag', [-0.02, 0.69, -0.2], A); r.reach(n, 'a1L', mix(-0.26 - st * 0.02, A.x, up), mix(0.4 + 0.02 * b.br + 0.05 * b.run, A.y, up), mix(-0.12 + st * 0.2, A.z, up), -0.8, -0.3, 0.6);
    const back = Math.max(w, b.B), hit = Math.max(x, b.H); r.reach(n, 'a1R', 0.25 + 0.06 * back - 0.12 * hit, 0.4 + 0.42 * back + 0.3 * hit + 0.05 * b.run, -0.12 - st * 0.2 + 0.24 * back - 0.32 * hit, 0.9, -0.2, 0.5);
    for (let i = 0; i < 2; i++) F[i].air = x * 0.8;
  },
});

const WING: [number, number][] = [[0, -0.02], [0.2, -0.085], [0.6, -0.105], [0.82, -0.01], [0.68, 0.09], [0.22, 0.09]];
/** Chuồn Máy: chuồn chuồn đồng chạy bánh răng, cặp cánh sau sáng rực khi sắp bổ; cặp cánh sau là vùng ngắt. */
const chuon = species({
  hex: AMBER, idle: 1.0, reach: 1, fly: true, fall: 0.22,
  bones: { body: ['', 0, 0.5, 0], head: ['body', 0, 0.53, -0.22], ab1: ['body', 0, 0.5, 0.2], ab2: ['ab1', 0, 0.47, 0.5], 'w1*': ['body', 0.07, 0.62, -0.08], 'w2*': ['body', 0.07, 0.61, 0.1], 'c*': ['body', 0.07, 0.42, -0.04] },
  carve(s, g) {
    s.on('body').sweep(BRONZE, [[0, 0.5, -0.24, 0.055, 0.06], [0, 0.53, -0.1, 0.115, 0.12], [0, 0.52, 0.09, 0.105, 0.11], [0, 0.5, 0.22, 0.055, 0.06]], { n: 8, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.slab([0, 0.63 - Math.abs(i - 1) * 0.02, -0.2 + i * 0.12], [0, 0.0, 0.16], [0, 1, -0.2], 0.17, 0.03, i + 3, i === 1 ? GOLDEN : NOBLE);
    s.both(() => { s.on('body'); crest(s, 0.085, [0.115, 0.52, 0.0], [0, -Math.PI / 2, 0], CORE); s.bolt(WORN, 0.018, 0.015, [0.09, 0.57, -0.16], [0, Math.PI / 2, 0]);
      // Đầu và mắt kép
      s.on('head').lump(IRON, [0.03, 0.52, -0.3], [0.06, 0.065, 0.075], [0, 0, 0], 0.06, 0); g.on('head').lathe([[0.066, 0], [0.056, 0.035], [0, 0.056]], 8, [0xffc870, 0xffffff], [0.062, 0.545, -0.31], [-1.0, 0, -0.95]); s.band(GOLD, 0.064, 0.022, 0.014, [0.057, 0.542, -0.306], [-1.0, 0, -0.95], 8); s.sweep(WORN, [[0.03, 0.48, -0.35, 0.02], [0.06, 0.44, -0.41, 0.015], [0.015, 0.42, -0.44, 0.002]], { n: 4, steps: 1, flat: true, even: true }); s.sweep(GOLD, [[0.025, 0.58, -0.33, 0.01], [0.06, 0.66, -0.42, 0.007], [0.09, 0.67, -0.5, 0.002]], { n: 4, steps: 1, even: true });
      // Cánh trước kính mờ viền vàng, cánh sau phát sáng
      s.on('w1').panel(WING, 0.014, [0.08, 0.62, -0.1], [-Math.PI / 2, 0.16, 0.12], 0x8f8874, 0x5e5848, 0.2); s.trim(WING, 0.03, 0.012, [0.08, 0.62, -0.1], [-Math.PI / 2, 0.16, 0.12], GOLD);
      g.on('w2').panel(WING, 0.014, [0.08, 0.6, 0.1], [-Math.PI / 2, 0.06, -0.2], 0xffffff, 0xff9a40, 0.2); s.on('w2').trim(WING, 0.03, 0.012, [0.08, 0.6, 0.1], [-Math.PI / 2, 0.06, -0.2], GOLD);
      s.on('c'); for (let i = 0; i < 3; i++) s.sweep(STEEL, [[0.07, 0.44, -0.12 + i * 0.09, 0.016], [0.15, 0.38, -0.16 + i * 0.11, 0.013], [0.11, 0.26, -0.18 + i * 0.13, 0.01], [0.13, 0.21, -0.23 + i * 0.13, 0.002]], { n: 4, steps: 1, flat: true, even: true });
    });
    s.on('ab1').sweep((t) => (Math.floor(t * 8) % 2 ? OCHRE : BLACK), [[0, 0.5, 0.2, 0.056], [0, 0.505, 0.36, 0.05], [0, 0.475, 0.54, 0.043], [0, 0.42, 0.72, 0.036], [0, 0.36, 0.86, 0.022]], { n: 7, steps: 2, flat: true, even: true, skin: ['ab1', 0.35, 0.6, 'ab2'] }); s.band(GOLD, 0.05, 0.03, 0.014, [0, 0.505, 0.3], [Math.PI / 2, 0, 0], 7); s.on('ab2').band(GOLD, 0.041, 0.03, 0.014, [0, 0.47, 0.56], [1.8, 0, 0], 7); s.sweep(WORN, [[0, 0.38, 0.84, 0.026], [0, 0.31, 0.95, 0.018], [0, 0.3, 1.02, 0.002]], { n: 5, steps: 1, flat: true, even: true });
  },
  light: (b) => 0.95 + 0.1 * b.br + b.W * 2.4 + b.X * 1.6 + b.H * 0.5 + Math.abs(b.shake) * 0.5,
  pose(n, b) {
    const w = b.W, x = b.X, f = b.t * 1.7 + b.seed * 11, calm = 1 - w, buzz = b.t * (44 + 20 * w), fold = span(b.dead, 0, 0.5), live = 1 - fold;
    n.body.position.y += Math.sin(f) * 0.05 * calm + 0.14 * w - 0.16 * x - 0.08 * b.H; n.body.position.x += Math.sin(f * 0.7) * 0.05 * calm; n.body.position.z += 0.14 * w - 0.25 * x + 0.08 * b.B - 0.22 * b.H;
    turn(n.body, -0.22 * b.run - 0.12 * b.move + 0.62 * w - 0.55 * x + 0.35 * b.B - 0.35 * b.H, 0, Math.sin(f * 0.9) * 0.1 * calm + b.shake * 0.05); n.head.rotation.set(-n.body.rotation.x * 0.8, Math.sin(b.t * 1.4 + b.seed * 4) * 0.35 * calm * (1 - b.move), 0);
    n.ab1.rotation.set(-0.12 + Math.sin(f * 1.3) * 0.08 - 0.45 * w + 0.4 * x + 0.12 * b.run - 0.5 * b.H, Math.sin(f) * 0.1, 0); n.ab2.rotation.set(-0.15 + Math.sin(f * 1.3 - 0.8) * 0.12 - 0.5 * w + 0.4 * x - 0.5 * b.H, Math.sin(f - 0.8) * 0.12, 0);
    // Cánh trước đập nhanh; lấy đà: cặp cánh sau dựng đứng rực sáng, nổ thì quạt sập xuống
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L, c = k > 0 ? n.cR : n.cL; p.rotation.set(0.32 * live, k * (0.1 - 0.3 * w + 0.35 * x), k * ((0.08 + Math.sin(buzz) * 0.32) * live - 0.25 * x - 0.5 * fold)); q.rotation.set((0.32 + 0.35 * w) * live, k * (-0.12 + 0.25 * w + 0.2 * x), k * ((0.05 + Math.sin(buzz + 1.5) * 0.32 * (1 - w)) * live + 0.72 * w + Math.sin(b.t * 60) * 0.05 * w - 0.4 * x - 0.35 * fold)); c.rotation.x = -0.4 * b.move + 0.12 * Math.sin(b.t * 2.3 + k) + 0.7 * b.B + 1.0 * b.H; }
  },
});

/** Đười Ươi Trống: đười ươi đeo trống da trước bụng, giơ dùi rồi nện hai nhịp; mặt trống là vùng ngắt. */
const trong = species({
  hex: AMBER, idle: 1.0, reach: 1.2,
  bones: { body: ['', 0, 0.94, 0.06], chest: ['body', 0, 1.25, 0.06], head: ['chest', 0, 1.72, -0.12], drum: ['chest', 0, 1.1, -0.3], 'a1*': ['chest', 0.4, 1.58, 0.02], 'a2*': ['a1*', 0.66, 1.2, 0.08], 'a3*': ['a2*', 0.54, 1.02, -0.3], 'l1*': ['body', 0.22, 0.86, 0.06], 'l2*': ['l1*', 0.36, 0.5, -0.06], 'l3*': ['l2*', 0.32, 0.13, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.4, duty: 0.6, lift: 0.13, bob: 0.03, sway: 0.09, lean: 0.06, toe: 0.4 },
  carve(s, g) {
    s.on('chest').sweep(PELT, [[0, 0.8, 0.08, 0.27, 0.25], [0, 1.0, 0.06, 0.41, 0.36], [0, 1.25, 0.05, 0.4, 0.32], [0, 1.5, 0.05, 0.42, 0.27], [0, 1.68, 0, 0.24, 0.2]], { n: 11, steps: 1, flute: 0.05, even: true, skin: ['body', 0.08, 0.35, 'chest'] });
    s.both((k) => { for (let i = 0; i < 4; i++) s.on('chest').leaf(i % 2 ? PELT2 : MANE, [0.26 + i * 0.03, 1.66 - i * 0.02, -0.12 + i * 0.1], [0.18, -0.3 - 0.06 * rnd(i, k), 0.0], [0.9, 0.7, 0], 0.22, 0.06, PELT, 0.1); s.slab([0.2, 1.72, 0.02], [0.28, -0.13, 0], [0.45, 1, -0.1], 0.32, 0.05, 12 + k, GILDED); s.on('body').leaf(PELT2, [0.3, 0.98, 0.05], [0.08, -0.34, 0.0], [1, 0.2, 0], 0.28, 0.07, PELT, 0.1);
      // Dây trống đỏ vắt vai
      s.on('chest').sweep(RED, [[0.26, 1.7, 0.02, 0.045, 0.02], [0.24, 1.58, -0.23, 0.045, 0.02], [0.2, 1.34, -0.32, 0.04, 0.02]], { n: 4, steps: 1, flat: true, even: true }); });
    for (let i = 0; i < 3; i++) s.on('chest').leaf(i % 2 ? PELT2 : PELT, [(i - 1) * 0.14, 1.6, 0.24], [(i - 1) * 0.05, -0.42, 0.12], [0, 0.4, 1], 0.24, 0.07, PELT2, 0.1);
    // Trống: tang sơn đỏ, vành vàng đinh tán, đai sọc, mặt da sáng gắn huy hiệu Mắt Khe
    s.on('drum').at([0, 1.1, -0.3], [-Math.PI / 2, 0, 0], () => { s.lathe([[0, -0.02], [0.26, -0.02], [0.315, 0.12], [0.315, 0.2], [0.27, 0.32]], 12, [LEATHER, RED, RED, RED]); s.lathe([[0.27, 0.27], [0.31, 0.28], [0.31, 0.335], [0.25, 0.345], [0.25, 0.325]], 12, [GOLD, GILT, GOLD, BRONZE]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; s.bolt(WORN, 0.02, 0.016, [Math.sin(a) * 0.31, 0.308, Math.cos(a) * 0.31], [0, a, 0]); } });
    checker(s, 0.316, 0.07, 0.014, [0, 1.1, -0.46], [-Math.PI / 2, 0, 0], 14); g.on('drum').lathe([[0.25, 0], [0, 0.02]], 12, 0xffffff, [0, 1.1, -0.63], [-Math.PI / 2, 0, 0], false); crest(s, 0.15, [0, 1.1, -0.652], [0, 0, 0], BRONZE, BRONZE); for (let i = 0; i < 3; i++) s.leaf(RED, [(i - 1) * 0.16, 0.84 + Math.abs(i - 1) * 0.05, -0.5], [0, -0.17, 0], [0, 0, -1], 0.06, 0.04, YEL, 0.7);
    s.on('body'); skirt(s, [0, 0.92, 0.06], 0.3, 0.38, 8, [YEL, YEL2, 0x7f5f20], 0.27, 0.5, 5.8, 0.4);
    s.on('head'); ape(s, g, [0, 1.88, -0.18], 1.25, PELT2, 0x463a3a); s.both(() => s.leaf(0x3b3030, [0.13, 1.96, -0.22], [0.1, -0.24, 0.04], [0.45, 0, -1], 0.17, 0.05, 0x463a3a, 0.6)); for (let i = 0; i < 5; i++) s.leaf(i % 2 ? MANE : PELT2, [(i - 2) * 0.07, 2.05 - Math.abs(i - 2) * 0.02, -0.2], [(i - 2) * 0.07, 0.17 - Math.abs(i - 2) * 0.04, 0.14], [0, 1, -0.6], 0.12, 0.05, PELT, 0.1); s.leaf(MANE, [0, 1.72, -0.34], [0, -0.22, 0.04], [0, 0, -1], 0.16, 0.05, PELT2, 0.1);
    s.both((k) => {
      s.limb(PELT, 'a1', 'a2', 'a3', [0.14, 0.14, 0.105, 0.1, 0.06], { n: 7, steps: 1, flute: 0.06 }); s.on('a2'); for (let i = 0; i < 3; i++) s.leaf(i % 2 ? MANE : PELT2, [0.68 - i * 0.04, 1.24 - i * 0.05, 0.1 - i * 0.12], [0.03, -0.3 - 0.05 * rnd(i, k), 0.08], [1, 0.1, 0.6 - i * 0.5], 0.17, 0.05, PELT, 0.1); s.band(GOLD, 0.068, 0.09, 0.022, [0.56, 1.05, -0.22], [1.15, 0, 0.3], 8); s.on('a3').lump(0x463a3a, [0.53, 1.0, -0.35], [0.06, 0.06, 0.07], [0, 0, 0], 0.1, 0);
      s.sweep(BRONZE, [[0.6, 0.9, -0.3, 0.024], [0.5, 1.03, -0.39, 0.022], [0.32, 1.26, -0.54, 0.02]], { n: 5, steps: 1, even: true }); s.lump(0xb39a6c, [0.29, 1.3, -0.565], [0.072, 0.072, 0.072], [0, 0, 0], 0.04, 0); s.band(GOLD, 0.03, 0.03, 0.02, [0.34, 1.235, -0.525], [-0.55, 0, 0.6], 6);
      s.limb(PELT, 'l1', 'l2', 'l3', [[0.17, 0.19], [0.17, 0.18], 0.12, 0.105, 0.075], { n: 7, steps: 1, flute: 0.06 }); s.on('l2').leaf(PELT2, [0.36, 0.5, -0.13], [0.02, -0.28, 0.06], [0.2, 0.1, -1], 0.22, 0.05, PELT, 0.1); s.on('l3').band(GOLD, 0.078, 0.06, 0.02, [0.32, 0.17, 0.085], [-0.35, 0, 0], 8); s.sweep(0x463a3a, [[0.32, 0.12, 0.17, 0.07, 0.08], [0.33, 0.07, 0.02, 0.09, 0.07], [0.35, 0.036, -0.18, 0.09, 0.036]], { n: 6, steps: 1, flat: true, even: true });
    });
  },
  light: (b) => 0.95 + 0.08 * b.br + b.W * 1.9 + b.X * 2.2 + b.H * 0.5 + Math.abs(b.shake) * 0.4,
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.5), beat = Math.sin(b.t * 24) * x; n.body.position.z += 0.05 * w - 0.05 * x; n.chest.rotation.set(0.03 * b.br + 0.16 * up - 0.12 * x - 0.15 * b.H + 0.08 * b.B, st * 0.12 + 0.35 * b.B - 0.45 * b.H, st * 0.03); n.head.rotation.set(-n.chest.rotation.x * 0.6 + 0.16 * up - 0.12 * x, Math.sin(b.t * 0.8 + b.seed * 9) * 0.25 * (1 - b.move) * (1 - w) - n.chest.rotation.y * 0.6, 0); const e = 1 + 0.05 * x + 0.015 * b.shake; n.drum.scale.set(e, e, 1 - 0.06 * x);
    // Hai dùi giơ cao phô mặt trống rồi nện xuống so le
    r.reach(n, 'a1R', 0.54 + 0.06 * up - 0.02 * x + 0.05 * b.B - 0.25 * b.H, 1.06 + 0.02 * b.br + 0.98 * up - 0.02 * x + 0.14 * beat + 0.85 * b.B + 0.1 * b.H, -0.32 - st * 0.08 + 0.12 * up - 0.03 * x + 0.25 * b.B - 0.42 * b.H, 0.9, -0.5, 0.35); r.reach(n, 'a1L', -0.54 - 0.06 * up + 0.02 * x, 1.06 + 0.02 * b.br + 0.98 * up - 0.02 * x - 0.14 * beat, -0.32 + st * 0.08 + 0.12 * up - 0.03 * x, -0.9, -0.5, 0.35);
    for (let i = 0; i < 2; i++) F[i].x += (i ? -0.05 : 0.05) * w;
  },
});

/** Tượng Đối Trọng: tượng đầu trâu vác chồng quả cân, hai tay xích quả tạ kéo qua khoen ngực; khoen là vùng ngắt. */
const tuong = species({
  hex: AMBER, idle: 1.2, reach: 1.3,
  bones: { body: ['', 0, 1.02, 0.04], chest: ['body', 0, 1.35, 0.04], head: ['chest', 0, 1.82, -0.2], ring: ['chest', 0, 1.42, -0.3], 'a1*': ['chest', 0.44, 1.64, 0.02], 'a2*': ['a1*', 0.66, 1.26, 0.08], 'a3*': ['a2*', 0.6, 0.94, -0.1], 'wt*': ['a3*', 0.6, 0.86, -0.12], 'l1*': ['body', 0.2, 0.96, 0.04], 'l2*': ['l1*', 0.28, 0.55, -0.06], 'l3*': ['l2*', 0.26, 0.14, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.45, duty: 0.62, lift: 0.13, bob: 0.03, sway: 0.08, lean: 0.03, toe: 0.4 },
  carve(s, g) {
    const STONE = 0x4a4140;
    s.on('chest').sweep(STONE, [[0, 0.92, 0.05, 0.2, 0.17], [0, 1.12, 0.03, 0.24, 0.19], [0, 1.4, 0.0, 0.36, 0.25], [0, 1.62, 0.02, 0.4, 0.23], [0, 1.78, 0, 0.2, 0.18]], { n: 10, steps: 1, flat: true, even: true, skin: ['body', 0.08, 0.35, 'chest'] });
    s.both((k) => { s.on('chest').lump(0x564b48, [0.16, 1.54, -0.18], [0.17, 0.13, 0.09], [0, 0.25, 0], 0.07, 0); vein(s, [[0.05, 1.2, -0.18], [0.14, 1.3, -0.22], [0.1, 1.4, -0.26], [0.24, 1.52, -0.25]], 0.014, LINE); s.slab([0.24, 1.8, 0.0], [0.32, -0.15, 0], [0.45, 1, -0.1], 0.36, 0.06, 22 + k, GOLDEN);
      // Chồng quả cân trên lưng
      for (let i = 0; i < 3; i++) s.rod(i % 2 ? 0x4a4b53 : STEEL, 0.17 - i * 0.012, 0.11, [0.25, 1.56 + i * 0.125, 0.34], [0.08, 0, 0], 8, WORN); s.hoop(GOLD, 0.03, 0.02, 0.018, [0.25, 1.94, 0.37], [Math.PI / 2, 0, 0], 6); s.sweep(RED, [[0.25, 1.92, 0.2, 0.02, 0.012], [0.25, 1.68, 0.165, 0.02, 0.012], [0.25, 1.48, 0.17, 0.02, 0.012]], { n: 4, steps: 1, flat: true, even: true, open: true }); });
    s.on('chest').box(LEATHER, 0.72, 0.06, 0.34, [0, 1.47, 0.32], [0, 0, 0], BRONZE);
    s.on('body'); checker(s, 0.225, 0.12, 0.03, [0, 1.08, 0.04], [0, 0, 0], 12, [1, 1, 0.85]); crest(s, 0.1, [0, 1.08, -0.185], [0, 0, 0], CORE); skirt(s, [0, 1.04, 0.04], 0.21, 0.4, 7, [YEL, RED, YEL2], 0.18, 0.7, 5.58, 0.4); s.leaf(RED, [0, 1.02, -0.17], [0, -0.55, -0.03], [0, 0.1, -1], 0.19, 0.04, 0x541714, 0.8);
    // Khoen ngực: vòng sáng to, hai dây xích vòng qua
    g.on('ring').lathe([[0.1, -0.03], [0.155, -0.035], [0.165, 0.02], [0.13, 0.05], [0.095, 0.03], [0.1, -0.03]], 10, [0xffb060, 0xffffff, 0xffffff, 0xffd890, 0xffb060], [0, 1.42, -0.32], [-Math.PI / 2, 0, 0]); s.on('ring').bolt(GILT, 0.06, 0.04, [0, 1.42, -0.29], [0, Math.PI, 0]);
    s.both(() => { s.on('chest').chain(WORN, [[0.13, 1.47, -0.32], [0.3, 1.58, -0.27], [0.47, 1.7, -0.12]], 0.036, 4); s.on('a2').chain(WORN, [[0.68, 1.22, -0.06], [0.66, 1.08, -0.12], [0.62, 0.98, -0.2]], 0.032, 2); });
    // Đầu trâu: mõm có khoen vàng, sừng bịt vàng
    s.on('head').sweep(STONE, [[0, 1.8, -0.06, 0.14, 0.15], [0, 1.94, -0.18, 0.165, 0.16], [0, 1.86, -0.34, 0.125, 0.125], [0, 1.74, -0.45, 0.095, 0.08]], { n: 8, steps: 1, flat: true, even: true }); s.slab([0, 1.85, -0.45], [0, 0.18, 0.13], [0, 0.6, -1], 0.17, 0.035, 31, GOLDEN); s.hoop(GILT, 0.035, 0.018, 0.016, [0, 1.68, -0.51], [Math.PI / 2, 0, 0], 7); for (let i = 0; i < 3; i++) s.leaf(MANE, [(i - 1) * 0.06, 2.06, -0.16], [(i - 1) * 0.05, 0.03, 0.16], [0, 1, 0], 0.1, 0.05, FUR2, 0.1);
    s.both(() => { s.gem(BLACK, 0.042, 0.026, 0.018, [0.1, 1.915, -0.335], [0.1, -0.7, 0.3]); g.on('head').gem(0xffffff, 0.03, 0.015, 0.016, [0.106, 1.915, -0.345], [0.1, -0.7, 0.3]); s.gem(BLACK, 0.016, 0.014, 0.01, [0.045, 1.74, -0.525], [0.2, -0.3, 0], 5); s.sweep((t) => (t > 0.72 ? GILT : t > 0.2 ? BONE : 0x6a5a44), [[0.12, 2.0, -0.16, 0.062], [0.3, 2.02, -0.2, 0.056], [0.44, 2.12, -0.26, 0.042], [0.45, 2.3, -0.3, 0.004]], { n: 6, steps: 1, flat: true, even: true }); s.leaf(0x564b48, [0.14, 1.93, -0.14], [0.15, -0.06, 0.02], [0, 0.3, -1], 0.09, 0.04, STONE, 0.2);
      // Tay, quả tạ xích
      s.limb(STONE, 'a1', 'a2', 'a3', [0.135, 0.125, 0.09, 0.09, 0.065], { n: 7, steps: 1, flat: true, even: true }); s.on('a2').band(GOLD, 0.075, 0.12, 0.022, [0.62, 1.04, -0.045], [0.5, 0, 0.18], 8); s.on('a3').lump(STONE, [0.6, 0.88, -0.12], [0.07, 0.075, 0.08], [0, 0, 0], 0.1, 0);
      s.on('wt').chain(WORN, [[0.6, 0.86, -0.12], [0.6, 0.46, -0.12]], 0.038, 4); s.lathe([[0, 0.09], [0.2, 0.09], [0.215, 0.14], [0.16, 0.38], [0.08, 0.42], [0, 0.42]], 8, [BLACK, GOLD, STEEL, GOLD, IRON], [0.6, 0, -0.12]); checker(s, 0.19, 0.06, 0.02, [0.6, 0.22, -0.12], [0, 0, 0], 8);
      s.limb(STONE, 'l1', 'l2', 'l3', [[0.145, 0.16], [0.15, 0.16], 0.105, 0.09, 0.07], { n: 7, steps: 1, flat: true, even: true }); s.on('l2').slab([0.28, 0.58, -0.13], [0, -0.28, 0.06], [0.2, 0.1, -1], 0.2, 0.04, 41, GILDED); s.on('l3').sweep(0x2c2625, [[0.26, 0.14, 0.09, 0.08, 0.09], [0.265, 0.0, 0.02, 0.1, 0.14]], { n: 6, steps: 1, flat: true, even: true });
    });
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = Math.max(span(w, 0, 0.6), b.B), hit = Math.max(x, b.H), sway = Math.sin(b.t * 1.2 + b.seed * 7) * 0.03 * (1 - b.move);
    n.body.position.y -= 0.1 * hit; n.body.position.z -= 0.06 * hit; n.chest.rotation.set(0.02 * b.br + 0.06 * up - 0.34 * hit, st * 0.1 + 0.2 * up - 0.3 * hit, -0.16 * up + 0.12 * hit + sway + st * 0.04); n.head.rotation.set(-n.chest.rotation.x * 0.7, -n.chest.rotation.y * 0.7 + Math.sin(b.t * 0.6 + b.seed * 9) * 0.2 * (1 - b.move) * (1 - w), -n.chest.rotation.z * 0.7); const e = 1 + 0.14 * w + 0.05 * b.shake; n.ring.scale.set(e, e, e); n.ring.rotation.z = 0.7 * up - 0.9 * hit;
    // Đòn cân: tay phải lên thì tay trái xuống, nổ thì đổi bên
    r.reach(n, 'a1R', 0.62 - 0.06 * hit, 1.03 + sway + 1.17 * up - 0.04 * hit, -0.12 - st * 0.1 - 0.05 * up - 0.42 * hit, 0.9, -0.1, 0.5); r.reach(n, 'a1L', -0.62, 1.03 - sway - 0.04 * up + 0.9 * hit, -0.12 + st * 0.1 - 0.1 * hit, -0.9, -0.1, 0.5);
    for (const k of ['R', 'L'] as const) { r.spin(n, k === 'R' ? 'a3R' : 'a3L', Q0); const o = k === 'R' ? n.wtR : n.wtL; o.quaternion.copy(Q0.invert()); o.position.y += (k === 'R' ? 0.02 : 0.02) * b.move; turn(o, Math.sin(b.t * 1.9 + (k === 'R' ? 0 : 1.6)) * 0.06 - 0.12 * b.move + (k === 'R' ? 0.25 * hit : 0), 0, Math.sin(b.t * 1.5) * 0.05); }
    F[0].x += 0.06 * up; F[1].x -= 0.06 * up;
  },
});

/** Móc câu lưỡi liềm: cán ở (x, y, z), lưỡi rủ xuống. */
const claw = (s: Carve, hex: (t: number) => number, x: number, y: number, z: number, n = 6) => s.sweep(hex, [[x, y, z, 0.035, 0.03], [x, y - 0.13, z, 0.045, 0.035], [x + 0.19, y - 0.27, z, 0.055, 0.04], [x + 0.21, y - 0.47, z, 0.07, 0.045], [x, y - 0.62, z, 0.068, 0.045], [x - 0.2, y - 0.52, z, 0.045, 0.03], [x - 0.25, y - 0.34, z, 0.004]], { n, steps: 2, flat: true, even: true, side: [0, 0, 1] });
/** Khỉ Móc: hầu tướng cơ khí giáp vàng, hai tời cáp trên vai, móc phải nung sáng khi căng dây; đầu móc là vùng ngắt. */
const khiMoc = species({
  hex: AMBER, idle: 1.2, reach: 1.8,
  bones: { body: ['', 0, 1.35, 0.2], chest: ['body', 0, 1.75, 0.06], head: ['chest', 0, 2.24, -0.36], 'reel*': ['chest', 0.6, 2.72, 0.12], 'a1*': ['chest', 0.6, 2.2, -0.04], 'a2*': ['a1*', 0.88, 1.62, 0.1], 'a3*': ['a2*', 0.78, 1.18, -0.36], 'hook*': ['a3*', 0.78, 1.06, -0.42], tail: ['body', 0, 1.38, 0.42], tail2: ['tail', 0, 1.9, 0.98], 'l1*': ['body', 0.28, 1.3, 0.22], 'l2*': ['l1*', 0.44, 0.78, -0.04], 'l3*': ['l2*', 0.4, 0.2, 0.22] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 2.1, duty: 0.55, lift: 0.22, bob: 0.04, sway: 0.05, lean: 0.08, toe: 0.5 },
  carve(s, g) {
    s.on('chest').sweep(HIDE, [[0, 1.22, 0.24, 0.24, 0.22], [0, 1.45, 0.18, 0.27, 0.23], [0, 1.8, 0.05, 0.44, 0.34], [0, 2.1, -0.02, 0.5, 0.32], [0, 2.3, -0.12, 0.26, 0.24]], { n: 11, steps: 1, flute: 0.05, even: true, skin: ['body', 0.1, 0.4, 'chest'] });
    // Giáp ngực vàng chạm, bánh răng tim, sườn thép
    s.both((k) => { s.on('chest'); s.slab([0.17, 2.24, -0.33], [0.05, -0.42, 0.02], [0.35, 0.1, -1], 0.36, 0.07, 3 + k, GOLDEN); for (let i = 0; i < 2; i++) s.slab([0.16, 1.82 - i * 0.17, -0.27 + i * 0.09], [0.02, -0.2, 0.06], [0.5, 0, -1], 0.3 - i * 0.04, 0.05, 6 + i + k, i ? NOBLE : GILDED); for (let i = 0; i < 3; i++) s.slab([0.12 + i * 0.13, 2.42 - i * 0.07, 0.0], [0.24, -0.14 - i * 0.05, 0.02], [0.35 + i * 0.3, 1, -0.05], 0.44, 0.075, 11 + i + k, i === 1 ? NOBLE : GOLDEN); s.slab([0.16, 2.26, 0.26], [0.02, -0.44, 0.06], [0.3, 0.1, 1], 0.32, 0.06, 17 + k, GOLDEN); s.slab([0.13, 1.84, 0.32], [0, -0.36, 0.06], [0.3, 0, 1], 0.26, 0.05, 19 + k, NOBLE); });
    s.on('chest'); crest(s, 0.2, [0, 2.0, -0.48], [0.05, 0, 0], CORE); s.hoop(IRON, 0.1, 0.08, 0.035, [0, 2.0, -0.46], [Math.PI / 2, 0, 0], 10);
    // Tời cáp trên vai: trục, tang, cáp chạy xuống cổ tay
    s.rod(IRON, 0.05, 1.5, [0, 2.72, 0.12], [0, 0, Math.PI / 2], 7); s.sweep(STEEL, [[-0.3, 2.34, 0.14, 0.05], [-0.26, 2.72, 0.12, 0.05]], { n: 5, steps: 1, flat: true, even: true }); s.sweep(STEEL, [[0.3, 2.34, 0.14, 0.05], [0.26, 2.72, 0.12, 0.05]], { n: 5, steps: 1, flat: true, even: true });
    s.both(() => { s.on('reel').at([0.6, 2.72, 0.12], [0, 0, -Math.PI / 2], () => { s.lathe([[0, -0.17], [0.19, -0.17], [0.2, -0.12], [0.12, -0.11], [0.13, 0], [0.12, 0.11], [0.2, 0.12], [0.19, 0.17], [0, 0.17]], 10, [GOLD, GILT, GOLD, WORN, WORN, GOLD, GILT, BRONZE]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; s.bolt(WORN, 0.026, 0.02, [Math.sin(a) * 0.13, 0.17, Math.cos(a) * 0.13], [-Math.PI / 2, 0, 0]); } });
      s.on('chest').sweep(WORN, [[0.62, 2.72, -0.02, 0.018], [0.67, 2.2, -0.14, 0.018], [0.73, 1.7, -0.26, 0.018], [0.78, 1.16, -0.4, 0.018]], { n: 4, steps: 1, even: true, open: true, skin: ['chest', 0.0, 1, 'a3'] }); });
    // Hông: đai sọc, tua đỏ
    s.on('body'); checker(s, 0.265, 0.13, 0.035, [0, 1.42, 0.19], [0.15, 0, 0], 14, [1, 1, 0.9]); skirt(s, [0, 1.36, 0.2], 0.25, 0.5, 7, [RED, 0x541714, YEL], 0.22, 0.6, 5.68, 0.4); s.leaf(BRONZE, [0, 1.4, -0.06], [0, -0.46, -0.05], [0, 0.1, -1], 0.28, 0.06, GOLD, 0.6);
    // Đầu hầu vương: vương miện gai vàng, bờm vàng
    s.on('head'); ape(s, g, [0, 2.44, -0.46], 1.55, FUR, FACE, GOLD); checker(s, 0.225, 0.06, 0.03, [0, 2.57, -0.42], [-0.3, 0, 0], 12); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; s.sweep(i % 2 ? GOLD : GILT, [[Math.sin(a) * 0.22, 2.6, -0.42 - Math.cos(a) * 0.2, 0.05, 0.02], [Math.sin(a) * 0.25, 2.72, -0.42 - Math.cos(a) * 0.23, 0.045, 0.02], [Math.sin(a) * 0.23, 2.86 - Math.abs(i - 2) * 0.04, -0.4 - Math.cos(a) * 0.2, 0.003]], { n: 4, steps: 1, flat: true, even: true, side: [Math.cos(a), 0, Math.sin(a)] }); }
    for (let i = 0; i < 9; i++) { const a = 0.75 + (i / 8) * (Math.PI * 2 - 1.5); s.leaf(i % 2 ? MANE : 0xc09a48, [Math.sin(a) * 0.2, 2.46 - Math.cos(a) * 0.04, -0.4 - Math.cos(a) * 0.17], [Math.sin(a) * 0.3, -0.14 + 0.2 * rnd(i, 3), -Math.cos(a) * 0.2 + 0.12], [Math.sin(a) * 0.6, 1, -Math.cos(a) * 0.5], 0.17, 0.06, FUR2, 0.05); }
    s.on('tail').sweep((t) => (t > 0.8 ? MANE : HIDE), [[0, 1.36, 0.4, 0.075], [0, 1.4, 0.75, 0.06], [0, 1.85, 1.02, 0.055], [0, 2.3, 0.86, 0.05], [0, 2.38, 0.64, 0.075], [0, 2.3, 0.5, 0.01]], { n: 6, steps: 1, even: true, skin: ['tail', 0.3, 0.55, 'tail2'] });
    s.both((k) => {
      // Tay máy: bắp than, vỏ vàng, khớp bánh răng
      s.limb(HIDE, 'a1', 'a2', 'a3', [0.16, 0.14, 0.11, 0.11, 0.075], { n: 8, steps: 1 }); s.on('a1').slab([0.74, 2.12, 0.0], [0.12, -0.36, 0.08], [1, 0.3, -0.2], 0.32, 0.06, 31 + k, GOLDEN); s.on('a2'); crest(s, 0.12, [0.985, 1.62, 0.1], [0, -Math.PI / 2, 0], WORN); s.slab([0.9, 1.56, 0.02], [-0.07, -0.34, -0.36], [1, 0.1, -0.3], 0.27, 0.06, 34 + k, GOLDEN); s.slab([0.82, 1.6, 0.0], [-0.03, -0.32, -0.34], [-0.1, 0.8, -1], 0.24, 0.05, 36 + k, NOBLE); s.band(GOLD, 0.085, 0.07, 0.03, [0.795, 1.24, -0.29], [0.85, 0, 0.15], 8); s.on('a3').lump(HIDE, [0.78, 1.12, -0.42], [0.085, 0.085, 0.1], [0, 0, 0], 0.1, 0); s.hoop(IRON, 0.05, 0.035, 0.025, [0.78, 1.04, -0.42], [Math.PI / 2, 0, 0], 8);
      // Chân: giáp ống vàng, bàn chân vuốt
      s.limb(HIDE, 'l1', 'l2', 'l3', [[0.2, 0.23], [0.19, 0.2], 0.13, 0.115, 0.09], { n: 8, steps: 1 }); s.on('l1').slab([0.42, 1.22, 0.1], [0.08, -0.4, -0.12], [1, 0.2, -0.6], 0.36, 0.06, 41 + k, GOLDEN); s.on('l2').slab([0.44, 0.84, -0.14], [0, -0.44, 0.16], [0.2, 0.2, -1], 0.27, 0.06, 43 + k, GOLDEN); s.slab([0.55, 0.78, 0.0], [-0.02, -0.4, 0.17], [1, 0.1, 0], 0.22, 0.05, 45 + k, NOBLE); s.band(IRON, 0.1, 0.07, 0.03, [0.4, 0.27, 0.19], [-0.42, 0, 0], 8);
      s.on('l3').sweep(HIDE, [[0.4, 0.2, 0.28, 0.1, 0.12], [0.41, 0.12, 0.1, 0.12, 0.1], [0.42, 0.065, -0.06, 0.12, 0.062]], { n: 6, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.sweep((t) => (t < 0.4 ? HIDE : GOLD), [[0.42 + (i - 1) * 0.07, 0.07, -0.05, 0.045, 0.05], [0.42 + (i - 1) * 0.095, 0.06, -0.17, 0.036, 0.045], [0.42 + (i - 1) * 0.105, 0.012, -0.28, 0.004]], { n: 5, steps: 1, flat: true, even: true });
    });
    // Móc phải nung sáng, móc trái thép viền vàng
    claw(g.on('hookR'), (t) => (t < 0.15 ? 0xffa050 : t < 0.8 ? 0xffffff : 0xffe0a0), 0.78, 1.0, -0.42); claw(s.on('hookL'), (t) => (t < 0.2 ? GOLD : t < 0.75 ? WORN : GILT), -0.78, 1.0, -0.42); for (const [q, x] of [['hookR', 0.78], ['hookL', -0.78]] as const) { s.on(q).band(GOLD, 0.045, 0.05, 0.022, [x, 0.92, -0.42], [0, 0, 0], 7); }
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.5), pull = b.shake * 0.02; n.body.position.y -= 0.08 * w + 0.05 * x; n.body.position.z += 0.1 * w - 0.14 * x - 0.12 * b.H;
    n.chest.rotation.set(-0.1 + 0.025 * b.br + 0.14 * w - 0.22 * x - 0.18 * b.H + 0.1 * b.B, st * 0.12 + 0.18 * w - 0.35 * x + 0.35 * b.B - 0.5 * b.H, 0); n.head.rotation.set(-n.chest.rotation.x * 0.8 + 0.08 * x, -n.chest.rotation.y * 0.8 + Math.sin(b.t * 0.9 + b.seed * 8) * 0.25 * (1 - b.move) * (1 - w), 0);
    // Tời quấn cáp khi lấy đà, xả khi phóng
    n.reelR.rotation.x = w * 9 - x * 14; n.reelL.rotation.x = Math.sin(b.t * 0.8) * 0.4; n.tail.rotation.set(0.3 * b.run + 0.12 * w, Math.sin(b.t * 1.7 + b.seed * 3) * 0.25, 0); n.tail2.rotation.set(-0.3 * b.run + Math.sin(b.t * 2.1) * 0.12, Math.sin(b.t * 1.7 - 0.9) * 0.35, 0);
    // Tay phải kéo móc căng trước ngực rồi quăng thẳng ra
    const cx = 0.78 - 0.34 * up - 0.22 * x, cy = 1.2 + 0.02 * b.br + 1.06 * up + 0.85 * x + 0.8 * b.B + 0.1 * b.H, cz = -0.38 - st * 0.18 - 0.52 * up - 0.78 * x + 0.35 * b.B - 0.75 * b.H; r.reach(n, 'a1R', cx - 0.25 * b.H + pull, cy + pull, cz, 0.95, -0.35, 0.35); r.reach(n, 'a1L', -0.78 - 0.08 * w, 1.2 + 0.02 * b.br + 0.1 * w, -0.38 + st * 0.18 + 0.12 * w, -0.95, -0.25, 0.4);
    for (const k of ['R', 'L'] as const) { r.spin(n, k === 'R' ? 'a3R' : 'a3L', Q0); const o = k === 'R' ? n.hookR : n.hookL; o.quaternion.copy(Q0.invert()); const q = k === 'R' ? 1 : 0; turn(o, Math.sin(b.t * 1.8 + q) * 0.05 - 0.1 * b.move + q * (1.35 * x + 0.7 * b.H - 0.5 * b.B), q * 0.35 * up, Math.sin(b.t * 1.4 + q) * 0.05 + q * b.shake * 0.12); }
    F[0].z += 0.14 * w - 0.1 * x; F[1].z -= 0.18 * w;
  },
});

export const SPECIES: Record<string, SpeciesDef> = { than_n1: khiDinh, than_n2: chuon, than_v1: trong, than_v2: tuong, than_e: khiMoc };
