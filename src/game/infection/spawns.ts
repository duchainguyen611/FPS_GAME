/**
 * Chỗ zombie hồi sinh (đặc tả mục 12, người dùng 2026-12-25): bốc ngẫu nhiên trong các điểm cố định quanh rìa bản đồ, chỉ những điểm
 * khuất tầm nhìn, đủ xa người gần nhất và không gần chỗ người đang tụ đông. Không phụ thuộc Three.js / Game để test được.
 */
import { ZOMBIE_SPAWN } from './config';

interface XZ { x: number; z: number }

/** `seen(i)`: có người nào nhìn thấy điểm thứ i không. Luôn trả về một điểm: hết điểm đạt thì nới dần điều kiện. */
export function pickZombieSpawn<T extends XZ>(points: readonly T[], humans: readonly XZ[], zombies: readonly XZ[], seen: (p: T) => boolean, random: () => number): T {
  const S = ZOMBIE_SPAWN, d = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
  const near = (p: T) => humans.reduce((m, h) => Math.min(m, d(h, p)), Infinity);
  const far = (p: T) => near(p) >= S.minHuman, clear = (p: T) => zombies.every((z) => d(z, p) >= S.clearance);
  const quiet = (p: T) => humans.filter((h) => d(h, p) < S.crowdRadius).length < S.crowdCount;
  const free = points.filter(clear), pool = free.length ? free : points;
  for (const ok of [(p: T) => far(p) && quiet(p) && !seen(p), (p: T) => far(p) && !seen(p), far]) {
    const list = pool.filter(ok);
    if (list.length) return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  }
  return pool.reduce((a, b) => (near(b) > near(a) ? b : a));   // người ở khắp nơi: điểm xa họ nhất
}
