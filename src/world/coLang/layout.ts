import type { AABB, BoxKind } from '../collision';

/**
 * Số đo bản đồ "Di Tích Cổ" (chế độ Đại Dịch, đặc tả mục 7 và 12): lăng tẩm hư cấu theo kiểu cung đình Huế.
 * Một nguồn duy nhất cho hộp va chạm (data.ts) và hình (build.ts): không có tường vô hình.
 *
 * Bắc = −Z (cổng tam quan), Nam = +Z (lối phụ). Ba tầng cao độ: đất 0 m; thềm đài 1,2 m; sàn trên 2,7–3,5 m
 * (tường thành, đài tế lễ, gác chuông, lầu điện, gò mộ). Hầm Huyền Thạch là đường hầm trong lòng gò, có hai cửa.
 */
export const CL = { cell: 1.5, grid: 60, origin: -45, halfX: 40, halfZ: 33, rim: { t: 1, h: 5 } } as const;
/** Bậc nhảy thường: cao tối đa của một bục parkour (nhảy cao 1,22 m, lấy 80%). */
export const HOP = 0.95;

export type Skin = 'stone' | 'moss' | 'brick' | 'plaster' | 'wood' | 'lacquer' | 'bronze' | 'paving' | 'planks';
export interface Solid {
  x0: number; z0: number; x1: number; z1: number; y0: number; y1: number;
  skin: Skin;
  /** Màu nhân; mặt trên khác vật liệu. */
  hex?: number; top?: Skin;
  /** Cầu thang: `n` bậc theo trục, đầu cao ở phía `up`. */
  stairs?: { axis: 'x' | 'z'; up: 1 | -1; n: number };
  /** Thành bậc: cao hơn mặt bậc chừng này (khối đặc hai bên cầu thang, chỉ vào thang từ chân thang). */
  lift?: number;
  /** Cột tròn: hình vẽ là trụ nội tiếp trong hộp. */
  round?: boolean;
  /** Hình vẽ riêng (build.ts), hộp vẫn chặn. */
  shape?: 'tree' | 'statue' | 'urn' | 'stele' | 'bell' | 'rail' | 'parapet' | 'lantern' | 'tomb' | 'screen' | 'crate' | 'plinth' | 'leap';
}
const S = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, skin: Skin, o: Partial<Solid> = {}): Solid => ({ x0, z0, x1, z1, y0, y1, skin, ...o });
const stair = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, axis: 'x' | 'z', up: 1 | -1, n: number): Solid =>
  S(x0, z0, x1, z1, y0, y1, 'stone', { stairs: { axis, up, n } });
/** Cầu thang có thành đá: `sides` = phía hở ('lo' = phía toạ độ nhỏ, 'hi' = lớn). Thành nằm trong bề rộng đã cho. */
const CURB = { t: 0.3, h: 0.85 };
function flight(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, axis: 'x' | 'z', up: 1 | -1, n: number, sides: ('lo' | 'hi')[]): Solid[] {
  const curb = (a: Solid): Solid => ({ ...a, skin: 'moss', lift: CURB.h });
  let [a0, b0, a1, b1] = [x0, z0, x1, z1];
  const out: Solid[] = [], put = (p: number, q: number, r: number, s: number) => out.push(curb(stair(p, q, r, s, y0, y1, axis, up, n)));
  if (axis === 'z') {
    if (sides.includes('lo')) { put(x0, z0, x0 + CURB.t, z1); a0 += CURB.t; }
    if (sides.includes('hi')) { put(x1 - CURB.t, z0, x1, z1); a1 -= CURB.t; }
  } else {
    if (sides.includes('lo')) { put(x0, z0, x1, z0 + CURB.t); b0 += CURB.t; }
    if (sides.includes('hi')) { put(x0, z1 - CURB.t, x1, z1); b1 -= CURB.t; }
  }
  return [stair(a0, b0, a1, b1, y0, y1, axis, up, n), ...out];
}

/** Sàn trên của điện, cầu nối, gác chuông. */
export const DECK = 3.5;
const SLAB = 0.3, UNDER = DECK - SLAB;
/** Lan can gỗ: cao, dày. */
export const RAIL = { h: 0.95, t: 0.14 };
const railX = (x0: number, x1: number, z: number, y: number) => S(x0, z - RAIL.t / 2, x1, z + RAIL.t / 2, y, y + RAIL.h, 'lacquer', { shape: 'rail' });
const railZ = (z0: number, z1: number, x: number, y: number) => S(x - RAIL.t / 2, z0, x + RAIL.t / 2, z1, y, y + RAIL.h, 'lacquer', { shape: 'rail' });
const PILLAR = 0.21;
const pillar = (x: number, z: number, y0: number, y1: number) => S(x - PILLAR, z - PILLAR, x + PILLAR, z + PILLAR, y0, y1, 'lacquer', { round: true });
const parapet = (x0: number, z0: number, x1: number, z1: number, y: number, h = 0.95) => S(x0, z0, x1, z1, y, y + h, 'moss', { shape: 'parapet' });

/** Tường thẳng theo X (dọc z = mặt z0..z1) có các lỗ cửa [a0, a1, cao]. */
function wallX(x0: number, x1: number, z0: number, z1: number, h: number, skin: Skin, doors: [number, number, number][] = [], hex?: number): Solid[] {
  const out: Solid[] = [];
  let at = x0;
  for (const [a, b, dh] of doors) {
    if (a > at) out.push(S(at, z0, a, z1, 0, h, skin, { hex }));
    if (dh < h) out.push(S(a, z0, b, z1, dh, h, skin, { hex }));
    at = b;
  }
  if (at < x1) out.push(S(at, z0, x1, z1, 0, h, skin, { hex }));
  return out;
}
const wallZ = (z0: number, z1: number, x0: number, x1: number, h: number, skin: Skin, doors: [number, number, number][] = [], hex?: number): Solid[] =>
  wallX(z0, z1, x0, x1, h, skin, doors, hex).map((s) => ({ ...s, x0: s.z0, x1: s.z1, z0: s.x0, z1: s.x1 }));

/** Điện thờ: khối chính giữa bản đồ. */
export const HALL = { x0: -11, z0: -1, x1: 11, z1: 11 };
/** Gác Vọng Nguyệt (sàn trên). */
export const TOWER = { x0: 26, z0: -14, x1: 36, z1: -5 };
/** Gò mộ có hầm bên trong. */
export const MOUND = { x0: 19, z0: 10, x1: 35, z1: 25, top: 3.4, ceil: 2.9, wall: 1.4 };
/** Tường thành phía tây. */
export const RAMPART = { x0: -40, z0: -17, x1: -35, z1: 7, h: 2.7 };
/** Đài Tinh Tú hai tầng. */
export const ALTAR = { x0: -8, z0: 16, x1: 8, z1: 27, h1: 1.2, ix0: -4, iz0: 19.7, ix1: 4.2, iz1: 25, h2: 2.8 };
/** Hồ sen (lội được) và cầu đá qua hồ. */
export const POND = { x0: -33, z0: 14, x1: -17, z1: 27, floor: -0.38, water: -0.12 };
export const POND_BRIDGE = { x0: -26.6, x1: -23.4 };

/**
 * Cũi sắt cạnh đài tế lễ (chỗ thủ, người dùng 2026-12-25): song sắt chặn người và móng vuốt, đạn bay lọt qua; hai cửa đối nhau, phía đài và phía gò mộ (V4.2 M14: có lối thoát).
 * `doorH`: đáy thanh sắt chắn trên cửa, nằm giữa chiều cao ngồi 1,3 m và đứng 1,8 m nên phải ngồi mới chui vào được.
 */
export const CAGE = { x0: 12, z0: 18.4, x1: 17.4, z1: 23.6, h: 2.7, door: [20.7, 22.3] as [number, number], doorH: 1.45, bar: 0.1 } as const;
/** Hai nhà nhỏ một cửa, có ô bắn: miếu Thổ Địa (góc tây bắc), nhà bia (góc đông nam). `face`: hướng ra sân (dấu của z), `door`: phía có cửa. */
export const HUTS = [
  { id: 'shrine', sign: 'MIẾU SƠN LINH', x0: -39.7, x1: -32.2, z0: -33, z1: -28.2, face: 1, side: 1 },
  { id: 'stele_house', sign: 'NHÀ BIA CÂM', x0: 32.2, x1: 39.7, z0: 28.2, z1: 33, face: -1, side: -1 },
] as const;
const HUT = { wall: 0.5, h: 3, sill: 1.15, lintel: 1.95, door: 1.6, doorH: 2.5 } as const;
/** Khoảng z của cửa nhà (sát tường ngoài bản đồ cho xa ô bắn). */
export const hutDoor = (h: (typeof HUTS)[number]): [number, number] => (h.face > 0 ? [h.z0 + 0.7, h.z0 + 0.7 + HUT.door] : [h.z1 - 0.7 - HUT.door, h.z1 - 0.7]);
/** Hai ô bắn ở mặt ra sân. */
export const hutWindows = (h: (typeof HUTS)[number]): [number, number][] => [[h.x0 + 1.1, h.x0 + 2.7], [h.x1 - 2.7, h.x1 - 1.1]];
function hut(h: (typeof HUTS)[number]): Solid[] {
  const w = HUT.wall, out: Solid[] = [], hex = 0xd9a55a, put = (x0: number, z0: number, x1: number, z1: number, y0 = 0, y1: number = HUT.h) => out.push(S(x0, z0, x1, z1, y0, y1, 'plaster', { hex }));
  const [fz0, fz1] = h.face > 0 ? [h.z1 - w, h.z1] : [h.z0, h.z0 + w], [sx0, sx1] = h.side > 0 ? [h.x1 - w, h.x1] : [h.x0, h.x0 + w], [bx0, bx1] = h.side > 0 ? [h.x0, h.x0 + w] : [h.x1 - w, h.x1];
  const [i0, i1] = h.face > 0 ? [h.z0, fz0] : [fz1, h.z1], [d0, d1] = hutDoor(h);
  let x: number = h.x0;
  for (const [a, b] of hutWindows(h)) { put(x, fz0, a, fz1); put(a, fz0, b, fz1, 0, HUT.sill); put(a, fz0, b, fz1, HUT.lintel); x = b; }
  put(x, fz0, h.x1, fz1);
  put(bx0, i0, bx1, i1); put(sx0, i0, sx1, d0); put(sx0, d1, sx1, i1); put(sx0, d0, sx1, d1, HUT.doorH);
  // Bệ thờ / bia trong nhà: vật nấp cuối cùng, chừa lối hai bên
  const cx = (h.x0 + h.x1) / 2 - h.side * 0.7, cz = (i0 + i1) / 2;
  out.push(S(cx - 0.7, cz - 0.45, cx + 0.7, cz + 0.45, 0, 1.1, h.id === 'shrine' ? 'lacquer' : 'stone', { shape: 'tomb' }));
  return out;
}
/** Song sắt: chỉ chặn đi lại và đòn cận chiến (data.ts đặt thành hộp `boundary`, mode.ts chặn móng vuốt). */
export const GRILLES: { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number; crawl?: boolean }[] = (() => {
  const C = CAGE, b = C.bar, g = (minX: number, minZ: number, maxX: number, maxZ: number, minY = 0, maxY: number = C.h) => ({ minX, minY, minZ, maxX, maxY, maxZ });
  return [g(C.x0, C.z0, C.x1, C.z0 + b), g(C.x0, C.z1 - b, C.x1, C.z1), g(C.x1 - b, C.z0, C.x1, C.door[0]), g(C.x1 - b, C.door[1], C.x1, C.z1), { ...g(C.x1 - b, C.door[0], C.x1, C.door[1], C.doorH), crawl: true }, g(C.x0, C.z0, C.x0 + b, C.door[0]), g(C.x0, C.door[1], C.x0 + b, C.z1), { ...g(C.x0, C.door[0], C.x0 + b, C.door[1], C.doorH), crawl: true }, g(C.x0, C.z0, C.x1, C.z1, C.h - b, C.h)];
})();

/** Có phải ngồi không: đang ở dưới thanh sắt cửa cũi, hoặc ở sát cửa và đang đi về phía cửa (`wx`: hướng muốn đi theo x). */
export function mustCrawl(x: number, y: number, z: number, wx: number): boolean {
  const west = CAGE.x0 + CAGE.bar / 2 - x, east = CAGE.x1 - CAGE.bar / 2 - x, d = Math.abs(west) < Math.abs(east) ? west : east;
  if (y > 0.6 || z < CAGE.door[0] || z > CAGE.door[1] || Math.abs(d) > CRAWL.near) return false;
  return Math.abs(d) < CRAWL.under || wx * Math.sign(d) > 0.2;
}
/** Khoảng cách tới cửa (m): bắt đầu ngồi, và còn vướng thân người. */
const CRAWL = { near: 1.4, under: 0.6 };

/** Một lối nhảy lên bệ: `from` là chỗ đứng trên lưới đi lại, `via` các điểm nhảy lần lượt. */
export interface Climb { from: At; via: At[]; /** Điểm đáp trên bệ; bỏ trống thì tính từ mốc cuối ({@link landing}). */ land?: At; /** Chân thùng ở độ cao này (mặc định: `base` của bệ). */ floor?: number }
/**
 * Bệ cao chỉ lên được bằng nhảy (người dùng 2026-12-25, ý từ Hoàng Lăng: bậc hòm, khối cao qua khe, trụ đứng lẻ, gờ tường).
 * Mỗi bệ có hai lối nhảy trở lên để zombie đánh được từ nhiều phía; V4.2 M14 (2026-12-26) thêm một lối cho các bệ gần như không ai phá được. `top` điểm đặt chân, `exit` chỗ nhảy xuống.
 * `over`: phải đứng trên bệ kia rồi mới nhảy tiếp (`overVia` tính từ bệ đó).
 */
export interface Perch { id: string; name: string; cap: number; near: string; posts: [number, number][]; x0: number; z0: number; x1: number; z1: number; base: number; y: number; climbs: Climb[]; top: At; exit: At; /** Mọi chỗ nhảy xuống được, chọn chỗ gần nhất. */ exits?: At[]; over?: string; overVia?: At[]; /** Bục của tuyến nhảy ({@link LEAP_ROUTES}): lưới đi bộ chỉ thả xuống được, muốn lên thì phải nhảy. */ leap?: boolean }
const v3 = (x: number, y: number, z: number): At => ({ x, y, z });
const HIGH: Climb[] = [
  { from: v3(-2.9, 2.8, 23.6), via: [v3(-5.9, 3.7, 23.8)] },                                                  // từ mặt đài, qua khe
  { from: v3(-0.9, 1.2, 26.2), via: [v3(-2.7, 2.05, 26.2), v3(-4.2, 2.9, 26.2), v3(-5.9, 3.7, 25.6)] },   // hòm ở thềm nam
  { from: v3(-8.75, 0, 19.2), via: [v3(-8.75, 0.9, 20.9), v3(-8.75, 1.85, 22.5), v3(-8.75, 2.8, 24.1)], floor: 0 },   // M14: thùng dưới sân, phía tây đài
];
export const PERCHES: Perch[] = [
  { id: 'altar_high', name: 'Đài cao', cap: 2, near: 'altar', posts: [[-7, 22.6], [-6.6, 25.6], [-7.1, 24.2]], x0: -7.9, z0: 21.6, x1: -5.2, z1: 26.9, base: 1.2, y: 3.7, climbs: HIGH, top: v3(-6.4, 3.7, 24.2), exit: v3(-9.1, 0, 26.2) },
  { id: 'altar_peak', name: 'Đỉnh đài', cap: 2, near: 'altar', posts: [[-7, 19.6], [-6.2, 19.5]], x0: -7.6, z0: 18.9, x1: -5.5, z1: 20.6, base: 1.2, y: 4.6,
    climbs: HIGH.map((c) => ({ from: c.from, floor: c.floor, via: [...c.via, ...(c.floor === 0 ? [v3(-7.1, 3.7, 24.1)] : []), v3(-6.5, 3.7, 22.5)] })), top: v3(-6.5, 4.6, 20), exit: v3(-9.2, 0, 19), over: 'altar_high', overVia: [v3(-6.5, 3.7, 22.5)] },
  { id: 'court_plinth', name: 'Bệ đá sân chầu', cap: 2, near: 'court', posts: [[11.7, -7.2], [12.8, -7.2]], x0: 11, z0: -8.4, x1: 13.4, z1: -6, base: 0, y: 2.7, top: v3(12.2, 2.7, -7.2), exit: v3(9.8, 0, -7.2),
    climbs: [{ from: v3(12.2, 0, -12.6), via: [v3(12.15, 0.9, -10.95), v3(12.15, 1.8, -9.35)] }, { from: v3(12.4, 0, -1.6), via: [v3(12.15, 0.9, -3.45), v3(12.15, 1.8, -5.05)] }, { from: v3(17.6, 0, -7.2), via: [v3(15.95, 0.9, -7.2), v3(14.35, 1.8, -7.2)] }] },
  { id: 'south_stack', name: 'Bệ đá lối phụ', cap: 2, near: 'south', posts: [[-6.9, 32.2], [-6, 31], [-5, 32.3]], x0: -7.6, z0: 30.4, x1: -4.4, z1: 33, base: 0, y: 2.7, top: v3(-6, 2.7, 31.7), exit: v3(-6, 0, 29.5),
    climbs: [{ from: v3(-0.4, 0, 31.6), via: [v3(-1.85, 0.9, 31.65), v3(-3.45, 1.8, 31.65)] }, { from: v3(-11.6, 0, 31.6), via: [v3(-10.15, 0.9, 31.65), v3(-8.55, 1.8, 31.65)] }, { from: v3(-3.45, 0, 28.4), via: [v3(-3.45, 0.9, 30.05), v3(-3.45, 1.8, 31.65)] }] },
  { id: 'east_stack', name: 'Bệ đá sân đông', cap: 2, near: 'east_yard', posts: [[27.3, -24.5], [27.3, -23.1], [28.4, -24.6]], x0: 26.6, z0: -25.2, x1: 29.6, z1: -22.4, base: 0, y: 2.7, top: v3(28.1, 2.7, -23.8), exit: v3(25.4, 0, -23.6),
    climbs: [{ from: v3(34.1, 0, -23.7), via: [v3(32.15, 0.9, -23.75), v3(30.55, 1.8, -23.75)] }, { from: v3(27.4, 0, -18.2), via: [v3(27.3, 0.9, -19.85), v3(27.3, 1.8, -21.45)] }, { from: v3(30.55, 0, -20.4), via: [v3(30.55, 0.9, -22.15), v3(30.55, 1.8, -23.75)] }] },
  // Đảo giữa hồ sen: bệ đá trên mặt nước (từ cầu đá) hoặc hòm từ bờ tây rồi nhảy qua khe nước
  { id: 'lotus_isle', name: 'Đảo sen', cap: 2, near: 'pond', posts: [[-31.9, 19.8], [-31, 21.2], [-32, 21.2]], x0: -32.6, z0: 19.2, x1: -30.4, z1: 21.8, base: POND.floor, y: 2.5, top: v3(-31.5, 2.5, 20.5), exit: v3(-34.2, 0, 19.8),
    climbs: [{ from: v3(-25.6, 0.06, 20.5), via: [v3(-27.9, 0.85, 20.5), v3(-29.5, 1.7, 20.5)] }, { from: v3(-37.6, 0, 22.6), via: [v3(-36, 0.9, 22.6), v3(-34.4, 1.75, 22.3)] }, { from: v3(-31.4, 0, 13), via: [v3(-31.4, 0.85, 15.4), v3(-31.4, 1.7, 17.3)] }] },
  // Gờ tường đông: dài, hẹp, hòm ở hai đầu
  { id: 'east_ledge', name: 'Gờ tường đông', cap: 2, near: 'corridor_e', posts: [[39.2, 11.6], [39.2, 14.8], [39.2, 18]], x0: 38.4, z0: 10.6, x1: 40, z1: 19, base: 0, y: 2.7, top: v3(39.2, 2.7, 14.8), exit: v3(37.2, 0, 12),
    climbs: [{ from: v3(39.3, 0, 6.6), via: [v3(39.25, 0.9, 8.05), v3(39.25, 1.8, 9.65)] }, { from: v3(39.3, 0, 23.4), via: [v3(39.25, 0.9, 21.55), v3(39.25, 1.8, 19.95)] }, { from: v3(37.45, 0, 19.4), via: [v3(37.45, 0.9, 17.8), v3(37.45, 1.8, 16.2)] }] },
];
/** Điểm đáp trên bệ khi nhảy từ `v`: mép gần nhất, lùi vào một bước chân (nhắm giữa bệ là với không tới). */
export const landing = (p: Perch, v: At): At => {
  const m = 0.55, c = (a: number, lo: number, hi: number) => Math.min(hi - m, Math.max(lo + m, a));
  return { x: c(v.x, p.x0, p.x1), y: p.y, z: c(v.z, p.z0, p.z1) };
};
/** Bậc hòm / bệ đá quanh từng điểm `via` không nằm trên bệ khác. */
const STEP_HALF = 0.65;
const onPerch = (v: At) => PERCHES.some((p) => Math.abs(p.y - v.y) < 0.01 && v.x > p.x0 && v.x < p.x1 && v.z > p.z0 && v.z < p.z1);
/** Lỗ sàn: lầu điện (leo hòm từ trong điện chui lên) và giếng trời trên gò mộ (chỉ thả mình xuống hầm). */
export const HATCHES = { hall: { x0: 8.7, z0: 4.6, x1: 10.4, z1: 9.4 }, crypt: { x0: 31.2, z0: 16.8, x1: 33, z1: 18.6 } } as const;
/** Khối ngang có một lỗ chữ nhật → bốn khối quanh lỗ. */
const pierced = (s: Solid, h: { x0: number; z0: number; x1: number; z1: number }): Solid[] => [{ ...s, x1: h.x0 }, { ...s, x0: h.x1 }, { ...s, x0: h.x0, x1: h.x1, z1: h.z0 }, { ...s, x0: h.x0, x1: h.x1, z0: h.z1 }];
/**
 * Lối nhảy (mục 12, 13.2): từ mặt đất nhảy qua các bục lên tường thành. Đường đi bộ (hai cầu thang) luôn có, đây chỉ là
 * lối tắt; bot dùng `via` như các mốc phải nhảy tới.
 */
export interface JumpLink { from: At; via: At[]; to: At }
export const JUMP_LINKS: JumpLink[] = [
  { from: v3(-29.9, 0, -7), via: [v3(-31.65, 0.9, -7), v3(-33.45, 1.8, -7)], to: v3(-35.9, RAMPART.h, -7) },
  { from: v3(9.4, 0, 3.4), via: [v3(9.55, 0.9, 5.3), v3(9.55, 1.8, 6.85), v3(9.55, 2.65, 8.4)], to: v3(8, DECK, 8.4) },   // trong điện, chui qua lỗ sàn lên lầu
];
/**
 * Bục của chín tuyến nhảy (người dùng 2026-12-26, bộ nâng cấp Đại Dịch): tâm x, z, độ cao mặt, bề rộng x và z.
 * Tuyến ghép từ các bục này và nóc vật có sẵn (vạc đồng, tượng, bình phong, bệ đảo sen). Mặt sàn đích luôn có thêm cầu thang.
 */
const LEAP_PADS: Record<string, [x: number, z: number, y: number, w: number, d: number]> = {
  W1: [-8.46, -9.5, 0.72, 1.75, 1.75], W3: [-6.46, -4.54, 2.09, 1.57, 1.55], W4: [-6.07, -2.18, 2.81, 1.46, 1.54], W6: [-9.49, -11.43, 1.45, 1.34, 1.34], W8: [-7.02, -14.84, 2.27, 1.38, 1.38], W9: [-4.73, -13.63, 2.41, 1.3, 1.3],
  E1: [8.46, -9.5, 0.72, 1.75, 1.75], E3: [6.46, -4.54, 2.09, 1.57, 1.55], E4: [6.07, -2.18, 2.81, 1.46, 1.54], E6: [9.49, -11.43, 1.45, 1.34, 1.34], E8: [7.02, -14.84, 2.27, 1.38, 1.38], E9: [4.73, -13.63, 2.41, 1.3, 1.3],
  B1: [24.54, -3.34, 0.77, 1.74, 1.74], B2: [23.43, -6.21, 1.53, 1.6, 1.6], B3: [21.26, -4.13, 2.24, 1.55, 1.55], B4: [19.2, -1.54, 2.91, 1.68, 1.57], T1: [22.84, -9.26, 2.28, 1.5, 1.5], T2: [24.65, -10.15, 2.91, 1.53, 1.53],
  S1: [10.4, 13.51, 0.77, 1.75, 1.75], S2: [7.41, 13.65, 1.54, 1.81, 1.81], S3: [4.1, 12.86, 2.26, 1.43, 1.43], S4: [0.9, 12.7, 2.88, 1.48, 1.4],
  L3: [-29.31, 22.75, 2.08, 1.49, 1.49], L4: [-28.51, 25.4, 1.36, 1.62, 1.62], L5: [-30.89, 24.08, 0.73, 1.63, 1.63],
  H1: [-18.04, 24.11, 0.74, 1.68, 1.68], H2: [-20.28, 22.06, 1.5, 1.8, 1.8], H3: [-21.87, 19.14, 2.22, 1.56, 1.56], H4: [-20.41, 16.31, 1.47, 1.66, 1.66], H5: [-17.49, 16.96, 0.74, 1.7, 1.7],
  P1: [-27.73, 2.51, 0.78, 1.84, 1.84], P2: [-30.36, 1.5, 1.57, 1.68, 1.68], P3: [-32.96, -0.66, 2.22, 1.5, 1.5],
};
/** Một tuyến nhảy: đi được cả hai chiều, mỗi mốc là chỗ đặt chân. */
export interface LeapRoute { id: string; name: string; nodes: At[] }
const pad = (id: string): At => { const [x, z, y] = LEAP_PADS[id]; return v3(x, y, z); };
export const LEAP_ROUTES: LeapRoute[] = [
  ...([['W', 'Hiên Tây', -1], ['E', 'Hiên Đông', 1]] as const).map(([k, name, s]) => ({ id: k, name, nodes: [v3(s * 10.5, 0, -9.7), pad(`${k}1`), v3(s * 6, 1.35, -7.4), pad(`${k}3`), pad(`${k}4`), v3(s * 6.3, DECK, 0.3)] })),
  { id: 'N', name: 'Bình Phong', nodes: [pad('W1'), pad('W6'), v3(-9.5, 2.1, -13.6), pad('W8'), pad('W9'), v3(-2.94, 2.5, -12.7), v3(0, 2.5, -12.7), v3(2.94, 2.5, -12.7), pad('E9'), pad('E8'), v3(9.5, 2.1, -13.6), pad('E6'), pad('E1')] },
  { id: 'B', name: 'Cầu Gió', nodes: [v3(26.4, 0, -3), pad('B1'), pad('B2'), pad('B3'), pad('B4'), v3(18.94, DECK, 1.88)] },
  { id: 'T', name: 'Lầu Chuông', nodes: [v3(26.4, 0, -3), pad('B1'), pad('B2'), pad('T1'), pad('T2'), v3(26.95, DECK, -9.71)] },
  { id: 'S', name: 'Cửa Nam', nodes: [v3(12.14, 0, 11.65), pad('S1'), pad('S2'), pad('S3'), pad('S4'), v3(0.86, DECK, 10.02)] },
  { id: 'L', name: 'Liên Đài', nodes: [v3(-34, 0, 14.33), v3(-31.4, 0.85, 15.4), v3(-31.4, 1.7, 17.3), v3(-31.5, 2.5, 20.5), pad('L3'), pad('L4'), pad('L5')] },
  { id: 'H', name: 'Hồ Sen', nodes: [v3(-15.43, 0, 23.57), pad('H1'), pad('H2'), pad('H3'), pad('H4'), pad('H5'), v3(-15.04, 0, 15.42)] },
  { id: 'P', name: 'Tường Tây', nodes: [v3(-25.02, 0, 3.34), pad('P1'), pad('P2'), pad('P3'), v3(-35.98, RAMPART.h, -0.84)] },
];
/** Các tuyến dẫn từ mặt đất lên sàn trên: bot đi như lối nhảy tắt ({@link JUMP_LINKS}). */
export const LEAP_LINKS: JumpLink[] = LEAP_ROUTES.filter((r) => ['W', 'E', 'B', 'T', 'S', 'P'].includes(r.id)).map(({ nodes }) => ({ from: nodes[0], via: nodes.slice(1, -1), to: nodes.at(-1)! }));
/** Tường thấp gấp khúc quanh đài tế lễ. */
const FOLDS: [number, number, number, number][] = [[-10.6, 13.8, -10.2, 17.4], [-10.2, 13.8, -5.4, 14.2], [-10.6, 25.4, -10.2, 28.4], [-10.2, 28, -5.4, 28.4]];

/** Mái: hai mặt dốc (hộp dốc) — xem {@link roofBoxes}. */
export interface Roof { x0: number; z0: number; x1: number; z1: number; y: number; ridge: 'x' | 'z'; pitch: number; tier?: 'royal' | 'plain' }
export const ROOFS: Roof[] = [
  { x0: HALL.x0 - 1.1, z0: HALL.z0 - 1.1, x1: HALL.x1 + 1.1, z1: HALL.z1 + 1.1, y: 6.4, ridge: 'x', pitch: 0.55, tier: 'royal' },
  { x0: TOWER.x0 - 0.9, z0: TOWER.z0 - 0.9, x1: TOWER.x1 + 0.9, z1: TOWER.z1 + 0.9, y: 6.7, ridge: 'x', pitch: 0.6, tier: 'royal' },
  { x0: -4.2, z0: -28, x1: 4.2, z1: -23, y: 5.2, ridge: 'x', pitch: 0.6, tier: 'royal' },          // cổng giữa
  { x0: -10.6, z0: -27.6, x1: -4.2, z1: -23.4, y: 4.3, ridge: 'x', pitch: 0.55, tier: 'royal' }, // hai cổng bên
  { x0: 4.2, z0: -27.6, x1: 10.6, z1: -23.4, y: 4.3, ridge: 'x', pitch: 0.55, tier: 'royal' },
  { x0: -30.6, z0: 6.4, x1: -17.4, z1: 11, y: 3.3, ridge: 'x', pitch: 0.5, tier: 'plain' },        // hành lang tây
  { x0: -26.6, z0: -14.6, x1: -20.4, z1: -8.4, y: 3.4, ridge: 'x', pitch: 0.6, tier: 'royal' },    // bi đình tây
  { x0: 17.4, z0: -21.6, x1: 23.6, z1: -15.4, y: 3.4, ridge: 'x', pitch: 0.6, tier: 'royal' },     // bi đình đông
  ...HUTS.map((h): Roof => ({ x0: h.x0 - 0.3, z0: h.z0 - (h.face < 0 ? 0.6 : 0), x1: h.x1 + 0.3, z1: h.z1 + (h.face > 0 ? 0.6 : 0), y: HUT.h, ridge: 'x', pitch: 0.55, tier: 'royal' })),
];

/** Bục nhảy lên tường thành (đường đi bộ thay thế: hai cầu thang hai đầu). */
const HOPS: Solid[] = [
  S(-32.3, -7.7, -31.0, -6.3, 0, 0.9, 'moss'),
  S(-34.1, -7.7, -32.8, -6.3, 0, 1.8, 'moss'),
];

function build(): Solid[] {
  const out: Solid[] = [], H = HALL, T = TOWER, M = MOUND, R = RAMPART, A = ALTAR;
  // ── Cổng Ba Vòm + tường ngăn sân trước
  for (const [a, b, h] of [[-10, -7.4, 4.3], [-5, -2, 5.2], [2, 5, 5.2], [7.4, 10, 4.3]]) out.push(S(a, -27, b, -24, 0, h, 'plaster', { hex: 0xd9a55a }));
  out.push(S(-2, -27, 2, -24, 3.7, 5.2, 'plaster', { hex: 0xd9a55a }), S(-7.4, -27, -5, -24, 2.9, 4.3, 'plaster', { hex: 0xd9a55a }), S(5, -27, 7.4, -24, 2.9, 4.3, 'plaster', { hex: 0xd9a55a }));
  out.push(...wallX(-40, -10, -26, -25.2, 3, 'moss', [[-24.5, -21, 3]]), ...wallX(10, 40, -26, -25.2, 3, 'moss', [[21, 24.5, 3], [35.4, 38.4, 3]]));
  // Bình phong nhỏ ngay sau hai lối hông: cắt đường ngắm dọc
  out.push(S(-24.2, -22.6, -21.2, -21.9, 0, 1.9, 'moss'), S(21.2, -23.2, 24.2, -22.5, 0, 1.9, 'moss'));

  // ── Sân chầu: tường thấp hai bên (cửa giữa), bình phong, tượng quan, vạc đồng
  out.push(...wallZ(-21, -9, -15.8, -15.1, 2.5, 'brick', [[-16.8, -13.4, 2.5]]), ...wallZ(-21, -9, 15.1, 15.8, 2.5, 'brick', [[-13.4, -10.2, 2.5]]));
  out.push(S(-3.6, -13.2, 3.6, -12.2, 0, 2.5, 'stone', { shape: 'screen' }));
  for (const [x, z] of [[-9.5, -18.6], [-9.5, -13.6], [9.5, -18.6], [9.5, -13.6]]) out.push(S(x - 0.42, z - 0.42, x + 0.42, z + 0.42, 0, 2.1, 'stone', { shape: 'statue' }));
  for (const [x, z] of [[-6, -7.4], [6, -7.4]]) out.push(S(x - 0.75, z - 0.75, x + 0.75, z + 0.75, 0, 1.35, 'bronze', { shape: 'urn' }));
  out.push(S(-13, -19.4, -11, -18.4, 0, 1.1, 'moss'), S(0.6, -8.6, 3.2, -7.6, 0, 1.1, 'moss'));

  // ── Điện: tường gạch sơn, cửa bốn phía, sàn gỗ, lầu trên thoáng
  const W = 0.6, wh = UNDER;
  out.push(...wallX(H.x0, H.x1, H.z0, H.z0 + W, wh, 'plaster', [[-8.4, -6, 2.6], [-1.7, 1.7, 2.8], [6, 8.4, 2.6]], 0xc98f4e));
  out.push(...wallX(H.x0, H.x1, H.z1 - W, H.z1, wh, 'plaster', [[-6.6, -3.6, 2.6], [3.6, 6.6, 2.6]], 0xc98f4e));
  out.push(...wallZ(H.z0 + W, H.z1 - W, H.x0, H.x0 + W, wh, 'plaster', [[7.4, 10, 2.6]], 0xc98f4e));
  out.push(...wallZ(H.z0 + W, H.z1 - W, H.x1 - W, H.x1, wh, 'plaster', [[1.3, 3.9, 2.6]], 0xc98f4e));
  out.push(S(-2.4, 4.6, 2.4, 6.2, 0, 1.3, 'lacquer', { shape: 'tomb' }), S(-2.4, 6.6, 2.4, 7, 0, wh, 'lacquer'));   // bệ thờ + vách sau
  for (const x of [-6, 6]) for (const z of [2.6, 7.4]) out.push(pillar(x, z, 0, wh));
  out.push(...pierced(S(H.x0, H.z0, H.x1, H.z1, UNDER, DECK, 'planks'), HATCHES.hall));
  for (const v of JUMP_LINKS[1].via) out.push(S(v.x - STEP_HALF, v.z - STEP_HALF, v.x + STEP_HALF, v.z + STEP_HALF, 0, v.y, 'wood', { shape: 'crate' }));
  // Lầu trên: cột đỡ mái, lan can chừa lối cầu thang (tây) và cầu nối (đông), hai khoảng trống nhìn xuống sân
  for (const x of [-10.7, -5.4, 0, 5.4, 10.7]) for (const z of [H.z0 + 0.3, H.z1 - 0.3]) out.push(pillar(x, z, DECK, 6.4));
  for (const x of [-10.7, 10.7]) out.push(pillar(x, 5.6, DECK, 6.4));
  out.push(S(-2, 3.9, 2, 5.7, DECK, DECK + 2.1, 'lacquer'));   // khám thờ giữa lầu
  const y = DECK;
  out.push(railX(-10.4, -7.3, H.z0 + 0.12, y), railX(-4, 4, H.z0 + 0.12, y), railX(7.3, 10.4, H.z0 + 0.12, y));   // hở 1,7 m cạnh cột: chỗ đáp của tuyến Hiên Tây, Hiên Đông
  out.push(railX(-10.4, -1.4, H.z1 - 0.12, y), railX(1.4, 10.4, H.z1 - 0.12, y));
  out.push(railZ(1.7, 10.4, H.x0 + 0.12, y), railZ(4.4, 10.4, H.x1 - 0.12, y), railZ(-0.6, 0.8, H.x1 - 0.12, y));
  // Cầu thang ngoài phía tây điện
  out.push(...flight(-13.8, -7.8, -11, -1, 0, DECK, 'z', 1, 10, ['lo', 'hi']), S(-13.8, -1, -11, 1.7, 0, DECK, 'stone'));
  out.push(railZ(-1, 1.7, -13.7, y), railX(-13.6, -11, 1.6, y));

  // ── Cầu nối: từ lầu điện sang gác chuông (mái che lối đi bên dưới)
  out.push(S(H.x1, 1, 30.2, 4.2, UNDER, DECK, 'planks'), S(27, T.z1, 30.2, 1, UNDER, DECK, 'planks'));
  for (const x of [14.6, 18.6, 22.6]) for (const z of [1.25, 3.95]) out.push(pillar(x, z, 0, UNDER));
  for (const [x, z] of [[27.25, 3.95], [29.95, 3.95], [27.25, -1.6], [29.95, -1.6]]) out.push(pillar(x, z, 0, UNDER));
  out.push(railX(H.x1, 17.6, 1.1, y), railX(20.2, 27, 1.1, y), railX(H.x1, 30.2, 4.1, y), railZ(1.2, 4.0, 30.1, y), railZ(T.z1, 1.2, 30.1, y), railZ(T.z1, 1, 27.1, y));

  // ── Gác Vọng Nguyệt
  out.push(S(T.x0, T.z0, T.x1, T.z1, UNDER, DECK, 'planks'));
  for (const x of [T.x0 + 0.3, 31, T.x1 - 0.3]) for (const z of [T.z0 + 0.3, T.z1 - 0.3]) out.push(pillar(x, z, 0, UNDER), pillar(x, z, DECK, 6.7));
  out.push(S(29.4, -10.6, 32.6, -8.6, 0, UNDER, 'brick'));   // trụ gạch giữa tầng trệt
  out.push(S(30.3, -10.2, 31.7, -8.8, DECK + 0.75, DECK + 2.5, 'bronze', { shape: 'bell' }));
  out.push(railX(T.x0 + 0.1, 33.8, T.z0 + 0.12, y), railZ(T.z0, T.z1, T.x1 - 0.12, y), railZ(T.z0, -10.6, T.x0 + 0.12, y), railZ(-8.4, T.z1, T.x0 + 0.12, y), railX(30.3, T.x1, T.z1 - 0.12, y));
  out.push(...flight(27, -16.4, 33.8, -14, 0, DECK, 'x', 1, 10, ['lo', 'hi']), S(33.8, -16.4, 36.2, -14, 0, DECK, 'stone'));
  out.push(railX(33.8, 36.2, -16.3, y), railZ(-16.2, -14, 36.1, y));

  // ── Tường thành tây
  out.push(S(R.x0, R.z0, R.x1, R.z1, 0, R.h, 'moss', { top: 'brick' }));
  out.push(...flight(-40, -23.6, -37, R.z0, 0, R.h, 'z', 1, 8, ['hi']), ...flight(-40, R.z1, -37, 13.4, 0, R.h, 'z', -1, 8, ['hi']));
  for (const [a, b] of [[-17, -14.2], [-12.6, -9.4], [-5, -1.6], [0.2, 3.2], [5, 7]]) out.push(parapet(R.x1 - 0.5, a, R.x1, b, R.h));
  out.push(S(-39.2, -4.6, -37.4, -2.8, R.h, R.h + 1.1, 'moss'), ...HOPS);

  // ── Sân tây: bi đình, hành lang, cây sứ
  for (const x of [-26, -21]) for (const z of [-14, -9]) out.push(pillar(x, z, 0, 3.4));
  out.push(S(-24.3, -12.1, -22.7, -10.9, 0, 2.4, 'stone', { shape: 'stele' }));
  for (const x of [-30, -26, -22, -18]) for (const z of [6.8, 10.6]) out.push(pillar(x, z, 0, 3.3));
  out.push(S(-25, 8.2, -23, 9.2, 0, 1, 'lacquer'));

  // ── Sân đông: bi đình, chậu cảnh
  for (const x of [18, 23]) for (const z of [-21, -16]) out.push(pillar(x, z, 0, 3.4));
  out.push(S(19.7, -19.1, 21.3, -17.9, 0, 2.4, 'stone', { shape: 'stele' }));

  // ── Đài Tinh Tú
  out.push(S(A.x0, A.z0, A.x1, A.z1, 0, A.h1, 'stone', { top: 'paving' }), S(A.ix0, A.iz0, A.ix1, A.iz1, A.h1, A.h2, 'stone', { top: 'paving' }));
  out.push(...flight(-2, 14.6, 2, A.z0, 0, A.h1, 'z', 1, 4, ['lo', 'hi']), ...flight(A.x1, 20.2, 9.6, 23, 0, A.h1, 'x', -1, 4, ['lo', 'hi']));
  out.push(...flight(-1.7, 17.6, 1.7, A.iz0, A.h1, A.h2, 'z', 1, 5, ['lo', 'hi']));
  out.push(...flight(A.ix1, 22, 6.6, 24.8, A.h1, A.h2, 'x', -1, 5, ['lo', 'hi']));   // đường vòng qua bục đá
  out.push(S(-1.3, 21.4, 1.3, 22.6, A.h2, A.h2 + 1.05, 'bronze', { shape: 'tomb' }));
  out.push(parapet(A.x0, A.z0, -3, A.z0 + 0.4, A.h1, 0.9), parapet(3, A.z0, A.x1, A.z0 + 0.4, A.h1, 0.9));
  out.push(parapet(A.ix0, A.iz0, -2.2, A.iz0 + 0.35, A.h2, 0.8), parapet(2.2, A.iz0, A.ix1, A.iz0 + 0.35, A.h2, 0.8));

  // ── Gò mộ + hầm: tường đất ốp đá, hai cửa (tây, đông), vách chắn tạo lối gấp khúc
  const w = M.wall;
  out.push(S(M.x0, M.z0, M.x1, M.z0 + w, 0, M.ceil, 'moss'), S(M.x0, M.z1 - w, M.x1, M.z1, 0, M.ceil, 'moss'));
  out.push(...wallZ(M.z0 + w, M.z1 - w, M.x0, M.x0 + w, M.ceil, 'moss', [[12.6, 15.4, 2.5]]), ...wallZ(M.z0 + w, M.z1 - w, M.x1 - w, M.x1, M.ceil, 'moss', [[19.4, 22.2, 2.5]]));
  out.push(...pierced(S(M.x0, M.z0, M.x1, M.z1, M.ceil, M.top, 'moss', { top: 'brick' }), HATCHES.crypt));
  out.push(S(24, M.z0 + w, 24.8, 19, 0, M.ceil, 'brick'), S(29.4, 16, 30.2, M.z1 - w, 0, M.ceil, 'brick'));
  out.push(S(26, 16.4, 28.2, 18.6, 0, 1.1, 'stone', { shape: 'tomb' }));
  // Hai cầu thang lên gò
  out.push(...flight(20.6, 7.6, 27.4, M.z0, 0, M.top, 'x', 1, 9, ['lo']), S(27.4, 7.6, 30, M.z0, 0, M.top, 'stone'));
  out.push(...flight(24.4, M.z1, 31.2, 27.4, 0, M.top, 'x', -1, 9, ['hi']), S(21.8, M.z1, 24.4, 27.4, 0, M.top, 'stone'));
  // Bửu thành nhỏ trên nóc + lan can đá có lỗ
  out.push(S(25.4, 15.6, 28.6, 18.8, M.top, M.top + 1.9, 'brick', { shape: 'tomb' }));
  for (const [a, b] of [[19, 23], [24.6, 27]]) out.push(parapet(a, M.z0, b, M.z0 + 0.4, M.top));
  out.push(parapet(30.4, M.z0, 35, M.z0 + 0.4, M.top), parapet(19, M.z1 - 0.4, 21.4, M.z1, M.top), parapet(25, M.z1 - 0.4, 30, M.z1, M.top));
  out.push(parapet(M.x0, 12, M.x0 + 0.4, 15.6, M.top), parapet(M.x0, 18, M.x0 + 0.4, 22.4, M.top), parapet(M.x1 - 0.4, 11.6, M.x1, 16, M.top), parapet(M.x1 - 0.4, 19, M.x1, 23, M.top));

  // ── Cầu đá qua hồ sen, tường sau, vật nấp rải rác
  out.push(S(POND_BRIDGE.x0, POND.z0, POND_BRIDGE.x1, POND.z1, POND.floor, 0.06, 'stone', { top: 'paving' }));
  for (const [x0, z0, x1, z1, h] of [
    [-14.6, 18, -13.6, 21, 1.2], [-12.4, 28.6, -9.4, 29.4, 1.25], [9.6, 28.8, 12.6, 29.6, 1.25], [-31, -20.4, -28, -19.6, 1.2],
    [-30.6, -3, -29.8, 0.4, 1.25], [-20.4, -4, -17.4, -3.2, 1.2], [19, -8.2, 22, -7.4, 1.2], [21.4, -3, 22.2, -0.4, 1.2], [36.6, 4.8, 38.8, 5.6, 1.2], [36, -20.4, 38.4, -19.6, 1.2],
    [-38.4, 17.6, -36, 18.4, 1.2], [-22, 29.4, -19, 30.2, 1.2], [-16.4, -31.4, -13.4, -30.6, 1.2], [13.4, -31.4, 16.4, -30.6, 1.2],
  ]) out.push(S(x0, z0, x1, z1, 0, h, 'moss'));
  // ── Chỗ thủ (người dùng 2026-12-25): nhà một cửa, cũi sắt, vách chắn thu hẹp lối lên chỗ cao
  out.push(...HUTS.flatMap(hut));
  for (const x of [CAGE.x0, CAGE.x1 - 0.2]) for (const z of [CAGE.z0, CAGE.z1 - 0.2]) out.push(S(x, z, x + 0.2, z + 0.2, 0, CAGE.h, 'stone'));
  out.push(S(CAGE.x0, CAGE.door[0] - 0.2, CAGE.x0 + 0.2, CAGE.door[0], 0, CAGE.h, 'stone'), S(CAGE.x0, CAGE.door[1], CAGE.x0 + 0.2, CAGE.door[1] + 0.2, 0, CAGE.h, 'stone'));
  out.push(S(CAGE.x1 - 0.2, CAGE.door[0] - 0.2, CAGE.x1, CAGE.door[0], 0, CAGE.h, 'stone'), S(CAGE.x1 - 0.2, CAGE.door[1], CAGE.x1, CAGE.door[1] + 0.2, 0, CAGE.h, 'stone'));
  const bar = (x0: number, z0: number, x1: number, z1: number, y0: number) => out.push(S(x0, z0, x1, z1, y0, y0 + 1.15, 'moss'));
  bar(13.2, 1.2, 13.7, 2.0, DECK); bar(24.4, 3.1, 24.9, 4.0, DECK);          // cầu nối: hai vách so le
  bar(-10.9, 1.1, -9.4, 1.6, DECK);                                          // đầu thang lầu điện
  bar(27.2, -5.6, 28.0, -5.1, DECK); bar(33.0, -11.6, 33.5, -10.2, DECK);    // hai lối vào gác chuông
  bar(-38, -14.6, -35.5, -14.1, R.h); bar(-38, 1.0, -35.5, 1.5, R.h);        // hai đầu đoạn giữa tường thành
  // ── Bệ cao phải nhảy, bậc hòm, tường thấp gấp khúc (người dùng 2026-12-25)
  for (const p of PERCHES) {
    out.push(S(p.x0, p.z0, p.x1, p.z1, p.base, p.y, 'stone', { shape: 'plinth' }));
    if (p.over) continue;
    const put = new Set<string>();
    for (const c of p.climbs) for (const v of c.via) if (!onPerch(v) && !put.has(`${v.x},${v.z}`)) {   // hai lối chung một thùng thì chỉ dựng một
      put.add(`${v.x},${v.z}`);
      const wet = v.x > POND.x0 && v.x < POND.x1 && v.z > POND.z0 && v.z < POND.z1;   // giữa hồ là bệ đá, trên bờ là hòm gỗ
      out.push(S(v.x - STEP_HALF, v.z - STEP_HALF, v.x + STEP_HALF, v.z + STEP_HALF, Math.min(c.floor ?? p.base, v.y), v.y, wet ? 'stone' : 'wood', { shape: wet ? 'plinth' : 'crate' }));
    }
  }
  for (const [x, z, h, w, d] of Object.values(LEAP_PADS)) out.push(S(x - w / 2, z - d / 2, x + w / 2, z + d / 2, x < POND.x1 && x > POND.x0 && z > POND.z0 && z < POND.z1 ? POND.floor : 0, h, 'moss', { shape: 'leap' }));
  for (const [x0, z0, x1, z1] of FOLDS) out.push(S(x0, z0, x1, z1, 0, 1.9, 'moss'));
  // Cây sứ trong bồn đá; đèn đá
  for (const [x, z] of [[-31, -13], [-19, 1.4], [-13, 24.5], [15.2, 27], [18.6, -3.4], [33, -19.6], [-34.6, 30], [15.4, 30.4], [-12.4, -29.6], [28, -29.8]])
    out.push(S(x - 0.9, z - 0.9, x + 0.9, z + 0.9, 0, 0.65, 'stone', { shape: 'tree' }), S(x - 0.17, z - 0.17, x + 0.17, z + 0.17, 0.65, 2.6, 'wood', { round: true }));
  for (const [x, z] of [[-4.4, -22], [4.4, -22], [-4.6, -3], [4.6, -3], [-2.9, 13.2], [2.9, 13.2], [-16, 13], [16.2, 7.4], [37.6, 14], [-33.6, -20]])
    out.push(S(x - 0.24, z - 0.24, x + 0.24, z + 0.24, 0, 1.9, 'stone', { shape: 'lantern' }));
  return out;
}
export const SOLIDS: readonly Solid[] = build();

const KIND: Partial<Record<Skin, BoxKind>> = { lacquer: 'wood', wood: 'wood', planks: 'wood' };
/** Bia đá: độ cao lưng rùa và nửa bề rộng, bề dày tấm bia (m), khớp hình ở build.ts. */
const STELE = { turtle: 0.52, halfX: 0.6, halfZ: 0.15 };
/** Hộp va chạm của một khối (cầu thang → từng bậc). */
export function solidBoxes(s: Solid): AABB[] {
  // Sàn gỗ dày, bệ thờ: đặc như tường; chỉ lan can, cột mảnh là gỗ xuyên được
  const kind: BoxKind = s.shape === 'rail' ? 'wood' : s.skin === 'planks' || s.shape ? 'wall' : KIND[s.skin] ?? 'wall';
  const base = { minX: s.x0, maxX: s.x1, minZ: s.z0, maxZ: s.z1, minY: s.y0, maxY: s.y1, kind };
  if (s.shape === 'stele') {   // bệ + rùa rộng đủ ô, tấm bia mỏng ở giữa: hộp ôm theo hình, không chắn khoảng trống hai bên
    const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, { turtle, halfX, halfZ } = STELE;
    return [{ ...base, maxY: s.y0 + turtle }, { ...base, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ, minY: s.y0 + turtle }];
  }
  if (!s.stairs) return [base];
  const { axis, up, n } = s.stairs, lo = axis === 'x' ? s.x0 : s.z0, hi = axis === 'x' ? s.x1 : s.z1, run = (hi - lo) / n;
  return Array.from({ length: n }, (_, i) => {
    const a = up > 0 ? lo + run * i : hi - run * (i + 1), top = s.y0 + ((s.y1 - s.y0) * (i + 1)) / n + (s.lift ?? 0);
    return axis === 'x' ? { ...base, minX: a, maxX: a + run, maxY: top } : { ...base, minZ: a, maxZ: a + run, maxY: top };
  });
}
/** Hai mặt dốc của mái (đi / đứng được như hình, đạn không xuyên). */
export function roofBoxes(r: Roof): [AABB, AABB] {
  const alongX = r.ridge === 'x', mid = alongX ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2, half = alongX ? (r.z1 - r.z0) / 2 : (r.x1 - r.x0) / 2;
  const base = { minY: r.y, maxY: r.y + half * r.pitch, kind: 'wall' as const };
  return alongX
    ? [{ ...base, minX: r.x0, maxX: r.x1, minZ: r.z0, maxZ: mid, ramp: { axis: 'z', up: 1 } }, { ...base, minX: r.x0, maxX: r.x1, minZ: mid, maxZ: r.z1, ramp: { axis: 'z', up: -1 } }]
    : [{ ...base, minZ: r.z0, maxZ: r.z1, minX: r.x0, maxX: mid, ramp: { axis: 'x', up: 1 } }, { ...base, minZ: r.z0, maxZ: r.z1, minX: mid, maxX: r.x1, ramp: { axis: 'x', up: -1 } }];
}
export function rimBoxes(): AABB[] {
  const { halfX: X, halfZ: Z, rim: { t, h } } = CL;
  const w = (minX: number, minZ: number, maxX: number, maxZ: number): AABB => ({ minX, minY: 0, minZ, maxX, maxY: h, maxZ, kind: 'wall' });
  return [w(-X - t, -Z - t, X + t, -Z), w(-X - t, Z, X + t, Z + t), w(-X - t, -Z, -X, Z), w(X, -Z, X + t, Z)];
}

export interface At { x: number; y: number; z: number }
const at = (x: number, z: number, y = 0): At => ({ x, y, z });

/** Metadata từng khu (mục 12): bot chọn chỗ giữ, thoát, tiếp tế theo đây. */
export interface Area {
  id: string; name: string;
  x0: number; z0: number; x1: number; z1: number;
  /** Độ cao mặt chính và số người giữ hợp lý. */
  y: number; capacity: number;
  /** Khu kề (đi bộ được). */
  links: string[];
  /** Chỗ đứng giữ / quan sát, đường thoát. */
  posts: At[]; escape: At[];
  /** Chỗ thủ kín một cửa: bot đã vào thì tử thủ, quay súng ra `door` thay vì bỏ chạy. */
  door?: At;
  supply: At[];
  /** Khu là một bệ cao ({@link PERCHES}): chỉ tới được bằng nhảy. */
  perch?: string;
}
export const AREAS: Area[] = [
  { id: 'gate', name: 'Cổng Ba Vòm', x0: -12, z0: -33, x1: 12, z1: -22, y: 0, capacity: 2, links: ['court', 'north_w', 'north_e'],
    posts: [at(-3.4, -21), at(8.6, -22.4)], escape: [at(0, -29.5), at(-7, -20)], supply: [at(0, -30), at(6.2, -21.4)] },
  { id: 'north_w', name: 'Sân trước tây', x0: -40, z0: -33, x1: -12, z1: -26, y: 0, capacity: 1, links: ['gate', 'west_yard'],
    posts: [at(-20, -30)], escape: [at(-22.8, -23.6)], supply: [at(-29, -29.6)] },
  { id: 'north_e', name: 'Sân trước đông', x0: 12, z0: -33, x1: 40, z1: -26, y: 0, capacity: 1, links: ['gate', 'east_yard'],
    posts: [at(20, -30)], escape: [at(22.8, -24.4)], supply: [at(33, -29.6)] },
  { id: 'court', name: 'Sân chầu', x0: -15, z0: -22, x1: 15, z1: -2, y: 0, capacity: 3, links: ['gate', 'west_yard', 'east_yard', 'hall', 'gallery'],
    posts: [at(-5.6, -10), at(6, -16), at(0, -5)], escape: [at(-17.4, -15), at(17.4, -12), at(0, 1.5)], supply: [at(0, -16), at(-10.4, -5)] },
  { id: 'rampart', name: 'Tường thành', x0: -40, z0: -24, x1: -35, z1: 13, y: RAMPART.h, capacity: 3, links: ['west_yard', 'pond'],
    posts: [at(-36.6, -11, 2.7), at(-36.6, -7.4, 2.7), at(-36.6, 2.2, 2.7), at(-38.6, 4, 2.7)], escape: [at(-38.5, -24.4), at(-38.5, 14.4), at(-33.2, 2)], supply: [at(-33, 10.4)] },
  { id: 'west_yard', name: 'Sân tây', x0: -34, z0: -25, x1: -15, z1: 6, y: 0, capacity: 2, links: ['court', 'rampart', 'corridor_w', 'north_w'],
    posts: [at(-19, -8), at(-28, -16.6)], escape: [at(-17.4, -15), at(-33, 5)], supply: [at(-28.4, -6.4), at(-19, -19)] },
  { id: 'corridor_w', name: 'Hành lang tây', x0: -31, z0: 6, x1: -11, z1: 12, y: 0, capacity: 1, links: ['west_yard', 'pond', 'hall', 'back_yard'],
    posts: [at(-20, 9)], escape: [at(-15, 4), at(-14, 13)], supply: [] },
  { id: 'hall', name: 'Điện U Minh', x0: -11, z0: -1, x1: 11, z1: 11, y: 0, capacity: 2, links: ['court', 'corridor_w', 'corridor_e', 'back_yard'],
    posts: [at(-8, 3), at(7.2, 9)], escape: [at(-5, 12.6), at(5.7, 12.4), at(0, -2.4), at(13, 2.6)], supply: [at(8, 5)] },
  { id: 'gallery', name: 'Lầu điện', x0: -11, z0: -1, x1: 11, z1: 11, y: DECK, capacity: 4, links: ['court', 'bridge'],
    posts: [at(-7, 1.6, DECK), at(7.4, 1.4, DECK), at(-6.6, 8.6, DECK), at(6.2, 8.8, DECK), at(0, 8.8, DECK)], escape: [at(14, 2.6, DECK), at(-12.4, -0.4, DECK), at(3.4, -2.2)], supply: [] },
  { id: 'bridge', name: 'Cầu nối', x0: 11, z0: -5, x1: 30.2, z1: 4.2, y: DECK, capacity: 1, links: ['gallery', 'belfry'],
    posts: [at(24, 2.6, DECK)], escape: [at(16.8, -1), at(28.6, -6, DECK)], supply: [] },
  { id: 'belfry', name: 'Gác Vọng Nguyệt', x0: 26, z0: -14, x1: 36, z1: -5, y: DECK, capacity: 4, links: ['bridge', 'east_yard'],
    posts: [at(27.4, -12.4, DECK), at(27.4, -6.8, DECK), at(34.2, -7, DECK), at(33.4, -12.4, DECK)], escape: [at(35, -15.2, DECK), at(28.6, -3, DECK), at(25, -7.9)], supply: [] },
  { id: 'east_yard', name: 'Sân đông', x0: 16, z0: -25, x1: 40, z1: 1, y: 0, capacity: 2, links: ['court', 'belfry', 'corridor_e', 'north_e', 'tomb_top'],
    posts: [at(17.6, -9.4), at(24.6, -18)], escape: [at(17.4, -12), at(38, -2)], supply: [at(23.6, -12), at(38, -10)] },
  { id: 'corridor_e', name: 'Hành lang đông', x0: 11, z0: 1, x1: 40, z1: 9, y: 0, capacity: 1, links: ['hall', 'east_yard', 'tomb_top', 'crypt', 'back_yard'],
    posts: [at(16.6, 2.6)], escape: [at(16, 9.4), at(24, -1.4)], supply: [at(33, 3)] },
  { id: 'pond', name: 'Hồ Bích Liên', x0: -40, z0: 12, x1: -16, z1: 28, y: 0, capacity: 1, links: ['corridor_w', 'rampart', 'back_yard', 'south'],
    posts: [at(-15.4, 16)], escape: [at(-25, 12.8), at(-25, 28.4)], supply: [at(-35, 24)] },
  { id: 'back_yard', name: 'Sân sau', x0: -15, z0: 12, x1: 18, z1: 28, y: 0, capacity: 2, links: ['hall', 'altar', 'pond', 'crypt', 'south'],
    posts: [at(-11, 19.6), at(11, 15.6)], escape: [at(-15.6, 23), at(16.4, 18)], supply: [at(11, 27.4)] },
  { id: 'altar', name: 'Đài Tinh Tú', x0: -8, z0: 16, x1: 8, z1: 27, y: ALTAR.h2, capacity: 4, links: ['back_yard'],
    posts: [at(-3.2, 20.7, 2.8), at(3.2, 20.7, 2.8), at(2.6, 24, 2.8), at(6.6, 17.6, 1.2)], escape: [at(6.4, 25.6, 1.2), at(-6.6, 18, 1.2), at(0, 28.2)], supply: [] },
  { id: 'crypt', name: 'Hầm Huyền Thạch', x0: 19, z0: 10, x1: 35, z1: 25, y: 0, capacity: 3, links: ['back_yard', 'corridor_e', 'south'],
    posts: [at(22.4, 21.6), at(27, 13), at(32, 13)], escape: [at(17.6, 14), at(36.6, 20.8)], supply: [at(27, 21.4)] },
  { id: 'tomb_top', name: 'Gò mộ', x0: 19, z0: 10, x1: 35, z1: 25, y: MOUND.top, capacity: 4, links: ['corridor_e', 'south'],
    posts: [at(21, 13, 3.4), at(33, 13.4, 3.4), at(32.6, 21, 3.4), at(21.4, 20.4, 3.4)], escape: [at(28.8, 8.8, 3.4), at(23, 26.2, 3.4), at(17.6, 17)], supply: [] },
  { id: 'cage', name: 'Cũi sắt', x0: CAGE.x0, z0: CAGE.z0, x1: CAGE.x1, z1: CAGE.z1, y: 0, capacity: 5, links: ['back_yard'], door: at(11.4, 21.5),
    posts: [at(16.4, 19.5), at(16.4, 22.5), at(14.6, 19.4), at(14.6, 22.6), at(16.5, 21)], escape: [at(10.8, 21.5), at(18.2, 21.5)], supply: [] },
  { id: 'shrine', name: 'Miếu Sơn Linh', x0: -39.7, z0: -33, x1: -32.2, z1: -28.2, y: 0, capacity: 4, links: ['north_w'], door: at(-31.6, -31.5),
    posts: [at(-38.4, -29.6), at(-38.5, -32.2), at(-34.4, -29.5), at(-36.4, -29.5)], escape: [at(-30.8, -31)], supply: [] },
  { id: 'stele_house', name: 'Nhà Bia Câm', x0: 32.2, z0: 28.2, x1: 39.7, z1: 33, y: 0, capacity: 4, links: ['south'], door: at(31.6, 31.5),
    posts: [at(38.4, 29.6), at(38.5, 32.2), at(34.4, 29.5), at(36.4, 29.5)], escape: [at(30.8, 31)], supply: [] },
  ...PERCHES.map((p): Area => ({ id: p.id, name: p.name, x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1, y: p.y, capacity: p.cap, links: [p.near], perch: p.id, door: p.climbs[0].via.at(-1)!, posts: p.posts.map(([x, z]) => at(x, z, p.y)), escape: [], supply: [] })),
  { id: 'south', name: 'Lối phụ', x0: -40, z0: 28, x1: 40, z1: 33, y: 0, capacity: 1, links: ['pond', 'back_yard', 'crypt', 'tomb_top'],
    posts: [at(-16, 30.4)], escape: [at(-14, 25.8), at(17, 27)], supply: [at(-28, 30.6), at(22, 31)] },
];
export const SUPPLY_POINTS: At[] = AREAS.flatMap((a) => a.supply);
/**
 * Điểm đặt hòm đạn V4.1.1 (mục 5.1): 5 cụm, mỗi đợt mỗi cụm hai hòm ở hai lối khác nhau (`lane`), không trùng đợt trước. Phần lớn ở sân thấp, gần lối ra
 * hoặc đoạn nối nên phải rời chỗ thủ mới lấy được. Dòng thứ hai mỗi cụm: 18 điểm của bộ nâng cấp 2026-12-26, sáu điểm trên cao chung lối 'cao' để mỗi cụm
 * không ra hai hòm trên cao. tests/coLang.test.ts kiểm tra chỗ trống, đường đi, khoảng cách tới chỗ thủ và chỗ hồi sinh.
 */
const cluster = (name: string, pts: [lane: string, x: number, z: number, y?: number][]) => pts.map(([lane, x, z, y = 0]) => ({ x, y, z, cluster: name, lane }));
export const SUPPLY_CLUSTERS = [
  ...cluster('Cổng Ba Vòm', [['gate', 0, -30], ['court', 6.2, -21.4], ['court', 0, -16], ['north_w', -29, -29.6], ['north_w', -14, -27.6],
    ['court', -4, -16.15], ['court', 7.6, -19.84], ['court', -1.4, -6.2]]),
  ...cluster('Tường Thành', [['rampart', -33, 10.4], ['west_yard', -28.4, -6.4], ['west_yard', -19, -19], ['court', -10.4, -5], ['corridor_w', -22, 9],
    ['west_yard', -17.4, -7], ['west_yard', -28, -2.1], ['cao', -37.13, -9.2, RAMPART.h]]),
  ...cluster('Gác Vọng Nguyệt', [['east_yard', 23.6, -12], ['east_yard', 38, -10], ['north_e', 33, -29.6], ['corridor_e', 33, 3], ['north_e', 20, -24.6],
    ['east_yard', 24.17, -1.12], ['corridor_e', 30.27, 6.08], ['cao', 21.66, 2.53, DECK], ['cao', 32.64, -8.64, DECK]]),
  ...cluster('Hồ Bích Liên', [['pond', -35, 24], ['south', -28, 30.6], ['pond', -25, 12.8], ['back_yard', -13, 23], ['south', -14, 28.4],
    ['pond', -24.98, 22.76, 0.06], ['back_yard', -7.18, 12.77], ['pond', -20.44, 12.67]]),
  ...cluster('Sân Sau – Hầm Huyền Thạch', [['back_yard', 11, 27.4], ['crypt', 27, 21.4], ['hall', 8, 5], ['corridor_e', 16.6, 9.4], ['crypt', 36.6, 20.8],
    ['corridor_e', 14.06, 8.08], ['back_yard', 4.66, 28], ['cao', -3.54, 6.67, DECK], ['cao', 28.83, 21.23, MOUND.top], ['cao', 0.8, 24.2, ALTAR.h2]]),
];

/** 16 chỗ xuất phát của người: rải quanh sân chầu, điện, sân sau. */
export const HUMAN_SPAWNS: At[] = [
  at(-7, -20), at(7, -20), at(-11.6, -10.6), at(11.6, -16), at(-3, -6), at(4.6, -10.4), at(-8, -4), at(9, -4.6),
  at(-7.6, 1.6), at(3.6, 2), at(-12.6, 16), at(-10.6, 23), at(10.6, 16.6), at(10.8, 25.6), at(-13, 11.6), at(14, 9.6),
];
/** Ứng viên hồi sinh zombie: vành ngoài bản đồ. */
export const ZOMBIE_SPAWNS: At[] = [
  at(-35, -27.1), at(-26, -31), at(-6, -31), at(7, -31), at(25, -31.4), at(37, -30), at(38, -22), at(38, -7), at(38.2, 2), at(36.8, 9.4), at(37, 25), at(29.6, 28.8),
  at(20, 29.6), at(4, 31), at(-14.4, 32), at(-24.6, 31.4), at(-38, 30), at(-38.2, 25.4), at(-36, 15.4), at(-32.4, 3), at(-32, -10.6), at(-32.6, -22),
];


export const CALLOUTS = [
  { name: 'Cổng Ba Vòm', x: 0, z: -25.5 }, { name: 'Sân chầu', x: 0, z: -9.6 }, { name: 'Tường thành', x: -37.5, z: -6 }, { name: 'Gác Vọng Nguyệt', x: 31, z: -9.5 },
  { name: 'Điện U Minh', x: 0, z: 5 }, { name: 'Hành lang tây', x: -24, z: 8.6 }, { name: 'Cầu nối', x: 19, z: 2.6 }, { name: 'Hồ Bích Liên', x: -25, z: 20 },
  { name: 'Đài Tinh Tú', x: 0, z: 22 }, { name: 'Hầm Huyền Thạch', x: 27, z: 17.5 }, { name: 'Lối phụ', x: 0, z: 30.6 },
  { name: 'Cũi sắt', x: 14.7, z: 21 }, { name: 'Miếu Sơn Linh', x: -36, z: -30.6 }, { name: 'Nhà Bia Câm', x: 36, z: 30.6 }, { name: 'Đài cao', x: -6.5, z: 23 }, { name: 'Đảo sen', x: -31.5, z: 20.5 }, { name: 'Gờ tường đông', x: 39, z: 15 },
];
