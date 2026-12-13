import { describe, expect, it } from 'vitest';
import { getPits } from '../src/world/collision';
import { bombsiteAt, buildMapData } from '../src/world/mapData';

/**
 * Người dùng 2026-12-13: khu B Hà Nội là chỗ đặt bom bao quanh hồ, nhưng không được đặt dưới nước.
 * Hồ (vùng nước lội được): x 32…52, z −8…8; đảo giữa hồ x 40…48, z −4…4.
 */
describe('khu B Hà Nội bao quanh hồ', () => {
  const map = buildMapData('ha_noi');
  const lake = getPits();

  it('ô khu B bao trọn hồ, chừa dải bờ quanh hồ', () => {
    const r = map.bombsites.B;
    expect(lake.length).toBeGreaterThan(0);
    for (const p of lake) {
      expect(p.minX - r.minX, 'bờ tây').toBeGreaterThanOrEqual(2);
      expect(r.maxX - p.maxX, 'bờ đông').toBeGreaterThanOrEqual(2);
      expect(p.minZ - r.minZ, 'bờ bắc').toBeGreaterThanOrEqual(2);
      expect(r.maxZ - p.maxZ, 'bờ nam').toBeGreaterThanOrEqual(2);
    }
  });

  it('đứng dưới nước không tính là trong khu (không đặt bom được); bờ hồ và đảo thì được', () => {
    expect(bombsiteAt(map, 36, -6), 'giữa nước').toBeNull();
    expect(bombsiteAt(map, 42, 6.5), 'nước phía nam đảo').toBeNull();
    expect(bombsiteAt(map, 42, -10), 'bờ bắc').toBe('B');
    expect(bombsiteAt(map, 30.5, 0), 'bờ tây').toBe('B');
    expect(bombsiteAt(map, 44, 0), 'đảo').toBe('B');
  });
});
