import { beforeAll, describe, expect, it } from 'vitest';
import { blockedAt, type AABB } from '../src/world/collision';
import { prepareMap } from '../src/world/mapAuto';
import type { MapData } from '../src/world/mapData';
import type { NavGrid } from '../src/world/nav';
import { HOUSE_TUCKS, tuckBoxes, tuckFate } from '../src/world/maps/houseTuck';

/** Lối từ phố giữa vào Hẻm B Phố Biển (người dùng 2027-01-02): "bỏ xe máy và mở rộng lối vào B đi". Mặt đường ở y = 4. */
const T = HOUSE_TUCKS.da_nang[0], FLOOR = T.floor;
describe('căn nhà góc lùi vào cho rộng lối vào khu B', () => {
  let map: MapData, nav: NavGrid;
  beforeAll(() => { ({ map, nav } = prepareMap('da_nang')); }, 120_000);

  it('miệng lối rộng ít nhất 3 m, xe máy không còn', () => {
    for (let x = T.x0 - 0.5; x <= T.x1 - 1.6; x += 0.5) {
      const free: number[] = [];
      for (let z = -31; z <= -24; z += 0.05) if (!map.boxes.some((b) => b.minX < x && b.maxX > x && b.minZ < z && b.maxZ > z && b.maxY > FLOOR + 0.1 && b.minY < FLOOR + 1.9)) free.push(z);
      const mouth = free.filter((z) => z > -30.5 && z < (x < T.x0 + 0.3 ? -26 : -24));
      expect(mouth.length * 0.05, `x ${x}`).toBeGreaterThanOrEqual(3);
    }
    expect(map.boxes.filter((b) => b.kind === 'car' && b.minX > -21 && b.maxX < -17 && b.minZ > -28 && b.maxZ < -23)).toHaveLength(0);
  });

  it('bot đi thẳng qua lối này, cả hai chiều', () => {
    for (const [a, b] of [[[-14, -25], [-26, -30]], [[-26, -30], [-14, -25]]]) {
      const path = nav.findPath(a[0], a[1], b[0], b[1], FLOOR, FLOOR);
      let len = 0, at = a;
      for (const p of path!) { len += Math.hypot(p.x - at[0], p.z - at[1]); at = [p.x, p.z]; }
      expect(Math.hypot(at[0] - b[0], at[1] - b[1])).toBeLessThan(1.5);
      expect(len).toBeLessThan(18);
    }
  });

  it('mặt tiền mới là tường đặc, hồi nhà bên cạnh kín, đường trước nhà trống', () => {
    const solid = (x: number, y: number, z: number) => map.boxes.some((b) => b.minX <= x && b.maxX >= x && b.minY <= y && b.maxY >= y && b.minZ <= z && b.maxZ >= z);
    for (let x = T.x0 + 0.1; x < T.x1; x += 0.25) for (const y of [4.5, 6, 9, 12]) expect(solid(x, y, T.to + 0.1) || solid(x, y, T.to - 0.1), `mặt tiền (${x}, ${y})`).toBe(true);
    for (let z = T.to + 0.1; z < T.from; z += 0.25) for (const y of [4.5, 6, 9, 12, 14.2]) expect(solid(T.x1 + 0.1, y, z), `hồi (${y}, ${z})`).toBe(true);
    for (const x of [-19.5, -18.5]) expect(blockedAt(map.boxes, x, FLOOR, -28.3, 0.35, 1.8)).toBeFalsy();
  });

  it('nhà bên kia hẻm, nhà bên cạnh và map khác giữ nguyên', () => {
    const box = (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): AABB => ({ minX, minY, minZ, maxX, maxY, maxZ, kind: 'wall' });
    const keep = [box(-24, 7, -27, -20, 8.5, -26.75), box(-20.25, 8.25, -26.75, -20, 8.5, -26), box(-15.75, 4, -44, -11.75, 11, -28), box(-16, 8, -28, -12, 9.75, -27.75), box(-37.75, 3.75, -38, -16, 4, -4)];
    expect(tuckBoxes('da_nang', keep)).toEqual(keep);
    expect(tuckBoxes('sai_gon', keep)).toBe(keep);
    expect(tuckBoxes('da_nang', [box(-19.5, 11, -31.5, -11.5, 15, -28)])).toEqual([box(-19.5, 11, -31.5, -16, 15, -30), box(-16, 11, -31.5, -11.5, 15, -28)]);
    for (const b of map.boxes) { expect(b.maxX - b.minX).toBeGreaterThan(0); expect(b.maxZ - b.minZ).toBeGreaterThan(0); }
  });

  it('hình: mặt tiền dời, khoang giữa bỏ, phần sau và nhà bên giữ', () => {
    expect(tuckFate(T, [-20, 4, -28], [-18, 14.3, -28], 'plaster_salmon')).toBe('move');
    expect(tuckFate(T, [-20, 6.45, -27.9], [-16, 6.9, -26.6], 'canopy_blue')).toBe('move');
    expect(tuckFate(T, [-17.85, 4, -29.6], [-16.15, 6.7, -29.6], 'shop_interior')).toBe('move');
    expect(tuckFate(T, [-20, 4, -30], [-20, 14.3, -28], 'plaster_salmon')).toBe('drop');
    expect(tuckFate(T, [-20, 4, -32], [-20, 14.3, -30], 'plaster_salmon')).toBeUndefined();
    expect(tuckFate(T, [-20.11, 7.3, -26.83], [-20.09, 8.25, -26.8], 'vc_ss_r0.5_m1')).toBeUndefined();
    expect(tuckFate(T, [-16, 4, -28], [-14, 17.6, -28], 'plaster_pink')).toBeUndefined();
  });
});
