import { LOOKS, MADE, RISE, type Device, type DeviceLook } from '../devices';
import { FLY } from '../deviceModelsMyth';
import type { BossKind } from '../zodiac';
import { BOSS_ART } from './boss';
import { debris, ripple, TAU } from './acts';
import { clamp, rnd, span, type Brush, type V3 } from './kit';

/** Món boss vừa phóng, vừa đùn hay vừa giật rơi chạm tới nơi; `rise`, `lock`: máy móc của sân bắt đầu trồi, trồi xong khớp vào chỗ. Bộ tiếng nghe theo loại món. */
export type MakeBeat = 'go' | 'hit' | 'tug' | 'rise' | 'lock';
export interface MakeHost {
  /** Boss đang đứng đâu (không có: món vừa nạp khi vào giữa trận). */ maker: (V3 & { yaw: number }) | null; kind: BossKind | null;
  ground(x: number, z: number): number; shake(at: V3, k: number): void; sound(look: DeviceLook, beat: MakeBeat, at: V3): void;
}
/** Cao độ thanh dưới của cầu băng tải sân Khỉ: chỗ móc xích mắc vào, chỗ thùng quặng rơi ra. */
const BEAM = 12.05;
const DUST = 0xa58d6c, SOIL = 0x6b5138, ICE = 0xbfe9ff, COLD = 0x7fd0f0, MOON = 0xb08aff, PALE = 0xe6dcff, GOLD = 0xffc860, EMBER = 0xff8a3a, VENOM = 0x9fd86a, STEEL = 0xffd9a0, WOOD = 0x8a6238;
type Act = (a: Brush, d: Device, s: number, on: (at: number) => boolean, h: MakeHost, from: V3) => void;

/** Vệt chạy ngầm dưới sàn từ chân boss tới chỗ món mọc lên: nứt dần theo đầu vệt, đầu vệt tung bụi. */
function trail(a: Brush, d: Device, s: number, from: V3, h: MakeHost, secs: number, draw: (x: number, y: number, z: number) => void, o: { kind: 'crack' | 'frost'; hot: number; body: number; heat: number; r: number }) {
  const k = clamp(s / secs), dx = d.x - from.x, dz = d.z - from.z, len = Math.hypot(dx, dz) || 1, yaw = Math.atan2(-dx, -dz), y = h.ground(from.x, from.z);
  if (s < 0 || s > secs + 1.1) return;
  a.decal(o.kind, { x: from.x, y, z: from.z, yaw, r: o.r, len, seed: d.id, grow: k, k: 1 - span(s, secs + 0.3, secs + 1.1), hot: o.hot, body: o.body, heat: o.heat, n: 1 });
  if (k < 1) { const x = from.x + dx * k, z = from.z + dz * k; draw(x, h.ground(x, z), z); }
}
const ice: Act = (a, d, s, on, h, from) => {
  const at = { x: d.x, y: h.ground(d.x, d.z), z: d.z };
  if (on(0)) { ripple(a, from, 3.4, ICE, COLD, { heat: 0.9 }); a.smoke('snow', from.x, from.y + 0.3, from.z, 10, 3.5, 1.3, 0.8); h.shake(from, 0.3); h.sound(d.look, 'go', from); }
  trail(a, d, s, from, h, 0.45, (x, y, z) => { a.smoke('snow', x, y + 0.2, z, 2, 1.6, 0.9, 0.6); if (a.often(40)) a.sparks(x, y + 0.1, z, { n: 3, speed: 3, spread: 0.5, dir: { x: 0, y: 1, z: 0 }, hex: ICE, size: 0.03, life: 0.45, area: 0.3, floor: y }); }, { kind: 'frost', hot: ICE, body: COLD, heat: 0.7, r: 0.75 });
  if (on(0.45)) { debris(a, at, { n: 9, kind: 'crystal', hex: 0xa8dcf0, glow: ICE, heat: 0.5, speed: 3.2, up: 5, size: 0.14, life: 1.1 }); ripple(a, at, 1.9, ICE, COLD, { heat: 1 }); a.smoke('snow', at.x, at.y + 0.5, at.z, 8, 2.4, 1.2, 0.9); h.sound(d.look, 'hit', at); }
};
/** Luồng trăng từ chuông đuôi mèo quệt tới, bóng hiện ra ở đầu luồng. */
const shade: Act = (a, d, s, on, h, from) => {
  const q = { x: d.x, y: d.y + 1.9, z: d.z }, p = { x: from.x, y: from.y + 3.4, z: from.z };
  if (on(0)) { a.sparks(p.x, p.y, p.z, { n: 18, speed: 4, spread: 1, hex: MOON, size: 0.03, life: 0.5 }); h.sound(d.look, 'go', p); }
  if (s >= 0 && s < 0.5) a.bolt(p, q, { w: 0.34 * (1 - span(s, 0.3, 0.5)), beam: true, reach: clamp(s / 0.3), k: 0.9 * (1 - span(s, 0.32, 0.5)), hot: PALE, body: MOON, seed: d.id });
  if (s > 0.25 && s < 0.95) a.sprite('ring', q.x, q.y, q.z, { size: 0.8 + 3.4 * span(s, 0.25, 0.9), k: 0.8 * (1 - span(s, 0.45, 0.95)), hot: PALE, body: MOON });
  if (on(0.3)) { a.sparks(q.x, q.y, q.z, { n: 26, speed: 4.5, spread: 1, hex: PALE, size: 0.03, life: 0.7, grav: -1, area: 0.7 }); h.sound(d.look, 'hit', q); }
};
const ACT: Partial<Record<DeviceLook, Act>> = {
  // Chuột nện hai chân trước: luồng đất chạy ngầm rồi đội lên thành mô
  mound(a, d, s, on, h, from) {
    const at = { x: d.x, y: h.ground(d.x, d.z), z: d.z };
    if (on(0)) { ripple(a, from, 3.2, DUST, SOIL, { heat: 0.3 }); a.smoke('dust', from.x, from.y + 0.3, from.z, 10, 3.6, 1.5, 0.9); h.shake(from, 0.4); h.sound('mound', 'go', from); }
    trail(a, d, s, from, h, 0.45, (x, y, z) => { a.smoke('dust', x, y + 0.2, z, 2, 1.8, 1.1, 0.8); if (a.often(26)) debris(a, { x, y, z }, { n: 2, hex: SOIL, speed: 1.6, up: 4, size: 0.12, life: 0.8 }); }, { kind: 'crack', hot: 0x3a2a1c, body: SOIL, heat: 0.2, r: 0.9 });
    if (on(0.45)) { debris(a, at, { n: 14, hex: SOIL, speed: 3.4, up: 6.5, size: 0.17, life: 1.3, area: 0.7 }); a.smoke('dust', at.x, at.y + 0.5, at.z, 9, 2.8, 1.6, 1); h.sound('mound', 'hit', at); }
  },
  hotvalve: ice, crystal: ice, crystalHigh: ice, mirror: shade, bellshadow: shade,
  // Rắn hất vỏ lột: vỏ bay vòng cung, rơi bịch xuống đất
  shell(a, d, s, on, h, from) {
    const at = { x: d.x, y: h.ground(d.x, d.z), z: d.z };
    if (on(0)) h.sound('shell', 'go', from);
    if (s > 0 && s < 0.72) { const u = s / 0.72, k = 1 - u; a.smoke('ti_snake', d.x + (from.x - d.x) * k, d.y + (from.y - d.y + 1.6) * k + 9 * u * k + 0.5, d.z + (from.z - d.z) * k, 1, 0.5, 0.8, 0.6); }
    if (on(0.72)) { ripple(a, at, 2.6, VENOM, DUST, { heat: 0.4 }); a.smoke('dust', at.x, at.y + 0.3, at.z, 9, 3.2, 1.4, 0.9); debris(a, at, { n: 7, kind: 'scale', hex: 0xb9c48a, speed: 3, up: 4, size: 0.13, life: 1.1 }); h.shake(at, 0.25); h.sound('shell', 'hit', at); }
  },
  // Gà quạt cánh: lông đồng bay cắm phập vào bệ đá
  feather(a, d, s, on, h, from) {
    const tip = { x: d.x, y: d.y + 1.2, z: d.z };
    if (on(0)) { a.sparks(from.x, from.y + 3, from.z, { n: 20, speed: 7, spread: 0.6, dir: { x: d.x - from.x, y: 0.5, z: d.z - from.z }, hex: GOLD, size: 0.032, life: 0.5, area: 0.8 }); h.sound('feather', 'go', from); }
    if (s > 0 && s < FLY) { const u = s / FLY, k = 1 - u; a.sparks(d.x + (from.x - d.x) * k, d.y + 1.12 + (from.y - d.y + 2.6) * k + 2.4 * u * k, d.z + (from.z - d.z) * k, { n: 2, speed: 1, spread: 1, hex: EMBER, size: 0.03, life: 0.35 }); }
    if (on(FLY)) { a.sparks(tip.x, tip.y, tip.z, { n: 22, speed: 5.5, spread: 0.8, hex: GOLD, size: 0.03, life: 0.55, floor: d.y + 0.02 }); debris(a, tip, { n: 5, hex: 0x8a7458, speed: 2.2, up: 3, size: 0.07, life: 0.9, floor: d.y }); h.sound('feather', 'hit', tip); }
  },
  // Khỉ quăng móc mắc vào dầm cầu: toé lửa, bụi gỉ rơi; xích bung xuống rồi giật căng
  hook(a, d, _s, on, h) {
    const top = { x: d.x, y: d.y + BEAM, z: d.z };
    if (on(0.68)) { a.sparks(top.x, top.y, top.z, { n: 34, speed: 6.5, spread: 0.9, hex: STEEL, size: 0.034, life: 0.9, floor: d.y + 0.02 }); a.smoke('dust', top.x, top.y - 0.2, top.z, 7, 1.8, 1.3, 1.2); debris(a, top, { n: 7, hex: 0x6a5a4a, speed: 1.6, up: 0.6, size: 0.1, life: 1.9, area: 0.9, floor: h.ground(d.x, d.z) }); h.sound('hook', 'go', top); }
    if (on(0.94)) { h.shake({ x: d.x, y: d.y, z: d.z }, 0.2); a.smoke('dust', top.x, top.y - 0.3, top.z, 4, 1.4, 1.2, 1.2); }
    if (on(1.22)) h.sound('hook', 'tug', { x: d.x, y: d.y + 3, z: d.z });
  },
  // Khỉ nện sân: cầu băng tải rung, bụi rơi cả dải, thùng quặng nứt rơi bịch xuống
  crackbox(a, d, _s, on, h, from) {
    const top = { x: d.x, y: d.y + BEAM, z: d.z }, at = { x: d.x, y: h.ground(d.x, d.z), z: d.z };
    if (on(0.06)) { ripple(a, from, 4, DUST, SOIL, { heat: 0.3 }); h.shake(from, 0.45); h.sound('crackbox', 'go', from); for (let i = -2; i < 3; i++) a.smoke('dust', top.x + i * 2.2, top.y - 0.2, top.z + (rnd(d.id, i + 5) - 0.5) * 1.6, 3, 0.8, 1.2, 1.5); debris(a, top, { n: 8, hex: 0x7a6650, speed: 1.4, up: 0.4, size: 0.1, life: 1.9, area: 2, floor: at.y }); }
    if (on(0.95)) { ripple(a, at, 2.8, DUST, SOIL, { heat: 0.3 }); a.smoke('dust', at.x, at.y + 0.3, at.z, 12, 3.8, 1.6, 1); debris(a, at, { n: 9, kind: 'plate', hex: WOOD, speed: 4, up: 4.5, size: 0.13, life: 1.2, area: 0.8 }); h.shake(at, 0.5); h.sound('crackbox', 'hit', at); }
  },
};
/** Máy móc của sân trồi từ nền lên: nền nứt, đất đá bật ra quanh chân, bụi cuộn theo từng nhịp nhô, lên hết thì khớp cái cạch và toé lửa theo màu của ải. */
function rise(a: Brush, d: Device, s: number, on: (at: number) => boolean, h: MakeHost) {
  const T = h.kind ? BOSS_ART[h.kind].tone : null, r = Math.max(0.55, LOOKS[d.look].r), y = h.ground(d.x, d.z), at = { x: d.x, y, z: d.z }, dirt = T?.dirt ?? SOIL, hot = T?.hot ?? GOLD, low = LOOKS[d.look].y1 < 0.35;
  a.decal('crack', { x: d.x, y, z: d.z, yaw: d.id, r: r + 0.9, seed: d.id, grow: span(s, 0, 0.35), k: 1 - span(s, RISE + 0.3, RISE + 1.4), hot, body: dirt, heat: 0.9 * (1 - span(s, 0.3, RISE + 0.2)) });
  if (on(0)) { a.smoke('dust', d.x, y + 0.15, d.z, 7, 2.4, 1.2, 0.9); debris(a, at, { n: 7, hex: dirt, speed: 2.2, up: 4.2, size: 0.11, life: 1.1, area: r }); h.shake(at, 0.16); h.sound(d.look, 'rise', at); }
  if (s < RISE) for (let i = a.often(26); i > 0; i--) { const q = Math.random() * TAU; a.smoke('dust', d.x + Math.sin(q) * r, y + 0.1, d.z + Math.cos(q) * r, 1, 0.9, 0.8, 0.7); }
  if (on(RISE * 0.55)) { debris(a, at, { n: low ? 4 : 8, hex: dirt, speed: 2.6, up: 4.8, size: 0.1, life: 1, area: r }); a.smoke('dust', d.x, y + 0.2, d.z, 5, 2.2, 1.1, 0.8); }
  if (on(RISE)) { ripple(a, at, r + 1.1, hot, dirt, { heat: 1, secs: 0.45 }); a.sparks(d.x, y + 0.12, d.z, { n: 20, speed: 3.6, spread: 0.85, dir: { x: 0, y: 1, z: 0 }, hex: hot, size: 0.028, life: 0.6, area: r, floor: y + 0.02 }); h.sound(d.look, 'lock', at); }
}
/** Hiệu ứng lúc boss tự tay làm ra đạo cụ của nó. Tính theo mốc `born` nên máy chủ và máy khách ra cùng một cảnh. */
export class MakeArt {
  private past = new Map<number, { born: number; s: number; from: V3 }>();
  private grown = new Map<number, { up: number; s: number }>();
  reset() { this.past.clear(); this.grown.clear(); }
  update(a: Brush, list: readonly Device[], t: number, h: MakeHost) {
    for (const d of list) {
      if (d.up !== undefined) {
        const s = t - d.up; let g = this.grown.get(d.id); if (!g || Math.abs(g.up - d.up) > 0.3) this.grown.set(d.id, g = { up: d.up, s: s > 0.3 ? 99 : -9 });
        if (g.s < RISE + 1.5) { const was = g.s; g.s = s; if (s >= 0) rise(a, d, s, (at) => was < at && s >= at, h); }
      }
      if (d.born === undefined) { this.past.delete(d.id); continue; }
      const act = ACT[d.look], s = t - d.born, end = (MADE[d.look] ?? 0) + 1.5; if (!act) continue;
      let p = this.past.get(d.id);
      // Mốc gửi qua mạng lệch nhau vài phần nghìn giây: chưa phải lần làm mới.
      if (!p || Math.abs(p.born - d.born) > 0.3) this.past.set(d.id, p = { born: d.born, s: s > 0.3 ? end : -9, from: { x: d.x, y: d.y, z: d.z } });
      if (p.s >= end) continue;
      if (p.s < 0 && h.maker) { const m = h.maker, f = 1.8; p.from.x = m.x - Math.sin(m.yaw) * f; p.from.y = h.ground(m.x, m.z); p.from.z = m.z - Math.cos(m.yaw) * f; }
      const was = p.s; p.s = s; if (s < 0) continue;
      act(a, d, s, (at) => was < at && s >= at, h, p.from);
    }
    for (const l of [this.past, this.grown]) for (const id of l.keys()) if (!list.some((d) => d.id === id)) l.delete(id);
  }
}
