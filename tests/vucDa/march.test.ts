import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/game/vucDa/config';
import { YARDS } from '../../src/game/vucDa/run';
import { followOf, inRoom, jointShift, ROUTE, room, toWorld } from '../../src/world/kheVong/layout';
import { bench } from './drive';

describe('Vượt ải: đi bộ từ sân này sang sân kế', () => {
  it('tuyến đi qua đủ 13 sân, mỗi sân một lần, rồng ở cuối', () => {
    expect(ROUTE).toEqual([1, 2, 3, 4, 13, 6, 7, 8, 9, 10, 11, 12, 5]);
    expect(followOf(5)).toBeNull();
  });
  it('hai đầu hầm nối khớp nhau', () => {
    for (const [a, b] of [[13, 6], [9, 10]] as const) {
      const d = jointShift(a, b), out = toWorld(a, room(a).width / 2, room(a).depth + 10), into = toWorld(b, room(b).width / 2, 0);
      expect(out.x + d.x).toBeCloseTo(into.x); expect(out.z + d.z).toBeCloseTo(into.z);
    }
  });
  it.each(ROUTE.slice(0, -1))('từ sân %i cả đội tự đi tới sân kế trước khi hết hạn, không ai bị xếp chỗ', (from) => {
    const h = bench('thuong', 11), m = h.mode, to = followOf(from)!, order = m.run.order;
    const floor = order.findIndex((k) => YARDS[k].boss === from || YARDS[k].waves === from) + 1, station = YARDS[order[floor - 1]].boss === to;
    m.jump(floor); m['moveTo'](from);
    m['setOut'](to, station ? 'station' : 'floor');
    expect(m.phase).toBe('march');
    const start = h.time; let jumps = 0;
    while (m.march && h.time < start + RULES.march) {
      const was = h.chars.map((c) => ({ x: c.pos.x, z: c.pos.z })), step = m.march.step;
      h.time += h.dt; m.tick(h.dt); m.bots.update(h.dt);
      if (m.march?.step === step) h.chars.forEach((c, i) => { if (Math.hypot(c.pos.x - was[i].x, c.pos.z - was[i].z) > 1) jumps++; });
    }
    const guest = bench('thuong', 11).mode;   // chung bản đồ với bàn thử: chỉ dựng sau khi đi xong
    guest.applyNet(JSON.parse(JSON.stringify(m.net())));
    expect(m.march).toBeNull(); expect(h.time - start).toBeLessThan(45); expect(jumps).toBe(0);
    expect(m.stage).toBe(to); expect(m.phase).toBe(station ? 'station' : 'prep'); expect(m.floor).toBe(station ? floor : floor + 1);
    expect(guest.stage).toBe(to); expect(guest.march).toBeNull();
    for (const c of h.chars) expect(inRoom(to, c.pos.x, c.pos.z)).toBe(true);
  });
});
