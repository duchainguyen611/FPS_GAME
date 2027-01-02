import { describe, expect, it } from 'vitest';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

/** Người dùng 2027-01-02: "lúc chờ quái ra cho bot đi xung quanh nhé đừng cho nó đứng im". */
describe('Vượt ải: bot đi dạo lúc chờ quái', () => {
  it.each(BOSS_IDS)('sân %s: bot nào cũng đi, không đứng im quá 3 giây, không rơi, không kẹt', (kind) => {
    const b = new Bench('thuong', 7, { humans: 1, dt: 1 / 30 }), m = b.mode; m.jump(1, kind); m.until = m.time + 1e3; for (const c of b.chars) m.slot(c).ready = false;   // còn đang chờ, quái chưa ra
    const bots = b.chars.filter((c) => !c.human), at = new Map(bots.map((c) => [c, { x: c.pos.x, z: c.pos.z, t: m.time, far: 0, still: 0 }]));
    b.run(2); for (const c of bots) Object.assign(at.get(c)!, { x: c.pos.x, z: c.pos.z, t: m.time });
    const from = m.time; let secs = 0;
    b.run(20, () => {
      if (m.mobs.list.some((o) => o.lair < 0)) return true;
      secs = m.time - from;
      for (const c of bots) { const q = at.get(c)!, d = Math.hypot(c.pos.x - q.x, c.pos.z - q.z); if (d > 0.5) { q.far += d; q.x = c.pos.x; q.z = c.pos.z; q.t = m.time; } q.still = Math.max(q.still, m.time - q.t); expect(c.pos.y).toBeGreaterThan(-1); }
      return false;
    });
    expect(secs).toBeGreaterThan(5);
    for (const c of bots) { const q = at.get(c)!; expect(q.still, `${c.name} đứng im`).toBeLessThan(3); expect(q.far, `${c.name} đi được`).toBeGreaterThan(secs * 0.9); }
    expect(m.stats.botStuck).toBe(0);
  });
});
