import { describe, expect, it } from 'vitest';
import { lineOfSight } from '../src/world/collision';
import { inRect, type MapId } from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';
import { HIDDEN_PLANT } from '../src/ai/config';
import { defenderApproaches, hiddenPlantFor, pickHiddenPlant } from '../src/ai/tactics/hiddenPlant';

// Người mang bom đặt ở chỗ khuất lối vào của phe Thủ (HIDDEN_PLANT).

describe.each(['hue', 'ha_noi', 'sai_gon', 'da_nang'] as MapId[])('chỗ đặt bom khuất — %s', (id) => {
  const { map, nav } = prepareMap(id);
  const t0 = performance.now();
  const all = hiddenPlantFor(map, nav);
  const ms = performance.now() - t0;

  it('tính sẵn cả bản đồ đủ nhanh để không khựng lúc vào trận', () => {
    expect(ms).toBeLessThan(1500);
  });

  for (const site of map.sites) {
    it(`khu ${site}: chỗ được chọn nằm trong khu bom`, () => {
      const p = pickHiddenPlant(map, site, () => 0)!;
      expect(p).toBeTruthy();
      expect(inRect(map.bombsites[site], p.x, p.z)).toBe(true);
    });

    it(`khu ${site}: lối vào của Thủ nhìn thấy chỗ tốt nhất ít hơn các điểm đặt mặc định của bản đồ`, () => {
      const threats = defenderApproaches(map, nav, site);
      expect(threats.length).toBeGreaterThan(0);
      const seen = (x: number, z: number, y: number) =>
        threats.reduce((s, t) => s + (lineOfSight(map.boxes, { x: t.x, y: t.y + 1.6, z: t.z }, { x, y: y + HIDDEN_PLANT.targetY, z }) ? t.w : 0), 0);
      const best = all[site]![0];
      const defaults = map.plantSpots[site].map((p) => seen(p.x, p.z, p.y ?? map.siteCenters[site].y ?? 0));
      const avg = defaults.reduce((a, b) => a + b, 0) / defaults.length;
      expect(best.seen).toBeLessThanOrEqual(avg);
    });
  }
});
