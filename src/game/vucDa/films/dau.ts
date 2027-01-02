import type { Brush, V3 } from '../art/kit';
import { C, edge, EYE, M, SUN, WAY } from '../bosses/dau_phim';
import { bump, clamp, mix, rnd, span, type BossFilm, type Reel } from './film';

/**
 * "Từ giữa mặt trời": sân vắng chói nắng, nắng chớp tối, một chiếc lông thép rơi cắm phập xuống đất; chấm đen lớn dần giữa mặt trời, bóng khổng lồ quét qua sân, nó lộn vòng trên đỉnh rồi xoáy thẳng xuống máy,
 * dang cánh thép hãm sát đất, cắm cựa trượt tới. Nói "Bình minh sẽ không bao giờ trở lại": vươn cánh chói nắng, nhảy đá hai cựa, khép cánh như máy chém và cả sân tắt nắng một nhịp.
 */
const HOT = 0xfff8dc, SUNNY = 0xffc86a, STEEL = 0xb9c2cc, GOLD = 0xe8b040, WIND = 0xe9dcc0, INK = 0x2a2013, SAND = [0xb59a5c, 0x9a7f4a, 0xcbb27a], FLINT = 0xffd9a0;
/** Chỗ chiếc lông báo trước cắm xuống (toạ độ sân). */ const STUCK = [21.4, 17.5] as const; /** Mở màn trước giờ 0 mấy giây. */ const OPEN = 3.9;
const since = (r: Reel, c: number) => (r.say >= 0 ? (r.say - c) * r.secs : r.i >= M.hush - 0.02 ? (1 - c) * r.secs + r.i - M.hush : -1);
const talkAt = (t: number) => (t - M.stood) / (M.hush - M.stood);

/** Lông thép: rơi chao như lá, cắm phập, rung; cú hãm cánh thổi bật nó đi. */
function omen(pen: Brush, r: Reel) {
  const i = r.i, p = r.yard(STUCK[0], STUCK[1], 0); if (i > M.brake + 1.1) return;
  if (i < M.stick) { const u = clamp((i + OPEN) / (M.stick + OPEN)), d = span(u, 0.72, 1), sway = (1 - d) * Math.sin(u * 8.2), h = mix(7.4, 1.1, u ** 1.15); pen.solid('feather', { x: p.x + 1.5 * sway, y: p.y + mix(h, 0.7, d * d), z: p.z + 0.6 * (1 - d) * Math.cos(u * 6), s: 1.9, rx: mix(-0.25 + 0.35 * Math.cos(u * 8.2), -1.2, d), ry: mix(0.9 + 1.6 * u, 0.5, d), rz: 0.9 * sway, hex: STEEL, glow: SUNNY, heat: 0.15 + 0.9 * Math.max(0, Math.sin(u * 16.4)) ** 6 }); return; }
  const w = i - M.stick, blown = i - (M.brake + 0.22); if (blown < 0) { pen.solid('feather', { x: p.x, y: p.y + 0.62, z: p.z, s: 1.9, ry: 0.5, rx: -1.2 + 0.16 * Math.sin(w * 62) * Math.exp(-w * 6) + 0.1 * bump(i, -1.2, -1.05, -0.95, -0.5) * Math.sin(i * 40), hex: STEEL, glow: SUNNY, heat: 0.15 + 0.6 * Math.exp(-w * 7) }); return; }
  pen.solid('feather', { x: p.x + 2.4 * blown, y: p.y + 0.6 + 4.6 * blown - 2.6 * blown * blown, z: p.z + 15 * blown, s: 1.9, rx: -1.2 - 14 * blown, ry: 0.5 + 6 * blown, hex: STEEL, glow: SUNNY, heat: 0.3 });
}
/** Cát sỏi bắn lên theo cung ném rồi rơi; `dir`: phần thêm theo hướng lao. */
function chips(pen: Brush, at: V3, n: number, speed: number, up: number, size: number, life: number, dir: V3 = { x: 0, y: 0, z: 0 }) {
  const p = { ...at }, seed = p.x + up; pen.play(life, (q) => { for (let j = 0; j < (pen.calm ? n / 2 : n); j++) { const a = j * 2.4, e = rnd(j, seed), v = speed * (0.4 + 0.8 * e); pen.solid('rock', { x: p.x + (Math.cos(a) * v + dir.x) * q, y: Math.max(p.y + 0.04, p.y + up * (0.5 + 0.7 * rnd(j, 5)) * q - 9 * q * q), z: p.z + (Math.sin(a) * v + dir.z) * q, s: size * (0.5 + 0.8 * rnd(j, 6)) * (1 - span(q, life * 0.7, life)), rx: q * (5 + 6 * e) + j, ry: j, hex: SAND[j % 3] }); } });
}
/** Lông thép nhỏ văng ra rồi lả tả rơi. */
const shed = (pen: Brush, at: V3, n: number, seed: number, v = 5) => { const p = { ...at }; pen.play(2.2, (q) => { for (let j = 0; j < n; j++) { const a = rnd(j, seed) * 6.28, e = (1 - Math.exp(-3 * q)) * v * (0.5 + 0.7 * rnd(j, seed + 1)) / 2, y = p.y + 1.6 * (1 - Math.exp(-4 * q)) * rnd(j, seed + 2) - (1 + 0.8 * rnd(j, seed + 3)) * Math.max(0, q - 0.2); pen.solid('feather', { x: p.x + Math.cos(a) * e + 0.25 * Math.sin(q * 5 + j), y: Math.max(r0(p), y), z: p.z + Math.sin(a) * e, s: 0.6 * (1 - span(q, 1.7, 2.2)), rx: 0.5 * Math.sin(q * 6 + j), ry: a + 2 * q, rz: 0.9 * Math.cos(q * 5 + j), hex: j % 3 ? STEEL : GOLD, glow: SUNNY, heat: 0.3 }); } }); };
const r0 = (p: V3) => p.y - 3.4;
/** Mép cánh loé nắng: đốm sáng chạy từ vai ra đầu cánh, `u` 0…1. */
function gleam(pen: Brush, r: Reel, u: number, k: number, size = 1.3) { if (k > 0.01 && u > 0 && u < 1) for (const [n, s] of [['L', -1], ['R', 1]] as const) { const p = r.joint('ir0' + n, ...edge(s, u)); pen.sprite('flare', p.x, p.y, p.z, { size: size * (0.7 + 0.5 * u), k, hot: HOT, body: SUNNY, seed: 3 }); } }
/** Viền sáng dọc mép cánh. */
function rim(pen: Brush, r: Reel, k: number, w = 0.12, hot = HOT, body = SUNNY) { if (k > 0.01) for (const [n, s] of [['L', -1], ['R', 1]] as const) { let a = r.joint('ir0' + n, ...edge(s, 0.05)); for (let j = 1; j < 5; j++) { const c = r.joint('ir0' + n, ...edge(s, 0.05 + 0.24 * j)); pen.bolt(a, c, { w, beam: true, k, hot, body }); a = c; } } }

function draw(pen: Brush, r: Reel) {
  const i = r.i, body = r.view.root.position; omen(pen, r);
  if (i < M.show && pen.often(10)) { const p = r.yard(10 + 22 * Math.random(), 14 + 18 * Math.random(), 0.2); pen.smoke('dust', p.x, p.y, p.z, 1, 0.5, 1.3, 1.8, { x: 2.4, y: 0.2, z: 0 }); }
  if (r.at(M.stick)) { const p = r.yard(STUCK[0], STUCK[1], 0.05); r.shake(0.12, p); pen.sparks(p.x, p.y + 0.1, p.z, { n: 16, speed: 4, spread: 0.7, hex: FLINT, life: 0.4, floor: p.y, size: 0.03 }); pen.smoke('dust', p.x, p.y, p.z, 5, 1.2, 0.7, 0.8); chips(pen, p, 6, 1.2, 2.6, 0.1, 0.6); }
  // Nắng chói quanh chấm đen giữa mặt trời
  if (i > M.show - 0.1 && i < M.pull + 0.1) { const d = 150, p = r.yard(EYE[0] + SUN[0] * d, EYE[1] + SUN[1] * d, EYE[2] + SUN[2] * d), k = 1 - span(i, M.pull - 0.25, M.pull + 0.1); pen.sprite('glow', p.x, p.y, p.z, { size: 34, k: 0.55 * k, hot: HOT, body: SUNNY }); }
  // Bóng khổng lồ quét qua sân đúng hướng nắng
  if (i > -2.1 && i < 2.2) { const h = Math.max(0, body.y + 2.4 - r.y), x = body.x - (SUN[0] / SUN[2]) * h, z = body.z + (SUN[1] / SUN[2]) * h; if (h < 34) pen.decal('shade', { x, y: r.floor(x, z) + 0.03, z, r: 5.4 + 0.12 * h, k: 0.92 * (1 - span(h, 12, 34)) * (1 - span(i, M.land - 0.2, M.land)), heat: 0, grow: 1, hot: 0x000000, body: 0x0a0806 }); }
  // Lướt sát sân: gió kéo một vệt bụi, mỗi nhịp cánh quất bụi tung ra hai bên
  if (i > M.pull + 0.1 && i < -0.72) { const g = r.floor(body.x, body.z) + 0.2; if (pen.often(70)) pen.smoke('dust', body.x, g, body.z, 2, 5, 1.6, 1.1, { x: 5, y: 1, z: -6 }); }
  if (r.at(M.low + 0.02)) { const g = r.floor(body.x, body.z); r.shake(0.5, body); for (const k of [-3, 3]) { const p = r.joint('body', k, 0, 0); pen.smoke('dust', p.x, g + 0.2, p.z, 16, 9, 1.8, 1.1); } chips(pen, { x: body.x, y: g, z: body.z }, 18, 6, 5, 0.18, 0.9, { x: 9, y: 0, z: -9 }); }
  // Trên đỉnh: nó cụp cánh, lông rụng lả tả
  if (r.at(M.fold)) shed(pen, r.joint('chest'), 7, 4, 4);
  // Hãm: gió thốc xuống, bụi bị ép tung thành vành
  const B = M.brake + 0.12;
  if (r.at(B)) { const g = r.yard(20, 34.6, 0), y = r.floor(g.x, g.z) + 0.04; r.shake(0.8, g); for (let j = 0; j < 18; j++) { const a = (j / 18) * 6.28; pen.smoke('dust', g.x + 2 * Math.cos(a), y + 0.25, g.z + 2 * Math.sin(a), 2, 1.5, 1.9, 1.3, { x: 13 * Math.cos(a), y: 1.2, z: 13 * Math.sin(a) }); }
    pen.play(0.9, (q) => { const R = 2 + 15 * (1 - (1 - q / 0.9) ** 2), k = (1 - q / 0.9) ** 1.2; pen.decal('shock', { x: g.x, y, z: g.z, r: R, k: 0.7 * k, seed: 4, hot: WIND, body: 0xc9b07c }); pen.wall('wave', { x: g.x, y, z: g.z, yaw: 0, r: R, h: 1.3 * k + 0.1, k: 0.5 * k, seed: 2, hot: WIND, body: 0xc2a874 }); }); chips(pen, { x: g.x, y, z: g.z }, 26, 8, 4.5, 0.16, 0.9); }
  rim(pen, r, 0.9 * bump(i, M.brake + 0.04, M.brake + 0.14, 1.7, 1.95)); gleam(pen, r, span(i, M.brake + 0.06, 1.78), bump(i, M.brake + 0.06, M.brake + 0.12, 1.7, 1.8), 1.7);
  if (i > M.brake + 0.1 && i < M.land && pen.often(40)) for (const k of [-1, 1]) { const p = r.near(k * (2 + 2 * Math.random()), -3.5, 0.2); pen.smoke('dust', p.x, p.y, p.z, 1, 2, 1.6, 0.9, { x: p.x > r.x ? 7 : -7, y: 0.6, z: 3 }); }
  // Cắm cựa: toé lửa, đất nứt, hai rãnh cày tới chỗ đứng
  if (r.at(M.land)) { r.shake(1.1, body); for (const n of ['cF', 'dF']) { const p = r.joint(n); pen.sparks(p.x, r.y + 0.1, p.z, { n: 46, speed: 13, spread: 0.55, dir: { x: 0, y: 0.7, z: 1 }, hex: FLINT, life: 0.6, size: 0.05, floor: r.y, trail: 0.07 }); } pen.smoke('dust', body.x, r.y + 0.2, body.z, 26, 8, 2, 1.2); chips(pen, { x: body.x, y: r.y, z: body.z + 1.2 }, 26, 5, 6.5, 0.17, 1, { x: 0, y: 0, z: 4 }); }
  if (i > M.land) for (const [n, k] of [[0, -1], [1, 1]] as const) { let was = WAY.at(r, M.land).z + 1.55 - (n ? 0.5 : -0.1); for (let j = 1; j <= 7; j++) { const at = M.land + (j / 7) * (M.stop - 0.06 - M.land); if (at > i) break; const w = WAY.at(r, at), z = w.z + mix(1.55, 0.35, span(at, M.land + 0.16, M.stop)) - (n ? 0.5 : -0.1), len = z - was; if (len > 0.05) pen.decal('claw', { x: r.x - k * 1.2 * Math.cos(r.yaw), y: r.y + 0.02, z: was - 0.1, yaw: Math.PI, r: 0.42, len: len * 1.35, grow: 1.3, k: 0.9 * (1 - span(i, 6.9, 7.4)), hot: FLINT, body: INK, heat: 1.2 * (1 - span(i, M.stop - 0.2, M.stop + 0.5)), n: 3, seed: j + n * 9 }); was = z; }
    if (i < M.stop - 0.08) { const p = r.joint(n ? 'dF' : 'cF'); pen.sparks(p.x, r.y + 0.08, p.z, { n: 5, speed: 9, spread: 0.4, dir: { x: 0, y: 0.6, z: 1 }, hex: FLINT, life: 0.4, floor: r.y, trail: 0.06 }); if (pen.often(45)) pen.smoke('dust', p.x, r.y + 0.2, p.z, 2, 3, 1.3, 0.9, { x: -k * 2, y: 1.2, z: 3 }); } }
  // Đập cánh một nhát: gió quất bụi sang hai bên, lông thép rụng
  if (r.at(M.snap + 0.04)) { r.shake(0.7, body); for (const k of [-1, 1]) { const p = r.near(k * 2.6, 0.3, 0.2); for (let j = 0; j < 7; j++) pen.smoke('dust', p.x, p.y, p.z + (j - 3) * 0.5, 2, 2, 1.7, 1, { x: (p.x > r.x ? 1 : -1) * 13, y: 1, z: (j - 3) * 1.6 }); } shed(pen, r.joint('chest', 0, 1, 0), 9, 8, 7); chips(pen, { x: r.x, y: r.y, z: r.z }, 14, 7, 3, 0.14, 0.7); }
  if (i > M.jerk && i < 4.3) for (const s of [-1, 1]) { const p = r.joint('head', s * 0.42, 0.31, -0.6); pen.sprite('flare', p.x, p.y, p.z, { size: 0.9, k: bump(i, M.jerk + 0.04, M.jerk + 0.1, 3.9, 4.25), hot: HOT, body: 0xffa030, seed: 5 }); }
  speak(pen, r);
}

/** Lúc nói: nắng chói trên hai cánh, hai cú đá cựa, rồi nhát chém chéo tắt nắng cả sân. */
function speak(pen: Brush, r: Reel) {
  const s = r.say, y = r.y + 0.04; if (s < 0 && r.i < M.hush - 0.02) return;
  if (s >= 0) {
    // "Dawn": nắng chạy dọc mép cánh, gió nâng bụi quanh chân
    rim(pen, r, bump(s, 0.19, C.rise, 0.33, 0.38), 0.15); gleam(pen, r, span(s, 0.19, 0.31), bump(s, 0.19, 0.21, 0.29, 0.31), 2.2);
    if (r.on(C.rise - 0.015)) { for (let j = 0; j < 14; j++) { const a = (j / 14) * 6.28; pen.smoke('dust', r.x + Math.cos(a), y + 0.2, r.z + Math.sin(a), 1, 1, 1.5, 1, { x: 8 * Math.cos(a), y: 0.8, z: 8 * Math.sin(a) }); } pen.play(0.6, (q) => pen.decal('shock', { x: r.x, y, z: r.z, r: 1.5 + 8 * (1 - (1 - q / 0.6) ** 2), k: 0.6 * (1 - q / 0.6), seed: 3, hot: WIND, body: 0xc9b07c })); }
    if (r.on(C.jump)) { r.shake(0.3); pen.smoke('dust', r.x, y + 0.2, r.z, 20, 7, 1.7, 1); chips(pen, { x: r.x, y, z: r.z }, 14, 5, 4.5, 0.17, 0.8); }
    // Hai cú đá: vệt cựa quét từ dưới lên, tia lửa và luồng gió thẳng tới đội
    for (const [n, c] of C.kick.entries()) { const e = n ? 1 : -1, age = (s - c) * r.secs + 0.05; if (age > 0 && age < 0.34) { const k = 1 - span(age, 0.1, 0.34), p = r.near(e * 0.3, 0.2, 3.6); pen.slash('blade', { ...p, r: 3.5, w: 0.95, from: -1.15, to: 0.55, yaw: r.yaw, roll: Math.PI / 2, head: Math.min(1.1, age / 0.1), tail: 0.9, k, seed: n * 5, hot: HOT, body: SUNNY }); }
      if (r.on(c)) { const p = r.joint(n ? 'dF' : 'cF'); r.shake(0.35); pen.sparks(p.x, p.y, p.z, { n: 40, speed: 15, spread: 0.45, dir: { x: 0, y: 0.15, z: 1 }, hex: FLINT, life: 0.5, size: 0.05, floor: r.y, trail: 0.08 }); pen.play(0.16, (q) => pen.sprite('flare', p.x, p.y, p.z, { size: 1.1 * (1 - q / 0.16), k: 0.7 * (1 - q / 0.16), hot: HOT, body: SUNNY, seed: n })); for (let j = 0; j < 3; j++) pen.smoke('dust', p.x + n - 0.5, r.y + 0.25, p.z + j * 0.8, 1, 1.4, 1, 0.55, { x: (n - 0.5) * 6, y: 0.4, z: 6 }); } }
    if (r.on(C.down)) { r.shake(0.55); pen.smoke('dust', r.x, y + 0.2, r.z, 16, 6, 1.5, 0.9); pen.play(1.6, (q) => pen.decal('crack', { x: r.x, y, z: r.z, r: 2.6, seed: 6, grow: span(q, 0, 0.08), k: 1 - span(q, 1, 1.6), hot: FLINT, body: INK, heat: 0.5 * Math.exp(-4 * q) })); }
  }
  // Nhát chém: hai lưỡi cánh bắt chéo, gió xé một vệt thẳng tới đội, nắng tắt phụt
  const cut = since(r, C.cut); if (cut < -0.1 || r.i > 7.45) return;
  if (cut > -0.09 && cut < 0.4) for (const e of [-1, 1]) { const a = cut + 0.09, k = 1 - span(a, 0.18, 0.46), fly = 1.1 + 9 * Math.max(0, a - 0.1); pen.slash('blade', { ...r.near(0, fly, 2.3), r: 4.4, w: 1.5, from: e * 1.75, to: -e * 0.5, yaw: r.yaw, roll: e * 0.34, head: Math.min(1.12, a / 0.11), tail: 1, k, seed: e + 4, hot: HOT, body: SUNNY }); }
  if (r.on(C.cut)) { const p = r.near(0, 3.4, 2.4); r.shake(1.2, p); pen.sparks(p.x, p.y, p.z, { n: 60, speed: 15, spread: 0.9, dir: { x: 0, y: 0.5, z: 0.4 }, hex: FLINT, life: 0.8, size: 0.055, floor: r.y, trail: 0.08 }); pen.play(0.35, (q) => pen.sprite('flare', p.x, p.y, p.z, { size: 2 * (1 - q / 0.35), k: 0.8 * (1 - q / 0.35), hot: HOT, body: SUNNY })); shed(pen, p, 6, 15, 8); for (let j = 0; j < 12; j++) { const k = j % 2 ? 1 : -1, a = r.near(k * 2.2, 2 + j * 0.7, 0.25); pen.smoke('dust', a.x, a.y, a.z, 1, 1.4, 1.4, 0.9, { x: a.x > r.x ? 9 : -9, y: 0.5, z: 5 }); } }
  if (cut >= 0) { const go = 1 - (1 - clamp(cut / 0.5)) ** 2, fade = 1 - span(r.i, 6.9, 7.4); for (const e of [-1, 1]) { const p = r.near(e * 0.9, 2.6, 0); pen.decal('claw', { x: p.x, y: r.floor(p.x, p.z) + 0.03, z: p.z, yaw: r.yaw + e * 0.13, r: 0.7, len: 15, grow: go * 1.1, k: fade, hot: SUNNY, body: INK, heat: 1.1 * Math.exp(-cut * 2.4), n: 2, seed: 30 + e }); }
    if (go < 0.97) for (const e of [-1, 0, 1]) { const p = r.near(e * 1.3, 2.6 + go * 14, 0.2); if (e) pen.smoke('dust', p.x, p.y, p.z, 1, 1.6, 1, 0.6, { x: e * -3, y: 0.6, z: 2 }); if (e) pen.sparks(p.x, p.y, p.z, { n: 4, speed: 7, spread: 0.6, dir: { x: 0, y: 0.9, z: 1 }, hex: FLINT, life: 0.45, floor: r.y, trail: 0.06 }); } }
  // Lúc tắt nắng chỉ còn mắt và mép cánh sáng
  const dark = night(r.say >= 0 ? r.say : 1); if (dark > 0) { rim(pen, r, 1.3 * dark, 0.1, 0xffffff, 0xffe0a0); for (const e of [-1, 1]) { const p = r.joint('head', e * 0.42, 0.31, -0.62); pen.sprite('flare', p.x, p.y, p.z, { size: 0.75 * dark, k: dark, hot: 0xfff2c0, body: 0xff9a20, seed: 5 }); } }
}
/** Nắng tắt bao nhiêu ở phần `s` của câu. */
const night = (s: number) => bump(s, C.cut + 0.002, C.cut + 0.016, 0.855, 0.95);

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.03, open: OPEN, slow: [[0.22, 0.52, 0.6], [M.brake + 0.04, 1.8, 0.3]], beats: [],
    shots: [
      { at: -OPEN, yard: true, from: [25.6, 11.6, 0.7], to: [24.9, 12.3, 0.8], look: [20.9, 18.4, 2.9], lookTo: [20.9, 18.6, 1.5], fov: [46, 38] },
      { at: M.show, yard: true, from: [EYE[0], EYE[1], EYE[2]], to: [14.3, 14.2, 1], look: [-7.5, -1.1, 31.2], lookTo: [-5, 1, 31], fov: [24, 50] },
      { at: -1.38, yard: true, track: true, from: [30, 6.5, 7.4], to: [29.4, 8, 6.4], look: [-2.4, 0, -2.4], lookTo: [0, 0, 3.4], fov: [58, 35] },
      { at: -0.34, yard: true, track: true, from: [17, 24, 1.1], to: [18, 22.8, 1.1], look: [0, 0, 2.5], fov: [27, 15] },
      { at: 0.76, yard: true, track: true, from: [22, 20.4, 0.8], to: [21.3, 19.4, 1], look: [0, 0, 2.3], lookTo: [0, 0, 1.3], fov: [16, 26] },
      { at: 1.37, yard: true, track: true, from: [20.8, 23.4, 0.5], to: [21, 21.6, 0.8], look: [0, 0, 2.7], lookTo: [0, 0, 3.1], fov: [50, 42] },
      { at: 1.94, yard: true, track: true, from: [25.6, 19.6, 0.45], to: [24.8, 18.9, 0.8], look: [0, 0.3, 2.8], fov: [45, 41] },
      { at: 2.84, yard: true, from: [13.4, 20.4, 0.9], to: [14.2, 20, 1.2], look: [20, 30, 3.7], lookTo: [20, 30, 2.9], fov: [47, 41] },
      { at: 3.56, yard: true, from: [24.6, 20.6, 1.7], to: [24, 21, 1.9], look: [20, 29.2, 3.3], lookTo: [20, 29.2, 3.8], fov: [40, 36] },
      { at: 5.72, yard: true, from: [25.4, 22, 0.7], to: [24.2, 21.2, 1], look: [20.4, 29.6, 2.7], lookTo: [20.3, 29.6, 2.8], fov: [50, 45] },
    ],
  },
  stood: M.stood, calm: [M.stood, 5.7], from: M.show,
  cues: [[-3.8, 'm', 0.8], [M.stick, 'k', 0.45, 1.16], [-1.95, 's', 0.5, 0.8], [M.pull, 'v', 1, 0.95], [M.beat[0], 's', 1.1, 0.85], [M.beat[1], 's', 0.85, 0.95], [M.beat[2], 's', 0.7, 1], [M.fold, 'v', 1, 1.1], [M.brake + 0.04, 's', 1.2, 0.95], [M.land - 0.02, 'd', 1.2], [M.snap, 'r', 1, 1], [M.jerk, 'k', 0.7, 1.1]],
  say: [[C.rise - 0.02, 't'], [C.jump, 's', 1, 1], [C.kick[0] - 0.012, 's', 0.9, 1.1], [C.kick[1] - 0.012, 's', 1, 1.05], [C.cut - 0.012, 'u', 1.3]],
  hits: [C.kick[0], C.kick[1], C.down, C.cut],
  talk: { size: 5.6, top: 0.44, cuts: [
    { at: 0, from: 0.5, to: 0.26, far: [2.1, 1.95], up: [0.1, 0.14], aim: 0.62, fov: [46, 44], side: 1 },
    { at: 0.385, from: 0.5, to: 0.36, far: [2.05, 2.05], up: [0.09, 0.11], aim: 0.68, fov: [60, 50], side: -1 },
    { at: 0.63, from: 0.3, to: 0.12, far: [2.15, 1.85], up: [0.12, 0.16], aim: 0.55, fov: [46, 43], side: 1 },
  ] },
  gloom: (t) => 0.34 * bump(t, -3.24, -3.19, -3.16, -3.08) + 0.44 * bump(t, -2.98, -2.94, -2.9, -2.8) + 0.2 * bump(t, -1.22, -1.14, -1.06, -0.96) + 0.6 * night(talkAt(t)),
  draw,
};
