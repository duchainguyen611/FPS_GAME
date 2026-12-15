import { describe, expect, it } from 'vitest';
import { MEMORY } from '../src/ai/config';
import { buildMapData, type P } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';
import { Character } from '../src/game/character';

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
  it('nhảy từ sân Cây đa lên xích lô rồi lên gờ cao 2 m', () => {
    const c = new Character('Test', 'blue', false);
    c.prepareRound('attack', false);
    c.pos.set(4, 0, -5.7);
    const run = (jump: boolean, frames: number) => {
      for (let i = 0; i < frames; i++) {
        c.move(1, 0, jump && i === 0, 1 / 60, map.boxes);
      }
    };
    run(false, 10);
    run(true, 45);
    expect(c.onGround).toBe(true);
    expect(c.pos.y).toBeGreaterThan(0.8);
    expect(c.pos.y).toBeLessThan(2);
    run(true, 60);
    expect(c.onGround).toBe(true);
    expect(c.pos.x).toBeGreaterThan(8.3);
    expect(c.pos.y).toBeCloseTo(2);
  });
  it('lối từ Ngõ zíc zắc vào quảng trường Cây đa không bị bàn ghế chắn', () => {
    for (const x of [5.5, 6.5, 7.5]) expect(nav.walkable(x, 13.5, x, 8.5, 0, 0)).toBe(true);
  });
  it('Ngõ zíc zắc có lối đi thẳng qua khúc ngoặt cạnh sạp hàng', () => {
    expect(nav.walkable(2.5, 30.5, 6.5, 30.5, 0, 0)).toBe(true);
  });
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
