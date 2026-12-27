import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, checker, cloth, hot, IRON, mix, rnd, skirt, span, species, turn, vein, WORN, type Carve, type P3, type Tone } from './khungB';

/** Đàn của Tuất: lông đá xanh đen, giáp ngực đồng khắc viền vàng, vòng sứ đồng ở cổ chân, xích sắt, vết nứt điện lam. */
const FUR = 0x262a34, FUR2 = 0x363c4a, PALE = 0x525a6c, BRONZE = 0x7a4f28, GOLD = 0xb8894a, GILT = 0xf0c070, COPPER = 0xa8562a, COPPER2 = 0xc06a34, CERAMIC = 0xc9bda6, CERAMIC2 = 0x9c917c, BONE = 0xe4dcc4, ROBE = 0x232a3e, ROBE2 = 0x171b29, DEEP = 0x1a2340;
const VOLT = 0x6cb4ff, ARC = hot(0x3f8cff, 1.5), ARC2 = hot(0x9cd0ff, 1.9);
/** Phiến lông đá và phiến đồng cùng tông với boss. */
const NIGHT: Tone = { face: [FUR, 0x2f3542, FUR2], edge: [PALE, 0x6b7488, FUR2], side: 0x14161d };
const PLATE: Tone = { face: [BRONZE, 0x6a4424, 0x4a2f1a], edge: [GILT, GOLD, GOLD], side: 0x24170f };
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), E = new THREE.Euler(), TAU = Math.PI * 2;

/** Sứ cách điện: chồng tán sứ trên lõi đồng, trục +Y, cao `h`. */
const insulator = (s: Carve, r: number, h: number, n: number, at: P3, rot: P3 = [0, 0, 0], seg = 8) => { const p: [number, number][] = [[0, 0]], c: number[] = []; for (let i = 0; i < n; i++) { const y = (i / n) * h, d = h / n, k = 1 - i * 0.07; p.push([r * k, y + d * 0.12], [r * k * 0.5, y + d * 0.72]); c.push(i % 2 ? CERAMIC2 : 0x7d7262, i % 2 ? 0xb4a88f : CERAMIC); } p.push([r * 0.34, h], [0, h]); c.push(GOLD, GILT); s.lathe(p, seg, c, at, rot); };
/** Vòng cổ chân của boss: đồng đỏ, vàng, sứ xếp tầng. */
const cuff = (s: Carve, r: number, w: number, at: P3, rot: P3 = [0, 0, 0], seg = 8) => s.lathe([[r, -w / 2], [r * 1.36, -w * 0.38], [r * 1.36, -w * 0.08], [r * 1.18, w * 0.06], [r * 1.34, w * 0.18], [r, w / 2]], seg, [GOLD, COPPER2, BLACK, GOLD, COPPER], at, rot);
/** Cuộn đồng quanh trục +Y. */
const coil = (s: Carve, r: number, h: number, n: number, at: P3, rot: P3 = [0, 0, 0], seg = 10, t = h / n / 2) => s.at(at, rot, () => { for (let i = 0; i < n; i++) s.lathe([[r - t, (i / n) * h], [r + t, ((i + 0.3) / n) * h], [r + t, ((i + 0.65) / n) * h], [r - t, ((i + 0.95) / n) * h]], seg, [i % 2 ? COPPER : COPPER2, i % 2 ? COPPER2 : 0xd07c40, 0x5c2c16]); });
/** Ổ khoá đồng mặt quay −Z. */
const lock = (s: Carve, k: number, at: P3) => { s.hoop(IRON, k * 0.32, k * 0.16, k * 0.14, [at[0], at[1] + k * 0.42, at[2]], [Math.PI / 2, 0, 0], 6); s.box(BRONZE, k, k * 0.85, k * 0.32, at, [0, 0, 0], GILT); s.gem(BLACK, k * 0.16, k * 0.2, k * 0.05, [at[0], at[1], at[2] - k * 0.17]); };
const tuft = (s: Carve, at: P3, d: P3, out: P3, w: number, i = 0) => s.leaf(i % 3 === 0 ? FUR2 : i % 3 === 1 ? FUR : 0x2f3542, at, d, out, w, w * 0.3, i % 2 ? PALE : FUR2, 0.08);
/** Tia điện gấp khúc. */
const zap = (s: Carve, a: P3, b: P3, r: number, hex: number, n = 4, j = 0.1, seed = 1) => vein(s, Array.from({ length: n + 1 }, (_, i): P3 => { const t = i / n, e = i && i < n ? j * (i % 2 ? 1 : -1) : 0; return [mix(a[0], b[0], t) + e * (0.6 + 0.6 * rnd(seed, i)), mix(a[1], b[1], t) + e * (rnd(i, seed) - 0.3), mix(a[2], b[2], t) + e * 0.4]; }), r, hex);
/** Bàn chân chó: khối đá và ba vuốt ngà. */
function paw(s: Carve, bone: string, k: number) { const [x, , z] = s.pos(bone); s.on(bone).lump(FUR2, [x, k * 0.42, z - k * 0.3], [k * 0.62, k * 0.42, k * 0.85], [0, 0, 0], 0.12, 0); for (const i of [-1, 0, 1]) { s.sweep((t) => (t < 0.4 ? FUR : BONE), [[x + i * k * 0.32, k * 0.45, z - k * 0.6, k * 0.2], [x + i * k * 0.42, k * 0.3, z - k * 1.12, k * 0.15], [x + i * k * 0.46, 0.004, z - k * 1.55, k * 0.012]], { n: 4, steps: 1, flat: true, even: true, open: true }); } }

/** Đầu chó đá cùng khuôn mặt với boss (đơn vị: bán kính sọ); `L` độ dài mõm, `ear` độ cao tai. */
function dogHead(s: Carve, g: Carve, at: P3, k: number, L: number, ear: number, lod = 1) {
  s.at(at, [0, 0, 0], () => g.at(at, [0, 0, 0], () => {
    s.on('head').sweep((t) => (t > 0.6 ? FUR2 : FUR), [[0, -0.1, 0.8, 0.5], [0, 0.08, 0.3, 0.86, 0.8], [0, 0.1, -0.3, 0.76, 0.7], [0, -0.06, -0.8, 0.46, 0.44], [0, -0.13, -0.9 - L * 0.55, 0.35, 0.3], [0, -0.12, -0.95 - L, 0.24, 0.2]], { n: 8, steps: 1, flat: true, even: true });
    s.lump(BLACK, [0, 0.0, -1 - L], [0.17, 0.14, 0.14], [0, 0, 0], 0.05, 0); s.slab([0, 0.22, -0.85 - L * 0.5], [0, 0.42, 0.75], [0, 1, -0.7], 0.42, 0.09, 3, PLATE); s.sweep(DEEP, [[0, -0.36, -0.35, 0.36, 0.06], [0, -0.38, -0.85 - L * 0.8, 0.2, 0.04]], { n: 4, steps: 1, even: true });
    s.on('jaw').sweep(FUR, [[0, -0.5, 0.0, 0.42, 0.2], [0, -0.52, -0.6, 0.34, 0.16], [0, -0.42, -0.86 - L, 0.17, 0.09]], { n: 6, steps: 1, flat: true, even: true });
    s.both((q) => {
      s.on('head').slab([0.1, 0.42, -0.86], [0.36, 0.3, 0.75], [0.35, 1, -0.6], 0.5, 0.1, 5 + q, NIGHT); g.on('head').gem(0xffffff, 0.25, 0.1, 0.08, [0.44, 0.27, -0.71], [0.12, -0.75, 0.42]); s.gem(BLACK, 0.3, 0.16, 0.05, [0.43, 0.27, -0.69], [0.12, -0.75, 0.42]);
      s.slab([0.5, 0.1, -0.5], [0.25, -0.32, 0.6], [1, 0, -0.4], 0.5, 0.09, 9 + q, NIGHT);
      s.on('ear').leaf(FUR2, [0.42, 0.6, 0.1], [0.2, ear, 0.12], [0.25, 0.1, -1], 0.62, 0.16, FUR, 0.04); s.leaf(DEEP, [0.43, 0.68, 0.03], [0.17, ear * 0.78, 0.1], [0.25, 0.1, -1], 0.34, 0.06, 0x27406e, 0.05); s.band(GOLD, 0.075, 0.05, 0.035, [0.72, 0.6 + ear * 0.45, 0.1], [0, 0, 1.4], 6);
      const m = 2 + lod; for (let i = 0; i < m; i++) { const z = -0.9 - L * (0.15 + (0.78 * i) / (m - 1)), x = 0.32 - (0.13 * i) / (m - 1); s.on('head').sweep(BONE, [[x, -0.28, z, 0.07], [x * 0.95, -0.55 - (i === m - 1 ? 0.12 : 0), z - 0.03, 0.006]], { n: 3, steps: 1, flat: true, even: true, open: true }); if (i < m - 1) s.on('jaw').sweep(BONE, [[x * 0.85, -0.44, z - 0.1, 0.06], [x * 0.9, -0.22, z - 0.12, 0.006]], { n: 3, steps: 1, flat: true, even: true, open: true }); }
      for (let i = 0; i < 2 + lod; i++) tuft(s.on('head'), [0.55, 0.25 - i * 0.32, 0.1], [0.4 - i * 0.06, -0.3 - i * 0.05, 0.62], [1, 0.2, -0.1], 0.46, i);
    });
  }, k), k);
}

/** Cún Hồ Quang: chó con đầu to, lông dựng vì tích điện, đuôi cột thu lôi; bóng đèn vòng cổ là vùng ngắt. */
const cun = species({
  hex: VOLT, idle: 1.2, reach: 0.7,
  bones: { body: ['', 0, 0.36, 0.1], head: ['body', 0, 0.62, -0.2], jaw: ['head', 0, 0.56, -0.24], 'ear*': ['head', 0.07, 0.74, -0.2], bell: ['body', 0, 0.52, -0.25], t1: ['body', 0, 0.46, 0.3], t2: ['t1', 0, 0.64, 0.42], 'f1*': ['body', 0.11, 0.36, -0.1], 'f2*': ['f1*', 0.135, 0.22, -0.06], 'f3*': ['f2*', 0.13, 0.07, -0.12], 'h1*': ['body', 0.11, 0.36, 0.24], 'h2*': ['h1*', 0.145, 0.23, 0.17], 'h3*': ['h2*', 0.135, 0.07, 0.27] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.15, duty: 0.4, lift: 0.1, bob: 0.07, sway: 0.05, lean: 0.05, toe: 0.6 },
  carve(s, g) {
    s.on('body').sweep(FUR, [[0, 0.41, 0.34, 0.07], [0, 0.39, 0.24, 0.15, 0.14], [0, 0.375, 0.08, 0.16, 0.145], [0, 0.4, -0.08, 0.185, 0.17], [0, 0.5, -0.19, 0.13, 0.13]], { n: 8, steps: 1, flat: true, even: true });
    for (let i = 0; i < 4; i++) for (const j of [-1, 0, 1]) if (j ? i < 3 : i % 2 === 0) tuft(s, [j * 0.085, 0.52 - Math.abs(j) * 0.03 - i * 0.015, -0.1 + i * 0.11], [j * 0.1, 0.17 - Math.abs(j) * 0.03, 0.1], [j * 0.8, 0.5, -0.8], 0.09, i + j + 1);
    dogHead(s, g, [0, 0.655, -0.22], 0.145, 0.55, 1.05, 0);
    // Vòng cổ cuộn đồng, bóng điện treo trước ức
    coil(s.on('body'), 0.142, 0.075, 2, [0, 0.505, -0.155], [-0.75, 0, 0], 8, 0.022); s.on('bell').lathe([[0.03, 0.1], [0.055, 0.075], [0.075, 0.05], [0.07, 0.03]], 8, [GOLD, GILT, GOLD], [0, 0.47, -0.33]); g.on('bell').lathe([[0, -0.085], [0.06, -0.06], [0.085, 0], [0.066, 0.045]], 9, [0xb0dcff, 0xffffff, 0xffffff], [0, 0.455, -0.33]); s.on('bell').hoop(GOLD, 0.084, 0.014, 0.012, [0, 0.455, -0.33], [0, 0, 0], 9);
    // Đuôi: cọc sứ và cầu thu lôi
    s.on('t1').sweep(FUR2, [[0, 0.44, 0.3, 0.05], [0, 0.55, 0.38, 0.045], [0, 0.66, 0.42, 0.03]], { n: 5, steps: 1, flat: true, even: true }); insulator(s.on('t2'), 0.06, 0.13, 2, [0, 0.62, 0.415], [0.12, 0, 0], 7); g.on('t2').lump(0xffffff, [0, 0.81, 0.44], [0.05, 0.05, 0.05], [0, 0, 0], 0, 0); for (let i = 0; i < 3; i++) { const a = i * 2.09 + 0.4; zap(g.on('t2'), [0, 0.81, 0.44], [Math.cos(a) * 0.15, 0.85 + 0.06 * (i % 2), 0.44 + Math.sin(a) * 0.15], 0.012, 0xcfe6ff, 3, 0.03, i); }
    s.both((k) => { vein(s.on('body'), [[0.14, 0.46, -0.06], [0.175, 0.4, 0.0], [0.155, 0.35, 0.07], [0.165, 0.42, 0.15], [0.13, 0.36, 0.24]], 0.011, ARC); s.slab([0.12, 0.47, -0.12], [0.06, -0.14, 0.06], [1, 0.3, -0.4], 0.14, 0.025, 4 + k, PLATE);
      s.limb(FUR2, 'f1', 'f2', 'f3', [0.062, 0.055, 0.042, 0.036, 0.036], { n: 5, steps: 1 }); s.limb(FUR2, 'h1', 'h2', 'h3', [0.08, 0.07, 0.045, 0.036, 0.036], { n: 5, steps: 1 }); for (const q of ['f', 'h'] as const) { const [x, y, z] = s.pos(q + '3'); s.on(q + '3').band(COPPER2, 0.038, 0.035, 0.014, [x, y + 0.025, z], [0, 0, 0], 7); s.lump(FUR2, [x, 0.036, z - 0.03], [0.05, 0.036, 0.068], [0, 0, 0], 0.1, 0); } });
  },
  light: (b) => 1.1 + 0.12 * b.br + b.W * (1.6 + 0.9 * Math.sin(b.t * 34)) + b.X * 1.8 + b.H * 0.6,
  pose(n, b, F) {
    const w = b.W, x = b.X, bound = Math.sin(b.ph * 2) * b.move, wag = Math.sin(b.t * 13) * 0.35 * (1 - w);
    n.body.position.y += -0.035 * w + 0.12 * x; n.body.position.z += 0.05 * w - 0.16 * x + 0.05 * b.B - 0.14 * b.H; turn(n.body, 0.07 * w + 0.12 * x + 0.05 * bound - 0.12 * b.H, 0, b.shake * 0.06);
    n.head.rotation.set(-0.12 * w - 0.1 * x + 0.06 * bound + 0.2 * b.B - 0.25 * b.H, Math.sin(b.t * 1.6 + b.seed * 9) * 0.3 * (1 - b.move) * (1 - w), Math.sin(b.t * 0.9 + b.seed * 5) * 0.2 * (1 - w) * (1 - b.move)); n.jaw.rotation.x = -0.1 - 0.35 * w - 0.55 * x * Math.abs(Math.cos(x * 5)) - 0.5 * b.B;
    n.bell.rotation.set(0.12 * bound - 0.07 * w, 0, Math.sin(b.t * 5) * 0.1 * (0.4 + b.move)); for (const k of [1, -1] as const) (k > 0 ? n.earR : n.earL).rotation.set(0.35 * b.run - 0.1 * w, 0, k * (-0.25 * (1 - w) + 0.05 * Math.sin(b.t * 3 + k)));
    n.t1.rotation.set(0.25 * b.run - 0.35 * w, 0, wag); n.t2.rotation.set(-0.3 * w + 0.15 * bound, 0, wag * 0.8); const e = 1 + 0.45 * w + 0.4 * x + 0.15 * b.shake; n.t2.scale.set(e, e, e); F[0].x += 0.03 * w; F[1].x -= 0.03 * w; F[0].z -= 0.04 * w; F[1].z -= 0.04 * w;
  },
});

const ARMS = 6;
/** Sứa Chớp: chuông thép khảm sườn vàng, chóp sứ, xúc tu dây điện dài; chóp sứa chúc ra trước lúc lấy đà là vùng ngắt. */
const sua = species({
  hex: VOLT, idle: 1.15, reach: 1, fly: true, fall: 0.3,
  bones: { body: ['', 0, 0.62, 0], cap: ['body', 0, 0.92, 0], ...Object.fromEntries(Array.from({ length: ARMS }, (_, i) => { const a = ((i + 0.5) / ARMS) * TAU, x = Math.sin(a) * 0.24, z = -Math.cos(a) * 0.24; return [['p' + i, ['body', x, 0.56, z]], ['q' + i, ['p' + i, x * 1.1, 0.26, z * 1.1]], ['r' + i, ['q' + i, x * 1.05, -0.04, z * 1.05]]]; }).flat()) } as Record<string, [string, number, number, number]>,
  carve(s, g) {
    // Chuông: mặt thép xanh đen, vành đồng, lòng chuông sáng
    s.on('body').lathe([[0.4, 0.56], [0.43, 0.61], [0.4, 0.72], [0.31, 0.84], [0.17, 0.92], [0, 0.94]], 12, [GOLD, BRONZE, FUR2, 0x2f3542, FUR2]); s.lathe([[0.4, 0.56], [0.3, 0.66], [0, 0.74]], 12, DEEP, [0, 0, 0], [0, 0, 0]); s.lathe([[0, -0.74], [0.3, -0.66], [0.4, -0.56]], 12, [DEEP, 0x27406e], [0, 0, 0], [Math.PI, 0, 0]); g.on('body').lump(0xffffff, [0, 0.58, 0], [0.16, 0.1, 0.16], [0, 0, 0], 0.1, 0);
    for (let i = 0; i < 6; i++) s.at([0, 0, 0], [0, (i / 6) * TAU, 0], () => { s.sweep((t) => (t > 0.5 ? GILT : GOLD), [[0, 0.59, -0.44, 0.03, 0.02], [0, 0.72, -0.415, 0.03, 0.02], [0, 0.85, -0.32, 0.026, 0.02], [0, 0.94, -0.17, 0.02, 0.018]], { n: 4, steps: 1, flat: true, even: true }); s.leaf(i % 2 ? CERAMIC : COPPER, [0, 0.6, -0.42], [0, -0.13, -0.06], [0, 0.3, -1], 0.17, 0.04, i % 2 ? CERAMIC2 : COPPER2, 0.5); });
    for (let i = 0; i < 6; i++) s.at([0, 0, 0], [0, ((i + 0.5) / 6) * TAU, 0], () => { vein(s, [[0.03, 0.63, -0.425], [-0.04, 0.7, -0.41], [0.03, 0.77, -0.365], [-0.02, 0.86, -0.28]], 0.013, i % 2 ? ARC : ARC2); });
    // Chóp: tán sứ ôm cầu sáng
    s.on('cap').lathe([[0.2, 0.9], [0.21, 0.93], [0.12, 0.97]], 9, [CERAMIC2, CERAMIC]); s.band(GOLD, 0.115, 0.03, 0.02, [0, 0.975, 0], [0, 0, 0], 9); g.on('cap').lathe([[0.12, 0.96], [0.135, 1.02], [0.09, 1.08], [0, 1.1]], 9, 0xffffff); for (let i = 0; i < 3; i++) s.at([0, 0, 0], [0, (i / 3) * TAU, 0], () => s.sweep(GOLD, [[0, 0.97, -0.13, 0.014], [0, 1.04, -0.15, 0.014], [0, 1.115, -0.06, 0.012]], { n: 4, steps: 1, flat: true, even: true, open: true }));
    for (let i = 0; i < ARMS; i++) { const [x, , z] = s.pos('p' + i), c = i % 2 ? COPPER : IRON; s.sweep((t) => (t > 0.88 ? ARC2 : Math.floor(t * 9) % 3 === 0 ? GOLD : c), [[x, 0.6, z, 0.04], [x * 1.08, 0.42, z * 1.08, 0.03], [x * 1.1, 0.26, z * 1.1, 0.026], [x * 1.08, 0.1, z * 1.08, 0.022], [x * 1.05, -0.06, z * 1.05, 0.02], [x * 1.0, -0.2, z, 0.018], [x, -0.3, z, 0.004]], { n: 4, steps: 1, flat: true, even: true, skin: ['p' + i, 0.24, 0.42, 'q' + i, 0.56, 0.74, 'r' + i] }); g.on('r' + i).gem(0xffffff, 0.034, 0.05, 0.034, [x, -0.26, z]); }
  },
  light: (b) => 1.1 + 0.14 * b.br + b.W * (1.7 + 0.8 * Math.sin(b.t * 26)) + b.X * 1.9 + b.H * 0.5,
  pose(n, b) {
    const w = b.W, x = b.X, pulse = Math.sin(b.t * 2.6 + b.seed * 9), fold = span(b.dead, 0.2, 0.9), nod = -1.2 * w * (1 - x) + 0.1 * x - 0.22 * b.run - 0.1 * b.move + 0.35 * b.B - 0.5 * b.H;
    n.body.position.y += 0.05 * pulse * (1 - w) - 0.12 * w + 0.12 * x; n.body.position.z += 0.04 * w - 0.15 * b.H; turn(n.body, nod, 0, Math.sin(b.t * 0.9 + b.seed) * 0.08 * (1 - w) + b.shake * 0.05);
    const e = 1 + 0.045 * pulse * (1 - w) - 0.05 * w + 0.1 * x; n.body.scale.set(e, 2 - e, e); const c = 1 + 0.16 * w + 0.05 * b.shake; n.cap.scale.set(c, c, c);
    // Xúc tu: trôi theo nhịp bơm, thả thẳng hai bên lúc phóng
    for (let i = 0; i < ARMS; i++) { const a = ((i + 0.5) / ARMS) * TAU, sx = Math.sin(a), sz = -Math.cos(a), f = Math.sin(b.t * 2.6 + b.seed * 9 - 0.9 + i * 0.4) * 0.13, g2 = Math.sin(b.t * 2.6 + b.seed * 9 - 1.9 + i * 0.4) * 0.2, open = 0.16 + f + 0.35 * w + 0.5 * x, drag = 0.35 * b.move + 0.35 * b.run, p = n['p' + i], q = n['q' + i], r = n['r' + i]; p.rotation.set(-open * sz - nod * 0.75 - drag * 0.6 + 0.6 * b.H, 0, open * sx); q.rotation.set((-g2 + 0.3 * w) * sz - drag * 0.4 - nod * 0.2 + 0.5 * b.H + fold * 0.9, 0, (g2 - 0.3 * w) * sx); r.rotation.set((-g2 * 1.2 - 0.3 * x) * sz + fold * 0.8, 0, (g2 * 1.2 + 0.3 * x) * sx); }
  },
});

/** Cai Ngục Lôi: ngục tốt đầu chó áo chùng xích sắt, chĩa điện hai nhánh; gốc chĩa đưa ngang trước ngực lúc lấy đà là vùng ngắt. */
const caiNguc = species({
  hex: VOLT, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.0, 0.05], chest: ['body', 0, 1.24, 0.04], head: ['chest', 0, 1.7, -0.04], jaw: ['head', 0, 1.68, -0.1], 'ear*': ['head', 0.08, 1.9, -0.02], 'a1*': ['chest', 0.25, 1.52, 0.02], 'a2*': ['a1*', 0.44, 1.26, 0.08], 'a3*': ['a2*', 0.4, 1.06, -0.2], fork: ['a3R', 0.4, 1.04, -0.25], lan: ['body', -0.3, 1.0, -0.06], cape: ['chest', 0, 1.58, 0.17], 'l1*': ['body', 0.13, 0.96, 0.05], 'l2*': ['l1*', 0.17, 0.54, 0.0], 'l3*': ['l2*', 0.17, 0.1, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.58, lift: 0.13, bob: 0.025, sway: 0.05, lean: 0.05, toe: 0.5 },
  carve(s, g) {
    s.on('chest').sweep((t) => (t < 0.45 ? ROBE2 : ROBE), [[0, 0.94, 0.06, 0.18, 0.15], [0, 1.1, 0.05, 0.165, 0.14], [0, 1.36, 0.03, 0.235, 0.17], [0, 1.54, 0.03, 0.22, 0.15], [0, 1.66, 0.01, 0.1, 0.1]], { n: 9, steps: 1, flat: true, even: true, skin: ['body', 0.1, 0.35, 'chest'] });
    // Yếm đồng khắc như ngực boss, vòng cổ, vai giáp có ổ khoá
    s.on('chest').slab([0, 1.6, -0.13], [0, -0.44, -0.01], [0, 0.1, -1], 0.4, 0.05, 6, PLATE); vein(s, [[-0.06, 1.5, -0.225], [0.05, 1.42, -0.235], [-0.02, 1.36, -0.235], [0.05, 1.26, -0.22]], 0.011, ARC); s.lathe([[0.13, -0.04], [0.17, -0.03], [0.17, 0.03], [0.12, 0.05]], 10, [GOLD, COPPER2, GOLD], [0, 1.63, 0.0], [-0.2, 0, 0]); s.both((k) => { s.lathe([[0, 0.1], [0.1, 0.075], [0.155, 0.01], [0.15, -0.05]].reverse() as [number, number][], 8, [GOLD, 0x41424b, 0x4a4f5c], [0.29, 1.56, 0.02], [0, 0, -0.75]); s.bolt(GILT, 0.035, 0.02, [0.36, 1.62, 0.0], [0, 2.0, 0]); for (let i = 0; i < 3; i++) tuft(s, [0.12 + i * 0.05, 1.66 - i * 0.02, 0.06], [0.12, 0.06 - i * 0.05, 0.16], [0.6, 1, 0.2], 0.12, i + (k > 0 ? 0 : 1)); });
    dogHead(s, g, [0, 1.79, -0.05], 0.155, 0.85, 1.35, 0); s.on('head').sweep(FUR, [[0, 1.6, 0.02, 0.1], [0, 1.74, 0.02, 0.105]], { n: 7, steps: 1, flat: true, even: true });
    // Áo chùng, đai sọc, xích quấn chéo, chùm khoá, đèn lồng điện
    s.on('body'); checker(s, 0.185, 0.1, 0.026, [0, 1.06, 0.055], [0, 0, 0], 10, [1, 1, 0.85]); skirt(s, [0, 1.05, 0.05], 0.17, 0.72, 8, [ROBE, ROBE2, 0x2c3550], 0.15, 0.35, TAU - 0.35, 0.28); s.leaf(BRONZE, [0, 1.02, -0.13], [0, -0.55, -0.06], [0, 0.15, -1], 0.17, 0.035, GOLD, 0.7); lock(s, 0.12, [0, 1.05, -0.17]);
    s.on('chest').chain(IRON, [[0.2, 1.56, -0.13], [0.03, 1.34, -0.27], [-0.17, 1.12, -0.16]], 0.04, 5, 0.014); s.on('body').chain(WORN, [[0.13, 1.0, -0.14], [0.22, 0.86, -0.17], [0.27, 0.98, -0.02]], 0.04, 2, 0.014);
    s.on('lan').rod(IRON, 0.012, 0.12, [-0.3, 0.97, -0.06], [0, 0, 0], 4); s.lathe([[0.075, 0.86], [0.03, 0.92], [0, 0.93]], 6, [GOLD, GILT], [-0.3, 0, -0.06]); s.lathe([[0, 0.66], [0.07, 0.67], [0.075, 0.7]], 6, [BRONZE, GOLD], [-0.3, 0, -0.06]); g.on('lan').lathe([[0.05, 0.7], [0.062, 0.78], [0.05, 0.86]], 6, 0xffffff, [-0.3, 0, -0.06]); for (const i of [-1, 1]) s.on('lan').box(BRONZE, 0.014, 0.17, 0.014, [-0.3 + i * 0.066, 0.78, -0.06]);
    for (let i = 0; i < 3; i++) cloth(s, (t) => (t > 0.7 ? 0x10131d : i % 2 ? ROBE : ROBE2), [[(i - 1) * 0.15, 1.6, 0.16], [(i - 1) * 0.2, 1.2, 0.27], [(i - 1) * 0.26, 0.72 + 0.07 * (i % 2), 0.4]], (t) => 0.12 * (1.1 - 0.5 * t), [1, 0, 0], ['chest', 0, 0.35, 'cape']);
    s.both(() => { s.limb((t) => (t < 0.5 ? ROBE : FUR2), 'a1', 'a2', 'a3', [0.085, 0.085, 0.062, 0.052, 0.042], { n: 6, steps: 1, flat: true }); cuff(s.on('a2'), 0.05, 0.1, [0.413, 1.12, -0.115], [1.05, 0, 0.13], 7); s.on('a3').lump(FUR2, [0.4, 1.045, -0.23], [0.05, 0.05, 0.055], [0, 0, 0], 0.12, 0); 
      s.limb((t) => (t < 0.4 ? ROBE2 : FUR2), 'l1', 'l2', 'l3', [0.1, 0.09, 0.065, 0.055, 0.045], { n: 6, steps: 1, flat: true }); cuff(s.on('l2'), 0.05, 0.08, [0.17, 0.17, 0.065], [0.15, 0, 0], 7); paw(s, 'l3', 0.13); });
    // Chĩa điện: cán đồng, sứ, cuộn cảm, hai nhánh sáng
    const X = 0.4, Z = -0.25; s.on('fork').rod(BRONZE, 0.024, 1.36, [X, 0.76, Z], [0, 0, 0], 6, GOLD); s.lathe([[0, 0.02], [0.04, 0.1], [0.03, 0.14]], 6, [IRON, GOLD], [X, 0, Z]); insulator(s, 0.075, 0.13, 2, [X, 1.3, Z], [0, 0, 0], 7); coil(s, 0.05, 0.11, 2, [X, 1.42, Z], [0, 0, 0], 8, 0.02); s.box(IRON, 0.34, 0.05, 0.06, [X, 1.53, Z], [0, 0, 0], GOLD);
    for (const k of [-1, 1]) { s.on('fork').sweep((t) => (t < 0.5 ? COPPER : GOLD), [[X + k * 0.1, 1.53, Z, 0.034], [X + k * 0.165, 1.58, Z, 0.032], [X + k * 0.165, 1.72, Z, 0.028], [X + k * 0.15, 1.9, Z, 0.02], [X + k * 0.13, 2.04, Z, 0.003]], { n: 5, steps: 1, flat: true, even: true }); g.on('fork').sweep(0xffffff, [[X + k * 0.118, 1.55, Z, 0.028], [X + k * 0.122, 1.75, Z, 0.022], [X + k * 0.11, 1.95, Z, 0.003]], { n: 4, steps: 1, flat: true, even: true }); }
    g.on('fork').lump(0xffffff, [X, 1.62, Z], [0.055, 0.06, 0.05], [0, 0, 0], 0.05, 0); zap(g, [X - 0.12, 1.72, Z], [X + 0.12, 1.75, Z], 0.013, 0xcfe6ff, 5, 0.035, 3);
  },
  light: (b) => 1.15 + 0.1 * b.br + b.W * (1.8 + 0.7 * Math.sin(b.t * 30)) + b.X * 1.8 + b.H * 0.6,
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, aim = Math.max(span(w, 0, 0.5), x);
    n.body.position.y += -0.05 * aim; n.body.position.z += 0.03 * w - 0.14 * x; n.chest.rotation.set(0.02 * b.br - 0.06 * w - 0.2 * x + 0.12 * b.B - 0.25 * b.H, st * 0.1 - 0.18 * w + 0.22 * x + 0.3 * b.B - 0.35 * b.H, 0); n.head.rotation.set(-n.chest.rotation.x * 0.8 - 0.04, -n.chest.rotation.y * 0.8 + Math.sin(b.t * 0.8 + b.seed * 9) * 0.3 * (1 - b.move) * (1 - aim), 0); n.jaw.rotation.x = -0.06 - 0.25 * w - 0.5 * x - 0.2 * b.H;
    for (const k of [1, -1] as const) (k > 0 ? n.earR : n.earL).rotation.set(0.2 * b.run, 0, k * 0.04 * Math.sin(b.t * 2.3 + k)); n.cape.rotation.x = -0.35 * b.run - 0.15 * b.move + 0.05 * Math.sin(b.t * 1.8 + b.seed); n.lan.rotation.set(0.25 * st, 0, 0.15 * Math.sin(b.t * 2) + 0.12 * st);
    // Tay phải kéo cán ra sau hông, chĩa nằm ngang; tay trái đỡ cán
    r.reach(n, 'a1R', mix(0.42, 0.2, aim) - 0.12 * b.H, mix(1.08 + 0.02 * b.br, 1.14, aim) + 0.35 * b.B - 0.05 * b.H, mix(-0.24 - 0.05 * st, 0.24 - 0.5 * x, aim) + 0.1 * b.B - 0.3 * b.H, 0.9, -0.5, 0.5);
    r.spin(n, 'a3R', Q0); n.fork.quaternion.copy(Q0.invert()).multiply(Q1.setFromEuler(E.set(mix(-0.08 + 0.05 * st, -1.52, aim) + 0.3 * b.B - 1.1 * b.H, 0, mix(-0.05, 0.25, aim) + 0.02 * b.shake)));
    r.reach(n, 'a1L', mix(-0.4, 0.06, aim), mix(1.08 + 0.01 * b.br, 1.13, aim), mix(-0.12 + 0.12 * st, -0.2 - 0.42 * x, aim), -0.9, -0.5, 0.3); F[0].z += 0.12 * aim * (1 - b.move); F[1].z -= 0.14 * aim * (1 - b.move);
  },
});

/** Lồng Sét: lồng giam mái tai chó trên bốn cà kheo, cuộn điện trong lòng, cửa mở lúc lấy đà; cầu chì mép mái là vùng ngắt. */
const longSet = species({
  hex: VOLT, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.3, 0.02], top: ['body', 0, 1.7, 0.02], coil: ['body', 0, 1.02, 0.02], fuse: ['top', 0, 1.62, -0.56], 'door*': ['body', 0.36, 1.35, -0.32], 'f1*': ['body', 0.34, 0.98, -0.28], 'f2*': ['f1*', 0.6, 0.62, -0.34], 'f3*': ['f2*', 0.54, 0.09, -0.52], 'h1*': ['body', 0.34, 0.98, 0.32], 'h2*': ['h1*', 0.6, 0.62, 0.38], 'h3*': ['h2*', 0.54, 0.09, 0.56] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.2, duty: 0.6, lift: 0.15, bob: 0.025, sway: 0.05, lean: 0.03, toe: 0.2 },
  carve(s, g) {
    const C = 0.02; s.on('body'); s.lathe([[0, 0.9], [0.3, 0.9], [0.46, 0.98], [0.47, 1.05], [0.36, 1.07], [0, 1.07]], 10, [IRON, FUR2, GOLD, BRONZE, 0x1b1b20], [0, 0, C]); checker(s, 0.455, 0.09, 0.03, [0, 1.0, C], [0, 0, 0], 16);
    for (let i = 0; i < 7; i++) { const a = 0.75 + (i / 6) * (TAU - 1.5), x = Math.sin(a) * 0.42, z = C - Math.cos(a) * 0.42; s.rod(i % 2 ? IRON : 0x3d3e46, 0.026, 0.62, [x, 1.36, z], [0, 0, 0], 5, GOLD); } s.hoop(GOLD, 0.4, 0.03, 0.045, [0, 1.36, C], [0, 0, 0], 10);
    // Cuộn Tesla trong lòng
    s.on('coil').rod(CERAMIC2, 0.1, 0.62, [0, 1.36, C], [0, 0, 0], 8); coil(s, 0.15, 0.4, 4, [0, 1.12, C], [0, 0, 0], 8, 0.042); g.on('coil').lump(0xffffff, [0, 1.6, C], [0.15, 0.09, 0.15], [0, 0, 0], 0.08, 0); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.8; zap(g, [0, 1.58, C], [Math.sin(a) * 0.38, 1.28 + 0.1 * (i % 2), C + Math.cos(a) * 0.38], 0.015, 0xbfe0ff, 4, 0.05, i); }
    // Mái: chóp đá xanh, viền vàng, mặt chó và tai nhọn
    s.on('top').lathe([[0.36, 1.64], [0.5, 1.66], [0.52, 1.72], [0.4, 1.8], [0.24, 1.92], [0.13, 1.96], [0, 1.97]], 10, [0x1b1b20, GOLD, FUR2, FUR, 0x2f3542, GOLD], [0, 0, C]); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + Math.PI; s.slab([Math.sin(a) * 0.44, 1.75, C + Math.cos(a) * 0.44], [-Math.sin(a) * 0.2, 0.15, -Math.cos(a) * 0.2], [Math.sin(a), 0.9, Math.cos(a)], 0.3, 0.04, 31 + i, i ? NIGHT : PLATE); }
    insulator(s, 0.15, 0.2, 3, [0, 1.95, C], [0, 0, 0], 9); s.lathe([[0.05, 2.14], [0.17, 2.16], [0.21, 2.2], [0.17, 2.245], [0.05, 2.26], [0, 2.26]], 12, [GOLD, COPPER, COPPER2, COPPER, GOLD], [0, 0, C]);
    s.both((k) => { s.on('top').leaf(FUR2, [0.3, 1.76, -0.16], [0.13, 0.42, 0.04], [0.3, 0.1, -1], 0.24, 0.07, FUR, 0.04); s.leaf(DEEP, [0.305, 1.8, -0.195], [0.11, 0.3, 0.04], [0.3, 0.1, -1], 0.13, 0.03, 0x27406e, 0.05); s.gem(BLACK, 0.1, 0.055, 0.02, [0.2, 1.79, -0.41], [0.55, -0.45, 0.3]); g.on('top').gem(0xffffff, 0.075, 0.032, 0.03, [0.205, 1.795, -0.425], [0.55, -0.45, 0.3]);
      // Cánh cửa song sắt
      s.on('door').box(IRON, 0.04, 0.58, 0.04, [0.36, 1.35, -0.32], [0, 0, 0], GOLD); for (const [x, z] of [[0.24, -0.38], [0.12, -0.42]]) s.rod(IRON, 0.02, 0.52, [x, 1.35, z], [0, 0, 0], 5); for (const y of [1.12, 1.57]) s.sweep(GOLD, [[0.36, y, -0.32, 0.028, 0.02], [0.23, y, -0.385, 0.028, 0.02], [0.08, y, -0.435, 0.028, 0.02]], { n: 4, steps: 1, flat: true, even: true }); s.slab([0.2, 1.46, -0.41], [0.01, -0.2, 0], [0.3, 0, -1], 0.2, 0.03, 5 + k, PLATE);
      // Cà kheo: ống sắt, sứ ở khớp, móng nhọn
      for (const q of ['f', 'h'] as const) { const K = s.pos(q + '2'), T = s.pos(q + '3'), H = s.pos(q + '1'); s.limb((t) => (t < 0.5 ? 0x3d3e46 : IRON), q + '1', q + '2', q + '3', [0.06, 0.05, 0.042, 0.034, 0.03], { n: 6, steps: 1, flat: true }); s.on(q + '1').lump(BRONZE, H, [0.09, 0.09, 0.09], [0, 0, 0], 0.06, 0); s.on(q + '2').lump(GOLD, K, [0.062, 0.068, 0.062], [0, 0, 0], 0.05, 0); insulator(s, 0.08, 0.1, 1, [mix(K[0], T[0], 0.3), mix(K[1], T[1], 0.3), mix(K[2], T[2], 0.3)], [q === 'f' ? -0.32 : 0.32, 0, 0.1], 7); s.on(q + '3').lathe([[0, 0], [0.05, 0.02], [0.075, 0.07], [0.035, 0.13]], 6, [IRON, GOLD, FUR2], [T[0], 0, T[2]]); for (const i of [-1, 1]) s.sweep(BONE, [[T[0] + i * 0.04, 0.06, T[2] - 0.05, 0.022], [T[0] + i * 0.07, 0.004, T[2] - 0.15, 0.003]], { n: 4, steps: 1, flat: true, even: true, open: true }); } });
    s.on('body').chain(WORN, [[0.3, 0.98, -0.36], [0, 0.78, -0.46], [-0.3, 0.98, -0.36]], 0.05, 5, 0.018);
    // Cầu chì: ống thuỷ tinh sáng kẹp giữa hai đầu sứ, treo ở mép mái
    s.on('fuse').box(BRONZE, 0.1, 0.05, 0.2, [0, 1.655, -0.53], [0, 0, 0], GILT); s.lathe([[0.05, 1.5], [0.11, 1.52], [0.1, 1.58], [0.05, 1.64]], 9, [GOLD, CERAMIC, CERAMIC2], [0, 0, -0.58]); s.lathe([[0, 1.1], [0.05, 1.12], [0.1, 1.17], [0.11, 1.23], [0.05, 1.25]], 9, [GOLD, CERAMIC2, CERAMIC, GOLD], [0, 0, -0.58]); g.on('fuse').lathe([[0.075, 1.24], [0.09, 1.3], [0.09, 1.45], [0.075, 1.51]], 9, [0xb0dcff, 0xffffff, 0xb0dcff], [0, 0, -0.58]); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; s.on('fuse').rod(GOLD, 0.011, 0.28, [Math.sin(a) * 0.1, 1.375, -0.58 + Math.cos(a) * 0.1], [0, 0, 0], 4); }
  },
  light: (b) => 1.15 + 0.1 * b.br + b.W * (1.7 + 0.9 * Math.sin(b.t * 28)) + b.X * 1.8 + b.H * 0.6,
  pose(n, b, F) {
    const w = b.W, x = b.X, sway = Math.sin(b.t * 1.3 + b.seed * 9) * (1 - w), open = Math.max(span(w, 0.05, 0.6), x);
    n.body.position.y += -0.06 * w + 0.07 * x - 0.08 * b.H; turn(n.body, 0.02 * sway + 0.03 * w - 0.05 * x + 0.12 * b.B - 0.2 * b.H, 0, 0.025 * sway + 0.025 * b.shake); n.body.position.z += 0.06 * b.B - 0.12 * b.H;
    n.top.position.y += 0.03 * w + 0.07 * x + 0.008 * b.shake; n.top.rotation.x = 0.02 * w + 0.12 * x - 0.03 * b.move * Math.sin(b.ph * 2); n.fuse.rotation.set(-n.top.rotation.x - n.body.rotation.x, 0, -n.body.rotation.z + 0.05 * Math.sin(b.ph * 2) * b.move); n.coil.rotation.y = b.t * 1.2; const e = 1 + 0.12 * w + 0.12 * x; n.coil.scale.set(e, 1, e);
    n.doorR.rotation.y = 1.75 * open + 0.04 * sway; n.doorL.rotation.y = -1.75 * open - 0.04 * sway; for (let i = 0; i < 4; i++) { F[i].x += (i % 2 ? -1 : 1) * 0.06 * w; }
  },
});

/** Khuyển Trạm: chó ngao cõng máy biến áp cuộn đồng, dây cáp nối xuống hai sứ trước ngực; sứ là vùng ngắt. */
const khuyenTram = species({
  hex: VOLT, idle: 1.25, reach: 1.6,
  bones: { body: ['', 0, 1.55, 0.15], pack: ['body', 0, 2.0, 0.3], neck: ['body', 0, 1.9, -0.42], head: ['neck', 0, 2.34, -0.66], jaw: ['head', 0, 2.24, -0.72], 'ear*': ['head', 0.15, 2.6, -0.62], arc: ['body', 0, 1.7, -0.86], t1: ['body', 0, 1.76, 0.92], t2: ['t1', 0, 1.62, 1.22], t3: ['t2', 0, 1.7, 1.5], 'f1*': ['body', 0.38, 1.5, -0.36], 'f2*': ['f1*', 0.5, 0.88, -0.24], 'f3*': ['f2*', 0.48, 0.2, -0.42], 'h1*': ['body', 0.36, 1.5, 0.66], 'h2*': ['h1*', 0.5, 0.94, 0.46], 'h3*': ['h2*', 0.47, 0.2, 0.78] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.0, duty: 0.55, lift: 0.22, bob: 0.03, sway: 0.03, lean: 0.03, toe: 0.45 },
  carve(s, g) {
    s.on('body').sweep((t) => (t < 0.5 ? FUR : FUR2), [[0, 1.72, 0.98, 0.17], [0, 1.6, 0.78, 0.36, 0.36], [0, 1.5, 0.35, 0.4, 0.4], [0, 1.52, -0.1, 0.5, 0.5], [0, 1.64, -0.45, 0.46, 0.48], [0, 1.8, -0.62, 0.26, 0.3]], { n: 10, steps: 1, flat: true, even: true }); s.sweep(FUR2, [[0, 1.76, -0.35, 0.34, 0.36], [0, 2.06, -0.52, 0.29, 0.3], [0, 2.32, -0.62, 0.23, 0.24]], { n: 9, steps: 1, flat: true, even: true, skin: ['body', 0.1, 0.45, 'neck'] });
    dogHead(s, g, [0, 2.42, -0.72], 0.29, 0.4, 0.95, 1);
    s.both(() => { s.on('head').leaf(FUR2, [0.05, 2.31, -1.08], [0.03, -0.2, 0.03], [0.6, 0, -1], 0.17, 0.05, FUR, 0.6); });
    // Lông cổ, lông sườn, lông bụng rủ
    for (let i = 0; i < 6; i++) { const a = 0.75 + (i / 5) * (TAU - 1.4), t = i % 2; tuft(s.on('neck'), [Math.sin(a) * 0.25, 2.26 - t * 0.14, -0.55 - Math.cos(a) * 0.22], [Math.sin(a) * 0.26, -0.2, -Math.cos(a) * 0.2 + 0.26], [Math.sin(a), 0.6, -Math.cos(a)], 0.27, i); }
    // Giáp ngực đồng viền vàng, vòng cổ xích, đai sọc
    s.on('body'); s.slab([0, 1.98, -0.72], [0, -0.68, 0.02], [0, 0.12, -1], 0.52, 0.08, 6, PLATE); s.both((k) => { s.slab([0.24, 1.96, -0.62], [0.1, -0.62, 0.05], [0.75, 0.1, -1], 0.42, 0.08, 9 + k, PLATE); s.lathe(([[0, 0.13], [0.16, 0.1], [0.27, 0.0], [0.27, -0.05]] as [number, number][]).reverse(), 10, [GOLD, 0x41424b, 0x4a4f5c], [0.45, 1.68, -0.36], [0, 0, -1.45]); s.at([0.585, 1.68, -0.36], [0, -Math.PI / 2, 0], () => lock(s, 0.13, [0, 0, 0]));
      vein(s, [[0.41, 1.72, 0.0], [0.5, 1.58, 0.1], [0.42, 1.46, 0.22], [0.44, 1.62, 0.36], [0.38, 1.44, 0.5]], 0.022, ARC); vein(s, [[0.5, 1.58, 0.1], [0.5, 1.4, 0.04], [0.44, 1.26, 0.1]], 0.016, ARC2); for (let i = 0; i < 4; i++) tuft(s, [0.34 - Math.abs(i - 1.5) * 0.02, 1.32 + 0.03 * i, -0.08 + i * 0.24], [0.05, -0.3 - 0.06 * rnd(i, k), 0.14], [1, 0.1, 0], 0.27, i); for (let i = 0; i < 2; i++) s.slab([0.34, 1.86 - i * 0.02, 0.52 + i * 0.24], [0.09, -0.36, 0.1], [1, 0.4, 0], 0.27, 0.05, 41 + i * 3 + k, NIGHT); });
    checker(s, 0.44, 0.13, 0.04, [0, 1.52, 0.22], [Math.PI / 2, 0, 0], 14); s.lathe([[0.29, -0.07], [0.37, -0.05], [0.37, 0.05], [0.28, 0.08]], 12, [GOLD, COPPER, GOLD], [0, 2.0, -0.49], [-0.45, 0, 0]);
    // Máy biến áp: thùng cánh tản nhiệt, ba cuộn đồng, ba sứ trên nắp
    s.on('pack').box(FUR2, 0.62, 0.5, 0.72, [0, 2.16, 0.3], [0, 0, 0], 0x4a4f5c); s.box(GOLD, 0.68, 0.05, 0.78, [0, 2.42, 0.3], [0, 0, 0], BRONZE); s.box(GOLD, 0.67, 0.05, 0.77, [0, 1.93, 0.3], [0, 0, 0], BRONZE); s.both(() => { for (let i = 0; i < 3; i++) s.box(i % 2 ? 0x3d3e46 : IRON, 0.1, 0.4, 0.1, [0.35, 2.17, 0.06 + i * 0.24], [0, 0, 0], WORN); s.bolt(GILT, 0.035, 0.025, [0.33, 2.44, -0.04], [-Math.PI / 2, 0, 0]); s.sweep(BRONZE, [[0.3, 1.95, 0.05, 0.05, 0.025], [0.46, 1.72, 0.05, 0.05, 0.025], [0.4, 1.3, 0.05, 0.05, 0.025]], { n: 4, steps: 1, flat: true, even: true, side: [0, 0, 1] }); });
    s.slab([0, 2.36, -0.07], [0, -0.36, 0], [0, 0, -1], 0.4, 0.04, 61, PLATE); g.on('pack').gem(0xffffff, 0.07, 0.07, 0.03, [0, 2.2, -0.13]); s.panel([[0.13, 0.09], [-0.13, 0.09], [-0.13, -0.09], [0.13, -0.09]], 0.02, [0, 2.2, 0.675], [0, 0, 0], 0xe79715, BLACK); zap(s, [0.02, 2.27, 0.692], [-0.02, 2.13, 0.692], 0.014, BLACK, 3, 0.03, 2);
    coil(s, 0.17, 0.32, 4, [0, 2.44, 0.42], [0, 0, 0], 9, 0.045); s.lathe([[0.1, 2.78], [0.2, 2.8], [0.24, 2.85], [0.2, 2.9], [0, 2.92]], 12, [GOLD, COPPER, COPPER2, GILT], [0, 0, 0.42]); g.lathe([[0.125, 2.45], [0.125, 2.78]], 8, 0xffffff, [0, 0, 0.42]); s.both(() => { insulator(s, 0.1, 0.3, 3, [0.2, 2.44, 0.1], [0, 0, -0.18], 8); s.lump(GILT, [0.256, 2.76, 0.1], [0.05, 0.05, 0.05], [0, 0, 0], 0.05, 0); });
    // Cáp từ nắp máy vòng qua vai xuống hai sứ trước ngực
    s.both(() => { s.on('body').sweep((t) => (Math.floor(t * 7) % 3 === 1 ? COPPER : BLACK), [[0.255, 2.74, 0.1, 0.03], [0.45, 2.72, -0.1, 0.03], [0.5, 2.3, -0.42, 0.03], [0.36, 2.02, -0.74, 0.03], [0.17, 1.99, -0.84, 0.03]], { n: 5, steps: 1, flat: true, even: true, skin: ['pack', 0.05, 0.4, 'body'] }); insulator(s.on('body'), 0.125, 0.4, 3, [0.17, 2.02, -0.85], [Math.PI, 0, 0], 8); s.band(GOLD, 0.05, 0.07, 0.03, [0.17, 2.0, -0.85], [0, 0, 0], 6); g.on('body').lathe([[0, 1.44], [0.07, 1.47], [0.1, 1.53], [0.085, 1.6], [0.04, 1.62]], 9, [0xb0dcff, 0xffffff, 0xffffff, 0xb0dcff], [0.17, 0, -0.85]); s.band(GILT, 0.095, 0.02, 0.018, [0.17, 1.535, -0.85], [0, 0, 0], 9); });
    for (let i = 0; i < 2; i++) zap(g.on('arc'), [0.13, 1.53 + i * 0.03, -0.88], [-0.13, 1.53 + i * 0.03, -0.88], 0.017, 0xcfe6ff, 6, 0.07 * (i ? -1 : 1), i + 5); s.on('body').chain(IRON, [[0.3, 1.9, -0.7], [0, 1.24, -0.72], [-0.3, 1.9, -0.7]], 0.065, 7, 0.024);
    // Bốn chân vạm vỡ, vòng sứ đồng, vuốt ngà
    s.both((k) => { s.limb(FUR2, 'f1', 'f2', 'f3', [[0.21, 0.25], [0.17, 0.2], [0.115, 0.13], 0.095, 0.095], { n: 7, steps: 1, flat: true }); s.limb(FUR, 'h1', 'h2', 'h3', [[0.2, 0.29], [0.18, 0.23], [0.11, 0.13], 0.08, 0.09], { n: 7, steps: 1, flat: true }); for (const q of ['f', 'h'] as const) { const T = s.pos(q + '3'), K = s.pos(q + '2'); cuff(s.on(q + '2'), 0.1, 0.17, [mix(K[0], T[0], 0.8), mix(K[1], T[1], 0.8), mix(K[2], T[2], 0.8)], [q === 'f' ? 0.26 : -0.41, 0, 0], 9); paw(s, q + '3', 0.23); tuft(s.on(q + '2'), [K[0], K[1] + 0.05, K[2] + 0.1], [0.02, -0.26, 0.16], [0.3, 0.2, 1], 0.17, k + 1); } s.on('f1').slab([0.52, 1.4, -0.42], [0.04, -0.42, 0.06], [1, 0.1, -0.5], 0.3, 0.05, 71 + k, NIGHT); s.on('h1').slab([0.49, 1.62, 0.6], [0.05, -0.5, -0.04], [1, 0.2, 0], 0.36, 0.05, 75 + k, NIGHT); });
    // Đuôi xích, chuỳ sứ gai sáng
    s.on('t1').lump(BRONZE, [0, 1.75, 0.96], [0.14, 0.14, 0.1], [0, 0, 0], 0.05, 0); s.chain(IRON, [[0, 1.75, 1.0], [0, 1.66, 1.1], [0, 1.62, 1.22]], 0.085, 2, 0.03); s.on('t2').chain(IRON, [[0, 1.62, 1.22], [0, 1.62, 1.36], [0, 1.7, 1.48]], 0.085, 2, 0.03); s.on('t3').lump(IRON, [0, 1.74, 1.56], [0.12, 0.12, 0.12], [0, 0, 0], 0.08, 0); for (let i = 0; i < 6; i++) { const y = 1 - (2 * (i + 0.5)) / 6, r = Math.sqrt(1 - y * y), a = i * 2.4, d: P3 = [Math.cos(a) * r, y, Math.sin(a) * r]; s.sweep(BONE, [[d[0] * 0.1, 1.74 + d[1] * 0.1, 1.56 + d[2] * 0.1, 0.035], [d[0] * 0.24, 1.74 + d[1] * 0.24, 1.56 + d[2] * 0.24, 0.003]], { n: 4, steps: 1, flat: true, even: true, open: true }); } g.on('t3').hoop(0xffffff, 0.115, 0.03, 0.02, [0, 1.74, 1.56], [0.5, 0, 0], 8);
  },
  light: (b) => 1.2 + 0.1 * b.br + b.W * (1.7 + 0.9 * Math.sin(b.t * 24)) + b.X * 1.9 + b.H * 0.6,
  pose(n, b, F) {
    const w = b.W, x = b.X, st = Math.sin(b.ph * 2) * b.move; n.body.position.y += -0.05 * w - 0.06 * x + 0.05 * b.B - 0.04 * b.H; n.body.position.z += 0.05 * w - 0.12 * x + 0.1 * b.B - 0.22 * b.H; turn(n.body, 0.03 * w - 0.05 * x + 0.1 * b.B - 0.12 * b.H, 0, 0.012 * b.shake);
    n.neck.rotation.set(0.02 * b.br + 0.05 * st + 0.12 * w - 0.2 * x - 0.1 * b.run + 0.2 * b.B - 0.35 * b.H, Math.sin(b.t * 0.7 + b.seed * 9) * 0.2 * (1 - b.move) * (1 - w), 0); n.head.rotation.set(-n.neck.rotation.x * 0.7 + 0.1 * w, Math.sin(b.t * 1.7 + b.seed * 4) * 0.12 * (1 - w), 0); n.jaw.rotation.x = -0.05 - 0.2 * w - 0.55 * x - 0.5 * b.B + 0.1 * b.H;
    for (const k of [1, -1] as const) (k > 0 ? n.earR : n.earL).rotation.set(0.3 * b.run + 0.15 * w, 0, k * (-0.1 * w + 0.04 * Math.sin(b.t * 2.1 + k * 2))); n.pack.rotation.set(0.02 * st + 0.01 * b.shake, 0, 0.015 * Math.sin(b.ph) * b.move + 0.012 * b.shake);
    const e = Math.max(0.001, Math.max(w, x)), f = 0.7 + 0.5 * Math.sin(b.t * 37); n.arc.scale.set(1, e * f * 1.6, e); n.t1.rotation.set(0.1 * st - 0.35 * w, Math.sin(b.t * 1.4 + b.seed) * 0.25, 0); n.t2.rotation.set(0.1 * st - 0.4 * w - 0.2 * b.run, Math.sin(b.t * 1.4 + b.seed - 0.7) * 0.3, 0); n.t3.rotation.set(-0.3 * w, Math.sin(b.t * 1.4 + b.seed - 1.3) * 0.3, 0); F[0].x += 0.08 * w; F[1].x -= 0.08 * w; F[0].z -= 0.08 * w * (1 - b.move); F[1].z -= 0.08 * w * (1 - b.move);
  },
});

export const SPECIES: Record<string, SpeciesDef> = { tuat_n1: cun, tuat_n2: sua, tuat_v1: caiNguc, tuat_v2: longSet, tuat_e: khuyenTram };
