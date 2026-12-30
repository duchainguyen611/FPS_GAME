import { at3, clamp, debris, ease, fade, fall, gather, go, ripple, rnd, span, spikes, TAU, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Mùi · Băng Sơn Hộ Pháp: băng thật. Tinh thể xanh trong chọc lên từ khe nứt, thạch nhũ băng rơi vỡ, tháp băng sụp, bão tuyết trắng trời. */
export const tone: Tone = { hot: 0xe6f8ff, body: 0x3f9fe0, dirt: 0xb4d4e8, puff: 'snow', bit: 'crystal', bitHex: 0x86c8ee };
const { hot, body } = tone, ICE = 0x7fc4ee, DEEP = 0x4a94cc, FLOOR = 0x7fb6d8;

/** Khối băng vỡ vụn: mảnh trong văng xa, tuyết bột nở ra, hơi lạnh bò sát sàn. */
const crackle = (a: Brush, p: V3, R: number, n = 12) => {
  debris(a, p, { n, kind: 'crystal', hex: ICE, glow: body, heat: 0.7, speed: 3 + R * 1.2, up: 7, size: 0.6, area: R * 0.5, life: 1.9 }); a.smoke('snow', p.x, p.y + 0.5, p.z, 9, 2 + R * 0.7, 1.7, 1.3); ripple(a, p, R * 1.4, hot, 0xd8ecf8, { heat: 0.35, n: 1.2 });
  a.sparks(p.x, p.y + 0.4, p.z, { n: 30, speed: 8, spread: 0.85, hex: 0xbfe8ff, grav: 5, life: 1.1, size: 0.026, area: R * 0.5, floor: p.y, trail: 0.02 });
};
/** Hàng tinh thể mọc dọc dải: `from` là chỗ mọc đầu tiên (m), chạy ra `v` m/s. */
const ridge = (c: Cue, gap: number, from: number, v: number, size: (u: number, i: number) => number, side = 0) => { const n = Math.floor(c.len / gap); return Array.from({ length: n }, (_, i) => { const d = (i + 0.5) * gap, b = side ? (i % 2 ? side : -side) : (rnd(c.seed, i) - 0.5) * c.w * 0.45; return { ...go(c, c.yaw, d, b), s: size(d / c.len, i), at: Math.abs(d - from) / v, yaw: rnd(c.seed, i + 50) * TAU, lean: (rnd(c.seed, i + 90) - 0.5) * 0.5 }; }); };
/** Tháp băng cổ rơi nghiêng. */
const tower = (a: Brush, x: number, y: number, z: number, s: number, tilt: number, yaw: number) => a.solid('tower', { x, y, z, s, rx: tilt, ry: yaw, hex: 0xa6d8f4, glow: body, heat: 0.6 });

export const kit: Kit = {
  // Hai rãnh băng nứt chéo: khe trắng chạy từ tâm ra, gai băng mọc hai mép
  A: { hold: 2.5, warn(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: 0.4 * c.f, heat: 0.4 }); if (a.often(8)) { const p = go(c, c.yaw, Math.random() * c.len); a.smoke('snow', p.x, c.y + 0.1, p.z, 1, 0.5, 0.8, 0.9); } }, fire(a, c) { if (!(c.i % 2)) crackle(a, at3(go(c, c.yaw, c.len / 2), c.y), 2.2, 9); }, run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: fade(c.age, 0.04, 1.6, 0.8), heat: 0.9 * Math.exp(-c.age * 1.2) + 0.2 }); spikes(a, ridge(c, 0.95, c.len / 2, 60, (u, i) => 0.8 + 1.1 * (1 - Math.abs(u - 0.5) * 1.2) * (0.6 + 0.6 * rnd(c.seed, i + 7)), c.w * 0.36), c.age, { kind: 'crystal', hex: ICE, glow: body, heat: 0.8, y: c.y, up: 0.1, hold: 1.1, down: 0.6 }); } },
  // Sừng băng: tinh thể lớn dần từ chân boss ra xa, cao quá đầu người
  D: {
    hold: 2.6,
    warn(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, grow: c.f, k: 0.55 * c.f, heat: 0.4 }); for (let n = a.often(12 * c.f); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len * c.f, (Math.random() - 0.5) * c.w); a.smoke('snow', p.x, c.y + 0.1, p.z, 1, 0.6, 0.7, 0.8); } },
    run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: fade(c.age, 0.03, 1.7, 0.8), heat: 0.8 }); spikes(a, ridge(c, 0.62, 0, 26, (u) => 1.1 + 1.9 * u, 0), c.age, { kind: 'crystal', hex: ICE, glow: body, heat: 1, y: c.y, up: 0.12, hold: 1.2, down: 0.6 }); const k = clamp(c.age / 0.46); if (k < 1) { const p = go(c, c.yaw, k * c.len); a.smoke('snow', p.x, c.y + 0.8, p.z, 2, 2.4, 1.4, 0.8); a.sparks(p.x, c.y + 0.4, p.z, { n: 5, speed: 7, spread: 0.6, hex: 0xbfe8ff, life: 0.8, floor: c.y }); } },
  },
  // Mưa tinh thạch: mũi băng khổng lồ chúi đầu rơi, cắm rồi nổ thành bông gai
  B: {
    hold: 2.4,
    warn(a, c) { zone(a, c, 'shade', { hot, body: 0x0a2238, grow: c.f, heat: 0.4 }); const up = span(c.f, 0.1, 0.5), y = c.y + 3.2 + fall(c, 9, 0.42); a.solid('crystal', { x: c.x, y, z: c.z, s: [3.4 * up + 0.01, -3.6 * up - 0.01, 3.4 * up + 0.01], ry: c.seed, hex: ICE, glow: body, heat: 1 }); if (a.often(14)) a.smoke('snow', c.x, y, c.z, 1, 0.8, 0.9, 0.7); },
    fire(a, c) { crackle(a, at3(c, c.y), c.r, 13); },
    run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, grow: clamp(c.age / 0.12), k: fade(c.age, 0.02, 1.5, 0.8), heat: 0.9 }); spikes(a, Array.from({ length: 11 }, (_, i) => { const an = (i / 11) * TAU + c.seed, r = i % 2 ? c.r * 0.78 : c.r * 0.4; return { ...go(c, an, r), s: i % 2 ? 1.1 : 1.9, at: r / 26, yaw: an, lean: -0.5 }; }), c.age, { kind: 'crystal', hex: ICE, glow: body, heat: 1, y: c.y, hold: 0.9, down: 0.6 }); },
  },
  // Rìu bổ thác: nhát rìu dựng đứng, thác băng đông cứng thành bức vách dọc đường chém
  E: {
    hold: 2.6,
    warn(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, grow: c.f, k: 0.5 * c.f, heat: 0.4 }); gather(a, { x: c.who.x, y: c.who.y + 6.4, z: c.who.z }, 3, 0xbfe8ff, 26 * c.f); },
    fire(a, c) { crackle(a, at3(go(c, c.yaw, 2.4), c.y), 2, 8); },
    run(a, c) {
      const y = c.y + 0.4; a.slash('gust', { x: c.x - Math.sin(c.yaw) * 0.5, y: y + 1.4, z: c.z - Math.cos(c.yaw) * 0.5, r: 5.6, w: 2.6, from: -1.5, to: 0.35, yaw: c.yaw, roll: -Math.PI / 2, head: ease(c.age / 0.12) * 1.1, tail: 1, k: fade(c.age, 0.01, 0.12, 0.3), hot, body: 0xa8d8f4 });
      zone(a, c, 'frost', { hot, body: FLOOR, grow: clamp(c.age / 0.3), k: fade(c.age, 0.03, 1.7, 0.8), heat: 0.9 }); spikes(a, ridge(c, 0.55, 0, 44, (_u, i) => 1.9 + 0.8 * Math.sin(i * 1.3), 0.32), c.age, { kind: 'blade', hex: DEEP, glow: hot, heat: 0.7, y: c.y, up: 0.1, hold: 1.1, down: 0.6 });
      const k = clamp(c.age / 0.36); for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, s * (0.4 + 1 * k)); a.wall('snow', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: k * c.len + 0.3, h: 2.2, lean: s * 0.8, k: fade(c.age, 0.04, 0.3, 0.6) * 0.85, seed: s, hot, body: 0xbcdcf0 }); }
    },
  },
  // Hơi thở băng sơn: bức tường tuyết quét qua cả sân, sàn đóng băng theo
  C: {
    hold: 2.2,
    warn(a, c) { const p = { x: c.who.x, y: c.who.y + 3.6, z: c.who.z }; gather(a, p, 7, 0xe6f8ff, 34 * c.f + 6); a.decal('frost', { x: c.who.x, y: c.y, z: c.who.z, r: 1 + 6 * c.f, seed: 2, k: 0.8 * c.f, hot, body: FLOOR, heat: 0.6 }); if (a.often(22 * c.f)) a.smoke('snow', p.x + (Math.random() - 0.5) * 6, c.y + 0.6, p.z + (Math.random() - 0.5) * 6, 1, 1.4, 1.4, 1); },
    fire(a, c) { crackle(a, at3(c.who, c.y), 4, 16); for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU; a.smoke('snow', c.who.x + Math.cos(an) * 2, c.y + 0.7, c.who.z + Math.sin(an) * 2, 1, 1, 1.7, 1.2, { x: Math.cos(an) * 12, y: 0.8, z: Math.sin(an) * 12 }); } },
    run(a, c) { const R = 2 + c.age * 22, k = 1 - span(c.age, 0.7, 1.8); for (let i = 0; i < 2; i++) { const r = R - i * 3; if (r > 1 && r < 48) a.wall('snow', { x: c.who.x, y: c.y, z: c.who.z, yaw: i * 2, r, arc: TAU, h: 2.9 - i * 0.7, lean: 1.1, k: k * 0.7, seed: i + 1, hot, body: 0xbcdcf0 }); } a.decal('frost', { x: c.who.x, y: c.y, z: c.who.z, r: Math.min(26, R), seed: 2, k: 0.75 * (1 - span(c.age, 1, 2.2)), hot, body: FLOOR, heat: 0.7 }); spikes(a, Array.from({ length: 16 }, (_, i) => { const an = (i / 16) * TAU; return { x: c.who.x - Math.sin(an) * 4, z: c.who.z - Math.cos(an) * 4, s: 1.7 + rnd(1, i), at: 0.05 + rnd(2, i) * 0.1, yaw: an, lean: -0.6 }; }), c.age, { kind: 'crystal', hex: ICE, glow: body, y: c.y, hold: 1, down: 0.7 }); },
  },
  // Băng thành sụp đổ: ba tháp băng có răng cưa nghiêng rồi đổ ập, vỡ thành núi mảnh
  F: {
    hold: 2.6,
    warn(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, grow: c.f, k: 0.75 * c.f, heat: 0.5 }); const u = span(c.f, 0.05, 0.45); tower(a, c.x, c.y + 0.4 + fall(c, 11, 0.6), c.z, 4.2 * u + 0.01, 0.1 + 0.25 * clamp(1 + c.age / 0.6), c.seed); zone(a, c, 'shade', { hot, body: 0x0a2238, grow: c.f, k: 0.7, heat: 0 }); if (a.often(10)) a.smoke('snow', c.x, c.y + 11, c.z, 1, 1.4, 1.4, 0.9, { x: 0, y: -3, z: 0 }); },
    fire(a, c) { crackle(a, at3(c, c.y), c.r, 14); a.play(0.02, () => { crackle(a, at3(c, c.y + 1.4), c.r * 0.9, 14); }, 0.4); },
    run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: fade(c.age, 0.02, 1.7, 0.8), heat: 0.9 }); if (c.age < 0.42) tower(a, c.x, c.y - 0.5, c.z, 4.2, 0.35 + c.age * 0.5, c.seed); else spikes(a, Array.from({ length: 9 }, (_, i) => { const an = i * 2.4 + c.seed, r = c.r * 0.75 * rnd(c.seed, i); return { ...go(c, an, r), s: 1.2 + 1.4 * rnd(c.seed, i + 5), at: 0, yaw: an, lean: -0.55 }; }), c.age - 0.4, { kind: 'crystal', hex: ICE, glow: body, heat: 0.6, y: c.y, up: 0.08, hold: 0.9, down: 0.7 }); },
  },
  X: { hold: 1.4, fire(a, c) { crackle(a, at3(go(c, c.yaw, c.r * 0.6), c.y), 1.6, 6); }, run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: fade(c.age, 0.02, 0.7, 0.6), heat: 0.7 }); a.slash('gust', { x: c.x, y: c.y + 1.2, z: c.z, r: c.r, w: 1.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.14, 0.3), hot, body: 0xa8d8f4 }); } },
  Y: { hold: 1.6, warn(a, c) { zone(a, c, 'shade', { hot, body: 0x0a2238, grow: c.f }); if (c.f > 0.5) a.solid('crystal', { x: c.x, y: c.y + 1.6 + fall(c, 8), z: c.z, s: [1.8, -1.9, 1.8], hex: ICE, glow: body }); }, fire(a, c) { crackle(a, at3(c, c.y), c.r, 8); }, run(a, c) { zone(a, c, 'frost', { hot, body: FLOOR, k: fade(c.age, 0.02, 0.9, 0.6), heat: 0.8 }); } },
};
