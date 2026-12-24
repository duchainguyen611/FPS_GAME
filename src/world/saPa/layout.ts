import type { AABB, BoxKind } from '../collision';

/**
 * Số đo map Sa Pa (map riêng của chế độ Đấu đội). Một nguồn duy nhất cho cả hộp va chạm (data.ts) lẫn hình (build.ts):
 * mọi hình ở tầm chơi được dựng từ đúng các khối dưới đây nên không có tường vô hình hay chỗ xuyên qua được.
 *
 * Bản đồ hư cấu: chợ phiên và trạm kiểm lâm trên núi Sa Pa. Trục X: đường A (nhà gỗ) ở phía −X, đường B (nhà đá) ở +X,
 * sân chợ lát đá ở giữa. Trục Z: phe Tấn công xuất phát ở +Z, phe Phòng thủ ở −Z. Khối nhà đối xứng qua z = 0
 * (thời gian tới mỗi khu của hai phe bằng nhau), khác nhau ở hình dáng, chất liệu và đồ vật.
 */
export const SP = {
  cell: 1.5, grid: 60, origin: -45,
  /** Nửa bề ngang (X) và nửa bề dọc (Z) phần chơi được. */
  halfX: 32, halfZ: 39,
  /** Tường bao đá: dày, cao. */
  rim: { t: 0.8, h: 3.2 },
  /** Độ cao trần / đuôi mái nhà đi vào được. */
  roomH: 3.3,
  /** Mái: đua ra khỏi tường, độ dốc (cao / nửa bề ngang). */
  eave: 0.55, pitch: 0.55,
} as const;

/** Kiểu tường của một nhà. */
export type Skin = 'timber' | 'stone' | 'clay';
export interface House {
  x0: number; z0: number; x1: number; z1: number;
  /** Chiều cao tường (tới đuôi mái). */
  h: number;
  skin: Skin;
  /** Sóng mái chạy theo trục nào. */
  ridge: 'x' | 'z';
  /** Biển hiệu: chữ, mặt nhà treo biển, vị trí dọc mặt đó. */
  signs?: { text: string; face: 'n' | 's' | 'e' | 'w'; at: number; w: number }[];
}

/** Nhà đặc (không vào được). `n` = mặt quay về −Z, `s` = +Z, `e` = +X, `w` = −X. */
export const HOUSES: House[] = [
  // Dãy nhà trước khu xuất phát Tấn công (+Z)
  { x0: -16, z0: 22, x1: -3.5, z1: 27, h: 3.9, skin: 'timber', ridge: 'x', signs: [
    { text: 'HOMESTAY BẢN MÂY', face: 's', at: -9.7, w: 4.2 }, { text: 'THUỐC TẮM LÁ RỪNG', face: 'n', at: -11.8, w: 3.8 }] },
  { x0: 3.5, z0: 22, x1: 16, z1: 27, h: 4.1, skin: 'clay', ridge: 'x', signs: [
    { text: 'TẠP HÓA CÔ MẨY', face: 's', at: 9.7, w: 4.2 }, { text: 'CÁ SUỐI NƯỚNG', face: 'n', at: 12.6, w: 3.4 }] },
  // Dãy nhà trước khu xuất phát Phòng thủ (−Z)
  { x0: -16, z0: -27, x1: -3.5, z1: -22, h: 4.1, skin: 'clay', ridge: 'x', signs: [
    { text: 'NHÀ VĂN HÓA BẢN', face: 'n', at: -9.7, w: 4.2 }, { text: 'CƠM LAM – THỊT GÁC BẾP', face: 's', at: -11.9, w: 4.4 }] },
  { x0: 3.5, z0: -27, x1: 16, z1: -22, h: 3.9, skin: 'stone', ridge: 'x', signs: [
    { text: 'TRẠM KIỂM LÂM', face: 'n', at: 9.7, w: 4.2 }, { text: 'TRÀ SHAN TUYẾT', face: 's', at: 12.6, w: 3.6 }] },
  // Nhà chia đường A với sân giữa
  { x0: -18, z0: 10, x1: -7, z1: 18, h: 4.3, skin: 'timber', ridge: 'z', signs: [
    { text: 'THỔ CẨM', face: 'e', at: 12.4, w: 2.8 }, { text: 'XƯỞNG MỘC', face: 'w', at: 15.8, w: 2.8 }] },
  { x0: -18, z0: -18, x1: -7, z1: -10, h: 4.3, skin: 'timber', ridge: 'z', signs: [
    { text: 'THẮNG CỐ – PHỞ CHUA', face: 'e', at: -14, w: 4.2 }, { text: 'KHO CỦI', face: 'w', at: -15.8, w: 2.4 }] },
  // Nhà chia đường B với sân giữa
  { x0: 7, z0: 10, x1: 18, z1: 18, h: 4.3, skin: 'stone', ridge: 'z', signs: [
    { text: 'RƯỢU TÁO MÈO', face: 'w', at: 14, w: 3.6 }, { text: 'LÒ RÈN', face: 'e', at: 15.8, w: 2.4 }] },
  { x0: 7, z0: -18, x1: 18, z1: -10, h: 4.3, skin: 'clay', ridge: 'z', signs: [
    { text: 'NHÀ NGHỈ SƯƠNG MÙ', face: 'w', at: -14, w: 4 }, { text: 'KHO THÓC', face: 'e', at: -15.8, w: 2.6 }] },
  // Nhà nhỏ chẹn giữa hai lối ngang
  { x0: -12, z0: -4, x1: -7, z1: 4, h: 3.6, skin: 'timber', ridge: 'z', signs: [
    { text: 'CÀ PHÊ SÀN MÂY', face: 'e', at: 0, w: 3.6 }] },
  { x0: 7, z0: -4, x1: 12, z1: 4, h: 3.6, skin: 'stone', ridge: 'z', signs: [
    { text: 'BÁNH ĐÁ ĐỎ', face: 'w', at: 0, w: 3.2 }] },
  // Kho hai bên lối vào đường A / B
  { x0: -32, z0: 11, x1: -27, z1: 18, h: 3.8, skin: 'timber', ridge: 'z' },
  { x0: -32, z0: -18, x1: -27, z1: -11, h: 3.8, skin: 'clay', ridge: 'z' },
  { x0: 27, z0: 11, x1: 32, z1: 18, h: 3.8, skin: 'stone', ridge: 'z' },
  { x0: 27, z0: -18, x1: 32, z1: -11, h: 3.8, skin: 'stone', ridge: 'z' },
  // Nhà góc khu xuất phát
  { x0: -32, z0: 22, x1: -25, z1: 39, h: 4.4, skin: 'clay', ridge: 'z' },
  { x0: 25, z0: 22, x1: 32, z1: 39, h: 4.4, skin: 'timber', ridge: 'z' },
  { x0: -32, z0: -39, x1: -25, z1: -22, h: 4.4, skin: 'stone', ridge: 'z' },
  { x0: 25, z0: -39, x1: 32, z1: -22, h: 4.4, skin: 'clay', ridge: 'z' },
  // Hai quán nhỏ giữa sân chợ
  { x0: -2.7, z0: 5.6, x1: 2.7, z1: 8.8, h: 2.9, skin: 'timber', ridge: 'x', signs: [
    { text: 'QUÁN CHỢ PHIÊN', face: 'n', at: 0, w: 3.6 }, { text: 'NGÔ NƯỚNG – TRỨNG NƯỚNG', face: 's', at: 0, w: 4.4 }] },
  { x0: -2.7, z0: -8.8, x1: 2.7, z1: -5.6, h: 2.9, skin: 'stone', ridge: 'x', signs: [
    { text: 'ĐÓN KHÁCH – GỬI XE', face: 's', at: 0, w: 3.8 }, { text: 'NƯỚC CHÈ XANH', face: 'n', at: 0, w: 3.4 }] },
];

/** Hai nhà vào được: tường dày 0,6 m, cửa rộng, cửa sổ, bếp lò ở giữa. */
export interface Hall { x0: number; z0: number; x1: number; z1: number; h: number; skin: Skin; street: 1 | -1 }
/** Đủ dày để lưới đi lại (ô 1 m) không nhầm người đứng sát vách với chỗ bên kia tường. */
export const WALL_T = 0.6;
/** Mép tường chọn theo vạch 1 m của lưới đi lại: ô sát vách ở cả hai phía đều là ô đi được, bot không bị kéo xuyên vách. */
export const HALLS: Record<'A' | 'B', Hall> = {
  A: { x0: -27.98, z0: -5.98, x1: -17.38, z1: 5.98, h: SP.roomH, skin: 'timber', street: 1 },
  B: { x0: 17.38, z0: -5.98, x1: 27.98, z1: 5.98, h: SP.roomH, skin: 'stone', street: -1 },
};
/** Bếp lò ở giữa nhà (đặc tới trần, có ống khói): chặn đường ngắm xuyên qua hai cửa. */
export const HEARTH = { halfX: 2.5, halfZ: 0.9 };
/** Cửa đi hai đầu nhà (theo X quanh tâm nhà), cửa hông ra phố (theo Z), cửa sổ. */
export const DOOR = { half: 1.5, h: 2.5 };
export const SIDE_DOOR = { half: 1.45, h: 2.4 };
export const WINDOW = { sill: 1.05, top: 2.2 };

export type Rect2 = { a0: number; a1: number; y0: number; y1: number };
/** Các lỗ trống trên một bức tường: theo toạ độ dọc tường. */
export function hallOpenings(h: Hall, face: 'n' | 's' | 'street' | 'alley'): Rect2[] {
  const cx = (h.x0 + h.x1) / 2;
  if (face === 'n' || face === 's') return [{ a0: cx - DOOR.half, a1: cx + DOOR.half, y0: 0, y1: DOOR.h }];
  if (face === 'street') return [
    { a0: -SIDE_DOOR.half, a1: SIDE_DOOR.half, y0: 0, y1: SIDE_DOOR.h },
    { a0: -4.4, a1: -2.8, y0: WINDOW.sill, y1: WINDOW.top }, { a0: 2.8, a1: 4.4, y0: WINDOW.sill, y1: WINDOW.top }];
  return [{ a0: -1.2, a1: 1.2, y0: WINDOW.sill, y1: WINDOW.top }];
}

/** Tường có lỗ → các mảnh hộp đặc. Tách theo cột tại mép lỗ rồi lấp phần dưới / trên lỗ. */
export function wallPieces(a0: number, a1: number, h: number, holes: Rect2[]): Rect2[] {
  const out: Rect2[] = [];
  const hs = [...holes].sort((p, q) => p.a0 - q.a0);
  let at = a0;
  for (const o of hs) {
    if (o.a0 > at) out.push({ a0: at, a1: o.a0, y0: 0, y1: h });
    if (o.y0 > 0) out.push({ a0: o.a0, a1: o.a1, y0: 0, y1: o.y0 });
    if (o.y1 < h) out.push({ a0: o.a0, a1: o.a1, y0: o.y1, y1: h });
    at = o.a1;
  }
  if (at < a1) out.push({ a0: at, a1, y0: 0, y1: h });
  return out;
}

export interface WallPiece { box: AABB; skin: Skin }
/** Mọi mảnh tường của nhà vào được (hộp va chạm = hình). */
export function hallWalls(h: Hall): WallPiece[] {
  const out: WallPiece[] = [], T = WALL_T;
  const kind: BoxKind = h.skin === 'timber' ? 'wood' : 'wall';
  const add = (minX: number, minZ: number, maxX: number, maxZ: number, p: Rect2) =>
    out.push({ box: { minX, minY: p.y0, minZ, maxX, maxY: p.y1, maxZ, kind }, skin: h.skin });
  for (const p of wallPieces(h.x0, h.x1, h.h, hallOpenings(h, 'n'))) add(p.a0, h.z0, p.a1, h.z0 + T, p);
  for (const p of wallPieces(h.x0, h.x1, h.h, hallOpenings(h, 's'))) add(p.a0, h.z1 - T, p.a1, h.z1, p);
  const street = h.street > 0 ? h.x1 - T : h.x0, alley = h.street > 0 ? h.x0 : h.x1 - T;
  for (const p of wallPieces(h.z0 + T, h.z1 - T, h.h, hallOpenings(h, 'street'))) add(street, p.a0, street + T, p.a1, p);
  for (const p of wallPieces(h.z0 + T, h.z1 - T, h.h, hallOpenings(h, 'alley'))) add(alley, p.a0, alley + T, p.a1, p);
  return out;
}

export function hearthBox(h: Hall): AABB {
  const cx = (h.x0 + h.x1) / 2;
  return { minX: cx - HEARTH.halfX, minY: 0, minZ: -HEARTH.halfZ, maxX: cx + HEARTH.halfX, maxY: h.h, maxZ: HEARTH.halfZ, kind: 'wall' };
}

/** Mái hai dốc: hai khối dốc chạm nhau ở nóc, đáy phẳng ở đuôi mái — va chạm trùng khít hình. */
export function roofBoxes(b: { x0: number; z0: number; x1: number; z1: number; h: number; ridge: 'x' | 'z' }): [AABB, AABB] {
  const e = SP.eave;
  // Mái không đua ra ngoài tường bao
  const X = SP.halfX + SP.rim.t, Z = SP.halfZ + SP.rim.t;
  const x0 = Math.max(-X, b.x0 - e), x1 = Math.min(X, b.x1 + e), z0 = Math.max(-Z, b.z0 - e), z1 = Math.min(Z, b.z1 + e);
  const alongX = b.ridge === 'x';
  const mid = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, half = alongX ? (z1 - z0) / 2 : (x1 - x0) / 2;
  const top = b.h + half * SP.pitch;
  const base = { minY: b.h, maxY: top, kind: 'wall' as const };
  return alongX
    ? [{ ...base, minX: x0, maxX: x1, minZ: z0, maxZ: mid, ramp: { axis: 'z', up: 1 } }, { ...base, minX: x0, maxX: x1, minZ: mid, maxZ: z1, ramp: { axis: 'z', up: -1 } }]
    : [{ ...base, minZ: z0, maxZ: z1, minX: x0, maxX: mid, ramp: { axis: 'x', up: 1 } }, { ...base, minZ: z0, maxZ: z1, minX: mid, maxX: x1, ramp: { axis: 'x', up: -1 } }];
}

/** Bình phong đá giữa sân chợ (đặc): chặn đường ngắm dọc sân. */
export const STELE = { x0: -3.6, z0: -1.1, x1: 3.6, z1: 1.1, h: 2.7 };

/** Thềm đá thấp trước nhà đá (bậc 0,35 m bước lên được, đi thẳng không cần nhảy). */
export const TERRACE = { x0: 13.4, z0: -3.4, x1: 17.38, z1: 3.4, h: 0.35 };

/** Đồ vật làm chỗ nấp. Kích thước là hộp thật, hình vẽ vừa khít trong hộp. */
export type PropType =
  | 'crates' | 'logs' | 'hay' | 'jars' | 'cart' | 'sacks' | 'drystone' | 'barrels' | 'stall' | 'trough' | 'planks' | 'peach' | 'pot' | 'bench' | 'lamp';
export interface Prop { t: PropType; x0: number; z0: number; x1: number; z1: number; y0?: number; h: number; text?: string }
const KIND: Record<PropType, BoxKind> = {
  crates: 'crate', logs: 'wood', hay: 'wood', jars: 'planter', cart: 'wood', sacks: 'planter', drystone: 'wall', barrels: 'crate', stall: 'stall',
  trough: 'wall', planks: 'wood', peach: 'planter', pot: 'planter', bench: 'wood', lamp: 'wall',
};
/** Thân cây đào trên bồn (hộp chặn riêng, hẹp đúng bằng thân). */
export const TRUNK = { half: 0.13, top: 2.1 };
export const trunkBox = (p: Prop): AABB => {
  const cx = (p.x0 + p.x1) / 2, cz = (p.z0 + p.z1) / 2, t = TRUNK.half;
  return { minX: cx - t, minY: p.h, minZ: cz - t, maxX: cx + t, maxY: TRUNK.top, maxZ: cz + t, kind: 'wood' };
};
export const propBox = (p: Prop): AABB => ({
  minX: p.x0, minY: p.y0 ?? 0, minZ: p.z0, maxX: p.x1, maxY: (p.y0 ?? 0) + p.h, maxZ: p.z1, kind: KIND[p.t],
});

/** Đồ đặt đối xứng hai phía z: `t` ở phía Tấn công (+Z), `d` ở phía Phòng thủ (−Z). */
const pair = (t: PropType, d: PropType, x0: number, z0: number, x1: number, z1: number, h: number): Prop[] => [
  { t, x0, z0, x1, z1, h }, { t: d, x0, z0: -z1, x1, z1: -z0, h },
];
export const PROPS: Prop[] = [
  // ── Khu xuất phát: tường thấp che cửa ra, đồ chất sát nhà
  ...pair('drystone', 'sacks', -22.4, 27.6, -18.6, 28.4, 1.15),
  ...pair('sacks', 'drystone', 18.6, 27.6, 22.4, 28.4, 1.15),
  ...pair('hay', 'crates', -1.6, 28.6, 1.6, 29.8, 1.2),
  // ── Hành lang ngang phía sau: chồng cao cắt đường ngắm dài
  ...pair('planks', 'crates', -10, 18, -8, 19.5, 2.2),
  ...pair('crates', 'barrels', 8, 20.5, 10, 22, 2.2),
  ...pair('planks', 'crates', -1.1, 19.2, 1.1, 20.8, 2.2),
  // ── Đường A, trước nhà gỗ
  ...pair('crates', 'logs', -25, 13.2, -22.4, 14.5, 1.25),
  ...pair('logs', 'jars', -19.1, 14.6, -18, 17.2, 1.3),
  ...pair('jars', 'hay', -26.7, 6, -24.9, 7, 1.05),
  ...pair('logs', 'hay', -30.8, 7.2, -29, 8.8, 1.35),
  // ── Đường B, trước nhà đá
  ...pair('drystone', 'sacks', 22.4, 13.2, 25, 14.5, 1.25),
  ...pair('barrels', 'crates', 18, 14.6, 19.1, 17.2, 1.3),
  ...pair('sacks', 'barrels', 24.9, 6, 26.7, 7, 1.05),
  ...pair('cart', 'drystone', 29, 7.2, 30.8, 8.8, 1.35),
  // ── Ngõ sau hai nhà
  ...pair('logs', 'logs', -29, 2, -28, 5, 1.3),
  ...pair('jars', 'crates', 28, 2, 29, 5, 1.3),
  // ── Lối ngang sang sân giữa
  // (chồng cao ở hai mép lối: cắt đường ngắm suốt bề ngang bản đồ, lối còn rộng 3,2 m)
  ...pair('barrels', 'crates', -11.6, 8.6, -9.8, 10, 2.2),
  ...pair('crates', 'planks', 9.8, 8.6, 11.6, 10, 2.2),
  ...pair('planks', 'crates', -10.6, 4, -8.6, 5.4, 2.2),
  ...pair('crates', 'planks', 8.6, 4, 10.6, 5.4, 2.2),
  // ── Phố hai bên
  { t: 'trough', x0: -15.6, z0: -1.8, x1: -14.2, z1: 1.8, h: 1.05 },
  { t: 'drystone', x0: 14.2, z0: -1.8, x1: 15, z1: 1.8, y0: TERRACE.h, h: 1.05 },
  // ── Sân chợ
  ...pair('stall', 'stall', -6.2, 12.4, -3.4, 13.6, 1.1),
  ...pair('peach', 'peach', 3.6, 12.2, 5.2, 13.8, 0.7),
  ...pair('drystone', 'bench', -5.6, 3.4, -3.6, 4.2, 1.1),
  ...pair('sacks', 'crates', 3.6, 3.4, 5.6, 4.2, 1.1),
  // ── Trong nhà: bàn, chum sát tường
  ...pair('bench', 'bench', -27.5, 3.6, -26.1, 5.5, 0.8),
  ...pair('sacks', 'barrels', 26.1, 3.6, 27.5, 5.5, 0.9),
  // ── Cột đèn đá
  ...pair('lamp', 'lamp', -4.3, 21.6, -3.9, 22, 3),
  ...pair('lamp', 'lamp', 3.9, 21.6, 4.3, 22, 3),
];

/** Tường bao: đá xếp, đứng ngay ngoài phần chơi. */
export function rimBoxes(): AABB[] {
  const { halfX: X, halfZ: Z, rim: { t, h } } = SP;
  const w = (minX: number, minZ: number, maxX: number, maxZ: number): AABB => ({ minX, minY: 0, minZ, maxX, maxY: h, maxZ, kind: 'wall' });
  return [w(-X - t, -Z - t, X + t, -Z), w(-X - t, Z, X + t, Z + t), w(-X - t, -Z, -X, Z), w(X, -Z, X + t, Z)];
}

/** Điểm hồi sinh: hai hàng, mặt quay ra lối gần nhất (lối A, lối giữa hoặc lối B). */
const ROWS = [{ z: 31.6, xs: [-21, -14, -7, 0, 7, 14, 21] }, { z: 35.8, xs: [-22, -15, -8, -2, 5, 12, 19] }];
const EXITS = [-21, 0, 21];
export function tdmSpawns(side: 1 | -1) {
  return ROWS.flatMap((r) => r.xs.map((x0) => {
    const x = x0 * side, z = r.z * side;
    const ex = EXITS.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
    // yaw 0 nhìn về −Z; hướng nhìn = (−sin yaw, −cos yaw)
    return { x, z, y: 0, yaw: Math.atan2(-(ex - x), -(24.5 * side - z)) };
  }));
}

/** Điểm tuần tra của bot, rải trên ba đường và các lối ngang. */
export const PATROL: [number, number][] = [
  // A
  [-22, 20], [-22, -20], [-23, 8.4], [-23, -8.4], [-21, 3], [-21, -3], [-26.6, 0], [-30.4, 0], [-16.6, 5], [-16.6, -5],
  // Giữa
  [0, 16.6], [0, -16.6], [0, 11], [0, -11], [5.4, 0], [-5.4, 0], [0, 4], [0, -4],
  // B
  [22, 20], [22, -20], [23, 8.4], [23, -8.4], [21, 3], [21, -3], [26.6, 0], [30.4, 0], [16.6, 5], [16.6, -5],
  // Lối ngang
  [-9.4, 6.2], [-9.4, -6.2], [9.4, 6.2], [9.4, -6.2],
];

/** Tâm từng đường: chỗ hai phe gặp nhau. */
export const LANES = {
  A: { x: -19.6, z: 0 }, B: { x: 19.6, z: 0 }, mid: { x: 5.4, z: 0 },
} as const;

/** Mặt sàn đi lại (radar), mái che. */
export const CALLOUTS = [
  { name: 'Nhà gỗ', x: -23, z: 3 }, { name: 'Nhà đá', x: 23, z: 3 }, { name: 'Sân chợ', x: 0, z: 4 },
  { name: 'Phố gỗ', x: -15, z: 6 }, { name: 'Phố đá', x: 15, z: 6 },
  { name: 'Ngõ củi', x: -30.2, z: 0 }, { name: 'Ngõ đá', x: 30.2, z: 0 },
  { name: 'Xưởng mộc', x: -22.5, z: 15 }, { name: 'Lò rèn', x: 22.5, z: 15 },
  { name: 'Kho củi', x: -22.5, z: -15 }, { name: 'Kho thóc', x: 22.5, z: -15 },
  { name: 'Đầu chợ', x: 0, z: 17 }, { name: 'Cuối chợ', x: 0, z: -17 },
  { name: 'Bản Mây', x: 0, z: 34 }, { name: 'Trạm kiểm lâm', x: 0, z: -34 },
];
