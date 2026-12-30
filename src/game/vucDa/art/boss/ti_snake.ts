import { along, arcs, at3, clamp, ease, fade, fall, go, ripple, rnd, scatter, simmer, span, TAU, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, RGB, V3 } from '../kit';

/** Tỵ · Xà Hậu Tam Ảnh: nọc và da rắn. Vũng sánh sủi bọt, giọt nọc bắn cầu vồng, nanh ngọc cắm, thân rắn thật sự bò quanh sân, lớp da lột nhợt. */
export const tone: Tone = { hot: 0xd8ff70, body: 0x54b818, dirt: 0x2c4a14, puff: 'ti_snake', bit: 'fang', bitHex: 0xe8f0c8 };
const { hot, body } = tone, POOL = 0x1f4a0c, SKIN = 0x5c6434, BAND = 0x2c2f1a, GOLD = 0x9a8238, SHED = 0xa79f7c, JADE = 0xd9f2cf;

/** Khoang da: hai khoang ô liu, một khoang sẫm, viền vàng nghệ. */
const hue = (i: number) => [SKIN, SKIN, BAND, GOLD, BAND][((i % 5) + 5) % 5];
/** Giọt nọc toé theo hình vương miện rồi rơi lại. */
const splash = (a: Brush, p: V3, R: number, n = 34) => { a.sparks(p.x, p.y + 0.1, p.z, { n, speed: 5 + R, spread: 0.5, hex: 0x9af03a, life: 0.95, size: 0.055, grav: 13, drag: 0.6, area: R * 0.5, floor: p.y, trail: 0.03 }); a.smoke('ti_snake', p.x, p.y + 0.3, p.z, 6, 2, 1.2, 1.1); a.play(0.42, (q) => a.wall('wave', { x: p.x, y: p.y, z: p.z, yaw: 0, r: R * (0.35 + 0.55 * ease(q / 0.42)), arc: TAU, h: 1.7 * Math.sin(Math.PI * clamp(q / 0.42)), lean: 0.6, k: 0.9 * (1 - span(q, 0.25, 0.42)), seed: p.x, hot, body })); };
/** Bọt khí nổi trên mặt vũng, phồng rồi vỡ. */
const bubbles = (a: Brush, c: Cue, n: number, k: number) => scatter(c, n).forEach((p, i) => { const u = (a.t * (0.5 + 0.5 * p.q) + i * 0.37) % 1; a.sprite('bubble', p.x, c.y + 0.1 + u * 0.35, p.z, { size: (0.12 + 0.2 * p.q) * (0.3 + u), k: k * (u < 0.92 ? 1 : 0), hot, body }); });
/** Vũng nọc lan từ gốc, còn nguy hiểm thì sủi bọt; hết hạn thì xẹp và nhạt. */
const pool = (a: Brush, c: Cue, spread: number, n: number) => { const live = 1 - span(c.age, c.life - 0.1, c.life + 0.7); zone(a, c, 'acid', { hot, body: POOL, grow: clamp(c.age / spread), k: live, heat: 0.75 }); bubbles(a, c, n, live); if (c.age < c.life) for (let q = a.often(5); q > 0; q--) { const p = go(c, c.yaw, Math.random() * (c.len || c.r), (Math.random() - 0.5) * (c.w || c.r)); a.smoke('ti_snake', p.x, c.y + 0.2, p.z, 1, 0.5, 1, 1.2); } };
/** Đoạn thân rắn uốn theo đường; `path(s)`: điểm và hướng tại mét thứ s. */
const body3 = (a: Brush, n: number, step: number, s: number, hex: RGB, path: (d: number) => { x: number; z: number; yaw: number }, o: { y: number; glow?: RGB; heat?: number; taper?: boolean }) => { for (let i = 0; i < n; i++) { const p = path(i * step), w = o.taper ? s * (0.45 + 0.55 * Math.sin(Math.PI * clamp((i + 1) / (n + 1)))) : s; a.solid('coil', { x: p.x, y: o.y + w * 0.42, z: p.z, s: [step * 1.06, w, w], ry: p.yaw + Math.PI / 2, hex: i % 3 ? hex : 0x6e6a4c, glow: o.glow, heat: o.heat }); } };
/** Tia nọc phun từ miệng tới mũi đang lan trên sàn. */
const spit = (a: Brush, c: Cue, k: number, on: number) => { const p = go(c, c.yaw, Math.max(1.5, k * c.len)); a.bolt(c.mouth, at3(p, c.y + 0.15), { w: 0.34, beam: true, k: on * 0.95, seed: c.seed, hot, body, solid: 0.7 }); a.sparks(p.x, c.y + 0.2, p.z, { n: 3, speed: 5, spread: 0.6, hex: 0x9af03a, life: 0.6, size: 0.05, floor: c.y }); };

export const kit: Kit = {
  // Hai tia nọc: tia quét dọc sàn, để lại vệt sủi bọt
  A: { hold: 3.7, warn(a, c) { simmer(a, c, 0x9af03a, 10, 0.8); a.sprite('glow', c.mouth.x, c.mouth.y, c.mouth.z, { size: 0.9 * c.f, k: 0.7 * c.f, hot, body }); }, fire(a, c) { for (let i = 1; i < 4; i++) a.play(0.02, () => splash(a, at3(go(c, c.yaw, (i / 4) * c.len), c.y), 0.9, 12), i * 0.1); }, run(a, c) { pool(a, c, 0.45, 12); if (c.age < 0.8) spit(a, c, clamp(c.age / 0.45), fade(c.age, 0.03, 0.55, 0.2)); } },
  // Răng ngọc: nanh trong như ngọc cắm phập, nọc trào thành vũng
  D: {
    hold: 3.7,
    warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x0c1c04, grow: c.f, heat: 0.7 }); if (c.age > -0.7) a.solid('fang', { x: c.x, y: c.y + 2.1 + fall(c, 9, 0.5), z: c.z, s: [2.6, -2.4, 2.6], ry: c.seed, hex: JADE, glow: body, heat: 1.2 }); },
    fire(a, c) { ripple(a, at3(c, c.y), c.r * 1.3, hot, POOL, { heat: 0.7 }); splash(a, at3(c, c.y), c.r, 40); },
    run(a, c) { pool(a, c, 0.35, 9); const k = 1 - span(c.age, 1.6, 2.5); if (k > 0) a.solid('fang', { x: c.x, y: c.y + 2.1 - (1 - k) * 2.6, z: c.z, s: [2.6, -2.4, 2.6], ry: c.seed, rx: 0.12, hex: JADE, glow: body, heat: 0.9 + 0.8 * Math.exp(-c.age * 3) }); },
  },
  // Siết đảo: thân rắn vảy lục bò thành vòng, thít nhỏ dần; đầu đuôi cách nhau đúng hai khe trống
  B: {
    hold: 0.3,
    warn(a, c) { const { R, list } = arcs(c); for (const q of list) a.decal('mud', { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r: R + 1, r0: R - 1, arc: q.arc, seed: c.seed, k: 0.6 * c.f, hot: body, body: POOL, heat: 0.4 }); along(c, 1.1, 60, (x, z, y, i) => a.solid('coil', { x, y: c.y - 0.75 + 0.9 * span(c.f, 0.35, 1), z, s: [1.15, 0.95, 0.95], ry: y + Math.PI, hex: hue(i) })); },
    run(a, c) {
      const { R, list } = arcs(c), on = fade(c.age, 0.05, c.life - 0.2, 0.3), s = 1.15 * on + 0.01, go1 = a.t * 1.6, back = Math.floor(go1); for (const q of list) { a.decal('acid', { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r: R + 1.1, r0: Math.max(0, R - 1.1), arc: q.arc, seed: c.seed, k: 0.9 * on, hot, body: POOL, heat: 0.45 }); }
      along(c, 1.02, 72, (x, z, y, i) => { const lift = 0.12 * Math.sin((i - back) * 0.9 - a.t * 7.6); a.solid('coil', { x, y: c.y + 0.42 * s + lift, z, s: [1.12, s, s], ry: y + Math.PI, hex: hue(i - back) }); if (Math.random() < a.dt * 0.8) a.smoke('dust', x, c.y + 0.15, z, 1, 0.8, 0.9, 0.7); }, go1 - back);
      for (const q of list) for (const e of [-1, 1]) { const y = q.yaw + (e * q.arc) / 2, p = { x: c.x - Math.sin(y) * R, z: c.z - Math.cos(y) * R }; if (e > 0) a.solid('fang', { x: p.x, y: c.y + 0.95 * s, z: p.z, s: [1.5, 1.1, 1.5], ry: y + Math.PI / 2, rx: 1.3, hex: JADE, glow: body, heat: 0.8 }); else a.solid('coil', { x: p.x, y: c.y + 0.3, z: p.z, s: [1.4, 0.55 * s, 0.55 * s], ry: y + Math.PI, hex: SKIN }); }
    },
  },
  // Vòng da chết: tấm da lột dài mười mét trườn qua cầu, nhợt và rách
  E: {
    hold: 0.6,
    warn(a, c) { zone(a, c, 'mud', { hot: body, body: 0x3c4420, grow: c.f, k: 0.45 * c.f, heat: 0.2 }); },
    run(a, c) {
      const on = fade(c.age, 0.05, c.life - 0.2, 0.4), head = (c.len + 16) * clamp(c.age / c.life), sway = (d: number) => Math.sin(d * 0.62 - a.t * 5) * 0.85; zone(a, c, 'acid', { hot, body: POOL, k: 0.6 * on, heat: 0.4 });
      body3(a, 30, 0.52, 1.25, SHED, (i) => { const d = clamp(head - i, 0, c.len), p = go(c, c.yaw, d, sway(d)); return { ...p, yaw: c.yaw + Math.cos(d * 0.62 - a.t * 5) * -0.48 }; }, { y: c.y, glow: hot, heat: 0.08, taper: true });
      const p = go(c, c.yaw, Math.min(c.len, head), sway(head)); if (head < c.len) { a.smoke('ti_snake', p.x, c.y + 0.5, p.z, a.often(26), 1.4, 1.3, 0.9); a.sparks(p.x, c.y + 0.4, p.z, { n: 2, speed: 5, spread: 0.7, hex: 0x9af03a, life: 0.6, size: 0.04, floor: c.y }); }
    },
  },
  // Ba kén độc: màng trứng phồng căng, thấy bóng bên trong, rồi vỡ toé
  C: {
    hold: 2.4,
    warn(a, c) { const s = 0.5 + 1.75 * ease(c.f) + (c.f > 0.75 ? Math.sin(a.t * 34) * 0.05 : 0); a.sprite('bubble', c.x, c.y + s * 0.72, c.z, { size: s, k: 0.95, seed: c.seed, hot, body }); a.sprite('glow', c.x, c.y + s * 0.6, c.z, { size: s * 0.8, k: 0.55 * c.f, hot, body }); for (let i = 0; i < 5; i++) { const an = (i / 5) * TAU + a.t * 0.7; a.solid('coil', { x: c.x + Math.cos(an) * s * 0.42, y: c.y + s * 0.4 + Math.sin(an * 2) * 0.12, z: c.z + Math.sin(an) * s * 0.42, s: [s * 0.55, 0.32, 0.32], ry: -an, hex: SHED, glow: body, heat: 0.6 }); } zone(a, c, 'acid', { hot: body, body: POOL, grow: 0.8 * c.f, k: 0.6 * c.f, heat: 0.4 }); },
    fire(a, c) { splash(a, at3(c, c.y + 0.6), c.r, 60); ripple(a, at3(c, c.y), c.r * 1.3, hot, POOL, { heat: 0.9 }); a.smoke('ti_snake', c.x, c.y + 0.9, c.z, 10, 3.6, 1.8, 1.3); for (let i = 0; i < 6; i++) { const an = rnd(c.seed, i) * TAU, v = 3 + 3 * rnd(c.seed, i + 9); a.play(0.9, (q) => a.sprite('bubble', c.x + Math.cos(an) * v * q, c.y + 1 + 4 * q - 5 * q * q, c.z + Math.sin(an) * v * q, { size: 0.34, k: 1 - span(q, 0.6, 0.9), hot, body })); } },
    run(a, c) { zone(a, c, 'acid', { hot, body: POOL, k: 1 - span(c.age, 0.7, 2.2), heat: 0.8 * Math.exp(-c.age * 1.4) }); bubbles(a, c, 7, 1 - span(c.age, 0.6, 1.6)); },
  },
  // Tam xà: ba đầu lần lượt phun, mỗi làn một tia rồi khô ngay
  F: { hold: 1.3, warn(a, c) { simmer(a, c, 0x9af03a, 8, 0.8); const p = go(c, c.yaw, 1.6); a.sprite('glow', p.x, c.who.y + 4.4, p.z, { size: 1.1 * c.f, k: 0.75 * c.f, hot, body }); }, fire(a, c) { for (let i = 1; i < 4; i++) a.play(0.02, () => splash(a, at3(go(c, c.yaw, (i / 3.4) * c.len), c.y), 1.1, 14), i * 0.05); }, run(a, c) { const k = clamp(c.age / 0.22); zone(a, c, 'acid', { hot, body: POOL, grow: k, k: 1 - span(c.age, c.life, c.life + 0.5), heat: 0.9 }); spit(a, { ...c, mouth: { x: go(c, c.yaw, 1.4).x, y: c.who.y + 4.4, z: go(c, c.yaw, 1.4).z } }, k, fade(c.age, 0.02, c.life - 0.05, 0.15)); for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2); a.wall('wave', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: c.len * k + 0.3, h: 1.1, lean: s * 0.3, k: 0.8 * (1 - span(c.age, c.life - 0.2, c.life + 0.2)), seed: s + c.seed, hot, body }); } } },
  X: { hold: 1.2, fire(a, c) { splash(a, at3(go(c, c.yaw, c.r * 0.6), c.y), 1.6, 24); }, run(a, c) { zone(a, c, 'acid', { hot, body: POOL, grow: clamp(c.age / 0.12), k: 1 - span(c.age, 0.5, 1.1), heat: 0.6 }); } },
  Y: { hold: 1.8, warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x0c1c04, grow: c.f }); if (c.f > 0.5) a.sprite('bubble', c.x, c.y + 0.5 + fall(c, 7, 0.7), c.z, { size: 0.7, hot, body }); }, fire(a, c) { splash(a, at3(c, c.y), c.r, 34); }, run(a, c) { zone(a, c, 'acid', { hot, body: POOL, grow: clamp(c.age / 0.15), k: 1 - span(c.age, 0.8, 1.7), heat: 0.7 }); } },
};
