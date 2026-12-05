import { lineOfSight, type AABB, type Vec3 } from '../../world/collision';
import { SOUND } from '../config';

/** Loại âm thanh bot nghe được (§3.2). */
export type SoundKind = 'step' | 'land' | 'shot' | 'reload' | 'plant' | 'defuse' | 'pin' | 'nade';

export interface HeardSound {
  /** Vị trí ước lượng (sai hướng ±15°, sai khoảng cách ±25%) — không bao giờ là vị trí thật. */
  pos: Vec3;
  /** Khoảng cách ước lượng. */
  dist: number;
  /** Có tường chắn (nghe bị nhỏ đi). */
  muffled: boolean;
}

/** Bán kính nghe thực tế khi có / không có vật chắn. */
export function effectiveRadius(radius: number, muffled: boolean) {
  return muffled ? radius * SOUND.wallFactor : radius;
}

/**
 * Người nghe ở `ear` có nghe thấy âm thanh phát ra ở `src` (bán kính `radius`) không.
 * Trả về vị trí ƯỚC LƯỢNG theo hướng và khoảng cách có sai số, hoặc null nếu không nghe thấy.
 */
export function hear(boxes: AABB[], ear: Vec3, src: Vec3, radius: number, rnd: () => number = Math.random): HeardSound | null {
  if (radius <= 0) return null;
  const dx = src.x - ear.x, dz = src.z - ear.z;
  const dist = Math.hypot(dx, dz);
  if (dist > radius) return null;
  const muffled = !lineOfSight(boxes, ear, { x: src.x, y: src.y + 1, z: src.z });
  if (dist > effectiveRadius(radius, muffled)) return null;
  const bearing = Math.atan2(dz, dx) + (rnd() * 2 - 1) * SOUND.dirErrDeg * Math.PI / 180;
  const d = dist * (1 + (rnd() * 2 - 1) * SOUND.distErr);
  return { pos: { x: ear.x + Math.cos(bearing) * d, y: src.y, z: ear.z + Math.sin(bearing) * d }, dist: d, muffled };
}

/** Chỉ kiểm tra nghe được hay không (không cần vị trí ước lượng). */
export function canHear(boxes: AABB[], ear: Vec3, src: Vec3, radius: number): boolean {
  const dist = Math.hypot(src.x - ear.x, src.z - ear.z);
  if (dist > radius) return false;
  if (dist <= radius * SOUND.wallFactor) return true;
  return lineOfSight(boxes, ear, { x: src.x, y: src.y + 1, z: src.z });
}

/** Trạng thái di chuyển quyết định có tiếng bước chân không. */
export interface Gait { onGround: boolean; speed: number; walking: boolean; crouch: number }

/** Bán kính tiếng bước chân: chạy thì 25 m; đi chậm (Shift), ngồi, đứng yên thì không có tiếng (§3.2). */
export function footstepRadius(g: Gait): number {
  return g.onGround && g.speed > 3 && !g.walking && g.crouch < 0.5 ? SOUND.step : 0;
}
