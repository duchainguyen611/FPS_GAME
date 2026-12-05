import { lineOfSight, type AABB, type Vec3 } from '../../world/collision';
import { NADE_SAFETY } from '../config';
import type { GrenadeId } from '../../game/weapons';

/** Đồng đội cần bảo vệ khi ném lựu: vị trí chân, mắt và hướng nhìn (yaw, 0 = nhìn về −Z). */
export interface Mate {
  pos: Vec3;
  eye: Vec3;
  yaw: number;
}

/** Lựu nổ / lửa: điểm rơi không được cách đồng đội dưới 6 m (§8.4). */
export function lethalSafe(land: Vec3, mates: Mate[]): boolean {
  return mates.every((m) => Math.hypot(m.pos.x - land.x, m.pos.z - land.z) >= NADE_SAFETY.lethalRadius);
}

/** Đồng đội này có bị lóa nếu chớp nổ ở `burst` không: trong nón nhìn và không bị che. */
export function wouldBlind(boxes: AABB[], burst: Vec3, m: Mate): boolean {
  const dx = burst.x - m.eye.x, dz = burst.z - m.eye.z;
  const d = Math.hypot(dx, dz);
  if (d > NADE_SAFETY.flashRadius) return false;
  // Hướng nhìn (yaw = 0 → −Z): (−sin, −cos)
  const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
  const cos = d < 1e-3 ? 1 : (dx * fx + dz * fz) / d;
  if (cos < Math.cos(NADE_SAFETY.flashConeDeg * Math.PI / 180)) return false;
  return lineOfSight(boxes, m.eye, burst);
}

/** Lựu chớp: không đồng đội nào ở gần đang nhìn thẳng vào điểm nổ mà không bị che. */
export function flashSafe(boxes: AABB[], burst: Vec3, mates: Mate[]): boolean {
  return !mates.some((m) => wouldBlind(boxes, burst, m));
}

/** Kiểm tra an toàn chung cho một quả lựu sắp ném (khói thì luôn an toàn). */
export function nadeSafe(boxes: AABB[], type: GrenadeId, land: Vec3, mates: Mate[]): boolean {
  if (type === 'luuChop') return flashSafe(boxes, land, mates);
  if (type === 'luuNo' || type === 'luuChay') return lethalSafe(land, mates);
  return true;
}
