import type { AABB } from '../collision';
import { setPits } from '../collision';
import { setMapBounds, type MapData, type P, type Rect, type SiteId, type SiteRec } from '../mapData';
import { CALLOUTS, CL, GRILLES, HALL, HUMAN_SPAWNS, POND, POND_BRIDGE, rimBoxes, ROOFS, roofBoxes, solidBoxes, SOLIDS, ZOMBIE_SPAWNS } from './layout';

const rec = <T>(f: (k: 'A' | 'B') => T): SiteRec<T> => ({ A: f('A'), B: f('B') } as SiteRec<T>);

/** Mọi hộp va chạm, lấy từ layout.ts (build.ts dựng hình từ cùng số đo). */
export const coLangBoxes = (): AABB[] => [...SOLIDS.flatMap(solidBoxes), ...ROOFS.flatMap(roofBoxes), ...rimBoxes()];

/** Dữ liệu bản đồ Di Tích Cổ (chế độ Đại Dịch): không có khu đặt bom, `sites` chỉ là mốc kỹ thuật. */
export function buildCoLangMapData(): MapData {
  const { cell, grid: n, origin, halfX: X, halfZ: Z, rim } = CL;
  setMapBounds(cell, n, origin);
  const pond = (x0: number, x1: number) => ({ minX: x0, maxX: x1, minZ: POND.z0, maxZ: POND.z1, y: POND.floor });
  setPits([pond(POND.x0, POND_BRIDGE.x0), pond(POND_BRIDGE.x1, POND.x1)]);
  const shapes = coLangBoxes(), boxes = shapes.map((b) => ({ ...b }));
  // Tường mép vô hình trùm từ mặt trong tường bao trở ra: nhảy từ mái trạm gác cũng không đứng được lên nóc tường (người dùng 2026-12-25)
  const e = rim.t, W = 1;
  for (const r of [[-X - e - W, -Z - e - W, X + e + W, -Z], [-X - e - W, Z, X + e + W, Z + e + W], [-X - e - W, -Z, -X, Z], [X, -Z, X + e + W, Z]])
    boxes.push({ minX: r[0], minY: 0, minZ: r[1], maxX: r[2], maxY: 20, maxZ: r[3], kind: 'boundary' });
  for (const g of GRILLES) boxes.push({ ...g, kind: 'boundary' });   // song sắt: chặn người, đạn lọt qua
  const solid = shapes.filter((b) => b.minY < 0.5 && b.maxY > 0.5);
  const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => {
    const x = origin + (c + 0.5) * cell, z = origin + (r + 0.5) * cell;
    return Math.abs(x) > X || Math.abs(z) > Z || solid.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) ? '#' : '.';
  }));
  const sites: SiteId[] = ['A', 'B'];
  const site = (k: 'A' | 'B'): Rect => (k === 'A' ? { minX: HALL.x0, minZ: HALL.z0, maxX: HALL.x1, maxZ: HALL.z1 } : { minX: -8, minZ: -20, maxX: 8, maxZ: -4 });
  const all: Rect = { minX: -X, minZ: -Z, maxX: X, maxZ: Z };
  const plain = (a: readonly P[]): P[] => a.map(({ x, z, y }) => ({ x, z, y }));
  return {
    id: 'co_lang', name: 'Di Tích Cổ', origin, size: cell * n, glbShapes: shapes.length, auto: false, bombless: true, radarZoom: 2.6, midName: 'Sân chầu', radarFromNav: true,
    grid, boxes, shapes,
    zones: [
      { id: 'A', name: 'Sảnh Trung Tâm', ...site('A') }, { id: 'B', name: 'Sân chầu', ...site('B') },
      { id: 'D', name: 'Cổng Ba Vòm', minX: -12, maxX: 12, minZ: -Z, maxZ: -22 }, { id: 'T', name: 'Lối phụ', minX: -X, maxX: X, minZ: 28, maxZ: Z },
      { id: 'mid', name: 'Sân sau', minX: -15, maxX: 18, minZ: 12, maxZ: 28 },
    ],
    spawns: { attack: plain(HUMAN_SPAWNS), defend: plain(ZOMBIE_SPAWNS) },
    sites,
    holds: { ...rec(() => [] as P[]), mid: [] },
    routes: rec(() => []),
    siteCenters: { A: { x: 0, z: 2, y: 0 }, B: { x: 0, z: -9.6, y: 0 } } as SiteRec<P>,
    utility: rec(() => []), bombsites: rec(site), plantSpots: rec(() => []),
    buyZones: { attack: all, defend: all },
    callouts: CALLOUTS.map((c) => ({ ...c })),
  };
}
