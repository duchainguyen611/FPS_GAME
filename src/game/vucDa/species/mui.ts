import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { BLACK, cloth, GILT, GOLD, hot, mix, rnd, span, species, turn, vein, type Carve, type P3, type Tone } from './khungB';
import { CU, DE_DA, NHIM, THAY, VUON } from './mui_guc';

/** Đàn Mùi. Băng có lõi lam, cạnh bạc. Lưới sáng riêng chỉ đặt ở vị trí ngắt chiêu. */
const GLOW = 0x4cc8ff, ICE = 0x245893, ICE2 = 0x5c9bcd, LINE = hot(0x55ceff, 1.46), EYE = hot(0x058eff, 2.01), RIME = 0xe0f3ff;
const SNOW = 0xd0dce9, PALE = 0xa7b6ca, FUR = 0x8494ac, FUR2 = 0x57657d, SLATE = 0x394254, DEEP = 0x1a2031;
const LEATHER = 0x4e342c, BRONZE = 0x885c36, ROBE = 0x284263, ROBE2 = 0x182332, RAG = 0xc4b8a4;
const STONE: Tone = { face: [0x353e50, 0x455064, 0x515d72], edge: [FUR, PALE, 0x657287], side: DEEP };
const O: P3 = [0, 0, 0], FACE: P3 = [-Math.PI / 2, 0, 0];
const A = new THREE.Vector3(), TAU = Math.PI * 2;

// Lăng trụ lệch. Trên mỗi mặt có một mép trắng hẹp, hai mặt kề nhau bắt sáng khác nhau.
function tinhThe(s: Carve, at: P3, axis: P3, r: number, seed: number) {
  const p = new THREE.Vector3(...at), d = new THREE.Vector3(...axis);
  const u = (Math.abs(d.x) < d.length() * .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).cross(d).normalize().multiplyScalar(r);
  const v = d.clone().cross(u).normalize().multiplyScalar(r * .84);
  const diem = (t: number, a: number, k: number): P3 => p.clone().addScaledVector(d, t).addScaledVector(u, k * Math.cos(a)).addScaledVector(v, k * Math.sin(a)).toArray();
  const tip = diem(1, 0, 0);
  for (let j = 0; j < 5; j++) {
    const a = TAU * j / 5 + seed, b = a + TAU / 5;
    const A = diem(0, a, .73), B = diem(0, b, .73), C = diem(.59 + .16 * rnd((j + 1) % 5, seed), b, 1), D = diem(.59 + .16 * rnd(j, seed), a, 1);
    const E: P3 = [mix(D[0], C[0], .102), mix(D[1], C[1], .102), mix(D[2], C[2], .102)];
    const col = [ICE, 0x183e75, ICE2, 0x356ea9, 0x203e67][j];
    s.tri(A, B, C, col, .76).tri(A, C, E, col, 1.35).tri(A, E, D, PALE);
    s.tri(E, C, tip, j % 2 ? ICE2 : 0x5085bb).tri(D, E, tip, RIME);
  }
}

function nhuBang(s: Carve, p: P3, l: number, r = .018) {
  s.sweep(t => t > .65 ? RIME : ICE2, [[...p, r], [p[0], p[1] - l * .36, p[2], r * .59], [p[0], p[1] - l, p[2], .001]], { n: 4, steps: 1, flat: true, open: true });
}

// Từng túm lông tách khỏi lớp lót, cong nhẹ và vuốt nhọn ở đầu.
function chumLong(s: Carve, p: P3, d: P3, w: number, col = FUR, tip = SNOW) {
  s.sweep(t => t < .46 ? col : tip, [[...p, w * .62, w * .43],
  [p[0] + d[0] * .47, p[1] + d[1] * .53 + w * .32, p[2] + d[2] * .46, w, w * .61],
  [p[0] + d[0], p[1] + d[1], p[2] + d[2], .001, .001]], { n: 4, steps: 1, open: true });
}

function matLam(s: Carve, p: P3, rot: P3, r: number, h = 1) {
  s.at(p, rot, () => {
    s.lump(DEEP, O, [1.3, .97, .542], O, .012, 1, false);
    s.lump(EYE, [0, 0, -.338], [.789, .729, .328], O, .021, 1, false);
    s.lump(BLACK, [0, 0, -.606], [.311, .465, .102], O, .018, 0);
    s.gem(RIME, .145, .17, .098, [.21, .205, -.686], O, 4);
  }, [r, r * h, r]);
}

function chuong(s: Carve, p: P3, r: number) {
  s.at(p, O, () => {
    s.hoop(BRONZE, .198, .131, .121, [0, .1, 0], FACE, 8);
    s.lathe([[0, -1.35], [1, -1.35], [1, -1.19], [.779, -1.134], [.648, -.527], [.493, -.223], [0, -.104]],
      10, [DEEP, GOLD, BRONZE, 0x916745, BRONZE, GOLD]);
    s.band(GOLD, .696, .091, .048, [0, -.819, 0], O, 10);
    s.lump(BRONZE, [0, -1.38, 0], [.216, .236, .205], O, .032, 0);
  }, r);
}

function bua(s: Carve, p: P3, l: number, rot: P3 = O) {
  s.at(p, rot, () => {
    s.hoop(BRONZE, .071, .043, .032, O, FACE, 7);
    s.box(0xb1976e, .292, .885, .054, [0, -.528, 0], O, GILT);
    s.gem(BRONZE, .095, .232, .027, [0, -.478, -.032]);
    s.gem(ROBE2, .049, .142, .019, [0, -.475, -.059]);
    for (const y of [-.196, -.79, -.871]) s.box(LEATHER, .164, .033, .012, [0, y, -.03]);
  }, l);
}

function gaiNhim(s: Carve) {
  for (let i = 0; i < 7; i++) {
    const z = -.193 + i * .109, r = [.146, .215, .251, .264, .244, .201, .12][i], m = i % 2 ? 8 : 7;
    s.on(i < 3 ? 'q1' : 'q2');
    for (let j = 0; j < m; j++) {
      const a = ((j + .5) / m - .5) * 3.153, c = Math.cos(a), v = Math.sin(a), k = rnd(i, j);
      const len = (.129 + .224 * c) * (.71 + .386 * k) * (.74 + .311 * Math.sin(i * .623));
      const p: P3 = [v * r * .881, .398 + c * r * .836, z];
      tinhThe(s, p, [v * (.126 + .064 * k), c * len + .032 - i * .015, .089 + i * .032 + .092 * k], .042 + .028 * k, i * m + j);
      if (j % 2 === 1) chumLong(s, p, [v * .154, .141 * c - .048, .182], .044, FUR, PALE);
    }
  }
}

function matNhim(s: Carve) {
  s.on('head').sweep(t => t > .78 ? FUR : PALE, [[0, .439, -.169, .126, .154], [0, .45, -.287, .168, .157],
  [0, .433, -.396, .141, .123], [0, .393, -.474, .084, .066], [0, .377, -.54, .042, .034]], { n: 12, steps: 2, side: [1, 0, 0] });
  s.lump(DEEP, [0, .381, -.542], [.039, .028, .029], O, .038, 1, false);
  s.both(k => {
    matLam(s, [.094, .455, -.442], [.106, -.721, .372], .037, .661);
    chumLong(s, [.042, .465, -.462], [.128, .075, .089], .031, PALE, RIME);
    s.lump(FUR, [.139, .548, -.287], [.06, .08, .037], [.092, -.507, -.436], .023);
    s.lump(DEEP, [.15, .556, -.308], [.036, .049, .018], [.092, -.507, -.436], .025);
    for (let i = 0; i < 5; i++) {
      const y = .404 + i * .025;
      chumLong(s, [.111, y, -.377], [.101, .024 * i - .064, .155 + .072 * rnd(i, k)], .036, i % 2 ? FUR : PALE, SNOW);
      chumLong(s, [.019 * i, .514 - i * .001, -.404], [i * .013, .151 - .012 * i, .16], .032, PALE, RIME);
    }
    for (let j = 0; j < 3; j++) vein(s, [[.044, .377, -.495], [.106, .381 - j * .009, -.511], [.193, .4 - .026 * j, -.504 + .018 * j]], .0026, FUR2);
  });
}

function chanNhim(s: Carve, sau: boolean) {
  const q = sau ? 'h' : 'f', x = sau ? .17 : .16, z = sau ? .26 : -.193;
  s.limb(t => t > .651 ? FUR2 : FUR, q + '1', q + '2', q + '3', [.091, .074, .063, .046, .034], { n: 7, steps: 2 });
  s.on(q + '3').lump(SLATE, [x, .045, z], [.057, .049, .07], O, .041, 1);
  for (let j = -1; j <= 1; j++) {
    const u = x + j * .029;
    s.sweep(t => t > .48 ? DEEP : FUR2, [[u, .052, z - .018, .02], [u, .037, z - .069, .018], [u + .011 * j, .012, z - .11, .003]], { n: 5, steps: 1 });
  }
}

/** Nhím Tuyết: lưng gai băng, cuộn tròn rồi đứng duỗi phô bụng sáng; bụng là vùng ngắt. */
const nhim = species({ ...NHIM, net: true, han: true, lo: 0.45,
  hex: GLOW, idle: 1.15, reach: 0.7,
  bones: { body: ['', 0, 0.38, 0.1], head: ['body', 0, 0.42, -0.24], q1: ['body', 0, 0.42, -0.04], q2: ['body', 0, 0.42, 0.24], 'f1*': ['body', 0.1, 0.42, -0.12], 'f2*': ['f1*', 0.21, 0.26, -0.04], 'f3*': ['f2*', 0.16, 0.055, -0.18], 'h1*': ['body', 0.11, 0.42, 0.24], 'h2*': ['h1*', 0.23, 0.26, 0.14], 'h3*': ['h2*', 0.17, 0.055, 0.28] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1, duty: 0.42, lift: 0.08, bob: 0.05, sway: 0.05, lean: 0.03, toe: 0.5 },
  carve(s, g) {
    s.on('body').sweep(FUR2, [[0, .371, .506, .09, .119], [0, .404, .342, .222, .193],
    [0, .42, .119, .272, .244], [0, .416, -.082, .244, .205], [0, .419, -.224, .138, .14]], { n: 12, steps: 2, side: [1, 0, 0] });
    g.on('body').sweep(t => t < .21 || t > .82 ? 0x639bd1 : 0xf1ffff, [[0, .275, .226, .059, .028], [0, .214, .147, .124, .049],
    [0, .205, .062, .141, .052], [0, .213, -.026, .12, .046], [0, .231, -.084, .068, .034]], { n: 9, steps: 2, side: [1, 0, 0] });
    s.both(() => {
      for (let i = 0; i < 9; i++) {
        const z = -.214 + i * .072, x = .218 - .079 * Math.abs(i - 4) / 4;
        chumLong(s, [x, .365, z], [.098, -.197 + .059 * rnd(i, 7), .1 + .068 * rnd(i, 4)], .06, FUR, PALE);
        chumLong(s, [x, .41, z], [.122, -.058, .198], .056, FUR2, SNOW);
      }
      for (let j = 0; j < 5; j++) chumLong(s, [.139, .285, .164 - .063 * j], [-.057, -.097, -.057], .038, FUR, PALE);
      chanNhim(s, false);
      chanNhim(s, true);
    });
    gaiNhim(s);
    matNhim(s);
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

function dauCu(s: Carve, g: Carve) {
  s.on('head').lump(PALE, [0, .839, -.078], [.185, .178, .163], O, .032, 1, false);
  s.sweep(t => t > .56 ? BLACK : SLATE, [[0, .854, -.223, .035, .028], [0, .805, -.269, .031, .031],
  [0, .771, -.282, .018, .021], [0, .738, -.268, .002]], { n: 7, side: [1, 0, 0], flat: true });
  s.both(() => {
    s.lump(SNOW, [.071, .831, -.176], [.103, .124, .076], [0, -.316, -.154], .027);
    for (let i = 0; i < 8; i++) {
      const a = (i - 3) * .426, x = Math.sin(a), y = Math.cos(a);
      chumLong(s, [.089 + .055 * x, .834 + .056 * y, -.202], [.069 * x, .083 * y - .013, .055], .038, i % 2 ? PALE : FUR, SNOW);
    }
    matLam(s, [.073, .855, -.233], [.062, -.267, .33], .05, .622);
    s.leaf(DEEP, [.016, .85, -.266], [.166, .069, .082], [0, .282, -1], .052, .024, BLACK, .12);
    s.leaf(SNOW, [.011, .893, -.251], [.195, .09, .084], [0, .31, -1], .081, .03, PALE, .05);
    g.on('head').sweep(t => t < .235 ? 0x5886ab : 0xe8faff, [[.02, .876, -.262, .013], [.091, .912, -.244, .016],
    [.154, .951, -.212, .013], [.205, .981, -.185, .002]], { n: 5, steps: 1 });
    for (let i = 0; i < 4; i++) {
      chumLong(s, [.014 + .029 * i, .948, -.158], [.035 + .013 * i, .076 - .011 * i, .096], .032, PALE, SNOW);
      s.leaf(FUR2, [.032 + i * .026, .948 - i * .007, -.203], [.013, .022, .026], [0, 1, -1], .017, .009, DEEP);
    }
  });
}

// Từng lông cánh có gốc dày, sống giữa và chóp băng lam nhạt.
function longCanh(s: Carve, p: P3, d: P3, w: number, i: number) {
  const [x, y, z] = p, [a, b, c] = d;
  const side: P3 = [-b, a, 0];
  s.sweep(t => t < .35 ? FUR2 : t < .535 ? PALE : t < .73 ? (i % 3 ? FUR : SLATE) : t < .92 ? 0x76a6d3 : RIME,
    [[x, y, z, w * .371, .022], [x + a * .398, y + b * .411, z + c * .48, w, .023],
    [x + a * .722, y + b * .707, z + c * .704, w * .935, .013], [x + a * .93, y + b * .925, z + c * .944, w * .36, .007],
    [x + a, y + b, z + c, .002, .002]], { n: 4, steps: 2, side, flat: true, open: true });
  vein(s, [[x, y, z - .017], [x + a * .46, y + b * .47, z + c * .505 - .026], [x + a * .73, y + b * .72, z + c * .716 - .014], [x + a, y + b, z + c]], .005, SNOW);
}

function canhCu(s: Carve) {
  s.on('w1').sweep(PALE, [[.104, .638, .02, .094, .081], [.286, .741, .009, .092, .063], [.436, .771, 0, .081, .055],
  [.592, .808, -.012, .053, .032], [.77, .84, .014, .009, .005]], { n: 8, steps: 2, side: [0, 1, 0], skin: ['w1', .423, .577, 'w2'] });
  for (let i = 0; i < 12; i++) {
    const t = i / 11, x = .168 + .049 * i, y = .667 + .162 * t + .022 * Math.sin(t * 3.14);
    const a = -1.52 + .541 * t + 1.49 * t * t, l = .301 + .074 * t + .045 * Math.sin(t * 4.24);
    s.on(i < 6 ? 'w1' : 'w2');
    longCanh(s, [x, y, .01], [l * Math.cos(a), l * Math.sin(a), .19 - .152 * t], .065 - .009 * t, i);
    s.leaf(i % 3 ? PALE : FUR, [x - .017, y + .021, -.029], [.037 + .115 * t, -.184 + .111 * t, .047], [0, .07, -1], .098, .031, SNOW, .357);
    chumLong(s, [x - .042, y + .018, -.057], [.119, .034 - .104 * t, -.012], .036, i % 4 ? SNOW : PALE, RIME);
  }
  for (let j = 0; j < 5; j++) {
    const x = .174 + j * .063, y = .69 + j * .024;
    s.on('w1').leaf(FUR, [x, y, -.068], [.066, -.086, .007], [0, 0, -1], .023, .01, FUR2, .21);
    s.leaf(SNOW, [x, y + .028, -.016], [.064, .109 - j * .014, .025], [0, .1, -1], .064, .022, RIME, .052);
  }
}

function vuotCu(s: Carve) {
  s.on('c').sweep(PALE, [[.081, .381, -.038, .079], [.099, .303, -.081, .067], [.107, .217, -.135, .041]], { n: 7, steps: 2 });
  for (let j = -1; j <= 1; j++) {
    const x = .107 + j * .024;
    chumLong(s, [x, .321, -.121], [j * .029, -.118, -.059], .025, PALE, SNOW);
    s.sweep(t => t < .466 ? FUR2 : DEEP, [[x, .223, -.127, .024], [x + j * .018, .188, -.191, .02],
    [x + j * .031, .139, -.216, .014], [x + j * .03, .11, -.193, .001]], { n: 5, steps: 2 });
  }
  s.sweep(DEEP, [[.086, .219, -.111, .021], [.059, .16, -.098, .014], [.058, .134, -.124, .003]], { n: 5, steps: 2 });
}

/** Cú Bấc: cú tuyết sải cánh viền băng, đầu xoay một vòng khi lấy đà; đôi mày sáng là vùng ngắt. */
const cu = species({ ...CU, net: true, han: true, lo: 0.25,
  hex: GLOW, idle: 1.3, reach: 0.9, fly: true, fall: 1,
  bones: { body: ['', 0, 0.52, 0], head: ['body', 0, 0.76, -0.05], 'w1*': ['body', 0.15, 0.66, 0.02], 'w2*': ['w1*', 0.45, 0.78, 0.0], tail: ['body', 0, 0.32, 0.14], 'c*': ['body', 0.09, 0.32, -0.06] },
  carve(s, g) {
    s.on('body').sweep(FUR, [[0, .224, .129, .066, .061], [0, .392, .04, .149, .159],
    [0, .557, -.039, .187, .178], [0, .698, -.053, .153, .14], [0, .784, -.052, .108, .082]], { n: 10, steps: 2, side: [1, 0, 0] });
    s.both(() => {
      for (let i = 0; i < 5; i++) {
        const a = i * .391;
        for (let j = 0; j < 3; j++) {
          const x = Math.sin(a), z = -Math.cos(a), y = .651 - j * .091;
          chumLong(s, [.137 * x, y, .148 * z - .049 + j * .019], [.063 * x, -.169, .04 + .056 * z], .057, PALE, j % 2 ? FUR : SNOW);
          if (i > 0) s.leaf(SLATE, [.158 * x, y - .049, .17 * z - .049 + j * .02], [.022 * x, -.042, .007], [x, 0, z], .031, .011, FUR2);
        }
      }
      canhCu(s);
      vuotCu(s);
    });
    s.on('tail');
    for (let i = -3; i <= 3; i++) longCanh(s, [.025 * i, .353, .108], [.062 * i, -.317 + .009 * i * i, .327 - .009 * i * i], .061, i);
    dauCu(s, g);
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

function dauVuon(s: Carve) {
  s.on('head').lump(FUR2, [0, 1.688, -.469], [.277, .274, .247], O, .064, 1, false);
  s.lump(SLATE, [0, 1.654, -.607], [.209, .209, .138], O, .053, 1, false);
  // Hốc miệng sâu nằm sau môi và hai hàm nanh.
  s.lump(DEEP, [0, 1.504, -.685], [.152, .152, .111], O, .043, 1, false);
  s.lump(0x260f1b, [0, 1.504, -.741], [.123, .124, .067], O, .02, 1, false);
  s.lump(0x773743, [0, 1.432, -.781], [.073, .033, .022], O, .048, 1);
  s.lump(DEEP, [0, 1.669, -.74], [.114, .064, .064], O, .031, 1, false);
  s.both(k => {
    s.lump(BLACK, [.045, 1.661, -.799], [.032, .019, .011], [0, -.235, -.295], .017, 0);
    matLam(s, [.106, 1.727, -.718], [.111, -.392, .355], .051, .516);
    chumLong(s, [.025, 1.728, -.748], [.201, .079, .082], .046, FUR2, PALE);
    chumLong(s, [.012, 1.77, -.721], [.084, .117, .053], .037, FUR, SNOW);
    s.lump(FUR2, [.226, 1.696, -.493], [.059, .081, .058]);
    s.lump(DEEP, [.248, 1.698, -.526], [.035, .044, .023]);
    s.sweep(SLATE, [[.009, 1.612, -.771, .027], [.096, 1.591, -.766, .031], [.138, 1.49, -.747, .022],
    [.106, 1.405, -.73, .028], [.006, 1.378, -.737, .035]], { n: 6, steps: 2 });
    s.sweep(0xefdbaf, [[.085, 1.592, -.786, .025], [.083, 1.538, -.806, .018], [.073, 1.483, -.818, .001]], { n: 6, steps: 1 });
    s.leaf(0xe2c593, [.083, 1.415, -.773], [-.006, .073, -.04], [0, 0, -1], .041, .026);
    for (let i = 0; i < 2; i++) s.rod(0xdfc496, .014, .045, [.016 + .029 * i, 1.585, -.79], O, 5);
    for (let i = 0; i < 6; i++) {
      const x = .113 + i * .016, y = 1.471 + i * .044;
      chumLong(s, [x, y, -.629], [.093 + .052 * rnd(i, k), -.232 + .027 * i + .03 * rnd(i, 7), .074], .071, FUR2, PALE);
      chumLong(s, [x * .9, y + .042, -.65], [.118, -.144 + .013 * i, -.066], .053, FUR, i % 2 ? SNOW : PALE);
      chumLong(s, [i * .034, 1.819, -.607], [.054, .202 - .013 * i, .122 + .076 * rnd(i, k)], .066, FUR, SNOW);
    }
    for (let i = 0; i < 3; i++) chumLong(s, [.036 * i, 1.393, -.697], [.024 * i, -.109 - .053 * rnd(i, k), .025], .036, SLATE, FUR);
  });
}

function thanVuon(s: Carve) {
  s.on('chest').sweep(SLATE, [[0, .853, .497, .235, .218], [0, 1.073, .205, .303, .297],
  [0, 1.319, -.007, .446, .354], [0, 1.475, -.187, .484, .348], [0, 1.578, -.324, .29, .242]],
    { n: 12, steps: 2, side: [1, 0, 0], skin: ['body', .113, .542, 'chest'] });
  s.both(k => {
    s.lump(SLATE, [.189, 1.36, -.296], [.244, .188, .158], [.163, -.084, .09], .037, 1, false);
    s.lump(FUR2, [.409, 1.491, -.113], [.266, .239, .297], O, .064, 1, false);
    for (let i = 0; i < 8; i++) {
      const a = i * .423, x = Math.sin(a), z = -Math.cos(a);
      chumLong(s, [.304 + .161 * x, 1.64, -.105 + .216 * z], [.141 + .122 * x, -.341 + .087 * rnd(i, k), .193 * z], .111, FUR2, PALE);
      chumLong(s, [.264 + .132 * x, 1.696, -.148 + .198 * z], [.219 + .106 * x, -.156 + .1 * rnd(i, k), .163 * z], .093, FUR, SNOW);
      chumLong(s, [.146 + .104 * x, 1.695, -.162 + .212 * z], [.273 + .088 * x, .045 - .12 * rnd(i, k), .172 * z], .081, FUR, PALE);
    }
    s.chain(BRONZE, [[.324, 1.594, -.396], [.281, 1.347, -.467], [.174, 1.222, -.449], [0, 1.131, -.341]], .026, 10, .008);
    s.limb(FUR2, 'h1', 'h2', 'h3', [[.19, .212], [.21, .216], .136, .118, .097], { n: 8, steps: 2 });
    s.on('h1');
    for (let j = 0; j < 6; j++) {
      const x = .145 + .051 * j;
      chumLong(s, [x, .898, .137], [.067, -.313 + .066 * rnd(j, k), -.128], .068, FUR2, PALE);
    }
    s.on('h3').sweep(SLATE, [[.28, .133, .499, .089, .092], [.284, .083, .322, .126, .081], [.286, .064, .171, .106, .058]], { n: 8, side: [1, 0, 0] });
    for (let i = 0; i < 4; i++) s.lump(DEEP, [.194 + i * .059, .051, .116], [.037, .045, .077], O, .056, 1);
  });
  bua(s, [.275, 1.336, -.477], .242, [.16, -.241, .104]);
  s.on('body').band(LEATHER, .324, .102, .021, [0, 1.017, .194], [-.478, 0, 0], 12, [1, 1, 1.156]);
  for (let j = -3; j <= 3; j++) {
    const x = .071 * j;
    cloth(s, j % 2 ? ROBE2 : LEATHER, [[x, 1.011, -.108], [x * 1.261, .791, -.086],
    [x * 1.195, .532 + .112 * rnd(j, 3), -.146], [x * 1.114, .347 + .191 * rnd(j, 8), -.081]], t => .068 * (1 - .936 * t ** 3));
  }
  chuong(s, [-.244, .913, -.095], .069);
}

function tayVuon(s: Carve, g: Carve) {
  s.limb(t => t < .421 ? SLATE : FUR2, 'f1', 'f2', 'f3', [.206, .206, .157, .174, .123], { n: 10, steps: 2 });
  s.on('f1').lump(SLATE, [.526, 1.204, -.121], [.222, .259, .208], [-.219, 0, .293], .072, 1, false);
  s.band(LEATHER, .208, .048, .013, [.536, 1.153, -.095], [.193, 0, .311], 10);
  s.on('f2').at([.576, .647, -.166], [.457, 0, -.14], () => {
    s.lathe([[.139, -.283], [.188, -.216], [.215, .063], [.184, .224], [.154, .274]], 10, [FUR, ICE, 0x42729b, FUR2]);
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10, x = Math.sin(a), z = -Math.cos(a), l = .245 + .119 * rnd(i, 2);
      tinhThe(s, [.151 * x, -.057, .151 * z], [.109 * x, l, .109 * z], .088, i);
      tinhThe(s, [.14 * x, -.24, .14 * z], [.115 * x, l * .779, .115 * z], .065, i + 11);
      chumLong(s, [.138 * x, -.216, .138 * z], [x * .064, -.18 - .07 * rnd(i, 3), z * .064], .063, FUR, PALE);
      if (i % 2) nhuBang(s, [.172 * x, -.224, .172 * z], .13 + .094 * rnd(i, 7));
    }
    s.band(BRONZE, .219, .037, .014, [0, .027, 0], [.031, 0, .369], 12);
    s.band(SLATE, .226, .038, .011, [0, .014, 0], [-.041, 0, -.362], 12);
  });
  s.on('f3').lump(FUR2, [.529, .224, -.352], [.188, .168, .157], O, .042);
  s.lump(SLATE, [.363, .135, -.383], [.066, .103, .079], [.173, 0, -.32], .048);
  for (let i = 0; i < 4; i++) {
    const x = .527 + (i - 1.5) * .092;
    s.sweep(t => t > .482 ? SLATE : FUR2, [[x, .266, -.387, .049], [x, .178, -.494, .062],
    [x, .071, -.506, .052], [x, .049, -.416, .047]], { n: 7, steps: 2, side: [1, 0, 0] });
    s.lump(DEEP, [x, .082, -.548], [.034, .044, .014], [.264, 0, 0], .043, 0);
    chumLong(s, [x, .314, -.366], [.013, .004, -.154], .04, FUR, PALE);
  }
  g.on('f3');
  for (let j = -1; j <= 1; j++) {
    const x = .527 + j * .092;
    g.sweep(t => t < .081 ? 0x689eda : 0xffffff, [[x, .042, -.451, .009], [x, .046, -.482, .016], [x, .089, -.54, .017], [x, .167, -.543, .018],
    [x, .235, -.503, .021], [x + j * .012, .291, -.438, .006]], { n: 5, steps: 2 });
  }
}

/** Vượn Băng: khỉ đột lông tuyết đi bằng nắm tay, hai cẳng tay mọc băng; kẽ nắm đấm sáng là vùng ngắt. */
const vuon = species({ ...VUON, net: true, han: true, lo: 0.8,
  hex: GLOW, idle: 1.35, reach: 1.3,
  bones: { body: ['', 0, 1.0, 0.28], chest: ['body', 0, 1.3, -0.02], head: ['chest', 0, 1.62, -0.4], 'f1*': ['chest', 0.4, 1.46, -0.16], 'f2*': ['f1*', 0.62, 0.92, -0.02], 'f3*': ['f2*', 0.53, 0.32, -0.32], 'h1*': ['body', 0.2, 0.92, 0.32], 'h2*': ['h1*', 0.32, 0.54, 0.1], 'h3*': ['h2*', 0.28, 0.14, 0.42] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 1.7, duty: 0.48, lift: 0.16, bob: 0.04, sway: 0.05, lean: 0.02, toe: 0.35 },
  carve(s, g) {
    thanVuon(s);
    dauVuon(s);
    s.both(() => tayVuon(s, g));
  },
  pose(n, b, F) {
    const w = b.W, x = b.X, up = span(w, 0, 0.5); n.body.position.y += 0.06 * up - 0.1 * x; n.body.position.z += 0.06 * up - 0.12 * x - 0.1 * b.H; turn(n.body, 0.42 * up - 0.12 * x + 0.12 * b.B - 0.12 * b.H, 0.25 * b.B - 0.3 * b.H, b.shake * 0.015);
    n.chest.rotation.set(0.025 * b.br + 0.18 * up - 0.18 * x, Math.sin(b.ph) * 0.09 * b.move, 0); n.head.rotation.set(-(n.body.rotation.x + n.chest.rotation.x) * 0.8 + 0.1 * Math.sin(b.t * 1.2) * (1 - w) + 0.25 * x, Math.sin(b.t * 0.8 + b.seed * 8) * 0.28 * (1 - b.move) * (1 - w), 0);
    // Chụm hai nắm đấm trước ngực rồi giáng chữ V xuống đất
    for (let i = 0; i < 2; i++) { const k = i ? -1 : 1, c = F[i]; c.x += k * (-0.29 * up + 0.05 * x); c.y += 1.05 * up + 0.03 * b.shake * up; c.z += -0.38 * up - 0.42 * x; c.pitch += 1.05 * up; }
    F[0].y += 0.85 * b.B + 0.42 * b.H; F[0].z += 0.2 * b.B - 0.7 * b.H; F[0].x -= 0.3 * b.H; F[0].pitch += 0.5 * b.B + 0.9 * b.H;
  },
});

const DA = 0x925e49;
function dauThay(s: Carve) {
  s.on('head').sweep(DA, [[0, 1.756, -.156, .07, .08], [0, 1.854, -.123, .117, .116], [0, 1.962, -.084, .132, .133],
  [0, 2.041, -.06, .114, .109], [0, 2.088, -.038, .066, .056]], { n: 12, side: [1, 0, 0] });
  s.lump(FUR, [0, 1.989, .007], [.142, .147, .123], O, .042, 1, false);
  s.sweep(0xae7560, [[0, 1.965, -.198, .017], [0, 1.885, -.249, .026], [0, 1.873, -.232, .021]], { n: 7, side: [1, 0, 0] });
  s.lump(LEATHER, [0, 1.829, -.228], [.046, .011, .017]);
  s.both(k => {
    s.lump(DA, [.135, 1.911, -.06], [.031, .051, .029], O, .009, 1);
    s.hoop(GOLD, .021, .015, .007, [.144, 1.867, -.081], FACE, 9);
    s.gem(LEATHER, .051, .021, .016, [.053, 1.93, -.214], [.082, -.314, .114]);
    s.gem(LINE, .024, .006, .008, [.052, 1.926, -.229], [0, -.389, .112]);
    s.leaf(SNOW, [.012, 1.937, -.235], [.104, .034, .048], [.17, .24, -1], .029, .022, PALE, .074);
    s.leaf(0xaa6f57, [.093, 1.911, -.203], [-.049, -.058, -.023], [.431, .133, -1], .039, .017);
    s.sweep(SNOW, [[.007, 1.859, -.231, .012], [.048, 1.847, -.246, .018], [.109, 1.77, -.244, .015], [.132, 1.727, -.291, .002]], { n: 5, steps: 2 });
    for (let i = 0; i < 4; i++) {
      const x = .018 + .026 * i;
      s.sweep(i % 2 ? PALE : SNOW, [[x, 1.811 + .027 * i, -.21 + .014 * i, .032], [x, 1.748, -.226, .039],
      [x * .819, 1.672, -.278, .024], [x * .547, 1.532 + .115 * rnd(i, k), -.315 + .039 * rnd(i, k), .001]], { n: 5, steps: 2 });
      s.sweep(i % 2 ? FUR : PALE, [[.069, 2.073, -.08 + i * .024, .028], [.13, 2.003, -.051 + i * .023, .031],
      [.122, 1.911, .071 + i * .022, .032], [.167, 1.747 + .081 * rnd(i, k), .239 + i * .045, .002]], { n: 5, steps: 2 });
    }
  });
  s.on('hair').lump(PALE, [0, 2.088, .108], [.089, .084, .082], O, .032, 1);
  s.drum(BRONZE, .067, .045, [0, 2.062, .161], [1.179, 0, 0], 8, GOLD);
  for (let i = -3; i <= 3; i++) {
    const x = i * .028, d = rnd(i, 9);
    s.sweep(i % 3 ? PALE : FUR2, [[x * .39, 2.063, .149, .023], [x * .713, 2.024, .234, .034], [x, 1.874 + .093 * d, .341, .031],
    [x * 1.572, 1.841 - .096 * d, .514, .022], [x * 1.818, 1.638 + .19 * d, .68 + .166 * d, .002]], { n: 5, steps: 2 });
  }
  cloth(s, ROBE2, [[0, 2.076, .149], [.106, 2.032, .242], [.177, 1.961, .413], [.324, 2.009, .553], [.417, 1.931, .743]], t => .031 * (1 - t * .62), [0, 1, 0]);
}

function aoThay(s: Carve) {
  s.on('chest').sweep(ROBE, [[0, .981, .021, .227, .182], [0, 1.302, .012, .19, .148], [0, 1.575, .008, .252, .181],
  [0, 1.688, 0, .25, .141], [0, 1.81, -.041, .093, .087]], { n: 12, steps: 2, skin: ['body', .038, .382, 'chest'] });
  s.both(k => {
    const tz = k > 0 ? -.192 : -.171;
    s.sweep(ROBE2, [[.132, 1.76, -.092, .058, .029], [.116, 1.634, -.168, .064, .027],
    [-.063, 1.456, tz, .062, .025], [-.13, 1.192, -.142, .059, .024]], { n: 6, side: [1, 0, 0] });
    vein(s, [[.111, 1.754, -.132], [.078, 1.632, -.197], [-.113, 1.436, tz - .018], [-.16, 1.198, -.151]], .012, GOLD);
    s.chain(BRONZE, [[.19, 1.689, -.119], [.122, 1.536, -.212], [0, 1.447, -.231]], .015, 9, .005);
    for (let i = 0; i < 11; i++) {
      const a = i * .309, x = Math.sin(a), z = -Math.cos(a);
      chumLong(s, [.161 + .093 * x, 1.716, .142 * z], [.131 + .116 * x, -.323 + .121 * rnd(i, k), .161 * z], .072, FUR, PALE);
      chumLong(s, [.115 + .081 * x, 1.759, .109 * z], [.175 + .156 * x, -.142 - .052 * rnd(i, k), .152 * z], .065, PALE, SNOW);
    }
    s.on('body');
    for (let i = 0; i < 7; i++) {
      const a = .199 + i * .46, x = Math.sin(a), z = -Math.cos(a), d = rnd(i, k);
      const points: P3[] = [[x * .204, 1.136, z * .17], [x * .261, .851, z * .211], [x * .324, .571, z * .244 + .016],
      [x * .38, .317 + d * .036, z * .298 + .055], [x * .417, .146 + d * .146, z * .329 + .073]];
      const side: P3 = [-z, 0, x];
      cloth(s, t => t > .923 ? RAG : i % 2 ? ROBE : ROBE2, points, t => .083 + .041 * t - .051 * t ** 7, side);
      if (i < 4) {
        cloth(s, i % 2 ? RAG : BRONZE, points.map(([px, y, pz]): P3 => [px + x * .026, y, pz + z * .026]), t => .019 + .008 * t, side);
        s.leaf(GOLD, [x * .396, .412, z * .311 + .044], [-.051 * z, -.114, .051 * x], [x, .155, z], .037, .012, RAG);
      }
    }
    cloth(s, RAG, [[.092, 1.145, -.206], [.132, .867, -.217], [.164, .651, -.235], [.219, .398 + .105 * k, -.253]], t => .046 * (1 - .74 * t ** 3));
  });
  s.gem(GILT, .038, .056, .017, [0, 1.462, -.236]);
  s.on('body').drum(LEATHER, .227, .122, [0, 1.13, .009], O, 12, BRONZE);
  for (const y of [1.091, 1.171]) s.band(GOLD, .228, .014, .009, [0, y, .009]);
  s.hoop(BRONZE, .042, .031, .018, [0, 1.128, -.218], FACE, 10);
  chuong(s, [-.197, 1.092, -.128], .054);
  bua(s, [.157, 1.108, -.183], .209, [.092, -.319, .144]);
  bua(s, [-.037, 1.099, -.242], .333, [.085, 0, -.042]);
  s.on('cape');
  for (let i = -6; i <= 6; i++) {
    const x = i * .041, d = rnd(i, 7), f = rnd(i, 4);
    cloth(s, i % 3 ? i % 2 ? PALE : RAG : ROBE, [[x, 1.719, .132], [x * 1.319, 1.466, .244 + .123 * d], [x * 1.636, 1.129, .414 + .102 * f],
    [x * 1.923, .882 + .134 * d, .439 + .161 * d], [x * 2.092, .641 + .158 * f, .692 + .057 * d], [x * 2.466, .293 + .371 * d, .75 + .211 * f]],
      t => .071 + .017 * t - .079 * t ** 4, [1, 0, -x], ['cape', .321, .513, 'cape2']);
  }
}

function tayChanThay(s: Carve) {
  s.both(() => {
    s.limb(ROBE2, 'l1', 'l2', 'l3', [.117, .102, .089, .069, .064], { n: 7 });
    s.on('l3').sweep(LEATHER, [[.17, .119, .132, .068, .078], [.17, .072, -.023, .079, .074], [.172, .052, -.171, .084, .051]], { n: 8, side: [1, 0, 0] });
    s.band(BRONZE, .077, .03, .008, [.171, .055, -.096], [-1.421, 0, 0], 8, [1, 1, .716]);
    s.box(DEEP, .154, .031, .29, [.17, .016, -.031]);
    s.limb(ROBE, 'a1', 'a2', 'a3', [.112, .112, .087, .101, .068], { n: 8, flute: .072 });
    s.on('a2').sweep(t => t > .716 ? BRONZE : ROBE2, [[.462, 1.386, .055, .098, .096], [.411, 1.299, -.065, .123, .152],
    [.368, 1.219, -.148, .123, .163]], { n: 9, steps: 2, side: [1, 0, 0], flute: .069 });
    s.band(GOLD, .117, .028, .009, [.381, 1.251, -.117], [.827, 0, -.419], 10, [1, 1, 1.278]);
    s.on('a3').lump(DA, [.332, 1.197, -.219], [.068, .065, .06], O, .033);
    for (let i = 0; i < 4; i++) s.sweep(DA, [[.348, 1.155 + .024 * i, -.233, .016], [.318, 1.155 + .024 * i, -.27, .014],
    [.285, 1.159 + .024 * i, -.273, .009]], { n: 5, steps: 1 });
    s.lump(DA, [.286, 1.235, -.219], [.029, .024, .056], [.141, -.188, 0], .018, 0);
  });
}

function tuVa(s: Carve, g: Carve) {
  s.on('horn').sweep(t => t < .123 ? GOLD : t < .586 ? 0x457297 : ICE2, [[0, 1.83, -.23, .021], [0, 1.751, -.399, .041],
  [0, 1.717, -.616, .077], [0, 1.771, -.837, .107], [0, 1.866, -1.018, .154]], { n: 12, steps: 3, flat: true, flute: .087, open: true });
  s.band(GOLD, .048, .05, .011, [0, 1.742, -.456], [-1.368, 0, 0]);
  s.band(BRONZE, .077, .043, .012, [0, 1.716, -.639], [-1.587, 0, 0]);
  s.band(RIME, .111, .027, .008, [0, 1.78, -.876], [-1, 0, 0]);
  s.both(() => {
    vein(s, [[.029, 1.765, -.371], [.079, 1.715, -.636], [.103, 1.743, -.791], [.152, 1.894, -1.038]], .011, SNOW);
    s.hoop(RIME, .044, .014, .01, [.099, 1.758, -.795], [0, 0, Math.PI / 2], 10);
    nhuBang(s, [.057, 1.663, -.793], .103);
    nhuBang(s, [.103, 1.728, -.916], .142);
  });
  const at: P3 = [0, 1.87, -1.023], rot: P3 = [-.95, 0, 0];
  s.at(at, rot, () => {
    s.lathe([[.119, -.075], [.166, -.036], [.199, .043], [.148, .047], [.094, -.043], [0, -.117]], 14, [ICE, ICE2, RIME, ICE, DEEP]);
    for (let i = 0; i < 10; i++) s.at(O, [0, i * TAU / 10, 0], () => s.gem(RIME, .018, .064, .017, [0, -.014, .162], [.421, 0, 0]));
  });
  g.on('horn').lathe([[.173, -.011], [.212, .042], [.195, .073], [.152, .065], [.132, .023]], 16,
    [0x5893c1, 0xe6faff, 0xffffff, 0x4687b2], at, rot);
  s.chain(GOLD, [[.139, 1.821, -.989], [.17, 1.639, -.951], [.186, 1.57, -.921]], .019, 6, .006);
  s.hoop(GOLD, .036, .016, .01, [.186, 1.559, -.924], FACE, 10);
  for (let i = -1; i <= 1; i++) chumLong(s, [.186, 1.521, -.921], [.052 * i, -.211 + .046 * i, .058], .031, FUR, SNOW);
}

/** Thầy Kèn Sương: thầy cúng khoác lông rách, thổi tù và sừng băng; miệng kèn là vùng ngắt. */
const thay = species({ ...THAY, net: true, han: true, lo: 1,
  hex: GLOW, idle: 1.25, reach: 1.2,
  bones: { body: ['', 0, 1.02, 0.02], chest: ['body', 0, 1.3, 0.02], head: ['chest', 0, 1.84, -0.04], horn: ['chest', 0, 1.83, -0.24], 'a1*': ['chest', 0.27, 1.66, 0], 'a2*': ['a1*', 0.46, 1.38, 0.05], 'a3*': ['a2*', 0.34, 1.2, -0.2], 'l1*': ['body', 0.13, 0.98, 0.02], 'l2*': ['l1*', 0.17, 0.54, -0.05], 'l3*': ['l2*', 0.17, 0.12, 0.05], cape: ['chest', 0, 1.7, 0.18], cape2: ['cape', 0, 1.1, 0.4], hair: ['head', 0, 2.06, 0.1] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.45, duty: 0.6, lift: 0.12, bob: 0.02, sway: 0.03, lean: 0.05, toe: 0.4 },
  carve(s, g) {
    aoThay(s);
    dauThay(s);
    tayChanThay(s);
    tuVa(s, g);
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

// Dựng tiết diện dọc đường cuộn. Các gờ và vết nứt dùng chung đỉnh với mặt sừng.
function sungBang(s: Carve, g: Carve) {
  const truc: P3[] = [[.125, 2.563, -1.026], [.304, 2.709, -.914], [.537, 2.732, -.786], [.691, 2.61, -.729],
  [.733, 2.411, -.807], [.712, 2.233, -1.006], [.643, 2.216, -1.204], [.572, 2.348, -1.302],
  [.582, 2.482, -1.274], [.655, 2.548, -1.228]];
  const banKinh = [.139, .185, .197, .185, .157, .139, .104, .074, .041, .002];
  const curve = new THREE.CatmullRomCurve3(truc.map(p => new THREE.Vector3(...p)));
  const n = (truc.length - 1) * 4, m = 11, frame = curve.computeFrenetFrames(n, false);
  const rows: P3[][] = [];
  s.on('head');
  g.on('head');
  for (let i = 0; i <= n; i++) {
    const a = Math.min(truc.length - 2, Math.floor(i / 4)), p = curve.getPointAt(i / n);
    const r = mix(banKinh[a], banKinh[a + 1], i / 4 - a) * (i % 2 ? .942 : 1.04);
    const ring: P3[] = [];
    for (let j = 0; j < m; j++) {
      const t = TAU * (j + .043 * i) / m, w = r * (.95 + .099 * rnd(j, i));
      ring.push(p.clone().addScaledVector(frame.normals[i], w * Math.cos(t))
        .addScaledVector(frame.binormals[i], w * Math.sin(t)).toArray());
    }
    rows.push(ring);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const q = (j + 1) % m, A = rows[i][j], B = rows[i][q], C = rows[i + 1][q], D = rows[i + 1][j];
    const k = rnd(i, j), d = i / n;
    const color = [0x244372, 0x2e568e, 0x355d8a][j % 3];
    const t = d + (k - .5) * .139;
    const light = t < .22 ? 0x314c70 : t < .485 ? 0x38638d : t < .678 ? 0x4b77a9 : t < .858 ? 0x659bd8 : 0x8cc5ef;
    const w = i % 2 === 0 ? .201 + .215 * k : .053;
    const E: P3 = [mix(D[0], A[0], w), mix(D[1], A[1], w), mix(D[2], A[2], w)];
    if (j % 3 === 1 && t < .737) {
      s.tri(A, B, C, color, .98 + k * .331);
      s.tri(A, C, E, color, 1.231 + k * .254);
    } else g.quad(A, B, C, E, light);
    g.tri(E, C, D, k > .366 ? 0xe6faff : 0x87caff);
  }
  for (let j = 1; j < m; j += 3) {
    const pts = rows.filter((_, i) => i % 2 === 0).map((ring, i) => ring[j + (i % 4 === 2 ? -1 : 0)]);
    vein(s, pts, .006, LINE);
  }
}

function dauDe(s: Carve, g: Carve) {
  s.on('head').sweep(t => t > .742 ? PALE : FUR2, [[0, 2.397, -.836, .189, .182], [0, 2.462, -1.009, .245, .264],
  [0, 2.437, -1.174, .191, .203], [0, 2.339, -1.32, .129, .139], [0, 2.272, -1.403, .136, .106],
  [0, 2.233, -1.461, .084, .057]], { n: 12, steps: 2, side: [1, 0, 0], flute: .053 });
  s.sweep(FUR, [[0, 2.215, -1.066, .149, .144], [0, 2.144, -1.254, .123, .109], [0, 2.141, -1.417, .111, .07]], { n: 9, side: [1, 0, 0] });
  s.sweep(PALE, [[0, 2.568, -1.212, .058, .064], [0, 2.428, -1.322, .063, .052], [0, 2.32, -1.451, .065, .047]], { n: 7, side: [1, 0, 0] });
  s.lump(SLATE, [0, 2.262, -1.468], [.092, .051, .032], O, .035, 1, false);
  s.both(k => {
    sungBang(s, g);
    s.lump(FUR2, [.143, 2.411, -1.112], [.107, .162, .152], O, .046);
    s.leaf(SLATE, [.17, 2.464, -1.051], [.234, .096, .042], [0, .349, -1], .16, .081, PALE, .042);
    s.leaf(DEEP, [.205, 2.458, -1.096], [.162, .078, .045], [0, .256, -1], .074, .038, FUR, .059);
    matLam(s, [.15, 2.48, -1.267], [.141, -.666, .422], .058, .501);
    chumLong(s, [.067, 2.484, -1.314], [.201, .118, .149], .064, FUR, PALE);
    chumLong(s, [.094, 2.469, -1.28], [.143, -.008, .122], .039, SLATE, FUR);
    for (let i = 0; i < 5; i++) {
      const x = .054 + .026 * i;
      chumLong(s, [x, 2.555, -1.212], [x * .421, .147 + .063 * rnd(i, k), .16], .047, FUR, SNOW);
      chumLong(s, [.141, 2.398, -1.228 + .046 * i], [.081, -.231 - .116 * rnd(i, k), .086], .059, FUR2, PALE);
    }
    s.leaf(FUR, [.198, 2.419, -1.152], [.177, .075, .023], [0, 0, -1], .111, .032, SLATE, .094);
    s.lump(DEEP, [.066, 2.261, -1.487], [.038, .016, .017], [-.154, -.385, -.612], .012, 1);
    s.lump(PALE, [.057, 2.205, -1.42], [.069, .054, .076], O, .031);
    vein(s, [[0, 2.166, -1.491], [.074, 2.161, -1.472], [.116, 2.15, -1.422], [.129, 2.177, -1.36]], .011, DEEP);
    s.on('beard');
    for (let i = 0; i < 7; i++) {
      const x = .023 * i, d = rnd(i, k), z = -1.396 + .037 * i;
      s.sweep(i % 2 ? FUR : PALE, [[x, 2.138, z, .044], [x + .021, 2.016, z - .033, .054], [x * 1.216, 1.824 + .079 * d, z - .117, .042],
      [x * .824, 1.664 + .031 * i, z - .105, .022], [x * .626, 1.379 + .053 * i + .17 * d, z - .046, .002]], { n: 5, steps: 2 });
    }
  });
}

function vaiDa(s: Carve) {
  // Yếm đá nhô khỏi sườn vai, có đường xoáy nổi dưới gờ tuyết.
  s.at([.563, 1.861, -.531], [.037, -1.197, -.071], () => {
    s.lump(SLATE, O, [.439, .222, .129], [0, 0, .11], .11);
    s.slab([.279, .187, -.046], [-.641, -.343, -.076], [0, 0, -1], .362, .088, 22, STONE);
    s.slab([.236, .28, .001], [-.421, -.091, -.026], [0, .576, -1], .287, .071, 19, STONE);
    s.leaf(FUR2, [.094, .179, -.02], [.191, .365, -.072], [0, 0, -1], .256, .114, SLATE, .082);
    const xoay: P3[] = Array.from({ length: 18 }, (_, i) => {
      const a = i * .472 - .134, r = .015 + .007 * i;
      return [.052 + Math.cos(a) * r, .035 + Math.sin(a) * r, -.183];
    });
    vein(s, xoay, .022, FUR);
    vein(s, [[-.388, -.14, -.12], [-.249, -.093, -.166], [.012, -.116, -.197], [.201, -.042, -.155], [.332, .076, -.12]], .033, PALE);
    for (let i = 0; i < 6; i++) nhuBang(s, [-.351 + i * .105, -.123 + .01 * i, -.147], .093 + .162 * rnd(i, 3), .016 + .009 * rnd(i, 8));
  });
}

function thanDe(s: Carve) {
  s.on('body').sweep(SLATE, [[0, 1.786, -.87, .317, .329], [0, 1.739, -.527, .548, .526],
  [0, 1.673, -.106, .495, .486], [0, 1.662, .389, .426, .395], [0, 1.701, .739, .443, .421], [0, 1.684, 1.036, .211, .236]],
    { n: 12, steps: 2, side: [1, 0, 0], flute: .081, flat: true });
  s.sweep(FUR2, [[0, 1.699, -.47, .449, .501], [0, 2.034, -.746, .361, .4], [0, 2.404, -.963, .236, .254]],
    { n: 11, steps: 2, side: [1, 0, 0], skin: ['body', .023, .495, 'neck'] });
  for (let i = 0; i < 6; i++) {
    const z = -.476 + .247 * i, y = 2.231 - .044 * i;
    s.slab([0, y, z - .145], [0, -.026, .376], [0, 1, 0], .622 - .041 * i, .086, i, STONE);
    s.leaf(SLATE, [0, y, z], [0, .287 - .023 * i, .206], [0, .3, -1], .337 - .022 * i, .171, FUR, .054);
  }
  s.both(k => {
    vaiDa(s);
    for (let i = 0; i < 4; i++) {
      const y = 2.126 - .036 * i, z = -.098 + .287 * i;
      s.slab([.25, y, z], [.232, -.462, .169], [1, .37, .029], .467, .091, 41 + i, STONE);
      s.leaf(FUR, [.224, y + .023, z], [.283, -.146, .113], [.617, 1, 0], .269, .07, PALE, .316);
      chumLong(s, [.373, 1.629, z], [.098, -.511 + .146 * rnd(i, k), .139], .132, SLATE, FUR2);
      nhuBang(s, [.491, y - .354, z + .147], .214 - .093 * rnd(i, k), .023);
    }
    s.on('neck');
    for (let i = 0; i < 9; i++) {
      const a = i * .244, x = Math.sin(a), z = -Math.cos(a);
      chumLong(s, [.259 * x, 2.197, -.774 + .331 * z], [.175 * x, -.752 + .151 * rnd(i, k), .162 * z], .109, SLATE, FUR);
      chumLong(s, [.217 * x, 2.243, -.847 + .287 * z], [.236 * x, -.442 + .098 * rnd(i, k), .179 * z], .118, FUR2, PALE);
    }
    s.chain(BRONZE, [[.246, 2.302, -.949], [.312, 2.164, -1.062], [.327, 1.953, -1.114]], .033, 6, .011);
    chuong(s, [.327, 1.94, -1.117], .105);
    bua(s, [.318, 1.768, -1.119], .281, [.144, -.306, -.09]);
  });
  s.on('tail');
  for (let i = -2; i <= 2; i++) chumLong(s, [.037 * i, 1.774, .986], [i * .037, .127 - .066 * Math.abs(i), .319 - .022 * i * i], .068, FUR, PALE);
}

function chanDa(s: Carve, sau: boolean) {
  const q = sau ? 'h' : 'f', x = sau ? .4 : .48, y = sau ? .42 : .36, z = sau ? .836 : -.559;
  s.limb(SLATE, q + '1', q + '2', q + '3', [[.261, .316], [.243, .29], .188, .172, .154], { n: 9, steps: 2, flute: .079, flat: true });
  s.on(q + '1');
  const u = sau ? .383 : .459, v = sau ? .589 : -.516;
  s.lump(STONE.face[1], [u, 1.319, v], [.241, .369, .302], O, .138);
  for (let i = 0; i < 6; i++) {
    const a = i * .732 - .954, c = Math.cos(a), d = Math.sin(a);
    s.slab([u + .162 * d, 1.498, v - .181 * c], [.069 * d, -.397, -.031 * c], [d, .205, -c], .257, .059, i + 22, STONE);
  }
  const a = sau ? -.576 : .258;
  s.on(q + '2').at([sau ? .42 : .488, sau ? .728 : .671, sau ? .65 : -.485], [a, 0, -.02], () => {
    s.lump(SLATE, O, [.226, .362, .23], O, .11);
    for (let j = 0; j < 8; j++) {
      const x = Math.sin(TAU * j / 8), z = -Math.cos(TAU * j / 8);
      s.slab([x * .131, .236, z * .154], [x * .112, -.41, z * .097], [x, .157, z], .224, .044, 43 + j, STONE);
      chumLong(s, [x * .166, -.032, z * .168], [x * .151, -.239 + .081 * rnd(j, 3), z * .151], .066, FUR, SNOW);
      if (j % 2) nhuBang(s, [x * .269, -.153, z * .269], .096 + .071 * rnd(j, 8), .017);
    }
    s.lump(FUR2, [0, .212, -.119], [.155, .176, .107], O, .141);
    for (let j = 0; j < 6; j++) {
      const a = j * .757 - 1.353, x = Math.sin(a), z = -Math.cos(a);
      s.lump(PALE, [x * .199, -.099, z * .189], [.104, .036, .088], [.19, 0, .181 * x], .2, 0);
    }
  });
  s.on(q + '3');
  s.lump(SLATE, [x, y * .748, z], [.222, .191, .239], O, .096);
  for (const k of [-1, 1]) {
    const c = z - (sau ? .105 : .071);
    s.sweep(t => t > .761 ? SLATE : DEEP, [[x + .064 * k, y, z, .124, .138], [x + .089 * k, .204, c, .123, .167],
    [x + .111 * k, .063, c - .025, .109, .196], [x + .118 * k, .005, c - .039, .116, .213]], { n: 8, steps: 1, side: [1, 0, 0], flat: true });
    s.slab([x + .069 * k, .233, c - .141], [.075 * k, -.203, -.105], [.146 * k, .34, -1], .143, .026, 64 + k, STONE);
  }
}

/** Dê Đá: dê núi bằng đá phiến phủ tuyết, cặp sừng băng cuộn; sừng là vùng ngắt. */
const deDa = species({ ...DE_DA, net: true, han: true, da: true, lo: 0.35,
  hex: GLOW, idle: 1.2, reach: 1.4,
  bones: { body: ['', 0, 1.6, 0.12], neck: ['body', 0, 1.85, -0.6], head: ['neck', 0, 2.42, -0.98], beard: ['head', 0, 2.14, -1.26], tail: ['body', 0, 1.78, 1.02], 'f1*': ['body', 0.4, 1.52, -0.52], 'f2*': ['f1*', 0.5, 0.96, -0.4], 'f3*': ['f2*', 0.48, 0.36, -0.56], 'h1*': ['body', 0.34, 1.52, 0.68], 'h2*': ['h1*', 0.44, 1.02, 0.46], 'h3*': ['h2*', 0.4, 0.42, 0.84] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.2, duty: 0.56, lift: 0.22, bob: 0.025, sway: 0.03, lean: 0.02, toe: 0.55 },
  carve(s, g) {
    thanDe(s);
    dauDe(s, g);
    s.both(() => {
      chanDa(s, false);
      chanDa(s, true);
    });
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
