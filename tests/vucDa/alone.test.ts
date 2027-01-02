import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/game/vucDa/config';
import { Bench } from './host';

/** Người dùng 2027-01-01: "còn đi 1 mình ải thì vẫn có quái nhé" (phòng online không có bot). */
const WATCH = 60;
/** Giữ người đầu tiên không gục, để xem quái chứ không xem tay nghề của bot. */
const guard = (b: Bench) => { b.mode.slot(b.chars[0]).guard = b.time + 1e6; };
function boss(team: number, down = 0) {
  const b = new Bench('thuong', 3, { team, dt: 1 / 30, standIn: true }), m = b.mode;
  m.jump(1, 'ty_rat', 'boss');
  b.run(30, () => m.boss?.state !== 'intro' && !!m.boss?.vulnerable);
  for (const c of b.chars.slice(b.chars.length - down)) m.slot(c).state = 'out';
  const from = m.stats.spawned; let most = 0; guard(b);
  b.run(WATCH, () => { most = Math.max(most, m.mobs.list.length); return false; });
  return { spawned: m.stats.spawned - from, most };
}

describe('Vượt ải đi một mình', () => {
  it('rồng ải 10: một người dụ được cả hai tay đập trúng hai phiến', () => {
    const b = new Bench('thuong', 3, { team: 1, dt: 1 / 30, standIn: true }), m = b.mode;
    m.jump(10, 'hac_long_dia_tam', 'boss');
    b.run(120, () => { guard(b); b.chars[0].health = 100; return (m.boss?.puzzle.s.step ?? 0) >= 1; });
    expect(m.boss!.puzzle.s.step).toBe(1);
  });
  it('trận boss vẫn ra quái con, tối đa 3 con cùng lúc', () => {
    const r = boss(1);
    expect(r.spawned).toBeGreaterThan(0);
    expect(r.most).toBeLessThanOrEqual(RULES.spawn.soloCap);
  });
  it('đội đông mà gục hết còn một người thì vẫn nhẹ tay như trước', () => { expect(boss(5, 4).spawned).toBe(0); });
  it('hiệp thường ra đủ quái rồi sang hiệp sau, không kẹt', () => {
    const b = new Bench('thuong', 3, { team: 1, dt: 1 / 30, standIn: true }), m = b.mode;
    m.jump(1, 'ty_rat', 'prep');
    b.run(300, () => { guard(b); b.chars[0].health = 100; return m.wave >= 1; });
    expect(m.wave).toBeGreaterThanOrEqual(1);
    expect(m.stats.spawned).toBeGreaterThan(RULES.spawn.soloCap);
  });
  it('đang đánh mà gục là hết lượt luôn, không sống lại', () => {
    const b = new Bench('thuong', 3, { team: 1, dt: 1 / 30 }), m = b.mode, c = b.chars[0];
    b.run(60, () => m.phase === 'wave');
    m.slot(c).guard = 0; m.hurt(c, 1e4, 'fall', c.pos); b.run(0.1);
    expect(m.phase).toBe('defeat'); expect(m.run.status).toBe('failed');
    b.run(8); expect(m.phase).toBe('over'); expect(m.standing(c)).toBe(false);
  });
  it('lượt lưu lúc đi một mình, nay có thêm bạn: người mới đứng cạnh, đủ máu và súng', () => {
    const one = new Bench('thuong', 3, { team: 1, dt: 1 / 30, standIn: true }).run(25);
    const two = new Bench('thuong', 3, { team: 2, dt: 1 / 30, standIn: true });
    two.mode.resume(one.mode.dump());
    const [a, c] = two.chars;
    expect(two.mode.standing(c)).toBe(true);
    expect(c.pos.distanceTo(a.pos)).toBeLessThan(2);
    expect(c.slots.primary).toBeTruthy();
    two.run(5);
  });
});
