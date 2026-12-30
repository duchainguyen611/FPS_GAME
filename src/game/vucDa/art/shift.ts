import type { BossKind } from '../zodiac';
import { clamp, debris, ease, fade, gather, rnd, span, spikes, TAU } from './acts';
import type { Brush } from './kit';
import { by, SHIFT_SECS, type Shift, type Spot } from './shiftKit';
import { LAST } from './shiftLast';

/**
 * Màn sang pha 2 của từng boss, chạy trọn 2 giây boss biến hình: `pull` tụ lực quanh thân lúc giáp cũ rã, `burst` bùng đúng giây `at` khi hình mới lộ ra,
 * `glow` tan dần. Mỗi con một chất lấy từ chính bộ chiêu của nó, không phải một hình đổi màu (người dùng 2026-12-30). Không vẽ vùng tròn dưới sàn, để khỏi lẫn với vùng báo đòn.
 * Màn sang pha cuối nằm ở shiftLast.ts. Rồng không có ở đây: màn lột vảy pha 2 của nó nằm trong hac_long_dia_tam.ts và hac_long_fx.ts.
 */
/**
 * Bốn móng xé chéo, dựng đứng đúng tầm mắt: mặt chém quay về hướng `yaw`, cách thân `far` mét, đi qua điểm cao `y`. `tilt`: góc của đường cào so với phương ngang.
 * Cung bán kính lớn nên vết gần như thẳng; các móng cách nhau `gap` mét.
 */
const claws = (a: Brush, c: Spot, yaw: number, o: { far: number; y: number; tilt: number; r: number; gap: number; k: number; head: number; seed: number }) => {
  const s = Math.sin(o.tilt), k = Math.cos(o.tilt), m = by(c, yaw, o.far, o.y), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  for (let i = 0; i < 4; i++) { const r = o.r + (i - 1.5) * o.gap; a.slash('blade', { x: m.x - rx * s * o.r, y: m.y - k * o.r, z: m.z - rz * s * o.r, r, w: 1.15, from: o.tilt - 0.62 + 0.05 * i, to: o.tilt + 0.62 - 0.05 * i, yaw, pitch: Math.PI / 2, head: o.head, tail: 2.6, k: o.k, seed: o.seed + i, hot: 0xfff0dc, body: 0xff2a1c }); }
};
/** Cả ba mặt quanh thân, để người đứng phía nào cũng thấy vết cào. */
const SIDES = [0, TAU / 3, -TAU / 3];

export const SHIFT: Partial<Record<BossKind, Shift>> = {
  /** Tý: bia mộ trồi lên vây quanh, hồn ma xoắn ốc quanh thân rồi thoát ra tứ phía. */
  ty_rat: {
    at: 1.1,
    pull(a, c, u, s) {
      spikes(a, Array.from({ length: 6 }, (_, i) => { const y = c.seed + (i / 6) * TAU, p = by(c, y, 4.3, 0); return { x: p.x, z: p.z, s: 1.7, at: 0.05 + i * 0.07, yaw: y, lean: -0.12 }; }), s, { kind: 'slab', hex: 0x6f6a5c, glow: 0x16b07c, heat: 0.5, y: c.y, up: 0.28, hold: 9 });
      for (let i = 0; i < 14; i++) { const v = clamp(u * 1.35 - (i / 14) * 0.35); if (v <= 0) continue; const y = c.seed + i * 2.4 + s * 4.6, p = by(c, y, 3.5 - 1.1 * v, 0.4 + v * (1.6 + 4.6 * rnd(c.seed, i))); a.sprite('soul', p.x, p.y, p.z, { size: 0.65 + 0.55 * v, k: 0.9 * Math.min(1, v * 4), seed: i, dir: { x: -Math.cos(y), y: 0.5, z: Math.sin(y) }, hot: 0xd8ffe8, body: 0x16b07c }); }
    },
    burst(a, c) {
      a.smoke('soul', c.x, c.y + 2.6, c.z, 14, 5, 2, 1);
      a.play(1, (q) => { for (let i = 0; i < 16; i++) { const y = c.seed + (i / 16) * TAU, k = ease(q), p = by(c, y, 1.6 + 5.4 * k, 1.4 + 3.6 * rnd(c.seed, i + 9) + 2.4 * k); a.sprite('soul', p.x, p.y, p.z, { size: 1.05 - 0.3 * q, k: 0.95 * (1 - span(q, 0.45, 1)), seed: i + 3, dir: { x: -Math.sin(y), y: 0.45, z: -Math.cos(y) }, hot: 0xd8ffe8, body: 0x16b07c }); } });
    },
    glow(a, c, q) {
      const s = 1.1 + q; spikes(a, Array.from({ length: 6 }, (_, i) => { const y = c.seed + (i / 6) * TAU, p = by(c, y, 4.3, 0); return { x: p.x, z: p.z, s: 1.7, at: 0.05 + i * 0.07, yaw: y, lean: -0.12 }; }), s, { kind: 'slab', hex: 0x6f6a5c, glow: 0x16b07c, heat: 0.5, y: c.y, up: 0.28, hold: 1.05, down: 0.45 });
      if (q < 0.7 && a.often(40)) { const p = by(c, Math.random() * TAU, 2 + 4 * q, 0.4 + 2 * Math.random()); a.smoke('soul', p.x, p.y, p.z, 1, 1, 1.5, 0.8, { x: 0, y: 3, z: 0 }); }
    },
  },
  /** Sửu: đá núi bị nhấc khỏi mặt đất, lơ lửng quanh thân, rồi văng ra khi vách đá trồi lên. */
  suu: {
    at: 1.05,
    pull(a, c, u, s) {
      for (let i = 0; i < 20; i++) { const v = ease(clamp(u * 1.5 - 0.5 * rnd(c.seed, i))), p = by(c, c.seed + i * 2.4 + s * (0.7 + rnd(c.seed, i + 30)), 3.1 + 1.2 * rnd(c.seed, i + 60), (0.5 + 5.4 * rnd(c.seed, i + 90)) * v + 0.12 * Math.sin(s * 9 + i)); a.solid('rock', { ...p, s: (0.28 + 0.5 * rnd(c.seed, i + 120) ** 2) * Math.min(1, 3 * v), rx: s * 2 + i, ry: i + s, hex: 0x7a7062, tone: 0.75 + 0.45 * rnd(i, 5), glow: 0xff6a18, heat: 0.55 * u }); }
      if (a.often(16)) { const p = by(c, Math.random() * TAU, 2 + 2 * Math.random(), 0.2); a.smoke('dust', p.x, p.y, p.z, 1, 1.2, 1.5, 0.9, { x: 0, y: 2.2, z: 0 }); }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 2.6, z: c.z }, { n: 24, kind: 'rock', hex: 0x7a7062, glow: 0xff6a18, heat: 1, speed: 11, up: 6, size: 0.62, area: 3, floor: c.y, life: 1.7 }); a.smoke('dust', c.x, c.y + 0.6, c.z, 16, 7, 2.2, 1.1);
      a.sparks(c.x, c.y + 2.4, c.z, { n: 40, speed: 12, spread: 1, hex: 0xff8a30, life: 1, floor: c.y, area: 1.2 });
      const l = Array.from({ length: 16 }, (_, i) => { const y = c.seed + (i / 16) * TAU, p = by(c, y, 4.4 + 0.5 * rnd(c.seed, i), 0); return { x: p.x, z: p.z, s: 1 + 1.3 * rnd(c.seed, i + 7), at: 0.03 * rnd(c.seed, i + 40), yaw: y, lean: -0.45 }; });
      a.play(1.35, (q) => spikes(a, l, q, { kind: 'rock', hex: 0x6a6054, glow: 0xff7a20, heat: 1.1, root: true, y: c.y, up: 0.12, hold: 0.6, down: 0.5 }));
    },
  },
  /** Dần: ba lượt vuốt tự xé lớp giáp cũ, lá tre cuốn lốc, rồi một chữ X lớn. */
  dan: {
    at: 1.05,
    pull(a, c, u, s) {
      for (let i = 0; i < 3; i++) { const q = s - 0.1 - i * 0.3; for (const g of SIDES) claws(a, c, c.yaw + g, { far: 3.4, y: 2.1 + i * 0.9, tilt: i % 2 ? -0.55 : 0.55, r: 5.5, gap: 0.62, k: fade(q, 0.02, 0.2, 0.3), head: ease(q / 0.16) * 1.15, seed: c.seed + i * 7 }); }
      for (let i = 0; i < 40; i++) { const v = clamp(u * 1.4 - 0.4 * rnd(c.seed, i)), y = c.seed + i * 2.4 + s * 7; if (v > 0) a.solid('leaf', { ...by(c, y, 4.1 - 0.9 * v + 0.6 * rnd(c.seed, i + 5), 0.3 + v * 6.2 * rnd(c.seed, i + 50)), s: 1.05 * Math.min(1, 4 * v), ry: y + 1.6, rx: 0.6 * Math.sin(s * 9 + i), rz: i, hex: i % 3 ? 0x8fae44 : 0xd0b850 }); }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 3, z: c.z }, { n: 44, kind: 'leaf', hex: 0x9ab84c, speed: 9, up: 6.5, size: 1.25, area: 2.4, floor: c.y, life: 1.9 }); a.sparks(c.x, c.y + 3, c.z, { n: 80, speed: 13, spread: 1, hex: 0xff3a30, life: 0.7, size: 0.045, floor: c.y, area: 1 }); a.smoke('dan', c.x, c.y + 2, c.z, 10, 5, 2, 0.8);
    },
    glow(a, c, q) { for (const [i, s] of ([-1, 1] as const).entries()) for (const g of SIDES) claws(a, c, c.yaw + g, { far: 3.7, y: 3.7, tilt: 0.8 * s, r: 7.5, gap: 0.8, k: fade(q - i * 0.1, 0.02, 0.34, 0.45), head: ease((q - i * 0.1) / 0.18) * 1.15, seed: c.seed + 40 + i * 9 }); },
  },
  /** Mão: trăng hạ xuống rọi một cột sáng, mảnh gương xoay quanh rồi vỡ. */
  mao: {
    at: 1.05,
    pull(a, c, u, s) {
      const y = 10 - 1.4 * ease(u); a.sprite('moon', c.x, c.y + y, c.z, { size: 0.5 + 1.7 * ease(u), k: Math.min(1, u * 2), spin: 0.4 + s, hot: 0xffffff, body: 0x7a50f0 });
      a.bolt({ x: c.x, y: c.y + y - 0.6, z: c.z }, { x: c.x, y: c.y, z: c.z }, { w: 3 * ease(u), beam: true, k: 0.6 * u, seed: c.seed, hot: 0xd8ccff, body: 0x7a50f0 });
      gather(a, { x: c.x, y: c.y + 3.2, z: c.z }, 4.4, 0xcab8ff, 70);
      for (let i = 0; i < 12; i++) { const v = clamp(u * 1.4 - (i / 12) * 0.4), g = c.seed + (i / 12) * TAU - s * 3; if (v > 0) a.solid('blade', { ...by(c, g, 3.4, 1.2 + (i % 3) * 1.9 + 0.2 * Math.sin(s * 5 + i)), s: 0.95 * ease(v), ry: g, rx: 0.3, rz: s * 2 + i, hex: 0xd8d0ff, glow: 0xb49cff, heat: 0.7 }); }
    },
    burst(a, c) { debris(a, { x: c.x, y: c.y + 3.2, z: c.z }, { n: 22, kind: 'blade', hex: 0xd8d0ff, glow: 0xe4dcff, heat: 1.3, speed: 10, up: 5.5, size: 0.62, area: 2.8, floor: c.y, life: 1.6 }); a.sparks(c.x, c.y + 3.4, c.z, { n: 80, speed: 8, spread: 1, hex: 0xcab8ff, grav: 1.6, life: 1.3, size: 0.03, area: 1.6 }); },
    glow(a, c, q) {
      for (let i = 0; i < 3; i++) { const w = q - i * 0.09; a.slash('blade', { x: c.x, y: c.y + 3.6, z: c.z, r: 3.9 + 1.7 * ease(w / 0.5), w: 0.95, from: 0, to: TAU * 0.94, yaw: c.yaw + i * (TAU / 3), pitch: 0.75 + 0.2 * i, head: ease(w / 0.4) * 1.3, tail: 0.6, k: 0.9 * fade(w, 0.02, 0.3, 0.4), seed: i, hot: 0xffffff, body: 0x7a50f0 }); }
      a.sprite('moon', c.x, c.y + 8.6 + q, c.z, { size: 2.2 + 0.5 * q, k: 1 - span(q, 0.4, 1.2), spin: 1.4 + q, hot: 0xffffff, body: 0x7a50f0 });
    },
  },
  /** Tỵ: lớp da cũ tuột ra thành dải xoắn quanh thân, rách tung, nọc toé thành vương miện. */
  ti_snake: {
    at: 1,
    pull(a, c, u, s) {
      const n = 72, T = ease(u) * n; for (let i = 0; i < n; i++) { const k = clamp((T - i) / 3); if (k <= 0) continue; const f = i / n, y = c.seed + f * TAU * 2.6 + s * 0.9, r = 3.2 - 0.7 * f + 0.3 * u; a.solid('coil', { ...by(c, y, r, 0.35 + 5 * f), s: [1.05, 0.44 * k, 0.24 * k], ry: y, rz: 0.1, hex: 0xd6e2b4, tone: 0.85 + 0.25 * rnd(i, 2), glow: 0x9ee04a, heat: 0.35 + 0.5 * u }); }
      if (a.often(22)) { const p = by(c, Math.random() * TAU, 1.8 + Math.random() * 1.6, 0.3 + Math.random() * 3); a.play(0.7, (q) => a.sprite('bubble', p.x, p.y + 1.8 * q, p.z, { size: 0.16 + 0.34 * q, k: q < 0.62 ? 1 : 0, seed: p.x, hot: 0xd8ff70, body: 0x54b818 })); }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 2.6, z: c.z }, { n: 26, kind: 'scale', hex: 0xd6e2b4, glow: 0x9ee04a, heat: 0.7, speed: 8.5, up: 6.5, size: 0.4, area: 2.6, floor: c.y, life: 1.8 });
      for (let i = 0; i < 10; i++) { const y = c.seed + (i / 10) * TAU, p = by(c, y, 2.4, 0.4); a.sparks(p.x, p.y, p.z, { n: 12, speed: 13, spread: 0.12, dir: { x: -Math.sin(y) * 0.5, y: 1, z: -Math.cos(y) * 0.5 }, hex: 0xa4f83e, grav: 13, life: 1.2, size: 0.06, trail: 0.03, floor: c.y }); }
      a.smoke('ti_snake', c.x, c.y + 1.4, c.z, 14, 5, 2, 1.2);
    },
  },
  /** Ngọ: lửa bốc thành lốc siết quanh thân rồi bung ra, tàn lửa bay đầy trời. */
  ngo: {
    at: 0.8,
    pull(a, c, u, s) {
      // Lốc lửa: cụm lửa mềm leo xoắn ốc, không có vành trên sàn
      for (let i = 0; i < 3; i++) for (let n = a.often(34); n > 0; n--) { const v = Math.random(), y = c.seed + (i / 3) * TAU + s * 9 + v * 3.4, r = 3.5 - 0.9 * v, p = by(c, y, r, 0.3 + v * 6.4 * Math.max(0.25, u)); a.smoke('fire', p.x, p.y, p.z, 1, 0.5, 1.15 + 0.5 * u, 0.42, { x: -Math.cos(y) * 5, y: 3.2, z: Math.sin(y) * 5 }); }
      for (let i = 0; i < 4; i++) { const v = (u * 1.3 + i * 0.25) % 1; a.slash('flame', { x: c.x, y: c.y + 0.8 + v * 5.6, z: c.z, r: 3.6 - 0.7 * v, w: 1.1, from: 0, to: 3.6, yaw: c.seed + i * 1.6 + s * 8, pitch: 0.42, head: 1.1, tail: 1.3, k: Math.min(1, 3 * u) * Math.sin(Math.PI * v), seed: i, hot: 0xffd070, body: 0xff4406 }); }
    },
    burst(a, c) {
      a.sparks(c.x, c.y + 2.8, c.z, { n: 150, speed: 12, spread: 1, hex: 0xffa030, grav: 1.2, drag: 1.5, life: 1.8, size: 0.05, area: 2 }); a.smoke('fire', c.x, c.y + 2.6, c.z, 22, 10, 2.6, 0.65); a.smoke('coal', c.x, c.y + 4.4, c.z, 9, 3, 2.4, 1.4, { x: 0, y: 3, z: 0 });
      a.play(0.28, (q) => a.sprite('flare', c.x, c.y + 3.2, c.z, { size: 3 + 9 * q, k: 0.7 * (1 - q / 0.28), spin: c.seed, hot: 0xffe2a0, body: 0xff5a10 }));
    },
  },
  /** Mùi: băng mọc kín quanh người thành kén tinh thể rồi vỡ tan, bão tuyết tạt ra. */
  mui: {
    at: 0.9,
    pull(a, c, u) {
      for (let i = 0; i < 26; i++) { const t = i % 2, y = c.seed + (i / 26) * TAU, k = ease(clamp(u * 1.6 - 0.6 * rnd(c.seed, i))), h = (t ? 3.1 : 4.6) * (0.75 + 0.5 * rnd(c.seed, i + 9)) * k; if (k > 0) a.solid('crystal', { ...by(c, y, t ? 3.5 : 2.9, -0.05), s: [1.9 * (0.5 + 0.5 * k), h, 1.9 * (0.5 + 0.5 * k)], ry: y, rx: 0.2 + 0.12 * t, hex: 0x86c8ee, tone: 0.8 + 0.4 * rnd(i, 3), glow: 0xe6f8ff, heat: 0.25 + 0.5 * u }); }
      for (let n = a.often(34); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 4.4, 0.4 + 4 * Math.random() * u); a.smoke('snow', p.x, p.y, p.z, 1, 0.6, 1.2, 0.6, { x: -Math.cos(y) * 5, y: 0.6, z: Math.sin(y) * 5 }); }
    },
    burst(a, c) { debris(a, { x: c.x, y: c.y + 2.4, z: c.z }, { n: 32, kind: 'crystal', hex: 0x9ad6f6, glow: 0xe6f8ff, heat: 1.1, speed: 10, up: 7, size: 0.95, area: 2.8, floor: c.y, life: 1.8 }); a.smoke('snow', c.x, c.y + 1.8, c.z, 18, 8, 2.4, 1.2); a.sparks(c.x, c.y + 3, c.z, { n: 60, speed: 11, spread: 1, hex: 0xe6f8ff, grav: 3, life: 1.1, floor: c.y, area: 1.6 }); },
    glow(a, c, q) { if (q < 0.55) for (let n = a.often(60); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 2.4 + 6 * q, 0.4 + 2.6 * Math.random()); a.smoke('snow', p.x, p.y, p.z, 1, 0.8, 1.8, 0.9, { x: -Math.sin(y) * 6, y: 1, z: -Math.cos(y) * 6 }); } },
  },
  /** Thân: gió xoáy thành tầng quanh thân, đấm ngực dội ba vành khí, cột vàng chọc lên. */
  than: {
    at: 1.1,
    pull(a, c, u, s) {
      for (let i = 0; i < 6; i++) { const v = clamp(u * 1.6 - i * 0.1); if (v > 0) a.slash('gust', { x: c.x, y: c.y + 0.9 + i * 1.05 * ease(u), z: c.z, r: 3.7 - 0.3 * Math.abs(i - 2.5), w: 1.15, from: 0, to: TAU * 0.8, yaw: c.seed + i * 1.4 - s * (6 + i), pitch: 0.38, head: 1.1, tail: 1.5, k: v, seed: i, hot: 0xfff0b8, body: 0xd89a1e }); }
      if (a.often(26)) { const y = Math.random() * TAU, p = by(c, y, 3.4, 0.2); a.sparks(p.x, p.y, p.z, { n: 2, speed: 6, spread: 0.1, dir: { x: -Math.cos(y) * 0.6, y: 1, z: Math.sin(y) * 0.6 }, hex: 0xffd870, grav: -1, life: 0.9, size: 0.034, trail: 0.09 }); }
    },
    burst(a, c) {
      for (let i = 0; i < 3; i++) a.play(0.55, (q) => a.sprite('ring', c.x, c.y + 4, c.z, { size: 1 + 6.5 * ease(q / 0.55), k: 0.8 * (1 - q / 0.55), seed: i, hot: 0xfff0b8, body: 0xd89a1e }), i * 0.16);
      a.sparks(c.x, c.y + 3.4, c.z, { n: 60, speed: 12, spread: 1, hex: 0xffd870, life: 0.9, floor: c.y, area: 1 }); a.smoke('than', c.x, c.y + 0.6, c.z, 12, 7, 2, 1);
    },
    glow(a, c, q) { for (let i = 0; i < 8; i++) { const y = c.seed + (i / 8) * TAU, w = q - i * 0.03, H = 5.2 + 1.6 * (i % 2), up = ease(w / 0.16) * (1 - span(w, 0.65, 1.1)); if (w > 0 && up > 0.01) a.solid('column', { ...by(c, y, 4.7, H * (up - 0.5)), s: [3.6, H, 3.6], ry: y, hex: 0xd89a1e, glow: 0xfff0b8, heat: 0.25 + 1.6 * Math.exp(-w * 5) }); } },
  },
  /** Dậu: lông thép quây kín thành kén quanh thân rồi bắn ra tứ phía, để lộ bộ lông mới. */
  dau: {
    at: 0.75,
    pull(a, c, u, s) { for (let i = 0; i < 48; i++) { const v = ease(clamp(u * 1.5 - 0.5 * rnd(c.seed, i))), y = c.seed + i * 2.4 + s * 4.2, h = 0.5 + 6.2 * ((i + 0.5) / 48), r = (2 + 1.4 * Math.sin((h / 6.8) * Math.PI)) * (1.9 - 0.9 * v); if (v > 0) a.solid('feather', { ...by(c, y, r, h), s: 1.5 * Math.min(1, 3 * v), ry: y + Math.PI / 2, rx: 0.9, hex: 0xd8dde4, glow: 0xffb52a, heat: 0.2 + 0.9 * u * u }); } },
    burst(a, c) { a.sparks(c.x, c.y + 3.6, c.z, { n: 70, speed: 13, spread: 1, hex: 0xffd060, life: 0.9, floor: c.y, area: 1 }); a.smoke('dau', c.x, c.y + 3, c.z, 10, 6, 1.8, 0.8); a.play(0.3, (q) => a.sprite('flare', c.x, c.y + 3.6, c.z, { size: 3 + 8 * q, k: 0.75 * (1 - q / 0.3), spin: c.seed, hot: 0xfff8dc, body: 0xffb52a })); },
    glow(a, c, q) { const k = ease(q / 0.7), z = 1 - span(q, 0.75, 1.25); if (z > 0.02) for (let i = 0; i < 48; i++) { const y = c.seed + i * 2.4, h = 0.5 + 6.2 * ((i + 0.5) / 48); a.solid('feather', { ...by(c, y, 2.6 + (6 + 2.4 * rnd(c.seed, i)) * k, Math.max(0.12, h + 1.2 * k - 9 * Math.max(0, q - 0.25) ** 2)), s: 1.5 * z, ry: y, rx: -0.25 + 0.7 * k, hex: 0xd8dde4, glow: 0xffb52a, heat: 1.2 * Math.exp(-q * 4) }); } },
  },
  /** Tuất: ba tia sét đánh thẳng xuống ba đầu, điện bò khắp thân rồi toả ra mặt đất. */
  tuat: {
    at: 0.8,
    pull(a, c, u, s) {
      for (let i = 0; i < 3; i++) { const q = s - 0.08 - i * 0.24, k = fade(q, 0.02, 0.08, 0.2), h = by(c, c.yaw + (i - 1) * 0.9, 1.6, 4.2); if (k <= 0) continue; a.bolt({ x: h.x + (i - 1) * 3, y: c.y + 17, z: h.z + 1.5 }, h, { w: 0.95, jag: 0.9, k, seed: Math.floor(s * 24) + i, hot: 0xeaf7ff, body: 0x2f86ff }); a.sprite('flare', h.x, h.y, h.z, { size: 1.8, k: 0.8 * k, spin: s * 9, hot: 0xeaf7ff, body: 0x2f86ff }); }
      crawl(a, c, 5, u, s);
    },
    burst(a, c) { debris(a, { x: c.x, y: c.y + 3, z: c.z }, { n: 16, kind: 'link', hex: 0x6a7a92, glow: 0x4a9cff, heat: 1.4, speed: 10, up: 6.5, size: 0.42, area: 1.6, floor: c.y, life: 1.6 }); a.sparks(c.x, c.y + 3, c.z, { n: 80, speed: 14, spread: 1, hex: 0x8ec8ff, life: 0.7, floor: c.y, area: 1.2 }); },
    glow(a, c, q) { const T = Math.floor(q * 20), k = 1 - span(q, 0.35, 0.95); if (k > 0.02) for (let i = 0; i < 11; i++) { const y = c.seed + (i / 11) * TAU + 0.3 * (rnd(T, i) - 0.5); a.bolt(by(c, y, 1.2, 0.5), by(c, y + 0.25 * (rnd(T, i + 20) - 0.5), 6.4, 0.12), { w: 0.42, jag: 0.8, k: k * (0.6 + 0.4 * rnd(T, i + 50)), reach: ease(q / 0.16), seed: T * 13 + i, hot: 0xeaf7ff, body: 0x2f86ff }); } crawl(a, c, 4, k, q); },
  },
  /** Hợi: lưỡi thép nung đỏ mọc quanh, hơi nước phụt, rồi tấm giáp cũ bung ra cùng hoa lửa mài sắt. */
  thiet_giac: {
    at: 0.85,
    pull(a, c, u, s) {
      for (let i = 0; i < 16; i++) { const y = c.seed + (i / 16) * TAU, k = ease(clamp(u * 1.5 - 0.5 * rnd(c.seed, i))); if (k > 0) a.solid('blade', { ...by(c, y, 3.9, -0.05), s: [1.9, (2.1 + 1.6 * rnd(c.seed, i + 4)) * k, 1.9], ry: y, rx: -0.3, hex: 0x4a4644, glow: 0xff5a14, heat: 0.5 + 1.3 * u + 0.2 * Math.sin(s * 22 + i) }); }
      for (let n = a.often(70); n > 0; n--) { const y = Math.random() * TAU, p = by(c, y, 3.4, 0.2); a.sparks(p.x, p.y, p.z, { n: 1, speed: 9, spread: 0.2, dir: { x: -Math.cos(y), y: 0.9, z: Math.sin(y) }, hex: 0xffb050, life: 0.6, size: 0.03, trail: 0.06, floor: c.y }); }
      if (a.often(14)) { const p = by(c, Math.random() * TAU, 2.2, 1 + 2 * Math.random()); a.smoke('steam', p.x, p.y, p.z, 1, 1.5, 1.7, 0.8, { x: 0, y: 5, z: 0 }); }
    },
    burst(a, c) {
      debris(a, { x: c.x, y: c.y + 2.8, z: c.z }, { n: 18, kind: 'plate', hex: 0x55504c, glow: 0xff5a14, heat: 2, speed: 11, up: 8, size: 2.3, area: 1.8, floor: c.y, life: 1.8 }); debris(a, { x: c.x, y: c.y + 0.6, z: c.z }, { n: 18, kind: 'blade', hex: 0x4a4644, glow: 0xff5a14, heat: 2.2, speed: 11, up: 6, size: 1.8, area: 3.6, floor: c.y, life: 1.4 });
      a.sparks(c.x, c.y + 2.6, c.z, { n: 170, speed: 15, spread: 1, hex: 0xffb050, life: 1.1, size: 0.05, floor: c.y, area: 1.4, trail: 0.07 }); a.smoke('steam', c.x, c.y + 2.4, c.z, 20, 9, 2.6, 1.2);
      a.play(0.26, (q) => a.sprite('flare', c.x, c.y + 3, c.z, { size: 3 + 8 * q, k: 0.7 * (1 - q / 0.26), spin: c.seed, hot: 0xffd890, body: 0xff5a14 }));
    },
  },
};
/** Điện bò trên thân: vài tia ngắn đổi chỗ 20 lần mỗi giây. */
function crawl(a: Brush, c: Spot, n: number, k: number, s: number) {
  const T = Math.floor(s * 20); if (k > 0.02) for (let i = 0; i < n; i++) { const y = rnd(T, i) * TAU, h = 1 + 4.4 * rnd(T, i + 10); a.bolt(by(c, y, 2.2, h), by(c, y + 1.2 * (rnd(T, i + 20) - 0.5), 2.7, h + 2 * (rnd(T, i + 30) - 0.4)), { w: 0.26, jag: 0.9, k: 0.85 * k, seed: T * 7 + i, hot: 0xeaf7ff, body: 0x2f86ff }); }
}

/** Màn của `b` lúc sang pha `p` (1 hoặc 2); không có thì con đó tự vẽ trong hình của mình. */
export const showOf = (b: BossKind, p: number): Shift | undefined => (p === 2 ? LAST[b] : SHIFT[b]);
/** Diễn màn chuyển pha của `b` tại chỗ boss đứng; trả `false` nếu con đó tự vẽ trong hình của mình. */
export function metamorph(a: Brush, b: BossKind, c: Spot): boolean {
  const m = showOf(b, c.p); if (!m) return false; let burst = false;
  a.play(m.secs ?? SHIFT_SECS, (s) => { if (s < m.at) { m.pull(a, c, clamp(s / m.at), s); return; } if (!burst) { burst = true; m.burst(a, c); } m.glow?.(a, c, s - m.at); });
  return true;
}
