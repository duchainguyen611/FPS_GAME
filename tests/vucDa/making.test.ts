import { describe, expect, it } from 'vitest';
import { KEPT, LOOKS, MADE, RISE, stands } from '../../src/game/vucDa/devices';
import { PUZZLES } from '../../src/game/vucDa/puzzles';
import { VucDaMode } from '../../src/game/vucDa/mode';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

/** Người dùng 2027-01-02: "xem những thứ liên quan đến tương tác điểm yếu boss nếu là vật cứng ở map thì thôi còn không thì phải để boss làm ra chứ không tự hiện nhé". */
const tags = (kind: BossKind, made: boolean, phase?: number) => PUZZLES[kind].flatMap((q, i) => (phase === undefined || i === phase ? Object.entries(q.props).filter(([, p]) => !!MADE[p.look] === made).map(([t]) => t) : []));
function fight(kind: BossKind) {
  const b = new Bench('thuong', 5, { dt: 1 / 30 }), m = b.mode; m.jump(1, kind, 'boss'); b.run(30, () => !!m.boss && m.phase === 'boss');
  const boss = m.boss!, step = (s: number) => b.run(s, () => { for (const c of b.chars) if (m.standing(c)) c.health = m.maxHp; return false; });
  const reach = (phase: number) => { boss.hp = boss.max * [1, 0.6, 0.3][phase]; (boss as unknown as { due: boolean }).due = true; b.run(20, () => boss.phase === phase); };
  return { b, m, boss, step, reach, dev: (t: string) => m.devices.find((d) => d.tag === t) };
}
describe.each(BOSS_IDS)('đạo cụ của %s', (kind) => {
  it('máy móc của sân tới hình thái của nó mới trồi từ nền lên rồi đứng yên tới hết trận; đồ boss làm thì đợi boss ra tay', () => {
    const { m, boss, reach, step, dev } = fight(kind), first = new Set<string>();
    expect(m.filmDevices, 'phim ra mắt chưa có món nào').toHaveLength(0);
    for (const p of [0, 1, 2]) {
      if (p) { reach(p); expect(boss.phase).toBe(p); } else boss.skipIntro();
      for (const [t, q] of Object.entries(PUZZLES[kind][p].props)) {
        const d = dev(t)!; expect(d, t).toBeDefined();
        if (!first.has(t)) { expect(stands(d, m.time), `${t} đứng sẵn`).toBe(false); if (!MADE[q.look] || KEPT[q.look]) expect(d.up, t).toBeGreaterThan(m.time); else expect(d.up, t).toBeUndefined(); first.add(t); }
        expect(d.born !== undefined, t).toBe(!!MADE[q.look]); if (d.born !== undefined) { expect(d.born, t).toBeGreaterThan(m.time); if (d.up !== undefined && d.up > m.time) expect(d.born, 'boss gắn lên máy đã trồi xong').toBeGreaterThanOrEqual(d.up + RISE); }
      }
      for (let q = p + 1; q < 3; q++) for (const t of Object.keys(PUZZLES[kind][q].props)) if (!first.has(t)) expect(dev(t), `${t} hiện trước hình thái của nó`).toBeUndefined();
      step(2.9); for (const t of Object.keys(PUZZLES[kind][p].props)) expect(stands(dev(t)!, m.time), `${t} kịp đứng trước khi boss ra chiêu`).toBe(true);
      for (const t of tags(kind, false)) if (first.has(t)) expect(dev(t), `${t} biến mất ở hình thái ${p + 1}`).toBeDefined();
    }
  });
  it('mọi đạo cụ cùng đứng trên sân mà không chồng lên nhau', () => {
    const all = PUZZLES[kind].flatMap((q) => Object.entries(q.props)).filter(([t], i, l) => l.findIndex(([o]) => o === t) === i);
    for (const [i, [a, p]] of all.entries()) for (const [c, q] of all.slice(i + 1)) { if (LOOKS[p.look].y0 > 2.5 || LOOKS[q.look].y0 > 2.5) continue; expect(Math.hypot(p.x - q.x, p.y - q.y), `${a} và ${c}`).toBeGreaterThan(Math.max(LOOKS[p.look].solid, 0.4) + Math.max(LOOKS[q.look].solid, 0.4)); }
  });
});
const MAKERS = BOSS_IDS.flatMap((k) => [0, 1, 2].filter((p) => tags(k, true, p).length).map((p) => [k, p] as const));
it('máy khách nhận cùng mốc ra đời nên thấy cùng một cảnh', () => {
  const { b, m, boss, dev } = fight('than'), born = dev('1A')!.born!, far = new VucDaMode(new Bench('thuong', 5, { dt: 1 / 30 }), 'thuong', 5, true); boss.skipIntro(); const at = dev('1A')!.born!; expect(at).toBeLessThan(born); b.run(6, () => m.time >= at + 0.3); expect(dev('1B')!.up).toBeDefined();
  far.applyNet(JSON.parse(JSON.stringify(m.net()))); const d = far.devices.find((q) => q.tag === '1A')!;
  expect(far.time - d.born!).toBeCloseTo(m.time - at, 1); expect(far.boss!.making!.t).toBeCloseTo(boss.making!.t, 1); const g = far.devices.find((q) => q.tag === '1B')!; expect(g.born).toBeUndefined(); expect(far.time - g.up!).toBeCloseTo(m.time - dev('1B')!.up!, 1);
});
describe.each(MAKERS)('%s hình thái %i tự tay làm đạo cụ', (kind, phase) => {
  it('boss diễn đúng lúc món đó ra đời, hỏng rồi thì làm lại chứ không tự mọc', () => {
    const { b, m, boss, reach, dev } = fight(kind); boss.skipIntro(); if (phase) reach(phase);
    const mine = tags(kind, true, phase), born = Math.min(...mine.map((t) => dev(t)!.born!)); expect(boss.making).toBeNull();
    b.run(6, () => m.time >= born + 0.1); expect(boss.making!.t).toBeGreaterThan(0); expect(mine.some((t) => dev(t)!.x === boss.making!.x)).toBe(true);
    b.run(6, () => m.time >= born + 1.7); expect(boss.making).toBeNull(); for (const t of mine) expect(stands(dev(t)!, m.time)).toBe(true);
    for (const t of mine) dev(t)!.state = 'broken'; boss.puzzle.arm();
    for (const t of mine) { const d = dev(t)!; expect(d.born).toBeGreaterThan(m.time); if (!KEPT[d.look]) expect(stands(d, m.time)).toBe(false); }
    b.run(0.1); expect(boss.making!.t).toBeLessThan(0);
  });
});
