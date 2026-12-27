// Cân bằng V4.2 (Diem_Nong_Dai_Dich_V4_2_Can_Bang.md mục 7). M1 và sàn tốc độ M2 cần chuyển động thật: scripts/infection-balance-check.mjs.
import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE_DEFAULT, BALANCE_IDS, balanceFlags, flag, HEROES, heroSpeed, INFECTION, PICKABLE, setBalance, setInfectionVersion, SUPPLY, V42, ZOMBIES, type ZombieId } from '../src/game/infection/config';
import { InfectionRules, levelFor, zombieMaxHp, type InfEvent, type InfSlot } from '../src/game/infection/rules';

const DT = 1 / 60, ids = Array.from({ length: 16 }, (_, i) => i + 1);
function rng(seed: number) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const POINTS = Array.from({ length: 24 }, (_, i) => ({ x: Math.floor(i / 4) * 20, y: 0, z: (i % 4) * 9, cluster: `c${Math.floor(i / 4)}` }));
function run(r: InfectionRules, seconds: number): InfEvent[] {
  const out: InfEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) { r.tick(DT); out.push(...r.drain()); }
  return out;
}
/** Vào vòng chính với đúng các cờ này, bỏ 3 giây biến đổi đầu vòng. */
function active(flags: string[], seed = 1) {
  setBalance(flags);
  const r = new InfectionRules(ids, rng(seed), POINTS);
  run(r, INFECTION.prepSeconds);
  for (const s of r.all()) s.turnUntil = 0;
  return r;
}
const of = (r: InfectionRules, role: string) => r.all().filter((s) => s.role === role);
const boss = (r: InfectionRules) => r.all().find((s) => s.boss)!;
const infect = (r: InfectionRules, z: InfSlot, n: number) => { for (const h of of(r, 'human').slice(0, n)) { r.claw(z.id, h.id); r.claw(z.id, h.id); h.turnUntil = 0; } };
const thin = (r: InfectionRules, left: number) => infect(r, boss(r), of(r, 'human').length - left);
afterEach(() => { setInfectionVersion('4.1.1'); setBalance(BALANCE_DEFAULT); });

describe('V4.2 — cờ', () => {
  it('mã lạ bị bỏ qua, luật V4 tắt mọi cờ', () => {
    setBalance(['M1', 'M99', 'M13']);
    expect(balanceFlags()).toEqual(['M1', 'M13']);
    setInfectionVersion('4');
    expect(BALANCE_IDS.some(flag)).toBe(false);
  });
});

describe('V4.2 — M2 Lưỡi Kiếm', () => {
  it('105% V, chém trúng 115% đúng 3 giây, trúng tiếp tính lại, Hero khác không đổi', () => {
    const r = active(['M2']);
    thin(r, 3); r.tick(DT);
    const [a, b] = of(r, 'human');
    r.chooseHero(a.id, 'blade'); r.chooseHero(b.id, 'guardian');
    expect(heroSpeed('blade', r.hasted(a.id))).toBe(1.05);
    r.bladeHit(a.id); r.bladeHit(b.id);
    expect([heroSpeed('blade', r.hasted(a.id)), r.hasted(b.id)]).toEqual([1.15, false]);
    run(r, 2); r.bladeHit(a.id); run(r, 2.9);
    expect(r.hasted(a.id)).toBe(true);
    run(r, 0.2);
    expect(r.hasted(a.id)).toBe(false);
    setBalance([]);
    expect(heroSpeed('blade')).toBe(HEROES.blade.speedMul);
  });
});

describe('V4.2 — M3 vây Hero', () => {
  it('zombie thường tối đa 2.400 trong mọi khoảng 1 giây, Quái Trùm tính đủ và không dùng chung trần', () => {
    const r = active(['M3']);
    thin(r, 3); r.tick(DT);
    const h = of(r, 'human')[0], [z1, z2] = of(r, 'zombie').filter((s) => !s.boss), hits: { t: number; d: number }[] = [];
    r.chooseHero(h.id, 'guardian');
    for (let i = 0; i < 240; i++) { r.tick(DT); if (i % 8 === 0) hits.push({ t: r.time, d: r.heroDamage(h.id, i % 16 ? z1.id : z2.id, 800) }); if (i === 60) expect(r.heroDamage(h.id, boss(r).id, 2200)).toBe(2200); }
    for (const x of hits) expect(hits.filter((y) => y.t >= x.t && y.t <= x.t + 1).reduce((a, y) => a + y.d, 0)).toBeLessThanOrEqual(V42.M3.cap);
    expect(hits.reduce((a, x) => a + x.d, 0)).toBeGreaterThanOrEqual(V42.M3.cap * 3);
  });
});

describe('V4.2 — M4 suất từng chủng', () => {
  /** Đang sống thì tính chủng đang mang, chờ hồi sinh thì tính chủng sắp ra. */
  const worn = (r: InfectionRules, c: ZombieId) => r.all().filter((s) => !s.boss && (s.role === 'zombie' ? s.cls : s.role === 'respawning' ? s.nextCls : '') === c).length;
  it('hai người giành suất Hắc Vụ cuối: một người được', () => {
    const r = active(['M4']), z = of(r, 'zombie').filter((s) => !s.boss);
    infect(r, boss(r), 1);
    const third = of(r, 'zombie').find((s) => !s.boss && !z.includes(s))!;
    expect(r.chooseClass(z[0].id, 'mist')).toBe(true);
    expect([r.chooseClass(z[1].id, 'mist'), r.chooseClass(third.id, 'mist')]).toEqual([true, false]);
    expect(r.freeClasses(third.id)).not.toContain('mist');
  });
  it('ai cũng muốn một chủng suốt cả trận: không chủng nào vượt giới hạn, bị loại thì trả suất', () => {
    for (const want of PICKABLE) {
      const r = active(['M4'], 3), rand = rng(9);
      for (const s of of(r, 'human')) r.chooseClass(s.id, want);   // nguyện vọng, chưa giữ suất
      while (of(r, 'human').length > 1) {
        infect(r, boss(r), 1);
        for (const s of of(r, 'zombie')) r.chooseClass(s.id, PICKABLE[Math.floor(rand() * PICKABLE.length)]);
        const v = of(r, 'zombie').filter((s) => !s.boss)[0];
        r.zombieDown(v.id, of(r, 'human')[0].id, 'gun'); run(r, 1);
        for (const c of PICKABLE) expect(worn(r, c), c).toBeLessThanOrEqual(V42.M4[c]);
      }
    }
    const r = active(['M4']), z = of(r, 'zombie').filter((s) => !s.boss);
    for (const s of z) r.chooseClass(s.id, 'healer');
    for (const s of z) { s.cls = s.nextCls; }
    r.zombieDown(z[0].id, of(r, 'human')[0].id, 'knife');
    expect(r.seats('healer')).toBe(1);
  });
});

describe('V4.2 — M5, M6 nhịp hồi', () => {
  it('hồi sinh 3 / 5 / 7 giây, chốt lúc bị hạ; dao kết liễu thì không hồi sinh', () => {
    const r = active(['M5']), wait = () => { const z = of(r, 'zombie').find((s) => !s.boss)!; r.zombieDown(z.id, of(r, 'human')[0].id, 'gun'); return Math.round(z.respawnAt - r.time); };
    expect(wait()).toBe(3);
    infect(r, boss(r), 1); expect(wait()).toBe(5);
    infect(r, boss(r), 5); expect(r.infectedLeft).toBe(9); expect(wait()).toBe(5);
    infect(r, boss(r), 1); expect(wait()).toBe(7);
    const z = of(r, 'zombie').find((s) => !s.boss)!;
    r.zombieDown(z.id, of(r, 'human')[0].id, 'knife');
    expect([z.role, z.respawnAt]).toEqual(['eliminated', 0]);
  });
  it('45 giây chưa lây ai: hồi chiêu còn lại × 0,7 đúng một lần, tắt ngay sau lần lây đầu', () => {
    const r = active(['M6']), z = boss(r), cd = ZOMBIES.boss.cooldown;
    run(r, 40); r.useSkill(z.id, 'E');
    const ready = z.readyE, ev = run(r, 6), on = ev.filter((e) => e.t === 'stall');
    expect(on).toEqual([{ t: 'stall', on: true }]);
    expect(z.readyE).toBeLessThan(ready);
    expect(ready - z.readyE).toBeCloseTo((cd - 5) * 0.3, 1);
    const kept = z.readyE; run(r, 3); expect(z.readyE).toBe(kept);
    run(r, 12); r.useSkill(z.id, 'E'); expect(z.readyE - r.time).toBeCloseTo(cd * 0.7, 5);
    const running = z.readyE; infect(r, z, 1);
    expect([r.stalled, z.readyE]).toEqual([false, running]);
  });
});

describe('V4.2 — M7, M8 pha Hero', () => {
  it('còn 120 giây thì rút còn 75, còn 40 giây thì giữ; hòm sau giờ kết thúc không tới', () => {
    for (const [left, want] of [[120, 75], [40, 40]]) {
      const r = active(['M7']);
      run(r, INFECTION.roundSeconds - left);
      const before = r.elapsed;
      thin(r, 3); r.tick(DT);
      expect(r.timeLeft).toBeCloseTo(want, 1);
      expect(r.elapsed).toBeCloseTo(before, 1);
      const at = r.elapsed, ev = run(r, want + 0.1), waves = ev.filter((e) => e.t === 'supplies').length;
      expect(waves).toBe(SUPPLY.at.filter((x) => x > at && x < at + want).length);
      expect([r.phase, r.supplies.length]).toEqual(['result', 0]);
    }
  });
  it('chỉ một người đủ điều kiện mới +25% máu', () => {
    for (const left of [1, 2]) {
      const r = active(['M8']);
      const kill = of(r, 'human').slice(left);
      for (const h of kill) { r.claw(boss(r).id, h.id); r.claw(boss(r).id, h.id); }
      r.tick(DT);
      const h = of(r, 'human')[0];
      r.chooseHero(h.id, 'guardian');
      expect(r.maxHp(h.id)).toBe(left === 1 ? 15000 : 12000);
    }
  });
});

describe('V4.2 — M9, M10, M11, M13', () => {
  it('M9: con vừa phá huyết thanh chưa lây được chính người đó trong 1,2 giây, con khác thì được', () => {
    const r = active(['M9']), [a, b] = of(r, 'zombie'), [v, w] = of(r, 'human');
    expect(r.claw(a.id, v.id)).toBe('serum'); expect(r.claw(a.id, w.id)).toBe('serum');
    run(r, 0.52); expect(r.claw(a.id, v.id)).toBe('none'); expect(r.claw(b.id, w.id)).toBe('infected');
    run(r, 0.7); expect(r.claw(a.id, v.id)).toBe('infected');
  });
  it('M10: lây 1, 3, 5 người lên cấp 2, 3, 4', () => {
    setBalance(['M10']);
    expect([0, 1, 2, 3, 4, 5].map(levelFor)).toEqual([1, 2, 2, 3, 3, 4]);
    expect([zombieMaxHp('mutant', 4), zombieMaxHp('boss', 4)]).toEqual([Math.round(ZOMBIES.mutant.hp * 1.6), Math.round(ZOMBIES.boss.hp * 1.3)]);
    setBalance([]); expect([levelFor(1), zombieMaxHp('mutant', 4)]).toEqual([2, ZOMBIES.mutant.hp * 2]);   // tắt cờ: cùng mốc lên cấp (người dùng chốt 2026-12-27), chỉ khác máu
  });
  it('M11: phá 3 huyết thanh, lây 3 người rồi thắng được 18 điểm', () => {
    const r = active(['M11']), [a, b] = of(r, 'zombie');
    infect(r, a, 3); thinBy(r, b);
    r.tick(DT);
    expect([r.winner, a.roundScore]).toEqual(['zombie', 18]);
  });
  it('M13: một hòm mỗi đợt', () => {
    const r = active(['M13']);
    run(r, SUPPLY.at[0] + 0.1);
    const h = of(r, 'human')[0], [x, y] = r.supplies;
    expect([r.takeSupply(h.id, x.id, false), r.takeSupply(h.id, x.id, true), r.takeSupply(h.id, y.id, true)]).toEqual([false, true, false]);
    run(r, 25);
    expect(r.takeSupply(h.id, r.supplies[0].id, true)).toBe(true);
  });
});
function thinBy(r: InfectionRules, z: InfSlot) { infect(r, z, of(r, 'human').length); }

describe('V4.2 — M12 luân phiên', () => {
  it.each([[9, [0, 5, 11, 0]], [12, [0, 0, 12, 4]]])('%i vòng: chia đều lượt, không ai hai vòng liên tiếp, mỗi vòng một Quái Trùm khác nhau, bù 2 điểm mỗi lần', (rounds, spread) => {
    for (let seed = 1; seed <= 200; seed++) {
      setBalance(['M12']);
      const r = new InfectionRules(ids, rng(seed), POINTS, rounds);
      let prev: number[] = [];
      for (let i = 0; i < rounds; i++) {
        const sel = run(r, INFECTION.prepSeconds + 0.1).find((e) => e.t === 'selected') as Extract<InfEvent, { t: 'selected' }>;
        expect(new Set(sel.zombies).size).toBe(INFECTION.initialZombies);
        expect(sel.zombies.some((x) => prev.includes(x))).toBe(false);
        for (const x of sel.zombies) expect(r.get(x).roundScore).toBe(V42.M12.bonus);
        prev = sel.zombies;
        r.timeLeft = 0.01; run(r, INFECTION.resultSeconds + 0.1);
      }
      expect([0, 1, 2, 3].map((n) => r.all().filter((s) => s.startedZombie === n).length)).toEqual(spread);
      expect(Math.max(...r.all().map((s) => s.startedBoss))).toBe(1);
    }
  });
});
