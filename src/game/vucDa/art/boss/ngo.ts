import { along, arcs, at3, clamp, dashK, debris, ease, fade, fall, go, ripple, rnd, simmer, span, TAU, wave, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Ngọ · Thiên Mã Phần Thiên: ngọn lửa sống. Tường lửa cao, dấu móng cháy in theo nhịp phi, bánh xe lửa lăn, vó rơi như sao băng. */
export const tone: Tone = { hot: 0xffbc4a, body: 0xff4406, dirt: 0x3a2418, puff: 'fire', bit: 'rock', bitHex: 0x2c1c16 };
const { hot, body } = tone, CHAR = 0x3a1006, BRASS = 0xb88430;

/** Phừng lên: cột lửa vặn, tàn bay lên cao. */
const blaze = (a: Brush, p: V3, R: number, h: number) => { a.play(0.75, (q) => { const k = fade(q, 0.05, 0.22, 0.45); a.wall('flame', { x: p.x, y: p.y, z: p.z, yaw: q * 5, r: R * (0.5 + 0.45 * ease(q / 0.3)), arc: TAU, h, lean: 0.35, k: 0.95 * k, seed: p.x, hot, body }); a.wall('flame', { x: p.x, y: p.y, z: p.z, yaw: -q * 7, r: R * 0.4, arc: TAU, h: h * 1.35, lean: -0.1, k: 0.8 * k, seed: p.z, hot, body }); }); a.smoke('fire', p.x, p.y + 0.4, p.z, 8, 2.4, 1.3, 0.75); a.smoke('smoke', p.x, p.y + 1.2, p.z, 4, 1.4, 1.6, 1.3); a.sparks(p.x, p.y + 0.4, p.z, { n: 34, speed: 7, spread: 0.45, hex: 0xff8a20, grav: -2.2, drag: 1.4, life: 1.3, size: 0.026, area: R * 0.7, trail: 0.05 }); };
/** Hai nửa vành móng ngựa cháy đỏ in xuống sàn. */
const hoof = (a: Brush, x: number, y: number, z: number, yaw: number, s: number, k: number, heat: number) => { a.decal('burn', { x, y, z, yaw, r: s, r0: s * 0.5, arc: 5, seed: x + z, k, hot, body: CHAR, heat }); };
/** Bánh xe lửa đang lăn: vành đồng, lửa bám ngược chiều quay. */
const wheel = (a: Brush, p: V3, yaw: number, s: number, turn: number, k: number) => { a.solid('wheel', { x: p.x, y: p.y + s, z: p.z, s: s * k, ry: yaw, rx: -turn, hex: BRASS, glow: body, heat: 2 }); for (const w of [-1, 1]) { const q = go(p, yaw, 0, w * 0.12); a.slash('flame', { x: q.x, y: p.y + s, z: q.z, r: s * 1.28, w: s * 0.7, from: turn * w, to: turn * w + 5.6, yaw, roll: (w * Math.PI) / 2, head: 1.05, tail: 1.3, k: 0.9 * k, seed: w, hot, body }); } a.sprite('glow', p.x, p.y + s, p.z, { size: s * 2.1, k: 0.45 * k, hot, body }); };
/** Lửa táp hai mép dải tới đoạn `k`. */
const edges = (a: Brush, c: Cue, k: number, h: number, kk: number) => { for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2 - s * 0.15); a.wall('flame', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: Math.max(0.3, k * c.len), h, lean: s * -0.3, k: kk, seed: s + c.seed, hot, body }); } };
/** Bánh lăn dọc dải suốt thời gian gây sát thương. */
const roll = (a: Brush, c: Cue, back: boolean, s: number) => {
  const k = clamp(c.age / c.life), u = back ? 1 - k : k, on = 1 - span(c.age, c.life - 0.05, c.life + 0.35), p = at3(go(c, c.yaw, u * c.len), c.y), yaw = back ? c.yaw + Math.PI : c.yaw, o = back ? go(c, c.yaw, c.len) : c, l = Math.max(0.3, k * c.len);
  if (on > 0) wheel(a, p, yaw, s * on, (k * c.len) / s, on); a.decal('burn', { x: o.x, y: c.y, z: o.z, yaw, r: c.w / 2, len: l, seed: c.seed, k: 1 - span(c.age, c.life + 0.2, c.life + 1.1), hot, body: CHAR, heat: 0.9 * Math.exp(-Math.max(0, c.age - c.life) * 2.4) });
  for (const w of [-1, 1]) { const q = go(o, yaw, 0, (w * c.w) / 2); a.wall('flame', { x: q.x, y: c.y, z: q.z, yaw, len: l, h: 1.2, k: 0.75 * (1 - span(c.age, c.life, c.life + 0.6)), seed: w, hot, body }); }
  if (c.age < c.life) { a.smoke('fire', p.x, c.y + 0.6, p.z, a.often(34), 1.6, 1.1, 0.5); a.sparks(p.x, c.y + 0.2, p.z, { n: 3, speed: 8, spread: 0.5, dir: { x: Math.sin(yaw), y: 0.9, z: Math.cos(yaw) }, hex: 0xff8a20, life: 0.6, floor: c.y }); }
};

export const kit: Kit = {
  // Phi nước đại: dấu móng cháy in từng cặp theo nhịp, lửa bùng lên sau vó
  A: {
    hold: 2.6,
    warn(a, c) { simmer(a, c, 0xff8a20, 24, 2); if (a.often(16)) { const p = go(c.who, c.who.yaw, 1.4, Math.random() < 0.5 ? 0.6 : -0.6); a.sparks(p.x, c.y + 0.1, p.z, { n: 6, speed: 6, spread: 0.6, hex: 0xff8a20, life: 0.5, floor: c.y }); a.smoke('fire', p.x, c.y + 0.1, p.z, 2, 0.8, 0.6, 0.5); } },
    run(a, c) {
      const k = dashK(c), n = Math.min(18, Math.round(c.len / 1.35)); edges(a, c, k, 2, fade(c.age, 0.05, 0.75, 0.8) * 0.85);
      for (let i = 0; i < n; i++) { const d = ((i + 0.5) / n) * c.len, q = c.age - d / 14; if (q <= 0) continue; const p = go(c, c.yaw, d, i % 2 ? 0.75 : -0.75); hoof(a, p.x, c.y, p.z, c.yaw, 0.72, 1 - span(q, 1.1, 1.9), 1.6 * Math.exp(-q * 1.1)); }
      if (c.age < c.life) for (let q = a.often(46); q > 0; q--) { const p = go(c, c.yaw, Math.max(0, k * c.len - 1 - Math.random() * 2.5), (Math.random() - 0.5) * 2.4); a.smoke('fire', p.x, c.y + 0.4, p.z, 1, 1.2, 1.5, 0.6, { x: 0, y: 1.6, z: 0 }); }
    },
  },
  // Vó sao băng: hai vệt lửa xé trời rơi nghiêng, nổ thành cột lửa trên dấu móng lớn
  D: {
    hold: 2,
    warn(a, c) { hoof(a, c.x, c.y, c.z, c.who.yaw, c.r * 0.9, 0.8 * c.f, 0.5 * c.f); if (c.age > -0.55) { const u = -c.age / 0.55, p = { x: c.x + u * 5, y: c.y + 0.5 + u * 13, z: c.z + u * 2 }; a.solid('rock', { x: p.x, y: p.y, z: p.z, s: 0.6, rx: a.t * 14, hex: 0x2c1c16, glow: body, heat: 2.4 }); a.bolt({ x: p.x + 2.6, y: p.y + 6.6, z: p.z + 1 }, p, { w: 0.75, beam: true, k: 0.9, hot, body, solid: 0.1 }); a.sprite('flare', p.x, p.y, p.z, { size: 1.5, k: 0.9, hot, body }); a.smoke('fire', p.x, p.y, p.z, a.often(60), 1, 0.9, 0.4); } },
    fire(a, c) { const p = at3(c, c.y); blaze(a, p, c.r, 3.6); ripple(a, p, c.r * 1.5, hot, 0x3a2418, { heat: 1.1 }); debris(a, p, { n: 6, hex: 0x2c1c16, glow: body, heat: 1.6, speed: 5, up: 7, size: 0.32, area: 0.6 }); },
    run(a, c) { hoof(a, c.x, c.y, c.z, c.who.yaw, c.r * 0.9, fade(c.age, 0.02, 1.1, 0.8), 1.7 * Math.exp(-c.age * 1.2)); zone(a, c, 'burn', { hot, body: CHAR, k: fade(c.age, 0.02, 0.7, 0.8), heat: 0.8 * Math.exp(-c.age * 2) }); },
  },
  // Đá hậu: hai vó tung hai lưỡi lửa dựng chéo, tàn than quạt ra sau
  B: {
    hold: 1.7,
    warn(a, c) { simmer(a, c, 0xff8a20, 26, 2); },
    fire(a, c) { const p = at3(c, c.y + 1.1); a.sparks(p.x, p.y, p.z, { n: 60, speed: 15, spread: 0.45, dir: { x: -Math.sin(c.yaw), y: 0.35, z: -Math.cos(c.yaw) }, hex: 0xff8a20, life: 0.8, floor: c.y, size: 0.034 }); for (let i = 0; i < 7; i++) { const y = c.yaw + (i / 6 - 0.5) * c.arc * 0.9; a.smoke('fire', c.x, c.y + 0.8, c.z, 2, 0.8, 1.5, 0.6, { x: -Math.sin(y) * c.r * 2, y: 0.8, z: -Math.cos(y) * c.r * 2 }); } },
    run(a, c) { for (const s of [-1, 1]) a.slash('flame', { x: c.x, y: c.y + 1.25, z: c.z, r: c.r, w: 2.8, from: -s * c.arc * 0.5, to: s * c.arc * 0.5, yaw: c.yaw, roll: s * 0.5, head: ease(c.age / 0.17) * 1.15, tail: 1.3, k: fade(c.age, 0.02, 0.18, 0.35), seed: s, hot, body }); const k = ease(c.age / 0.25); a.wall('flame', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: 1 + (c.r - 1) * k, arc: c.arc, h: 2.3, lean: 0.5, k: fade(c.age, 0.04, 0.3, 0.5) * 0.85, seed: c.seed, hot, body }); zone(a, c, 'burn', { hot, body: CHAR, grow: k, k: fade(c.age, 0.02, 0.9, 0.7), heat: Math.exp(-c.age * 1.8) }); },
  },
  // Xa luân: bánh xe lửa lăn hết làn
  E: { hold: 3.2, warn(a, c) { const p = at3(go(c, c.yaw, 0.8), c.y + 0.1 + (1 - c.f) * 1.6); wheel(a, p, c.yaw, 1.45 * span(c.f, 0.1, 0.6) + 0.01, a.t * (3 + 14 * c.f), span(c.f, 0.1, 0.6)); }, run: (a, c) => roll(a, c, false, 1.45) },
  // Bão vó: mỗi nhịp dậm một vành tường lửa, dấu móng chạy theo vành
  C: {
    hold: 0.5,
    warn(a, c) { const s = 1.4 + 0.5 * c.f; for (const o of [-1, 1]) { const p = go(c.who, c.who.yaw, 1.2, o * 1); hoof(a, p.x, c.y, p.z, c.who.yaw, s * 0.6, c.f, 1.2 * c.f); } if (a.often(20 * c.f)) a.sparks(c.x, c.y + 0.2, c.z, { n: 4, speed: 6, spread: 0.7, hex: 0xff8a20, life: 0.6, area: 1.4, floor: c.y }); },
    fire(a, c) { blaze(a, at3(c, c.y), 2.4, 3); },
    run(a, c) { wave(a, c, { wall: 'flame', floor: 'burn', hot, body, h: 2, heat: 0.75, floorHex: CHAR, lean: -0.3 }); const { R } = arcs(c), on = fade(c.age, 0.1, c.life - 0.3, 0.3); along(c, 2.6, 26, (x, z, y, i) => { hoof(a, x + Math.sin(y) * 1.5, c.y, z + Math.cos(y) * 1.5, y, 0.5, 0.9 * on, 1.1); if (Math.random() < a.dt * 2.2) a.sparks(x, c.y + 0.8, z, { n: 2, speed: 3, spread: 0.5, hex: 0xff8a20, grav: -2, life: 0.9, size: 0.024 }); void i; }); void R; },
  },
  // Song nhật: hai bánh lửa lớn lăn ngược chiều nhau
  F: { hold: 3.2, warn(a, c) { const back = c.i % 2 === 1, o = back ? go(c, c.yaw, c.len - 0.8) : go(c, c.yaw, 0.8), y = back ? c.yaw + Math.PI : c.yaw; wheel(a, at3(o, c.y + 0.1 + (1 - c.f) * 2), y, 1.75 * span(c.f, 0.1, 0.6) + 0.01, a.t * (3 + 14 * c.f), span(c.f, 0.1, 0.6)); a.sprite('sun', o.x, c.y + 1.8, o.z, { size: 1.3 * c.f, k: 0.6 * c.f, hot, body }); }, run: (a, c) => roll(a, c, c.i % 2 === 1, 1.75) },
  X: { hold: 1, run(a, c) { a.slash('flame', { x: c.x, y: c.y + 1.1, z: c.z, r: c.r, w: 2, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: 0.25, head: ease(c.age / 0.16) * 1.1, tail: 1.2, k: fade(c.age, 0.02, 0.14, 0.3), hot, body }); zone(a, c, 'burn', { hot, body: CHAR, k: fade(c.age, 0.02, 0.4, 0.4), heat: 0.6 }); } },
  Y: { hold: 1.4, warn(a, c) { hoof(a, c.x, c.y, c.z, 0, c.r * 0.9, 0.8 * c.f, 0.5); if (c.f > 0.55) a.sprite('flare', c.x, c.y + 0.4 + fall(c, 10, 0.6), c.z, { size: 1.1, hot, body, dir: { x: 0, y: -1, z: 0 }, stretch: 1 }); }, fire(a, c) { blaze(a, at3(c, c.y), c.r, 2.8); }, run(a, c) { zone(a, c, 'burn', { hot, body: CHAR, k: fade(c.age, 0.02, 0.7, 0.6), heat: Math.exp(-c.age * 1.6) * (0.9 + 0.1 * rnd(c.seed)) }); } },
};
