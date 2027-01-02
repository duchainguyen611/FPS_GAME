import { Vector3 } from 'three';
import type { Brush, V3 } from '../art/kit';
import type { HacLongView } from '../bosses/hac_long_dia_tam';
import { aim, C, LAVA, M } from '../bosses/hac_long_dia_tam_bay';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/** Lửa vàng trắng ở lõi, cam đỏ ở rìa; đá giếng; đất sân. */
const HOT = 0xffd27a, FIRE = 0xff5a10, DEEP = 0xc22406, ROCK = [0x3a2c2c, 0x54403a, 0x2a2226], CRUST = 0x241a1c, EMBER = 0xff8a2a;
const { sin, cos, min, max } = Math;
/** Giây thật kể từ phần `c` của câu nói; cảnh hiện tên vẫn chạy tiếp để lửa trên sân còn cháy. */
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.01 ? (1 - c) * r.secs + r.i - M.hush : -1);
/** Chỗ đầu rồng cắm xuống mặt dung nham, toạ độ sân. */
const HOLE = [34.8, 33.8] as const;

/** Mảnh đá rực bắn lên theo cung ném, nguội dần rồi rơi. */
function rocks(pen: Brush, at: V3, o: { n: number; speed: number; up: number; size: number; life: number; area: number; heat: number; floor: number; seed: number; lean?: number }) {
  const p = { x: at.x, y: at.y, z: at.z }; pen.play(o.life, (age) => {
    for (let j = 0; j < (pen.calm ? o.n / 2 : o.n); j++) {
      const a = j * 2.4 + o.seed, q = rnd(j, o.seed), v = o.speed * (0.3 + 0.9 * q), h = p.y + o.up * (0.45 + 0.65 * rnd(j, o.seed + 1)) * age - 11 * age * age, k = o.size * (0.5 + 0.9 * rnd(j, o.seed + 2)) * (1 - span(age, o.life * 0.8, o.life)); if (h < o.floor - 1.5) continue;
      pen.solid('rock', { x: p.x + cos(a) * (o.area * q + v * age), y: max(o.floor, h), z: p.z + sin(a) * (o.area * q + v * age) + (o.lean ?? 0) * age, s: [k, k * 0.75, k * 1.2], rx: age * (4 + 6 * q) + j, ry: j + age * 3, rz: age * 5 * (q - 0.5), hex: ROCK[j % 3], tone: 0.7 + 0.5 * q, glow: EMBER, heat: o.heat * (1 - 0.75 * clamp(age / o.life)) });
    }
  });
}
/** Giếng thở: quầng nóng phập phồng, tàn lửa bốc lên, gió nóng cuốn bụi qua sân. */
function well(pen: Brush, r: Reel) {
  const i = r.i, calm = i > M.gone + 0.25 && i < M.left - 0.5 ? 0.25 : 1, breath = 0.5 + 0.5 * sin(r.t * 1.5);
  for (const [n, x, y] of [[0, 25, 33], [1, 39, 31], [2, 32, 41]] as const) { const p = r.yard(x, y, LAVA + 2.5); pen.sprite('glow', p.x, p.y, p.z, { size: 7.5 + 1.5 * breath, k: (0.16 + 0.12 * breath) * calm, hot: FIRE, body: DEEP, seed: n }); }
  for (let n = pen.often(26 * calm); n > 0; n--) { const p = r.yard(19 + 26 * Math.random(), 26 + 20 * Math.random(), LAVA + 0.4); pen.sparks(p.x, p.y, p.z, { n: 1, speed: 4.5, spread: 0.35, size: 0.055, life: 3.2, grav: -1.1, drag: 0.3, trail: 0.03, hex: EMBER }); }
  if (i < M.ring && pen.often(9)) { const p = r.yard(8 + 40 * Math.random(), 8 + 14 * Math.random(), 0.3); pen.smoke('dust', p.x, p.y, p.z, 1, 1, 1.9, 1.7, { x: 6, y: 0.4, z: 1 }); }
}
/** Cột dung nham phụt lên quanh chỗ thân rồng chui xuống. */
function pillar(pen: Brush, r: Reel) {
  const p = r.yard(HOLE[0], HOLE[1], LAVA), age = r.i - M.plunge; if (age < -0.02) return;
  const big = age < 0.12 ? span(age, -0.02, 0.12) : 1 - 0.74 * span(age, 0.42, 1.15), end = 1 - span(r.i, 2.05, 2.33), k = big * end; if (k > 0.01) {
    for (const [n, R, H] of [[0, 4.2, 44], [1, 5.8, 31], [2, 8.5, 15]] as const) pen.wall('flame', { ...p, yaw: n, r: R + 1.6 * min(1, age * 1.4), h: H * k * (0.92 + 0.08 * sin(r.t * 13 + n * 2)), lean: 0.1 + 0.16 * n, k: min(1, k * 1.5), up: 1, seed: n + 3, hot: n ? 0xffb04a : HOT, heat: 1.5, body: n ? DEEP : FIRE });
    pen.sprite('glow', p.x, p.y + 1, p.z, { size: 10 + 12 * k, k: 0.5 * k * k, hot: FIRE, body: DEEP, seed: 4 });
  }
  // Sóng dung nham loang ra; chóp đuôi lút xuống thì loé lên một cái rồi tắt
  if (age < 1.1) pen.wall('wave', { ...p, yaw: 0, r: 3 + 13 * span(age, 0, 1.1), h: 3.4 * (1 - span(age, 0.3, 1.1)), lean: 0.35, k: 1 - span(age, 0.6, 1.1), seed: 8, hot: HOT, heat: 1.2, body: DEEP });
  const shut = bump(r.i, M.gone - 0.14, M.gone - 0.02, M.gone + 0.05, M.gone + 0.42); if (shut > 0) pen.sprite('glow', p.x - 0.6, LAVA + 0.8, p.z + 1, { size: 2 + 5 * shut, k: 0.9 * shut, hot: HOT, body: FIRE, seed: 5 });
}
/** Vuốt bổ xuống bệ: nứt gờ, đá văng, dung nham trên tay bắn ra. */
function smash(pen: Brush, r: Reel, side: 1 | -1, big: number, seed: number) {
  const p = r.yard(32 + 9 * side, 24.3, 0), q = r.yard(32 + 9 * side, 25, 0.9); r.shake(0.75 * big, p); rocks(pen, q, { n: Math.round(18 * big), speed: 4.5, up: 10, size: 0.42, life: 1.25, area: 2, heat: 0.22, floor: 0.12, seed, lean: 1.5 });
  pen.smoke('dust', p.x, 0.5, p.z, Math.round(20 * big), 6, 2.1, 1.3, { x: 0, y: 1.6, z: 4 }); pen.sparks(q.x, 1.2, q.z, { n: 46, speed: 13, spread: 0.75, dir: { x: 0, y: 1.3, z: 1 }, size: 0.06, life: 0.9, hex: EMBER, area: 2, floor: 0.05 });
}
const cracks = (pen: Brush, r: Reel, side: 1 | -1, age: number, R: number, seed: number) => { if (age >= 0) { const p = r.yard(32 + 9 * side, 23.4, 0.02); pen.decal('crack', { ...p, yaw: seed, r: R, grow: clamp(age / 0.12), k: 0.95, hot: FIRE, heat: 1.6 * (1 - span(age, 0.2, 1.4)) + 0.25, body: CRUST, seed }); } };

/** Lửa còn cháy trên sân: mỗi khúc bén lửa đúng lúc luồng phun quét qua nó. */
const LANES = 15;
function burning(pen: Brush, r: Reel) {
  const out = 1 - span(r.i, 6.7, 7.4); if (out <= 0) return;
  for (let j = 0; j < LANES; j++) {
    const s = mix(C.blow[0] + 0.01, C.blow[1], j / (LANES - 1)), age = since(r, s); if (age < 0) continue; const [x, y] = aim(s), [nx, ny] = aim(s + 0.004), [ox, oy] = aim(s - 0.004), p = r.yard(x, y, 0.02), yaw = Math.atan2(-(nx - ox), ny - oy), up = span(age, 0, 0.16), low = 1 - 0.45 * span(age, 0.5, 2.2);
    pen.decal('burn', { ...p, yaw: j, r: 2.1, grow: up, k: 0.95, hot: FIRE, heat: 1.7 * (1 - 0.6 * span(age, 0.4, 2.5)) * (0.3 + 0.7 * out), body: 0x0c0707, seed: j + 2 });
    for (const side of [0, 1]) pen.wall('flame', { x: p.x + (side ? 0.3 : -0.3) + sin(yaw) * 1.5, y: 0, z: p.z + cos(yaw) * 1.5 + (side ? 0.5 : -0.5), yaw: yaw + (side ? 0.18 : -0.14), len: 3.1, h: (side ? 2.5 : 3.3) * (0.8 + 0.4 * rnd(j, side + 4)) * up * low * out * (1 + 0.8 * (1 - span(age, 0.05, 0.3))), lean: 0.12, k: 0.95 * up * out, seed: j * 2 + side, hot: HOT, heat: 1.25, body: FIRE });
    if (pen.often(1.4 * out)) pen.smoke('coal', p.x + 2 * (Math.random() - 0.5), 1.6, p.z, 1, 0.8, 1.5, 1.8, { x: 0.8, y: 2.6, z: 0 });
  }
}
/** Luồng lửa phun từ đúng miệng rồng xuống sân. */
function blaze(pen: Brush, r: Reel, v: HacLongView) {
  const s = r.say; if (s < C.blow[0] || s > C.blow[1] + 0.012) return; const k = span(s, C.blow[0], C.blow[0] + 0.012) * (1 - span(s, C.blow[1] - 0.005, C.blow[1] + 0.012)), reach = clamp((s - C.blow[0]) / 0.016);
  const a = v.breathSource(MOUTH), [x, y] = aim(s), q = r.yard(x, y, 0.3), d = { x: q.x - a.x, y: q.y - a.y, z: q.z - a.z }, L = Math.hypot(d.x, d.y, d.z);
  // Luồng nở dần từ cổ họng ra: lõi trắng ngắn, thân lửa là khói lửa cuốn theo luồng nên không cứng như tia
  const on = (f: number): V3 => ({ x: a.x + d.x * f, y: a.y + d.y * f - 1.6 * f * (1 - f), z: a.z + d.z * f }), F = [0, 0.16, 0.36, 0.62, 1];
  for (let j = 0; j < 4; j++) if (reach > F[j]) { const e = min(1, reach), p = on(F[j]), g = on(min(e, F[j + 1] + 0.03)); pen.bolt(p, g, { beam: true, w: 0.55 + 0.62 * j, k: k * (0.8 - 0.13 * j), seed: j + 2, hot: j ? 0xff9a30 : HOT, body: FIRE, solid: 0.25 }); if (j < 2) pen.bolt(p, g, { beam: true, w: 0.3 + 0.2 * j, k: k * (0.9 - 0.3 * j), seed: j + 7, hot: 0xfff0c8, body: HOT, solid: 0.2 }); }
  for (let n = pen.often(330); n > 0; n--) { const f = Math.random() ** 0.85 * 0.97 * reach, p = on(f), w = 0.15 + 1.1 * f; pen.smoke('hac_long_dia_tam', p.x + w * (Math.random() - 0.5), p.y + w * (Math.random() - 0.5), p.z + w * (Math.random() - 0.5), 1, 0.9, 0.55 + 1.75 * f, 0.46, { x: (d.x / L) * 15, y: (d.y / L) * 15 + 1.5 * f, z: (d.z / L) * 15 }); }
  if (reach >= 1) { pen.sprite('glow', q.x, 1.2, q.z, { size: 3.6, k: 0.6 * k, hot: HOT, body: FIRE, seed: 9 }); for (let n = pen.often(70); n > 0; n--) pen.sparks(q.x, 0.4, q.z, { n: 3, speed: 12, spread: 0.7, dir: { x: d.x / L, y: 1.1, z: d.z / L }, size: 0.06, life: 0.8, hex: EMBER, floor: 0.05 }); }
}
const MOUTH = new Vector3();

export const film: BossFilm = {
  scene: {
    title: M.title, open: 4, slow: [[-4, -3.42, 0.5], [-3.28, -2.68, 0.55], [-2.54, -1.8, 0.72], [-1.66, -0.6, 0.85], [-0.46, 0.17, 0.62], [0.31, 0.86, 0.28], [1.0, 1.5, 0.6], [1.64, 2.34, 0.92], [4, 5, 0.75]], beats: [],
    shots: [
      { at: -4, yard: true, from: [59, 3.5, 6.2], to: [57.5, 5, 5.6], look: [41, 19, -1], lookTo: [44, 19, -1.5], fov: [54, 50] },
      { at: M.belly - 0.3, yard: true, from: [33.4, 6, 0.9], to: [34.2, 9, 0.9], look: [39.5, 17, 13], lookTo: [38.5, 31, 18.5], fov: [66, 60] },
      { at: M.ring, yard: true, from: [25.5, 20.5, 0.8], to: [26, 20.5, 2.2], look: [28.5, 23.5, 26], lookTo: [29, 22, 26], fov: [88, 84], roll: [0.12, -0.16] },
      { at: M.face, yard: true, track: true, from: [33, 17, 25.5], to: [31, 25, 22.5], look: [0, 0, 0.3], lookTo: [0, 0, 0], fov: [44, 50] },
      { at: M.dive, yard: true, track: true, from: [29.4, 33.4, -1.6], to: [28.2, 32.6, -3], look: [0, 0, 0.3], lookTo: [0.5, 0, 1.4], fov: [25, 68] },
      { at: 0.97, yard: true, from: [15, 14.5, 6.5], to: [17, 16.5, 5.5], look: [34.5, 32, 5], lookTo: [35, 32, 9], fov: [64, 60] },
      { at: 2.34, yard: true, from: [30, 25, 15], to: [31.5, 28.5, 11.5], look: [34, 35, LAVA], lookTo: [34, 35.5, LAVA], fov: [52, 48] },
      { at: M.still, yard: true, from: [36.5, 16.5, 1.3], to: [33, 15.5, 1.5], look: [40.2, 27, 2.6], lookTo: [29.5, 27, 3], fov: [56, 66] },
      { at: 4.02, yard: true, from: [35, 12, 1.5], to: [33, 15, 1.3], look: [32, 31, 3.5], lookTo: [32, 31, 11.5], fov: [60, 62] },
      { at: M.hush, yard: true, from: [34.5, 5.5, 3.4], to: [33, 7.5, 2.7], look: [27.6, 32, 7.4], lookTo: [27.4, 32, 7.2], fov: [60, 56] },
    ],
  },
  stood: M.stood, calm: [M.stood, M.calm],
  cues: [[-3.9, 'm'], [-3.2, 's', 0.8, 0.85], [-2.45, 'v', 0.7, 0.85], [-1.6, 's', 0.9, 0.9], [-0.9, 's', 0.8, 1], [-0.35, 'k', 0.8], [0.4, 'v', 1.1], [M.plunge - 0.02, 'd', 1.3, 0.85], [1.7, 's', 0.9, 0.8], [M.gone - 0.05, 's', 0.7, 1.1], [M.left - 0.5, 'r', 0.6, 1.1], [M.left - 0.01, 'd', 1], [M.right - 0.01, 'd', 1.1, 0.93], [4.15, 'r', 1]],
  say: [[C.blaze, 'k', 0.6], [C.up, 's', 0.9, 0.85], [C.draw, 't', 1.1], [C.blow[0] - 0.01, 'u', 1.3], [0.95, 's', 0.5, 0.8]],
  hits: [...C.dig],
  talk: { size: 9.5, top: 0.42, cuts: [
    { at: 0, from: 0.42, to: 0.26, far: [1.75, 1.62], up: [0.3, 0.42], aim: 0.8, fov: [48, 46], side: 1 },
    { at: 0.245, from: 0.12, to: -0.02, far: [2.5, 2.3], up: [0.13, 0.17], aim: 0.6, fov: [56, 54], side: 1 },
    { at: 0.545, from: 0.72, to: 0.48, far: [2.2, 2], up: [0.7, 0.62], aim: 0.74, fov: [54, 50], side: 1 },
    { at: 0.755, from: 0.1, to: -0.12, far: [3.2, 3.1], up: [0.42, 0.34], aim: 0.3, fov: [60, 58], side: 1 },
  ] },
  gloom: (t) => 0.03 + 0.14 * bump(t, M.gone, M.gone + 0.3, M.left - 0.5, M.left),
  draw(pen, r) {
    const { i, say: s } = r, v = r.view as HacLongView, m = v.m; well(pen, r); pillar(pen, r);
    // Trước khi thấy rồng: gió cánh vảy quét bụi đúng chỗ bóng nó lướt qua
    if (i > -3.3 && i < M.ring) for (let n = pen.often(26); n > 0; n--) { const p = r.yard(mix(44, 56, Math.random()), 2 + 30 * Math.random(), 0.3); pen.smoke('dust', p.x, p.y, p.z, 1, 2, 1.9, 1.3, { x: 2, y: 0.8, z: -7 }); }
    // Tàn lửa rơi từ khe vảy
    if (i < M.plunge) { const h = v.root.position; if (h.y < 40) for (let n = pen.often(40); n > 0; n--) pen.sparks(h.x + 3 * (Math.random() - 0.5), h.y - 1.2, h.z + 3 * (Math.random() - 0.5), { n: 1, speed: 3, size: 0.07, life: 1.6, grav: 3, drag: 0.8, trail: 0.05, hex: EMBER }); }
    if (r.at(M.plunge)) {
      const p = r.yard(HOLE[0], HOLE[1], LAVA + 0.5); r.shake(1.7); rocks(pen, p, { n: 42, speed: 9, up: 27, size: 0.75, life: 2.3, area: 3, heat: 0.38, floor: -7.4, seed: 11, lean: 2 });
      pen.sparks(p.x, p.y, p.z, { n: 170, speed: 30, spread: 0.5, size: 0.1, life: 1.7, grav: 13, trail: 0.06, area: 4, hex: EMBER }); pen.smoke('fire', p.x, p.y + 2, p.z, 30, 7, 4, 1.2, { x: 0, y: 9, z: 0 }); pen.smoke('fire', p.x, p.y + 2, p.z, 30, 5, 3.4, 1.3, { x: 0, y: 24, z: 0 }); pen.smoke('coal', p.x, p.y + 6, p.z, 26, 7, 4.2, 2.4, { x: 0, y: 9, z: 0 });
    }
    if (i > M.plunge && i < M.gone) { const p = r.yard(HOLE[0], HOLE[1], LAVA + 0.6); for (let n = pen.often(34); n > 0; n--) { pen.sparks(p.x, p.y, p.z, { n: 3, speed: 16, spread: 0.55, size: 0.09, life: 1.1, grav: 13, area: 4.5, hex: EMBER }); pen.smoke('fire', p.x + 7 * (Math.random() - 0.5), p.y + 1, p.z + 7 * (Math.random() - 0.5), 1, 3, 2.3, 0.8, { x: 0, y: 7, z: 0 }); } if (r.every(M.plunge + 0.25, M.gone - 0.1, 0.27) >= 0) { r.shake(0.35); rocks(pen, p, { n: 8, speed: 7, up: 15, size: 0.5, life: 1.5, area: 4, heat: 0.38, floor: -7.4, seed: Math.round(i * 9) }); } }
    // Hai tay phá mặt dung nham rồi đập xuống bệ
    for (const [side, at, n] of [[1, M.left, 3], [-1, M.right, 6]] as const) {
      const p = r.yard(32 + 9 * side, 28.6, LAVA + 0.4), age = i - (at - 0.42); if (r.at(at - 0.42)) { r.shake(0.4); rocks(pen, p, { n: 14, speed: 5, up: 19, size: 0.5, life: 1.6, area: 1.6, heat: 0.38, floor: -7.4, seed: n + 20 }); pen.sparks(p.x, p.y, p.z, { n: 60, speed: 19, spread: 0.4, size: 0.08, life: 1.2, grav: 13, area: 2, hex: EMBER }); pen.smoke('fire', p.x, 0.4, p.z, 20, 4.5, 2.2, 0.55, { x: 0, y: 10, z: 0 }); }
      const k = bump(age, 0, 0.1, 0.22, 0.6); if (k > 0) pen.wall('flame', { ...p, yaw: n, r: 1.7 + 1.5 * clamp(age * 2), h: 17 * k, lean: 0.2, k, seed: n, hot: HOT, heat: 1.4, body: FIRE });
      if (r.at(at)) smash(pen, r, side, 1, n + 30); cracks(pen, r, side, i - at, 3.4, n);
      const c = C.dig[side > 0 ? 0 : 1]; if (r.on(c)) { smash(pen, r, side, 1.25, n + 40); } cracks(pen, r, side, since(r, c), 5.2, n + 1);
    }
    // Trồi lên: dung nham trào quanh thân, chảy xuống từ vai và hàm
    const up = bump(i, M.rise, 4.1, 4.75, 5.15); if (up > 0) {
      const p = r.yard(32, 34.5, LAVA); for (const [n, R, H] of [[0, 5, 11], [1, 7.6, 8.4], [2, 10, 7.6]] as const) pen.wall('flame', { ...p, yaw: n * 2, r: R, h: H * up * (0.9 + 0.1 * sin(r.t * 11 + n)), lean: 0.4, k: 0.85 * up, seed: n + 12, hot: HOT, heat: 1.3, body: n ? DEEP : FIRE });
      for (let n = pen.often(80 * (1 - span(i, 4.5, 4.9))); n > 0; n--) { const a = 6.283 * Math.random(), R = 3 + 5 * Math.random(); pen.smoke('fire', p.x + cos(a) * R, 0.2, p.z + sin(a) * R * 0.7, 1, 2.5, 1.5 + 1.6 * Math.random(), 0.75, { x: cos(a) * 2, y: 7 + 6 * Math.random(), z: sin(a) * 2 }); }
      for (let n = pen.often(70); n > 0; n--) { const q = r.joint(m.body, 7 * (Math.random() - 0.5), 5 + 10 * Math.random(), -3.4); pen.sparks(q.x, q.y, q.z, { n: 2, speed: 3, spread: 0.9, dir: { x: 0, y: -1, z: 0 }, size: 0.1, life: 1.2, grav: 12, trail: 0.07, hex: EMBER }); if (Math.random() < 0.35) pen.smoke('fire', q.x, q.y, q.z, 1, 1, 1.5, 0.6, { x: 0, y: -5, z: 1 }); }
    }
    if (r.at(M.rise + 0.16)) { const p = r.yard(32, 32.5, LAVA + 0.5); r.shake(0.9); rocks(pen, p, { n: 24, speed: 5, up: 21, size: 0.48, life: 1.5, area: 8.5, heat: 0.38, floor: -7.4, seed: 51 }); pen.smoke('fire', p.x, p.y + 2, p.z, 24, 7, 3, 1, { x: 0, y: 11, z: 0 }); pen.smoke('coal', p.x, p.y + 4, p.z, 16, 6, 3.6, 2, { x: 0, y: 7, z: 0 }); }
    const blaze0 = bump(s, C.blaze - 0.015, C.blaze + 0.015, 0.23, 0.3) + 0.35 * bump(s, C.up, C.top, C.draw, C.full); if (blaze0 > 0.01) for (const e of [-1, 1]) { const p = r.joint(m.head, e * 1.02, 0.76, -2.5); pen.sprite('flare', p.x, p.y, p.z, { size: 0.5 + 0.9 * blaze0, k: blaze0, hot: 0xfff0b8, body: 0xff7a1a, seed: e + 3 }); }
    // Hút hơi: lửa dâng từ ngực lên họng, tàn dưới giếng bị kéo ngược vào miệng
    if (s >= 0) {
      const f = span(s, C.draw, C.full), on = f * (1 - span(s, C.blow[0], C.blow[0] + 0.02)); if (on > 0) {
        for (let j = 0; j < 4; j++) { const u = f * (j / 3), q = r.joint(m.body, 0.2 * u, mix(8.6, 14, u), mix(-3.4, -3.1, u)); pen.sprite('glow', q.x, q.y, q.z, { size: mix(2.6, 1.9, u), k: 0.34 * on, hot: HOT, body: FIRE, seed: j }); }
        const q = v.breathSource(MOUTH); pen.sprite('glow', q.x, q.y, q.z, { size: 1.4 + 2 * f, k: 0.75 * on, hot: HOT, body: FIRE, seed: 6 });
        for (let n = pen.often(60); n > 0; n--) { const a = Math.random() * 6.28, R = 7 + 5 * Math.random(), x = q.x + cos(a) * R, y = q.y - 3 - 6 * Math.random(), z = q.z + sin(a) * R, d = { x: q.x - x, y: q.y - y, z: q.z - z }; pen.sparks(x, y, z, { n: 1, speed: 24, spread: 0.02, dir: d, size: 0.07, life: 0.42, grav: 0, drag: 0, trail: 0.06, hex: EMBER }); }
      }
      if (r.on(C.blow[0])) { r.shake(1.5); const q = v.breathSource(MOUTH); pen.smoke('fire', q.x, q.y, q.z, 14, 5, 2.2, 0.5, { x: 0, y: -4, z: 9 }); }
      if (s > C.blow[0] && s < C.blow[1] && r.every(-9, 9, 0.05) >= 0) r.shake(0.12);
      blaze(pen, r, v);
    }
    burning(pen, r);
    // Xong: khói phả ra từ hai lỗ mũi
    const cool = since(r, C.shut); if (cool > 0 && i < 7.3) for (const e of [-1, 1]) for (let n = pen.often(cool % 1.5 < 0.9 ? 17 : 2); n > 0; n--) { const p = r.joint(m.head, e * 0.5, 0.3, -3.9), q = r.joint(m.head, e * 1.9, -0.7, -5.9); pen.smoke('steam', p.x, p.y, p.z, 1, 0.3, 0.72, 1.1, { x: (q.x - p.x) * 3.4, y: (q.y - p.y) * 3.4, z: (q.z - p.z) * 3.4 }); }
  },
};
