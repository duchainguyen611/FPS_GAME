import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, checker, GILDED, GILT, GOLD, hot, IRON, mix, NOBLE, OCHRE, rnd, skirt, span, species, crest, turn, vein, WORN, type Tone } from './khungB';
import { BALLAST, ballastDie, ballastLimp, CAPTAIN, captainDie, captainLimp, DRAGONFLY, dragonflyDie, DRUMMER, drummerDie, drummerLimp, SCOUT, scoutDie, scoutLimp } from './than_guc';
import { ballast, captain, dragonfly, drummer, scout } from './than_hinh';

/** Đàn của Thân: da than nâu, bờm vàng rơm, giáp vàng chạm, ròng rọc, xích và quả cân của mỏ; ánh hổ phách. */
const HIDE = 0x3a302f, FUR = 0x4a3a34, MANE = 0xc4882c, FACE = 0x965c42, PELT = 0x54433b, PELT2 = 0x7c5f4c, LEATHER = 0x4a3428, BRONZE = 0x7a4a26, YEL = 0x9a7426, YEL2 = 0x6b4f1e, RED = 0xa3231a, STEEL = 0x3b3c44;
const AMBER = 0xffae2a, CORE = hot(0xffb63a, 1.7), LINE = hot(0xff9a1e, 1.4);
/** Vàng chạm sáng của tinh nhuệ. */
const GOLDEN: Tone = { face: [0x8a5f2a, 0x9a6c30, 0x74501f], edge: [GILT, GILT, GOLD], side: 0x2f2115 };
const down = new THREE.Vector3(0, -1, 0), cable = new THREE.Vector3();
const sockets = { R: [.846, 2.72, -.028], L: [-.846, 2.72, -.028] } satisfies Record<string, [number, number, number]>;
const hooks = { R: [.78, 1.06, -.42], L: [-.78, 1.06, -.42] } satisfies Record<string, [number, number, number]>;
const A = new THREE.Vector3(), Q0 = new THREE.Quaternion(), grip = new THREE.Quaternion(), tilt = new THREE.Euler();

/** Khỉ Đinh: khỉ nhỏ lanh lẹ, túi đinh sáng đeo hông, giơ túi lên lắc rồi vãi đinh; túi là vùng ngắt. */
const khiDinh = species({ net: true,
  die: scoutDie, limp: scoutLimp, down: SCOUT, hex: AMBER, idle: 1.15, reach: 0.9,
  bones: { body: ['', 0, 0.46, 0.08], chest: ['body', 0, 0.6, 0.04], head: ['chest', 0, 0.82, -0.08], jaw: ['head', 0, .851, -.225], 'a1*': ['chest', 0.16, 0.74, -0.01], 'a2*': ['a1*', 0.3, 0.55, 0.05], 'a3*': ['a2*', 0.24, 0.37, -0.14], bag: ['chest', 0, 0.62, -0.2], tail: ['body', 0, 0.44, 0.18], tail2: ['tail', 0, 0.7, 0.44], 'l1*': ['body', 0.1, 0.44, 0.08], 'l2*': ['l1*', 0.22, 0.29, -0.07], 'l3*': ['l2*', 0.19, 0.07, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.4, lift: 0.13, bob: 0.06, sway: 0.06, lean: 0.3, toe: 0.6 },
  carve(s, g) {
    s.on('chest').sweep(FUR, [[0, 0.4, 0.12, 0.1, 0.09], [0, 0.55, 0.05, 0.125, 0.115], [0, 0.7, -0.01, 0.16, 0.125], [0, 0.8, -0.05, 0.09, 0.09]], { n: 9, steps: 1, flute: 0.05, even: true, skin: ['body', 0.1, 0.45, 'chest'] }); s.lump(FACE, [0, 0.64, -0.075], [0.09, 0.1, 0.06], [0.2, 0, 0], 0.06, 0);
    s.sweep(LEATHER, [[-0.13, 0.78, -0.03, 0.022, 0.012], [0, 0.66, -0.145, 0.022, 0.012], [0.12, 0.5, -0.05, 0.022, 0.012]], { n: 4, steps: 1, flat: true, even: true }); s.both((k) => s.slab([0.09, 0.8, -0.03], [0.14, -0.05, 0], [0.5, 1, -0.2], 0.15, 0.028, 5 + k, GILDED));
    s.on('body'); checker(s, 0.118, 0.055, 0.016, [0, 0.47, 0.085], [0.25, 0, 0], 10); skirt(s, [0, 0.46, 0.09], 0.11, 0.2, 6, [YEL, YEL2], 0.1, 0.6, 5.68, 0.6);
    s.both(() => {
      s.limb(FUR, 'a1', 'a2', 'a3', [.071, .064, .046, .051, .033], { n: 7, steps: 2 }); s.on('a2').band(GOLD, 0.034, 0.05, 0.014, [0.255, 0.425, -0.08], [0.85, 0, 0.2], 7);
      s.limb(FUR, 'l1', 'l2', 'l3', [[.086, .102], .087, .052, .048, .035], { n: 7, steps: 2 }); s.on('l3').sweep(FACE, [[0.19, 0.07, 0.12, 0.03], [0.195, 0.035, 0.03, 0.038, 0.03], [0.205, 0.02, -0.1, 0.042, 0.018]], { n: 5, steps: 1, flat: true, even: true });
    });
    scout(s, g);
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.4), rat = Math.sin(b.t * 34) * w;
    n.body.position.y += -.036 - .014 * w + 0.1 * x - 0.03 * b.B; n.body.position.z += 0.05 * w - 0.1 * x - 0.12 * b.H; n.chest.rotation.set(-.142 + .03 * b.br + 0.12 * w - 0.3 * x - 0.2 * b.H + 0.1 * b.B, st * 0.15 + 0.35 * w - 0.6 * x + 0.4 * b.B - 0.5 * b.H, 0);
    n.head.rotation.set(-n.chest.rotation.x * 0.7 - n.body.rotation.x * 0.9, -n.chest.rotation.y * 0.8 + Math.sin(b.t * 1.9 + b.seed * 12) * .234 * (1 - b.move) * (1 - w), Math.sin(b.t * 1.3) * 0.12 * (1 - w)); n.tail.rotation.set(0.35 * b.run - 0.2 * w, Math.sin(b.t * 2.2 + b.seed * 5) * .3 + .36, 0); n.tail2.rotation.set(-0.3 * b.run + Math.sin(b.t * 2.7) * 0.15, Math.sin(b.t * 2.2 - 0.9) * 0.4, 0);
    F[0].x += .041; F[1].x -= .035;
    F[0].z += .066; F[1].z -= .041;
    n.jaw.rotation.x = -.078 - .04 * b.br - .32 * w - .19 * b.H;
    // Tay phải giơ túi sang ngang. Tay trái giữ cuốc, khi vung không che túi.
    n.bag.position.set(mix(.162, -.048 + .016 * rat, up), mix(-.076, .127 + .016 * rat, up), mix(-.199, -.408, up));
    n.bag.rotation.set(-.11 * up, mix(-.386, -.354, up), .14 * rat + .092 * st);
    r.point(n, 'bag', [.093, .676, -.212], A);
    r.reach(n, 'a1R', mix(.273, A.x, up), mix(.468 + .046 * b.run, A.y, up), mix(-.14 - st * .157, A.z, up), .93, .031, .521);
    const slash = Math.max(x, b.H);
    grip.setFromEuler(tilt.set(-.29 - .916 * slash + .38 * b.B, .36, .167 + .257 * w));
    r.reach(n, 'a1L', -.277 - .081 * w, .552 + .195 * w + .265 * b.B + .082 * slash, -.264 + .126 * st - .144 * slash, -1, -.36, .67, grip);
    for (let i = 0; i < 2; i++) F[i].air = x * 0.8;
  },
});

/** Chuồn Máy: chuồn chuồn đồng chạy bánh răng, cặp cánh sau sáng rực khi sắp bổ; cặp cánh sau là vùng ngắt. */
const chuon = species({ net: true,
  die: dragonflyDie, down: DRAGONFLY, hex: AMBER, idle: 1.0, reach: 1, fly: true,
  bones: { body: ['', 0, 0.5, 0], head: ['body', 0, 0.53, -0.22], ab1: ['body', 0, 0.5, 0.2], ab2: ['ab1', 0, 0.47, 0.5], 'w1*': ['body', 0.07, 0.62, -0.08], 'w2*': ['body', 0.07, 0.61, 0.1], 'c*': ['body', 0.07, 0.42, -0.04] },
  carve(s, g) {
    s.on('body').sweep(BRONZE, [[0, 0.5, -0.24, 0.055, 0.06], [0, 0.53, -0.1, 0.115, 0.12], [0, 0.52, 0.09, 0.105, 0.11], [0, 0.5, 0.22, 0.055, 0.06]], { n: 8, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.slab([0, 0.63 - Math.abs(i - 1) * 0.02, -0.2 + i * 0.12], [0, 0.0, 0.16], [0, 1, -0.2], 0.17, 0.03, i + 3, i === 1 ? GOLDEN : NOBLE);
    s.both(() => {
      s.on('body'); crest(s, 0.085, [0.115, 0.52, 0.0], [0, -Math.PI / 2, 0], CORE); s.bolt(WORN, 0.018, 0.015, [0.09, 0.57, -0.16], [0, Math.PI / 2, 0]);
      // Đầu và mắt kép
      s.on('head').lump(IRON, [0.03, 0.52, -0.3], [0.06, 0.065, 0.075], [0, 0, 0], 0.06, 0); g.on('head').lathe([[0.066, 0], [0.056, 0.035], [0, 0.056]], 8, [0xffc870, 0xffffff], [0.062, 0.545, -0.31], [-1.0, 0, -0.95]); s.band(GOLD, 0.064, 0.022, 0.014, [0.057, 0.542, -0.306], [-1.0, 0, -0.95], 8); s.sweep(WORN, [[0.03, 0.48, -0.35, 0.02], [0.06, 0.44, -0.41, 0.015], [0.015, 0.42, -0.44, 0.002]], { n: 4, steps: 1, flat: true, even: true }); s.sweep(GOLD, [[0.025, 0.58, -0.33, 0.01], [0.06, 0.66, -0.42, 0.007], [0.09, 0.67, -0.5, 0.002]], { n: 4, steps: 1, even: true });
    });
    s.on('ab1').sweep((t) => (Math.floor(t * 8) % 2 ? OCHRE : BLACK), [[0, 0.5, 0.2, 0.056], [0, 0.505, 0.36, 0.05], [0, 0.475, 0.54, 0.043], [0, 0.42, 0.72, 0.036], [0, 0.36, 0.86, 0.022]], { n: 7, steps: 2, flat: true, even: true, skin: ['ab1', 0.35, 0.6, 'ab2'] }); s.band(GOLD, 0.05, 0.03, 0.014, [0, 0.505, 0.3], [Math.PI / 2, 0, 0], 7); s.on('ab2').band(GOLD, 0.041, 0.03, 0.014, [0, 0.47, 0.56], [1.8, 0, 0], 7); s.sweep(WORN, [[0, 0.38, 0.84, 0.026], [0, 0.31, 0.95, 0.018], [0, 0.3, 1.02, 0.002]], { n: 5, steps: 1, flat: true, even: true });
    dragonfly(s, g);
  },
  light: (b) => 0.95 + 0.1 * b.br + b.W * 2.4 + b.X * 1.6 + b.H * 0.5 + Math.abs(b.shake) * 0.5,
  pose(n, b) {
    const w = b.W, x = b.X, f = b.t * 1.7 + b.seed * 11, calm = 1 - w, buzz = b.t * 44 + 7 * w, fold = span(b.dead, 0, 0.5), live = 1 - fold;
    n.body.position.y += Math.sin(f) * 0.05 * calm + 0.14 * w - 0.16 * x - 0.08 * b.H; n.body.position.x += Math.sin(f * 0.7) * 0.05 * calm; n.body.position.z += 0.14 * w - 0.25 * x + 0.08 * b.B - 0.22 * b.H;
    turn(n.body, -0.22 * b.run - 0.12 * b.move + 0.62 * w - 0.55 * x + 0.35 * b.B - 0.35 * b.H, 0, Math.sin(f * 0.9) * 0.1 * calm + b.shake * 0.05); n.head.rotation.set(-n.body.rotation.x * 0.8, Math.sin(b.t * 1.4 + b.seed * 4) * 0.35 * calm * (1 - b.move), 0);
    n.ab1.rotation.set(.203 + Math.sin(f * 1.3) * 0.08 - 0.45 * w + 0.4 * x + 0.12 * b.run - 0.5 * b.H, Math.sin(f) * 0.1, 0); n.ab2.rotation.set(.241 + Math.sin(f * 1.3 - 0.8) * 0.12 - 0.5 * w + 0.4 * x - 0.5 * b.H, Math.sin(f - 0.8) * 0.12, 0);
    // Cánh trước đập nhanh. Cánh sau nâng lên khi lấy đà, quạt sập xuống khi bổ.
    // Lật cánh quanh trục dọc, tách góc nhìn khỏi chuyển động cúi của thân.
    Q0.copy(n.body.quaternion).invert();
    for (const k of [1, -1]) {
      const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L, c = k > 0 ? n.cR : n.cL;
      p.rotation.set(-1.023, k * (.417 - .165 * w), k * ((.329 + .234 * Math.sin(buzz)) * live - .525 * w - .407 * x - .48 * fold), 'YZX');
      q.rotation.set(-.87, k * (-.493 + .09 * w), k * ((-.136 + .167 * Math.sin(buzz + 1.5)) * (1 - w) * live + .206 * w + .032 * b.shake - .298 * x - .414 * fold), 'YZX');
      p.quaternion.premultiply(Q0); q.quaternion.premultiply(Q0);
      c.rotation.x = -.4 * b.move + .12 * Math.sin(b.t * 2.3 + k) + .7 * b.B + b.H;
    }
  },
});

/** Đười Ươi Trống: đười ươi đeo trống da trước bụng, giơ dùi rồi nện hai nhịp; mặt trống là vùng ngắt. */
const trong = species({ net: true,
  die: drummerDie, limp: drummerLimp, down: DRUMMER, hex: AMBER, idle: 1.0, reach: 1.2,
  bones: { body: ['', 0, 0.94, 0.06], chest: ['body', 0, 1.25, 0.06], head: ['chest', 0, 1.72, -0.12], jaw: ['head', 0, 1.791, -.346], drum: ['chest', 0, 1.1, -0.3], 'a1*': ['chest', 0.4, 1.58, 0.02], 'a2*': ['a1*', 0.66, 1.2, 0.08], 'a3*': ['a2*', 0.54, 1.02, -0.3], 'l1*': ['body', 0.22, 0.86, 0.06], 'l2*': ['l1*', 0.36, 0.5, -0.06], 'l3*': ['l2*', 0.32, 0.13, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.4, duty: 0.6, lift: 0.13, bob: 0.03, sway: 0.09, lean: 0.06, toe: 0.4 },
  carve(s, g) {
    s.on('chest').sweep(PELT, [[0, 0.8, 0.08, 0.27, 0.25], [0, 1.0, 0.06, 0.41, 0.36], [0, 1.25, 0.05, 0.4, 0.32], [0, 1.5, 0.05, 0.42, 0.27], [0, 1.68, 0, 0.24, 0.2]], { n: 11, steps: 1, flute: 0.05, even: true, skin: ['body', 0.08, 0.35, 'chest'] });
    s.both((k) => {
      for (let i = 0; i < 4; i++) s.on('chest').leaf(i % 2 ? PELT2 : MANE, [0.26 + i * 0.03, 1.66 - i * 0.02, -0.12 + i * 0.1], [0.18, -0.3 - 0.06 * rnd(i, k), 0.0], [0.9, 0.7, 0], 0.22, 0.06, PELT, 0.1); s.slab([0.2, 1.72, 0.02], [0.28, -0.13, 0], [0.45, 1, -0.1], 0.32, 0.05, 12 + k, GILDED); s.on('body').leaf(PELT2, [0.3, 0.98, 0.05], [0.08, -0.34, 0.0], [1, 0.2, 0], 0.28, 0.07, PELT, 0.1);
      // Dây trống đỏ vắt vai
      s.on('chest').sweep(RED, [[0.26, 1.7, 0.02, 0.045, 0.02], [0.24, 1.58, -0.23, 0.045, 0.02], [0.2, 1.34, -0.32, 0.04, 0.02]], { n: 4, steps: 1, flat: true, even: true });
    });
    for (let i = 0; i < 3; i++) s.on('chest').leaf(i % 2 ? PELT2 : PELT, [(i - 1) * 0.14, 1.6, 0.24], [(i - 1) * 0.05, -0.42, 0.12], [0, 0.4, 1], 0.24, 0.07, PELT2, 0.1);
    // Trống: tang sơn đỏ, vành vàng đinh tán, đai sọc, mặt da sáng gắn huy hiệu Mắt Khe
    s.on('drum').at([0, 1.1, -0.3], [-Math.PI / 2, 0, 0], () => { s.lathe([[0, -0.02], [0.26, -0.02], [0.315, 0.12], [0.315, 0.2], [0.27, 0.32]], 12, [LEATHER, RED, RED, RED]); s.lathe([[0.27, 0.27], [0.31, 0.28], [0.31, 0.335], [0.25, 0.345], [0.25, 0.325]], 12, [GOLD, GILT, GOLD, BRONZE]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.26; s.bolt(WORN, 0.02, 0.016, [Math.sin(a) * 0.31, 0.308, Math.cos(a) * 0.31], [0, a, 0]); } });
    checker(s, 0.316, 0.07, 0.014, [0, 1.1, -0.46], [-Math.PI / 2, 0, 0], 14); g.on('drum').lathe([[0.25, 0], [0, 0.02]], 18, 0xffdcab, [0, 1.1, -0.63], [-Math.PI / 2, 0, 0], false);
    s.on('body'); skirt(s, [0, 0.92, 0.06], 0.3, 0.38, 8, [YEL, YEL2, 0x7f5f20], 0.27, 0.5, 5.8, 0.4);
    drummer(s, g);
    s.both(() => {
      s.limb(PELT, 'a1', 'a2', 'a3', [.179, .182, .141, .137, .087], { n: 7, steps: 2, flute: 0.06 }); s.on('a3');
      s.sweep(BRONZE, [[0.6, 0.9, -0.3, 0.024], [0.5, 1.03, -0.39, 0.022], [0.32, 1.26, -0.54, 0.02]], { n: 5, steps: 1, even: true }); s.lump(0xb39a6c, [0.29, 1.3, -0.565], [0.072, 0.072, 0.072], [0, 0, 0], 0.04, 1, false); s.band(GOLD, 0.03, 0.03, 0.02, [0.34, 1.235, -0.525], [-0.55, 0, 0.6], 6);
      s.limb(PELT, 'l1', 'l2', 'l3', [[0.17, 0.19], [.194, .2], .154, .143, 0.075], { n: 7, steps: 1, flute: 0.06 }); s.on('l2').leaf(PELT2, [0.36, 0.5, -0.13], [0.02, -0.28, 0.06], [0.2, 0.1, -1], 0.22, 0.05, PELT, 0.1); s.on('l3').band(GOLD, 0.078, 0.06, 0.02, [0.32, 0.17, 0.085], [-0.35, 0, 0], 8); s.sweep(0x463a3a, [[0.32, 0.12, 0.17, 0.07, 0.08], [0.33, 0.07, 0.02, 0.09, 0.07], [0.35, 0.036, -0.18, 0.09, 0.036]], { n: 6, steps: 1, flat: true, even: true });
    });
  },
  light: (b) => 0.95 + 0.08 * b.br + b.W * 1.9 + b.X * 2.2 + b.H * 0.5 + Math.abs(b.shake) * 0.4,
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.5), beat = Math.sin(b.t * 24) * x; n.body.position.z += 0.05 * w - 0.05 * x; n.chest.rotation.set(0.03 * b.br + .053 * up - 0.12 * x - 0.15 * b.H + 0.08 * b.B, st * 0.12 + 0.35 * b.B - 0.45 * b.H, st * 0.03); n.head.rotation.set(-n.chest.rotation.x * 0.6 + 0.16 * up - 0.12 * x, Math.sin(b.t * 0.8 + b.seed * 9) * 0.25 * (1 - b.move) * (1 - w) - n.chest.rotation.y * 0.6, 0); const e = 1 + 0.05 * x + 0.015 * b.shake; n.drum.scale.set(e, e, 1 - 0.06 * x);
    // Há miệng gầm khi giơ cao hai dùi.
    n.jaw.rotation.x = -.274 - .107 * b.br - .418 * up - .176 * x;
    // Dùi phải dợm nhịp trước, đến lúc nện hai đầu dùi lần lượt chạm mặt da.
    const ready = (1 - up) * (1 - x) * (1 - b.move) * (1 - b.B) * (1 - b.H) * (1 - b.stun);
    for (const k of [1, -1]) {
      const lead = k > 0 ? ready * (.513 + .144 * b.br) : 0;
      const lift = up * (k > 0 ? 1 : .847), hit = x * (.82 + k * .18 * Math.cos(b.t * 24));
      grip.setFromEuler(tilt.set(.069 + lift * .49 - hit * .39, 0, k * (.097 - .426 * lead - 1.31 * lift + .263 * hit)));
      r.reach(n, k > 0 ? 'a1R' : 'a1L', k * (.569 + .096 * lift - .146 * hit),
        1.089 + .025 * b.br + .781 * lift + .579 * lead - .187 * hit + k * .091 * beat + (k > 0 ? .71 * b.B : 0),
        -.343 - k * .09 * st + .116 * lift - .049 * hit - (k > 0 ? .49 * b.H : 0), k, -.46, .25, grip);
    }
    for (let i = 0; i < 2; i++) F[i].x += (i ? -1 : 1) * (.084 + .032 * w);
  },
});

/** Tượng Đối Trọng: tượng đầu trâu vác chồng quả cân, hai tay xích quả tạ kéo qua khoen ngực; khoen là vùng ngắt. */
const tuong = species({ net: true, da: true,
  die: ballastDie, limp: ballastLimp, down: BALLAST, hex: AMBER, idle: 1.2, reach: 1.3,
  bones: { body: ['', 0, 1.02, 0.04], chest: ['body', 0, 1.35, 0.04], head: ['chest', 0, 1.82, -0.2], ring: ['chest', 0, 1.42, -0.3], 'a1*': ['chest', 0.44, 1.64, 0.02], 'a2*': ['a1*', 0.66, 1.26, 0.08], 'a3*': ['a2*', 0.6, 0.94, -0.1], 'wt*': ['a3*', 0.6, 0.86, -0.12], 'l1*': ['body', 0.2, 0.96, 0.04], 'l2*': ['l1*', 0.28, 0.55, -0.06], 'l3*': ['l2*', 0.26, 0.14, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.45, duty: 0.62, lift: 0.13, bob: 0.03, sway: 0.08, lean: 0.03, toe: 0.4 },
  carve(s, g) {
    const STONE = 0x4a4140;
    s.on('chest').sweep(STONE, [[0, 0.92, 0.05, 0.2, 0.17], [0, 1.12, 0.03, 0.24, 0.19], [0, 1.4, 0.0, 0.36, 0.25], [0, 1.62, 0.02, 0.4, 0.23], [0, 1.78, 0, 0.2, 0.18]], { n: 10, steps: 1, flat: true, even: true, skin: ['body', 0.08, 0.35, 'chest'] });
    s.both((k) => { s.on('chest').lump(0x564b48, [0.16, 1.54, -0.18], [0.17, 0.13, 0.09], [0, 0.25, 0], 0.07, 0); vein(s, [[0.05, 1.2, -0.18], [0.14, 1.3, -0.22], [0.1, 1.4, -0.26], [0.24, 1.52, -0.25]], 0.014, LINE); s.slab([0.24, 1.8, 0.0], [0.32, -0.15, 0], [0.45, 1, -0.1], 0.36, 0.06, 22 + k, GOLDEN); });
    s.on('chest').box(LEATHER, 0.72, 0.06, 0.34, [0, 1.47, 0.32], [0, 0, 0], BRONZE);
    s.on('body'); checker(s, 0.225, 0.12, 0.03, [0, 1.08, 0.04], [0, 0, 0], 12, [1, 1, 0.85]); crest(s, 0.1, [0, 1.08, -0.185], [0, 0, 0], CORE); skirt(s, [0, 1.04, 0.04], 0.21, 0.4, 7, [YEL, RED, YEL2], 0.18, 0.7, 5.58, 0.4); s.leaf(RED, [0, 1.02, -0.17], [0, -0.55, -0.03], [0, 0.1, -1], 0.19, 0.04, 0x541714, 0.8);
    // Khoen ngực: vòng sáng to, hai dây xích vòng qua
    g.on('ring').lathe([[0.1, -0.03], [0.155, -0.035], [0.165, 0.02], [0.13, 0.05], [0.095, 0.03], [0.1, -0.03]], 10, [0xffb060, 0xffffff, 0xffffff, 0xffd890, 0xffb060], [0, 1.42, -0.32], [-Math.PI / 2, 0, 0]); s.on('ring').bolt(GILT, 0.06, 0.04, [0, 1.42, -0.29], [0, Math.PI, 0]);
    s.both(() => { s.on('chest').chain(WORN, [[0.13, 1.47, -0.32], [0.3, 1.58, -0.27], [0.47, 1.7, -0.12]], 0.036, 4); s.on('a2').chain(WORN, [[0.68, 1.22, -0.06], [0.66, 1.08, -0.12], [0.62, 0.98, -0.2]], 0.032, 2); });
    ballast(s, g);
    s.both(() => {
      // Tay, quả tạ xích
      s.limb(STONE, 'a1', 'a2', 'a3', [.167, .184, .115, .139, .085], { n: 8, steps: 2, even: true });
      s.on('wt').chain(WORN, [[0.6, 0.86, -0.12], [0.6, 0.46, -0.12]], 0.048, 4, .018); s.lathe([[0, 0.09], [0.2, 0.09], [0.215, 0.14], [0.16, 0.38], [0.08, 0.42], [0, 0.42]], 8, [BLACK, GOLD, STEEL, GOLD, IRON], [0.6, 0, -0.12]); checker(s, 0.19, 0.06, 0.02, [0.6, 0.22, -0.12], [0, 0, 0], 8);
      s.limb(STONE, 'l1', 'l2', 'l3', [[0.145, 0.16], [.174, .183], .125, .116, .091], { n: 7, steps: 1, flat: true, even: true }); s.on('l2').slab([0.28, 0.58, -0.13], [0, -0.28, 0.06], [0.2, 0.1, -1], 0.2, 0.04, 41, GILDED);
    });
  },
  pose(n, b, F, r) {
    // Đổi tải: tay `k` (1 phải) nện trước, đúng bên có vòng nổ trước (`side` ở mobActs.ts); tay kia bị kéo lên rồi nện vòng thứ hai một giây sau.
    const k = b.seed < 0.5 ? 1 : -1, w = b.W, st = Math.sin(b.ph) * b.move, s = b.since, live = 1 - b.dead, sway = Math.sin(b.t * 1.2 + b.seed * 7) * 0.03 * (1 - b.move);
    const up1 = Math.max(span(w, 0, 0.6), b.B), hit1 = Math.max(b.X, b.H), up2 = span(s, 0.04, 0.5) * (1 - span(s, 0.86, 1)) * live, hit2 = span(s, 0.86, 1) * (1 - span(s, 1.12, 1.5)) * live;
    const up = Math.max(up1, up2), hit = Math.max(hit1, hit2), lean = k * (up1 - up2), drop = k * (hit1 - hit2);
    n.body.position.y -= .053 + .067 * hit; n.body.position.z -= 0.06 * hit; n.chest.rotation.set(-.119 + .02 * b.br + .168 * up - 0.34 * hit, st * 0.1 + 0.2 * lean - 0.3 * drop, -0.16 * lean + 0.12 * drop + sway + st * 0.04); n.head.rotation.set(-n.chest.rotation.x * 0.7, -n.chest.rotation.y * 0.7 + Math.sin(b.t * 0.6 + b.seed * 9) * 0.2 * (1 - b.move) * (1 - w), -n.chest.rotation.z * 0.7); const e = 1 + 0.14 * w + 0.05 * b.shake; n.ring.scale.set(e, e, e); n.ring.rotation.z = 0.7 * up - 0.9 * hit;
    for (const q of [1, -1] as const) {
      const right = q > 0, U = q === k ? up1 : up2, H = q === k ? hit1 : hit2, wt = right ? n.wtR : n.wtL;
      r.reach(n, right ? 'a1R' : 'a1L', q * (.711 - .078 * H), .933 + q * sway + 1.17 * U - 0.04 * H, -0.12 - q * st * 0.1 - 0.05 * U - 0.42 * H, 0.9 * q, -0.1, 0.5);
      // Quả tạ luôn thõng thẳng xuống
      r.spin(n, right ? 'a3R' : 'a3L', Q0); wt.quaternion.copy(Q0.invert()); wt.position.y += -.028 + .04 * b.move; turn(wt, Math.sin(b.t * 1.9 + (right ? 0 : 1.6)) * 0.06 - 0.12 * b.move + 0.25 * H, 0, Math.sin(b.t * 1.5) * 0.05);
    }
    F[0].x += .074 + .046 * up; F[1].x -= .06 + .046 * up; F[0].z -= .096; F[1].z += .038;
  },
});

/** Khỉ Móc: hầu tướng cơ khí giáp vàng, hai tời cáp trên vai, móc phải nung sáng khi căng dây; đầu móc là vùng ngắt. */
const khiMoc = species({ net: true,
  die: captainDie, limp: captainLimp, down: CAPTAIN, hex: AMBER, idle: 1.2, reach: 1.8,
  bones: { body: ['', 0, 1.35, 0.2], chest: ['body', 0, 1.75, 0.06], head: ['chest', 0, 2.24, -0.36], jaw: ['head', 0, 2.313, -.627], 'reel*': ['chest', 0.77, 2.72, 0.12], 'line*': ['chest', ...sockets.R], 'a1*': ['chest', 0.6, 2.2, -0.04], 'a2*': ['a1*', 0.88, 1.62, 0.1], 'a3*': ['a2*', 0.78, 1.18, -0.36], 'hook*': ['a3*', ...hooks.R], tail: ['body', 0, 1.38, 0.42], tail2: ['tail', 0, 1.9, 0.98], 'l1*': ['body', 0.28, 1.3, 0.22], 'l2*': ['l1*', 0.44, 0.78, -0.04], 'l3*': ['l2*', 0.4, 0.2, 0.22] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 2.1, duty: 0.55, lift: 0.22, bob: 0.04, sway: 0.05, lean: 0.08, toe: 0.5 },
  carve(s, g) {
    s.on('chest').sweep(HIDE, [[0, 1.22, 0.24, 0.24, 0.22], [0, 1.45, 0.18, 0.27, 0.23], [0, 1.8, 0.05, 0.44, 0.34], [0, 2.1, -0.02, 0.5, 0.32], [0, 2.3, -0.12, 0.26, 0.24]], { n: 11, steps: 1, flute: 0.05, even: true, skin: ['body', 0.1, 0.4, 'chest'] });
    // Giáp ngực vàng chạm, bánh răng tim, sườn thép
    s.both((k) => { s.on('chest'); s.slab([0.17, 2.24, -0.33], [0.05, -0.42, 0.02], [0.35, 0.1, -1], 0.36, 0.07, 3 + k, GOLDEN); for (let i = 0; i < 2; i++) s.slab([0.16, 1.82 - i * 0.17, -0.27 + i * 0.09], [0.02, -0.2, 0.06], [0.5, 0, -1], 0.3 - i * 0.04, 0.05, 6 + i + k, i ? NOBLE : GILDED); for (let i = 0; i < 3; i++) s.slab([0.12 + i * 0.13, 2.42 - i * 0.07, 0.0], [0.24, -0.14 - i * 0.05, 0.02], [0.35 + i * 0.3, 1, -0.05], 0.44, 0.075, 11 + i + k, i === 1 ? NOBLE : GOLDEN); s.slab([0.16, 2.26, 0.26], [0.02, -0.44, 0.06], [0.3, 0.1, 1], 0.32, 0.06, 17 + k, GOLDEN); s.slab([0.13, 1.84, 0.32], [0, -0.36, 0.06], [0.3, 0, 1], 0.26, 0.05, 19 + k, NOBLE); });
    s.on('chest'); crest(s, 0.2, [0, 2.0, -0.48], [0.05, 0, 0], CORE); s.hoop(IRON, 0.1, 0.08, 0.035, [0, 2.0, -0.46], [Math.PI / 2, 0, 0], 10);
    // Tời cáp trên vai: trục, tang, cáp chạy xuống cổ tay
    s.rod(IRON, 0.068, 1.74, [0, 2.72, 0.12], [0, 0, Math.PI / 2], 7); s.sweep(STEEL, [[-0.3, 2.34, 0.14, 0.05], [-0.26, 2.72, 0.12, 0.05]], { n: 5, steps: 1, flat: true, even: true }); s.sweep(STEEL, [[0.3, 2.34, 0.14, 0.05], [0.26, 2.72, 0.12, 0.05]], { n: 5, steps: 1, flat: true, even: true });
    s.both(() => {
      s.on('reel').at([.77, 2.72, 0.12], [0, 0, -Math.PI / 2], () => { s.lathe([[0, -0.17], [0.19, -0.17], [0.2, -0.12], [0.12, -0.11], [0.13, 0], [0.12, 0.11], [0.2, 0.12], [0.19, 0.17], [0, 0.17]], 10, [GOLD, GILT, GOLD, WORN, WORN, GOLD, GILT, BRONZE]); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; s.bolt(WORN, 0.026, 0.02, [Math.sin(a) * 0.13, 0.17, Math.cos(a) * 0.13], [-Math.PI / 2, 0, 0]); } });
      // Cáp dài một mét ở thế nghỉ, khi vung sẽ giãn đúng tới gốc móc.
      const [x, y, z] = sockets.R;
      s.on('line').rod(WORN, .018, 1, [x, y - .5, z], [0, 0, 0], 5);
      for (const dy of [.047, .926]) s.band(GOLD, .021, .074, .012, [x, y - dy, z], [0, 0, 0], 7);
    });
    // Hông: đai sọc, tua đỏ
    s.on('body'); checker(s, 0.265, 0.13, 0.035, [0, 1.42, 0.19], [0.15, 0, 0], 14, [1, 1, 0.9]); skirt(s, [0, 1.36, 0.2], 0.25, 0.5, 7, [RED, 0x541714, YEL], 0.22, 0.6, 5.68, 0.4); s.leaf(BRONZE, [0, 1.4, -0.06], [0, -0.46, -0.05], [0, 0.1, -1], 0.28, 0.06, GOLD, 0.6);
    s.on('tail').sweep((t) => (t > 0.8 ? MANE : HIDE), [[0, 1.36, 0.4, 0.075], [0, 1.4, 0.75, 0.06], [0, 1.85, 1.02, 0.055], [0, 2.3, 0.86, 0.05], [0, 2.38, 0.64, 0.075], [0, 2.3, 0.5, 0.01]], { n: 6, steps: 1, even: true, skin: ['tail', 0.3, 0.55, 'tail2'] });
    s.both((k) => {
      // Tay máy: bắp than, vỏ vàng, khớp bánh răng
      s.limb(HIDE, 'a1', 'a2', 'a3', [.201, .183, .146, .161, .095], { n: 8, steps: 1 }); s.on('a1').slab([0.74, 2.12, 0.0], [0.12, -0.36, 0.08], [1, 0.3, -0.2], 0.32, 0.06, 31 + k, GOLDEN); s.on('a2'); crest(s, 0.12, [0.985, 1.62, 0.1], [0, -Math.PI / 2, 0], WORN); s.slab([0.9, 1.56, 0.02], [-0.07, -0.34, -0.36], [1, 0.1, -0.3], 0.27, 0.06, 34 + k, GOLDEN); s.slab([0.82, 1.6, 0.0], [-0.03, -0.32, -0.34], [-0.1, 0.8, -1], 0.24, 0.05, 36 + k, NOBLE); s.band(GOLD, 0.085, 0.07, 0.03, [0.795, 1.24, -0.29], [0.85, 0, 0.15], 8); s.on('a3').lump(HIDE, [0.78, 1.12, -0.42], [0.085, 0.085, 0.1], [0, 0, 0], 0.1, 0); s.hoop(IRON, 0.05, 0.035, 0.025, [0.78, 1.04, -0.42], [Math.PI / 2, 0, 0], 8);
      // Chân: giáp ống vàng, bàn chân vuốt
      s.limb(HIDE, 'l1', 'l2', 'l3', [[0.2, 0.23], [.226, .241], .163, .144, .113], { n: 8, steps: 1 }); s.on('l1').slab([0.42, 1.22, 0.1], [0.08, -0.4, -0.12], [1, 0.2, -0.6], 0.36, 0.06, 41 + k, GOLDEN); s.on('l2').slab([0.44, 0.84, -0.14], [0, -0.44, 0.16], [0.2, 0.2, -1], 0.27, 0.06, 43 + k, GOLDEN); s.slab([0.55, 0.78, 0.0], [-0.02, -0.4, 0.17], [1, 0.1, 0], 0.22, 0.05, 45 + k, NOBLE); s.band(IRON, 0.1, 0.07, 0.03, [0.4, 0.27, 0.19], [-0.42, 0, 0], 8);
      s.on('l3').sweep(HIDE, [[0.4, 0.2, 0.28, 0.1, 0.12], [0.41, 0.12, 0.1, 0.12, 0.1], [0.42, 0.065, -0.06, 0.12, 0.062]], { n: 6, steps: 1, flat: true, even: true }); for (let i = 0; i < 3; i++) s.sweep((t) => (t < 0.4 ? HIDE : GOLD), [[0.42 + (i - 1) * 0.07, 0.07, -0.05, 0.045, 0.05], [0.42 + (i - 1) * 0.095, 0.06, -0.17, 0.036, 0.045], [0.42 + (i - 1) * 0.105, 0.012, -0.28, 0.004]], { n: 5, steps: 1, flat: true, even: true });
    });
    captain(s, g);
  },
  pose(n, b, F, r) {
    const w = b.W, x = b.X, st = Math.sin(b.ph) * b.move, up = span(w, 0, 0.5), pull = b.shake * 0.02; n.body.position.y -= .097 - .052 * w + .037 * x; n.body.position.z += 0.1 * w - 0.14 * x - 0.12 * b.H;
    n.chest.rotation.set(-.283 + .025 * b.br + .196 * w - 0.22 * x - 0.18 * b.H + 0.1 * b.B, st * 0.12 + 0.18 * w - 0.35 * x + 0.35 * b.B - 0.5 * b.H, 0); n.head.rotation.set(-n.chest.rotation.x * 0.8 + 0.08 * x, -n.chest.rotation.y * 0.8 + Math.sin(b.t * 0.9 + b.seed * 8) * 0.25 * (1 - b.move) * (1 - w), 0);
    n.jaw.rotation.x = -.267 - .086 * b.br - .34 * w - .41 * x - .166 * b.H;
    // Tời quấn cáp khi lấy đà, xả khi phóng.
    n.reelR.rotation.x = w * 9 - x * 14; n.reelL.rotation.x = Math.sin(b.t * 0.8) * 0.4; n.tail.rotation.set(0.3 * b.run + 0.12 * w, Math.sin(b.t * 1.7 + b.seed * 3) * 0.25, 0); n.tail2.rotation.set(-0.3 * b.run + Math.sin(b.t * 2.1) * 0.12, Math.sin(b.t * 1.7 - 0.9) * 0.35, 0);
    // Tay phải kéo móc căng trước ngực rồi quăng thẳng ra
    const cx = .991 - .61 * up - 0.22 * x, cy = 1.058 + .02 * b.br + 1.194 * up + 0.85 * x + 0.8 * b.B + 0.1 * b.H, cz = -.457 - st * .18 - .443 * up - 0.78 * x + 0.35 * b.B - 0.75 * b.H; const sw = Math.max(b.B, b.H);   // co tay sát vai: khuỷu phải chúi xuống sau, không thì lật ra trước
    r.reach(n, 'a1R', cx - 0.25 * b.H + pull, cy + pull, cz, mix(.95, .4, sw), mix(-.35, -1, sw), mix(.35, .6, sw)); r.reach(n, 'a1L', -1.032 - .027 * w, 1.062 + 0.02 * b.br + 0.1 * w, -0.38 + st * 0.18 + 0.12 * w, -0.95, -0.25, 0.4);
    for (const k of ['R', 'L'] as const) {
      const right = k === 'R', o = right ? n.hookR : n.hookL;
      r.spin(n, right ? 'a3R' : 'a3L', Q0);
      o.quaternion.copy(Q0.invert());
      const twist = Math.sin(b.t * 1.8 + (right ? 1 : 0)) * .069 - .1 * b.move;
      turn(o, twist + (right ? 1.35 * x + .7 * b.H - .5 * b.B : 0), right ? .234 * up : 0,
        Math.sin(b.t * 1.4 + (right ? 1 : 0)) * .072 + (right ? .12 * b.shake : 0));
    }
    F[0].x += .112; F[1].x -= .093; F[0].z += .109 + .061 * w - .1 * x; F[1].z -= .171 + .051 * w;
  },
  /** Cáp luôn nối từ tời tới gốc móc, cả lúc gục. */
  late(n, r) {
    for (const k of ['R', 'L'] as const) {
      const right = k === 'R', line = right ? n.lineR : n.lineL;
      r.point(n, 'chest', sockets[k], A);
      r.point(n, right ? 'hookR' : 'hookL', hooks[k], cable);
      cable.sub(A).applyQuaternion(r.spin(n, 'chest', Q0).invert());
      line.scale.y = cable.length();
      line.quaternion.setFromUnitVectors(down, cable.normalize());
    }
  },
});

export const SPECIES: Record<string, SpeciesDef> = { than_n1: khiDinh, than_n2: chuon, than_v1: trong, than_v2: tuong, than_e: khiMoc };
