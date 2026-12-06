import type { GrenadeId } from '../game/weapons';
import type { AABB, BoxKind } from './collision';
import pho from './phoCho.json';

/**
 * Bản đồ "Phố Chợ" — bố cục 3 đường, lấy từ map_pho_cho.glb (scripts/import-pho-cho.mjs xuất
 * hộp va chạm, lưới đi lại, điểm đánh dấu ra phoCho.json).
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
  /** Hộp va chạm của game (đạn, tầm nhìn, đi lại). Đồ vật trên đường là các hộp nhỏ bám sát hình thật. */
  boxes: AABB[];
  /** Mỗi vật cản một hộp bọc ngoài (để vẽ bản đồ dự phòng khi không tải được .glb). Thứ tự: hộp trong .glb rồi tới vật cản game tự thêm. */
  shapes: AABB[];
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

const P = (x: number, z: number): P => ({ x, z });

/** Loại hộp va chạm trong .glb → loại vật cản của game (quyết định đạn xuyên, hình trên radar). */
function kindOf(type: string, h: number): BoxKind {
  if (type === 'boundary') return 'boundary';
  if (type.startsWith('crate')) return 'crate';
  if (type === 'vehicle') return h > 2.2 ? 'truck' : 'car';
  if (type === 'stall' || type === 'kiosk' || type === 'cart') return 'stall';
  if (type === 'barrier' || type === 'fountain' || type === 'planter') return 'planter';
  return 'wall';   // nhà, cổng, cột (đèn, điện), cây
}

const marker = (name: string) => (pho.markers as Record<string, { x: number; z: number; extras: { size?: number[] } }>)[name];
function markerRect(name: string): Rect {
  const m = marker(name), [w, , d] = m.extras.size!;
  return { minX: m.x - w / 2, minZ: m.z - d / 2, maxX: m.x + w / 2, maxZ: m.z + d / 2 };
}

export function buildMapData(): MapData {
  const grid = pho.navGrid.rows.map((r) => r.split(''));
  const shapes: AABB[] = [];
  const boxes: AABB[] = [];
  for (const c of pho.colliders as { type: string; min: number[]; max: number[]; parts?: number[][] }[]) {
    const kind = kindOf(c.type, c.max[1] - c.min[1]);
    shapes.push({ minX: c.min[0], minY: c.min[1], minZ: c.min[2], maxX: c.max[0], maxY: c.max[1], maxZ: c.max[2], kind });
    // Đồ vật trên đường: dùng các hộp sát hình (scripts/import-pho-cho.mjs) thay cho hộp bọc ngoài
    if (c.parts?.length) for (const p of c.parts) boxes.push({ minX: p[0], minY: p[1], minZ: p[2], maxX: p[3], maxY: p[4], maxZ: p[5], kind });
    else boxes.push(shapes[shapes.length - 1]);
  }
  const extra = (b: AABB) => { boxes.push(b); shapes.push(b); };
  // Bảng quảng cáo gỗ so le giữa đường Tấn công → giữa: chặn tầm nhìn thẳng giữa hai chỗ xuất phát
  // (đạn xuyên được). Vẽ riêng trong mapBuilder.
  extra({ minX: -4, minY: 0, minZ: 29.925, maxX: 0.5, maxY: 2.4, maxZ: 30.075, kind: 'wood' });
  extra({ minX: -0.5, minY: 0, minZ: 21.925, maxX: 4, maxY: 2.4, maxZ: 22.075, kind: 'wood' });
  // Thùng hàng trong Công viên giúp phe Tấn công băng qua giữa (đạn xuyên được một phần). Vẽ riêng trong mapBuilder.
  // - Dãy thùng trước miệng lối Giữa của phe Thủ: người giữ giữa không còn nhìn thẳng xuyên Công viên.
  // - Hai đống thùng hai bên: che đường băng sang Nối A / Nối B khỏi tầm bắn chéo từ trong khu A / B.
  extra({ minX: -3, minY: 0, minZ: -9.2, maxX: 3, maxY: 2.2, maxZ: -8, kind: 'crate' });
  extra({ minX: 10, minY: 0, minZ: -7, maxX: 13, maxY: 2.2, maxZ: -5.8, kind: 'crate' });
  extra({ minX: -13, minY: 0, minZ: -7, maxX: -10, maxY: 2.2, maxZ: -5.8, kind: 'crate' });

  const spawns = (t: string) => [1, 2, 3, 4, 5].map((i) => { const m = marker(`spawn_${t}_${i}`); return P(m.x, m.z); });
  const A = markerRect('site_A'), B = markerRect('site_B');
  const zone = (id: ZoneId, name: string, r: Rect): Zone => ({ id, name, ...r });

  return {
    grid,
    boxes,
    shapes,
    zones: [
      zone('A', 'Khu A · Chợ', A),
      zone('B', 'Khu B · Ngã tư', B),
      zone('D', 'Xuất phát Phòng thủ', { minX: -16, minZ: -56, maxX: 16, maxZ: -44 }),
      zone('T', 'Xuất phát Tấn công', { minX: -16, minZ: 40, maxX: 16, maxZ: 56 }),
      zone('mid', 'Giữa · Công viên', { minX: -16, minZ: -12, maxX: 16, maxZ: 12 }),
    ],
    spawns: { defend: spawns('CT'), attack: spawns('T') },
    holds: {
      A: [P(-52, -36), P(-20, -36), P(-44, -28.5), P(-22, -20)],
      B: [P(52, -33), P(37, -36), P(44.5, -25), P(20, -36)],
      mid: [P(0, -20), P(-2, -14), P(2, -30)],
    },
    routes: {
      A: [
        [P(-48, 46), P(-48, 10), P(-48, -6)],             // Đường lớn
        [P(2.5, 34), P(0, 4), P(-8, -3), P(-26, -7)],      // Giữa → Nối A
      ],
      B: [
        [P(40, 48), P(46, 30), P(46, 18), P(38, 15), P(38, 5), P(46, 2), P(46, -6)], // Hẻm nhỏ (tập kết sát cửa B)
        [P(2.5, 34), P(8, -2), P(24, -7)],                  // Giữa → Nối B
      ],
    },
    siteCenters: { A: P(marker('site_A').x, marker('site_A').z), B: P(marker('site_B').x, marker('site_B').z) },
    utility: {
      A: [
        { type: 'luuKhoi', at: P(-40, -40), y: 0, name: 'Market Gate' },
        { type: 'luuKhoi', at: P(-20, -16), y: 0, name: 'A Connector corner' },
        { type: 'luuChay', at: P(-52, -36), y: 0, name: 'back of A' },
        { type: 'luuChop', at: P(-36, -26), y: 2.5, name: 'A site' },
        { type: 'luuChop', at: P(-46, -20), y: 2.5, name: 'deep A' },
      ],
      B: [
        { type: 'luuKhoi', at: P(38, -41), y: 0, name: 'defender path to B' },
        { type: 'luuKhoi', at: P(37, -36), y: 0, name: 'behind the truck' },
        { type: 'luuChay', at: P(52, -33), y: 0, name: 'kiosk corner' },
        { type: 'luuChop', at: P(36, -26), y: 3, name: 'B site' },
        { type: 'luuChop', at: P(24, -20), y: 3, name: 'deep B' },
      ],
    },
    bombsites: { A, B },
    plantSpots: {
      A: [P(-37, -28.5), P(-30, -22), P(-50, -22), P(-44, -36)],
      B: [P(38, -28), P(46, -28), P(30, -30), P(26, -22)],
    },
    buyZones: { defend: markerRect('buyzone_CT'), attack: markerRect('buyzone_T') },
    callouts: [
      { name: 'A · Chợ', ...P(-36, -26) },
      { name: 'Cổng chợ', ...P(-38, -40) },
      { name: 'B · Ngã tư', ...P(36, -26) },
      { name: 'Công viên', ...P(0, 0) },
      { name: 'Đường lớn', ...P(-48, 18) },
      { name: 'Hẻm nhỏ', ...P(46, 26) },
      { name: 'Nối A', ...P(-24, -8) },
      { name: 'Nối B', ...P(24, -8) },
    ],
  };
}

export const inRect = (r: Rect, x: number, z: number) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

export function zoneAt(map: MapData, x: number, z: number): Zone | null {
  for (const zn of map.zones) if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn;
  return null;
}
