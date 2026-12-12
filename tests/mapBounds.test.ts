import { describe, expect, it } from 'vitest';
import * as md from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';
import SG from '../src/world/maps/saiGon.json';

/**
 * Kích thước bản đồ (ORIGIN / MAP_SIZE) là biến chung mà radar, bản đồ lớn đọc. Lỗi 2026-12-12: lấy lại bản đồ đã
 * tính sẵn (prepareMap có bộ nhớ đệm) không đặt lại kích thước → còn số của bản đồ dựng sau cùng (dựng sẵn ở menu),
 * radar Sài Gòn lệch khỏi chỗ đứng và thu nhỏ.
 */
describe('prepareMap đặt lại kích thước bản đồ', () => {
  const nav = (SG as unknown as { navGrid: { cell_size: number; origin_xz: [number, number]; rows: string[] } }).navGrid;

  it('lấy lại Sài Gòn sau khi dựng bản đồ khác thì kích thước là của Sài Gòn', () => {
    // Arrange: Sài Gòn tính trước, rồi dựng Hà Nội, Huế (như bước dựng sẵn ở menu)
    prepareMap('sai_gon');
    prepareMap('ha_noi');
    prepareMap('hue');

    // Act
    prepareMap('sai_gon');

    // Assert
    expect(md.ORIGIN).toBe(nav.origin_xz[0]);
    expect(md.CELL).toBe(nav.cell_size);
    expect(md.MAP_SIZE).toBe(nav.cell_size * nav.rows.length);
  }, 60000); // tính chiến thuật cho 3 bản đồ mất vài giây
});

describe('prepareMap đặt lại vùng nước lội được', () => {
  it('lấy lại Sài Gòn sau khi dựng Hà Nội thì không còn hồ Hà Nội dưới chân', async () => {
    const { floorAt } = await import('../src/world/collision');
    // Arrange: Sài Gòn tính trước, rồi dựng Hà Nội (hồ lội được ở x 32…52, z −8…8)
    prepareMap('sai_gon');
    prepareMap('ha_noi');
    expect(floorAt(34, 6)).toBeLessThan(0);

    // Act
    prepareMap('sai_gon');

    // Assert: chỗ đó ở Sài Gòn (phía bắc chợ B) là mặt đất bằng
    expect(floorAt(34, 6)).toBe(0);
  }, 60000);
});
