import { describe, expect, it } from 'vitest';
import { buildMapData } from '../src/world/mapData';
import { lineOfSight } from '../src/world/collision';
import SG from '../src/world/maps/saiGon.json';

/**
 * Sài Gòn, mid: phe Thủ đứng ở khu C / hẻm tây bắc / Phố giữa không được nhìn thẳng xuống hẻm phía nam và lối ra
 * chỗ xuất phát phe Công (đường ngắm > 50 m qua cả Quảng trường giữa).
 */
const map = buildMapData('sai_gon');
const H = (SG as unknown as { navGrid: { heights: (number | null)[][] } }).navGrid.heights;
const C = 4, O = -64, EYE = 1.6;
function points(cells: [number, number][]) {
  const out: { x: number; y: number; z: number }[] = [];
  for (const [r, c] of cells) for (const [u, v] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]])
    out.push({ x: O + (c + u) * C, y: (H[r]?.[c] ?? 0) + EYE, z: O + (r + v) * C });
  return out;
}
const range = (r0: number, r1: number, c0: number, c1: number) => {
  const a: [number, number][] = [];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (map.grid[r][c] !== '#') a.push([r, c]);
  return a;
};
/** Chỗ phe Thủ đứng giữ: khu C, hẻm tây bắc, Phố giữa (hàng 8–13). */
const DEF = points([...range(8, 13, 10, 14), ...range(9, 13, 15, 17)]);
/** Đường phe Công: hẻm phía nam (hàng 22–25, cột 13–14) và mép trên chỗ xuất phát. */
const ATT = points([...range(22, 25, 13, 14), ...range(26, 27, 10, 15)]);

function midExposure() {
  let seen = 0;
  for (const a of DEF) for (const b of ATT) if (lineOfSight(map.boxes, a, b)) seen++;
  return { seen, pairs: DEF.length * ATT.length };
}

const props = map.props ?? [];

describe('Sài Gòn mid công bằng', () => {
  it('container ở miệng hẻm phía nam áp sát tường nhà phía tây, không chừa khe để lách qua', () => {
    const c = props.find((p) => p.look === 'container' && p.min[2] > 15)!;
    const wall = map.boxes.find((x) => x.kind === 'wall' && x.minY < 1 && x.maxY > 3
      && x.minZ <= c.min[2] && x.maxZ >= c.max[2] && x.maxX <= c.min[0] + 0.01 && x.maxX > c.min[0] - 6)!;
    expect(wall).toBeDefined();
    expect(c.min[0] - wall.maxX).toBeLessThan(0.05);
  });

  it('phe Thủ ở C / Phố giữa gần như không nhìn thấy hẻm phía nam và lối ra chỗ xuất phát phe Công', () => {
    const r = midExposure();
    console.log('Sài Gòn mid: cặp nhìn thấy nhau', r.seen, '/', r.pairs);
    expect(r.seen / r.pairs).toBeLessThan(0.002);
  });
});
