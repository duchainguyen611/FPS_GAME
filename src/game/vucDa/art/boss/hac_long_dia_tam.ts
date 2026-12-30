import { at3, chain, clamp, debris, ease, fade, fall, gather, go, ripple, rnd, simmer, span, spikes, TAU, zone, type Cue, type Kit, type Tone } from '../acts';
import type { Brush, V3 } from '../kit';

/** Thìn · Hắc Long Thiên Đồng: đồng nung và thiên luân. Vảy đồng rơi như khiên, râu thép quét, mười hai mảnh hào quang chập thành chùm sáng, nhật thực vàng. */
export const tone: Tone = { hot: 0xffe2a0, body: 0xe88a1c, dirt: 0x6a4e2a, puff: 'hac_long_dia_tam', bit: 'scale', bitHex: 0xb07a34 };
const { hot, body, dirt } = tone, BRONZE = 0xa8742e, STEEL = 0x6d6a66;

/** Tiếng đồng: vành vàng kép chạy ra, vảy nhỏ và tia đồng nóng chảy. */
const gong = (a: Brush, p: V3, R: number, n = 7) => { ripple(a, p, R * 1.5, hot, dirt, { heat: 1.2 }); ripple(a, p, R * 1.1, body, dirt, { heat: 0.9, wait: 0.12 }); debris(a, p, { n, kind: 'scale', hex: BRONZE, glow: body, heat: 1.1, speed: 3 + R, up: 8, size: 0.55, area: R * 0.4, life: 1.9 }); a.sparks(p.x, p.y + 0.3, p.z, { n: 44, speed: 12, spread: 0.7, hex: 0xffb038, life: 0.95, size: 0.036, area: R * 0.4, floor: p.y }); a.smoke('smoke', p.x, p.y + 0.4, p.z, 7, 3.4, 1.8, 1.2); };
/** Bánh xe pháp luân bằng ánh vàng in trên sàn. */
const seal = (a: Brush, c: Cue, grow: number, k: number, heat: number) => zone(a, c, 'rune', { hot: body, body: 0x2a1604, grow, k, heat });

export const kit: Kit = {
  // Giáng trảo: bóng móng rồng trùm xuống, năm vết bổ toả ra từ tâm, đồng nóng rỉ trong kẽ
  A: {
    hold: 2.4,
    warn(a, c) { zone(a, c, 'shade', { hot: body, body: 0x140a02, grow: c.f, heat: 1 }); for (let i = 0; i < 5; i++) { const y = c.who.yaw + (i - 2) * 0.42, p = go(c, y, -c.r * 0.2); a.decal('claw', { x: p.x, y: c.y, z: p.z, yaw: y, r: 0.34, len: c.r * 1.05, seed: i, k: 0.6 * c.f, hot: body, heat: 0.5, body: 0x140a02, n: 1 }); } },
    fire(a, c) { gong(a, at3(c, c.y), c.r, 8); },
    run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 1.4, 0.9), heat: 1.7 * Math.exp(-c.age * 1.3) }); for (let i = 0; i < 5; i++) { const y = c.who.yaw + (i - 2) * 0.42, p = go(c, y, -c.r * 0.2); a.decal('claw', { x: p.x, y: c.y, z: p.z, yaw: y, r: 0.42, len: c.r * 1.2, seed: i, k: fade(c.age, 0.02, 1.4, 0.9), hot, heat: 2 * Math.exp(-c.age * 1.4), body: 0x140a02, n: 1 }); } },
  },
  // Mưa vảy đồng: khiên vảy khổng lồ xoay rơi, cắm nghiêng xuống sàn
  D: {
    hold: 2.4,
    warn(a, c) { seal(a, c, c.f * 1.15, 0.85, 0.5); if (c.age > -0.9) { const y = c.y + 1 + fall(c, 13, 0.9); a.solid('scale', { x: c.x, y, z: c.z, s: 2.1, rx: -Math.PI / 2 + 0.3, ry: a.t * 7 * clamp(-c.age * 2) + c.seed, hex: BRONZE, glow: hot, heat: 0.8 }); a.bolt({ x: c.x, y: y + 5, z: c.z }, { x: c.x, y: y + 0.6, z: c.z }, { w: 0.5, beam: true, k: 0.5, hot, body }); } },
    fire(a, c) { gong(a, at3(c, c.y), c.r, 5); },
    run(a, c) { const k = 1 - span(c.age, 1.5, 2.2); a.solid('scale', { x: c.x, y: c.y + 1.05 - (1 - k) * 2.2, z: c.z, s: 2.1, rx: -Math.PI / 2 + 0.3 + Math.sin(c.age * 50) * 0.05 * Math.exp(-c.age * 7), ry: c.seed, hex: BRONZE, glow: hot, heat: 2.2 * Math.exp(-c.age * 1.8) }); zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 1.3, 0.9), heat: 1.3 * Math.exp(-c.age * 1.6) }); },
  },
  // Ba làn lửa rồng: luồng lửa từ hàm do thân rồng vẽ; ở đây là sàn đồng hoá đỏ và vảy cháy dọc làn
  B: {
    hold: 2.2,
    warn(a, c) { simmer(a, c, 0xffb038, 26, 2.2); },
    run(a, c) { const k = clamp(c.age / 0.3); zone(a, c, 'burn', { hot, body: 0x7a2c06, grow: k, k: fade(c.age, 0.05, c.life + 0.2, 1.1), heat: 0.9 * Math.exp(-Math.max(0, c.age - c.life) * 2.5) }); if (c.age < c.life) for (let n = a.often(30); n > 0; n--) { const p = go(c, c.yaw, Math.random() * c.len * k, (Math.random() - 0.5) * c.w); a.sparks(p.x, c.y + 0.2, p.z, { n: 2, speed: 5, spread: 0.4, hex: 0xffb038, grav: -1, life: 0.9, size: 0.03 }); } },
  },
  // Râu quét giếng: sợi râu thép dài quất nửa vòng, mài toé lửa, sàn hằn rãnh
  E: {
    hold: 1.2,
    warn(a, c) { zone(a, c, 'claw', { hot: body, body: 0x140a02, k: 0 }); for (let n = a.often(30 * c.f); n > 0; n--) { const p = go(c, c.yaw + (Math.random() - 0.5) * c.arc, c.r0 + Math.random() * (c.r - c.r0)); a.sparks(p.x, c.y + 0.1, p.z, { n: 1, speed: 1.6, spread: 0.3, hex: 0xffb038, grav: -0.8, life: 0.8 }); } },
    run(a, c) {
      const u = clamp(c.age / (c.life * 0.86)), an = c.yaw + c.arc / 2 - c.arc * u, mid = (c.r + c.r0) / 2, tip = at3(go(c, an, c.r - 0.4), c.y + 0.5), root = c.mouth, k = 1 - span(c.age, c.life, c.life + 0.5);
      for (let i = 0; i < 2; i++) a.slash('blade', { x: c.x, y: c.y + 0.35 + i * 0.7, z: c.z, r: c.r - i * 0.6, w: c.r - c.r0 - i * 0.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: u * 1.02, tail: 0.3, k: 0.85 * k, seed: i, hot, body });
      a.decal('crack', { x: c.x, y: c.y, z: c.z, yaw: c.yaw + c.arc / 2 - (c.arc * u) / 2, r: c.r, r0: c.r0, arc: Math.max(0.02, c.arc * u), seed: c.seed, k: 0.9 * k, hot, body: dirt, heat: 0.7 });
      if (u < 1) { for (let i = 0; i < 6; i++) { const f0 = i / 6, f1 = (i + 1) / 6, q = (f: number) => ({ x: root.x + (tip.x - root.x) * f, y: root.y + (tip.y - root.y) * (1 - (1 - f) ** 2), z: root.z + (tip.z - root.z) * f }); chain(a, q(f0), q(f1), { hex: STEEL, glow: body, heat: 1, s: 0.75, max: 5 }); } a.sparks(tip.x, c.y + 0.15, tip.z, { n: 5, speed: 9, spread: 0.6, dir: { x: Math.cos(an), y: 0.6, z: -Math.sin(an) }, hex: 0xffb038, life: 0.6, floor: c.y, area: 1.4 }); a.sprite('flare', tip.x, tip.y, tip.z, { size: 1.5, k: 0.8, hot, body }); void mid; }
    },
  },
  // Nhật thực: đĩa đồng che mặt trời, mười hai mảnh xoay, rồi vành vàng quét cả sân
  C: {
    hold: 2,
    warn(a, c) { const p = { x: c.who.x, y: c.who.y + 13, z: c.who.z + 2.5 }, s = 3.2 * span(c.f, 0.05, 0.6); a.sprite('eclipse', p.x, p.y, p.z, { size: s * 1.7, k: 0.95, seed: 4, hot, body }); for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU + a.t * (0.5 + 2 * c.f), r = s * (2.1 - 0.7 * c.f); a.solid('scale', { x: p.x + Math.cos(an) * r, y: p.y + Math.sin(an) * r, z: p.z + 0.3, s: 1.1, rx: -Math.PI / 2, rz: 0, ry: 0, q: undefined, hex: BRONZE, glow: hot, heat: 0.5 + 1.8 * c.f }); } gather(a, p, 6, 0xffc060, 30 * c.f); },
    fire(a, c) { const p = at3(c.who, c.y); gong(a, { x: p.x, y: p.y, z: p.z + 4 }, 5, 12); },
    run(a, c) { const R = 3 + c.age * 26, k = 1 - span(c.age, 0.5, 1.5); for (let i = 0; i < 2; i++) { const r = R - i * 3.5; if (r > 1 && r < 50) a.wall('light', { x: c.who.x, y: c.y, z: c.who.z, yaw: i, r, arc: TAU, h: 5 - i * 2, lean: 0.6, k: k * (0.8 - i * 0.25), seed: i, hot, body }); } a.decal('sun', { x: c.who.x, y: c.y, z: c.who.z, r: Math.min(30, R), seed: 1, k: 0.75 * k, hot, body: 0x5a3006, heat: 0.8, n: 12 }); a.sprite('eclipse', c.who.x, c.who.y + 13, c.who.z + 2.5, { size: 5.4 + c.age * 3, k: 1 - span(c.age, 0.2, 1), seed: 4, hot, body }); },
  },
  // Thiên luân đoạn giới: mảnh hào quang treo đầu làn, chập thành chùm sáng dọc sàn
  F: {
    hold: 2,
    warn(a, c) { const n = 4, up = span(c.f, 0.05, 0.4); for (let i = 0; i < n; i++) { const an = (i / n) * TAU + a.t * (1 + 5 * c.f), r = 1.25 * (1 - 0.35 * c.f), p = go(c, c.yaw, 0.6, Math.cos(an) * r); a.solid('scale', { x: p.x, y: c.y + 1.6 + Math.sin(an) * r, z: p.z, s: 0.8 * up + 0.01, ry: c.yaw, rz: an, hex: BRONZE, glow: hot, heat: 0.6 + 2 * c.f }); } const q = go(c, c.yaw, 0.6), e = go(c, c.yaw, c.len); a.sprite('sun', q.x, c.y + 1.6, q.z, { size: 1 * c.f, k: 0.8 * c.f, hot, body }); a.bolt(at3(q, c.y + 1.6), at3(e, c.y + 0.4), { w: 0.06, beam: true, k: 0.6 * c.f, hot, body }); },
    fire(a, c) { for (let i = 0; i < 6; i++) { const p = go(c, c.yaw, ((i + 0.5) / 6) * c.len); a.sparks(p.x, c.y + 0.4, p.z, { n: 8, speed: 8, spread: 0.6, hex: 0xffb038, life: 0.8, floor: c.y }); } },
    run(a, c) { const q = go(c, c.yaw, 0.6), e = go(c, c.yaw, c.len), k = fade(c.age, 0.03, c.life - 0.05, 0.3), r = clamp(c.age / 0.1); a.bolt(at3(q, c.y + 1.4), at3(e, c.y + 0.35), { w: 0.7, beam: true, k: 0.18 * k, reach: r, seed: c.seed, hot: 0xffa640, body: 0xb85a0c, solid: 0.5 }); a.bolt(at3(q, c.y + 1.4), at3(e, c.y + 0.35), { w: 0.14, beam: true, k: 0.28 * k, reach: r, hot, body }); a.decal('burn', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.w / 2, len: c.len, seed: c.seed, grow: r, k: fade(c.age, 0.02, c.life + 0.3, 0.8), hot, body: 0x6a3a08, heat: 0.5 * Math.exp(-Math.max(0, c.age - c.life) * 3) }); a.sprite('sun', q.x, c.y + 1.5, q.z, { size: 0.8, k: 0.25 * k, hot, body }); for (const s of [-1, 1]) { const w = go(c, c.yaw, 0, (s * c.w) / 2); a.wall('light', { x: w.x, y: c.y, z: w.z, yaw: c.yaw, len: c.len * r + 0.3, h: 1.6, k: 0.28 * k, seed: s, hot, body }); } },
  },
  X: { hold: 1, run(a, c) { a.slash('blade', { x: c.x, y: c.y + 1.2, z: c.z, r: c.r, w: 1.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: ease(c.age / 0.16) * 1.1, tail: 1, k: fade(c.age, 0.02, 0.14, 0.3), hot, body }); } },
  Y: { hold: 1.6, warn(a, c) { seal(a, c, c.f, 0.8, 0.4); if (c.f > 0.5) a.solid('scale', { x: c.x, y: c.y + 0.6 + fall(c, 10, 0.6), z: c.z, s: 1.3, rx: -1.3, ry: a.t * 6, hex: BRONZE, glow: hot, heat: 1 }); }, fire(a, c) { gong(a, at3(c, c.y), c.r, 5); }, run(a, c) { zone(a, c, 'crack', { hot, body: dirt, k: fade(c.age, 0.02, 0.8, 0.7), heat: 1.2 * Math.exp(-c.age * 2) }); spikes(a, [{ x: c.x, z: c.z, s: 1 + rnd(c.seed) * 0.2, at: 0 }], c.age, { kind: 'fang', hex: BRONZE, glow: hot, y: c.y, hold: 0.6 }); } },
};
