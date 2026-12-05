import { yawTo } from '../core/math';
import { GRENADE_RULES, simulateGrenade } from '../game/grenadePhysics';
import type { GrenadeId } from '../game/weapons';
import type { AABB, Vec3 } from '../world/collision';

/** Cách ném: góc ngắm (hướng bay thật), lực ném 0..1, điểm nổ dự kiến. */
export interface ThrowSolution {
  yaw: number;
  /** Góc ngẩng của hướng bay (game cộng thêm 0.06 rad so với tâm ngắm). */
  pitch: number;
  strength: number;
  land: Vec3;
  err: number;
  /** Thời gian bay tới lúc nổ / khói bung / bén lửa (giây). */
  time: number;
}

/** Thông số ném của game: tốc độ = MIN + RANGE × lực, lựu bay ra từ mắt + 0.35 m theo hướng ném. */
export const THROW = { min: 4, range: 15, offset: 0.35, pitchBias: 0.06 };

const G = GRENADE_RULES.gravity;

function evalVel(boxes: AABB[], type: GrenadeId, eye: Vec3, vx: number, vy: number, vz: number, target: Vec3): ThrowSolution | null {
  const speed = Math.hypot(vx, vy, vz);
  const strength = (speed - THROW.min) / THROW.range;
  if (strength < -0.001 || strength > 1.001) return null;
  const dx = vx / speed, dy = vy / speed, dz = vz / speed;
  const origin = { x: eye.x + dx * THROW.offset, y: eye.y + dy * THROW.offset, z: eye.z + dz * THROW.offset };
  const res = simulateGrenade(type, origin, { x: vx, y: vy, z: vz }, boxes);
  if (!res) return null;
  const p = res.pos;
  const h = Math.hypot(p.x - target.x, p.z - target.z);
  // Lựu chớp nổ trên không: cao hơn dự kiến một chút vẫn lóa được
  const err = type === 'luuChop' ? h + Math.abs(p.y - target.y) * 0.3 : h + Math.abs(p.y - target.y) * 0.5;
  return { yaw: yawTo(dx, dz), pitch: Math.asin(dy), strength: Math.min(1, Math.max(0, strength)), land: { ...p }, err, time: res.time };
}

/** Vận tốc để lựu tới đúng target sau đúng T giây (bỏ qua va chạm). */
function velForTime(eye: Vec3, target: Vec3, T: number) {
  return { x: (target.x - eye.x) / T, y: (target.y - eye.y + 0.5 * G * T * T) / T, z: (target.z - eye.z) / T };
}

/** Vận tốc với tốc độ cho trước để rơi đúng target (đường thấp hoặc cầu vồng). */
function velForSpeed(eye: Vec3, target: Vec3, v: number, high: boolean) {
  const dx = target.x - eye.x, dz = target.z - eye.z;
  const D = Math.hypot(dx, dz);
  if (D < 0.3) return null;
  const dy = target.y - eye.y;
  const disc = v ** 4 - G * (G * D * D + 2 * dy * v * v);
  if (disc < 0) return null;
  const th = Math.atan((v * v + (high ? 1 : -1) * Math.sqrt(disc)) / (G * D));
  const hv = v * Math.cos(th);
  return { x: (dx / D) * hv, y: v * Math.sin(th), z: (dz / D) * hv };
}

/**
 * Tìm cách ném lựu từ mắt (eye) tới target. Lựu chớp: nổ trên không gần target;
 * lựu nổ: tới target đúng lúc nổ; khói / cháy: rơi rồi dừng ở target.
 * Mỗi phương án được kiểm tra bằng mô phỏng thật (nảy tường, lăn), rồi chỉnh lại 2 lần.
 * Trả về null nếu không có cách nào sai lệch dưới tol mét.
 */
export function solveThrow(boxes: AABB[], eye: Vec3, target: Vec3, type: GrenadeId, tol = 2.5): ThrowSolution | null {
  let best: ThrowSolution | null = null;
  let bestRetry: ((aim: Vec3) => ThrowSolution | null) | null = null;
  const consider = (s: ThrowSolution | null, retry: (aim: Vec3) => ThrowSolution | null) => {
    if (s && (!best || s.err < best.err)) { best = s; bestRetry = retry; }
  };

  if (type === 'luuChop' || type === 'luuNo') {
    // Lựu chớp: thử cả đường bay cao (nổ trên đầu khu, vượt qua mái nhà)
    const lifts = type === 'luuChop' ? [0, 3, 6] : [0];
    for (const T of [GRENADE_RULES.fuse, 1.35, 1.1]) {
      for (const lift of lifts) {
        const run = (aim: Vec3) => { const v = velForTime(eye, { x: aim.x, y: aim.y + lift, z: aim.z }, T); return evalVel(boxes, type, eye, v.x, v.y, v.z, target); };
        consider(run(target), run);
      }
    }
  }
  if (type !== 'luuChop') {
    for (const strength of [1, 0.75, 0.5, 0.28]) {
      const v = THROW.min + THROW.range * strength;
      for (const high of [false, true]) {
        const run = (aim: Vec3) => { const u = velForSpeed(eye, aim, v, high); return u ? evalVel(boxes, type, eye, u.x, u.y, u.z, target) : null; };
        consider(run(target), run);
      }
    }
  }
  // Chỉnh: lệch bao nhiêu thì ngắm bù ngược lại bấy nhiêu
  for (let i = 0; i < 2 && best && bestRetry && (best as ThrowSolution).err > 0.6; i++) {
    const b = best as ThrowSolution;
    const aim = { x: target.x + (target.x - b.land.x), y: target.y, z: target.z + (target.z - b.land.z) };
    const s = (bestRetry as (aim: Vec3) => ThrowSolution | null)(aim);
    if (s && s.err < b.err) best = s;
  }
  const r = best as ThrowSolution | null;
  return r && r.err <= tol ? r : null;
}
