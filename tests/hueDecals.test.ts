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

  // Người dùng 2026-12-21: bỏ hết nắp cống, song chắn rác thoát nước ở cả 4 bản đồ
  for (const id of ['hue', 'ha_noi', 'sai_gon', 'da_nang'] as const) {
    it(`has no manholes or drain grates on the ${id} floor, but keeps dry leaves`, () => {
      const c = groundCounts(id);
      expect(c.get(DECAL_ID.Manhole) ?? 0).toBe(0);
      expect(c.get(DECAL_ID.Drain) ?? 0).toBe(0);
      if (id !== 'da_nang') expect(c.get(DECAL_ID.Leaves) ?? 0).toBeGreaterThan(5);   // Đà Nẵng: sàn đo trên mô hình, không có ở đây
    });
  }
});
