import type { GrenadeId } from '../game/weapons';
import type { MeshFlag } from './meshFlags';
import { buildHueMapData } from './hue/build';
import { buildSaPaMapData } from './saPa/data';
import { buildCoLangMapData } from './coLang/data';
import { buildKheVongMapData } from './kheVong/data';
import { buildAimRangeData } from './aimRange/data';
import { setPits, underWater, type AABB, type BoxKind, type Pit } from './collision';
import haNoi from './maps/haNoi.json';
import saiGon from './maps/saiGon.json';
import daNang from './maps/daNang.json';
import FLAG_POLE_BOXES from './maps/flagPoleBoxes.json';
import { FLAGS_IN_PLAY } from './wallFlags';
import HOLE_PATCH from './maps/holePatch.json';
import { northRailBoxes, openNorthBeach } from './fiction/northBeach';
import { seaCoverBoxes } from './maps/seaCover';
import { beachPalmBoxes, dropOldPalmBoxes, streetPalmBoxes } from './fiction/palmSpots';
import { moveTrunkBoxes } from './trees/spots';
import { MAP_PROPS, type MapProp } from './maps/mapProps';
import { cutBoxes } from './maps/mapCuts';
import { moveBoxes } from './maps/mapMoves';
import { addRowBoxes, inFill } from './maps/houseRows';
import { tuckBoxes } from './maps/houseTuck';

/**
 * Các bản đồ, lấy từ file .glb trong public/assets/map/ (scripts/import-map.mjs xuất hộp va chạm,
 * lưới đi lại, điểm đánh dấu ra src/world/maps/*.json).
 * - Phố Chợ: lưới 30×30 ô, mỗi ô 4 m → 120 × 120 m.
 * - Hà Nội, Sài Gòn: lưới 32×32 ô → 128 × 128 m, có độ cao (sàn cao, dốc, cầu thang, hầm, ban công).
 * Bắc (-Z) là phe Phòng thủ, Nam (+Z) là phe Tấn công.
 * Tọa độ "ô" (c, r): c tăng theo +X, r tăng theo +Z. Thế giới: x = ORIGIN + c*CELL.
 */
export type MapId = 'hue' | 'ha_noi' | 'sai_gon' | 'da_nang' | 'sa_pa' | 'co_lang' | 'khe_vong' | 'truong_ban';

/** Danh sách bản đồ chọn được (tên hiện trong menu, file .glb trong public/assets/map/). */
/**
 * file: mô hình .glb của bản đồ. Huế: nhà phố, va chạm, khu bom, tên vị trí dựng bằng code (world/hue/layout.ts);
 * map_hue.glb chỉ còn hình các di tích (hộp va chạm của chúng ở world/hue/monuments.json).
 */
export const MAPS: { id: MapId; name: string; file: string | null }[] = [
  { id: 'hue', name: 'Cung Đình', file: 'map_hue_gate_clean.glb' },
  { id: 'ha_noi', name: 'Ngõ Nhỏ', file: tiledFile('map_ha_noi_cot_dien') },
  { id: 'sai_gon', name: 'Thành Phố', file: tiledFile('map_sai_gon_bien_ben_cang') },
  // Đà Nẵng: mô hình không kèm hộp va chạm — scripts/import-mesh-map.mjs dựng va chạm từ hình, dời gốc (bản map_da_nang.glb)
  { id: 'da_nang', name: 'Phố Biển', file: daNangFile() },
];

/**
 * Đà Nẵng bản nhẹ (scripts/optimize-danang.mjs): cùng hình học, bỏ vật liệu thừa, pháp tuyến / màu đỉnh lượng tử hoá.
 * Tắt bằng localStorage 'diem-nong-danang-v2' = 'off' (tải lại trang) để về map_da_nang.glb gốc.
 */
function daNangFile(): string {
  try { if (globalThis.localStorage?.getItem('diem-nong-danang-v2') === 'off') return 'map_da_nang.glb'; } catch { /* không có localStorage */ }
  return 'map_da_nang_v2.glb';
}
/**
 * Hà Nội / Sài Gòn bản tách ô (scripts/split-map-tiles.mjs): cùng hình học, phần hình chia ô theo mặt bằng để loại phần
 * ngoài tầm nhìn. Đang thử: mặc định TẮT (đo trên RTX 3060 lợi trong sai số, map-holes Hà Nội lệch 9/1617 hộp bù);
 * bật bằng localStorage 'diem-nong-map-v2' = 'on' (tải lại trang).
 */
function tiledFile(base: string): string {
  try { if (globalThis.localStorage?.getItem('diem-nong-map-v2') === 'on') return base + '_v2.glb'; } catch { /* không có localStorage */ }
  return base + '.glb';
}
export const isMapId = (v: unknown): v is MapId => MAPS.some((m) => m.id === v);

/** Bản đồ chỉ dành cho Đấu đội (không có khu bom nên không nằm trong MAPS). Sa Pa dựng hoàn toàn bằng code (world/saPa/). */
export const TDM_MAPS: { id: MapId; name: string; file: string | null }[] = [
  { id: 'sa_pa', name: 'Bản Mây', file: null },
];
/** Bản đồ riêng của chế độ Đại Dịch, dựng hoàn toàn bằng code (world/coLang/). */
export const INFECTION_MAPS: { id: MapId; name: string; file: string | null }[] = [
  { id: 'co_lang', name: 'Di Tích Cổ', file: null },
];
/** Bản đồ riêng của chế độ Vượt ải, dựng hoàn toàn bằng code (world/kheVong/). */
export const VUC_DA_MAPS: { id: MapId; name: string; file: string | null }[] = [
  { id: 'khe_vong', name: 'Vượt ải', file: null },
];
/** Bản đồ riêng của Khởi động, dựng hoàn toàn bằng code (world/aimRange/). */
export const AIM_MAPS: { id: MapId; name: string; file: string | null }[] = [
  { id: 'truong_ban', name: 'Thao Trường', file: null },
];
/** Mọi bản đồ của game, kể cả bản đồ riêng của từng chế độ. */
export const ALL_MAPS = [...MAPS, ...TDM_MAPS, ...INFECTION_MAPS, ...VUC_DA_MAPS, ...AIM_MAPS];
/** Tên và file của một bản đồ bất kỳ. */
export const mapInfo = (id: MapId) => ALL_MAPS.find((m) => m.id === id) ?? MAPS[0];
/** Như isMapId nhưng nhận cả bản đồ riêng của Đấu đội (dùng cho gói tin online). */
export const isAnyMapId = (v: unknown): v is MapId => ALL_MAPS.some((m) => m.id === v);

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
  /** Chỗ sơn chữ khu khi giữa ô có vật che thấp đè lên chữ (bỏ trống: giữa ô). */
  letterAt?: Partial<Record<SiteId, { x: number; z: number }>>;
  /** Góc đặt bom khó gỡ mà bot hay chọn. */
  plantSpots: SiteRec<P[]>;
  /** Vùng mua đồ (khu xuất phát mỗi phe). */
  buyZones: { attack: Rect; defend: Rect };
  /** Tên khu vực để hiện trên radar/HUD. */
  callouts: { name: string; x: number; z: number; label?: { x: number; z: number } }[];
  /** Huế: phần nhà bị đục (giao của khối đục với nhà, kèm hộp nhà) để vẽ vách / trần trong cổng, hầm. */
  cutLining?: { inner: AABB; house: AABB }[];
  /**
   * Mặt bằng chính xác cho radar (bản đồ dựng bằng code): sàn đi lại, phần có trần che, mặt nước.
   * Không có thì radar vẽ theo lưới ô `grid`.
   */
  radar?: {
    floor: Rect[]; covered: Rect[]; water: Rect[];
    /** Chỗ đứng cao hơn mặt đất (sân thượng, tầng trên): vẽ sáng hơn sàn. */
    raised?: Rect[];
    /** Vật cản giữa đường (sạp, xe, thùng): vẽ nhạt hơn nhà. */
    props?: Rect[];
    /** Mặt bằng đã đủ (nền là tường / nhà): không vẽ thêm nhà, vật cản theo hộp va chạm. */
    full?: boolean;
  };
  /** Lá cờ đỏ sao vàng tách từ mô hình (map từ file như Đà Nẵng): game dựng cờ bay trong gió (meshFlags.ts). */
  flags?: MeshFlag[];
  /** Dựng `radar` từ lưới đi lại lúc nạp bản đồ (map từ file có mặt đất không ở y = 0, như Đà Nẵng). */
  radarFromNav?: boolean;
  /** Cửa hàng mặt phố (map dựng bằng code): vẽ ở phần hình, mái hiên có hộp va chạm trong `boxes`. */
  shops?: ShopFront[];
  /** Vật cản thêm bằng code (map .glb): hình dựng ở mapBuilder, hộp đã nằm trong shapes / boxes. */
  props?: MapProp[];
  /** Không có khu đặt bom: `sites` chỉ là mốc kỹ thuật cho bot (tâm đường A, B), không vẽ và không đặt bom được. */
  bombless?: boolean;
  /** Vùng lưới đi lại phải tránh dù không có vật cản (khe sâu). */ navBlocks?: AABB[];
  /** Độ phóng radar (px / m), bỏ trống = 1,5. Map nhỏ phóng to hơn để radar nhìn gần như các map đặt bom. */
  radarZoom?: number;
  /** Điểm hồi sinh Đấu đội của từng phe, kèm hướng quay mặt ra lối đi. */
  tdmSpawns?: { attack: (P & { yaw: number })[]; defend: (P & { yaw: number })[] };
  /** Điểm bot Đấu đội tuần tra (rải trên các đường, ngoài khu hồi sinh). */
  patrol?: P[];
}

/**
 * Cửa hàng mặt phố: tâm gian sát tường (x, z), pháp tuyến ra phố (nx, nz), mặt nền y, bề ngang w,
 * loại quán (ô biển hiệu / hàng hóa), kiểu bày hàng 0..2, màu mái hiên (null: không mái hiên).
 */
export interface ShopFront { x: number; z: number; nx: number; nz: number; y: number; w: number; shop: number; goods: number; awning: number | null }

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


/** Bản đồ có dữ liệu va chạm trong src/world/maps/*.json. */
type GlbMapId = Exclude<MapId, 'hue' | 'sa_pa' | 'co_lang' | 'khe_vong' | 'truong_ban'>;

interface MapJson {
  /** 'nav': radar dựng từ lưới đi lại (xem MapData.radarFromNav). */
  radar?: 'nav';
  /** Lá cờ (xem MapData.flags). */
  flags?: MeshFlag[];
  navGrid: { cell_size: number; origin_xz: number[]; rows: string[] };
  colliders: ColliderJson[];
  markers: Record<string, { x: number; y: number; z: number; extras: { size?: number[]; label?: string; rect?: number[] } }>;
}
/**
 * Ô đặt bom nới rộng cho phe Công (người dùng 2026-12-26), thay ô ghi trong file .glb: ôm cả vật che để đặt được ở mọi phía của chúng.
 * Thành Phố A, B thu lại theo sân đã hẹp (người dùng 2027-01-02). Khu không có ở đây giữ ô của file (Hà Nội B quanh hồ đã 25 × 27 m). Huế: SITES trong hue/layout.ts. Đổi thì chạy lại gen:lineups.
 */
const SITE_RECTS: Partial<Record<GlbMapId, Partial<Record<SiteId, Rect>>>> = {
  ha_noi: { A: { minX: -42, minZ: -24, maxX: -22, maxZ: -4 } },
  sai_gon: { A: { minX: -73, minZ: 12, maxX: -56, maxZ: 28 }, B: { minX: 40, minZ: 14, maxX: 56, maxZ: 30 }, C: { minX: -14, minZ: 21, maxX: 6, maxZ: 38 } },
  da_nang: { A: { minX: 37, minZ: -35, maxX: 59, maxZ: -19 }, B: { minX: -58, minZ: -34, maxX: -42, maxZ: -19 } },
};
/** Tâm khu (đích của bot) khi chỗ ghi trong file bị vật che thêm chiếm. */
const SITE_CENTERS: Partial<Record<GlbMapId, Partial<Record<SiteId, P>>>> = { ha_noi: { A: { x: -32, z: -11.6, y: 0 } }, sai_gon: { A: { x: -62, z: 16.8, y: 0 } } };
/** Chỗ sơn chữ khu khi giữa ô có vật che. */
const SITE_LETTERS: Partial<Record<GlbMapId, MapData['letterAt']>> = { ha_noi: { A: { x: -30.4, z: -8.6 } } };
const JSONS: Record<GlbMapId, MapJson> = { ha_noi: haNoi as MapJson, sai_gon: saiGon as MapJson, da_nang: daNang as MapJson };

/** Đặt kích thước bản đồ đang chơi (bản đồ dựng bằng code). */
export function setMapBounds(cell: number, grid: number, origin: number) {
  CELL = cell; GRID = grid; ORIGIN = origin; MAP_SIZE = cell * grid;
}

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
  // Cán cờ đã ẩn khỏi hình (wallFlags.ts FLAGS_IN_PLAY) thì hộp của cán cũng bỏ, không để vật tàng hình chặn đạn
  const poles = new Set(FLAGS_IN_PLAY || !j.flags?.length ? [] : FLAG_POLE_BOXES.map((b) => b.join()));
  for (const c of j.colliders) {
    if (poles.size && poles.has([...c.min, ...c.max].join())) continue;
    // Đáy hồ lội được (Hà Nội): không phải vật cản, chỉ hạ mặt đất trong ô đó xuống đáy hồ
    if (c.type === 'pond') { pits.push({ minX: c.min[0], maxX: c.max[0], minZ: c.min[2], maxZ: c.max[2], y: c.max[1] }); continue; }
    // Mặt nước kênh lội được (Đà Nẵng): max[1] = độ cao mặt nước, đáy kênh là hộp va chạm riêng
    if (c.type === 'wade') { pits.push({ minX: c.min[0], maxX: c.max[0], minZ: c.min[2], maxZ: c.max[2], y: 0, surf: c.max[1] }); continue; }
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
    // Đồ vật trên đường: dùng các hộp sát hình (scripts/import-map.mjs) thay cho hộp bọc ngoài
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

/**
 * Hộp bù chỗ hở va chạm (scripts/map-holes.mjs --write): vật có hình mà thiếu hộp, hay hộp chỉ là lớp vỏ mỏng
 * (bồn cây rỗng ruột, cột cổng, rễ cây đa…) → bắn xiên / đi xuyên được. Hộp sát hình, chặn người, đạn, lựu như vật thật.
 */
export function holePatchBoxes(id: MapId): AABB[] {
  const list = (HOLE_PATCH as unknown as Record<MapId, [BoxKind, number, number, number, number, number, number][]>)[id] ?? [];
  return list.map(([kind, minX, minY, minZ, maxX, maxY, maxZ]) => ({ minX, minY, minZ, maxX, maxY, maxZ, kind }));
}

/** Dữ liệu bản đồ. Huế dựng bằng code (world/hue/); Hà Nội, Sài Gòn từ file: phần chiến thuật cho bot tính sau bằng prepareMap (mapAuto.ts). */
export function buildMapData(id: MapId = 'hue'): MapData {
  if (id === 'hue') return buildHueMapData();
  if (id === 'sa_pa') return buildSaPaMapData();
  if (id === 'co_lang') return buildCoLangMapData();
  if (id === 'khe_vong') return buildKheVongMapData();
  if (id === 'truong_ban') return buildAimRangeData();
  return buildGenericMap(id);
}

export const inRect = (r: Rect, x: number, z: number) => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;

/**
 * Khu đặt bom chứa (x, z), hoặc null. Dưới nước (vùng hồ lội được) không tính: khu B Hà Nội bao quanh hồ nhưng không
 * đặt bom dưới nước được (người dùng 2026-12-13). Vùng nước là của bản đồ dựng gần nhất (setPits).
 */
export function bombsiteAt(map: MapData, x: number, z: number): SiteId | null {
  if (map.bombless || underWater(x, z)) return null;
  for (const s of map.sites) if (inRect(map.bombsites[s], x, z)) return s;
  return null;
}

export function zoneAt(map: MapData, x: number, z: number): Zone | null {
  for (const zn of map.zones) if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ) return zn;
  return null;
}

/** Tên có dấu cho các điểm mốc (file bản đồ ghi không dấu). */
const LABELS: Record<string, string> = {
  // Hà Nội
  Cho_Pho_Co: 'Chợ Phố Cổ', Cau_thang_cho: 'Cầu thang chợ', Ban_cong: 'Ban công', Gieng_troi: 'Giếng trời',
  Nha_xuyen: 'Nhà xuyên', Ham_kho: 'Hầm kho', Doc_pho: 'Dốc phố', Ngo_tren: 'Ngõ trên', Phong_tren: 'Phòng trên',
  Cay_da: 'Cây đa', Doc_canh_sat: 'Dốc phòng thủ', San_thuong_ho: 'Sân thượng hồ Sen', Bo_ho: 'Ven hồ Sen', Cau_do: 'Cầu đỏ',
  Dao_giua_ho: 'Đảo giữa hồ', Pho_duong_tau: 'Phố ray cũ', Ngo_tau: 'Ngõ tàu', Cua_B: 'Cửa B',
  Cau_thang_ban_cong: 'Cầu thang ban công', Ngo_san_thuong: 'Ngõ sân thượng', Ngo_quanh_co: 'Ngõ quanh co',
  Ngo_hep: 'Ngõ hẹp', Ngo_zic_zac: 'Ngõ zíc zắc', Ngo_canh: 'Ngõ canh', Go_cao: 'Gờ cao', Ngo_cua_nam: 'Ngõ cửa nam',
  // Sài Gòn
  Ben_cang: 'Bến cảng', Cau_cang: 'Cầu cảng', Doc_cang: 'Dốc cảng', Dai_lo: 'Đại lộ', Cua_dai_lo: 'Cửa đại lộ',
  Bo_ke: 'Bờ kè', Cau_thang_bo_ke: 'Cầu thang bờ kè', Giua: 'Giữa', Cua_giua: 'Cửa giữa', Cau_kenh: 'Cầu kênh',
  Cho: 'Chợ', Thap_dong_ho: 'Tháp đồng hồ', Cua_hong_B: 'Cửa hông B', Ham_tren: 'Hầm trên', Ham_duoi: 'Hầm dưới',
  Cau_thang_ham: 'Cầu thang hầm', Hem_chung_cu: 'Hẻm chung cư', San_canh_sat: 'Sân phòng thủ',
  Song: 'Sông', Doc_len_A: 'Dốc lên A', Goc_dai_lo: 'Góc đại lộ', Cua_doi: 'Cửa đôi', Quang_truong_giua: 'Quảng trường giữa',
  Doc_giua: 'Dốc giữa', Pho_giua: 'Phố giữa', Ben_kenh: 'Bến kênh', 'Loi_B-C': 'Lối B-C', Hem_len_B: 'Hẻm lên B',
  Pho_hong: 'Phố hông',
  // Đà Nẵng: tên trong file là địa danh thật, đổi sang tên hư cấu (người dùng 2026-12-21)
  Cho_Han: 'Chợ Sông', Thap_Cham: 'Tháp Gạch', Cau_Rong: 'Cầu Kỳ Lân', Kenh_Han: 'Kênh Đá',
  Pho_Bach_Dang: 'Phố Bến Thuyền', Pho_Long_Den: 'Phố Đèn Lồng',
  // Sài Gòn bản thi đấu v5 (2026-12-11)
  Khuc_gay: 'Khúc gãy', Nga_tu_kenh: 'Ngã tư kênh', Kenh: 'Kênh', Cau_tau: 'Cầu tàu', Kho_hang: 'Kho hàng',
  Hem_C: 'Hẻm C', San_sau: 'Sân sau', Hem_ca: 'Hẻm cá', Ngo_thu_B: 'Ngõ thủ B', Cua_sau_B: 'Cửa sau B',
};

/** Tên khu bom và khu giữa của từng bản đồ mới. */
const META: Record<GlbMapId, Partial<Record<SiteId, string>> & { mid: string }> = {
  ha_noi: { A: 'Khu A · Chợ', B: 'Khu B · Hồ Sen', mid: 'Cây đa' },
  sai_gon: { A: 'Khu A · Bến Cảng Sông', B: 'Khu B · Chợ', C: 'Khu C · Bến Kênh', mid: 'Quảng trường giữa' },
  da_nang: { A: 'Khu A · Tháp Gạch', B: 'Khu B · Chợ Sông', mid: 'Cầu Kỳ Lân' },
};

/**
 * Bản đồ dựng từ điểm mốc trong file (.glb): khu bom, điểm xuất phát, vùng mua, tên vị trí đều có sẵn kèm độ cao.
 * Chỗ giữ, tuyến đường, chỗ đặt bom, lựu ném vào khu: để trống, prepareMap tính từ lưới đường đi.
 */
function buildGenericMap(id: GlbMapId): MapData {
  const j = JSONS[id];
  setBounds(j);
  const meta = META[id];
  const mk = (name: string) => j.markers[name];
  const at = (name: string): P => { const m = mk(name); return { x: m.x, z: m.z, y: m.y }; };
  const rect = (name: string, grow = 0): Rect => {
    const m = mk(name);
    // ô riêng [x0, z0, x1, z1] khi tâm khu không ở giữa ô (khu B Hà Nội: giữa ô là hồ, tâm khu ở bờ bắc)
    const rr = m.extras.rect;
    if (rr) return { minX: rr[0] - grow, minZ: rr[1] - grow, maxX: rr[2] + grow, maxZ: rr[3] + grow };
    const [w, , d] = m.extras.size!;
    return { minX: m.x - w / 2 - grow, minZ: m.z - d / 2 - grow, maxX: m.x + w / 2 + grow, maxZ: m.z + d / 2 + grow };
  };
  let { shapes, boxes } = readColliders(j);
  if (id === 'da_nang') { shapes = openNorthBeach(shapes); boxes = dropOldPalmBoxes(openNorthBeach(boxes)); boxes.push(...northRailBoxes(), ...streetPalmBoxes(), ...beachPalmBoxes()); }   // đầu phố bắc nhìn thẳng ra biển
  if (id !== 'da_nang') { shapes = moveTrunkBoxes(id, shapes); boxes = moveTrunkBoxes(id, boxes); }   // thân cây ngả, cây đã dời: trees/spots.ts
  shapes = cutBoxes(id, shapes); boxes = cutBoxes(id, boxes);   // đồ thừa đã bỏ: maps/mapCuts.ts
  shapes = moveBoxes(id, shapes); boxes = moveBoxes(id, boxes);   // vật dời sang chỗ khác: maps/mapMoves.ts
  shapes = tuckBoxes(id, shapes); boxes = tuckBoxes(id, boxes);   // nhà góc lùi vào cho rộng lối: maps/houseTuck.ts
  shapes = addRowBoxes(id, shapes); boxes = addRowBoxes(id, boxes);   // dãy nhà kéo vào sân: maps/houseRows.ts
  const glbShapes = shapes.length;
  boxes.push(...holePatchBoxes(id));
  if (id === 'da_nang') { const sea = seaCoverBoxes(); shapes.push(...sea); boxes.push(...sea.map((b) => ({ ...b }))); }   // thuyền hoa, vỏ sò: maps/seaCover.ts
  const props = MAP_PROPS[id] ?? [];
  for (const p of props) {
    const b: AABB = { minX: p.min[0], minY: p.min[1], minZ: p.min[2], maxX: p.max[0], maxY: p.max[1], maxZ: p.max[2], kind: p.kind };
    shapes.push(b);
    boxes.push({ ...b });
  }
  const spawns = (t: string) => [1, 2, 3, 4, 5].map((i) => at(`spawn_${t}_${i}`));
  const callouts = Object.keys(j.markers).filter((k) => k.startsWith('callout_')).map((k) => {
    const key = k.slice('callout_'.length);
    return { name: LABELS[key] ?? j.markers[k].extras.label ?? key.replace(/_/g, ' '), x: j.markers[k].x, z: j.markers[k].z };
  });
  // Khu giữa: quanh điểm mốc mang tên khu giữa (không có thì giữa hai chỗ xuất phát)
  const mid = callouts.find((c) => c.name === meta.mid) ?? { x: 0, z: 0 };
  const sites = ALL_SITES.filter((s) => mk(`site_${s}`));
  const rects = siteRec(sites, (s) => SITE_RECTS[id]?.[s] ?? rect(`site_${s}`));
  return {
    id,
    name: MAPS.find((m) => m.id === id)!.name,
    origin: ORIGIN,
    size: MAP_SIZE,
    glbShapes,
    auto: true,
    midName: meta.mid,
    grid: j.navGrid.rows.map((r, i) => r.split('').map((ch, c) => (inFill(id, ORIGIN + (c + 0.5) * CELL, ORIGIN + (i + 0.5) * CELL) ? '#' : ch))),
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
    siteCenters: siteRec(sites, (s) => SITE_CENTERS[id]?.[s] ?? at(`site_${s}`)),
    letterAt: SITE_LETTERS[id],
    utility: siteRec(sites, () => []),
    bombsites: rects,
    plantSpots: siteRec(sites, () => []),
    buyZones: { defend: rect('buyzone_CT'), attack: rect('buyzone_T') },
    callouts,
    props,
    radarFromNav: j.radar === 'nav',
    flags: j.flags,
  };
}
