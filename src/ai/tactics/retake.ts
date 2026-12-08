import type { P } from '../../world/mapData';
import type { NavGrid } from '../../world/nav';
import { RETAKE } from '../config';

/**
 * Điểm tập trung để Phòng thủ chiếm lại khu sau khi bom đặt (AI_BOT_SPEC §5.4).
 * Trả về [lối ngắn nhất] hoặc [lối ngắn nhất, lối thứ hai] khi bản đồ có lối khác vào bom: đường tìm lại có tránh
 * đoạn cuối của lối thứ nhất, điểm tập trung cách điểm đầu ≥ `minApart` m và đường không dài quá
 * `maxLenRatio` × lối thứ nhất + `maxLenExtra` m. Mỗi điểm nằm trên đường, cách bom `stageDist` m.
 */
export function retakeStages(nav: NavGrid, sp: P, bomb: { x: number; z: number }, cfg = RETAKE): P[] {
  const stageOn = (path: P[]): P | null => {
    for (let i = path.length - 1; i >= 0; i--) if (Math.hypot(path[i].x - bomb.x, path[i].z - bomb.z) >= cfg.stageDist) return path[i];
    return null;
  };
  const len = (path: P[]) => { let l = 0, x = sp.x, z = sp.z; for (const q of path) { l += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return l; };
  const path = nav.findPath(sp.x, sp.z, bomb.x, bomb.z) ?? [];
  const first = stageOn(path) ?? { x: (sp.x + bomb.x) / 2, z: (sp.z + bomb.z) / 2 };
  if (!path.length) return [first];
  // Vùng tránh: các điểm của lối thứ nhất cách bom avoidFrom..avoidTo m (chia nhỏ đoạn thẳng cho dày)
  const avoid: { x: number; z: number; r: number }[] = [];
  let px = sp.x, pz = sp.z;
  for (const q of path) {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - px, q.z - pz) / 2));
    for (let k = 1; k <= n; k++) {
      const x = px + (q.x - px) * k / n, z = pz + (q.z - pz) * k / n, d = Math.hypot(x - bomb.x, z - bomb.z);
      if (d >= cfg.avoidFrom && d <= cfg.avoidTo) avoid.push({ x, z, r: cfg.avoidR });
    }
    px = q.x; pz = q.z;
  }
  const alt = avoid.length ? nav.findPath(sp.x, sp.z, bomb.x, bomb.z, undefined, undefined, avoid) : null;
  const second = alt && stageOn(alt);
  if (!alt || !second || Math.hypot(second.x - first.x, second.z - first.z) < cfg.minApart || len(alt) > len(path) * cfg.maxLenRatio + cfg.maxLenExtra) return [first];
  return [first, second];
}
