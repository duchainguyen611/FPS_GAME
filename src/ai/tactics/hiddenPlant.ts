import { lineOfSight, underWater } from '../../world/collision';
import type { MapData, P, SiteId } from '../../world/mapData';
import type { NavGrid } from '../../world/nav';
import { HIDDEN_PLANT } from '../config';
import { tacticalMapFor } from '../world/tacticalMap';

/**
 * Chỗ đặt bom khuất (người dùng 2026-12-09): người mang bom đặt ở chỗ phe Thủ kéo vào khu KHÔNG nhìn thấy
 * mình đang đặt — sau vật che, khuất các lối vào.
 *
 * Tính một lần mỗi bản đồ:
 * 1. Lối vào của Thủ: đường đi ngắn nhất từ các chỗ xuất phát phe Thủ và từ tâm các khu khác (Thủ xoay sang)
 *    tới tâm khu; lấy các điểm trên đường nằm NGOÀI khu, cách mép khu không quá `approachRange` m
 *    (chỗ Thủ đứng ló vào bắn người đặt bom).
 * 2. Mỗi ô đi được trong khu (cùng tầng với tâm khu): đếm số điểm lối vào nhìn thấy ngực người đang đặt bom
 *    (tia từ tầm mắt 1,6 m tới độ cao `targetY`, bị mọi hộp va chạm che).
 * 3. Điểm = số điểm nhìn thấy (điểm gần mép khu tính nặng hơn) + phạt đi sâu vào khu (thêm giây chạy so với chỗ
 *    gần lối Công nhất). Thấp = tốt.
 */
export interface PlantSpot extends P {
  y: number;
  /** Số điểm lối vào của Thủ nhìn thấy người đặt bom ở đây (có trọng số). */
  seen: number;
  /** Điểm tổng (thấp = tốt). */
  score: number;
}

/** Khoảng cách từ điểm tới hình chữ nhật (0 nếu ở trong). */
function rectDist(r: { minX: number; minZ: number; maxX: number; maxZ: number }, x: number, z: number) {
  const dx = Math.max(r.minX - x, 0, x - r.maxX), dz = Math.max(r.minZ - z, 0, z - r.maxZ);
  return Math.hypot(dx, dz);
}

/** Điểm lối vào của Thủ quanh một khu (x, z, độ cao mặt đứng, trọng số). */
export function defenderApproaches(map: MapData, nav: NavGrid, site: SiteId): { x: number; z: number; y: number; w: number }[] {
  const k = HIDDEN_PLANT;
  const rect = map.bombsites[site], c = map.siteCenters[site];
  const starts: P[] = [...map.spawns.defend, ...map.sites.filter((s) => s !== site).map((s) => map.siteCenters[s])];
  const out: { x: number; z: number; y: number; w: number }[] = [];
  for (const s of starts) {
    const path = nav.findPath(s.x, s.z, c.x, c.z, s.y ?? 0, c.y ?? 0);
    if (!path) continue;
    // Lấy mẫu dày dọc đường (mỗi `step` m) để không bỏ sót đoạn ló vào khu
    let px = s.x, pz = s.z, py = s.y ?? 0;
    for (const q of path) {
      const seg = Math.hypot(q.x - px, q.z - pz), n = Math.max(1, Math.ceil(seg / k.step));
      for (let i = 1; i <= n; i++) {
        const x = px + ((q.x - px) * i) / n, z = pz + ((q.z - pz) * i) / n, y = py + ((q.y - py) * i) / n;
        const d = rectDist(rect, x, z);
        if (d <= 0 || d > k.approachRange) continue;
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < k.step)) continue;
        // Càng sát mép khu càng nguy hiểm (Thủ tới đó là bắn được ngay)
        out.push({ x, z, y, w: 1 + (k.approachRange - d) / k.approachRange });
      }
      px = q.x; pz = q.z; py = q.y;
    }
  }
  return out;
}

/** Chấm mọi chỗ đặt được trong một khu, tốt nhất trước. */
export function rankPlantSpots(map: MapData, nav: NavGrid, site: SiteId): PlantSpot[] {
  const k = HIDDEN_PLANT;
  const rect = map.bombsites[site], c = map.siteCenters[site];
  const threats = defenderApproaches(map, nav, site);
  const tac = tacticalMapFor(map, nav);
  const cy = c.y ?? 0;
  const cands: { x: number; z: number; y: number; eta: number }[] = [];
  const cells = new Set<number>();
  for (let z0 = rect.minZ + k.margin; z0 <= rect.maxZ - k.margin; z0 += k.grid) {
    for (let x0 = rect.minX + k.margin; x0 <= rect.maxX - k.margin; x0 += k.grid) {
      // Đứng đúng tâm ô lưới đi được (đường đi của bot kết thúc ở tâm ô)
      const cell = nav.cellOf(x0, z0);
      if (cells.has(cell)) continue;
      cells.add(cell);
      const { x, z } = nav.centerOf(cell);
      if (x < rect.minX + k.margin || x > rect.maxX - k.margin || z < rect.minZ + k.margin || z > rect.maxZ - k.margin) continue;
      if (!nav.isFree(x, z, cy) || underWater(x, z)) continue;   // dưới nước không đặt bom được
      const hs = nav.heightsAt(x, z);
      const y = hs.reduce((b, h) => (Math.abs(h - cy) < Math.abs(b - cy) ? h : b), hs[0] ?? cy);
      if (Math.abs(y - cy) > k.maxFloorDiff) continue;
      const eta = tac.eta('attack', x, z);
      if (!Number.isFinite(eta)) continue;   // phe Công không đi tới được
      cands.push({ x, z, y, eta });
    }
  }
  if (!cands.length) return [];
  const minEta = Math.min(...cands.map((p) => p.eta));
  const eye = { x: 0, y: 0, z: 0 }, tgt = { x: 0, y: 0, z: 0 };
  const spots = cands.map((p) => {
    let seen = 0;
    tgt.x = p.x; tgt.y = p.y + k.targetY; tgt.z = p.z;
    for (const t of threats) {
      eye.x = t.x; eye.y = t.y + 1.6; eye.z = t.z;
      if (lineOfSight(map.boxes, eye, tgt)) seen += t.w;
    }
    return { x: p.x, z: p.z, y: p.y, seen, score: seen + (p.eta - minEta) * k.depthCost };
  });
  return spots.sort((a, b) => a.score - b.score);
}

const cache = new WeakMap<MapData, Partial<Record<SiteId, PlantSpot[]>>>();

/** Tính sẵn cho mọi khu của bản đồ (gọi lúc vào trận, cùng lúc với bản đồ chiến thuật). */
export function hiddenPlantFor(map: MapData, nav: NavGrid): Partial<Record<SiteId, PlantSpot[]>> {
  let r = cache.get(map);
  if (!r) {
    r = {};
    for (const s of map.sites) r[s] = rankPlantSpots(map, nav, s);
    cache.set(map, r);
  }
  return r;
}

/**
 * Chọn chỗ đặt khuất cho khu `site`: ngẫu nhiên trong vài chỗ tốt nhất (không đặt mãi một chỗ để Thủ đoán
 * trước). Chưa tính sẵn / khu không có chỗ nào → null (dùng điểm đặt mặc định của bản đồ).
 */
export function pickHiddenPlant(map: MapData, site: SiteId, rnd = Math.random): PlantSpot | null {
  const list = cache.get(map)?.[site];
  if (!list?.length) return null;
  const best = list[0].score;
  const top = list.filter((p) => p.score <= best + HIDDEN_PLANT.pickSlack).slice(0, HIDDEN_PLANT.pickTop);
  return top[Math.floor(rnd() * top.length)];
}
