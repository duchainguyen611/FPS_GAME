import { at3, clamp, dashK, debris, ease, fade, go, rake, ripple, rnd, scatter, spikes, trail, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Hợi · Thiết Trư Hỏa Giác: sắt và nham thạch. Sàn nứt lộ mạch dung nham, vây kiếm sắt nung đâm lên, hơi nước trắng phụt từ van, hoa cải mài sắt. */
export const tone: Tone = { hot: 0xff9a2c, body: 0xff3c06, dirt: 0x2e2622, puff: 'coal', bit: 'blade', bitHex: 0x4a4644 };
const { hot, body, dirt } = tone, IRON = 0x5a5754, SOOT = 0x2b2625, EMBER = 0xff6a14;

/** Hoa cải mài sắt: chùm tia dài, thẳng, rơi nặng. */
const grind = (a: Brush, p: V3, yaw: number, n: number) => a.sparks(p.x, p.y, p.z, { n, speed: 14, spread: 0.32, dir: { x: -Math.sin(yaw), y: 0.55, z: -Math.cos(yaw) }, hex: 0xffa030, life: 0.7, size: 0.03, floor: p.y - 0.2, trail: 0.09, grav: 14 });
/** Đập đất: dung nham trào quanh vết nứt, giọt nóng chảy bắn, khói than. */
const erupt = (a: Brush, p: V3, R: number, n = 8) => { ripple(a, p, R * 1.4, body, SOOT, { heat: 1, n: 1 }); debris(a, p, { n, hex: SOOT, glow: EMBER, heat: 1.1, speed: 3 + R, up: 8, size: 0.32, area: R * 0.5, life: 1.8 }); a.sparks(p.x, p.y + 0.2, p.z, { n: 26, speed: 7, spread: 0.45, hex: 0xff6a10, grav: 12, life: 1.1, size: 0.06, area: R * 0.5, floor: p.y, trail: 0.03 }); a.smoke('coal', p.x, p.y + 0.4, p.z, 7, 2.4, 1.6, 1.3); };
/** Kiếm sắt dựng dọc dải, mọc từ `from` ra với tốc độ v. */
const swords = (c: Cue, n: number, from: number, v: number, s: (i: number) => number, b = 0) => Array.from({ length: n }, (_, i) => { const d = ((i + 0.5) / n) * c.len; return { ...go(c, c.yaw, d, b * (i % 2 ? 1 : -1)), s: s(i), at: Math.abs(d - from) / v, yaw: c.yaw + Math.PI / 2 + (rnd(c.seed, i) - 0.5) * 0.5, lean: (rnd(c.seed, i + 20) - 0.5) * 0.35 }; });
const lava = (a: Brush, c: Cue, o: { grow?: number; k: number; heat: number }) => zone(a, c, 'crack', { hot, body: dirt, ...o });
/** Hơi nước áp suất cao: luồng trắng đục loe nhanh theo hình quạt, chân luồng rực đỏ. */
const steam = (a: Brush, c: Cue) => {
  const on = c.age < c.life + 0.15; if (on) for (let n = a.often(90); n > 0; n--) { const y = c.yaw + (Math.random() - 0.5) * c.arc * 0.86, v = c.r * (2 + Math.random() * 1.2); a.smoke('steam', c.x - Math.sin(y) * 0.7, c.y + 0.7 + Math.random() * 0.6, c.z - Math.cos(y) * 0.7, 1, 0.4, 1.7, 0.75, { x: -Math.sin(y) * v, y: 0.5, z: -Math.cos(y) * v }); }
  const k = ease(c.age / 0.22), f = fade(c.age, 0.03, c.life, 0.5); for (let i = 0; i < 2; i++) a.wall('snow', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: 0.8 + (c.r - 1) * k * (1 - i * 0.4), arc: c.arc, h: 2.6 - i * 0.7, lean: 0.9, k: 0.8 * f, seed: i + c.seed, hot: 0xffffff, body: 0xb9b2ac });
  for (let i = 0; i < 3; i++) a.bolt(at3(c, c.y + 1.2), at3(go(c, c.yaw + (i - 1) * c.arc * 0.28, c.r * 0.5), c.y + 0.7), { w: 0.5, beam: true, k: 0.55 * f, reach: k, seed: i, hot: 0xffe0b0, body, solid: 0.2 });
};

export const kit: Kit = {
  // Húc: thân sắt cày ray, hai bên hoa cải mài, mạch dung nham mở ra phía sau
  A: {
    hold: 3,
    warn(a, c) { const p = go(c.who, c.who.yaw, 1.4, Math.sin(a.t * 9) > 0 ? 0.9 : -0.9); if (a.often(20)) { grind(a, at3(p, c.y + 0.2), c.who.yaw + Math.PI, 5); a.smoke('coal', p.x, c.y + 0.3, p.z, 1, 1.2, 1, 0.8); } lava(a, c, { grow: 0.5 * c.f, k: 0.4 * c.f, heat: 0.4 }); },
    run(a, c) {
      const k = dashK(c); lava(a, c, { grow: k, k: fade(c.age, 0.04, 2, 1), heat: 1.4 * Math.exp(-Math.max(0, c.age - c.life) * 1.1) }); a.decal('mud', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: c.len, seed: c.seed, grow: k, k: 0.7 * fade(c.age, 0.04, 1.8, 0.9), hot, body: 0x4a3e36, heat: 0 });
      if (c.age < c.life) { const p = go(c, c.yaw, k * c.len - 1.6); for (const s of [-1, 1]) grind(a, at3(go(p, c.yaw, 0, s * 1.7), c.y + 0.3), c.yaw + Math.PI + s * 0.7, 4); trail(a, c, 'coal', k, 42, 1.8, 1, 1); }
    },
  },
  // Nanh nghiền: hai hàng nanh sắt đâm chéo lên, lưỡi còn đỏ
  D: { hold: 2.1, warn(a, c) { lava(a, c, { grow: c.f, k: 0.6 * c.f, heat: 0.7 * c.f }); }, fire(a, c) { grind(a, at3(go(c, c.yaw, 0.6), c.y + 0.3), c.yaw, 20); a.smoke('coal', c.x, c.y + 0.4, c.z, 4, 2, 1.2, 0.9); }, run(a, c) { const k = clamp(c.age / 0.22); lava(a, c, { k: fade(c.age, 0.02, 1.2, 0.8), heat: 1.3 * Math.exp(-c.age * 1.4), grow: k }); rake(a, c, { hot, body: SOOT, grow: k, k: fade(c.age, 0.02, 1.2, 0.8), heat: 1.5 * Math.exp(-c.age * 2), n: 2 }); spikes(a, swords(c, 9, 0, 45, (i) => 1.1 + 0.05 * i, 0.35).map((s) => ({ ...s, yaw: c.yaw + Math.PI / 2, lean: 0, wide: 1.2 })), c.age, { kind: 'blade', hex: IRON, glow: EMBER, root: true, heat: 1.1, y: c.y, up: 0.09, hold: 0.8, down: 0.5 }); } },
  // Dậm ray: vây kiếm bật dựng nối nhau dọc ray như răng cưa chạy
  B: {
    hold: 2.3,
    warn(a, c) { lava(a, c, { k: 0.65 * c.f, heat: 0.9 * c.f }); for (let n = a.often(10 * c.f); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len); a.sparks(p.x, c.y + 0.1, p.z, { n: 3, speed: 4, spread: 0.4, hex: 0xff7a18, life: 0.7, floor: c.y, size: 0.035 }); } },
    fire(a, c) { for (let i = 0; i < 4; i++) { const p = at3(go(c, c.yaw, ((i + 0.5) / 4) * c.len), c.y); a.play(0.02, () => erupt(a, p, 1.4, 3), i * 0.06); } },
    run(a, c) { lava(a, c, { k: fade(c.age, 0.02, 1.4, 0.8), heat: 1.6 * Math.exp(-c.age * 1.3) }); spikes(a, swords(c, 16, c.len / 2, 90, (i) => 2 + 0.7 * ((i * 7) % 3) * 0.5), c.age, { kind: 'blade', hex: IRON, glow: EMBER, root: true, heat: 1.3, y: c.y, up: 0.1, hold: 0.9, down: 0.6 }); },
  },
  // Xả áp sườn: van phụt hơi trắng xoá sang hông
  E: { hold: 1.2, warn(a, c) { a.sprite('glow', c.x - Math.sin(c.yaw) * 1.6, c.who.y + 2.2, c.z - Math.cos(c.yaw) * 1.6, { size: 0.5 + 0.8 * c.f, k: 0.85 * c.f, hot, body }); if (a.often(10 + 30 * c.f)) { const p = go(c, c.yaw, 1.6); a.smoke('steam', p.x, c.who.y + 2, p.z, 1, 0.6, 0.6, 0.5, { x: -Math.sin(c.yaw) * 3 * c.f, y: 0.6, z: -Math.cos(c.yaw) * 3 * c.f }); } }, fire(a, c) { for (let i = 0; i < 6; i++) { const y = c.yaw + (i / 5 - 0.5) * c.arc * 0.85; a.smoke('steam', c.x, c.y + 1, c.z, 2, 0.8, 2, 0.8, { x: -Math.sin(y) * c.r * 2, y: 0.6, z: -Math.cos(y) * c.r * 2 }); } }, run: (a, c) => steam(a, c) },
  // Lò rèn cuồng nộ: hơi phụt trước rồi sau, sau đó húc như một mũi khoan nung đỏ
  C: {
    hold: 2.8,
    warn(a, c) { if (c.k.k === 'strip') { kit.A!.warn!(a, c); return; } kit.E!.warn!(a, c); }, fire(a, c) { if (c.k.k !== 'strip') kit.E!.fire!(a, c); },
    run(a, c) { if (c.k.k !== 'strip') { if (c.age < c.life + 1) steam(a, c); return; } kit.A!.run!(a, c); const k = dashK(c); spikes(a, swords(c, 14, 0, 14, () => 1.5, c.w * 0.42).map((s) => ({ ...s, at: s.at + 0.1 })), c.age, { kind: 'blade', hex: IRON, glow: EMBER, root: true, heat: 1.2, y: c.y, hold: 0.7, down: 0.5 }); void k; },
  },
  // Vạn kiếm nham thạch: ba hàng cự kiếm sắt đâm xuyên sàn, dung nham trào ở chân
  F: {
    hold: 2.6,
    warn(a, c) { lava(a, c, { grow: 1, k: 0.85 * c.f, heat: 1.3 * c.f }); spikes(a, swords(c, 4, 0, 1e3, () => 0.5 + 0.5 * c.f), c.f, { kind: 'blade', hex: IRON, glow: EMBER, root: true, heat: 0.9, y: c.y, hold: 9 }); for (let n = a.often(14 * c.f); n > 0; n--) { const p = scatter(c, 3, Math.random() * 99)[1]; a.sparks(p.x, c.y + 0.1, p.z, { n: 3, speed: 5, spread: 0.3, hex: 0xff6a10, life: 0.8, size: 0.05, floor: c.y }); } },
    fire(a, c) { for (let i = 0; i < 3; i++) erupt(a, at3(go(c, c.yaw, ((i + 0.5) / 3) * c.len), c.y), 1.7, 4); },
    run(a, c) { lava(a, c, { k: fade(c.age, 0.02, 1.7, 0.9), heat: 2 * Math.exp(-c.age * 1.1) }); spikes(a, [...swords(c, 4, 0, 60, (i) => 4.4 - (i % 2) * 0.8).map((s) => ({ ...s, wide: 0.75 })), ...swords(c, 7, 0, 60, () => 1.5, c.w * 0.36)], c.age, { kind: 'blade', hex: IRON, glow: EMBER, root: true, heat: 1.3, y: c.y, up: 0.1, hold: 1.2, down: 0.6 }); },
  },
  X: { hold: 1.2, fire(a, c) { grind(a, at3(go(c, c.yaw, 1), c.y + 0.6), c.yaw, 26); }, run(a, c) { rake(a, c, { hot, body: SOOT, grow: clamp(c.age / 0.12), k: fade(c.age, 0.02, 0.7, 0.4), heat: 1.6 * Math.exp(-c.age * 2), n: 2 }); a.slash('gust', { x: c.x, y: c.y + 1.1, z: c.z, r: c.r, w: 1.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.14, 0.3), hot, body: 0x6a5a50 }); } },
  Y: { hold: 1.6, warn(a, c) { lava(a, c, { grow: c.f, k: 0.7 * c.f, heat: c.f }); }, fire(a, c) { erupt(a, at3(c, c.y), c.r, 8); }, run(a, c) { lava(a, c, { k: fade(c.age, 0.02, 0.9, 0.7), heat: 1.6 * Math.exp(-c.age * 1.6) }); } },
};
