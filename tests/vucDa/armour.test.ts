import { describe, expect, it } from 'vitest';
import { BOSS_RULES } from '../../src/game/vucDa/config';
import { lureSpot, objective, plan } from '../../src/game/vucDa/guide';
import { PUZZLES } from '../../src/game/vucDa/puzzles';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

/** Người dùng 2026-12-29: "người làm boss lộ điểm yếu chứ không phải boss tự lộ điểm yếu"; 2027-01-02: "các điểm yếu hay nhiệm vụ bot làm cũng được nhé không bắt buộc tôi làm". */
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
describe('Vượt ải: đội phá giáp, boss không tự lộ điểm yếu', () => {
  it('pha nào cũng kết bằng việc của đội, không pha nào chỉ cần boss tự đánh trúng đạo cụ', () => {
    for (const k of BOSS_IDS) PUZZLES[k].forEach((z, i) => {
      expect(z.steps.some((q) => q.t !== 'bait'), `${k} pha ${i + 1}`).toBe(true);
      if (!(k === 'ngo' && i === 0)) expect(z.steps.at(-1)!.t, `${k} pha ${i + 1}`).not.toBe('bait');
    });
  });
  describe.each(BOSS_IDS)('%s', (kind) => {
    it.each(PHASES)('pha %i: người đứng yên thì bot tự phá, giáp vẫn mở và ghi công bot', (phase) => {
      const { b, boss, keep } = fight(kind, phase, { humans: 1 });
      b.run(SECS * 2, () => { keep(); return boss.opened > 0; });   // bot thỉnh thoảng chọn nhầm như người, phải đợi lượt sau
      expect(boss.opened).toBe(1);
      if (!(kind === 'ngo' && phase === 0)) expect(boss.puzzle.s.by).not.toBe(b.chars[0].id);
    });
    it.each(PHASES)('pha %i: có người cùng làm thì giáp mở', (phase) => {
      const { b, boss, keep } = fight(kind, phase, { standIn: true });
      b.run(SECS * 2, () => { keep(); return boss.opened > 0; });
      expect(boss.opened).toBeGreaterThan(0);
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
  it('bước mới hiện ra thì bot chờ người đọc xong rồi mới làm; người ra tay trước thì bot vào làm ngay', () => {
    const { b, m, boss, keep } = fight('mui', 1, { humans: 1 }), bot = b.chars[1], pz = boss.puzzle;
    b.run(40, () => { keep(); return pz.current?.t === 'shoot' && m.time - pz.s.from < 0.2; });
    expect(pz.mayWork(bot)).toBe(false); expect(pz.mayWork(b.chars[0])).toBe(true); expect(pz.shot('2A', 5, bot.id)).toBe(0);
    const from = pz.s.from; pz.s.from = m.time - BOSS_RULES.read; expect(pz.mayWork(bot)).toBe(true); pz.s.from = from; pz.s.hand = true; expect(pz.mayWork(bot)).toBe(true);
  });
  it('boss nhắm người mà người không dụ thì lượt sau nhắm bot', () => {
    const { b, m, boss } = fight('suu', 0, { humans: 1 }), p = b.chars[0], aim = () => boss['pick'](boss['baiters']())!.id;
    for (const c of b.chars) { boss['aimed'][c.id] = c === p ? -1e6 : m.time; m.slot(c).guard = 0; }
    boss.puzzle.s.misses = 0; expect(aim()).toBe(p.id);
    boss.puzzle.s.misses = 1; expect(aim()).not.toBe(p.id);
  });
  it('màn hình hiện đủ các bước, bước đang làm, và chỗ đứng cho người bị nhắm', () => {
    const { b, m, boss, keep } = fight('suu', 0, { humans: 1 }), p = b.chars[0];
    let ring = false;
    b.run(90, () => { keep(); ring ||= !!lureSpot(m, p); return ring; });
    expect(ring).toBe(true);
    expect(boss.target).toBe(p.id);
    expect(plan(m)!.rows.map((r) => r.st)).toEqual(['now', 'next']);
    expect(objective(m, p)).toContain('vòng xanh');
  });
});
