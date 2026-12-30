import { at3, clamp, crescent, debris, ease, fade, go, ripple, rnd, span, spikes, TAU, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Mão · Nguyệt Miêu Thực Ảnh: trăng. Lưỡi liềm tím bạc, vũng bóng đêm nuốt sàn, chuông ngân thành vòng, gương vỡ. Êm và lạnh, không khói không đá. */
export const tone: Tone = { hot: 0xe4dcff, body: 0x7a50f0, dirt: 0x1a1230, puff: 'mao', bit: 'mirror', bitHex: 0xbcb4e8 };
const { hot, body } = tone, NIGHT = 0x080414, SILVER = 0xcfd2f4;

/** Bụi trăng: hạt bạc rơi chậm, lấp lánh. */
const dust = (a: Brush, p: V3, n: number, area: number, speed = 2.4) => a.sparks(p.x, p.y, p.z, { n, speed, spread: 1, hex: 0xc8bcff, grav: 0.8, drag: 2.2, life: 1.5, size: 0.03, area, trail: 0.012 });
/** Vầng trăng khuyết hiện trong không trung rồi mờ. */
const moon = (a: Brush, p: V3, size: number, spin: number, secs = 0.7) => a.play(secs, (q) => a.sprite('moon', p.x, p.y + q * 0.5, p.z, { size: size * (0.8 + 0.25 * ease(q / secs)), spin: spin + q * 0.6, k: 0.95 * fade(q, 0.06, secs * 0.35, secs * 0.55), hot, body }));
/** Mảnh gương vỡ bay chậm, xoay lấp loáng. */
const shatter = (a: Brush, p: V3, n: number, speed: number) => { debris(a, p, { n, kind: 'blade', hex: SILVER, glow: body, heat: 1.3, speed, up: 5.5, size: 0.42, area: 0.5, life: 1.3 }); dust(a, p, n * 3, 0.6, speed); };
/** Lưỡi trăng lao dọc dải, để lại một khe đêm có viền sáng. */
const reap = (a: Brush, c: Cue, secs: number) => {
  const k = clamp(c.age / secs), l = Math.max(0.5, k * c.len); a.decal('eclipse', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: l, seed: c.seed, k: fade(c.age, 0.02, 0.8, 1), hot, heat: 0.9 * Math.exp(-c.age * 1.6) + 0.15, body: NIGHT, n: 4 });
  if (k < 1) for (let i = 0; i < 2; i++) { const p = go(c, c.yaw, Math.max(0, k - i * 0.035) * c.len); crescent(a, 'blade', at3(p, c.y + 1.7), c.yaw, 2.5 - i * 0.6, { hot, body, k: 1 - i * 0.45, w: 1.5, roll: Math.PI / 2 + (c.i % 2 ? 0.45 : -0.45), seed: i }); if (a.often(40)) dust(a, at3(p, c.y + 1), 2, 1); }
};

export const kit: Kit = {
  // Nhát trăng: đuôi kiếm vẽ hai lưỡi liềm rộng rồi mèo nhảy lùi, để lại trăng khuyết lơ lửng
  A: {
    hold: 1.7,
    warn(a, c) { zone(a, c, 'eclipse', { hot: body, body: NIGHT, grow: c.f, k: 0.55 * c.f, heat: 0.5, n: 5 }); a.sprite('moon', c.who.x, c.who.y + 4.2, c.who.z, { size: 1.1 * c.f, k: 0.8 * c.f, spin: a.t, hot, body }); },
    fire(a, c) { moon(a, at3(go(c, c.yaw, c.r * 0.55), c.y + 1.7), 1.7, c.yaw); dust(a, at3(go(c, c.yaw, c.r * 0.6), c.y + 0.8), 26, 2); },
    run(a, c) { for (let i = 0; i < 2; i++) { const u = c.age - i * 0.09; a.slash('blade', { x: c.x, y: c.y + 1.1 + i * 0.5, z: c.z, r: c.r - i * 0.35, w: 1.9, from: (i ? 1 : -1) * c.arc * 0.52, to: (i ? -1 : 1) * c.arc * 0.52, yaw: c.yaw, roll: i ? -0.32 : 0.28, head: ease(u / 0.2) * 1.15, tail: 1.1, k: fade(u, 0.02, 0.16, 0.42), seed: i, hot, body }); } zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.03, 0.6, 0.8), heat: 1.1 * Math.exp(-c.age * 2), n: 5 }); },
  },
  // Chuông câm: tiếng ngân thành nhiều vòng đồng tâm, chỉ vành 3 đến 7 m rực lên
  D: {
    hold: 1.4,
    warn(a, c) {
      for (let i = 0; i < 3; i++) { const u = (a.t * 0.8 + i / 3) % 1, r = c.r0 + (c.r - c.r0) * u; a.decal('eclipse', { x: c.x, y: c.y, z: c.z, r: r + 0.14, r0: Math.max(0, r - 0.14), k: 0.8 * c.f * Math.sin(Math.PI * u), hot, body, heat: 0.7, n: 1 }); }
      const p = { x: c.who.x, y: c.who.y + 5 + Math.sin(a.t * 3) * 0.1, z: c.who.z }; a.sprite('ring', p.x, p.y, p.z, { size: 0.9 + 0.7 * ((a.t * 1.3) % 1), k: c.f * (1 - ((a.t * 1.3) % 1)), hot, body });
    },
    fire(a, c) { for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU; dust(a, at3(go(c, an, (c.r + c.r0) / 2), c.y + 0.4), 3, 1.2); } },
    run(a, c) {
      zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.02, 0.35, 0.8), heat: 1.2 * Math.exp(-c.age * 2.4), n: 6 });
      for (let i = 0; i < 4; i++) { const u = (c.age - i * 0.08) / 0.55; if (u > 0 && u < 1) { a.wall('light', { x: c.x, y: c.y, z: c.z, yaw: i * 1.7, r: c.r0 + (c.r - c.r0) * ease(u), arc: TAU, h: 2.4 * (1 - u * 0.6), lean: 0.2, k: 0.75 * (1 - u), seed: i, hot, body }); a.sprite('ring', c.x, c.who.y + 3 + i * 0.1, c.z, { size: 1.2 + u * 3.4, k: 0.55 * (1 - u), hot, body }); } }
    },
  },
  // Ba bản sao đáp xuống: mỗi vòng một vũng đêm, trăng nhú lên cùng vòng lưỡi liềm quét tròn
  B: {
    hold: 1.8,
    warn(a, c) { zone(a, c, 'eclipse', { hot: body, body: NIGHT, grow: 1.2 * c.f, k: 0.75, heat: 0.6 * c.f, n: 3 }); if (c.f > 0.4) a.sprite('moon', c.x, c.y + 5 - 3.4 * span(c.f, 0.4, 1), c.z, { size: 0.9, k: 0.8 * span(c.f, 0.4, 0.7), spin: a.t * 1.4 + c.seed, hot, body }); },
    fire(a, c) { shatter(a, at3(c, c.y + 0.6), 7, 4.5); moon(a, at3(c, c.y + 1.4), 1.5, c.seed); },
    run(a, c) { for (let i = 0; i < 2; i++) a.slash('blade', { x: c.x, y: c.y + 0.7 + i * 0.7, z: c.z, r: c.r - 0.05 - i * 0.5, w: 1.2, from: c.seed + i * 3.1, to: c.seed + i * 3.1 + 5.6, yaw: 0, roll: (i - 0.5) * 0.25, head: ease(c.age / 0.26) * 1.1, tail: 0.7, k: fade(c.age, 0.02, 0.2, 0.4), seed: i, hot, body }); zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.02, 0.8, 0.9), heat: 1.2 * Math.exp(-c.age * 1.8), n: 3 }); },
  },
  // Gương phản nguyệt: hai gương mọc từ vũng bóng, hắt hai tia trăng dài
  E: {
    hold: 1.5,
    warn(a, c) {
      const up = span(c.f, 0.05, 0.45); a.solid('mirror', { x: c.x, y: c.y - 0.1, z: c.z, s: [2.3, 2.5 * up + 0.01, 2.3], ry: c.yaw, hex: SILVER, glow: body, heat: 0.6 + 1.6 * c.f }); a.decal('eclipse', { x: c.x, y: c.y, z: c.z, r: 1.5 * up + 0.05, seed: c.seed, k: 0.9, hot: body, body: NIGHT, n: 3 });
      a.sprite('moon', c.x - Math.sin(c.yaw) * 0.2, c.y + 1.8 * up, c.z - Math.cos(c.yaw) * 0.2, { size: 0.7 * c.f, k: c.f, spin: 0.4, hot, body }); const q = go(c, c.yaw, c.len); a.bolt(at3(c, c.y + 1.7), at3(q, c.y + 0.6), { w: 0.07, beam: true, k: 0.6 * c.f, reach: c.f, hot, body });
    },
    fire(a, c) { for (let i = 0; i < 6; i++) dust(a, at3(go(c, c.yaw, ((i + 0.5) / 6) * c.len), c.y + 1), 5, 0.9); a.play(0.02, () => shatter(a, at3(c, c.y + 1.6), 9, 4), 0.62); },
    run(a, c) {
      const k = fade(c.age, 0.03, 0.42, 0.22), q = go(c, c.yaw, c.len); if (c.age < 0.63) a.solid('mirror', { x: c.x, y: c.y - 0.1, z: c.z, s: [2.3, 2.5, 2.3], ry: c.yaw, hex: SILVER, glow: hot, heat: 2.2 });
      a.bolt(at3(c, c.y + 1.5), at3(q, c.y + 1), { w: 1.15, beam: true, k: k * 0.85, seed: c.seed, reach: clamp(c.age / 0.07), hot, body, solid: 0.5 }); a.bolt(at3(c, c.y + 1.5), at3(q, c.y + 1), { w: 0.4, beam: true, k, reach: clamp(c.age / 0.07), hot, body });
      zone(a, c, 'eclipse', { hot, body: NIGHT, grow: clamp(c.age / 0.08), k: fade(c.age, 0.02, 0.6, 0.6), heat: 1.1 * Math.exp(-c.age * 2), n: 4 });
    },
  },
  // Chữ X trăng: hai lưỡi liềm lớn cắt sân, để lại hai khe đêm
  C: {
    hold: 2,
    warn(a, c) { zone(a, c, 'eclipse', { hot: body, body: NIGHT, grow: c.f, k: 0.5 * c.f, heat: 0.45, n: 3 }); crescent(a, 'blade', at3(c, c.y + 1.7), c.yaw, 2.5 * c.f, { hot, body, k: 0.6 * c.f, w: 1.2, roll: Math.PI / 2 + (c.i % 2 ? 0.45 : -0.45) }); },
    fire(a, c) { if (!(c.i % 2)) { const p = at3(go(c, c.yaw, c.len / 2), c.y + 1.5); a.play(0.02, () => { moon(a, p, 2.2, 0.8, 0.9); dust(a, p, 40, 1.6, 5); }, 0.12); } }, run: (a, c) => reap(a, c, 0.24),
  },
  // Khuyết thực: bóng trăng nuốt ba phần tư vòng, góc còn lại đầy sao
  F: {
    hold: 2,
    warn(a, c) {
      zone(a, c, 'eclipse', { hot: body, body: NIGHT, grow: 1.15 * c.f, k: 0.85, heat: 0.6, n: 7 }); a.sprite('eclipse', c.who.x, c.who.y + 8.6, c.who.z, { size: 2.6 * span(c.f, 0, 0.6), k: 0.95, seed: 2, hot, body });
      const y = c.yaw + Math.PI, h = (TAU - c.arc) / 2; for (let i = 0; i < 14; i++) { const an = y + (rnd(3, i) - 0.5) * 2 * h * 0.82, p = go(c, an, 2.4 + rnd(5, i) * 6.8); a.sprite('flare', p.x, c.y + 0.35 + rnd(7, i) * 0.9, p.z, { size: 0.24 + 0.12 * Math.sin(a.t * 5 + i * 2), k: 0.9 * c.f, hot: 0xffffff, body: 0x9ab0ff }); }
    },
    fire(a, c) { for (let i = 0; i < 16; i++) { const an = c.yaw + ((i + 0.5) / 16 - 0.5) * c.arc; dust(a, at3(go(c, an, c.r * (0.4 + 0.5 * rnd(c.seed, i))), c.y + 0.3), 4, 1); } ripple(a, at3(c, c.y), c.r, hot, NIGHT, { arc: c.arc, yaw: c.yaw, secs: 0.6, heat: 0.9 }); },
    run(a, c) {
      zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.02, 1, 0.9), heat: 1.3 * Math.exp(-c.age * 1.7), n: 7 }); a.wall('light', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.r - 0.2, arc: c.arc, h: 3.4, lean: -0.6, k: fade(c.age, 0.04, 0.3, 0.6) * 0.8, seed: c.seed, hot, body }); a.sprite('eclipse', c.who.x, c.who.y + 8.6 + c.age, c.who.z, { size: 2.6 + c.age * 1.4, k: 1 - span(c.age, 0.3, 1.3), seed: 2, hot, body });
      spikes(a, Array.from({ length: 18 }, (_, i) => { const an = c.yaw + ((i + 0.5) / 18 - 0.5) * c.arc * 0.96, r = c.r * (0.35 + 0.55 * rnd(c.seed, i)); return { ...go(c, an, r), s: 1.5 + rnd(c.seed, i + 30), at: (r / c.r) * 0.16, yaw: an }; }), c.age, { kind: 'blade', hex: 0x2a1c50, glow: body, heat: 1.4, y: c.y, hold: 0.5, down: 0.5 });
    },
  },
  X: { hold: 1, run(a, c) { a.slash('blade', { x: c.x, y: c.y + 1.1, z: c.z, r: c.r, w: 1.7, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: 0.25, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.14, 0.3), hot, body }); zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.02, 0.4, 0.4), heat: 0.8, n: 4 }); } },
  Y: { hold: 1.2, warn(a, c) { zone(a, c, 'eclipse', { hot: body, body: NIGHT, grow: c.f, k: 0.7, heat: 0.5, n: 3 }); }, fire(a, c) { shatter(a, at3(c, c.y + 0.4), 6, 4); moon(a, at3(c, c.y + 1.2), 1.1, 0); }, run(a, c) { zone(a, c, 'eclipse', { hot, body: NIGHT, k: fade(c.age, 0.02, 0.5, 0.6), heat: Math.exp(-c.age * 2), n: 3 }); } },
};
