import { at3, clamp, crescent, debris, ease, fade, gather, go, ripple, rnd, span, TAU, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, RGB, V3 } from '../kit';

/** Dậu · Kim Kê Phá Nhật: lông thép, đao ngọc, mặt trời. Lông vũ bay thành loạt và cắm phập xuống sàn; lưỡi đao xanh ngọc; vầng dương trắng vàng toả tia thẳng. */
export const tone: Tone = { hot: 0xfff8dc, body: 0xffb52a, dirt: 0xb59a5c, puff: 'dau', bit: 'feather', bitHex: 0xd8dde4 };
const { hot, body, dirt } = tone, STEEL = 0xb9c2cc, GOLD = 0xe8b040, JADE = 0x2fd89a, MINT = 0xd6ffea;

/** Loạt lông bắn thẳng: bay tới chỗ cắm rồi rung, nằm lại một lúc. `hex`: thép, vàng hoặc cháy. */
const volley = (a: Brush, from: V3, to: { x: number; z: number; at: number; s?: number }[], y: number, age: number, o: { v: number; hex: RGB; glow: RGB; heat: number; stay: number }) => {
  for (const [i, q] of to.entries()) {
    const L = Math.hypot(q.x - from.x, q.z - from.z), T = L / o.v, u = age - q.at; if (u < 0 || u > T + o.stay + 0.4) continue; const yaw = Math.atan2(-(q.x - from.x), -(q.z - from.z)), s = (q.s ?? 1.5) * (1 - span(u, T + o.stay, T + o.stay + 0.4));
    if (u < T) { const k = u / T, yy = from.y + (y + 0.3 - from.y) * k, x = from.x + (q.x - from.x) * k, z = from.z + (q.z - from.z) * k; a.solid('feather', { x, y: yy, z, s, ry: yaw, rx: -Math.atan2(from.y - y, L) * 0.9, hex: o.hex, glow: o.glow, heat: o.heat }); if (i % 2 === 0) { const b = Math.min(k, 2.2 / L); a.bolt({ x: x - (q.x - from.x) * b, y: yy + (from.y - y) * b, z: z - (q.z - from.z) * b }, { x, y: yy, z }, { w: 0.07, beam: true, k: 0.7, hot, body: o.glow }); } }
    else { const w = u - T; if (w < 0.05 && i % 2) a.sparks(q.x, y + 0.1, q.z, { n: 3, speed: 5, spread: 0.7, hex: o.glow, life: 0.5, floor: y }); a.solid('feather', { x: q.x, y: y + 0.28 * s, z: q.z, s, ry: yaw, rx: -0.95 + Math.sin(w * 60) * 0.12 * Math.exp(-w * 8), hex: o.hex, glow: o.glow, heat: o.heat * Math.exp(-w * 2.5) + 0.1 }); }
  }
};
/** Lông tơ vàng lả tả rơi. */
const down = (a: Brush, p: V3, n: number, R: number, hex: RGB = GOLD) => debris(a, p, { n, kind: 'feather', hex, glow: body, heat: 0.6, speed: R, up: 6, size: 0.7, area: R * 0.4, life: 1.7 });
/** Toả nắng: vành tia thẳng, không lửa. */
const flash = (a: Brush, x: number, y: number, z: number, r: number, secs = 0.6) => a.play(secs, (q) => a.decal('sun', { x, y, z, r: r * (0.5 + 0.5 * ease(q / 0.25)), seed: x, k: 0.85 * (1 - span(q, secs * 0.3, secs)), hot, body: 0x7a5210, heat: 0.9, n: 16 }));
const spread = (c: Cue, n: number) => Array.from({ length: n }, (_, i) => { const y = c.yaw + (((i * 0.618034) % 1) - 0.5) * c.arc * 0.92, r = c.r * (0.4 + 0.58 * ((i + 0.5) / n)); return { ...go(c, y, r), at: 0.01 * (i % 7), s: 1.6 }; });

export const kit: Kit = {
  // Phóng lông: hai chùm lông thép bay xoè, giữa chừa khe đi qua
  A: {
    hold: 2,
    warn(a, c) { const p = go(c.who, c.yaw, 1.6); for (let i = 0; i < 4; i++) { const q = go(p, c.yaw + (i / 3 - 0.5) * c.arc, 0.7); a.solid('feather', { x: q.x, y: c.who.y + 2.7 + 0.1 * Math.sin(a.t * 20 + i), z: q.z, s: 1.3 * span(c.f, 0.1, 0.6) + 0.01, ry: c.yaw + (i / 3 - 0.5) * c.arc, hex: STEEL, glow: body, heat: 0.4 + 1.2 * c.f }); } },
    fire(a, c) { a.sparks(c.x, c.who.y + 2.4, c.z, { n: 24, speed: 14, spread: 0.35, dir: { x: -Math.sin(c.yaw), y: -0.2, z: -Math.cos(c.yaw) }, hex: 0xffd060, life: 0.5, floor: c.y }); },
    run(a, c) { volley(a, at3(go(c.who, c.yaw, 1), c.who.y + 2.5), spread(c, 17), c.y, c.age, { v: 34, hex: STEEL, glow: body, heat: 1.4, stay: 0.9 }); a.slash('gust', { x: c.x, y: c.y + 1, z: c.z, r: 2 + (c.r - 2) * ease(c.age / 0.25), w: 1.6, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: 1.1, tail: 2, k: 0.55 * fade(c.age, 0.02, 0.1, 0.25), hot, body: dirt }); },
  },
  // Mưa lông thép: ba hàng lông cắm thẳng tắp từ gần tới xa
  D: {
    hold: 2,
    warn(a, c) { a.bolt(at3(go(c, c.yaw, 1), c.y + 0.08), at3(go(c, c.yaw, c.len), c.y + 0.08), { w: 0.05, beam: true, k: 0.6 * c.f, reach: c.f, hot, body }); const q = go(c, c.yaw, 1.3); a.solid('feather', { x: q.x, y: c.who.y + 2.9, z: q.z, s: 1.9 * span(c.f, 0.1, 0.5) + 0.01, ry: c.yaw, rx: -0.2, hex: STEEL, glow: body, heat: 0.4 + 1.6 * c.f }); },
    run(a, c) { const n = 11; volley(a, at3(go(c, c.yaw, 1), c.who.y + 3), Array.from({ length: n }, (_, i) => { const d = (0.12 + (0.86 * (i + 0.5)) / n) * c.len; return { ...go(c, c.yaw, d, (rnd(c.seed, i) - 0.5) * c.w * 0.5), at: i * 0.018, s: 1.8 }; }), c.y, c.age, { v: 40, hex: STEEL, glow: body, heat: 1.5, stay: 0.9 }); a.decal('claw', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: c.len, seed: c.seed, grow: clamp(c.age / 0.25), k: 0.8 * fade(c.age, 0.02, 1, 0.7), hot: body, body: 0x2a200c, heat: 0.8 * Math.exp(-c.age * 2), n: 2 }); },
  },
  // Trảm nguyệt đao: lưỡi đao ngọc giáng thẳng, sàn nứt sáng xanh ngọc
  B: {
    hold: 2.1,
    warn(a, c) { const y = Math.atan2(-(c.x - c.who.x), -(c.z - c.who.z)); zone(a, c, 'rune', { hot: JADE, body: 0x06261a, grow: c.f * 1.1, k: 0.9, heat: 0.7 }); a.bolt(at3(go(c, y, -c.r), c.y + 0.1), at3(go(c, y, c.r), c.y + 0.1), { w: 0.08 + 0.12 * c.f, beam: true, k: c.f, hot: MINT, body: JADE }); if (c.f > 0.8) gather(a, { x: c.who.x, y: c.who.y + 7, z: c.who.z }, 2.4, 0x7dffc8, 50); },
    fire(a, c) { const p = at3(c, c.y); ripple(a, p, c.r * 1.5, MINT, 0x9fd8bc, { heat: 0.8, n: 0.7 }); debris(a, p, { n: 9, kind: 'blade', hex: 0x3fbf8e, glow: MINT, heat: 1.2, speed: 6, up: 7, size: 0.5, area: 0.6, life: 1.5 }); a.sparks(p.x, p.y + 0.4, p.z, { n: 46, speed: 12, spread: 0.7, hex: 0x5affb8, life: 0.8, floor: c.y, area: 0.6 }); },
    run(a, c) { const y = Math.atan2(-(c.x - c.who.x), -(c.z - c.who.z)), o = go(c, y, -c.r * 0.9); for (let i = 0; i < 2; i++) a.slash('blade', { x: o.x, y: c.y + 0.6, z: o.z, r: 5.4 - i * 0.5, w: 2.4, from: -1.75, to: 0.1, yaw: y + (i - 0.5) * 0.06, roll: -Math.PI / 2, head: ease(c.age / 0.1) * 1.12, tail: 1.1, k: fade(c.age, 0.01, 0.16, 0.32), seed: i, hot: MINT, body: JADE }); zone(a, c, 'crack', { hot: MINT, body: dirt, k: fade(c.age, 0.02, 1.2, 0.9), heat: 1.4 * Math.exp(-c.age * 1.6) }); const p = go(c, y, -c.r); a.decal('claw', { x: p.x, y: c.y, z: p.z, yaw: y, r: 0.75, len: c.r * 2, seed: c.seed, k: fade(c.age, 0.01, 1.2, 0.9), hot: JADE, body: 0x06261a, heat: 2 * Math.exp(-c.age * 1.6), n: 1 }); },
  },
  // Hoành đao: nhát chém ngang ngọc bích một vòng cung rộng, lông vàng rụng theo
  E: {
    hold: 1.4,
    warn(a, c) { const p = go(c, c.yaw + c.arc / 2, c.r * 0.7); crescent(a, 'blade', at3(p, c.y + 1.4), c.yaw + c.arc / 2 + 1.2, 1.5 * c.f, { hot: MINT, body: JADE, k: 0.7 * c.f, roll: 0.2 }); },
    fire(a, c) { for (let i = 0; i < 4; i++) down(a, at3(go(c, c.yaw + (i / 3 - 0.5) * c.arc * 0.8, c.r * 0.7), c.y + 1), 3, 2.5); },
    run(a, c) { for (let i = 0; i < 3; i++) a.slash('blade', { x: c.x, y: c.y + 0.8 + i * 0.55, z: c.z, r: c.r - i * 0.25, w: 2.6 - i * 0.6, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: (i - 1) * 0.05, head: ease((c.age - i * 0.02) / 0.2) * 1.12, tail: 1, k: fade(c.age, 0.02, 0.2, 0.36) * (1 - i * 0.2), seed: i, hot: MINT, body: JADE }); zone(a, c, 'shock', { hot: JADE, body: dirt, grow: ease(c.age / 0.3), k: 1 - span(c.age, 0.2, 0.7), heat: 0.8, n: 0.7 }); },
  },
  // Phá nhật: vầng dương lớn dần trước ngực, bùng ra những tia nắng trắng quét khắp sân
  C: {
    hold: 1.9,
    warn(a, c) { const p = at3(go(c.who, c.who.yaw, 1.6), c.who.y + 4.4); a.sprite('sun', p.x, p.y, p.z, { size: 0.4 + 1.3 * c.f, k: 0.75, seed: 3, hot, body }); gather(a, p, 6, 0xffe08a, 40 * c.f + 5); for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU + a.t * 1.4, r = 1.2 + 2 * c.f; a.solid('feather', { x: p.x + Math.cos(an) * r * Math.cos(c.who.yaw), y: p.y + Math.sin(an) * r, z: p.z - Math.cos(an) * r * Math.sin(c.who.yaw), s: 1.2 * c.f + 0.01, rx: an, ry: c.who.yaw + Math.PI / 2, hex: GOLD, glow: hot, heat: 1.5 * c.f }); } a.decal('sun', { x: c.who.x, y: c.y, z: c.who.z, r: 2 + 5 * c.f, seed: 1, k: 0.7 * c.f, hot, body: 0x7a5210, heat: 0.7, n: 16 }); },
    fire(a, c) { const p = at3(c.who, c.y + 4.4); a.sparks(p.x, p.y, p.z, { n: 90, speed: 22, spread: 1, hex: 0xffd870, life: 1, floor: c.y, size: 0.04 }); down(a, { x: p.x, y: c.y + 4.4, z: p.z }, 10, 5); },
    run(a, c) { const R = 2 + c.age * 26, k = 1 - span(c.age, 0.45, 1.4), p = at3(go(c.who, c.who.yaw, 1.6), c.who.y + 4.4); a.sprite('sun', p.x, p.y, p.z, { size: 1.7 + c.age * 1.2, k: 0.7 * (1 - span(c.age, 0.15, 0.7)), seed: 3, hot, body }); a.decal('sun', { x: c.who.x, y: c.y, z: c.who.z, r: Math.min(30, R * 1.05), seed: 1, k: 0.85 * k, hot, body: 0x7a5210, heat: 0.8, n: 18 }); for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU + 0.2, r0 = Math.min(R * 0.4, 9), r1 = Math.min(R, 26), u = go(c.who, an, r0), v = go(c.who, an, r1); a.bolt(at3(u, p.y + (c.y + 1 - p.y) * (r0 / 26)), at3(v, p.y + (c.y + 0.6 - p.y) * (r1 / 26)), { w: 0.5, beam: true, k: 0.4 * k, seed: i, hot, body }); } },
  },
  // Lục dực phần thiên: ba lưỡi cánh lửa trắng quét dọc làn, lông cháy rải theo
  F: {
    hold: 1.9,
    warn(a, c) { for (let n = a.often(16 * c.f); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len, (Math.random() - 0.5) * c.w * 0.9); a.sparks(p.x, c.y + 5, p.z, { n: 1, speed: 1, spread: 1, hex: 0xffd870, grav: 1.5, drag: 1.5, life: 1.8, size: 0.03, floor: c.y }); } for (let i = 0; i < 3; i++) { const p = go(c, c.yaw, ((a.t * 0.5 + i / 3) % 1) * c.len); a.decal('sun', { x: p.x, y: c.y, z: p.z, r: 2.4, seed: i, k: 0.6 * c.f, hot, body: 0x7a5210, heat: 0.7, n: 10 }); } },
    fire(a, c) { for (let i = 0; i < 5; i++) { const p = go(c, c.yaw, ((i + 0.5) / 5) * c.len, (rnd(c.seed, i) - 0.5) * c.w * 0.6); a.play(0.02, () => { down(a, at3(p, c.y + 1.6), 4, 4, 0xffd890); flash(a, p.x, c.y, p.z, 4); }, (i / 5) * 0.5); } },
    run(a, c) {
      const T = c.life * 0.86; for (let i = 0; i < 3; i++) { const u = (c.age - i * 0.08) / T; if (u <= 0 || u >= 1.05) continue; const p = go(c, c.yaw, Math.min(1, u) * c.len); for (const s of [-1, 1]) { const q = go(p, c.yaw, 0, s * c.w * 0.25); a.slash('blade', { x: q.x, y: c.y + 0.4, z: q.z, r: c.w * 0.27, w: 3.4 - i, from: 0.05 * s, to: 1.6 * s, yaw: c.yaw, roll: 0, pitch: Math.PI / 2, head: 1.1, tail: 2, k: 0.9 - i * 0.25, seed: i + s, hot, body }); const w = go(p, c.yaw, 0, s * c.w * 0.5); a.wall('light', { x: p.x, y: c.y, z: p.z, yaw: c.yaw - (s * Math.PI) / 2, len: Math.hypot(w.x - p.x, w.z - p.z), h: 4.6 - i, k: 0.8 - i * 0.2, seed: i, hot, body }); } }
      zone(a, c, 'sun', { hot, body: 0x7a5210, k: 0 }); a.decal('burn', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: c.len, seed: c.seed, grow: clamp(c.age / T), k: 0.75 * (1 - span(c.age, c.life, c.life + 1)), hot: 0xffe9a8, body: 0xc07a18, heat: 0.45 * Math.exp(-Math.max(0, c.age - c.life) * 3) });
    },
  },
  X: { hold: 1.4, run(a, c) { volley(a, at3(c, c.y + 2), spread(c, 9), c.y, c.age, { v: 30, hex: STEEL, glow: body, heat: 1.2, stay: 0.5 }); a.slash('gust', { x: c.x, y: c.y + 1.2, z: c.z, r: c.r, w: 1.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.14, 0.3), hot, body: dirt }); } },
  Y: { hold: 1.6, warn(a, c) { zone(a, c, 'sun', { hot, body: 0x7a5210, grow: c.f, k: 0.7 * c.f, heat: 0.6, n: 10 }); }, fire(a, c) { flash(a, c.x, c.y, c.z, c.r * 1.3); down(a, at3(c, c.y + 0.6), 5, 3); }, run(a, c) { volley(a, { x: c.x + 2, y: c.y + 9, z: c.z + 2 }, Array.from({ length: 7 }, (_, i) => ({ ...go(c, i * 2.4, c.r * 0.8 * Math.sqrt((i + 0.3) / 7)), at: i * 0.012 })), c.y, c.age + 0.2, { v: 30, hex: STEEL, glow: body, heat: 1.3, stay: 0.7 }); } },
};
