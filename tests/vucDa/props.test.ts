import { describe, expect, it } from 'vitest';
import { RULES, SPOTS, TASKS } from '../../src/game/vucDa/config';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { lineOfSight } from '../../src/world/collision';
import { mapPropBoxes } from '../../src/world/kheVong/data';
import { inRoom, marks, RAIL_LEN, RAIL_YARD, railAt, ROOMS, solidBoxes } from '../../src/world/kheVong/layout';
import { bench, idle, sidesOf, yard } from './drive';

describe('Va chạm ở ba khe mỏ', () => {
  it('giữ nguyên số khối đặc, dốc và bệ của bốn sân gốc còn dùng', () => {
    const boxes = solidBoxes();
    expect(ROOMS.filter((r) => r.id <= 5).map((r) => boxes.filter((b) => inRoom(r.id, (b.minX + b.maxX)/2, (b.minZ + b.maxZ)/2)).length)).toEqual([12, 10, 15, 13]);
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
  it('Dậu: đẩy toa đủ ba mốc quanh vòng ray rồi đánh boss ngay trong sân đó', () => {
    const h = bench(), m = h.mode, c = h.chars[0];
    m.jump(8, 'dau'); expect(m.stage).toBe(RAIL_YARD); expect(m.cart).toBeTruthy();
    TASKS.cart.steps.forEach((far, i) => {
      m['startWave'](i); m['groups'] = [];
      const from = { x: m.cart!.x, z: m.cart!.z };
      idle(h, 40, () => { const p = m.byCart(2.1, 1); expect(m.ground.isFree(p.x, p.z, 0)).toBe(true); c.pos.set(p.x, 0, p.z); m.slot(c).guard = h.time + 9; return m.taskDone; });
      expect(m.cart!.went).toBe(far); expect(Math.hypot(m.cart!.x - from.x, m.cart!.z - from.z)).toBeGreaterThan(8);
    });
    m['startStation'](); expect(m.phase).toBe('station'); expect(m.stage).toBe(RAIL_YARD); expect(m.cart).toBeNull();
  });
  it('vòng ray: khép kín, đi hết vòng về chỗ cũ, cách mọi khối đặc hơn 1,2 m', () => {
    const boxes = solidBoxes(), a = railAt(0), b = railAt(RAIL_LEN);
    expect(RAIL_LEN).toBeGreaterThan(TASKS.cart.steps[2]); expect(b.x).toBeCloseTo(a.x); expect(b.z).toBeCloseTo(a.z);
    for (let d = 0; d < RAIL_LEN; d += 0.5) {
      const p = railAt(d), q = railAt(d + 0.5); expect(inRoom(RAIL_YARD, p.x, p.z, 2)).toBe(true);
      expect(Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)))).toBeLessThan(0.25);
      for (const o of boxes) expect(Math.hypot(Math.max(o.minX - p.x, 0, p.x - o.maxX), Math.max(o.minZ - p.z, 0, p.z - o.maxZ))).toBeGreaterThan(1.2);
    }
  });
});
