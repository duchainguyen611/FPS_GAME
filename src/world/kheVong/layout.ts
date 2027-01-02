import type { AABB, Pit } from '../collision';
import raw from './layout.json';
import { RAY } from './own/ray13';
import yards from './yards.json';

/**
 * Map của chế độ Vượt ải: năm sân gốc (layout.json, Diem_Nong_Vuc_Da_5P.md mục 12) và tám sân thêm ở bản 2.3
 * (yards.json, sinh bằng tools/vuot-ai/make-yards.mjs), bỏ sân 4 "Đường ray treo": việc đẩy toa của nó nay ở sân 13 (người dùng 2026-12-28:
 * "gộp map đẩy xe hàng và map con gà chung 1 map", "đúng 12 ván 12 boss"). Mười hai sân xếp vào ba khe mỏ song song ({@link GORGES}),
 * mỗi khe là một dãy sân nối nhau dọc −Z quanh trục x = `cx`; mỗi lúc chỉ hiện hình của khe đang đánh.
 * Cả đội đi bộ một mạch theo {@link ROUTE}: qua cổng và hành lang trong khe, qua hầm nối ({@link crosses}) sang khe sau.
 * Hình (build.ts), va chạm (data.ts) và luật (game/vucDa) đều lấy số từ đây nên không lệch nhau.
 * Toạ độ sân: x sang phải, y đi sâu vào mỏ. Thế giới: x − rộng/2 + cx, z = SHIFT − lệch − y (đi về −Z).
 */
export type PieceKind = 'floor' | 'solid' | 'ramp' | 'paint' | 'void';
export interface Piece { name: string; x: number; y: number; w: number; d: number; top: number; color: number; thick: number; kind: PieceKind; slope: number }
export interface Marker { id: string; x: number; y: number; h: number }
/** `cx`: trục x của khe mỏ chứa sân; `boss`: con giáp của tám sân mới (năm sân gốc: xem game/vucDa). */
export interface Room { id: number; name: string; boss?: string; cx: number; width: number; depth: number; offset: number; pieces: Piece[]; marks: Marker[] }
export interface Spot { x: number; y: number; z: number }

type Row = [string, number, number, number, number, number, number, number, string, number];
interface RawRoom { id: number; name: string; boss?: string; cx?: number; width: number; depth: number; offset: number; mesh: Row[]; markers: [string, number, number, number][] }

/** Cả tuyến sâu 314 m: dời để nằm giữa gốc toạ độ. */
export const SHIFT = 157;
/** Khung bản đồ vuông bọc cả tuyến (ô 4 m). */
export const KV = { cell: 4, grid: 82, origin: -164, pitY: -7, wallH: 20 } as const;

/**
 * Mỗi ải đúng một thùng đạn ở chỗ an toàn (người dùng 2026-12-26: "thùng đạn chỉ có 1 cái thôi và để chỗ nào an toàn cho cả 5 ải"),
 * thay hai điểm `A` ở góc sân của gói đặc tả. [x, y, cao] theo toạ độ sân, cách mọi miệng hang trên 20 m:
 * 1, 2: sát tường cạnh cửa vào; 3: đầu bệ khô giữa sân, nước dâng không tới; 5: sau bệ đá trú.
 * 6–13: sát tường cạnh chỗ vào sân.
 */
const AMMO: Record<number, [number, number, number]> = {
  1: [17.5, 2, 0], 2: [22.5, 2, 0], 3: [22.5, 10, 0.6], 5: [23, 11, 0],
  6: [20.4, 1.6, 0], 7: [22.2, 1.6, 0], 8: [20.4, 1.6, 0], 9: [22.2, 1.6, 0], 10: [26.2, 1.6, 0], 11: [20.4, 1.6, 0], 12: [22.2, 1.6, 0], 13: [13.6, 1.6, 0],
};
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
/** Sân không dùng nữa (số liệu vẫn giữ trong file gốc). */
const DROPPED = 4;
/** Chỗ mới của hai sân so với file gốc: Đường Ray Mặt Trời nối ngay sau sân 3, Giếng Thiên Đồng về cuối tuyến. */
const MOVED: Record<number, { cx: number; offset: number }> = { 13: { cx: 0, offset: 156 }, 5: { cx: 110, offset: 224 } };
/** Hầm nối giữa hai khe: đoạn hành lang trước cửa vào (y < 0) hoặc sau cửa ra của các sân này. */
const HEAD = [6, 10], TAIL = [13, 9];
const joint = (r: RawRoom): Piece[] => [HEAD.includes(r.id) ? -5 : 0, TAIL.includes(r.id) ? r.depth + 5 : 0].filter((y) => y).map((y) => ({ name: 'link', x: r.width / 2, y, w: 8, d: 10, top: 0, color: 1, thick: 0.45, kind: 'floor', slope: 0 }));
/** Tên hiện trong game khác tên trong file gốc. */
const NAMED: Record<number, string> = { 1: 'Trạm cân', 13: 'Đường Ray Mặt Trời' };
export const ROOMS: Room[] = [...(raw.rooms as unknown as RawRoom[]), ...(yards.rooms as unknown as RawRoom[])].filter((r) => r.id !== DROPPED).map((r) => ({
  id: r.id, name: NAMED[r.id] ?? r.name, boss: r.boss, cx: MOVED[r.id]?.cx ?? r.cx ?? 0, width: r.width, depth: r.depth, offset: MOVED[r.id]?.offset ?? r.offset,
  pieces: [...cutEdges(r, r.mesh.map(([name, x, y, w, d, top, color, thick, kind, slope]) => ({ name, x, y, w, d, top, color, thick, kind: kind as PieceKind, slope }))), ...joint(r)],
  marks: [...r.markers.filter(([id]) => id !== 'A').map(([id, x, y, h]) => ({ id, x, y, h })), { id: 'A', x: AMMO[r.id][0], y: AMMO[r.id][1], h: AMMO[r.id][2] }],
}));
const BY_ID = new Map(ROOMS.map((r) => [r.id, r]));
export const room = (stage: number): Room => BY_ID.get(stage)!;
export const LINK = { half: 4, len: 10 } as const;
/** Một khe mỏ: dãy sân nối nhau dọc −Z. `minX`, `maxX`: dải lưới dành cho khe này. */
export interface Gorge { id: number; cx: number; rooms: Room[]; minX: number; maxX: number }
const gorge = (id: number, minX: number, maxX: number, ...ids: number[]): Gorge => ({ id, cx: room(ids[0]).cx, rooms: ids.map(room), minX, maxX });
export const GORGES: Gorge[] = [gorge(0, -55, 55, 1, 2, 3, 13), gorge(1, KV.origin, -55, 6, 7, 8, 9), gorge(2, 55, -KV.origin, 10, 11, 12, 5)];
export const gorgeOf = (stage: number): Gorge => GORGES.find((g) => g.rooms.some((r) => r.id === stage))!;
/** Sân kế tiếp trong cùng khe (có hành lang nối), null nếu là sân cuối khe. */
export const nextRoom = (stage: number): Room | null => { const g = gorgeOf(stage).rooms; return g[g.findIndex((r) => r.id === stage) + 1] ?? null; };

/** Tuyến vượt ải: thứ tự đi qua 12 sân. */
export const ROUTE: number[] = GORGES.flatMap((g) => g.rooms.map((r) => r.id));
/** Sân kế tiếp trên tuyến (kể cả ở khe sau); null ở sân cuối. */
export const followOf = (stage: number): number | null => ROUTE[ROUTE.indexOf(stage) + 1] ?? null;
/** Số ải hiện cho người chơi, 1…12. */
export const floorOf = (stage: number) => ROUTE.indexOf(stage) + 1;
/** Cửa ra / cửa vào của sân mở vào hầm nối sang khe khác. */
export const crosses = (stage: number, end: 'entry' | 'exit') => (end === 'entry' ? HEAD : TAIL).includes(stage);
/** Đứng hẳn trong hầm nối sau cửa ra của sân (cách cửa `pad` mét). */
export const inJoint = (stage: number, x: number, z: number, pad: number) => { const p = toRoom(stage, x, z), r = room(stage); return p.y > r.depth + pad && p.y < r.depth + LINK.len && Math.abs(p.x - r.width / 2) < LINK.half; };
/** Hai hầm nối giống hệt nhau: lệch từ hầm sau sân `from` tới hầm trước sân `to`. */
export const jointShift = (from: number, to: number) => { const a = toWorld(from, room(from).width / 2, room(from).depth), b = toWorld(to, room(to).width / 2, -LINK.len); return { x: b.x - a.x, z: b.z - a.z }; };

/** Đổi điểm (x, y) của một sân sang thế giới. */
export const toWorld = (stage: number, x: number, y: number, h = 0): Spot => { const r = room(stage); return { x: x - r.width / 2 + r.cx, y: h, z: SHIFT - r.offset - y }; };
/** Đổi điểm thế giới về toạ độ sân. */
export const toRoom = (stage: number, x: number, z: number) => { const r = room(stage); return { x: x + r.width / 2 - r.cx, y: SHIFT - r.offset - z }; };
/** Các điểm đánh dấu `id` của sân, theo thứ tự trong file. */
export const marks = (stage: number, id: string): Spot[] => room(stage).marks.filter((m) => m.id === id).map((m) => toWorld(stage, m.x, m.y, m.h));
export const inRoom = (stage: number, x: number, z: number, pad = 0) => { const p = toRoom(stage, x, z), r = room(stage); return p.x > pad && p.y > pad && p.x < r.width - pad && p.y < r.depth - pad; };

/** Một hang quái trong thế giới. `side`: −1 vách trái (−X), 1 vách phải; `wall`: x của mặt vách; `mouth`: cửa quái E ngoài sân; `back`: chỗ quái ra đời. */
export interface Cave { stage: number; side: -1 | 1; wall: number; z: number; mouth: Spot; back: Spot; minX: number; maxX: number; minZ: number; maxZ: number }
export const CAVES: Cave[] = ROOMS.flatMap((r) => marks(r.id, 'E').map((mouth) => {
  const side = mouth.x < r.cx ? -1 : 1, wall = r.cx + side * r.width / 2, end = wall + side * CAVE.depth;
  return { stage: r.id, side, wall, z: mouth.z, mouth, back: { x: wall + side * CAVE.from, y: 0, z: mouth.z }, minX: Math.min(wall, end), maxX: Math.max(wall, end), minZ: mouth.z - CAVE.width / 2, maxZ: mouth.z + CAVE.width / 2 } as Cave;
}));
export const cavesOf = (stage: number): Cave[] => CAVES.filter((c) => c.stage === stage);
/** Điểm (x, z) có nằm trong lòng hang nào không (kể cả miệng). */
export const inCave = (x: number, z: number, pad = 0) => CAVES.some((c) => x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad);

/** Sân có toa hàng và chiều dài một vòng ray của nó (m). */
export const RAIL_YARD = 13;
const RAIL = RAY.map(([x, y]) => toWorld(RAIL_YARD, x, y)), RAIL_AT = RAIL.map(() => 0);
for (let i = 1; i < RAIL.length; i++) RAIL_AT[i] = RAIL_AT[i - 1] + Math.hypot(RAIL[i].x - RAIL[i - 1].x, RAIL[i].z - RAIL[i - 1].z);
export const RAIL_LEN = RAIL_AT.at(-1)! + Math.hypot(RAIL[0].x - RAIL.at(-1)!.x, RAIL[0].z - RAIL.at(-1)!.z);
const onRail = (went: number) => {
  const d = ((went % RAIL_LEN) + RAIL_LEN) % RAIL_LEN; let i = RAIL.length - 1; while (RAIL_AT[i] > d) i--;
  const a = RAIL[i], b = RAIL[(i + 1) % RAIL.length], k = (d - RAIL_AT[i]) / ((RAIL_AT[i + 1] ?? RAIL_LEN) - RAIL_AT[i]);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
};
/** Chỗ và hướng của toa sau khi lăn `went` mét dọc vòng ray. Hướng lấy theo dây cung giữa hai cụm bánh nên vào cua không giật; quy ước góc như người chơi (0 là nhìn về −Z). */
export const railAt = (went: number): { x: number; z: number; yaw: number } => { const p = onRail(went), a = onRail(went - 0.9), b = onRail(went + 0.9); return { ...p, yaw: Math.atan2(a.x - b.x, a.z - b.z) }; };

const rect = (stage: number, x0: number, y0: number, x1: number, y1: number) => { const a = toWorld(stage, x0, y0), b = toWorld(stage, x1, y1); return { minX: a.x, maxX: b.x, minZ: b.z, maxZ: a.z }; };
export const pieceRect = (stage: number, p: Piece) => rect(stage, p.x - p.w / 2, p.y - p.d / 2, p.x + p.w / 2, p.y + p.d / 2);

/** Chỗ rơi được: miệng giếng ở sân 5. */
export const holes = (): ReturnType<typeof rect>[] => [rect(5, 18, 25, 46, 48)];
export const pits = (): Pit[] => holes().map((h) => ({ ...h, y: KV.pitY }));
export const overHole = (x: number, z: number) => HOLES.some((h) => x > h.minX && x < h.maxX && z > h.minZ && z < h.maxZ);
const HOLES = holes();

/** Gờ chắn ba mặt miệng giếng (mặt thứ tư là vách đá): ngồi vẫn bắn qua được, đứng nhìn thấy lõi. */
const WELL_RAIL_H = 0.7;
const WELL_RAIL = HOLES.flatMap((g) => { const t = 0.35; return [
  { minX: g.minX - t, maxX: g.maxX + t, minZ: g.maxZ, maxZ: g.maxZ + t },
  { minX: g.minX - t, maxX: g.minX, minZ: g.minZ, maxZ: g.maxZ },
  { minX: g.maxX, maxX: g.maxX + t, minZ: g.minZ, maxZ: g.maxZ },
]; });

/** Khối đặc và dốc của các sân (đạn, tầm nhìn, đi lại). */
export function solidBoxes(): AABB[] {
  const out: AABB[] = [];
  for (const r of ROOMS) for (const p of r.pieces) {
    const box = { ...pieceRect(r.id, p), minY: p.top - p.thick, maxY: p.top };
    if (p.kind === 'solid') out.push({ ...box, minY: Math.max(0, box.minY), kind: p.name === 'guard' ? 'wood' : p.name === 'belt' ? 'crate' : 'wall' });
    else if (p.kind === 'ramp') out.push({ ...box, minY: 0, kind: 'wall', ramp: { axis: 'x', up: p.slope > 0 ? 1 : -1 } });
    else if (p.kind === 'floor' && p.top > 0) out.push({ ...box, minY: 0, kind: 'wall' });
  }
  out.push(...WELL_RAIL.map((b): AABB => ({ ...b, minY: 0, maxY: WELL_RAIL_H, kind: 'wood' })));
  return out;
}

/** Vách đá vô hình ngoài rìa: chặn người, che phần lưới không dùng. Mỗi khe mỏ tự lấp kín dải x của mình. */
export function rimBoxes(): AABB[] {
  const out: AABB[] = [], o = KV.origin, e = o + KV.cell * KV.grid;
  const add = (minX: number, maxX: number, minZ: number, maxZ: number) => { if (maxZ - minZ > 1e-6 && maxX - minX > 1e-6) out.push({ minX, maxX, minZ, maxZ, minY: KV.pitY - 1, maxY: KV.wallH, kind: 'boundary' }); };
  for (const g of GORGES) {
    let top = e;   // mép +Z của phần chưa lấp
    for (const r of g.rooms) {
      const a = rect(r.id, 0, 0, r.width, r.depth);
      if (r === g.rooms[0]) { const pre = crosses(r.id, 'entry') ? LINK.len : 0; add(g.minX, g.maxX, a.maxZ + pre, top); add(g.minX, g.cx - LINK.half, a.maxZ, a.maxZ + pre); add(g.cx + LINK.half, g.maxX, a.maxZ, a.maxZ + pre); }
      for (const side of [-1, 1] as const) {
        const wide = (z0: number, z1: number, wall: number) => (side < 0 ? add(g.minX, wall, z0, z1) : add(wall, g.maxX, z0, z1)), wall = side < 0 ? a.minX : a.maxX;
        let z = a.minZ;
        for (const c of cavesOf(r.id).filter((q) => q.side === side).sort((p, q) => p.minZ - q.minZ)) {
          wide(z, c.minZ, wall); wide(c.minZ, c.maxZ, wall + side * CAVE.depth);   // vách hai bên, đáy hang
          out.push({ minX: c.minX, maxX: c.maxX, minZ: c.minZ, maxZ: c.maxZ, minY: CAVE.height, maxY: KV.wallH, kind: 'boundary' });   // trần hang
          z = c.maxZ;
        }
        wide(z, a.maxZ, wall);
      }
      top = a.minZ;
      if (!nextRoom(r.id) && !crosses(r.id, 'exit')) continue;
      add(g.minX, g.cx - LINK.half, top - LINK.len, top); add(g.cx + LINK.half, g.maxX, top - LINK.len, top); top -= LINK.len;
    }
    add(g.minX, g.maxX, o, top);
  }
  // Nóc tường hai đầu sân, ụ đá góc sân: nhảy từ bệ cao lên đứng đó thì quái cận chiến không với tới, nên chặn hẳn phía trên
  for (const r of ROOMS) for (const p of r.pieces) if (p.name === 'wall' || p.name === 'rock') out.push({ ...pieceRect(r.id, p), minY: p.top, maxY: KV.wallH, kind: 'boundary' });
  // Bể nước: chặn chân ngang lan can (relics.ts, pool), đạn và tầm nhìn đi qua
  for (const r of ROOMS) for (const p of r.pieces) if (p.name === 'pool') out.push({ ...pieceRect(r.id, p), minY: p.top, maxY: 1.5, kind: 'boundary', noShot: true });
  // Miệng giếng rồng: nhảy kiểu gì cũng không qua được gờ; đạn, lựu và tầm nhìn đi qua
  out.push(...WELL_RAIL.map((b): AABB => ({ ...b, minY: WELL_RAIL_H, maxY: KV.wallH, kind: 'boundary', noShot: true })));
  return out;
}

/** Cửa hang: `exit` ở cuối sân, `entry` ở đầu sân sau. Đóng / mở bằng cách đổi độ cao hộp (lưới va chạm chỉ chia theo x, z). */
export interface Door { stage: number; end: 'entry' | 'exit'; box: AABB; z: number }
export function makeDoors(): Door[] {
  const out: Door[] = [];
  for (const g of GORGES) for (const r of g.rooms) for (const end of ['entry', 'exit'] as const) {
    if (r.id === (end === 'entry' ? ROUTE[0] : ROUTE.at(-1))) continue;   // hai đầu tuyến khoá hẳn
    const z = toWorld(r.id, 0, end === 'exit' ? r.depth : 0).z;
    out.push({ stage: r.id, end, z, box: { minX: r.cx - LINK.half - 0.3, maxX: r.cx + LINK.half + 0.3, minZ: z - 0.25, maxZ: z + 0.25, minY: -60, maxY: -59, kind: 'boundary' } });
  }
  return out;
}
export function setDoor(d: Door, closed: boolean) { d.box.minY = closed ? 0 : -60; d.box.maxY = closed ? KV.wallH : -59; }

/** Máy và thùng đạn có hộp chặn, khớp hình trong game/vucDa/mineProps.ts: [mốc, rộng x, sâu y, cao] của từng ải.  */
const SOLID_PROPS: Record<number, [string, number, number, number][]> = {
  1: [['A', 1.5, 1.3, 1], ['F', 0.8, 1.1, 1.7]], 2: [['A', 1.5, 1.3, 1]], 3: [['A', 1.5, 1.3, 1], ['V', 1.15, 0.9, 1.2], ['F', 0.8, 1.1, 1.7]],
  5: [['A', 1.5, 1.3, 1], ['W', 2.4, 1.3, 1.2]],
};
/** Hộp chặn của một máy hoặc thùng đạn. `mark` 'A' là thùng đạn, luôn có mặt; máy thì chế độ hạ hộp xuống khi máy không có trên sân. */
export interface PropBox { stage: number; mark: string; x: number; z: number; y: number; top: number; box: AABB }
export function makePropBoxes(): PropBox[] {
  return ROOMS.flatMap((r) => (SOLID_PROPS[r.id] ?? [['A', 1.5, 1.3, 1]]).flatMap(([mark, w, d, h]) => marks(r.id, mark).map((p) => ({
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
