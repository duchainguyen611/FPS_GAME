import { describe, expect, it } from 'vitest';
import { retakeStages } from '../src/ai/tactics/retake';
import { RETAKE } from '../src/ai/config';
import { prepareMap } from '../src/world/mapAuto';

// Chiếm lại khu (AI_BOT_SPEC §5.4): bản đồ có lối thứ hai vào bom thì Thủ chia hai nhánh.
describe('retakeStages', () => {
  const { map, nav } = prepareMap('pho_cho');
  const sp = map.spawns.defend[2];

  it('Huế: bom ở mỗi khu có hai điểm tập trung cách nhau đủ xa, đều cách bom đúng khoảng tập trung', () => {
    for (const site of map.sites) {
      const bomb = map.siteCenters[site];
      const st = retakeStages(nav, sp, bomb);
      expect(st.length, `khu ${site}`).toBe(2);
      expect(Math.hypot(st[0].x - st[1].x, st[0].z - st[1].z)).toBeGreaterThanOrEqual(RETAKE.minApart);
      for (const p of st) {
        expect(Math.hypot(p.x - bomb.x, p.z - bomb.z)).toBeGreaterThanOrEqual(RETAKE.stageDist);
        expect(nav.findPath(p.x, p.z, bomb.x, bomb.z)).not.toBeNull();
      }
    }
  });

  it('không chia khi lối thứ hai dài quá giới hạn', () => {
    const bomb = map.siteCenters.A;
    const st = retakeStages(nav, sp, bomb, { ...RETAKE, maxLenRatio: 1, maxLenExtra: 0 });
    expect(st.length).toBe(1);
  });

  it('tìm đường có vùng tránh: đường mới không đi qua vùng tránh khi còn lối khác', () => {
    const bomb = map.siteCenters.A;
    const [first] = retakeStages(nav, sp, bomb, { ...RETAKE, maxLenRatio: 1, maxLenExtra: 0 });
    const avoid = [{ x: first.x, z: first.z, r: 3 }];
    const alt = nav.findPath(sp.x, sp.z, bomb.x, bomb.z, undefined, undefined, avoid)!;
    expect(alt).not.toBeNull();
    expect(alt.every((q) => Math.hypot(q.x - first.x, q.z - first.z) >= 3)).toBe(true);
  });
});
