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
export const THROW = {
  min: 4, range: 15, offset: 0.35, pitchBias: 0.06,
  comfyPitch: 40 * (Math.PI / 180),   // ném dốc hơn góc này bị phạt khi chọn đường ném
  maxPitch: 65 * (Math.PI / 180),     // không bao giờ ném dốc hơn góc này
  comfyDown: 25 * (Math.PI / 180),    // ném chúi xuống quá góc này bị phạt (đập đất cho lăn trông kỳ)
  minPitch: -55 * (Math.PI / 180),    // chỉ chúi hẳn xuống khi thả từ trên cao
  // Chỉ chỉnh tiếp vài phương án tốt nhất sau lần thử đầu (mỗi lần chỉnh là một lần mô phỏng bay đủ: chỉnh hết ~14 phương
  // án × 4 lần thì một lần tính tốn tới chục ms, game khựng)
  refineTop: 4,
};
const pitchOk = (p: number) => p <= THROW.maxPitch && p >= THROW.minPitch;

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

/** Vận tốc ném theo góc th (rad) để rơi đúng target (bỏ qua va chạm). */
function velForAngle(eye: Vec3, target: Vec3, th: number) {
  const dx = target.x - eye.x, dz = target.z - eye.z;
  const D = Math.hypot(dx, dz);
  if (D < 0.3) return null;
  const c = Math.cos(th), q = 2 * c * c * (D * Math.tan(th) - (target.y - eye.y));
  if (q <= 0) return null;
  const v = Math.sqrt((G * D * D) / q);
  return { x: (dx / D) * v * c, y: v * Math.sin(th), z: (dz / D) * v * c };
}

/**
 * Tìm cách ném lựu từ mắt (eye) tới target. Lựu chớp: nổ trên không gần target;
 * lựu nổ: tới target đúng lúc nổ; khói / cháy: rơi rồi dừng ở target.
 * Mỗi phương án được kiểm tra bằng mô phỏng thật (nảy tường, lăn), rồi chỉnh lại 2 lần.
 * Trả về null nếu không có cách nào sai lệch dưới tol mét.
 */
export function solveThrow(boxes: AABB[], eye: Vec3, target: Vec3, type: GrenadeId, tol = 2.5, refineTop = THROW.refineTop): ThrowSolution | null {
  // Người thật ít khi ném dựng đứng lên trời / cắm xuống đất: bỏ hẳn góc quá dốc, phạt đường cầu vồng cao
  // để chỉ dùng nó khi ném thẳng không tới (vượt tường / mái nhà).
  const cost = (s: ThrowSolution) => s.err + (Math.max(0, s.pitch - THROW.comfyPitch) + Math.max(0, -s.pitch - THROW.comfyDown)) * 6;
  type Run = (aim: Vec3) => ThrowSolution | null;
  const cands: { s: ThrowSolution; run: Run }[] = [];
  const consider = (s: ThrowSolution | null, run: Run) => {
    if (s && pitchOk(s.pitch)) cands.push({ s, run });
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
    // Theo góc ném: tầm gần vẫn có đường bay vừa phải (lực tự tính cho đúng tầm)
    for (let deg = 15; deg <= 65; deg += 10) {
      const run = (aim: Vec3) => { const u = velForAngle(eye, aim, deg * (Math.PI / 180)); return u ? evalVel(boxes, type, eye, u.x, u.y, u.z, target) : null; };
      consider(run(target), run);
    }
    for (const strength of [1, 0.75, 0.5, 0.28]) {
      const v = THROW.min + THROW.range * strength;
      for (const high of [false, true]) {
        const run = (aim: Vec3) => { const u = velForSpeed(eye, aim, v, high); return u ? evalVel(boxes, type, eye, u.x, u.y, u.z, target) : null; };
        consider(run(target), run);
      }
    }
  }
  // Chỉnh từng phương án: lệch bao nhiêu thì dời điểm ngắm bù ngược lại (cộng dồn,
  // bước nhỏ dần để không nhảy qua lại hai bên một vật chắn)
  cands.sort((p, q) => cost(p.s) - cost(q.s));
  let best: ThrowSolution | null = cands[0]?.s ?? null;
  for (const { s: s0, run } of cands.slice(0, refineTop)) {
    let cur = s0, last = s0;
    const aim = { x: target.x, y: target.y, z: target.z };
    for (const k of [1, 0.6, 0.4, 0.3]) {
      if (cur.err <= 0.6) break;
      aim.x += (target.x - last.land.x) * k; aim.z += (target.z - last.land.z) * k;
      const s = run(aim);
      if (!s) break;
      last = s;
      if (pitchOk(s.pitch) && cost(s) < cost(cur)) cur = s;
    }
    if (!best || cost(cur) < cost(best)) best = cur;
  }
  const r = best;
  return r && r.err <= tol ? r : null;
}
