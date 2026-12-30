import { CAVE, CAVES, crosses, holes, inRoom, nextRoom, KV, LINK, pieceRect, room, ROOMS, toWorld } from '../world/kheVong/layout';

/** Vùng thế giới hình chữ nhật (m). */
export interface Area { minX: number; maxX: number; minZ: number; maxZ: number }
/** Bản đồ theo ải (Vực Đá): `area` khung sân, `full` khung sân kèm hang quái hai bên; hàm vẽ nền trong toạ độ thế giới (m). */
export interface StageMap { area: Area; full: Area; draw(g: CanvasRenderingContext2D): void }
/** Màu nền: đá ngoài sân, sàn, bệ cao, vật che thấp, tường / nhà, khe vực, lòng hang quái. */
const INK = { rock: '#2b2e31', floor: '#a39d90', raised: '#c9c1b0', low: '#6f695e', wall: '#45484c', hole: '#101214', cave: '#6b3a2c' };
/** Bán kính lớn nhất (m) bản đồ nhỏ thu vào một lúc: sân dài hơn thế thì khung trượt theo người. */
const RADAR_REACH = 42, MARGIN = 2, LOW = 1.45;

const area = (stage: number): Area => { const r = room(stage), a = toWorld(stage, 0, 0), b = toWorld(stage, r.width, r.depth); return { minX: a.x, maxX: b.x, minZ: b.z, maxZ: a.z }; };
const fill = (g: CanvasRenderingContext2D, a: Area) => g.fillRect(a.minX, a.minZ, a.maxX - a.minX, a.maxZ - a.minZ);
const HOLES = holes();

function draw(g: CanvasRenderingContext2D) {
  g.fillStyle = INK.rock; g.fillRect(KV.origin * 2, KV.origin * 2, -KV.origin * 4, -KV.origin * 4);
  g.fillStyle = INK.floor;
  for (const r of ROOMS) { const a = area(r.id); fill(g, a); if (nextRoom(r.id) || crosses(r.id, 'exit')) g.fillRect(r.cx - LINK.half, a.minZ - LINK.len, LINK.half * 2, LINK.len); if (crosses(r.id, 'entry')) g.fillRect(r.cx - LINK.half, a.maxZ, LINK.half * 2, LINK.len); }
  g.fillStyle = INK.cave; for (const c of CAVES) fill(g, c);
  g.fillStyle = INK.hole; for (const h of HOLES) fill(g, h);
  g.fillStyle = INK.raised; for (const r of ROOMS) for (const p of r.pieces) if (p.kind === 'ramp' || (p.kind === 'floor' && p.top > 0)) fill(g, pieceRect(r.id, p));
  for (const r of ROOMS) for (const p of r.pieces) if (p.kind === 'solid') { g.fillStyle = p.top <= LOW ? INK.low : INK.wall; fill(g, pieceRect(r.id, p)); }
}
const MAPS = new Map<number, StageMap>(ROOMS.map((r) => { const a = area(r.id); return [r.id, { area: a, full: { ...a, minX: a.minX - CAVE.depth, maxX: a.maxX + CAVE.depth }, draw }]; }));

/** Bản đồ của ải người này đang đứng (lúc chuyển ải: đã qua cửa thì là ải mới). */
export const stageMap = (stage: number, at: { x: number; z: number }): StageMap => { const next = nextRoom(stage)?.id; return MAPS.get(next && inRoom(next, at.x, at.z) ? next : stage)!; };

/**
 * Khung của bản đồ nhỏ xoay theo người chơi, bán kính `px` điểm ảnh: trọn sân nếu vừa {@link RADAR_REACH}, không thì
 * thu một đoạn và trượt theo người, dừng ở hai đầu sân.
 */
export function radarFrame(a: Area, me: { x: number; z: number }, px: number): { x: number; z: number; scale: number } {
  const hw = (a.maxX - a.minX) / 2, hd = (a.maxZ - a.minZ) / 2, whole = Math.hypot(hw, hd), r = Math.min(whole, RADAR_REACH), reach = Math.sqrt(Math.max(0, r * r - hw * hw));
  const slide = Math.max(0, hd - reach), cz = (a.minZ + a.maxZ) / 2;
  return { x: (a.minX + a.maxX) / 2, z: Math.max(cz - slide, Math.min(cz + slide, me.z)), scale: px / (r + MARGIN) };
}
