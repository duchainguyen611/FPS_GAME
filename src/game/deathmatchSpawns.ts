import { blockedAt, inWater, supportBelow, type Vec3 } from '../world/collision';
import type { MapData } from '../world/mapData';
import type { NavGrid, NavPoint } from '../world/nav';
import { RADIUS, STAND_H } from './character';

const spawnCache = new WeakMap<NavGrid, readonly NavPoint[]>();

/** Khoảng trống quanh điểm hồi sinh: không sát tường, quầy hàng, đồ vật (m). Bỏ qua bậc / lề thấp hơn STEP_IGNORE. */
export const SPAWN_CLEARANCE = { radius: 1.6, stepIgnore: 0.35, minPoints: 80 };

/** Lấy các điểm đứng trong vùng nối với đường đi từ khu xuất phát. */
export function deathmatchSpawns(map: MapData, nav: NavGrid): readonly NavPoint[] {
  const cached = spawnCache.get(nav);
  if (cached) return cached;
  const fields = [map.spawns.attack[0], map.spawns.defend[0]].map((p) => nav.distanceField(p.x, p.z, p.y ?? 0));
  const points: NavPoint[] = [];
  const open: NavPoint[] = [];
  const { radius, stepIgnore, minPoints } = SPAWN_CLEARANCE;
  for (let row = 1; row < nav.n - 1; row += 3) {
    for (let col = 1; col < nav.n - 1; col += 3) {
      const cell = row * nav.n + col;
      if (nav.blocked[cell]) continue;
      const { x, z } = nav.centerOf(cell);
      for (const height of nav.heightsAt(x, z)) {
        if (!fields.some((field) => Number.isFinite(field[nav.nodeAt(cell, height)]))) continue;
        const y = supportBelow(map.boxes, x, height, z, RADIUS, 0.12, 0.08);
        if (!Number.isFinite(y) || inWater(x, y, z) || blockedAt(map.boxes, x, y, z, RADIUS, STAND_H)) continue;
        points.push({ x, y, z });
        if (!blockedAt(map.boxes, x, y + stepIgnore, z, radius, STAND_H - stepIgnore)) open.push({ x, y, z });
      }
    }
  }
  // Map quá chật thì mới dùng cả điểm sát vật cản
  const result = open.length >= minPoints ? open : points;
  spawnCache.set(nav, result);
  return result;
}

function distanceSquared(a: Vec3, b: Vec3) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
}

/** Chọn ngẫu nhiên trong các điểm đủ xa. Khi chật, lấy điểm xa người sống nhất. */
export function pickDeathmatchSpawn(points: readonly NavPoint[], occupants: readonly Vec3[], previous?: Vec3, random = Math.random) {
  const safe: NavPoint[] = [];
  let fallback: NavPoint | undefined, best = -1;
  for (const point of points) {
    let clearance = Infinity;
    for (const occupant of occupants) clearance = Math.min(clearance, distanceSquared(point, occupant));
    const priorGap = previous ? distanceSquared(point, previous) : Infinity;
    if (clearance >= 16 ** 2 && priorGap >= 10 ** 2) safe.push(point);
    const score = Math.min(clearance, priorGap + 10 ** 2);
    if (score > best) { best = score; fallback = point; }
  }
  return safe.length ? safe[Math.floor(random() * safe.length)] : fallback;
}
