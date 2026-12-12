import { describe, expect, it } from 'vitest';
import { buildMapData, inRect } from '../src/world/mapData';
import { lineOfSight } from '../src/world/collision';
import SG from '../src/world/maps/saiGon.json';

/**
 * Sài Gòn bản thi đấu v5 (người dùng 2026-12-11, tools/map-gen/map_saigon5.py): bố cục theo bản vẽ —
 * Tấn công xuất phát phía bắc, Phòng thủ phía nam; A tây, C giữa, B đông; không còn đường ngắm xuyên map từ chỗ xuất phát.
 */
const map = buildMapData('sai_gon');
const grid = SG as unknown as { navGrid: { heights: (number | null)[][]; origin_xz: [number, number]; cell_size?: number } };
const H = grid.navGrid.heights;
const C = 4, O = grid.navGrid.origin_xz[0], EYE = 1.6;

/** Các điểm mắt người đứng trong một vùng (4 điểm mỗi ô đi được). */
function eyes(r: { minX: number; maxX: number; minZ: number; maxZ: number }) {
  const out: { x: number; y: number; z: number }[] = [];
  for (let row = 0; row < H.length; row++) for (let col = 0; col < H.length; col++) {
    const h = H[row][col];
    if (h === null || h === undefined) continue;
    for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]) {
      const p = { x: O + (col + u) * C, y: h + EYE, z: O + (row + v) * C };
      if (inRect(r, p.x, p.z)) out.push(p);
    }
  }
  return out;
}

const zone = (id: string) => map.zones.find((z) => z.id === id)!;

describe('Sài Gòn bản thi đấu v5', () => {
  it('ba khu đúng hướng: A tây, C giữa, B đông; Tấn công bắc, Phòng thủ nam', () => {
    const cx = (s: 'A' | 'B' | 'C') => (map.bombsites[s].minX + map.bombsites[s].maxX) / 2;
    expect(map.sites).toEqual(['A', 'B', 'C']);
    expect(cx('A')).toBeLessThan(cx('C'));
    expect(cx('C')).toBeLessThan(cx('B'));
    const tz = (zone('T').minZ + zone('T').maxZ) / 2, dz = (zone('D').minZ + zone('D').maxZ) / 2;
    expect(tz).toBeLessThan(dz);
  });

  it('không còn đường ngắm xuyên map từ chỗ xuất phát này sang chỗ xuất phát kia', () => {
    const T = eyes(zone('T')), D = eyes(zone('D'));
    expect(T.length).toBeGreaterThan(0);
    expect(D.length).toBeGreaterThan(0);
    let seen = 0;
    for (const a of T) for (const b of D) if (lineOfSight(map.boxes, a, b)) seen++;
    expect(seen).toBe(0);
  });
});
