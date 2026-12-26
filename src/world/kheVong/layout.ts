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

/**
 * Mỗi ải đúng một thùng đạn ở chỗ an toàn (người dùng 2026-12-26: "thùng đạn chỉ có 1 cái thôi và để chỗ nào an toàn cho cả 5 ải"),
 * thay hai điểm `A` ở góc sân của gói đặc tả. [x, y, cao] theo toạ độ sân, cách mọi miệng hang trên 20 m:
 * 1, 2: sát tường cạnh cửa vào; 3: đầu bệ khô giữa sân, nước dâng không tới; 4: lòng đường giữa hai cụm hang; 5: sau bệ đá trú.
 */
const AMMO: Record<number, [number, number, number]> = { 1: [17.5, 2, 0], 2: [22.5, 2, 0], 3: [22.5, 10, 0.6], 4: [10.6, 42.5, 0], 5: [23, 11, 0] };
/**
 * Hang quái (người dùng 2026-12-26: "có cái hang để quái chui ra chứ không tự xuất hiện"): mỗi cửa quái `E` ứng với một
 * hang khoét vào vách bên gần nhất, đáy bằng sàn sân. Miệng hang nằm trên mặt vách (x = mép sân), lòng hang ăn ra ngoài.
 * rộng, cao: lòng thông thuỷ; sâu: từ mặt vách tới đáy hang; `from`: quái ra đời cách mặt vách bao xa (m).
 */
export const CAVE = { width: 4, height: 3.4, depth: 7, from: 4.6 } as const;
/** Tường lửng dọc hai mép sân bị khoét ở chỗ miệng hang. */
const cutEdges = (r: RawRoom, list: Piece[]): Piece[] => list.flatMap((p) => {
  if (p.name !== 'edge' || p.d < r.depth) return [p];
  const cuts = r.markers.filter(([id, x]) => id === 'E' && (x < r.width / 2) === (p.x < r.width / 2)).map(([, , y]) => y).sort((a, b) => a - b), out: Piece[] = [];
  let y = 0;
  for (const c of [...cuts, Infinity]) { const end = Math.min(r.depth, c - CAVE.width / 2); if (end - y > 0.05) out.push({ ...p, y: (y + end) / 2, d: end - y }); y = c + CAVE.width / 2; }
  return out;
});
export const ROOMS: Room[] = (raw.rooms as unknown as RawRoom[]).map((r) => ({
  id: r.id, name: r.name, width: r.width, depth: r.depth, offset: r.offset,
  pieces: cutEdges(r, r.mesh.map(([name, x, y, w, d, top, color, thick, kind, slope]) => ({ name, x, y, w, d, top, color, thick, kind: kind as PieceKind, slope }))),
  marks: [...r.markers.filter(([id]) => id !== 'A').map(([id, x, y, h]) => ({ id, x, y, h })), { id: 'A', x: AMMO[r.id][0], y: AMMO[r.id][1], h: AMMO[r.id][2] }],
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

/** Một hang quái trong thế giới. `side`: −1 vách trái (−X), 1 vách phải; `wall`: x của mặt vách; `mouth`: cửa quái E ngoài sân; `back`: chỗ quái ra đời. */
export interface Cave { stage: number; side: -1 | 1; wall: number; z: number; mouth: Spot; back: Spot; minX: number; maxX: number; minZ: number; maxZ: number }
export const CAVES: Cave[] = ROOMS.flatMap((r) => marks(r.id, 'E').map((mouth) => {
  const side = mouth.x < 0 ? -1 : 1, wall = side * r.width / 2, end = wall + side * CAVE.depth;
  return { stage: r.id, side, wall, z: mouth.z, mouth, back: { x: wall + side * CAVE.from, y: 0, z: mouth.z }, minX: Math.min(wall, end), maxX: Math.max(wall, end), minZ: mouth.z - CAVE.width / 2, maxZ: mouth.z + CAVE.width / 2 } as Cave;
}));
export const cavesOf = (stage: number): Cave[] => CAVES.filter((c) => c.stage === stage);
/** Điểm (x, z) có nằm trong lòng hang nào không (kể cả miệng). */
export const inCave = (x: number, z: number, pad = 0) => CAVES.some((c) => x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad);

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
    for (const side of [-1, 1] as const) {
      const wide = (z0: number, z1: number, wall: number) => { if (z1 - z0 > 1e-6) { if (side < 0) add(o, wall, z0, z1); else add(wall, e, z0, z1); } }, wall = side < 0 ? a.minX : a.maxX;
      let z = a.minZ;
      for (const c of cavesOf(r.id).filter((q) => q.side === side).sort((p, q) => p.minZ - q.minZ)) {
        wide(z, c.minZ, wall); wide(c.minZ, c.maxZ, wall + side * CAVE.depth);   // vách hai bên, đáy hang
        out.push({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, minY: CAVE.height, maxY: KV.wallH, kind: 'boundary' });   // trần hang
        z = c.maxZ;
      }
      wide(z, a.maxZ, wall);
    }
    if (r.id === ROOMS.length) { add(o, e, o, a.minZ); continue; }
    const link = { minZ: a.minZ - LINK.len, maxZ: a.minZ };
    add(o, -LINK.half, link.minZ, link.maxZ); add(LINK.half, e, link.minZ, link.maxZ);
  }
  add(o, e, SHIFT, e);
  // Nóc tường hai đầu sân: nhảy từ bệ cao lên đứng đó thì quái cận chiến không với tới, nên chặn hẳn phía trên
  for (const r of ROOMS) for (const p of r.pieces) if (p.name === 'wall') out.push({ ...pieceRect(r.id, p), minY: p.top, maxY: KV.wallH, kind: 'boundary' });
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

/** Máy và thùng đạn có hộp chặn, khớp hình trong game/vucDa/mineProps.ts: [mốc, rộng x, sâu y, cao] của từng ải. Chốt ải 4 phải cao trên 1,2 m, thấp hơn thì lưới đi lại nhận nóc chốt làm sàn. */
const SOLID_PROPS: Record<number, [string, number, number, number][]> = {
  1: [['A', 1.5, 1.3, 1], ['F', 0.8, 1.1, 1.7]], 2: [['A', 1.5, 1.3, 1]], 3: [['A', 1.5, 1.3, 1], ['V', 1.15, 0.9, 1.2], ['F', 0.8, 1.1, 1.7]],
  4: [['A', 1.3, 1, 1], ['F', 0.8, 0.7, 1.3]], 5: [['A', 1.5, 1.3, 1], ['W', 2.4, 1.3, 1.2]],
};
/** Hộp chặn của một máy hoặc thùng đạn. `mark` 'A' là thùng đạn, luôn có mặt; máy thì chế độ hạ hộp xuống khi máy không có trên sân. */
export interface PropBox { stage: number; mark: string; x: number; z: number; y: number; top: number; box: AABB }
export function makePropBoxes(): PropBox[] {
  return ROOMS.flatMap((r) => SOLID_PROPS[r.id].flatMap(([mark, w, d, h]) => marks(r.id, mark).map((p) => ({
    stage: r.id, mark, x: p.x, z: p.z, y: p.y, top: p.y + h, box: { minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2, minY: p.y, maxY: p.y + h, kind: 'crate' as const },
  }))));
}
/** Dựng hoặc hạ hộp chặn của một máy (đổi độ cao, lưới va chạm chỉ chia theo x, z). */
export function setPropBox(p: PropBox, on: boolean) { p.box.minY = on ? p.y : -60; p.box.maxY = on ? p.top : -59; }

/** Lưới chắn vô hình ở miệng hang: người không vào được, quái / đạn / tầm nhìn đi qua. Hạ xuống lúc dựng lưới đi lại, chế độ nâng lên khi vào trận. */
export function makeCaveGates(): AABB[] {
  return CAVES.map((c) => ({ minX: c.wall - 0.15, maxX: c.wall + 0.15, minZ: c.minZ, maxZ: c.maxZ, minY: -60, maxY: -59, kind: 'boundary' as const, noShot: true }));
}
export function setCaveGate(b: AABB, closed: boolean) { b.minY = closed ? 0 : -60; b.maxY = closed ? KV.wallH : -59; }
