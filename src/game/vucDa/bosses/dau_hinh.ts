import * as THREE from 'three';
import { glow, type XYZ } from '../sculpt';
import { carver, Clay, coreDisc, Hull, Limb, lit, mix, ramp, Rig, rnd, shade, TAU, v3, type Carve } from './ngo_khung';
import { handBones, sculptHand } from './ngo_nguoi';

/** Dậu · Kim Kê Phá Nhật: gà chọi thiết giáp, chiến tướng cầm trường đao lưỡi ngọc, thần điểu trắng vàng ba cặp cánh. Nặn ở thế đứng thẳng của pha hai. */
const RED = 0x9c1a12, RED2 = 0xcc3a1c, GOLD = 0xd29a3c, GILT = 0xf3cb70, BRONZE = 0x8a5a2c, BRONZE2 = 0xa8743a, STEEL = 0x4d5a5c, STEEL2 = 0x66757a, DARK = 0x33251c, TEAL = 0x1f8f86, TEAL2 = 0x146058, CREAM = 0xf2e7cf, HORN = 0xe9c46c, JADE = 0x58cfae;
export const SOLE = 0.3, HAND = 0.95;
/** Tâm mặt trời đồng trước ngực (tư thế gốc) và nửa chiều dài cán đao tới hai chỗ nắm. */
export const SUN: XYZ = [0, 3.65, -1.26], GRIP = 0.62;
export const FLOCK = 10, SHOTS = 9;
type Tone = (t: number) => number;
const NIGHT: Tone[] = [ramp(0x4a3a30, 0x7a5a3c, 0xc08a48), ramp(0x3d3a35, 0x66584a, 0xa9824c), ramp(0x54402f, 0x8a6440, 0xd09c54)];
const PLATE: Tone[] = [ramp(0x4b5548, 0x7d8460, 0xd8b768), ramp(0x57604c, 0x8c8a5c, 0xe6c983), ramp(0x434d48, 0x6e7a62, 0xc7a55a)];
const DAWN: Tone[] = [ramp(0xefe4cd, 0xf0dcb2, 0xe6a440), ramp(0xe2d5ba, 0xeccf98, 0xdb9232)];
const FLAME: Tone[] = [ramp(0xefe4cd, 0xf2dcae, 0xe99a34, 0xc93616), ramp(0xe2d5ba, 0xeecd8e, 0xe07c24, 0xb02412)];
const HACKLE: Tone[] = [ramp(0xf4ead6, 0xefdcb4, 0xd9a652), ramp(0xe6d8bd, 0xe4c890, 0xc98f3e)];

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
/** Lông vũ: phiến nhọn có sống giữa, mặt trước quay về `out`; `bend`: độ cong ở ngọn. 15 mặt tam giác khi `n` = 3. */
export function quill(c: Carve, at: XYZ, dir: XYZ, len: number, w: number, out: XYZ, tone: Tone, bend: XYZ = [0, 0, 0], n = 3, seed = 0) {
  const d = v3(dir).normalize(), o = v3(out).addScaledVector(d, -v3(out).dot(d)).normalize(), s = d.clone().cross(o), p = v3(at), e = v3(bend), L: THREE.Vector3[] = [], R: THREE.Vector3[] = [], M: THREE.Vector3[] = [], k0 = 0.93 + 0.14 * rnd(seed, len * 10, w * 9);
  for (let i = 0; i <= n; i++) { const t = i / n, h = w * (i === n ? 0 : 0.55 + 0.75 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.86)), m = p.clone().addScaledVector(d, len * t).addScaledVector(e, len * t * t); L.push(m.clone().addScaledVector(s, -h * 0.5)); R.push(m.clone().addScaledVector(s, h * 0.5)); M.push(m.addScaledVector(o, h * 0.2)); }
  const tri = (a: THREE.Vector3, b: THREE.Vector3, q: THREE.Vector3, hex: number, k: number) => { _a.copy(b).sub(a); _b.copy(q).sub(a); _c.crossVectors(_a, _b); if (_c.dot(o) * k < 0) c.triangle(a, q, b, hex); else c.triangle(a, b, q, hex); };
  for (let i = 0; i < n; i++) {
    const h = tone((i + 0.5) / n), l = shade(h, k0 * 1.07), r = shade(h, k0 * 0.9), z = shade(h, 0.72), last = i === n - 1, j = i + 1;
    tri(L[i], M[i], M[j], l, 1); tri(M[i], R[i], M[j], r, 1); tri(L[i], R[i], L[j], z, -1);
    if (!last) { tri(L[i], M[j], L[j], l, 1); tri(R[i], R[j], M[j], r, 1); tri(R[i], R[j], L[j], z, -1); }
  }
}

export function dauModel() {
  const rig = new Rig(), C = carver('dau', false), sides = [['L', -1], ['R', 1]] as const;
  rig.bone('body', [0, 2.4, 0.25]); rig.bone('chest', [0, 3.2, 0.05], 'body'); rig.bone('neck', [0, 4.55, -0.12], 'chest'); rig.bone('nec1', [0, 4.95, -0.3], 'neck'); rig.bone('head', [0, 5.3, -0.5], 'nec1'); rig.bone('jaw', [0, 5.24, -0.78], 'head'); rig.bone('comb', [0, 5.7, -0.55], 'head'); rig.bone('com1', [0, 6.0, 0.0], 'comb');
  for (const [n, k] of sides) {
    rig.bone('wat' + n, [k * 0.13, 5.12, -0.9], 'jaw'); rig.bone('gate' + n, [k * 0.6, SUN[1], SUN[2]], 'chest'); rig.bone('pad' + n, [k * 1.0, 4.55, 0], 'chest');
    for (let i = 0; i < 3; i++) { rig.bone('ir' + i + n, [k * 0.98, 4.3, 0.32], 'chest'); rig.bone('wa' + i + n, [k * 0.62, [4.5, 4.05, 3.5][i], 0.62], 'chest'); rig.bone('wb' + i + n, [k * 1.9, [4.5, 4.05, 3.5][i], 0.62], 'wa' + i + n); rig.bone('hot' + i + n, [k * 1.9, [4.5, 4.05, 3.5][i], 0.62], 'wb' + i + n); }
  }
  rig.bone('bp', [0, 3.7, -0.9], 'chest'); rig.bone('ray', SUN, 'chest'); rig.bone('hub', SUN, 'chest'); rig.bone('halo', [0, 4.7, 1.0], 'chest');
  rig.bone('belt', [0, 2.75, 0], 'body'); for (const [n, k] of sides) { rig.bone('sk' + n, [k * 0.75, 2.6, -0.1], 'belt'); rig.bone('sas' + n, [k * 0.25, 2.55, -0.8], 'belt'); rig.bone('sab' + n, [k * 0.45, 1.7, -0.95], 'sas' + n); } rig.bone('skM', [0, 2.6, -0.75], 'belt');
  const TAIL: XYZ[] = [[0, 2.15, 0.85], [0, 1.95, 1.75], [0, 1.7, 2.7], [0, 1.4, 3.7]]; TAIL.forEach((p, i) => rig.bone('tail' + i, p, i ? 'tail' + (i - 1) : 'body'));
  const legs = sides.map(([, k]) => new Limb(rig, k < 0 ? 'c' : 'd', 'body', [[k * 0.6, 2.3, 0.2], [k * 0.82, 1.6, -0.42], [k * 0.78, 0.95, 0.3], [k * 0.8, SOLE, -0.02]], [0, 0, -1]));
  const WR = (k: number): XYZ => [k * 1.62, 2.35, -0.25], arms = sides.map(([, k]) => new Limb(rig, k < 0 ? 'a' : 'b', 'chest', [[k * 1.12, 4.4, -0.08], [k * 1.52, 3.4, 0.12], WR(k)], [0, 0, 1])); arms.forEach((l, i) => handBones(rig, l, WR(i ? 1 : -1), i ? 1 : -1, HAND));
  rig.bone('dao', [0, 0, 0]); rig.bone('dao2', [0, 0, 0]); rig.bone('ring', [0, 0, 0]); rig.bone('knot', [-1, 0, 0], 'ring'); rig.bone('long', [0, 0, 0]); for (let i = 0; i < SHOTS; i++) rig.bone('phi' + i, [0, 0, 0]); for (let i = 0; i < FLOCK; i++) rig.bone('chim' + i, [0, 0, 0]);
  const both = new Clay(rig, C), night = new Clay(rig, C), dawn = new Clay(rig, C), iron = new Clay(rig, C), mail = new Clay(rig, C), war = new Clay(rig, C), dao = new Clay(rig, C), edge = new Clay(rig, C), hot = new Clay(rig, C), eye = new Clay(rig, C), weak = new Clay(rig, C), ring = new Clay(rig, C), knot = new Clay(rig, C), shot = new Clay(rig, C), flock = new Clay(rig, C), relic = new Clay(rig, C);

  // ── Thân lông: bản đồng tối (pha 1, 2) và bản trắng vàng (pha 3)
  const T = new Hull([[0, 1.7, 0.42, 0.1], [0, 1.9, 0.38, 0.55, 0.52], [0, 2.45, 0.2, 0.84, 0.78], [0, 3.15, 0.04, 1.02, 0.94], [0, 3.85, -0.06, 1.1, 0.98], [0, 4.4, -0.06, 0.9, 0.78], [0, 4.8, -0.16, 0.5, 0.5], [0, 4.92, -0.2, 0.08]], [0, 0, -1]);
  for (const [clay, base, tones] of [[night, 0x54402f, NIGHT], [dawn, 0xf6ead2, DAWN]] as const) {
    clay.chain(['body', 'chest'], 0.4, true).sweep(base, T.knots, [1, 0, 0], 12, 2, 0.04);
    const f = clay.chain(['body', 'chest'], 0.4, true);
    for (let r = 0; r < 10; r++) { const N = r > 7 ? 12 : 17; for (let i = 0; i < N; i++) { const t = 0.87 - r * 0.083, a = ((i + (r % 2) * 0.5) / N) * TAU; if (clay === night && t > 0.4 && t < 0.8 && Math.abs(Math.sin(a / 2)) < 0.52) continue; const p = T.at(t, a, 0.02), n = T.out(t, a); quill(f, [p.x, p.y, p.z], [n.x * 0.32, -1, n.z * 0.32 + 0.12], 0.72 + 0.16 * rnd(r, i), 0.33, [n.x, 0.25, n.z], tones[(r * 2 + i) % tones.length], [n.x * 0.1, 0, n.z * 0.1], 3, r * 20 + i); } }
    // Đùi phủ lông
    legs.forEach((l, i) => { const k = i ? 1 : -1, c = clay.chain(l.names.slice(0, 2), 0.18, true), H = new Hull([[k * 0.5, 2.55, 0.25, 0.42], [k * 0.62, 2.2, 0.1, 0.5, 0.56], [k * 0.78, 1.72, -0.3, 0.36, 0.4], [k * 0.82, 1.42, -0.2, 0.24, 0.26], [k * 0.8, 1.25, -0.02, 0.1]], [0, 0, -1]); c.sweep(base, H.knots, [1, 0, 0], 9, 1, 0.04); for (let r = 0; r < 4; r++) for (let q = 0; q < 8; q++) { const t = 0.24 + r * 0.15, a = ((q + (r % 2) * 0.5) / 8) * TAU, p = H.at(t, a, 0.01), n = H.out(t, a); quill(c, [p.x, p.y, p.z], [n.x * 0.35, -1, n.z * 0.35 - 0.25], 0.56, 0.32, [n.x, 0.2, n.z], tones[(r + q) % tones.length], [n.x * 0.12, 0, n.z * 0.12], 3, q + r * 9); } });
  }
  // Đuôi: chùm lông liềm (pha 1, 2) và đuôi sao chổi (pha 3)
  const tn = night.chain(['tail0', 'tail1', 'tail2'], 0.4, true); for (let i = -6; i <= 6; i++) { const u = i / 6, big = 1 - Math.abs(u) * 0.35; for (const s of [0, 1]) quill(tn, [u * 0.32, 2.15 - s * 0.12, 0.7 + s * 0.05], [u * (0.55 + s * 0.35), -0.02 - s * 0.32 - Math.abs(u) * 0.25, 1], (3.7 - s * 1.2) * big, 0.46, [u * 0.4, 1, 0.1], s ? ramp(0x6a2a1c, RED, 0xe8a04a) : i % 2 ? ramp(0x2f4a42, 0x4c7a62, 0xd9b45c) : ramp(0x2b3b3c, 0x3f6458, 0xb8924a), [u * 0.12, -0.42, 0], 5, i + s * 20); }
  const td = dawn.chain(['tail0', 'tail1', 'tail2', 'tail3'], 0.45, true); for (let i = -6; i <= 6; i++) { const u = i / 6, L = 4.5 - Math.abs(u) * 1.5 - (i % 2 ? 0.6 : 0); quill(td, [u * 0.35, 2.1 + 0.08 * (i % 2), 0.7], [u * 0.42, -0.2 - 0.08 * (i % 2), 1], L, 0.44, [u * 0.4, 1, 0.1], FLAME[Math.abs(i) % 2], [u * 0.1 + 0.06 * (i % 2 ? 1 : -1), -0.12, 0], 6, i); }

  // ── Cổ, đầu: dùng chung cả ba pha (mỏ vàng, mào đỏ)
  const N = new Hull([[0, 4.3, 0, 0.62, 0.6], [0, 4.75, -0.18, 0.5, 0.5], [0, 5.1, -0.38, 0.4, 0.4], [0, 5.4, -0.52, 0.34, 0.34]], [0, 0, -1]), nk = both.chain(['chest', 'neck', 'nec1', 'head'], 0.2, true); nk.sweep(0xe9dabb, N.knots, [1, 0, 0], 10, 2, 0.04);
  for (let r = 0; r < 6; r++) for (let i = 0; i < 12; i++) { const t = 0.94 - r * 0.15, a = ((i + (r % 2) * 0.5) / 12) * TAU, p = N.at(t, a, 0.02), n = N.out(t, a); quill(nk, [p.x, p.y, p.z], [n.x * 0.5, -1, n.z * 0.5 + 0.18], 0.62 + r * 0.07 + 0.14 * rnd(i, r), 0.27, [n.x, 0.3, n.z], HACKLE[(i + r) % 2], [n.x * 0.16, 0, n.z * 0.16], 3, i + r * 13); }
  const h = both.on('head', true), j = both.on('jaw', true), c0 = both.chain(['head', 'comb', 'com1'], 0.22, true);
  h.sweep(RED, [[0, 5.5, -0.02, 0.1], [0, 5.52, -0.16, 0.36, 0.34], [0, 5.52, -0.5, 0.41, 0.4], [0, 5.48, -0.84, 0.33, 0.31], [0, 5.44, -1.02, 0.24, 0.22], [0, 5.43, -1.08, 0.04]], [1, 0, 0], 11, 2, 0.05);
  h.sweep(ramp(0xb9782c, HORN, HORN, 0xfff0c2), [[0, 5.47, -0.9, 0.27, 0.23], [0, 5.47, -1.12, 0.235, 0.2], [0, 5.41, -1.42, 0.15, 0.14], [0, 5.26, -1.66, 0.075, 0.08], [0, 5.06, -1.75, 0.01]], [1, 0, 0], 8, 2);
  j.sweep(ramp(0xa3682a, HORN, 0xf6dc98), [[0, 5.25, -0.7, 0.2, 0.1], [0, 5.22, -1.0, 0.2, 0.09], [0, 5.19, -1.3, 0.12, 0.06], [0, 5.18, -1.5, 0.01]], [1, 0, 0], 7, 2); j.sweep(0x7c1f1a, [[0, 5.3, -0.75, 0.12, 0.03], [0, 5.3, -1.1, 0.1, 0.03], [0, 5.31, -1.32, 0.01]], [1, 0, 0], 5, 1);
  for (const [n, k] of sides) {
    h.ball(0x2a0d0b, [k * 0.31, 5.58, -0.78], [0.1, 0.13, 0.17], [0, k * 0.35, 0], 7); eye.on('head').sweep(0xffffff, [[k * 0.35, 5.56, -0.95, 0.01], [k * 0.395, 5.59, -0.85, 0.065, 0.055], [k * 0.41, 5.63, -0.73, 0.055, 0.045], [k * 0.4, 5.67, -0.63, 0.01]], [0, 1, 0], 6, 1);
    h.lock([k * 0.2, 5.7, -1.02], [k * 0.5, 0.34, 1], 0.72, 0.1, [0, 0.06, 0], ramp(0xe6b659, GOLD, GILT), [0, 1, 0], 0.6, 5); h.ball(CREAM, [k * 0.37, 5.4, -0.5], [0.07, 0.13, 0.12], [0, 0, 0], 6);
    both.on('wat' + n, true).sweep(ramp(RED2, RED, RED), [[k * 0.13, 5.2, -0.92, 0.06, 0.09], [k * 0.15, 5.02, -0.96, 0.09, 0.14], [k * 0.17, 4.76, -0.98, 0.1, 0.17], [k * 0.17, 4.6, -0.96, 0.02]], [1, 0, 0], 7, 2);
    for (let i = 0; i < 3; i++) h.lock([k * (0.25 + i * 0.05), 5.7 - i * 0.12, -0.35 + i * 0.1], [k * 0.25, 0.35 - i * 0.28, 1], 0.85 - i * 0.1, 0.13, [0, 0.12, 0], ramp(RED, 0xc8301f, RED2), [0, 1, 0], 0.5, 5);
  }
  // Mào lửa: bảy ngọn hất ra sau
  for (let i = 0; i < 7; i++) { const u = i / 6; c0.lock([0, 5.72 + 0.14 * Math.sin(u * 3), -0.98 + u * 0.92], [0, 1.15 - u * 0.75, 0.25 + u * 1.1], 0.75 + 0.95 * Math.sin(0.4 + u * 2.2), 0.24, [0, 0.1, 0.34], ramp(RED, 0xc42a1d, RED2), [1, 0, 0], 0.5, 6); }

  // ── Chân vảy vàng, cựa và vuốt lớn
  legs.forEach((l, i) => {
    const k = i ? 1 : -1, c = both.chain(l.names, 0.12, true), f = both.on(l.names[3], true), y = SOLE; c.sweep(ramp(0xb07c36, 0xd8a24a, 0xc18a3a), [[k * 0.82, 1.5, -0.32, 0.2], [k * 0.8, 1.2, 0.05, 0.16, 0.18], [k * 0.78, 0.96, 0.28, 0.19, 0.2], [k * 0.79, 0.65, 0.14, 0.14, 0.15], [k * 0.8, 0.32, -0.01, 0.17, 0.17], [k * 0.8, 0.2, -0.02, 0.05]], [1, 0, 0], 8, 2);
    for (let q = 0; q < 4; q++) both.on(l.names[2]).tor(q % 2 ? GOLD : BRONZE, 0.17, 0.035, [k * (0.785 + q * 0.004), 0.82 - q * 0.12, 0.215 - q * 0.05], [0, 1, 0.42], 9, 4); both.on(l.names[2], true).sweep(ramp(0xcaa25a, CREAM), [[k * 0.7, 0.72, 0.3, 0.09], [k * 0.62, 0.8, 0.5, 0.07], [k * 0.58, 0.96, 0.7, 0.005]], [1, 0, 0], 5, 1);
    for (let q = -1; q <= 2; q++) { const back = q === 2, a = back ? Math.PI : q * 0.52, L = back ? 0.55 : q ? 0.82 : 0.95, s = Math.sin(a) + (back ? k * -0.2 : 0), z = -Math.cos(a), P = (r: number, h: number): XYZ => [k * 0.8 + s * L * r, h, -0.02 + z * L * r]; f.sweep(ramp(0xb98439, 0xdcaa54), [[...P(0, y - 0.05), 0.13], [...P(0.35, 0.21), 0.12], [...P(0.6, 0.16), 0.13], [...P(0.95, 0.12), 0.1], [...P(1.02, 0.12), 0.03]], [z, 0, -s], 6, 1); f.sweep(ramp(0x6a4a2c, 0xcdb183, 0xfff2d6), [[...P(0.9, 0.17), 0.09], [...P(1.14, 0.2), 0.075], [...P(1.36, 0.1), 0.04], [...P(1.42, 0.01), 0.004]], [z, 0, -s], 5, 1); }
  });

  // ── Cánh thép (pha 1 ép sườn, pha 2 thành áo choàng): ba lớp quạt quay quanh khớp vai
  for (const [n, k] of sides) {
    for (let r = 0; r < 3; r++) { const c = iron.on('ir' + r + n, true); for (let i = 0; i < 7; i++) { const u = i / 6, x = k * (0.98 + (2 - r) * 0.07 + 0.12 * Math.sin(u * 3)), len = [3.5, 2.5, 1.5][r] * (1 - 0.22 * Math.abs(u - 0.55)); quill(c, [x, 4.35 - u * 0.14, -0.32 + u * 1.05], [k * 0.1, -1, 0.16 + u * 0.24], len, 0.36, [k, 0.12, 0.28 * u], PLATE[(i + r) % 3], [k * 0.06, 0, 0.1], 4, i + r * 11); } }
    const s = iron.on('ir2' + n, true), m = iron.on('ir2' + n); s.rock(BRONZE, [k * 1.08, 4.34, 0.14], [0.34, 0.42, 0.62], [0, 0, k * -0.3], 5, 0.05); for (let i = 0; i < 5; i++) { const a = -1.15 + i * 0.58; quill(s, [k * 1.26, 4.5 + Math.cos(a) * 0.1, 0.12 + Math.sin(a) * 0.3], [k * 0.55, -0.75, Math.sin(a) * 1.1], 0.75, 0.44, [k, 0.65, Math.sin(a) * 0.4], ramp(BRONZE, BRONZE2, GILT), [0, -0.15, 0], 3, i); }
    m.tor(GOLD, 0.25, 0.05, [k * 1.42, 4.42, 0.12], [k, 0.45, 0], 14); m.ball(RED2, [k * 1.42, 4.42, 0.12], 0.13, [0, 0, 0], 8);
  }
  // ── Ba cặp cánh trắng vàng: xương cánh, lông cánh sơ cấp, thứ cấp, lông phủ
  for (const [n, k] of sides) for (let p = 0; p < 3; p++) {
    const y = [4.5, 4.05, 3.5][p], z = 0.62, S = [1.08, 1, 0.86][p], c = dawn.chain(['wa' + p + n, 'wb' + p + n], 0.3, true), X = (d: number) => k * (0.62 + d * S);
    c.sweep(0xfff3dc, [[X(-0.3), y, z, 0.16, 0.2], [X(0.3), y + 0.05, z, 0.2, 0.22], [X(1.25), y + 0.16, z, 0.15, 0.16], [X(2.1), y + 0.06, z, 0.08], [X(2.3), y, z, 0.01]], [0, 0, 1], 7, 2);
    for (let i = 0; i < 9; i++) { const u = i / 8, a = mix(-1.42, 0.12, u); quill(c, [X(1.25 + u * 0.95), y + 0.08 - 0.05 * u, z + 0.03 * (i % 2)], [k * Math.cos(a), Math.sin(a), 0.1], (1.75 + 0.45 * Math.sin(u * 2.4)) * S, 0.4 * S, [0, 0.1, -1], FLAME[i % 2], [k * 0.02, -0.16, 0.06], 5, i + p * 30); }
    for (let i = 0; i < 7; i++) quill(c, [X(0.05 + i * 0.19), y + 0.04, z + 0.02 * (i % 2)], [k * (0.05 + i * 0.03), -1, 0.08], (1.25 + 0.05 * i) * S, 0.36 * S, [0, 0, -1], FLAME[i % 2], [k * 0.08, 0, 0], 4, i + p * 41);
    for (let i = 0; i < 11; i++) { const u = i / 10, a = mix(-1.5, -0.35, u * u); quill(c, [X(0.05 + u * 2.0), y + 0.12 - 0.08 * u, z - 0.13], [k * Math.cos(a), Math.sin(a), 0.02], 0.78 * S, 0.3 * S, [0, 0.2, -1], DAWN[i % 2], [0, 0, 0.05], 3, i + p * 52); }
    const g = hot.on('hot' + p + n, true); for (let i = 0; i < 6; i++) { const u = i / 5, a = mix(-1.25, 0.1, u); quill(g, [X(1.4 + u * 0.75), y + 0.05, z - 0.06], [k * Math.cos(a), Math.sin(a), 0.02], 2.3 * S, 0.2 * S, [0, 0.1, -1], ramp(0xfff0b0, 0xffb638, 0xff5a14), [0, -0.14, 0.04], 4, i); }
  }

  // ── Giáp ngực và mặt trời đồng hai cánh nắp
  const bp = mail.on('bp'); bp.plate(T, 0.4, 0.8, -1.38, 1.38, 0.05, 9, 4, (u, v) => (Math.floor(u * 9) % 2 === Math.floor(v * 4) % 2 ? BRONZE : 0x744a2c), { rim: GOLD, rimR: 0.045, t: 0.06, back: DARK }); for (const k of [-1, 1]) bp.wire([[0.72, 4.05, -0.86], [0.8, 4.4, -0.62], [0.84, 4.66, -0.18], [0.7, 4.62, 0.35]].map(([x, y, z]) => v3([k * x, y, z])), 0.075, RED, 5);
  const [, sy, sz] = SUN, ch = both.on('chest'), axis: XYZ = [0, 0, -1]; ch.cyl(DARK, 0.6, 0.6, 0.34, [0, sy, sz + 0.12], axis, 18); ch.tor(GOLD, 0.62, 0.085, [0, sy, sz - 0.02], axis, 22, 6); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ch.bolt(GILT, [Math.cos(a) * 0.62, sy + Math.sin(a) * 0.62, sz - 0.1], axis, 0.04); }
  coreDisc(weak.on('hub'), 0.54, [0, sy, sz - 0.05], axis);
  for (const [n, k] of sides) { const g = both.on('gate' + n); g.patch((u, v) => { const a = v * Math.PI, r = u * 0.57; return new THREE.Vector3(k * Math.sin(a) * r, sy + Math.cos(a) * r, sz - 0.24 + u * u * 0.1); }, 3, 8, (u, v) => (u > 0.66 ? BRONZE : Math.floor(v * 8) % 2 ? BRONZE2 : GOLD), { rim: GILT, rimR: 0.028, t: 0.05, inside: [0, sy, 0], back: DARK }); for (let i = 0; i < 4; i++) { const a = ((i + 0.5) / 4) * Math.PI, s = Math.sin(a) * k, c = Math.cos(a); g.sweep(GILT, [[s * 0.14, sy + c * 0.14, sz - 0.31, 0.05], [s * 0.42, sy + c * 0.42, sz - 0.25, 0.006]], [0, 0, 1], 4, 1); } }
  const ry = dawn.on('ray', true); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, L = i % 2 ? 0.42 : 0.72; ry.lock([Math.cos(a) * 0.64, sy + Math.sin(a) * 0.64, sz + 0.02], [Math.cos(a), Math.sin(a), 0.12], L, 0.12, [0, 0, 0], ramp(GOLD, GILT, 0xfff2c0), [-Math.sin(a), Math.cos(a), 0], 0.4, 4); }
  const ha = hot.on('halo'); ha.tor(0xffc24a, 1.55, 0.035, [0, 4.7, 1.0], [0, 0, 1], 40, 4); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; ha.sweep(ramp(0xffe08a, 0xff7a1c), [[Math.cos(a) * 1.6, 4.7 + Math.sin(a) * 1.6, 1.0, 0.05], [Math.cos(a) * (i % 2 ? 1.85 : 2.15), 4.7 + Math.sin(a) * (i % 2 ? 1.85 : 2.15), 1.0, 0.004]], [0, 0, 1], 4, 1); }

  // ── Chiến tướng: giáp vai, đai, váy giáp, dải lụa, hai tay thiết giáp
  for (const [n, k] of sides) {
    const p = war.on('pad' + n); for (let r = 0; r < 3; r++) p.patch((u, v) => { const a = (u - 0.5) * 2.5, d = 0.05 + v * 0.75 + r * 0.32, R = 0.72 + r * 0.07; return new THREE.Vector3(k * (0.9 + Math.sin(d) * R), 4.42 + Math.cos(d) * R * 0.75 - r * 0.07, -0.05 + Math.sin(a) * R * 0.95); }, 6, 2, (u) => (Math.floor(u * 6 + r) % 2 ? STEEL : STEEL2), { inside: [k * 0.8, 4.2, 0], rim: GOLD, rimR: 0.035, t: 0.06, back: DARK });
    for (let i = 0; i < 3; i++) p.lock([k * (1.15 + i * 0.12), 4.98 - i * 0.12, -0.2 + i * 0.2], [k * 1, 0.8, 0.25 * i], 0.5, 0.12, [0, 0.14, 0], ramp(GOLD, GILT), [0, 0, 1], 0.6, 4);
    const sk = war.on('sk' + n); for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) { const a = 0.55 + i * 0.62; sk.patch((u, v) => { const g = a + (u - 0.5) * 0.66, R = 1.08 + r * 0.05 + v * 0.34; return new THREE.Vector3(k * Math.sin(g) * R, 2.72 - r * 0.42 - v * 0.62 - 0.1 * Math.sin(u * Math.PI) * v, 0.06 - Math.cos(g) * R * 0.92); }, 2, 2, (_, v) => (v > 0.5 ? STEEL : STEEL2), { inside: [0, 2.3, 0], rim: GOLD, rimR: 0.025, t: 0.04, back: DARK }); }
    const silk = war.chain(['sas' + n, 'sab' + n], 0.35), L = k < 0 ? 1.55 : 1.25; silk.patch((u, v) => new THREE.Vector3(k * (0.12 + u * (0.3 + v * 0.22) + v * 0.28), 2.6 - v * L, -1.13 - v * 0.12 + 0.05 * Math.sin(u * 8 + v * 5)), 3, 6, (u, v) => (v > 0.9 ? GILT : u < 0.34 ? TEAL2 : TEAL), { t: 0.02, inside: [0, 2, 1], back: TEAL2 });
  }
  const bt = war.on('belt'); bt.cuff(T, 0.25, 0.37, 0.2, BRONZE, GOLD, { n: 16, rimR: 0.045, studs: 0 }); const sm = war.on('skM'); for (let r = 0; r < 2; r++) sm.patch((u, v) => new THREE.Vector3((u - 0.5) * (0.62 - r * 0.1), 2.7 - r * 0.5 - v * 0.68 - 0.12 * v * (1 - Math.abs(u - 0.5) * 2), -1.08 - r * 0.02 - v * 0.14), 2, 2, r ? STEEL : STEEL2, { inside: [0, 2, 1], rim: GOLD, rimR: 0.028, t: 0.05, back: DARK });
  bt.cyl(BRONZE, 0.27, 0.24, 0.14, [0, 2.76, -1.08], axis, 14); bt.tor(GILT, 0.25, 0.04, [0, 2.76, -1.16], axis, 14); bt.ball(JADE, [0, 2.76, -1.18], 0.13, [0, 0, 0], 8);
  arms.forEach((l, i) => {
    const k = i ? 1 : -1, W = WR(k), U = new Hull([[k * 1.0, 4.55, -0.05, 0.3], [k * 1.15, 4.3, -0.05, 0.37], [k * 1.36, 3.8, 0.04, 0.29], [k * 1.52, 3.4, 0.12, 0.23], [k * 1.56, 3.1, 0.02, 0.28], [k * 1.6, 2.65, -0.14, 0.2], [W[0], W[1], W[2], 0.16]], [0, 0, -1]); war.chain(l.names, 0.16, true).sweep(0x4a3c33, U.knots, [1, 0, 0], 8, 2, 0.04);
    const a = war.on(l.names[0]), b = war.on(l.names[1]); a.cuff(U, 0.2, 0.42, 0.05, STEEL, GOLD, { n: 10, rimR: 0.035, studs: 0 }); b.cuff(U, 0.62, 0.92, 0.05, STEEL2, GOLD, { n: 10, rimR: 0.04, studs: 4, stud: GILT }); b.lock([k * 1.56, 3.35, 0.32], [0, 0.55, 1], 0.42, 0.13, [0, 0.1, 0], ramp(GOLD, GILT), [1, 0, 0], 0.6, 4);
    sculptHand(war, l, W, k, HAND, { fur: 0x6d5a45, pad: 0x4a382c, claw: ramp(0x8a6a3c, 0xe2c184, 0xfff2d6), nail: 0.12 });
  });
  legs.forEach((l, i) => { const k = i ? 1 : -1, F = new Hull([[k * 0.78, 0.98, 0.3, 0.2], [k * 0.79, 0.65, 0.14, 0.2], [k * 0.8, 0.4, 0.02, 0.19]], [0, 0, -1]); war.on(l.names[2]).cuff(F, 0.08, 0.92, 0.05, STEEL, GOLD, { n: 9, rimR: 0.035, studs: 0 }); war.on(l.names[1]).cyl(GOLD, 0.24, 0.12, 0.14, [k * 0.83, 1.62, -0.62], [0, 0.3, -1], 8); });

  // ── Trường đao lưỡi ngọc: nửa trên (dao), nửa cuối cán (dao2). Trục +Y, sống đao +Z, lưỡi −Z
  const d1 = dao.on('dao', true), d1s = dao.on('dao'), d2 = dao.on('dao2'); d1s.cyl(0x5b6a70, 0.075, 0.075, 1.75, [0, 0.87, 0], [0, 1, 0], 8); d2.cyl(0x5b6a70, 0.075, 0.075, 1.75, [0, -0.87, 0], [0, 1, 0], 8);
  for (const y of [0.15, 1.05, 1.45]) d1s.tor(GOLD, 0.09, 0.03, [0, y, 0], [0, 1, 0], 9, 4); for (const y of [-0.25, -1.2]) d2.tor(GOLD, 0.09, 0.03, [0, y, 0], [0, 1, 0], 9, 4); d2.ball(GOLD, [0, -1.8, 0], [0.13, 0.17, 0.13], [0, 0, 0], 8); for (let i = 0; i < 5; i++) quill(dao.on('dao2', true), [0, -1.85, 0], [Math.sin(i * 1.26) * 0.25, -1, Math.cos(i * 1.26) * 0.25], 0.75, 0.12, [Math.sin(i * 1.26), 0, Math.cos(i * 1.26)], ramp(TEAL2, TEAL, 0x5cd0c0));
  d1s.cyl(BRONZE2, 0.12, 0.19, 0.4, [0, 1.8, 0], [0, 1, 0], 8); d1s.tor(GILT, 0.19, 0.05, [0, 2.0, 0], [0, 1, 0], 12, 5); for (const k of [-1, 1]) d1.lock([k * 0.1, 1.85, 0.1], [k * 0.25, 0.6, 0.9], 0.55, 0.1, [0, 0.15, 0], ramp(GOLD, GILT), [1, 0, 0], 0.6, 4);
  { const M = 7, S = (t: number) => ({ y: 2.0 + t * 1.75, f: -0.2 - 0.36 * Math.sin(Math.min(1, t * 1.15) * 2.35) + 0.62 * t * t, b: 0.16 - 0.08 * Math.sin(t * 6) + 0.27 * t * t }), pts: THREE.Vector3[] = []; for (let i = 0; i < M; i++) { const a = S(i / M), b = S((i + 1) / M), e0 = new THREE.Vector3(0, a.y, a.f), e1 = new THREE.Vector3(0, b.y, b.f), b0 = new THREE.Vector3(0, a.y, a.b), b1 = new THREE.Vector3(0, b.y, b.b), hex = lerpJade(i / M); if (!i) pts.push(e0); pts.push(e1); for (const k of [-1, 1]) { const m0 = new THREE.Vector3(k * 0.07, a.y, mix(a.f, a.b, 0.6)), m1 = new THREE.Vector3(k * 0.07 * (i === M - 1 ? 0.1 : 1), b.y, mix(b.f, b.b, 0.6)), q = (p: THREE.Vector3, r: THREE.Vector3, s: THREE.Vector3, h: number) => (k > 0 ? d1.triangle(p, r, s, h) : d1.triangle(p, s, r, h)); q(e0, m0, m1, hex); q(e0, m1, e1, hex); q(m0, b0, b1, shade(hex, 0.62)); q(m0, b1, m1, shade(hex, 0.62)); } } edge.on('dao').wire(pts, 0.022, 0xffffff, 4); }

  // ── Vòng đồng khoá trước ngực (k1), lông bắn, đàn chim lửa, chiếc lông đồng đỏ
  const rg = ring.on('ring'); rg.tor(BRONZE2, 1.0, 0.1, [0, 0, 0], axis, 30, 6); rg.tor(GILT, 1.0, 0.045, [0, 0, -0.1], axis, 30, 4); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; rg.box(GOLD, [0.16, 0.26, 0.26], [Math.cos(a), Math.sin(a), 0], [0, 0, a]); } rg.box(BRONZE, [0.5, 0.56, 0.24], [-1, 0, 0]);
  { const b = knot.on('knot'); b.ball(0xffffff, [-1, 0, -0.14], [0.21, 0.24, 0.12], [0, 0, 0], 10); b.tor(0xffffff, 0.29, 0.03, [-1, 0, -0.13], axis, 14, 4); }
  for (let i = 0; i < SHOTS; i++) for (const k of [-1, 1]) quill(shot.on('phi' + i, true), [0, 0, 0.6], [0, 0, -1], 1.5, 0.34, [0, k, 0], ramp(0xffdc84, 0xffb040, 0xfff3cc), [0, 0, 0], 3, i);
  for (let i = 0; i < FLOCK; i++) { const c = flock.on('chim' + i, true), f = ramp(0xfff0b4, 0xffa52e, 0xff4a12); quill(c, [0, 0, -0.35], [0, 0, 1], 1.1, 0.26, [0, 1, 0], f); for (const k of [-1, 1]) for (let q = 0; q < 3; q++) quill(c, [k * 0.05, 0, -0.1 + q * 0.12], [k, 0.32, 0.25 + q * 0.35], 0.85 - q * 0.12, 0.24, [0, 1, 0], f, [0, -0.2, 0.2]); }
  { const c = relic.on('long', true), f = ramp(0x4a140c, 0x8a2413, 0xb8491c, 0xd8943c); for (const k of [-1, 1]) quill(c, [0, 0, 0.95], [0, 0, -1], 2.1, 0.62, [0, k, 0], f, [0.12, 0.1, 0], 8, 3); relic.on('long').wire([v3([0, 0.02, 1.35]), v3([0, 0.02, 0.6]), v3([0.03, 0.07, -0.2])], 0.035, GILT, 5); }

  const mats = { eyes: glow(0xffa02a), weak: lit(0.4), hot: lit(1.2), edge: glow(0xd8fff0, 1), knot: glow(0xff9a2a), fly: lit(1.5) };
  const m = { both: both.skin(), night: night.skin(), dawn: dawn.skin(), iron: iron.skin(), mail: mail.skin(), war: war.skin(), dao: dao.skin(), edge: edge.skin(mats.edge), hot: hot.skin(mats.hot), eye: eye.skin(mats.eyes), weak: weak.skin(mats.weak), ring: ring.skin(), knot: knot.skin(mats.knot), shot: shot.skin(mats.fly), flock: flock.skin(mats.fly), relic: relic.skin() };
  return { rig, legs, arms, mats, m };
}
const lerpJade = ramp(0x2f8f7c, JADE, 0x9af0d4, 0xd8fff0);
