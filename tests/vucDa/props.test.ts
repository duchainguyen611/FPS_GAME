import { describe, expect, it } from 'vitest';
import { RULES, SPOTS } from '../../src/game/vucDa/config';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { lineOfSight } from '../../src/world/collision';
import { mapPropBoxes } from '../../src/world/kheVong/data';
import { inRoom, marks, ROOMS, solidBoxes } from '../../src/world/kheVong/layout';
import { bench, idle, sidesOf, yard } from './drive';

describe('Va chạm ở ba khe mỏ', () => {
  it('giữ nguyên số khối đặc, dốc và bệ của năm sân gốc', () => {
    const boxes = solidBoxes();
    expect(ROOMS.slice(0, 5).map((r) => boxes.filter((b) => inRoom(r.id, (b.minX + b.maxX)/2, (b.minZ + b.maxZ)/2)).length)).toEqual([12, 10, 15, 40, 13]);
  });
  it.each(ROOMS.map((r) => r.id))('sân %i · chỉ hộp thùng đạn dựng lên, có đường tới lấy đầy kho', (stage) => {
    const b = bench(), m = b.mode, a = b.chars[0];
    yard(m, stage);
    const boxes = mapPropBoxes(b.boxes).filter((p) => p.stage === stage && p.box.maxY > 0);
    expect(boxes.map((p) => p.mark)).toEqual(['A']);
    const spots = m.ammoSpots(), from = marks(stage, 'P')[2];
    expect(spots).toHaveLength(1);
    const open = sidesOf(m, spots[0]);
    expect(open.length).toBeGreaterThanOrEqual(3);
    for (const side of open) {
      yard(m, stage);
      expect(b.nav.findPath(from.x, from.z, side.x, side.z, from.y, side.y)).toBeTruthy();
      a.pos.set(side.x, side.y, side.z);
      const gun = a.slots.primary!, full = gun.reserve;
      gun.mag = gun.reserve = 0;
      idle(b, RULES.ammo.hold + 0.3, () => { m.use(a, true, b.dt); return gun.reserve > 0; });
      expect(gun.reserve).toBe(full); expect(gun.mag).toBe(gun.def.mag);
      expect(m.ammoLeft(a, 0)).toBeGreaterThan(RULES.ammo.cooldown - 1);
    }
  });
  it.each(BOSS_IDS)('%s · đường đến W2, W3 và tầm nhìn tới boss ở độ cao 2,5 m', (k) => {
    if (k === 'dau') return; // Đẩy toa ở sân khác, không có W2 hay W3.
    const b = bench(), m = b.mode;
    m.jump(1, k, 'boss');
    const boss = m.boss!, from = marks(m.stage, 'P')[2];
    const los = SPOTS[k].at.slice(1).map(([x, y]) => {
      const p = m.spot(x, y), h = m.floorAt(p.x, p.z);
      const end = b.nav.findPath(from.x, from.z, p.x, p.z, from.y, h)?.at(-1);
      expect(end && Math.hypot(end.x - p.x, end.z - p.z)).toBeLessThan(RULES.useRange);
      return lineOfSight(b.boxes, { ...p, y: h + 1.6 }, { x: boss.x, y: boss.y + 2.5, z: boss.z });
    });
    // Hai vật che có sẵn trong bản sân mới. Giữ cả hướng bị chắn và hướng mở.
    expect(los).toEqual([k !== 'suu', k !== 'tuat']);
  });
  it('Dậu đẩy toa trên ray rồi cả đội đi bộ lên Sân Mặt Trời', () => {
    const h = bench(), m = h.mode;
    m.jump(8, 'dau'); expect(m.stage).toBe(4); expect(m.cart).toBeTruthy();
    m['startStation'](); expect(m.phase).toBe('march'); expect(m.stage).toBe(4); expect(m.cart).toBeNull();
    h.run(RULES.march, () => !m.march); expect(m.stage).toBe(13); expect(m.phase).toBe('station');
  });
});
