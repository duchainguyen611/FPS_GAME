import { describe, expect, it } from 'vitest';
import { lureSpot, objective, plan } from '../../src/game/vucDa/guide';
import { PUZZLES } from '../../src/game/vucDa/puzzles';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

/** Người dùng 2026-12-29: "người làm boss lộ điểm yếu chứ không phải boss tự lộ điểm yếu"; "bot phá cùng cũng được nhưng phải là người làm". */
const PHASES = [0, 1, 2] as const, SECS = 75;
/** Vào thẳng một pha của boss; cả đội bất tử, boss không tụt máu để pha đứng yên suốt lượt đo. */
function fight(kind: BossKind, phase: number, opts: { humans?: number; standIn?: boolean }, seed = 5) {
  const b = new Bench('thuong', seed, { ...opts, dt: 1 / 30 }), m = b.mode;
  m.jump(1, kind, 'boss');
  b.run(30, () => !!m.boss && m.phase === 'boss');
  const boss = m.boss!; boss.skipIntro();
  const keep = () => { for (const c of b.chars) if (m.standing(c)) c.health = m.maxHp; boss.hp = Math.max(boss.hp, boss.max * [0.9, 0.6, 0.3][phase]); };
  if (phase) { boss.hp = boss.max * [1, 0.6, 0.3][phase]; (boss as any).due = true; }
  b.run(12, () => { keep(); return boss.phase === phase && boss.state !== 'shift' && boss.state !== 'intro'; });
  expect(boss.phase).toBe(phase);
  return { b, m, boss, keep };
}
describe('Vượt ải: người phá giáp, boss không tự lộ điểm yếu', () => {
  it('pha nào cũng kết bằng việc của người chơi, không pha nào chỉ cần boss tự đánh trúng đạo cụ', () => {
    for (const k of BOSS_IDS) PUZZLES[k].forEach((z, i) => {
      expect(z.steps.some((q) => q.t !== 'bait'), `${k} pha ${i + 1}`).toBe(true);
      if (!(k === 'ngo' && i === 0)) expect(z.steps.at(-1)!.t, `${k} pha ${i + 1}`).not.toBe('bait');
    });
  });
  describe.each(BOSS_IDS)('%s', (kind) => {
    it.each(PHASES)('pha %i: người đứng yên thì giáp kín mãi dù bot vẫn đánh', (phase) => {
      const { b, boss, keep } = fight(kind, phase, { humans: 1 });
      b.run(SECS, () => { keep(); return boss.opened > 0; });
      expect(boss.opened).toBe(0);
    });
    it.each(PHASES)('pha %i: người ra tay thì giáp mở và ghi công người', (phase) => {
      const { b, m, boss, keep } = fight(kind, phase, { standIn: true });
      b.run(SECS * 2, () => { keep(); return boss.opened > 0; });
      expect(boss.opened).toBeGreaterThan(0);
      expect(boss.puzzle.s.by).toBe(m.standIn);
    });
  });
  it('không còn người thật thì bot tự phá', () => {
    const { b, boss, keep } = fight('suu', 1, {});
    b.run(SECS, () => { keep(); return boss.opened > 0; });
    expect(boss.opened).toBeGreaterThan(0);
  });
  it('người bắn trước một viên thì bot bắn theo tới khi vỡ, công vẫn là của người', () => {
    const { b, boss, keep } = fight('mui', 1, { humans: 1 }), me = b.chars[0].id;
    b.run(40, () => { keep(); return !!boss.puzzle.current && !boss.puzzle.s.wait && boss.puzzle.shot('2A', 5, me) > 0; });
    b.run(14, () => { keep(); return boss.opened > 0; });
    expect(boss.opened).toBe(1);
    expect(boss.puzzle.s.by).toBe(me);
  });
  it('màn hình hiện đủ các bước, bước đang làm, và chỗ đứng cho người bị nhắm', () => {
    const { b, m, boss, keep } = fight('suu', 0, { humans: 1 }), p = b.chars[0];
    let ring = false;
    b.run(20, () => { keep(); ring ||= !!lureSpot(m, p); return ring; });
    expect(ring).toBe(true);
    expect(boss.target).toBe(p.id);
    expect(plan(m)!.rows.map((r) => r.st)).toEqual(['now', 'next']);
    expect(objective(m, p)).toContain('vòng xanh');
  });
});
