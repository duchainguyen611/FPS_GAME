import type { BoxKind } from '../collision';

/**
 * Bản đồ Huế (dựng mới, bố cục nguyên bản): toàn bộ số đo nằm ở đây, mét, Bắc = −Z, Đông = +X.
 *
 *   Bắc: Đại Nội (phe Thủ xuất phát), Tả vu sang A, Hữu vu sang B.
 *   A · Sân Điện (tây bắc): nền đá +2 m, điện gỗ phía sau. Lên bằng bậc (Tả vu), dốc (Đường hào),
 *       Hầm thành (chui chân tường từ Đường hào) và Hiên cao (lối tắt từ giữa).
 *   B · Chợ Mái (đông bắc): chợ mái cao trên cột, sạp hàng. Vào từ Hữu vu (bắc), Phố cổ (cửa chính, sau Hầm)
 *       và Hẻm chợ (cửa hông, qua Sân giếng).
 *   Giữa: Ngự đạo bắc–nam, Cổng Ngọ chắn phía phe Thủ, Sân Hồ sen có cầu đá vồng.
 *   Tây: Đường hào dọc hào thành, Cổng gỗ làm chỗ nghẽn. Đông: Hầm dưới → bậc đá → Hầm trên → dốc ra Phố cổ.
 *   Nam: Bến sông (phe Công xuất phát).
 *
 * Cách dựng: cả vùng chơi phủ kín nhà (lô 8 × 8 m), rồi khoét các vùng trống (OPEN). Vùng trống có `ceil`
 * là lối có trần (hầm, cổng vòm): nhà phía trên giữ lại làm trần. Vật cản riêng (SOLIDS) vẽ đúng bằng hộp va chạm.
 */

export const HUE_MAP = {
  /** Góc −X −Z, số ô 4 m mỗi cạnh (160 m). */
  origin: -80, grid: 40, cell: 4,
  /** Vùng phủ nhà (ngoài vùng này là đất trống sau tường bao). */
  fill: { minX: -80, maxX: 80, minZ: -80, maxZ: 80 },
  /** Lô nhà và chiều cao nhà (m). */
  lot: 8, houseMin: 6.5, houseMax: 10.5,
};

/** Độ cao các tầng. */
export const HUE_Y = { terrace: 2, tunnelUpper: 1.6, bridge: 1.5, rail: 1.3, tunnelCeil: 3.4, upperCeil: 5.0 };
const Y = HUE_Y;

export interface Open { name: string; x0: number; z0: number; x1: number; z1: number; ceil?: number }
/** Vùng trống (đi lại được, mặt đất 0). `ceil`: có trần ở độ cao này. */
export const OPEN: Open[] = [
  { name: 'Đại Nội', x0: -16, z0: -72, x1: 16, z1: -56 },
  { name: 'Tả vu', x0: -36, z0: -68, x1: -16, z1: -60 },
  { name: 'bậc Tả vu', x0: -36, z0: -60, x1: -28, z1: -56 },
  // Lối chiếm lại thứ hai cho Thủ: Tả vu kéo dài về tây, bậc lên sau Điện (A); Hữu vu kéo dài về đông, cửa đông chợ (B)
  { name: 'Tả vu tây', x0: -56, z0: -68, x1: -36, z1: -60 },
  { name: 'bậc hậu Điện', x0: -54, z0: -60, x1: -46, z1: -56 },
  { name: 'Hữu vu', x0: 16, z0: -68, x1: 36, z1: -60 },
  { name: 'Hữu vu đông', x0: 36, z0: -68, x1: 56, z1: -60 },
  { name: 'cửa đông chợ', x0: 50, z0: -60, x1: 56, z1: -56 },
  { name: 'cửa bắc chợ', x0: 28, z0: -60, x1: 36, z1: -56 },
  { name: 'Sân Điện', x0: -60, z0: -56, x1: -28, z1: -20 },
  { name: 'Chợ Mái', x0: 28, z0: -56, x1: 60, z1: -20 },
  { name: 'Ngự đạo bắc', x0: -6, z0: -56, x1: 6, z1: -20 },
  // Hành lang phía Thủ (sau Cổng Ngọ): Sân Điện – Ngự đạo bắc – Chợ Mái, cho Thủ xoay giữa hai khu nhanh hơn
  { name: 'Hành lang tây', x0: -28, z0: -50, x1: -6, z1: -47 },
  { name: 'Hành lang đông', x0: 6, z0: -50, x1: 28, z1: -47 },
  { name: 'Sân Hồ sen', x0: -24, z0: -20, x1: 24, z1: 4 },
  { name: 'Ngự đạo nam', x0: -6, z0: 4, x1: 6, z1: 28 },
  { name: 'Sân bình phong', x0: -16, z0: 8, x1: 16, z1: 24 },
  { name: 'Bến sông', x0: -20, z0: 28, x1: 20, z1: 48 },
  { name: 'đường tây', x0: -56, z0: 32, x1: -20, z1: 40 },
  { name: 'Đường hào', x0: -64, z0: -20, x1: -46, z1: 40 },
  { name: 'đường đông', x0: 20, z0: 32, x1: 42, z1: 40 },
  // Hầm thành: cửa hầm bên Đường hào, thân hầm bắc–nam, giếng bậc lên Sân Điện (không trần)
  { name: 'cửa Hầm thành', x0: -46, z0: -8, x1: -45, z1: -4, ceil: Y.tunnelCeil },
  { name: 'Hầm thành', x0: -45, z0: -16, x1: -41, z1: -4, ceil: Y.tunnelCeil },
  { name: 'giếng Hầm thành', x0: -45, z0: -20, x1: -41, z1: -16 },
  // Hiên cao: bậc lên ở góc tây nam Sân Hồ sen, hiên chạy tây rồi bắc, khúc rẽ đầu hiên vào Sân Điện
  { name: 'Hiên cao', x0: -40, z0: 0, x1: -24, z1: 4 },
  { name: 'dọc Hiên cao', x0: -40, z0: -16, x1: -36, z1: 0 },
  { name: 'đầu Hiên cao', x0: -40, z0: -20, x1: -28, z1: -16 },
  // Hẻm chợ: cổng vòm, Sân giếng, hẻm lên cửa hông chợ
  { name: 'cổng Hẻm chợ', x0: 24, z0: -12, x1: 26, z1: -8, ceil: 3.6 },
  { name: 'Sân giếng', x0: 26, z0: -16, x1: 32, z1: -4 },
  { name: 'hẻm cửa hông', x0: 28, z0: -20, x1: 32, z1: -16 },
  // Hầm: dưới (sàn 0), trên (sàn +1,6, cả bậc lên và dốc xuống), Phố cổ
  { name: 'Hầm dưới', x0: 36, z0: 16, x1: 42, z1: 32, ceil: Y.tunnelCeil },
  { name: 'Hầm trên', x0: 36, z0: -12, x1: 42, z1: 16, ceil: Y.upperCeil },
  { name: 'cửa sổ Hầm', x0: 32, z0: -7, x1: 36, z1: -5, ceil: 3.4 },
  { name: 'Phố cổ', x0: 34, z0: -20, x1: 60, z1: -12 },
];
/** Cửa sổ hầm: chỉ khoét từ độ cao này (bậu cửa), người không chui qua được, nhìn / bắn qua được. */
export const WINDOW_SILL = { name: 'cửa sổ Hầm', y: 2.5 };

export type Mat = 'stone' | 'plaster' | 'roof' | 'wood' | 'brick' | 'tile' | 'lacquer';
export interface Solid {
  x0: number; y0: number; z0: number; x1: number; y1: number; z1: number;
  kind: BoxKind; mat: Mat;
  ramp?: { axis: 'x' | 'z'; up: 1 | -1 };
  stairs?: { axis: 'x' | 'z'; up: 1 | -1; steps: number };
  /** Chỉ chặn người đi (lan can hồ thấp hơn tầm bắn thì không cần) — mặc định chặn cả đạn. */
  noShot?: boolean;
}
const S = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, kind: BoxKind, mat: Mat, extra: Partial<Solid> = {}): Solid =>
  ({ x0, y0, z0, x1, y1, z1, kind, mat, ...extra });

/** Mặt nước (hồ sen, hào thành): vẽ mặt nước, viền là lan can đá cao HUE_Y.rail (không nhảy qua được). */
export const WATER = [
  { name: 'Hồ sen', x0: -12, z0: -16, x1: 12, z1: -4 },
  { name: 'hào thành', x0: -64, z0: -16, x1: -57, z1: 36 },
];

// ── Lan can đá quanh mặt nước (để hở chỗ cầu đá)
const rails: Solid[] = [
  // Hồ sen: hai cạnh bắc / nam hở giữa cho cầu (x −3..3), hai cạnh đông / tây kín
  S(-12, 0, -16.4, -3, Y.rail, -16, 'planter', 'stone'), S(3, 0, -16.4, 12, Y.rail, -16, 'planter', 'stone'),
  S(-12, 0, -4, -3, Y.rail, -3.6, 'planter', 'stone'), S(3, 0, -4, 12, Y.rail, -3.6, 'planter', 'stone'),
  S(-12.4, 0, -16.4, -12, Y.rail, -3.6, 'planter', 'stone'), S(12, 0, -16.4, 12.4, Y.rail, -3.6, 'planter', 'stone'),
  // Hào thành: lan can dọc mép đường
  S(-57, 0, -16, -56.6, Y.rail, 36, 'planter', 'stone'),
  S(-64, 0, -16.4, -56.6, Y.rail, -16, 'planter', 'stone'), S(-64, 0, 36, -56.6, Y.rail, 36.4, 'planter', 'stone'),
];

// ── Chợ Mái: mái ngói trên cột gỗ, sạp hàng
const market: Solid[] = [S(32, 7, -52, 56, 7.5, -24, 'wall', 'roof')];
for (const x of [32, 40, 48, 55.5]) for (const z of [-52, -44, -36, -28, -24.5]) market.push(S(x, 0, z, x + 0.5, 7, z + 0.5, 'wood', 'lacquer'));
for (const [x, z, w, d] of [[36, -48, 4, 2], [44, -40, 2, 4], [50, -48, 3, 2], [36, -32, 3, 2], [51, -32, 2, 3]] as const)
  market.push(S(x, 0, z, x + w, 1.1, z + d, 'stall', 'wood'));

// ── Hiên cao: nền đặc +2 m. Bậc (quay lưng về A) → hiên tây → hiên dọc bắc → đầu hiên rẽ đông → Sân Điện.
// Đầu hiên có vách chắn phía trên hiên dọc: từ Sân Điện không nhìn thẳng xuống hiên dọc.
const veranda: Solid[] = [
  S(-28, 0, 0, -24, Y.terrace, 4, 'wall', 'stone', { stairs: { axis: 'x', up: -1, steps: 5 } }),
  S(-40, 0, 0, -28, Y.terrace, 4, 'wall', 'brick'),
  S(-40, 0, -16, -36, Y.terrace, 0, 'wall', 'brick'),
  S(-40, 0, -20, -28, Y.terrace, -16, 'wall', 'brick'),
  S(-40, Y.terrace, -20.3, -32, 4.6, -20, 'wall', 'brick'),             // vách chắn đầu hiên: lối vào sân ở mép đông
  S(-40, 4.6, 0, -24, 4.9, 4, 'wall', 'roof'), S(-40, 4.6, -16, -36, 4.9, 0, 'wall', 'roof'), S(-40, 4.6, -20, -28, 4.9, -16, 'wall', 'roof'),
  // Lan can thấp so le làm chỗ nấp
  S(-40, Y.terrace, -11, -38.8, Y.terrace + 1.0, -9.5, 'wall', 'stone'),
  S(-37.2, Y.terrace, -5, -36, Y.terrace + 1.0, -3.5, 'wall', 'stone'),
  S(-33, Y.terrace, 3.2, -31.5, Y.terrace + 1.0, 4, 'wall', 'stone'),
];
for (const z of [-14, -8, -2]) veranda.push(S(-36.3, Y.terrace, z, -36, 4.6, z + 0.3, 'wood', 'lacquer'));   // cột hiên

// ── Sân Điện: nền đá, điện gỗ, chum / sư tử đá làm chỗ nấp
const terrace: Solid[] = [
  S(-60, 0, -56, -28, Y.terrace, -20, 'wall', 'stone'),
  S(-60, Y.terrace, -54, -54, 8, -42, 'wall', 'lacquer'),          // điện (sát tường tây)
  S(-60, 8, -55, -53, 9.2, -41, 'wall', 'roof'),                   // mái điện
  S(-38, Y.terrace, -48, -36, Y.terrace + 1.2, -46, 'crate', 'stone'),
  S(-46, Y.terrace, -34, -44, Y.terrace + 1.2, -32, 'crate', 'stone'),
  S(-54, Y.terrace, -30, -51, Y.terrace + 1.4, -28, 'crate', 'stone'),
  S(-34, Y.terrace, -40, -32, Y.terrace + 1.2, -36, 'crate', 'stone'),
  // Bậc từ Tả vu (bắc), dốc từ Đường hào, bậc giếng Hầm thành
  S(-36, 0, -60, -28, Y.terrace, -56, 'wall', 'stone', { stairs: { axis: 'z', up: 1, steps: 5 } }),
  S(-54, 0, -60, -46, Y.terrace, -56, 'wall', 'stone', { stairs: { axis: 'z', up: 1, steps: 5 } }),   // bậc hậu Điện
  S(-28, 0, -50, -24, Y.terrace, -47, 'wall', 'stone', { stairs: { axis: 'x', up: -1, steps: 5 } }),   // bậc Hành lang tây
  S(-54, 0, -20, -46, Y.terrace, -12, 'wall', 'stone', { ramp: { axis: 'z', up: -1 } }),
  S(-45, 0, -20, -41, Y.terrace, -16, 'wall', 'stone', { stairs: { axis: 'z', up: -1, steps: 5 } }),
];

// ── Hầm: sàn hầm trên, bậc đá lên, dốc xuống ra Phố cổ
const tunnel: Solid[] = [
  S(36, 0, -8, 42, Y.tunnelUpper, 12, 'wall', 'stone'),
  S(36, 0, 12, 42, Y.tunnelUpper, 16, 'wall', 'stone', { stairs: { axis: 'z', up: -1, steps: 4 } }),
  S(36, 0, -12, 42, Y.tunnelUpper, -8, 'wall', 'stone', { ramp: { axis: 'z', up: 1 } }),
];

// ── Cầu đá vồng qua Hồ sen (dốc – mặt cầu – dốc) và lan can cầu
const bridge: Solid[] = [
  S(-3, 0, -7, 3, Y.bridge, -2, 'wall', 'stone', { ramp: { axis: 'z', up: -1 } }),
  S(-3, 0, -13, 3, Y.bridge, -7, 'wall', 'stone'),
  S(-3, 0, -18, 3, Y.bridge, -13, 'wall', 'stone', { ramp: { axis: 'z', up: 1 } }),
  S(-3.3, Y.bridge, -13, -3, Y.bridge + 0.9, -7, 'wall', 'stone'),
  S(3, Y.bridge, -13, 3.3, Y.bridge + 0.9, -7, 'wall', 'stone'),
];

// ── Cổng: Cổng Ngọ (giữa), Cổng gỗ (Đường hào), cổng Hữu vu
const gates: Solid[] = [
  S(-6, 0, -44.5, -1.6, 4.5, -43.5, 'wall', 'brick'), S(1.6, 0, -44.5, 6, 4.5, -43.5, 'wall', 'brick'),
  S(-1.6, 3.4, -44.5, 1.6, 4.5, -43.5, 'wall', 'brick'),
  S(-7, 4.5, -45, 7, 5.3, -43, 'wall', 'roof'),
  S(1.4, 0, -43.5, 1.6, 3.2, -41, 'wood', 'wood'),                  // cánh mở sát tường
  S(-56.6, 0, 11.5, -50.6, 4.5, 12.5, 'wall', 'brick'), S(-47.4, 0, 11.5, -46, 4.5, 12.5, 'wall', 'brick'),
  S(-50.6, 3.4, 11.5, -47.4, 4.5, 12.5, 'wall', 'brick'),
  S(-50.6, 0, 11.9, -49.3, 3.2, 12.1, 'wood', 'wood'),              // cánh khép hờ
  S(-47.6, 0, 12.5, -47.4, 3.2, 15, 'wood', 'wood'),                // cánh mở
];

// ── Sân giếng, Bến sông, Đại Nội: chỗ nấp
const props: Solid[] = [
  S(28, 0, -11, 30, 1.0, -9, 'planter', 'stone'),                   // giếng đá
  S(26.5, 0, -15.5, 28, 1.2, -14, 'crate', 'wood'), S(30.5, 0, -6, 32, 1.2, -4.5, 'crate', 'wood'),
  S(-12, 0, 32, -9, 1.3, 34, 'crate', 'wood'), S(9, 0, 32, 12, 1.3, 34, 'crate', 'wood'),
  S(-3, 0, -60, 3, 1.1, -58, 'planter', 'stone'),                   // bồn hoa trước Đại Nội
  // Bia đá đầu bắc Sân Hồ sen: chỗ nấp cho người giữ giữa của Thủ (cách tường nhà 1,4 m, cách lan can hồ 1,6 m)
  S(-11, 0, -18.6, -8, 2.2, -18, 'wall', 'stone'), S(8, 0, -18.6, 11, 2.2, -18, 'wall', 'stone'),
  // Bình phong lớn giữa Sân bình phong: chắn nhìn thẳng giữa hai chỗ xuất phát, lối giữa phải vòng hai bên
  S(-12, 0, 12, 12, 3.2, 20, 'wall', 'brick'),
  S(-12.5, 3.2, 11.5, 12.5, 3.7, 20.5, 'wall', 'roof'),
  S(-15, 0, 9, -13.5, 1.3, 11, 'crate', 'wood'), S(13.5, 0, 21, 15, 1.3, 23, 'crate', 'wood'),
  S(-54, 0, 24, -51, 1.3, 26, 'crate', 'wood'), S(-48, 0, 0, -46, 1.3, 3, 'crate', 'wood'),
  S(-20, 0, -64, -18, 1.2, -62, 'crate', 'wood'), S(18, 0, -66, 20, 1.2, -64, 'crate', 'wood'),
  S(54, 0, -18, 57, 1.3, -16, 'crate', 'wood'),
];

/** Tường thành phía tây (sau hào) và tường Đại Nội: khối đá cao thay cho nhà. */
export const WALLS: Solid[] = [
  S(-72, 0, -24, -64, 8, 44, 'wall', 'stone'),
  S(-20, 0, -76, 20, 7, -72, 'wall', 'stone'),
];

export const SOLIDS: Solid[] = [...rails, ...market, ...veranda, ...terrace, ...tunnel, ...bridge, ...gates, ...props, ...WALLS];

/** Xuất phát (y: độ cao mặt đứng). */
export const SPAWNS = {
  defend: [[-8, -62], [-4, -58], [0, -62], [4, -58], [8, -62]],
  attack: [[-8, 38], [-4, 42], [0, 38], [4, 42], [8, 38]],
};
export const BUY = { defend: { minX: -16, minZ: -72, maxX: 16, maxZ: -56 }, attack: { minX: -20, minZ: 28, maxX: 20, maxZ: 48 } };
export const SITES = {
  A: { rect: { minX: -53, minZ: -50, maxX: -33, maxZ: -32 }, center: { x: -43, z: -41, y: Y.terrace }, name: 'Khu A · Sân Điện' },
  B: { rect: { minX: 34, minZ: -54, maxX: 54, maxZ: -36 }, center: { x: 44, z: -46, y: 0 }, name: 'Khu B · Chợ Mái' },
};
export const MID = { name: 'Sân Hồ sen', rect: { minX: -24, minZ: -20, maxX: 24, maxZ: 4 } };
/**
 * Chỗ giữ giữa của Thủ (ghi tay, không để tự tính): cạnh hai bia đá (che phía Hiên cao / Hẻm chợ, nhìn chéo xuống
 * Ngự đạo nam) và miệng Ngự đạo bắc (nhà hai bên che sườn, nhìn dọc cầu đá).
 */
export const MID_HOLDS: { x: number; z: number; y: number }[] = [
  { x: -7.4, z: -19.3, y: 0 }, { x: 7.4, z: -19.3, y: 0 }, { x: 0, z: -22, y: 0 },
];

/** Tên vị trí (radar, báo vị trí, điểm qua của tuyến bot). `label`: chỗ đặt chữ trên bản đồ lớn nếu khác điểm gọi (cho khỏi chồng chữ). */
export const CALLOUTS: { name: string; x: number; z: number; label?: { x: number; z: number } }[] = [
  { name: 'Sân Điện', x: -43, z: -41 }, { name: 'Điện', x: -56, z: -48 }, { name: 'Chợ Mái', x: 44, z: -46 },
  { name: 'Đại Nội', x: 0, z: -64 }, { name: 'Tả vu', x: -26, z: -64 }, { name: 'Hữu vu', x: 26, z: -64 },
  { name: 'Cổng Ngọ', x: 0, z: -40 }, { name: 'Sân bình phong', x: 0, z: 22 }, { name: 'Sân Hồ sen', x: 0, z: 0 },
  { name: 'Cầu đá', x: 0, z: -10 }, { name: 'Hiên cao', x: -38, z: -8, label: { x: -32, z: 2 } }, { name: 'Hầm thành', x: -43, z: -10, label: { x: -43, z: -12 } },
  { name: 'Đường hào', x: -50, z: 20 }, { name: 'Cổng gỗ', x: -50, z: 10 }, { name: 'Bến sông', x: 0, z: 38, label: { x: 14, z: 45 } },
  { name: 'Hẻm chợ', x: 25, z: -10, label: { x: 25, z: -6 } }, { name: 'Sân giếng', x: 29, z: -13, label: { x: 30, z: -18 } }, { name: 'Hầm dưới', x: 39, z: 24 },
  { name: 'Hầm trên', x: 39, z: 2 }, { name: 'Phố cổ', x: 50, z: -16 },
  { name: 'Hậu Điện', x: -50, z: -62 }, { name: 'Cửa đông chợ', x: 50, z: -63 },
  { name: 'Hành lang tây', x: -16, z: -48.5 }, { name: 'Hành lang đông', x: 16, z: -48.5 },
];
