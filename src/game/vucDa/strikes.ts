import type { NavGrid } from '../../world/nav';
import { inRoom } from '../../world/kheVong/layout';

/** Vùng đánh đã khoá: hình học thuần, dùng chung cho máy chủ, bot, hiệu ứng báo đòn và test. yaw = 0 nhìn về −Z. */
export type Shape =
  | { k: 'circle'; x: number; z: number; r: number }
  | { k: 'fan'; x: number; z: number; r: number; yaw: number; arc: number }
  | { k: 'strip'; x: number; z: number; yaw: number; len: number; w: number }
  /** Vành khuyên từ r0 tới r1, chỉ phần lệch hướng yaw dưới arc / 2 (arc = 2π: đủ vòng; r0 = 0: đĩa khuyết). */
  | { k: 'ring'; x: number; z: number; r0: number; r1: number; yaw: number; arc: number }
  /** Vành rộng w chạy từ bán kính a tới b trong `secs` giây, chừa các khe rộng gw theo hướng gaps. */
  | { k: 'wave'; x: number; z: number; a: number; b: number; secs: number; w: number; gaps: number[]; gw: number }
  /** Cả sân, trừ chỗ khuất sau vật cản so với điểm phát (chiêu trú). */
  | { k: 'all'; stage: number };

export interface Strike {
  id: number; src: string; shape: Shape;
  /** Lúc bắt đầu báo, lúc bắt đầu gây sát thương, lúc thôi gây. */
  start: number; fire: number; until: number;
  dmg: number;
  /** Nhịp chưa khoá: vùng còn trôi theo mục tiêu tới lúc này. */
  lock?: number;
  /** Quái ra đòn (id), −1: boss. */
  owner: number;
  hits: Set<number>;
  /** Điểm phát: vật cản giữa điểm này và người thì không trúng. */
  from?: { x: number; y: number; z: number };
  /** Dải đang quét (cú lao): chỉ đoạn [a, b] dọc dải gây sát thương ở nhịp này. */
  sweep?: [number, number];
  /** Chỉ là dấu báo, sát thương do nơi khác tính. */
  mark?: boolean;
  /** Trúng thì đi chậm; đòn đánh thường (không kèm hiệu ứng của chiêu). */
  slow?: boolean; melee?: boolean;
}
/** Một chỗ trên mặt sàn. */
export interface P2Like { x: number; z: number }
export const fwd = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const yawTo = (dx: number, dz: number) => Math.atan2(-dx, -dz);
export const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
export const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Toạ độ dọc / ngang của điểm so với dải. */
export function along(s: { x: number; z: number; yaw: number }, x: number, z: number) {
  const f = fwd(s.yaw), dx = x - s.x, dz = z - s.z;
  return { a: dx * f.x + dz * f.z, b: -dx * f.z + dz * f.x };
}
/** Điểm (x, z) ở độ cao y có nằm trong vùng không; `pad` > 0: nới vùng ra. */
export function inside(s: Shape, x: number, z: number, _y = 0, pad = 0): boolean {
  switch (s.k) {
    case 'circle': return Math.hypot(x - s.x, z - s.z) < s.r + pad;
    case 'fan': {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d >= s.r + pad) return false;
      if (d < 0.6 + pad) return true;
      return Math.abs(wrap(yawTo(x - s.x, z - s.z) - s.yaw)) < s.arc / 2 + Math.asin(Math.min(1, pad / d));
    }
    case 'strip': { const p = along(s, x, z); return p.a > -pad && p.a < s.len + pad && Math.abs(p.b) < s.w / 2 + pad; }
    case 'ring': {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d <= s.r0 - pad || d >= s.r1 + pad) return false;
      return s.arc >= Math.PI * 2 || d < 0.3 || Math.abs(wrap(yawTo(x - s.x, z - s.z) - s.yaw)) < s.arc / 2 + Math.asin(Math.min(1, pad / d));
    }
    case 'wave': {
      const d = Math.hypot(x - s.x, z - s.z);
      return d > Math.min(s.a, s.b) - s.w / 2 - pad && d < Math.max(s.a, s.b) + s.w / 2 + pad && !inGap(s, x, z, pad);
    }
    case 'all': return inRoom(s.stage, x, z);
  }
}
/** Đang đứng trong một khe của sóng (cách mép khe hơn `pad`). */
export function inGap(s: Extract<Shape, { k: 'wave' }>, x: number, z: number, pad = 0): boolean {
  return s.gaps.some((yaw) => { const p = along({ x: s.x, z: s.z, yaw }, x, z); return p.a > 0 && Math.abs(p.b) < s.gw / 2 - pad; });
}
/** Bán kính vành sóng ở `dt` giây sau khi phát. */
export const waveAt = (s: Extract<Shape, { k: 'wave' }>, dt: number) => s.a + (s.b - s.a) * Math.min(1, Math.max(0, dt / s.secs));
/** Vùng đang gây sát thương ở đúng nhịp này có trúng điểm không: sóng chỉ trúng chỗ vành đang chạy tới, cú lao chỉ trúng đoạn đang quét. */
export function strikes(s: Strike, x: number, z: number, t: number): boolean {
  if (!inside(s.shape, x, z)) return false;
  if (s.shape.k === 'wave') return Math.abs(Math.hypot(x - s.shape.x, z - s.shape.z) - waveAt(s.shape, t - s.fire)) < s.shape.w / 2 + 0.25;
  if (s.sweep && s.shape.k === 'strip') { const a = along(s.shape, x, z).a; return a >= s.sweep[0] && a <= s.sweep[1]; }
  return true;
}
/** Dời / xoay một vùng (nhịp đi theo người chưa khoá). */
export const moved = <T extends Shape>(s: T, x: number, z: number): T => ({ ...s, x, z });

export interface Way { x: number; z: number; d: number }
/**
 * Đường ngắn nhất ra khỏi mọi vùng trong `shapes` từ (x, y, z), thử 24 hướng, chỉ nhận đường đi bộ được.
 * null: không có lối ra trong 16 m. d = 0: đang ở chỗ an toàn.
 */
export function escape(nav: NavGrid, at: { x: number; y: number; z: number }, shapes: Shape[], pad = 0.55): Way | null {
  const bad = (x: number, z: number) => shapes.some((s) => inside(s, x, z, at.y, pad));
  if (!bad(at.x, at.z)) return { x: at.x, z: at.z, d: 0 };
  let best: Way | null = null;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
    for (let d = 0.5; d <= 16 && (!best || d < best.d); d += 0.5) {
      const x = at.x + dx * d, z = at.z + dz * d;
      if (!nav.isFree(x, z, at.y)) { if (d > 1) break; continue; }
      if (bad(x, z)) continue;
      if (nav.walkable(at.x, at.z, x, z, at.y, at.y) || d <= 1) best = { x, z, d };
      break;
    }
  }
  return best;
}
