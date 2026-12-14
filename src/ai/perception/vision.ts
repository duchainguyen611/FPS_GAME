import { lineOfSight, type AABB, type Vec3 } from '../../world/collision';
import { VISION } from '../config';

export interface SightResult { dist: number; offDeg: number }

/**
 * Bot ở mắt `eye` nhìn theo `yaw` có thấy địch đứng ở `feet` (cao `height`) không (§3.1):
 * nón ngang 100°, xa tối đa `maxDist`, tia dò tới đầu / ngực / hông. Mọi hộp va chạm đều che
 * tầm nhìn (kể cả thùng gỗ đạn xuyên được); `smoke(a, b)` trả về true nếu khói chắn.
 */
export function seeEnemy(
  boxes: AABB[], eye: Vec3, yaw: number, feet: Vec3, height: number, maxDist: number,
  smoke: (a: Vec3, b: Vec3) => boolean = () => false,
): SightResult | null {
  const dx = feet.x - eye.x, dz = feet.z - eye.z;
  const dist = Math.hypot(dx, dz);
  if (dist > Math.min(maxDist, VISION.maxDist)) return null;
  let off = Math.atan2(-dx, -dz) - yaw;
  off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  if (dist > 2.5 && off > (VISION.fovDeg / 2) * Math.PI / 180) return null;
  for (const fy of [height - 0.12, height * 0.65, height * 0.45]) {
    const p = { x: feet.x, y: feet.y + fy, z: feet.z };
    if (lineOfSight(boxes, eye, p) && !smoke(eye, p)) return { dist, offDeg: off * 180 / Math.PI };
  }
  return null;
}

/**
 * Mắt `eye` nhìn theo `yaw` có thấy điểm `p` không (vật nằm dưới đất như quả bom rơi): cùng nón ngang và tầm xa như
 * thấy địch (VISION), một tia dò thẳng tới điểm, tường / khói chắn thì không thấy.
 */
export function seePoint(
  boxes: AABB[], eye: Vec3, yaw: number, p: Vec3,
  smoke: (a: Vec3, b: Vec3) => boolean = () => false,
): boolean {
  const dx = p.x - eye.x, dz = p.z - eye.z, dist = Math.hypot(dx, dz);
  if (dist > VISION.maxDist) return false;
  let off = Math.atan2(-dx, -dz) - yaw;
  off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
  if (dist > 1.5 && off > (VISION.fovDeg / 2) * Math.PI / 180) return false;
  return lineOfSight(boxes, eye, p) && !smoke(eye, p);
}
