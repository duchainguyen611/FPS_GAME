import type { BoxKind } from '../collision';
import { templeBoxes } from './temple';
import { WATERSIDE, watersideBoxes } from './waterside';
import { BRIDGE_DECK } from './monuments';

/**
 * Bản đồ Huế · bản thi đấu v4 (vẽ tay, ô 1,5 m): toàn bộ số đo nằm ở đây, mét, Bắc = −Z, Đông = +X.
 *
 *   Bắc: Bến sông (phe Công xuất phát). Nam: Đại Nội (phe Thủ xuất phát).
 *   A · Sân Điện (đông nam): nền đá +2 m, Chính điện là khối đặc phía đông. Lên từ Đường dài (dốc), Hiên cao
 *       (hiên +2 m từ Sân Hồ sen), Thềm (bậc, lối Thủ) và Bậc đá (bậc từ Sân Rồng). Góc đông bắc mở ra Hào thành
 *       (lan can, nhìn xuống hồ cá koi).
 *   B · Chợ Mái (tây nam): chợ mái cao trên cột, sạp xếp hàng, Sạp cao (bục ba bậc). Vào từ Cửa hầm (bắc)
 *       và Cửa chợ (đông, nối Sân Rồng).
 *   Giữa: Sân bình phong → Sân Hồ sen (cầu đá) → Đường giữa (lư hương) → Cổng Rồng → Sân Rồng.
 *   Tây: Phố cổ → Hầm trên → Ngã ba hầm → Cửa hầm (B) / Hầm dưới (sang Sân Hồ sen).
 *   Đông: Đường hào dọc Hào thành → lối Cổng gỗ → Đường dài (Cổng gỗ vắt ngang) → A.
 *
 * Toạ độ bản vẽ: cột c, hàng r (ô 1,5 m) → x = 1,5·c − 75, z = 1,5·r − 66. Vùng ghi bằng ô (cell) để soát lại
 * với bản vẽ được.
 *
 * Cách dựng: cả vùng chơi phủ kín nhà (lô 8 × 8 m), rồi khoét các vùng trống (OPEN). Vùng trống có `ceil`
 * là lối có trần (hầm): nhà phía trên giữ lại làm trần. Vật cản riêng (SOLIDS) vẽ đúng bằng hộp va chạm.
 * Di tích (hồ sen, cầu đá, bình phong, Cổng Rồng, Cổng gỗ, Chợ Mái, đình, cây cảnh, hào) giữ nguyên hình từ bản
 * Huế cũ, chỉ dời chỗ: hình trong map_hue.glb, hộp va chạm trong monuments.json (world/hue/monuments.ts).
 * Chính điện (kiểu dáng hư cấu) ở temple.ts; hàng bày trên sạp chợ ở goods.ts.
 */

/** Cột c của bản vẽ → x mép tây ô. */
export const cellX = (c: number) => 1.5 * c - 75;
/** Hàng r của bản vẽ → z mép bắc ô. */
export const cellZ = (r: number) => 1.5 * r - 66;

/** Tường sân bình phong và hai lối vào Cổng Rồng, kể cả mặt tường ở mép sân. */
export function cleanMonumentWall(x: number, z: number): boolean {
  return (x >= cellX(33) - 1 && x <= cellX(55) + 1 && z >= cellZ(13) - 1 && z <= cellZ(23) + 1)
    || (x >= -16 && x <= -2 && z >= 26 && z <= 39);
}

export const HUE_MAP = {
  /** Góc −X −Z, số ô 1,5 m mỗi cạnh (159 m). */
  origin: -79.5, grid: 106, cell: 1.5,
  /** Vùng phủ nhà (ngoài vùng này là đất trống sau tường bao). */
  fill: { minX: -79.5, maxX: 79.5, minZ: -79.5, maxZ: 79.5 },
  /** Lô nhà và chiều cao nhà (m). */
  lot: 8, houseMin: 6.5, houseMax: 10.5,
};

/** Độ cao các tầng. */
export const HUE_Y = { terrace: 2, plinth: 3.6, rail: 1.3, tunnelCeil: 3.4, roof: 4.6 };
const Y = HUE_Y;

export interface Open { name: string; x0: number; z0: number; x1: number; z1: number; ceil?: number }
/** Vùng trống theo ô bản vẽ: hàng r0..r1, cột c0..c1 (gồm cả hai đầu). */
const O = (name: string, r0: number, r1: number, c0: number, c1: number, ceil?: number): Open =>
  ({ name, x0: cellX(c0), x1: cellX(c1 + 1), z0: cellZ(r0), z1: cellZ(r1 + 1), ...(ceil !== undefined ? { ceil } : {}) });

/** Vùng trống (đi lại được, mặt đất 0). `ceil`: có trần ở độ cao này. */
export const OPEN: Open[] = [
  O('Bến sông', 2, 10, 32, 55),
  O('Phố cổ', 3, 7, 8, 27),
  O('lối Phố cổ', 8, 10, 26, 31),
  O('đầu Hầm trên', 8, 11, 8, 13),
  O('Hầm trên', 12, 25, 8, 13, Y.tunnelCeil),
  O('cuối Hầm trên', 26, 27, 8, 13),
  O('Ngã ba hầm', 28, 33, 8, 25),
  O('Hầm dưới', 34, 38, 24, 29, Y.tunnelCeil),
  O('miệng Cửa hầm', 34, 37, 14, 19),
  O('Cửa hầm', 38, 47, 14, 19, Y.tunnelCeil),
  O('Chợ Mái', 48, 69, 6, 29),
  O('cửa đông chợ', 64, 67, 30, 30),
  O('Cửa chợ', 58, 66, 31, 35),
  O('Sân Rồng', 67, 71, 31, 61),
  // Giữa Sân Rồng sâu xuống nam bằng Bến sông (24 × 9 ô, đối xứng Bến sông qua trục Cổng Rồng x −9): Thủ xuất phát ở
  // mép nam, nhìn thẳng ra Cổng Rồng
  O('Sân Rồng', 72, 75, 32, 55),
  O('Đường giữa', 40, 66, 40, 47),
  O('Sân Hồ sen', 26, 39, 30, 57),
  O('lối bình phong', 23, 25, 38, 49),
  // Sân bình phong rộng hơn bản vẽ một ô mỗi phía: bình phong cũ (26 × 9,5 m) đặt giữa còn lối vòng hai bên
  O('Sân bình phong', 13, 22, 33, 54),
  O('cổ bình phong', 11, 12, 40, 47),
  O('Hiên cao', 26, 51, 58, 61),
  O('đầu Hiên cao', 48, 51, 62, 62),
  O('Đường hào', 3, 7, 60, 81),
  O('lối Đường hào', 8, 10, 56, 61),
  O('dọc Đường hào', 8, 21, 76, 81),
  O('Cổng gỗ', 19, 21, 74, 75),
  O('Đường dài', 19, 47, 66, 73),
  O('Hố hào', 40, 47, 74, 79),
  O('Sân Điện', 48, 67, 63, 91),
  // Bậc đá rộng 3 m (hàng 66–67): bậc dọc mép bắc Sân Rồng, chiếu nghỉ ở khe cột 62 rồi vào Sân Điện
  O('Bậc đá', 66, 67, 59, 62),
  // Góc đông bắc Sân Điện: bỏ hai nhà để nhìn ra Hào thành (nền +2 m nối Sân Điện, lan can phía hào)
  O('Góc hào', 46, 47, 80, 87),
  O('góc Hố hào', 44, 45, 80, 81),
  O('Thềm', 68, 83, 82, 87),
  O('hành lang Thềm', 80, 83, 72, 81),
  O('Nội Thành', 74, 83, 52, 71),
  O('lối Nội Thành', 72, 73, 56, 61),
  // Hào thành: mặt nước sau lan can (không đi được), khoét nhà để thấy nước
  O('Hào thành', 3, 45, 82, 93),
  // Trường lang bờ tây Hào thành (thay dãy nhà phố): khoét nhà rồi dựng hành lang đặc ở waterside.ts
  O('Trường lang', 22, 39, 79, 81),
  O('cuối Trường lang', 40, 43, 80, 81),
];
/** Vùng trống không đi lại được (chỉ để khoét nhà): không tính sàn radar, không đặt mặt tiền / đèn. */
export const NOT_FLOOR = new Set(['Hào thành', 'Trường lang', 'cuối Trường lang']);

/** Hàng bày bán trên sạp chợ (như Chợ Mái bản cũ): chồng nón lá, cuộn lụa, hũ có nắp, hộp bánh xếp tầng. */
export type Goods = 'non' | 'silk' | 'jars' | 'boxes';
export type Mat = 'stone' | 'plaster' | 'roof' | 'wood' | 'brick' | 'tile' | 'lacquer' | 'bronze';
export interface Solid {
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  kind: BoxKind; mat: Mat;
  ramp?: { axis: 'x' | 'z'; up: 1 | -1 };
  /** Hàng bày trên sạp (goods.ts), theo thứ tự dọc cạnh dài của sạp. */
  goods?: Goods[];
  stairs?: { axis: 'x' | 'z'; up: 1 | -1; steps: number };
  /** Chỉ chặn người đi (lan can hồ thấp hơn tầm bắn thì không cần) — mặc định chặn cả đạn. */
  noShot?: boolean;
  /** Không vẽ (chắn vô hình). */
  hidden?: boolean;
  /** Mặt đi lại (nền, bậc, dốc): lưới ô coi là sàn, không phải vật cản. */
  floor?: boolean;
  /** Hình vẽ ở chỗ khác (vạc đồng, chum: relics.ts) — vẫn hiện trên radar, chỉ không vẽ hộp. */
  external?: boolean;
}
const S = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind: BoxKind, mat: Mat, extra: Partial<Solid> = {}): Solid =>
  ({ x0, y0, z0, x1, y1, z1, kind, mat, ...extra });
/** Hộp theo ô bản vẽ (hàng r0..r1, cột c0..c1), cao y0..y1. */
const SC = (r0: number, r1: number, c0: number, c1: number, y0: number, y1: number, kind: BoxKind, mat: Mat, extra: Partial<Solid> = {}): Solid =>
  S(cellX(c0), y0, cellZ(r0), cellX(c1 + 1), y1, cellZ(r1 + 1), kind, mat, extra);

/** Lư hương đồng: bệ đá thấp bước lên được, thân tròn là 3 hộp chồng chéo (hình luHuongGeos ở build.ts dựng theo bệ). Một hộp vuông cao 1,6 m sẽ chắn khoảng trống quanh thân. */
export const LU_HUONG = { base: 0.35, rim: 1.24, spans: [[0.88, 0.4], [0.4, 0.88], [0.68, 0.68]] } as const;
function luHuong(x0: number, z0: number, x1: number, z1: number): Solid[] {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = Math.min(x1 - x0, z1 - z0) / 2;
  return [S(x0, 0, z0, x1, LU_HUONG.base, z1, 'planter', 'bronze', { floor: true }),
    ...LU_HUONG.spans.map(([a, b]) => S(x - r * a, LU_HUONG.base, z - r * b, x + r * a, LU_HUONG.rim, z + r * b, 'planter', 'stone', { external: true }))];
}

/** Mặt nước: vẽ mặt nước. Hồ sen có lan can đá của di tích; Hào thành có lan can + chắn vô hình. */
export const WATER = [
  { name: 'Hồ sen', x0: cellX(36), z0: cellZ(29), x1: cellX(52), z1: cellZ(37) },
  // Nước kín tới chân trường lang / lan can đường đi (bỏ dải lan can đá cũ rộng 3 m)
  { name: 'Hào thành', x0: cellX(82), z0: cellZ(3), x1: cellX(94), z1: cellZ(46) },
];

/**
 * Đồ Huế đặt sát tường các lối đi (thay thùng gỗ, không chắn giữa đường), kích thước thật, mỗi chỗ một kiểu:
 * bể sen đá, cụm chum sành, chậu sứ cây cảnh, bia đá, nghê đá, đèn đá, đò gỗ. Hình ở relics.ts.
 * Khung riêng của mỗi món: u dọc tường, v từ tường ra lối đi, tâm đáy ở gốc.
 */
export type RelicKind = 'beSen' | 'chum' | 'chau' | 'bia' | 'nghe' | 'den' | 'do' | 'binhPhong' | 'huSen';
/** Kích thước: w dọc tường, d ra lối đi, h cao (m). */
export const RELIC_DIM: Record<RelicKind, { w: number; d: number; h: number; gap: number }> = {
  beSen: { w: 1.9, d: 1.9, h: 1.25, gap: 0.35 },
  chum: { w: 2.85, d: 0.95, h: 1.0, gap: 0.08 },
  chau: { w: 1.1, d: 1.1, h: 1.05, gap: 0.25 },
  bia: { w: 1.3, d: 0.6, h: 2.1, gap: 0.15 },
  nghe: { w: 0.8, d: 1.4, h: 1.45, gap: 0.2 },
  den: { w: 0.7, d: 0.7, h: 2.0, gap: 0.3 },
  do: { w: 4.6, d: 1.4, h: 1.4, gap: 0.1 },
  binhPhong: { w: 7, d: 0.9, h: 4.5, gap: 0 },
  huSen: { w: 7.8, d: 1.5, h: 2.75, gap: 0 },
};
/** Một món: tâm đáy (cx, cz), pháp tuyến (nx, nz) từ tường ra lối đi. */
export interface Relic { kind: RelicKind; cx: number; cz: number; nx: number; nz: number; /** Độ cao nền chỗ đặt (mặc định 0). */ y?: number }
/** Hàng hũ sen: bệ đá cao `base`, hai cánh dài `wing` rộng `wingW`, ba hũ bán kính `r` cách nhau `gap`. */
export const LOTUS_JARS = { base: 1.3, wing: 2.4, wingW: 0.9, r: 0.82, gap: 2.2 } as const;
type LBox = [number, number, number, number, number, number];
/** Hộp va chạm trong khung riêng [u0, y0, v0, u1, y1, v1] (tán cây cảnh không chặn). */
export function relicLocalBoxes(kind: RelicKind): LBox[] {
  const D = RELIC_DIM[kind], hw = D.w / 2, hd = D.d / 2;
  switch (kind) {
    case 'beSen': { const r = hw * 0.95, k = r * 0.65; return [[-r, 0, -k, r, D.h, k], [-k, 0, -r, k, D.h, r]]; }
    case 'chum': return [-0.95, 0, 0.95].map((u) => [u - 0.42, 0, -0.42, u + 0.42, D.h, 0.42] as LBox);
    case 'chau': return [[-hw, 0, -hd, hw, D.h, hd]];
    case 'bia': return [[-hw, 0, -hd, hw, 0.4, hd], [-0.5, 0.4, -0.12, 0.5, D.h, 0.12]];
    case 'nghe': return [[-hw, 0, -hd, hw, 0.6, hd], [-0.3, 0.6, -0.55, 0.3, D.h, 0.6]];
    case 'den': return [[-hw, 0, -hd, hw, 0.25, hd], [-0.3, 0.25, -0.3, 0.3, D.h, 0.3]];
    case 'binhPhong': return [[-hw, 0, -hd, hw, D.h, hd]];
    case 'huSen': {
      const Q = LOTUS_JARS, k = Q.r * 0.65;
      return [[-hw, 0, -hd, hw, Q.base, hd], [-hw, 0, hd, -hw + Q.wingW, Q.base, hd + Q.wing], [hw - Q.wingW, 0, hd, hw, Q.base, hd + Q.wing],
        ...[-Q.gap, 0, Q.gap].flatMap((u): LBox[] => [[u - Q.r, Q.base, -k, u + Q.r, D.h, k], [u - k, Q.base, -Q.r, u + k, D.h, Q.r]])];
    }
    case 'do': return [[-hw, 0, -hd * 0.95, hw, 0.75, hd * 0.95], [-0.9, 0.75, -0.65, 0.9, D.h, 0.65]];
  }
}
/** Góc xoay quanh trục đứng đưa +v của khung riêng về hướng (nx, nz). */
export const relicAngle = (r: Relic) => Math.atan2(r.nx, r.nz);
function relicSolids(rel: Relic): Solid[] {
  const a = relicAngle(rel), c = Math.cos(a), sn = Math.sin(a), y = rel.y ?? 0;
  const W = (u: number, v: number) => [rel.cx + u * c + v * sn, rel.cz - u * sn + v * c];
  return relicLocalBoxes(rel.kind).map(([u0, y0, v0, u1, y1, v1]) => {
    const p = W(u0, v0), q = W(u1, v1);
    return S(Math.min(p[0], q[0]), y + y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y + y1, Math.max(p[1], q[1]), 'planter', 'stone', { external: true });
  });
}
/** Có nằm trong vùng trống đi lại được không. */
const walkable = (x: number, z: number) => OPEN.some((o) => !NOT_FLOOR.has(o.name) && x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1);
const snapX = (v: number) => Math.round((v + 75) / 1.5) * 1.5 - 75;
export const RELICS: Relic[] = [];
/** Đặt món `kind` sát bức tường gần nhất tính từ điểm (x, z) của bản vẽ cũ (tâm thùng gỗ), giữ toạ độ dọc tường. */
const relic = (kind: RelicKind, x: number, z: number): Solid[] => {
  const D = RELIC_DIM[kind];
  let best = { t: 1e9, dx: 0, dz: 0 };
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let t = 0; t < 8; t += 0.05) if (!walkable(x + dx * t, z + dz * t)) { if (t < best.t) best = { t, dx, dz }; break; }
  }
  // Mặt tường đúng mép ô (vùng trống theo ô 1,5 m), món lùi vào lối một khe `gap`
  const off = D.gap + D.d / 2;
  const cx = best.dx ? snapX(x + best.dx * best.t) - best.dx * off : x;
  const cz = best.dz ? snapX(z + best.dz * best.t) - best.dz * off : z;
  const rel: Relic = { kind, cx, cz, nx: -best.dx, nz: -best.dz };
  RELICS.push(rel);
  return relicSolids(rel);
};
/**
 * Bình phong đá ở đầu nam cầu, giữa miệng Đường giữa (người dùng 2026-12-26): cắt trục Cổng Rồng – cầu – Bến sông để hai phe
 * không nhảy lên là thấy đối phương đi đâu. Cao 4,5 m vì người nhảy trên mặt cầu (1,8 m) có mắt ở ~4,7 m, chỉ thấp hơn là lộ
 * cả Đường giữa; hai bên chừa lối 2,5 m.
 */
export const BRIDGE_SCREEN = { x: -9, z: -4.4 };
const placed = (rel: Relic): Solid[] => { RELICS.push(rel); return relicSolids(rel); };
/** Tấm đá vát ở hai chân cầu đá: gờ cầu cao 20 cm, không có tấm này thì bước lên cầu bị hẫng một nấc. */
const bridgeFeet = (): Solid[] => {
  const D = BRIDGE_DECK, long = 0.9;
  return [S(D.minX, 0, D.maxZ, D.maxX, D.curb, D.maxZ + long, 'wall', 'stone', { ramp: { axis: 'z', up: -1 }, floor: true }),
    S(D.minX, 0, D.minZ - long, D.maxX, D.curb, D.minZ, 'wall', 'stone', { ramp: { axis: 'z', up: 1 }, floor: true })];
};
const bridgeScreen = () => placed({ kind: 'binhPhong', cx: BRIDGE_SCREEN.x, cz: BRIDGE_SCREEN.z, nx: 0, nz: 1 });
/**
 * Khu A: hàng hũ sứ men lam trên bệ đá (người dùng 2026-12-26: một người đặt bom không có chỗ an toàn). Bệ và hai
 * cánh cao 1,3 m che người quỳ khỏi phía Thủ (nam, đông, tây), mở về bắc nơi Công đi vào; đứng thì vẫn bắn nhau qua được.
 */
export const SITE_A_COVER = { x: 36, z: 23.6 };
const siteACover = () => placed({ kind: 'huSen', cx: SITE_A_COVER.x, cz: SITE_A_COVER.z, nx: 0, nz: -1, y: Y.terrace });
/** Tâm ô bản vẽ (hàng r0..r1, cột c0..c1). */
const at = (r0: number, r1: number, c0: number, c1: number): [number, number] => [(cellX(c0) + cellX(c1 + 1)) / 2, (cellZ(r0) + cellZ(r1 + 1)) / 2];

/** Chỗ đặt Chính điện (temple.ts): giữa bệ đá, mặt bệ 3,6 m. */
export const TEMPLE_AT = { x: (cellX(84) + cellX(92)) / 2, y: Y.plinth, z: (cellZ(51) + cellZ(64)) / 2 };

// ── Sân Điện (A): nền đá +2 m, Chính điện (bệ đá đặc +1,6 m). Chỗ nấp trên sân là ba khẩu đại bác và hai bình
// phong khảm sành của bản Huế cũ (hình trong map_hue.glb, hộp ở monuments.json: 'dai-bac', 'binh-phong-a')
const siteA: Solid[] = [
  SC(48, 67, 63, 91, 0, Y.terrace, 'wall', 'stone', { floor: true }),
  // Bệ Chính điện: khối đặc từ mặt đất (radar vẽ như nhà), nhô 1,6 m trên nền sân
  SC(51, 63, 84, 91, 0, Y.plinth, 'wall', 'stone'),
  // Thềm: bậc từ hành lang Thủ lên Sân Điện (cao dần về bắc)
  SC(68, 70, 82, 87, 0, Y.terrace, 'wall', 'stone', { stairs: { axis: 'z', up: -1, steps: 5 }, floor: true }),
  // Đường dài: dốc lên Sân Điện (cao dần về nam)
  SC(44, 47, 66, 73, 0, Y.terrace, 'wall', 'stone', { ramp: { axis: 'z', up: 1 }, floor: true }),
  // Bậc đá: từ Sân Rồng lên dọc mép bắc sân (cao dần về đông), chiếu nghỉ trong khe giữa hai nhà rồi vào Sân Điện
  SC(66, 67, 59, 61, 0, Y.terrace, 'wall', 'stone', { stairs: { axis: 'x', up: 1, steps: 5 }, floor: true }),
  SC(66, 67, 62, 62, 0, Y.terrace, 'wall', 'stone', { floor: true }),
  // Thành bậc đá dọc cạnh nam (bậc 2–5, dày 1 m, cao hơn mặt bậc 0,6 m): bot / người đi sát mép không vấp vào
  // sườn bậc cao, chỉ lên từ đầu thấp phía tây
  ...[1, 2, 3, 4].map((i) => S(cellX(59) + 0.9 * i, 0, cellZ(68), cellX(59) + 0.9 * (i + 1), (Y.terrace / 5) * (i + 1) + 0.6, cellZ(68) + 1, 'wall', 'stone')),
  // Góc hào: nền +2 m nối Sân Điện; lan can đá 1 m phía Hào thành + chắn vô hình (không nhảy xuống nước)
  SC(46, 47, 80, 87, 0, Y.terrace, 'wall', 'stone', { floor: true }),
  SC(44, 45, 80, 81, 0, Y.terrace, 'wall', 'stone', { floor: true }),
  S(cellX(82), Y.terrace, cellZ(46), cellX(88), Y.terrace + 1, cellZ(46) + 0.35, 'planter', 'stone'),
  S(cellX(82), Y.terrace + 1, cellZ(46), cellX(88), Y.terrace + 4, cellZ(46) + 0.35, 'planter', 'stone', { noShot: true, hidden: true }),
  // Chính điện trên bệ (hình ở temple.ts): thân điện + hai tầng mái, chỉ là hộp va chạm
  ...templeBoxes(TEMPLE_AT.x, TEMPLE_AT.y, TEMPLE_AT.z).map((b) => S(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 'wall', 'lacquer', { hidden: true })),
];

// ── Hiên cao: bậc lên ở đầu bắc (từ Sân Hồ sen), hiên +2 m chạy nam vào Sân Điện, mái hiên trên cột
const veranda: Solid[] = [
  // Bậc quay mặt ra Sân Hồ sen (lên về đông), chiếu nghỉ 1,5 m ở cột 61 rồi rẽ nam vào hiên. Bản cũ lên về nam với
  // đầu thấp sát tường nhà: phải lách ngang vào bậc đầu qua khe 1,2 m nên bot quệt sườn bậc 2 và kẹt (người dùng 2026-12-14)
  // Gạch đỏ như sàn hiên bên cạnh (người dùng 2026-12-14)
  SC(26, 29, 58, 60, 0, Y.terrace, 'wall', 'brick', { stairs: { axis: 'x', up: 1, steps: 5 }, floor: true }),
  SC(26, 29, 61, 61, 0, Y.terrace, 'wall', 'brick', { floor: true }),
  SC(30, 51, 58, 61, 0, Y.terrace, 'wall', 'brick', { floor: true }),
  SC(48, 51, 62, 62, 0, Y.terrace, 'wall', 'brick', { floor: true }),
  // Lan can thấp mép tây (nhìn xuống Sân Hồ sen; nhảy xuống được, không leo lên được)
  S(cellX(58), Y.terrace, cellZ(30), cellX(58) + 0.3, Y.terrace + 0.9, cellZ(40), 'wall', 'stone'),
  // Mái hiên
  S(cellX(58), Y.roof, cellZ(30), cellX(62), Y.roof + 0.3, cellZ(52), 'wall', 'roof'),
];
for (const r of [32, 36]) veranda.push(S(cellX(58), Y.terrace + 0.9, cellZ(r), cellX(58) + 0.3, Y.roof, cellZ(r) + 0.3, 'wood', 'lacquer'));

// ── Chợ Mái (B): sạp hàng 1,2 m (mái chợ, cột là di tích), Sạp cao ba bậc 0,44 m ở góc tây nam
const STALL_H = 1.2;
const stall = (x0: number, z0: number, x1: number, z1: number, goods: Goods[]) => S(x0, 0, z0, x1, STALL_H, z1, 'stall', 'wood', { goods });
const siteB: Solid[] = [
  // Theo bản vẽ; vài sạp lệch nhẹ để khỏi đè chân cột chợ (cột 0,5 m ở x −60, −52,5, −44,5, −36,5)
  stall(-51.8, 9, -46.5, 12, ['jars', 'non']), stall(-48, 13.5, -42, 16, ['silk', 'boxes']),
  stall(-60, 13.5, -55.5, 16.5, ['non', 'jars']), stall(-39, 16.5, -34.5, 19.5, ['boxes', 'silk']),
  stall(-59.3, 21, -54, 24, ['silk', 'non']), stall(-48, 21.4, -42, 24, ['jars', 'boxes']),
  stall(-51, 28.5, -45, 31.5, ['non', 'silk']), stall(-39, 30, -34.5, 33, ['jars', 'non']),
  S(-65.5, 0, 28, -55, 0.44, 38.5, 'wall', 'wood', { floor: true }),
  S(-64.3, 0.44, 29.2, -56.2, 0.88, 37.3, 'wall', 'wood', { floor: true }),
  S(-63.1, 0.88, 30.4, -57.4, 1.32, 36.1, 'wall', 'wood', { floor: true }),
];

// ── Hào thành: lan can đá thấp dọc Đường hào + chắn vô hình phía trên (không nhảy xuống nước)
const MOAT_X = cellX(82), RAIL = { t: 0.3, h: 0.9, guard: 4 };
const moat: Solid[] = [
  // Lan can đá mỏng dọc Đường hào + dọc Đường hào (mép nước x 48), chắn vô hình phía trên: không nhảy xuống nước
  S(MOAT_X, 0, cellZ(3), MOAT_X + RAIL.t, RAIL.h, cellZ(22), 'planter', 'stone'),
  S(MOAT_X, RAIL.h, cellZ(3), MOAT_X + RAIL.t, RAIL.guard, cellZ(22), 'planter', 'stone', { noShot: true, hidden: true }),
  // Góc Hố hào (nền +2 m) giáp nước phía đông và đầu hiên trường lang phía bắc: lan can khép vuông + chắn vô hình
  S(MOAT_X - RAIL.t, Y.terrace, cellZ(44), MOAT_X, Y.terrace + 1, cellZ(46), 'planter', 'stone'),
  S(MOAT_X - RAIL.t, Y.terrace + 1, cellZ(44), MOAT_X, Y.terrace + 4, cellZ(46), 'planter', 'stone', { noShot: true, hidden: true }),
  S(WATERSIDE.gallery.recess, Y.terrace, cellZ(44), MOAT_X - RAIL.t, Y.terrace + 1, cellZ(44) + RAIL.t, 'planter', 'stone'),
  S(WATERSIDE.gallery.recess, Y.terrace + 1, cellZ(44), MOAT_X - RAIL.t, Y.terrace + 4, cellZ(44) + RAIL.t, 'planter', 'stone', { noShot: true, hidden: true }),
  // Trường lang bờ tây + cầu ngói vắt ngang hào (hình ở waterside.ts): cầu chắn tầm nhìn dọc mặt nước giữa
  // Góc hào (Thủ) và Đường hào (Công), hai bên vẫn nhìn được mặt hào
  ...watersideBoxes().map((b) => S(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, 'wall', 'lacquer', { external: true })),
  // Hiên trường lang (nền 1 m dưới mái): chắn vô hình kín từ nền tới mái, không ai xuống đứng được ở hiên
  ...WATERSIDE.gallery.segments.map(([, z0, z1]) => S(WATERSIDE.gallery.recess, WATERSIDE.gallery.plinth, z0, WATERSIDE.gallery.front, WATERSIDE.gallery.eaveY, z1, 'planter', 'stone', { noShot: true, hidden: true })),
];

// Cổng gỗ: di tích bản cũ (cổng vòm, lòng cổng 3,6 m) vắt ngang Đường dài ở z −31,9…−28,7 — trong map_hue.glb +
// monuments.json, không có hộp ở đây.

// ── Đồ Huế sát tường lối đi, lư hương giữa Đường giữa
const props: Solid[] = [
  ...relic('do', ...at(8, 9, 36, 37)), ...relic('chum', ...at(9, 10, 50, 51)),     // Bến sông
  ...relic('chau', ...at(6, 7, 24, 25)),                                           // Phố cổ
  ...relic('bia', ...at(6, 7, 62, 63)), ...relic('beSen', ...at(12, 13, 77, 79)),    // Đường hào
  ...relic('chum', ...at(14, 15, 9, 11)),                                          // Hầm trên
  ...relic('nghe', ...at(28, 29, 31, 32)), ...relic('den', ...at(37, 38, 53, 54)), // Sân Hồ sen
  ...relic('bia', ...at(32, 33, 67, 68)),                                          // Đường dài
  ...relic('beSen', ...at(52, 53, 40, 42)), ...relic('chau', ...at(58, 59, 45, 46)), // Đường giữa
  ...relic('beSen', ...at(74, 75, 43, 44)), ...relic('chum', ...at(68, 69, 50, 51)), // Sân Rồng (bể sen giữa mép nam, đối diện Cổng Rồng)
  ...relic('den', ...at(78, 79, 60, 61)), ...relic('chau', ...at(81, 82, 76, 77)), // Đại Nội, hành lang Thềm
  ...bridgeScreen(), ...bridgeFeet(), ...siteACover(),
  // Lư hương đồng giữa Đường giữa (bệ đá, hình vẽ riêng ở decor)
  ...luHuong(cellX(44) + 0.3, cellZ(44) + 0.3, cellX(47) - 0.3, cellZ(47) - 0.3),
];

/** Tường thành phía đông (sau Hào thành) và tường sau Đại Nội: khối đá cao thay cho nhà. */
export const WALLS: Solid[] = [
  S(cellX(94), 0, cellZ(1), cellX(94) + 8, 8, cellZ(48), 'wall', 'stone'),
  S(2, 0, 60, 34, 7, 64, 'wall', 'stone'),
];

export const SOLIDS: Solid[] = [...siteA, ...veranda, ...siteB, ...moat, ...props, ...WALLS];

/** Xuất phát (y: độ cao mặt đứng). */
export const SPAWNS = {
  // Thủ xuất phát ở mép nam Sân Rồng, đối diện Cổng Rồng (hai bên vạc đồng)
  defend: [[-15, 45.5], [-12, 44], [-9, 43.2], [-6, 44], [-3, 45.5]],
  attack: [[-20, -59], [-14, -56], [-8, -59], [-2, -56], [4, -59]],
};
export const BUY = { defend: { minX: -18, minZ: 41.5, maxX: 0, maxZ: 48 }, attack: { minX: -27, minZ: -63, maxX: 9, maxZ: -49.5 } };
/** Khu đặt bom (người dùng 2026-12-26: vạch rộng hơn cho Công, ôm cả các vật che): A 24 × 20 m, B 22 × 18 m. */
export const SITES = {
  A: { rect: { minX: 24, minZ: 14, maxX: 48, maxZ: 34 }, /** Chữ A ở nửa nam, sau hàng đỉnh đồng. */ letter: { x: 38.5, z: 28.5 }, center: { x: 36, z: 21.6, y: Y.terrace }, name: 'Khu A · Sân Điện' },
  B: { rect: { minX: -54, minZ: 16, maxX: -32, maxZ: 34 }, center: { x: -40.5, z: 26.5, y: 0 }, name: 'Khu B · Chợ Mái' },
};
export const MID = { name: 'Sân Hồ sen', rect: { minX: cellX(30), minZ: cellZ(26), maxX: cellX(58), maxZ: cellZ(40) } };
/**
 * Chỗ giữ giữa của Thủ (ghi tay, không để tự tính): sau hai bia đá mép nam Sân Hồ sen (che phía Hiên cao /
 * Hầm dưới) và lối hở phía tây bình phong đầu nam cầu (nhìn lên mặt cầu).
 */
export const MID_HOLDS: { x: number; z: number; y: number }[] = [
  { x: -18.5, z: -7, y: 0 }, { x: 0.5, z: -7, y: 0 }, { x: -13.6, z: -3, y: 0 },
];

/** Tên vị trí (radar, báo vị trí, điểm qua của tuyến bot). `label`: chỗ đặt chữ trên bản đồ lớn nếu khác điểm gọi (cho khỏi chồng chữ). */
export const CALLOUTS: { name: string; x: number; z: number; label?: { x: number; z: number } }[] = [
  { name: 'Bến sông', x: -9, z: -56 }, { name: 'Phố cổ', x: -48, z: -58 }, { name: 'Hầm trên', x: -58.5, z: -38 },
  { name: 'Ngã ba hầm', x: -50, z: -19.5 }, { name: 'Hầm dưới', x: -34.5, z: -11 }, { name: 'Cửa hầm', x: -49.5, z: -3 },
  { name: 'Chợ Mái', x: -40.5, z: 26.5 }, { name: 'Sạp cao', x: -60, z: 33 }, { name: 'Cửa chợ', x: -25, z: 27 },
  { name: 'Sân Rồng', x: -9, z: 41 }, { name: 'Cổng Rồng', x: -9, z: 31 }, { name: 'Đường giữa', x: -9, z: 14 },
  { name: 'Lư hương', x: -6.75, z: 2.25, label: { x: -9, z: 7 } }, { name: 'Sân Hồ sen', x: -9, z: -25 }, { name: 'Cầu đá', x: -9, z: -16.5 },
  { name: 'Sân bình phong', x: -9, z: -45 }, { name: 'Hiên cao', x: 15, z: -10 }, { name: 'Đường hào', x: 30, z: -58 },
  { name: 'Cổng gỗ', x: 30, z: -30 }, { name: 'Đường dài', x: 30, z: -15 }, { name: 'Hố hào', x: 40.5, z: 0 },
  { name: 'Sân Điện', x: 36, z: 25 }, { name: 'Chính điện', x: 50, z: 20, label: { x: 57, z: 20 } }, { name: 'Bậc đá', x: 17, z: 35 }, { name: 'Góc hào', x: 51, z: 4.5 },
  { name: 'Thềm', x: 52.5, z: 47 }, { name: 'Nội Thành', x: 18, z: 50 },
];
