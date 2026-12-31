import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { hot, mix, rnd, span, species, turn, type Carve, type Knot, type P3, type Tone } from './khungB';
import { HEO_XENG, MAY_DUC, NANH_DEN, PHU_XI, TE_TE } from './thiet_giac_guc';

const HIDE = 0x4e3a33, SINEW = 0x64514a, IRON = 0x53535a, WORN = 0x938575, RUST = 0x805137, BLACK = 0x141318, BONE = 0xcabfa8, HOOF = 0x3a302d, LAVA = hot(0xff5a12, 1.5), CORE = hot(0xffa32a, 1.9);
const HOT = 0xff8a1c;

/** Vân dung nham chạy trên da. */
const vein = (s: Carve, pts: P3[], r: number, hex = LAVA) => s.sweep(hex, pts.map((p, i): Knot => [...p, i === 0 || i === pts.length - 1 ? r * 0.25 : r]), { n: 4, steps: 1, open: true });
/** Đai thép quanh một khúc chi, có bu lông. */
function cuff(s: Carve, at: P3, r: number, w: number, rot: P3 = [0, 0, 0], hex = IRON, bolts = 5, seg = 9, scale: P3 = [1, 1, 1]) {
  s.band(hex, r, w, r * 0.16, at, rot, seg, scale); if (bolts) s.at(at, rot, () => { for (let i = 0; i < bolts; i++) { const a = (i / bolts) * Math.PI * 2 + 0.3; s.bolt(WORN, w * 0.2, w * 0.16, [Math.sin(a) * r * 1.13 * scale[0], 0, Math.cos(a) * r * 1.13 * scale[2]], [0, a, 0]); } });
}

// Tông thép ám khói, da thuộc và than hồng ở lò của Thiết Giác.
const O: P3 = [0, 0, 0], FACE: P3 = [-Math.PI / 2, 0, 0], SIDE: P3 = [0, 0, -Math.PI / 2], FRONT: P3 = [0, Math.PI, 0];
const BRONZE = 0x875335, TAU = Math.PI * 2, STEEL = 0x363338, EDGE = 0xa49485, LEATHER = 0x372321, ASH = 0x28232a, MANE = 0x211a1c;
const FIRE = hot(0xff4408, 1.44), COAL_RED = hot(0xea2303, 1.07), GLOW = hot(0xffd076, 2.24);
const PLATE: Tone = { face: [0x3a373c, 0x4c4040, 0x50494a], edge: [0x796a62, EDGE, 0x776d71], side: 0x221b1a };

// Chùm lông vuốt cong theo sống lưng, chân tối, ngọn bắt ánh lửa.
function longCung(s: Carve, p: P3, d: P3, w: number, col = MANE, tip = 0x594036) {
  const [x, y, z] = p, [a, b, c] = d;
  s.sweep(t => t < .4 ? col : tip, [[x, y, z, w * .68, w * .56], [x + a * .479, y + b * .475 + w * .36, z + c * .372, w, w * .57],
    [x + a * .788, y + b * .839 + w * .29, z + c * .719, w * .452, w * .32], [x + a, y + b, z + c, .0006]], { n: 4, steps: 1, open: true });
}

function matLua(s: Carve, at: P3, rot: P3, r: number) {
  s.at(at, rot, () => {
    s.lump(BLACK, O, [1.34, .834, .585], O, .013, 1, false);
    s.gem(COAL_RED, 1.028, .627, .247, [0, 0, -.433], O, 8);
    s.gem(CORE, .567, .413, .15, [-.011, .016, -.61], O, 7);
    s.gem(GLOW, .168, .342, .083, [-.018, 0, -.741], [0, 0, -rot[2]]);
  }, r);
}

function mongChe(s: Carve, bone: string, r: number) {
  const [x, y, z] = s.pos(bone);
  s.on(bone).at([x, 0, z], O, () => {
    s.sweep(MANE, [[0, y / r + .36, .071, .579], [0, .744, .012, .768, .745], [0, .411, -.211, .839, .771]], { n: 9, steps: 1 });
    for (const k of [-1, 1]) {
      s.sweep(t => t < .3 ? 0x57443c : t < .9 ? HOOF : BLACK, [[k * .269, .783, -.133, .367, .426], [k * .394, .581, -.305, .456, .698],
        [k * .471, .151, -.548, .47, .851], [k * .466, .038, -.557, .442, .831]], { n: 8, steps: 1, even: true });
      vein(s, [[k * .343, .691, -.53], [k * .36, .527, -1.017], [k * .41, .157, -1.396]], .03, WORN);
      s.sweep(HOOF, [[k * .372, .85, .388, .194], [k * .47, .482, .759, .018]], { n: 5, steps: 1 });
    }
  }, r);
}

function momHeo(s: Carve, p: P3, r: number) {
  s.at(p, O, () => {
    s.lathe([[.82, -.32], [1, -.139], [.973, .148], [.862, .254], [0, .259]], 14,
      [LEATHER, 0x573732, 0x865048, 0x472829], O, FACE, false, [1, 1, .719]);
    for (const k of [-1, 1]) {
      const rot: P3 = [0, 0, k * .23];
      s.lump(BLACK, [k * .407, 0, -.258], [.224, .348, .065], rot, .023, 1, false);
      s.hoop(0x6e4035, .221, .077, .053, [k * .407, 0, -.258], [-Math.PI / 2, -k * .23, 0], 9, [1, 1, 1.419]);
    }
    vein(s, [[-.604, .482, -.218], [-.251, .622, -.216], [.209, .622, -.216], [.512, .541, -.216]], .031, SINEW);
  }, r);
}

function taiHeo(s: Carve, p: P3, r: number) {
  s.on('ear').at(p, O, () => {
    s.sweep(MANE, [[0, 0, 0, .511, .333], [.465, .457, .066, .5, .224], [.857, .993, .193, .232, .136], [1.107, 1.416, .23, .019]],
      { n: 7, steps: 2, side: [1, -1, 0], flat: true });
    s.leaf(0x743b31, [.153, .149, -.268], [.869, 1.127, .427], [.384, .104, -1], .693, .107, LEATHER, .044);
    longCung(s, [.044, .186, -.061], [.13, .928, .08], .141);
    longCung(s, [.492, .064, -.124], [.532, .537, .084], .147);
  }, r);
}

// Lòng xẻng nghiêng lên, hai gờ bên ôm lấy đai mõm. Chỉ lưỡi cắt sáng báo ngắt chiêu.
function luoiXeng(s: Carve, g: Carve) {
  const blade: [number, number][] = [[-.159, .142], [-.201, -.093], [-.179, -.16], [0, -.173], [.179, -.16], [.201, -.093], [.159, .142]];
  const at: P3 = [0, .447, -.713], rot: P3 = [.986, Math.PI, 0];
  s.on('head').panel(blade, .022, at, rot, 0x50484a, EDGE, .082, true, -.023);
  g.on('head').trim(blade, .028, .014, at, rot, 0xffcd75, 1, 5);
  s.band(STEEL, .109, .072, .019, [0, .534, -.589], FACE, 12, [1, 1, .941]);
  s.sweep(IRON, [[0, .646, -.584, .056, .019], [0, .642, -.694, .042, .026], [0, .528, -.735, .038, .026],
    [0, .471, -.735, .031, .021], [0, .401, -.811, .014, .011]], { n: 6, flat: true });
  s.both(() => {
    s.bolt(WORN, .019, .016, [.118, .535, -.591], [0, Math.PI / 2, 0]);
    s.sweep(STEEL, [[.104, .535, -.608, .025], [.153, .522, -.612, .031], [.171, .453, -.666, .026]], { n: 6 });
    s.at(at, rot, () => {
      s.sweep(IRON, [[.153, .129, .019, .019, .027], [.174, .023, .048, .014, .062], [.194, -.106, .008, .009, .011]],
        { n: 5, steps: 1, side: [1, 0, 0] });
      s.bolt(WORN, .014, .011, [.107, .1, .005]);
      for (let i = 0; i < 3; i++) vein(s, [[.047 + i * .04, -.141, .012], [.053 + i * .04, -.061 + i * .026, .001]], .004, WORN);
    });
  });
}

function heoRung(s: Carve) {
  s.on('body').sweep(HIDE, [[0, .503, .477, .105, .123], [0, .501, .329, .216, .223], [0, .523, .084, .231, .226],
    [0, .554, -.136, .268, .269], [0, .578, -.299, .184, .197]], { n: 12, steps: 2, flute: .048 });
  s.on('tail').sweep(t => t < .68 ? SINEW : HIDE, [[0, .587, .389, .032], [0, .643, .525, .023], [.017, .735, .549, .019],
    [.025, .749, .479, .016], [.045, .677, .483, .012], [.026, .69, .571, .009], [0, .758, .639, .002]], { n: 6, steps: 3 });
  s.on('head').sweep(HIDE, [[0, .608, -.221, .218, .212], [0, .602, -.384, .195, .183], [0, .567, -.51, .139, .123],
    [0, .548, -.607, .097, .088]], { n: 11 });
  momHeo(s, [0, .532, -.641], .105);
  s.both(k => {
    s.on('head');
    matLua(s, [.122, .628, -.505], [0, -.673, .344], .036);
    longCung(s, [.044, .638, -.534], [.108, .079, .054], .036, LEATHER, 0x82462b);
    for (let i = 0; i < 5; i++) {
      longCung(s, [.12, .488 + i * .032, -.462], [.087, -.096 + i * .016, .104 + .073 * rnd(k, i)], .042, HIDE, i % 2 ? 0x81432a : 0x603321);
      longCung(s, [.025 * i, .674, -.482], [.031 * i, .212 - .021 * i, .184 + .061 * rnd(i, k)], .038, 0x602b1c, 0x8e3e23);
    }
    for (let j = 0; j < 4; j++) longCung(s, [.141, .562 + j * .04, -.398], [.08, -.048 + .015 * j, .165], .045, 0x43281d, 0x74391d);
    taiHeo(s, [.12, .723, -.346], .122);
    s.on('body');
    for (let j = 0; j < 8; j++) {
      const z = -.324 + j * .092, y = .737 + .052 * Math.sin(j * .64) - .011 * j;
      longCung(s, [.025, y, z], [.031, .173 - .015 * j + .043 * rnd(k, j), .154], .062, 0x54291d, j % 2 ? 0xa44a2c : 0x80361e);
      longCung(s, [.103, y - .047, z], [.074, .122 - .014 * j, .167], .063, HIDE, 0x7f452f);
      for (let i = 0; i < 3; i++) {
        const x = .153 + .032 * i - .021 * Math.max(0, j - 4), f = .74 + .19 * rnd(i + 2 * k, j) - .098 * Math.max(0, j - 4);
        longCung(s, [x, y - .092 - i * .081, z], [.054 - .012 * i, -.051 - i * .024 + .054 * rnd(i, j + k), f * (.156 + .039 * rnd(j, k + i))], .055,
          i === 2 ? LEATHER : HIDE, (j + i) % 2 ? 0x64331f : 0x503128);
        longCung(s, [x + .02, y - .121 - i * .081, z + .033], [.047 - .007 * i, -.041 - .026 * i, f * (.12 + .051 * rnd(j, i))], .043, HIDE, 0x854025);
      }
    }
    for (let j = 0; j < 3; j++) longCung(s, [.177, .481 + j * .047, .329], [.031, -.091, .139], .053, HIDE, 0x623521);
    s.limb(HIDE, 'f1', 'f2', 'f3', [[.095, .133], [.084, .098], .069, .058, .052], { n: 8 });
    s.limb(HIDE, 'h1', 'h2', 'h3', [[.108, .139], [.098, .117], .068, .056, .054], { n: 8 }, .016);
    for (const q of ['f', 'h']) {
      const [x, y, z] = s.pos(q + '1');
      s.on(q + '1');
      for (let i = 0; i < 3; i++) longCung(s, [x + .057, y - .039 * i, z - .048], [.054, -.153, .069 + i * .03], .046, HIDE, 0x563222);
      mongChe(s, q + '3', .084);
    }
  });
}

/** Heo Xẻng. Bờm nâu đỏ, lưỡi xẻng nung sáng gắn trên đai mõm. */
const heoXeng = species({ ...HEO_XENG, net: true, han: true, lo: 0.8,
  hex: HOT, idle: 1.2, reach: 0.7, dig: 0.05,
  bones: { body: ['', 0, 0.5, 0.06], head: ['body', 0, 0.58, -0.3], 'ear*': ['head', 0.12, 0.74, -0.32], tail: ['body', 0, 0.62, 0.42], 'f1*': ['body', 0.16, 0.46, -0.2], 'f2*': ['f1*', 0.185, 0.28, -0.16], 'f3*': ['f2*', 0.185, 0.11, -0.2], 'h1*': ['body', 0.16, 0.48, 0.26], 'h2*': ['h1*', 0.195, 0.29, 0.19], 'h3*': ['h2*', 0.185, 0.12, 0.3] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.5, duty: 0.42, lift: 0.13, bob: 0.07, sway: 0.05, lean: 0.06 },
  carve(s, g) {
    heoRung(s);
    luoiXeng(s, g);
  },
  pose(n, b, F) {
    const dig = b.W * (0.75 + 0.25 * Math.sin(b.t * 13));
    // Lấy đà: chúi mõm cào đất, vai hạ thấp; nổ: hất ngược xẻng lên
    n.body.position.y -= 0.05 * b.W - 0.03 * b.X; n.body.position.z += 0.07 * b.W - 0.12 * b.X - 0.08 * b.H + 0.05 * b.B; turn(n.body, -0.2 * b.W + 0.26 * b.X, b.shake * 0.03);
    n.head.rotation.x = -0.16 * dig + 0.62 * b.X - 0.18 * b.B + 0.36 * b.H + b.br * 0.02 + Math.sin(b.ph * 2) * 0.06 * b.move - 0.04 * b.run; n.head.rotation.y = Math.sin(b.t * 0.9 + b.seed * 20) * 0.16 * (1 - b.move) * (1 - b.W) + (b.B - b.H) * 0.4; n.head.position.y -= 0.02 * dig;
    for (const k of [n.earR, n.earL]) { k.rotation.x = -0.35 * b.run + Math.sin(b.ph * 2) * 0.12 * b.move - 0.4 * b.W; k.rotation.z = Math.max(0, Math.sin(b.t * 2.3 + b.seed * 9) - 0.9) * 2; }
    n.tail.rotation.y = Math.sin(b.t * 6 + b.seed * 7) * 0.4; F[0].z += -Math.max(0, Math.sin(b.t * 12)) * 0.12 * b.W; F[0].y += Math.max(0, Math.sin(b.t * 12)) * 0.05 * b.W;
  },
});

// Vảy uốn theo từng khoanh lưng. Gờ thép nhô lên để hở đường than đỏ ở chân vảy.
/** Một chiếc vảy thép: bản hình khiên có sống giữa, mép vát sáng vì mòn, hai vạch tuổi hình chữ V, mũi nhọn hở khỏi hàng dưới. `at(t, l)`: điểm dọc vảy (0 gốc, 1 mũi) nhô khỏi da l mét. */
function vayThep(s: Carve, at: (t: number, l: number) => P3, side: P3, w: number, day: number, seed: number) {
  const P = (u: number, t: number, l: number): P3 => { const [x, y, z] = at(t, l - .017 + .046 * t - 1.7 * (u * w) ** 2 + .007 * (seed % 2)); return [x + side[0] * u * w, y + side[1] * u * w, z]; };
  const mau = PLATE.face[Math.floor(rnd(seed, 3) * 3)], mep = PLATE.edge[Math.floor(rnd(seed, 8) * 3)], sang = .84 + .3 * rnd(seed, 5);
  const V: [number, number][] = [[.78, 0], [1, .3], [1, .62], [.62, .87], [0, 1.09]], tr = (u: number, t: number): [number, number] => [u * .8, .06 + (t - .06) * .86], cao = (t: number) => day * (.72 + .5 * t);
  for (const k of [1, -1]) {
    // `ben`: giữ mặt ngoài quay ra khi soi sang nửa kia
    const ben = (a: P3, b: P3, c: P3, e: P3, hex: number, val: number) => { if (k < 0) s.quad(a, b, c, e, hex, val); else s.quad(e, c, b, a, hex, val); };
    for (let i = 0; i < 4; i++) {
      const [u0, t0] = V[i], [u1, t1] = V[i + 1], [a0, b0] = tr(u0, t0), [a1, b1] = tr(u1, t1), nga = i > 1 ? 1.25 : 1;
      const A = P(k * u0, t0, 0), B = P(k * u1, t1, 0), C = P(k * a1, b1, cao(b1)), D = P(k * a0, b0, cao(b0));
      ben(A, B, C, D, mep, sang * nga * (i % 2 ? .92 : 1.08));                                                     // mép vát
      ben(P(k * u0 * .97, t0, -day), P(k * u1 * .97, t1 - .02, -day), B, A, PLATE.side, .9);                     // thành vảy
      ben(D, C, P(0, b1, cao(b1) * 1.62), P(0, b0, cao(b0) * 1.62), mau, sang * (k > 0 ? 1.12 : .86));            // hai mái dốc từ sống giữa
    }
    for (const t of [.42, .62]) ben(P(k * .72, t - .1, cao(t) * 1.13), P(k * .72, t - .066, cao(t) * 1.13), P(0, t + .094, cao(t) * 1.7), P(0, t + .06, cao(t) * 1.7), PLATE.side, 1.1);
  }
}
function giapTeTe(s: Carve) {
  const back: [number, number, number, number, string][] = [
    [-0.44, 0.5, 0.14, 0.13, 'chest'], [-0.31, 0.56, 0.21, 0.2, 'chest'],
    [-0.16, 0.6, 0.26, 0.26, 'chest'], [0, 0.61, 0.285, 0.29, 'body'],
    [0.16, 0.58, 0.27, 0.28, 'hip'], [0.32, 0.51, 0.21, 0.22, 'hip'],
    [0.47, 0.42, 0.14, 0.15, 't1'], [0.62, 0.34, 0.1, 0.1, 't1'],
    [0.77, 0.26, 0.075, 0.07, 't2'], [0.9, 0.19, 0.05, 0.045, 't2']
  ];
  s.sweep(0x241e20, [[0, 0.46, -0.5, 0.1], ...back.map(([z, y, w, h]): Knot => [0, y - 0.03, z, w * 0.86, h * 0.86]), [0, 0.13, 1.05, 0.012]], { n: 10, steps: 2, skin: ['chest', 0.28, 0.4, 'body', 0.44, 0.56, 'hip', 0.6, 0.68, 't1', 0.78, 0.84, 't2'] });
  const skinAt = (z: number, a: number): P3 => {
    let i = 1;
    while (i < back.length - 1 && back[i][0] < z) i++;
    const lo = back[i - 1], hi = back[i], t = (z - lo[0]) / (hi[0] - lo[0]);
    const q = (n: 1 | 2 | 3) => Math.max(.01, mix(lo[n], hi[n], t));
    return [Math.sin(a) * q(2) * .9, q(1) - .03 + Math.cos(a) * q(3) * .9, z];
  };
  back.forEach(([z, , w, , bone], i) => {
    s.on(bone);
    const m = [5, 6, 7, 8, 7, 6, 5, 4, 3, 3][i], depth = i < 6 ? .256 : .205;
    for (let j = 0; j < m; j++) {
      const a = (j - (m - 1) / 2) * (i < 6 ? 4.36 : 4.929) / m, x = Math.sin(a), y = Math.cos(a);
      const width = w * (i < 6 ? 2.55 : 3.078) / m + .018, thick = i < 6 ? .033 : .021;
      const at = (t: number, l: number): P3 => {
        const [u, v, d] = skinAt(z - .076 + t * depth, a);
        return [u + x * l, v + y * l, d];
      };
      vayThep(s, at, [y, -x, 0], width, thick * (i < 6 ? 1.15 : 1), i * 13 + j);
      if (i < 7) {
        const c = at(.78, .056);
        s.bolt(j % 2 ? RUST : EDGE, .011, .008, c, [-Math.PI / 2, a, 0]);
        if ((i + j) % 3 === 1) vein(s, [at(.39, .052), at(.577, .049), at(.744, .057)], .007, FIRE);
      }
    }
    if (i > 0 && i < 6) {
      for (const k of [-1, 1]) {
        const arc: P3[] = [];
        for (let j = 0; j < 8; j++) {
          const a = k * (.067 + j * .264), [x, y, q] = skinAt(z - .008, a);
          arc.push([x + .022 * Math.sin(a), y + .022 * Math.cos(a), q + .009 * (j % 2)]);
        }
        vein(s, arc, .009, i % 2 ? COAL_RED : LAVA);
      }
    }
  });
}

function dauTeTe(s: Carve) {
  s.on('head').sweep(t => t > .8 ? RUST : HIDE, [[0, .48, -.34, .137, .137], [0, .48, -.528, .124, .104], [0, .439, -.653, .087, .081],
    [0, .371, -.776, .054, .049], [0, .353, -.821, .032, .032]], { n: 10, steps: 2 });
  s.lump(LEATHER, [0, .354, -.819], [.048, .031, .032], O, .027, 1, false);
  for (let j = 0; j < 4; j++) {
    const w = .133 - .026 * j, y = .549 - .039 * j, z = -.454 - .078 * j;
    s.sweep(PLATE.face[j % 3], [[0, y + .034, z + .042, w, .047], [0, y + .026, z - .046, w * .912, .056],
      [0, y - .008, z - .132, w * .593, .043], [0, y - .049, z - .149, w * .283, .013]], { n: 7, steps: 1, flat: true });
    vein(s, [[-w * .68, y + .017, z - .102], [0, y - .035, z - .148], [w * .68, y + .017, z - .102]], .006, WORN);
  }
  s.both(() => {
    matLua(s, [.088, .458, -.63], [.04, -.862, .23], .034);
    s.sweep(STEEL, [[.041, .483, -.681, .012], [.082, .501, -.61, .024], [.102, .513, -.545, .029]], { n: 6 });
    s.lump(BLACK, [.023, .356, -.846], [.008, .007, .004], O, .03, 0);
    s.lump(LEATHER, [.127, .494, -.509], [.042, .048, .022], [.2, -.785, 0], .1, 1);
    for (let i = 0; i < 3; i++) s.slab([.11, .47 - i * .032, -.548], [.016, -.061, .111], [.92, -.1, -.21], .083, .018, i + 13, PLATE);
  });
}

function chanTeTe(s: Carve, q: 'f' | 'h') {
  const [x, y, z] = s.pos(q + '2'), [u, , v] = s.pos(q + '3');
  s.limb(HIDE, q + '1', q + '2', q + '3', [[.106, .125], .105, .086, .075, .066], { n: 8 });
  s.on(q + '2');
  const rot: P3 = [q === 'f' ? .385 : -.454, 0, -.031];
  s.at([x, y - .04, z + (q === 'f' ? -.018 : .019)], rot, () => {
    s.lathe([[.077, -.076], [.091, -.063], [.098, .062], [.085, .093]], 9, [WORN, IRON, STEEL]);
    s.band(EDGE, .093, .023, .01, [0, .051, 0], O, 9);
    s.bolt(WORN, .016, .012, [.093, 0, 0], [0, Math.PI / 2, 0]);
    s.bolt(WORN, .016, .012, [0, .007, -.093], FRONT);
  });
  s.on(q + '3').lump(LEATHER, [u, .079, v - .047], [.098, .078, .092], O, .07, 1, false);
  for (const i of [-1, 0, 1]) {
    const f = i * .049;
    s.sweep(t => t < .36 ? HIDE : t < .721 ? 0x9c7961 : BONE, [[u + f, .087, v - .04, .043], [u + f * 1.078, .069, v - .108, .036],
      [u + f * 1.3, .049, v - .16 + Math.abs(f) * .457, .023], [u + f * 1.527, .005, v - .191 + Math.abs(f) * .427, .002]], { n: 6, steps: 2 });
  }
}

/** Tê Tê Sắt: vảy thép xếp lớp, ức và bụng là lò; cuộn thành bánh khi lấy đà. */
const teTe = species({ ...TE_TE, net: true, han: true, lo: 0.25, cung: [...PLATE.face, ...PLATE.edge, PLATE.side],
  hex: 0xff7a18, idle: 1.05, reach: 0.8,
  bones: { body: ['', 0, 0.56, 0.02], chest: ['body', 0, 0.55, -0.2], head: ['chest', 0, 0.46, -0.42], hip: ['body', 0, 0.54, 0.24], t1: ['hip', 0, 0.42, 0.46], t2: ['t1', 0, 0.28, 0.72], 'f1*': ['chest', 0.18, 0.42, -0.24], 'f2*': ['f1*', 0.25, 0.27, -0.18], 'f3*': ['f2*', 0.24, 0.11, -0.25], 'h1*': ['hip', 0.19, 0.42, 0.28], 'h2*': ['h1*', 0.26, 0.27, 0.2], 'h3*': ['h2*', 0.24, 0.11, 0.28] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.25, duty: 0.45, lift: 0.1, bob: 0.05, sway: 0.07, lean: 0.03 },
  carve(s, g) {
    giapTeTe(s);
    dauTeTe(s);
    // Các tấm bụng cùng gập theo xương ức, nối vào phần lò ở giữa thân.
    for (let j = 0; j < 4; j++) {
      const bone = j < 2 ? 'chest' : 'body', z = -.369 + .099 * j, y = .369 - .025 * j, w = .119 + .016 * j;
      g.on(bone).sweep(t => t < .6 ? 0xff9239 : 0xffcea0, [[0, y + .042, z - .046, w * .84, .044], [0, y, z, w, .062],
        [0, y - .008, z + .064, w * .93, .048]], { n: 8, steps: 1, even: true });
      s.on(bone).sweep(STEEL, [[-w, y + .03, z + .042, .018], [-w * .77, y - .045, z + .045, .015],
        [0, y - .065, z + .042, .014], [w * .77, y - .045, z + .045, .015], [w, y + .03, z + .042, .018]], { n: 5, steps: 1 });
    }
    s.both(() => {
      chanTeTe(s, 'f');
      chanTeTe(s, 'h');
    });
  },
  pose(n, b, F) {
    const curl = Math.max(b.W, b.X > 0 ? 1 - span(b.X, 0.0, 0.01) : 0), roll = b.X;
    n.body.rotation.x += Math.sin(b.t * 1.4 + b.seed * 6) * 0.015; n.head.rotation.x = b.br * 0.04 + Math.sin(b.ph * 2) * 0.08 * b.move + 0.2 * b.H - 0.15 * b.B; n.head.rotation.y = Math.sin(b.t * 1.1 + b.seed * 20) * 0.22 * (1 - curl) * (1 - b.move) + (b.B - b.H) * 0.45;
    n.chest.rotation.y = Math.sin(b.ph) * 0.1 * b.move; n.hip.rotation.y = -Math.sin(b.ph) * 0.12 * b.move; n.t1.rotation.y = Math.sin(b.ph + 0.8) * 0.2 * b.move + Math.sin(b.t * 1.7) * 0.1; n.t2.rotation.y = Math.sin(b.ph + 1.6) * 0.3 * b.move + Math.sin(b.t * 1.7 - 0.8) * 0.16;
    // Cuộn: ức gập, đuôi vòng lên ôm đầu, chân thu vào bụng; bung ra thì đứng dậy phô bụng
    const c = curl; n.chest.rotation.x = -0.75 * c + 0.42 * roll + 0.1 * b.H; n.head.rotation.x += -1.25 * c + 0.3 * roll; n.hip.rotation.x = 0.7 * c - 0.1 * roll; n.t1.rotation.x = 1.3 * c - 0.05 * roll; n.t2.rotation.x = 1.25 * c;
    n.body.position.y += -0.02 * c + 0.1 * roll; n.body.position.z += -0.06 * b.H; turn(n.body, (0.12 * Math.sin(b.t * 18) + 0.1) * c + 0.34 * roll + b.shake * 0.05); n.body.position.y += Math.abs(b.shake) * 0.03;
    for (let i = 0; i < 4; i++) { const f = F[i]; f.air = Math.max(c * 0.75, i < 2 ? roll * 0.9 : 0); f.y += 0.1 * c + (i < 2 ? 0.05 * roll : 0); f.z += (i < 2 ? 0.1 : -0.1) * c; f.x += (i % 2 ? 1 : -1) * 0.05 * c; }
  },
});

function dauPhu(s: Carve) {
  s.on('head').sweep(HIDE, [[0, 1.572, -.122, .134, .136], [0, 1.681, -.179, .167, .175], [0, 1.796, -.17, .18, .173],
    [0, 1.901, -.142, .162, .153], [0, 1.978, -.12, .122, .114]], { n: 12, flute: .037 });
  s.lump(0x251315, [0, 1.704, -.336], [.106, .051, .035], O, .05, 1, false);
  s.lump(0x643329, [0, 1.68, -.361], [.057, .013, .016], O, .02, 1, false);
  s.sweep(0x60372c, [[0, 1.862, -.309, .024], [0, 1.795, -.362, .044, .038], [0, 1.777, -.358, .062, .037]], { n: 8 });
  s.both(k => {
    matLua(s, [.072, 1.836, -.314], [-.1, -.321, .243], .036);
    s.sweep(MANE, [[.014, 1.845, -.349, .014], [.072, 1.877, -.33, .032], [.153, 1.878, -.253, .014]], { n: 7 });
    s.lump(BLACK, [.034, 1.764, -.38], [.015, .008, .011]);
    s.sweep(SINEW, [[.06, 1.782, -.325, .024], [.119, 1.775, -.289, .044], [.112, 1.697, -.291, .029]], { n: 7 });
    for (let j = 0; j < 4; j++) {
      const x = .013 + j * .023, y = 1.744 - .006 * j, z = -.359 + .002 * j * j;
      s.sweep(BONE, [[x, y, z, .012], [x, y - .024 - .014 * rnd(j, k), z - .007, .003]], { n: 5, steps: 1 });
      longCung(s, [x, 1.676, -.341 + .005 * j], [x * .487, -.125 + .048 * rnd(k, j), .023], .038, MANE, ASH);
    }
    s.sweep(BONE, [[.093, 1.676, -.326, .022], [.088, 1.719, -.344, .012], [.077, 1.751, -.349, .002]], { n: 5 });
    for (let j = 0; j < 5; j++) {
      const z = -.248 + .072 * j;
      s.sweep(j % 2 ? ASH : MANE, [[.136, 1.93, z, .037, .052], [.177, 1.795, z - .018, .042, .059],
        [.189, 1.695, z - .052, .033, .039], [.209, 1.587 + rnd(k, j) * .107, z - .083, .003]], { n: 5, steps: 2 });
    }
  });
  // Mũ thép có gân dập và chao đèn đồng.
  s.at([0, 1.899, -.154], [-.058, 0, 0], () => {
    s.lathe([[.158, -.016], [.224, -.015], [.232, .001], [.198, .023], [.179, .094], [.127, .151], [.061, .173], [0, .18]],
      14, [BLACK, EDGE, IRON, STEEL, STEEL, IRON, STEEL], O, O, true, [1, 1, 1.129]);
    s.band(BRONZE, .188, .031, .009, [0, .047, 0], O, 14, [1, 1, 1.09]);
    for (let j = 0; j < 8; j++) s.at(O, [0, j * TAU / 8, 0], () => {
      s.sweep(IRON, [[0, .014, -.208, .013], [0, .103, -.168, .014], [0, .162, -.093, .009], [0, .18, -.016, .005]], { n: 5, steps: 1 });
      s.bolt(WORN, .012, .011, [0, .039, -.202], FRONT);
    });
    s.lathe([[.064, -.061], [.084, -.046], [.086, .052], [.094, .064], [.091, .084], [.066, .085]], 12,
      [IRON, STEEL, BRONZE, WORN, BRONZE], [0, .096, -.192], FACE);
    s.lump(CORE, [0, .096, -.269], [.069, .069, .029], O, .01, 1, false);
    s.gem(GLOW, .046, .046, .018, [0, .096, -.289], O, 10);
  });
}

function guiThan(s: Carve) {
  s.on('chest').at([0, 1.553, .437], [.177, 0, 0], () => {
    s.lathe([[0, -.34], [.297, -.322], [.388, .276], [.365, .276]], 12, [BLACK, LEATHER, IRON], O, O, true, [1, 1, .672]);
    s.at(O, O, () => {
      for (let i = 0; i < 12; i++) s.at(O, [0, TAU * (i + .5) / 12, 0], () => {
        s.box(i % 2 ? STEEL : 0x53392e, .056, .644, .04, [0, -.023, .337], [.147, 0, 0], WORN);
        for (const y of [-.209, .219]) s.bolt(WORN, .017, .012, [0, y, .374 + .151 * y]);
      });
    }, [1, 1, .69]);
    for (const y of [-.211, .219]) s.band(IRON, .352 + y * .15, .048, .018, [0, y, 0], O, 12, [1, 1, .714]);
    for (let j = 0; j < 15; j++) {
      const a = j * 2.399, r = .292 * Math.sqrt(j / 14), x = Math.sin(a) * r, z = Math.cos(a) * r * .62;
      s.lump([ASH, STEEL, BLACK][j % 3], [x, .391 - r * .468 + .052 * rnd(j), z], [.109, .104, .108], [a, 0, a], .166, 0, true, j);
    }
  });
}

function thanPhu(s: Carve) {
  s.on('chest').sweep(HIDE, [[0, .792, .022, .417, .369], [0, .98, -.068, .553, .487], [0, 1.157, -.065, .561, .505],
    [0, 1.384, -.009, .478, .404], [0, 1.534, .025, .488, .329], [0, 1.676, .019, .29, .206], [0, 1.749, -.04, .144]],
    { n: 18, steps: 2, flute: .014, skin: ['body', .06, .248, 'chest'], even: true });
  s.lump(0x543830, [0, 1.124, -.238], [.501, .306, .374], [-.15, 0, 0], .035, 2, false);
  // Mạch than hồng rạn ra từ dưới bụng, chia nhánh sang hai vai.
  s.both(() => {
    vein(s, [[.023, .957, -.563], [.064, 1.021, -.591], [.12, 1.035, -.592], [.187, 1.141, -.584],
      [.224, 1.13, -.579], [.284, 1.199, -.536], [.323, 1.199, -.515], [.347, 1.247, -.433]], .009, FIRE);
    vein(s, [[.119, 1.035, -.599], [.14, 1.13, -.608], [.083, 1.174, -.608], [.091, 1.22, -.588], [.055, 1.285, -.558]], .005, COAL_RED);
    vein(s, [[.227, 1.134, -.574], [.271, 1.089, -.556], [.306, 1.102, -.539], [.372, 1.061, -.484]], .006, LAVA);
    s.lump(0x50352c, [.173, 1.436, -.168], [.221, .121, .179], [0, 0, .09], .039, 1, false);
    s.sweep(LEATHER, [[.298, 1.289, .386, .052, .024], [.33, 1.645, .248, .054, .026], [.283, 1.692, -.007, .056, .024],
      [.348, 1.49, -.319, .047, .021], [.412, 1.237, -.415, .051, .023], [.423, .956, -.389, .058, .027]],
      { n: 6, steps: 3, skin: ['chest', .8, 1, 'body'] });
    s.at([.392, 1.32, -.397], [-.39, -.465, .195], () => {
      for (const i of [-1, 1]) {
        s.box(EDGE, .137, .014, .018, [0, .047 * i, -.023]);
        s.box(IRON, .016, .108, .018, [.066 * i, 0, -.023]);
      }
      s.box(BRONZE, .014, .068, .017, [0, 0, -.038]);
    });
    s.on('body').box(0x543a30, .157, .184, .094, [.439, .949, -.336], [0, -.721, -.234], BRONZE);
    s.bolt(WORN, .017, .014, [.481, .986, -.38], [0, Math.PI - .72, 0]);
  });
  s.on('body').lathe([[.577, .608], [.563, .811], [.531, .977]], 15, [LEATHER, 0x352728], [0, 0, -.033], O, true, [1, 1, .944]);
  s.band(LEATHER, .536, .087, .025, [0, .96, -.047], O, 18, [1, 1, .966]);
  // Tạp dề da dày, mép dưới cháy nham nhở.
  for (let j = 0; j < 22; j++) {
    const a = TAU * j / 22, x = Math.sin(a), z = -Math.cos(a), h = .411 + .123 * rnd(j, 5), w = .097 + .024 * rnd(j, 11);
    s.sweep(t => t < .85 ? (j % 3 === 0 ? 0x47302d : LEATHER) : j % 3 ? MANE : 0x812b15, [[x * .535, .966, z * .523 - .043, .093, .018],
      [x * .587, .747, z * .505 - .019, w, .039], [x * .602, h, z * .507 - .028, w * .91, .024],
    [x * .613, h - .098 * rnd(j, 3), z * .531 - .033, .012, .012]], { side: [-z, 0, x], steps: 2, n: 5, flat: true });
    for (let m = 0; m < 3; m++) {
      const d = a + .093 * (m - 1), len = .112 + .098 * rnd(j, m);
      if ((j + m) % 3 === 1) vein(s, [[x * .609, h + .052, z * .527 - .028], [x * .631, h - .011, z * .538 - .028],
      [x * .622, h - len * .427, z * .555 - .028]], .006, FIRE);
      s.leaf(LEATHER, [Math.sin(d) * .596, h + .089, -Math.cos(d) * .519 - .028], [x * .029, -len, z * .039],
        [x, .043, z], .071, .019, (j + m) % 4 ? MANE : 0x972910, .041);
    }
    if (j % 2) s.bolt(BRONZE, .014, .011, [x * .556, .967, z * .542 - .044], [0, Math.PI - a, 0]);
  }
  s.box(BLACK, .168, .101, .034, [0, .965, -.591]);
  s.hoop(BRONZE, .042, .022, .014, [0, .967, -.615], FACE, 8, [1.427, 1, 1]);
}

function chiPhu(s: Carve) {
  s.both(k => {
    s.limb(t => t > .696 ? LEATHER : HIDE, 'a1', 'a2', 'a3', [.181, .181, .146, .138, .094], { n: 11, steps: 2, flute: .048 });
    s.on('a1').lump(0x583d35, [.46, 1.502, .005], [.193, .197, .218], O, .053, 1, false);
    vein(s, [[.491, 1.692, -.048], [.519, 1.644, -.121], [.5, 1.596, -.175], [.579, 1.544, -.168], [.577, 1.482, -.18], [.658, 1.36, -.14]], .009, k > 0 ? CORE : LAVA);
    vein(s, [[.578, 1.542, -.17], [.59, 1.597, -.135], [.64, 1.527, -.085], [.64, 1.493, -.086]], .006, COAL_RED);
    s.on('a2').at([.546, 1.067, -.154], [.964, 0, -.301], () => {
      s.lathe([[.097, -.119], [.133, -.071], [.147, .104], [.146, .132]], 10, [BLACK, LEATHER, IRON]);
      cuff(s, [0, .071, 0], .146, .05, O, STEEL, 6);
      s.band(BRONZE, .127, .024, .014, [0, -.067, 0], O, 10);
    });
    // Cổ găng bám tay, các ngón khép vào hai cán kìm kể cả lúc nồi nghiêng.
    s.sweep(LEATHER, [[.523, 1.031, -.205, .118], [.532, 1.016, -.325, .139], [.509, 1.023, -.418, .119]],
      { n: 9, skin: ['a2', 0, .347, 'a3'] });
    s.on('a3').lump(LEATHER, [.504, 1.033, -.428], [.122, .111, .112], O, .054, 1, false);
    for (let i = 0; i < 4; i++) {
      const y = 1.078 - i * .04;
      s.sweep(0x4b342d, [[.579, y, -.458, .033], [.548, y, -.525, .032], [.493, y - .011, -.553, .03], [.452, y, -.515, .018]], { n: 6, steps: 2 });
    }
    s.sweep(LEATHER, [[.473, 1.102, -.424, .045], [.424, 1.078, -.494, .04], [.447, 1.036, -.535, .029]], { n: 6 });
    s.limb(0x372528, 'l1', 'l2', 'l3', [[.225, .257], .208, .178, .161, .135], { n: 9 });
    s.on('l2').lathe([[.141, .098], [.172, .147], [.157, .281], [.175, .41], [.162, .449]], 10, [BLACK, LEATHER, LEATHER, STEEL], [.29, 0, .043]);
    cuff(s, [.29, .251, .034], .158, .046, O, STEEL, 5);
    s.on('l3').sweep(LEATHER, [[.286, .135, .193, .133, .115], [.294, .146, .052, .176, .14],
      [.327, .123, -.131, .19, .113], [.336, .092, -.259, .161, .079], [.336, .071, -.296, .11, .054]], { n: 11 });
    s.band(IRON, .168, .041, .014, [.33, .109, -.172], [1.397, 0, .04], 10, [1, 1, .619]);
    s.lathe([[.172, .003], [.19, .018], [.184, .063]], 12, [BLACK, 0x2c2020], [.316, 0, -.056], O, true, [1, 1, 1.446]);
  });
}

function noiXi(s: Carve, g: Carve) {
  s.on('tool');
  for (const k of [-1, 1]) {
    const x = k === 1 ? .4 : -.35, y = k === 1 ? 1.03 : 1.05, z = k === 1 ? -.24 : -.22;
    s.sweep(STEEL, [[x + .098 * k, y + .017, z + .052, .033], [x, y, z, .036], [k * .514, 1.012, -.476, .034], [.055 + .213 * k, .989, -.56, .034],
      [.091, .991 - .025 * k, -.628, .038], [.131 - .161 * k, .942, -.691, .027], [.12 - .261 * k, .872, -.738, .029],
    [.12 - .261 * k, .852, -.93, .034]], { n: 7, steps: 1, flat: true });
    s.rod(IRON, .044, .084, [.12 - .266 * k, .855, -.925], SIDE, 8, EDGE);
  }
  s.drum(BRONZE, .059, .13, [.091, .99, -.628], O, 8, WORN);
  s.on('pot').at([.12, .581, -.925], O, () => {
    s.lathe([[0, 0], [.149, .012], [.207, .061], [.228, .253], [.242, .289], [.249, .344], [.214, .35], [.206, .267]], 14,
      [BLACK, STEEL, 0x443432, 0x553429, STEEL, EDGE, RUST]);
    s.band(IRON, .205, .035, .013, [0, .076, 0], O, 14);
    s.band(IRON, .227, .033, .012, [0, .235, 0], O, 14);
    for (let i = 0; i < 10; i++) s.at(O, [0, TAU * i / 10, 0], () => {
      s.bolt(WORN, .012, .011, [0, .237, .237]);
      if (i % 2 === 0) s.box(BRONZE, .031, .167, .019, [0, .156, .219], [.129, 0, 0]);
    });
    s.lathe([[.209, .312], [.177, .32], [.129, .313], [.094, .319], [0, .311]], 18, [COAL_RED, LAVA, CORE, GLOW]);
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6;
      s.lump(i % 2 ? LAVA : CORE, [.142 * Math.sin(a), .319, .142 * Math.cos(a)], [.037, .014, .027], O, .121, 0);
    }
  });
  g.on('pot').sweep(t => t < .21 || t > .79 ? 0xff8136 : 0xffdfa0, [[-.142, .857, -.926, .024], [-.137, .983, -.923, .03],
    [-.027, 1.095, -.904, .029], [.12, 1.122, -.898, .032], [.267, 1.095, -.904, .029], [.377, .983, -.923, .03], [.382, .857, -.926, .024]],
    { n: 7, steps: 2, even: true });
}

/** Phu Xỉ. Thợ lò gùi than, quai nồi xỉ là vùng ngắt. */
const phuXi = species({ ...PHU_XI, net: true, han: true, lo: 1, bung: { da: [0x543830, HIDE, 0x50352c], y0: 0.98, y1: 1.42, x: 0.42, ron: 1.2, kieu: 'beo', sau: 0.02 },
  hex: 0xff9a2a, idle: 1.3, reach: 1,
  bones: { body: ['', 0, 0.92, 0.04], chest: ['body', 0, 1.2, 0.06], head: ['chest', 0, 1.68, -0.1], 'a1*': ['chest', 0.44, 1.52, 0], 'a2*': ['a1*', 0.62, 1.2, 0.04], 'a3*': ['a2*', 0.5, 0.98, -0.28], tool: ['chest', 0.1, 0.98, -0.46], pot: ['tool', 0.12, 0.82, -0.86], 'l1*': ['body', 0.24, 0.84, 0.03], 'l2*': ['l1*', 0.29, 0.48, -0.03], 'l3*': ['l2*', 0.29, 0.14, 0.06] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.6, lift: 0.12, bob: 0.03, sway: 0.07, lean: 0.05, toe: 0.4 },
  carve(s, g) {
    dauPhu(s);
    thanPhu(s);
    guiThan(s);
    chiPhu(s);
    noiXi(s, g);
  },
  pose(n, b, F, r) {
    const step = Math.sin(b.ph) * b.move; n.body.rotation.y = step * 0.08; n.chest.rotation.y = -step * 0.12 + b.B * 0.35 - b.H * 0.45; n.chest.rotation.x = b.br * 0.015 + 0.1 * b.W - 0.22 * b.X - 0.16 * b.H; n.chest.scale.setScalar(1 + b.br * 0.008 + 0.03 * b.W);
    n.head.rotation.x = 0.04 - n.chest.rotation.x * 0.6 - 0.1 * b.W; n.head.rotation.y = Math.sin(b.t * 0.7 + b.seed * 11) * 0.2 * (1 - b.move) * (1 - b.W);
    // Lấy đà: nhấc nồi lên cao rồi nghiêng dần; nổ: dúi xuống rót
    n.tool.position.y += b.W * 0.1 - b.X * 0.12 + b.B * 0.16 - b.H * 0.06; n.tool.position.z += -b.X * 0.14 + b.B * 0.14 - b.H * 0.22; n.tool.rotation.x = 0.22 * b.W - 0.4 * b.X + 0.25 * b.B - 0.25 * b.H + b.shake * 0.04; n.tool.rotation.y = b.B * 0.4 - b.H * 0.35;
    n.pot.rotation.x = -n.tool.rotation.x * 0.8 - n.chest.rotation.x - 0.32 * b.W - 1.05 * b.X + Math.sin(b.t * 2 + b.ph) * 0.05; n.pot.rotation.z = Math.sin(b.ph) * 0.1 * b.move;
    // Găng nắm cán kìm: cổ tay xoay đúng theo kìm, nên buông kìm ra thì bàn tay vẫn ở lại với cánh tay
    r.spin(n, 'tool', NAM); r.point(n, 'tool', [0.5, 0.98, -0.28], A); r.reach(n, 'a1R', A.x, A.y, A.z, 0.8, -0.2, 0.5, NAM); r.point(n, 'tool', [-0.5, 0.98, -0.28], A); r.reach(n, 'a1L', A.x, A.y, A.z, -0.8, -0.2, 0.5, NAM);
    F[0].z += -0.1 * b.X; F[1].z += 0.08 * b.X;
  },
});

// Bán kính bánh và bước di chuyển giữ theo trục quay gốc.
const TRACK = { r: 0.3, zf: -0.42, zr: 0.46, pitch: 0.176, lug: 0.04 };

function banhThep(s: Carve, bone: 'wf' | 'wr') {
  const { r, lug } = TRACK;
  s.on(bone).at(s.pos(bone), SIDE, () => {
    s.lathe([[0, -.114], [.249, -.111], [.295, -.129], [r, .129], [.251, .128], [.219, .091], [.097, .107], [.083, .178], [0, .178]], 16,
      [STEEL, IRON, ASH, IRON, BRONZE, STEEL, IRON, EDGE]);
    s.hoop(BRONZE, .106, .037, .021, [0, .112, 0], O, 12);
    for (let i = 0; i < 16; i++) s.at(O, [0, i * TAU / 16, 0], () => {
      s.box(i % 2 ? 0x504140 : STEEL, .113, .272, lug, [0, 0, r + lug * .427], O, WORN);
      if (i % 2 === 0) {
        s.box(IRON, .036, .023, .101, [0, .107, .171], O, WORN);
        s.bolt(BRONZE, .017, .013, [0, .116, .18], [-Math.PI / 2, 0, 0]);
      }
    });
  });
}

function gamMay(s: Carve) {
  s.on('body').box(ASH, .497, .299, .927, [0, .492, .021], O, STEEL);
  s.drum(IRON, .322, .146, [0, .734, 0], O, 12, BRONZE);
  for (const z of [TRACK.zf, TRACK.zr]) s.rod(IRON, .094, 1.043, [0, .34, z], SIDE, 10);
  s.both(() => {
    banhThep(s, 'wf');
    banhThep(s, 'wr');
    s.on('body').box(IRON, .082, .177, 1.029, [.263, .406, .018], O, WORN);
    s.drum(BRONZE, .12, .066, [.218, .408, -.529], FACE, 9, EDGE);
    s.rod(STEEL, .069, .041, [.218, .408, -.57], FACE, 7, WORN);
    s.rod(IRON, .044, .386, [.223, .637, -.492], O, 8);
    for (const y of [.529, .741]) s.drum(STEEL, .076, .065, [.223, y, -.492], O, 8, WORN);
    s.sweep(BRONZE, [[.22, .68, -.499, .033], [.26, .836, -.472, .033], [.278, .844, -.199, .032]], { n: 6, steps: 2 });
  });
  s.drum(STEEL, .116, .131, [0, .517, -.511], FACE, 10, IRON);
  s.hoop(BRONZE, .06, .044, .012, [0, .509, -.589], FACE, 9);
  s.box(IRON, .464, .054, .067, [0, .72, -.517], O, EDGE);
}

function loHoi(s: Carve, g: Carve) {
  s.on('torso').lathe([[.263, .729], [.316, .773], [.336, .91], [.413, 1.063], [.422, 1.462], [.38, 1.598], [.317, 1.628]], 16,
    [IRON, 0x4c3025, STEEL, 0x432d29, STEEL, IRON]);
  cuff(s, [0, .871, 0], .318, .084, O, STEEL, 9, 14);
  // Khe cửa lò hẹp theo mặt trụ, vòm tròn phía trên mỗi thanh chắn.
  for (let j = -3; j <= 3; j++) s.at(O, [0, j * .243, 0], () => {
    s.panel([[-.061, .151], [-.061, -.162], [.061, -.162], [.061, .151], [0, .199]], .031, [0, 1.244, -.425], FRONT, BLACK, BRONZE);
    s.lathe([[.036, -.129], [.037, -.044], [.038, .096], [.029, .134], [0, .15]], 8,
      [GLOW, CORE, LAVA, FIRE], [0, 1.229, -.429], O, false, [1, 1, .53]);
    s.rod(IRON, .016, .373, [.052, 1.258, -.441], O, 6);
  });
  for (const y of [1.045, 1.461]) {
    s.lathe([[.409, -.041], [.462, -.034], [.466, .023], [.427, .044]], 16, [WORN, STEEL, IRON], [0, y, 0]);
    for (let i = 0; i < 12; i++) s.at([0, y, 0], [0, i * TAU / 12, 0], () => s.bolt(WORN, .017, .015, [0, 0, .457]));
  }
  s.on('head').lathe([[.412, 1.489], [.395, 1.583], [.311, 1.69], [.164, 1.747], [.123, 1.771]], 16,
    [IRON, STEEL, 0x493432, IRON]);
  for (let i = 0; i < 8; i++) s.at(O, [0, i * TAU / 8, 0], () => {
    s.sweep(IRON, [[0, 1.491, .405, .017], [0, 1.593, .387, .022], [0, 1.706, .287, .021], [0, 1.757, .155, .016]], { n: 5, steps: 1 });
    s.bolt(WORN, .016, .015, [0, 1.569, .399]);
  });
  s.lathe([[.159, 1.716], [.173, 1.786], [.118, 1.819], [.101, 2.102], [.141, 2.142], [.145, 2.176], [.102, 2.184], [.083, 2.065]],
    14, [STEEL, WORN, 0x544039, IRON, BRONZE, EDGE, BLACK]);
  s.rod(COAL_RED, .099, .01, [0, 2.108, 0], O, 12);
  for (const y of [1.86, 2.068]) s.band(STEEL, .109, .031, .017, [0, y, 0], O, 12);
  s.on('torso').box(ASH, .496, .457, .189, [0, 1.19, .409], O, IRON);
  for (let j = 0; j < 5; j++) s.box(IRON, .043, .347, .041, [(j - 2) * .077, 1.201, .513], O, WORN);
  s.both(k => {
    s.sweep(BRONZE, [[.139, .914, .284, .041], [.238, 1.039, .552, .043], [.251, 1.459, .546, .052], [.251, 1.743, .464, .059]], { n: 7 });
    cuff(s, [.251, 1.707, .47], .069, .066, [-.21, 0, 0], STEEL, 0);
    const tube: Knot[] = [[.25, 1.724, .464, .054], [.279, 1.882, .423, .06], [.39, 1.886, .172, .055], [.407, 1.812, .031, .051]];
    if (k === 1) g.on('torso').sweep(t => t < .283 || t > .751 ? 0xff832d : 0xffe0a1, tube, { n: 8, steps: 3, even: true });
    else s.sweep(RUST, tube, { n: 8, steps: 3 });
    s.sweep(IRON, [[.408, 1.832, .048, .058], [.431, 1.706, -.041, .054], [.421, 1.508, -.057, .057]], { n: 8 });
    cuff(s, [.42, 1.793, .012], .066, .063, [.671, 0, 0], BRONZE, 0);
    s.sweep(RUST, [[.184, .799, -.185, .029], [.368, .928, -.214, .031], [.504, 1.158, .082, .026], [.441, 1.396, .177, .029],
      [.279, 1.427, .272, .028]], { n: 6 });
  });
}

function tayKhoan(s: Carve) {
  s.on('a1').drum(IRON, .144, .154, [.459, 1.503, -.041], SIDE, 10, BRONZE);
  s.at([.605, 1.461, -.051], [0, .074, -1.868], () => {
    s.drum(RUST, .087, .31, O, O, 8, IRON);
    for (const y of [-.104, .11]) s.band(STEEL, .082, .043, .019, [0, y, 0], O, 8);
    s.box(BRONZE, .096, .237, .021, [0, .019, -.083], O, EDGE);
    s.sweep(BLACK, [[.012, -.109, .046, .023], [-.157, -.102, .069, .021], [-.193, .132, .04, .021], [-.078, .146, .031, .02]], { n: 6 });
  });
  s.on('a2').drum(STEEL, .119, .237, [.74, 1.42, -.06], FACE, 10, WORN);
  s.drum(BRONZE, .063, .064, [.74, 1.42, -.185], FACE, 8, EDGE);
  const rot: P3 = [.715, 0, 0];
  s.at([.731, 1.265, -.191], rot, () => {
    s.rod(RUST, .089, .327, O, O, 10);
    for (const y of [-.139, .133]) s.drum(IRON, .113, .071, [0, y, 0], O, 9, WORN);
    s.rod(BRONZE, .018, .265, [.1, 0, 0], O, 6);
    s.sweep(LEATHER, [[.088, .186, .039, .024], [.198, .182, .043, .022], [.165, -.134, .025, .022], [.104, -.147, 0, .023]], { n: 6 });
  });
  s.on('a3').at([.715, .979, -.437], rot, () => {
    s.rod(EDGE, .064, .572, [0, .147, 0], O, 8);
    s.lathe([[.121, -.186], [.173, -.161], [.181, -.131], [.172, -.024], [.11, .03], [.089, .043]], 12,
      [IRON, EDGE, STEEL, IRON, WORN]);
    cuff(s, [0, -.071, 0], .16, .056, O, 0x563831, 7, 11);
  });
  // Gờ xoắn thuôn dần quanh đúng trục quay của mũi khoan.
  s.on('bit').at(s.pos('bit'), rot, () => {
    s.lathe([[.001, -.513], [.035, -.415], [.123, -.147], [.14, -.056], [.139, .015]], 12,
      [WORN, 0x5e4338, IRON, BLACK], O, O, false);
    s.sweep(t => t > .786 ? WORN : IRON, Array.from({ length: 51 }, (_, i) => {
      const t = i / 50, a = t * 3.87 * TAU, r = (1 - t) * .158 + .007;
      return [r * Math.cos(a), -.069 - .431 * t, r * Math.sin(a), .027 - .022 * t, .021 - .017 * t];
    }), { n: 5, steps: 1, flat: true, even: true });
  });
}

/** Máy Đục Hơi: nồi hơi trên bốn bánh gầu, hai tay pít-tông lắp mũi khoan; ống hơi vòng từ lưng qua vai phải là vùng ngắt. */
const mayDuc = species({ ...MAY_DUC, net: true, han: true, lo: 0,
  hex: 0xffa030, idle: 1.15, reach: 1.1, fall: 1,
  bones: { body: ['', 0, 0.6, 0], torso: ['body', 0, 0.92, 0], head: ['torso', 0, 1.5, 0], 'a1*': ['torso', 0.47, 1.5, -0.04], 'a2*': ['a1*', 0.74, 1.42, -0.06], 'a3*': ['a2*', 0.72, 1.12, -0.32], 'bit*': ['a3*', 0.71, 0.86, -0.55], 'wf*': ['body', 0.52, 0.34, -0.42], 'wr*': ['body', 0.52, 0.34, 0.46], lt: ['body', 0, 0.64, 0], lb: ['body', 0, 0.04, 0] },
  carve(s, g) {
    gamMay(s);
    loHoi(s, g);
    s.both(() => tayKhoan(s));
  },
  gait: { stride: TRACK.pitch * 8, duty: 0.5, lift: 0, bob: 0, sway: 0, lean: 0 },
  pose(n, b) {
    const run = (b.ph / (Math.PI * 2)) * TRACK.pitch * 8, slip = ((run % TRACK.pitch) + TRACK.pitch) % TRACK.pitch; for (const w of [n.wfR, n.wfL, n.wrR, n.wrL]) w.rotation.x = -run / (TRACK.r + TRACK.lug); n.lb.position.z += slip; n.lt.position.z += TRACK.pitch - slip;
    const chug = Math.sin(b.t * 11 + b.seed * 5) * (0.006 + 0.006 * b.move + 0.012 * b.W); n.torso.position.y += chug; n.head.position.y += chug * 0.7 + 0.03 * b.W; n.body.rotation.x = -0.05 * b.H - 0.09 * b.X + 0.06 * b.W; n.body.rotation.z = Math.sin(b.ph * 1.3) * 0.012 * b.move;
    n.torso.rotation.y = Math.sin(b.t * 0.6 + b.seed * 9) * 0.12 * (1 - b.W) * (1 - b.move) + b.B * 0.4 - b.H * 0.5; n.torso.rotation.x = b.shake * 0.02; n.head.rotation.y = Math.sin(b.t * 0.8 + b.seed * 9) * 0.2 * (1 - b.W);
    // Lấy đà: hai tay giơ cao, pít-tông thụt vào; nổ: giáng thẳng, pít-tông bung hết
    for (const k of [1, -1] as const) {
      const a1 = k > 0 ? n.a1R : n.a1L, a2 = k > 0 ? n.a2R : n.a2L, a3 = k > 0 ? n.a3R : n.a3L, bit = k > 0 ? n.bitR : n.bitL, one = k > 0 ? 1 : 0.25;
      a1.rotation.x = 1.25 * b.W - 0.42 * b.X + one * (-0.5 * b.B + 0.8 * b.H) + Math.sin(b.t * 1.6 + k) * 0.03; a1.rotation.z = k * (0.42 * b.W); a2.rotation.x = 0.55 * b.W - 0.15 * b.X + one * (0.5 * b.B + 0.1 * b.H) + b.shake * 0.08;
      const slide = 0.08 * b.W - 0.19 * b.X - one * 0.14 * b.H + 0.012 * Math.sin(b.t * 11 + k); a3.position.y += slide * 0.755; a3.position.z += slide * 0.656; SPIN.setFromAxisAngle(AXIS, -b.t * 2 - (b.W + b.X + b.H * one) * 9); bit.quaternion.copy(SPIN);
    }
  },
});
const AXIS = new THREE.Vector3(0, Math.cos(0.715), Math.sin(0.715)), SPIN = new THREE.Quaternion();

// Hàm dưới và các răng nhỏ theo khớp cắn. Đôi nanh lớn có đai sắt riêng, nằm ngoài má.
function dauNanhDen(s: Carve) {
  s.on('head').sweep(MANE, [[0, 1.959, -.564, .409, .483], [0, 1.932, -.852, .508, .499], [0, 1.878, -1.087, .421, .381],
    [0, 1.762, -1.29, .326, .286], [0, 1.681, -1.483, .239, .217], [0, 1.649, -1.608, .198, .154]], { n: 15, steps: 3, flute: .039 });
  s.lathe([[.246, -.082], [.253, -.068], [.229, .032], [.21, .051]], 14, [WORN, STEEL, IRON], [0, 1.687, -1.503],
    [-1.866, 0, 0], true, [1, 1, .893]);
  momHeo(s, [0, 1.635, -1.654], .232);
  for (let j = 0; j < 3; j++) {
    s.sweep(j % 2 ? 0x392a28 : LEATHER, [[-.216, 1.803 + .06 * j, -1.353 + .062 * j, .026],
      [0, 1.882 + .081 * j, -1.466 + .082 * j, .034], [.216, 1.803 + .06 * j, -1.353 + .062 * j, .026]], { n: 6 });
  }
  s.on('jaw').sweep(0x241b1c, [[0, 1.58, -.935, .298, .198], [0, 1.451, -1.16, .276, .156],
    [0, 1.377, -1.39, .204, .099], [0, 1.398, -1.538, .131, .067]], { n: 11 });
  s.sweep(0x7d2820, [[0, 1.535, -1.034, .147, .063], [0, 1.48, -1.249, .171, .082], [0, 1.424, -1.514, .102, .029]], { n: 8 });
  s.both(k => {
    s.on('jaw');
    for (let j = 0; j < 4; j++) {
      const x = .026 + j * .038, z = -1.511 + .009 * j * j;
      s.sweep(BONE, [[x, 1.407, z, .022], [x, 1.468 + .039 * rnd(k, j), z - .021, .002]], { n: 5, steps: 1 });
    }
    s.sweep(0x36181a, [[.207, 1.576, -1.262, .092, .063], [.194, 1.531, -1.145, .106, .125], [.169, 1.427, -1.292, .052, .055]],
      { n: 7, skin: ['head', 0, .91, 'jaw'] });
    for (let i = 0; i < 3; i++) longCung(s, [.055 * i, 1.363, -1.287], [.056, -.186 - .036 * rnd(i, k), .137], .074);
    s.on('head');
    matLua(s, [.292, 1.976, -1.275], [.089, -.693, .407], .082);
    s.sweep(ASH, [[.102, 1.997, -1.316, .041], [.218, 2.031, -1.302, .067], [.324, 2.101, -1.218, .084, .059],
      [.451, 2.172, -1.011, .071], [.512, 2.232, -.851, .008]], { n: 7, steps: 2 });
    s.sweep(0x483231, [[.218, 1.94, -1.323, .019], [.309, 1.918, -1.269, .031], [.403, 1.968, -1.132, .027]], { n: 6 });
    s.lump(0x302327, [.268, 1.724, -1.241], [.152, .177, .184], [-.32, -.42, 0], .052, 1, false);
    for (let j = 0; j < 4; j++) {
      const x = .026 + j * .044;
      s.sweep(BONE, [[x, 1.537, -1.56 + .012 * j, .023], [x, 1.44 + .047 * rnd(j, k), -1.574 + .019 * j, .002]], { n: 5, steps: 1 });
    }
    s.sweep(0xb9946a, [[.211, 1.521, -1.431, .049], [.26, 1.359, -1.521, .035], [.269, 1.214, -1.617, .004]], { n: 7 });
    s.drum(STEEL, .152, .163, [.324, 1.566, -1.349], [0, .469, -1.57], 10, WORN);
    s.sweep(t => t < .19 ? 0x8a5e3c : t < .524 ? 0x9e7753 : t < .821 ? 0xb39472 : BONE,
      [[.3, 1.561, -1.354, .107], [.459, 1.522, -1.448, .132], [.599, 1.569, -1.548, .112],
      [.682, 1.713, -1.608, .094], [.682, 1.923, -1.659, .055], [.608, 2.096, -1.686, .003]], { n: 10, steps: 3, flute: .061, even: true });
    s.band(BRONZE, .128, .051, .012, [.465, 1.524, -1.451], [.02, .551, -1.548], 10);
    vein(s, [[.44, 1.504, -1.572], [.534, 1.543, -1.643], [.63, 1.681, -1.689], [.645, 1.847, -1.708], [.625, 2.051, -1.698]], .009, 0xe7c69b);
    for (let i = 0; i < 6; i++) {
      longCung(s, [.312, 1.609 + i * .071, -1.169], [.182, -.236 + i * .036, .221 + .119 * rnd(i, k)], .097, MANE, i % 2 ? 0x412b25 : ASH);
      longCung(s, [.37, 1.613 + i * .102, -.933], [.161, -.284 + .032 * i, .183], .134, ASH, i % 2 ? MANE : 0x49332e);
      longCung(s, [i * .059, 2.092, -1.198], [.051, .345 - .027 * i + .09 * rnd(k, i), .322], .101, MANE, 0x49332e);
    }
    s.hoop(RUST, .077, .049, .031, [.431, 1.755, -1.154], [0, 0, -1.524], 10, [1, 1, 1.277]);
    taiHeo(s, [.319, 2.194, -.973], .295);
  });
}

function thanNanhDen(s: Carve) {
  s.on('body').sweep(MANE, [[0, 1.755, -.973, .423, .478], [0, 1.845, -.682, .689, .737], [0, 1.871, -.259, .76, .817],
    [0, 1.785, .244, .675, .683], [0, 1.754, .689, .652, .59], [0, 1.782, 1.034, .48, .46], [0, 1.824, 1.225, .157]],
    { n: 16, steps: 2, flute: .04, even: true });
  s.both(k => {
    // Sống bờm cao ở vai rồi hạ dần về phía giáp hông.
    for (let i = 0; i < 10; i++) {
      const z = -.992 + i * .137, y = 2.184 + .426 * Math.sin(.287 * i + .087), h = .498 - .013 * i + .156 * rnd(i, k);
      longCung(s, [.034, y, z], [.067, h, .396 + .144 * rnd(k, i)], .128, MANE, i % 2 ? 0x3c3031 : ASH);
      longCung(s, [.134, y - .017, z], [.142, h * .773, .393], .112, ASH, i % 3 ? MANE : 0x654336);
      longCung(s, [.269, y - .058, z], [.153, h * .569, .414], .127, MANE, 0x47322d);
      longCung(s, [.047, y + .116, z], [.148, h * .896, .278 + .176 * rnd(i, 5)], .043, ASH, i % 2 ? 0x54413d : MANE);
      if (i % 3 === 1) longCung(s, [.112, y + .124, z + .049], [.128, h * .694, .387], .019, 0x783a25, COAL_RED);
    }
    for (let i = 0; i < 10; i++) {
      const z = -.839 + .195 * i;
      longCung(s, [.38, 1.497, z], [.095, -.372 - .136 * rnd(i, k), .174], .129, MANE, ASH);
      longCung(s, [.239, 1.386, z], [.114, -.334 - .13 * rnd(k, i), .224], .136, ASH, MANE);
      if (i < 4) {
        longCung(s, [.537, 1.731, z], [.171, -.421, .174], .129, MANE, 0x49332d);
        longCung(s, [.527, 1.965, z], [.179, -.421, .204], .162, ASH, MANE);
      }
    }
    vein(s, [[.341, 1.448, -.91], [.274, 1.337, -.857], [.296, 1.278, -.819], [.222, 1.144, -.77]], .014, FIRE);
  });
  s.on('tail').sweep(ASH, [[0, 1.93, 1.07, .076], [0, 2.082, 1.342, .061], [.054, 2.08, 1.497, .052],
    [.09, 1.908, 1.587, .042], [.109, 1.688, 1.614, .021]], { n: 7 });
  for (let j = -1; j <= 1; j++) longCung(s, [.102, 1.823, 1.587], [j * .075, -.338, .078], .072, MANE, 0x4c3531);
}

function chanNanhDen(s: Carve, q: 'f' | 'h', k: number) {
  const front = q === 'f', [x, y, z] = s.pos(q + '1'), [u, v, w] = s.pos(q + '2');
  s.limb(MANE, q + '1', q + '2', q + '3', [[.304, .387], [.262, .322], [.203, .224], .171, .153], { n: 11, flute: .051 }, front ? -.014 : .059);
  s.on(q + '1').lump(ASH, [x, y - .022, z], [.313, .464, .381], O, .049, 1, false);
  for (let i = 0; i < 5; i++) {
    longCung(s, [x + .217, y + .116 - i * .125, z - .143], [.114, -.279, .087 + .131 * rnd(k, i)], .113, MANE, i % 2 ? ASH : 0x463433);
    longCung(s, [x + .197, y + .153 - i * .129, z + .075], [.098, -.322, .181], .128, ASH, MANE);
  }
  vein(s, [[x + .267, y + .185, z - .158], [x + .317, y + .032, z - .116], [x + .339, y - .024, z - .162],
    [x + .32, y - .172, z - .146], [x + .271, y - .237, z - .082], [x + .291, y - .317, z - .034]], .012, COAL_RED);
  s.on(q + '2');
  for (let j = 0; j < 4; j++) longCung(s, [u + .143, v - .069 * j, w + .041], [.061, -.229, .134], .083, MANE, ASH);
  if (front) {
    for (const t of [0, 1]) {
      const p: P3 = [.575, .807 - .309 * t, -.375 - .106 * t], rot: P3 = [.311, 0, -.039];
      s.at(p, rot, () => {
        const r = .203 - .031 * t;
        cuff(s, O, r, .112, O, STEEL, 7, 12);
        for (const i of [-1, 1]) s.band(WORN, r * 1.149, .017, .009, [0, i * .047, 0], O, 12);
        s.slab([0, .068, -r], [0, -.16, -.029], [0, 0, -1], .229, .051, t + 8, PLATE);
      });
    }
  }
  mongChe(s, q + '3', front ? .277 : .242);
}

function giapHong(s: Carve) {
  s.on('body');
  s.both(k => {
    for (let i = 0; i < 3; i++) {
      const z = .153 + i * .292;
      for (let j = 0; j < 4; j++) {
        const a = .158 + j * .459, x = Math.sin(a), y = Math.cos(a);
        s.slab([x * .617, 1.841 + y * (.694 - .044 * i), z - .161], [x * .104, -.173 + .052 * y, .484],
          [x, y, .135], .395, .078, i * 5 + j + 9 * k, PLATE);
      }
      for (let j = 0; j < 2; j++) longCung(s, [.52, 1.855 - .192 * j, z + .161], [.148, -.484, .265], .146, MANE, ASH);
    }
    for (const z of [.224, .828]) {
      s.sweep(LEATHER, [[0, 2.597, z, .083, .041], [.489, 2.444, z, .078, .047], [.737, 2.081, z, .081, .051],
        [.746, 1.724, z + .037, .074, .046], [.511, 1.238, z + .084, .069, .033]], { n: 6, steps: 3, side: [0, 0, 1] });
      s.at([.764, 1.891, z + .022], [0, Math.PI / 2, 0], () => {
        for (const i of [-1, 1]) {
          s.box(IRON, .211, .028, .043, [0, .127 * i, .023], O, EDGE);
          s.box(IRON, .032, .259, .043, [i * .093, 0, .023], O, EDGE);
        }
        s.box(BRONZE, .028, .131, .027, [0, .058, .051]);
        s.bolt(WORN, .022, .018, [0, -.241, .018]);
      });
    }
    chanNanhDen(s, 'f', k);
    chanNanhDen(s, 'h', k);
  });
  for (let j = 0; j < 3; j++) s.slab([-.455 - j * .124, 2.431 - j * .236, -.681], [-.174, -.269, .573],
    [-.712 - .093 * j, .63 - j * .252, -.157], .552, .078, 18 + j, PLATE);
}

// Khiên sơn son treo trên trục vai phải, khung thép chạy theo đường bao.
function khienDo(s: Carve, g: Carve) {
  const rim: [number, number][] = [[-.374, .538], [-.47, .425], [-.489, -.11], [-.344, -.423], [0, -.774],
  [.344, -.423], [.489, -.11], [.47, .425], [.374, .538], [0, .639]];
  s.on('body').sweep(LEATHER, [[.37, 2.556, -.512, .119, .057], [.578, 2.561, -.613, .119, .055],
    [.804, 2.47, -.721, .104, .056], [.884, 2.39, -.813, .104, .057]], { n: 6, side: [0, 0, 1] });
  s.sweep(IRON, [[.479, 2.004, -.592, .066], [.739, 2.023, -.779, .062], [.88, 2.09, -.816, .058]], { n: 7 });
  for (const y of [2.087, 2.477]) {
    s.drum(STEEL, .141, .084, [.88, y, -.8], O, 11, WORN);
    s.bolt(BRONZE, .029, .021, [.88, y, -.93], FRONT);
  }
  s.band(IRON, .118, .042, .012, [.88, 2.279, -.8], O, 12);
  g.on('body').lathe([[.089, 2.119], [.119, 2.157], [.119, 2.39], [.091, 2.443]], 10, [0xff3914, 0xff8c62, 0xff4711], [.88, 0, -.8]);
  s.on('shield');
  for (const y of [2.19, 2.369]) s.box(IRON, .084, .087, .219, [.947, y, -.672], [0, .32, 0], WORN);
  s.at([.978, 1.968, -.129], [0, Math.PI / 2 + .086, .099], () => {
    s.panel(rim, .104, O, O, 0x872a23, IRON, .118, true, .053);
    s.trim(rim, .072, .061, O, O, EDGE);
    s.at(O, O, () => s.trim(rim, .049, .068, O, O, STEEL), 1.01);   // nhô hơn nẹp dưới 5 mm, không trùng mặt nên không lấm tấm
    for (const [x, y] of rim) s.bolt(WORN, .023, .017, [x * .948, y * .948, .071]);
    for (const j of [-3, -1, 1, 3]) {
      const x = j * .112, d = Math.abs(j);
      vein(s, [[x, .569 - .033 * d, .056], [x, .273, .086 - .008 * d], [x, 0, .115 - .016 * d],
        [x, -.201, .104 - .013 * d], [x, -.665 + .113 * d, .058]], .009, 0x391b1a);
    }
    for (let i = 0; i < 17; i++) {
      const x = .68 * (rnd(23, i) - .5), y = .551 * (rnd(31, i) - .5), z = .109 - .09 * Math.abs(x) - .037 * Math.abs(y);
      s.leaf(i % 3 ? 0x62211c : WORN, [x, y, z], [.026, -.042 - .114 * rnd(4, i), -.004], [0, 0, 1], .012 + .018 * rnd(i, 14), .003);
    }
    s.hoop(IRON, .082, .053, .031, [0, .591, 0], [0, Math.PI / 2, 0], 10);
  });
}

/** Nanh Đen. Lợn rừng mang khiên đỏ, bản lề nung đỏ trên vai phải là vùng ngắt. */
const nanhDen = species({ ...NANH_DEN, net: true, han: true, lo: 0.7,
  hex: 0xff5a1c, idle: 1.35, reach: 1.4,
  bones: { body: ['', 0, 1.72, 0.12], head: ['body', 0, 1.86, -0.78], jaw: ['head', 0, 1.52, -0.98], 'ear*': ['head', 0.3, 2.22, -0.86], shield: ['body', 0.88, 2.28, -0.8], tail: ['body', 0, 1.95, 1.12], 'f1*': ['body', 0.46, 1.52, -0.48], 'f2*': ['f1*', 0.58, 0.9, -0.34], 'f3*': ['f2*', 0.55, 0.36, -0.52], 'h1*': ['body', 0.42, 1.55, 0.72], 'h2*': ['h1*', 0.56, 0.98, 0.5], 'h3*': ['h2*', 0.5, 0.42, 0.84] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.3, duty: 0.58, lift: 0.24, bob: 0.03, sway: 0.045, lean: 0.05, toe: 0.5 },
  carve(s, g) {
    thanNanhDen(s);
    dauNanhDen(s);
    giapHong(s);
    khienDo(s, g);
  },
  pose(n, b, F) {
    const w = b.W, x = b.X; n.body.position.y -= 0.14 * w + 0.1 * x - 0.03 * b.B; n.body.position.z += 0.22 * w - 0.38 * x - 0.26 * b.H + 0.14 * b.B; turn(n.body, -0.13 * w + 0.02 * x + 0.12 * b.B - 0.12 * b.H, 0.28 * x + b.shake * 0.02, -0.1 * x);
    n.head.rotation.x = -0.2 * w + 0.12 * x + b.br * 0.025 - 0.22 * b.B + 0.45 * b.H + Math.sin(b.ph * 2) * 0.03 * b.move; n.head.rotation.y = Math.sin(b.t * 0.7 + b.seed * 12) * 0.2 * (1 - b.move) * (1 - w) * (1 - x) - 0.3 * x + (b.B - b.H) * 0.25; n.jaw.rotation.x = -0.08 - 0.32 * w - 0.4 * b.H - 0.03 * b.br;
    // Khiên: lúc thường áp sườn; lấy đà dựng ra trước; nổ: dập khép trước ngực
    n.shield.rotation.set(Math.sin(b.ph + 1) * 0.04 * b.move - 0.05 * x, 0.95 * w + 1.35 * x + 0.06 + 0.02 * b.br + 0.25 * b.B, 0);
    n.tail.rotation.set(0.2 * w, Math.sin(b.t * 2.2 + b.seed * 4) * 0.3, 0); for (const o of [n.earR, n.earL]) o.rotation.x = -0.4 * w - 0.25 * b.run + Math.sin(b.ph * 2) * 0.06 * b.move;
    F[0].z += -0.18 * x + 0.1 * w; F[1].z += -0.05 * x; F[2].z += 0.12 * x; F[3].z += 0.2 * x;
  },
});
const A = new THREE.Vector3(), NAM = new THREE.Quaternion();

export const SPECIES: Record<string, SpeciesDef> = { thiet_giac_n1: heoXeng, thiet_giac_n2: teTe, thiet_giac_v1: phuXi, thiet_giac_v2: mayDuc, thiet_giac_e: nanhDen };
