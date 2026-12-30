import { along, arcs, at3, chain, clamp, crescent, dashK, debris, ease, fade, fall, go, ripple, rnd, span, spikes, TAU, trail, zone, type Kit, type Tone } from '../acts';
import type { Brush, RGB, V3 } from '../kit';

/** Thân · Lục Tý Hầu Vương: gậy vàng và sức gió. Cột vàng chọc trời nện xuống, xích quăng, đá ném theo vòng cầu, tiếng trống ngực đẩy không khí thành vành. */
export const tone: Tone = { hot: 0xfff0b8, body: 0xd89a1e, dirt: 0x8c8270, puff: 'than', bit: 'rock', bitHex: 0x5c5346 };
const { hot, body, dirt } = tone, GOLD = 0xc98f24, STONE = 0x5c5346, WIND: RGB = 0x9c9078;

/** Nện: vành gió bật hai lớp, đá vụn nảy, bụi vàng tung. */
const thump = (a: Brush, p: V3, R: number, n = 9) => { ripple(a, p, R * 1.4, hot, WIND, { heat: 0.3, n: 0.6 }); ripple(a, p, R * 1.1, WIND, WIND, { heat: 0.1, n: 0.7, wait: 0.09 }); debris(a, p, { n, hex: STONE, speed: 3 + R, up: 6.5, size: 0.4, area: R * 0.5 }); a.smoke('dust', p.x, p.y + 0.3, p.z, 9, 3 + R * 0.5, 1.5, 1.1); a.sparks(p.x, p.y + 0.3, p.z, { n: 22, speed: 8, spread: 0.7, hex: 0xffd060, life: 0.8, area: R * 0.4, floor: p.y }); };
/** Vệt gió xoáy quanh người. */
const gust = (a: Brush, p: V3, yaw: number, r: number, k: number, head: number, seed: number, roll = 0) => a.slash('gust', { x: p.x, y: p.y, z: p.z, r, w: r * 0.5, from: -1.5, to: 1.5, yaw, roll, head, tail: 0.9, k, seed, hot, body: WIND });
/** Gậy Như Ý đứng: `y` chân gậy, dài l, to r. */
const staff = (a: Brush, x: number, y: number, z: number, l: number, r: number, spin: number, heat: number, q: { rx?: number; ry?: number } = {}) => a.solid('column', { x, y: y + l / 2, z, s: [r * 8, l, r * 8], ry: q.ry ?? spin, rx: q.rx, hex: GOLD, glow: hot, heat });

export const kit: Kit = {
  // Đu xích: thân lao thấp xé gió, xoáy khí và lá bụi cuốn theo hai bên
  A: {
    hold: 1.8,
    warn(a, c) { for (let n = a.often(16 * c.f); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len, (Math.random() - 0.5) * c.w); a.smoke('dust', p.x, c.y + 0.15, p.z, 1, 0.5, 0.8, 0.8, { x: Math.sin(c.yaw) * 2.4, y: 0.3, z: Math.cos(c.yaw) * 2.4 }); } if (c.f > 0.3) chain(a, { x: c.who.x, y: c.who.y + 13, z: c.who.z }, { x: c.who.x, y: c.who.y + 4.4, z: c.who.z }, { hex: GOLD, glow: body, heat: 0.4, s: 0.55, max: 18 }); },
    run(a, c) {
      const k = dashK(c); zone(a, c, 'mud', { hot: body, body: 0x857a62, grow: k, k: 0.75 * fade(c.age, 0.04, 0.9, 0.8), heat: 0 });
      if (c.age < c.life + 0.15) { const p = go(c, c.yaw, k * c.len - 1.2); for (let i = 0; i < 3; i++) gust(a, at3(go(p, c.yaw, -i * 1.5), c.y + 1.4), c.yaw, 2.4 - i * 0.25, 0.9 - i * 0.22, 1.1, Math.floor(c.age * 14) + i * 3, (i - 1) * 0.6 + Math.sin(a.t * 14) * 0.3); for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, s * 1.9); a.wall('earth', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: k * c.len + 0.2, h: 1.3, lean: s * 0.7, k: 0.6, seed: s, hot: WIND, heat: 0, body: 0x9c907a }); } trail(a, c, 'dust', k, 44, 1.7); }
      else for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, s * 1.9); a.wall('earth', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: k * c.len, h: 1.3, lean: s * 0.9, k: 0.6 * (1 - span(c.age, c.life + 0.15, c.life + 0.7)), seed: s, hot: WIND, heat: 0, body: 0x9c907a }); }
    },
  },
  // Móc ngược: xích vàng phóng thẳng, móc cắm rồi giật về kéo theo rãnh
  D: {
    hold: 1.5,
    warn(a, c) { const p = at3(go(c, c.yaw, 0.9), c.y + 2.1), an = a.t * 9; chain(a, p, { x: p.x + Math.cos(an) * 1.1, y: p.y + Math.sin(an) * 1.1, z: p.z }, { hex: GOLD, glow: hot, heat: 0.6 + c.f, s: 0.34, max: 5 }); a.decal('claw', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: 0.5, len: c.len, k: 0.6 * c.f, seed: c.seed, grow: c.f, hot: body, body: 0x3a2c10, heat: 0.4, n: 1 }); },
    fire(a, c) { const p = at3(go(c, c.yaw, c.len - 0.6), c.y); a.play(0.02, () => thump(a, p, 1.2, 6), 0.1); },
    run(a, c) { const out = clamp(c.age / 0.1), back = ease(clamp((c.age - 0.34) / 0.4)), d = c.len * out * (1 - back * 0.92), tip = at3(go(c, c.yaw, Math.max(0.8, d)), c.y + 0.45), root = at3(go(c, c.yaw, 0.5), c.y + 1.7); if (c.age < 0.75) { chain(a, root, tip, { hex: GOLD, glow: hot, heat: 1.4 * Math.exp(-c.age * 2) + 0.3, s: 0.42, max: 34, sag: 0.5 * back }); for (let i = 0; i < 3; i++) a.solid('fang', { x: tip.x, y: tip.y - 0.1, z: tip.z, s: [1.5, 1, 1.5], ry: c.yaw + ((i - 1) * TAU) / 5 + Math.PI, rx: -1.35, hex: GOLD, glow: hot, heat: 1 }); if (back > 0 && back < 1) a.sparks(tip.x, c.y + 0.1, tip.z, { n: 3, speed: 6, spread: 0.6, hex: 0xffd060, life: 0.5, floor: c.y }); } zone(a, c, 'mud', { hot: body, body: 0x857a62, grow: out, k: 0.7 * fade(c.age, 0.02, 0.8, 0.6), heat: 0 }); a.decal('claw', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: 0.8, len: c.len, seed: c.seed, grow: out, k: fade(c.age, 0.02, 0.9, 0.6), hot, body: 0x3a2c10, heat: 1.3 * Math.exp(-c.age * 3), n: 2 }); },
  },
  // Ném đá: tảng đá bay vòng cầu từ tay khỉ, rơi đúng vòng, vỡ thành ba
  B: {
    hold: 1.9,
    warn(a, c) { zone(a, c, 'shade', { hot: WIND, body: 0x14100a, grow: c.f, heat: 0.2 }); const T = 0.85, u = 1 + c.age / T, from = { x: c.who.x, y: c.who.y + 5.2, z: c.who.z }; if (u > 0) { const x = from.x + (c.x - from.x) * u, z = from.z + (c.z - from.z) * u, y = from.y + (c.y + 0.7 - from.y) * u + 5.5 * 4 * u * (1 - u) * 0.6; a.solid('rock', { x, y, z, s: 1.25, rx: u * 9, ry: u * 4, hex: STONE }); if (a.often(30)) a.smoke('dust', x, y, z, 1, 0.5, 0.9, 0.6); gust(a, { x, y, z }, Math.atan2(-(c.x - from.x), -(c.z - from.z)), 1.6, 0.5 * u, 1.1, 1); } },
    fire(a, c) { thump(a, at3(c, c.y), c.r, 6); debris(a, at3(c, c.y + 0.4), { n: 5, hex: STONE, speed: 4, up: 6, size: 1, area: 0.4, life: 2 }); },
    run(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 1.1, 0.8), heat: 0.12 }); },
  },
  // Cột chống trời: hai cây cột vàng nằm ngang giáng xuống, nảy một nhịp, rung như chuông
  E: {
    hold: 2.1,
    warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x181004, grow: c.f, heat: 0.4 }); if (c.age > -0.8) for (let i = 0; i < 2; i++) { const p = go(c, c.yaw, c.len * (0.25 + 0.5 * i)); a.solid('column', { x: p.x, y: c.y + 0.55 + fall(c, 9, 0.8), z: p.z, s: [5, c.len * 0.49, 5], ry: c.yaw, rx: Math.PI / 2, hex: GOLD, glow: hot, heat: 0.5 }); } },
    fire(a, c) { for (let i = 0; i < 4; i++) thump(a, at3(go(c, c.yaw, ((i + 0.5) / 4) * c.len), c.y), 1.6, 3); },
    run(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 1.2, 0.8), heat: 0.35 * Math.exp(-c.age) }); const b = c.age < 0.36 ? Math.sin((c.age / 0.36) * Math.PI) * 0.45 : 0, sink = span(c.age, 1, 1.7); for (let i = 0; i < 2; i++) { const p = go(c, c.yaw, c.len * (0.25 + 0.5 * i)); a.solid('column', { x: p.x, y: c.y + 0.55 + b - sink * 1.5, z: p.z, s: [5, c.len * 0.49, 5], ry: c.yaw, rx: Math.PI / 2, rz: 0, hex: GOLD, glow: hot, heat: 0.55 * Math.exp(-c.age * 2.4) + 0.08 }); } },
  },
  // Trống ngực: mỗi tiếng trống là một vành khí nén, sỏi nảy theo, không lửa không điện
  C: {
    hold: 0.4,
    warn(a, c) { const u = (a.t * 2.2) % 1, p = go(c.who, c.who.yaw, 1); a.sprite('ring', p.x, c.who.y + 4, p.z, { size: 0.6 + 2.4 * u, k: 0.8 * c.f * (1 - u), hot, body }); },
    fire(a, c) { const p = go(c.who, c.who.yaw, 1); for (let i = 0; i < 3; i++) a.play(0.5, (q) => a.sprite('ring', p.x, c.who.y + 4, p.z, { size: 1 + q * 9, k: 0.7 * (1 - q / 0.5), hot, body }), i * 0.07); thump(a, at3(c, c.y), 2.6, 6); },
    run(a, c) {
      const { R, list } = arcs(c), on = fade(c.age, 0.1, c.life - 0.3, 0.3); for (const q of list) for (let j = 0; j < 3; j++) { const r = R - j * 0.55; if (r < 0.6) continue; a.wall(j ? 'earth' : 'light', { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r, arc: q.arc, h: 1.5 - j * 0.3, lean: 0.9, k: on * (j ? 0.65 : 0.6), seed: j, hot: j ? WIND : hot, heat: 0, body: j ? 0xa99c80 : body }); }
      for (const q of list) a.decal('mud', { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r: R + 0.6, r0: Math.max(0, R - 1.4), arc: q.arc, seed: c.seed, k: 0.75 * on, hot, body: 0x9a8c70, heat: 0 }); along(c, 1.7, 40, (x, z, y, i) => { const b = Math.abs(Math.sin(a.t * 11 + i * 1.9)); a.solid('rock', { x, y: c.y + 0.12 + b * 0.75, z, s: (0.2 + 0.2 * rnd(i, 2)) * on, rx: a.t * 6 + i, ry: y, hex: STONE }); });
    },
  },
  // Lục thủ phá sơn: Như Ý bổng khổng lồ nện thẳng từ trời, ba nhịp
  F: {
    hold: 2.1,
    warn(a, c) { zone(a, c, 'shade', { hot, body: 0x181004, grow: c.f, heat: 0.7 }); const up = span(c.f, 0.15, 0.5); staff(a, c.x, c.y + 7.5 - 0.8 * up + (c.age > -0.22 ? -6.7 * (1 + c.age / 0.22) ** 2 : 0), c.z, 11 * up + 0.01, 0.78, a.t * 1.5, 0.15 + 0.25 * c.f); },
    fire(a, c) { thump(a, at3(c, c.y), c.r, 11); a.play(0.4, (q) => a.wall('light', { x: c.x, y: c.y, z: c.z, yaw: 0, r: 0.9 + 2 * ease(q / 0.4), arc: TAU, h: 2.6, lean: 0.7, k: 0.8 * (1 - q / 0.4), seed: 1, hot, body })); },
    run(a, c) { const up = span(c.age, 0.7, 1.3), j = Math.sin(c.age * 55) * 0.06 * Math.exp(-c.age * 6); staff(a, c.x + j, c.y - 0.5 + up * 16, c.z, 11, 0.78, 0, 0.6 * Math.exp(-c.age * 2) + 0.08); zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 1.2, 0.8), heat: 0.8 * Math.exp(-c.age * 1.6) }); spikes(a, Array.from({ length: 10 }, (_, i) => { const an = (i / 10) * TAU + c.seed; return { ...go(c, an, c.r * 0.72), s: 0.75 + 0.4 * rnd(c.seed, i), at: 0.02, yaw: an, lean: -0.5 }; }), c.age, { kind: 'rock', hex: STONE, y: c.y, hold: 0.8 }); },
  },
  X: { hold: 1, run(a, c) { gust(a, at3(c, c.y + 1.2), c.yaw, c.r, fade(c.age, 0.02, 0.14, 0.3), ease(c.age / 0.15) * 1.1, 1, 0.2); crescent(a, 'gust', at3(go(c, c.yaw, c.r * 0.4), c.y + 1.2), c.yaw, 1.6, { hot, body: WIND, k: fade(c.age, 0.02, 0.1, 0.25) }); }, fire(a, c) { thump(a, at3(go(c, c.yaw, c.r * 0.6), c.y), 1.3, 5); } },
  Y: { hold: 1.4, warn(a, c) { zone(a, c, 'shade', { hot: WIND, body: 0x14100a, grow: c.f }); if (c.age > -0.6) a.solid('rock', { x: c.x, y: c.y + 0.5 + fall(c, 8, 0.6), z: c.z, s: 0.9, rx: a.t * 7, hex: STONE }); }, fire(a, c) { thump(a, at3(c, c.y), c.r, 8); }, run(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 0.8, 0.6), heat: 0.1 }); } },
};
