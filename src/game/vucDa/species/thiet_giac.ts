import * as THREE from 'three';
import type { SpeciesDef } from '../zodiac';
import { COAL, hot, mix, rnd, sat, span, species, turn, type Carve, type Knot, type P3 } from './khungB';

/** Đàn của Thiết Giác: màu lấy đúng của boss (da nâu than, giáp than mép sứt, đai thép bu lông, nanh sọc vàng đen, quạt lò cam). */
const HIDE = 0x4e3a33, SINEW = 0x64514a, IRON = 0x53535a, WORN = 0x938575, RUST = 0x805137, BLACK = 0x141318, OCHRE = 0xe79715, BONE = 0xcabfa8, HOOF = 0x3a302d, LAVA = hot(0xff5a12, 1.5), CORE = hot(0xffa32a, 1.9);
const HOT = 0xff8a1c;
/** Móng chẻ đôi của lợn: gắn ở cổ chân, đế nằm đúng y = 0. */
function hoof(s: Carve, bone: string, r: number) {
  const [x, y, z] = s.pos(bone); s.on(bone);
  for (const n of [-1, 1]) s.sweep(HOOF, [[x + n * r * 0.42, y + r * 0.2, z + r * 0.1, r * 0.42, r * 0.55], [x + n * r * 0.5, 0, z - r * 0.3, r * 0.52, r * 0.9]], { n: 4, steps: 1, flat: true, side: [1, 0, 0], twist: 0 });
}
/** Vân dung nham chạy trên da. */
const vein = (s: Carve, pts: P3[], r: number, hex = LAVA) => s.sweep(hex, pts.map((p, i): Knot => [...p, i === 0 || i === pts.length - 1 ? r * 0.25 : r]), { n: 4, steps: 1, open: true });
/** Đai thép quanh một khúc chi, có bu lông. */
function cuff(s: Carve, at: P3, r: number, w: number, rot: P3 = [0, 0, 0], hex = IRON, bolts = 5, seg = 9, scale: P3 = [1, 1, 1]) {
  s.band(hex, r, w, r * 0.16, at, rot, seg, scale); if (bolts) s.at(at, rot, () => { for (let i = 0; i < bolts; i++) { const a = (i / bolts) * Math.PI * 2 + 0.3; s.bolt(WORN, w * 0.2, w * 0.16, [Math.sin(a) * r * 1.13 * scale[0], 0, Math.cos(a) * r * 1.13 * scale[2]], [0, a, 0]); } });
}

const SHOVEL: [number, number][] = [[-0.185, 0.17], [-0.2, -0.05], [-0.13, -0.19], [0, -0.235], [0.13, -0.19], [0.2, -0.05], [0.185, 0.17]];
/** Heo Xẻng: heo con da nâu, bờm phiến than, mõm đóng lưỡi xẻng thép; vành xẻng nung đỏ là vùng ngắt. */
const heoXeng = species({
  hex: HOT, idle: 1.2, reach: 0.7, dig: 0.05,
  bones: { body: ['', 0, 0.5, 0.06], head: ['body', 0, 0.58, -0.3], 'ear*': ['head', 0.12, 0.74, -0.32], tail: ['body', 0, 0.62, 0.42], 'f1*': ['body', 0.16, 0.46, -0.2], 'f2*': ['f1*', 0.185, 0.28, -0.16], 'f3*': ['f2*', 0.185, 0.11, -0.2], 'h1*': ['body', 0.16, 0.48, 0.26], 'h2*': ['h1*', 0.195, 0.29, 0.19], 'h3*': ['h2*', 0.185, 0.12, 0.3] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.5, duty: 0.42, lift: 0.13, bob: 0.07, sway: 0.05, lean: 0.06 },
  carve(s, g) {
    s.on('body').sweep(HIDE, [[0, 0.52, 0.46, 0.07], [0, 0.54, 0.37, 0.18, 0.19], [0, 0.52, 0.12, 0.23, 0.22], [0, 0.56, -0.14, 0.255, 0.26], [0, 0.58, -0.32, 0.17, 0.19]], { n: 10, steps: 1, flute: 0.05 });
    // Bờm phiến than ba hàng, cao nhất ở vai
    for (let i = 0; i < 5; i++) { const z = -0.3 + i * 0.165, h = 0.8 + Math.sin((i + 1.2) * 0.72) * 0.05 - i * 0.022; s.slab([0, h - 0.02, z], [0, 0.13 - i * 0.014, 0.2], [0, 1, -0.35], 0.2, 0.035, i + 3); for (const k of [-1, 1]) s.slab([k * 0.15, h - 0.075, z + 0.03], [k * 0.05, 0.045 - i * 0.012, 0.22], [k * 0.75, 0.9, -0.1], 0.2, 0.03, i * 2 + 20 + k); }
    s.both((k) => { for (let i = 0; i < 2; i++) s.slab([0.225, 0.62 - i * 0.03, -0.12 + i * 0.3], [0.03, -0.17, 0.06], [1, 0.25, 0], 0.17, 0.026, i + 60 + k); vein(s, [[0.2, 0.42, -0.16], [0.247, 0.47, -0.02], [0.23, 0.4, 0.1], [0.2, 0.44, 0.26]], 0.012); });
    s.on('tail').sweep(SINEW, [[0, 0.6, 0.42, 0.035], [0.02, 0.68, 0.53, 0.024], [-0.03, 0.74, 0.55, 0.02], [0.0, 0.72, 0.62, 0.03], [0, 0.66, 0.68, 0.006]], { n: 4, steps: 1 });
    // Đầu nêm, má gồ, đai mõm kẹp cán xẻng
    s.on('head').sweep(HIDE, [[0, 0.6, -0.22, 0.17, 0.18], [0, 0.6, -0.38, 0.175, 0.17], [0, 0.55, -0.52, 0.115, 0.115], [0, 0.52, -0.64, 0.09, 0.085]], { n: 9, steps: 1, open: true });
    s.slab([0, 0.71, -0.56], [0, 0.07, 0.2], [0, 1, -0.6], 0.15, 0.03, 5); s.slab([0, 0.77, -0.42], [0, 0.07, 0.19], [0, 1, -0.4], 0.2, 0.035, 6);
    s.band(IRON, 0.086, 0.07, 0.022, [0, 0.52, -0.62], [Math.PI / 2, 0, 0], 10); s.lathe([[0.1, 0], [0.085, 0.03], [0, 0.035]], 8, [WORN, BLACK], [0, 0.52, -0.655], [-Math.PI / 2, 0, 0]);
    s.both(() => {
      s.slab([0.155, 0.6, -0.36], [0.02, -0.15, 0.03], [1, 0.1, -0.25], 0.15, 0.028, 77); s.gem(BLACK, 0.056, 0.036, 0.02, [0.112, 0.632, -0.492], [0, -0.5, 0.3]);
      s.sweep(COAL.face[1], [[0.03, 0.655, -0.545, 0.018], [0.1, 0.685, -0.505, 0.03, 0.026], [0.175, 0.74, -0.42, 0.01]], { n: 5, steps: 1, flat: true });
      s.sweep((t) => (t > 0.5 ? BONE : t > 0.25 ? BLACK : OCHRE), [[0.07, 0.475, -0.55, 0.034], [0.145, 0.475, -0.6, 0.032], [0.185, 0.56, -0.63, 0.022], [0.17, 0.66, -0.63, 0.004]], { n: 5, steps: 2, even: true });
      s.on('ear').leaf(HIDE, [0.1, 0.73, -0.32], [0.13, 0.13, 0.03], [0.4, 0.2, -0.9], 0.13, 0.025, SINEW); s.on('head');
      g.on('head').gem(0xffffff, 0.036, 0.019, 0.016, [0.114, 0.628, -0.508], [0, -0.5, 0.3]);
    });
    // Xẻng: cán chữ Y ôm mõm, lưỡi lõm, vành nung
    s.box(RUST, 0.05, 0.05, 0.2, [0, 0.6, -0.66], [0.5, 0, 0], WORN); s.box(IRON, 0.13, 0.035, 0.07, [0, 0.545, -0.755], [0.5, 0, 0], WORN);
    s.panel(SHOVEL, 0.022, [0, 0.4, -0.8], [-0.35, Math.PI, 0], 0x6f757e, WORN, 0.1, true, -0.035); s.bolt(WORN, 0.017, 0.012, [0.06, 0.53, -0.775], [-0.35, Math.PI, 0]); s.bolt(WORN, 0.017, 0.012, [-0.06, 0.53, -0.775], [-0.35, Math.PI, 0]);
    g.on('head').trim(SHOVEL, 0.034, 0.014, [0, 0.4, -0.8], [-0.35, Math.PI, 0], 0xffffff, 0, 6);
    s.both(() => { s.limb(HIDE, 'f1', 'f2', 'f3', [[0.075, 0.1], [0.08, 0.085], 0.055, 0.048, 0.042], { n: 5, steps: 1 }); s.limb(HIDE, 'h1', 'h2', 'h3', [[0.08, 0.12], [0.085, 0.11], 0.06, 0.046, 0.042], { n: 6, steps: 1 }, 0.01); s.on('f2').band(IRON, 0.046, 0.05, 0.012, [0.185, 0.165, -0.187], [0.2, 0, 0], 7); hoof(s, 'f3', 0.062); hoof(s, 'h3', 0.062); });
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

/** Tê Tê Sắt: vảy thép xếp lớp, ức và bụng là lò; cuộn thành bánh khi lấy đà. */
const teTe = species({
  hex: 0xff7a18, idle: 1.05, reach: 0.8,
  bones: { body: ['', 0, 0.56, 0.02], chest: ['body', 0, 0.55, -0.2], head: ['chest', 0, 0.46, -0.42], hip: ['body', 0, 0.54, 0.24], t1: ['hip', 0, 0.42, 0.46], t2: ['t1', 0, 0.28, 0.72], 'f1*': ['chest', 0.18, 0.42, -0.24], 'f2*': ['f1*', 0.25, 0.27, -0.18], 'f3*': ['f2*', 0.24, 0.11, -0.25], 'h1*': ['hip', 0.19, 0.42, 0.28], 'h2*': ['h1*', 0.26, 0.27, 0.2], 'h3*': ['h2*', 0.24, 0.11, 0.28] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.5, 0]], gait: { stride: 1.25, duty: 0.45, lift: 0.1, bob: 0.05, sway: 0.07, lean: 0.03 },
  carve(s, g) {
    // Sống lưng cong; vảy lấy theo đúng mặt thân nên không lơ lửng
    const back: [number, number, number, number, string][] = [[-0.44, 0.5, 0.14, 0.13, 'chest'], [-0.31, 0.56, 0.21, 0.2, 'chest'], [-0.16, 0.6, 0.26, 0.26, 'chest'], [0, 0.61, 0.285, 0.29, 'body'], [0.16, 0.58, 0.27, 0.28, 'hip'], [0.32, 0.51, 0.21, 0.22, 'hip'], [0.47, 0.42, 0.14, 0.15, 't1'], [0.62, 0.34, 0.1, 0.1, 't1'], [0.77, 0.26, 0.075, 0.07, 't2'], [0.9, 0.19, 0.05, 0.045, 't2']];
    s.sweep(0x3f2b28, [[0, 0.46, -0.5, 0.1], ...back.map(([z, y, w, h]): Knot => [0, y - 0.03, z, w * 0.86, h * 0.86]), [0, 0.13, 1.05, 0.012]], { n: 10, steps: 1, skin: ['chest', 0.28, 0.4, 'body', 0.44, 0.56, 'hip', 0.6, 0.68, 't1', 0.78, 0.84, 't2'] });
    const skinAt = (z: number, a: number): P3 => { let i = 1; while (i < back.length - 1 && back[i][0] < z) i++; const A0 = back[i - 1], B0 = back[i], t = (z - A0[0]) / (B0[0] - A0[0]), q = (n: 1 | 2 | 3) => Math.max(0.01, mix(A0[n], B0[n], t)); return [Math.sin(a) * q(2) * 0.9, q(1) - 0.03 + Math.cos(a) * q(3) * 0.9, z]; };
    back.forEach(([z, , w, , on], i) => {
      s.on(on); const m = [4, 5, 6, 6, 5, 4, 3, 3, 2, 1][i], odd = i % 2;
      for (let j = 0; j < m; j++) { const a = ((j - (m - 1) / 2 + (odd ? 0 : 0.0)) / m) * 3.9, L = 0.26 + w * 0.13, p = skinAt(z - 0.04, a), q = skinAt(z - 0.04 + L, a), t = rnd(i, j), hex = t < 0.4 ? 0x33353e : t < 0.78 ? 0x474a55 : 0x5a4238, l = 0.05; s.leaf(hex, p, [q[0] - p[0] + Math.sin(a) * l, q[1] - p[1] + Math.cos(a) * l, L], [Math.sin(a), Math.cos(a), -0.1], 0.12 + w * 0.56, 0.045, t < 0.4 ? 0x5b606c : t < 0.78 ? 0x757a86 : 0x8a6650, 0.4); }
    });
    // Ức lò: phiến bụng sáng thấy từ phía trước và hai hông thấp
    for (let i = 0; i < 6; i++) { const z = -0.45 + i * 0.13, w = [0.1, 0.15, 0.19, 0.21, 0.2, 0.15][i], y = [0.4, 0.36, 0.335, 0.32, 0.31, 0.31][i]; g.on(i < 3 ? 'chest' : i < 4 ? 'body' : 'hip').leaf(i % 2 ? 0xffd9a0 : 0xffffff, [0, y + 0.005, z - 0.04], [0, -0.035, 0.17], [0, -1, -0.5], w * 2.15, 0.05, 0xff9a50, 0.6); }
    g.on('chest').leaf(0xffffff, [0, 0.49, -0.49], [0, -0.2, 0.07], [0, -0.3, -1], 0.26, 0.05, 0xffb060, 0.7);
    s.on('chest'); s.both(() => s.sweep(IRON, [[0.07, 0.49, -0.5, 0.02], [0.14, 0.38, -0.42, 0.028], [0.2, 0.33, -0.2, 0.02]], { n: 4, steps: 1, flat: true }));
    // Đầu nhọn thấp, trán vảy, vuốt đào
    s.on('head').sweep((t) => (t > 0.8 ? 0x2b2322 : 0x6a463a), [[0, 0.5, -0.4, 0.12, 0.11], [0, 0.48, -0.54, 0.105, 0.1], [0, 0.42, -0.68, 0.066, 0.06], [0, 0.36, -0.8, 0.036, 0.034], [0, 0.345, -0.84, 0.03]], { n: 8, steps: 2 });
    for (let i = 0; i < 4; i++) for (const k of i < 3 ? [-1, 0, 1] : [0]) s.leaf(i % 2 ? 0x474a55 : 0x33353e, [k * (0.075 - i * 0.012), 0.54 - i * 0.04 - Math.abs(k) * 0.02 + (i ? 0 : 0.02), -0.52 - i * 0.055], [k * 0.02, 0.055, 0.15], [k * 0.7, 0.9, -0.35], 0.1, 0.03, 0x757a86, 0.5);
    s.both(() => {
      s.gem(BLACK, 0.034, 0.026, 0.014, [0.082, 0.475, -0.6], [0, -0.95, 0.1]); g.on('head').gem(0xffffff, 0.022, 0.016, 0.014, [0.089, 0.476, -0.606], [0, -0.95, 0.1]);
      for (const [a, b, c, z] of [['f1', 'f2', 'f3', -1], ['h1', 'h2', 'h3', 1]] as const) {
        s.limb(0x55392f, a, b, c, [[0.08, 0.1], [0.085, 0.09], 0.065, 0.055, 0.05], { n: 6, steps: 1 }); const q = s.pos(b), e = s.pos(c); s.on(b).leaf(0x474a55, [q[0] + 0.045, q[1] + 0.08, q[2] - 0.02], [0.03, -0.18, z * 0.01 - 0.02], [1, 0.2, -0.3], 0.14, 0.03, 0x757a86, 0.5);
        s.on(c); for (const i of [-1, 0, 1]) s.sweep((t) => (t > 0.45 ? BONE : 0x4a332c), [[e[0] + i * 0.028, 0.09, e[2] + 0.02, 0.036], [e[0] + i * 0.046, 0.012, e[2] - 0.16, 0.014]], { n: 4, steps: 1, flat: true });
      }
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

/** Phu Xỉ: phu mỏ bụng lò, hai tay cầm kìm kẹp nồi xỉ, lưng gùi than; quai nồi là vùng ngắt. */
const phuXi = species({
  hex: 0xff9a2a, idle: 1.3, reach: 1,
  bones: { body: ['', 0, 0.92, 0.04], chest: ['body', 0, 1.2, 0.06], head: ['chest', 0, 1.68, -0.1], 'a1*': ['chest', 0.44, 1.52, 0], 'a2*': ['a1*', 0.62, 1.2, 0.04], 'a3*': ['a2*', 0.5, 0.98, -0.28], tool: ['chest', 0.1, 0.98, -0.46], pot: ['tool', 0.12, 0.82, -0.86], 'l1*': ['body', 0.24, 0.84, 0.03], 'l2*': ['l1*', 0.29, 0.48, -0.03], 'l3*': ['l2*', 0.29, 0.14, 0.06] },
  legs: [['l1', 'l2', 'l3', 0, 0.5]], arms: [['a1', 'a2', 'a3']], gait: { stride: 1.35, duty: 0.6, lift: 0.12, bob: 0.03, sway: 0.07, lean: 0.05, toe: 0.4 },
  carve(s, g) {
    // Bụng lò tròn, da nứt dung nham, vai xuôi
    s.on('chest').sweep(HIDE, [[0, 0.82, 0.03, 0.4, 0.38], [0, 1.0, -0.03, 0.54, 0.52], [0, 1.22, -0.02, 0.55, 0.52], [0, 1.47, 0.03, 0.47, 0.37], [0, 1.64, 0.04, 0.24, 0.22], [0, 1.72, 0, 0.14]], { n: 12, steps: 1, flute: 0.03, skin: ['body', 0.08, 0.3, 'chest'], even: true });
    s.on('body').lathe([[0.4, 0], [0.46, 0.1], [0.47, 0.18]], 10, [0x33231f, 0x3f2b25], [0, 0.72, 0.01]);
    // Cửa lò trên bụng: vành thép, song sắt, lửa trong
    s.on('chest').at([0, 1.11, -0.545], [-0.05, 0, 0], () => {
      s.hoop(IRON, 0.19, 0.07, 0.045, [0, 0, 0], [Math.PI / 2, 0, 0], 12); s.gem(hot(0xff6a14, 1.6), 0.19, 0.19, 0.0, [0, 0, 0.012], [0, 0, 0], 12); s.gem(CORE, 0.1, 0.1, 0.0, [0, -0.02, 0.004], [0, 0, 0], 8);
      for (let i = -2; i <= 2; i++) s.box(BLACK, 0.026, 2 * Math.sqrt(0.2 ** 2 - (i * 0.074) ** 2), 0.03, [i * 0.074, 0, -0.022]); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; s.bolt(WORN, 0.022, 0.016, [Math.cos(a) * 0.213, Math.sin(a) * 0.213, -0.032], [0, Math.PI, 0]); }
    });
    s.both((k) => { vein(s, [[0.2, 1.43, -0.385], [0.32, 1.28, -0.43], [0.38, 1.12, -0.4], [0.5, 0.98, -0.21]], 0.02); vein(s, [[0.1, 1.52, -0.3], [0.2, 1.42, -0.39], [0.16, 1.33, -0.47]], 0.016); for (let i = 0; i < 3; i++) s.slab([0.4 - i * 0.02, 1.62 - i * 0.13, 0.02], [0.17, -0.17, 0], [0.75, 0.8, 0], 0.36, 0.05, i + 4 + k * 3); });
    // Tạp dề da sọc cảnh báo, dây đeo chéo
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; s.on('body').leaf(i % 2 ? 0x3a2a24 : 0x4a352c, [Math.sin(a) * 0.42, 0.84, 0.03 - Math.cos(a) * 0.42], [Math.sin(a) * 0.1, -0.42 + Math.abs(i - 2) * 0.03, -Math.cos(a) * 0.06], [Math.sin(a), 0.1, -Math.cos(a)], 0.24, 0.05, i % 2 ? 0x2c211d : 0x3a2a24, 0.7); }
    s.on('body').band(0x2a211e, 0.475, 0.09, 0.03, [0, 0.86, 0.0], [0, 0, 0], 12); s.box(OCHRE, 0.13, 0.11, 0.05, [0, 0.86, -0.5], [0, 0, 0], WORN);
    s.on('chest').sweep(0x33251f, [[-0.38, 1.6, -0.12, 0.05, 0.02], [-0.16, 1.46, -0.38, 0.05, 0.02], [0.02, 1.34, -0.5, 0.05, 0.02]], { n: 4, steps: 1, flat: true, side: [0.3, 1, 0] }); s.sweep(0x33251f, [[0.38, 1.6, -0.12, 0.05, 0.02], [0.2, 1.48, -0.365, 0.05, 0.02], [-0.0, 1.34, -0.5, 0.05, 0.02]], { n: 4, steps: 1, flat: true, side: [0.3, 1, 0] });
    // Gùi than sau lưng
    s.box(0x4a3527, 0.6, 0.5, 0.3, [0, 1.42, 0.46], [0.08, 0, 0], BLACK); for (const y of [1.24, 1.6]) s.box(IRON, 0.64, 0.05, 0.34, [0, y, 0.46], [0.08, 0, 0]);
    for (let i = 0; i < 6; i++) s.lump([0x2a2a30, 0x3a3b44, 0x202025][i % 3], [-0.2 + (i % 3) * 0.2, 1.7 + (i > 2 ? 0.05 : 0) + rnd(i) * 0.05, 0.37 + Math.floor(i / 3) * 0.1], [0.13, 0.11, 0.12], [i, i * 2, 0], 0.2, 0);
    s.lump(LAVA, [0.05, 1.77, 0.5], [0.08, 0.07, 0.08], [1, 0, 0], 0.1, 0);
    // Đầu: hàm bạnh, râu than, mũ mỏ có đèn
    s.on('head').sweep(SINEW, [[0, 1.62, -0.06, 0.14, 0.15], [0, 1.74, -0.14, 0.175, 0.18], [0, 1.88, -0.13, 0.165, 0.175], [0, 1.97, -0.1, 0.1]], { n: 10, steps: 1, even: true });
    s.lathe([[0.235, 0], [0.24, 0.025], [0.195, 0.045], [0.17, 0.13], [0.1, 0.19], [0, 0.205]], 10, [0x8a6a1c, OCHRE, OCHRE, 0xc98412, OCHRE], [0, 1.9, -0.11], [0.1, 0, 0]); s.box(BLACK, 0.06, 0.02, 0.36, [0, 2.09, -0.1], [0.1, 0, 0]);
    s.rod(IRON, 0.058, 0.07, [0, 2.0, -0.32], [Math.PI / 2 - 0.1, 0, 0], 8, WORN); g.on('head').gem(0xffffff, 0.046, 0.046, 0.02, [0, 2.005, -0.36]);
    s.sweep(0x4b3029, [[0, 1.82, -0.32, 0.035], [0, 1.76, -0.375, 0.05, 0.045], [0, 1.72, -0.35, 0.03]], { n: 6, steps: 1 });
    for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5; s.leaf(i % 2 ? 0x26262c : 0x35353d, [Math.sin(a) * 0.14, 1.7, -0.14 - Math.cos(a) * 0.17], [Math.sin(a) * 0.07, -0.2 + Math.abs(i - 2) * 0.03, -Math.cos(a) * 0.05], [Math.sin(a), 0.2, -Math.cos(a)], 0.12, 0.06, 0x55555f, 0.3); }
    s.both(() => { s.gem(BLACK, 0.05, 0.03, 0.02, [0.075, 1.84, -0.3], [0, -0.35, 0.25]); g.on('head').gem(0xffffff, 0.034, 0.016, 0.014, [0.077, 1.838, -0.316], [0, -0.35, 0.25]); s.sweep(0x4b3029, [[0.02, 1.855, -0.33, 0.02], [0.08, 1.88, -0.32, 0.028], [0.15, 1.9, -0.24, 0.014]], { n: 5, steps: 1, flat: true }); s.sweep(BONE, [[0.06, 1.7, -0.33, 0.022], [0.075, 1.75, -0.37, 0.016], [0.07, 1.81, -0.375, 0.003]], { n: 5, steps: 1 }); });
    // Tay, găng, ủng
    s.both(() => {
      s.limb((t) => (t > 0.7 ? 0x4b3029 : HIDE), 'a1', 'a2', 'a3', [0.17, 0.165, 0.125, 0.12, 0.09], { n: 8, steps: 1 }); const [x, y, z] = s.pos('a3'); s.on('a2').lathe([[0.1, -0.09], [0.135, -0.07], [0.15, 0.08], [0.12, 0.1]], 8, [IRON, 0x3a2a24, WORN], [0.53, 1.05, -0.2], [0.98, 0, 0.4]);
      s.on('a3').sweep(0x3a2a24, [[x, y + 0.03, z + 0.05, 0.07], [x, y, z - 0.03, 0.09, 0.095], [x - 0.02, y - 0.03, z - 0.12, 0.05]], { n: 6, steps: 1, flat: true }); s.on('a1').leaf(LAVA, [0.6, 1.48, -0.1], [0.02, -0.2, 0.02], [0.6, 0, -1], 0.04, 0.02);
      s.limb(0x3f2b25, 'l1', 'l2', 'l3', [[0.2, 0.22], [0.2, 0.2], 0.15, 0.14, 0.12], { n: 7, steps: 1 }); s.on('l2').lathe([[0.125, 0], [0.165, 0.03], [0.17, 0.2], [0.135, 0.22]], 8, [IRON, 0x2c211d, IRON], [0.29, 0.13, 0.04]); s.slab([0.29, 0.6, -0.15], [0, -0.22, -0.02], [0, 0, -1], 0.22, 0.045, 71);
      s.on('l3').sweep(0x2a201c, [[0.29, 0.15, 0.15, 0.125, 0.13], [0.3, 0.12, -0.05, 0.14, 0.12], [0.31, 0.09, -0.23, 0.13, 0.08]], { n: 7, steps: 1, flat: true }); s.box(BLACK, 0.26, 0.05, 0.43, [0.3, 0.025, -0.05]); s.box(IRON, 0.25, 0.07, 0.08, [0.31, 0.085, -0.25], [0.3, 0, 0], WORN);
    });
    // Kìm dài và nồi xỉ: quai cong sáng là vùng ngắt
    s.on('tool').sweep(IRON, [[-0.36, 1.05, -0.2, 0.026], [0, 1.0, -0.45, 0.03], [0.14, 0.98, -0.62, 0.03], [0.23, 0.96, -0.78, 0.024]], { n: 6, steps: 1, flat: true }); s.sweep(RUST, [[0.42, 1.03, -0.22, 0.026], [0.2, 0.99, -0.45, 0.03], [0.1, 0.98, -0.62, 0.03], [0.02, 0.96, -0.78, 0.024]], { n: 6, steps: 1, flat: true }); s.rod(WORN, 0.05, 0.09, [0.12, 0.985, -0.55], [0.1, 0, 0], 7);
    s.on('pot').at([0.12, 0.6, -0.95], [0, 0, 0], () => {
      s.lathe([[0, -0.02], [0.13, 0], [0.2, 0.1], [0.225, 0.26], [0.25, 0.28], [0.25, 0.33], [0.215, 0.33], [0.2, 0.27]], 10, [BLACK, 0x33323a, 0x43434c, IRON, WORN, IRON, RUST]); s.lathe([[0.205, 0.275], [0.1, 0.285], [0, 0.29]], 9, [hot(0xff7a18, 1.7), CORE]); s.band(OCHRE, 0.212, 0.05, 0.012, [0, 0.16, 0], [0, 0, 0], 10);
      s.both(() => s.rod(IRON, 0.045, 0.05, [0.255, 0.27, 0], [0, 0, Math.PI / 2], 6, WORN));
    });
    g.on('pot').sweep(0xffffff, [[-0.145, 0.87, -0.95, 0.026], [-0.12, 1.04, -0.93, 0.03], [0.0, 1.13, -0.92, 0.032], [0.12, 1.16, -0.92, 0.034], [0.24, 1.13, -0.92, 0.032], [0.36, 1.04, -0.93, 0.03], [0.385, 0.87, -0.95, 0.026]], { n: 5, steps: 1, even: true });
  },
  pose(n, b, F, r) {
    const step = Math.sin(b.ph) * b.move; n.body.rotation.y = step * 0.08; n.chest.rotation.y = -step * 0.12 + b.B * 0.35 - b.H * 0.45; n.chest.rotation.x = b.br * 0.015 + 0.1 * b.W - 0.22 * b.X - 0.16 * b.H; n.chest.scale.setScalar(1 + b.br * 0.008 + 0.03 * b.W);
    n.head.rotation.x = 0.04 - n.chest.rotation.x * 0.6 - 0.1 * b.W; n.head.rotation.y = Math.sin(b.t * 0.7 + b.seed * 11) * 0.2 * (1 - b.move) * (1 - b.W);
    // Lấy đà: nhấc nồi lên cao rồi nghiêng dần; nổ: dúi xuống rót
    n.tool.position.y += b.W * 0.1 - b.X * 0.12 + b.B * 0.16 - b.H * 0.06; n.tool.position.z += -b.X * 0.14 + b.B * 0.14 - b.H * 0.22; n.tool.rotation.x = 0.22 * b.W - 0.4 * b.X + 0.25 * b.B - 0.25 * b.H + b.shake * 0.04; n.tool.rotation.y = b.B * 0.4 - b.H * 0.35;
    n.pot.rotation.x = -n.tool.rotation.x * 0.8 - n.chest.rotation.x - 0.32 * b.W - 1.05 * b.X + Math.sin(b.t * 2 + b.ph) * 0.05; n.pot.rotation.z = Math.sin(b.ph) * 0.1 * b.move;
    r.point(n, 'tool', [0.4, 1.03, -0.24], A); r.reach(n, 'a1R', A.x, A.y, A.z, 0.8, -0.2, 0.5); r.point(n, 'tool', [-0.35, 1.05, -0.22], A); r.reach(n, 'a1L', A.x, A.y, A.z, -0.8, -0.2, 0.5);
    F[0].z += -0.1 * b.X; F[1].z += 0.08 * b.X;
  },
});

/** Một dải xích: hai bánh dẫn quay, đai kín, gờ bám trên và dưới trượt đúng tốc độ đi (khớp `lt` trên, `lb` dưới). */
const TRACK = { r: 0.3, zf: -0.42, zr: 0.46, pitch: 0.176, lug: 0.04 };
function track(s: Carve, x: number, w: number) {
  const { r, zf, zr, lug } = TRACK, y = r + lug, P: [number, number][] = [], N = 6; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; P.push([zr + Math.sin(a) * r, y + Math.cos(a) * r]); } for (let i = 0; i <= N; i++) { const a = Math.PI + (i / N) * Math.PI; P.push([zf + Math.sin(a) * r, y + Math.cos(a) * r]); }
  const I = P.map(([z, q]): [number, number] => { const c = z > 0 ? zr : zf; return [mix(z, c, 0.2), mix(q, y, 0.2)]; }), a = x - w / 2, b = x + w / 2; s.on('body');
  P.forEach(([z, q], i) => { const j = (i + 1) % P.length, [z1, q1] = P[j], [u, v] = I[i], [u1, v1] = I[j]; s.quad([b, q, z], [a, q, z], [a, q1, z1], [b, q1, z1], i % 2 ? 0x2c2c33 : 0x36363e); s.quad([b, q, z], [b, v, u], [b, v1, u1], [b, q1, z1], IRON); });
  for (let i = 1; i < I.length - 1; i++) { s.tri([b - 0.05, I[0][1], I[0][0]], [b - 0.05, I[i][1], I[i][0]], [b - 0.05, I[i + 1][1], I[i + 1][0]], BLACK); s.tri([a, P[0][1], P[0][0]], [a, P[i + 1][1], P[i + 1][0]], [a, P[i][1], P[i][0]], 0x2c2c33); }
  s.box(RUST, 0.05, 0.13, 0.62, [b - 0.02, y, 0.02], [0, 0, 0], IRON);
  for (const [n, z] of [['wf', zf], ['wr', zr]] as const) { s.on(n).at([x, y, z], [0, 0, -Math.PI / 2], () => { s.lathe([[r * 0.74, w / 2 - 0.03], [r * 0.6, w / 2], [r * 0.24, w / 2 - 0.02], [r * 0.2, w / 2 + 0.04], [0, w / 2 + 0.045]], 8, [IRON, RUST, 0x2a2024, WORN]); for (let i = 0; i < 8; i++) { const q = (i / 8) * Math.PI * 2; s.at([Math.sin(q) * (r + 0.012), 0, Math.cos(q) * (r + 0.012)], [0, q, 0], () => s.quad([-0.05, -w / 2, lug], [0.05, -w / 2, lug], [0.05, w / 2, lug], [-0.05, w / 2, lug], 0x74706c).quad([-0.05, w / 2, lug], [0.05, w / 2, lug], [0.05, w / 2, -0.03], [-0.05, w / 2, -0.03], IRON)); } }); }
  for (const [n, q] of [['lt', y + r], ['lb', y - r]] as const) for (let i = 0; i < 5; i++) s.on(n).box(IRON, w * 1.02, lug * 2, 0.075, [x, q, zf + 0.08 + i * TRACK.pitch], [0, 0, 0], WORN);
}
/** Máy Đục Hơi: nồi hơi trên bốn bánh gầu, hai tay pít-tông lắp mũi khoan; ống hơi vòng từ lưng qua vai phải là vùng ngắt. */
const mayDuc = species({
  hex: 0xffa030, idle: 1.15, reach: 1.1, fall: 1,
  bones: { body: ['', 0, 0.6, 0], torso: ['body', 0, 0.92, 0], head: ['torso', 0, 1.5, 0], 'a1*': ['torso', 0.47, 1.5, -0.04], 'a2*': ['a1*', 0.74, 1.42, -0.06], 'a3*': ['a2*', 0.72, 1.12, -0.32], 'bit*': ['a3*', 0.71, 0.86, -0.55], 'wf*': ['body', 0.52, 0.34, -0.42], 'wr*': ['body', 0.52, 0.34, 0.46], lt: ['body', 0, 0.64, 0], lb: ['body', 0, 0.04, 0] },
  carve(s, g) {
    // Khung gầm thép, ba đờ sốc sọc
    s.on('body').box(0x3a3a42, 0.78, 0.3, 1.16, [0, 0.5, 0.02], [0, 0, 0], IRON); s.both(() => track(s, 0.53, 0.28));
    for (let i = 0; i < 6; i++) s.on('body').box(i % 2 ? BLACK : OCHRE, 0.125, 0.18, 0.08, [-0.3125 + i * 0.125, 0.5, -0.6], [0, 0, 0]);
    s.rod(IRON, 0.37, 0.16, [0, 0.72, 0], [0, 0, 0], 12, WORN);
    // Nồi hơi thắt đáy, đai bu lông, chóp vòm và ống khói
    s.on('torso').lathe([[0.3, 0.78], [0.38, 0.86], [0.43, 1.02], [0.44, 1.42], [0.4, 1.54], [0.34, 1.6]], 12, [0x4b2f28, 0x5a3429, 0x623a2d, 0x5a3429, IRON]);
    for (const y of [0.93, 1.47]) s.band(IRON, 0.425, 0.075, 0.035, [0, y, 0], [0, 0, 0], 12); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.52; s.bolt(WORN, 0.026, 0.02, [Math.sin(a) * 0.455, 1.47, Math.cos(a) * 0.455], [0, a, 0]); }
    // Mặt lò: khung vòm, song cong như răng, tim lửa
    s.at([0, 1.16, -0.4], [0, 0, 0], () => {
      const D: [number, number][] = [[-0.25, -0.16], [0.25, -0.16], [0.27, 0.06], [0.16, 0.19], [-0.16, 0.19], [-0.27, 0.06]]; s.panel(D, 0.07, [0, 0, -0.035], [0, Math.PI, 0], BLACK, IRON, 0.1, false); s.trim(D, 0.05, 0.045, [0, 0, -0.05], [0, Math.PI, 0], WORN);
      s.quad([0.2, -0.11, -0.082], [-0.2, -0.11, -0.082], [-0.2, 0.05, -0.082], [0.2, 0.05, -0.082], hot(0xff5a10, 1.6)); s.quad([0.2, 0.05, -0.082], [-0.2, 0.05, -0.082], [-0.13, 0.14, -0.082], [0.13, 0.14, -0.082], hot(0xff7a18, 1.7)); s.gem(CORE, 0.11, 0.06, 0.012, [0, 0.0, -0.084]);
      for (let i = -2; i <= 2; i++) s.sweep(i % 2 ? IRON : 0x3a3a42, [[i * 0.078, -0.14, -0.09, 0.016], [i * 0.082, 0.0, -0.125, 0.02], [i * 0.066, 0.16, -0.09, 0.014]], { n: 4, steps: 1, flat: true, even: true });
    });
    s.on('head').lathe([[0.35, 1.58], [0.33, 1.7], [0.24, 1.82], [0.12, 1.88], [0.1, 1.9]], 12, [0x6a6f78, 0x5a5e67, 0x6a6f78, IRON]); s.lathe([[0.1, 1.86], [0.1, 2.16], [0.15, 2.22], [0.15, 2.29], [0.11, 2.29], [0.1, 2.2], [0, 2.18]], 9, [0x3a3a42, RUST, IRON, WORN, BLACK, hot(0xff5a10, 1.4)], [0, 0, 0.06]);
    // Hai đèn mắt dưới nắp chụp cau
    s.both(() => { s.rod(IRON, 0.085, 0.12, [0.145, 1.68, -0.29], [Math.PI / 2, 0, 0], 8, WORN); g.on('head').gem(0xffffff, 0.058, 0.05, 0.02, [0.145, 1.675, -0.36]); s.slab([0.05, 1.7, -0.36], [0.22, 0.1, 0.03], [0, 0.9, -0.55], 0.12, 0.03, 31); });
    s.slab([0, 1.72, -0.3], [0, 0.13, 0.13], [0, 0.6, -1], 0.13, 0.035, 9);
    // Ống hơi: đế van sau lưng, vòng cong qua vai, đoạn giữa nung sáng
    s.on('torso').box(0x4b2f28, 0.5, 0.5, 0.16, [0, 1.2, 0.46], [0, 0, 0], IRON);
    s.both((k) => {
      if (k > 0) { s.sweep(IRON, [[0.17, 1.02, 0.53, 0.06], [0.2, 1.42, 0.55, 0.06], [0.24, 1.72, 0.5, 0.062]], { n: 6, steps: 1, even: true }); g.on('torso').sweep((t) => (t < 0.15 || t > 0.85 ? 0xff9a50 : 0xffffff), [[0.24, 1.7, 0.5, 0.07], [0.28, 1.92, 0.38, 0.078], [0.34, 1.98, 0.16, 0.078], [0.4, 1.86, 0.0, 0.07]], { n: 7, steps: 1, even: true }); s.sweep(IRON, [[0.4, 1.88, 0.02, 0.066], [0.44, 1.7, -0.06, 0.06], [0.44, 1.52, -0.02, 0.06]], { n: 6, steps: 1, even: true });
      s.rod(OCHRE, 0.095, 0.06, [0.24, 1.69, 0.505], [-0.25, 0, -0.14], 8, WORN); s.rod(OCHRE, 0.092, 0.06, [0.405, 1.86, 0.015], [0.35, 0, 0.2], 8, WORN); }
      else { s.rod(IRON, 0.075, 0.9, [0.22, 1.42, 0.55], [0, 0, 0], 7); s.lathe([[0.075, 0], [0.1, 0.05], [0.1, 0.12], [0.07, 0.12], [0, 0.06]], 7, [RUST, IRON, WORN, BLACK], [0.22, 1.85, 0.55]); }
      // Tay pít-tông: ổ vai, ống lồng, mũi khoan xoắn
      s.on('a1').rod(IRON, 0.15, 0.2, [0.52, 1.5, -0.04], [0, 0, Math.PI / 2], 8, WORN); s.sweep(RUST, [[0.56, 1.5, -0.04, 0.09, 0.11], [0.74, 1.42, -0.06, 0.08, 0.1]], { n: 6, steps: 1, flat: true, even: true }); s.slab([0.42, 1.66, -0.06], [0.3, -0.04, 0], [0.2, 1, -0.2], 0.3, 0.045, 14);
      s.on('a2').rod(IRON, 0.115, 0.17, [0.74, 1.42, -0.06], [0, 0, Math.PI / 2], 8, WORN); s.at([0.73, 1.27, -0.19], [0.715, 0, 0], () => { s.rod(0x5a3429, 0.105, 0.34, [0, 0, 0], [0, 0, 0], 8, IRON); s.box(OCHRE, 0.05, 0.2, 0.05, [0.1, 0, 0]); });
      s.on('a3').at([0.715, 0.99, -0.44], [0.715, 0, 0], () => { s.rod(WORN, 0.058, 0.56, [0, 0.13, 0], [0, 0, 0], 6); s.rod(IRON, 0.15, 0.17, [0, -0.08, 0], [0, 0, 0], 8, WORN, 0.12); });
      s.on('bit').at([0.71, 0.89, -0.52], [0.715, 0, 0], () => { s.lathe([[0, -0.4], [0.05, -0.29], [0.105, -0.24], [0.075, -0.17], [0.135, -0.11], [0.1, -0.03], [0.14, 0.03], [0.1, 0.05]], 7, [WORN, 0x6f757e, IRON, 0x6f757e, IRON, 0x6f757e, IRON]); });
    });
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

/** Khiên treo vai Nanh Đen: [x, y] nhìn từ mặt ngoài. */
const SHIELD: [number, number][] = [[-0.36, 0.56], [-0.5, 0.36], [-0.5, -0.2], [-0.26, -0.62], [0.26, -0.62], [0.5, -0.2], [0.5, 0.36], [0.36, 0.56]];
/** Nanh Đen: lợn chiến giáp than đen, bờm gai cháy, khiên đỏ treo bản lề ở vai phải, vai trái giáp gai; bản lề là vùng ngắt. */
const nanhDen = species({
  hex: 0xff5a1c, idle: 1.35, reach: 1.4,
  bones: { body: ['', 0, 1.72, 0.12], head: ['body', 0, 1.86, -0.78], jaw: ['head', 0, 1.52, -0.98], 'ear*': ['head', 0.3, 2.22, -0.86], shield: ['body', 0.88, 2.28, -0.8], tail: ['body', 0, 1.95, 1.12], 'f1*': ['body', 0.46, 1.52, -0.48], 'f2*': ['f1*', 0.58, 0.9, -0.34], 'f3*': ['f2*', 0.55, 0.36, -0.52], 'h1*': ['body', 0.42, 1.55, 0.72], 'h2*': ['h1*', 0.56, 0.98, 0.5], 'h3*': ['h2*', 0.5, 0.42, 0.84] },
  legs: [['f1', 'f2', 'f3', 0, 0.5], ['h1', 'h2', 'h3', 0.55, 0.05]], gait: { stride: 2.3, duty: 0.58, lift: 0.24, bob: 0.03, sway: 0.045, lean: 0.05, toe: 0.5 },
  carve(s, g) {
    const DARK = 0x33262a, HIDE2 = 0x46302c, T = { face: [0x1f1f25, 0x2d2e36, 0x3a3b44], edge: [0x938575, 0x5e6670, 0x5e6670], side: 0x141317 };
    s.on('body').sweep(DARK, [[0, 1.74, -1.0, 0.4, 0.44], [0, 1.88, -0.68, 0.66, 0.72], [0, 1.92, -0.28, 0.76, 0.8], [0, 1.8, 0.24, 0.66, 0.66], [0, 1.76, 0.72, 0.6, 0.58], [0, 1.8, 1.06, 0.4, 0.4], [0, 1.84, 1.2, 0.1]], { n: 14, steps: 2, flute: 0.05, even: true });
    // Giáp lưng: phiến than xếp từ vai xuống mông
    for (let i = 0; i < 7; i++) { const z = -0.72 + i * 0.27, r = [0.68, 0.78, 0.78, 0.72, 0.65, 0.58, 0.46][i], y0 = [1.92, 1.95, 1.92, 1.84, 1.8, 1.79, 1.81][i]; for (const j of [-1.55, -0.85, 0.85, 1.55]) { if (Math.abs(j) > 1 && i > 0 && i < 3) continue; const x = Math.sin(j), c = Math.cos(j); s.slab([x * r * 0.97, y0 + c * r, z], [x * 0.09, c * -0.06 - 0.05 - Math.abs(x) * 0.12, 0.4], [x, c, -0.12], 0.62 - i * 0.03, 0.085, i * 7 + Math.round(j * 2) + 9, T); } s.slab([0, y0 + r * 1.0, z], [0, 0.02 - i * 0.012, 0.4], [0, 1, -0.2], 0.56, 0.09, i + 50, T); }
    // Bờm gai than lõi cháy dọc sống lưng
    for (let i = 0; i < 9; i++) { const z = -0.92 + i * 0.17, h = 0.24 + Math.sin(sat((i + 1) / 7) * Math.PI) * 0.3, x = (i % 2 ? 1 : -1) * 0.1, y = i < 1 ? 2.4 : 2.57 - Math.max(0, i - 3) * 0.055; s.sweep((t) => (t > 0.45 ? hot(0xff5210, 0.3 + t * 1.2) : 0x1f1d22), [[x, y - 0.1, z, 0.1, 0.05], [x * 1.4, y + h * 0.55, z + 0.1, 0.075, 0.035], [x * 1.7, y + h, z + 0.28, 0.006]], { n: 5, steps: 1, flat: true, even: true }); }
    s.both((k) => {
      for (let i = 0; i < 4; i++) { const z = -0.35 + i * 0.36; s.leaf(i % 2 ? DARK : HIDE2, [0.56 - i * 0.03, 1.55, z], [0.03, -0.42 - rnd(i, k) * 0.14, 0.12], [1, 0, 0.1], 0.36, 0.09, 0x231b1e, 0.2); }
      vein(s, [[0.55, 1.42, -0.55], [0.7, 1.6, -0.3], [0.64, 1.42, 0.0], [0.66, 1.62, 0.3], [0.6, 1.45, 0.6]], 0.022); vein(s, [[0.3, 2.3, -0.86], [0.42, 2.05, -0.95], [0.46, 1.8, -0.92], [0.38, 1.6, -0.94]], 0.02);
      s.box(0x4a2b22, 0.09, 0.09, 0.95, [0.66, 1.62, 0.3], [0, 0.08, 0], RUST);
    });
    s.on('tail').sweep(DARK, [[0, 1.98, 1.1, 0.07], [0, 1.9, 1.3, 0.05], [0.03, 1.6, 1.42, 0.04], [0, 1.36, 1.4, 0.075], [0, 1.16, 1.36, 0.006]], { n: 5, steps: 1 });
    // Đòn vai: đòn ngang và bản lề sáng (vùng ngắt), khiên đỏ đinh tán
    s.on('body').sweep(IRON, [[-0.66, 2.5, -0.52, 0.06], [-0.4, 2.67, -0.5, 0.065], [0, 2.74, -0.5, 0.07], [0.55, 2.66, -0.56, 0.065], [0.88, 2.5, -0.78, 0.06]], { n: 6, steps: 1, flat: true, even: true });
    s.sweep(IRON, [[0.55, 2.02, -0.62, 0.06], [0.74, 2.05, -0.74, 0.06], [0.88, 2.06, -0.78, 0.055]], { n: 5, steps: 1, flat: true, even: true });
    g.on('body').lathe([[0.1, 2.12], [0.12, 2.17], [0.12, 2.39], [0.1, 2.44]], 8, [0xff9a60, 0xffffff, 0xff9a60], [0.88, 0, -0.8]); s.rod(WORN, 0.14, 0.09, [0.88, 2.08, -0.8], [0, 0, 0], 8, IRON); s.rod(WORN, 0.14, 0.09, [0.88, 2.48, -0.8], [0, 0, 0], 8, IRON);
    const at: P3 = [0.99, 1.98, -0.16], rot: P3 = [0, Math.PI / 2 + 0.06, 0]; s.on('shield').panel(SHIELD, 0.09, at, rot, 0x33343c, WORN, 0.15, true, 0.06); s.trim(SHIELD, 0.08, 0.052, at, rot, IRON);
    s.box(IRON, 0.07, 0.1, 0.26, [0.96, 2.2, -0.7], [0, 0.35, 0], WORN); s.box(IRON, 0.07, 0.1, 0.26, [0.96, 2.36, -0.7], [0, 0.35, 0], WORN);
    s.at(at, rot, () => { for (const [x, y] of [[-0.34, 0.48], [0.34, 0.48], [-0.45, 0.06], [0.45, 0.06], [-0.26, -0.53], [0.26, -0.53]]) s.bolt(WORN, 0.035, 0.03, [x, y, 0.05]); // Quạt lò như trên vai boss
      s.gem(hot(0xff5a14, 1.1), 0.3, 0.3, 0, [0, 0, 0.085], [0, 0, 0], 10); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, c = (r: number, d: number): P3 => [Math.cos(a + d) * r, Math.sin(a + d) * r, 0.1]; s.quad(c(0.07, 0), c(0.3, -0.02), c(0.3, 0.42), c(0.09, 0.7), i % 2 ? RUST : 0x3a2a26); } s.hoop(IRON, 0.29, 0.07, 0.06, [0, 0, 0.08], [Math.PI / 2, 0, 0], 10); s.bolt(WORN, 0.09, 0.06, [0, 0, 0.09]); });
    for (let i = 0; i < 3; i++) s.on('body').slab([-0.62 - i * 0.1, 2.5 - i * 0.24, -0.72], [-0.16, -0.2, 0.62], [-0.8 - i * 0.1, 0.65 - i * 0.25, -0.15], 0.6, 0.11, 60 + i, T);
    for (let i = 0; i < 3; i++) s.sweep((t) => (t > 0.6 ? WORN : 0x26252b), [[-0.78, 2.3 - i * 0.05, -0.5 + i * 0.24, 0.085], [-0.98, 2.44 - i * 0.05, -0.52 + i * 0.27, 0.055], [-1.12, 2.66 - i * 0.07, -0.5 + i * 0.3, 0.005]], { n: 5, steps: 1, flat: true, even: true });
    // Đầu: sọ nêm, má giáp, mõm đai thép, nanh sọc
    s.on('head').sweep(HIDE2, [[0, 1.9, -0.66, 0.4, 0.46], [0, 1.9, -0.95, 0.42, 0.44], [0, 1.82, -1.18, 0.34, 0.34], [0, 1.7, -1.4, 0.22, 0.23], [0, 1.62, -1.62, 0.2, 0.19]], { n: 12, steps: 1, flute: 0.05, even: true });
    s.drum(IRON, 0.225, 0.16, [0, 1.615, -1.6], [Math.PI / 2, 0, 0], 12, WORN); s.drum(0x5a3a33, 0.19, 0.06, [0, 1.62, -1.695], [Math.PI / 2, 0, 0], 10); s.both(() => s.gem(BLACK, 0.045, 0.06, 0.012, [0.075, 1.625, -1.727]));
    for (let i = 0; i < 3; i++) s.slab([0, 1.86 + i * 0.13, -1.52 + i * 0.2], [0, 0.17, 0.27], [0, 1, -0.75], 0.3 + i * 0.1, 0.06, i + 80, T);
    s.on('jaw').sweep(DARK, [[0, 1.5, -0.92, 0.24, 0.14], [0, 1.43, -1.2, 0.2, 0.1], [0, 1.42, -1.46, 0.13, 0.07], [0, 1.44, -1.54, 0.06]], { n: 8, steps: 1 }); s.gem(LAVA, 0.13, 0.03, 0.0, [0, 1.515, -1.3], [Math.PI / 2, 0, 0]);
    s.both((k) => {
      s.on('head').gem(BLACK, 0.13, 0.075, 0.05, [0.255, 1.955, -1.2], [0, -0.75, 0.32]); g.on('head').gem(0xffffff, 0.085, 0.038, 0.035, [0.27, 1.95, -1.24], [0, -0.75, 0.32]);
      s.sweep(0x231b1e, [[0.05, 1.98, -1.34, 0.045], [0.2, 2.04, -1.26, 0.07, 0.06], [0.38, 2.17, -1.06, 0.05], [0.48, 2.3, -0.86, 0.01]], { n: 6, steps: 1, flat: true }); s.slab([0.34, 1.94, -1.02], [0.1, -0.32, 0.12], [1, 0.1, -0.4], 0.34, 0.06, 90 + k, T);
      s.on('ear').leaf(0x5a3e37, [0.26, 2.2, -0.9], [0.27, 0.34, 0.08], [0.45, 0.1, -0.9], 0.3, 0.07, HIDE2, 0.12); s.on('head');
      s.rod(IRON, 0.115, 0.13, [0.235, 1.56, -1.42], [0, 0, Math.PI / 2], 8, WORN);
      s.sweep((t) => (t > 0.5 ? BONE : Math.floor(t * 8) % 2 ? OCHRE : BLACK), [[0.26, 1.56, -1.42, 0.09], [0.45, 1.55, -1.5, 0.088], [0.6, 1.68, -1.58, 0.075], [0.65, 1.92, -1.62, 0.05], [0.56, 2.18, -1.58, 0.005]], { n: 7, steps: 2, even: true });
      s.on('jaw').sweep(BONE, [[0.12, 1.47, -1.42, 0.035], [0.15, 1.56, -1.47, 0.028], [0.13, 1.66, -1.47, 0.004]], { n: 5, steps: 1 }); s.on('head').sweep(BONE, [[0.13, 1.56, -1.32, 0.03], [0.14, 1.47, -1.32, 0.004]], { n: 4, steps: 1 });
      // Chân: bắp nổi, ống giáp, vòng thép
      s.limb(DARK, 'f1', 'f2', 'f3', [[0.27, 0.34], [0.25, 0.28], 0.17, 0.145, 0.125], { n: 8, flute: 0.06 }); s.limb(DARK, 'h1', 'h2', 'h3', [[0.27, 0.38], [0.27, 0.34], 0.18, 0.135, 0.12], { n: 8, flute: 0.06 }, 0.03);
      s.on('f1').slab([0.72, 1.3, -0.5], [0.05, -0.36, 0.06], [1, 0, -0.45], 0.42, 0.07, 33, T); s.on('f2'); for (let i = 0; i < 2; i++) s.slab([0.6, 0.86 - i * 0.2, -0.5 - i * 0.06], [0.0, -0.26, -0.05], [0.25, 0.1, -1], 0.32 - i * 0.03, 0.055, 40 + i, T);
      cuff(s, [0.555, 0.45, -0.48], 0.135, 0.1, [0.3, 0, 0], IRON, 0, 8); s.on('h2').slab([0.6, 0.92, 0.4], [0.0, -0.3, 0.12], [0.35, 0.2, -1], 0.3, 0.055, 45, T); cuff(s, [0.505, 0.5, 0.78], 0.125, 0.1, [-0.5, 0, 0], IRON, 0, 8);
      hoof(s, 'f3', 0.17); hoof(s, 'h3', 0.165);
    });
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
const A = new THREE.Vector3();

export const SPECIES: Record<string, SpeciesDef> = { thiet_giac_n1: heoXeng, thiet_giac_n2: teTe, thiet_giac_v1: phuXi, thiet_giac_v2: mayDuc, thiet_giac_e: nanhDen };
