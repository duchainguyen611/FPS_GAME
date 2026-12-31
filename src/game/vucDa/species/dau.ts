import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, cloth, GILT, GOLD, hot, mix, rnd, span, species, turn, vein, type Carve, type P3, type Tone } from './khungB';
import { GA_CANH, GA_THAN, HAC_TIEN, VE_NHAT, VU_CONG } from './dau_guc';

/** Đàn Dậu. Lông ngà và đỏ son, đồng hun viền vàng, thép có cạnh nung. */
const PLUME = 0x191823, PLUME2 = 0x393442, IVORY = 0xe6d4b5, IVORY2 = 0xa58c71, RED = 0xa82a1c, RED2 = 0x58141c;
const BRONZE = 0x774324, LEG = 0x61402d, BONE = 0xf4deb0, STEEL = 0x8c95a3, LEATHER = 0x432222, COAL = 0x21161b;
const DAWN = 0xff7a22, F1 = hot(0xffc253, 2.14), F2 = hot(0xff6515, 1.71), F3 = hot(0xec300e, 1.14);
const GOLDEN: Tone = { face: [0x704020, 0x844d2b, 0x62371d], edge: [GOLD, GILT, GOLD], side: COAL };
const O: P3 = [0, 0, 0], FACE: P3 = [-Math.PI / 2, 0, 0], SIDE: P3 = [0, 0, -Math.PI / 2];
const A = new THREE.Vector3(), Q0 = new THREE.Quaternion(), TAU = Math.PI * 2;

// Lông cong có sống giữa. Bề rộng vuốt dần về ngọn, hai mép nghiêng theo trục cánh.
function longVu(s: Carve, p: P3, d: P3, side: P3, w: number, bend: P3, base: number, tip: number) {
  const [x, y, z] = p, [a, b, c] = d, [u, v, h] = bend;
  s.sweep(t => t < .52 ? base : tip, [[x, y, z, w * .4, w * .229],
  [x + a * .33 + u * .81, y + b * .33 + v * .81, z + c * .33 + h * .81, w, w * .311],
  [x + a * .691 + u, y + b * .691 + v, z + c * .691 + h, w * .768, w * .213],
  [x + a, y + b, z + c, .001, .001]], { n: 4, steps: 1, side, flat: true, open: true });
}

function matLua(s: Carve, p: P3, rot: P3, r: number) {
  s.at(p, rot, () => {
    s.lump(BLACK, O, [1.37, .732, .538], O, .012, 1, false);
    s.lump(F3, [0, 0, -.338], [.914, .534, .308], O, .02, 1, false);
    s.lump(F1, [.03, 0, -.559], [.546, .392, .18], O, .015, 0);
    s.gem(COAL, .12, .326, .082, [0, 0, -.733], [0, 0, -rot[2]]);
    s.gem(BONE, .107, .096, .048, [.24, .118, -.747]);
  }, r);
}

function chanChim(s: Carve, k: number, da: number) {
  const [x, y, z] = s.pos('l3');
  s.on('l3').lump(da, [x, y, z], [k * .319, k * .24, k * .331], O, .042, 1);
  for (const a of [-.634, 0, .634, Math.PI]) {
    const len = a === Math.PI ? .626 : a === 0 ? 1 : .892, dx = len * Math.sin(a), dz = -len * Math.cos(a);
    s.at([x, 0, z], O, () => {
      s.sweep(t => t > .68 ? BRONZE : da, [[0, y / k, 0, .179], [dx * .326, .199, dz * .326, .153], [dx * .589, .194, dz * .589, .119],
      [dx * .735, .234, dz * .735, .126]], { n: 6, steps: 1 });
      s.sweep(t => t < .25 ? GOLD : BONE, [[dx * .677, .223, dz * .677, .107], [dx * .844, .204, dz * .844, .078],
      [dx, .019, dz, .009]], { n: 5, steps: 2, flat: true });
    }, k);
  }
}

function duoiTua(s: Carve, p: P3, r: number) {
  s.at(p, O, () => {
    s.rod(GOLD, .096, .533, [0, -.233, 0], O, 5);
    s.lump(BRONZE, [0, -.504, 0], [.136, .15, .136], O, .03, 0);
    for (let j = -1; j <= 1; j++) s.leaf(j ? RED : RED2, [0, -.535, 0], [.142 * j, -.49 - .052 * j, .084], [0, 0, -1], .137, .101, RED, .974);
  }, r);
}

// Vầng mặt trời trong mặt phẳng XY, tâm nổi hướng về -Z.
function nhatLuan(s: Carve, p: P3, r: number, soTia: number, vong = false) {
  s.at(p, O, () => {
    const n = vong ? 24 : 12;
    s.hoop(GOLD, .856, .18, .116, O, FACE, n);
    s.hoop(GILT, .745, .125, .047, [0, 0, -.044], FACE, n);
    if (!vong) {
      s.lathe([[0, -.122], [.902, -.096], [.941, .041], [.828, .133], [.727, .079], [.608, .122], [.399, .271], [0, .328]], 14,
        [BRONZE, BRONZE, GOLD, COAL, GILT, GOLD, GILT], O, FACE);
    }
    for (let i = 0; i < soTia; i++) s.at(O, [0, 0, i * TAU / soTia], () => {
      const len = vong ? (i % 2 ? 1.416 : 1.869) : 1.447;
      s.sweep(t => t > .664 ? GILT : GOLD, [[0, .92, 0, .081, .042], [-.047, 1.061, 0, .094, .04], [.038, len * .851, .021, .048, .024],
      [vong ? -.058 : 0, len, 0, .004, .002]], { n: 4, steps: 1, side: [1, 0, 0], flat: true, open: true });
      s.gem(i % 2 ? BRONZE : GILT, .057, .076, .057, [0, .91, -.095], O, 4);
    });
  }, r);
}

function tiaLua(s: Carve, p: P3, d: P3, w: number, seed: number) {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * w, t = i === 1 ? 1 : .485 + .361 * rnd(i, seed);
    s.sweep(u => u < .261 ? F1 : u < .574 ? F2 : F3, Array.from({ length: 7 }, (_, j) => {
      const b = j / 6, l = t * b, r = .001 + w * (i === 1 ? .587 : .29) * (1 - b * b);
      return [p[0] + d[0] * l + x + w * .394 * Math.sin(9 * l + i + seed), p[1] + d[1] * l, p[2] + d[2] * l + w * .69 * Math.sin(7 * l + seed), r, r * .874];
    }), { n: 4, steps: 1, open: true });
  }
}

function dauGaThan(s: Carve) {
  s.on('head').sweep(t => t > .56 ? 0xc9883d : 0x915026, [[0, .55, -.114, .13, .14], [0, .661, -.137, .197, .173],
  [0, .765, -.13, .166, .146], [0, .855, -.089, .075, .086]], { n: 11, steps: 2, side: [1, 0, 0] });
  s.sweep(t => t > .71 ? LEG : GOLD, [[0, .691, -.268, .068, .054], [0, .689, -.342, .056, .042], [0, .627, -.406, .003]], { n: 6, side: [1, 0, 0], flat: true });
  s.both(k => {
    matLua(s, [.087, .718, -.275], [.131, -.632, .383], .046);
    s.leaf(0x6d341e, [.017, .717, -.316], [.152, .103, .094], [.231, .47, -1], .061, .024, GOLD, .043);
    for (let j = 0; j < 6; j++) {
      const y = .589 + .036 * j;
      longVu(s, [.128, y, -.203], [.099, -.113 + .031 * j, .145 + .039 * rnd(j, k)], [0, 1, 0], .044, [.014, .017, -.012], 0xb27338, 0xe4a556);
      longVu(s, [.022 * j, .754, -.202], [.015 * j, .15 - .009 * j, .124], [1, 0, 0], .033, [0, .012, -.02], GOLD, BONE);
    }
  });
  s.on('jaw').sweep(BRONZE, [[0, .648, -.241, .061, .025], [0, .613, -.307, .057, .019], [0, .608, -.369, .005]], { n: 6, flat: true, side: [1, 0, 0] });
  s.lump(RED2, [0, .638, -.282], [.045, .021, .042], O, .01);
  s.on('head');
  for (let j = 0; j < 5; j++) longVu(s, [0, .797, -.207 + j * .048], [.013, .136 + .069 * Math.sin(j * .893), .122 + .021 * j], [0, 0, 1], .048, [-.01, .033, -.03], RED2, RED);
  tiaLua(s, [0, .874, -.046], [0, .168, .141], .034, 3);
}

function canhDao(s: Carve) {
  s.on('w1').sweep(LEATHER, [[.142, .473, 0, .07], [.298, .57, .005, .046], [.413, .608, .038, .058]], { n: 7 });
  for (let j = 0; j < 4; j++) longVu(s, [.17 + .032 * j, .542, 0], [.103, -.132 + .026 * j, .163], [1, .38, 0], .042, [.046, .004, 0], LEATHER, GOLD);
  s.on('w2').drum(BRONZE, .077, .112, [.403, .606, .04], FACE, 9, GILT);
  s.drum(GOLD, .038, .018, [.403, .606, -.021], FACE, 8, GILT);
  s.gem(F2, .017, .017, .011, [.403, .606, -.034]);
  s.sweep(t => t > .589 ? STEEL : 0x49516a, [[.379, .604, .037, .033, .014], [.511, .672, .02, .091, .029], [.724, .82, -.021, .068, .018], [.846, 1.001, -.063, .001]],
    { n: 4, steps: 2, side: [-.65, 1, 0], flat: true });
  s.sweep(t => t > .496 ? BONE : F2, [[.434, .573, .021, .005], [.574, .631, .018, .016], [.771, .783, -.023, .009], [.846, 1.001, -.063, .001]], { n: 4, steps: 2 });
  vein(s, [[.414, .62, -.008], [.501, .684, -.009], [.647, .778, -.035], [.793, .917, -.058]], .012, GILT);
  s.leaf(COAL, [.408, .615, -.014], [.218, .137, -.013], [0, 0, -1], .065, .019, BRONZE, .068);
  s.leaf(GOLD, [.381, .632, .035], [.041, .168, -.014], [0, 0, -1], .067, .026, GILT, .047);
  tiaLua(s, [.453, .597, .029], [.14, .046, .192], .036, 9);
  for (let i = 0; i < 8; i++) s.gem(i % 3 ? F2 : F1, .004, .012, .004, [.348 + .301 * rnd(i, 5), .534 + .212 * rnd(i, 3), .063 + .183 * rnd(i, 8)], [-.7, 0, -.33], 4);
}

/** Gà Than: gà con than hồng, hai cánh là lưỡi dao thép, lăn ngang; ức đỏ là vùng ngắt. */
const gaThan = species({ ...GA_THAN, net: true, han: true, lo: 0.3,
  hex: DAWN, idle: 1.25, reach: 0.8,
  bones: { body: ['', 0, 0.44, 0.03], head: ['body', 0, 0.64, -0.1], jaw: ['head', 0, 0.66, -0.24], 'w1*': ['body', 0.19, 0.52, 0.0], 'w2*': ['w1*', 0.4, 0.6, 0.04], tail: ['body', 0, 0.5, 0.24], 'l1*': ['body', 0.09, 0.36, 0.04], 'l2*': ['l1*', 0.13, 0.22, 0.14], 'l3*': ['l2*', 0.13, 0.06, 0.0] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], gait: { stride: 1.05, duty: 0.4, lift: 0.12, bob: 0.07, sway: 0.1, lean: 0.12, toe: 0.7 },
  carve(s, g) {
    s.on('body').sweep(0x7b4227, [[0, .438, .306, .091, .097], [0, .413, .163, .215, .194],
    [0, .427, -.017, .25, .202], [0, .453, -.121, .208, .183], [0, .513, -.215, .091, .117]], { n: 12, side: [1, 0, 0] });
    g.on('body').lump(0xed5436, [0, .474, -.247], [.096, .087, .046], O, .024, 1, false);
    g.gem(0xffcf78, .049, .071, .021, [0, .474, -.292]);
    s.both(k => {
      for (let i = 0; i < 10; i++) {
        const a = i * .319, x = Math.sin(a), z = -Math.cos(a), y = .49 + .037 * rnd(i, k);
        longVu(s, [x * .182, y, z * .171], [x * .079, -.235 + .082 * rnd(i, k), z * .112 + .04], [z, 0, -x], .059, [.047 * x, 0, .034 * z], LEATHER, 0xa96635);
        longVu(s, [x * .173, y + .06, z * .178], [x * .101, -.158, .043 + .084 * z], [z, 0, -x], .053, [.036 * x, 0, .025 * z], BRONZE, GOLD);
      }
      for (let i = 0; i < 3; i++) {
        longVu(s, [.107, .533 - i * .062, -.195], [-.053, -.089, -.082], [1, -.6, 0], .036, [-.007, .011, -.039], BRONZE, 0xc47a36);
      }
      canhDao(s);
      s.limb(LEG, 'l1', 'l2', 'l3', [.071, .057, .034, .029, .025], { n: 7 });
      s.on('l2').band(BRONZE, .031, .04, .009, [.131, .151, .078], [.735, 0, 0], 8);
      chanChim(s, .163, LEG);
    });
    dauGaThan(s);
    s.on('tail');
    for (let i = -2; i <= 2; i++) longVu(s, [.037 * i, .474, .225], [.041 * i, .189 - .024 * i * i, .214], [1, 0, 0], .038, [0, .073, 0], LEATHER, RED);
    tiaLua(s, [0, .528, .298], [.016, .18, .171], .047, 7);
  },
  pose(n, b, F) {
    const w = b.W, x = b.X, flap = Math.sin(b.ph * 2) * 0.25 * b.move, lift = 0.3 * Math.sin(Math.min(1, x) * Math.PI) + 0.14 * x, peck = Math.max(0, Math.sin(b.t * 1.7 + b.seed * 20) - 0.85) * 4 * (1 - b.move) * (1 - w);
    n.body.position.y += -0.07 * w + lift + 0.04 * b.B; n.body.position.z += 0.06 * b.B - 0.2 * b.H; turn(n.body, 0.22 * w + 0.3 * b.B - 0.35 * b.H - 0.1 * peck, 0, (w > 0.02 ? 0 : TAU * x) + b.shake * 0.05);
    n.head.rotation.set(-n.body.rotation.x * 0.6 - 0.5 * peck + Math.sin(b.ph * 2) * 0.12 * b.move, Math.sin(b.t * 2.3 + b.seed * 9) * 0.35 * (1 - b.move) * (1 - w), 0); n.jaw.rotation.x = -0.35 * w - 0.4 * b.H - 0.05; n.tail.rotation.x = Math.sin(b.t * 7) * 0.1 - 0.2 * b.run;
    for (const k of [1, -1] as const) { const p = k > 0 ? n.w1R : n.w1L, q = k > 0 ? n.w2R : n.w2L; p.rotation.set(0, k * (-0.75 + 0.75 * w + 0.7 * x + 0.5 * b.H - 0.25 * b.run), k * (-0.35 + flap + 0.55 * w + 0.2 * x + 0.5 * b.B - 0.4 * b.H + 0.03 * b.br)); q.rotation.set(0, k * (-0.5 * (1 - Math.max(w, x)) + 0.5 * b.H), k * (0.3 * w + flap * 0.6)); }
    for (let i = 0; i < 2; i++) { F[i].air = Math.min(1, x * 1.6); F[i].y += 0.06 * x; F[i].x += (i ? -0.03 : 0.03) * w; }
  },
});

// Hai đôi cánh chênh góc, vân đồng ở cả hai mặt để thấy rõ lúc đập cánh.
function canhVe(s: Carve, tren: boolean) {
  const bien: [number, number][] = [[0, -.015], [.136, -.081], [.38, -.111], [.54, -.081], [.663, -.026], [.737, .051],
  [.752, .087], [.698, .121], [.594, .155], [.427, .16], [.284, .129], [.137, .087], [0, .015]];
  s.on(tren ? 'w1' : 'w2').at(tren ? [.105, .675, -.028] : [.096, .61, .09], tren ? [-1.071, -.125, -.456] : [-1.249, -.182, -.813], () => {
    s.panel(bien, .013, O, O, tren ? 0x47312d : 0x332d35, BRONZE, .075);
    const rim: P3[] = bien.map(([x, y]) => [x, y, 0]);
    s.sweep(GOLD, [...rim, rim[0]].map(p => [...p, .008]), { n: 5, steps: 1, open: true });
    for (const k of [-1, 1]) s.at(O, O, () => {
      const z = -.008;
      vein(s, [[.02, .008, z], [.251, .047, z], [.451, .116, z], [.591, .132, z], [.721, .086, z]], .009, GILT);
      vein(s, [[.011, 0, z], [.19, -.031, z], [.412, -.034, z], [.632, .02, z], [.727, .076, z]], .006, GOLD);
      for (let j = 0; j < 5; j++) {
        const x = .161 + j * .092;
        vein(s, [[x, -.027, z], [x + .026, -.054 + j * .004, z], [x + .054, -.084 + .005 * j * j, z]], .004, GOLD);
        vein(s, [[x, .021 + .025 * j, z], [x + .061, .019 + .026 * j, z], [x + .118, .046 + .016 * j, z]], .004, BRONZE);
      }
      if (tren) {
        s.leaf(RED2, [.055, .015, z], [.354, .012, 0], [0, 0, -1], .063, .008, RED, .031);
        s.lathe([[.064, 0], [.061, .008], [.046, .009], [.032, .004], [0, .014]], 10, [BRONZE, GILT, LEATHER, GOLD], [.489, .033, z], FACE);
        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10;
          s.gem(GOLD, .008, .021, .005, [.489 - .081 * Math.sin(a), .033 + .081 * Math.cos(a), z], [0, 0, a], 4);
        }
        s.gem(F1, .02, .02, .009, [.489, .033, -.023]);
      }
    }, [1, 1, k]);
  }, tren ? 1 : [.829, .921, 1]);
  s.lump(BRONZE, tren ? [.1, .684, -.021] : [.1, .621, .098], [.052, .049, .051], O, .029, 0);
}

function dauVe(s: Carve) {
  s.on('head').sweep(0x422d25, [[0, .583, -.181, .149, .124], [0, .589, -.286, .154, .126], [0, .547, -.382, .086, .09],
  [0, .5, -.409, .038, .032]], { n: 10, steps: 2, side: [1, 0, 0], flat: true });
  s.leaf(BRONZE, [0, .698, -.286], [0, -.182, -.137], [0, .55, -1], .125, .028, GOLD, .361);
  s.gem(GILT, .027, .054, .016, [0, .631, -.394], [.409, 0, 0]);
  s.sweep(PLUME, [[0, .492, -.353, .023], [0, .405, -.351, .014], [0, .344, -.291, .002]], { n: 6 });
  s.both(() => {
    s.at([.131, .605, -.317], [.183, -.778, .072], () => {
      s.lathe([[0, -.062], [.092, -.03], [.096, .011], [.081, .026], [.076, .031], [.071, .036], [0, .068]],
        12, [COAL, BRONZE, GILT, LEATHER, GOLD, RED2], O, FACE);
      s.lump(0x98190e, [0, 0, -.031], [.071, .071, .055], O, .015, 1, false);
      s.gem(F2, .011, .013, .005, [.038, -.016, -.076]);
      s.lump(BONE, [.015, .029, -.078], [.012, .018, .006], O, .01, 0);
    });
    s.sweep(GOLD, [[.057, .668, -.352, .008], [.102, .754, -.411, .007], [.183, .781, -.511, .004], [.231, .755, -.585, .002]], { n: 4, steps: 3 });
    s.gem(GILT, .009, .011, .014, [.231, .755, -.585]);
    s.leaf(GOLD, [.061, .502, -.35], [.034, -.084, .012], [.36, 0, -1], .037, .015);
  });
}

function chanVe(s: Carve) {
  s.on('c');
  for (let i = 0; i < 3; i++) {
    const z = -.174 + i * .129, x = .248 - .019 * i;
    s.sweep(t => t > .725 ? BRONZE : PLUME, [[.084, .47, z, .027], [.155, .419, z - .031, .026],
    [x, .436, z - .124 + i * .067, .021], [x - .041, .314, z - .149 + i * .114, .014], [x - .073, .226, z - .181 + i * .138, .007],
    [x - .107, .217, z - .183 + i * .129, .002]], { n: 5, steps: 1, flat: true });
    s.lump(GOLD, [x, .436, z - .124 + i * .067], [.025, .024, .024], O, .039, 0);
    s.lump(BRONZE, [x - .041, .314, z - .149 + i * .114], [.017, .018, .017], O, .036, 0);
    s.leaf(BRONZE, [.142, .411, z - .024], [.019, -.086, -.052], [1, 0, 0], .036, .021, GOLD);
  }
}

/** Ve Nhật: ve đồng cánh khảm mặt trời, bụng loé sáng hai nhịp; bụng là vùng ngắt. */
const veNhat = species({ ...VE_NHAT, net: true, han: true, lo: 0.2,
  hex: DAWN, idle: 1.1, reach: 0.9, fly: true, fall: 0.25,
  bones: { body: ['', 0, 0.55, 0], head: ['body', 0, 0.58, -0.2], ab: ['body', 0, 0.52, 0.1], 'w1*': ['body', 0.1, 0.68, -0.02], 'w2*': ['body', 0.1, 0.62, 0.1], 'c*': ['body', 0.09, 0.44, -0.06] },
  carve(s, g) {
    s.on('body').sweep(COAL, [[0, .574, -.247, .129, .117], [0, .568, -.089, .202, .166], [0, .551, .041, .183, .163],
    [0, .536, .186, .143, .118]], { n: 10, side: [1, 0, 0] });
    s.slab([0, .69, -.199], [0, -.006, .238], [0, 1, -.08], .284, .046, 4, GOLDEN);
    nhatLuan(s, [0, .759, -.086], .061, 9);
    s.both(() => {
      s.on('body').at([.176, .568, -.123], SIDE, () => {
        s.drum(BRONZE, .108, .069, O, O, 10, GOLD);
        s.hoop(GILT, .081, .016, .008, [0, .041, 0], O, 12);
        s.gem(PLUME, .042, .02, .035, [0, .045, 0]);
      });
      canhVe(s, true);
      canhVe(s, false);
      chanVe(s);
    });
    s.on('ab').sweep(t => t > .813 ? BRONZE : PLUME, [[0, .553, .067, .147, .121], [0, .541, .234, .155, .139],
    [0, .489, .423, .108, .097], [0, .417, .592, .056, .046], [0, .363, .684, .002]], { n: 10, steps: 2, flat: true, side: [1, 0, 0] });
    g.on('ab').sweep(t => t < .15 || t > .814 ? 0xc6653a : 0xffdda5, [[0, .469, .128, .071, .043], [0, .425, .209, .114, .061],
    [0, .419, .282, .106, .054], [0, .403, .338, .061, .031]], { n: 9, side: [1, 0, 0] });
    for (let i = 0; i < 5; i++) {
      const r = [.157, .148, .123, .096, .062][i];
      s.band(i % 2 ? BRONZE : GOLD, r, .032, .009, [0, .539 - i * .021, .148 + i * .097], [-1.344, 0, 0], 10, [1, 1, .942]);
    }
    s.both(() => vein(s, [[.111, .523, .114], [.121, .441, .231], [.086, .427, .397], [.044, .411, .584]], .012, GOLD));
    dauVe(s);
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

function banTay(s: Carve, p: P3, r: number, da: number) {
  s.at(p, O, () => {
    s.lump(da, O, [.926, .97, .94], O, .024, 1);
    for (let i = 0; i < 4; i++) s.lump(da, [-.189, (i - 1.5) * .401, -.726], [.656, .243, .376], [0, .162, 0], .07, 0);
    s.lump(da, [-.616, .449, -.366], [.344, .376, .623], [.341, .123, 0], .04, 0);
  }, r);
}

function dauHac(s: Carve) {
  s.on('neck').sweep(IVORY, [[0, 1.538, -.016, .122, .128], [0, 1.691, -.088, .097, .095], [0, 1.871, -.013, .063, .074],
  [0, 2.042, -.053, .056, .063], [0, 2.116, -.138, .076, .069]], { n: 9, steps: 3, side: [1, 0, 0], skin: ['chest', .118, .351, 'neck'] });
  s.band(RED2, .104, .049, .011, [0, 1.676, -.081], O, 10);
  s.band(GILT, .097, .014, .014, [0, 1.707, -.079], O, 10);
  s.on('head').sweep(PLUME, [[0, 2.098, -.062, .064, .077], [0, 2.137, -.142, .101, .104],
  [0, 2.123, -.226, .074, .066], [0, 2.109, -.272, .046, .034]], { n: 9, steps: 2, side: [1, 0, 0] });
  s.sweep(t => t > .58 ? GOLD : 0x966034, [[0, 2.112, -.247, .049, .033], [0, 2.087, -.344, .037, .029],
  [0, 2.031, -.474, .024, .017], [0, 1.964, -.582, .001]], { n: 6, steps: 2, flat: true, side: [1, 0, 0] });
  s.both(k => {
    matLua(s, [.063, 2.142, -.217], [.124, -.852, .27], .03);
    s.leaf(RED, [.022, 2.156, -.239], [.083, .049, .146], [.631, .33, -.2], .047, .024, RED2, .024);
    vein(s, [[.043, 2.104, -.259], [.036, 2.073, -.354], [.023, 2.026, -.474], [.002, 1.965, -.581]], .005, LEATHER);
    for (let j = 0; j < 5; j++) {
      const x = .019 * j, d = rnd(j, k);
      s.sweep(t => t > .717 ? RED2 : j % 2 ? RED : 0xb9341c, [[x * .61, 2.183, -.191, .026, .018], [x, 2.249 - .022 * j, -.066, .036, .024],
      [x + .062 * d, 2.294 - .052 * j, .051, .022, .016], [x + .11 * d, 2.274 - .071 * j, .206, .014, .011],
      [x + .139 * d, 2.21 - .097 * j, .321 + .107 * d, .001]], { n: 4, steps: 2, flat: true, side: [0, 1, 0] });
    }
  });
}

function aoHac(s: Carve) {
  s.on('chest').sweep(LEATHER, [[0, 1.066, .058, .169, .156], [0, 1.272, .042, .149, .123],
  [0, 1.505, .016, .236, .154], [0, 1.613, 0, .221, .142], [0, 1.684, -.051, .093, .098]], { n: 10, side: [1, 0, 0], skin: ['body', .104, .547, 'chest'] });
  s.both(k => {
    const z = k === 1 ? -.177 : -.143;
    s.sweep(RED2, [[.198, 1.632, -.033, .064, .033], [.127, 1.578, -.134, .059, .025],
    [-.035, 1.426, z, .039, .027], [-.131, 1.271, -.061, .056, .03]], { n: 6, side: [1, 0, 0] });
    vein(s, [[.179, 1.671, -.084], [.061, 1.578, -.176], [-.066, 1.438, z - .023], [-.142, 1.292, -.078]], .009, GILT);
    s.on('body');
    for (let i = 0; i < 6; i++) {
      const a = .2 + .514 * i, x = Math.sin(a), v = -Math.cos(a), h = .222 + .073 * i;
      longVu(s, [x * .133, 1.216, .06 + v * .112], [x * .158, -h, .065 + v * .115], [v, 0, -x], .094, [x * .039, .011, v * .042], i % 2 ? IVORY2 : LEATHER, i % 2 ? IVORY : RED2);
      longVu(s, [x * .163, 1.264, .06 + v * .128], [x * .114, -.212, .063 + v * .107], [v, 0, -x], .086, [x * .031, .027, v * .03], RED2, RED);
    }
    cloth(s, k > 0 ? RED : RED2, [[.04, 1.264, -.125], [.062, 1.027, -.194], [.084, .813, -.16], [.044, .615 + .038 * k, -.113]],
      t => .056 * (1 - .733 * t ** 3));
    s.on('cape');
    for (let j = 0; j < 5; j++) {
      const x = .053 * j, d = rnd(j, k);
      cloth(s, j % 2 ? RED2 : RED, [[x, 1.606, .12], [x + .04, 1.413, .237], [x + .13, 1.081, .442], [x + .23, .932 + .13 * d, .549 + .137 * d],
      [x + .172, .699 + .241 * d, .681 + .093 * d], [x + .29, .399 + .273 * d, .883 + .179 * d]], t => .069 * (1 - .928 * t ** 4));
    }
  });
  s.on('body').drum(LEATHER, .188, .093, [0, 1.237, .043], O, 12, GOLD);
  for (const y of [1.216, 1.271]) s.band(GOLD, .186, .019, .013, [0, y, .043]);
  nhatLuan(s, [0, 1.235, -.162], .088, 10);
  s.leaf(LEATHER, [0, 1.149, -.211], [0, -.428, .021], [0, 0, -1], .097, .019, BRONZE, .55);
  for (let i = 0; i < 4; i++) s.gem(GOLD, .022, .034, .008, [0, 1.098 - i * .086, -.227 + i * .004]);
  // Ống tên cùng vai phải, lông đuôi tên ngà xen son.
  s.on('chest').at([.097, 1.523, .228], [.29, 0, -.431], () => {
    s.drum(LEATHER, .106, .577, O, O, 10, BRONZE, .117);
    for (const y of [-.232, .213, .282]) s.band(GOLD, .116, .02, .008, [0, y, 0], O, 10);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, r = .064;
      s.at([Math.sin(a) * r, .234, Math.cos(a) * r], [.104 * Math.cos(a), a, -.098], () => {
        const h = .312 + .064 * rnd(i, 11);
        s.rod(BRONZE, .008, h, [0, h / 2, 0], O, 5, GILT);
        for (const k of [-1, 1]) s.leaf(i % 2 ? RED : IVORY, [0, h - .126, 0], [.027 * k, .112, 0], [0, 0, -1], .032, .009, IVORY2, .631);
      });
    }
  });
}

function canhHac(s: Carve) {
  s.limb(PLUME2, 'a1', 'a2', 'a3', [.089, .075, .057, .055, .038], { n: 7, steps: 2 });
  s.on('a1').lump(IVORY2, [.206, 1.567, .016], [.128, .123, .141], O, .041);
  for (let i = 0; i < 8; i++) {
    const u = i / 7, z = -.106 + u * .247;
    s.on('chest');
    longVu(s, [.237, 1.594, z], [.137, -.5 - .193 * u, .156 + .353 * u], [.227, .391, 1], .078, [.137, .026, .009], IVORY2, i < 6 ? IVORY : RED);
    longVu(s, [.239, 1.612, z], [.194, -.406 - .117 * u, .117 + .227 * u], [.118, .242, 1], .069, [.093, .007, 0], IVORY2, IVORY);
    s.on('a1');
    longVu(s, [.222, 1.637, z], [.187, -.251 - .081 * u, .129 * u], [.151, .15, 1], .074, [.091, .034, .039 * u], IVORY, BONE);
    longVu(s, [.191, 1.651, z], [.159, -.089 - .047 * u, .052 * u], [.101, .21, 1], .057, [.044, .038, 0], IVORY2, IVORY);
  }
  s.on('a2').drum(LEATHER, .066, .171, [.368, 1.257, -.073], [1.011, 0, .213], 8, GOLD, .081);
  s.band(GOLD, .066, .031, .009, [.354, 1.219, -.136], [1.011, 0, .213], 8);
  s.on('a3');
  banTay(s, [.341, 1.184, -.226], .053, LEG);
  s.limb(t => t < .281 ? IVORY2 : PLUME2, 'l1', 'l2', 'l3', [.113, .074, .042, .034, .031], { n: 7 });
  s.on('l2').lump(LEG, [.149, .618, .221], [.049, .054, .052], O, .057, 1);
  for (let i = 0; i < 5; i++) s.band(i % 2 ? LEATHER : GOLD, .034, .027, .006, [.151, .124 + i * .041, .021 + .016 * i], [.383, 0, 0], 7);
  chanChim(s, .226, LEG);
}

function cungHac(s: Carve, g: Carve) {
  const x = -.34, y = 1.18;
  s.on('bow').rod(LEATHER, .031, .218, [x, y, -.243], O, 8, GILT);
  for (const k of [1, -1]) {
    s.at([x, y, 0], O, () => {
      s.sweep(t => t < .184 ? BRONZE : t > .836 ? GILT : LEATHER, [[0, .076, -.246, .033], [0, .216, -.329, .033, .047],
      [0, .412, -.299, .024, .034], [0, .582, -.134, .017, .026], [0, .657, .021, .014, .024], [0, .749, .023, .011, .016], [0, .807, -.064, .002]],
        { n: 6, steps: 2, flat: true, side: [1, 0, 0] });
      vein(s, [[0, .144, -.324], [0, .266, -.378], [0, .441, -.318], [0, .601, -.148], [0, .671, .04]], .011, GOLD);
      for (const sign of [-1, 1]) s.leaf(GOLD, [sign * .027, .181, -.308], [sign * .048, .165, -.108], [sign, 0, -.37], .052, .021, GILT, .021);
      s.band(GILT, .031, .039, .01, [0, .107, -.255], [-.386, 0, 0], 8);
    }, [1, k, 1]);
  }
  // Dây căng từ hai đầu cung về tay kéo. Mũi tên dùng khớp co sẵn của cung.
  const skin = ['bow', 0, .5, 'str', .5, 1, 'bow'];
  s.sweep(GOLD, [[x, y + .66, .02, .005], [x, y, .02, .009], [x, y - .66, .02, .005]], { n: 5, steps: 6, even: true, skin });
  // Bọc đoạn từ 1/4 đến 1/2 nửa dây dưới. Trọng số khớp cung tăng từ .25 tới .5.
  g.on('str').sweep(t => t > .25 && t < .75 ? 0xfff1ce : 0xff963d,
    [[x, y - .165, .02, .012], [x, y - .2475, .02, .024], [x, y - .33, .02, .012]],
    { n: 6, steps: 2, even: true, skin: ['str', -1, 3, 'bow'] });
  s.on('arw').rod(BRONZE, .011, .723, [x, y, -.318], FACE, 6);
  s.gem(GILT, .043, .017, .119, [x, y, -.691]);
  for (const j of [-1, 1]) s.leaf(RED, [x, y, -.149], [j * .029, .007, .16], [0, 1, 0], .053, .008, RED2, .885);
  tiaLua(s, [x, y, -.639], [0, .046, .142], .024, 12);
}

/** Hạc Tiễn: hạc chân cao mào đỏ, cung vàng dây lửa bắn vồng lên trời; dây cung là vùng ngắt. */
const hacTien = species({ ...HAC_TIEN, net: true, han: true, lo: 0.35,
  hex: DAWN, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.22, 0.06], chest: ['body', 0, 1.42, 0.02], neck: ['chest', 0, 1.7, -0.08], head: ['neck', 0, 2.1, -0.16], 'a1*': ['chest', 0.19, 1.62, 0.0], 'a2*': ['a1*', 0.4, 1.36, 0.08], 'a3*': ['a2*', 0.34, 1.2, -0.2], bow: ['a3L', -0.34, 1.18, -0.24], str: ['bow', -0.34, 1.18, 0.02], arw: ['str', -0.34, 1.18, 0.02], 'l1*': ['body', 0.11, 1.16, 0.06], 'l2*': ['l1*', 0.15, 0.62, 0.22], 'l3*': ['l2*', 0.15, 0.07, 0.0], cape: ['chest', 0, 1.6, 0.14] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.4, duty: 0.56, lift: 0.22, bob: 0.03, sway: 0.03, lean: 0.06, toe: 0.9 },
  carve(s, g) {
    aoHac(s);
    dauHac(s);
    s.both(() => canhHac(s));
    cungHac(s, g);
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

function matNaNhatLuan(s: Carve) {
  s.on('head').lump(PLUME, [0, 1.857, -.047], [.139, .193, .141], O, .038, 1, false);
  nhatLuan(s, [0, 1.939, .029], .206, 15, true);
  s.sweep(t => t > .751 ? BRONZE : 0xc08b4b, [[0, 1.712, -.153, .032, .042], [0, 1.776, -.146, .086, .062],
  [0, 1.867, -.132, .118, .081], [0, 1.961, -.102, .093, .067], [0, 2.009, -.067, .022, .035]],
    { n: 11, steps: 2, flat: true, side: [1, 0, 0] });
  s.leaf(GILT, [0, 1.912, -.209], [0, -.101, -.031], [0, 0, -1], .027, .016, GOLD, .914);
  s.gem(RED2, .037, .009, .012, [0, 1.774, -.213]);
  s.gem(RED, .019, .042, .023, [0, 1.943, -.187]);
  s.both(k => {
    s.gem(BLACK, .052, .02, .017, [.053, 1.864, -.206], [0, -.398, .221]);
    s.gem(F1, .021, .005, .006, [.049, 1.865, -.218], [0, -.398, .221]);
    s.leaf(GILT, [.013, 1.886, -.218], [.093, .037, .049], [.281, .212, -1], .021, .012, BRONZE, .077);
    s.leaf(BRONZE, [.108, 1.848, -.145], [-.066, -.105, -.044], [.288, .184, -1], .049, .014, GILT, .257);
    s.leaf(BRONZE, [0, 1.976, -.156], [.176, -.065, .065], [.12, .1, -1], .054, .026, GILT, .021);
    s.leaf(GOLD, [.093, 1.954, -.119], [.113, .125, .004], [0, 0, -1], .072, .034, GILT, .018);
    s.hoop(GOLD, .024, .015, .008, [.133, 1.835, -.089], FACE, 10);
    duoiTua(s, [.133, 1.813, -.084], .147);
    for (let i = 0; i < 5; i++) {
      const d = rnd(i, k), x = .09 + .022 * i;
      s.sweep(i === 2 ? RED2 : PLUME, [[.066, 1.97, .017, .054], [x, 1.842, .076, .041],
      [x + .011, 1.683, .143, .036], [x + .093, 1.561, .264, .021], [x + .132, 1.32 + .291 * d, .394, .002]], { n: 5, steps: 2 });
    }
    for (let j = 0; j < 2; j++) cloth(s, j ? RED : RED2, [[.108, 1.936, .023], [.202, 1.94, .05], [.299, 1.85 - j * .087, .119],
    [.424, 1.868 - j * .103, .156], [.577 - j * .061, 1.748 - j * .108, .243]], t => .022 * (1 - .749 * t), [0, 1, 0]);
  });
  s.gem(RED, .034, .163, .029, [0, 2.096, -.093]);
  s.gem(GILT, .017, .102, .017, [0, 2.106, -.124]);
}

function aoMua(s: Carve) {
  s.on('chest').sweep(t => t > .738 ? LEG : LEATHER, [[0, .972, .029, .161, .14], [0, 1.208, .022, .125, .115],
  [0, 1.438, 0, .191, .139], [0, 1.573, .02, .177, .118], [0, 1.694, 0, .07, .069], [0, 1.778, -.021, .062]],
    { n: 11, steps: 2, side: [1, 0, 0], skin: ['body', .094, .35, 'chest'] });
  s.band(GOLD, .069, .042, .008, [0, 1.686, 0]);
  s.both(k => {
    s.sweep(RED2, [[.134, 1.619, -.033, .047], [.1, 1.51, -.108, .083, .066], [.073, 1.361, -.106, .063, .046], [.061, 1.188, -.073, .049, .033]], { n: 7, side: [1, 0, 0] });
    s.leaf(IVORY, [.135, 1.56, -.141], [-.112, -.225, -.015], [0, 0, -1], .123, .029, IVORY2, .151);
    vein(s, [[.153, 1.59, -.107], [.094, 1.473, -.191], [0, 1.291, -.144]], .013, GOLD);
    for (let i = 0; i < 5; i++) longVu(s, [.109, 1.621, -.076 + .045 * i], [.215, -.095 - .02 * i, .069 * i - .11], [0, .13, 1], .06, [.043, .046, 0], BRONZE, i % 2 ? IVORY : GOLD);
    s.limb(LEG, 'a1', 'a2', 'a3', [.072, .057, .044, .045, .031], { n: 7, steps: 2 });
    s.on('a1').band(GOLD, .062, .046, .009, [.286, 1.497, .047], [.024, 0, .668], 8);
    s.on('a2').drum(RED2, .051, .154, [.461, 1.326, -.074], [1.361, 0, -.289], 8, GOLD, .057);
    s.on('a3');
    banTay(s, [.516, 1.297, -.211], .049, LEG);
    s.limb(t => t < .55 ? RED2 : LEG, 'l1', 'l2', 'l3', [.108, .103, .069, .064, .042], { n: 8 });
    s.on('l2').slab([.204, .537, -.064], [.003, -.295, .076], [.178, .113, -1], .132, .023, 41 + k, GOLDEN);
    for (let i = 0; i < 3; i++) s.band(i === 1 ? LEATHER : GOLD, .049 + i * .003, .031, .01, [.2, .14 + .051 * i, .071 - .009 * i], [-.181, 0, 0], 8);
    chanChim(s, .196, LEG);
  });
  s.gem(GILT, .034, .058, .021, [0, 1.507, -.168]);
  s.on('body').drum(LEATHER, .178, .12, [0, 1.092, .028], O, 12, GOLD);
  for (const y of [1.065, 1.135]) s.band(GOLD, .179, .024, .01, [0, y, .028]);
  for (let i = 0; i < 18; i++) {
    const a = (i + .5) * TAU / 18, x = Math.sin(a), z = -Math.cos(a), d = rnd(i, 7), side: P3 = [z, 0, -x];
    if (z < -.917) continue;
    longVu(s, [.131 * x, 1.051, .026 + .132 * z], [.254 * x, -.641 - .138 * d, .282 * z + .087], side, .107, [x * .031, .036, z * .049], RED2, i % 3 ? RED : PLUME2);
    longVu(s, [.154 * x, 1.077, .023 + .154 * z], [.254 * x, -.352 - .136 * d, .227 * z + .062], side, .106, [x * .053, .054, z * .054], IVORY2, i % 3 ? IVORY : BONE);
    longVu(s, [.159 * x, 1.117, .027 + .161 * z], [.171 * x, -.193 - .072 * d, .191 * z], side, .073, [x * .044, .018, z * .049], LEATHER, RED);
  }
  s.leaf(RED2, [0, 1.096, -.205], [0, -.713, -.243], [0, .062, -1], .183, .041, RED, .721);
  s.leaf(GOLD, [0, 1.036, -.251], [0, -.535, -.183], [0, 0, -1], .085, .021, GILT, .634);
  nhatLuan(s, [0, 1.102, -.226], .087, 10);
  duoiTua(s, [0, .574, -.414], .186);
}

function khienLong(s: Carve) {
  s.on('sh').at([.56, 1.3, -.26], O, () => {
    s.rod(LEATHER, .034, .173, [0, 0, .09], O, 6, GOLD);
    s.drum(BRONZE, .179, .079, O, FACE, 16, GOLD);
    // Các lông dài xòe về phía ngoài. Phần sát chốt chỉ có một lớp ngà ngắn.
    for (let i = 0; i < 16; i++) {
      const a = (i - 7.5) * .218, x = Math.cos(a), y = Math.sin(a), l = .281 + .094 * rnd(i, 15);
      longVu(s, [.13 * x, .13 * y, .016], [l * x, l * y - .122 + .072 * y, .072], [y, -x, 0], .079, [.066, .033, -.024], RED2, i % 3 ? RED : 0x83312b);
      longVu(s, [.151 * x, .151 * y, -.019], [.248 * x, .231 * y - .073, .029], [y, -x, 0], .067, [.049, .031, -.027], 0x6a2117, RED);
    }
    for (let i = 0; i < 20; i++) {
      const a = TAU * i / 20, x = Math.cos(a), y = Math.sin(a), l = .143 + .079 * x;
      longVu(s, [.109 * x, .109 * y, -.035], [l * x, l * y, .012], [y, -x, 0], .058, [x * .018, y * .026, -.035], IVORY2, i % 2 ? IVORY : BONE);
    }
    for (let j = 0; j < 3; j++) duoiTua(s, [.031 + j * .095, -.169 - j * .026, .046], .122 + .058 * j);
    nhatLuan(s, [0, 0, -.09], .151, 14);
  });
}

/** Vũ Công Nhật Luân: vũ nữ mặt nạ vàng, hai khiên lông mặt trời khép lại rồi tách thành đĩa; chốt giữa hai khiên là vùng ngắt. */
const vuCong = species({ ...VU_CONG, net: true, han: true, lo: 0.9,
  hex: DAWN, idle: 1.3, reach: 1.3,
  bones: { body: ['', 0, 1.04, 0.03], chest: ['body', 0, 1.28, 0.02], head: ['chest', 0, 1.74, -0.03], latch: ['chest', 0, 1.36, -0.64], 'a1*': ['chest', 0.2, 1.6, 0.02], 'a2*': ['a1*', 0.4, 1.36, 0.08], 'a3*': ['a2*', 0.5, 1.3, -0.18], 'sh*': ['a3*', 0.56, 1.3, -0.26], 'l1*': ['body', 0.12, 0.98, 0.03], 'l2*': ['l1*', 0.2, 0.55, 0.0], 'l3*': ['l2*', 0.2, 0.09, 0.08] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.5, duty: 0.55, lift: 0.14, bob: 0.03, sway: 0.05, lean: 0.06, toe: 0.6 },
  carve(s, g) {
    aoMua(s);
    matNaNhatLuan(s);
    s.both(() => khienLong(s));
    // Chốt gắn vào khớp thu nhỏ khi hai khiên rời nhau.
    s.on('latch');
    nhatLuan(s, [0, 1.319, -.673], .136, 12);
    g.on('latch').lathe([[0, -.041], [.083, -.021], [.098, .014], [.061, .044], [0, .066]], 12,
      [0xba4916, 0xff9334, 0xffd98c, 0xffffff], [0, 1.319, -.709], FACE);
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

function dauGaCanh(s: Carve, g: Carve) {
  s.on('head').sweep(PLUME, [[0, 2.387, -.424, .146, .161], [0, 2.484, -.579, .219, .212],
  [0, 2.472, -.702, .177, .154], [0, 2.431, -.818, .094, .091]], { n: 10, steps: 2, side: [1, 0, 0] });
  nhatLuan(s, [0, 2.552, -.374], .348, 19, true);
  s.sweep(t => t > .735 ? GOLD : 0x533321, [[0, 2.441, -.751, .106, .092], [0, 2.435, -.865, .087, .074],
  [0, 2.391, -.944, .041, .046], [0, 2.323, -.972, .003]], { n: 7, steps: 2, flat: true, side: [1, 0, 0] });
  s.on('jaw').sweep(BRONZE, [[0, 2.383, -.7, .079, .046], [0, 2.35, -.813, .068, .042],
  [0, 2.336, -.922, .004]], { n: 6, steps: 2, side: [1, 0, 0] });
  s.both(k => {
    s.on('head').lump(RED2, [.142, 2.504, -.693], [.073, .091, .118], O, .036, 1);
    matLua(s, [.147, 2.518, -.773], [.083, -.634, .399], .063);
    s.leaf(PLUME2, [.043, 2.509, -.838], [.22, .135, .184], [.493, .414, -1], .088, .041, STEEL, .06);
    s.leaf(GOLD, [.093, 2.506, -.839], [.134, .087, .097], [.322, .523, -1], .021, .017, BRONZE, .012);
    for (let i = 0; i < 5; i++) {
      longVu(s, [.136, 2.378 + .041 * i, -.705], [.121 + .057 * rnd(i, k), -.136 + .029 * i, .223], [0, 1, 0], .064, [.033, .021, 0], PLUME, i === 4 ? STEEL : PLUME2);
    }
    s.on('jaw').sweep(t => t > .43 ? RED : RED2, [[.086, 2.413, -.753, .041], [.111, 2.292, -.781, .062, .04],
    [.134, 2.179, -.798, .073, .042], [.134, 2.116, -.779, .023, .023]], { n: 8, steps: 2, side: [1, 0, 0] });
    s.on('head');
    cloth(s, k > 0 ? RED2 : RED, [[.113, 2.518, -.446], [.247, 2.461, -.298], [.286, 2.483, -.116], [.456, 2.373, .094],
    [.581, 2.401, .256], [.663, 2.311, .409]], t => .036 * (1 - .8 * t), [0, 1, 0]);
  });
  s.on('comb');
  g.on('comb');
  for (let i = 0; i < 6; i++) {
    const z = -.773 + i * .079, h = .19 + .164 * Math.sin(.721 * i);
    s.sweep(t => t > .58 ? RED : RED2, [[0, 2.568, z, .066, .064], [0, 2.65, z + .019, .069, .083],
    [0, 2.589 + h * .681, z + .078, .049, .068], [0, 2.583 + h, z + .112, .002]], { n: 7, steps: 2, side: [1, 0, 0] });
    for (const k of [-1, 1]) g.sweep(t => t > .528 ? 0xffb86b : 0xe44a18, [[k * .049, 2.617, z - .054, .012], [k * .065, 2.654, z - .034, .031],
    [k * .048, 2.594 + h * .691, z + .034, .026], [0, 2.592 + h, z + .116, .004]], { n: 5, steps: 2 });
  }
}

function kenDong(s: Carve) {
  // Miệng loe có lớp đồng tối ở mặt trong và gờ sáng bắt viền ở mép.
  s.on('neck').at([0, 2.348, -.815], [-2.105, 0, 0], () => {
    s.lathe([[0, 0], [.051, 0], [.057, .063], [.046, .111], [.058, .229], [.074, .418], [.096, .571],
    [.119, .72], [.176, .892], [.269, 1.034], [.346, 1.087], [.364, 1.124], [.343, 1.15],
    [.313, 1.136], [.222, 1.041], [.149, .912], [.062, .692], [0, .649]], 20,
      [LEATHER, GOLD, GILT, BRONZE, GOLD, BRONZE, GOLD, 0xb27835, GOLD, BRONZE, GOLD, GILT, GOLD, BRONZE, 0x643619, 0x382017, BLACK]);
    for (const [y, r] of [[.15, .055], [.302, .068], [.514, .093], [.549, .096], [.73, .131], [.972, .239], [1.067, .317]]) {
      s.band(GILT, r, .027, .013, [0, y, 0], O, 16);
    }
    for (let i = 0; i < 12; i++) s.at(O, [0, i * TAU / 12, 0], () => {
      s.leaf(BRONZE, [0, .758, .137], [0, .208, .102], [0, -.381, 1], .096, .021, 0xd9a259, .077);
      s.gem(GILT, .022, .063, .011, [0, .859, .183], [.338, 0, 0]);
      s.sweep(t => t > .562 ? F1 : GOLD, [[0, 1.108, .35, .022, .012], [-.014, 1.109, .391, .026, .016],
      [.012, 1.105, .443, .014, .009], [-.007, 1.117, .496, .002]], { n: 4, steps: 2, side: [1, 0, 0], flat: true });
    });
    s.drum(COAL, .052, .018, [0, .681, 0], O, 12, BRONZE);
  });
}

function giapGaCanh(s: Carve) {
  s.on('body').sweep(PLUME, [[0, 1.856, .847, .166, .172], [0, 1.67, .579, .403, .406],
  [0, 1.539, .157, .519, .511], [0, 1.597, -.216, .488, .482], [0, 1.77, -.468, .305, .311]],
    { n: 12, steps: 2, side: [1, 0, 0] });
  s.sweep(PLUME2, [[0, 1.699, -.246, .362, .346], [0, 1.98, -.386, .307, .294], [0, 2.211, -.478, .216, .214],
  [0, 2.449, -.557, .184, .167]], { n: 10, steps: 2, flute: .073, side: [1, 0, 0], skin: ['body', .05, .349, 'neck'] });
  s.both(k => {
    s.on('body');
    for (let j = 0; j < 7; j++) {
      const a = j * .368, x = Math.sin(a), z = Math.cos(a);
      longVu(s, [x * .341, 1.653, .179 + z * .304], [x * .196, -.536, .118 + z * .219], [z, 0, -x], .153, [x * .105, -.008, z * .088], PLUME, PLUME2);
      longVu(s, [x * .319, 1.801, .199 + z * .311], [x * .169, -.331, .168 + z * .18], [z, 0, -x], .134, [x * .118, .054, z * .073], PLUME2, PLUME);
    }
    s.on('neck');
    for (let i = 0; i < 8; i++) {
      const a = i * .428, x = Math.sin(a), z = -Math.cos(a), d = rnd(i, k);
      longVu(s, [x * .177, 2.376, -.499 + .151 * z], [.213 * x, -.447 + .121 * d, .106 + .196 * z], [z, 0, -x], .103, [x * .061, 0, z * .048], PLUME, PLUME2);
      longVu(s, [x * .151, 2.374, -.489 + .133 * z], [.172 * x, -.267 + .062 * d, .097 + .169 * z], [z, 0, -x], .081, [x * .049, .027, z * .039], PLUME2, i % 3 ? PLUME : 0x635452);
    }
    s.on('body').lump(PLUME2, [.207, 1.789, -.379], [.272, .328, .204], [.016, .319, .083], .054);
    s.slab([.292, 1.989, -.396], [-.111, -.381, -.116], [.354, .123, -1], .392, .061, 23 + k, GOLDEN);
    s.sweep(COAL, [[.456, 1.923, -.241, .068, .047], [.328, 1.892, -.509, .089, .042],
    [.119, 1.764, -.639, .068, .04], [0, 1.657, -.666, .074, .044]], { n: 6, side: [0, 1, 0] });
    for (const dy of [-.041, .041]) vein(s, [[.47, 1.916 + dy, -.27], [.353, 1.901 + dy, -.541], [.129, 1.777 + dy, -.68], [0, 1.666 + dy, -.709]], .016, GOLD);
    s.hoop(GILT, .072, .043, .018, [.333, 1.868, -.561], [Math.PI / 2, -.504, 0], 10);
    s.chain(BRONZE, [[.338, 1.835, -.547], [.308, 1.613, -.599], [.112, 1.571, -.653]], .027, 8, .009);
    s.slab([.318, 1.611, -.372], [.196, -.287, .079], [.916, .11, -.668], .381, .058, 31 + k, GOLDEN);
    s.lump(RED2, [.373, 1.552, -.511], [.075, .084, .056]);
    for (let i = 0; i < 3; i++) cloth(s, i === 1 ? RED2 : RED, [[.362, 1.55, -.512], [.413, 1.383, -.533],
    [.557 + i * .044, 1.238, -.517], [.566 + i * .077, 1.026 + .062 * i, -.518], [.741 + i * .072, .872 + .046 * i, -.417]],
      t => .053 * (1 - .849 * t * t));
    duoiTua(s, [.387, 1.5, -.523], .387);
    for (let i = 0; i < 4; i++) {
      const x = i * .086, z = -.561 + i * .02;
      longVu(s, [x, 1.599, z], [x * .267, -.811 + .113 * rnd(i, k), .196], [1, .051, 0], .094, [.048, -.034, -.094], RED2, i % 2 ? RED : 0x75201b);
      for (let j = 0; j < 3; j++) s.leaf(j % 2 ? RED2 : RED, [x, 1.452 - .152 * j, z - .044 + j * .013], [x * .146, -.239, .014 + j * .017],
        [.247, 0, -1], .153, .045, RED2, .49);
    }
  });
  s.on('body');
  nhatLuan(s, [0, 1.692, -.721], .209, 15);
  s.gem(F2, .054, .072, .031, [0, 1.697, -.787]);
  duoiTua(s, [0, 1.546, -.661], .497);
}

function canhGaCanh(s: Carve) {
  s.on('w1').sweep(PLUME, [[.369, 1.927, -.124, .178, .221], [.587, 1.744, -.026, .193, .301],
  [.681, 1.439, .117, .148, .239]], { n: 9, steps: 2 });
  s.slab([.391, 2.019, -.074], [.322, -.276, .098], [.702, .874, -.163], .497, .069, 41, GOLDEN);
  for (let i = 0; i < 8; i++) {
    const z = -.251 + i * .079, u = i / 7;
    longVu(s, [.441, 1.94, z], [.307, -.536 + .197 * u, .217 * u], [0, .252, 1], .131, [.146, .026, .034 * u], PLUME2, PLUME);
    longVu(s, [.411, 2.021, z], [.327, -.319 + .173 * u, .107 * u], [0, .132, 1], .108, [.116, .057, .113 * u], PLUME, PLUME2);
    longVu(s, [.396, 1.971, z], [.371, -.536 + .138 * u, .193 * u], [0, .29, 1], .119, [.142, .068, .081 * u], PLUME2, PLUME);
  }
  s.on('w2').sweep(PLUME, [[.659, 1.53, .208, .147], [.744, 1.369, -.049, .157], [.762, 1.252, -.286, .113]], { n: 9, steps: 2 });
  s.drum(BRONZE, .164, .202, [.741, 1.341, -.123], [1.094, 0, -.121], 10, GILT, .183);
  for (let i = 0; i < 3; i++) s.band(i % 2 ? COAL : GILT, .162 + .005 * i, .03, .012, [.744, 1.305 + .033 * i, -.19 + .067 * i], [1.096, 0, -.108], 10);
  banTay(s, [.759, 1.201, -.327], .158, PLUME);
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    s.sweep(u => u > .883 ? (i % 2 ? F2 : RED2) : i % 2 ? PLUME : PLUME2,
      [[.731, 1.538, -.116 + t * .463, .097, .038], [.821, 1.369, .012 + t * .514, .129, .04],
      [.866, 1.137 + .092 * t, .131 + t * .626, .081, .032], [.847, .843 + .273 * t, .235 + t * .704, .037, .021],
      [.795, .741 + .291 * t, .367 + t * .734, .002]], { n: 4, steps: 2, side: [0, .485, 1], flat: true });
  }
  s.limb(t => t > .451 ? LEG : PLUME, 'l1', 'l2', 'l3', [[.219, .26], [.178, .195], .109, .082, .079], { n: 9, steps: 2 });
  s.on('l1');
  for (let i = 0; i < 9; i++) {
    const a = i * TAU / 9, x = Math.sin(a), z = -Math.cos(a);
    longVu(s, [.314 + .144 * x, 1.243, .274 + .163 * z], [x * .063, -.513 + .094 * rnd(i, 6), .096 + .067 * z], [z, 0, -x], .106, [x * .047, .054, z * .041], PLUME2, PLUME);
  }
  s.on('l2').slab([.36, .738, .269], [0, -.426, -.261], [.157, .386, -1], .228, .051, 51, GOLDEN);
  for (let j = 0; j < 5; j++) s.band(j % 2 ? LEATHER : GOLD, .091 + .004 * j, .046, .013, [.362, .263 + j * .099, .119 + j * .059], [.531, 0, 0], 9);
  s.sweep(BONE, [[.36, .428, .243, .046], [.364, .465, .394, .027], [.359, .551, .513, .002]], { n: 6, steps: 2 });
  chanChim(s, .456, LEG);
}

function duoiGaCanh(s: Carve) {
  s.on('tail');
  const skin = ['tail', .151, .469, 'tail2'];
  for (let i = -6; i <= 6; i++) {
    const a = i * .176, h = 1 - Math.abs(i) * .094, x = Math.sin(a), d = rnd(i + 6, 11), z = 1.496 + .307 * d;
    s.sweep(t => t > .853 ? (i % 3 ? F2 : RED2) : i % 2 ? PLUME : PLUME2,
      [[.113 * x, 1.778, .602, .094, .04], [.336 * x, 1.953 + .284 * h, .888, .139, .056],
      [.517 * x, 1.933 + .743 * h, 1.187, .12, .051], [.731 * x, 1.941 + .826 * h + .174 * d, z - .207, .114, .041],
      [.862 * x, 1.886 + .613 * h + .168 * d, z, .087, .026], [.891 * x, 1.692 + .304 * h + .213 * d, z + .028, .041, .014],
      [.849 * x, 1.286 + .298 * h + .269 * d, z - .133, .001]],
      { n: 5, steps: 3, side: [Math.cos(a), -x, .016], flat: true, skin });
    if (i % 2 === 0) s.sweep(t => t > .615 ? F2 : 0x8f5942, [[.112 * x, 1.778, .602, .006], [.336 * x, 1.948 + .284 * h, .899, .011],
    [.516 * x, 1.95 + .749 * h, 1.213, .009], [.739 * x, 1.972 + .826 * h + .174 * d, z - .199, .008],
    [.868 * x, 1.886 + .613 * h + .168 * d, z + .025, .011], [.891 * x, 1.692 + .304 * h + .213 * d, z + .042, .006],
    [.849 * x, 1.286 + .298 * h + .269 * d, z - .133, .001]], { n: 4, steps: 2, open: true, skin });
  }
}

/** Gà Canh: gà trống than khổng lồ, cổ họng là kèn đồng, mào lửa bùng khi hít hơi gáy; mào là vùng ngắt. */
const gaCanh = species({ ...GA_CANH, net: true, han: true, lo: 0.25,
  hex: DAWN, idle: 1.35, reach: 1.6,
  bones: { body: ['', 0, 1.5, 0.18], neck: ['body', 0, 1.86, -0.32], head: ['neck', 0, 2.42, -0.56], jaw: ['head', 0, 2.36, -0.74], comb: ['head', 0, 2.62, -0.58], 'w1*': ['body', 0.48, 1.84, -0.06], 'w2*': ['w1*', 0.7, 1.42, 0.24], tail: ['body', 0, 1.84, 0.72], tail2: ['tail', 0, 2.4, 1.16], 'l1*': ['body', 0.27, 1.36, 0.2], 'l2*': ['l1*', 0.36, 0.8, 0.44], 'l3*': ['l2*', 0.36, 0.16, 0.06] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], gait: { stride: 1.95, duty: 0.56, lift: 0.26, bob: 0.035, sway: 0.06, lean: 0.06, toe: 0.5 },
  carve(s, g) {
    giapGaCanh(s);
    dauGaCanh(s, g);
    kenDong(s);
    s.both(() => canhGaCanh(s));
    duoiGaCanh(s);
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
