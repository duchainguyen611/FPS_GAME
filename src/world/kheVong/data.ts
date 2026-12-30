import type { AABB } from '../collision';
import { setPits } from '../collision';
import { setMapBounds, type MapData, type P, type Rect, type SiteRec } from '../mapData';
import { holes, KV, makeCaveGates, makeDoors, makePropBoxes, marks, pits, rimBoxes, room, ROOMS, solidBoxes, toWorld, type Door, type PropBox } from './layout';

const rec = <T>(f: () => T): SiteRec<T> => ({ A: f(), B: f() } as SiteRec<T>);
const doorsOf = new WeakMap<AABB[], Door[]>();
const gatesOf = new WeakMap<AABB[], AABB[]>();
const propsOf = new WeakMap<AABB[], PropBox[]>();
/** Hộp chặn của thùng đạn và máy móc; dựng sẵn khi lập lưới đi lại nên đường đi luôn vòng qua máy. */
export const mapPropBoxes = (boxes: AABB[]): PropBox[] => propsOf.get(boxes) ?? [];
/** Lưới chắn người ở các miệng hang quái của bản đồ này. */
export const mapCaveGates = (boxes: AABB[]): AABB[] => gatesOf.get(boxes) ?? [];
/** Các cửa hang nằm trong danh sách hộp của bản đồ này (chế độ Vực Đá đóng / mở). */
export const mapDoors = (boxes: AABB[]): Door[] => doorsOf.get(boxes) ?? [];

/** Dữ liệu bản đồ Vượt ải: mười hai sân trong ba khe mỏ, không có khu đặt bom, `sites` chỉ là mốc kỹ thuật. */
export function buildKheVongMapData(): MapData {
  setMapBounds(KV.cell, KV.grid, KV.origin);
  setPits(pits());
  const shapes = solidBoxes(), doors = makeDoors(), gates = makeCaveGates(), props = makePropBoxes(), boxes = [...shapes.map((b) => ({ ...b })), ...rimBoxes(), ...doors.map((d) => d.box), ...gates, ...props.map((p) => p.box)];
  doorsOf.set(boxes, doors); gatesOf.set(boxes, gates); propsOf.set(boxes, props);
  const area = (id: number): Rect => { const r = room(id), a = toWorld(id, 0, 0), b = toWorld(id, r.width, r.depth); return { minX: a.x, maxX: b.x, minZ: b.z, maxZ: a.z }; };
  const grid = Array.from({ length: KV.grid }, (_, j) => Array.from({ length: KV.grid }, (_, i) => {
    const x = KV.origin + (i + 0.5) * KV.cell, z = KV.origin + (j + 0.5) * KV.cell;
    return ROOMS.some((r) => { const a = area(r.id); return x > a.minX && x < a.maxX && z > a.minZ && z < a.maxZ; }) ? '.' : '#';
  }));
  const p = (s: { x: number; y: number; z: number }): P => ({ x: s.x, z: s.z, y: s.y });
  const start = marks(1, 'P').map(p), all: Rect = { minX: KV.origin, minZ: KV.origin, maxX: -KV.origin, maxZ: -KV.origin };
  const ZONES = ['A', 'B', 'mid', 'D', 'T'] as const;
  return {
    id: 'khe_vong', name: 'Vượt ải', origin: KV.origin, size: KV.cell * KV.grid, glbShapes: shapes.length, auto: false, bombless: true, radarZoom: 5, midName: 'Nhà bơm số 6', radarFromNav: true,
    grid, boxes, shapes, navBlocks: holes().map((h) => ({ ...h, minY: KV.pitY, maxY: 2, kind: 'boundary' as const })),
    zones: ROOMS.map((r) => ({ id: ZONES[r.id - 1] ?? 'mid', name: r.name, ...area(r.id) })),
    spawns: { attack: start, defend: start }, sites: ['A', 'B'],
    holds: { ...rec(() => [] as P[]), mid: [] }, routes: rec(() => []), siteCenters: rec(() => p(toWorld(1, 24, 18))),
    utility: rec(() => []), bombsites: rec(() => area(1)), plantSpots: rec(() => []), buyZones: { attack: all, defend: all },
    callouts: ROOMS.map((r) => { const c = toWorld(r.id, r.width / 2, r.depth / 2); return { name: r.name, x: c.x, z: c.z }; }),
  };
}
