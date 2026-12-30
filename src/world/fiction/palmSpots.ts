import type { AABB } from '../collision';

/** Chỗ đứng và dáng thân của dừa trong phố Phố Biển. Tách khỏi phần vẽ để bản đồ va chạm dùng chung mà không kéo theo hình. */

/** Cây dừa trong file gốc: gốc (x, z), chiều cao, ngọn lệch so với gốc (dx, dz). Chỉ dùng để biết phải bỏ hình nào. */
export const OLD_SPOTS: readonly { x: number; z: number; h: number; dx: number; dz: number }[] = ([
  [36, -18, 8.5, 0.95, 0], [69, -40, 8.5, 0.25, -0.92], [-58, 14, 7, 0.78, 0], [-38, 10, 8, 0.56, -0.7], [-18, 10, 9, -0.23, -0.98], [10, 10, 7, -0.71, -0.33],
  [38, 10, 8, -0.8, 0.4], [-16, -10, 9, -0.21, 0.98], [16, -10, 7, 0.5, 0.61], [-60, -10, 8, 0.89, -0.02], [-22, 66, 9, 0.61, -0.8], [22, 52, 7, -0.19, -0.76],
  [-14, -48, 8, -0.82, -0.37], [14, -48, 9, -0.9, 0.46], [-10, -64, 7, -0.15, 0.77], [10, -64, 8, 0.58, 0.68],
] as const).map(([x, z, h, dx, dz]) => ({ x, z, h, dx, dz }));

export interface StreetPalm { x: number; z: number; h: number; dx: number; dz: number; /** Cỡ tán so với dừa ngoài bãi. */ size: number; /** Mặt đất trồng cây. */ soil: number }
/**
 * Cây dừa đang có. Người dùng 2026-12-30: "vẫn để chỗ cũ mà xoay hướng khác đi", "tất cả các cây nhớ không dính tí gì vào tường": gốc
 * giữ chỗ cũ, ngọn ngả về phía trống, cây nào vẫn chật thì tán nhỏ lại (scripts/tree-room.mjs --palms tìm hướng). Riêng cây ở x −18
 * có thân nằm trong mặt tường nên nhích ra 0,8 m.
 */
export const STREET_PALMS: readonly StreetPalm[] = ([
  [36, -18, 8.5, 0.8, -1.94, 0.87], [69, -40, 9.3, -2.1, 0, 1], [-58, 14, 7.8, 1.94, -0.8, 0.74], [-38, 10, 8, -1.65, 0, 1], [-17.2, 10, 9, 2.1, 0, 0.78], [10, 10, 7, -2.1, 0, 1],
  [38, 10, 8, 2.1, 0, 1], [-16, -10, 9, 0.29, -0.69, 1], [16, -10, 7, -0.63, -1.52, 1], [-60, -10, 8, 1.48, 1.48, 0.71], [-22, 66, 9, 2.1, 0, 1], [22, 52, 6.2, -0.8, 1.94, 0.89],
  [-14, -48, 8, 1.94, -0.8, 0.96], [14, -48, 9, -2.1, 0, 0.99], [-10, -64, 7, 0.4, 0.5, 1], [10, -64, 8, 0.3, 0.6, 1],
] as const).map(([x, z, h, dx, dz, size]) => ({ x, z, h, dx, dz, size, soil: x === 69 ? 6.62 : 4.35 }));
/** Mặt phố. */
export const PALM_Y = 4;

/** Tâm (x, z) và bán kính thân ở phần `t` (0 gốc … 1 ngọn): phình ở gốc, cong dần về phía ngọn. */
export function trunkAt(p: Pick<StreetPalm, 'x' | 'z' | 'dx' | 'dz'>, t: number): [number, number, number] {
  const u = t ** 2.4;
  return [p.x + p.dx * u, p.z + p.dz * u, 0.25 - 0.1 * t + 0.13 * Math.max(0, 1 - t * 9)];
}

/** Bỏ hộp thân dừa cũ (đứng thẳng, cao tới 7,25 m) và bồn cũ của cây đã nhích: `streetPalmBoxes` thay vào. */
export function dropOldPalmBoxes(boxes: AABB[]): AABB[] {
  return boxes.filter((b) => !OLD_SPOTS.some((p) => {
    const cx = (b.minX + b.maxX) / 2 - p.x, cz = (b.minZ + b.maxZ) / 2 - p.z; if (Math.abs(cx) > 0.8 || Math.abs(cz) > 0.8 || b.minY < 3.9) return false;
    if (p.x === -18) return b.maxY <= 4.51 && b.minX >= -17.8;
    return b.minY >= 4.45 && b.maxY <= 7.6 && b.maxX - b.minX <= 0.76 && b.maxZ - b.minZ <= 0.76 && Math.hypot(cx, cz) < 0.62;
  }));
}
/** Hộp ôm thân từ mặt bồn tới ngọn (đứng tầng hai bắn ngang thì thân dừa chắn đạn) và hai bồn đá dựng thêm. */
export function streetPalmBoxes(): AABB[] {
  const pots = STREET_PALMS.filter((p) => p.x === 69 || p.x === -17.2).map((p): AABB => ({ minX: p.x - 0.62, maxX: p.x + 0.62, minY: p.x === 69 ? 5.7 : 4, maxY: p.soil, minZ: p.z - 0.62, maxZ: p.z + 0.62, kind: 'wall' }));
  return [...pots, ...STREET_PALMS.flatMap((p) => {
    const y0 = p.soil, y1 = PALM_Y + p.h, n = Math.ceil((y1 - y0) / 0.6);
    return Array.from({ length: n }, (_, i): AABB => {
      const a = y0 + ((y1 - y0) * i) / n, b = y0 + ((y1 - y0) * (i + 1)) / n, [ax, az, ar] = trunkAt(p, (a - PALM_Y) / p.h), [bx, bz] = trunkAt(p, (b - PALM_Y) / p.h);
      return { minX: Math.min(ax, bx) - ar, maxX: Math.max(ax, bx) + ar, minY: a, maxY: b, minZ: Math.min(az, bz) - ar, maxZ: Math.max(az, bz) + ar, kind: 'wall' };
    });
  })];
}

/**
 * Dừa dựng khối ngoài hai bãi cát, ngay sau lan can: [hạt, x, y, z, cao, ngọn lệch, hướng lệch]. Bãi bắc (hạt 40–48) chừa giữa để từ lan can
 * nhìn thẳng ra biển. outside/coast.ts dựng hình theo bảng này.
 */
export const BEACH_PALMS: readonly (readonly [number, number, number, number, number, number, number])[] = [
  [0, -91.367, 4, 89.197, 8.23, 2.994, 0.734], [1, -86.096, 4, 83.922, 9.632, 2.5, -0.055], [2, -77.888, 4, 81.407, 8.885, 1.594, 0.647], [3, -68.245, 4, 82.791, 9.54, 2.144, 0.432],
  [4, -64.336, 4, 89.514, 8.94, 3.351, -0.059], [5, -57.972, 4, 85.425, 9.107, 1.421, -0.743], [6, -49.888, 4, 81.854, 9.079, 2.59, -0.475], [7, -43.035, 4, 83.115, 8.257, 3.357, 0.261],
  [8, -33.968, 4, 91.061, 8.28, 1.736, 0.274], [9, -27.355, 4, 83.144, 8.815, 3.499, -0.345], [10, -18.995, 4, 84.341, 10.08, 2.451, -0.463], [11, -15.86, 4, 79.924, 7.485, 1.654, 0.198],
  [12, -8.204, 4, 88.719, 9.783, 3.184, -0.558], [13, 1.818, 4, 81.779, 7.671, 3.584, -0.619], [14, 7.447, 4, 84.281, 10.01, 2.425, -0.475], [15, 16.221, 4, 80.824, 8.331, 2.618, 0.146],
  [16, 20.884, 4, 89.21, 9.47, 2.755, 0.106], [17, 26.239, 4, 80.29, 8.871, 3.712, -0.27], [18, 37.602, 4, 82.388, 10.714, 1.563, 0.717], [19, 42.618, 4, 82.42, 9.929, 3.507, 0.462],
  [20, 52.154, 4, 93.065, 7.409, 2.25, 0.441], [21, 57.055, 4, 82.729, 9.767, 3.873, -0.564], [22, 63.915, 4, 80.81, 8.781, 3.477, 0.421], [23, 73.537, 4, 80.624, 8.894, 2.302, -0.228],
  [24, 79.014, 4, 90.821, 10.414, 1.527, 0.075], [25, 84.773, 4, 83.412, 8.742, 3.788, -0.24], [26, 90.693, 4, 84.894, 8.929, 2.675, -0.109], [40, -31, 3.95, -75, 7.788, 1.914, 2.659],
  [41, -24.5, 3.95, -79, 9.721, 2.712, 3.709], [42, -18.5, 3.95, -74.5, 8.214, 1.519, 2.881], [43, -12.5, 3.95, -80.5, 8.376, 3.54, 2.998], [44, 11, 3.95, -76, 8.7, 3.349, 3.382],
  [45, 17.5, 3.95, -81, 8.983, 3.048, 2.765], [46, 22, 3.95, -74.5, 8.547, 2.369, 2.4], [47, 29, 3.95, -78.5, 7.349, 3.553, 3.357], [48, 36, 3.95, -75, 9.902, 3.357, 3.211],
];
/** Thân dừa ngoài bãi chỉ chắn đạn (người không ra tới): bắn trúng thì có vết như dừa trong phố (người dùng 2026-12-30). */
export function beachPalmBoxes(): AABB[] {
  return BEACH_PALMS.flatMap(([, x, y, z, h, lean, dir]) => {
    const n = Math.ceil(h / 0.7), at = (t: number) => [x + Math.sin(dir) * lean * t ** 1.9, y + h * t, z + Math.cos(dir) * lean * t ** 1.9, 0.2 - 0.09 * t + 0.16 * Math.max(0, 1 - t * 9)];
    return Array.from({ length: n }, (_, i): AABB => { const a = at(i / n), b = at((i + 1) / n), r = a[3]; return { minX: Math.min(a[0], b[0]) - r, maxX: Math.max(a[0], b[0]) + r, minY: a[1], maxY: b[1], minZ: Math.min(a[2], b[2]) - r, maxZ: Math.max(a[2], b[2]) + r, kind: 'wood', shotOnly: true }; });
  });
}
