import { describe, expect, it } from 'vitest';
import { DECAL_ID, placeQuads } from '../src/world/decals';
import { buildMapData, type MapId } from '../src/world/mapData';

/** Đếm vết dán mặt đất (pháp tuyến hướng lên) theo loại. */
function groundCounts(id: MapId) {
  const c = new Map<number, number>();
  for (const q of placeQuads(buildMapData(id), null, null)) if (q.n.y > 0.9) c.set(q.id, (c.get(q.id) ?? 0) + 1);
  return c;
}

describe('sàn sạch', () => {
  for (const id of ['hue', 'ha_noi', 'sai_gon'] as const) {
    it(`leaves no dark marks on the ${id} floor (oil, stains, patches, cracks, skids)`, () => {
      const c = groundCounts(id);
      for (const k of ['Oil', 'Stain', 'Patch', 'Crack', 'Skid'] as const) expect(c.get(DECAL_ID[k]) ?? 0, k).toBe(0);
    });
  }

  it('keeps only a few manholes and drain grates on the Huế floor', () => {
    const c = groundCounts('hue');
    const man = c.get(DECAL_ID.Manhole) ?? 0, drain = c.get(DECAL_ID.Drain) ?? 0;
    expect(man).toBeLessThanOrEqual(5);
    expect(drain).toBeLessThanOrEqual(3);
    expect(man + drain).toBeGreaterThan(0);
  });

  it('keeps the manholes, drain grates and dry leaves on the other maps', () => {
    const c = groundCounts('ha_noi');
    expect(c.get(DECAL_ID.Manhole) ?? 0).toBeGreaterThan(5);
    expect(c.get(DECAL_ID.Leaves) ?? 0).toBeGreaterThan(5);
  });
});
