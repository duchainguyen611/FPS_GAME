import type { BossKind } from '../zodiac';
import { at3, clamp, crescent, debris, ease, fade, go, ripple, rnd, scatter, span, spikes, TAU, zone, type Cue, type Show, type Tone } from './acts';
import { BOSS_ART } from './boss';
import type { Brush, V3 } from './kit';

/**
 * Nét riêng của đàn quái từng ải. Mọi chiêu của quái con đều mang nét này, chồng dưới phần diễn riêng của từng loài, nên nhìn một chiêu là biết
 * quái của boss nào. Mười hai ải là mười hai hình khác hẳn nhau, không phải một hình đổi màu.
 * Vị trí lấy từ vùng đánh thật: nét vẽ tới đâu thì đòn trúng tới đó.
 */
export interface Sign { hold: number; /** Lúc gồng: vẽ quanh thân quái. */ wind(a: Brush, c: Cue): void; /** Một lần lúc nổ. */ fire(a: Brush, c: Cue): void; /** Mỗi khung sau khi nổ. */ run(a: Brush, c: Cue): void }
const T = (b: BossKind): Tone => BOSS_ART[b].tone;

/** Diện tích vùng đánh (m²). */
const size = (c: Cue) => (c.k.k === 'strip' ? c.len * c.w : ((c.arc || TAU) / 2) * Math.max(1, c.r * c.r - c.r0 * c.r0));
/** Số vật theo diện tích: cứ `per` mét vuông một vật. */
const many = (a: Brush, c: Cue, per: number, lo: number, hi: number) => Math.max(2, Math.round(clamp(size(c) / per, lo, hi) * (a.calm ? 0.6 : 1)));
/** Điểm giữa vùng. */
const heart = (c: Cue): V3 => at3(c.k.k === 'strip' ? go(c, c.yaw, c.len / 2) : c.arc && c.arc < 6 ? go(c, c.yaw, (c.r + c.r0) * 0.55) : c, c.y);
/** Cỡ vùng quy ra bán kính. */
const reach = (c: Cue) => (c.k.k === 'strip' ? Math.min(c.len * 0.5, Math.max(1, c.w)) : c.arc && c.arc < 6 ? c.r * 0.45 : c.r);
/** Điểm dọc mép vùng, `yaw` hướng ra ngoài; dải thì chạy dọc hai bên, `d` 0…1 theo chiều dài. */
function rim(c: Cue, n: number): { x: number; z: number; yaw: number; d: number }[] {
  return Array.from({ length: n }, (_, i) => {
    if (c.k.k === 'strip') { const s = i % 2 ? 1 : -1, d = ((i >> 1) + 0.5) / Math.ceil(n / 2); return { ...go(c, c.yaw, d * c.len, s * c.w * 0.48), yaw: c.yaw - (s * Math.PI) / 2, d }; }
    const arc = c.arc || TAU, y = (arc > 6.2 ? c.seed : c.yaw) + ((i + 0.5) / n - 0.5) * arc; return { ...go(c, y, c.r * 0.94), yaw: y, d: 0.5 };
  });
}
/** Dải thì vật mọc lần lượt theo mũi đòn, vùng khác thì cùng lúc. */
const lag = (c: Cue, d: number) => (c.k.k === 'strip' ? d * clamp(c.life, 0.1, 0.45) : 0);
/** Màn đứng ôm đúng mép vùng. */
function fence(a: Brush, c: Cue, kind: 'flame' | 'snow', o: { h: number; k: number; hot: number; body: number; lean?: number }) {
  const w = { y: c.y, h: o.h, k: o.k, hot: o.hot, body: o.body, lean: o.lean ?? 0.15 };
  if (c.k.k === 'strip') for (const s of [-1, 1]) { const p = go(c, c.yaw, 0, s * c.w * 0.46); a.wall(kind, { ...w, lean: 0, x: p.x, z: p.z, yaw: c.yaw, len: Math.max(0.3, c.len * clamp(c.age / clamp(c.life, 0.1, 0.45))), seed: s + c.seed }); }
  else a.wall(kind, { ...w, x: c.x, z: c.z, yaw: c.yaw, r: c.r * 0.95, arc: c.arc || TAU, seed: c.seed });
}
const on = (c: Cue, hold: number, down = 0.4) => fade(c.age, 0.04, Math.max(hold, c.life), down);

export const SIGN: Record<BossKind, Sign> = {
  /** Tý — bầy hồn: ma trơi lượn quanh thân, lúc nổ hồn thoát khỏi mặt đất bay lên. */
  ty_rat: {
    hold: 1.25,
    wind(a, c) { const w = c.who; for (let i = 0; i < 3; i++) { const u = a.t * 3.4 + (i / 3) * TAU, r = 0.5 + w.h * 0.3; a.sprite('soul', w.x + Math.cos(u) * r, w.y + w.h * (0.35 + 0.5 * c.f) + 0.12 * Math.sin(u * 2), w.z + Math.sin(u) * r, { size: 0.3 + 0.16 * w.h * c.f, k: 0.85 * c.f, seed: i, dir: { x: -Math.sin(u), y: 0.4, z: Math.cos(u) }, hot: T('ty_rat').hot, body: T('ty_rat').body }); } },
    fire(a, c) { const p = heart(c); a.smoke('soul', p.x, p.y + 0.3, p.z, 4, 1.6 + reach(c) * 0.5, 1.1, 0.8); },
    run(a, c) { const n = many(a, c, 1.7, 3, 7); scatter(c, n, 5).forEach((p, i) => { const u = (c.age - 0.03 - i * 0.06 - lag(c, p.d)) / 0.8; if (u <= 0 || u >= 1) return; const s = 0.5 + 0.35 * p.q; a.sprite('soul', p.x + 0.22 * Math.sin(c.age * 6 + i * 2), c.y + 0.35 + u * (1.8 + p.q), p.z + 0.22 * Math.cos(c.age * 5 + i), { size: s * (0.6 + 0.6 * u), k: 0.95 * Math.sin(Math.PI * u), seed: i + c.seed, stretch: 0.25, hot: T('ty_rat').hot, body: T('ty_rat').body }); }); },
  },
  /** Sửu — đá núi: đá cuội bị nhấc lên quanh thân, lúc nổ đá hộc trồi thành bờ quanh vùng. */
  suu: {
    hold: 1.35,
    wind(a, c) { const w = c.who; for (let i = 0; i < 5; i++) { const u = i * 1.257 + a.t * 1.6, r = 0.45 + w.h * 0.32; a.solid('rock', { x: w.x + Math.cos(u) * r, y: c.y + 0.1 + (0.4 + w.h * 0.45) * c.f * (0.6 + 0.4 * Math.sin(i * 2.4)), z: w.z + Math.sin(u) * r, s: (0.1 + 0.05 * w.h) * c.f, rx: a.t * 2 + i, ry: i, hex: 0x6f6558, glow: T('suu').body, heat: 0.8 * c.f }); } if (a.often(9)) a.smoke('dust', w.x, c.y + 0.15, w.z, 1, 1.4, 0.8, 0.7); },
    fire(a, c) { const p = heart(c), R = reach(c); ripple(a, p, R * 1.25, T('suu').hot, T('suu').dirt, { secs: 0.45, heat: 0.7, n: 1 }); debris(a, p, { n: 7, kind: 'rock', hex: 0x6f6558, glow: T('suu').body, heat: 0.7, speed: 2.5 + R, up: 6.5, size: 0.14 + 0.06 * Math.min(2.5, R), area: R * 0.6, life: 1.4 }); a.smoke('dust', p.x, c.y + 0.3, p.z, 6, 1.4 + R, 1.3, 1); },
    run(a, c) { const big = clamp(reach(c) / 1.8, 0.5, 1); spikes(a, rim(c, many(a, c, 0.9, 6, 12)).map((p, i) => ({ x: p.x, z: p.z, s: big * (0.3 + 0.42 * rnd(c.seed, i) ** 2), at: 0.02 + lag(c, p.d) + 0.03 * rnd(c.seed, i + 9), yaw: p.yaw, lean: -0.5, wide: 0.95 })), c.age, { kind: 'rock', hex: 0x6a6054, glow: 0xff7a20, heat: 0.9, root: true, y: c.y, up: 0.09, hold: 0.7, down: 0.45 }); },
  },
  /** Dần — vuốt hổ: ba vệt vuốt đỏ xé ngang vùng, lá tre bay tơi. */
  dan: {
    hold: 1.1,
    wind(a, c) { const w = c.who, u = (a.t * 2.2) % 1; for (let i = -1; i <= 1; i++) a.slash('blade', { x: w.x, y: w.y + w.h * 0.5 + i * 0.16, z: w.z, r: 0.75 + w.h * 0.4, w: 0.3, from: -1.1, to: 1.1, yaw: c.yaw || w.yaw, roll: 0.5, head: u * 1.3, tail: 0.5, k: 0.75 * c.f, seed: i + 2, hot: T('dan').hot, body: T('dan').body }); },
    fire(a, c) { const p = heart(c); debris(a, { x: p.x, y: c.y + 0.5, z: p.z }, { n: 9, kind: 'feather', hex: 0x7f9a3c, speed: 2.6 + reach(c), up: 5.5, size: 0.5, area: reach(c) * 0.6, life: 1.5, floor: c.y }); a.sparks(p.x, c.y + 0.4, p.z, { n: 14, speed: 6, spread: 0.8, hex: 0xff3a30, life: 0.5, floor: c.y, area: reach(c) * 0.4 }); },
    run(a, c) { const p = heart(c), R = clamp(reach(c), 1, 2.4), y = c.k.k === 'circle' ? c.seed : c.yaw; for (let i = 0; i < 3; i++) { const q = c.age - i * 0.035, e = go(p, y, 0, (i - 1) * 0.42 * R); a.slash('blade', { x: e.x, y: c.y + 0.15 + R * 0.25, z: e.z, r: R * 1.1, w: 0.95, from: -1.35, to: 1.35, yaw: y, roll: Math.PI / 2 - 0.35, head: ease(q / 0.13) * 1.15, tail: 1.5, k: fade(q, 0.01, 0.2, 0.3), seed: i + c.seed, hot: 0xff7a5c, body: 0xe00a18 }); } },
  },
  /** Mão — trăng: vầng khuyết treo trên đầu, lúc nổ rọi một cột trăng xuống, mảnh gương lấp lánh rơi. */
  mao: {
    hold: 1.15,
    wind(a, c) { const w = c.who; a.sprite('moon', w.x, w.y + w.h + 0.45, w.z, { size: (0.2 + 0.18 * w.h) * c.f, k: c.f, spin: 0.5 + 0.4 * c.f, hot: 0xffffff, body: T('mao').body }); },
    fire(a, c) { const p = heart(c); debris(a, { x: p.x, y: c.y + 1.2, z: p.z }, { n: 9, kind: 'blade', hex: 0xd8d0ff, glow: T('mao').hot, heat: 1, speed: 1.6 + reach(c) * 0.8, up: 3.4, size: 0.24, area: reach(c) * 0.5, life: 1.2, floor: c.y }); a.sparks(p.x, c.y + 1, p.z, { n: 18, speed: 3.4, spread: 1, hex: 0xcab8ff, grav: 1.4, life: 1, size: 0.024, area: reach(c) * 0.6, floor: c.y }); },
    run(a, c) { const p = heart(c), R = clamp(reach(c), 0.9, 2.2), k = on(c, 0.3, 0.5), y = c.y + 2.9; a.sprite('moon', p.x, y, p.z, { size: 0.55 + 0.16 * R, k: 0.95 * k, spin: 0.7 + c.age * 0.5, hot: 0xffffff, body: T('mao').body }); a.bolt({ x: p.x, y: y - 0.2, z: p.z }, p, { w: 0.5 * R * (0.75 + 0.25 * k), beam: true, k: 0.4 * k, seed: c.seed, hot: 0xd8ccff, body: T('mao').body }); a.decal('eclipse', { x: p.x, y: c.y, z: p.z, r: R * 0.85, seed: c.seed, k: 0.55 * k, hot: T('mao').hot, body: 0x2a1a5c, heat: 0.7 }); },
  },
  /** Thìn — vảy đồng: vảy xoay quanh thân, lúc nổ dựng thành vành khiên quay quanh vùng. */
  hac_long_dia_tam: {
    hold: 1.1,
    wind(a, c) { const w = c.who; for (let i = 0; i < 4; i++) { const u = a.t * 5 + (i / 4) * TAU, r = 0.4 + w.h * 0.32; a.solid('scale', { x: w.x + Math.cos(u) * r, y: w.y + w.h * (0.3 + 0.55 * ((i * 0.27 + a.t) % 1)), z: w.z + Math.sin(u) * r, s: (0.08 + 0.05 * w.h) * c.f, ry: -u, rx: a.t * 6 + i, hex: 0x9a6a2e, glow: T('hac_long_dia_tam').body, heat: 0.4 + 1.2 * c.f }); } },
    fire(a, c) { const p = heart(c), R = reach(c); debris(a, { x: p.x, y: c.y + 0.4, z: p.z }, { n: 6, kind: 'scale', hex: 0x9a6a2e, glow: T('hac_long_dia_tam').body, heat: 1.2, speed: 3 + R, up: 5, size: 0.2, area: R * 0.4, life: 1.2, floor: c.y }); a.sparks(p.x, c.y + 0.4, p.z, { n: 18, speed: 5 + R, spread: 0.7, hex: 0xffc458, life: 0.65, floor: c.y, area: R * 0.4 }); },
    run(a, c) {
      // Lốc vảy: vảy nhỏ xoắn ốc bay lên trong vùng, vành ấn đồng in dưới sàn
      const n = many(a, c, 0.45, 9, 18), k = on(c, 0.35, 0.45), d = { hot: T('hac_long_dia_tam').hot, body: 0x4a2c0c, grow: clamp(c.age / 0.14), k: 0.75 * k, heat: 0.4 + Math.exp(-c.age * 3) };
      zone(a, c, 'rune', d);
      scatter(c, n, 13).forEach((p, i) => { const u = (c.age - lag(c, p.d) - 0.25 * rnd(c.seed, i)) / 0.95; if (u <= 0 || u >= 1) return; const e = i * 2.4 + c.age * 6, w = 0.2 + 0.25 * u; a.solid('scale', { x: p.x + Math.cos(e) * w, y: c.y + 0.1 + (1.3 + 1.1 * p.q) * ease(u), z: p.z + Math.sin(e) * w, s: (0.16 + 0.1 * p.q) * Math.min(1, 5 * u, 4 * (1 - u)), rx: c.age * 7 + i, ry: e, rz: c.age * 4, hex: i % 3 ? 0xb87a30 : 0xe0b050, glow: T('hac_long_dia_tam').hot, heat: 0.8 + 1.2 * (1 - u) }); });
    },
  },
  /** Tỵ — nọc: bọt độc sủi trên thân, lúc nổ nọc toé thành vương miện, bọt phồng rồi vỡ khắp vùng. */
  ti_snake: {
    hold: 1.3,
    wind(a, c) { const w = c.who; for (let i = 0; i < 4; i++) { const u = (a.t * 0.9 + i * 0.27) % 1, y = i * 1.9; a.sprite('bubble', w.x + Math.cos(y) * (0.3 + w.h * 0.18), w.y + w.h * (0.2 + 0.9 * u), w.z + Math.sin(y) * (0.3 + w.h * 0.18), { size: (0.09 + 0.07 * w.h) * (0.4 + u), k: c.f * (u < 0.9 ? 1 : 0), hot: T('ti_snake').hot, body: T('ti_snake').body }); } if (a.often(10 * c.f)) a.sparks(c.mouth.x, c.mouth.y, c.mouth.z, { n: 2, speed: 1.2, spread: 0.5, dir: { x: 0, y: -1, z: 0 }, hex: 0x9af03a, life: 0.6, size: 0.04, trail: 0.02, floor: c.y }); },
    fire(a, c) { scatter(c, many(a, c, 2.6, 2, 5), 3).forEach((p, i) => a.play(0.02, () => { a.sparks(p.x, c.y + 0.1, p.z, { n: 12, speed: 6.5, spread: 0.32, hex: 0xa4f83e, grav: 13, life: 0.8, size: 0.052, trail: 0.03, floor: c.y, area: 0.25 }); a.smoke('ti_snake', p.x, c.y + 0.3, p.z, 1, 1, 1.2, 1); }, 0.02 + i * 0.03 + lag(c, p.d))); },
    run(a, c) { const k = on(c, 0.75, 0.3); scatter(c, many(a, c, 1.3, 4, 8), 11).forEach((p, i) => { const u = (c.age * 1.5 - lag(c, p.d) * 1.5 + i * 0.31) % 1; if (c.age < lag(c, p.d) + i * 0.04) return; a.sprite('bubble', p.x, c.y + 0.12 + 0.25 * u, p.z, { size: (0.2 + 0.26 * p.q) * (0.25 + 0.75 * ease(u)), k: k * (u < 0.9 ? 1 : 0), seed: i, hot: T('ti_snake').hot, body: T('ti_snake').body }); }); },
  },
  /** Ngọ — lửa phi: dấu móng cháy dưới chân, lúc nổ tường lửa bốc quanh mép vùng. */
  ngo: {
    hold: 0.95,
    wind(a, c) { const w = c.who; a.decal('burn', { x: w.x, y: c.y, z: w.z, r: (0.4 + 0.35 * w.h) * c.f, seed: 3, k: 0.8 * c.f, hot: T('ngo').hot, body: 0x3a1006, heat: 0.9 }); if (a.often(16 * c.f)) a.smoke('fire', w.x + (Math.random() - 0.5) * w.h * 0.5, w.y + w.h * 0.4, w.z + (Math.random() - 0.5) * w.h * 0.5, 1, 0.5, 0.45 + 0.18 * w.h, 0.45); if (a.often(20 * c.f)) a.sparks(w.x, c.y + 0.2, w.z, { n: 1, speed: 2, spread: 0.5, hex: 0xff8a20, grav: -2, life: 0.9, size: 0.024, area: 0.4 }); },
    fire(a, c) { scatter(c, many(a, c, 2.4, 2, 5), 3).forEach((p) => { a.smoke('fire', p.x, c.y + 0.3, p.z, 1, 1.4, 1.2, 0.5); a.sparks(p.x, c.y + 0.2, p.z, { n: 6, speed: 5, spread: 0.4, hex: 0xff9a28, grav: -1, life: 1, size: 0.028, area: 0.4 }); }); },
    run(a, c) { fence(a, c, 'flame', { h: 1.5 * (0.5 + 0.5 * ease(c.age / 0.15)), k: 0.8 * on(c, 0.28, 0.4), hot: T('ngo').hot, body: T('ngo').body }); },
  },
  /** Mùi — băng: hơi tuyết và gai băng tụ quanh thân, lúc nổ tinh thể mọc xoè quanh mép, tuyết phả sát đất. */
  mui: {
    hold: 1.25,
    wind(a, c) { const w = c.who; for (let i = 0; i < 5; i++) { const u = (i / 5) * TAU - a.t * 1.2, r = 0.45 + w.h * 0.3; a.solid('crystal', { x: w.x + Math.cos(u) * r, y: w.y + w.h * 0.3 + 0.1 * Math.sin(a.t * 3 + i), z: w.z + Math.sin(u) * r, s: (0.16 + 0.1 * w.h) * c.f, ry: -u, rz: -0.5, hex: 0x5cb4ec, glow: 0x9fe4ff, heat: 0.8 * c.f }); } if (a.often(9 * c.f)) a.smoke('snow', w.x, w.y + w.h * 0.4, w.z, 1, 0.8, 0.7, 0.8); },
    fire(a, c) { const p = heart(c), R = reach(c); a.smoke('snow', p.x, c.y + 0.35, p.z, 5, 1.4 + R, 1.2, 0.9); a.sparks(p.x, c.y + 0.4, p.z, { n: 18, speed: 4 + R, spread: 0.8, hex: 0xe0f6ff, life: 0.8, size: 0.026, floor: c.y, area: R * 0.5 }); },
    run(a, c) { spikes(a, rim(c, many(a, c, 0.9, 6, 12)).map((p, i) => ({ x: p.x, z: p.z, s: 0.6 + 0.5 * rnd(c.seed, i + 3), at: 0.02 + lag(c, p.d) + 0.04 * rnd(c.seed, i), yaw: p.yaw, lean: -0.42 })), c.age, { kind: 'crystal', hex: 0x4aa6e4, glow: 0x9fe4ff, heat: 0.7, y: c.y, up: 0.08, hold: 0.6, down: 0.4 }); fence(a, c, 'snow', { h: 0.7, k: 0.4 * on(c, 0.25, 0.4), hot: T('mui').hot, body: T('mui').body, lean: 0.4 }); },
  },
  /** Thân — vành kim cô: vành vàng thít vào thân, lúc nổ ba vành vàng bật lên chồng nhau, sàn dội như mặt trống. */
  than: {
    hold: 0.95,
    wind(a, c) { const w = c.who; for (let i = 0; i < 2; i++) { const u = (a.t * 1.7 + i * 0.5) % 1; a.slash('blade', { x: w.x, y: w.y + w.h * (0.25 + 0.4 * i), z: w.z, r: (0.4 + w.h * 0.32) * (1.9 - 0.9 * u), w: 0.2, from: 0, to: TAU, yaw: a.t * 5, head: 1.4, tail: 3, k: 0.9 * c.f * u, seed: i, hot: 0xffdc80, body: 0xf09a10 }); } },
    fire(a, c) { const p = heart(c), R = reach(c); for (let i = 0; i < 2; i++) ripple(a, p, R * (0.9 + 0.35 * i), 0xffc850, T('than').dirt, { secs: 0.4, wait: i * 0.1, heat: 0.9 }); a.sparks(p.x, c.y + 0.3, p.z, { n: 20, speed: 5 + R, spread: 0.6, hex: 0xffd870, life: 0.6, floor: c.y, area: R * 0.5 }); },
    run(a, c) { const lanes = c.k.k === 'strip', R = lanes ? c.w * 0.5 : clamp(reach(c), 0.8, 3), h = heart(c); for (let i = 0; i < 3; i++) { const q = c.age - i * 0.09; if (q <= 0) continue; const u = ease(q / 0.45), p = lanes ? go(c, c.yaw, ((i + 0.5) / 3) * c.len) : h; a.slash('blade', { x: p.x, y: c.y + 0.12 + 1.5 * u, z: p.z, r: R * (1 - 0.12 * i), w: 0.34, from: 0, to: TAU, yaw: c.age * 3 + i, head: 1.4, tail: 3, k: 1 - span(q, 0.32, 0.7), seed: i + 1, hot: 0xffdc80, body: 0xf09a10 }); } },
  },
  /** Dậu — nắng và lông: hào quang sau lưng, lúc nổ tia nắng rọi xiên xuống vùng, lông vàng chao rơi. */
  dau: {
    hold: 1.45,
    wind(a, c) { const w = c.who, p = go(w, w.yaw, -0.25); a.sprite('sun', p.x, w.y + w.h * 0.75, p.z, { size: (0.25 + 0.28 * w.h) * c.f, k: 0.6 * c.f, spin: a.t, seed: 2, hot: T('dau').hot, body: T('dau').body }); },
    fire(a, c) { const p = heart(c), R = reach(c); a.sparks(p.x, c.y + 0.3, p.z, { n: 24, speed: 5 + R, spread: 0.6, hex: 0xffd468, life: 0.8, floor: c.y, area: R * 0.5 }); },
    run(a, c) { const k = on(c, 0.3, 0.4); scatter(c, many(a, c, 2.2, 3, 6), 7).forEach((p, i) => { a.bolt({ x: p.x + 1.1, y: c.y + 4.2, z: p.z + 0.7 }, { x: p.x, y: c.y + 0.05, z: p.z }, { w: 0.24 + 0.12 * p.q, beam: true, k: 0.42 * k, seed: i, hot: 0xfff0b8, body: T('dau').body }); const u = clamp((c.age - 0.08 - i * 0.05) / 1.2); if (u > 0 && u < 1) a.solid('feather', { x: p.x + 0.35 * Math.sin(c.age * 4 + i * 2), y: c.y + 0.08 + 2.2 * (1 - u), z: p.z + 0.25 * Math.cos(c.age * 3 + i), s: 0.75 * (1 - span(u, 0.85, 1)), ry: i * 1.7 + 0.8 * Math.sin(c.age * 4 + i), rz: 0.7 * Math.sin(c.age * 4 + i * 2), hex: i % 2 ? 0xffe6a0 : 0xe8b040, glow: T('dau').hot, heat: 0.7 }); }); },
  },
  /** Tuất — sét trời: tia điện bò trên thân, lúc nổ sét bổ thẳng từ trên xuống từng điểm trong vùng. */
  tuat: {
    hold: 0.75,
    wind(a, c) { const w = c.who, s = Math.floor(a.t * 15); for (let i = 0; i < 3; i++) { const p = (j: number): V3 => ({ x: w.x + (rnd(s + i * 7, j) - 0.5) * (0.6 + w.h * 0.5), y: w.y + w.h * (0.1 + 0.95 * rnd(s + i * 7, j + 1)), z: w.z + (rnd(s + i * 7, j + 2) - 0.5) * (0.6 + w.h * 0.5) }); a.bolt(p(0), p(5), { w: 0.14, jag: 0.35, k: 0.9 * c.f, seed: s + i, hot: T('tuat').hot, body: T('tuat').body }); } },
    fire(a, c) { scatter(c, many(a, c, 3, 2, 4), 3).forEach((p, i) => a.play(0.16, (q) => { const k = 1 - q / 0.16, s = Math.floor(q / 0.04) * 3 + i * 17; a.bolt({ x: p.x + (rnd(s) - 0.5) * 1.6, y: c.y + 7, z: p.z + (rnd(s, 1) - 0.5) * 1.6 }, { x: p.x, y: c.y + 0.05, z: p.z }, { w: 0.3, jag: 0.9, k, seed: s, hot: T('tuat').hot, body: T('tuat').body }); a.sprite('flare', p.x, c.y + 0.25, p.z, { size: 0.9, k: 0.8 * k, hot: T('tuat').hot, body: T('tuat').body }); }, i * 0.05 + lag(c, p.d))); const h = heart(c); a.sparks(h.x, c.y + 0.2, h.z, { n: 18, speed: 7, spread: 0.7, hex: 0x8ac8ff, life: 0.45, trail: 0.03, floor: c.y, area: reach(c) * 0.5 }); },
    run(a, c) { const k = on(c, 0.3, 0.35), s = Math.floor(a.t * 14), pts = scatter(c, 5, s * 0.31); for (let i = 0; i < 4; i++) { const p = pts[i], q = pts[i + 1]; if (Math.hypot(p.x - q.x, p.z - q.z) < 5) a.bolt(at3(p, c.y + 0.08 + 0.3 * rnd(s, i)), at3(q, c.y + 0.08), { w: 0.14, jag: 0.4, k: 0.85 * k, seed: s + i, hot: T('tuat').hot, body: T('tuat').body }); } },
  },
  /** Hợi — nham thạch: thân xì hơi nước, lúc nổ sàn toác đỏ, từng cột nham thạch phụt lên rồi rơi thành giọt. */
  thiet_giac: {
    hold: 1.4,
    wind(a, c) { const w = c.who; a.sprite('glow', w.x, w.y + w.h * 0.45, w.z, { size: (0.35 + 0.35 * w.h) * c.f, k: 0.55 * c.f * (0.8 + 0.2 * Math.sin(a.t * 22)), hot: T('thiet_giac').hot, body: T('thiet_giac').body }); if (a.often(16 * c.f)) { const s = Math.random() < 0.5 ? -1 : 1; a.smoke('steam', w.x, w.y + w.h * 0.7, w.z, 1, 0.3, 0.5 + 0.12 * w.h, 0.5, { x: Math.cos(w.yaw) * s * 3, y: 1.6, z: -Math.sin(w.yaw) * s * 3 }); } },
    fire(a, c) { scatter(c, many(a, c, 2.6, 2, 5), 3).forEach((p, i) => a.play(0.02, () => { a.sparks(p.x, c.y + 0.1, p.z, { n: 14, speed: 8.5, spread: 0.22, hex: 0xff7a18, grav: 15, life: 0.95, size: 0.06, trail: 0.035, floor: c.y, area: 0.2 }); a.smoke('coal', p.x, c.y + 0.3, p.z, 3, 0.7, 1, 0.75, { x: 0, y: 5.5, z: 0 }); a.smoke('smoke', p.x, c.y + 0.7, p.z, 1, 0.8, 1.2, 1.1, { x: 0, y: 2.5, z: 0 }); }, 0.02 + i * 0.04 + lag(c, p.d))); },
    run(a, c) { const k = on(c, 0.55, 0.55), q = { x: c.x, y: c.y, z: c.z, yaw: c.k.k === 'circle' ? c.seed : c.yaw, seed: c.seed + 3, grow: clamp(c.age / 0.18), k, hot: 0xffa630, body: 0x24140e, heat: 1.5 * (0.3 + 0.7 * Math.exp(-c.age * 1.6)) }; if (c.k.k === 'strip') a.decal('crack', { ...q, r: c.w / 2, len: c.len }); else a.decal('crack', { ...q, r: c.r, r0: c.r0 || undefined, arc: c.arc && c.arc < 6.2 ? c.arc : undefined }); scatter(c, many(a, c, 2.6, 2, 5), 3).forEach((p, i) => { const u = (c.age - 0.02 - i * 0.04 - lag(c, p.d)) / 0.42; if (u <= 0 || u >= 1) return; a.sprite('glow', p.x, c.y + 0.15, p.z, { size: 0.9 * (1 - u), k: 0.8 * (1 - u), seed: i, hot: 0xffc860, body: 0xff4a0a }); for (let j = 0; j < 6; j++) { const v = rnd(c.seed + i, j), e = v * TAU + j * 1.57, d = (0.25 + 0.75 * v) * u; a.solid('rock', { x: p.x + Math.cos(e) * d, y: c.y + 0.1 + (2.1 + 1.2 * v) * 4 * u * (1 - u) * 0.62, z: p.z + Math.sin(e) * d, s: (0.09 + 0.09 * v) * (1 - 0.5 * u), rx: u * 9 + j, hex: 0xff9a3c, glow: 0xff5a10, heat: 1.6 * (1 - 0.6 * u) }); } }); },
  },
};

/** Thân quái sáng dần theo nét của ải khi gồng một chiêu không có vùng đánh. */
export function aura(a: Brush, b: BossKind, p: V3, yaw: number, h: number, f: number) {
  SIGN[b].wind(a, { f, age: -0.1, life: 0.3, yaw, y: p.y, x: p.x, z: p.z, r: 1, seed: 1, who: { ...p, yaw, h }, mouth: { x: p.x, y: p.y + h * 0.7, z: p.z } } as Cue);
}
/** Nét riêng nổ quanh một điểm: dùng cho chiêu không có vùng đánh (dựng vách, gọi bầy…). */
export function flourish(a: Brush, b: BossKind, p: V3, r: number) {
  const s = SIGN[b], seed = (Math.abs(p.x * 7.3 + p.z * 3.1) % 97) + 1, k = { k: 'circle' as const, x: p.x, z: p.z, r };
  const c: Cue = { id: 0, s: { shape: k } as unknown as Cue['s'], k, i: 0, seed, f: 1, age: 0, life: 0.3, y: p.y, x: p.x, z: p.z, yaw: 0, r, r0: 0, arc: 0, len: 0, w: 0, who: { x: p.x, y: p.y, z: p.z, yaw: 0, h: 1.6 }, mouth: p };
  s.fire(a, c); a.play(s.hold, (q) => { c.age = q; s.run(a, c); });
}

/** Tâm và tầm của một đòn tay: ngang ngực quái. */
const hand = (c: Cue) => ({ x: c.x, y: c.who.y + clamp(c.who.h * 0.55, 0.4, 1.3), z: c.z });
const cut = (c: Cue, secs = 0.12) => ease(c.age / secs) * 1.12;
/** Lúc vung tay: đốm sáng ở miệng hoặc tay báo trước. */
const glint = (b: BossKind) => (a: Brush, c: Cue) => a.sprite('glow', c.mouth.x, c.mouth.y, c.mouth.z, { size: 0.16 + 0.42 * c.f, k: 0.75 * c.f, hot: T(b).hot, body: T(b).body });

/** Đòn đánh thường: mười hai kiểu, mỗi ải một kiểu, đều quét đúng tầm tay của luật. */
export const SWING: Record<BossKind, Show> = {
  /** Vuốt ma: vệt gió xanh, một hồn bám theo đầu vuốt. */
  ty_rat: { hold: 0.55, warn: glint('ty_rat'), run(a, c) { const o = hand(c), t = T('ty_rat'), u = clamp(c.age / 0.16), k = fade(c.age, 0.01, 0.12, 0.3), an = c.yaw + c.arc / 2 - c.arc * u, p = go(c, an, c.r * 0.8); a.slash('gust', { ...o, r: c.r, w: 0.95, from: c.arc / 2, to: -c.arc / 2, yaw: c.yaw, roll: 0.25, head: u * 1.1, tail: 1, k: 0.9 * k, seed: c.seed, hot: t.hot, body: t.body }); a.sprite('soul', p.x, o.y, p.z, { size: 0.5, k, seed: c.seed, dir: { x: Math.cos(an), y: 0.1, z: -Math.sin(an) }, hot: t.hot, body: t.body }); } },
  /** Húc đá: một cung đất nặng, đá vụn hất tới. */
  suu: { hold: 0.6, warn: glint('suu'), fire(a, c) { const p = go(c, c.yaw, c.r * 0.6); debris(a, at3(p, c.y + 0.2), { n: 5, kind: 'rock', hex: 0x6a6054, speed: 3.4, up: 3.6, size: 0.2, yaw: c.yaw, spread: 1.6, life: 0.9, floor: c.y }); a.smoke('dust', p.x, c.y + 0.25, p.z, 3, 2, 0.9, 0.6); }, run(a, c) { const o = hand(c), t = T('suu'); a.slash('gust', { ...o, y: c.y + 0.45, r: c.r, w: 1.15, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: -0.12, head: cut(c, 0.17), tail: 1.1, k: 0.95 * fade(c.age, 0.01, 0.14, 0.25), seed: c.seed, hot: 0xffe2b0, body: 0xb08a56 }); a.decal('shock', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: c.r, arc: c.arc, seed: c.seed, grow: ease(c.age / 0.25), k: 0.7 * (1 - span(c.age, 0.2, 0.5)), hot: t.hot, body: t.dirt, heat: 0.6 }); } },
  /** Vuốt hổ: ba vệt đỏ song song. */
  dan: { hold: 0.5, warn: glint('dan'), run(a, c) { const o = hand(c), s = rnd(c.seed) < 0.5 ? 1 : -1; for (let i = -1; i <= 1; i++) a.slash('blade', { ...o, y: o.y + i * 0.2, r: c.r - Math.abs(i) * 0.12, w: 0.24, from: (-s * c.arc) / 2, to: (s * c.arc) / 2, yaw: c.yaw, roll: s * 0.5, head: cut(c, 0.1), tail: 0.9, k: 0.95 * fade(c.age - 0.012 * (i + 1), 0.01, 0.1, 0.24), seed: i + 3, hot: 0xff8a68, body: 0xe00a18 }); } },
  /** Trăng đôi: hai lưỡi khuyết bắt chéo nhau. */
  mao: { hold: 0.5, warn: glint('mao'), run(a, c) { const o = hand(c), t = T('mao'), k = fade(c.age, 0.01, 0.1, 0.25); for (const s of [-1, 1]) a.slash('blade', { ...o, r: c.r, w: 0.34, from: (-s * c.arc) / 2, to: (s * c.arc) / 2, yaw: c.yaw, roll: s * 0.75, head: cut(c, 0.12), tail: 1, k, seed: s + 2, hot: 0xffffff, body: t.body }); const p = go(c, c.yaw, c.r * 0.75); a.sprite('moon', p.x, o.y, p.z, { size: 0.42, k: 0.9 * k, spin: c.age * 14, hot: 0xffffff, body: t.body }); } },
  /** Vảy phạt: lưỡi đồng dày, vảy bật ra ở cuối đường. */
  hac_long_dia_tam: { hold: 0.55, warn: glint('hac_long_dia_tam'), fire(a, c) { const p = go(c, c.yaw - c.arc * 0.4, c.r * 0.8); a.play(0.02, () => debris(a, { x: p.x, y: hand(c).y, z: p.z }, { n: 4, kind: 'scale', hex: 0xc8923a, glow: T('hac_long_dia_tam').hot, heat: 1, speed: 3.4, up: 3, size: 0.2, life: 0.8, floor: c.y }), 0.1); }, run(a, c) { const o = hand(c), t = T('hac_long_dia_tam'); a.slash('blade', { ...o, r: c.r, w: 0.9, from: c.arc / 2, to: -c.arc / 2, yaw: c.yaw, roll: -0.2, head: cut(c, 0.14), tail: 1, k: 0.85 * fade(c.age, 0.01, 0.1, 0.26), seed: c.seed, hot: t.hot, body: t.body }); a.slash('flame', { ...o, r: c.r * 0.92, w: 0.5, from: c.arc / 2, to: -c.arc / 2, yaw: c.yaw, roll: -0.2, head: cut(c, 0.18), tail: 1.1, k: 0.5 * fade(c.age, 0.03, 0.1, 0.26), seed: c.seed + 1, hot: t.hot, body: t.body }); } },
  /** Đớp nanh: hàm trên hàm dưới khép lại, nọc bắn. */
  ti_snake: { hold: 0.55, warn: glint('ti_snake'), fire(a, c) { const p = go(c, c.yaw, c.r * 0.7); a.sparks(p.x, hand(c).y, p.z, { n: 12, speed: 4.5, spread: 0.8, hex: 0xa4f83e, grav: 12, life: 0.6, size: 0.045, trail: 0.03, floor: c.y }); }, run(a, c) { const o = hand(c), p = go(c, c.yaw, c.r * 0.66), shut = ease(c.age / 0.09), k = 1 - span(c.age, 0.2, 0.5), t = T('ti_snake'); for (const s of [-1, 1]) for (const e of [-1, 1]) { const q = go(p, c.yaw, 0, e * 0.24); a.solid('fang', { x: q.x, y: o.y + s * (0.62 - 0.5 * shut), z: q.z, s: [0.7 * k, -s * 0.62 * k, 0.7 * k], ry: c.yaw, hex: 0xf0f6d0, glow: t.hot, heat: 1 }); } a.slash('blade', { ...o, r: c.r, w: 0.4, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: cut(c, 0.1), tail: 1.4, k: 0.6 * fade(c.age, 0.01, 0.08, 0.25), seed: c.seed, hot: t.hot, body: t.body }); } },
  /** Đá hậu: cung lửa hất từ dưới lên, tàn bay. */
  ngo: { hold: 0.55, warn: glint('ngo'), fire(a, c) { const p = go(c, c.yaw, c.r * 0.7); a.sparks(p.x, c.y + 0.5, p.z, { n: 12, speed: 5, spread: 0.5, hex: 0xff9a28, grav: -1, life: 0.8, size: 0.026 }); a.smoke('fire', p.x, c.y + 0.5, p.z, 2, 1.4, 0.8, 0.4); }, run(a, c) { const o = hand(c), t = T('ngo'), k = fade(c.age, 0.01, 0.12, 0.28); a.slash('flame', { ...o, r: c.r, w: 1, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: 0.95, head: cut(c, 0.15), tail: 1, k, seed: c.seed, hot: t.hot, body: t.body }); } },
  /** Vả băng: gió tuyết phạt ngang, gai băng nhú theo đường tay. */
  mui: { hold: 0.7, warn: glint('mui'), run(a, c) { const o = hand(c), t = T('mui'); a.slash('gust', { ...o, r: c.r, w: 0.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: 0.15, head: cut(c, 0.14), tail: 1, k: 0.9 * fade(c.age, 0.01, 0.12, 0.25), seed: c.seed, hot: 0xffffff, body: 0x9ad4f4 }); spikes(a, Array.from({ length: 5 }, (_, i) => ({ ...go(c, c.yaw - c.arc / 2 + ((i + 0.5) / 5) * c.arc, c.r * 0.82), s: 0.42 + 0.2 * rnd(c.seed, i), at: 0.02 + i * 0.022, yaw: c.yaw, lean: -0.4 })), c.age, { kind: 'crystal', hex: 0xa8dcf6, glow: t.hot, heat: 0.8, y: c.y, up: 0.05, hold: 0.25, down: 0.3 }); } },
  /** Đâm gậy: một luồng vàng thẳng, vành bật ở đầu gậy. */
  than: { hold: 0.5, warn: glint('than'), run(a, c) { const o = hand(c), t = { hot: 0xffdc80, body: 0xf09a10 }, k = fade(c.age, 0.01, 0.1, 0.25), e = go(c, c.yaw, c.r * 0.98), u = ease(c.age / 0.3); a.bolt(o, { x: e.x, y: o.y, z: e.z }, { w: 0.2, beam: true, k, reach: clamp(c.age / 0.05), seed: c.seed, hot: t.hot, body: t.body, solid: 0.3 }); a.slash('blade', { x: e.x, y: o.y, z: e.z, r: 0.25 + 0.5 * u, w: 0.14, from: 0, to: TAU, yaw: c.yaw, pitch: Math.PI / 2, head: 1.4, tail: 3, k, seed: 2, hot: t.hot, body: t.body }); a.slash('blade', { ...o, r: c.r, w: 0.4, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, head: cut(c, 0.12), tail: 1, k: 0.6 * k, seed: c.seed, hot: t.hot, body: t.body }); } },
  /** Chém cánh: ba lông thép xoè theo vệt sáng. */
  dau: { hold: 0.55, warn: glint('dau'), run(a, c) { const o = hand(c), t = T('dau'), k = 1 - span(c.age, 0.14, 0.42), u = ease(c.age / 0.14); for (let i = 0; i < 4; i++) { const y = c.yaw + (0.5 - ((i + 0.5) / 4)) * c.arc * u, p = go(c, y, c.r * 0.62); a.solid('feather', { x: p.x, y: o.y, z: p.z, s: [1.5 * k, k, 1.15 * k * u + 0.01], ry: y, hex: 0xffe9b0, glow: t.hot, heat: 1.4 }); } a.slash('blade', { ...o, r: c.r, w: 0.5, from: c.arc / 2, to: -c.arc / 2, yaw: c.yaw, head: cut(c, 0.12), tail: 1, k: 0.8 * k, seed: c.seed, hot: t.hot, body: t.body }); } },
  /** Táp điện: vệt chớp, tia nối từ miệng tới hai đầu vệt. */
  tuat: { hold: 0.45, warn: glint('tuat'), run(a, c) { const o = hand(c), t = T('tuat'), k = fade(c.age, 0.01, 0.1, 0.22), s = Math.floor(a.t * 24); a.slash('volt', { ...o, r: c.r, w: 0.8, from: -c.arc / 2, to: c.arc / 2, yaw: c.yaw, roll: 0.2, head: cut(c, 0.1), tail: 1, k, seed: c.seed, hot: t.hot, body: t.body }); for (const e of [-0.42, 0.05, 0.42]) { const p = go(c, c.yaw + e * c.arc, c.r * 0.95); a.bolt(c.mouth, { x: p.x, y: c.y + 0.3, z: p.z }, { w: 0.2, jag: 0.4, k: 0.9 * k, seed: s + e * 9, hot: t.hot, body: t.body }); } } },
  /** Bổ xẻng: nhát chém dọc nặng, chỗ chạm toác đỏ và phụt lửa. */
  thiet_giac: { hold: 0.75, warn: glint('thiet_giac'), fire(a, c) { const p = go(c, c.yaw, c.r * 0.72); a.play(0.02, () => { a.sparks(p.x, c.y + 0.1, p.z, { n: 14, speed: 6.5, spread: 0.45, hex: 0xff8a20, grav: 13, life: 0.7, size: 0.045, trail: 0.03, floor: c.y }); a.smoke('coal', p.x, c.y + 0.3, p.z, 2, 1.2, 0.9, 0.7); }, 0.08); }, run(a, c) { const o = hand(c), t = T('thiet_giac'), p = go(c, c.yaw, c.r * 0.72); crescent(a, 'flame', { x: o.x, y: c.y + 0.2, z: o.z }, c.yaw, c.r, { hot: t.hot, body: t.body, k: 0.9 * fade(c.age, 0.02, 0.1, 0.26), w: 0.8, arc: 1.6, seed: c.seed }); a.decal('crack', { x: p.x, y: c.y, z: p.z, yaw: c.seed, r: c.r * 0.5, seed: c.seed, grow: clamp((c.age - 0.06) / 0.1), k: 1 - span(c.age, 0.35, 0.75), hot: 0xffa630, body: 0x24140e, heat: 1.4 * Math.exp(-c.age * 2) }); } },
};
