import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import { FILM, HOOP_R, HOOPS, LOOP, RING, S, T, TALK, type Ride } from '../bosses/ngo_phim';
import { matte, Sculpt } from '../sculpt';
import { bump, clamp, mix, rnd, span, type BossFilm, type FilmCue, type Reel } from './film';

/**
 * "Sao chổi có móng": chiều tàn, mấy vòng lửa chỉ còn âm ỉ; một đốm sáng nhô lên đỉnh đồi xa, lớn dần thành con ngựa đang phi, bờm và móng cháy, để lại một vệt lửa trên gờ đá.
 * Nó lao khỏi vách không giảm tốc, chạy quanh đường đua làm từng vòng lửa bùng lên, bật qua vòng lửa treo thẳng vào máy quay, khoá chân trước trượt ngang rồi hất đầu.
 * Nói "Run!" thì dựng vó nện cho lửa phụt khỏi đất; "Nothing outruns" thì phi thật một vòng kín quanh chỗ đứng; "fire" thì hai vó trước nện về chỗ cũ, vòng lửa dựng lên quanh nó.
 */
const HOT = 0xfff0b0, BODY = 0xff5a12, SPARK = 0xffa03a, DIRT = 0x6a5138, ROCK = 0x5b4a3e, TAU = Math.PI * 2;
const FALLS = FILM.falls, STEPS = LOOP.falls, FEET = ['aF', 'bF', 'cF', 'dF'];
/** Giờ từng vòng bùng lên: mõm ngựa vừa tới; vòng treo thì cháy sẵn trước cú bật. */ const LIT = HOOPS.map(({ x, y }) => { let best = 0, near = 1e9; for (let t = T.land; t < T.touch; t += 0.01) { FILM.at(t); const d = Math.hypot(32 - FILM.x - x, FILM.z + 40 - y); if (d < near) { near = d; best = t; } } return best > T.jump ? T.jump - 0.12 : best - 0.13; });
/** Chỗ của thân trên một đường phi, trong thế giới. */
const put = (r: Reel, R: Ride, t: number) => { R.at(t); const s = Math.sin(r.yaw), c = Math.cos(r.yaw); return { x: r.x + c * R.x + s * R.z, y: r.y + R.y, z: r.z + c * R.z - s * R.x, yaw: r.yaw + R.yaw }; };
/** Lửa thật mọc theo vệt chân: từng khúc nối nhau, khúc nào ngựa qua rồi mới cháy, cháy `life` giây. */
function trail(pen: Brush, r: Reel, R: Ride, i: number, a: number, b: number, gap: number, h: number, life: number, grow = 0.16) {
  for (let t = a, n = 0; t < Math.min(b, i - 0.03); t += gap, n++) { const age = i - t; if (age > life) continue; const p = put(r, R, t), q = put(r, R, Math.min(b, t + gap)), L = Math.hypot(q.x - p.x, q.z - p.z); if (L < 0.2) continue; pen.wall('flame', { x: p.x, y: (p.y + q.y) / 2 - 0.05, z: p.z, yaw: Math.atan2(p.x - q.x, p.z - q.z), len: L * 1.16, h: h * (0.75 + 0.5 * rnd(n, 3)) * span(age, 0.02, grow) * (1 - 0.75 * span(age, life * 0.45, life)), lean: 0.14 * (n % 2 ? 1 : -1), k: 1 - span(age, life * 0.6, life), seed: n * 1.7 + a, hot: HOT, body: BODY }); }
}
/** Một móng nện: đất bắn ngược hướng chạy, tia lửa, quầng cháy. */
function strike(pen: Brush, p: V3, yaw: number, big: number, hex: number) {
  const back = { x: Math.sin(yaw), y: 0.8, z: Math.cos(yaw) }, s = pen.t * 9 + p.x; pen.sparks(p.x, p.y + 0.1, p.z, { n: 16 * big, speed: 9 * big, spread: 0.55, dir: back, hex: SPARK, life: 0.55, size: 0.045, floor: p.y }); pen.smoke('dust', p.x, p.y + 0.15, p.z, 4 * big, 2.6, 1, 0.8, { x: back.x * 3, y: 1.2, z: back.z * 3 });
  pen.play(0.6, (q) => { const k = 1 - q / 0.6; pen.sprite('flare', p.x, p.y + 0.2, p.z, { size: 1.5 * big * k, k: 0.8 * k * k, hot: HOT, body: BODY, seed: s }); for (let n = 0; n < 4; n++) { const a = (rnd(s, n) - 0.5) * 1.3, v = 3 + 5 * rnd(s, n + 5); pen.solid('rock', { x: p.x + (back.x * Math.cos(a) + back.z * Math.sin(a)) * v * q, y: p.y + Math.max(0, (3 + 4 * rnd(s, n + 9)) * q - 13 * q * q), z: p.z + (back.z * Math.cos(a) - back.x * Math.sin(a)) * v * q, s: (0.07 + 0.13 * rnd(s, n + 2)) * big * k, rx: q * 9, ry: n, hex }); } });
}

// ── Năm vòng sắt bọc dây tẩm dầu, cột gỗ sơn đỏ chụp đồng: cùng kiểu vòng lửa của sân ──
function hoops(): THREE.Object3D {
  const all = new THREE.Group(); all.name = 'vongLuaPhim';
  for (const [n, o] of HOOPS.entries()) {
    const iron = new Sculpt(), wood = new Sculpt(), R = HOOP_R, top = Math.max(3.4, o.h + 0.9), g = new THREE.Group(); iron.ring(0x4a4240, R, 0.13, [0, o.h, 0], undefined, 40);
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + 0.2, rot: [number, number, number] = [0, 0, -a]; wood.add(new THREE.CylinderGeometry(0.2, 0.2, 0.62, 8), i % 2 ? 0x2c211b : 0x3a2a20, [Math.sin(a) * R, o.h + Math.cos(a) * R, 0], [0, 0, -a + Math.PI / 2]); if (i % 4 === 0) iron.box(0xc8923a, 0.3, 0.34, 0.34, [Math.sin(a) * R, o.h + Math.cos(a) * R, 0], rot); }
    for (const k of [-1, 1]) { const x = k * (R + 0.55); wood.box(0x8e2018, 0.34, top, 0.34, [x, top / 2, 0]).box(0x3b2a20, 0.7, 0.26, 1.5, [x, 0.13, 0]); for (const z of [-1, 1]) wood.box(0x8e2018, 0.18, 1.5, 0.18, [x, 0.72, z * 0.45], [z * -0.62, 0, 0]); iron.box(0xc8923a, 0.44, 0.16, 0.44, [x, top - 0.25, 0]).box(0xc8923a, 0.44, 0.14, 0.44, [x, 1.5, 0]).lump(0xd9a548, [x, top + 0.14, 0], [0.22, 0.28, 0.22]).cyl(0x4a4240, 0.07, 0.07, 0.6, [k * (R + 0.28), o.h, 0], [0, 0, Math.PI / 2], 7); }
    g.name = 'vong' + n; g.add(iron.mesh(matte('metal')), wood.mesh(matte('skin'))); all.add(g);
  }
  return all;
}
/** Dựng vòng đúng chỗ, lửa chạy quanh vành: âm ỉ, bùng lên khi ngựa chui qua; hết phần vào sân thì lún xuống đất. */
function rings(pen: Brush, r: Reel, i: number) {
  const g = r.extra; if (!g) return; const down = 11 * span(i, T.stop + 0.1, T.stop + 0.6); g.visible = down < 10.9; if (!g.visible) return;
  for (const [n, o] of HOOPS.entries()) {
    const p = r.yard(o.x, o.y, 0), yaw = o.along ? Math.PI / 2 : 0, c = g.children[n]; c.position.set(p.x, p.y - down, p.z); c.rotation.y = yaw; if (down > 9) continue;
    const t = i - LIT[n], on = span(t, -0.06, 0.1), y = p.y + o.h - down, ax = Math.cos(yaw), az = -Math.sin(yaw), at = (a: number): V3 => ({ x: p.x + Math.sin(a) * HOOP_R * ax, y: y + Math.cos(a) * HOOP_R, z: p.z + Math.sin(a) * HOOP_R * az }), flare = 1 + (n === 3 ? 0.25 : 0.9) * bump(t, -0.04, 0.05, 0.12, 0.6);
    for (let e = 0; e < 9; e++) { const a = (e / 9) * TAU + 0.4, q = at(a); if (q.y < p.y + 0.1) continue; pen.sprite('glow', q.x, q.y, q.z, { size: 1.15 + 0.3 * Math.sin(pen.t * 3 + e * 2), k: 0.85 + 0.15 * Math.sin(pen.t * 5 + e), hot: 0xffc070, body: BODY }); if (on < 0.02) pen.wall('flame', { x: q.x - ax * 0.22, y: q.y + 0.08, z: q.z - az * 0.22, yaw: Math.atan2(-ax, -az), len: 0.44, h: 0.3 + 0.14 * Math.sin(pen.t * 4 + e * 1.7), k: 0.8, seed: e + n * 5, hot: HOT, body: BODY }); }
    if (on < 0.02) { if (pen.often(5)) { const q = at(rnd(pen.t) * TAU); pen.sparks(q.x, Math.max(p.y + 0.3, q.y), q.z, { n: 2, speed: 1.2, spread: 0.6, grav: -1.5, life: 1.3, hex: SPARK, size: 0.03 }); } if (pen.often(3)) { const q = at((rnd(pen.t, 2) - 0.5) * 2); pen.smoke('smoke', q.x, q.y + 0.2, q.z, 1, 0.4, 0.8, 1.6); } continue; }
    for (let e = 0; e < 3; e++) pen.slash('flame', { x: p.x, y, z: p.z, r: HOOP_R + 0.45 - 0.35 * e, w: (1.15 - 0.2 * e) * flare * on, from: e * 2.1, to: e * 2.1 + TAU, yaw: yaw + (e - 1) * 0.05, pitch: Math.PI / 2, head: 1.2, tail: 2.4, k: 0.95 * on, seed: n * 3 + e + 0.5, hot: HOT, body: BODY });
    if (t < 1.5 || n === 3) for (let e = 0; e < 11; e++) { const a = (e / 11) * TAU + 0.28, q = at(a), L = 0.75 + 0.5 * rnd(e, n); if (q.y < p.y + 0.2) continue; pen.wall('flame', { x: q.x - ax * L / 2, y: q.y - 0.1, z: q.z - az * L / 2, yaw: Math.atan2(-ax, -az), len: L, h: (1.1 + 0.9 * rnd(e, n + 7)) * (1 + 0.5 * Math.cos(a)) * flare * on, lean: 0.1, k: on, seed: e + n * 11, hot: HOT, body: BODY }); }
    for (let m = pen.often(34 * flare); m > 0; m--) { const a = Math.random() * TAU, q = at(a); if (q.y > p.y + 0.2) pen.smoke('fire', q.x, q.y + 0.1, q.z, 1, 0.9, 1.1 * flare, 0.5, { x: 0, y: 2.6, z: 0 }); }
    if (r.at(LIT[n])) for (let e = 0; e < 14; e++) { const q = at((e / 14) * TAU); if (q.y > p.y) pen.sparks(q.x, q.y, q.z, { n: 9, speed: 8, spread: 0.9, hex: SPARK, life: 0.9, size: 0.05 }); }
  }
}

function draw(pen: Brush, r: Reel) {
  const i = r.i, body = r.view.root.position; rings(pen, r, i);
  // Quầng sáng sau đỉnh đồi, đỏ dần như than được thổi
  if (i < T.crest + 0.25) { const k = span(i, -3.75, T.crest) * (1 - span(i, T.crest, T.crest + 0.25)), p = r.yard(112, 58, 33); pen.sprite('glow', p.x, p.y, p.z, { size: 8 + 20 * k, k, hot: 0xffc070, body: BODY }); pen.sprite('flare', p.x - 1, p.y - 0.5, p.z, { size: (4 + 11 * k) * (0.9 + 0.1 * Math.sin(pen.t * 23)), k: Math.min(1, 1.6 * k), hot: HOT, body: BODY, seed: 3 }); if (pen.often(50 * k)) pen.sparks(p.x - 2, p.y, p.z, { n: 3, speed: 9, spread: 0.7, hex: SPARK, life: 1.1, size: 0.14, grav: 4 }); }
  if (i >= T.crest && i < T.touch) {
    const far = 1 - span(i, -2.1, -1.4), c = r.joint('chest', 0, 0.3, 0), tail = r.joint('tail2', 0, 0, 0.3), yaw = r.view.root.rotation.y, bx = Math.sin(yaw), bz = Math.cos(yaw);
    if (far > 0) { pen.sprite('glow', c.x, c.y, c.z, { size: 9, k: 0.5 * far, hot: HOT, body: BODY }); pen.sprite('flare', c.x + bx * 2, c.y + 0.5, c.z + bz * 2, { size: 6, k: 0.5 * far, hot: HOT, body: BODY }); }
    for (let n = pen.often(46); n > 0; n--) { pen.smoke('fire', tail.x, tail.y + 0.4, tail.z, 1, 1.2, 1.1 + far, 0.42, { x: -bx * 9, y: 1.5, z: -bz * 9 }); pen.sparks(tail.x, tail.y + 0.5, tail.z, { n: 3, speed: 5, spread: 0.9, hex: SPARK, life: 0.9, size: 0.045 + 0.06 * far, grav: 2, area: 0.5 }); }
  }
  // Vệt lửa trên đồi, trên gờ đá, rồi trên đường đua
  if (i > T.crest && i < 1.2) { trail(pen, r, FILM, i, T.crest, -1.6, 0.13, 3, 9); trail(pen, r, FILM, i, -1.6, T.leap - 0.05, 0.085, 2.1, 9); }
  if (i > T.land && i < T.stop + 0.6) trail(pen, r, FILM, i, T.land + 0.05, T.jump, 0.1, 1.5, 1.5);
  for (const [t, f] of FALLS) if (t >= T.crest && r.at(t)) { const p = r.joint(FEET[f], 0, -0.4, 0), big = t > T.touch - 0.01 ? 1.6 : t > T.land - 0.05 && t < T.land + 0.12 ? 1.8 : 1; strike(pen, p, r.view.root.rotation.y, big, i < T.leap ? ROCK : DIRT); if (i > T.land) r.shake(0.12 * big, p); }
  if (r.at(T.leap)) { const p = { ...body }; for (let n = 0; n < 2; n++) pen.smoke('dust', p.x, p.y, p.z, 12, 4, 1.6, 1.1); pen.play(1.1, (q) => { for (let n = 0; n < 10; n++) pen.solid('rock', { x: p.x - (2 + 5 * rnd(n, 1)) * q, y: p.y - 0.3 + 2 * rnd(n, 2) * q - 9 * q * q, z: p.z + (rnd(n, 3) - 0.5) * 4, s: 0.14 + 0.3 * rnd(n, 4), rx: q * 7, ry: n, hex: ROCK }); }); }
  if (r.at(T.land)) boom(pen, r, { x: body.x, y: r.y, z: body.z }, 0.8);
  // Trượt ngang: móng cày lửa
  if (i > T.touch && i < T.stop) { const v = 1 - span(i, T.touch, T.stop); for (const f of FEET) { const p = r.joint(f, 0, -0.42, 0); if (p.y > r.y + 0.3) continue; for (let n = pen.often(60 * v); n > 0; n--) { pen.sparks(p.x, r.y + 0.08, p.z, { n: 7, speed: 13, spread: 0.45, dir: { x: 1, y: 0.35, z: 0 }, hex: 0xffc060, life: 0.55, size: 0.045, floor: r.y }); } if (pen.often(26 * v)) pen.smoke('dust', p.x, r.y + 0.15, p.z, 2, 2, 1.1, 1, { x: 4, y: 0.8, z: 0 }); } }
  if (i > T.touch) for (const k of [-0.9, 0.9]) { const a = r.yard(26.3, 40 + k, 0), L = Math.abs(body.x - a.x) + 0.6; pen.decal('burn', { x: a.x, y: r.y + 0.02, z: a.z, yaw: -Math.PI / 2, r: 0.42, len: L, seed: k, k: 0.9 * (1 - span(i, 6.6, 7.3)), hot: BODY, body: 0x1a0f0a, heat: 1.6 * (1 - span(i, T.stop, T.stop + 1.2)) }); }
  if (r.say >= 0) speak(pen, r, r.say);
}
/** Lửa phụt khỏi đất quanh một chỗ. */
function boom(pen: Brush, r: Reel, p: V3, big: number) {
  const s = pen.t; r.shake(0.9 * big, p); pen.smoke('dust', p.x, p.y + 0.2, p.z, 20 * big, 9 * big, 1.9, 1); pen.sparks(p.x, p.y + 0.2, p.z, { n: 90 * big, speed: 13, spread: 0.75, hex: SPARK, life: 0.9, size: 0.06, floor: p.y, area: 1.4 });
  pen.play(0.95, (q) => { const k = 1 - span(q, 0.35, 0.95), e = 1 - (1 - clamp(q / 0.5)) ** 2; for (let n = 0; n < 2; n++) pen.wall('flame', { x: p.x, y: p.y, z: p.z, yaw: n * 2 + s, r: (1.5 + 3.4 * e) * big * (1 - 0.35 * n), arc: TAU, h: (2.6 - 0.5 * n) * big * k * span(q, 0, 0.07), lean: 0.5, k, seed: n + 4, hot: HOT, body: BODY }); pen.decal('burn', { x: p.x, y: p.y + 0.02, z: p.z, r: 4.6 * big * (0.5 + 0.5 * e), seed: 2, k: 0.85 * k, hot: BODY, body: 0x1a0f0a, heat: 1.8 * k }); });
  pen.play(0.9, (q) => { for (let n = 0; n < 18; n++) { const a = rnd(s, n) * TAU, v = 3 + 6 * rnd(s, n + 5); pen.solid('rock', { x: p.x + Math.cos(a) * (1.2 + v * q), y: p.y + Math.max(0.04, (4 + 5 * rnd(s, n + 9)) * q - 12 * q * q), z: p.z + Math.sin(a) * (1.2 + v * q), s: (0.07 + 0.18 * rnd(s, n + 2)) * big * (1 - span(q, 0.6, 0.9)), rx: q * 9, ry: n, hex: DIRT }); } });
}
function speak(pen: Brush, r: Reel, s: number) {
  const t = s * TALK, o = { x: r.x, y: r.y, z: r.z };
  if (r.on(S.smash)) { boom(pen, r, r.near(0, 1.6, 0), 1); }
  if (s > S.smash && s < 0.5) pen.decal('crack', { ...r.near(0, 1.6, 0.02), r: 3.2, seed: 6, grow: span(s, S.smash, S.smash + 0.02), k: 1 - span(s, 0.42, 0.5), hot: BODY, body: 0x160c08, heat: 2 * (1 - span(s, 0.26, 0.45)) });
  for (const [at, f] of STEPS) if (r.on(at / TALK) && at < S.back * TALK - 0.01) strike(pen, r.joint(FEET[f], 0, -0.4, 0), r.view.root.rotation.y, 1.1, DIRT);
  // Vòng lửa mọc theo vệt phi, rồi vọt cao khi hai vó nện xuống
  const a = S.go * TALK + 0.24, b = S.back * TALK - 0.42, rise = span(s, S.back, S.back + 0.03), die = 1 - span(s, 0.93, 1);
  if (s < S.back + 0.05) trail(pen, r, LOOP, t, a, b, 0.05, 2.5, 9, 0.2);
  if (rise > 0) for (let n = 0; n < 2; n++) pen.wall('flame', { ...o, y: r.y - 0.05, yaw: n * 2.4, r: RING + 0.25 * n, arc: TAU, h: (1.35 + 3 * bump(s, S.back, S.back + 0.03, S.back + 0.035, 0.89) - 0.35 * n) * rise * mix(0.5, 1, die), lean: -0.1 + 0.25 * n, k: rise * die, seed: n + 1, hot: HOT, body: BODY });
  if (r.on(S.back)) boom(pen, r, r.near(0, 1.5, 0), 0.9);
  if (s > S.back && s < 0.95) for (let n = pen.often(60); n > 0; n--) { const e = Math.random() * TAU; pen.sparks(o.x + Math.cos(e) * RING, o.y + 1, o.z + Math.sin(e) * RING, { n: 3, speed: 6, spread: 0.4, hex: SPARK, life: 1.1, size: 0.05, grav: -1 }); }
}

/** Tiếng móng: đúng lúc từng móng chạm đất; chân trước dẫn nện nặng nhất, xa thì nhỏ. */
const HOOFS: FilmCue[] = FALLS.filter(([t, f]) => t > -2.2 && t < T.touch - 0.01 && f !== 2).map(([t, f]) => [Math.round(t * 100) / 100, 's', (f === 1 ? 0.95 : 0.66) * mix(0.55, 1, span(t, -2.2, -1)), f === 1 ? 0.88 : f === 0 ? 1.05 : 0.96]);

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.3, open: 4, slow: [[-0.36, 0.2, 0.5], [2.93, 3.42, 0.3], [3.5, 3.85, 0.7]], beats: [{ at: -2.4, k: 'step' }],
    shots: [
      { at: -4, yard: true, from: [30.4, 1.4, 1.1], to: [32, 2.4, 1.3], look: [75, 35, 17], lookTo: [80, 40, 19.5], fov: [50, 42] },
      { at: -2.7, yard: true, track: true, from: [34, 12, 2.4], to: [36, 13, 2.6], look: [-2, 0, 2.6], fov: [13, 17] },
      { at: -1.62, yard: true, track: true, from: [57.5, 35, 15], to: [57, 20, 15.6], look: [0, 0, 2.9], fov: [44, 50] },
      { at: -0.45, yard: true, track: true, from: [47.4, 5.2, 0.8], to: [45, 4.7, 0.9], look: [0, 0, 2.9], lookTo: [-1.6, 0, 3.5], fov: [38, 66] },
      { at: 0.44, yard: true, track: true, from: [33, 15.4, 2], via: [33.4, 21.5, 3.4], to: [31, 16.4, 4], look: [-0.9, 0, 3.1], fov: [54, 52] },
      { at: 1.55, yard: true, track: true, from: [15.9, 31.8, 1.2], to: [18, 31, 1.3], look: [0, 0, 2.8], lookTo: [-0.2, -2.4, 4.2], fov: [34, 76] },
      { at: 2.52, yard: true, from: [34.9, 45, 1], to: [32, 40.5, 0.9], look: [14, 38.6, 2.6], lookTo: [24.6, 39.8, 4.5], fov: [32, 74] },
      { at: 3.4, yard: true, track: true, from: [38.6, 32.8, 0.9], to: [37.6, 32.2, 1.3], look: [0, 0, 2.6], lookTo: [0, 0, 3.1], fov: [52, 52] },
      { at: 4.18, yard: true, from: [28.2, 33.2, 1.1], to: [28.8, 34, 1.5], look: [31.9, 38.9, 3.8], lookTo: [31.9, 38.8, 4], fov: [52, 46] },
      { at: 6, yard: true, from: [35.4, 32.6, 1.3], to: [34.6, 33.4, 1.1], look: [32, 39, 3.5], lookTo: [32, 39, 3.9], fov: [56, 52] },
    ],
  },
  stood: T.calm, calm: [T.calm, 5.85],
  cues: [[-3.8, 'm'], [T.crest, 'r', 0.5, 1.1], ...HOOFS, [T.leap - 0.02, 'v'], [T.land - 0.01, 'd', 0.8, 1.05], ...LIT.slice(0, 3).map((t): FilmCue => [Math.round(t * 100) / 100, 'k', 0.55, 1.1]), [T.jump, 'v', 1, 0.92], [LIT[3], 'k', 0.9, 0.95], [T.touch - 0.01, 'd', 1.1], [4.36, 'r', 0.6, 1.15], [6.58, 's', 0.7, 0.9], [6.88, 's', 0.7, 1]].sort((a, b) => (a[0] as number) - (b[0] as number)) as unknown as FilmCue[],
  say: [[S.rear, 't'], ...STEPS.filter(([t, f]) => t < S.back * TALK - 0.02 && f !== 2).map(([t, f]): FilmCue => [Math.round((t / TALK) * 1000) / 1000, 's', f === 1 ? 0.8 : 0.6, f === 1 ? 0.9 : 1.05]), [S.back - 0.01, 'u']], hits: [S.smash, S.back],
  talk: { top: 0.3, size: 6.6, cuts: [
    { at: 0, from: 0.72, to: 0.5, far: [1.95, 2.05], up: [0.1, 0.14], aim: 0.62, fov: [46, 46], side: -1 },
    { at: 0.275, from: 0.42, to: 0.1, far: [3, 2.85], up: [0.72, 0.6], aim: 0.6, fov: [46, 46], side: -1 },
    { at: 0.77, from: 0.5, to: 0.36, far: [2.1, 1.85], up: [0.5, 0.36], aim: 0.66, fov: [46, 41], side: 1 },
  ] },
  gloom: (t) => 0.4 * span(t, -3.9, -3.3) * (1 - 0.35 * span(t, T.crest, -1.6)) * (1 - 0.6 * span(t, 0.4, 1.4)) * (1 - span(t, T.touch, T.calm)),
  extra: hoops,
  draw,
};
