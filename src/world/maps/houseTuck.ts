import type { AABB } from '../collision';

/**
 * Căn nhà góc lùi mặt tiền vào trong để mở rộng lối đi trước cửa (file .glb gốc giữ nguyên). Mặt tiền, ban công, quầy hàng dời nguyên
 * vẹn; khoang nhà ở giữa bị bỏ; tường hồi nhà bên cạnh và mặt đường được bù vào. Hình (fiction/glbEdit.ts tuckGlb) và hộp va chạm
 * (tuckBoxes) cùng đọc danh sách này nên luôn khớp nhau. Sửa xong thì chạy lại `node scripts/map-holes.mjs --map=<map> --write` và
 * `npm run gen:lineups -- <map>`.
 */
export interface HouseTuck {
  /** Cạnh tây, cạnh đông của căn nhà: hồi tây trông ra hẻm, hồi đông áp vào nhà bên cạnh. */
  x0: number; x1: number;
  /** Mặt tiền cũ và mới (trông ra hướng nam), cách nhau đúng một ô nhà nên không mảng tường nào bị cắt dở. */
  from: number; to: number;
  /** Mặt đường, mép mái: hồi nhà bên cạnh lộ ra trong khoảng cao này. */
  floor: number; roof: number;
  /** Vật liệu tường nhà bên cạnh và mặt đường trước nhà. */
  wall: string; pave: string;
  /** Quầy hàng mở cửa ở mặt tiền [minX, maxX, minZ]: lòng quầy dời theo mặt tiền. */
  shop: readonly [number, number, number];
  why: string;
}
/** Ban công, mái hiên nhô khỏi tường tối đa chừng này (m); gờ tường, nẹp cửa thì mỏng hơn `TRIM`. */
const REACH = 1.6, TRIM = 0.13;
/** Lan can mái dày chừng này nằm phía trong mặt tiền. */
const PARAPET = 0.27;

export const HOUSE_TUCKS: Record<string, readonly HouseTuck[]> = {
  // Người dùng 2027-01-02: "chỗ từ mid vào B bé thế người chơi tưởng không có", rồi "bỏ xe máy và mở rộng lối vào B đi". Khe cũ rộng 1,5 m.
  da_nang: [{ x0: -20, x1: -16, from: -28, to: -30, floor: 4, roof: 14.3, wall: 'plaster_pink', pave: 'paving_b', shop: [-17.9, -16.1, -29.65], why: 'Lối từ phố giữa vào Hẻm B rộng 3,5 m' }],
};

type P3 = readonly [number, number, number];
/**
 * Số phận một mảng hình có khung [lo, hi]: 'move' dời theo mặt tiền, 'drop' bỏ, undefined giữ nguyên. `mat`: tên vật liệu.
 */
export function tuckFate(t: HouseTuck, lo: P3, hi: P3, mat: string): 'move' | 'drop' | undefined {
  if (hi[0] > t.x1 + 0.06 || lo[0] < t.x0 - REACH || hi[2] < t.to - 0.06 || hi[2] > t.from + REACH || lo[1] < t.floor - 0.1) return;
  if (lo[1] > t.roof + 1.2 || (lo[0] < t.x0 - 0.01 && lo[2] > t.from + 0.5)) return;   // mái nhà bên cạnh, ban công nhà bên kia hẻm
  if (mat === t.wall || mat === t.pave || (lo[0] < t.x0 - TRIM && hi[0] < t.x0 && lo[2] < t.to - 0.06)) return;
  // Gờ tường của nhà bên cạnh kết thúc đúng mép tường chung: tên gờ giống nhau, phân biệt bằng mép tây
  if (lo[0] > t.x1 - 0.005 && lo[2] > t.from - 0.01 && mat === 'concrete_wall' && hi[1] < t.roof - 0.5) return;
  if (lo[0] >= t.x0 - TRIM && lo[2] >= t.from - PARAPET) return 'move';
  if (lo[0] >= t.shop[0] && hi[0] <= t.shop[1] && lo[2] >= t.shop[2]) return 'move';
  return lo[2] >= t.to - 0.005 || (lo[2] >= t.to - 0.06 && hi[2] > t.to + 0.1) ? 'drop' : undefined;
}

/** Hộp va chạm của map sau khi lùi nhà. */
export function tuckBoxes(mapId: string, boxes: AABB[]): AABB[] {
  return (HOUSE_TUCKS[mapId] ?? []).reduce((list, t) => list.flatMap((b) => tuckBox(t, b)), boxes);
}
const E = 0.01;
function tuckBox(t: HouseTuck, b: AABB): AABB[] {
  const dz = t.to - t.from, edge = t.x1 + 0.25;   // hộp dựng từ khối 0,25 m: đồ của mặt tiền tràn sang nhà bên cạnh tối đa một khối
  if (b.maxY <= t.floor + E || b.maxZ <= t.to + E || b.minZ >= t.from + REACH || b.minX >= t.x1 + E && !(b.maxX <= edge + E && b.minZ >= t.from - E)) return [b];
  if (b.maxX <= t.x0 - REACH || b.minY >= t.roof + 0.6 && b.maxX > edge) return [b];   // mái nhà bên cạnh
  if (b.minX < t.x0 - REACH || b.maxX <= t.x0 + E && b.minZ >= t.from + 0.5 || b.minZ >= t.from + 1.9) return [b];   // nhà bên kia hẻm
  // Đồ gắn ở mặt tiền: dời nguyên
  if (b.minZ >= t.from - PARAPET - E && b.maxX <= edge + E) return b.minX >= t.x0 - 0.25 - E ? [{ ...b, minZ: b.minZ + dz, maxZ: b.maxZ + dz }] : [];
  // Thân nhà và đồ ở hồi tây: co phần nhô qua mặt tiền mới về đúng mặt tiền mới
  const z = (v: number) => (v >= t.from - E ? v + dz : Math.min(v, t.to)), out: AABB[] = [];
  const west = { ...b, maxX: Math.min(b.maxX, t.x1), minZ: z(b.minZ), maxZ: z(b.maxZ) };
  if (west.maxZ - west.minZ > E && west.maxX - west.minX > E) out.push(west);
  if (b.maxX > t.x1 + E) out.push({ ...b, minX: Math.max(b.minX, t.x1) });
  return out;
}
