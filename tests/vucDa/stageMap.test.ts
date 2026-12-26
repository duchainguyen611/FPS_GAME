import { describe, expect, it } from 'vitest';
import { cavesOf, marks, ROOMS } from '../../src/world/kheVong/layout';
import { radarFrame, stageMap } from '../../src/ui/stageMap';
import { bigMapView } from '../../src/ui/mapView';

describe('Vực Đá: bản đồ hiện trọn ải đang đánh', () => {
  it('khung bản đồ lớn chứa cả hang quái của ải', () => {
    for (const r of ROOMS) for (const c of cavesOf(r.id)) { const a = stageMap(r.id, marks(r.id, 'P')[0]).full; expect(c.minX).toBeGreaterThanOrEqual(a.minX); expect(c.maxX).toBeLessThanOrEqual(a.maxX); }
  });
  it('bản đồ lớn chứa mọi điểm của ải ở mọi hướng nhìn', () => {
    for (const r of ROOMS) for (const yaw of [0, 0.8, 1.6, 2.7]) {
      const a = stageMap(r.id, marks(r.id, 'P')[0]).full, v = bigMapView([{ x: a.minX, z: a.minZ }, { x: a.maxX, z: a.maxZ }], yaw, 800, 2);
      for (const x of [a.minX, a.maxX]) for (const z of [a.minZ, a.maxZ]) { const p = v.P(x, z); expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0); expect(Math.max(p.x, p.y)).toBeLessThanOrEqual(800); }
    }
  });
  it('bản đồ nhỏ: thấy trọn sân 1, 2, 3, 5; sân 4 dài 100 m thì trượt theo người và luôn thấy người', () => {
    for (const r of ROOMS) for (const me of [...marks(r.id, 'P'), ...marks(r.id, 'OUT'), ...marks(r.id, 'E')]) {
      const a = stageMap(r.id, me).area, f = radarFrame(a, me, 96), far = (x: number, z: number) => Math.hypot(x - f.x, z - f.z) * f.scale;
      expect(far(me.x, me.z)).toBeLessThanOrEqual(96);
      if (r.id !== 4) for (const x of [a.minX, a.maxX]) for (const z of [a.minZ, a.maxZ]) expect(far(x, z)).toBeLessThanOrEqual(96);
    }
  });
  it('đã qua cửa thì hiện ải mới', () => { expect(stageMap(1, marks(2, 'P')[2])).toBe(stageMap(2, marks(2, 'P')[2])); });
});
