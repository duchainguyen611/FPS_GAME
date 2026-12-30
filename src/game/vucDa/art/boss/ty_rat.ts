import { along, arcs, at3, boom, clamp, crescent, dashK, debris, ease, fade, fall, go, rake, ripple, rnd, simmer, span, spikes, TAU, trail, wave, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Tý · Phán Quan Âm Phủ: đất nghĩa địa nứt, hồn ma xanh thoát lên, bia mộ rơi, lư hương quăng xích. */
export const tone: Tone = { hot: 0x9dffd0, body: 0x16b07c, dirt: 0x57503f, puff: 'dust', bit: 'rock', bitHex: 0x5c5546 };
const { hot, body, dirt } = tone, STONE = 0x7d8a80;

/** Một oan hồn bay vút lên rồi tan. */
const spirit = (a: Brush, p: V3, seed: number, o: { out?: number; up?: number; size?: number; life?: number; wait?: number } = {}) => {
  const an = rnd(seed, 3) * TAU, v = (o.out ?? 1.2) * (0.5 + rnd(seed, 4)), up = (o.up ?? 3) * (0.7 + 0.5 * rnd(seed, 5)), T = o.life ?? 1.2, s = (o.size ?? 0.62) * (0.8 + 0.4 * rnd(seed, 6));
  a.play(T, (q) => { const w = Math.sin(q * 5 + seed) * 0.3, r = v * ease(q / T); a.sprite('soul', p.x - Math.sin(an) * r + Math.cos(an) * w, p.y + 0.3 + up * ease(q / T), p.z - Math.cos(an) * r - Math.sin(an) * w, { size: s * 0.85, k: 0.8 * fade(q, 0.12, T * 0.45, T * 0.4), seed, dir: { x: -Math.sin(an) * 0.35, y: 1, z: -Math.cos(an) * 0.35 }, stretch: 0.35, hot, body }); }, o.wait);
};
/** Mộ bật tung: đất văng, khe xanh, hồn thoát ra. */
const grave = (a: Brush, c: Cue, n: number) => {
  const p = at3(c, c.y); ripple(a, p, c.r * 1.3, body, dirt, { heat: 0.5, n: 1 }); debris(a, p, { n: 12, hex: 0x5c5546, speed: 5, up: 8.5, size: 0.42, area: c.r * 0.5 }); a.smoke('dust', c.x, c.y + 0.3, c.z, 8, 3, 1.4, 1.1); a.smoke('soul', c.x, c.y + 0.4, c.z, 5, 2, 1, 0.9);
  for (let i = 0; i < n; i++) spirit(a, p, c.seed + i * 7.3, { out: c.r * 0.9, up: 3.6, wait: i * 0.05 });
};
const swing = (dir: 1 | -1) => ({ from: -0.95 * dir, to: 0.95 * dir });
export const kit: Kit = {
  // Địa xuyên: luống đất chạy phía trước mũi khoan, hai bờ đất dựng lên, hồn rò ra theo khe
  A: {
    hold: 2.6,
    warn(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, grow: c.f, k: 0.25 + 0.5 * c.f, heat: 0.35 * c.f }); for (let n = a.often(10 + 20 * c.f); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len * c.f, (Math.random() - 0.5) * 2); a.smoke('dust', p.x, c.y + 0.1, p.z, 1, 0.7, 0.5, 0.6); } },
    fire(a, c) { for (let i = 0; i < 7; i++) spirit(a, at3(go(c, c.yaw, ((i + 0.6) / 7) * c.len, (rnd(c.seed, i) - 0.5) * 2), c.y), c.seed + i, { out: 0.8, up: 3.4, wait: ((i + 0.6) / 7) * (c.len / 14) }); },
    run(a, c) {
      const k = dashK(c), n = Math.round(c.len / 1.5); zone(a, c, 'crack', { hot, body: dirt, grow: k, k: fade(c.age, 0.05, 1.7, 0.9), heat: 1.1 * Math.exp(-c.age * 1.1) });
      spikes(a, Array.from({ length: n * 2 }, (_, i) => { const d = ((i >> 1) + 0.5) / n, s = i % 2 ? 1 : -1; return { ...go(c, c.yaw, d * c.len, s * (c.w / 2 - 0.35)), s: 0.75 + 0.5 * rnd(c.seed, i), at: (d * c.len) / 14, wide: 0.9 }; }), c.age, { kind: 'rock', hex: 0x5f5644, y: c.y, up: 0.12, hold: 0.9, down: 0.5 });
      if (c.age < c.life) { const p = go(c, c.yaw, k * c.len, 0); trail(a, c, 'dust', k, 34, 1.5); a.sparks(p.x, c.y + 0.6, p.z, { n: 3, speed: 9, spread: 0.7, hex: body, life: 0.5, area: 0.7, floor: c.y }); }
    },
  },
  // Răng khoan: hai răng xoắn cày hai rãnh song song, mùn đá bắn ngược
  D: {
    hold: 2.2,
    warn(a, c) { simmer(a, c, body, 14, 1); a.decal('crack', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: c.len, seed: c.seed, grow: c.f, k: 0.4 * c.f, hot: body, body: dirt, heat: 0.3 }); },
    run(a, c) {
      const k = clamp(c.age / 0.34), p = go(c, c.yaw, k * c.len, 0); rake(a, c, { hot: body, body: 0x211d16, grow: k, k: fade(c.age, 0.03, 1.3, 0.8), heat: 0.9 * Math.exp(-c.age * 2.4), n: 3 });
      if (k < 1) { for (let i = 0; i < 3; i++) { const q = go(c, c.yaw, k * c.len - i * 0.55, 0); a.solid('fang', { x: q.x, y: c.y + 0.25, z: q.z, s: [2.6 - i * 0.5, 1.9 - i * 0.3, 2.6 - i * 0.5], ry: a.t * 34 + i * 2, rx: 0.5, hex: 0xcfd8c4, glow: body, heat: 1.4 }); } a.sparks(p.x, c.y + 0.3, p.z, { n: 5, speed: 10, spread: 0.6, dir: { x: Math.sin(c.yaw), y: 0.9, z: Math.cos(c.yaw) }, hex: 0x7dffc8, life: 0.45, floor: c.y }); trail(a, c, 'dust', k, 40, 1.1); }
      a.wall('earth', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, len: Math.max(0.5, k * c.len), h: 1.5, lean: 0.4, k: fade(c.age, 0.05, 0.3, 0.35), seed: c.seed, hot: body, heat: 0.3, body: 0x6d624c });
    },
  },
  // Bầy giả: ụ mộ nhô dần lên, rung, rồi bật tung thả oan hồn
  B: {
    hold: 2,
    warn(a, c) {
      const up = span(c.f, 0.05, 0.8), j = c.f > 0.55 ? Math.sin(a.t * 46) * 0.05 * c.f : 0; zone(a, c, 'crack', { hot: body, body: dirt, grow: c.f, k: 0.7 * up, heat: 0.7 * c.f });
      for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU + c.seed, r = i ? 0.75 : 0; a.solid('rock', { x: c.x + Math.cos(an) * r + j, y: c.y - 0.75 + 0.85 * up + (i ? 0 : 0.35), z: c.z + Math.sin(an) * r, s: i ? 0.75 : 1.15, ry: an * 3, hex: 0x5a5242, glow: body, heat: c.f * 0.9 }); }
      a.solid('slab', { x: c.x + j, y: c.y - 0.6 + 1.1 * up, z: c.z, s: 0.95 * up + 0.01, rz: 0.14, ry: c.seed, hex: STONE, glow: body, heat: c.f });
    },
    fire(a, c) { grave(a, c, 6); debris(a, at3(c, c.y + 0.5), { n: 5, kind: 'slab', hex: STONE, speed: 4, up: 9, size: 0.5, life: 1.6 }); },
    run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 1, 0.9), heat: 1.3 * Math.exp(-c.age * 1.8) }); a.wall('soul', { x: c.x, y: c.y, z: c.z, yaw: 0, r: c.r * (0.6 + 0.35 * ease(c.age / 0.3)), arc: TAU, h: 2.6, lean: 0.4, k: fade(c.age, 0.06, 0.22, 0.45), seed: c.seed, hot, body }); },
  },
  // Bia gọi hồn: bóng bia hiện trên đất, bia đá nặng rơi cắm xuống rồi vỡ
  E: {
    hold: 2.4,
    warn(a, c) {
      const y = c.y + fall(c, 8.5, 0.4); zone(a, c, 'shade', { hot: body, body: 0x06120d, grow: c.f, heat: 0.7 }); if (c.f > 0.35) a.solid('slab', { x: c.x, y, z: c.z, s: 2.7 * span(c.f, 0.35, 0.6), ry: c.yaw + c.seed, rx: 0.05, hex: STONE, glow: body, heat: 0.8 });
      if (c.f > 0.3) a.sprite('glow', c.x, y + 1.6, c.z, { size: 2.6, k: 0.35 * c.f, hot, body }); simmer(a, c, body, 10);
    },
    fire(a, c) { const p = at3(c, c.y); ripple(a, p, c.r * 1.5, body, dirt, { heat: 0.4, n: 1 }); a.smoke('dust', c.x, c.y + 0.2, c.z, 10, 4.2, 1.5, 1.2); debris(a, p, { n: 7, hex: 0x5c5546, speed: 5, up: 5, size: 0.34, area: 1 }); for (let i = 0; i < 4; i++) spirit(a, p, c.seed + i * 3, { out: 1.8, up: 2.8, wait: 0.2 + i * 0.12 }); a.play(0.02, () => { debris(a, at3(c, c.y + 1.2), { n: 10, kind: 'slab', hex: STONE, speed: 3.5, up: 3, size: 0.55 }); a.smoke('dust', c.x, c.y + 1, c.z, 6, 2, 1.2, 0.9); }, 0.95); },
    run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 1.4, 0.9), heat: 1.1 * Math.exp(-c.age * 1.4) }); if (c.age < 0.96) a.solid('slab', { x: c.x, y: c.y - 0.35, z: c.z, s: 2.7, ry: c.yaw + c.seed, rz: 0.1, rx: 0.05 + (c.age > 0.8 ? Math.sin(a.t * 60) * 0.02 : 0), hex: STONE, glow: body, heat: 1.6 * Math.exp(-c.age * 2) + 0.4 }); },
  },
  // Cuộn cáp: đuôi xích quăng lư hương, kéo hồn xanh thành cung
  C: {
    hold: 1.5,
    warn(a, c) { simmer(a, c, body, 16); },
    run(a, c) {
      const g = swing(c.i % 2 ? 1 : 1), k = clamp(c.age / 0.3), an = c.yaw - (g.from + (g.to - g.from) * ease(k)), R = c.r - 0.7;
      for (let i = 0; i < 3; i++) a.slash(i ? 'gust' : 'blade', { x: c.x, y: c.y + 0.9 + i * 0.35, z: c.z, r: c.r - i * 0.5, w: 2.2 + i * 0.5, from: g.from, to: g.to, yaw: c.yaw, roll: (i - 1) * 0.08, head: ease(k) * 1.02, tail: 0.9, k: fade(c.age, 0.02, 0.24, 0.35) * (i ? 0.6 : 0.95), seed: c.seed + i, hot, body: i ? 0x2b6a55 : body });
      if (k < 1) for (let n = a.often(30); n > 0; n--) spirit(a, at3(go(c, an, R), c.y + 0.7), Math.random() * 999, { out: 0.8, up: 1.4, size: 0.5, life: 0.8 });
      zone(a, c, 'shock', { hot: body, body: dirt, grow: ease(c.age / 0.35), k: 1 - span(c.age, 0.25, 0.7), heat: 0.7, n: 0.9 });
    },
  },
  // Vạn hồn quy lư: đoàn oan hồn chạy vòng khép dần, khe trống có hai đèn trắng
  F: {
    hold: 0.4,
    warn(a, c) { const n = 10; along(c, 5, n, (x, z, y, i) => a.sprite('soul', x, c.y + 0.7 + 0.2 * Math.sin(a.t * 3 + i), z, { size: 0.6 * c.f + 0.05, k: 0.7 * c.f, seed: i, dir: { x: -Math.cos(y), y: 0.3, z: Math.sin(y) }, stretch: 0.3, hot, body })); a.decal('rune', { x: c.x, y: c.y, z: c.z, r: 3, seed: c.seed, grow: c.f, k: 0.8, hot: body, body: 0x04140e }); },
    run(a, c) {
      wave(a, c, { wall: 'soul', floor: 'acid', hot, body, h: 2.1, heat: 0.7, floorHex: 0x0c4a38, lean: 0 }); const { R, list } = arcs(c), k = fade(c.age, 0.1, c.life - 0.3, 0.3);
      along(c, 1.5, 26, (x, z, y, i) => a.sprite('soul', x + Math.sin(a.t * 4 + i * 2.1) * 0.25, c.y + 0.95 + 0.45 * Math.sin(a.t * 3.4 + i * 1.7), z, { size: 0.85, k: 0.95 * k, seed: i, dir: { x: -Math.cos(y), y: 0.22, z: Math.sin(y) }, stretch: 0.55, hot, body }), (a.t * 2.4) / Math.max(1, R));
      for (const q of list) for (const s of [-1, 1]) { const y = q.yaw + (s * q.arc) / 2, p = { x: c.x - Math.sin(y) * R, z: c.z - Math.cos(y) * R }; a.sprite('flare', p.x, c.y + 1.3, p.z, { size: 0.75, k: 0.9 * k, hot: 0xffffff, body: 0xdfe8ff }); }
      a.decal('rune', { x: c.x, y: c.y, z: c.z, r: 3, seed: c.seed, k: 0.8 * k, hot: body, body: 0x04140e });
    },
  },
  X: { hold: 0.9, run(a, c) { crescent(a, 'blade', at3(go(c, c.yaw, 0.6), c.y + 1.2), c.yaw, c.r - 0.8, { hot, body, roll: 0.25, k: fade(c.age, 0.02, 0.14, 0.3) }); rake(a, c, { hot: body, body: 0x211d16, grow: clamp(c.age / 0.12), k: fade(c.age, 0.02, 0.5, 0.4), heat: 0.8, n: 5 }); } },
  Y: { hold: 1.4, warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x06120d, grow: c.f }); if (c.f > 0.5) a.solid('slab', { x: c.x, y: c.y + fall(c, 7), z: c.z, s: 1.5, rz: a.t * 5, hex: STONE, glow: body, heat: 1 }); }, fire(a, c) { boom(a, at3(c, c.y), c.r, tone, { bits: 8 }); }, run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 0.8, 0.6), heat: Math.exp(-c.age * 2) }); } },
};
