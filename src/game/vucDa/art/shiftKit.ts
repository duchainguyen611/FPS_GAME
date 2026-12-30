import type { Brush, V3 } from './kit';

/** Chỗ và lúc diễn một màn chuyển pha. */
export interface Spot extends V3 { yaw: number; /** Pha vừa sang: 1 hoặc 2. */ p: number; seed: number }
/** Một màn chuyển pha: tụ lực, bùng, tan. */
export interface Shift {
  /** Giây hình mới lộ ra. */ at: number;
  /** Cả màn dài bao nhiêu giây; mặc định {@link SHIFT_SECS}. */ secs?: number;
  /** Mỗi khung trước khi bùng: `u` 0…1, `s` giây. */ pull(a: Brush, c: Spot, u: number, s: number): void;
  /** Một lần lúc bùng. */ burst(a: Brush, c: Spot): void;
  /** Mỗi khung sau khi bùng: `q` giây kể từ lúc bùng. */ glow?(a: Brush, c: Spot, q: number): void;
}
/** Cả màn dài hơn lúc biến hình một chút để tan êm. */
export const SHIFT_SECS = 2.4;
/** Màn cuối tan chậm hơn, nhưng hết trước khi boss kịp ra đòn đầu tiên của pha mới. */
export const LAST_SECS = 2.7;

/** Điểm quanh thân: hướng `yaw`, cách tâm `r`, cao `y`. */
export const by = (c: Spot, yaw: number, r: number, y: number): V3 => ({ x: c.x - Math.sin(yaw) * r, y: c.y + y, z: c.z - Math.cos(yaw) * r });
/** Gọi `fn` đúng một lần sau `wait` giây. */
export const once = (a: Brush, wait: number, fn: () => void) => { let done = false; a.play(0.4, () => { if (!done) { done = true; fn(); } }, wait); };
/** Góc đặt một khối dài theo trục X nằm từ `p` tới `q`, kèm độ dài đoạn. */
export const lay = (p: V3, q: V3) => { const x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, L = Math.max(1e-4, Math.hypot(x, y, z)); return { L, ry: Math.atan2(-z, x), rz: Math.asin(y / L) }; };
