import * as THREE from 'three';
import { forge } from './tuat_giap';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, Hull, Limb, lit, mix, ramp, Rig, rnd, TAU, v3, type Carve, type Knot } from './ngo_khung';

/** Tuất · Tam Thủ Lôi Khuyển: chó canh cổng lông than, vòng cổ đồng, xích sắt; hai đầu bên khoá dưới chụp giáp tới khi sang pha 2. */
const FUR = 0x262a34, FUR2 = 0x363c4a, PALE = 0x525a6c, SKIN = 0x1c1e26, COAL = 0x25252b, ROCK = 0x41424b, IRON = 0x53535a, WORN = 0x938575, BLACK = 0x111218, OCHRE = 0xe79715, BRONZE = 0x7a4f28, GOLD = 0xb8894a, GILT = 0xf0c070, COPPER = 0xa8562a, CERAMIC = 0xc9bda6;
export const PAW = 0.4;
/** Tâm hộp sọ ba đầu ở tư thế gốc. */
export const HEADS: Record<'M' | 'L' | 'R', XYZ> = { M: [0, 4.0, -2.75], L: [-1.55, 3.72, -2.35], R: [1.55, 3.72, -2.35] };
export function tuatModel() {
  const rig = new Rig(), C = carver('tuat');
  rig.bone('body', [0, 2.7, 1.25]); rig.bone('chest', [0, 2.7, -0.2], 'body');
  rig.bone('neckM', [0, 2.95, -1.45], 'chest'); rig.bone('neckM1', [0, 3.5, -2.1], 'neckM'); rig.bone('headM', [0, 3.92, -2.45], 'neckM1'); rig.bone('jawM', [0, 3.72, -2.75], 'headM');
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    const O = HEADS[n]; rig.bone('neck' + n, [k * 0.72, 3.0, -1.15], 'chest'); rig.bone('neck' + n + '1', [k * 1.2, 3.35, -1.65], 'neck' + n); rig.bone('head' + n, [O[0], O[1] - 0.06, O[2] + 0.25], 'neck' + n + '1'); rig.bone('jaw' + n, [O[0], O[1] - 0.24, O[2]], 'head' + n);
    rig.bone('dome' + n, [k * 0.95, 3.15, -1.2], 'chest'); rig.bone('dom2' + n, [k * 1.15, 3.0, -1.35], 'chest'); rig.bone('cap' + n, [k * 0.5, 2.25, -2.1], 'chest'); rig.bone('pet' + n, [k * 0.55, 3.75, 0.1], 'chest');
  }
  for (const n of ['M', 'L', 'R'] as const) for (const k of [-1, 1]) rig.bone('ear' + n + (k < 0 ? 0 : 1), [HEADS[n][0] + k * 0.3, HEADS[n][1] + 0.35, HEADS[n][2] + 0.1], 'head' + n);
  rig.bone('shoulders', [0, 2.92, -1.32], 'chest');
  rig.bone('coil', [0, 3.55, 0.1], 'chest'); rig.bone('cell', [0, 2.2, -1.95], 'chest'); rig.bone('bib', [0, 2.9, -1.95], 'chest'); rig.bone('gem', [0, 3.72, -3.1], 'headM');
  for (let i = 0; i < 3; i++) rig.bone('yoke' + i, [[-1.2, 0, 1.2][i], 3.05, [-1.3, -1.95, -1.3][i]], 'chest');
  const TL: XYZ[] = [[0, 2.95, 2.1], [0, 3.15, 2.75], [0, 3.1, 3.45], [0, 2.8, 4.1], [0, 2.4, 4.7]]; TL.forEach((p, i) => rig.bone('tail' + i, p, i ? 'tail' + (i - 1) : 'body')); rig.bone('hang0', [-0.95, 2.95, -1.75], 'chest'); rig.bone('hang1', [0.95, 2.95, -1.75], 'chest');
  const front = (k: number) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 0.85, 2.65, -1.25], [k * 1.0, 1.6, -0.82], [k * 1.0, PAW, -1.12]], [0, 0, 1]), hind = (k: number) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.55, 2.7, 1.4], [k * 0.84, 1.8, 0.85], [k * 0.82, 1.12, 1.8], [k * 0.82, PAW, 1.52]], [0, 0, -1]);
  const legs = [front(-1), front(1), hind(-1), hind(1)];
  for (let i = 0; i < 6; i++) rig.bone('arc' + i, [0, 0, 0]);

  const T = new Hull([[0, 2.85, 2.25, 0.1], [0, 2.82, 2.0, 0.58, 0.52], [0, 2.76, 1.45, 0.8, 0.78], [0, 2.7, 0.65, 0.72, 0.7], [0, 2.62, -0.15, 0.98, 0.98], [0, 2.62, -0.9, 1.2, 1.22], [0, 2.75, -1.5, 1.05, 1.08], [0, 2.85, -1.9, 0.62, 0.66], [0, 2.88, -2.05, 0.02]]);
  const spirits = new Clay(rig, C), skin = new Clay(rig, C), gear = new Clay(rig, C), dome = new Clay(rig, C), late = new Clay(rig, C), vein = new Clay(rig, C), eye = new Clay(rig, C), weak = new Clay(rig, C), arc = new Clay(rig, C);
  const torso = skin.chain(['body', 'chest'], 0.6, true); torso.sweep(FUR, T.knots, [1, 0, 0], 14, 2, 0.06);
  const TUFT = [ramp(SKIN, FUR2, PALE), ramp(BLACK, FUR, FUR2), ramp(SKIN, 0x2f3542, 0x6b7488)];
  for (const k of [-1, 1]) {
    const ch = skin.on('chest', true), bd = skin.on('body', true);
    ch.rock(FUR2, [k * 0.86, 2.72, -1.12], [0.46, 0.88, 0.62], [0.15, 0, k * -0.12], 3); ch.rock(FUR, [k * 0.45, 2.35, -1.68], [0.44, 0.62, 0.42], [0.2, 0, k * 0.2], 5); bd.rock(FUR2, [k * 0.6, 2.7, 1.45], [0.44, 0.82, 0.72], [-0.3, 0, k * -0.05], 7); bd.rock(FUR, [k * 0.56, 2.2, 1.0], [0.36, 0.5, 0.46], [0.2, 0, 0], 8);
    for (let i = 0; i < 4; i++) { const z = -0.55 + i * 0.34; torso.sweep(FUR2, [[k * 0.7, 3.35, z, 0.09], [k * (1.02 - i * 0.07), 2.75, z + 0.08, 0.12], [k * 0.8, 2.1, z - 0.02, 0.09], [k * 0.35, 1.7, z - 0.1, 0.02]], [0, 1, 0], 6, 2); }
    // Lông vai, ức, bụng, đùi
    for (let i = 0; i < 9; i++) { const q = rnd(i, k), t = 0.8 - (i % 3) * 0.055, a = k * (0.75 + Math.floor(i / 3) * 0.42); const p = T.at(t, a, 0.02), n = T.out(t, a); ch.lock([p.x, p.y, p.z], [n.x * 0.35, n.y * 0.35 - 0.2, 1], 0.75 + q * 0.3, 0.2, [n.x * 0.15, -0.25, 0], TUFT[i % 3], [n.y, -n.x, 0], 0.45, 5); }
    for (let i = 0; i < 6; i++) { const z = -1.3 + i * 0.36; ch.lock([k * (0.35 + (i % 2) * 0.2), 1.72 + i * 0.05, z], [k * 0.12, -0.8, 0.7], 0.5, 0.15, [0, 0.1, 0.2], TUFT[i % 3], [1, 0, 0], 0.5, 5); bd.lock([k * 0.92, 2.8 - (i % 3) * 0.32, 1.2 + Math.floor(i / 3) * 0.4], [k * 0.12, -0.55, 0.8], 0.55, 0.16, [0, -0.15, 0], TUFT[(i + 1) % 3], [0, 0.7, 0.7], 0.4, 5); }
  }
  // Bờm dựng sau gáy làm vai nở, lọn ngắn xen kẽ các chóp dài xuôi về lưng.
  for (const k of [-1, 1]) {
    const mane = skin.on('chest');
    for (let i = 0; i < 12; i++) {
      const d = i / 11, x = k * (0.1 + d * 1.31), y = 3.96 - d * d * 0.811, v = rnd(i, k) * 0.241;
      mane.sweep(TUFT[(i + 1) % 3], [[x * 0.64, y - 0.72, -1.612, 0.15], [x * 0.79, y - 0.104, -1.371, 0.26],
        [x, y + 0.176, -0.986, 0.235], [x * 1.167, y + 0.279 + v, -0.742, 0.161],
        [x * 1.37, y + 0.752 - d + v, -0.093, 0.003]], [1, 0, 0], 8, 3, 0.255);
    }
  }
  // Sống lưng: phiến than xếp lớp
  for (let i = 0; i < 9; i++) { const t = 0.72 - i * 0.066, b = i < 5 ? 'chest' : 'body'; for (const j of i > 1 && i < 5 ? [-1, 1] : [-1, 0, 1]) { const p = T.xyz(t, j * 0.42, 0.05), n = T.nor(t, j * 0.42); skin.on(b, true).slab(p, [n[0] * 0.2, 0.32 - Math.abs(j) * 0.12, 0.62], n, j ? 0.48 : 0.56, 0.09, i * 5 + j, [COAL, ROCK, 0x353b49]); } }

  // Ba đầu sói: cùng một khuôn, đầu giữa to hơn và có hàm pin
  const mkHead = (n: 'M' | 'L' | 'R', s: number) => {
    const O = HEADS[n], P = (x: number, y: number, z: number): XYZ => [O[0] + x * s, O[1] + y * s, O[2] + z * s], K = (x: number, y: number, z: number, r: number, h = r): Knot => [...P(x, y, z), r * s, h * s], hb = 'head' + n, jb = 'jaw' + n;
    const coat = n === 'M' ? skin : spirits;
    const h = coat.on(hb), j = coat.on(jb), g = eye.on(hb);
    // Hộp sọ rộng, gốc mõm sâu, mũi ướt. Để hở vùng lõi trong họng.
    h.sweep(FUR, [K(0, 0.02, 0.67, 0.24), K(0, 0.08, 0.23, 0.665, 0.604),
      K(0, 0.07, -0.26, 0.614, 0.531), K(0, 0, -0.7, 0.427, 0.32),
      K(0, -0.038, -1.08, 0.387, 0.239), K(0, -0.035, -1.31, 0.33, 0.189),
      K(0, -0.045, -1.446, 0.194, 0.11), K(0, -0.031, -1.51, 0.01)], [1, 0, 0], 16, 3, 0.038);
    h.ball(0x13121b, P(0, 0.06, -1.401), [0.243 * s, 0.146 * s, 0.136 * s], [0.19, 0, 0], 14);
    h.sweep(0x121122, [K(0, -0.21, -0.04, 0.34, 0.17), K(0, -0.213, -0.81, 0.365, 0.093),
      K(0, -0.198, -1.22, 0.31, 0.074), K(0, -0.16, -1.406, 0.052)], [1, 0, 0], 11);
    j.sweep(FUR, [K(0, -0.325, 0.14, 0.403, 0.244), K(0, -0.446, -0.38, 0.363, 0.197),
      K(0, -0.48, -0.858, 0.31, 0.124), K(0, -0.45, -1.217, 0.228, 0.119), K(0, -0.433, -1.357, 0.022)], [1, 0, 0], 13, 3);
    j.sweep(0x261936, [K(0, -0.27, 0, 0.29, 0.1), K(0, -0.305, -0.53, 0.29, 0.097),
      K(0, -0.38, -1.08, 0.215, 0.055), K(0, -0.36, -1.26, 0.01)], [1, 0, 0], 10);
    vein.on(jb).sweep(0xffffff, [K(0, -0.21, -0.02, 0.205), K(0, -0.235, -0.53, 0.184, 0.072),
      K(0, -0.31, -0.93, 0.119, 0.054), K(0, -0.322, -1.121, 0.015)], [1, 0, 0], 9);
    for (const k of [-1, 1]) {
      h.ball(0x040309, P(k * 0.117, 0.079, -1.51), [0.076 * s, 0.046 * s, 0.04 * s], [0, 0, k * 0.42], 9);
      // Hốc mắt khoét sâu, mí xếch hẹp dần ở hai đầu.
      h.ball(0x070811, P(k * 0.425, 0.161, -0.625), [0.252 * s, 0.157 * s, 0.127 * s], [0, -k * 0.47, k * 0.48]);
      g.sweep(0x145dff, [K(k * 0.234, 0.052, -0.817, 0.004), K(k * 0.346, 0.088, -0.789, 0.039, 0.031),
        K(k * 0.447, 0.144, -0.754, 0.053, 0.036), K(k * 0.541, 0.213, -0.697, 0.027),
        K(k * 0.611, 0.296, -0.621, 0.002)], [0, 1, 0], 8, 2);
      g.sweep(0xf2ffff, [K(k * 0.339, 0.085, -0.814, 0.003), K(k * 0.425, 0.137, -0.788, 0.022),
        K(k * 0.508, 0.189, -0.738, 0.003)], [0, 1, 0], 6, 2);
      h.sweep(SKIN, [K(k * 0.299, 0.021, -0.758, 0.022), K(k * 0.456, 0.053, -0.713, 0.056),
        K(k * 0.587, 0.16, -0.612, 0.049), K(k * 0.787, 0.218, -0.367, 0.003)], [0, 1, 0], 7, 3);
      // Dải lông mày đổ bóng trên mắt, ba nếp gấp dọc sống mũi.
      h.sweep(FUR, [K(k * 0.113, 0.074, -0.991, 0.061), K(k * 0.309, 0.216, -0.805, 0.138, 0.122),
        K(k * 0.511, 0.389, -0.574, 0.168, 0.14), K(k * 0.689, 0.474, -0.203, 0.092),
        K(k * 1.071, 0.615, 0.21, 0.002)], [0, 1, 0], 9, 3, 0.18);
      for (let i = 0; i < 3; i++) {
        const z = -0.766 - 0.156 * i, y = 0.183 - 0.034 * i;
        h.sweep(FUR2, [K(k * 0.019, y, z, 0.035), K(k * 0.192, y - 0.021, z, 0.077),
          K(k * 0.385, y - 0.185, z + 0.138, 0.012)], [0, 0, 1], 6, 2);
      }
      // Lè mép để lộ lợi tối quanh gốc nanh, hai răng dài bẻ cong về sau.
      h.sweep(0x401522, [K(k * 0.149, -0.193, -1.373, 0.044), K(k * 0.266, -0.23, -1.202, 0.091),
        K(k * 0.338, -0.176, -0.905, 0.063), K(k * 0.35, -0.244, -0.48, 0.043)], [0, 1, 0], 7, 3);
      const enamel = ramp(0x774e38, 0xdebc89, 0xffefca);
      for (let i = 0; i < 7; i++) {
        const z = -1.354 + i * 0.158, x = k * (i ? 0.25 + Math.min(i, 4) * 0.021 : 0.105);
        const L = i === 1 ? 0.548 : i === 4 ? 0.28 : 0.136 + 0.041 * Math.sin(i * 5);
        const r = i === 1 ? 0.105 : i === 4 ? 0.076 : 0.061;
        h.sweep(enamel, [K(x, -0.182, z, r), K(x * 1.073, -0.223 - L * 0.251, z - 0.025, r * 0.848),
          K(x * 1.08, -0.221 - L * 0.676, z + 0.01, r * 0.552), K(x, -0.209 - L, z + 0.138, 0.001)], [1, 0, 0], 8, 3);
        const l = i === 1 ? 0.374 : 0.145;
        if (i < 6) j.sweep(enamel, [K(x * 0.94, -0.398, z + 0.133, r * 0.91),
          K(x, -0.376 + l * 0.563, z + 0.059, r * 0.572), K(x, -0.376 + l, z + 0.142, 0.002)], [1, 0, 0], 7, 2);
      }
      const e = coat.on('ear' + n + (k < 0 ? 0 : 1));
      e.sweep(FUR, [K(k * 0.38, 0.341, 0.151, 0.224, 0.166), K(k * 0.49, 0.601, 0.153, 0.231, 0.126),
        K(k * 0.727, 1.057, 0.212, 0.135, 0.089), K(k * 0.976, 1.398, 0.316, 0.003)], [1, 0, 0], 9, 3);
      e.sweep(0x362137, [K(k * 0.398, 0.434, 0.027, 0.11, 0.069), K(k * 0.508, 0.67, 0.049, 0.154, 0.055),
        K(k * 0.861, 1.242, 0.239, 0.008)], [1, 0, 0], 7, 3);
      // Bờm hai lớp, vệt lông cong từ má ôm vòng tới gáy.
      for (let i = 0; i < 9; i++) {
        const y = 0.274 - i * 0.112, d = 0.138 * Math.sin(i * 27.3);
        h.sweep(TUFT[i % 3], [K(k * 0.311, y * 0.4, -0.68, 0.086), K(k * 0.552, y, -0.38, 0.171, 0.158),
          K(k * 0.706, y * 1.21 - 0.153, -0.061, 0.163), K(k * (0.79 + d), y * 1.34 - 0.099, 0.329, 0.109),
          K(k * (1.041 + d), y * 1.68 - 0.292 + d, 0.811, 0.003)], [0, 1, 0], 8, 3, 0.225);
      }
      for (let i = 0; i < 6; i++) {
        const x = k * (0.068 + i * 0.088), z = -0.567 + i * 0.094, d = Math.sin(i * 4) * 0.083;
        h.sweep(TUFT[(i + 1) % 3], [K(x * 0.6, 0.222, z, 0.071), K(x, 0.471, z + 0.124, 0.176),
          K(x * 1.26, 0.656 + d, z + 0.513, 0.154), K(x * 1.42, 0.723, z + 0.834, 0.084),
          K(x * 1.76, 0.926 + d, z + 1.141, 0.004)], [1, 0, 0], 7, 3, 0.19);
      }
    }
  };
  mkHead('M', 1.14); mkHead('L', 0.931); mkHead('R', 0.931);
  // Lõi đồng nằm sâu trong hàm, trồi ra khi lộ điểm yếu.
  coreDisc(weak.on('gem'), 0.5, [0, 3.72, -3.12], [0, 0.12, -1]); gear.on('gem').tor(GOLD, 0.52, 0.06, [0, 3.72, -3.08], [0, 0.12, -1], 20); gear.on('gem').tor(IRON, 0.6, 0.05, [0, 3.72, -3.02], [0, 0.12, -1], 20); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; gear.on('gem').cyl(COPPER, 0.05, 0.05, 0.3, [Math.cos(a) * 0.56, 3.72 + Math.sin(a) * 0.56, -2.98], [0, 0, 1], 6); }

  // Cổ và bờm lông
  const nk = (names: string[], h: Hull, tuft: number, L: number) => { const c = (names[0] === 'chest' ? skin : spirits).chain(names, 0.32); c.sweep(FUR, h.knots, [1, 0, 0], 11, 2, 0.08); for (let i = 0; i < tuft; i++) { const t = 0.12 + ((i % 6) / 6) * 0.75, a = -2.4 + (Math.floor(i / 6) / Math.max(1, Math.ceil(tuft / 6) - 1)) * 4.8 + (i % 2) * 0.35, p = h.at(t, a, -0.02), n = h.out(t, a); c.lock([p.x, p.y, p.z], [n.x * 0.75, n.y * 0.5 - 0.25, n.z * 0.3 + 0.72], L * (0.8 + rnd(i, 3) * 0.5), 0.19, [0, -0.25, 0.1], TUFT[i % 3], [n.y, -n.x, 0.1], 0.42, 5); } };
  const NM = new Hull([[0, 2.75, -1.1, 0.85, 1.0], [0, 3.15, -1.65, 0.7, 0.8], [0, 3.6, -2.15, 0.55, 0.62], [0, 3.95, -2.5, 0.44, 0.48], [0, 4.05, -2.65, 0.1]], [0, 0.7, 0.7]); nk(['chest', 'neckM', 'neckM1', 'headM'], NM, 38, 0.74);
  for (const [n, k] of [['L', -1], ['R', 1]] as const) nk(['neck' + n, 'neck' + n + '1', 'head' + n], new Hull([[k * 0.62, 2.85, -1.0, 0.5, 0.55], [k * 0.95, 3.15, -1.4, 0.5, 0.52], [k * 1.28, 3.45, -1.78, 0.43, 0.45], [k * 1.5, 3.68, -2.12, 0.37, 0.4], [k * 1.55, 3.72, -2.25, 0.08]], [0, 0.7, 0.7]), 18, 0.55);

  // Chân sói, vòng đồng, bàn chân vuốt thép
  legs.forEach((l, i) => {
    const k = i % 2 ? 1 : -1, fr = i < 2, n = l.names, c = skin.chain(n, 0.16, true), x = k * (fr ? 1.0 : 0.82), z = fr ? -1.12 : 1.52, F = n[n.length - 1];
    if (fr) c.sweep(FUR, [[k * 0.82, 2.9, -1.2, 0.511, 0.66], [k * 0.9, 2.3, -1.08, 0.5, 0.539], [k * 0.99, 1.68, -0.88, 0.36, 0.411], [k * 1.0, 1.25, -0.96, 0.302, 0.325], [k * 1.0, 0.8, -1.05, 0.22, 0.24], [k * 1.0, 0.42, -1.12, 0.26, 0.28]], [1, 0, 0], 9, 2, 0.08);
    else c.sweep(FUR, [[k * 0.55, 2.9, 1.45, 0.32, 0.56], [k * 0.7, 2.35, 1.18, 0.4, 0.58], [k * 0.83, 1.84, 0.93, 0.31, 0.4], [k * 0.83, 1.45, 1.35, 0.22, 0.26], [k * 0.82, 1.12, 1.76, 0.19, 0.23], [k * 0.82, 0.75, 1.66, 0.18, 0.2], [k * 0.82, 0.42, 1.52, 0.24, 0.26]], [1, 0, 0], 9, 2, 0.08);
    for (let q = 0; q < 5; q++) c.lock(fr ? [x + k * 0.12 * (q % 2), 2.15 - q * 0.26, -0.72 + (q % 2) * 0.05] : [k * 0.86, 2.25 - q * 0.2, 1.25 + q * 0.13], [k * 0.1, -0.7, 0.7], 0.42, 0.13, [0, 0, 0.15], TUFT[q % 3], [1, 0, 0], 0.5, 5);
    const S = new Hull(fr ? [[x, 1.5, -0.88, 0.26], [x, 0.9, -1.03, 0.22], [x, 0.45, -1.12, 0.26]] : [[x, 1.1, 1.75, 0.2], [x, 0.75, 1.64, 0.19], [x, 0.45, 1.54, 0.23]], [0, 0, -1]), sb = gear.on(n[fr ? 1 : 2]);
    sb.cuff(S, 0.28, 0.88, 0.107, 0x332936, GOLD, { n: 12, rimR: 0.04, studs: 0 }); sb.cuff(S, 0.423, 0.727, 0.119, 0x49342f, GILT, { n: 12, rimR: 0.016, studs: 6, stud: WORN });
    const f = skin.on(F); f.rock(FUR, [x, 0.27, z - 0.12], [0.512, 0.374, 0.53], [0.15, 0, 0], 31, 0.06); f.rock(BLACK, [x, 0.09, z + 0.02], [0.3, 0.1, 0.34], [0, 0, 0], 33, 0.05, 0);
    for (let q = 0; q < 4; q++) { const u = q - 1.5, tx = x + u * 0.298, tz = z - 0.61 + Math.abs(u) * 0.07; f.rock(FUR2, [tx, 0.17, tz], [0.176, 0.214, 0.292], [0.1, -u * 0.12, 0], 35 + q, 0.05, 0); skin.on(F).sweep(ramp(0x3a3a40, 0x9a968c, 0xf0ead8), [[tx, 0.2, tz - 0.12, 0.118, 0.129], [tx + u * 0.03, 0.22, tz - 0.3, 0.085, 0.091], [tx + u * 0.05, 0.12, tz - 0.44, 0.035, 0.04], [tx + u * 0.06, 0.005, tz - 0.621, 0.003]], [1, 0, 0], 6, 2); }
    const vb = vein.chain(n, 0.16), V: XYZ[] = fr ? [[x + k * 0.27, 2.45, -1.2], [x + k * 0.32, 2.1, -1.05], [x + k * 0.24, 1.85, -1.1], [x + k * 0.25, 1.6, -0.9]] : [[k * 1.05, 2.6, 1.4], [k * 1.13, 2.25, 1.15], [k * 1.14, 1.95, 1.2], [k * 1.05, 1.6, 1.15]]; vb.wire(V.map(v3), (u) => 0.03 * (1 - u) + 0.008, 0xffffff, 4);
  });

  // Vòng cổ đồng của đầu giữa, khuyên và xích thõng; yếm ngực đồng
  const cu = gear.on('neckM'); cu.cuff(NM, 0.28, 0.56, 0.183, 0x302730, GOLD, { n: 18, rimR: 0.055, studs: 0 }); cu.cuff(NM, 0.35, 0.499, 0.198, 0x433335, GILT, { n: 18, rimR: 0.02 }); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; cu.put(new THREE.OctahedronGeometry(0.1), GILT, NM.xyz(0.45, a, 0.2), [a, 0, 0]); }
  { const p = NM.xyz(0.45, Math.PI, 0.22); cu.tor(IRON, 0.2, 0.05, [p[0], p[1] - 0.16, p[2] - 0.05], [0.2, 0, 1], 16, 5); }
  for (const [b, k] of [['hang0', -1], ['hang1', 1]] as const) gear.on(b).links([[k * 0.72, 3.25, -1.95], [k * 0.98, 2.7, -1.95], [k * 1.05, 2.15, -1.85], [k * 1.0, 1.7, -1.8]], 0.13, 0.04, IRON);
  const bib = gear.on('bib'); bib.patch((u, v) => { const a = (u - 0.5) * 2, w = mix(0.3, 0.82, v ** 0.7); return new THREE.Vector3(Math.sin(a * 1.2) * w, 1.72 + v * 1.1 + Math.abs(a) * 0.1, -2.16 - 0.12 * Math.sin(v * 3) + a * a * 0.42); }, 6, 4, (_, v) => v < 0.28 ? 0x473630 : 0x302834, { inside: [0, 2.4, -1], rim: GILT, rimR: 0.035, t: 0.07, back: BLACK });
  bib.sweep(GILT, [[0.14, 2.72, -2.4, 0.04], [-0.08, 2.44, -2.42, 0.06, 0.03], [0.1, 2.42, -2.42, 0.06, 0.03], [-0.1, 2.08, -2.36, 0.005]], [1, 0, 0], 5, 1);

  // Đuôi xích và chĩa điện
  const tail = gear.chain(['tail0', 'tail1', 'tail2', 'tail3', 'tail4'], 0.12); tail.links(TL.map((p, i) => (i ? p : [0, 2.9, 1.9])) as XYZ[], 0.2, 0.062, IRON); gear.on('body').cuff(new Hull([[0, 2.86, 1.95, 0.24], [0, 2.95, 2.25, 0.2]]), 0.1, 0.9, 0.05, BRONZE, GOLD, { n: 10, rimR: 0.035 });
  { const e = gear.on('tail4'), v = vein.on('tail4'), o = TL[4]; e.rock(IRON, o, 0.28, [0, 0, 0], 41, 0.05); for (let i = 0; i < 9; i++) { const y = 1 - (2 * (i + 0.5)) / 9, r = Math.sqrt(1 - y * y), a = i * 2.4, d: XYZ = [Math.cos(a) * r, y, Math.sin(a) * r]; e.sweep(WORN, [[o[0] + d[0] * 0.2, o[1] + d[1] * 0.2, o[2] + d[2] * 0.2, 0.09], [o[0] + d[0] * 0.56, o[1] + d[1] * 0.56, o[2] + d[2] * 0.56, 0.004]], [0.3, 0.9, 0.1], 5, 1); } v.tor(0xffffff, 0.29, 0.035, o, [0, 1, 0.4], 16, 4); v.tor(0xffffff, 0.29, 0.03, o, [1, 0.2, 0], 16, 4); }

  // Pha 1: hai chụp giáp khoá đầu bên, khoá đồng và vạch cảnh báo
  for (const [n, k] of [['L', -1], ['R', 1]] as const) {
    const O: XYZ = [k * 0.98, 3.12, -1.3], f = (u: number, v: number) => { const a = u * TAU, r = Math.sin(v * 1.5); return new THREE.Vector3(O[0] + k * (0.2 + Math.cos(v * 1.5) * 0.42) + k * Math.cos(a) * r * 0.16, O[1] + Math.sin(a) * r * 0.62, O[2] - 0.05 + Math.cos(a) * r * 0.66 * k); };
    const a = dome.on('dome' + n), b = dome.on('dom2' + n);
    for (let q = 0; q < 4; q++) (q % 2 ? a : b).patch((u, v) => f((q + u * 0.97) / 4, 0.12 + v * 0.88), 3, 4, q % 2 ? ROCK : 0x4a4f5c, { inside: O, rim: GOLD, rimR: 0.028, t: 0.06, back: BLACK });
    const c: XYZ = [k * 1.62, 3.12, -1.35]; b.tor(OCHRE, 0.3, 0.05, [k * 1.52, 3.12, -1.35], [k, 0, 0], 18); b.box(BRONZE, [0.16, 0.4, 0.36], [c[0], c[1] - 0.05, c[2]]); b.tor(GILT, 0.14, 0.035, [c[0], c[1] + 0.2, c[2]], [1, 0, 0], 12); b.cyl(BLACK, 0.05, 0.05, 0.04, [c[0] + k * 0.09, c[1] - 0.05, c[2]], [k, 0, 0], 8);
    for (let i = 0; i < 3; i++) a.sweep(WORN, [[k * (1.1 + i * 0.16), 3.66 - i * 0.12, -1.3 + i * 0.1, 0.09], [k * (1.28 + i * 0.2), 4.0 - i * 0.18, -1.15 + i * 0.1, 0.004]], [0, 0, 1], 5, 1);
  }

  // Hai giáp vai vỡ viền vàng và các mảnh kim loại chĩa ra ngoài.
  const mantle = late.on('shoulders');
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = k * (1.14 + i * 0.173), y = 3.04 - 0.213 * i;
      mantle.patch((u, v) => {
        const a = (u - 0.5) * 3.21, tip = Math.pow(1 - Math.abs(u * 2 - 1), 4);
        return new THREE.Vector3(x + k * (0.504 + 0.24 * v) * Math.cos(a),
          y + 0.344 - v * (0.468 + 0.231 * tip), -1.21 + 0.816 * Math.sin(a));
      }, 10, 3, i % 2 ? 0x183461 : 0x5679a2, { inside: [x, y, -1.21], rim: 0xbde3ff, rimR: 0.036, t: 0.091, back: BLACK });
      mantle.sweep(ramp(0x22407e, 0x81b7dc, 0xecfcff), [[x + k * 0.498, y + 0.08, -1.43, 0.156],
        [x + k * 0.706, y + 0.31, -1.414, 0.118], [x + k * 0.822, y + 0.65, -1.36, 0.004]], [0, 0, 1], 6, 2);
    }
  }

  // Pha 2: cuộn dây sét trên lưng, bốn sứ cách điện, hai cánh che lõi (điểm yếu pha 2)
  const co = late.on('coil'), y0 = 3.5; co.cyl(IRON, 0.62, 0.54, 0.22, [0, y0 + 0.08, 0.1], [0, 1, 0], 14); co.tor(OCHRE, 0.58, 0.04, [0, y0 + 0.16, 0.1], [0, 1, 0], 18, 4); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78, p: XYZ = [Math.cos(a) * 0.62, 0, 0.1 + Math.sin(a) * 0.62]; for (let j = 0; j < 3; j++) co.cyl(CERAMIC, 0.13 - j * 0.02, 0.1 - j * 0.02, 0.09, [p[0], y0 + 0.2 + j * 0.13, p[2]], [0, 1, 0], 9); co.cyl(COPPER, 0.04, 0.03, 0.5, [p[0], y0 + 0.42, p[2]], [0, 1, 0], 6); }
  for (let i = 0; i < 6; i++) co.tor(i % 2 ? COPPER : 0xc06a34, 0.55 - Math.abs(i - 2.5) * 0.05, 0.075, [0, y0 + 0.32 + i * 0.2 + (i > 2 ? 0.0 : 0), 0.1], [0, 1, 0], 18, 5); co.tor(GOLD, 0.34, 0.12, [0, y0 + 1.62, 0.1], [0, 1, 0], 18, 6); co.cyl(IRON, 0.12, 0.09, 0.4, [0, y0 + 1.45, 0.1], [0, 1, 0], 8); co.ball(GILT, [0, y0 + 1.75, 0.1], 0.16);
  coreDisc(weak.on('coil'), 0.52, [0, y0 + 0.82, -0.52], [0, 0.15, -1]); co.tor(GOLD, 0.54, 0.06, [0, y0 + 0.82, -0.5], [0, 0.15, -1], 20); for (const k of [-1, 1]) coreDisc(weak.on('coil'), 0.4, [k * 0.58, y0 + 0.8, 0.15], [k, 0.1, 0]); vein.on('coil').cyl(0xffffff, 0.36, 0.3, 1.1, [0, y0 + 0.8, 0.1], [0, 1, 0], 10);
  for (const [n, k] of [['petL', -1], ['petR', 1]] as const) { const p = late.on(n); p.patch((u, v) => { const a = u * 2.35; return new THREE.Vector3(k * Math.sin(a) * 0.72, y0 + 0.2 + v * 1.1, 0.12 - Math.cos(a) * (0.76 - v * 0.12)); }, 5, 3, (_, v) => (v < 0.3 ? 0x5e3b20 : ROCK), { inside: [0, y0 + 0.7, 0.1], rim: GILT, rimR: 0.03, t: 0.06, back: BLACK }); p.bolt(GILT, [k * 0.35, y0 + 0.85, -0.6], [k * 0.4, 0, -1], 0.06); }
  // Pha 3: gông đồng chung cho ba cổ (ba đoạn, gãy khi chết), tụ điện dưới cổ (điểm yếu pha 3)
  for (let s = 0; s < 3; s++) { const y = late.on('yoke' + s), at = (u: number) => -2.0 + ((s + 0.02 + u * 0.96) / 3) * 4.0, f = (u: number, v: number) => { const a = at(u), r = 1 + 0.05 * Math.sin(v * Math.PI); return new THREE.Vector3(Math.sin(a) * 1.72 * r, 2.62 + v * 0.62 - Math.cos(a) * 0.14, -1.0 - Math.cos(a) * 1.2 * r); }; y.patch(f, 8, 2, (_, v) => (v < 0.5 ? 0x453237 : 0x281f28), { inside: [0, 2.9, -1.0], rim: GILT, rimR: 0.05, t: 0.09, back: 0x3a2a1c }); for (let i = 0; i < 3; i++) { const p = f((i + 0.5) / 3, 0.5), a = at((i + 0.5) / 3); y.put(new THREE.OctahedronGeometry(0.15), i === 1 ? GILT : COPPER, [p.x + Math.sin(a) * 0.1, p.y, p.z - Math.cos(a) * 0.1], [0, a, 0], [1, 1.3, 0.7]); } const e = f(0.5, 0), a = at(0.5); y.tor(IRON, 0.18, 0.05, [e.x + Math.sin(a) * 0.1, e.y - 0.14, e.z - Math.cos(a) * 0.1], [Math.cos(a), 0, Math.sin(a)], 14); if (s !== 1) y.links([[e.x, e.y - 0.3, e.z], [e.x * 1.12, e.y - 0.75, e.z + 0.1], [e.x * 1.15, e.y - 1.25, e.z + 0.25]], 0.14, 0.042, IRON); }
  { const d: XYZ = [0, -0.18, -1], c = (q: number, x = 0, y = 0): XYZ => [x, 2.2 + d[1] * q + y, -2.0 + d[2] * q], ce = late.on('cell'); ce.cyl(IRON, 0.66, 0.6, 0.55, c(0), d, 18); ce.tor(OCHRE, 0.65, 0.05, c(0.1), d, 22); ce.tor(GOLD, 0.56, 0.075, c(0.3), d, 22); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; ce.bolt(GILT, c(0.24, Math.cos(a) * 0.62, Math.sin(a) * 0.62), d, 0.045); } for (const k of [-1, 1]) { for (let j = 0; j < 3; j++) ce.cyl(CERAMIC, 0.14 - j * 0.02, 0.11 - j * 0.02, 0.1, c(0.05, k * (0.7 + j * 0.13), 0.1 + j * 0.05), [k, 0.4, 0], 9); } coreDisc(weak.on('cell'), 0.53, c(0.3), d); for (const [n, k] of [['capL', -1], ['capR', 1]] as const) late.on(n).patch((u, v) => { const a = v * Math.PI, r = 0.62 * u; const p = c(0.42 + (1 - u) * 0.1, k * Math.sin(a) * r, Math.cos(a) * r); return new THREE.Vector3(...p); }, 2, 10, 0x381624, { inside: [0, 2.2, -1], rim: GILT, rimR: 0.028, t: 0.05, back: BLACK }); }

  // Mạch điện trên thân và tia sét nhảy (mỗi tia một xương, quay quanh trục của nó để đổi dáng)
  const crack = (c: Carve, h: Hull, t: number, a: number, dt: number, da: number, n: number, s: number) => { const P = Array.from({ length: n + 1 }, (_, i) => h.at(t + dt * i, a + da * i + (i % 2 ? 0.16 : -0.1) + (rnd(i, s) - 0.5) * 0.2, 0.03)); c.wire(P, (u) => 0.03 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) + 0.006, 0xffffff, 4); };
  const vb = vein.chain(['body', 'chest'], 0.6); for (const k of [-1, 1]) { crack(vb, T, 0.66, k * 1.5, -0.045, k * 0.05, 9, 3 + k); crack(vb, T, 0.7, k * 2.2, -0.05, k * -0.02, 8, 7 + k); crack(vb, T, 0.3, k * 1.1, -0.03, k * 0.1, 6, 12 + k); }
  for (let i = 0; i < 6; i++) { const P: THREE.Vector3[] = [], n = 9; for (let j = 0; j <= n; j++) { const e = Math.sin((j / n) * Math.PI); P.push(new THREE.Vector3((rnd(i, j, 1) - 0.5) * 0.42 * e, (rnd(i, j, 2) - 0.5) * 0.42 * e, j / n)); } arc.on('arc' + i).wire(P, (u) => 0.05 * (0.5 + Math.sin(u * Math.PI) * 0.6), 0xffffff, 4); for (const j of [3, 6]) arc.on('arc' + i).wire([P[j], P[j].clone().add(new THREE.Vector3((rnd(i, j, 4) - 0.5) * 0.6, (rnd(i, j, 5) - 0.5) * 0.6, 0.1)), P[j].clone().add(new THREE.Vector3((rnd(i, j, 6) - 0.5) * 0.9, (rnd(i, j, 7) - 0.5) * 0.9, 0.17))], (u) => 0.025 * (1 - u) + 0.003, 0xffffff, 4); }
  forge(rig, late, vein);
  const ghost = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.64, metalness: 0.13, emissive: 0x163fa8 });
  ghost.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float rim = 1. - abs(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance *= .17 + 4.1 * rim * rim;
    `);
  };
  const mats = { ghost, eyes: lit(1.8), vein: glow(0x4a9cff, 1), weak: lit(0.4), arc: glow(0x9cc8ff, 2.2) };
  const m = { spirits: spirits.skin(ghost), skin: skin.skin(), gear: gear.skin(), dome: dome.skin(), late: late.skin(), vein: vein.skin(mats.vein), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), arc: arc.skin(mats.arc) };
  return { rig, legs, mats, m };
}
