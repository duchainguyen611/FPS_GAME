import type { AABB, Pit } from '../collision';
import raw from './layout.json';

/**
 * Khe Vọng (chế độ Vực Đá Thức Giấc): đọc Map/layout.json của gói đặc tả (Diem_Nong_Vuc_Da_5P.md mục 12).
 * Hình (build.ts), va chạm (data.ts) và luật (game/vucDa) đều lấy số từ đây nên không lệch nhau.
 * Toạ độ sân: x sang phải, y đi sâu vào mỏ. Thế giới: x − rộng/2, z = SHIFT − lệch − y (đi về −Z).
 */
export type PieceKind = 'floor' | 'solid' | 'ramp' | 'paint' | 'void';
export interface Piece { name: string; x: number; y: number; w: number; d: number; top: number; color: number; thick: number; kind: PieceKind; slope: number }
export interface Marker { id: string; x: number; y: number; h: number }
export interface Room { id: number; name: string; width: number; depth: number; offset: number; pieces: Piece[]; marks: Marker[] }
export interface Spot { x: number; y: number; z: number }

type Row = [string, number, number, number, number, number, number, number, string, number];
interface RawRoom { id: number; name: string; width: number; depth: number; offset: number; mesh: Row[]; markers: [string, number, number, number][] }

/** Cả tuyến sâu 314 m: dời để nằm giữa gốc toạ độ. */
export const SHIFT = 157;
/** Khung bản đồ vuông bọc cả tuyến (ô 4 m). */
export const KV = { cell: 4, grid: 82, origin: -164, pitY: -7, wallH: 20 } as const;

export const ROOMS: Room[] = (raw.rooms as unknown as RawRoom[]).map((r) => ({
  id: r.id, name: r.name, width: r.width, depth: r.depth, offset: r.offset,
  pieces: r.mesh.map(([name, x, y, w, d, top, color, thick, kind, slope]) => ({ name, x, y, w, d, top, color, thick, kind: kind as PieceKind, slope })),
  marks: r.markers.map(([id, x, y, h]) => ({ id, x, y, h })),
}));
export const room = (stage: number): Room => ROOMS[stage - 1];
export const LINK = { half: 4, len: 10 } as const;

/** Đổi điểm (x, y) của một sân sang thế giới. */
export const toWorld = (stage: number, x: number, y: number, h = 0): Spot => { const r = room(stage); return { x: x - r.width / 2, y: h, z: SHIFT - r.offset - y }; };
/** Đổi điểm thế giới về toạ độ sân. */
export const toRoom = (stage: number, x: number, z: number) => { const r = room(stage); return { x: x + r.width / 2, y: SHIFT - r.offset - z }; };
/** Các điểm đánh dấu `id` của sân, theo thứ tự trong file. */
export const marks = (stage: number, id: string): Spot[] => room(stage).marks.filter((m) => m.id === id).map((m) => toWorld(stage, m.x, m.y, m.h));
export const inRoom = (stage: number, x: number, z: number, pad = 0) => { const p = toRoom(stage, x, z), r = room(stage); return p.x > pad && p.y > pad && p.x < r.width - pad && p.y < r.depth - pad; };

const rect = (stage: number, x0: number, y0: number, x1: number, y1: number) => { const a = toWorld(stage, x0, y0), b = toWorld(stage, x1, y1); return { minX: a.x, maxX: b.x, minZ: b.z, maxZ: a.z }; };
export const pieceRect = (stage: number, p: Piece) => rect(stage, p.x - p.w / 2, p.y - p.d / 2, p.x + p.w / 2, p.y + p.d / 2);

/** Khe hở giữa ray và lối bảo trì ở ải 4 (chỗ không có cầu nối), và miệng giếng ở ải 5. */
export function holes(): ReturnType<typeof rect>[] {
  const out = [rect(5, 18, 25, 46, 48)], bridges = room(4).pieces.filter((p) => p.name === 'bridge');
  for (const x of [7.5, 20.5]) {
    let y = 0;
    for (const b of bridges.filter((p) => p.x === x).sort((a, c) => a.y - c.y)) { if (b.y - b.d / 2 > y) out.push(rect(4, x - 1.5, y, x + 1.5, b.y - b.d / 2)); y = b.y + b.d / 2; }
    out.push(rect(4, x - 1.5, y, x + 1.5, room(4).depth));
  }
  return out;
}
export const pits = (): Pit[] => holes().map((h) => ({ ...h, y: KV.pitY }));
export const overHole = (x: number, z: number) => HOLES.some((h) => x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ);
const HOLES = holes();

/** Khối đặc và dốc của các sân (đạn, tầm nhìn, đi lại). */
export function solidBoxes(): AABB[] {
  const out: AABB[] = [];
  for (const r of ROOMS) for (const p of r.pieces) {
    const box = { ...pieceRect(r.id, p), minY: p.top - p.thick, maxY: p.top };
    if (p.kind === 'solid') out.push({ ...box, minY: Math.max(0, box.minY), kind: p.name === 'guard' ? 'wood' : p.name === 'belt' ? 'crate' : 'wall' });
    else if (p.kind === 'ramp') out.push({ ...box, minY: 0, kind: 'wall', ramp: { axis: 'x', up: p.slope > 0 ? 1 : -1 } });
    else if (p.kind === 'floor' && p.top > 0) out.push({ ...box, minY: 0, kind: 'wall' });
  }
  // Gờ chắn miệng giếng: ngồi vẫn bắn qua được, đứng nhìn thấy lõi
  const g = rect(5, 18, 25, 46, 48), t = 0.35, h = 0.7;
  out.push({ minX: g.minX - t, maxX: g.maxX + t, minZ: g.maxZ, maxZ: g.maxZ + t, minY: 0, maxY: h, kind: 'wood' });
  out.push({ minX: g.minX - t, maxX: g.minX, minZ: g.minZ, maxZ: g.maxZ, minY: 0, maxY: h, kind: 'wood' });
  out.push({ minX: g.maxX, maxX: g.maxX + t, minZ: g.minZ, maxZ: g.maxZ, minY: 0, maxY: h, kind: 'wood' });
  return out;
}

/** Vách đá vô hình ngoài rìa: chặn người, che phần lưới không dùng. */
export function rimBoxes(): AABB[] {
  const out: AABB[] = [], o = KV.origin, e = o + KV.cell * KV.grid;
  const add = (minX: number, maxX: number, minZ: number, maxZ: number) => out.push({ minX, maxX, minZ, maxZ, minY: KV.pitY - 1, maxY: KV.wallH, kind: 'boundary' });
  for (const r of ROOMS) {
    const a = rect(r.id, 0, 0, r.width, r.depth);
    add(o, a.minX, a.minZ, a.maxZ); add(a.maxX, e, a.minZ, a.maxZ);
    if (r.id === ROOMS.length) { add(o, e, o, a.minZ); continue; }
    const link = { minZ: a.minZ - LINK.len, maxZ: a.minZ };
    add(o, -LINK.half, link.minZ, link.maxZ); add(LINK.half, e, link.minZ, link.maxZ);
  }
  add(o, e, SHIFT, e);
  return out;
}

/** Cửa hang: `exit` ở cuối sân, `entry` ở đầu sân sau. Đóng / mở bằng cách đổi độ cao hộp (lưới va chạm chỉ chia theo x, z). */
export interface Door { stage: number; end: 'entry' | 'exit'; box: AABB; z: number }
export function makeDoors(): Door[] {
  const out: Door[] = [];
  for (const r of ROOMS) for (const end of ['entry', 'exit'] as const) {
    if ((r.id === 1 && end === 'entry') || (r.id === ROOMS.length && end === 'exit')) continue;   // hai đầu ngoài cùng khoá hẳn
    const z = toWorld(r.id, 0, end === 'exit' ? r.depth : 0).z;
    out.push({ stage: r.id, end, z, box: { minX: -LINK.half - 0.3, maxX: LINK.half + 0.3, minZ: z - 0.25, maxZ: z + 0.25, minY: -60, maxY: -59, kind: 'boundary' } });
  }
  return out;
}
export function setDoor(d: Door, closed: boolean) { d.box.minY = closed ? 0 : -60; d.box.maxY = closed ? KV.wallH : -59; }
