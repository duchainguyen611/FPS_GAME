import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, cloth, hot, IRON, mix, rnd, span, species, turn, vein, WORN, type Carve, type P3, type Tone } from './khungB';
import { CAI_NGUC, CUN, KHUYEN_TRAM, LONG_SET, SUA } from './tuat_guc';

/** Đàn Tuất. Thép xanh, đồng xỉn và sứ trắng. Chỉ dùng lưới báo ngắt chiêu cho bộ phận có thể bắn. */
const FUR = 0x1a1e2b, FUR2 = 0x303748, PALE = 0x565f77, BRONZE = 0x644632, GOLD = 0xa67a51, GILT = 0xe2ba86;
const COPPER = 0x834430, COPPER2 = 0xb06943, CERAMIC = 0xddd7cb, CERAMIC2 = 0x978880, BONE = 0xe2d0ae, ROBE = 0x292837, ROBE2 = 0x191921;
const VOLT = 0x6cb4ff, ARC = hot(0x284bff, 2.1), ARC2 = hot(0x72b4ff, 2.4), BLUE = hot(0x2435ca, 1.16);
const NIGHT: Tone = { face: [0x262936, 0x32343e, 0x444451], edge: [WORN, PALE, IRON], side: BLACK };
const O: P3 = [0, 0, 0], FACE: P3 = [-Math.PI / 2, 0, 0], SIDE: P3 = [0, 0, -Math.PI / 2];
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), E = new THREE.Euler(), TAU = Math.PI * 2;

/** Sứ cách điện: chồng tán sứ trên lõi đồng, trục +Y, cao `h`. */
const insulator = (s: Carve, r: number, h: number, n: number, at: P3, rot: P3 = [0, 0, 0], seg = 8) => { const p: [number, number][] = [[0, 0]], c: number[] = []; for (let i = 0; i < n; i++) { const y = (i / n) * h, d = h / n, k = 1 - i * 0.07; p.push([r * k, y + d * 0.12], [r * k * 0.5, y + d * 0.72]); c.push(i % 2 ? CERAMIC2 : 0x7d7262, i % 2 ? 0xb4a88f : CERAMIC); } p.push([r * 0.34, h], [0, h]); c.push(GOLD, GILT); s.lathe(p, seg, c, at, rot); };
/** Vành kim loại có gờ đồng. */
const cuff = (s: Carve, r: number, w: number, at: P3, rot: P3 = [0, 0, 0], seg = 8) => s.lathe([[r, -w / 2], [r * 1.36, -w * 0.38], [r * 1.36, -w * 0.08], [r * 1.18, w * 0.06], [r * 1.34, w * 0.18], [r, w / 2]], seg, [GOLD, COPPER2, BLACK, GOLD, COPPER], at, rot);
/** Cuộn đồng quanh trục +Y. */
const coil = (s: Carve, r: number, h: number, n: number, at: P3, rot: P3 = [0, 0, 0], seg = 10, t = h / n / 2) => s.at(at, rot, () => { for (let i = 0; i < n; i++) s.lathe([[r - t, (i / n) * h], [r + t, ((i + 0.3) / n) * h], [r + t, ((i + 0.65) / n) * h], [r - t, ((i + 0.95) / n) * h]], seg, [i % 2 ? COPPER : COPPER2, i % 2 ? COPPER2 : 0xd07c40, 0x5c2c16]); });

// Tia chính có nhánh phụ mảnh hơn. Hai đầu buộc vào chi tiết dẫn điện.
function hoQuang(s: Carve, a: P3, b: P3, r: number, seed: number, n = 9) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const points: P3[] = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, w = i && i < n ? d * .155 : 0;
    return [mix(a[0], b[0], t) + w * (rnd(i, seed) - .5), mix(a[1], b[1], t) + w * (rnd(i, seed + 7) - .5),
    mix(a[2], b[2], t) + w * (rnd(i, seed + 4) - .5)];
  });
  s.sweep(t => t < .18 || t > .86 ? ARC : ARC2, points.map((p, i) => [...p, r * (.51 + .682 * rnd(seed, i))]), { n: 4, steps: 1, open: true, even: true });
  const [x, y, z] = points[Math.floor(n * .47)], k = seed % 2 ? 1 : -1;
  vein(s, [[x, y, z], [x + k * d * .112, y + .066 * d, z - d * .048], [x + k * d * .094, y + .162 * d, z], [x + k * d * .216, y + .273 * d, z - d * .114]], r * .564, ARC);
}

function chumLong(s: Carve, p: P3, d: P3, w: number, col = FUR, tip = FUR2) {
  const [x, y, z] = p, [a, b, c] = d;
  s.sweep(t => t < .421 ? col : tip, [[x, y, z, w * .779, w * .525], [x + a * .586, y + b * .436 + w * .372, z + c * .487, w, w * .669],
    [x + a, y + b, z + c, .001, .001]], { n: 4, steps: 1, open: true });
}

function matDien(s: Carve, p: P3, rot: P3, r: number) {
  s.at(p, rot, () => {
    s.lump(BLACK, O, [1.368, .744, .519], O, .014, 1, false);
    s.lump(ARC, [0, 0, -.368], [.873, .436, .249], O, .012, 1, false);
    s.gem(ARC2, .316, .395, .127, [-.033, 0, -.611], [0, 0, -rot[2]]);
    s.gem(CERAMIC, .088, .091, .041, [.261, .131, -.619], O, 4);
  }, r);
}

function mui(s: Carve, p: P3, r: number) {
  s.at(p, O, () => {
    s.lump(0x141421, O, [1, .671, .571], O, .044, 1, false);
    for (const k of [-1, 1]) s.lump(0x060609, [k * .53, .039, -.444], [.283, .224, .128], [.043, -k * .419, k * .284], .012, 0);
    s.leaf(PALE, [-.52, .45, -.296], [1.04, 0, 0], [0, .56, -1], .141, .049, IRON, .64);
  }, r);
}

function banChan(s: Carve, bone: string, k: number, dien = false) {
  const [x, y, z] = s.pos(bone);
  s.on(bone).at([x, 0, z], O, () => {
    s.lump(FUR, [0, .458, -.064], [.736, .461, .856], O, .057, 1, false);
    s.sweep(FUR2, [[0, y / k + .372, .092, .404], [0, .571, -.093, .565], [0, .341, -.533, .596]], { n: 7, steps: 1, side: [1, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * .372, v = -.792 + Math.abs(u) * .37;
      s.lump(i % 2 ? FUR : FUR2, [u, .302, v], [.241, .299, .443], O, .031, 1, false);
      s.sweep(dien ? ARC2 : 0x817874, [[u, .321, v - .247, .124], [u * 1.074, .247, v - .438, .112], [u * 1.119, .036, v - .634, .009]], { n: 5, steps: 1, flat: true });
      if (dien) vein(s, [[u * .819, .869, -.317], [u, .638, v], [u, .447, v - .32]], .048, ARC);
    }
  }, k);
}

function dauCun(s: Carve) {
  s.on('head').sweep(FUR2, [[0, .633, -.105, .091, .121], [0, .654, -.201, .152, .149], [0, .64, -.299, .128, .107],
    [0, .613, -.387, .074, .063], [0, .605, -.456, .059, .039]], { n: 10, steps: 2, side: [1, 0, 0] });
  mui(s, [0, .626, -.449], .056);
  s.on('jaw').sweep(FUR, [[0, .591, -.247, .088, .069], [0, .558, -.327, .069, .036], [0, .553, -.409, .048, .021]], { n: 8, side: [1, 0, 0] });
  s.lump(0x682434, [0, .579, -.361], [.046, .012, .047], O, .026, 1);
  s.both(k => {
    s.sweep(0x401925, [[.053, .591, -.245, .012, .048], [.051, .578, -.308, .013, .029], [.04, .568, -.389, .004, .009]],
      { n: 5, steps: 1, skin: ['head', 0, .68, 'jaw'] });
    s.on('head');
    matDien(s, [.093, .674, -.354], [.068, -.67, .365], .033);
    chumLong(s, [.034, .681, -.365], [.123, .061, .082], .033, FUR, PALE);
    s.lump(FUR2, [.039, .601, -.394], [.044, .038, .065], O, .038, 1, false);
    for (let i = 0; i < 3; i++) s.sweep(BONE, [[.05, .58, -.419 + .031 * i, .011], [.054, .546 + .007 * i, -.411 + .031 * i, .001]], { n: 5, steps: 1 });
    for (let i = 0; i < 5; i++) {
      chumLong(s, [.092, .553 + i * .027, -.283], [.077, -.068 + i * .012, .109 + .057 * rnd(i, k)], .038, i % 2 ? FUR : FUR2, i % 2 ? FUR2 : PALE);
      chumLong(s, [.022 * i, .708, -.281], [.013 * i, .085 + .053 * rnd(i, k), .144], .029, FUR2, i % 3 ? FUR2 : PALE);
    }
    s.on('ear').sweep(FUR, [[.079, .721, -.217, .057, .047], [.13, .782, -.177, .061, .031], [.198, .835, -.117, .003]], { n: 6, side: [1, 0, 0], flat: true });
    s.leaf(0x59404b, [.1, .74, -.25], [.084, .081, .111], [.3, .37, -1], .054, .014, BLACK, .1);
    hoQuang(s, [.107, .768, -.203], [.229, .884, -.128], .006, 9 + k);
  });
}

function thanCun(s: Carve, g: Carve) {
  s.on('body').sweep(FUR, [[0, .384, .362, .109, .122], [0, .401, .235, .166, .155], [0, .388, .069, .155, .131],
    [0, .42, -.091, .187, .196], [0, .531, -.181, .134, .163], [0, .629, -.188, .112, .104]], { n: 11, steps: 2, side: [1, 0, 0] });
  s.both(k => {
    for (let j = 0; j < 7; j++) {
      const z = -.187 + .075 * j, y = .479 + .094 * Math.max(0, 1 - j / 3);
      chumLong(s, [.074, y, z], [.048, .057 + .062 * rnd(j, k), .143], .056, FUR2, j % 3 ? FUR2 : PALE);
      chumLong(s, [.118, y - .04, z], [.088, -.056 + .063 * rnd(k, j), .145], .047, FUR, FUR2);
      chumLong(s, [.119, y - .116, z], [.057, -.131 + .064 * rnd(j, k), .107], .046, FUR2, FUR);
    }
    hoQuang(s, [.118, .529, -.133], [.087, .651, .059], .005, 17 + k);
    hoQuang(s, [.122, .557, -.166], [.216, .418, .063], .007, 3 + k);
    hoQuang(s, [.171, .598, -.172], [.228, .37, -.109], .006, k + 19);
    hoQuang(s, [.179, .463, .054], [.129, .51, .346], .006, 8 + k);
    s.limb(FUR2, 'f1', 'f2', 'f3', [.082, .063, .044, .042, .036], { n: 7 });
    s.limb(FUR, 'h1', 'h2', 'h3', [.087, .082, .054, .044, .039], { n: 7 });
    for (const q of ['f', 'h']) {
      const [x, , z] = s.pos(q + '3');
      s.on(q + '1').lump(FUR2, [.119, .318, z + .012], [.079, .119, .088], O, .054, 1, false);
      chumLong(s, [x + .036, .321, z - .004], [.058, -.094, .083], .039, FUR2, PALE);
      chumLong(s, [x + .017, .33, z - .03], [.048, -.126, .027], .04, FUR, FUR2);
      s.on(q + '2');
      hoQuang(s, [x + .043, .239, z + .019], [x + .037, .069, z - .048], .005, 7 + k, 6);
      banChan(s, q + '3', .077, true);
    }
  });
  s.on('body').band(0x362632, .151, .056, .015, [0, .519, -.164], [-.548, 0, 0], 11);
  s.on('bell').hoop(IRON, .024, .016, .009, [0, .506, -.298], SIDE, 8);
  s.hoop(BRONZE, .057, .032, .013, [0, .438, -.316], FACE, 10);
  g.on('bell').lathe([[0, -.026], [.05, -.022], [.059, .005], [.041, .03], [0, .039]], 11,
    [0x3452aa, 0x628bff, 0xa2d3ff, 0xffffff], [0, .438, -.316], FACE);
  s.gem(ARC2, .016, .036, .007, [0, .438, -.358]);
  s.on('t1').sweep(FUR2, [[0, .409, .291, .067], [0, .485, .398, .052], [0, .613, .433, .035], [0, .707, .414, .02], [0, .783, .344, .002]],
    { n: 7, steps: 2, skin: ['t1', .295, .635, 't2'] });
  hoQuang(s, [0, .462, .368], [.066, .638, .431], .007, 5);
  s.on('t2');
  hoQuang(s, [.051, .635, .437], [0, .799, .342], .008, 7);
  hoQuang(s, [0, .799, .342], [-.091, .71, .46], .005, 9);
}

/** Cún Hồ Quang. Mặt dây trên vòng cổ là vùng ngắt. */
const cun = species({ ...CUN, net: true, han: true, lo: 0.5,
  hex: VOLT, idle: 1.2, reach: 0.7,
  bones: { body: ['', 0, 0.36, 0.1], head: ['body', 0, 0.62, -0.2], jaw: ['head', 0, 0.56, -0.24], 'ear*': ['head', 0.07, 0.74, -0.2], bell: ['body', 0, 0.52, -0.25], t1: ['body', 0, 0.46, 0.3], t2: ['t1', 0, 0.64, 0.42], 'f1*': ['body', 0.11, 0.36, -0.1], 'f2*': ['f1*', 0.135, 0.22, -0.06], 'f3*': ['f2*', 0.13, 0.07, -0.12], 'h1*': ['body', 0.11, 0.36, 0.24], 'h2*': ['h1*', 0.145, 0.23, 0.17], 'h3*': ['h2*', 0.135, 0.07, 0.27] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.15, duty: 0.4, lift: 0.1, bob: 0.07, sway: 0.05, lean: 0.05, toe: 0.6 },
  carve(s, g) {
    thanCun(s, g);
    dauCun(s);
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

// Tán sứa liền khối. Các múi và gân sáng tạo lớp viền mỏng trên nền chàm.
function tanSua(s: Carve, g: Carve) {
  const tim = hot(0x655cff, 1.45), vien = hot(0xb5afff, 1.87);
  s.on('body').lathe([[0, .58], [.159, .567], [.285, .599], [.352, .551], [.38, .61], [.366, .691],
    [.307, .784], [.205, .855], [.095, .902], [0, .905]], 36,
    [ARC2, BLUE, 0x271754, tim, 0x5145c9, 0x3333a4, 0x1d2382, BLUE, ARC], O, O, false);
  for (let i = 0; i < 12; i++) s.at(O, [0, TAU * i / 12, 0], () => {
    s.sweep(t => t < .21 ? vien : t < .38 ? tim : t < .76 ? 0x3845ba : 0x292674,
      [[0, .582, -.274, .061, .041], [0, .541, -.338, .085, .046], [0, .603, -.375, .105, .048],
      [0, .703, -.345, .094, .043], [0, .796, -.259, .073, .039], [0, .892, -.097, .026, .016]],
      { n: 8, side: [1, 0, 0], steps: 2, even: true, open: true });
    vein(s, [[0, .512, -.33], [.062, .519, -.35], [.1, .563, -.372], [.092, .683, -.362], [.069, .791, -.287],
      [.043, .856, -.199], [0, .909, -.094]], i % 3 ? .005 : .008, i % 2 ? vien : ARC2);
    if (i % 2 === 0) {
      hoQuang(s, [0, .699, -.387], [.047, .899, -.146], .004, i + 1);
      hoQuang(s, [0, .718, -.386], [.132, .489, -.429], .004, i + 4, 12);
    }
  });
  s.lump(ARC, [0, .539, 0], [.151, .12, .151], O, .043, 1, false);
  g.on('cap').lathe([[0, .887], [.119, .896], [.104, .927], [.051, .945], [0, .951]], 16,
    [0x5058ed, 0x869dff, 0xb9dfff, 0xffffff], O, O, false);
}

// Tua mảnh và dải xoắn giữa cùng uốn theo sáu chuỗi khớp có sẵn.
function tuaSua(s: Carve, i: number) {
  const [x, , z] = s.pos('p' + i), skin = ['p' + i, .24, .42, 'q' + i, .56, .74, 'r' + i];
  for (let j = 0; j < 3; j++) {
    const dai = .704 + .364 * rnd(i, j + 31), a = i * 2.117 + j * 1.375;
    s.sweep(t => j === 0 ? (t < .6 ? BLUE : ARC) : j === 1 ? 0x4d4eaf : hot(0x8486ff, 1.4), Array.from({ length: 15 }, (_, k) => {
      const t = k / 14, f = .928 + j * .155 + .136 * Math.sin(9 * t + a), d = .204 * Math.sin(t * 13 + a);
      return [x * f + z * d, .59 - t * dai, z * f - x * d, (j ? .006 : .013) * (1 - .98 * t)];
    }), { n: 4, steps: 1, open: true, skin });
  }
  if (i % 2 === 0) {
    // Dải tua giữa xoắn dẹt, xen các đốt lam nhạt.
    s.sweep(t => t < .12 || t > .83 ? ARC2 : Math.sin(t * 21 + i) > .34 ? ARC : BLUE, Array.from({ length: 19 }, (_, k) => {
      const t = k / 18, f = .336 + .162 * Math.cos(t * 12 + i), d = .202 * Math.sin(14 * t);
      return [x * f - z * d, .558 - t * (.963 + .073 * rnd(i, 16)), z * f + x * d, (.052 + .021 * Math.sin(27 * t)) * (1 - .96 * t), .019 * (1 - .96 * t)];
    }), { n: 6, steps: 1, twist: 6, skin, flute: .14, even: true });
    hoQuang(s.on('r' + i), [x * .46, -.117, z * .46], [x * .717, -.483, z * .74], .005, 24 + i, 14);
  }
}

/** Sứa Chớp. Chóp sứa chúc ra trước lúc lấy đà là vùng ngắt. */
const sua = species({ ...SUA, net: true, han: true, lo: 0,
  hex: VOLT, idle: 1.15, reach: 1, fly: true, fall: 0.3,
  bones: { body: ['', 0, 0.62, 0], cap: ['body', 0, 0.92, 0], ...Object.fromEntries(Array.from({ length: ARMS }, (_, i) => { const a = ((i + 0.5) / ARMS) * TAU, x = Math.sin(a) * 0.24, z = -Math.cos(a) * 0.24; return [['p' + i, ['body', x, 0.56, z]], ['q' + i, ['p' + i, x * 1.1, 0.26, z * 1.1]], ['r' + i, ['q' + i, x * 1.05, -0.04, z * 1.05]]]; }).flat()) } as Record<string, [string, number, number, number]>,
  carve(s, g) {
    tanSua(s, g);
    for (let i = 0; i < ARMS; i++) tuaSua(s, i);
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

function dauCaiNguc(s: Carve) {
  s.on('head').sweep(FUR, [[0, 1.531, .026, .124, .115], [0, 1.678, -.023, .091, .087], [0, 1.816, -.04, .114, .118]],
    { n: 10, skin: ['chest', .1, .65, 'head'] });
  s.sweep(FUR, [[0, 1.817, .063, .067, .096], [0, 1.834, -.033, .132, .146], [0, 1.828, -.137, .115, .114],
    [0, 1.795, -.231, .069, .066], [0, 1.795, -.336, .057, .046]], { n: 11, side: [1, 0, 0] });
  mui(s, [0, 1.817, -.338], .058);
  s.on('jaw').sweep(FUR2, [[0, 1.76, -.082, .103, .074], [0, 1.717, -.226, .064, .039], [0, 1.727, -.312, .047, .024]], { n: 8 });
  s.lump(0x592532, [0, 1.747, -.261], [.05, .016, .067]);
  s.both(() => {
    s.on('head');
    s.sweep(0x754833, [[.093, 1.771, -.111, .027, .033], [.056, 1.758, -.226, .024, .028], [.039, 1.765, -.318, .021, .018]], { n: 6 });
    for (let i = 0; i < 4; i++) s.sweep(BONE, [[.046, 1.756, -.306 + .027 * i, .009], [.05, 1.716 + .006 * i, -.304 + .027 * i, .001]], { n: 5, steps: 1 });
    matDien(s, [.079, 1.852, -.202], [.02, -.643, .307], .031);
    s.leaf(COPPER2, [.045, 1.877, -.205], [.054, .016, .034], [.58, .32, -1], .018, .012, GOLD);
    s.sweep(FUR2, [[.044, 1.867, -.212, .014], [.088, 1.895, -.168, .029], [.117, 1.889, -.083, .012]], { n: 5 });
    s.on('ear').sweep(FUR, [[.071, 1.922, -.059, .055, .051], [.099, 1.976, -.051, .047, .028],
      [.127, 2.146, -.023, .003]], { n: 6, flat: true });
    s.leaf(0x743b32, [.09, 1.944, -.086], [.036, .168, .049], [.2, .04, -1], .057, .009, BRONZE, .03);
  });
}

function daiDa(s: Carve) {
  // Hai lớp đai chéo khóa ở trước bụng, móc đèn lệch bên trái.
  s.on('body');
  for (const k of [-1, 1]) s.lathe([[.205, -.051], [.223, -.046], [.217, .043], [.198, .048]], 14,
    [WORN, 0x392728, GOLD], [0, 1.108 + .048 * k, .04], [0, 0, -k * .169], true, [1, 1, .831]);
  s.box(BLACK, .148, .116, .032, [0, 1.104, -.166]);
  s.both(k => {
    s.box(GOLD, .018, .115, .022, [.067, 1.104, -.187], O, GILT);
    s.box(GOLD, .126, .017, .022, [0, 1.104 + .051 * k, -.187], O, GILT);
    for (const y of [1.068, 1.165]) s.rod(WORN, .013, .025, [.124, y, -.122], FACE, 6);
  });
  s.box(GOLD, .082, .013, .014, [.024, 1.104, -.191]);
  s.chain(WORN, [[0, 1.05, -.181], [.016, .788, -.232], [.018, .594, -.239]], .043, 6, .011);
  s.hoop(GOLD, .049, .019, .014, [.018, .551, -.24], FACE, 10);
  s.chain(IRON, [[.086, 1.072, -.169], [.191, .811, -.193], [.238, 1.049, .019]], .037, 7, .01);
  s.sweep(0x422e26, [[-.19, 1.102, .012, .046, .021], [-.258, 1.067, -.085, .032, .017], [-.308, 1.016, -.141, .027, .017]], { n: 5 });
  s.on('lan').at([-.312, .783, -.149], O, () => {
    s.hoop(IRON, .027, .016, .009, [0, .225, 0], SIDE, 7);
    s.hoop(GOLD, .043, .018, .012, [0, .177, 0], FACE, 8);
    s.lathe([[0, -.167], [.039, -.127], [.09, -.116], [.086, -.082], [.076, -.076]], 8, [GOLD, IRON, BRONZE, GOLD]);
    s.lathe([[.092, .086], [.094, .104], [.047, .131], [.018, .145]], 8, [GOLD, IRON, WORN]);
    s.lathe([[.034, -.093], [.051, -.047], [.043, .018], [.017, .079], [0, .107]], 7, [BLUE, ARC, ARC2, ARC]);
    for (let i = 0; i < 6; i++) s.rod(BRONZE, .009, .182, [Math.sin(i * TAU / 6) * .079, 0, .079 * Math.cos(i * TAU / 6)], O, 5);
    s.hoop(IRON, .078, .015, .011, O, O, 8);
  });
}

function aoCaiNguc(s: Carve) {
  s.on('chest').sweep(ROBE2, [[0, .936, .046, .214, .161], [0, 1.129, .05, .171, .138], [0, 1.374, .023, .241, .17],
    [0, 1.526, .023, .266, .154], [0, 1.609, .014, .135, .107]], { n: 14, flute: .065, skin: ['body', .15, .456, 'chest'] });
  s.lathe([[.138, -.072], [.164, .05], [.17, .067]], 12, [ROBE, WORN], [0, 1.597, .006], [-.46, 0, 0]);
  s.both(k => {
    // Ve áo chữ V nổi trên hai tầng vải choàng.
    cloth(s, ROBE, [[.177, 1.654, .094], [.168, 1.607, -.096], [.074, 1.469, -.168], [.014, 1.373, -.179]],
      t => .059 - .029 * t);
    vein(s, [[.157, 1.655, .071], [.139, 1.604, -.119], [.056, 1.48, -.182], [.014, 1.39, -.189]], .007, WORN);
    for (let i = 0; i < 2; i++) {
      s.sweep(i ? ROBE : ROBE2, [[.142, 1.582 + i * .027, .034, .135, .086], [.245, 1.54 + i * .035, .032, .18, .093],
        [.378 - i * .039, 1.456 + i * .065, .035, .174, .045]], { n: 10, side: [0, 0, 1], flute: .11 });
    }
    for (let j = 0; j < 4; j++) s.leaf(ROBE, [.18 + j * .036, 1.539 - j * .017, -.113], [.017, -.145 + .053 * rnd(k, j), -.021], [.34, 0, -1], .068, .014, ROBE2);
    s.sweep(0x3e2b27, [[.028, 1.193, -.138, .036, .013], [.163, 1.389, -.115, .033, .017], [.242, 1.528, -.111, .031, .018]], { n: 5 });
    for (let j = 0; j < 3; j++) s.rod(GOLD, .011, .019, [.11 + j * .044, 1.323 + .055 * j, -.141 + .004 * j], FACE, 5);
    // Xẻ tà, tạo gấu áo sờn với mỗi nếp dài ngắn khác nhau.
    s.on('body');
    for (let j = 0; j < 9; j++) {
      const a = .175 + .344 * j, x = Math.sin(a), z = -Math.cos(a), h = .241 + .173 * rnd(k, j + 1), w = .082 + .031 * rnd(j, 3);
      const u = .395 + .078 * rnd(j, 61), v = .302 + .083 * rnd(k, j);
      cloth(s, j % 2 ? ROBE2 : ROBE, [[.197 * x, 1.081, .044 + .148 * z], [.263 * x, .833, .051 + .176 * z],
        [.342 * x, .524, .067 + .247 * z], [u * x, h, .074 + v * z], [(u + .024) * x, h - .147 * rnd(k, j + 7), .11 + v * z]],
        t => t > .8 ? .014 : t > .35 ? w : .064, [-z, 0, x]);
      s.leaf(j % 2 ? ROBE : ROBE2, [.313 * x, .609, .04 + .237 * z], [.085 * x, h - .674, .08 + .105 * z], [x, .08, z], .077, .015, BLACK, .12);
    }
    s.limb(t => t < .6 ? ROBE2 : FUR, 'l1', 'l2', 'l3', [.109, .087, .076, .065, .048]);
    cuff(s.on('l2'), .055, .088, [.169, .196, .061], [-.169, 0, 0]);
    banChan(s, 'l3', .122);
    s.limb(t => t < .59 ? ROBE : FUR2, 'a1', 'a2', 'a3', [.109, .088, .071, .059, .043], { flute: .045, n: 8 });
    s.on('a1').sweep(ROBE2, [[.29, 1.472, .031, .11], [.398, 1.363, .063, .099], [.46, 1.261, .091, .115]], { n: 10, flute: .14 });
    for (let j = 0; j < 4; j++) s.leaf(ROBE, [.393 + j * .041, 1.34, .001], [.059, -.174 + rnd(k, j) * .087, .015], [.37, 0, -1], .067, .013, BLACK);
    cuff(s.on('a2'), .051, .079, [.411, 1.119, -.114], [.956, 0, -.134]);
    s.on('a3').lump(FUR, [.401, 1.057, -.221], [.059, .082, .061], O, .06, 1, false);
    for (let j = 0; j < 4; j++) {
      const y = 1.086 - j * .03;
      s.sweep(FUR2, [[.434, y, -.221, .018], [.428, y, -.276, .019], [.391, y - .007, -.289, .015], [.368, y - .014, -.266, .007]], { n: 5, steps: 1 });
    }
  });
  s.on('chest').chain(BRONZE, [[0, 1.355, -.185], [.012, 1.289, -.202], [0, 1.168, -.182]], .039, 3, .013);
  s.hoop(GOLD, .046, .02, .013, [0, 1.397, -.191], FACE, 10);
  s.gem(ARC, .021, .028, .013, [0, 1.468, -.192]);
  s.on('cape');
  for (let j = -3; j <= 3; j++) {
    const h = .286 + .193 * rnd(j, 8);
    cloth(s, j % 2 ? ROBE : ROBE2, [[j * .057, 1.58, .145], [j * .081, 1.217, .239], [j * .127, .762, .341], [j * .161, h, .554], [j * .184, h - .143, .573]],
      t => t > .79 ? .012 : .106, [1, 0, 0], ['chest', 0, .35, 'cape']);
  }
}

function chiaDien(s: Carve, g: Carve) {
  const x = .4, z = -.25;
  s.on('fork').at([x, 0, z], O, () => {
    s.rod(BRONZE, .023, 1.449, [0, .795, 0], O, 8);
    s.lathe([[0, .028], [.037, .073], [.035, .138], [.026, .153]], 8, [WORN, IRON, GOLD]);
    s.rod(BLACK, .03, .338, [0, 1.046, 0], O, 8, GOLD);
    for (const y of [.266, .512, .862, 1.232, 1.399]) cuff(s, .029, .059, [0, y, 0]);
    coil(s, .041, .109, 4, [0, 1.426, 0], O, 8, .009);
    s.sweep(BLACK, [[0, .752, 0, .012], [.151, .717, .023, .012], [.239, .829, .037, .012],
      [.202, 1.219, .036, .012], [.156, 1.632, 0, .012]], { n: 5, steps: 3 });
    for (const k of [-1, 1]) {
      s.sweep(BRONZE, [[0, 1.529, 0, .04], [k * .126, 1.592, 0, .027], [k * .155, 1.698, 0, .024]], { n: 7, steps: 3 });
      cuff(s, .035, .061, [k * .153, 1.693, 0]);
      insulator(s, .079, .14, 3, [k * .155, 1.718, 0], O, 10);
      s.rod(GOLD, .02, .084, [k * .155, 1.856, 0], O, 7);
      s.drum(ARC2, .044, .014, [k * .155, 1.879, 0], O, 9);
      hoQuang(s, [k * .155, 1.882, 0], [k * .094, 2.063, .007], .008, 52 + k, 11);
      hoQuang(s, [k * .094, 2.063, .007], [k * .212, 2.153, .028], .004, 23 + k, 7);
    }
    hoQuang(s, [.092, 2.063, 0], [-.094, 2.063, 0], .006, 53);
    for (const y of [1.535, 1.691]) s.hoop(IRON, .057, .032, .023, [0, y, 0], O, 10);
  });
  g.on('fork').lathe([[.057, 1.549], [.065, 1.583], [.065, 1.676], [.051, 1.711], [0, 1.734]], 10,
    [0x84c2ff, 0xffffff, 0x84c2ff, 0xebfaff], [x, 0, z]);
}

/** Cai Ngục Lôi. Gốc chĩa đưa ngang trước ngực lúc lấy đà là vùng ngắt. */
const caiNguc = species({ ...CAI_NGUC, net: true, han: true, lo: 0.6,
  hex: VOLT, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.0, 0.05], chest: ['body', 0, 1.24, 0.04], head: ['chest', 0, 1.7, -0.04], jaw: ['head', 0, 1.68, -0.1], 'ear*': ['head', 0.08, 1.9, -0.02], 'a1*': ['chest', 0.25, 1.52, 0.02], 'a2*': ['a1*', 0.44, 1.26, 0.08], 'a3*': ['a2*', 0.4, 1.06, -0.2], fork: ['a3R', 0.4, 1.04, -0.25], lan: ['body', -0.3, 1.0, -0.06], cape: ['chest', 0, 1.58, 0.17], 'l1*': ['body', 0.13, 0.96, 0.05], 'l2*': ['l1*', 0.17, 0.54, 0.0], 'l3*': ['l2*', 0.17, 0.1, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.58, lift: 0.13, bob: 0.025, sway: 0.05, lean: 0.05, toe: 0.5 },
  carve(s, g) {
    dauCaiNguc(s);
    aoCaiNguc(s);
    daiDa(s);
    chiaDien(s, g);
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

// Chốt tròn và ống lồng theo đúng trục của từng đoạn chân, không bẻ cong thép ở khớp gối.
function chanLong(s: Carve, q: 'f' | 'h') {
  const a = s.pos(q + '1'), b = s.pos(q + '2'), c = s.pos(q + '3');
  for (const [i, p] of [a, b, c].entries()) {
    s.on(q + (i + 1)).drum(IRON, i === 0 ? .088 : .063, i === 0 ? .141 : .107, p, SIDE, 8, WORN);
    s.rod(BRONZE, .037, .026, [p[0] + (i === 0 ? .075 : .055), p[1], p[2]], SIDE, 6, WORN);
  }
  for (const [i, [p, t]] of [[a, b], [b, c]].entries()) {
    const [x, y, z] = p, dx = t[0] - x, dy = t[1] - y, dz = t[2] - z, d = Math.hypot(dx, dy, dz);
    const rot: P3 = [Math.atan2(dz, dy), 0, -Math.asin(dx / d)];
    s.on(q + (i + 1)).at(p, rot, () => {
      s.rod(IRON, i === 0 ? .046 : .024, d, [0, d / 2, 0], O, 7);
      s.lathe([[.042, .046], [.063, .062], [.052, d * .44], [.041, d * .55], [.03, d * .56]], 7, [GOLD, FUR2, IRON, WORN]);
      s.rod(BRONZE, .021, d * .543, [.039, d * .364, 0], O, 6, WORN, .015);
      s.slab([0, .073, .054], [0, d * .58, -.008], [0, 0, 1], .104, .022, 5, NIGHT);
      s.drum(FUR2, .042, .094, [0, d - .088, 0], O, 7, WORN);
      s.band(COPPER, .031, .026, .008, [0, d * .716, 0], O, 7);
    });
  }
  s.on(q + '3').at([c[0], 0, c[2]], O, () => {
    s.lathe([[0, .021], [.083, .029], [.074, .059], [.042, .126]], 8, [BLACK, WORN, IRON]);
    for (const a of [-.886, .069, 1.202, 3.337]) s.at(O, [0, a, 0], () => {
      s.sweep(t => t < .52 ? IRON : WORN, [[0, .067, -.036, .037, .024], [0, .054, -.107, .028, .024], [0, .002, -.192, .006, .002]],
        { n: 5, steps: 1, flat: true });
    });
  });
}

function songSat(s: Carve) {
  s.on('body');
  for (const y of [1.046, 1.667]) {
    s.box(FUR2, .787, .086, .747, [0, y, .021], O, IRON);
    for (const k of [-1, 1]) s.box(IRON, .804, .018, .769, [0, y + k * .039, .021], O, WORN);
  }
  for (let i = -3; i <= 3; i++) s.rod(IRON, .014, .589, [i * .095, 1.358, .36], O, 6);
  s.both(() => {
    for (const z of [-.296, .352]) {
      s.box(FUR, .061, .646, .062, [.359, 1.356, z], O, PALE);
      for (const y of [1.058, 1.651]) {
        s.box(IRON, .087, .109, .091, [.359, y, z], O, WORN);
        s.bolt(WORN, .021, .021, [.404, y, z], SIDE);
      }
    }
    for (let i = -2; i <= 2; i++) s.rod(IRON, .015, .583, [.362, 1.355, .02 + .106 * i], O, 6);
    s.box(BRONZE, .037, .027, .701, [.369, 1.337, .02], O, WORN);
    s.sweep(FUR2, [[.188, 1.023, .024, .065], [.307, .975, -.044, .053], [.34, .98, -.289, .057]], { n: 6, steps: 1, flat: true });
    s.box(IRON, .099, .083, .628, [.33, .987, .021]);
    for (const q of ['f', 'h'] as const) chanLong(s, q);

    // Mỗi nửa cửa dùng bản lề riêng ở trụ ngoài.
    s.on('door');
    for (const x of [.024, .35]) s.box(FUR2, .044, .524, .055, [x, 1.356, -.334], O, IRON);
    for (const x of [.103, .183, .262]) s.rod(IRON, .014, .53, [x, 1.355, -.334], O, 6);
    for (const y of [1.118, 1.353, 1.592]) {
      s.box(IRON, .361, .033, .031, [.18, y, -.36], O, WORN);
      s.drum(BRONZE, .033, .091, [.355, y, -.332], O, 8, GOLD);
      for (const x of [.051, .275]) s.bolt(WORN, .011, .013, [x, y, -.378], FACE);
    }
    s.box(BRONZE, .051, .078, .037, [.033, 1.353, -.382], O, GOLD);
  });
  // Cuộn dây và các tia bên trong xoay cùng nhau, độc lập với cửa.
  s.on('coil').lathe([[.134, 1.074], [.164, 1.119], [.062, 1.172], [.062, 1.538], [.142, 1.612]], 10, [IRON, BRONZE, BLUE, IRON]);
  coil(s, .081, .343, 8, [0, 1.178, 0], O, 9, .011);
  for (let i = 0; i < 4; i++) s.at(O, [0, TAU * i / 4, 0], () => {
    const y = 1.239 + .055 * i;
    hoQuang(s, [0, 1.128, -.109], [.041, y, -.246], .008, i + 2);
    hoQuang(s, [.041, y, -.246], [0, 1.573, -.11], .009, i + 6);
    s.gem(ARC2, .019, .029, .022, [.041, y, -.246]);
  });
}

function nocLong(s: Carve, g: Carve) {
  s.on('top').lathe([[.399, 1.709], [.287, 1.789], [.177, 1.817], [.144, 1.842]], 12, [FUR2, IRON, FUR], [0, 0, .02]);
  s.lathe([[.129, 1.822], [.112, 1.856], [.082, 2.04], [.116, 2.087], [0, 2.097]], 10, [WORN, FUR2, BRONZE, IRON], [0, 0, .02]);
  coil(s, .106, .136, 3, [0, 1.87, .02], O, 10, .014);
  // Vành phóng điện trên nóc lồng.
  s.lathe([[.191, 2.002], [.256, 1.997], [.302, 2.029], [.312, 2.081], [.283, 2.132], [.229, 2.147],
    [.172, 2.129], [.144, 2.082], [.15, 2.036], [.191, 2.002]], 22,
    [FUR2, IRON, BLUE, PALE, WORN, IRON, FUR2, ARC, BRONZE], [0, 0, .02], O, false);
  s.hoop(ARC, .311, .03, .007, [0, 2.069, .02], O, 28);
  s.hoop(ARC2, .318, .008, .004, [0, 2.069, .02], O, 28);
  for (let i = 0; i < 10; i++) s.at([0, 0, .02], [0, i * TAU / 10, 0], () => {
    if (i % 2 === 0) hoQuang(s, [0, 2.109, -.304], [.166, 2.131, -.24], .005, i + 9, 7);
    s.rod(IRON, .018, .153, [0, 2.076, -.158], FACE, 6);
    vein(s, [[0, 2.014, -.274], [0, 2.059, -.314], [0, 2.119, -.298], [0, 2.154, -.227], [0, 2.124, -.174]], .009, i % 3 ? PALE : ARC);
  });
  s.both(k => {
    for (const z of [-.253, .279]) s.sweep(IRON, [[.354, 1.694, z, .026], [.214, 1.779, z * .638, .019], [.07, 1.835, z * .27, .02]], { n: 6 });
    s.sweep(FUR2, [[.329, 1.105, .009, .044], [.493, 1.161, .014, .039], [.537, 1.336, .018, .035], [.548, 1.499, .018, .028]], { n: 6 });
    s.sweep(BRONZE, [[.347, 1.345, .02, .027], [.471, 1.38, .02, .021], [.546, 1.469, .02, .022]], { n: 6 });
    cuff(s, .042, .064, [.547, 1.485, .018]);
    insulator(s, .079, .271, 4, [.548, 1.517, .018], O, 9);
    s.drum(ARC, .057, .024, [.548, 1.791, .018], O, 10, ARC2);
    hoQuang(s, [.548, 1.796, .018], [.613, 2.021, .068], .009, 31 + k);
    hoQuang(s, [.613, 2.021, .068], [.447, 2.173, .01], .008, 39 + k);
    hoQuang(s, [.447, 2.173, .01], [.276, 2.09, -.101], .009, 22 + k);
  });
  s.on('fuse').box(BRONZE, .146, .087, .141, [0, 1.701, -.374], O, WORN);
  s.hoop(IRON, .064, .07, .023, [0, 1.696, -.462], FACE, 10);
  g.on('fuse').lathe([[0, 0], [.065, 0], [.066, .074], [.05, .097], [0, .11]], 10,
    [0x3066bb, 0x83bcff, 0xc8f2ff, 0xffffff], [0, 1.696, -.431], FACE);
}

/** Lồng Sét. Cầu chì mép mái là vùng ngắt khi cửa mở. */
const longSet = species({ ...LONG_SET, net: true, han: true, lo: 0,
  hex: VOLT, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.3, 0.02], top: ['body', 0, 1.7, 0.02], coil: ['body', 0, 1.02, 0.02], fuse: ['top', 0, 1.62, -0.56], 'door*': ['body', 0.36, 1.35, -0.32], 'f1*': ['body', 0.34, 0.98, -0.28], 'f2*': ['f1*', 0.6, 0.62, -0.34], 'f3*': ['f2*', 0.54, 0.09, -0.52], 'h1*': ['body', 0.34, 0.98, 0.32], 'h2*': ['h1*', 0.6, 0.62, 0.38], 'h3*': ['h2*', 0.54, 0.09, 0.56] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.2, duty: 0.6, lift: 0.15, bob: 0.025, sway: 0.05, lean: 0.03, toe: 0.2 },
  carve(s, g) {
    songSat(s);
    nocLong(s, g);
  },
  light: (b) => 1.15 + 0.1 * b.br + b.W * (1.7 + 0.9 * Math.sin(b.t * 28)) + b.X * 1.8 + b.H * 0.6,
  pose(n, b, F) {
    const w = b.W, x = b.X, sway = Math.sin(b.t * 1.3 + b.seed * 9) * (1 - w), open = Math.max(span(w, 0.05, 0.6), x);
    n.body.position.y += -0.06 * w + 0.07 * x - 0.08 * b.H; turn(n.body, 0.02 * sway + 0.03 * w - 0.05 * x + 0.12 * b.B - 0.2 * b.H, 0, 0.025 * sway + 0.025 * b.shake); n.body.position.z += 0.06 * b.B - 0.12 * b.H;
    n.top.position.y += 0.03 * w + 0.07 * x + 0.008 * b.shake; n.top.rotation.x = 0.02 * w + 0.12 * x - 0.03 * b.move * Math.sin(b.ph * 2); n.fuse.rotation.set(-n.top.rotation.x - n.body.rotation.x, 0, -n.body.rotation.z + 0.05 * Math.sin(b.ph * 2) * b.move); n.coil.rotation.y = b.t * 1.2; const e = 1 + 0.12 * w + 0.12 * x; n.coil.scale.set(e, 1, e);
    n.doorR.rotation.y = 1.75 * open + 0.04 * sway; n.doorL.rotation.y = -1.75 * open - 0.04 * sway; for (let i = 0; i < 4; i++) { F[i].x += (i % 2 ? -1 : 1) * 0.06 * w; }
  },
});

function dauNgao(s: Carve) {
  s.on('head').sweep(FUR, [[0, 2.368, -.403, .213, .237], [0, 2.414, -.636, .374, .357], [0, 2.405, -.818, .357, .32],
    [0, 2.362, -.985, .271, .218], [0, 2.324, -1.113, .173, .097]], { n: 14, steps: 3 });
  s.sweep(FUR2, [[0, 2.356, -.945, .162, .107], [0, 2.391, -1.086, .172, .103], [0, 2.387, -1.21, .111, .078]], { n: 10 });
  mui(s, [0, 2.411, -1.233], .136);
  s.on('jaw').sweep(0x211c24, [[0, 2.274, -.769, .249, .136], [0, 2.188, -.951, .229, .132],
    [0, 2.154, -1.102, .155, .096], [0, 2.188, -1.168, .098, .04]], { n: 10 });
  s.sweep(0x692f39, [[0, 2.251, -.828, .153, .039], [0, 2.263, -1.002, .149, .049], [0, 2.232, -1.17, .076, .019]], { n: 9 });
  s.both(k => {
    // Khóe miệng co giãn theo khớp hàm.
    s.sweep(0x381b27, [[.174, 2.303, -.965, .047, .044], [.168, 2.26, -.926, .047, .088], [.168, 2.199, -.963, .046, .056]],
      { n: 7, skin: ['head', 0, .862, 'jaw'] });
    s.sweep(BONE, [[.113, 2.209, -1.113, .026], [.107, 2.277, -1.137, .014], [.104, 2.298, -1.149, .003]], { n: 6 });
    s.on('head');
    // Trán gồ, hốc mắt sâu, nếp nhăn chạy vòng ra mang tai.
    matDien(s, [.201, 2.493, -1.01], [.105, -.427, .291], .063);
    s.sweep(FUR2, [[.048, 2.472, -1.055, .044, .054], [.138, 2.545, -1.022, .061, .052],
      [.232, 2.567, -.979, .076, .051], [.326, 2.479, -.851, .053, .029], [.346, 2.379, -.763, .017, .024]], { n: 8 });
    s.sweep(FUR, [[.091, 2.47, -1.043, .013], [.214, 2.443, -1.003, .036, .033], [.302, 2.486, -.934, .032, .036]], { n: 7 });
    for (let j = 0; j < 3; j++) {
      const y = 2.595 + .054 * j, z = -.995 + .062 * j;
      s.sweep(j % 2 ? FUR : FUR2, [[.011, y - .092, z - .046, .012], [.047, y, z, .038], [.159, y + .027, z + .059, .036],
        [.246, y - .041, z + .097, .025], [.321, y - .166, z + .241, .007]], { n: 6, steps: 2 });
    }
    // Hai mép mõm dày rủ xuống hai bên nanh.
    s.sweep(0x37333d, [[.047, 2.35, -1.146, .068, .087], [.124, 2.322, -1.143, .097, .116],
      [.199, 2.252, -1.104, .091, .133], [.231, 2.137, -1.047, .087, .117], [.202, 2.068, -1.021, .053, .075],
    [.171, 2.084, -1.04, .023, .026]], { n: 9, steps: 3, flute: .052 });
    s.sweep(FUR, [[.267, 2.415, -.958, .045], [.312, 2.309, -.938, .059], [.309, 2.158, -.896, .05], [.288, 2.057, -.87, .015]], { n: 7 });
    vein(s, [[.032, 2.282, -1.198], [.137, 2.247, -1.228], [.188, 2.169, -1.182], [.19, 2.093, -1.124]], .015, BLACK);
    for (let i = 0; i < 3; i++) {
      const x = .087 + .038 * i, y = 2.335 - .023 * i;
      s.lump(BLACK, [x, y, -1.249 + i * .002], [.009, .011, .009], O, .016, 0);
      s.lump(BLACK, [x + .017, y - .027, -1.246 + i * .001], [.008, .008, .009], O, .016, 0);
      s.sweep(BONE, [[.022 + .032 * i, 2.318, -1.166, .016], [.022 + .03 * i, 2.271, -1.177, .007]], { n: 5, steps: 1 });
      chumLong(s, [.258, 2.291 - .087 * i, -.839], [.098, -.193 - .072 * rnd(i, k), .115], .076, FUR, FUR2);
    }
    s.sweep(BONE, [[.141, 2.303, -1.147, .033], [.131, 2.242, -1.164, .023], [.121, 2.182, -1.14, .003]], { n: 7 });
    s.on('ear').sweep(FUR, [[.209, 2.632, -.73, .11, .059], [.344, 2.65, -.682, .127, .084],
      [.424, 2.531, -.698, .158, .072], [.436, 2.329, -.749, .144, .059], [.41, 2.158, -.806, .051, .039],
    [.399, 2.148, -.818, .019, .018]], { n: 9, side: [0, 0, 1], flute: .074 });
    s.sweep(FUR2, [[.298, 2.641, -.762, .035], [.402, 2.534, -.833, .038], [.413, 2.341, -.862, .018], [.405, 2.168, -.832, .009]], { n: 6 });
  });
}

function thanNgao(s: Carve) {
  s.on('body').sweep(FUR, [[0, 1.66, 1.034, .236, .284], [0, 1.596, .765, .452, .446], [0, 1.534, .344, .413, .429],
    [0, 1.515, -.108, .526, .545], [0, 1.615, -.417, .521, .494], [0, 1.755, -.602, .369, .308]], { n: 14, steps: 2 });
  s.sweep(FUR, [[0, 1.621, -.294, .438, .46], [0, 1.912, -.461, .453, .415], [0, 2.196, -.574, .386, .362],
    [0, 2.418, -.643, .311, .301]], { n: 13, steps: 2, skin: ['body', .21, .669, 'neck'] });
  s.both(k => {
    s.on('neck');
    for (let i = 0; i < 5; i++) {
      chumLong(s, [.273, 2.42 - i * .084, -.562], [.149, -.14, .173 + rnd(i, k) * .139], .111, FUR, i % 2 ? FUR2 : FUR);
      chumLong(s, [.102 + i * .042, 2.204, -.814], [.061, -.251 - rnd(k, i) * .114, .035], .092, FUR2, FUR);
    }
    s.on('body');
    hoQuang(s, [.513, 1.974, -.404], [.657, 1.61, -.496], .012, k + 3);
    hoQuang(s, [.657, 1.61, -.496], [.686, 1.338, -.336], .009, k + 21);
    for (let j = 0; j < 6; j++) chumLong(s, [.298, 1.341, .023 + j * .154], [.059, -.242 - rnd(k, j) * .124, .184], .109, FUR, FUR2);
    s.limb(FUR2, 'f1', 'f2', 'f3', [[.256, .299], [.203, .221], [.146, .165], .139, .117], { n: 10, flute: .074 }, -.034);
    s.limb(FUR, 'h1', 'h2', 'h3', [[.251, .318], [.204, .251], [.145, .172], .132, .111], { n: 10, flute: .068 }, .012);
    for (const q of ['f', 'h']) {
      const front = q === 'f', [x, y, z] = s.pos(q + '1'), [u, v, w] = s.pos(q + '2');
      s.on(q + '1').lump(FUR, [x, y - .044, z], [.271, .394, .317], O, .047, 1, false);
      for (let j = 0; j < 4; j++) {
        chumLong(s, [x + .158, y - .067 * j, z + .067], [.054, -.198 - .073 * rnd(j, k), .168], .096, FUR2, FUR);
        chumLong(s, [x + .149, y - .129 * j, z - .133], [.109, -.163, .09], .067, j % 2 ? FUR : FUR2, FUR);
      }
      hoQuang(s, [x + .213, y + .206, z - .124], [x + .271, y - .14, z - .024], .009, 17 + k);
      hoQuang(s, [x + .271, y - .14, z - .024], [u + .138, v + .038, w + .051], .008, 21 + k, 14);
      if (front) hoQuang(s, [.565, 1.66, -.528], [.486, 1.184, -.564], .009, 25 + k, 14);
      s.on(q + '2');
      for (let i = 0; i < 3; i++) chumLong(s, [u + .026 * i, v - .056 * i, w + .067], [.066, -.249, .136], .065, FUR, FUR2);
      if (front) {
        s.at([.488, .489, -.344], [.253, 0, 0], () => {
          s.lathe([[.145, -.069], [.166, -.061], [.166, .049], [.141, .069]], 12, [WORN, 0x382928, IRON]);
          for (let i = 0; i < 6; i++) s.at(O, [0, i * TAU / 6, 0], () => s.bolt(WORN, .022, .019, [0, 0, -.164], FACE));
        });
      }
      banChan(s, q + '3', front ? .283 : .247);
    }
  });
  s.on('t1').sweep(FUR, [[0, 1.753, .946, .116], [0, 1.683, 1.134, .133], [0, 1.618, 1.228, .122], [0, 1.636, 1.37, .109],
    [0, 1.69, 1.51, .097], [0, 1.787, 1.61, .064], [0, 1.884, 1.644, .002]], { n: 9, flute: .141, skin: ['t1', .166, .453, 't2', .519, .829, 't3'] });
  for (let i = 0; i < 4; i++) chumLong(s.on(i < 2 ? 't2' : 't3'), [0, 1.61 + i * .038, 1.23 + i * .083], [0, -.102, .223], .091, FUR2, FUR);
}

function yemNgao(s: Carve, g: Carve) {
  s.on('body');
  for (const z of [.224, .748]) s.lathe([[.454, -.079], [.485, -.073], [.485, .069], [.448, .079]], 16,
    [IRON, 0x34262a, WORN], [0, 1.576, z], FACE, true, [1, 1, 1.079]);
  s.both(() => {
    s.at([.489, 1.571, .224], [0, -Math.PI / 2, 0], () => {
      for (const k of [-1, 1]) {
        s.box(WORN, .204, .026, .043, [0, k * .093, 0]);
        s.box(IRON, .024, .187, .043, [k * .092, 0, 0]);
      }
      s.box(GOLD, .03, .116, .032, [0, .04, -.016]);
    });
    s.sweep(0x37272b, [[.364, 2.143, -.076, .119, .056], [.511, 2.021, -.347, .112, .042],
      [.471, 1.882, -.607, .1, .049], [.31, 1.727, -.806, .091, .039], [0, 1.64, -.891, .078, .042]],
      { n: 6, side: [.21, 1, 0], flat: true, steps: 2 });
    s.at([.521, 1.989, -.41], [-.55, -1.153, 0], () => {
      s.slab([0, .117, 0], [0, -.234, 0], [0, 0, -1], .212, .037, 7, NIGHT);
      for (const y of [-.069, .069]) s.bolt(WORN, .026, .037, [0, y, -.027], FACE);
    });
    s.chain(IRON, [[.392, 2.052, -.648], [.349, 1.832, -.815], [.214, 1.739, -.867]], .053, 4, .017);
    s.rod(BRONZE, .038, .404, [.212, 1.609, -.873], O, 8, IRON);
    insulator(s, .117, .193, 3, [.212, 1.583, -.873], O, 10);
    s.drum(IRON, .066, .058, [.212, 1.414, -.873], O, 9, WORN);
    g.on('body').lathe([[0, 1.441], [.083, 1.463], [.097, 1.52], [.096, 1.585], [.07, 1.604]], 10,
      [0x406cda, 0x7195ff, 0xd8f3ff, 0xffffff], [.212, 0, -.873]);
  });
  s.hoop(WORN, .063, .026, .021, [0, 1.602, -.918], FACE, 12);
  s.on('arc');
  hoQuang(s, [.218, 1.557, -.936], [-.211, 1.568, -.936], .014, 51, 14);
  hoQuang(s, [.218, 1.552, -.881], [-.215, 1.554, -.873], .009, 78, 11);
}

function bienAp(s: Carve) {
  s.on('pack').box(FUR, .936, .558, 1.025, [0, 2.196, .476], O, IRON);
  for (const y of [1.929, 2.459]) s.box(IRON, 1.102, .052, 1.094, [0, y, .473], O, WORN);
  s.drum(FUR2, .137, .824, [0, 2.629, .428], FACE, 12, WORN);
  for (const z of [.019, .133, .711, .847]) s.band(IRON, .133, .047, .019, [0, 2.629, z], FACE, 12);
  s.rod(BRONZE, .063, .153, [0, 2.629, -.055], FACE, 8, WORN, .038);
  s.slab([0, 2.374, .998], [0, -.327, 0], [0, 0, 1], .38, .029, 7, NIGHT);
  vein(s, [[.051, 2.334, 1.02], [-.058, 2.187, 1.02], [.049, 2.214, 1.02], [-.051, 2.058, 1.02]], .022, GILT);
  s.both(() => {
    // Khe sáng xanh sau các lá thép tản nhiệt.
    for (let j = 0; j < 9; j++) {
      const z = .079 + j * .106;
      s.box(IRON, .096, .462, .039, [.515, 2.192, z], O, PALE);
      if (j !== 8) s.box(j % 2 ? ARC : BLUE, .027, .218, .051, [.531, 2.091, z + .051]);
    }
    for (const z of [-.036, .988]) {
      s.box(FUR2, .141, .477, .096, [.503, 2.191, z], O, IRON);
      for (const y of [1.993, 2.392]) s.bolt(WORN, .029, .034, [.578, y, z], SIDE);
    }
    for (let j = 0; j < 3; j++) {
      const z = .037 + j * .411;
      s.drum(FUR2, .111, .084, [.389, 2.51, z], O, 9, WORN);
      s.rod(BRONZE, .036, .332, [.389, 2.705, z], O, 8, WORN);
      for (let h = 0; h < 3; h++) {
        const r = .102 - .011 * h;
        s.lathe([[.033, 0], [r, .016], [r, .043], [.04, .07]], 8, [0x4a2522, COPPER2, COPPER], [.389, 2.558 + h * .092, z], O, false);
      }
      s.rod(GOLD, .038, .026, [.389, 2.873, z], O, 7, WORN);
    }
    s.sweep(BLACK, [[.389, 2.841, .042, .019], [.303, 2.922, .023, .016], [.151, 2.841, -.013, .017], [.087, 2.702, .019, .021]], { n: 6, steps: 3 });
    s.sweep(BLACK, [[.389, 2.854, .454, .019], [.424, 2.915, .581, .016], [.414, 2.907, .776, .017], [.39, 2.854, .858, .017]], { n: 6, steps: 3 });
    for (let j = 0; j < 2; j++) {
      const x = .581 + j * .043;
      s.sweep(j ? COPPER : BLACK, [[.513, 2.271, -.076, .039], [x, 2.173, -.108, .033], [x, 1.823, .028, .033],
        [x, 1.737 + j * .052, .448, .033], [x, 1.837, .89, .031], [x, 2.068, 1.064, .029], [.439, 2.224, 1.055, .038]], { n: 6, steps: 2 });
    }
    s.rod(IRON, .067, .144, [.5, 2.269, -.12], FACE, 8, WORN);
    s.rod(IRON, .063, .105, [.439, 2.212, 1.035], FACE, 8, WORN);
  });
}

/** Khuyển Trạm. Chó ngao cõng máy biến áp, hai đầu sứ trước ngực là vùng ngắt. */
const khuyenTram = species({ ...KHUYEN_TRAM, net: true, han: true, lo: 0.5,
  hex: VOLT, idle: 1.25, reach: 1.6,
  bones: { body: ['', 0, 1.55, 0.15], pack: ['body', 0, 2.0, 0.3], neck: ['body', 0, 1.9, -0.42], head: ['neck', 0, 2.34, -0.66], jaw: ['head', 0, 2.24, -0.72], 'ear*': ['head', 0.15, 2.6, -0.62], arc: ['body', 0, 1.7, -0.86], t1: ['body', 0, 1.76, 0.92], t2: ['t1', 0, 1.62, 1.22], t3: ['t2', 0, 1.7, 1.5], 'f1*': ['body', 0.38, 1.5, -0.36], 'f2*': ['f1*', 0.5, 0.88, -0.24], 'f3*': ['f2*', 0.48, 0.2, -0.42], 'h1*': ['body', 0.36, 1.5, 0.66], 'h2*': ['h1*', 0.5, 0.94, 0.46], 'h3*': ['h2*', 0.47, 0.2, 0.78] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.0, duty: 0.55, lift: 0.22, bob: 0.03, sway: 0.03, lean: 0.03, toe: 0.45 },
  carve(s, g) {
    thanNgao(s);
    dauNgao(s);
    yemNgao(s, g);
    bienAp(s);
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
