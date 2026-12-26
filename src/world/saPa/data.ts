import type { AABB } from '../collision';
import { setMapBounds, type MapData, type P, type Rect, type SiteId, type SiteRec } from '../mapData';
import { CALLOUTS, HALLS, hallWalls, hearthBox, HOUSES, LANES, PATROL, PROPS, propBox, rimBoxes, roofBoxes, SP, STELE, tdmSpawns, TERRACE, trunkBox } from './layout';

const rec = <T>(f: (k: 'A' | 'B') => T): SiteRec<T> => ({ A: f('A'), B: f('B') } as SiteRec<T>);

/** Hộp va chạm của map Sa Pa, tất cả lấy từ layout.ts (hình ở build.ts dùng cùng số đo). */
export function saPaBoxes(): AABB[] {
  const out: AABB[] = [];
  for (const h of HOUSES) out.push({ minX: h.x0, minY: 0, minZ: h.z0, maxX: h.x1, maxY: h.h, maxZ: h.z1, kind: 'wall' }, ...roofBoxes(h));
  for (const k of ['A', 'B'] as const) {
    const h = HALLS[k];
    out.push(...hallWalls(h).map((w) => ({ ...w.box })), hearthBox(h), ...roofBoxes({ ...h, ridge: 'z' }));
  }
  out.push({ minX: STELE.x0, minY: 0, minZ: STELE.z0, maxX: STELE.x1, maxY: STELE.h, maxZ: STELE.z1, kind: 'wall' });
  out.push({ minX: TERRACE.x0, minY: 0, minZ: TERRACE.z0, maxX: TERRACE.x1, maxY: TERRACE.h, maxZ: TERRACE.z1, kind: 'wall' });
  out.push(...PROPS.map(propBox), ...PROPS.filter((p) => p.t === 'peach').map(trunkBox), ...rimBoxes());
  return out;
}

/** Dữ liệu map Sa Pa (Đấu đội): không có khu đặt bom, `sites` chỉ là tâm hai đường A, B cho bot. */
export function buildSaPaMapData(): MapData {
  const { cell, grid: n, origin, halfX: X, halfZ: Z, rim } = SP;
  setMapBounds(cell, n, origin);
  const shapes = saPaBoxes();
  const boxes = shapes.map((b) => ({ ...b }));
  // Chặn ném / nhảy ra ngoài: ngay ngoài tường bao đá (không chìa vào trong tường)
  const e = rim.t, W = 1;
  for (const r of [[-X - e - W, -Z - e - W, X + e + W, -Z - e], [-X - e - W, Z + e, X + e + W, Z + e + W], [-X - e - W, -Z - e, -X - e, Z + e], [X + e, -Z - e, X + e + W, Z + e]])
    boxes.push({ minX: r[0], minY: 0, minZ: r[1], maxX: r[2], maxY: 20, maxZ: r[3], kind: 'boundary' });

  const solid = shapes.filter((b) => b.minY < 0.5 && b.maxY > 0.5);
  const grid = Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => {
    const x = origin + (c + 0.5) * cell, z = origin + (r + 0.5) * cell;
    if (Math.abs(x) > X || Math.abs(z) > Z) return '#';
    let hit = 0;
    for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
      const px = x + ((i + 0.5) / 4 - 0.5) * cell, pz = z + ((k + 0.5) / 4 - 0.5) * cell;
      if (solid.some((b) => px > b.minX && px < b.maxX && pz > b.minZ && pz < b.maxZ)) hit++;
    }
    return hit > 8 ? '#' : '.';
  }));

  const sites: SiteId[] = ['A', 'B'];
  const hall = (k: 'A' | 'B'): Rect => ({ minX: HALLS[k].x0, minZ: HALLS[k].z0, maxX: HALLS[k].x1, maxZ: HALLS[k].z1 });
  const yard = (s: 1 | -1): Rect => ({ minX: -25, maxX: 25, minZ: s > 0 ? 28 : -Z, maxZ: s > 0 ? Z : -28 });
  const attack = tdmSpawns(1), defend = tdmSpawns(-1);
  const plain = (a: typeof attack): P[] => a.map(({ x, z, y }) => ({ x, z, y }));
  const rect = (b: { x0: number; z0: number; x1: number; z1: number }): Rect => ({ minX: b.x0, minZ: b.z0, maxX: b.x1, maxZ: b.z1 });
  // Sàn cho radar: phần chơi trừ các khối nhà → liệt kê từng dải
  const floor: Rect[] = [
    yard(1), yard(-1),
    ...([1, -1] as const).flatMap((s) => {
      const f = (x0: number, z0: number, x1: number, z1: number): Rect => ({ minX: x0, maxX: x1, minZ: s > 0 ? z0 : -z1, maxZ: s > 0 ? z1 : -z0 });
      return [
        f(-25, 27, 25, 28), f(-25, 22, -16, 27), f(-3.5, 22, 3.5, 27), f(16, 22, 25, 27), f(-X, 18, X, 22),
        f(-27, 10, -18, 18), f(-7, 10, 7, 18), f(18, 10, 27, 18), f(-X, 6, X, 11), f(-12, 4, -7, 6), f(7, 4, 12, 6),
      ];
    }),
    { minX: -X, maxX: -12, minZ: -6, maxZ: 6 }, { minX: -7, maxX: 7, minZ: -6, maxZ: 6 }, { minX: 12, maxX: X, minZ: -6, maxZ: 6 },
  ];
  return {
    id: 'sa_pa', name: 'Bản Mây', origin, size: cell * n,
    glbShapes: shapes.length, auto: true, bombless: true,
    midName: 'Sân chợ',
    grid, boxes, shapes,
    zones: [
      { id: 'A', name: 'Nhà gỗ', ...hall('A') }, { id: 'B', name: 'Nhà đá', ...hall('B') },
      { id: 'D', name: 'Trạm kiểm lâm', ...yard(-1) }, { id: 'T', name: 'Bản Mây', ...yard(1) },
      { id: 'mid', name: 'Sân chợ', minX: -7, maxX: 7, minZ: -18, maxZ: 18 },
    ],
    spawns: { attack: plain(attack), defend: plain(defend) },
    tdmSpawns: { attack, defend },
    patrol: PATROL.map(([x, z]) => ({ x, z, y: 0 })),
    sites,
    holds: { ...rec(() => [] as P[]), mid: [] },
    routes: rec(() => []),
    siteCenters: rec((k) => ({ ...LANES[k], y: 0 })),
    utility: rec(() => []),
    bombsites: rec(hall),
    plantSpots: rec(() => []),
    buyZones: { attack: yard(1), defend: yard(-1) },
    callouts: CALLOUTS.map((c) => ({ ...c })),
    radar: {
      floor, covered: [hall('A'), hall('B')], water: [], raised: [rect(TERRACE)],
      props: [...PROPS.filter((p) => p.t !== 'lamp').map(rect), rect(STELE), ...HOUSES.filter((h) => Math.abs(h.x0) < 3).map(rect)],
    },
  };
}
