import { describe, expect, it } from 'vitest';
import { prepareMap } from '../src/world/mapAuto';
import type { MapId } from '../src/world/mapData';
import { MID_HOLD } from '../src/world/mapAuto';

// Người dùng 2026-12-12: bot 3 map thông minh như nhau. Sài Gòn trước đây chỉ có một "chỗ giữ giữa" là điểm
// dự phòng giữa quảng trường trống sát bãi Công (không ứng viên nào gần bãi Thủ hơn bãi Công) — người thủ thứ năm
// ra đứng đó là chết. Chỗ giữ giữa phải là chỗ phe Thủ tới trước phe Công, đủ vài chỗ để đổi vòng này qua vòng khác.
const MAPS: MapId[] = ['hue', 'ha_noi', 'sai_gon', 'da_nang'];
const centroid = (ps: { x: number; z: number }[]) => ({ x: ps.reduce((a, p) => a + p.x, 0) / ps.length, z: ps.reduce((a, p) => a + p.z, 0) / ps.length });

describe('chỗ giữ giữa của phe Thủ', () => {
  for (const id of MAPS) {
    it(`${id}: có ít nhất ${MID_HOLD.count} chỗ, mỗi chỗ phe Thủ tới không muộn hơn phe Công`, () => {
      const { map, nav } = prepareMap(id);
      const d = centroid(map.spawns.defend), t = centroid(map.spawns.attack);
      const fromD = nav.distanceField(d.x, d.z), fromT = nav.distanceField(t.x, t.z);
      expect(map.holds.mid.length).toBeGreaterThanOrEqual(MID_HOLD.count);
      for (const h of map.holds.mid) {
        const dd = nav.distanceAt(fromD, h.x, h.z, h.y), dt = nav.distanceAt(fromT, h.x, h.z, h.y);
        expect(dd + MID_HOLD.lead, `${id} (${h.x}, ${h.z}): Thủ ${dd.toFixed(0)} m, Công ${dt.toFixed(0)} m`).toBeLessThanOrEqual(dt);
      }
    }, 60000); // dựng bản đồ + tính chiến thuật mất vài giây (Sài Gòn lâu nhất)
  }
});
