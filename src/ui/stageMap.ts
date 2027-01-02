import { CAVE, inRoom, LINK, nextRoom, room, ROOMS, toWorld } from '../world/kheVong/layout';

/** Vùng thế giới hình chữ nhật (m). */
export interface Area { minX: number; maxX: number; minZ: number; maxZ: number }
/** Bản đồ theo ải (Vực Đá): `area` khung sân, `full` khung sân kèm hang quái hai bên, `shown` thêm lối nối hai đầu: bản đồ lớn chỉ vẽ trong khung này. */
export interface StageMap { area: Area; full: Area; shown: Area }
/** Bán kính lớn nhất (m) bản đồ nhỏ thu vào một lúc: sân dài hơn thế thì khung trượt theo người. */
const RADAR_REACH = 42, MARGIN = 2;

const area = (stage: number): Area => { const r = room(stage), a = toWorld(stage, 0, 0), b = toWorld(stage, r.width, r.depth); return { minX: a.x, maxX: b.x, minZ: b.z, maxZ: a.z }; };
const MAPS = new Map<number, StageMap>(ROOMS.map((r) => { const a = area(r.id), full = { ...a, minX: a.minX - CAVE.depth, maxX: a.maxX + CAVE.depth }; return [r.id, { area: a, full, shown: { ...full, minZ: a.minZ - LINK.len, maxZ: a.maxZ + LINK.len } }]; }));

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
