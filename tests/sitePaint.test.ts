import { describe, expect, it } from 'vitest';
import { buildMapData, inRect, type MapId } from '../src/world/mapData';
import { SITE_PAINT, buildSitePaint } from '../src/world/sitePaint';

/** Khu đặt bom: người dùng 2026-12-12 chê to quá (có khu 28 × 36 m), 2026-12-26 muốn rộng hơn cho Công. Cạnh dài, diện tích tối đa / tối thiểu. */
const SITE_LIMIT = { side: 24, area: 480, min: 230 };
/** Khu B Hà Nội bao quanh hồ 20 × 16 m (dải bờ quanh hồ ≥ 2 m). */
const SITE_LIMIT_LAKE = { side: 28, area: 720 };
const MAPS: MapId[] = ['hue', 'ha_noi', 'sai_gon', 'da_nang'];

describe('khu đặt bom', () => {
  for (const id of MAPS) {
    const map = buildMapData(id);
    it(`${id}: mỗi khu đặt bom gọn, tâm khu nằm trong khu`, () => {
      for (const s of map.sites) {
        const r = map.bombsites[s], w = r.maxX - r.minX, d = r.maxZ - r.minZ;
        // khu B Hà Nội bao quanh hồ (người dùng 2026-12-13): to hơn mức chung, phần hồ không đặt bom được
        const lim = id === 'ha_noi' && s === 'B' ? SITE_LIMIT_LAKE : SITE_LIMIT;
        expect(Math.max(w, d), `${id} ${s} ${w}×${d}`).toBeLessThanOrEqual(lim.side);
        expect(w * d, `${id} ${s} ${w}×${d}`).toBeLessThanOrEqual(lim.area);
        expect(w * d, `${id} ${s} ${w}×${d} chật`).toBeGreaterThanOrEqual(SITE_LIMIT.min);
        expect(inRect(r, map.siteCenters[s].x, map.siteCenters[s].z), `${id} ${s} tâm`).toBe(true);
      }
    });
    it(`${id}: viền sơn đỏ chạy sát mép trong của từng khu, đủ cả bốn cạnh`, () => {
      const pos = buildSitePaint(map).geometry.getAttribute('position');
      expect(pos.count).toBeGreaterThan(0);
      for (const s of map.sites) {
        const r = map.bombsites[s];
        // đỉnh của khu này: nằm trong khu, cách mép không quá bề rộng vạch
        const mine: [number, number][] = [];
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), z = pos.getZ(i);
          if (x >= r.minX - 1e-3 && x <= r.maxX + 1e-3 && z >= r.minZ - 1e-3 && z <= r.maxZ + 1e-3) mine.push([x, z]);
        }
        expect(mine.length, `${id} ${s}`).toBeGreaterThan(0);
        for (const [x, z] of mine) {
          const edge = Math.min(x - r.minX, r.maxX - x, z - r.minZ, r.maxZ - z);
          expect(edge).toBeLessThanOrEqual(SITE_PAINT.width + 1e-3);
        }
        // bốn cạnh đều có vạch
        const near = (f: (p: [number, number]) => number) => mine.some((p) => f(p) < 1e-3);
        expect(near(([, z]) => Math.abs(z - r.minZ)), `${id} ${s} cạnh bắc`).toBe(true);
        expect(near(([, z]) => Math.abs(z - r.maxZ)), `${id} ${s} cạnh nam`).toBe(true);
        expect(near(([x]) => Math.abs(x - r.minX)), `${id} ${s} cạnh tây`).toBe(true);
        expect(near(([x]) => Math.abs(x - r.maxX)), `${id} ${s} cạnh đông`).toBe(true);
      }
    });
  }
});
