import { describe, expect, it } from 'vitest';
import { blockedAt } from '../src/world/collision';
import type { AABB } from '../src/world/collision';
import { buildHueMapData } from '../src/world/hue/build';
import { awningBoxes, DAI_NOI_SHOPS, SHOP } from '../src/world/hue/frontage';

const overlap = (a: AABB, b: AABB) =>
  a.minX < b.maxX - 1e-6 && a.maxX > b.minX + 1e-6 && a.minZ < b.maxZ - 1e-6 && a.maxZ > b.minZ + 1e-6 && a.minY < b.maxY - 1e-6 && a.maxY > b.minY + 1e-6;

describe('cửa hàng Huế', () => {
  const map = buildHueMapData();
  const shops = map.shops ?? [];

  it('places many shops, some with awnings', () => {
    expect(shops.length).toBeGreaterThan(30);
    expect(shops.some((s) => s.awning !== null)).toBe(true);
  });

  it('adds exactly the awning boxes to collision, none cutting into another solid', () => {
    const aw = shops.flatMap(awningBoxes);
    for (const a of aw) expect(map.boxes).toContainEqual(a);
    const same = (a: AABB, b: AABB) => a.minX === b.minX && a.maxX === b.maxX && a.minY === b.minY && a.maxY === b.maxY && a.minZ === b.minZ && a.maxZ === b.maxZ;
    const others = map.boxes.filter((b) => !aw.some((a) => same(a, b)) && b.kind !== 'boundary');
    for (const a of aw) expect(others.filter((b) => overlap(a, b))).toEqual([]);
  });

  it('keeps awnings above head height so players walk under them', () => {
    for (const s of shops) for (const b of awningBoxes(s)) expect(b.minY - s.y).toBeGreaterThanOrEqual(SHOP.awning.valance);
    expect(SHOP.awning.valance).toBeGreaterThanOrEqual(2.2);
  });
});

describe('dãy cửa hàng Đại Nội', () => {
  const map = buildHueMapData();
  it('mái hiên có hộp va chạm, không cắt vào vật khác, cao hơn đầu người', () => {
    const aw = DAI_NOI_SHOPS.flatMap(awningBoxes);
    expect(aw.length).toBeGreaterThan(0);
    for (const a of aw) expect(map.boxes).toContainEqual(a);
    const same = (a: AABB, b: AABB) => a.minX === b.minX && a.maxX === b.maxX && a.minY === b.minY && a.maxY === b.maxY && a.minZ === b.minZ && a.maxZ === b.maxZ;
    const others = map.boxes.filter((b) => !aw.some((a) => same(a, b)) && b.kind !== 'boundary');
    for (const a of aw) expect(others.filter((b) => overlap(a, b))).toEqual([]);
    for (const a of aw) expect(a.minY).toBeGreaterThanOrEqual(SHOP.awning.valance);
  });
});

describe('Cổng gỗ (vắt ngang Đường dài)', () => {
  // Cổng vòm bản cũ đặt lại ở z −31,9…−28,7: tường kín hai bên lòng cổng (x 24…28,2 và 31,8…36), lòng cổng đi qua được
  it('tường cổng kín hai bên, chỉ qua được lòng cổng', () => {
    const map = buildHueMapData();
    const r = 0.35, h = 1.8;
    for (const x of [25, 27.5, 32.5, 35]) expect(blockedAt(map.boxes, x, 0.01, -30, r, h), `x ${x}`).toBe(true);
    expect(blockedAt(map.boxes, 29.3, 0.01, -30, r, h)).toBe(false);
  });
  it('không còn hai khối gỗ chắn ở khúc rẽ Đường hào', () => {
    const map = buildHueMapData();
    const old = map.boxes.filter((b) => b.kind === 'wood' && b.minZ >= -37.6 && b.maxZ <= -35.4 && b.minX >= 34.4 && b.maxX <= 45.1);
    expect(old).toEqual([]);
  });
});
