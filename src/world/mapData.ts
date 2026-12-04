import type { GrenadeId } from '../game/weapons';
import type { AABB, BoxKind } from './collision';

/**
 * Bản đồ "Phố Chợ" — bố cục 3 đường.
 * Lưới 30×30 ô, mỗi ô 4 m → 120 × 120 m. Bắc (-Z) là phe Phòng thủ, Nam (+Z) là phe Tấn công.
 * Tọa độ "ô" (c, r): c tăng theo +X, r tăng theo +Z. Thế giới: x = -60 + c*4.
 */
export const CELL = 4;
export const GRID = 30;
export const ORIGIN = -60;
export const MAP_SIZE = CELL * GRID;

export const cx = (c: number) => ORIGIN + c * CELL;
export const cz = (r: number) => ORIGIN + r * CELL;

export type ZoneId = 'A' | 'B' | 'D' | 'T' | 'mid' | 'open';

export interface Zone { id: ZoneId; name: string; minX: number; minZ: number; maxX: number; maxZ: number }
export interface Rect { minX: number; minZ: number; maxX: number; maxZ: number }

export interface MapData {
  grid: string[][];
  boxes: AABB[];
  zones: Zone[];
  spawns: { defend: { x: number; z: number }[]; attack: { x: number; z: number }[] };
  /** Điểm đứng giữ cho phe Phòng thủ. */
  holds: { A: P[]; B: P[]; mid: P[] };
  /** Các tuyến đường phe Tấn công dùng tới từng khu bom (điểm qua). */
  routes: { A: P[][]; B: P[][] };
  siteCenters: { A: P; B: P };
  /** Lựu phe Tấn công ném khi ập vào khu (chặn lối tiếp viện, đốt góc, chớp đầu khu). */
  utility: { A: UtilSpot[]; B: UtilSpot[] };
  /** Vùng được đặt bom ở mỗi khu. */
  bombsites: { A: Rect; B: Rect };
  /** Góc đặt bom khó gỡ mà bot hay chọn. */
  plantSpots: { A: P[]; B: P[] };
  /** Vùng mua đồ (khu xuất phát mỗi phe). */
  buyZones: { attack: Rect; defend: Rect };
  /** Tên khu vực để hiện trên radar/HUD. */
  callouts: { name: string; x: number; z: number }[];
}

export interface P { x: number; z: number }
export interface UtilSpot { type: GrenadeId; at: P; y: number; name: string }

const p = (c: number, r: number): P => ({ x: cx(c), z: cz(r) });

function hash(a: number, b: number) {
  let h = (a * 374761393 + b * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function buildMapData(): MapData {
  const grid: string[][] = [];
  for (let r = 0; r < GRID; r++) grid.push(new Array(GRID).fill('#'));
  const carve = (c0: number, r0: number, c1: number, r1: number, ch = '.') => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) grid[r][c] = ch;
  };

  // Xuất phát Phòng thủ (bắc)
  carve(11, 1, 18, 4, 'D');
  // Lối từ spawn Phòng thủ sang A và B
  carve(6, 2, 10, 3);
  carve(19, 2, 23, 3);
  // Khu bom A · Chợ (tây bắc) — đánh gần
  carve(2, 2, 9, 9, 'A');
  // Khu bom B · Ngã tư (đông bắc) — đánh xa
  carve(20, 2, 27, 9, 'B');
  // Spawn Phòng thủ → giữa
  carve(14, 5, 15, 8);
  // Giữa bản đồ · Vườn hoa
  carve(12, 9, 17, 19, 'M');
  // Giữa → A (lối ngắn)
  carve(6, 10, 7, 12);
  carve(8, 11, 11, 12);
  // Giữa → B
  carve(18, 13, 23, 14);
  carve(22, 10, 23, 12);
  // Đường lớn (Long A) — hai làn, dài, lộ thiên
  carve(2, 10, 4, 25);
  carve(5, 24, 10, 25);
  // Xuất phát Tấn công (nam)
  carve(10, 25, 19, 28, 'T');
  // Spawn Tấn công → giữa
  carve(14, 20, 15, 24);
  // Hẻm nhỏ dẫn tới B — ngắn, quanh co
  carve(20, 26, 24, 27);
  carve(23, 18, 24, 26);
  carve(24, 17, 27, 18);
  carve(26, 10, 27, 17);

  const boxes: AABB[] = [];

  // Gộp các ô tường thành hình chữ nhật lớn (greedy) để giảm số hộp
  const used: boolean[][] = grid.map((row) => row.map(() => false));
  for (let r = 0; r < GRID; r++) {
    for (let c = 0; c < GRID; c++) {
      if (grid[r][c] !== '#' || used[r][c]) continue;
      let w = 0;
      while (c + w < GRID && grid[r][c + w] === '#' && !used[r][c + w] && w < 4) w++;
      let h = 1;
      outer: while (r + h < GRID && h < 4) {
        for (let k = 0; k < w; k++) if (grid[r + h][c + k] !== '#' || used[r + h][c + k]) break outer;
        h++;
      }
      for (let rr = r; rr < r + h; rr++) for (let cc = c; cc < c + w; cc++) used[rr][cc] = true;
      const height = 6 + Math.floor(hash(c, r) * 4) * 1.5; // nhà ống 2–4 tầng
      boxes.push({ minX: cx(c), minY: 0, minZ: cz(r), maxX: cx(c + w), maxY: height, maxZ: cz(r + h), kind: 'wall' });
    }
  }

  // Đạo cụ: (tâm theo tọa độ ô, rộng X, sâu Z, cao) — mét
  const prop = (c: number, r: number, w: number, d: number, h: number, kind: BoxKind) => {
    const x = cx(c), z = cz(r);
    boxes.push({ minX: x - w / 2, minY: 0, minZ: z - d / 2, maxX: x + w / 2, maxY: h, maxZ: z + d / 2, kind });
  };
  // Khu A · Chợ: sạp hàng, thùng, xe
  prop(4.0, 4.0, 2, 2, 1.1, 'crate');
  prop(7.5, 6.0, 2, 2, 2.2, 'crate');
  prop(3.5, 8.5, 3.6, 1.8, 1.4, 'car');
  prop(8.5, 3.2, 1.8, 1.8, 1.1, 'crate');
  prop(6.0, 3.6, 3.2, 1.2, 0.9, 'stall');
  prop(5.2, 6.8, 1.2, 3.2, 0.9, 'stall');
  // Khu B · Ngã tư: xe tải, thùng
  prop(22.5, 4.0, 2, 2, 2.2, 'crate');
  prop(25.5, 5.5, 2, 2, 1.1, 'crate');
  prop(24.0, 8.4, 5, 2.2, 2.6, 'truck');
  prop(21.2, 7.5, 1.6, 1.6, 1.1, 'crate');
  // Giữa · Vườn hoa
  prop(13.0, 11.5, 2, 2, 1.1, 'crate');
  prop(17.0, 15.0, 2, 2, 1.1, 'crate');
  prop(15.0, 17.0, 4, 4, 0.7, 'planter');
  prop(12.6, 14.5, 1.6, 1.6, 2.0, 'crate');
  // Đường lớn
  prop(3.3, 15.0, 1.8, 3.6, 1.4, 'car');
  prop(4.4, 20.5, 1.4, 1.4, 1.1, 'crate');
  // Hẻm
  prop(23.5, 21.5, 1.2, 1.2, 1.1, 'crate');
  prop(27.4, 13.0, 1.2, 2, 1.1, 'crate');
  // Lối nối
  prop(9.5, 11.6, 1.4, 1.4, 1.1, 'crate');
  prop(20.0, 14.3, 1.4, 1.4, 1.1, 'crate');
  // Spawn
  prop(12.0, 2.0, 1.6, 1.6, 1.1, 'crate');
  // Ván gỗ / cửa gỗ mỏng — đạn xuyên được
  prop(23.4, 22.9, 3.0, 0.15, 2.4, 'wood');   // Hẻm: ván chắn so le tạo lối quanh co
  prop(24.6, 20.4, 3.0, 0.15, 2.4, 'wood');
  prop(25.9, 17.55, 0.15, 2.6, 2.4, 'wood');
  prop(2.6, 10.6, 3.2, 0.15, 2.2, 'wood');    // Đường lớn → A: cửa gỗ chợ
  prop(7.5, 11.0, 0.15, 2.4, 2.2, 'wood');    // Lối ngắn → A
  prop(15.0, 12.5, 8.6, 0.2, 2.6, 'wood');
  // Xe máy đỗ sát tường (dọc Z: rộng 0.7 × dài 1.9; dọc X thì ngược lại)
  const motoZ = (c: number, r: number) => prop(c, r, 0.7, 1.9, 1.1, 'moto');
  const motoX = (c: number, r: number) => prop(c, r, 1.9, 0.7, 1.1, 'moto');
  motoZ(2.13, 17.4); motoZ(2.13, 17.95); motoZ(2.13, 22.7);  // Đường lớn
  motoZ(15.87, 21.4); motoZ(15.87, 21.95);                    // Tấn công → giữa
  motoX(21.0, 13.13); motoX(21.55, 13.13);                    // Giữa → B
  motoX(17.3, 1.13); motoX(17.85, 1.13);                      // Xuất phát Phòng thủ
  motoZ(9.87, 7.6);                                           // Khu A
  motoZ(27.87, 6.6);                                          // Khu B    // Giữa: bảng quảng cáo gỗ — chặn tầm nhìn thẳng từ chỗ xuất phát bên này sang bên kia
  prop(20.6, 3.4, 0.15, 2.4, 2.2, 'wood');    // Lối Phòng thủ → B
  prop(19.0, 13.25, 0.15, 2.6, 2.0, 'wood');  // Giữa → B
  prop(17.6, 27.6, 1.6, 1.6, 1.1, 'crate');

  const zoneOf = (id: ZoneId, name: string, c0: number, r0: number, c1: number, r1: number): Zone =>
    ({ id, name, minX: cx(c0), minZ: cz(r0), maxX: cx(c1 + 1), maxZ: cz(r1 + 1) });

  return {
    grid,
    boxes,
    zones: [
      zoneOf('A', 'Khu A · Chợ', 2, 2, 9, 9),
      zoneOf('B', 'Khu B · Ngã tư', 20, 2, 27, 9),
      zoneOf('D', 'Xuất phát Phòng thủ', 11, 1, 18, 4),
      zoneOf('T', 'Xuất phát Tấn công', 10, 25, 19, 28),
      zoneOf('mid', 'Giữa · Vườn hoa', 12, 9, 17, 19),
    ],
    spawns: {
      defend: [p(13.5, 2.5), p(15, 2.5), p(16.5, 2.5), p(14, 4), p(16, 4)],
      attack: [p(12.5, 27), p(14, 27.5), p(15.5, 27), p(16.5, 26), p(14.5, 26)],
    },
    holds: {
      A: [p(5.0, 5.2), p(8.6, 8.4), p(3.0, 3.0), p(8.8, 4.6)],
      B: [p(21.0, 5.5), p(26.6, 8.6), p(26.8, 3.0), p(23.4, 6.4)],
      mid: [p(14.9, 9.4), p(12.6, 9.6), p(17.4, 9.6)],
    },
    routes: {
      A: [
        [p(3.5, 22), p(3.5, 12)],             // Đường lớn
        [p(15, 18), p(10.5, 11.8), p(6.8, 10.5)], // Giữa → lối ngắn
      ],
      B: [
        [p(22, 26.5), p(23.8, 20), p(26.8, 14), p(26.6, 11.2)], // Hẻm (tập kết sát cửa B)
        [p(15, 18), p(19.5, 13.6), p(22.8, 11)], // Giữa → B
      ],
    },
    siteCenters: { A: p(6, 6), B: p(24, 5.5) },
    utility: {
      A: [
        { type: 'luuKhoi', at: p(10.2, 3.0), y: 0, name: 'lối Phòng thủ sang A' },
        { type: 'luuKhoi', at: p(8.6, 5.0), y: 0, name: 'góc thùng A' },
        { type: 'luuChay', at: p(3.0, 3.0), y: 0, name: 'góc trong A' },
        { type: 'luuChop', at: p(6.0, 6.5), y: 2.5, name: 'giữa khu A' },
        { type: 'luuChop', at: p(5.0, 4.5), y: 2.5, name: 'trong khu A' },
      ],
      B: [
        { type: 'luuKhoi', at: p(19.6, 3.0), y: 0, name: 'lối Phòng thủ sang B' },
        { type: 'luuKhoi', at: p(21.2, 5.6), y: 0, name: 'góc trái B' },
        { type: 'luuChay', at: p(26.6, 3.0), y: 0, name: 'góc trong B' },
        { type: 'luuChop', at: p(24.5, 6.0), y: 3, name: 'giữa khu B' },
        { type: 'luuChop', at: p(22.0, 4.0), y: 3, name: 'trong khu B' },
      ],
    },
    bombsites: { A: rectAround(p(6, 6), 9), B: rectAround(p(24, 5.5), 9) },
    plantSpots: {
      A: [p(6.9, 6.7), p(4.6, 4.0), p(6.0, 5.2), p(8.2, 7.0)],
      B: [p(22.9, 4.6), p(25.0, 6.3), p(23.6, 7.0), p(26.0, 4.6)],
    },
    buyZones: { defend: rectCells(11, 1, 18, 4), attack: rectCells(10, 25, 19, 28) },
    callouts: [
      { name: 'A', ...p(6, 6) },
      { name: 'B', ...p(24, 6) },
      { name: 'Giữa', ...p(15, 14) },
      { name: 'Đường lớn', ...p(3.5, 18) },
      { name: 'Hẻm', ...p(25, 18) },
    ],
  };
}

function rectAround(c: P, half: number): Rect {
  return { minX: c.x - half, minZ: c.z - half, maxX: c.x + half, maxZ: c.z + half };
}
function rectCells(c0: number, r0: number, c1: number, r1: number): Rect {
  return { minX: cx(c0), minZ: cz(r0), maxX: cx(c1 + 1), maxZ: cz(r1 + 1) };
}
export const inRect = (r: Rect, x: number, z: number) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

export function zoneAt(map: MapData, x: number, z: number): Zone | null {
  for (const zn of map.zones) if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn;
  return null;
}
