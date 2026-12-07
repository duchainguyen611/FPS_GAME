import type { GrenadeId } from '../game/weapons';
import { setPits, type AABB, type BoxKind, type Pit } from './collision';
import pho from './maps/phoCho.json';
import haNoi from './maps/haNoi.json';
import saiGon from './maps/saiGon.json';

/**
 * Các bản đồ, lấy từ file .glb trong public/assets/map/ (scripts/import-map.mjs xuất hộp va chạm,
 * lưới đi lại, điểm đánh dấu ra src/world/maps/*.json).
 * - Phố Chợ: lưới 30×30 ô, mỗi ô 4 m → 120 × 120 m.
 * - Hà Nội, Sài Gòn: lưới 32×32 ô → 128 × 128 m, có độ cao (sàn cao, dốc, cầu thang, hầm, ban công).
 * Bắc (-Z) là phe Phòng thủ, Nam (+Z) là phe Tấn công.
 * Tọa độ "ô" (c, r): c tăng theo +X, r tăng theo +Z. Thế giới: x = ORIGIN + c*CELL.
 */
export type MapId = 'pho_cho' | 'ha_noi' | 'sai_gon';

/** Danh sách bản đồ chọn được (tên hiện trong menu, file .glb trong public/assets/map/). */
export const MAPS: { id: MapId; name: string; file: string }[] = [
  { id: 'pho_cho', name: 'Huế', file: 'map_pho_cho.glb' },
  { id: 'ha_noi', name: 'Hà Nội', file: 'map_ha_noi.glb' },
  { id: 'sai_gon', name: 'Sài Gòn', file: 'map_sai_gon.glb' },
];
export const isMapId = (v: unknown): v is MapId => MAPS.some((m) => m.id === v);

/**
 * Kích thước bản đồ đang chơi. Đổi theo bản đồ (buildMapData gán lại): mọi nơi dùng (lưới đường đi, radar,
 * bản đồ lớn) đọc giá trị hiện tại.
 */
export let CELL = 4;
export let GRID = 30;
export let ORIGIN = -60;
export let MAP_SIZE = CELL * GRID;

export const cx = (c: number) => ORIGIN + c * CELL;
export const cz = (r: number) => ORIGIN + r * CELL;

/** Khu đặt bom. Phố Chợ, Hà Nội: A, B. Sài Gòn: A, B, C (map.sites cho biết bản đồ có những khu nào). */
export type SiteId = 'A' | 'B' | 'C';
export const ALL_SITES: SiteId[] = ['A', 'B', 'C'];
/** Dữ liệu theo khu bom: chỉ có khoá của các khu trong map.sites (luôn duyệt theo map.sites). */
export type SiteRec<T> = Record<SiteId, T>;
/** Dựng dữ liệu theo khu cho đúng các khu của bản đồ. */
export function siteRec<T>(sites: SiteId[], f: (s: SiteId) => T): SiteRec<T> {
  const r: Partial<SiteRec<T>> = {};
  for (const s of sites) r[s] = f(s);
  return r as SiteRec<T>;
}

export type ZoneId = SiteId | 'D' | 'T' | 'mid' | 'open';

export interface Zone { id: ZoneId; name: string; minX: number; minZ: number; maxX: number; maxZ: number }
export interface Rect { minX: number; minZ: number; maxX: number; maxZ: number }

export interface MapData {
  id: MapId;
  name: string;
  /** Kích thước (m) và góc −X −Z của bản đồ. */
  origin: number;
  size: number;
  /** Số hộp đầu tiên trong `shapes` lấy từ .glb (phần sau là vật cản game tự thêm, vẽ riêng). */
  glbShapes: number;
  /** Dữ liệu chiến thuật (chỗ giữ, tuyến đường, lựu…) còn phải tính từ lưới đường đi (mapAuto.ts). */
  auto: boolean;
  /** Tên khu giữa bản đồ (để báo vị trí). */
  midName: string;
  grid: string[][];
  /** Hộp va chạm của game (đạn, tầm nhìn, đi lại). Đồ vật trên đường là các hộp nhỏ bám sát hình thật. */
  boxes: AABB[];
  /** Mỗi vật cản một hộp bọc ngoài (để vẽ bản đồ dự phòng khi không tải được .glb). Thứ tự: hộp trong .glb rồi tới vật cản game tự thêm. */
  shapes: AABB[];
  zones: Zone[];
  spawns: { defend: P[]; attack: P[] };
  /** Các khu đặt bom của bản đồ (2 hoặc 3 khu). */
  sites: SiteId[];
  /** Điểm đứng giữ cho phe Phòng thủ. */
  holds: SiteRec<P[]> & { mid: P[] };
  /** Các tuyến đường phe Tấn công dùng tới từng khu bom (điểm qua). */
  routes: SiteRec<P[][]>;
  siteCenters: SiteRec<P>;
  /** Lựu phe Tấn công ném khi ập vào khu (chặn lối tiếp viện, đốt góc, chớp đầu khu). */
  utility: SiteRec<UtilSpot[]>;
  /** Vùng được đặt bom ở mỗi khu. */
  bombsites: SiteRec<Rect>;
  /** Góc đặt bom khó gỡ mà bot hay chọn. */
  plantSpots: SiteRec<P[]>;
  /** Vùng mua đồ (khu xuất phát mỗi phe). */
  buyZones: { attack: Rect; defend: Rect };
  /** Tên khu vực để hiện trên radar/HUD. */
  callouts: { name: string; x: number; z: number }[];
}

/** Điểm trên bản đồ; y: độ cao mặt đứng (tầng trên, đầu cầu thang…), bỏ trống là mặt đất. */
export interface P { x: number; z: number; y?: number }
export interface UtilSpot { type: GrenadeId; at: P; y: number; name: string }

const P = (x: number, z: number): P => ({ x, z });

/**
 * Hộp va chạm trong file bản đồ (xuất từ .glb, extras của node col_*):
 * - ramp: { axis: 'x' | 'z', up: 1 | -1 } → dốc, mặt trên nghiêng từ min[1] (đầu thấp) tới max[1] (đầu cao),
 *   up = 1: đầu cao ở phía +axis. Đi bộ lên được nếu không dốc quá 45°.
 * - stairs: { axis, up, steps } → cầu thang gồm `steps` bậc đều nhau trong hộp đó (mỗi bậc nên cao ≤ 0,45 m).
 */
interface ColliderJson {
  type: string; min: number[]; max: number[]; parts?: number[][]; penetrable?: boolean;
  ramp?: { axis: 'x' | 'z'; up: number } | number[];
  stairs?: { axis: 'x' | 'z'; up: number; steps: number };
  /** Nhà: đỉnh hộp gốc trong .glb (cao hơn nóc thật). Phần từ max[1] tới đây chỉ chặn người đi. */
  wallTop?: number;
  /** Nhà: hộp chặn đạn / tầm nhìn đã khoét các hốc lõm sâu theo hình thật; hộp gốc khi đó chỉ chặn người đi. */
  shotParts?: number[][];
}

/** Các bậc của cầu thang: bậc i cao (i+1)/steps tổng chiều cao, nằm ở đoạn thứ i tính từ đầu thấp. */
export function stairBoxes(b: AABB, st: { axis: 'x' | 'z'; up: number; steps: number }): AABB[] {
  const n = Math.max(1, Math.round(st.steps));
  const lo = st.axis === 'x' ? b.minX : b.minZ, hi = st.axis === 'x' ? b.maxX : b.maxZ;
  const out: AABB[] = [];
  for (let i = 0; i < n; i++) {
    // Đoạn của bậc i theo trục dốc, đếm từ đầu thấp
    let a = lo + (hi - lo) * (i / n), e = lo + (hi - lo) * ((i + 1) / n);
    if (st.up < 0) { const a2 = hi - (e - lo), e2 = hi - (a - lo); a = a2; e = e2; }
    const top = b.minY + (b.maxY - b.minY) * ((i + 1) / n);
    out.push(st.axis === 'x'
      ? { minX: a, maxX: e, minY: b.minY, maxY: top, minZ: b.minZ, maxZ: b.maxZ, kind: b.kind }
      : { minX: b.minX, maxX: b.maxX, minY: b.minY, maxY: top, minZ: a, maxZ: e, kind: b.kind });
  }
  return out;
}

/** Loại hộp va chạm trong .glb → loại vật cản của game (quyết định đạn xuyên, hình trên radar). */
function kindOf(type: string, h: number, penetrable = false): BoxKind {
  if (type === 'boundary') return 'boundary';
  if (type.startsWith('crate') || type === 'barrel') return 'crate';
  if (type === 'vehicle') return h > 2.2 ? 'truck' : 'car';
  if (type === 'train' || type === 'container') return 'truck';
  if (type === 'stall' || type === 'kiosk' || type === 'cart') return 'stall';
  if (type === 'barrier' || type === 'fountain' || type === 'planter' || type === 'water') return 'planter';
  // Cánh cửa gỗ, lan can ban công: đạn xuyên được (lan can thưa, đứng sau vẫn bị bắn)
  if (type === 'door' || type === 'railing' || penetrable) return 'wood';
  return 'wall';   // nhà, cổng, cột (đèn, điện), cây, sàn, bậc, trần
}


interface MapJson {
  navGrid: { cell_size: number; origin_xz: number[]; rows: string[] };
  colliders: ColliderJson[];
  markers: Record<string, { x: number; y: number; z: number; extras: { size?: number[]; label?: string } }>;
}
const JSONS: Record<MapId, MapJson> = { pho_cho: pho as MapJson, ha_noi: haNoi as MapJson, sai_gon: saiGon as MapJson };

/** Đặt kích thước bản đồ đang chơi theo lưới của file bản đồ. */
function setBounds(j: MapJson) {
  CELL = j.navGrid.cell_size;
  GRID = j.navGrid.rows.length;
  ORIGIN = j.navGrid.origin_xz[0];
  MAP_SIZE = CELL * GRID;
}

/** Hộp va chạm của file bản đồ → hộp của game (shapes: hộp bọc ngoài từng vật; boxes: hộp sát hình). */
function readColliders(j: MapJson) {
  const shapes: AABB[] = [];
  const boxes: AABB[] = [];
  const pits: Pit[] = [];
  for (const c of j.colliders) {
    // Đáy hồ lội được (Hà Nội): không phải vật cản, chỉ hạ mặt đất trong ô đó xuống đáy hồ
    if (c.type === 'pond') { pits.push({ minX: c.min[0], maxX: c.max[0], minZ: c.min[2], maxZ: c.max[2], y: c.max[1] }); continue; }
    let maxY = c.max[1];
    // Mặt nước: khối cao 2 m làm tường vô hình chắn tầm nhìn qua hồ → hạ xuống vừa đủ không lội / nhảy lên được
    if (c.type === 'water') maxY = Math.min(maxY, 1.4);
    const kind = kindOf(c.type, maxY - c.min[1], c.penetrable);
    const shape: AABB = { minX: c.min[0], minY: c.min[1], minZ: c.min[2], maxX: c.max[0], maxY, maxZ: c.max[2], kind };
    // Dốc nghiêng thật ({ axis, up }); bản đồ Hà Nội / Sài Gòn ghi `ramp: [hàng, cột]` (bậc thuộc ô dốc nào) → bỏ qua
    if (c.ramp && !Array.isArray(c.ramp) && (c.ramp.axis === 'x' || c.ramp.axis === 'z')) shape.ramp = { axis: c.ramp.axis, up: c.ramp.up < 0 ? -1 : 1 };
    shapes.push(shape);
    // Cầu thang: chia thành các bậc đặc (mỗi bậc là một hộp từ đáy lên tới mặt bậc)
    if (c.stairs) boxes.push(...stairBoxes(shape, c.stairs));
    // Đồ vật trên đường: dùng các hộp sát hình (scripts/import-pho-cho.mjs) thay cho hộp bọc ngoài
    else if (c.parts?.length) for (const p of c.parts) boxes.push({ minX: p[0], minY: p[1], minZ: p[2], maxX: p[3], maxY: p[4], maxZ: p[5], kind });
    else if (c.shotParts?.length) {
      // Nhà có hốc lõm (lô gia, hiên, cửa hàng thụt vào): hộp gốc chặn người đi, đạn dùng hộp đã khoét
      boxes.push({ ...shape, noShot: true });
      for (const p of c.shotParts) boxes.push({ minX: p[0], minY: p[1], minZ: p[2], maxX: p[3], maxY: p[4], maxZ: p[5], kind, shotOnly: true });
    }
    else boxes.push(shape);
    // Mặt nước: chỉ chặn lội / nhảy xuống hồ, đạn và tầm nhìn bay qua mặt hồ (không thành tường ẩn cao 1,4 m)
    if (c.type === 'water') boxes[boxes.length - 1].noShot = true;
    // Nhà: phần trên nóc thật chỉ chặn người đi (không trèo lên mái), đạn / lựu bay qua được
    if (c.wallTop && c.wallTop > maxY) boxes.push({ ...shape, minY: maxY, maxY: c.wallTop, noShot: true });
  }
  setPits(pits);
  return { shapes, boxes };
}

/** Dữ liệu bản đồ. Bản đồ mới (Hà Nội, Sài Gòn): phần chiến thuật cho bot tính sau bằng prepareMap (mapAuto.ts). */
export function buildMapData(id: MapId = 'pho_cho'): MapData {
  if (id !== 'pho_cho') return buildGenericMap(id);
  setBounds(pho as MapJson);
  const marker = (name: string) => (pho.markers as Record<string, { x: number; z: number; extras: { size?: number[] } }>)[name];
  const markerRect = (name: string): Rect => {
    const m = marker(name), [w, , d] = m.extras.size!;
    return { minX: m.x - w / 2, minZ: m.z - d / 2, maxX: m.x + w / 2, maxZ: m.z + d / 2 };
  };
  const grid = pho.navGrid.rows.map((r) => r.split(''));
  const { shapes, boxes } = readColliders(pho as MapJson);
  const glbShapes = shapes.length;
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
    id: 'pho_cho',
    name: 'Huế',
    origin: ORIGIN,
    size: MAP_SIZE,
    glbShapes,
    auto: false,
    sites: ['A', 'B'],
    midName: 'Công viên',
    grid,
    boxes,
    shapes,
    zones: [
      zone('A', 'Khu A · Chợ Đông Ba', A),
      zone('B', 'Khu B · Ngã tư', B),
      zone('D', 'Xuất phát Phòng thủ', { minX: -16, minZ: -56, maxX: 16, maxZ: -44 }),
      zone('T', 'Xuất phát Tấn công', { minX: -16, minZ: 40, maxX: 16, maxZ: 56 }),
      zone('mid', 'Giữa · Công viên', { minX: -16, minZ: -12, maxX: 16, maxZ: 12 }),
    ],
    spawns: { defend: spawns('CT'), attack: spawns('T') },
    holds: <SiteRec<P[]> & { mid: P[] }>{
      A: [P(-52, -36), P(-20, -36), P(-44, -28.5), P(-22, -20)],
      B: [P(52, -33), P(37, -36), P(44.5, -25), P(20, -36)],
      mid: [P(0, -20), P(-2, -14), P(2, -30)],
    },
    routes: <SiteRec<P[][]>>{
      A: [
        [P(-48, 46), P(-48, 10), P(-48, -6)],             // Đường lớn
        [P(2.5, 34), P(0, 4), P(-8, -3), P(-26, -7)],      // Giữa → Nối A
      ],
      B: [
        [P(40, 48), P(46, 30), P(46, 18), P(38, 15), P(38, 5), P(46, 2), P(46, -6)], // Hẻm nhỏ (tập kết sát cửa B)
        [P(2.5, 34), P(8, -2), P(24, -7)],                  // Giữa → Nối B
      ],
    },
    siteCenters: <SiteRec<P>>{ A: P(marker('site_A').x, marker('site_A').z), B: P(marker('site_B').x, marker('site_B').z) },
    utility: <SiteRec<UtilSpot[]>>{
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
    bombsites: <SiteRec<Rect>>{ A, B },
    plantSpots: <SiteRec<P[]>>{
      A: [P(-37, -28.5), P(-30, -22), P(-50, -22), P(-44, -36)],
      B: [P(38, -28), P(46, -28), P(30, -30), P(26, -22)],
    },
    buyZones: { defend: markerRect('buyzone_CT'), attack: markerRect('buyzone_T') },
    callouts: [
      { name: 'A · Chợ Đông Ba', ...P(-36, -26) },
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

/** Tên có dấu cho các điểm mốc (file bản đồ ghi không dấu). */
const LABELS: Record<string, string> = {
  // Hà Nội
  Cho_Pho_Co: 'Chợ Phố Cổ', Cau_thang_cho: 'Cầu thang chợ', Ban_cong: 'Ban công', Gieng_troi: 'Giếng trời',
  Nha_xuyen: 'Nhà xuyên', Ham_kho: 'Hầm kho', Doc_pho: 'Dốc phố', Ngo_tren: 'Ngõ trên', Phong_tren: 'Phòng trên',
  Cay_da: 'Cây đa', Doc_canh_sat: 'Dốc cảnh sát', San_thuong_ho: 'Sân thượng hồ', Bo_ho: 'Bờ hồ', Cau_do: 'Cầu đỏ',
  Dao_giua_ho: 'Đảo giữa hồ', Pho_duong_tau: 'Phố đường tàu', Ngo_tau: 'Ngõ tàu', Cua_B: 'Cửa B',
  Cau_thang_ban_cong: 'Cầu thang ban công', Ngo_san_thuong: 'Ngõ sân thượng', Ngo_quanh_co: 'Ngõ quanh co',
  Ngo_hep: 'Ngõ hẹp', Ngo_zic_zac: 'Ngõ zíc zắc',
  // Sài Gòn
  Ben_cang: 'Bến cảng', Cau_cang: 'Cầu cảng', Doc_cang: 'Dốc cảng', Dai_lo: 'Đại lộ', Cua_dai_lo: 'Cửa đại lộ',
  Bo_ke: 'Bờ kè', Cau_thang_bo_ke: 'Cầu thang bờ kè', Giua: 'Giữa', Cua_giua: 'Cửa giữa', Cau_kenh: 'Cầu kênh',
  Cho: 'Chợ', Thap_dong_ho: 'Tháp đồng hồ', Cua_hong_B: 'Cửa hông B', Ham_tren: 'Hầm trên', Ham_duoi: 'Hầm dưới',
  Cau_thang_ham: 'Cầu thang hầm', Hem_chung_cu: 'Hẻm chung cư', San_canh_sat: 'Sân cảnh sát',
  Song: 'Sông', Doc_len_A: 'Dốc lên A', Goc_dai_lo: 'Góc đại lộ', Cua_doi: 'Cửa đôi', Quang_truong_giua: 'Quảng trường giữa',
  Doc_giua: 'Dốc giữa', Pho_giua: 'Phố giữa', Ben_kenh: 'Bến kênh', 'Loi_B-C': 'Lối B-C', Hem_len_B: 'Hẻm lên B',
  Pho_hong: 'Phố hông',
};

/** Tên khu bom và khu giữa của từng bản đồ mới. */
const META: Record<Exclude<MapId, 'pho_cho'>, Partial<Record<SiteId, string>> & { mid: string }> = {
  ha_noi: { A: 'Khu A · Chợ', B: 'Khu B · Bờ Hồ', mid: 'Cây đa' },
  sai_gon: { A: 'Khu A · Bến Cảng', B: 'Khu B · Chợ', C: 'Khu C · Bến Kênh', mid: 'Quảng trường giữa' },
};

/**
 * Bản đồ dựng từ điểm mốc trong file (.glb): khu bom, điểm xuất phát, vùng mua, tên vị trí đều có sẵn kèm độ cao.
 * Chỗ giữ, tuyến đường, chỗ đặt bom, lựu ném vào khu: để trống, prepareMap tính từ lưới đường đi.
 */
function buildGenericMap(id: Exclude<MapId, 'pho_cho'>): MapData {
  const j = JSONS[id];
  setBounds(j);
  const meta = META[id];
  const mk = (name: string) => j.markers[name];
  const at = (name: string): P => { const m = mk(name); return { x: m.x, z: m.z, y: m.y }; };
  const rect = (name: string, grow = 0): Rect => {
    const m = mk(name), [w, , d] = m.extras.size!;
    return { minX: m.x - w / 2 - grow, minZ: m.z - d / 2 - grow, maxX: m.x + w / 2 + grow, maxZ: m.z + d / 2 + grow };
  };
  const { shapes, boxes } = readColliders(j);
  const spawns = (t: string) => [1, 2, 3, 4, 5].map((i) => at(`spawn_${t}_${i}`));
  const callouts = Object.keys(j.markers).filter((k) => k.startsWith('callout_')).map((k) => {
    const key = k.slice('callout_'.length);
    return { name: LABELS[key] ?? j.markers[k].extras.label ?? key.replace(/_/g, ' '), x: j.markers[k].x, z: j.markers[k].z };
  });
  // Khu giữa: quanh điểm mốc mang tên khu giữa (không có thì giữa hai chỗ xuất phát)
  const mid = callouts.find((c) => c.name === meta.mid) ?? { x: 0, z: 0 };
  const sites = ALL_SITES.filter((s) => mk(`site_${s}`));
  const rects = siteRec(sites, (s) => rect(`site_${s}`));
  return {
    id,
    name: MAPS.find((m) => m.id === id)!.name,
    origin: ORIGIN,
    size: MAP_SIZE,
    glbShapes: shapes.length,
    auto: true,
    midName: meta.mid,
    grid: j.navGrid.rows.map((r) => r.split('')),
    boxes,
    shapes,
    zones: [
      ...sites.map((s) => ({ id: s, name: meta[s] ?? `Khu ${s}`, ...rects[s] })),
      { id: 'D', name: 'Xuất phát Phòng thủ', ...rect('buyzone_CT', 4) },
      { id: 'T', name: 'Xuất phát Tấn công', ...rect('buyzone_T', 4) },
      { id: 'mid', name: `Giữa · ${meta.mid}`, minX: mid.x - 12, minZ: mid.z - 10, maxX: mid.x + 12, maxZ: mid.z + 10 },
    ],
    spawns: { defend: spawns('CT'), attack: spawns('T') },
    sites,
    holds: { ...siteRec(sites, () => [] as P[]), mid: [] },
    routes: siteRec(sites, () => []),
    siteCenters: siteRec(sites, (s) => at(`site_${s}`)),
    utility: siteRec(sites, () => []),
    bombsites: rects,
    plantSpots: siteRec(sites, () => []),
    buyZones: { defend: rect('buyzone_CT'), attack: rect('buyzone_T') },
    callouts,
  };
}
