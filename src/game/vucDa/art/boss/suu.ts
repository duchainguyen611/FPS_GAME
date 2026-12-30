import { along, at3, clamp, dashK, debris, ease, fade, fall, gather, go, ripple, rnd, span, spikes, TAU, trail, wave, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Sửu · Ngưu Thần Cõng Núi: núi lở. Đá tảng, cột đá trồi, tường thành đổ, lò than trong ngực. Bụi dày, ít sáng. */
export const tone: Tone = { hot: 0xffc070, body: 0xe0581a, dirt: 0x8d8472, puff: 'dust', bit: 'rock', bitHex: 0x8a8272 };
const { hot, body, dirt } = tone, ROCK = 0x756a58, DARK = 0x4c453a, BRICK = 0x9a7f66;

/** Đá núi giáng xuống: tảng to vỡ, bụi cuộn sát đất, sàn lún. */
const crash = (a: Brush, p: V3, R: number, n = 12) => { ripple(a, p, R * 1.6, dirt, dirt, { heat: 0.25, n: 1.3, secs: 0.6 }); debris(a, p, { n, hex: ROCK, speed: 2.5 + R * 1.4, up: 7, size: 0.62, area: R * 0.5, life: 2.1 }); for (let i = 0; i < 6; i++) { const an = (i / 6) * TAU; a.smoke('dust', p.x + Math.cos(an) * R * 0.5, p.y + 0.35, p.z + Math.sin(an) * R * 0.5, 2, 1.2, 1.9, 1.4, { x: Math.cos(an) * R * 1.1, y: 0.4, z: Math.sin(an) * R * 1.1 }); } };
/** Tảng thiên thạch ghép từ ba khối đá, kẽ còn đỏ. */
const meteor = (a: Brush, p: V3, s: number, turn: number, heat: number) => { for (let i = 0; i < 4; i++) { const u = i * 2.1; a.solid('rock', { x: p.x + (i ? Math.cos(u) * 0.55 * s : 0), y: p.y + (i ? Math.sin(u * 1.7) * 0.4 * s : 0), z: p.z + (i ? Math.sin(u) * 0.55 * s : 0), s: i ? s * 0.72 : s, rx: turn + u, ry: turn * 0.7 + u, hex: i % 2 ? DARK : ROCK, glow: body, heat }); } };

/** Hai mảng tường của tháp: dựng dọc mép trong rồi đổ sập ra ngoài đúng vùng đánh. */
const rampart = (a: Brush, c: Cue, up: number, tilt: number, k = 1) => {
  const out = c.i % 2 ? 1 : -1, nx = 5, step = c.len / nx, H = c.w / 2;
  for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const h = j * H - 0.02, p = go(c, c.yaw, (i + 0.5) * step, -out * (c.w / 2) + out * Math.sin(tilt) * h); a.solid('brick', { x: p.x, y: c.y + 0.05 + Math.cos(tilt) * h - (1 - up) * c.w, z: p.z, s: [step * 0.98, H * 1.01 * k, 1.9], ry: c.yaw + Math.PI / 2, rx: out * tilt, hex: j ? 0xa88c70 : BRICK }); }
};
export const kit: Kit = {
  // Cày núi: cặp sừng lật đất thành hai luống, đá tảng dựng hai bên
  A: {
    hold: 2.8,
    warn(a, c) { zone(a, c, 'mud', { hot: body, body: 0x6b604c, grow: c.f, k: 0.45 * c.f, heat: 0 }); if (c.f > 0.4) for (let n = a.often(9); n > 0; n--) { const p = go(c.who, c.who.yaw, 3.1, (Math.random() - 0.5) * 1.2); a.smoke('steam', p.x, c.y + 1.4, p.z, 2, 0.8, 0.7, 0.7, { x: -Math.sin(c.who.yaw) * 2.4, y: -0.8, z: -Math.cos(c.who.yaw) * 2.4 }); } },
    run(a, c) {
      const k = dashK(c), n = Math.round(c.len / 1.7), out = c.i % 2 ? 1 : -1; zone(a, c, 'mud', { hot: body, body: 0x7a6c54, grow: k, k: fade(c.age, 0.05, 1.9, 0.9), heat: 0.4 * Math.exp(-c.age) });
      spikes(a, Array.from({ length: n }, (_, i) => { const d = (i + 0.5) / n; return { ...go(c, c.yaw, d * c.len, out * (c.w / 2 - 0.3)), s: 1.1 + 0.8 * rnd(c.seed, i), at: (d * c.len) / 14, yaw: c.yaw + rnd(c.seed, i + 9), lean: -0.25 }; }), c.age, { kind: 'rock', hex: ROCK, y: c.y, up: 0.14, hold: 1.2, down: 0.6 });
      if (c.age < c.life) { const p = go(c, c.yaw, k * c.len, 0); trail(a, c, 'dust', k, 40, 2, 1.3); if (a.often(16)) debris(a, at3(p, c.y + 0.3), { n: 2, hex: ROCK, speed: 4, up: 6, size: 0.45, yaw: c.yaw + out * -1.4, spread: 1.2, life: 1.4 }); }
    },
  },
  // Múc đất: cả mảng đất hất lên hình quạt, tảng lớn bay xa nhất đúng mép vùng
  D: {
    hold: 2,
    warn(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, grow: c.f, k: 0.55 * c.f, heat: 0.15 }); if (c.f > 0.5 && a.often(12)) a.smoke('dust', c.x, c.y + 0.2, c.z, 1, 1.4, 0.9, 0.7); },
    fire(a, c) { const p = at3(c, c.y); debris(a, p, { n: 14, hex: ROCK, speed: c.r * 1.25, up: 6, size: 0.85, yaw: c.yaw, spread: c.arc, area: 0.8, life: 2 }); debris(a, p, { n: 8, hex: DARK, speed: c.r * 0.9, up: 8, size: 0.4, yaw: c.yaw, spread: c.arc }); for (let i = 0; i < 6; i++) { const y = c.yaw + (i / 5 - 0.5) * c.arc * 0.85; a.smoke('dust', c.x, c.y + 0.5, c.z, 2, 0.8, 1.7, 1.2, { x: -Math.sin(y) * c.r * 1.1, y: 1.8, z: -Math.cos(y) * c.r * 1.1 }); } },
    run(a, c) { const k = ease(c.age / 0.3); zone(a, c, 'mud', { hot: body, body: 0x7a6c54, k: fade(c.age, 0.03, 1.1, 0.8), heat: 0 }); a.wall('earth', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: 1 + (c.r - 1.2) * k, arc: c.arc, h: 2.7, lean: 0.9, k: fade(c.age, 0.04, 0.2, 0.35), seed: c.seed, hot: body, heat: 0.1, body: 0x8d7c62 }); },
  },
  // Địa chấn: cột đá trồi rồi lún theo vành sóng, như lưng núi chạy dưới đất
  B: {
    hold: 0.4,
    warn(a, c) { a.decal('crack', { x: c.x, y: c.y, z: c.z, r: 4, seed: c.seed, grow: c.f, k: 0.7 * c.f, hot: body, body: dirt, heat: 0.4 * c.f }); if (c.f > 0.6 && a.often(14)) a.smoke('dust', c.x + (Math.random() - 0.5) * 4, c.y + 0.2, c.z + (Math.random() - 0.5) * 4, 1, 1, 1, 0.7); },
    fire(a, c) { crash(a, at3(c, c.y), 3.2, 9); },
    run(a, c) {
      wave(a, c, { wall: 'earth', floor: 'crack', hot: body, body: 0x86765e, h: 1.35, heat: 0.7, floorHex: dirt, lean: 0.35 }); const up = fade(c.age, 0.15, c.life - 0.4, 0.3);
      along(c, 1.9, 34, (x, z, y, i) => { const h = 0.62 + 0.4 * Math.sin(a.t * 9 + i * 2.3); a.solid('rock', { x, y: c.y - 0.35 + h * 0.45, z, s: (0.95 + 0.35 * rnd(i, 3)) * up, ry: i * 2.4, rx: y + i, hex: i % 3 ? ROCK : DARK }); if (Math.random() < a.dt * 1.6) a.smoke('dust', x, c.y + 0.2, z, 1, 1, 1.4, 0.9); });
    },
  },
  // Đe thiên thạch: tảng đá cháy đỏ kẽ rơi từ trời, đập lún sàn, nằm lại rồi vỡ
  E: {
    hold: 3,
    warn(a, c) { const lead = 0.62; zone(a, c, 'shade', { hot: body, body: 0x120a06, grow: c.f, heat: 0.8 }); if (c.age > -lead) { const y = c.y + 1 + 15 * (1 - clamp(1 + c.age / lead)), p = { x: c.x + (y - c.y) * 0.22, y, z: c.z }; meteor(a, p, 1.35, a.t * 3, 1.6); a.smoke('coal', p.x, p.y + 1.2, p.z, 2, 0.8, 1.3, 0.6, { x: 0.5, y: 3, z: 0 }); a.sprite('glow', p.x, p.y, p.z, { size: 3.4, k: 0.5, hot, body }); } },
    fire(a, c) { crash(a, at3(c, c.y), c.r, 14); a.smoke('coal', c.x, c.y + 0.6, c.z, 8, 3, 1.8, 1.4); a.sparks(c.x, c.y + 0.4, c.z, { n: 34, speed: 11, spread: 0.7, hex: body, life: 0.9, floor: c.y, area: 1 }); a.play(0.02, () => debris(a, at3(c, c.y + 0.6), { n: 12, hex: DARK, speed: 4, up: 4, size: 0.6, glow: body, heat: 0.5 }), 1.5); },
    run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 1.9, 1), heat: 1.4 * Math.exp(-c.age * 0.9), pad: 0.4 }); if (c.age < 1.52) meteor(a, { x: c.x, y: c.y + 0.35, z: c.z }, 1.35, 1.1 + (c.age > 1.3 ? Math.sin(a.t * 70) * 0.03 : 0), 1.5 * Math.exp(-c.age * 0.9)); },
  },
  // Lò mặt trời: ngực hút than hồng, rồi vành hơi nóng cuốn bụi tràn hết sân
  C: {
    hold: 1.8,
    warn(a, c) { const p = at3(go(c.who, c.who.yaw, 1.4), c.who.y + 3.4); gather(a, p, 5 - 2 * c.f, body, 26 * c.f + 6); a.sprite('sun', p.x, p.y, p.z, { size: 0.5 + 1.1 * c.f, k: 0.75 * c.f, seed: 1, hot, body }); a.decal('crack', { x: c.who.x, y: c.y, z: c.who.z, r: 5 * c.f + 0.5, seed: c.seed, k: 0.8, hot, body: dirt, heat: 1.2 * c.f }); if (a.often(10)) a.smoke('coal', p.x, p.y, p.z, 1, 1.4, 0.9, 0.7); },
    fire(a, c) { crash(a, at3(c.who, c.y), 4, 12); for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU; a.smoke('coal', c.who.x + Math.cos(an) * 2, c.y + 0.7, c.who.z + Math.sin(an) * 2, 2, 0.8, 2.1, 1.5, { x: Math.cos(an) * 13, y: 0.6, z: Math.sin(an) * 13 }); } },
    run(a, c) { const R = 2 + c.age * 24, k = 1 - span(c.age, 0.6, 1.5); if (R < 46) { a.wall('earth', { x: c.who.x, y: c.y, z: c.who.z, yaw: 0, r: R, arc: TAU, h: 3.4, lean: 1.1, k: k * 0.9, seed: 3, hot, heat: 1.6, body: 0xa06a3c }); a.decal('shock', { x: c.who.x, y: c.y, z: c.who.z, r: R * 1.1, seed: 2, grow: 0.95, k, hot: body, body: dirt, heat: 1, n: 1 }); } a.decal('crack', { x: c.who.x, y: c.y, z: c.who.z, r: 6, seed: c.seed, k: 1 - span(c.age, 0.8, 1.8), hot, body: dirt, heat: 1.6 * Math.exp(-c.age * 1.5) }); },
  },
  // Thành đổ: hai bức tường gạch cổ mọc dọc mép trong, nghiêng rồi sập ra
  F: {
    hold: 1.8,
    warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x120d08, grow: c.f, heat: 0 }); const u = clamp(1 + c.age / 0.75); rampart(a, c, span(c.f, 0.1, 0.55), (Math.PI / 2) * u ** 2.6 + (c.f > 0.55 ? Math.sin(a.t * 30) * 0.012 : 0)); if (a.often(12)) { const p = go(c, c.yaw, Math.random() * c.len, -(c.i % 2 ? 1 : -1) * c.w * 0.5); a.smoke('dust', p.x, c.y + 0.2, p.z, 1, 0.8, 1, 0.8); } },
    fire(a, c) { for (let i = 0; i < 5; i++) { const p = at3(go(c, c.yaw, ((i + 0.5) / 5) * c.len), c.y); debris(a, p, { n: 4, kind: 'brick', hex: BRICK, speed: 4.5, up: 5.5, size: 0.55, area: 1.6, life: 2 }); a.smoke('dust', p.x, p.y + 0.3, p.z, 5, 3.6, 2, 1.5); ripple(a, p, 3.4, dirt, dirt, { heat: 0.15, n: 1 }); } },
    run(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 1.1, 0.8), heat: 0.1 }); if (c.age < 0.7) rampart(a, c, 1, Math.PI / 2, 1 - span(c.age, 0.35, 0.7)); },
  },
  X: { hold: 1, fire(a, c) { debris(a, at3(go(c, c.yaw, 1.5), c.y), { n: 8, hex: ROCK, speed: 5, up: 4, size: 0.4, yaw: c.yaw, spread: 1.6 }); }, run(a, c) { zone(a, c, 'mud', { hot: body, body: 0x7a6c54, k: fade(c.age, 0.02, 0.5, 0.5), heat: 0 }); a.slash('gust', { x: c.x, y: c.y + 1.2, z: c.z, r: c.r, w: 2, from: -0.85, to: 0.85, yaw: c.yaw, roll: 0.15, head: ease(c.age / 0.16), tail: 1, k: fade(c.age, 0.02, 0.15, 0.3), hot: dirt, body: dirt }); } },
  Y: { hold: 1.4, warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x120a06, grow: c.f }); if (c.age > -0.6) a.solid('rock', { x: c.x, y: c.y + fall(c, 8, 0.6), z: c.z, s: 1.1, rx: a.t * 4, hex: ROCK }); }, fire(a, c) { crash(a, at3(c, c.y), c.r, 9); }, run(a, c) { zone(a, c, 'crack', { hot: body, body: dirt, k: fade(c.age, 0.02, 0.8, 0.6), heat: 0.2 }); } },
};
