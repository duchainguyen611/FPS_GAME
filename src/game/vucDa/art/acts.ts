import * as THREE from 'three';
import type { Puff } from '../breath';
import { waveAt, type Shape, type Strike } from '../strikes';
import type { Skill } from '../zodiac';
import { clamp, ease, fade, rnd, span, type Brush, type DecalKind, type RGB, type SlashKind, type V3, type WallKind } from './kit';
import type { SolidKind } from './solids';

/**
 * Các động tác dựng sẵn để ghép thành một chiêu: phủ sàn, gai mọc, đá văng, vật rơi, vành sóng, xích…
 * Mọi thứ tính từ vùng đánh thật của luật, nên hiệu ứng tới đâu thì đòn trúng tới đó.
 */
export interface Cue {
  readonly id: number; readonly s: Strike; readonly k: Shape;
  /** Thứ tự của vùng này trong lượt chiêu (0…). */ readonly i: number;
  /** Số riêng 0…1000 của vùng: hai máy cùng ra một hình. */ readonly seed: number;
  /** 0…1: báo tới đâu; giây từ lúc nổ (âm: chưa nổ); số giây còn gây sát thương. */ f: number; age: number; life: number;
  /** Cao độ sàn. */ y: number;
  /** Hình học của vùng, thiếu thì 0: gốc, hướng, bán kính ngoài / trong, góc mở, dài, rộng. */ readonly x: number; readonly z: number; readonly yaw: number; readonly r: number; readonly r0: number; readonly arc: number; readonly len: number; readonly w: number;
  /** Kẻ ra đòn (vị trí mới nhất đọc được): gốc thân, hướng, cao. */ who: { x: number; y: number; z: number; yaw: number; h: number };
  /** Miệng của kẻ ra đòn. */ mouth: V3;
}
/** Một chiêu: `warn` mỗi khung lúc báo, `fire` một lần lúc nổ, `run` mỗi khung từ lúc nổ tới hết `hold` giây (hoặc hết sát thương nếu dài hơn). */
export interface Show { warn?(a: Brush, c: Cue): void; fire?(a: Brush, c: Cue): void; run?(a: Brush, c: Cue): void; hold?: number }
export type Kit = Partial<Record<Skill, Show>>;
/** Chất của một boss: phần nóng, thân sáng, đất đá, khói mềm, khối văng. */
export interface Tone { hot: RGB; body: RGB; dirt: RGB; puff: Puff; bit: SolidKind; bitHex: RGB }

export const TAU = Math.PI * 2;
/** Điểm cách p `a` mét theo hướng yaw, lệch phải `b` mét. */
export const go = (p: { x: number; z: number }, yaw: number, a: number, b = 0) => { const s = Math.sin(yaw), c = Math.cos(yaw); return { x: p.x - s * a + c * b, z: p.z - c * a - s * b }; };
export const at3 = (p: { x: number; z: number }, y: number): V3 => ({ x: p.x, y, z: p.z });
/** Boss lao 14 m/s: phần dải mũi đã đi qua. */
export const dashK = (c: Cue) => clamp((c.age * 14 + 2) / Math.max(1, c.len));

export interface ZoneOpt { hot: RGB; body: RGB; grow?: number; k?: number; heat?: number; n?: number; pad?: number }
/** Phủ một lớp vết lên đúng vùng đánh. */
export function zone(a: Brush, c: Cue, kind: DecalKind, o: ZoneOpt) {
  const p = o.pad ?? 0, q = { x: c.x, y: c.y, z: c.z, yaw: c.yaw, seed: c.seed, grow: o.grow, k: o.k, hot: o.hot, body: o.body, heat: o.heat, n: o.n };
  if (c.k.k === 'strip') a.decal(kind, { ...q, r: c.w / 2 + p, len: c.len });
  else if (c.k.k === 'fan') a.decal(kind, { ...q, r: c.r + p, arc: c.arc });
  else if (c.k.k === 'ring') a.decal(kind, { ...q, r: c.r + p, r0: Math.max(0, c.r0 - p), arc: c.arc >= TAU - 0.01 ? undefined : c.arc });
  else if (c.k.k === 'circle') a.decal(kind, { ...q, yaw: c.seed, r: c.r + p });
}
/** Rãnh vuốt cào dọc giữa vùng (quạt, vòng cũng dùng được). */
export function rake(a: Brush, c: Cue, o: { hot: RGB; body: RGB; grow: number; k: number; heat: number; n?: number; yaw?: number; wide?: number; len?: number }) {
  if (c.k.k === 'strip') { a.decal('claw', { x: c.x, y: c.y, z: c.z, yaw: c.yaw, r: (o.wide ?? c.w * 0.92) / 2, len: c.len, seed: c.seed, grow: o.grow, k: o.k, hot: o.hot, heat: o.heat, body: o.body, n: o.n ?? 4 }); return; }
  const fan = c.k.k === 'fan' || c.k.k === 'ring', yaw = o.yaw ?? c.yaw, l = o.len ?? (fan ? c.r - 0.4 : c.r * 1.9), p = fan ? go(c, yaw, 0.4) : go(c, yaw, -l / 2);
  a.decal('claw', { x: p.x, y: c.y, z: p.z, yaw, r: (o.wide ?? c.r * 1.1) / 2, len: l, seed: c.seed + yaw, grow: o.grow, k: o.k, hot: o.hot, heat: o.heat, body: o.body, n: o.n ?? 4 });
}
/** Điểm rải đều trong vùng; `d` 0…1: gần gốc trước, xa sau. */
export function scatter(c: Cue, n: number, salt = 0): { x: number; z: number; d: number; q: number }[] {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = rnd(c.seed + salt, i * 2 + 1), v = rnd(c.seed + salt, i * 2 + 2);
    if (c.k.k === 'strip') { const d = (i + 0.2 + u * 0.6) / n; out.push({ ...go(c, c.yaw, d * c.len, (v - 0.5) * c.w * 0.8), d, q: v }); continue; }
    const arc = c.arc || TAU, turn = c.k.k === 'circle' || arc >= TAU - 0.01, an = turn ? i * 2.399963 + u : c.yaw - arc / 2 + arc * (((i * 0.618034) % 1) * 0.9 + 0.05), r = Math.sqrt(c.r0 * c.r0 + (c.r * c.r * 0.86 - c.r0 * c.r0) * ((i + 0.3 + v * 0.5) / n));
    out.push({ x: c.x - Math.sin(an) * r, z: c.z - Math.cos(an) * r, d: r / Math.max(0.1, c.r), q: v });
  }
  return out;
}

export interface Spike { x: number; z: number; s: number; at: number; yaw?: number; lean?: number; wide?: number }
/** Gai, lưỡi đá, tinh thể: chọc lên khỏi đất, đứng một lúc rồi thụt xuống. */
export function spikes(a: Brush, list: Spike[], age: number, o: { kind: SolidKind; hex: RGB; glow?: RGB; heat?: number; y: number; up?: number; hold: number; down?: number; /** Chỉ chân nung đỏ, ngọn nguội sẫm. */ root?: boolean }) {
  const up = o.up ?? 0.13, down = o.down ?? 0.45;
  list.forEach((p, i) => {
    const q = age - p.at; if (q <= 0 || q > up + o.hold + down) return;
    const k = Math.min(1, q / up), over = q < up ? k * (1.35 - 0.35 * k) : 1 + 0.12 * Math.exp(-(q - up) * 14) * Math.cos((q - up) * 40), h = Math.min(1.25, over) * (1 - span(q, up + o.hold, up + o.hold + down)), w = p.s * (p.wide ?? 1) * (0.55 + 0.45 * Math.min(1, h));
    a.solid(o.kind, { x: p.x, y: o.y - 0.05, z: p.z, s: [w, p.s * Math.max(0.01, h), w], ry: p.yaw ?? rnd(i, p.x) * TAU, rx: p.lean ?? 0, hex: o.hex, tone: 0.72 + 0.5 * rnd(p.x + i, p.z), glow: o.glow, heat: (o.root ? -1 : 1) * (o.heat ?? 1) * (o.root ? 0.45 + 0.9 * Math.exp(-q * 2.5) : 0.14 + 1.3 * Math.exp(-q * 4.5)) });
  });
}
/** Mảnh vỡ văng theo đường ném, chạm đất nằm lại rồi co mất. */
export function debris(a: Brush, p: V3, o: { n: number; kind?: SolidKind; hex: RGB; glow?: RGB; heat?: number; speed: number; up: number; size: number; life?: number; yaw?: number; spread?: number; area?: number; floor?: number }) {
  const n = Math.ceil(o.n * (a.calm ? 0.5 : 1)), life = o.life ?? 1.5, seed = p.x * 3.1 + p.z * 7.7 + a.t, floor = o.floor ?? p.y, kind = o.kind ?? 'rock', G = 15;
  const it = Array.from({ length: n }, (_, i) => { const an = o.yaw === undefined ? rnd(seed, i) * TAU : o.yaw + (rnd(seed, i) - 0.5) * (o.spread ?? 1), v = o.speed * (0.35 + 0.65 * rnd(seed, i + 40)), vy = o.up * (0.45 + 0.55 * rnd(seed, i + 80)), r = (o.area ?? 0.3) * rnd(seed, i + 120), y = p.y + 0.15; return { x: p.x - Math.sin(an) * r, z: p.z - Math.cos(an) * r, y, vx: -Math.sin(an) * v, vz: -Math.cos(an) * v, vy, land: (vy + Math.sqrt(vy * vy + 2 * G * Math.max(0.05, y - floor))) / G, s: o.size * (0.4 + 0.8 * rnd(seed, i + 160) ** 2), w: (rnd(seed, i + 200) - 0.5) * 16 }; });
  a.play(life, (age) => { const gone = 1 - span(age, life * 0.62, life); for (const b of it) { const u = Math.min(age, b.land), sl = age > b.land ? 0.25 * (1 - Math.exp(-(age - b.land) * 6)) : 0; a.solid(kind, { x: b.x + b.vx * (u + sl * 0.5), y: Math.max(floor + b.s * 0.25, b.y + b.vy * u - 0.5 * G * u * u), z: b.z + b.vz * (u + sl * 0.5), s: b.s * gone, rx: b.w * u, ry: b.w * 0.6 * u, hex: o.hex, tone: 0.75 + 0.03 * Math.abs(b.w) * 1.9, glow: o.glow, heat: (o.heat ?? 1) * Math.exp(-age * 2.2) }); } });
}
/** Vành đất / năng lượng chạy ra từ điểm chạm. */
export function ripple(a: Brush, p: V3, r: number, hot: RGB, body: RGB, o: { secs?: number; heat?: number; n?: number; arc?: number; yaw?: number; wait?: number } = {}) {
  const T = o.secs ?? 0.5; a.play(T, (q) => a.decal('shock', { x: p.x, y: p.y, z: p.z, yaw: o.yaw, r, arc: o.arc, seed: p.x + p.z, grow: ease(q / T), k: 1 - span(q, T * 0.45, T), hot, body, heat: o.heat ?? 1, n: o.n ?? 0.8 }), o.wait);
}
/** Chỗ chạm: chớp gọn, vành chạy ra, tia lửa, khói, mảnh văng. `R`: bán kính vùng đánh. */
export function boom(a: Brush, p: V3, R: number, t: Tone, o: { bits?: number; sparks?: number; smoke?: number; flash?: number; up?: number; size?: number; ring?: boolean } = {}) {
  if (o.ring !== false) ripple(a, p, R * 1.35, t.hot, t.dirt);
  const F = o.flash ?? 1; if (F) a.play(0.17, (q) => { const k = 1 - q / 0.17; a.sprite('flare', p.x, p.y + 0.5, p.z, { size: R * F * (0.55 + 0.35 * (1 - k)), k: k * 0.8, hot: t.hot, body: t.body, spin: p.x }); });
  if (o.sparks !== 0) a.sparks(p.x, p.y + 0.2, p.z, { n: o.sparks ?? 26, speed: 6 + R * 1.6, spread: 0.72, hex: t.body, size: 0.032, life: 0.75, area: R * 0.45, floor: p.y + 0.02, trail: 0.055 });
  if (o.smoke !== 0) a.smoke(t.puff, p.x, p.y + 0.3, p.z, o.smoke ?? 9, 1.2 + R * 0.75, 0.7 + R * 0.28, 0.95);
  if (o.bits !== 0) debris(a, p, { n: o.bits ?? 9, kind: t.bit, hex: t.bitHex, glow: t.body, heat: 0.7, speed: 2 + R * 1.3, up: o.up ?? 7, size: o.size ?? 0.34, area: R * 0.5 });
}
/** Cao độ của vật đang rơi: treo ở h, rơi trong `lead` giây cuối, chạm đất đúng lúc nổ. */
export const fall = (c: Cue, h: number, lead = 0.38) => { const u = clamp(1 + c.age / lead); return h * (1 - u * u); };
/** Các cung liền của vành sóng (đã trừ khe): hướng giữa, góc mở; R là bán kính lúc này. */
export function arcs(c: Cue): { R: number; list: { yaw: number; arc: number }[] } {
  const k = c.k; if (k.k !== 'wave') return { R: c.r, list: [{ yaw: 0, arc: TAU }] };
  const R = waveAt(k, c.age), half = Math.asin(Math.min(1, k.gw / 2 / Math.max(0.1, R))), g = k.gaps.map((v) => ((v % TAU) + TAU) % TAU).sort((p, q) => p - q);
  return { R, list: g.map((v, i) => { const e = i + 1 < g.length ? g[i + 1] : g[0] + TAU, arc = e - v - 2 * half; return { yaw: v + half + arc / 2, arc }; }).filter((q) => q.arc > 0.05) };
}
/** Điểm chia đều theo cung, cách nhau khoảng `gap` mét. */
export function along(c: Cue, gap: number, max: number, draw: (x: number, z: number, yaw: number, i: number) => void, shift = 0) {
  const { R, list } = arcs(c), total = list.reduce((s, q) => s + q.arc, 0), step = Math.max(gap / Math.max(0.5, R), total / max); let i = 0;
  for (const q of list) { const n = Math.max(1, Math.floor(q.arc / step)); for (let j = 0; j < n; j++) { const u = (j + 0.5 + (shift % 1)) / n; if (u > 1) continue; const y = q.yaw - q.arc / 2 + q.arc * u; draw(c.x - Math.sin(y) * R, c.z - Math.cos(y) * R, y, i++); } }
}
/** Vành sóng: màn đứng theo chất, vết sàn đúng bề rộng vành. */
export function wave(a: Brush, c: Cue, o: { wall: WallKind; floor: DecalKind; hot: RGB; body: RGB; h: number; heat?: number; floorHex?: RGB; lean?: number; k?: number }) {
  const w = c.w, { R, list } = arcs(c), k = (o.k ?? 1) * fade(c.age, 0.12, c.life - 0.25, 0.3);
  for (const q of list) {
    a.wall(o.wall, { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r: R, arc: q.arc, h: o.h, lean: o.lean ?? 0.25, k, seed: c.seed + q.yaw, hot: o.hot, heat: o.heat, body: o.body });
    a.decal(o.floor, { x: c.x, y: c.y, z: c.z, yaw: q.yaw, r: R + w / 2, r0: Math.max(0, R - w * 0.9), arc: q.arc, seed: c.seed, k, hot: o.hot, heat: o.heat ?? 1, body: o.floorHex ?? o.body });
  }
}
/** Lưỡi năng lượng hình trăng khuyết dựng đứng, bay theo hướng yaw. */
export function crescent(a: Brush, kind: SlashKind, p: V3, yaw: number, r: number, o: { hot: RGB; body: RGB; k?: number; w?: number; seed?: number; roll?: number; arc?: number }) {
  const h = (o.arc ?? 2.3) / 2; a.slash(kind, { x: p.x, y: p.y, z: p.z, r, w: o.w ?? r * 0.42, from: -h, to: h, yaw, roll: o.roll ?? Math.PI / 2, head: 1.12, tail: 2.4, k: o.k, seed: o.seed, hot: o.hot, body: o.body });
}
const _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
/** Xích căng giữa hai điểm, võng xuống `sag` mét. */
export function chain(a: Brush, p: V3, q: V3, o: { hex: RGB; glow?: RGB; heat?: number; s?: number; sag?: number; max?: number }) {
  const s = o.s ?? 0.3, L = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), n = Math.min(o.max ?? 26, Math.max(2, Math.round(L / (s * 0.86)))); _q.setFromUnitVectors(UP, _a.set(q.x - p.x, q.y - p.y, q.z - p.z).normalize());
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n; a.solid('link', { x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u - (o.sag ?? 0) * 4 * u * (1 - u), z: p.z + (q.z - p.z) * u, s: s * Math.max(1, L / n / (s * 0.95)), q: new THREE.Quaternion().copy(_q).multiply(_w.setFromAxisAngle(UP, i % 2 ? Math.PI / 2 : 0)), hex: o.hex, glow: o.glow, heat: o.heat }); }
}
/** Khói bám dọc dải tại đoạn mũi đòn vừa đi qua. */
export function trail(a: Brush, c: Cue, what: Puff, k: number, rate: number, size: number, life = 0.9, up = 0) { for (let n = a.often(rate); n > 0; n--) { const p = go(c, c.yaw, Math.max(0, k * c.len - Math.random() * 1.5), (Math.random() - 0.5) * c.w * 0.8); a.smoke(what, p.x, c.y + 0.25, p.z, 1, 1.2, size, life, up ? { x: 0, y: up, z: 0 } : undefined); } }
/** Tia lửa lấm tấm bay lên khắp vùng, càng gần nổ càng dày: dấu hiệu đang tích lực. */
export function simmer(a: Brush, c: Cue, hex: RGB, rate: number, up = 1.6) { for (let n = a.often(rate * (0.3 + c.f)); n > 0; n--) { const p = scatter(c, 1, Math.floor(Math.random() * 1e4))[0]; if (c.k.k === 'strip') Object.assign(p, go(c, c.yaw, Math.random() * c.len, (Math.random() - 0.5) * c.w)); a.sparks(p.x, c.y + 0.05, p.z, { n: 1, speed: up, spread: 0.2, hex, grav: -0.6, drag: 0.6, life: 0.8, size: 0.022, trail: 0.08 }); } }
/** Năng lượng hút về một điểm trên thân boss lúc gồng. */
export function gather(a: Brush, p: V3, R: number, hex: RGB, rate: number) { for (let n = a.often(rate); n > 0; n--) { const u = Math.random() * TAU, v = Math.random() * 1.6 - 0.5, x = Math.cos(u) * Math.cos(v) * R, y = Math.sin(v) * R, z = Math.sin(u) * Math.cos(v) * R; a.sparks(p.x + x, p.y + y, p.z + z, { n: 1, speed: R * 2.2, spread: 0, dir: { x: -x, y: -y, z: -z }, hex, grav: 0, drag: 1.4, life: 0.5, size: 0.03, trail: 0.12 }); } }
export { clamp, ease, fade, rnd, span };
