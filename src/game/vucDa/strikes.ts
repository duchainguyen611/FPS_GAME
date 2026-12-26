import type { NavGrid } from '../../world/nav';
import { inRoom } from '../../world/kheVong/layout';
import { SHRIMP } from './config';

/** Vùng đánh đã khoá (mục 13): hình học thuần, dùng chung cho máy chủ, bot, hiệu ứng báo đòn và test. yaw = 0 nhìn về −Z. */
export type Shape =
  | { k: 'circle'; x: number; z: number; r: number }
  | { k: 'fan'; x: number; z: number; r: number; yaw: number; arc: number }
  | { k: 'strip'; x: number; z: number; yaw: number; len: number; w: number }
  /** Mặt sàn ngập của nhà bơm: đứng trên đảo khô thì an toàn. */
  | { k: 'flood'; stage: number }
  /** Cả sân, trừ chỗ khuất sau vật cản so với điểm phát (Nhật thực). */
  | { k: 'all'; stage: number };

export interface Strike {
  id: number; src: string; shape: Shape;
  /** Lúc bắt đầu báo, lúc bắt đầu gây sát thương, lúc thôi gây. */
  start: number; fire: number; until: number;
  dmg: number;
  /** Quái ra đòn (id), −1: boss. */
  owner: number;
  hits: Set<number>;
  /** Điểm phát: vật cản giữa điểm này và người thì không trúng. */
  from?: { x: number; y: number; z: number };
  /** Dải đang quét (cú lao): chỉ đoạn [a, b] dọc dải gây sát thương ở nhịp này. */
  sweep?: [number, number];
  /** Chỉ là dấu báo, sát thương do nơi khác tính. */
  mark?: boolean;
}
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
export function inside(s: Shape, x: number, z: number, y = 0, pad = 0): boolean {
  switch (s.k) {
    case 'circle': return Math.hypot(x - s.x, z - s.z) < s.r + pad;
    case 'fan': {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d >= s.r + pad) return false;
      if (d < 0.6 + pad) return true;
      return Math.abs(wrap(yawTo(x - s.x, z - s.z) - s.yaw)) < s.arc / 2 + Math.asin(Math.min(1, pad / d));
    }
    case 'strip': { const p = along(s, x, z); return p.a > -pad && p.a < s.len + pad && Math.abs(p.b) < s.w / 2 + pad; }
    case 'flood': return y < SHRIMP.dry && inRoom(s.stage, x, z);
    case 'all': return inRoom(s.stage, x, z);
  }
}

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
