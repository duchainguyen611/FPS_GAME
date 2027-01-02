import type { MinimapFloor } from './minimap';

/** Số chỉnh để nhận ra cầu bắc qua nước trên minimap và bản đồ lớn. */
export const BRIDGE = {
  /** Mặt cầu cao hơn đáy nước ít nhất chừng này (m): dưới gầm vẫn lội qua được. */
  rise: 1.5,
  /** Gầm cầu bị bịt thì không có ô nước ngay dưới: coi là cầu nếu hai bên có nước trong khoảng này (m). */
  side: 4,
  /** Hai đầu cầu phải chạm bờ cách nhau ít nhất chừng này (m); ngắn hơn là thuyền, bục, cọc đứng dưới nước. */
  span: 7,
  /** Vật đứng giữa mặt cầu (tượng, chậu) che mất mặt cầu: lấp khe hẹp tới chừng này (m). */
  gap: 3,
} as const;
export interface Bridge { minX: number; maxX: number; minZ: number; maxZ: number; /** Cầu chạy dọc trục z. */ alongZ: boolean }

/** Ô nào là mặt cầu bắc qua nước (1), ô nào là vật đứng giữa mặt cầu (2); kèm khung và hướng từng cây cầu, đơn vị ô lưới. */
export function minimapBridges({ size, cells, level, top, wet }: MinimapFloor): { deck: Uint8Array; bridges: Bridge[] } {
  const deck = new Uint8Array(cells.length), bridges: Bridge[] = [];
  if (!wet || !level || !top) return { deck, bridges };
  const inside = (x: number, z: number) => x >= 0 && z >= 0 && x < size && z < size;
  const over = (c: number) => !!wet[c] && top[c] - level[c] > BRIDGE.rise, water = (c: number) => !!wet[c] && !over(c);
  const near = (x: number, z: number, dx: number, dz: number, hit: (c: number) => boolean, reach: number) => {
    for (let k = 1; k <= reach; k++) { const a = x + dx * k, b = z + dz * k; if (!inside(a, b)) return false; if (hit(b * size + a)) return true; }
    return false;
  };
  const maybe = new Uint8Array(cells.length);
  for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) {
    const c = z * size + x;
    if (!cells[c]) continue;
    const between = (dx: number, dz: number) => near(x, z, dx, dz, water, BRIDGE.side) && near(x, z, -dx, -dz, water, BRIDGE.side);
    if (over(c) || (!wet[c] && (between(1, 0) || between(0, 1)))) maybe[c] = 1;
  }
  const seen = new Uint8Array(cells.length);
  for (let start = 0; start < cells.length; start++) {
    if (!maybe[start] || seen[start]) continue;
    const part = [start], shore = { minX: size, maxX: -1, minZ: size, maxZ: -1 }, box = { minX: size, maxX: -1, minZ: size, maxZ: -1 };
    const grow = (b: typeof box, x: number, z: number) => { b.minX = Math.min(b.minX, x); b.maxX = Math.max(b.maxX, x); b.minZ = Math.min(b.minZ, z); b.maxZ = Math.max(b.maxZ, z); };
    seen[start] = 1;
    for (let i = 0; i < part.length; i++) {
      const x = part[i] % size, z = Math.floor(part[i] / size);
      grow(box, x, z);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const d = (z + dz) * size + x + dx;
        if (!inside(x + dx, z + dz)) continue;
        if (maybe[d]) { if (!seen[d]) { seen[d] = 1; part.push(d); } } else if (cells[d] && !wet[d]) grow(shore, x + dx, z + dz);
      }
    }
    const spanX = shore.maxX - shore.minX, spanZ = shore.maxZ - shore.minZ;
    if (Math.max(spanX, spanZ) < BRIDGE.span) continue;
    for (const c of part) deck[c] = 1;
    bridges.push({ minX: box.minX, maxX: box.maxX + 1, minZ: box.minZ, maxZ: box.maxZ + 1, alongZ: spanZ >= spanX });
  }
  const isDeck = (c: number) => deck[c] === 1;
  for (const b of bridges) for (let z = b.minZ; z < b.maxZ; z++) for (let x = b.minX; x < b.maxX; x++) {
    if (deck[z * size + x]) continue;
    const between = (dx: number, dz: number) => { for (let k = 1; k <= BRIDGE.gap; k++) if (near(x, z, dx, dz, isDeck, k) && near(x, z, -dx, -dz, isDeck, BRIDGE.gap + 1 - k)) return true; return false; };
    if (between(1, 0) || between(0, 1)) deck[z * size + x] = 2;
  }
  return { deck, bridges };
}
