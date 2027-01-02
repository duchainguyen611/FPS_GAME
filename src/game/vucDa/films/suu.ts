import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';
import type { Brush, V3 } from '../art/kit';
import { CLIMB, GRIND, HOOF, LAND, LIFT, OFF, OUT, RISE, SET, SMASH, SWEEP, SWING, TURN, WAKE, WALK, WAY } from '../bosses/suu_vao';

const ROCK = 0x564b40, DARK = 0x3a3129, DIRT = 0x4c3a2a, PALE = 0xd8c8ac, { min, sin, cos, PI, hypot } = Math, TAU = PI * 2;
const PITX = WAY.spot(LAND).x, PITY = WAY.spot(LAND).y;
/** Đất rung trước khi thấy nó: mỗi nhịp một mạnh hơn (người dùng 2027-01-02: "lúc đầu cảnh là cảnh đất rung trước, không chiếu lên trên trâu vội"). */
const QUAKE = [-4.85, -4.33, -3.85, -3.42, -3.02], /** Hết cảnh chỉ có mặt sân. */ GROUND = -2.4;
/** Sỏi trên sân, gần máy của hai cảnh đầu: nảy theo từng cú nện. */
const PEBBLE = Array.from({ length: 34 }, (_, i) => ({ d: 2.3 + 4.4 * rnd(31, i) ** 1.3, e: (rnd(32, i) - 0.5) * 1, s: 0.04 + 0.13 * rnd(33, i) ** 2, v: 0.5 + 0.9 * rnd(34, i) }));
/** Đá lở dọc mặt vách sau mỗi nhịp trèo: nhịp nào, ngang, cỡ, văng ra. */
const SLIDE = Array.from({ length: 42 }, (_, i) => { const b = i % 7, t = CLIMB[b], p = WAY.spot(t); return { t: t + 0.1 * rnd(41, i), x: p.x - 2.4 + (rnd(42, i) - 0.5) * 8, s: 0.16 + 0.5 * rnd(43, i) ** 2.5, v: 1.6 + 2.6 * rnd(44, i), w: (rnd(45, i) - 0.5) * 2.4 }; });
/** Đá vụn rơi khỏi mặt vách cuối sân theo từng nhịp đất rung. */
const CRUMB = Array.from({ length: 30 }, (_, i) => { const n = i % 5; return { t: QUAKE[n] + 0.05 + 0.3 * rnd(111, i), x: 18 + 22 * rnd(112, i), h: 3 + 5 * rnd(113, i), s: (0.12 + 0.3 * rnd(114, i) ** 2) * (0.7 + 0.12 * n), v: 1.2 + 2 * rnd(115, i) }; });
/** Đá mép vách rơi cùng nó. */
const RIMROCK = Array.from({ length: 16 }, (_, i) => ({ x: 42.2 + (rnd(51, i) - 0.5) * 5, t: 1.02 + 0.3 * rnd(52, i), s: 0.3 + 0.6 * rnd(53, i) ** 2, v: 2.2 + 4 * rnd(54, i), w: -3.5 + 3 * rnd(55, i) }));
/** Chỗ không cho đá nằm: máy quay đứng, hoặc nó đi qua và đứng nói (x, y, bán kính). */
const CLEAR = [[26, 31.8, 3.6], [19.6, 34.4, 3.4], [25.3, 27, 3.4], [32.4, 27.6, 3.4], [16.8, 33.6, 3], [22.9, 28.6, 3.4], [28, 27.4, 3], [30.4, 42, 2.6], [28, 40.2, 3.8], [28, 36, 4.4], [28, 31, 5.4]] as const;
/** Gieo `n` hòn đá toả từ (x, y): hòn nào rơi trúng chỗ cấm, ra ngoài sân hoặc bay thẳng vào máy quay (hướng `lens`) thì gieo lại. */
const sow = (n: number, x: number, y: number, lens: number, seed: number, one: (i: number) => { a: number; d: number; up: number; s: number; r: number }) => { const out: ReturnType<typeof one>[] = []; for (let i = seed; out.length < n && i < seed + n * 12; i++) { const o = one(i), u = x + sin(o.a) * (o.r + o.d), v = y - cos(o.a) * (o.r + o.d); if (cos(o.a - lens) < 0.86 && u > 2 && u < 54 && v > 2 && v < 46.4 && CLEAR.every(([p, q, R]) => hypot(u - p, v - q) > R)) out.push(o); } return out; };
/** Đá bị hất khỏi hố: hướng, tầm văng, cao, cỡ. */
const THROW = sow(46, PITX, PITY, -0.52, 0, (i) => ({ a: i * 2.4 + rnd(61, i), d: 4.5 + 9 * rnd(62, i), up: 7 + 10 * rnd(63, i) ** 1.4, s: 0.16 + 0.72 * rnd(64, i) ** 3, r: 2.2 + 1.4 * rnd(65, i) }));
/** Phiến sân bật dựng quanh một cú nện: hướng, rộng, cao, dày. */
const SLABS = Array.from({ length: 13 }, (_, i) => ({ a: (i / 13) * TAU + 0.3 * rnd(71, i), w: 1 + 0.9 * rnd(72, i), h: 0.8 + 0.9 * rnd(73, i), d: 0.3 + 0.2 * rnd(74, i), r: 3.7 + 0.7 * rnd(75, i) }));
/** Đá rơi khỏi núi lúc nó nâng núi: lúc rơi (phần câu), chỗ quanh núi, cao, cỡ. */
const RAIN = Array.from({ length: 34 }, (_, i) => ({ s: LIFT + 0.015 + 0.29 * rnd(81, i) ** 1.15, a: TAU * rnd(82, i), r: 1.7 + 1.1 * rnd(83, i), h: 5.6 + 2 * rnd(84, i), e: 0.1 + 0.36 * rnd(85, i) ** 2.4, v: 0.5 + 1.3 * rnd(86, i) }));
/** Đá bắn ra lúc nện chữ cuối: toả vòng, phần lớn bay về phía đội. */
const BLAST = sow(46, 28, 38.1, -0.33, 200, (i) => ({ a: (i % 3 ? 1.4 : PI) * (rnd(91, i) - 0.5) * 2, d: 6 + 20 * rnd(92, i), up: 5 + 7 * rnd(93, i), s: 0.14 + 0.56 * rnd(94, i) ** 3, r: 1.4 + 1.6 * rnd(95, i) }));
/** Sỏi nằm trước mặt nó, bị sừng gạt dạt sang một bên. */
const SWEPT = Array.from({ length: 22 }, (_, i) => ({ x: 2.6 - 5.2 * (i / 21), y: 3.4 + 1.9 * rnd(101, i), s: 0.1 + 0.22 * rnd(102, i) ** 2, d: 4 + 6 * rnd(103, i), up: 2.5 + 3.5 * rnd(104, i) }));

/** Hòn đá ném từ (0, h0) lên với vận tốc `up`, trọng lực `g`: chạm đất thì nảy một cái rồi nằm. Trả [cao, quãng ngang 0…1+, còn lăn 1…0]. */
const ARC: [number, number, number] = [0, 0, 0], REST = [0, 0, 0];
function toss(age: number, h0: number, up: number, g: number) {
  const T = (up + Math.sqrt(up * up + 2 * g * h0)) / g, e = age - T, v = 0.28 * (g * T - up), B = (2 * v) / g;
  if (e < 0) { ARC[0] = h0 + up * age - (g * age * age) / 2; ARC[1] = age / T; ARC[2] = 1; } else if (e < B) { ARC[0] = v * e - (g * e * e) / 2; ARC[1] = 1 + 0.16 * (e / B); ARC[2] = 1 - 0.7 * (e / B); } else { ARC[0] = 0; ARC[1] = 1.16; ARC[2] = 0; }
  return ARC;
}
const stone = (a: Brush, p: V3, s: number, i: number, turn: number, hex = ROCK) => a.solid('rock', { x: p.x, y: p.y + s * 0.3, z: p.z, s: [s, s * 0.82, s * 1.12], rx: i + turn * 1.3, ry: i * 2.1, rz: turn, hex, tone: 0.72 + 0.5 * rnd(7, i) });
/** Cục đất văng: hạt tia chỉ biết sáng nên đất đá nhỏ phải là khối thật. */
function clods(a: Brush, p: V3, n: number, speed: number, area = 0.6, size = 0.13) {
  const { x, y, z } = p, k = x * 7.1 + z * 3.3 + n; a.play(1.7, (age) => {
    for (let i = 0; i < n; i++) { const t = TAU * rnd(k, i), up = speed * (0.45 + 0.6 * rnd(k + 1, i)), [h, u, roll] = toss(age, 0.1, up, 15), d = area * rnd(k + 2, i) + speed * (0.2 + 0.5 * rnd(k + 3, i)) * (up / 7.5) * u, e = size * (0.5 + 0.9 * rnd(k + 4, i)) * (1 - span(age, 1.3, 1.7)); a.solid('rock', { x: x + sin(t) * d, y: y + h + e * 0.2, z: z + cos(t) * d, s: [e, e * 0.8, e * 1.2], rx: i + roll * age * 7, ry: i * 2, hex: DIRT, tone: 0.7 + 0.6 * rnd(k + 5, i) }); }
  });
}
/** Phiến sân vỡ dựng quanh tâm `p`; `k` 0…1 đã bật lên. */
function rim(a: Brush, p: V3, R: number, k: number, seed: number, skip = false) {
  for (let i = 0; i < SLABS.length; i++) { const o = SLABS[i], t = o.a + seed; if (skip ? cos(t) > 0.55 : sin(t) < -0.1 && cos(t) > -0.75) continue; const r = (o.r * R) / 4; a.solid('rock', { x: p.x + sin(t) * r, y: p.y + mix(-0.9, 0.22, k) * o.h, z: p.z + cos(t) * r, s: [o.w * R * 0.2, o.h * R * 0.2, o.d * R * 0.24], ry: t + 0.5 * (rnd(77, i) - 0.5), rx: 0.5 * k + 0.5 * rnd(78, i), hex: 0x4e4238, tone: 0.8 + 0.4 * rnd(76, i + seed) }); }
}

function draw(a: Brush, r: Reel) {
  const i = r.i, s = r.say;
  if (i < 0.9) hill(a, r, i);
  if (i > 0.9 && i < 4.9) fall(a, r, i);
  // Hố, vết nứt và phiến đá ở lại tới hết phim
  if (i >= LAND) {
    const f = i - LAND, old = 1 - span(i, 7.1, 7.48), p = r.yard(PITX, PITY, 0.05), g = clamp(f / 0.12);
    a.decal('mud', { ...p, r: 5.6, seed: 4, grow: g * 1.2, k: 0.85 * old, hot: PALE, body: DARK, heat: 0 }); a.decal('crack', { ...p, y: p.y + 0.02, r: 9.5, seed: 9, grow: g, k: old, hot: PALE, body: 0x2a221c, heat: 0 });
    if (f < 1.1) { a.decal('shock', { ...p, y: p.y + 0.04, r: 3 + 22 * clamp(f / 0.9), seed: 2, grow: 0.96, k: 0.6 * (1 - span(f, 0.2, 0.8)), hot: PALE, body: 0xa8967c, heat: 0.25 }); a.wall('earth', { ...p, yaw: 0, r: 2.5 + 13 * clamp(f / 0.7) ** 0.7, arc: TAU, h: 2.6, lean: 1.5, k: 0.75 * (1 - span(f, 0.12, 0.6)), seed: 3, hot: PALE, heat: 0.2, body: 0x8a7860 }); }
    rim(a, p, 4.6, clamp(f / 0.1) * old, 0.2);
    for (let j = 0; j < THROW.length; j++) { const o = THROW[j], [h, u, roll] = toss(f * 1.25, 0.2, o.up, 17); if (h < 0) continue; const d = o.r + o.d * min(u, 1.2), x = clamp(PITX + sin(o.a) * d, 1, 55), y = clamp(PITY - cos(o.a) * d * 0.9, 2, 46.6); stone(a, r.yard(x, y, h - 0.5 * o.s * (1 - old)), o.s * old + 0.001, j, roll ? f * (4 + (j % 5)) : j); }
    // Dấu móng nặng lúc từ hố đi ra
    for (const l of HOOF) for (const m of l) if (m.t > OUT && i > m.t) a.decal('crack', { ...r.yard(m.x, m.y, 0.05), r: 1.5, seed: m.t * 3 + m.x, grow: clamp((i - m.t) / 0.07), k: 0.9 * old, hot: PALE, body: 0x2e2620, heat: 0 });
  }
  // Hơi thở: lúc đứng trên mép, lúc ló sừng, lúc tới chỗ, sau chữ cuối, lúc hiện tên
  const puff = bump(i, 0.68, 0.72, 0.84, 0.94) + bump(i, 2.84, 2.88, 3.06, 3.16) + bump(i, 4.34, 4.4, 4.5, 4.56) + bump(i, 6.24, 6.3, 6.5, 6.62) + (s >= 0 ? bump(s, 0.19, 0.2, 0.225, 0.235) + bump(s, 0.915, 0.925, 0.965, 0.98) : 0);
  if (puff > 0.05) for (let j = a.often(54 * puff); j > 0; j--) { const k = j % 2 ? 1 : -1, p = r.joint('head', k * 0.32, -0.42, -2.3), q = r.joint('head', k * 1.05, -1.5, -4.4); a.smoke('dust', p.x, p.y, p.z, 1, 0.5, 0.7, 1, { x: (q.x - p.x) * 2.6, y: (q.y - p.y) * 1.9, z: (q.z - p.z) * 2.6 }); }
  if (r.at(6.2)) { const p = r.near(-1.45, 1.4, 0.05); a.smoke('dust', p.x, p.y + 0.2, p.z, 10, 3.4, 1.3, 1.4); clods(a, p, 8, 6); r.shake(0.55); }
  say(a, r, s);
}

/** Sân vắng, đất rung từng nhịp: sỏi nhảy, bụi bật khỏi mặt sân, vết rạn lan ra, đá vụn rơi khỏi vách. Chưa thấy nó đâu. */
function rumble(a: Brush, r: Reel, i: number) {
  const p = r.yard(30.6, 33.4, 0.05); let g = 0; for (let n = 0; n < QUAKE.length; n++) g += 0.2 * clamp((i - QUAKE[n]) / 0.16) * (1 - 0.25 * (4 - n) / 4);
  a.decal('crack', { ...p, r: 6.2, seed: 13, grow: g, k: 0.9, hot: PALE, body: 0x2a221c, heat: 0 });
  for (let n = 0; n < QUAKE.length; n++) if (r.at(QUAKE[n])) {
    const k = 0.4 + 0.15 * n; r.shake(0.2 + 0.13 * n);
    for (let j = 0; j < 9 + 2 * n; j++) { const q = r.yard(23 + 15 * Math.random(), 27.5 + 12 * Math.random(), 0.08); a.smoke('dust', q.x, q.y, q.z, 2, 0.9 * k, 0.9 + 0.5 * k, 1.1, { x: 0, y: 1.3 * k, z: 0 }); }
    clods(a, r.yard(30.6 + 3 * (Math.random() - 0.5), 32.6, 0.05), 5 + 2 * n, 2.6 + 0.6 * n, 2.6, 0.08);
    for (let j = 0; j < 5; j++) { const q = r.yard(18 + 22 * Math.random(), 49.4, 4 + 5 * Math.random()); a.smoke('dust', q.x, q.y, q.z, 2, 1, 1.5, 1.9, { x: 0, y: -2.6, z: 0.5 }); }
  }
  for (let j = 0; j < CRUMB.length; j++) { const o = CRUMB[j], f = i - o.t; if (f < 0) continue; const [h, u, roll] = toss(f, o.h, 0.4, 15); stone(a, r.yard(o.x, 49.6 - o.v * u, h), o.s, j + 5, roll ? f * (4 + (j % 4)) : j); }
}

/** Ngọn núi sau vách bước lên. */
function hill(a: Brush, r: Reel, i: number) {
  if (i < GROUND) rumble(a, r, i);
  let hop = 0, last = -9; const tremble = i > WAKE && i < -2.7 ? Math.abs(sin(i * 47)) * 0.05 * bump(i, WAKE, WAKE + 0.08, -3, -2.7) : 0; QUAKE.forEach((b, n) => { if (i >= b) { last = b; hop = 0.22 + 0.11 * n; } }); for (const b of CLIMB) if (i >= b) { last = b; hop = clamp((b + 3.1) / 2.6) * 0.5 + 0.6; }
  const f = i - last; for (let j = 0; j < PEBBLE.length; j++) { const o = PEBBLE[j], T = 0.3 * o.v, u = f / T, h = u < 1 ? 4 * u * (1 - u) * 0.42 * o.v * o.v * hop : 0; stone(a, r.yard(27.6 + o.d * (0.5 + o.e * 0.86), 26.6 + o.d * (0.86 - o.e * 0.5), h + tremble * (j % 3 ? 1 : 2)), o.s, j, u < 1 ? u * 3 : 0, 0x6e6254); }
  for (let n = 0; n < CLIMB.length; n++) if (r.at(CLIMB[n])) {
    const p = WAY.spot(CLIMB[n]), q = r.yard(p.x - 1, p.y - 1.5, p.h); r.shake(0.3 + 0.07 * n); a.smoke('dust', q.x, q.y - 1.6, q.z, 8, 2.6, 2, 1.5, { x: 0, y: -1.5, z: 1 });
    for (let k = 0; k < 5; k++) { const e = r.yard(p.x - 6 + 2.6 * k + Math.random(), 50.1, 13.5 + Math.random() * 2); a.smoke('dust', e.x, e.y, e.z, 2, 1.2, 1.9, 2.1, { x: 0, y: -4.5, z: 0.8 }); }
  }
  for (let j = 0; j < SLIDE.length; j++) { const o = SLIDE[j], f = (i - o.t) * 0.9; if (f < 0 || f > 2.4) continue; const [h, u, roll] = toss(f, 15.2, 0.8, 15); stone(a, r.yard(o.x + o.w * u, 50.2 - (1.9 + o.v) * u, h), o.s, j, roll ? f * (5 + (j % 4)) : j); }
  // Bụi chảy theo đá dưới chân vách
  if (i > -2.5) for (let k = a.often(16); k > 0; k--) { const q = r.yard(WAY.spot(i).x - 6 + 9 * Math.random(), 49.6, 2 + 11 * Math.random()); a.smoke('dust', q.x, q.y, q.z, 1, 0.5, 1.5, 2, { x: 0, y: -3, z: 0.5 }); }
}

/** Nghiêng mình, rơi, đập xuống, bò dậy trong bụi. */
function fall(a: Brush, r: Reel, i: number) {
  const p = r.yard(PITX, PITY, 0.07), u = clamp((i - OFF) / (LAND - OFF)), root = r.view.root.position;
  if (i < LAND) a.decal('shade', { ...p, r: mix(9, 5.2, u), seed: 1, grow: u ** 1.4, k: span(i, 1.05, 1.5), hot: 0x000000, body: 0x0a0806, heat: 0 });
  if (r.at(OFF)) { const q = r.yard(42, 50.8, 15.6); a.smoke('dust', q.x, q.y, q.z, 22, 5, 2.4, 2.2); clods(a, q, 14, 7, 2.2, 0.3); r.shake(0.7); }
  for (let j = 0; j < RIMROCK.length; j++) { const o = RIMROCK[j], f = i - o.t; if (f < 0 || i > LAND + 0.6) continue; const [h, v, roll] = toss(f, 15.6, 1.2, 21); stone(a, r.yard(o.x + o.w * v, 50.5 - o.v * v, h), o.s, j, roll ? f * (4 + (j % 5)) : j); }
  if (i > OFF && i < LAND) for (let k = a.often(36); k > 0; k--) { const e = Math.random() - 0.5; a.smoke('dust', root.x + e * 4, root.y + 3 + 3.5 * Math.random(), root.z + 1.5 * e, 1, 0.5, 1.1, 1.3, { x: 0, y: 2, z: 0 }); }
  if (r.at(LAND)) {
    a.smoke('dust', p.x, p.y + 0.6, p.z, 44, 15, 2.4, 1.5); for (let k = 0; k < 16; k++) { const t = (k / 16) * TAU; a.smoke('dust', p.x + sin(t) * 3.4, p.y + 0.8, p.z + cos(t) * 3.4, 3, 3, 2.7, 1.7, { x: sin(t) * 7, y: 3.5, z: cos(t) * 7 }); }
    clods(a, p, 34, 15, 3, 0.24); r.shake(2.2);
  }
  // Bụi còn lởn vởn sau lưng và dưới chân nó: mặt và cặp sừng phải nhìn thấy
  if (i > LAND + 0.05 && i < 3.15) for (let k = a.often(24 * (1 - span(i, 2.7, 3.1)) + 6); k > 0; k--) { const t = Math.random() * TAU, d = 1.5 + 3 * Math.random(); a.smoke('dust', p.x + sin(t) * d, p.y + 0.4 + 1.3 * Math.random(), p.z + cos(t) * d - 1.6, 1, 0.7, 1.4, 1.5, { x: 0, y: 0.5, z: 0 }); }
  if (r.at(RISE)) { a.smoke('dust', root.x, root.y + 4, root.z - 1, 12, 3.4, 1.5, 1.1); r.shake(0.4); }
  for (const l of HOOF) for (const m of l) if (m.t > OUT && r.at(m.t)) { const q = r.yard(m.x, m.y, 0.05), big = l === HOOF[0] || l === HOOF[1]; a.smoke('dust', q.x, q.y + 0.2, q.z, big ? 9 : 5, 3, 1.3, 1.5); if (big) clods(a, q, 7, 5); if (big) r.shake(0.62); }
}

/** Lúc nói: gánh, nâng cả núi, quét sừng, nện tan. */
function say(a: Brush, r: Reel, s: number) {
  const after = r.i > 5.72 && s < 0, k = after ? 1 : s, secs = r.secs, old = 1 - span(r.i, 7.1, 7.48); if (k < 0) return;
  // Gánh: bốn móng lún, sân rạn dưới chân
  if (k > 0.14) a.decal('crack', { ...r.near(0, 0.2, 0.05), r: 4.2, seed: 21, grow: clamp((k - 0.14) / 0.09), k: 0.8 * old, hot: PALE, body: 0x2e2620, heat: 0 });
  for (const [t, x, y] of [[0.137, 1.44, -0.6], [0.197, -1.44, -1]] as const) if (r.on(t)) { const p = r.near(x, y, 0.05); a.smoke('dust', p.x, p.y + 0.2, p.z, 9, 3, 1.2, 1.4); clods(a, p, 6, 5); r.shake(0.5); }
  if (r.on(0.155)) { for (const x of [-1.4, 1.4]) { const p = r.near(x, 1.3, 0.05); a.smoke('dust', p.x, p.y + 0.2, p.z, 6, 3, 1.2, 1.3); } r.shake(0.4); }
  // Nâng núi: đá và bụi mưa xuống suốt lúc giữ
  if (r.on(LIFT)) { const p = r.near(0, 1.4, 0.05); a.smoke('dust', p.x, p.y + 0.3, p.z, 20, 5, 1.7, 1.8); clods(a, p, 12, 8, 1.4); r.shake(0.9); }
  if (s > LIFT && s < 0.56) { for (let n = a.often(34 * bump(s, LIFT, 0.3, 0.45, 0.56)); n > 0; n--) { const t = Math.random() * TAU, p = r.joint('nui', sin(t) * 2, 1 + 2.4 * Math.random(), cos(t) * 2); a.smoke('dust', p.x, p.y, p.z, 1, 0.4, 1.3, 1.1, { x: 0, y: -2.6, z: 0 }); } if (r.every(4.4, 7.4, 0.05) >= 0) r.shake(0.14); }
  for (let j = 0; j < RAIN.length; j++) { const o = RAIN[j], f = after ? 9 : (k - o.s) * secs; if (f < 0) continue; const [h, u, roll] = toss(f, o.h, 0.6, 13), d = o.r + o.v * min(u, 1.15); stone(a, r.near(sin(o.a) * d, -0.9 + cos(o.a) * d, h), o.e * old + 0.001, j, roll ? f * (3 + (j % 4)) : j); if (s >= 0 && u >= 1 && u < 1.03 && o.e > 0.2 && a.often(60)) { const p = r.near(sin(o.a) * d, -0.9 + cos(o.a) * d, 0.1); a.smoke('dust', p.x, p.y, p.z, 2, 1.6, 0.8, 0.8); } }
  // Hạ nửa chừng, quét sừng từ trái sang phải: bụi và sỏi dạt theo sừng
  if (r.on(SET)) { for (const x of [-1.45, 1.45]) { const p = r.near(x, 1.4, 0.05); a.smoke('dust', p.x, p.y + 0.2, p.z, 12, 4, 1.3, 1.5); clods(a, p, 8, 6); } r.shake(0.9); }
  if (s > SWEEP[0] && s < SWEEP[1]) { const u = (s - SWEEP[0]) / (SWEEP[1] - SWEEP[0]), v = sin(PI * u); for (let n = a.often(80 * v); n > 0; n--) { const p = r.joint('head', (n % 2 ? 1 : -1) * 2.2 * Math.random(), -0.4, -2.6 - Math.random()), q = r.near(-3, 0, 0), o = r.near(0, 0, 0); p.y = o.y + 0.2 + 0.5 * Math.random(); a.smoke('dust', p.x, p.y, p.z, 1, 1, 1, 1.5, { x: (q.x - o.x) * 2.4 * v, y: 0.8, z: (q.z - o.z) * 2.4 * v }); } }
  for (let j = 0; j < SWEPT.length; j++) { const o = SWEPT[j], at = mix(SWEEP[0] + 0.03, SWEEP[1] - 0.01, j / 21), f = after ? 9 : (k - at) * secs; if (k < SET) break; const [h, u, roll] = f > 0 ? toss(f, 0.05, o.up, 14) : REST; stone(a, r.near(o.x - o.d * u, o.y + 0.25 * o.d * u, h), o.s * old * span(k, SET, SET + 0.02) + 0.001, j + 3, roll ? f * 9 : j); }
  // Nện: sân vỡ, vành đất đá chạy qua chỗ đội đứng
  if (k >= SMASH) {
    const f = after ? 9 : (k - SMASH) * secs, p = r.near(0, 1.9, 0.06), g = clamp(f / 0.1);
    a.decal('crack', { ...p, r: 11, seed: 27, grow: g, k: old, hot: PALE, body: 0x241c16, heat: 0 }); a.decal('mud', { ...p, y: p.y - 0.01, r: 4, seed: 6, grow: g * 1.2, k: 0.85 * old, hot: PALE, body: DARK, heat: 0 }); rim(a, p, 3.5, g * old, 1.1, true);
    if (f < 1.6) { const R = 2 + 30 * f; a.wall('earth', { ...p, yaw: r.yaw, r: R, arc: TAU, h: 2.5, lean: 1.4, k: 0.75 * (1 - span(f, 0.6, 1.4)), seed: 5, hot: PALE, heat: 0.2, body: 0x8a7860 }); a.decal('shock', { ...p, r: R * 1.1, seed: 7, grow: 0.97, k: 0.6 * (1 - span(f, 0.5, 1.3)), hot: PALE, body: 0xa8967c, heat: 0.25 }); if (!after && f < 1.2) for (let n = a.often(70); n > 0; n--) { const t = (Math.random() - 0.5) * 2.6, q = r.near(sin(t) * R, 1.9 + cos(t) * R, 0.4); a.smoke('dust', q.x, q.y, q.z, 1, 2, 1.3, 2.2); } }
    for (let j = 0; j < BLAST.length; j++) { const o = BLAST[j], [h, u, roll] = toss(f * 1.1, 0.1, o.up, 16), d = o.r + o.d * min(u, 1.16); stone(a, r.near(sin(o.a) * d, 1.9 + cos(o.a) * d, h), o.s * old + 0.001, j + 9, roll ? f * (4 + (j % 5)) : j); }
  }
  if (r.on(SMASH)) { const p = r.near(0, 2, 0.1); a.smoke('dust', p.x, p.y + 0.4, p.z, 28, 16, 1.9, 1.9); clods(a, p, 18, 14, 1.8, 0.24); r.shake(2.1); }
  // Mài nốt cho nát vụn
  if (s > GRIND[0] && s < GRIND[1] - 0.01) for (let n = a.often(40); n > 0; n--) { const p = r.joint('haR', 0, -0.5, -0.3); p.y = r.y + 0.1; a.smoke('dust', p.x, p.y, p.z, 1, 1.2, 0.8, 0.8); }
  for (let n = 0; n < 4; n++) if (r.on(GRIND[0] + 0.012 + 0.016 * n)) { const p = r.joint('haR', 0, -0.5, 0.2); p.y = r.y + 0.05; clods(a, p, 5, 4.5, 0.4, 0.11); r.shake(0.22); }
}

const STEPS = CLIMB.map((t, n) => [t, 's', 0.62 + 0.06 * n, 0.95 - 0.02 * n] as const), OUTS = WALK.map((t, n) => [t, 's', n === 3 ? 1 : 0.85 + 0.04 * n, 0.86 + 0.04 * (n % 2)] as const);
export const film: BossFilm = {
  scene: {
    follow: true, title: 6.03, open: 5.3, slow: [[-2.9, 0.36, 0.8], [0.36, 1.1, 0.68], [1.5, 2.24, 0.42], [3.05, 4.4, 0.85]], beats: [{ at: 0.72, k: 'eye' }],
    shots: [
      { at: -5.3, yard: true, from: [29.4, 24.6, 1.9], to: [28.9, 25.7, 0.8], look: [31, 35.4, 0], lookTo: [30.8, 34.4, 0.4], fov: [48, 42] },
      { at: -3.22, yard: true, from: [27.5, 26.4, 0.2], to: [27.62, 26.6, 0.2], look: [30, 30.4, 0.5], lookTo: [30, 30.4, 0.62], fov: [36, 33] },
      { at: -2.4, yard: true, from: [29.4, 31.6, 1.4], to: [28.6, 32.4, 1.3], look: [51, 52, 7.4], lookTo: [48, 53.2, 18.6], fov: [30, 31] },
      { at: -0.95, yard: true, track: true, from: [34, 34.5, 1.2], to: [32.6, 34, 1.2], look: [0, 0, 1], lookTo: [0, 0, 2.6], fov: [33, 29] },
      { at: 0.3, yard: true, from: [41.6, 32.6, 1.6], to: [39.4, 33.4, 1.5], look: [42, 52, 19.6], lookTo: [42, 51.8, 18.6], fov: [32, 28] },
      { at: 1.1, yard: true, track: true, from: [27.6, 35.4, 0.7], to: [26.8, 34.6, 0.8], look: [0, 0, 3.4], lookTo: [0, 0, 3.2], fov: [27, 38] },
      { at: 1.98, yard: true, from: [23.4, 31.6, 1.3], to: [24, 32.4, 1.6], look: [32.6, 43.4, 5.2], lookTo: [32.4, 43.2, 3.2], fov: [62, 54] },
      { at: 2.72, yard: true, from: [26.6, 32.4, 1.2], to: [25.6, 31, 1.3], look: [32, 42.6, 4], lookTo: [30.6, 42, 3.7], fov: [44, 46] },
      { at: 3.62, yard: true, from: [19.4, 36.4, 0.9], to: [19.8, 32.4, 1.3], look: [29.6, 41.6, 3.4], lookTo: [27.6, 40, 3.6], fov: [52, 48] },
      { at: 5.72, from: [3, 13.6, 1.5], to: [2.4, 12.4, 1.1], look: [2.8, 0, 3.9], lookTo: [2.9, 0, 3.8], fov: [46, 45] },
    ],
  },
  stood: 4.6, calm: [4.6, 5.7], draw,
  cues: [...QUAKE.map((t, n) => [t, 'm', 0.5 + 0.12 * n, 0.9] as const), ...STEPS, [0.66, 'k', 0.55, 1.1], [TURN[0], 's', 0.7, 1.05], [TURN[1], 's', 0.75, 0.95], [OFF, 'v', 1], [LAND - 0.01, 'd', 1.3, 0.85], [RISE, 'r', 0.9], ...OUTS, [6.2, 'd', 0.75, 1.1]],
  say: [[0.137, 's', 0.9, 0.95], [0.197, 's', 1, 0.88], [LIFT, 't'], [SET, 's', 1, 0.85], [SWEEP[0] + 0.02, 'v', 0.7, 0.9], [SWING + 0.02, 'r', 0.7, 1.1], [SMASH - 0.01, 'u']],
  hits: [SMASH],
  talk: {
    size: 7.6, cuts: [
      { at: 0, from: 0.46, to: 0.3, far: [1.42, 1.46], up: [0.15, 0.1], aim: 0.85, fov: [58, 54], side: 1 },
      { at: 0.24, from: 1.42, to: 1.16, far: [1.5, 1.7], up: [0.07, 0.07], aim: 0.86, fov: [60, 59], side: -1 },
      { at: 0.56, from: 0.12, to: -0.1, far: [1.36, 1.5], up: [0.2, 0.17], aim: 0.9, fov: [56, 56], side: -1 },
      { at: 0.775, from: 0.38, to: 0.26, far: [1.4, 1.62], up: [0.07, 0.16], aim: 0.92, fov: [62, 58], side: -1 },
    ],
  },
};
