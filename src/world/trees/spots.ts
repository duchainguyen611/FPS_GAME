import type { AABB } from '../collision';
import POTTED from './potted.json';

/**
 * Chỗ đứng và dáng nghiêng của cây lớn trong map. Tách khỏi phần vẽ để bản đồ va chạm dùng chung mà không kéo theo hình.
 * "Tất cả các cây nhớ không dính tí gì vào tường" (người dùng 2026-12-30): cây giữ chỗ cũ, thân ngả về phía trống, tán ép theo khoảng
 * trống đo từ hình nhà (room.json, scripts/tree-room.mjs). Soát lại bằng scripts/tree-touch.mjs.
 */
export interface BigTree {
  x: number; z: number; /** Mặt nền hoặc mặt bồn ở gốc. */ y: number;
  /** Cao thân; ở độ cao này ngọn thân lệch đúng `lean` mét so với gốc. */ h: number; lean: readonly [number, number];
  /** Bán kính thân ở gốc và ở ngọn. */ r0: number; r1: number;
  /** Tán rộng tối đa bao nhiêu mét quanh trục thân khi không vướng gì. */ reach: number;
  /** Chỗ thân trong file gốc nếu đã dời. */ from?: readonly [number, number];
}
export type TreeMap = 'hue' | 'ha_noi' | 'sai_gon';
/** Hà Nội: đa, bàng, bốn liễu. Sài Gòn: bốn cây dầu; hai cây phía tây trong file gốc mọc xuyên mái hiên và ban công nên nhích ra mép đường. Huế: bốn phượng. */
export const BIG: Record<TreeMap, readonly BigTree[]> = {
  ha_noi: [
    { x: -2, z: 1, y: 0.95, h: 6, lean: [0, 0], r0: 0.75, r1: 0.52, reach: 5.2 },
    { x: -10.6, z: 10.6, y: 0, h: 6.3, lean: [1.15, -1.15], r0: 0.3, r1: 0.1, reach: 3 },
    ...([[28.482, -12.245], [52.533, -12.006], [50.285, 11.782], [28.09, 8.871]] as const).map(([x, z]): BigTree => ({ x, z, y: 0, h: 3.5, lean: [0, 0], r0: 0.22, r1: 0.15, reach: 2.3 })),
  ],
  sai_gon: [
    { x: -54.3, z: -50, y: 0, h: 13.05, lean: [-0.9, 0], r0: 0.45, r1: 0.24, reach: 4.2, from: [-52.7, -50] },
    { x: -54.3, z: -34, y: 0, h: 15.42, lean: [-1.1, 0], r0: 0.45, r1: 0.24, reach: 4.2, from: [-52.7, -34] },
    { x: 2, z: -42, y: 0, h: 13.36, lean: [0, 0], r0: 0.45, r1: 0.24, reach: 4.2 },
    { x: 10, z: -30, y: 0, h: 14.3, lean: [0, -1.3], r0: 0.45, r1: 0.24, reach: 4.2 },
  ],
  hue: ([[-26.5, -9, 0.5, -0.6], [9.5, -9, -0.5, -0.6], [9.5, -24.5, 0.1, 0.9], [-25.5, -25.5, 0, 1.3]] as const).map(([x, z, dx, dz]): BigTree => ({ x, z, y: 0, h: 4.15, lean: [dx, dz], r0: 0.31, r1: 0.24, reach: 3.9 })),
};
/** Trục thân lệch khỏi gốc bao nhiêu ở độ cao `y`: gần gốc thẳng đứng, càng lên càng ngả, quá ngọn thân thì đi thẳng tiếp. */
export function leanAt(t: BigTree, y: number): [number, number] {
  const u = Math.max(0, (y - t.y) / t.h), f = u < 1 ? u ** 1.8 : 1 + (u - 1) * 0.6;
  return [t.lean[0] * f, t.lean[1] * f];
}
/** Hộp va chạm của một thân cây ngả hoặc đã dời: từng đốt 0,5 m ôm sát thân. */
export function trunkBoxes(t: BigTree): AABB[] {
  const n = Math.ceil(t.h / 0.5);
  return Array.from({ length: n }, (_, i): AABB => {
    const a = t.y + (t.h * i) / n, b = t.y + (t.h * (i + 1)) / n, [ax, az] = leanAt(t, a), [bx, bz] = leanAt(t, b), r = (t.r0 + (t.r1 - t.r0) * (i / n)) * 0.96;
    return { minX: t.x + Math.min(ax, bx) - r, maxX: t.x + Math.max(ax, bx) + r, minY: a, maxY: b, minZ: t.z + Math.min(az, bz) - r, maxZ: t.z + Math.max(az, bz) + r, kind: 'wall' };
  });
}
/**
 * Hộp va chạm của tán lá, bụi sân thượng cũ trong .glb Ngõ Nhỏ, Thành Phố: hình đã bỏ mà hộp còn thì thành vật vô hình lơ lửng, lựu ném
 * cao nảy vào. Bỏ hộp nhỏ có tâm nằm trong khối lá cũ; tường nhà to hơn thì giữ, mảnh nhà nhỏ bị bỏ lây do holePatch.json bù lại.
 */
function dropOldLeafBoxes(id: 'ha_noi' | 'sai_gon', boxes: AABB[]): AABB[] {
  const data = POTTED as unknown as Record<string, readonly (readonly number[])[]>, cell = new Map<string, (readonly number[])[]>(), key = (x: number, y: number, z: number) => `${Math.floor(x / 3)},${Math.floor(y / 3)},${Math.floor(z / 3)}`;
  // [x, y, z, nửa cao, nửa rộng, đáy]
  const balls = [...data[id + '_tan'].map(([x, y, z, hy, , r]) => [x, y, z, hy * 1.15, r * 1.15, y - hy * 1.15]), ...data[id].map(([x, y, z, r]) => [x, y, z, r * 1.4, r * 1.4, y - r * 0.6])];
  for (const b of balls) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) { const q = key(b[0] + i * 3, b[1] + j * 3, b[2] + k * 3), l = cell.get(q); if (l) l.push(b); else cell.set(q, [b]); }
  return boxes.filter((b) => {
    if (b.kind === 'boundary' || Math.max(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ) > 2.4) return true;
    const x = (b.minX + b.maxX) / 2, y = (b.minY + b.maxY) / 2, z = (b.minZ + b.maxZ) / 2;
    return !cell.get(key(x, y, z))?.some((q) => b.minY >= q[5] && ((x - q[0]) / q[4]) ** 2 + ((z - q[2]) / q[4]) ** 2 + ((y - q[1]) / q[3]) ** 2 < 1);
  });
}
/** Thay các hộp thẳng đứng của thân cũ (cây đã ngả hoặc đã dời) bằng hộp ôm theo thân mới, bỏ hộp của tán lá cũ. */
export function moveTrunkBoxes(id: TreeMap, boxes: AABB[]): AABB[] {
  const list = BIG[id].filter((t) => t.from || t.lean[0] || t.lean[1]);
  // File gốc ghi thân cũ thành hàng trăm hộp nhỏ chồng nhau từ gốc tới ngọn: bỏ mọi hộp nằm gọn trong cột thân cũ
  const old = (b: AABB) => list.some((t) => { const [x, z] = t.from ?? [t.x, t.z], r = t.r0 + 0.05; return b.minX > x - r && b.maxX < x + r && b.minZ > z - r && b.maxZ < z + r && b.minY > t.y - 0.1 && b.maxY < t.y + t.h + 0.6; });
  return [...(id === 'hue' ? boxes : dropOldLeafBoxes(id, boxes)).filter((b) => !old(b)), ...list.flatMap(trunkBoxes)];
}
