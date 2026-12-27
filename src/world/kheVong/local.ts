import { CAVES, gorgeOf, pieceRect, room, type Cave, type Piece } from './layout';

/**
 * Hệ toạ độ dựng hình của Vượt ải: mỗi khe mỏ nặn quanh trục x = 0 của riêng nó rồi cả nhóm dời sang `cx` (build.ts),
 * nên mọi hàm dựng vách, cổng, đồ mỏ dùng chung được cho cả ba khe. z giữ nguyên như thế giới. Khe 0 có cx = 0: hai hệ trùng nhau.
 */
export interface LocalCave extends Cave { /** Số thứ tự trong {@link CAVES}: quyết định kiểu miệng hang, đèn, đồ vụn. */ index: number }
const LOCAL: LocalCave[] = CAVES.map((c, index) => { const o = room(c.stage).cx; return { ...c, index, wall: c.wall - o, minX: c.minX - o, maxX: c.maxX - o, mouth: { ...c.mouth, x: c.mouth.x - o }, back: { ...c.back, x: c.back.x - o } }; });
/** Các hang của một sân / của cả khe, theo toạ độ dựng hình. */
export const localCavesOf = (stage: number) => LOCAL.filter((c) => c.stage === stage);
export const localCaves = (gorge: number) => LOCAL.filter((c) => gorgeOf(c.stage).id === gorge);
/** Khung mặt bằng của một khối, theo toạ độ dựng hình. */
export const localRect = (stage: number, p: Piece) => { const q = pieceRect(stage, p), o = room(stage).cx; return { minX: q.minX - o, maxX: q.maxX - o, minZ: q.minZ, maxZ: q.maxZ }; };
