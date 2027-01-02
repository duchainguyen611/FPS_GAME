import { setMapBounds, type MapData, type Rect, type SiteId, type SiteRec } from '../mapData';
import { AR, DECKS, PANELS, panelBlock, PROPS, rangeBoxes, TIERS, type Block } from './layout';

const rec = <T>(f: () => T): SiteRec<T> => ({ A: f(), B: f() } as SiteRec<T>);
const rect = (b: Block): Rect => ({ minX: b.x0, minZ: b.z0, maxX: b.x1, maxZ: b.z1 });

/** Dữ liệu thao trường của Khởi động: không khu bom, không bot; `sites` chỉ là mốc kỹ thuật cho kiểu dữ liệu chung. */
export function buildAimRangeData(): MapData {
  const { cell, grid: n, origin, half: H, wall } = AR;
  setMapBounds(cell, n, origin);
  const shapes = rangeBoxes(), boxes = shapes.map((b) => ({ ...b })), o = H + wall.t;
  // Chặn lựu bay khỏi sân: dựng ngay sau tường bao, từ nóc tường trở lên, không chìa vào trong sân
  for (const [x0, z0, x1, z1] of [[-o - 1, -o - 1, o + 1, -o], [-o - 1, o, o + 1, o + 1], [-o - 1, -o, -o, o], [o, -o, o + 1, o]]) boxes.push({ minX: x0, minY: 0, minZ: z0, maxX: x1, maxY: 24, maxZ: z1, kind: 'boundary' });
  const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => (r === 0 || c === 0 || r === n - 1 || c === n - 1 ? '#' : '.')));
  const yard: Rect = { minX: -H, minZ: -H, maxX: H, maxZ: H }, sites: SiteId[] = ['A', 'B'], mid = { x: 0, z: 0, y: 0 };
  return {
    id: 'truong_ban', name: 'Thao Trường', origin, size: cell * n, glbShapes: shapes.length, auto: false, bombless: true, midName: 'Giữa sân',
    grid, boxes, shapes, zones: [{ id: 'mid', name: 'Thao trường', ...yard }],
    spawns: { attack: [{ ...mid }], defend: [{ ...mid }] },
    sites, holds: { ...rec(() => []), mid: [] }, routes: rec(() => []), siteCenters: rec(() => ({ ...mid })), utility: rec(() => []), bombsites: rec(() => yard), plantSpots: rec(() => []),
    buyZones: { attack: yard, defend: yard }, callouts: [],
    radar: { floor: [yard], covered: [], water: [], raised: [...TIERS, ...DECKS].map(rect), props: [...PANELS.map(panelBlock), ...PROPS].map(rect) },
  };
}
