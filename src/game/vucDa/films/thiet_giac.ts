import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';
import type { Brush, V3 } from '../art/kit';
import { CRASH, HALT, HEAVE, LAND, OFF, RAM, SCRAPE, STAB, STAMP, WAY } from '../bosses/thiet_giac_vao';

const HOT = 0xff9a2c, RED = 0xff3c06, DIRT = 0x2e2622, ROCK = 0x4c4642, SPARK = 0xffa030, { max, min, atan2, hypot, PI } = Math;
const way = (p: V3, q: V3) => atan2(p.x - q.x, p.z - q.z);
/** Điểm trên đường chạy ở giờ phim `t`, lệch sang phải hướng chạy `b` m. */
const track = (r: Reel, t: number, b = 0, h = 0) => { const p = WAY.spot(t), q = WAY.spot(t + 0.02), l = hypot(q.x - p.x, q.y - p.y) || 1; return r.yard(p.x + ((q.y - p.y) / l) * b, p.y - ((q.x - p.x) / l) * b, p.h + h); };

/** Đá mép vách bị đá văng: lúc văng, lệch ngang, cỡ. Mười tảng đầu rơi dọc đường chạy, phần còn lại vỡ ra cùng cú lao khỏi mép. */
const LOOSE = Array.from({ length: 28 }, (_, i) => {
  const run = i < 10, t = run ? -1.25 + i * 0.14 : 0.05 + 0.3 * rnd(3, i), p = WAY.spot(run ? t : OFF);
  return { t, x: p.x + (run ? 0.9 + 1.2 * rnd(1, i) : 0.7 * rnd(1, i)), y: p.y + (run ? 0 : (rnd(16, i) - 0.5) * 6), h: p.h - (run ? 0 : 0.5), s: 0.24 + 0.5 * rnd(2, i) ** 2 + (run ? 0 : 0.12), vx: (run ? 3.5 : 2) + 5 * rnd(4, i), vy: (rnd(5, i) - 0.5) * (run ? 6 : 3), vh: 1 + 3 * rnd(6, i) };
});
/** Giờ của từng khúc rãnh móng cày trên sân. */
const FURROW = Array.from({ length: 11 }, (_, i) => LAND + 0.03 + ((HALT - 0.2 - LAND) * i) / 10);
/** Đá xếp hai bờ huyệt: bờ nào, cách chân boss bao xa, ra xa tâm bao nhiêu, cỡ. */
const PIT0 = 4.3, PIT = 8.6, BANK = Array.from({ length: 48 }, (_, i) => ({ side: i % 2 ? 1 : -1, d: 0.1 + (i / 48) * PIT + 0.3 * rnd(8, i), out: 1.15 + 1.1 * rnd(9, i) ** 1.5, s: 0.13 + 0.4 * rnd(10, i) ** 2.2, v: 3.2 + 3.6 * rnd(11, i) }));
/** Phiến đá bị hất tung rồi cắm quanh huyệt: từ đâu, tới đâu (phải, trước mặt), lúc rơi xuống (phần câu), rộng, cao, dày. */
const SLAB = [[-0.9, 6.3, -3.5, 5.6, 0.878, 0.85, 1.45, 0.26], [4.6, 4.9, 4.6, 4.9, 0.893, 0.8, 1.2, 0.24], [-0.3, 7, -4.3, 8, 0.908, 0.95, 1.2, 0.28], [5.7, 8.2, 5.7, 8.2, 0.908, 0.7, 0.95, 0.22], [-0.2, 8.4, -4.7, 11.2, 0.935, 0.7, 1.05, 0.22]] as const;

/** Huyệt xẻ trên sân: `s` phần câu, `secs` câu dài mấy giây, `k` độ hiện, `sink` chìm xuống bao nhiêu m. */
function pit(a: Brush, near: Reel['near'], yaw: number, s: number, secs: number, k: number, sink: number) {
  if (s < STAB - 0.005) return;
  const g = clamp((s - STAB) / 0.15) ** 0.8, hot = mix(1.7, 0.55, span(s, 0.66, 0.9)), p = near(0, PIT0 - 0.5, 0.07);
  a.decal('mud', { ...p, yaw, r: 1.9, len: PIT + 1, seed: 5, grow: g, k: 0.95 * k, hot: HOT, body: 0x241c18, heat: 0 });
  a.decal('crack', { ...p, yaw, r: 1.7, len: PIT + 1.4, seed: 11, grow: g, k, hot: HOT, body: RED, heat: hot });
  a.decal('burn', { ...p, yaw, y: p.y + 0.02, r: 0.8, len: PIT + 0.5, seed: 8, grow: g, k: 0.95 * k, hot: RED, body: 0x0c0908, heat: 0.35 * hot });
  for (let i = 0; i < BANK.length; i++) {
    const o = BANK[i], age = (s - STAB - (o.d / PIT) ** 1.25 * 0.15) * secs; if (age < 0) continue;
    const fly = clamp(age / (o.v / 9)), q = near(o.side * mix(0.4, o.out, fly), PIT0 + o.d, max(o.s * 0.28, o.v * age - 9 * age * age) - sink);
    a.solid('rock', { ...q, s: [o.s, o.s * 0.8, o.s * 1.15], rx: i + 5 * fly, ry: i * 2.1, rz: 3 * fly, hex: ROCK, tone: 0.75 + 0.5 * rnd(12, i), glow: RED, heat: 0.06 * (1 - span(age, 0.2, 1)) });
  }
  for (let i = 0; i < SLAB.length; i++) {
    const [x0, y0, x1, y1, down, w, h, d] = SLAB[i], still = x0 === x1, from = still ? STAMP : HEAVE + 0.008 * i, age = (s - from) * secs, T = (down - from) * secs; if (age < 0) continue;   // phiến đứng yên: bật dựng lên khỏi sàn vì cú dậm
    const u = clamp(age / T), set = span(age, T, T + 0.1), q = near(mix(x0, x1, u), mix(y0, y1, u), (still ? -1.2 * (1 - u) : (1 - u) * 0.2 + 4 * (4.2 + 0.9 * rnd(13, i)) * u * (1 - u)) + u * h * 0.55 - 0.12 * set - sink);
    a.solid('rock', { ...q, s: [w, h, d], rx: (1 - u) * (still ? 1 : 5 + i) + 0.12 * (rnd(14, i) - 0.5), ry: (x1 < 0 ? 0.35 : -0.35) + (1 - u) * 2, rz: (still ? 0 : (1 - u) * (3 - i)) + (x1 < 0 ? 0.16 : -0.14), hex: 0x5c544e, tone: 0.85 + 0.35 * rnd(15, i), glow: RED, heat: 0.06 * (1 - span(age, 0.1, 0.9)) });
  }
}

/** Nện một cú: nứt sân, vành bụi, tia lửa. */
function crash(a: Brush, p: V3, R: number, n: number) {
  a.smoke('dust', p.x, p.y + 0.3, p.z, n, R * 1.5, 1.5, 1.5); a.sparks(p.x, p.y + 0.25, p.z, { n: n * 3, speed: 5 + R, spread: 0.7, hex: SPARK, life: 0.9, size: 0.045, grav: 13, area: R * 0.3, floor: p.y, trail: 0.05 });
}

function draw(a: Brush, r: Reel) {
  const i = r.i, s = r.say, root = r.view.root.position;
  // Sân vắng: nền rung, sỏi nhảy trên ray mỗi lúc một cao, bụi rơi từ vách
  if (i < RAM) {
    const hum = clamp((i + 3.5) / 2.6) ** 1.6;
    for (let j = 0; j < 30; j++) { const f = 7 + 3 * rnd(21, j), u = (i * f * 0.5 + rnd(22, j)) % 1, hop = 4 * u * (1 - u) * hum * (0.14 + 0.34 * rnd(23, j)), q = r.yard(28 + (rnd(24, j) - 0.5) * 0.8 + (j % 4 === 3 ? 1.2 : 0), 26 + 3.6 * rnd(25, j) ** 1.5, 0.05 + hop); a.solid('rock', { ...q, s: 0.03 + 0.06 * rnd(26, j) ** 1.5, rx: j + i * 6 * hum, ry: j * 2, hex: 0x6a5c52, tone: 0.8 + 0.5 * rnd(27, j) }); }
    if (i < -1 && a.often(5)) { const q = r.yard(26 + 6 * Math.random(), 25 + 6 * Math.random(), 0.05); a.smoke('dust', q.x, q.y, q.z, 1, 0.3, 0.5, 1.2); }
  }
  for (const t of [-3.3, -2.75, -2.25, -1.8, -1.35]) if (r.at(t)) r.shake(0.16 + 0.1 * (t + 3.3));
  // Chạy: cột bụi kéo dài sau đuôi, nanh và móng mài đá toé lửa
  if (i < OFF + 0.05) {
    const far = i < -1.35, n = a.often(far ? 60 : 46); for (let j = 0; j < n; j++) { const q = track(r, i - 0.16 - 0.1 * Math.random(), (Math.random() - 0.5) * 3, 0.4); a.smoke(far && j % 3 === 0 ? 'smoke' : 'dust', q.x, q.y, q.z, 1, far ? 2.6 : 2, far ? 4.6 : 2, far ? 2.4 : 1.4, { x: 0, y: far ? 3.4 : 1, z: 0 }); }
    for (let j = a.often(30); j > 0; j--) { const q = track(r, i, j % 2 ? 1.2 : -1.2, 0.15); a.sparks(q.x, q.y, q.z, { n: 5, speed: 7, spread: 0.4, dir: { x: -0.6, y: 0.8, z: 0.2 }, hex: SPARK, life: 0.8, size: far ? 0.2 : 0.05, grav: 11, trail: 0.06 }); }
    const b = r.every(-1.3, OFF, 0.2127); if (b >= 0) r.shake(0.2 + 0.03 * b);
  }
  // Nanh nung đỏ suốt đường vào và lúc cắm xuống
  const glow = i < HALT ? 1 : 0.55 + 0.45 * span(s, 0.4, 0.5); if (i < 4.5 || s >= 0 || i > 5.7) for (const k of [-1, 1]) { const p = r.joint('dauHoi', k * 1.62, 1.05, -1.95), far = i < -1.3; a.sprite('glow', p.x, p.y, p.z, { size: far ? 2.6 : 1.25, k: (far ? 1 : 0.62) * glow, hot: 0xffc060, body: RED }); }
  // Đá rơi khỏi mép vách
  for (let j = 0; j < LOOSE.length; j++) {
    const o = LOOSE[j], f = i - o.t; if (f < 0 || i > 2.3) continue;
    const x = o.x + o.vx * f, y = o.y + o.vy * f, h = o.h + o.vh * f - 10.5 * f * f; if (h < -0.6) continue;
    a.solid('rock', { ...r.yard(x, y, h), s: [o.s, o.s * 0.85, o.s * 1.1], rx: f * (4 + j % 5), ry: j, rz: f * 3, hex: ROCK, tone: 0.8 + 0.5 * rnd(7, j) }); if (h < 0.5 && a.often(40)) { const q = r.yard(x, y, 0.2); a.smoke('dust', q.x, q.y, q.z, 2, 2, 0.9, 1); }
  }
  if (r.at(OFF - 0.02)) { const q = track(r, OFF, 0, -0.3); a.smoke('dust', q.x, q.y, q.z, 14, 4, 2, 1.6); a.sparks(q.x, q.y + 0.3, q.z, { n: 40, speed: 9, spread: 0.6, hex: SPARK, life: 1, size: 0.06, grav: 12, area: 1.2, trail: 0.06 }); r.shake(0.5); }
  // Bay: bụi và tàn lửa rơi lại sau lưng
  if (i > OFF && i < LAND) for (let j = a.often(34); j > 0; j--) { const k = Math.random() - 0.5; a.sparks(root.x + k * 2.6, root.y + 0.8 + Math.random() * 3, root.z + k * 1.5, { n: 2, speed: 1.6, spread: 1, hex: 0xff7a20, life: 1.1, size: 0.05, grav: 4, trail: 0.05 }); if (i < 0.9) a.smoke('dust', root.x - 1.5, root.y + 0.3, root.z, 1, 0.8, 0.9, 0.9); }
  // Nện xuống ray, bốn móng cày tới chỗ húc toa rồi trượt quay người
  if (r.at(LAND)) { crash(a, track(r, LAND + 0.05, 0, 0.1), 4.5, 24); r.shake(1.3, track(r, LAND)); }
  if (r.at(LAND + 0.11)) { crash(a, track(r, LAND - 0.06, 0, 0), 3, 10); r.shake(0.7, track(r, LAND)); }
  const old = 1 - span(i, 7.1, 7.5), heat = 1.6 * Math.exp(-max(0, i - LAND) * 1.1);
  if (i >= LAND) {
    const p = r.yard(14.4, 26.7, 0.06); a.decal('crack', { ...p, r: 5.2, seed: 3, yaw: 0.4, grow: clamp((i - LAND) / 0.14), k: old, hot: HOT, body: RED, heat }); a.decal('shock', { ...p, r: 1 + 9 * clamp((i - LAND) / 0.5), k: 0.7 * (1 - span(i, LAND + 0.1, LAND + 0.5)), hot: 0xd8c0a0, body: 0x6a5a4c, heat: 0.4 });
    for (let j = 0; j + 1 < FURROW.length; j++) for (const k of [-1.05, 1.05]) { if (i < FURROW[j]) break; const A = track(r, FURROW[j], k, 0.05), B = track(r, FURROW[j + 1], k, 0.05), L = hypot(B.x - A.x, B.z - A.z); a.decal('claw', { ...A, yaw: way(A, B), r: 0.5, len: L + 0.35, n: 2, seed: j * 2 + k, grow: clamp((i - FURROW[j]) / (FURROW[j + 1] - FURROW[j])), k: 0.9 * old, hot: HOT, body: DIRT, heat: 1.3 * Math.exp(-(i - FURROW[j]) * 2.2) }); }
  }
  if (i > LAND + 0.02 && i < HALT - 0.1) {
    const slow = 1 - span(i, RAM + 0.3, HALT - 0.1); for (let j = a.often(70 * slow + 12); j > 0; j--) { const q = track(r, i - 0.03, j % 2 ? 1.1 : -1.1, 0.12); a.sparks(q.x, q.y, q.z, { n: 4, speed: 8 * slow + 2, spread: 0.35, dir: { x: -0.8, y: 0.7, z: 0.3 }, hex: SPARK, life: 0.7, size: 0.045, grav: 13, floor: 0.02, trail: 0.07 }); if (j % 2) a.smoke('dust', q.x, q.y + 0.2, q.z, i > RAM + 0.2 ? 2 : 1, 1.8, i > RAM + 0.2 ? 1.7 : 1.2, 1.5); }
  }
  // Húc toa: lửa sắt toé, toa lộn nhào rồi nằm nghiêng
  if (r.at(RAM)) { const q = r.yard(27.9, 31.6, 1.2); a.sparks(q.x, q.y, q.z, { n: 110, speed: 13, spread: 0.6, dir: { x: 0.8, y: 0.6, z: 0.2 }, hex: 0xffc060, life: 0.9, size: 0.05, grav: 13, area: 0.7, floor: 0, trail: 0.08 }); a.smoke('coal', q.x, q.y, q.z, 10, 4, 1.3, 1.2); r.shake(1.2); }
  if (i > RAM && i < RAM + 0.14) { const q = r.yard(27.9, 31.6, 1.3); a.sprite('flare', q.x, q.y, q.z, { size: 5, k: 1 - (i - RAM) / 0.14, hot: 0xffe0a0, body: HOT }); }
  for (const [t, x, y, n] of [[CRASH, 37.5, 27.8, 12], [CRASH + 0.42, 40.6, 26.3, 7]] as const) if (r.at(t)) { const q = r.yard(x, y, 0.2); a.smoke('dust', q.x, q.y, q.z, n, 3, 1.3, 1.3); a.sparks(q.x, q.y, q.z, { n: n * 3, speed: 7, spread: 0.6, hex: SPARK, life: 0.7, size: 0.04, grav: 13, floor: 0, trail: 0.06 }); r.shake(n * 0.04, q); }
  // Hơi phụt lỗ mũi: hai nhịp lúc vừa dừng, một nhịp trước khi nói, một nhịp lúc gườm
  const puff = bump(i, 3.68, 3.72, 3.86, 3.95) + bump(i, 4.2, 4.24, 4.36, 4.45) + (s >= 0 ? bump(s, 0.01, 0.03, 0.07, 0.1) + bump(s, 0.9, 0.92, 0.97, 1) : 0) + bump(i, 6.15, 6.2, 6.4, 6.5);
  if (puff > 0.05) for (let j = a.often(46 * puff); j > 0; j--) { const k = j % 2 ? 1 : -1, p = r.joint('dauHoi', k * 0.3, -0.26, -2.6), q = r.joint('dauHoi', k * 0.95, -0.75, -4.4); a.smoke('steam', p.x, p.y, p.z, 1, 0.45, 0.62, 0.85, { x: (q.x - p.x) * 3, y: (q.y - p.y) * 2.2, z: (q.z - p.z) * 3 }); }
  say(a, r, s, old);
}

/** Lúc nói: nó đào mộ. */
function say(a: Brush, r: Reel, s: number, old: number) {
  const after = r.i > 5.72 && s < 0, k = after ? 1 : s, secs = r.secs; if (k < 0) return;
  // Hai nhát cào: đất và lửa bắn ngược ra sau
  for (let n = 0; n < 2; n++) {
    const u = clamp((k - SCRAPE[n]) / 0.045), x = 1.12 + 0.12 * n; if (k < SCRAPE[n] - 0.01) continue;
    a.decal('claw', { ...r.near(x, 2.75, 0.05), yaw: r.yaw + PI, r: 0.62, len: 2.9, n: 3, seed: 41 + n, grow: u, k: 0.95 * old, hot: HOT, body: DIRT, heat: 1.5 * Math.exp(-(k - SCRAPE[n]) * secs * 2.4) });
    if (s >= 0 && u > 0 && u < 1) { const p = r.near(x, mix(2.4, 0.5, u), 0.12), d = r.near(x + 0.15, -9, 3.4), q = { x: d.x - p.x, y: 4.6, z: d.z - p.z }; a.sparks(p.x, p.y, p.z, { n: 7, speed: 12, spread: 0.28, dir: { x: q.x * 0.1, y: 0.45, z: q.z * 0.1 }, hex: SPARK, life: 0.8, size: 0.045, grav: 13, floor: 0.02, trail: 0.07 }); a.sparks(p.x, p.y, p.z, { n: 6, speed: 9, spread: 0.3, dir: { x: q.x * 0.1, y: 0.6, z: q.z * 0.1 }, hex: 0x5a4838, life: 1, size: 0.11, grav: 15, floor: 0.02, trail: 0 }); a.smoke('dust', p.x, p.y + 0.1, p.z, 1, 1.4, 1, 1, { x: q.x * 0.5, y: 1.4, z: q.z * 0.5 }); }
    if (r.on(SCRAPE[n] + 0.012)) r.shake(0.3);
  }
  // Cắm nanh, đất rách dần về phía đội
  if (r.i < 7.44) pit(a, (x, y, h) => r.near(x, y, h), r.yaw, k, secs, 1, 0);
  if (r.on(STAB)) { const p = r.near(0, 4.6, 0.3); crash(a, p, 3, 14); r.shake(0.8); }
  const head = clamp((s - STAB) / 0.15) ** 0.8;
  if (s > STAB && head < 1) {
    a.wall('earth', { ...r.near(0, PIT0 + PIT * max(0, head - 0.4), 0), yaw: r.yaw, len: max(0.3, PIT * min(head, 0.4)), h: 2.4, k: 0.85, up: 1, seed: 4, hot: HOT, heat: 0.5, body: 0x3a2e28 });
    const p = r.near(0, PIT0 + PIT * head, 0.2); a.sparks(p.x, p.y, p.z, { n: 6, speed: 9, spread: 0.4, hex: 0xff8a20, life: 0.9, size: 0.055, grav: 13, area: 0.7, floor: 0.02, trail: 0.05 }); a.sparks(p.x, p.y, p.z, { n: 5, speed: 8, spread: 0.4, hex: 0x55443a, life: 1.1, size: 0.13, grav: 15, area: 0.8, floor: 0.02, trail: 0 }); a.smoke('dust', p.x, p.y + 0.3, p.z, 2, 2.4, 1.2, 1.2); if (r.every(4.4, 7.4, 0.06) >= 0) r.shake(0.22);
  }
  // Hất đầu: đất đá phun theo nanh
  if (r.on(HEAVE + 0.01)) { for (const y of [5, 6.6, 8.2]) { const p = r.near(0, y, 0.3); a.sparks(p.x, p.y, p.z, { n: 30, speed: 12, spread: 0.35, hex: 0xff8a20, life: 1.2, size: 0.06, grav: 14, area: 1, floor: 0.02, trail: 0.06 }); a.sparks(p.x, p.y, p.z, { n: 22, speed: 11, spread: 0.4, hex: 0x55443a, life: 1.3, size: 0.14, grav: 15, area: 1, floor: 0.02, trail: 0 }); a.smoke('dust', p.x, p.y, p.z, 5, 3.4, 1.5, 1.3); } r.shake(0.6); }
  // Dậm hai móng, phiến đá rơi xuống cắm quanh huyệt
  if (r.on(STAMP)) { for (const x of [-1.15, 1.15]) crash(a, r.near(x, 1.7, 0.1), 4, 12); r.shake(1.4); }
  if (k >= STAMP) { const f = after ? 9 : (k - STAMP) * secs, p = r.near(0, 1.8, 0.06); a.decal('crack', { ...p, r: 4.6, seed: 17, grow: clamp(f / 0.12), k: old, hot: HOT, body: RED, heat: mix(0.35, 1.6, Math.exp(-f * 1.3)) }); if (f < 0.5) a.decal('shock', { ...p, r: 1 + 11 * f * 2, k: 0.8 * (1 - f * 2), hot: 0xd8c0a0, body: 0x6a5a4c, heat: 0.4 }); }
  for (const o of SLAB) if (r.on(o[4])) { const p = r.near(o[2], o[3], 0.15); a.smoke('dust', p.x, p.y, p.z, 6, 2.6, 1.1, 1.2); a.sparks(p.x, p.y, p.z, { n: 10, speed: 5, spread: 0.7, hex: 0x6a5a4c, life: 0.8, size: 0.09, grav: 14, floor: 0.02, trail: 0 }); r.shake(0.35, p); }
  // Hết phim: đá chìm dần, không biến mất đột ngột
  if (r.at(7.44)) { const o = r.near(0, 0, 0), { yaw } = r, c = Math.cos(yaw), d = Math.sin(yaw); a.play(1.6, (age) => pit(a, (x, y, h) => ({ x: o.x - d * y - c * x, y: o.y + h, z: o.z - c * y + d * x }), yaw, 1, 3, 1 - span(age, 0.5, 1.6), 1.6 * span(age, 0, 1.6))); }
}

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.05, open: 3.6, slow: [[0.14, 1, 0.5], [RAM - 0.04, RAM + 0.2, 0.42]],
    beats: [],
    shots: [
      { at: -3.6, yard: true, from: [27.3, 24.3, 0.3], to: [27.5, 24.9, 0.24], look: [28.5, 30, 0.75], lookTo: [28.5, 30, 0.66], fov: [36, 32] },
      { at: -2.58, yard: true, from: [22, 27, 1.5], to: [20.5, 26, 1.5], look: [-22, -14, 22], lookTo: [-16, -5, 16], fov: [34, 28] },
      // Một cảnh liền: bám theo nó chạy trên vách, khuỵu chân đạp khỏi mép, rơi xuống, đập móng lên ray rồi lao tiếp (người dùng 2027-01-02: đừng đang chạy bỗng đổi sang cảnh nhảy)
      { at: -1.3, yard: true, track: true, from: [1.6, 9, 15.2], via: [12, 13, 13], to: [31, 17.6, 1.1], look: [0, 0, 2.3], lookTo: [1, 0, 1.9], fov: [36, 50], shake: 0.015 },
      { at: 2.14, yard: true, from: [35.8, 22.7, 1.1], to: [34.8, 22, 1.3], look: [26.4, 31.2, 2], lookTo: [29.4, 31, 2.3], fov: [44, 48], shake: 0.02 },
      { at: 2.98, yard: true, from: [25.6, 20, 0.9], to: [26.8, 21, 1], look: [28.8, 31, 2.3], lookTo: [29, 30.6, 2.3], fov: [46, 42] },
      { at: 3.66, yard: true, from: [33.6, 21.2, 1.3], to: [32.2, 21.8, 1.7], look: [29, 29.4, 2.2], lookTo: [29, 29.2, 2.7], fov: [42, 39] },
      { at: 5.74, yard: true, from: [24.2, 15.4, 2.6], to: [25.8, 17, 2.3], look: [26.5, 29, 2.6], lookTo: [27, 29, 2.5], fov: [44, 39] },
    ],
  },
  stood: 4.6, calm: [4.6, 5.68],
  cues: [
    [-3.45, 'm', 0.8, 0.85], [-2.55, 'm', 1, 1], [-1.742, 's', 0.45, 0.85], [-1.317, 's', 0.6, 0.9], [-1.1, 's', 0.6, 1.05], [-0.891, 's', 0.7, 0.9], [-0.674, 's', 0.7, 1.05], [-0.466, 's', 0.8, 0.9], [-0.249, 's', 0.8, 1.05], [-0.04, 's', 1, 0.88],
    [OFF - 0.03, 'v', 1, 0.9], [0.72, 'k', 0.7, 0.95], [LAND - 0.015, 'd', 1.3, 0.85], [2.02, 's', 0.9, 0.95], [2.24, 's', 1, 1.05], [RAM - 0.015, 'd', 1.2, 1.12], [CRASH, 's', 1, 0.85], [3.7, 'r', 0.8, 1], [4.22, 'k', 0.5, 0.9],
  ],
  say: [[0.16, 't', 0.8, 1], [0.295, 's', 1, 0.9], [STAB - 0.01, 'k', 0.9, 0.9], [HEAVE, 'v', 0.9, 0.95], [STAMP - 0.01, 'u', 1.2, 0.9], [0.92, 's', 0.8, 0.85]],
  hits: [STAB, STAMP],
  talk: {
    size: 5.4,
    cuts: [
      { at: 0, from: 0.86, to: 0.64, far: [2.65, 2.4], up: [0.16, 0.14], aim: 0.52, fov: [44, 42], side: 1 },
      { at: 0.385, from: 0.8, to: 0.68, far: [3, 3], up: [0.52, 0.42], aim: 0.5, fov: [42, 42], side: 1 },
      { at: 0.69, from: 0.42, to: 0.27, far: [2.9, 2.6], up: [0.14, 0.18], aim: 0.7, fov: [46, 44], side: 1 },
    ],
  },
  gloom: (t) => 0.14 * (1 - span(t, -2.6, -2)),
  draw,
};
