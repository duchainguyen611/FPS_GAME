import * as THREE from 'three';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, FIRE, flameMat, Hull, Limb, lit, mix, ramp, Rig, rnd, TAU, v3, type Carve, type Knot } from './ngo_khung';

/** Ngọ · Thiên Mã Phần Thiên: ngựa chiến than đen, giáp đồng mỏ, bờm lửa và đôi bánh xe mặt trời. Nặn ở tư thế đứng bốn chân. */
const HIDE = 0x3b2c2b, FLESH = 0x54403a, COAL = 0x25252b, ROCK = 0x41424b, IRON = 0x53535a, WORN = 0x938575, RUST = 0x805137, BLACK = 0x141318, OCHRE = 0xe79715, BRONZE = 0x7a4a26, GOLD = 0xb8833f, GILT = 0xf0b45e, RED = 0x7c1d1a, BONE = 0xd8c9a4;
export const HOOF = 0.5;
export function ngoModel() {
  const rig = new Rig(), C = carver('ngo'), clock = { value: 0 };
  rig.bone('body', [0, 2.8, 1.15]); rig.bone('chest', [0, 2.85, -0.25], 'body'); rig.bone('neck', [0, 3.1, -1.3], 'chest'); rig.bone('neck2', [0, 3.95, -1.95], 'neck'); rig.bone('head', [0, 4.72, -2.4], 'neck2'); rig.bone('jaw', [0, 4.28, -2.42], 'head');
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    rig.bone('ear' + n, [k * 0.24, 4.98, -2.35], 'head'); rig.bone('mane' + n, [k * 0.05, 3.9, -1.75], 'neck2'); rig.bone('low' + n, [k * 0.05, 3.2, -1.15], 'neck'); rig.bone('pe' + n, [k * 0.95, 3.2, -1.35], 'chest');
    rig.bone('wheel' + n, [k * 1.5, 3.45, 0.75]); rig.bone('cloth' + n, [k * 0.95, 3.15, 0.6], 'body'); rig.bone('bk' + n, [k * 0.5, 1.7, 0.5], 'body'); rig.bone('rib' + n, [k * 1.05, 3.05, -1.0], 'chest'); rig.bone('ribb' + n, [k * 1.35, 2.95, 0.1], 'rib' + n);
    for (let i = 0; i < 4; i++) rig.bone('sh' + n + i, [k * 0.55, 3.75 - (i > 2 ? 0.1 : 0), [-1.0, -0.2, 0.75, 1.6][i]], i < 2 ? 'chest' : 'body');
  }
  rig.bone('hair', [0, 4.0, -1.95], 'neck2'); rig.bone('hairH', [0, 4.8, -2.4], 'head'); rig.bone('hairN', [0, 3.3, -1.3], 'neck'); rig.bone('maneH', [0, 4.8, -2.4], 'head'); rig.bone('heart', [0, 2.12, -1.8], 'chest'); rig.bone('lamp', [0, 1.7, 0.55], 'body');
  rig.bone('tail', [0, 3.3, 2.15], 'body'); rig.bone('tail1', [0, 2.75, 2.85], 'tail'); rig.bone('tail2', [0, 1.95, 3.2], 'tail1'); rig.bone('tailF', [0, 3.2, 2.3], 'tail');
  rig.bone('coal', [0, 0, 0]);
  const front = (k: number) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 0.72, 2.6, -1.2], [k * 0.78, 1.5, -1.32], [k * 0.78, HOOF, -1.2]], [0, 0, -1]);
  const hind = (k: number) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.62, 2.8, 1.45], [k * 0.84, 2.0, 0.98], [k * 0.82, 1.32, 1.85], [k * 0.82, HOOF, 1.62]], [0, 0, -1]);
  const legs = [front(-1), front(1), hind(-1), hind(1)]; for (const l of legs) rig.bone('fl' + l.names[0][0], [rig.at[l.names[0][0] + 'F'].x, 0.35, rig.at[l.names[0][0] + 'F'].z], l.names[0][0] + 'F');
  rig.bone('ember', [0.82, 0.3, 1.24], 'dF'); rig.bone('capA', [0.82 - 0.36, 0.3, 1.3], 'dF'); rig.bone('capB', [0.82 + 0.36, 0.3, 1.3], 'dF');

  const T = new Hull([[0, 3.02, 2.4, 0.12], [0, 3.0, 2.1, 0.7, 0.62], [0, 2.92, 1.45, 1.0, 0.98], [0, 2.86, 0.7, 0.92, 0.88], [0, 2.78, -0.1, 1.02, 1.06], [0, 2.84, -0.9, 1.1, 1.16], [0, 2.9, -1.5, 0.86, 0.96], [0, 2.92, -1.85, 0.4, 0.5], [0, 2.92, -1.98, 0.02]]);
  const NK = new Hull([[0, 2.75, -1.05, 0.75, 1.05], [0, 3.3, -1.5, 0.58, 0.9], [0, 3.85, -1.85, 0.46, 0.72], [0, 4.4, -2.15, 0.38, 0.56], [0, 4.75, -2.38, 0.33, 0.42], [0, 4.95, -2.5, 0.05]], [0, 0.6, 0.8]);
  const skin = new Clay(rig, C), hair = new Clay(rig, C), shell = new Clay(rig, C), wheel = new Clay(rig, C), vein = new Clay(rig, C), eye = new Clay(rig, C), fire = new Clay(rig, C), weak = new Clay(rig, C), sun = new Clay(rig, C);
  const torso = skin.chain(['body', 'chest'], 0.7, true), neck = skin.chain(['chest', 'neck', 'neck2', 'head'], 0.4, true);
  torso.sweep(HIDE, T.knots, [1, 0, 0], 16, 2, 0.05); neck.sweep(HIDE, NK.knots, [1, 0, 0], 12, 2, 0.08);
  for (const k of [-1, 1]) {
    const ch = skin.on('chest', true), bd = skin.on('body', true);
    ch.rock(HIDE, [k * 0.44, 2.5, -1.62], [0.48, 0.66, 0.46], [0.2, 0, k * 0.2], 3); ch.rock(FLESH, [k * 0.8, 2.86, -1.12], [0.42, 0.86, 0.6], [0.25, 0, k * -0.08], 5); ch.rock(HIDE, [k * 0.78, 2.3, -0.8], [0.36, 0.5, 0.5], [0.4, 0, 0], 6);
    bd.rock(FLESH, [k * 0.66, 2.86, 1.45], [0.5, 0.86, 0.78], [-0.35, 0, k * -0.06], 7); bd.rock(HIDE, [k * 0.6, 2.35, 1.0], [0.4, 0.55, 0.5], [0.2, 0, 0], 8);
    for (let i = 0; i < 4; i++) { const z = -0.45 + i * 0.36; torso.sweep(FLESH, [[k * 0.72, 3.55, z, 0.1], [k * 1.02, 2.95, z + 0.08, 0.13], [k * 0.86, 2.3, z - 0.02, 0.1], [k * 0.4, 1.86, z - 0.1, 0.02]], [0, 1, 0], 6, 2); }
    // Gân cổ nối ức lên hàm
    neck.sweep(FLESH, [[k * 0.5, 2.9, -1.75, 0.12], [k * 0.44, 3.4, -2.05, 0.17], [k * 0.3, 3.95, -2.28, 0.13], [k * 0.22, 4.3, -2.42, 0.03]], [1, 0, 0], 7, 2, 0.1);
  }

  // Đầu: u dọc sọ từ đỉnh đầu tới mõm, w nhô lên trán.
  const H = (x: number, u: number, w: number): XYZ => [x, 4.74 - 0.6 * u + 0.8 * w, -2.36 - 0.8 * u - 0.6 * w], hd = (x: number, u: number, w: number, r: number, h = r): Knot => [...H(x, u, w), r, h];
  const SK = new Hull([hd(0, -0.24, 0, 0.12), hd(0, 0, 0, 0.36, 0.38), hd(0, 0.4, 0.02, 0.44, 0.42), hd(0, 0.85, -0.02, 0.33, 0.34), hd(0, 1.3, -0.07, 0.27, 0.27), hd(0, 1.64, -0.1, 0.29, 0.25), hd(0, 1.84, -0.13, 0.2, 0.19), hd(0, 1.9, -0.13, 0.02)], [0, 0.8, -0.6]);
  const head = skin.on('head', true), jaw = skin.on('jaw', true), smooth = skin.on('head');
  head.sweep(HIDE, SK.knots, [1, 0, 0], 12, 2, 0.05);
  jaw.sweep(HIDE, [hd(0, 0.12, -0.42, 0.28, 0.2), hd(0, 0.55, -0.56, 0.3, 0.2), hd(0, 1.05, -0.68, 0.22, 0.13), hd(0, 1.45, -0.72, 0.21, 0.13), hd(0, 1.64, -0.71, 0.12, 0.08), hd(0, 1.68, -0.7, 0.01)], [1, 0, 0], 10, 2);
  jaw.sweep(0x6e2a22, [hd(0, 0.2, -0.36, 0.18, 0.1), hd(0, 0.8, -0.5, 0.17, 0.08), hd(0, 1.35, -0.58, 0.13, 0.05), hd(0, 1.5, -0.6, 0.01)], [1, 0, 0], 8, 2);
  smooth.sweep(0x2a0f10, [hd(0, 0.35, -0.3, 0.26, 0.12), hd(0, 1.0, -0.3, 0.21, 0.08), hd(0, 1.62, -0.3, 0.17, 0.06), hd(0, 1.7, -0.3, 0.01)], [1, 0, 0], 8, 2);
  vein.on('jaw').ball(0xffffff, H(0, 0.32, -0.34), [0.17, 0.12, 0.16]);
  for (const k of [-1, 1]) {
    const f = (c: Carve, hex: number, p: Knot[], side: XYZ = [0, 1, 0], n = 8, flute = 0) => c.sweep(hex, p.map(([x, u, w, r, h]) => hd(k * x, u, w, r, h)), side, n, 2, flute);
    head.rock(FLESH, H(k * 0.3, 0.32, -0.26), [0.2, 0.36, 0.42], [-0.6, 0, k * 0.1], 11); // gò má tròn
    f(smooth, BLACK, [[0.34, 0.26, 0.22, 0.05], [0.39, 0.5, 0.12, 0.19, 0.14], [0.35, 0.9, 0.0, 0.05]]);
    f(eye.on('head'), 0xffffff, [[0.44, 0.34, 0.2, 0.008], [0.485, 0.42, 0.165, 0.05, 0.05], [0.49, 0.55, 0.1, 0.075, 0.07], [0.455, 0.7, 0.045, 0.045, 0.05], [0.4, 0.84, 0.01, 0.006]]);
    f(head, FLESH, [[0.2, 0.98, 0.16, 0.03], [0.42, 0.7, 0.22, 0.09], [0.51, 0.4, 0.33, 0.11], [0.46, 0.02, 0.42, 0.015]], [0, 1, 0], 7, 0.15); // chân mày dữ
    f(head, HIDE, [[0.3, 0.92, -0.08, 0.04], [0.42, 0.66, -0.08, 0.075], [0.45, 0.34, -0.02, 0.07], [0.38, 0.02, 0.04, 0.02]], [0, 1, 0], 6);
    f(head, HIDE, [[0.2, 1.42, 0.06, 0.05], [0.28, 1.6, 0.02, 0.1], [0.24, 1.78, -0.06, 0.06]], [0, 1, 0], 7); // cánh mũi
    smooth.ball(BLACK, H(k * 0.235, 1.72, 0.0), [0.07, 0.1, 0.08], [0.5, k * 0.4, 0]); eye.on('head').ball(0xff9a3a, H(k * 0.25, 1.73, 0.0), [0.045, 0.06, 0.05]);
    for (let i = 0; i < 6; i++) { const u = 1.68 - i * 0.17, x = 0.2 - (i ? 0 : 0.08) + (i > 2 ? 0.03 : 0), L = i === 1 ? 0.3 : 0.13 + rnd(i, 2) * 0.05; smooth.sweep(BONE, [hd(k * x, u, -0.29, 0.05), hd(k * x, u + 0.02, -0.29 - L * 0.6, 0.035), hd(k * x * 0.96, u - 0.02, -0.29 - L, 0.004)], [1, 0, 0], 5, 1); const l = i === 0 ? 0.26 : 0.12; skin.on('jaw').sweep(BONE, [hd(k * x * 0.86, u - 0.14, -0.62, 0.045), hd(k * x * 0.86, u - 0.12, -0.62 + l * 0.6, 0.032), hd(k * x * 0.84, u - 0.16, -0.62 + l, 0.004)], [1, 0, 0], 5, 1); }
    const e = skin.on(k < 0 ? 'earL' : 'earR', true); e.sweep(HIDE, [[k * 0.22, 4.95, -2.32, 0.1, 0.08], [k * 0.29, 5.2, -2.3, 0.15, 0.08], [k * 0.31, 5.48, -2.36, 0.09, 0.05], [k * 0.27, 5.74, -2.46, 0.005]], [1, 0, 0], 7, 2); e.sweep(BLACK, [[k * 0.24, 5.05, -2.4, 0.04], [k * 0.3, 5.25, -2.39, 0.09, 0.03], [k * 0.29, 5.55, -2.42, 0.01]], [1, 0, 0], 5, 1);
    // Giáp má: hai tấm đồng xếp lớp
    smooth.cyl(BRONZE, 0.21, 0.17, 0.1, H(k * 0.5, 0.3, -0.24), [k, 0, 0], 12); smooth.tor(GILT, 0.17, 0.03, H(k * 0.55, 0.3, -0.24), [k, 0, 0], 14, 4); smooth.bolt(GOLD, H(k * 0.57, 0.3, -0.24), [k, 0, 0], 0.06);
    for (const P of [[[0.4, -0.02, 0.18], [0.46, 0.1, 0.0], [0.5, 0.24, -0.16]], [[0.5, 0.4, -0.28], [0.44, 0.72, -0.24], [0.33, 1.05, -0.2], [0.3, 1.2, -0.02], [0.2, 1.24, 0.17]]] as XYZ[][]) smooth.wire(P.map(([x, u, w]) => v3(H(k * x, u, w))), 0.034, RUST, 5);
  }
  // Mặt nạ đồng chạy từ trán xuống mũi, gờ sống, đèn mỏ giữa trán
  smooth.plate(SK, 0.2, (u) => 0.8 - Math.abs(u - 0.5) * 0.3, -0.62, 0.62, (u, v) => 0.06 + 0.05 * (1 - Math.abs(u - 0.5) * 2) * (1 - v * 0.5), 6, 7, (u, v) => (v > 0.86 ? (Math.floor(u * 6) % 2 ? BLACK : OCHRE) : BRONZE), { rim: GILT, rimR: 0.026, t: 0.045 });
  smooth.wire([0.36, 0.5, 0.62, 0.76].map((t) => SK.at(t, 0, 0.17)), (t) => 0.05 - t * 0.03, GOLD, 6);
  { const at = H(0, 0.08, 0.6), ax: XYZ = [0, 0.12, -0.99], p = (d: number): XYZ => [at[0], at[1] + ax[1] * d, at[2] + ax[2] * d]; smooth.cyl(IRON, 0.16, 0.23, 0.3, p(-0.05), ax, 14); smooth.box(IRON, [0.16, 0.3, 0.12], H(0, 0.14, 0.42), [-0.6, 0, 0]); smooth.tor(GILT, 0.215, 0.035, p(0.1), ax, 16); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; smooth.bolt(WORN, [at[0] + Math.cos(a) * 0.23, at[1] + Math.sin(a) * 0.21, at[2] - 0.02], [Math.cos(a), Math.sin(a), 0], 0.026); } coreDisc(eye.on('head'), 0.17, p(0.105), ax, [0xffffff, 0xffe2a0, 0xffc060], 14); }
  for (const u of [0.28, 0.58]) for (const k of [-1, 1]) for (let i = 0; i < 3; i++) smooth.bolt(WORN, SK.xyz(u + i * 0.05, k * 0.5, 0.11), SK.nor(u, k * 0.5), 0.022);

  // Chân: bắp than đẽo, tấm than trước ống, vòng đồng, móng sắt nung
  legs.forEach((l, i) => {
    const k = i % 2 ? 1 : -1, fr = i < 2, J = l.names.map((n) => rig.at[n]), c = skin.chain(l.names, 0.16, true), z = fr ? -1.2 : 1.62, x = k * (fr ? 0.78 : 0.82), n = l.names, F = n[n.length - 1];
    if (fr) c.sweep(HIDE, [[J[0].x, 2.85, -1.1, 0.3, 0.42], [J[0].x, 2.45, -1.2, 0.36, 0.44], [k * 0.76, 1.95, -1.27, 0.29, 0.32], [k * 0.78, 1.52, -1.32, 0.25, 0.26], [k * 0.78, 1.2, -1.28, 0.19, 0.2], [k * 0.78, 0.8, -1.22, 0.18, 0.2], [k * 0.78, 0.55, -1.2, 0.24, 0.26], [k * 0.78, 0.4, -1.22, 0.26, 0.28]], [1, 0, 0], 9, 2, 0.08);
    else c.sweep(HIDE, [[k * 0.6, 3.0, 1.5, 0.34, 0.6], [k * 0.72, 2.5, 1.3, 0.42, 0.62], [k * 0.83, 2.02, 1.08, 0.33, 0.44], [k * 0.83, 1.65, 1.42, 0.24, 0.29], [k * 0.82, 1.33, 1.82, 0.21, 0.25], [k * 0.82, 0.98, 1.74, 0.18, 0.2], [k * 0.82, 0.65, 1.64, 0.2, 0.22], [k * 0.82, 0.42, 1.6, 0.27, 0.29]], [1, 0, 0], 9, 2, 0.08);
    // Gối và khoeo bọc sắt
    if (fr) { const kn = skin.on(n[1], true); kn.rock(IRON, [k * 0.78, 1.52, -1.42], [0.25, 0.27, 0.2], [0, 0, 0], 21, 0.06); kn.bolt(GILT, [k * 0.78, 1.52, -1.6], [0, 0, -1], 0.07); }
    else skin.on(n[2], true).rock(IRON, [k * 0.82, 1.38, 1.98], [0.22, 0.26, 0.2], [0.4, 0, 0], 23, 0.06);
    const shin = new Hull(fr ? [[k * 0.78, 1.35, -1.3, 0.2], [k * 0.78, 0.8, -1.22, 0.2], [k * 0.78, 0.55, -1.2, 0.24]] : [[k * 0.82, 1.3, 1.82, 0.21], [k * 0.82, 0.9, 1.72, 0.2], [k * 0.82, 0.58, 1.63, 0.22]], [0, 0, -1]), sb = skin.on(n[fr ? 1 : 2]);
    sb.cuff(shin, 0.12, 0.82, 0.07, BRONZE, GOLD, { n: 12, rimR: 0.035, studs: 6, stud: GILT }); sb.cuff(shin, 0.4, 0.54, 0.12, i === 3 ? OCHRE : RUST, GILT, { n: 12, rimR: 0.018 });
    for (let j = 0; j < 3; j++) for (const a of [-0.9, 0, 0.9]) { const y = fr ? 2.42 - j * 0.32 : 2.55 - j * 0.3, zc = fr ? -1.22 - j * 0.03 : 1.32 - j * 0.16, r = 0.42 - j * 0.05, s = Math.sin(a) * 0.9 + k * 0.25; skin.on(n[0], true).slab([k * (fr ? 0.74 : 0.78) + s * r, y, zc - Math.cos(a) * r * 0.9], [s * 0.05, -0.46, 0.02], [s, 0.1, -Math.cos(a)], 0.44 - j * 0.03, 0.06, i * 31 + j * 7 + a * 3, [COAL, ROCK, 0x53545e]); }
    // Móng: chụp sắt, đế, khe nung và tua lửa
    const h = skin.on(F, true); h.put(new THREE.CylinderGeometry(0.27, 0.4, 0.4, 9), 0x3a3236, [x, 0.22, z - 0.03], [0, 0, 0], [1, 1, 1.12]); h.put(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 9), IRON, [x, 0.04, z - 0.03], [0, 0, 0], [1, 1, 1.12]); skin.on(F).tor(GOLD, 0.29, 0.04, [x, 0.42, z - 0.02], [0, 1, 0], 14);
    for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU + 0.2; vein.on(F).wire([v3([x + Math.sin(a) * 0.3, 0.37, z - 0.03 - Math.cos(a) * 0.33]), v3([x + Math.sin(a + 0.1) * 0.375, 0.2, z - 0.03 - Math.cos(a + 0.1) * 0.42]), v3([x + Math.sin(a - 0.05) * 0.42, 0.07, z - 0.03 - Math.cos(a - 0.05) * 0.47])], 0.026, 0xffffff, 4); }
    const fl = fire.on('fl' + n[0][0]); for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, s = Math.sin(a), o = -Math.cos(a); fl.lock([x + s * 0.24, 0.46, z + o * 0.24], [s * 0.55, 0.75, o * 0.4 + 0.75], 0.5 + rnd(q, i) * 0.34, 0.11, [0, 0.25, 0.2], FIRE, [o, 0, -s], 0.45, 4); }
  });
  // Móng sau phải (điểm yếu pha 1): lõi nung sau hai nắp kẹp
  coreDisc(weak.on('ember'), 0.35, [0.82, 0.3, 1.2], [0.1, 0.25, -1]); weak.on('ember').tor(0xffb638, 0.36, 0.05, [0.82, 0.3, 1.19], [0.1, 0.25, -1], 18);
  for (const [n, k] of [['capA', -1], ['capB', 1]] as const) { const q = skin.on(n); q.patch((u, v) => new THREE.Vector3(0.82 + k * u * 0.4, 0.02 + v * 0.52, 1.05 + u * u * 0.24 + v * 0.05), 3, 2, IRON, { back: BLACK, inside: [0.82, 0.3, 2], rim: GOLD, rimR: 0.024, t: 0.05 }); q.bolt(GILT, [0.82 + k * 0.2, 0.3, 1.0], [0, 0, -1], 0.045); }

  // Yên thép và áo đỏ hai bên hông: có ở mọi pha
  const saddle = skin.chain(['body', 'chest'], 0.5);
  saddle.plate(T, 0.33, 0.55, -1.15, 1.15, 0.1, 10, 4, (u) => (u < 0.1 || u > 0.9 ? OCHRE : BRONZE), { rim: GILT, rimR: 0.04 }); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) saddle.bolt(WORN, T.xyz(0.36 + i * 0.053, k * 0.98, 0.17), T.nor(0.4, k * 0.98), 0.045);
  for (const [n, k] of [['clothL', -1], ['clothR', 1]] as const) {
    const q = skin.on(n), f = (u: number, v: number) => { const z = 1.5 - u * 1.75, y = 3.15 - v * (1.35 - Math.abs(u - 0.5) * 0.5); return new THREE.Vector3(k * (1.03 + Math.sin(v * 2.4) * 0.17 + Math.sin(u * 14) * 0.035 * v), y, z); };
    q.patch(f, 9, 5, (_, v) => (v > 0.8 ? 0x4d1312 : RED), { inside: [0, 2.7, 0.6], rim: GOLD, rimR: 0.03, t: 0.025, back: 0x3a0f0e, jit: 0.14 });
    const c: XYZ = [k * 1.24, 2.5, 0.62]; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; q.sweep(GILT, [[c[0], c[1] + Math.cos(a) * 0.12, c[2] + Math.sin(a) * 0.12, 0.03], [c[0] + k * 0.02, c[1] + Math.cos(a + 0.2) * 0.24, c[2] + Math.sin(a + 0.2) * 0.24, 0.035, 0.02], [c[0], c[1] + Math.cos(a + 0.35) * 0.36, c[2] + Math.sin(a + 0.35) * 0.36, 0.004]], [1, 0, 0], 5, 1); } q.tor(GILT, 0.1, 0.03, c, [1, 0, 0], 12);
  }
  // Đai hông: đai thép vạch vàng đen, khoá lò tròn dưới bụng (điểm yếu pha 2)
  const belt = skin.on('body'); belt.cuff(T, 0.4, 0.475, 0.12, COAL, GOLD, { n: 20, rimR: 0.045, studs: 12, stud: WORN });
  const by = 1.76, bz = 0.55; belt.cyl(IRON, 0.62, 0.58, 0.2, [0, by, bz], [0, -1, 0], 18); belt.tor(GOLD, 0.56, 0.07, [0, by - 0.11, bz], [0, 1, 0], 22); coreDisc(weak.on('lamp'), 0.54, [0, by - 0.12, bz], [0, -1, 0]);
  for (const [n, k] of [['bkL', -1], ['bkR', 1]] as const) { const q = skin.on(n); q.patch((u, v) => { const a = v * Math.PI, r = 0.53 * u; return new THREE.Vector3(k * Math.sin(a) * r, by - 0.2 - (1 - u) * 0.07, bz - Math.cos(a) * r); }, 2, 6, BRONZE, { back: BLACK, inside: [k * 0.2, 2.5, bz], rim: GILT, rimR: 0.022, t: 0.04 }); q.bolt(GILT, [k * 0.26, by - 0.27, bz], [0, -1, 0], 0.05); }

  // Tấm ức đồng hai nửa có mặt trời, vạch cảnh báo mép dưới; sau nó là tim lửa (điểm yếu pha 3)
  for (const [n, k] of [['peL', -1], ['peR', 1]] as const) {
    const q = skin.on(n), f = (u: number, v: number) => { const a = u * 1.42, top = 3.4 - u * 0.05, low = 2.0 + u * u * 0.85; return new THREE.Vector3(k * Math.sin(a) * 1.2, mix(low, top, v), -1.03 - Math.cos(a) * (1.1 + 0.16 * Math.sin(v * Math.PI))); };
    const lame = (v0: number, v1: number, e: number, hex: number | ((u: number, v: number) => number), nv: number) => q.patch((u, v) => { const p = f(u, mix(v0, v1, v)); p.z -= e; p.x += k * e * u; return p; }, 7, nv, hex, { back: 0x3a2c26, inside: [0, 2.8, -0.6], rim: GILT, rimR: 0.03, t: 0.06 });
    lame(0, 0.27, 0, (u) => (Math.floor(u * 7) % 2 ? BLACK : OCHRE), 1); lame(0.22, 0.5, 0.05, ROCK, 2); lame(0.45, 1, 0.1, (_, v) => (v > 0.8 ? BRONZE : 0x5b3a22), 4);
    for (let i = 0; i < 4; i++) for (const v of [0.36, 0.93]) { const p = f(0.3 + i * 0.2, v); q.bolt(WORN, [p.x + k * 0.1, p.y, p.z - 0.15 * (1 - i * 0.2)], [k * (0.2 + i * 0.25), 0, -1], 0.042); }
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 14) * TAU, s = k * Math.sin(a), o = Math.cos(a), z = -2.44, y = 2.92; q.sweep(GILT, [[s * 0.16, y + o * 0.16, z, 0.04], [s * 0.3, y + o * 0.3, z - 0.02, 0.05, 0.03], [s * 0.5, y + o * 0.5, z + 0.03, 0.004]], [1, 0, 0], 5, 1); }
    q.wire(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return new THREE.Vector3(k * Math.sin(a) * 0.25, 2.92 + Math.cos(a) * 0.25, -2.45); }), 0.03, GOLD, 5);
    if (k < 0) q.ball(GOLD, [0, 2.92, -2.44], [0.19, 0.19, 0.1]);
    // Dải khăn đỏ bay hai bên
    const r = skin.chain([k < 0 ? 'ribL' : 'ribR', k < 0 ? 'ribbL' : 'ribbR'], 0.35);
    for (let j = 0; j < 2; j++) r.patch((u, v) => new THREE.Vector3(k * (1.05 + u * 0.55 + Math.sin(u * 5 + j) * 0.12), 3.05 + j * 0.14 - u * 0.35 + (v - 0.5) * (0.3 - u * 0.12) + Math.sin(u * 6 + j * 2) * 0.1, -0.95 + u * (2.0 + j * 0.5)), 8, 1, RED, { inside: [0, 3, 0], t: 0.012, back: 0x5a1513, rim: 0x9a5a24, rimR: 0.014, jit: 0.2 });
  }
  { const d: XYZ = [0, -0.7, -0.72], c = (k: number): XYZ => [0, 2.12 + d[1] * k, -1.8 + d[2] * k], hb = skin.on('heart'); hb.cyl(IRON, 0.52, 0.64, 0.34, c(-0.12), d, 18); hb.tor(GOLD, 0.58, 0.075, c(0.06), d, 24); hb.tor(BRONZE, 0.66, 0.06, c(-0.02), d, 24); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, x = Math.cos(a) * 0.65, y = Math.sin(a) * 0.65; hb.bolt(GILT, [x, c(0)[1] + y * 0.72, c(0)[2] - y * 0.7], d, 0.04); } coreDisc(weak.on('heart'), 0.55, c(0.07), d); }
  // Xích đứt đeo cổ
  skin.on('neck').links([[-0.62, 3.2, -1.95], [-0.42, 2.95, -2.3], [0, 2.86, -2.42], [0.42, 2.95, -2.3], [0.62, 3.2, -1.95]], 0.11, 0.032, RUST); skin.on('neck').cuff(NK, 0.3, 0.4, 0.09, IRON, GOLD, { n: 14, rimR: 0.045, studs: 8, stud: WORN });

  // Vết nứt nham thạch bám mặt thân
  const crack = (c: Carve, h: Hull, t: number, a: number, dt: number, da: number, n: number, seed: number) => { const P = Array.from({ length: n + 1 }, (_, i) => h.at(t + dt * i, a + da * i + (rnd(i, seed) - 0.5) * 0.3, 0.02)); c.wire(P, (u) => 0.036 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) + 0.006, 0xffffff, 4); for (let i = 1; i < n; i += 2) c.wire([P[i], h.at(t + dt * (i + 0.4), a + da * i + 0.16 * (i % 4 > 1 ? 1 : -1), 0.03), h.at(t + dt * (i + 1.1), a + da * i + 0.27 * (i % 4 > 1 ? 1 : -1), 0.02)], (u) => 0.022 * (1 - u) + 0.004, 0xffffff, 4); };
  const vb = vein.chain(['body', 'chest'], 0.7), vn = vein.chain(['chest', 'neck', 'neck2', 'head'], 0.4);
  for (const k of [-1, 1]) { crack(vb, T, 0.56, k * 1.75, 0.02, k * 0.06, 8, 3 + k); crack(vb, T, 0.24, k * 1.3, 0.018, k * 0.09, 7, 9 + k); crack(vb, T, 0.62, k * 2.4, -0.03, k * 0.02, 7, 5 + k); crack(vb, T, 0.12, k * 0.8, 0.02, k * 0.1, 6, 17 + k); crack(vn, NK, 0.22, k * 1.5, 0.07, k * 0.06, 7, 21 + k); crack(vn, NK, 0.2, k * 2.2, 0.08, k * -0.05, 6, 25 + k); }
  legs.forEach((l, i) => { const k = i % 2 ? 1 : -1, c = vein.chain(l.names, 0.16), P: XYZ[] = i < 2 ? [[k * 1.02, 2.75, -1.35], [k * 1.13, 2.4, -1.25], [k * 1.05, 2.1, -1.4], [k * 1.04, 1.85, -1.25], [k * 1.0, 1.7, -1.35]] : [[k * 1.12, 2.7, 1.5], [k * 1.17, 2.4, 1.2], [k * 1.16, 2.15, 1.3], [k * 1.13, 1.95, 1.15], [k * 1.06, 1.7, 1.45]]; c.wire(P.map(v3), (u) => 0.035 * (1 - u) + 0.008, 0xffffff, 4); });

  // Pha 1: bờm tóc than, đuôi than và giáp phiến than trên lưng (nứt văng khi sang pha 2)
  const DARK = [ramp(0x1b1a20, 0x3a3640, 0x565060), ramp(0x141318, 0x2b2830, 0x413c48), ramp(0x201d22, 0x463f49, 0x6a6070)];
  const crest = (i: number, n: number) => { const t = 0.12 + (i / n) * 0.8; return { t, p: NK.at(t, 0, -0.1), o: NK.out(t, 0) }; };
  const manes = (put: (t: number, k: number) => Carve, hex: (i: number) => (t: number) => number, n: number, L: number, W: number, up: number) => { for (let i = 0; i < n; i++) for (const k of [-1, 0, 1]) { const { t, p, o } = crest(i + (k ? 0.5 : 0), n), q = rnd(i, k + 2, 5), len = L * (0.75 + 0.5 * q) * (0.8 + 0.4 * Math.sin(t * Math.PI)); put(t, k).lock([p.x + k * 0.16, p.y, p.z], [k * (0.45 + q * 0.2), o.y * up + 0.12, o.z + 0.55], len, W * (0.8 + 0.4 * q), [k * 0.1, -0.35 + up * 0.35, 0.25], hex(i + k + 1), [0.25, 1, k * 0.3], 0.4, 5); } };
  manes((t) => hair.on(t > 0.78 ? 'hairH' : t > 0.42 ? 'hair' : 'hairN'), (i) => DARK[(i + 3) % 3], 13, 1.15, 0.2, 0.35);
  for (let i = 0; i < 4; i++) hair.on('hairH').lock([(i - 1.5) * 0.1, 5.02, -2.5], [(i - 1.5) * 0.25, 0.1, -0.8], 0.55 + rnd(i) * 0.2, 0.11, [0, -0.75, 0.1], DARK[i % 3], [1, 0, 0], 0.4, 6);
  const tl = skin.chain(['tail', 'tail1', 'tail2'], 0.4); for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU, s = Math.sin(a), o = Math.cos(a), q = rnd(i, 8); tl.sweep(DARK[i % 3], [[s * 0.06, 3.28 + o * 0.06, 2.05, 0.09], [s * 0.16, 3.2 + o * 0.12, 2.6, 0.14, 0.09], [s * 0.3, 2.6 + o * 0.16, 3.1 + q * 0.2, 0.18, 0.09], [s * 0.36, 1.85 + q * 0.2, 3.3 + o * 0.2 + q * 0.2, 0.13, 0.06], [s * 0.3, 1.15 + q * 0.4, 3.2 + o * 0.3 + q * 0.4, 0.005]], [1, 0, 0], 6, 2, 0.12); }
  skin.on('tail').cuff(new Hull([[0, 3.28, 2.1, 0.17], [0, 3.22, 2.45, 0.2]]), 0.2, 0.9, 0.03, BRONZE, GOLD, { n: 10, rimR: 0.03 });
  for (const [n, k] of [['L', -1], ['R', 1]] as const) for (let g = 0; g < 4; g++) { const q = shell.on('sh' + n + g, true), t0 = [0.71, 0.61, 0.28, 0.16][g]; for (let r = 0; r < 2; r++) for (let j = 0; j < 3; j++) { const t = t0 - r * 0.055, a = k * (0.12 + j * 0.42) + (r % 2) * 0.08 * k, p = T.xyz(t, a, 0.07 + (2 - j) * 0.035), nn = T.nor(t, a); q.slab(p, [nn[0] * 0.1, 0.1 + nn[1] * 0.06 - j * 0.12, 0.62], nn, 0.56, 0.085, g * 17 + r * 5 + j + k, [COAL, ROCK, 0x53545e]); } if (g < 3) q.slab(T.xyz(t0, 0, 0.12), [0, 0.42, 0.5], [0, 1, -0.4], 0.42, 0.1, g + 90 + k, [ROCK, 0x53545e]); }

  // Pha 2, 3: bờm lửa, đuôi lửa, bánh xe mặt trời
  manes((t, k) => fire.on(t > 0.8 ? 'maneH' : (t > 0.42 ? 'mane' : 'low') + (k < 0 || (k === 0 && Math.round(t * 40) % 2) ? 'L' : 'R')), () => FIRE, 15, 1.75, 0.27, 0.95);
  for (let i = 0; i < 6; i++) fire.on('maneH').lock([(i - 2.5) * 0.09, 5.0, -2.42], [(i - 2.5) * 0.22, 1, 0.15], 0.8 + rnd(i, 4) * 0.5, 0.17, [0, 0.1, 0.7], FIRE, [1, 0, 0], 0.45, 6);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, s = Math.sin(a), o = Math.cos(a); fire.on('tailF').lock([s * 0.12, 3.24 + o * 0.12, 2.45], [s * 0.35, 0.18 + o * 0.35, 1], 1.7 + rnd(i, 6) * 0.9, 0.24, [0, 0.4, 0], FIRE, [o, -s, 0], 0.45, 6); }
  for (const [n, k] of [['wheelL', -1], ['wheelR', 1]] as const) {
    const at = rig.at[n].toArray() as XYZ, ax: XYZ = [k, 0, 0], w = wheel.on(n), g = sun.on(n), R = 1.5, P = (a: number, r: number, d = 0): XYZ => [at[0] + k * d, at[1] + Math.cos(a) * r, at[2] + Math.sin(a) * r];
    w.tor(BRONZE, R, 0.13, at, ax, 32, 5); w.tor(GOLD, R - 0.17, 0.055, P(0, 0, 0.05), ax, 32); w.tor(GILT, R + 0.02, 0.045, P(0, 0, 0.13), ax, 32, 4); w.cyl(IRON, 0.4, 0.34, 0.34, at, ax, 16); w.tor(GILT, 0.38, 0.05, P(0, 0, 0.14), ax, 18); w.cyl(OCHRE, 0.25, 0.22, 0.1, P(0, 0, 0.2), ax, 6); w.cyl(BLACK, 0.12, 0.12, 0.06, P(0, 0, 0.27), ax, 6);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; w.put(new THREE.BoxGeometry(0.22, 0.2, 0.26), i % 2 ? GOLD : BRONZE, P(a, R + 0.13), [a, 0, 0]); if (i % 2) w.bolt(WORN, P(a, R, 0.12), ax, 0.045); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, L = i % 2 ? 1.02 : 1.3; for (const d of [0.05, -0.05]) g.sweep(ramp(0xffe08a, 0xff9a26, 0xe8480e), [[...P(a, 0.36, d), 0.1, 0.03], [...P(a + 0.1, 0.62, d), 0.12, 0.035], [...P(a - 0.05, 0.9, d), 0.07, 0.03], [...P(a + 0.05, L, d), 0.006]], [0, 1, 0.01], 4, 2); }
    g.tor(0xff8a26, R - 0.1, 0.03, P(0, 0, 0.1), ax, 32, 4); g.tor(0xff8a26, R - 0.1, 0.03, P(0, 0, -0.1), ax, 32, 4);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, s = Math.sin(a), o = Math.cos(a); fire.on(n).lock(P(a, R + 0.08), [k * 0.05, o * 0.75 + s * 0.65, s * 0.75 - o * 0.65], 0.55 + rnd(i, 9) * 0.35, 0.13, [0, o * 0.3, s * 0.3], FIRE, [1, 0, 0], 0.5, 5); }
  }
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.25 + (i / 16) * 1.35; wheel.on('coal', true).rock([COAL, BLACK, ROCK][i % 3], [Math.cos(a) * d, 0.16 + (1.5 - d) * 0.18, Math.sin(a) * d], 0.2 + rnd(i, 4) * 0.2, [i, i * 2, 0], i, 0.2, 0); }   // vụn than khi bánh xe tan
  rig.solve(); const mats = { eyes: glow(0xffb03a), vein: glow(0xff4a12, 0.9), weak: lit(0.4), fire: flameMat(clock), sun: lit(1.5) };
  const m = { skin: skin.skin(), hair: hair.skin(), shell: shell.skin(), wheel: wheel.skin(), vein: vein.skin(mats.vein), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), fire: fire.skin(mats.fire), sun: sun.skin(mats.sun) };
  return { rig, legs, clock, mats, m };
}
export type NgoModel = ReturnType<typeof ngoModel>;
