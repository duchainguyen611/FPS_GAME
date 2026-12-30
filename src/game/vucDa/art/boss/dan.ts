import { at3, clamp, crescent, dashK, debris, ease, fade, go, rake, ripple, rnd, simmer, span, TAU, trail, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Dần · Hổ Vương Tu La: vuốt. Mọi đòn là nhát cào đỏ thẫm lõi đen, sọc vằn, không đá, không cột lửa. */
export const tone: Tone = { hot: 0xff5a40, body: 0xe01020, dirt: 0x4a2224, puff: 'dan', bit: 'blade', bitHex: 0x2a1012 };
const { hot, body } = tone, INK = 0x0d0204;

/** Bốn móng xé không khí: bốn vệt chém song song theo cung. */
const claws = (a: Brush, p: V3, yaw: number, r: number, k: number, head: number, o: { roll?: number; pitch?: number; dir?: 1 | -1; arc?: number; gap?: number; seed?: number } = {}) => {
  const h = (o.arc ?? 1.9) / 2, d = o.dir ?? 1; for (let i = 0; i < 4; i++) { const f = (i - 1.5) * (o.gap ?? 0.42), roll = o.roll ?? 0; a.slash('blade', { x: p.x + Math.sin(roll) * f * Math.cos(yaw), y: p.y + Math.cos(roll) * f, z: p.z - Math.sin(roll) * f * Math.sin(yaw), r: r - Math.abs(i - 1.5) * 0.3, w: 0.62, from: -h * d, to: h * d, yaw, roll, pitch: o.pitch, head, tail: 0.75, k: k * (i === 1 || i === 2 ? 1 : 0.8), seed: (o.seed ?? 0) + i, hot, body }); }
};
/** Xé sàn: vành đỏ hẹp, mảnh đen sắc, tia đỏ hai bên. */
const rip = (a: Brush, p: V3, R: number) => { ripple(a, p, R * 1.25, body, INK, { heat: 0.9, n: 0.6, secs: 0.35 }); a.sparks(p.x, p.y + 0.2, p.z, { n: 34, speed: 11, spread: 0.85, hex: 0xff3a30, life: 0.55, area: R * 0.5, floor: p.y, trail: 0.08 }); debris(a, p, { n: 8, kind: 'blade', hex: 0x2a1012, glow: body, heat: 1, speed: 5.5, up: 6, size: 0.42, area: R * 0.4, life: 1.1 }); a.smoke('dan', p.x, p.y + 0.3, p.z, 6, 3, 1.1, 0.7); };
/** Hai mắt hổ và sọc vằn hiện trong bóng tối dưới chân. */
const eyes = (a: Brush, c: Cue, y: number) => { for (const s of [-1, 1]) { const p = go(c, c.who.yaw, 0, s * 0.42); a.sprite('flare', p.x, y, p.z, { size: 0.55 * c.f, k: c.f, hot: 0xfff0b0, body }); } };
/** Nhát chém dài hết dải: lưỡi trăng đỏ lao, để lại bốn rãnh cháy. */
const sever = (a: Brush, c: Cue, secs: number, h: number, n: number) => {
  const k = clamp(c.age / secs); rake(a, c, { hot, body: INK, grow: k, k: fade(c.age, 0.02, 1.2, 0.9), heat: 2.2 * Math.exp(-c.age * 2.2), n, wide: c.w });
  if (k < 1.0) for (let i = 0; i < 3; i++) { const p = go(c, c.yaw, Math.max(0, k - i * 0.05) * c.len, (i - 1) * c.w * 0.3); crescent(a, 'blade', at3(p, c.y + h * 0.55), c.yaw, h, { hot, body, k: 0.95 - i * 0.2, w: h * 0.4, seed: i }); }
  a.wall('light', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, len: Math.max(0.4, k * c.len), h: h * 0.9, k: fade(c.age, 0.03, 0.12, 0.32) * 0.75, seed: c.seed, hot, body });
};

export const kit: Kit = {
  // Vồ: bóng hổ trùm xuống, bốn móng bổ chụm vào tâm
  A: {
    hold: 1.9,
    warn(a, c) { zone(a, c, 'shade', { hot: body, body: INK, grow: c.f, heat: 1 }); rake(a, c, { hot: body, body: INK, grow: 1, k: 0.55 * span(c.f, 0.3, 1), heat: 0.35 + 0.3 * Math.sin(a.t * 14), yaw: c.seed % 3, n: 4 }); },
    fire(a, c) { rip(a, at3(c, c.y), c.r); },
    run(a, c) { const y = c.seed % 3; for (const [i, s] of [-1, 1].entries()) { claws(a, at3(go(c, y, -0.2 * s), c.y + 1.3), y + s * 0.5, c.r * 0.92, fade(c.age - i * 0.06, 0.02, 0.16, 0.24), ease((c.age - i * 0.06) / 0.14) * 1.1, { roll: Math.PI / 2 - s * 0.35, seed: i * 5 }); rake(a, c, { hot, body: INK, grow: clamp((c.age - i * 0.06) / 0.1), k: fade(c.age, 0.02, 1, 0.8), heat: 2 * Math.exp(-c.age * 2.4), yaw: y + s * 0.5, n: 4 }); } },
  },
  // Rình mồi: vuốt cày một đường, sọc vằn đỏ loé hai bên thân
  D: {
    hold: 1.9,
    warn(a, c) { rake(a, c, { hot: body, body: INK, grow: c.f, k: 0.5, heat: 0.4, n: 4 }); if (c.f > 0.6) eyes(a, c, c.y + 0.4); },
    run(a, c) {
      const k = dashK(c); rake(a, c, { hot, body: INK, grow: k, k: fade(c.age, 0.02, 1.2, 0.7), heat: 2 * Math.exp(-c.age * 2), n: 6, wide: c.w });
      if (c.age < c.life + 0.1) { const p = go(c, c.yaw, k * c.len); for (const s of [-1, 1]) claws(a, at3(go(p, c.yaw, -0.6, s * 1.1), c.y + 1.2), c.yaw + s * 0.9, 1.9, 0.9, clamp((c.age % 0.22) / 0.1), { dir: s as 1 | -1, seed: s + Math.floor(c.age / 0.22) * 9, roll: s * 0.5 }); trail(a, c, 'dan', k, 26, 1, 0.6); a.sparks(p.x, c.y + 0.3, p.z, { n: 3, speed: 8, spread: 0.6, dir: { x: Math.sin(c.yaw), y: 0.7, z: Math.cos(c.yaw) }, hex: 0xff3a30, life: 0.4, floor: c.y }); }
    },
  },
  // Chữ X: hai lưỡi trăng đỏ chém xuyên nhau
  B: { hold: 2.2, warn(a, c) { rake(a, c, { hot: body, body: INK, grow: c.f, k: 0.45, heat: 0.25 + 0.5 * c.f, n: 3 }); simmer(a, c, 0xff3a30, 10, 1); }, fire(a, c) { if (!(c.i % 2)) rip(a, at3(go(c, c.yaw, c.len / 2), c.y), 2.4); }, run: (a, c) => sever(a, c, 0.2, 2.4, 3) },
  // Song nha: hai tay vuốt khép từ hai bên, giữa chừa khe trắng
  E: {
    hold: 1.7,
    warn(a, c) { const s = c.i % 2 ? -1 : 1; rake(a, c, { hot: body, body: INK, grow: c.f, k: 0.5, heat: 0.5, n: 5, wide: c.r * 0.9 }); for (let j = 0; j < 3; j++) { const p = go(c, c.yaw + s * 0.45, 1.6 + j * 1.5); a.sprite('flare', p.x, c.y + 0.5 + Math.sin(a.t * 9 + j) * 0.1, p.z, { size: 0.34, k: 0.7 * c.f, hot, body }); } },
    fire(a, c) { rip(a, at3(go(c, c.yaw, c.r * 0.6), c.y), 1.8); },
    run(a, c) { const s = (c.i % 2 ? 1 : -1) as 1 | -1; for (let i = 0; i < 2; i++) claws(a, at3(c, c.y + 1 + i * 0.9), c.yaw, c.r - i * 0.5, fade(c.age - i * 0.05, 0.02, 0.18, 0.28), ease((c.age - i * 0.05) / 0.17) * 1.1, { dir: s, arc: c.arc * 1.05, roll: s * 0.22, gap: 0.34, seed: i * 6 + c.i }); rake(a, c, { hot, body: INK, grow: clamp(c.age / 0.12), k: fade(c.age, 0.02, 0.9, 0.7), heat: 2.2 * Math.exp(-c.age * 2.6), n: 6, wide: c.r * 0.95 }); },
  },
  // Hổ ảnh: ba thân lao nối nhau, mỗi con một vệt sọc vằn rực trên sàn
  C: {
    hold: 2.2,
    warn(a, c) { rake(a, c, { hot: body, body: INK, grow: c.f, k: 0.4, heat: 0.3, n: 3 }); if (c.f > 0.35) { const p = go(c, c.yaw, 1.4); for (const s of [-1, 1]) { const q = go(p, c.yaw, 0, s * 0.35); a.sprite('flare', q.x, c.y + 2.6, q.z, { size: 0.6, k: c.f, hot: 0xfff0b0, body }); } } },
    run(a, c) {
      const k = clamp((c.age * 22) / c.len); rake(a, c, { hot, body: INK, grow: k, k: fade(c.age, 0.02, 1.3, 0.8), heat: 2.2 * Math.exp(-c.age * 1.8), n: 5, wide: c.w });
      if (k < 1) { const p = go(c, c.yaw, k * c.len); for (const s of [-1, 1]) claws(a, at3(go(p, c.yaw, 0.6, s * 0.8), c.y + 1.6), c.yaw, 1.7, 0.95, clamp((c.age % 0.18) / 0.08), { dir: s as 1 | -1, roll: 0.9 * s, seed: Math.floor(c.age / 0.18) + s }); trail(a, c, 'dan', k, 60, 1.5, 0.55); a.sparks(p.x, c.y + 0.8, p.z, { n: 5, speed: 9, spread: 0.6, dir: { x: Math.sin(c.yaw), y: 0.4, z: Math.cos(c.yaw) }, hex: 0xff3a30, life: 0.45, area: 0.8, floor: c.y }); }
      for (const s of [-1, 1]) { const q = go(c, c.yaw, 0, (s * c.w) / 2); a.wall('light', { x: q.x, y: c.y, z: q.z, yaw: c.yaw, len: Math.max(0.4, k * c.len), h: 1.1, k: fade(c.age, 0.04, 0.45, 0.45) * 0.7, seed: c.seed + s, hot, body }); }
    },
  },
  // Phán quyết Tu La: chữ X lớn, rồi án đỏ dưới tâm và mười sáu móng khép lại
  F: {
    hold: 2.2,
    warn(a, c) { if (c.k.k === 'strip') { rake(a, c, { hot: body, body: INK, grow: c.f, k: 0.5, heat: 0.3 + 0.5 * c.f, n: 4 }); return; } zone(a, c, 'rune', { hot: body, body: INK, grow: c.f * 1.2, k: 0.95 }); zone(a, c, 'shade', { hot: body, body: INK, grow: c.f, k: 0.6, heat: 0 }); for (let i = 0; i < 4; i++) { const an = (i / 4) * TAU + a.t * 0.8, r = c.r * (1.7 - 0.7 * c.f); a.solid('blade', { x: c.x + Math.cos(an) * r, y: c.y + 2.6 - c.f, z: c.z + Math.sin(an) * r, s: [1.1, 1.9, 1.1], ry: -an + Math.PI / 2, rx: Math.PI * 0.8, hex: 0x3a1418, glow: body, heat: 1.6 * c.f }); } },
    fire(a, c) { if (c.k.k === 'strip') { if (!(c.i % 2)) rip(a, at3(go(c, c.yaw, c.len / 2), c.y), 3); return; } rip(a, at3(c, c.y), c.r); a.sparks(c.x, c.y + 1, c.z, { n: 40, speed: 13, spread: 0.9, hex: 0xff3a30, life: 0.7, floor: c.y }); },
    run(a, c) {
      if (c.k.k === 'strip') { sever(a, c, 0.24, 3.2, 4); return; }
      for (let i = 0; i < 4; i++) { const y = (i / 4) * TAU + 0.4, u = c.age - i * 0.045; claws(a, at3(c, c.y + 1.4), y, c.r * 0.95, fade(u, 0.02, 0.16, 0.25), ease(u / 0.13) * 1.1, { roll: 1.1, seed: i * 4, arc: 2.2 }); if (i < 2) rake(a, c, { hot, body: INK, grow: clamp(u / 0.1), k: fade(c.age, 0.02, 1.1, 0.9), heat: 2.4 * Math.exp(-c.age * 2), yaw: y, n: 4 }); }
      zone(a, c, 'rune', { hot: body, body: INK, k: fade(c.age, 0.01, 0.35, 0.5) });
    },
  },
  X: { hold: 1, run(a, c) { claws(a, at3(c, c.y + 1.3), c.yaw, c.r, fade(c.age, 0.02, 0.14, 0.25), ease(c.age / 0.14) * 1.1, { roll: 0.3 }); rake(a, c, { hot, body: INK, grow: clamp(c.age / 0.1), k: fade(c.age, 0.02, 0.5, 0.4), heat: 1.6, n: 4 }); } },
  Y: { hold: 1.3, warn(a, c) { zone(a, c, 'shade', { hot: body, body: INK, grow: c.f }); }, fire(a, c) { rip(a, at3(c, c.y), c.r); }, run(a, c) { for (const s of [-1, 1]) rake(a, c, { hot, body: INK, grow: clamp(c.age / 0.1), k: fade(c.age, 0.02, 0.7, 0.5), heat: 2 * Math.exp(-c.age * 2.5), yaw: c.seed + s * 0.7 + rnd(c.seed) * 0.2 }); } },
};
