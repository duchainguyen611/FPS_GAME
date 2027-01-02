import type { AABB } from '../collision';

/**
 * Vật của file .glb được dời sang chỗ khác lúc dựng bản đồ (file gốc giữ nguyên): hình (fiction/glbEdit.ts moveGlb) và hộp va chạm
 * (moveBoxes) cùng đọc danh sách này nên luôn khớp nhau. Sửa xong thì chạy lại `node scripts/map-holes.mjs --map=<map> --write` và
 * `npm run gen:lineups -- <map>`.
 */
export interface MapMove {
  /** Khung ôm trọn vật ở chỗ cũ [minX, minY, minZ, maxX, maxY, maxZ]; vật quay và dời quanh tâm khung. */
  from: readonly [number, number, number, number, number, number];
  /** Tâm vật ở chỗ mới (x, z). */
  to: readonly [number, number];
  /** Quay 90° quanh trục đứng. */
  turn?: boolean;
  why: string;
}

export const MAP_MOVES: Record<string, readonly MapMove[]> = {
  // Khu A (người dùng 2027-01-01): "bê 1 cái gì đó ở ngoài khu đặt bom vào che cho phe tấn công đặt bom". Thùng xanh vốn nằm không ở góc
  // tây nam bến. Đặt ngang giữa khu: chắn Kho hàng, cầu tàu, kè nam; phía bắc (Dốc lên A) để trống cho đồng đội canh. Đo: scripts/site-a-cover.mjs
  sai_gon: [{ from: [-75.4, -0.2, 31.8, -72.6, 2.8, 38.2], to: [-62, 20], turn: true, why: 'Khu A: che người đặt bom khỏi phe Thủ' }],
  // Phố Biển (người dùng 2027-01-02): "những cái cây thì để sát tường"
  da_nang: [
    { from: [-14.55, 3.9, -46.55, -13.45, 5.8, -45.45], to: [-10, -44.62], why: 'Chậu cây: giữa hai cửa nhà, chân tường nam sân phòng thủ' },
    { from: [13.45, 3.9, -46.55, 14.55, 5.8, -45.45], to: [10, -44.62], why: 'Chậu cây: giữa hai cửa nhà, chân tường nam sân phòng thủ' },
    { from: [-35.55, 3.9, -28.55, -34.45, 5.8, -27.45], to: [-35, -26.72], why: 'Chậu cây: nép góc tường, trả lối vào khu B' },
    { from: [32.45, 3.9, -28.55, 33.55, 5.8, -27.45], to: [31, -24.72], why: 'Chậu cây: chân tường gạch, trả lối vào khu A' },
    { from: [-38.55, 3.9, 57.45, -37.45, 5.8, 58.55], to: [-38, 59.38], why: 'Chậu cây: giữa hai cửa nhà, chân tường nam phố tây' },
  ],
};

/** Điểm (x, z) sau khi dời. */
export function movePoint(m: MapMove, x: number, z: number): [number, number] {
  const dx = x - (m.from[0] + m.from[3]) / 2, dz = z - (m.from[2] + m.from[5]) / 2;
  return m.turn ? [m.to[0] + dz, m.to[1] - dx] : [m.to[0] + dx, m.to[1] + dz];
}

/** Dời các hộp va chạm nằm trọn trong khung của vật. */
export function moveBoxes(mapId: string, boxes: AABB[]): AABB[] {
  const list = MAP_MOVES[mapId];
  if (!list) return boxes;
  return boxes.map((b) => {
    const m = list.find(({ from: f }) => b.minX >= f[0] && b.minY >= f[1] && b.minZ >= f[2] && b.maxX <= f[3] && b.maxY <= f[4] && b.maxZ <= f[5]);
    if (!m) return b;
    const [ax, az] = movePoint(m, b.minX, b.minZ), [bx, bz] = movePoint(m, b.maxX, b.maxZ);
    return { ...b, minX: Math.min(ax, bx), maxX: Math.max(ax, bx), minZ: Math.min(az, bz), maxZ: Math.max(az, bz) };
  });
}
