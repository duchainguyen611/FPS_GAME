import { describe, expect, it } from 'vitest';
import { retakeStages } from '../src/ai/tactics/retake';
import { RETAKE } from '../src/ai/config';
import { prepareMap } from '../src/world/mapAuto';

// Chiếm lại khu (AI_BOT_SPEC §5.4): bản đồ có lối thứ hai vào bom thì Thủ chia hai nhánh.
describe('retakeStages', () => {
  const { map, nav } = prepareMap('hue');
  const sp = map.spawns.defend[2];
  /** Giữa Đại Nội (chỗ Thủ xuất phát của bản v4 trước): từ đây khu A có hai lối, Thềm và Bậc đá. */
  const DAI_NOI = { x: 22, y: 0, z: 48 };

  // Huế v4, Thủ xuất phát ở Sân Ngọ: A vào thẳng Bậc đá (lối Thềm phải vòng qua Đại Nội, quá xa) và B vào Cửa chợ
  // (Cửa hầm vòng qua Sân Hồ sen) → mỗi khu một điểm tập trung. Từ Đại Nội thì A còn hai lối (Thềm, Bậc đá).
  it('Huế: từ Sân Ngọ mỗi khu một điểm tập trung, từ Đại Nội khu A hai điểm cách nhau đủ xa; đều cách bom đúng khoảng tập trung', () => {
    const want = { A: 1, B: 1 } as const;
    for (const site of map.sites) {
      const bomb = map.siteCenters[site];
      const st = retakeStages(nav, sp, bomb);
      expect(st.length, `khu ${site}`).toBe(want[site as 'A' | 'B']);
      for (const p of st) {
        expect(Math.hypot(p.x - bomb.x, p.z - bomb.z)).toBeGreaterThanOrEqual(RETAKE.stageDist);
        expect(nav.findPath(p.x, p.z, bomb.x, bomb.z)).not.toBeNull();
      }
    }
    const two = retakeStages(nav, DAI_NOI, map.siteCenters.A);
    expect(two.length).toBe(2);
    expect(Math.hypot(two[0].x - two[1].x, two[0].z - two[1].z)).toBeGreaterThanOrEqual(RETAKE.minApart);
  });

  it('không chia khi lối thứ hai dài quá giới hạn', () => {
    const bomb = map.siteCenters.A;
    const st = retakeStages(nav, sp, bomb, { ...RETAKE, maxLenRatio: 1, maxLenExtra: 0 });
    expect(st.length).toBe(1);
  });

  it('tìm đường có vùng tránh: đường mới không đi qua vùng tránh khi còn lối khác', () => {
    const bomb = map.siteCenters.A;
    const [first] = retakeStages(nav, DAI_NOI, bomb, { ...RETAKE, maxLenRatio: 1, maxLenExtra: 0 });
    const avoid = [{ x: first.x, z: first.z, r: 3 }];
    const alt = nav.findPath(DAI_NOI.x, DAI_NOI.z, bomb.x, bomb.z, undefined, undefined, avoid)!;
    expect(alt).not.toBeNull();
    expect(alt.every((q) => Math.hypot(q.x - first.x, q.z - first.z) >= 3)).toBe(true);
  });
});
