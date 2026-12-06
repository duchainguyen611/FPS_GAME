import { describe, expect, it } from 'vitest';
import { prepareMap } from '../src/world/mapAuto';
import { MAPS, inRect, type MapId } from '../src/world/mapData';

/** Mọi bản đồ: đủ dữ liệu chiến thuật cho bot, đi được từ mọi chỗ xuất phát tới cả hai điểm đặt bom đúng tầng. */
describe.each(MAPS.map((m) => m.id))('bản đồ %s', (id: MapId) => {
  const { map, nav } = prepareMap(id);

  it('có đủ chỗ xuất phát, khu đặt bom, đường tấn công, chỗ giữ, chỗ đặt bom', () => {
    expect(map.id).toBe(id);
    expect(map.sites).toEqual(id === 'sai_gon' ? ['A', 'B', 'C'] : ['A', 'B']);
    expect(map.spawns.attack.length).toBeGreaterThanOrEqual(5);
    expect(map.spawns.defend.length).toBeGreaterThanOrEqual(5);
    for (const s of map.sites) {
      expect(map.routes[s].length).toBeGreaterThan(0);
      expect(map.holds[s].length).toBeGreaterThan(0);
      expect(map.plantSpots[s].length).toBeGreaterThan(0);
      for (const p of map.plantSpots[s]) expect(inRect(map.bombsites[s], p.x, p.z)).toBe(true);
    }
  });

  it('từ mọi chỗ xuất phát tìm được đường tới cả hai khu, đúng tầng', () => {
    for (const sp of [...map.spawns.attack, ...map.spawns.defend]) for (const s of map.sites) {
      const c = map.siteCenters[s];
      const path = nav.findPath(sp.x, sp.z, c.x, c.z, sp.y ?? 0, c.y ?? 0);
      expect(path, `${JSON.stringify(sp)} → ${s}`).not.toBeNull();
      expect(Math.abs(path![path!.length - 1].y - (c.y ?? 0))).toBeLessThan(0.5);
    }
  });

  it('chỗ giữ khu và chỗ đặt bom đều đứng được (hoặc sát ngay chỗ đứng được)', () => {
    // Khoảng cách tới ô đứng được gần nhất (thử các ô quanh trong bán kính 1 m)
    const near = (p: { x: number; z: number; y?: number }) => {
      for (const r of [0, 1]) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++)
        if (nav.isFree(p.x + dx, p.z + dz, p.y)) return Math.hypot(dx, dz);
      return Infinity;
    };
    for (const s of map.sites) {
      for (const h of map.holds[s]) expect(near(h), `giữ ${s} ${JSON.stringify(h)}`).toBeLessThan(1.5);
      for (const p of map.plantSpots[s]) expect(near(p), `bom ${s} ${JSON.stringify(p)}`).toBeLessThan(1.5);
    }
  });
});
