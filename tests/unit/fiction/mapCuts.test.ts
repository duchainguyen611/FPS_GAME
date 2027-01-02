import { beforeAll, describe, expect, it } from 'vitest';
import type { AABB } from '../../../src/world/collision';
import { buildMapData, type MapData } from '../../../src/world/mapData';
import { cutBoxes, cutZones, MAP_CUTS } from '../../../src/world/maps/mapCuts';
import { MAP_MOVES } from '../../../src/world/maps/mapMoves';
import { seaCoverBoxes } from '../../../src/world/maps/seaCover';

/** Đồ thừa Phố Biển (người dùng duyệt 2027-01-02): bỏ hẳn, chậu cây dời sát tường. Mặt đường ở y = 4. */
const FLOOR = 4, CUTS = MAP_CUTS.da_nang, added = seaCoverBoxes();
const over = (b: AABB, x0: number, z0: number, x1: number, z1: number) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1;
describe('đồ thừa bị bỏ khỏi Phố Biển', () => {
  let map: MapData;
  beforeAll(() => { map = buildMapData('da_nang'); }, 60_000);

  it('chỗ cũ của từng món: đi qua được, vẫn có mặt đường', () => {
    for (const [x0, , z0, x1, , z1] of CUTS) {
      const x = (x0 + x1) / 2, z = (z0 + z1) / 2, at = map.boxes.filter((b) => over(b, x - 0.05, z - 0.05, x + 0.05, z + 0.05));
      // Thuyền hoa đặt đúng chỗ xe ba gác cũ ở đường giữa (maps/seaCover.ts)
      expect(at.filter((b) => b.maxY > FLOOR + 0.1 && b.minY < FLOOR + 1.8 && !added.some((a) => a.minX === b.minX && a.minZ === b.minZ && a.maxY === b.maxY)), `(${x}, ${z})`).toHaveLength(0);
      expect(at.some((b) => Math.abs(b.maxY - FLOOR) < 0.1), `mặt đường (${x}, ${z})`).toBe(true);
    }
  });

  it('hai bồn gạch gốc dừa cạnh xe bị bỏ vẫn nguyên, không món nào xóa lây gạch đá', () => {
    for (const [x, z] of [[21.25, 51.5], [15.25, -10.5]]) expect(map.boxes.some((b) => b.minX === x && b.maxX === x + 0.25 && b.minZ === z && b.maxZ === z + 1 && b.maxY === 4.5), `bồn (${x}, ${z})`).toBe(true);
    for (const { mats } of cutZones('da_nang')) for (const [name, hit] of [['sandstone', false], ['cham_brick', false], ['rubber', true], ['v5_mat_12', true]] as const) expect(mats.test(name), name).toBe(hit);
  });

  it('năm chậu cây: chỗ cũ trống, chỗ mới có chậu và sát một khối nhà cao', () => {
    const pots = MAP_MOVES.da_nang;
    expect(pots).toHaveLength(5);
    for (const { from: f, to: [x, z] } of pots) {
      const low = (b: AABB) => b.minY >= FLOOR - 0.1 && b.maxY > FLOOR + 0.1 && b.maxY < FLOOR + 2;
      expect(map.boxes.filter((b) => low(b) && over(b, f[0] + 0.3, f[2] + 0.3, f[3] - 0.3, f[5] - 0.3)), `chỗ cũ ${f[0]}`).toHaveLength(0);
      expect(map.boxes.some((b) => low(b) && over(b, x - 0.1, z - 0.1, x + 0.1, z + 0.1)), `chậu (${x}, ${z})`).toBe(true);
      expect(map.boxes.some((b) => b.maxY > FLOOR + 2.5 && b.minY < FLOOR + 1 && over(b, x - 0.9, z - 0.9, x + 0.9, z + 0.9)), `tường cạnh (${x}, ${z})`).toBe(true);
    }
  });

  it('ba cột gạch đỡ ban công khu A là khối đặc, đạn không xuyên', () => {
    const cols = map.boxes.filter((b) => b.minX >= 60.5 && b.maxX <= 61.75 && b.minZ >= -27.5 && b.maxZ <= -20.25 && b.maxY > 7.5 && b.maxY < 8 && b.minY < 5);
    expect(cols.length).toBeGreaterThanOrEqual(3);
    for (const b of cols) expect(b.kind).toBe('wall');
  });

  it('hộp gộp với nền thì còn phần nền, hộp vật bên cạnh và map khác giữ nguyên', () => {
    const [x0, , z0, x1, y1, z1] = CUTS[0], in2 = { minX: x0 + 0.1, maxX: x1 - 0.1, minZ: z0 + 0.1, maxZ: z1 - 0.1 };
    const top: AABB = { ...in2, minY: FLOOR, maxY: y1, kind: 'stall' }, deep: AABB = { ...top, minY: 3.75 }, beside: AABB = { ...top, maxX: x1 + 2 };
    expect(cutBoxes('da_nang', [top, deep, beside])).toEqual([{ ...deep, maxY: FLOOR, kind: 'wall' }, beside]);
    const same = [top];
    expect(cutBoxes('hue', same)).toBe(same);
  });
});
