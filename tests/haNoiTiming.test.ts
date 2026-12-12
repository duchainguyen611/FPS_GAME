import { describe, expect, it } from 'vitest';
import { MEMORY } from '../src/ai/config';
import { buildMapData, type P } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';

/**
 * Thời gian chạy ở Hà Nội theo kiểu bản đồ thi đấu (người dùng 2026-12-12: Công ra giữa và B nhanh quá):
 * hai phe ra giữa (Cây đa) gần như cùng lúc, Thủ tới mỗi khu sớm hơn Công rõ rệt.
 */
const FAIR = { midGap: 2, siteLead: 4 };   // giây: lệch ra giữa tối đa; Thủ tới khu sớm hơn tối thiểu

const map = buildMapData('ha_noi');
const nav = new NavGrid(map.boxes);
/** Giây chạy (tốc độ chạy của bot) từ chỗ đứng tới đích, tính cả đoạn từ chỗ đứng tới điểm đầu đường đi. */
const secs = (s: P, t: P) => {
  const p = nav.findPath(s.x, s.z, t.x, t.z, s.y, t.y);
  expect(p, `${s.x},${s.z} -> ${t.x},${t.z}`).not.toBeNull();
  let L = Math.hypot(p![0].x - s.x, p![0].z - s.z);
  for (let i = 1; i < p!.length; i++) L += Math.hypot(p![i].x - p![i - 1].x, p![i].z - p![i - 1].z);
  return L / MEMORY.runSpeed;
};
const avg = (team: 'attack' | 'defend', t: P) => map.spawns[team].reduce((a, s) => a + secs(s, t), 0) / map.spawns[team].length;

describe('Hà Nội: thời gian chạy công bằng', () => {
  it('hai phe ra Cây đa gần như cùng lúc', () => {
    const c = map.callouts.find((k) => k.name === map.midName)!;
    const mid: P = { x: c.x, z: c.z, y: 0 };
    const a = avg('attack', mid), d = avg('defend', mid);
    expect(Math.abs(a - d), `Công ${a.toFixed(1)} s, Thủ ${d.toFixed(1)} s`).toBeLessThanOrEqual(FAIR.midGap);
  });
  for (const s of ['A', 'B'] as const) {
    it(`Thủ tới khu ${s} sớm hơn Công ít nhất ${FAIR.siteLead} s`, () => {
      const a = avg('attack', map.siteCenters[s]), d = avg('defend', map.siteCenters[s]);
      expect(a - d, `Công ${a.toFixed(1)} s, Thủ ${d.toFixed(1)} s`).toBeGreaterThanOrEqual(FAIR.siteLead);
    });
  }
});
