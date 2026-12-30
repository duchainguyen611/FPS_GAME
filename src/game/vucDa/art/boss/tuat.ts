import { along, at3, chain, dashK, ease, fade, go, rnd, scatter, span, TAU, wave, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Tuất · Tam Thủ Lôi Khuyển: sấm sét. Tia gãy khúc đổi hình liên tục, mạng điện bò sàn, rào điện, cổng địa phủ, xích dẫn điện. Không khói, không đất đá. */
export const tone: Tone = { hot: 0xeaf7ff, body: 0x2f86ff, dirt: 0x24344e, puff: 'tuat', bit: 'link', bitHex: 0x5a6a80 };
const { hot, body } = tone, VIOLET = 0x7a4cff, SCORCH = 0x10203c, IRON = 0x4a5566;

/** Một tia sét có nhánh, sống trong `k`. */
const arc = (a: Brush, p: V3, q: V3, w: number, k: number, seed: number, jag = 0.7) => { a.bolt(p, q, { w, jag, k, seed, hot, body }); if (w > 0.1) { const u = 0.35 + 0.3 * rnd(seed, Math.floor(a.t * 11)), m = { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u }, n = Math.floor(a.t * 11) * 7.7 + seed; a.bolt(m, { x: m.x + (rnd(n, 1) - 0.5) * 3, y: m.y - 0.6 - rnd(n, 2), z: m.z + (rnd(n, 3) - 0.5) * 3 }, { w: w * 0.5, jag: 0.5, k: k * 0.7, seed: seed + 5, hot, body: VIOLET }); } };
/** Sét đánh từ trời: tia lớn giật ba lần, chớp gọn dưới chân, hoa lửa điện. */
const strike = (a: Brush, p: V3, R: number, n = 3) => { for (let j = 0; j < n; j++) a.play(0.13, (q) => { const s = j * 31 + Math.floor(q / 0.04) * 3; arc(a, { x: p.x + (rnd(s) - 0.5) * 3, y: p.y + 16, z: p.z + (rnd(s, 1) - 0.5) * 3 }, { x: p.x, y: p.y + 0.1, z: p.z }, 0.42 - j * 0.08, 1 - q / 0.13, s, 1.5); a.sprite('flare', p.x, p.y + 0.4, p.z, { size: R * 0.8, k: 0.75 * (1 - q / 0.13), hot, body }); }, j * 0.1); a.sparks(p.x, p.y + 0.2, p.z, { n: 40, speed: 12, spread: 0.8, hex: 0x8ad0ff, life: 0.5, area: R * 0.4, floor: p.y, trail: 0.03 }); };
/** Tia nhỏ nhảy giữa hai điểm ngẫu nhiên trong vùng: `rate` tia mỗi giây. */
const crawl = (a: Brush, c: Cue, n: number, k: number, h = 0.5) => { const s = Math.floor(a.t * 14); const pts = scatter(c, n + 1, s * 0.37); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[i + 1]; if (Math.hypot(p.x - q.x, p.z - q.z) < 7) a.bolt(at3(p, c.y + 0.06 + h * rnd(s, i)), at3(q, c.y + 0.06), { w: 0.13, jag: 0.45, k, seed: s + i, hot, body }); } };
const field = (a: Brush, c: Cue, k: number, heat = 0.8, grow = 1) => zone(a, c, 'volt', { hot, body, k, heat, grow });
/** Vết cháy xém hình cành cây còn lại sau sét. */
const scorch = (a: Brush, c: Cue) => zone(a, c, 'crack', { hot: body, body: SCORCH, k: 0.85 * fade(c.age, 0.02, 1.1, 0.8), heat: 1.3 * Math.exp(-c.age * 3) });

export const kit: Kit = {
  // Lao sét: thân hoá vệt điện, hai rào tia chạy theo hai mép
  A: {
    hold: 1.9,
    warn(a, c) { field(a, c, 0.6 * c.f, 0.6, c.f); const p = { x: c.who.x, y: c.y + 0.1, z: c.who.z }; for (let i = 0; i < 3; i++) { const q = go(p, c.yaw + (i - 1) * 1.1 + Math.sin(Math.floor(a.t * 12) + i), 1.5 + rnd(Math.floor(a.t * 12), i)); a.bolt({ x: p.x, y: c.who.y + 2.2, z: p.z }, at3(q, c.y), { w: 0.14, jag: 0.6, k: c.f, seed: i, hot, body }); } },
    run(a, c) {
      const k = dashK(c), on = 1 - span(c.age, c.life + 0.15, c.life + 0.6); field(a, c, 0.95 * fade(c.age, 0.02, c.life + 0.2, 0.7), 1, k); scorch(a, c);
      for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2 - s * 0.1); a.wall('volt', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: k * c.len + 0.2, h: 1.7, k: 0.9 * on, seed: s, hot, body }); }
      if (c.age < c.life) { const head = at3(go(c, c.yaw, k * c.len), c.y + 1.6); for (let i = 0; i < 4; i++) { const q = go(c, c.yaw, Math.max(0, k * c.len - 4 - i * 1.6), (rnd(Math.floor(a.t * 16), i) - 0.5) * 3); arc(a, head, at3(q, c.y + 0.2 + i * 0.3), 0.24, 1, i * 3); } a.sparks(head.x, c.y + 0.3, head.z, { n: 4, speed: 9, spread: 0.8, hex: 0x8ad0ff, life: 0.4, floor: c.y }); }
    },
  },
  // Đuôi sấm: roi điện quét, năm tia toả theo quạt
  D: {
    hold: 1.4,
    warn(a, c) { field(a, c, 0.55 * c.f, 0.5); crawl(a, c, Math.round(3 * c.f), 0.8 * c.f); },
    fire(a, c) { a.sparks(c.x, c.y + 1, c.z, { n: 40, speed: 13, spread: 0.5, dir: { x: -Math.sin(c.yaw), y: 0.1, z: -Math.cos(c.yaw) }, hex: 0x8ad0ff, life: 0.45, floor: c.y, trail: 0.03 }); },
    run(a, c) { for (let i = 0; i < 2; i++) a.slash('volt', { x: c.x, y: c.y + 0.8 + i * 0.7, z: c.z, r: c.r - i * 0.3, w: 2.4, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: (i - 0.5) * 0.2, head: ease(c.age / 0.18) * 1.1, tail: 1.1, k: fade(c.age, 0.02, 0.25, 0.3), seed: i, hot, body }); const k = fade(c.age, 0.02, 0.2, 0.2); if (k > 0.02) for (let i = 0; i < 5; i++) arc(a, at3(c, c.y + 1.4), at3(go(c, c.yaw + (i / 4 - 0.5) * c.arc * 0.92, c.r * 0.95), c.y + 0.1), 0.2, k, i * 4 + c.id); field(a, c, fade(c.age, 0.02, 0.4, 0.5), 1); scorch(a, c); },
  },
  // Lưới điện chéo: hai dải rào tia căng ngang sân, sét đánh vào giao điểm
  B: {
    hold: 1.9,
    warn(a, c) { field(a, c, 0.5 * c.f, 0.5); const e = go(c, c.yaw, c.len); for (const p of [c, e]) { a.sprite('glow', p.x, c.y + 1.4, p.z, { size: 1.3 * c.f, k: 0.8 * c.f, hot, body }); a.solid('column', { x: p.x, y: c.y + 0.7 * span(c.f, 0, 0.3), z: p.z, s: [2.2, 1.6, 2.2], hex: IRON, glow: body, heat: 1.5 * c.f }); } a.bolt(at3(c, c.y + 1.4), at3(e, c.y + 1.4), { w: 0.07, jag: 0.25, k: 0.7 * c.f, seed: c.id, hot, body }); },
    fire(a, c) { strike(a, at3(go(c, c.yaw, c.len / 2 + (c.i % 2 ? 4 : -4)), c.y), 1.8, 2); if (!(c.i % 2)) strike(a, at3(go(c, c.yaw, c.len / 2), c.y), 2.6, 3); },
    run(a, c) { const on = fade(c.age, 0.02, c.life, 0.35), e = go(c, c.yaw, c.len); for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2 - s * 0.1); a.wall('volt', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: c.len, h: 2, k: 0.9 * on, seed: s, hot, body }); } for (let i = 0; i < 3; i++) arc(a, at3(c, c.y + 0.5 + i * 0.6), at3(e, c.y + 0.5 + i * 0.6), 0.3, on, i * 9 + c.id, 1.3); for (const p of [c, e]) if (on > 0) a.solid('column', { x: p.x, y: c.y + 0.7, z: p.z, s: [2.2, 1.6 * on + 0.01, 2.2], hex: IRON, glow: hot, heat: 2 }); field(a, c, fade(c.age, 0.02, 0.6, 0.6), 1); scorch(a, c); },
  },
  // Nanh song cực: sét bổ vào hai cực, rồi hồ quang nối liền hai cực
  E: {
    hold: 1.7,
    warn(a, c) { field(a, c, 0.6 * c.f, 0.6); if (c.k.k === 'circle') { a.decal('volt', { x: c.x, y: c.y, z: c.z, r: 0.8, seed: 3, k: c.f, hot, body: VIOLET, heat: 1.2 }); if (c.f > 0.35) arc(a, c.mouth, at3(c, c.y + 0.2), 0.1, 0.7 * c.f, c.id, 0.9); } else { const e = go(c, c.yaw, c.len); a.bolt(at3(c, c.y + 0.6), at3(e, c.y + 0.6), { w: 0.08, jag: 0.5, k: c.f, seed: 1, hot, body: VIOLET }); for (const p of [c, e]) a.sprite('glow', p.x, c.y + 0.6, p.z, { size: 1.2, k: 0.8 * c.f, hot, body: VIOLET }); } },
    fire(a, c) { if (c.k.k === 'circle') strike(a, at3(c, c.y), c.r, 4); else a.sparks(...mid(c), { n: 50, speed: 10, spread: 0.9, hex: 0xb89aff, life: 0.5, floor: c.y, area: 1.5 }); },
    run(a, c) { if (c.k.k === 'strip') { const on = fade(c.age, 0.02, c.life, 0.3), e = go(c, c.yaw, c.len); for (let i = 0; i < 4; i++) arc(a, at3(c, c.y + 0.3 + i * 0.45), at3(e, c.y + 0.3 + i * 0.45), 0.34, on, i * 11, 1.1); a.wall('volt', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, len: c.len, h: 2.4, k: on, seed: 2, hot, body: VIOLET }); field(a, c, fade(c.age, 0.02, 0.5, 0.5), 1); scorch(a, c); return; } const on = fade(c.age, 0.02, 0.45, 0.35); field(a, c, on, 1.1); a.wall('volt', { x: c.x, y: c.y, z: c.z, yaw: 0, r: c.r * 0.96, arc: TAU, h: 1.6, k: 0.85 * on, seed: 1, hot, body }); crawl(a, c, 4, on); scorch(a, c); },
  },
  // Tam lôi hống: ba tiếng tru, ba vành rào điện có tia bắc lên trời
  C: {
    hold: 0.4,
    warn(a, c) { const p = c.mouth, s = Math.floor(a.t * 13); for (let i = 0; i < 3; i++) arc(a, { x: p.x + (rnd(s, i) - 0.5) * 5, y: p.y + 7, z: p.z + (rnd(s, i + 3) - 0.5) * 5 }, p, 0.16, 0.9 * c.f, i + s); a.decal('volt', { x: c.x, y: c.y, z: c.z, r: 1 + 2.5 * c.f, seed: 1, k: c.f, hot, body, heat: 0.9 }); },
    fire(a, c) { strike(a, at3(c, c.y), 2.6, 3); a.play(0.5, (q) => a.sprite('ring', c.mouth.x, c.mouth.y, c.mouth.z, { size: 1 + q * 9, k: 0.8 * (1 - q / 0.5), hot, body })); },
    run(a, c) { wave(a, c, { wall: 'volt', floor: 'volt', hot, body, h: 1.9, heat: 1, lean: 0 }); const on = fade(c.age, 0.1, c.life - 0.3, 0.3), s = Math.floor(a.t * 12); along(c, 3, 22, (x, z, y, i) => { if ((i + s) % 3) return; a.bolt({ x, y: c.y + 0.05, z }, { x: x - Math.cos(y) * 2.4, y: c.y + 0.4 + 2.2 * rnd(s, i), z: z + Math.sin(y) * 2.4 }, { w: 0.2, jag: 0.6, k: on, seed: i + s, hot, body: i % 2 ? VIOLET : body }); }); },
  },
  // Tam môn địa phủ: cổng xích căng hiện ra, bên trong là vực tím; điện phụt thẳng qua cổng
  F: {
    hold: 1.7,
    warn(a, c) { gate(a, c, span(c.f, 0.05, 0.4), c.f); field(a, c, 0.5 * c.f, 0.4); },
    fire(a, c) { strike(a, at3(go(c, c.yaw, c.len * 0.75), c.y), 2, 2); },
    run(a, c) { const on = fade(c.age, 0.02, c.life, 0.35), e = go(c, c.yaw, c.len); gate(a, c, 1 - span(c.age, 0.7, 1.3), 1); for (let i = 0; i < 6; i++) { const b = ((i % 3) - 1) * 1.2, h = 0.6 + (i > 2 ? 1.3 : 0); arc(a, at3(go(c, c.yaw, 0.2, b * 0.6), c.y + h + 0.6), at3(go(e, c.yaw, 0, b * 1.3), c.y + h * 0.4), 0.32, on, i * 7 + c.id, 1); } for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2 - s * 0.1); a.wall('volt', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: c.len, h: 2.4, k: 0.9 * on, seed: s, hot, body: VIOLET }); } field(a, c, fade(c.age, 0.02, 0.6, 0.6), 1); scorch(a, c); },
  },
  X: { hold: 1.1, run(a, c) { a.slash('volt', { x: c.x, y: c.y + 1.1, z: c.z, r: c.r, w: 2, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.2, 0.3), hot, body }); field(a, c, fade(c.age, 0.02, 0.3, 0.4), 0.9); } },
  Y: { hold: 1.4, warn(a, c) { field(a, c, 0.7 * c.f, 0.6); }, fire(a, c) { strike(a, at3(c, c.y), c.r, 3); }, run(a, c) { field(a, c, fade(c.age, 0.02, 0.3, 0.4), 1); scorch(a, c); } },
};
function mid(c: Cue): [number, number, number] { const p = go(c, c.yaw, c.len / 2); return [p.x, c.y + 0.6, p.z]; }
/** Cổng địa phủ: hai trụ sắt, vòm xích căng, xoáy tím ở giữa. */
function gate(a: Brush, c: Cue, up: number, f: number) {
  if (up <= 0.01) return; const L = go(c, c.yaw, 0, -c.w / 2), R = go(c, c.yaw, 0, c.w / 2), H = 3.6 * up; for (const p of [L, R]) a.solid('column', { x: p.x, y: c.y + H / 2, z: p.z, s: [3.4, H, 3.4], hex: IRON, glow: VIOLET, heat: 0.6 + f });
  chain(a, at3(L, c.y + H), at3(R, c.y + H), { hex: IRON, glow: body, heat: 1 + f, s: 0.42, max: 10 }); a.sprite('eclipse', c.x, c.y + H * 0.52, c.z, { size: 2.6 * up, k: 0.9, seed: c.id % 7, hot: 0xb89aff, body: VIOLET }); a.bolt(at3(L, c.y + H), at3(R, c.y + H), { w: 0.18, jag: 0.6, k: f, seed: c.id, hot, body });
}
