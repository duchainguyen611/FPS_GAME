import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CHASE, HERO_HEAL, HERO_LIST, HEROES, INFECTION, KNOCKBACK, PARASITE, PICKABLE, REGEN, SCORE, setBalance, setInfectionVersion, SKILL, SUPPLY, ZOMBIES, infectionVersion } from '../src/game/infection/config';
import { areOpponents, Match } from '../src/game/match';
import { pickZombieSpawn } from '../src/game/infection/spawns';
import { InfectionRules, levelFor, zombieMaxHp, type InfEvent } from '../src/game/infection/rules';

beforeAll(() => setBalance([]));   // file này kiểm tra luật V4.1.1: tắt mọi cờ V4.2 (infectionBalance.test.ts)

const DT = 1 / 60;
const ids = Array.from({ length: 16 }, (_, i) => i + 1);
function rng(seed: number) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const POINTS = Array.from({ length: 24 }, (_, i) => ({ x: Math.floor(i / 4) * 20, y: 0, z: (i % 4) * 9, cluster: `c${Math.floor(i / 4)}` }));
const make = (seed = 1, rounds?: number) => new InfectionRules(ids, rng(seed), POINTS, rounds);
function run(r: InfectionRules, seconds: number): InfEvent[] {
  const out: InfEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) { r.tick(DT); out.push(...r.drain()); }
  return out;
}
const active = (seed = 1) => { const r = make(seed); run(r, INFECTION.prepSeconds); for (const s of r.all()) { s.turnUntil = 0; s.level = 1; s.infections = 0; } return r; };   // bỏ 3 giây biến đổi và cấp 2 sẵn có đầu vòng, có test riêng
const of = (r: InfectionRules, role: string) => r.all().filter((s) => s.role === role);
/** Lây tới khi còn `left` người. */
function thin(r: InfectionRules, left: number) {
  const z = of(r, 'zombie').find((s) => !r.turning(s.id))!.id;
  for (const h of of(r, 'human').slice(left)) { r.claw(z, h.id); r.claw(z, h.id); }
}

describe('Đại Dịch — mọi con người là đồng đội', () => {
  it('không phải đấu đơn: người với người là đồng đội, người với zombie là địch', () => {
    const m = new Match('defend', false, true, false, true);
    expect(m.ffa).toBe(false);
    const human = { id: 1, team: 'blue' as const }, mate = { id: 2, team: 'blue' as const }, zombie = { id: 3, team: 'orange' as const };
    expect(areOpponents(human, mate, m.ffa)).toBe(false);
    expect(areOpponents(human, zombie, m.ffa)).toBe(true);
    expect(areOpponents(zombie, { id: 4, team: 'orange' }, m.ffa)).toBe(false);
  });
});

describe('Đại Dịch — bắt đầu vòng', () => {
  it('20 giây chuẩn bị ai cũng là người, rồi đúng 1 Boss + 2 zombie, 180 giây', () => {
    const r = make();
    run(r, INFECTION.prepSeconds - 0.1);
    expect(r.phase).toBe('prep');
    expect(of(r, 'human')).toHaveLength(16);
    expect(r.all().every((s) => s.serum)).toBe(true);
    run(r, 0.1);
    expect(r.phase).toBe('active');
    expect(r.timeLeft).toBeCloseTo(INFECTION.roundSeconds, 1);
    expect(of(r, 'zombie')).toHaveLength(3);
    expect(r.all().filter((s) => s.boss)).toHaveLength(1);
    expect(of(r, 'zombie').every((s) => !s.serum)).toBe(true);
    expect(r.gunBuff).toBe(1);
  });
  it('tự biến hình đầu vòng vào thẳng cấp 2; bị lây hay hồi sinh thì cấp 1 (người dùng 2027-01-02)', () => {
    const r = make(); run(r, INFECTION.prepSeconds);
    const first = of(r, 'zombie');
    expect(first.map((z) => z.level)).toEqual([2, 2, 2]);
    for (const z of first) expect(r.maxHp(z.id)).toBe(zombieMaxHp(z.cls, 2));
    run(r, INFECTION.turnSeconds + 0.1);
    const [z] = first.filter((x) => !x.boss), h = of(r, 'human')[0];
    r.claw(z.id, h.id); r.claw(z.id, h.id);
    expect([h.role, h.level]).toEqual(['zombie', 1]);
    r.zombieDown(z.id, of(r, 'human')[0].id, 'gun');
    run(r, INFECTION.respawnSeconds + 0.1);
    expect([z.role, z.level, z.infections]).toEqual(['zombie', 1, 0]);
  });
  it('luân phiên: 5 vòng đầu không ai làm zombie ban đầu hai lần', () => {
    const r = make(7);
    for (let i = 0; i < 5; i++) { run(r, INFECTION.prepSeconds + 1); thin(r, 0); run(r, INFECTION.resultSeconds + 0.1); }
    expect(Math.max(...r.all().map((s) => s.startedZombie))).toBe(1);
  });
  it('cùng hạt giống ra cùng kết quả', () => {
    expect(of(active(5), 'zombie').map((s) => s.id)).toEqual(of(active(5), 'zombie').map((s) => s.id));
  });
});

describe('Đại Dịch — 3 giây chọn chủng khi vừa bị nhiễm', () => {
  const infected = () => { const r = active(), z = of(r, 'zombie')[0], h = of(r, 'human')[0]; r.claw(z.id, h.id); r.claw(z.id, h.id); r.drain(); return { r, h, z }; };
  it('đang biến đổi: thuộc phe zombie nhưng chưa cào, chưa dùng kỹ năng, không bị hạ', () => {
    const { r, h } = infected(), other = of(r, 'human')[0];
    expect([h.role, r.turning(h.id)]).toEqual(['zombie', true]);
    expect(r.claw(h.id, other.id)).toBe('none');
    expect(r.useSkill(h.id, 'E')).toBe(false);
    expect(r.zombieDown(h.id, other.id, 'gun')).toBe(false);
  });
  it('không chọn: đúng 3 giây sau hoá chủng mặc định', () => {
    const { r, h } = infected();
    expect(run(r, INFECTION.turnSeconds - 0.1).some((e) => e.t === 'turned')).toBe(false);
    expect(run(r, 0.2)).toContainEqual({ t: 'turned', id: h.id });
    expect(r.turning(h.id)).toBe(false);
  });
  it('vừa bị cào đã là zombie số 1, kể cả khi vòng trước chọn con khác', () => {
    const { r, h } = infected();
    expect(h.cls).toBe(PICKABLE[0]);
    r.chooseClass(h.id, 'ape');
    thin(r, 0);
    run(r, INFECTION.resultSeconds + 0.1);
    expect([h.role, h.cls, h.nextCls]).toEqual(['human', PICKABLE[0], PICKABLE[0]]);
  });
  it('chọn xong thì hoá ngay đúng chủng, cào được liền; chủng sai thì từ chối', () => {
    const { r, h } = infected();
    expect(r.chooseClass(h.id, 'boss')).toBe(false);
    expect(r.turning(h.id)).toBe(true);
    expect(r.chooseClass(h.id, 'ape')).toBe(true);
    expect([r.turning(h.id), h.cls]).toEqual([false, 'ape']);
    expect(r.claw(h.id, of(r, 'human')[0].id)).toBe('serum');
  });
  it('bị súng hạ: 5 giây hồi sinh, chọn chủng khác trong lúc chờ', () => {
    const r = active(), z = of(r, 'zombie').find((s) => !s.boss)!, h = of(r, 'human')[0];
    r.zombieDown(z.id, h.id, 'gun');
    expect(r.chooseClass(z.id, 'shade')).toBe(true);
    run(r, INFECTION.respawnSeconds - 0.1);
    expect(z.role).toBe('respawning');
    run(r, 0.2);
    expect([z.role, z.cls, r.turning(z.id)]).toEqual(['zombie', 'shade', false]);
  });
  it('vòng mới xoá hết trạng thái biến đổi; hai zombie thường đầu vòng cũng được chọn, Boss thì không', () => {
    const r = make(); run(r, INFECTION.prepSeconds);
    expect(of(r, 'zombie').map((s) => [s.boss, r.turning(s.id)]).sort()).toEqual([[false, true], [false, true], [true, false]]);
    thin(r, 0); run(r, INFECTION.resultSeconds + INFECTION.turnSeconds + 0.5);
    if (r.phase === 'prep') expect(r.all().every((s) => s.turnUntil === 0)).toBe(true);
  });
});

describe('Đại Dịch — lây nhiễm và huyết thanh', () => {
  it('đòn đầu mất huyết thanh, đòn sau mới nhiễm; phá huyết thanh không có điểm, không tiến hoá', () => {
    const r = active(), z = of(r, 'zombie')[0], h = of(r, 'human')[0];
    expect(r.claw(z.id, h.id)).toBe('serum');
    expect([z.score, z.infections, h.role, h.serum]).toEqual([0, 0, 'human', false]);
    expect(r.claw(z.id, h.id)).toBe('infected');
    expect([z.score, z.infections, h.role]).toEqual([SCORE.infect, 1, 'zombie']);
    expect(r.gunBuff).toBeCloseTo(1.1);
    expect(r.all()).toHaveLength(16);
  });
  it('không lây đồng đội, không lây lúc chuẩn bị hay hết vòng, người không cào được', () => {
    const p = make();
    expect(p.claw(1, 2)).toBe('none');
    const r = active(), [a, b] = of(r, 'zombie'), [h, h2] = of(r, 'human');
    expect(r.claw(a.id, b.id)).toBe('none');
    expect(r.claw(h.id, h2.id)).toBe('none');
  });
  it('tiến hoá ở 1/3/5 người, Boss có trần riêng, buff súng tối đa +100%', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(levelFor)).toEqual([1, 2, 2, 3, 3, 4, 4, 4]);
    expect(zombieMaxHp('mutant', 4)).toBe(10800);
    expect(zombieMaxHp('boss', 4)).toBe(15600);
    const r = active();
    thin(r, 1);
    expect(r.infectedCount).toBe(12);
    expect(r.gunBuff).toBe(2);
    expect(Math.max(...of(r, 'zombie').map((s) => s.level))).toBe(4);
  });
  it('chủng: chọn trước khi nhiễm thì dùng, không chọn được Boss', () => {
    const r = active(), z = of(r, 'zombie')[0], h = of(r, 'human')[0];
    expect(r.chooseClass(h.id, 'boss')).toBe(false);
    expect(r.chooseClass(h.id, 'xyz')).toBe(false);
    expect(r.chooseClass(h.id, 'ape')).toBe(true);
    r.claw(z.id, h.id); r.claw(z.id, h.id);
    expect(h.cls).toBe('ape');
    run(r, INFECTION.turnSeconds + 0.05);
    r.chooseClass(h.id, 'mist');
    expect(h.cls).toBe('ape');   // đang sống không đổi
    r.zombieDown(h.id, of(r, 'human')[0].id, 'gun');
    run(r, INFECTION.respawnSeconds + 0.05);
    expect([h.role, h.cls]).toEqual(['zombie', 'mist']);
  });
});

describe('Đại Dịch — hạ zombie', () => {
  it('súng: hồi sinh sau 5 giây, giữ vai Boss nhưng về cấp 1; điểm tính một lần', () => {
    const r = active(), boss = r.all().find((s) => s.boss)!, [h, k] = of(r, 'human');
    boss.level = 3; boss.infections = 5;
    expect(r.zombieDown(boss.id, h.id, 'gun', [k.id, h.id])).toBe(true);
    expect(r.zombieDown(boss.id, h.id, 'gun')).toBe(false);
    expect([h.score, k.score]).toEqual([SCORE.gunKill, 0]);   // V4.1.1: không còn điểm hỗ trợ
    run(r, INFECTION.respawnSeconds - 0.1);
    expect(boss.role).toBe('respawning');
    run(r, 0.2);
    expect([boss.role, boss.boss, boss.level, boss.infections, boss.cls]).toEqual(['zombie', true, 1, 0, 'boss']);
  });
  it('dao của người kết liễu: loại hẳn, đúng 2 điểm; dao trong tay zombie khác hay Hero cầm súng thì không', () => {
    const r = active(), [a, b] = of(r, 'zombie'), h = of(r, 'human')[0];
    r.zombieDown(a.id, h.id, 'knife');
    expect([a.role, h.score, h.stats.permanent]).toEqual(['eliminated', SCORE.knifeKill, 1]);
    run(r, INFECTION.respawnSeconds + 0.1);
    expect(a.role).toBe('eliminated');
    r.zombieDown(b.id, of(r, 'zombie').find((s) => s !== b)!.id, 'knife');
    expect(b.role).toBe('respawning');
  });
  it('Hero kết liễu: loại hẳn kể cả Boss, 2 điểm mỗi con, Boss 4 điểm; hết zombie thì người thắng ngay', () => {
    const r = active();
    thin(r, 3); run(r, DT);
    const hero = of(r, 'human')[0];
    expect(r.chooseHero(hero.id, 'blade')).toBe(true);
    run(r, INFECTION.turnSeconds);
    const before = hero.score;
    const zs = of(r, 'zombie');
    for (const z of zs) r.zombieDown(z.id, hero.id, 'hero');
    expect(hero.score - before).toBe((zs.length - 1) * SCORE.heroKill + SCORE.heroBossKill);
    r.tick(DT);
    expect([r.phase, r.winner]).toEqual(['result', 'human']);
  });
  it('súng của người thường kết liễu thì vẫn hồi sinh dù khai là Hero', () => {
    const r = active(), z = of(r, 'zombie')[0], h = of(r, 'human')[0];
    r.zombieDown(z.id, h.id, 'hero');
    expect(z.role).toBe('respawning');
  });
  it('zombie đang chờ hồi sinh vẫn tính là còn', () => {
    const r = active();
    for (const z of of(r, 'zombie')) r.zombieDown(z.id, of(r, 'human')[0].id, 'gun');
    r.tick(DT);
    expect(r.phase).toBe('active');
  });
});

describe('Đại Dịch — Hero', () => {
  it('còn 4 người chưa mở; còn 3 mở đúng một lần, giữ tới hết vòng, biến lúc nào cũng được', () => {
    const r = active();
    thin(r, 4);
    expect(run(r, 0.1).some((e) => e.t === 'offer')).toBe(false);
    thin(r, 3);
    const offers = run(r, 0.1).filter((e) => e.t === 'offer');
    expect(offers).toHaveLength(1);
    expect(of(r, 'human').every((s) => s.offer)).toBe(true);
    expect(run(r, 60).some((e) => e.t === 'offerEnd')).toBe(false);
    const [a, b] = of(r, 'human');
    expect(r.chooseHero(a.id, 'guardian')).toBe(true);
    expect(run(r, r.timeLeft - 0.5).some((e) => e.t === 'offerEnd')).toBe(false);
    expect(r.chooseHero(b.id, 'guardian')).toBe(true);   // sát giờ hết vòng vẫn biến được
    thin(r, 1);
    expect(run(r, 6).some((e) => e.t === 'offer')).toBe(false);   // không mở lại
  });
  it('thanh năng lượng đầy dần theo số người hoá zombie, đầy đúng lúc còn 3 người', () => {
    const r = active();
    expect(r.charge).toEqual({ now: INFECTION.players - r.survivors, full: 13 });
    thin(r, 4);
    run(r, 0.1);
    expect(r.charge.now).toBe(12);
    thin(r, 3);
    run(r, 0.1);
    expect(r.charge.now).toBe(13);
    r.chooseHero(of(r, 'human')[0].id, 'blade');
    expect(r.charge.now).toBe(13);
  });
  it('còn 0 người: kết thúc vòng, không có Hero', () => {
    const r = active();
    thin(r, 0); r.tick(DT);
    expect([r.phase, r.winner, r.heroOpened]).toEqual(['result', 'zombie', false]);
  });
  it('chưa mời, hero giả, spam, bị nhiễm trong cửa sổ: đều không biến hình', () => {
    const r = active();
    expect(r.chooseHero(of(r, 'human')[0].id, 'blade')).toBe(false);
    thin(r, 3); r.tick(DT);
    const [a, b] = of(r, 'human');
    expect(r.chooseHero(a.id, 'thần')).toBe(false);
    expect(r.chooseHero(a.id, 'guardian')).toBe(true);
    expect(r.chooseHero(a.id, 'blade')).toBe(false);
    expect(a.hero).toBe('guardian');
    const z = of(r, 'zombie')[0];
    r.claw(z.id, b.id); r.claw(z.id, b.id);
    expect(r.chooseHero(b.id, 'blade')).toBe(false);
    expect(r.all()).toHaveLength(16);
  });
  it('người bị loại chỉ cùng phe với phe của mình: zombie bị kết liễu với zombie, Hero ngã với người', () => {
    const r = active();
    thin(r, 3); r.tick(DT);
    const [h, mate] = of(r, 'human'), [z, dead] = of(r, 'zombie');
    r.chooseHero(h.id, 'blade'); r.heroDown(h.id, z.id);
    dead.role = 'eliminated';
    expect([r.sameSide(dead, z), r.sameSide(dead, mate), r.sameSide(h, mate), r.sameSide(h, z)]).toEqual([true, false, true, false]);
  });
  it('17+18: Hero hết máu bị loại, giữ phe người; bên hạ được 3 điểm đúng một lần, không thêm lượt lây', () => {
    for (const hero of HERO_LIST) for (const byBoss of [true, false]) {
      const r = active();
      thin(r, 3); r.tick(DT);
      const h = of(r, 'human')[0], z = of(r, 'zombie').find((s) => s.boss === byBoss)!;
      r.chooseHero(h.id, hero);
      expect([r.maxHp(h.id), h.serum]).toEqual([HEROES[hero].hp, false]);
      expect(r.claw(z.id, h.id)).toBe('hero');
      const before = { score: z.score, kills: z.stats.zombieKills, inf: z.infections, zombies: r.infectedLeft, count: r.infectedCount };
      expect(r.heroDown(h.id, z.id)).toBe(true);
      expect(r.heroDown(h.id, z.id)).toBe(false);
      expect([h.role, r.isZombieSide(h), r.fallen(h), h.hero]).toEqual(['eliminated', false, true, hero]);
      expect({ score: z.score, kills: z.stats.zombieKills, inf: z.infections, zombies: r.infectedLeft, count: r.infectedCount }).toEqual({ ...before, score: before.score + SCORE.heroDown, kills: before.kills + 1 });
      run(r, 6);
      expect([h.role, h.offer, r.chooseHero(h.id, hero), r.chooseClass(h.id, 'ape')]).toEqual(['eliminated', false, false, false]);
      thin(r, 0); run(r, INFECTION.resultSeconds + 0.1);
      expect([h.role, h.serum, h.hero]).toEqual(['human', true, null]);
    }
  });
  it('08: chọn trùng được, tối đa ba Hero kể cả đã ngã, giữ 16 chỗ', () => {
    const r = active();
    thin(r, 3); r.tick(DT);
    const hs = of(r, 'human');
    for (const h of hs) expect(r.chooseHero(h.id, 'thunder')).toBe(true);
    r.heroDown(hs[0].id, of(r, 'zombie')[0].id);
    expect([r.survivors, r.all().length, HERO_LIST.length]).toEqual([2, 16, 3]);
  });
  it('19: Hero cuối ngã khi còn người thường thì đánh tiếp; không còn ai thì zombie thắng dù chỉ còn con chờ hồi sinh', () => {
    const r = active();
    thin(r, 2); r.tick(DT);
    const [h, last] = of(r, 'human'), z = of(r, 'zombie')[0];
    r.chooseHero(h.id, 'blade'); r.heroDown(h.id, z.id); r.tick(DT);
    expect(r.phase).toBe('active');
    r.chooseHero(last.id, 'blade');
    for (const o of of(r, 'zombie').slice(1)) r.zombieDown(o.id, last.id, 'hero');
    r.zombieDown(z.id, null, 'gun');
    r.heroDown(last.id, z.id); r.tick(DT);
    expect([r.phase, r.winner]).toEqual(['result', 'zombie']);
  });
  it('10+20: hạ ba con cùng nhịp hồi một lần mức lớn nhất, 8 điểm; Hero đã ngã thì không hồi, giữ điểm hạ', () => {
    const kill3 = (dead: boolean) => {
      const r = active();
      thin(r, 3); r.tick(DT);
      const h = of(r, 'human')[0], boss = of(r, 'zombie').find((s) => s.boss)!, two = of(r, 'zombie').filter((s) => !s.boss && !r.turning(s.id)).slice(0, 2);
      r.chooseHero(h.id, 'guardian');
      const s0 = h.score, k0 = h.stats.zombieKills;
      if (dead) r.heroDown(h.id, boss.id);
      for (const z of [...two, boss]) r.zombieDown(z.id, h.id, 'hero');
      return { points: h.score - s0, kills: h.stats.zombieKills - k0, heals: r.heroHeals(), h };
    };
    const a = kill3(false), b = kill3(true);
    expect([a.points, a.kills, a.heals]).toEqual([8, 3, [{ id: a.h.id, hp: HERO_HEAL.boss }]]);
    expect([b.points, b.kills, b.heals]).toEqual([8, 3, []]);
  });
});

describe('Đại Dịch V4.1.1 — hỗ trợ đầu vòng, hồi tĩnh, điểm sát thương', () => {
  it('03: hàng hỗ trợ theo số người nhiễm, tắt hẳn khi lần đầu còn 3 người', () => {
    const r = active(), at = () => r.tier?.gun ?? null;
    expect(at()).toBe(CHASE.tiers[0].gun);
    thin(r, 12); expect(at()).toBe(CHASE.tiers[1].gun);
    thin(r, 10); expect(at()).toBe(CHASE.tiers[2].gun);
    thin(r, 3); r.tick(DT);
    expect(r.tier).toBeNull();
  });
  it('đạn luôn đẩy lùi: không mức nào, kỹ năng nào giảm quá nửa; bám đuổi chỉ nhanh hơn người một chút', () => {
    for (const t of CHASE.tiers) { expect(t.push).toBe(1); expect(t.floor).toBeGreaterThan(1); expect(t.floor).toBeLessThanOrEqual(1.1); }
    for (const z of Object.values(ZOMBIES)) expect(z.mods?.push ?? 1, z.id).toBeGreaterThanOrEqual(0.5);
  });
  it('05: đứng yên đủ 3 giây mới hồi, trúng đúng giây 3 thì đợi tới giây 6, không vượt trần', () => {
    const r = active(), z = of(r, 'zombie').find((s) => s.boss)!, max = r.maxHp(z.id);
    let hp = max - 2500, first = 0;
    const step = (hitAt = -1) => { const t0 = r.time; for (let i = 1; i <= 60 * 8; i++) { r.tick(DT); if (Math.abs(r.time - t0 - hitAt) < DT / 2) r.interrupt(z.id); const add = r.regen(z.id, true, hp); if (add && !first) first = r.time - t0; hp += add; } };
    r.regen(z.id, true, hp);
    step();
    expect(first).toBeGreaterThan(REGEN.wait - 0.001); expect(first).toBeLessThan(REGEN.wait + 0.05);
    expect(hp).toBe(max);
    hp = max - 2500; first = 0; z.regenAt = 0; r.regen(z.id, true, hp);
    step(REGEN.wait);
    expect(first).toBeGreaterThan(2 * REGEN.wait - 0.05); expect(first).toBeLessThan(2 * REGEN.wait + 0.05);
    expect(r.regen(z.id, false, hp - 100)).toBe(0);
    expect(z.regenAt).toBe(0);   // nhúc nhích là đếm lại
  });
  it('11: 900 máu dư, viên 800 vào con còn 120 máu: +1 sát thương, +1 kết liễu, dư 20', () => {
    const r = active(), h = of(r, 'human')[0], z = of(r, 'zombie')[0];
    expect(r.dealt(h.id, 900)).toBe(0);
    expect([h.score, h.damageLeft]).toEqual([0, 900]);
    expect(r.dealt(h.id, 120)).toBe(1);
    r.zombieDown(z.id, h.id, 'gun'); r.zombieDown(z.id, h.id, 'gun');
    expect([h.score, h.damageLeft, h.stats.zombieKills]).toEqual([2, 20, 1]);
  });
  it('chỉ báo điểm khi Chiến Binh vượt mốc, gồm cả nhiều mốc trong một đòn', () => {
    const r = active(), [h, other] = of(r, 'human'), z = of(r, 'zombie')[0];
    expect(r.dealt(h.id, 999)).toBe(0);
    expect(r.dealt(other.id, 1)).toBe(0);
    expect(r.dealt(h.id, 1)).toBe(1);
    expect(r.dealt(h.id, 2375)).toBe(2);
    expect([h.score, h.roundScore, h.damageLeft]).toEqual([3, 3, 375]);
    expect(r.dealt(z.id, 1200)).toBe(0);
    other.role = 'hero';
    expect(r.dealt(other.id, 2800)).toBe(0);
    expect(make().dealt(h.id, 1000)).toBe(0);
  });
  it('12: súng / đầu / lựu chờ 5 giây; dao và Hero loại hẳn', () => {
    const r = active(), h = of(r, 'human')[0], [a, b] = of(r, 'zombie');
    r.zombieDown(a.id, h.id, 'gun'); r.zombieDown(b.id, h.id, 'knife');
    expect([a.role, b.role, h.score]).toEqual(['respawning', 'eliminated', SCORE.gunKill + SCORE.knifeKill]);
  });
});

describe('Đại Dịch V4.1.1 — bom ký sinh', () => {
  const setup = () => { const r = active(), z = of(r, 'zombie')[0], [h, a] = of(r, 'human'); return { r, z, h, a }; };
  it('06: còn liều thì chặn, hết liều thì 5 giây sau hoá zombie, ghi một lượt lây', () => {
    const { r, z, h } = setup();
    expect(r.expose(z.id, h.id)).toBe('serum');
    expect(r.expose(z.id, h.id)).toBe('none');   // đang miễn nhiễm
    run(r, PARASITE.immune + 0.05);
    expect(r.expose(z.id, h.id)).toBe('mark');
    run(r, PARASITE.seconds - 0.05);
    expect(h.role).toBe('human');
    const ev = run(r, 0.1).filter((e) => e.t === 'infected');
    expect(ev).toHaveLength(1);
    expect([h.role, z.infections, r.infectedCount]).toEqual(['zombie', 1, 1]);
  });
  it('06: bị cào trước khi hết giờ thì chỉ tính một lần lây', () => {
    const { r, z, h } = setup();
    h.serum = false; r.expose(z.id, h.id); r.claw(z.id, h.id);
    expect(run(r, PARASITE.seconds + 1).filter((e) => e.t === 'infected')).toHaveLength(1);
    expect([z.infections, r.infectedCount]).toEqual([1, 1]);
  });
  it('06: ba phát súng khác nhau gỡ được, nhiều viên của một phát tính một; tự mình (súng, lựu) không gỡ được, lựu đồng đội thì được; không có điểm', () => {
    const { r, z, h, a } = setup();
    h.serum = false; r.expose(z.id, h.id);
    expect([r.rescueHit(h.id, a.id, 1), r.rescueHit(h.id, a.id, 1), r.rescueHit(h.id, h.id, 2)]).toEqual([true, false, false]);
    r.rescueHit(h.id, a.id, 2); r.rescueHit(h.id, a.id, 3);
    expect([r.marked(h.id), a.score]).toEqual([false, 0]);
    a.serum = false; r.expose(z.id, a.id);
    expect([r.rescueHit(a.id, a.id, 9), r.cleanse(a.id, a.id), r.marked(a.id)]).toEqual([false, false, true]);
    expect([r.cleanse(a.id, h.id), r.marked(a.id)]).toEqual([true, false]);
  });
});

describe('Đại Dịch — dính ký sinh rồi biến Chiến Giáp (người dùng 2026-12-28)', () => {
  it('còn dấu vẫn biến được, biến xong hết dấu và không hoá quái vật nữa', () => {
    const r = active(), z = of(r, 'zombie')[0];
    thin(r, 2); r.tick(DT);
    const h = of(r, 'human')[0];
    h.serum = false; r.expose(z.id, h.id);
    expect([r.marked(h.id), h.offer, r.chooseHero(h.id, 'blade'), r.marked(h.id)]).toEqual([true, true, true, false]);
    run(r, PARASITE.seconds + 1);
    expect(h.role).toBe('hero');
  });
});

describe('Đại Dịch — hết vòng', () => {
  it('hết giờ còn người: người thắng, người còn sống +2', () => {
    const r = active(), h = of(r, 'human')[0];
    run(r, INFECTION.roundSeconds);
    expect([r.phase, r.winner, h.score]).toEqual(['result', 'human', SCORE.surviveWin]);
  });
  it('nhiễm người cuối đúng nhịp hết giờ: zombie thắng', () => {
    const r = active();
    r.timeLeft = DT / 2;
    thin(r, 0); r.tick(DT);
    expect(r.winner).toBe('zombie');
  });
  it('hai phe cùng hết trong một nhịp: hoà, không ai được điểm thắng', () => {
    const r = active();
    thin(r, 1); r.tick(DT);
    const h = of(r, 'human')[0];
    r.chooseHero(h.id, 'guardian');
    run(r, INFECTION.turnSeconds);
    for (const z of of(r, 'zombie').slice(1)) r.zombieDown(z.id, h.id, 'hero');
    const last = of(r, 'zombie')[0], s0 = last.score;
    r.zombieDown(last.id, h.id, 'hero');
    r.heroDown(h.id, last.id);
    h.role = 'eliminated';   // cùng nhịp
    r.tick(DT);
    expect(r.winner).toBe('draw');
    expect(last.score).toBe(s0 + SCORE.heroDown);   // điểm hạ Hero, không có thưởng thắng
  });
  it('vòng sau xoá sạch: vai, cấp, buff, Hero, huyết thanh cấp lại', () => {
    const r = active();
    thin(r, 2); r.tick(DT); r.chooseHero(of(r, 'human')[0].id, 'blade');
    thin(r, 0); r.heroDown(of(r, 'hero')[0].id, of(r, 'zombie')[0].id);
    r.tick(DT);
    run(r, INFECTION.resultSeconds + 0.05);
    expect([r.phase, r.round, r.gunBuff, r.heroOpened]).toEqual(['prep', 2, 1, false]);
    expect(r.all().every((s) => s.role === 'human' && s.serum && s.level === 1 && !s.boss && !s.hero && s.readyE === 0)).toBe(true);
  });
  it('đủ số vòng thì kết thúc trận đúng một lần, xếp hạng theo điểm', () => {
    const r = make(3, 2), all: InfEvent[] = [];
    for (let i = 0; i < 2; i++) { all.push(...run(r, INFECTION.prepSeconds + 0.1)); thin(r, 0); all.push(...run(r, INFECTION.resultSeconds + 0.1)); }
    all.push(...run(r, 30));
    expect(all.filter((e) => e.t === 'over')).toHaveLength(1);
    const scores = r.ranking().map((id) => r.get(id).score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
});

describe('Đại Dịch — kỹ năng và tiếp tế', () => {
  it('kỹ năng dùng ngay cấp 1, hồi chiêu đúng bảng, lên cấp không đặt lại hồi chiêu', () => {
    const r = active(), z = of(r, 'zombie').find((s) => !s.boss)!;
    expect(r.useSkill(z.id, 'E')).toBe(true);
    expect(r.useSkill(z.id, 'E')).toBe(false);
    expect(r.useSkill(z.id, 'Q')).toBe(false);
    const ready = z.readyE;
    for (const h of of(r, 'human').slice(0, 2)) { r.claw(z.id, h.id); r.claw(z.id, h.id); }
    expect([z.level, z.readyE]).toEqual([2, ready]);
    run(r, ZOMBIES[z.cls].cooldown + 0.05);
    expect(r.useSkill(z.id, 'E')).toBe(true);
    expect(r.useSkill(of(r, 'human')[0].id, 'E')).toBe(false);
  });
  it('13+14: hòm đúng mốc 25/50/…/150, mỗi đợt 10 chỗ khác nhau trong 5 cụm × 2, 60 mã khác nhau, giây 175 còn 0', () => {
    const r = active();
    const waves: number[] = [], boxIds = new Set<number>();
    let last = 0;
    for (let i = 0; i < 179 * 60; i++) {
      r.tick(DT);
      for (const e of r.drain()) if (e.t === 'supplies') {
        waves.push(Math.round(r.elapsed));
        expect(new Set(e.list.map((b) => `${b.x},${b.z}`)).size).toBe(SUPPLY.perWave);
        const per = e.list.map((b) => b.x / 20);
        for (const k of new Set(per)) expect(per.filter((x) => x === k)).toHaveLength(SUPPLY.perCluster);
        for (const b of e.list) boxIds.add(b.id);
        last = r.time;
      }
      if (r.time - last > SUPPLY.life + 0.1) expect(r.supplies).toHaveLength(0);
      expect(r.supplies.length).toBeLessThanOrEqual(SUPPLY.perWave);
    }
    expect(boxIds.size).toBe(60);
    expect(r.supplies).toHaveLength(0);
    expect(waves).toEqual([...SUPPLY.at]);
  });
  it('hai người tranh một hộp chỉ một người được; zombie và người đủ đạn không nhặt', () => {
    const r = active();
    run(r, SUPPLY.at[0] + 0.1);
    const box = r.supplies[0].id, [a, b] = of(r, 'human'), z = of(r, 'zombie')[0];
    expect(r.takeSupply(z.id, box, true)).toBe(false);
    expect(r.takeSupply(a.id, box, false)).toBe(false);
    expect(r.takeSupply(a.id, box, true)).toBe(true);
    expect(r.takeSupply(b.id, box, true)).toBe(false);
  });
  it('có đủ 7 chủng chọn được + Boss', () => { expect(PICKABLE).toHaveLength(7); expect(Object.keys(ZOMBIES)).toHaveLength(8); });
});

describe('Đại Dịch — chỗ zombie hồi sinh', () => {
  const pts = [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 0, z: 40 }, { x: 40, z: 40 }], hidden = () => false;
  const spread = (humans: { x: number; z: number }[], seen: (p: { x: number; z: number }) => boolean = hidden, mates: { x: number; z: number }[] = []) =>
    new Set(Array.from({ length: 40 }, (_, i) => pts.indexOf(pickZombieSpawn(pts, humans, mates, seen, () => i / 40))));
  it('ngẫu nhiên trong các điểm cố định đạt điều kiện, không ở sát người', () => {
    expect([...spread([{ x: 3, z: 3 }])].sort()).toEqual([1, 2, 3]);
  });
  it('tránh điểm người đang nhìn thấy và điểm có zombie đứng', () => {
    expect([...spread([{ x: 3, z: 3 }], (p) => p.x === 40, [])]).toEqual([2]);
    expect([...spread([{ x: 3, z: 3 }], hidden, [{ x: 0, z: 40 }])].sort()).toEqual([1, 3]);
  });
  it('tránh chỗ người tụ đông dù còn đủ xa từng người', () => {
    const crowd = [{ x: 20, z: 4 }, { x: 20, z: 3 }, { x: 20, z: 2 }];
    expect([...spread(crowd)].sort()).toEqual([2, 3]);
  });
  it('người ở khắp nơi: vẫn có chỗ, chọn điểm xa người nhất', () => {
    expect([...spread([{ x: 1, z: 0 }, { x: 39, z: 0 }, { x: 0, z: 39 }, { x: 30, z: 40 }])]).toEqual([3]);
  });
});

describe('Đại Dịch — quay lại V4 theo trận (16)', () => {
  afterEach(() => setInfectionVersion('4.1.1'));
  it('bật V4 rồi tắt: số của V4 đúng, trở về không sót khoá nào', () => {
    const before = JSON.stringify([KNOCKBACK, INFECTION, ZOMBIES, HEROES, HERO_LIST, SCORE, SUPPLY, CHASE, REGEN, SKILL]);
    setInfectionVersion('4');
    expect([infectionVersion(), HEROES.guardian.hp, HERO_LIST.length, SUPPLY.perWave, SCORE.damagePer, REGEN.hp, ZOMBIES.healer.kind, INFECTION.heroDeath]).toEqual(['4', 2500, 2, 3, 0, 0, 'heal', 'infect']);
    setInfectionVersion('4.1.1');
    expect(JSON.stringify([KNOCKBACK, INFECTION, ZOMBIES, HEROES, HERO_LIST, SCORE, SUPPLY, CHASE, REGEN, SKILL])).toBe(before);
  });
  it('V4: Hero hết máu hoá zombie, cửa sổ Hero mở tới hết vòng', () => {
    setInfectionVersion('4');
    const r = active();
    thin(r, 3); run(r, 20);
    const h = of(r, 'human')[0];
    expect(r.chooseHero(h.id, 'thunder')).toBe(false);
    expect(r.chooseHero(h.id, 'blade')).toBe(true);
    r.heroDown(h.id, of(r, 'zombie')[0].id);
    expect(h.role).toBe('zombie');
  });
  it('vóc dáng và màu nhận diện 8 quái vật đúng số đã chốt (Quái Trùm to hơn theo ý người dùng 2026-12-26)', () => {
    expect(Object.values(ZOMBIES).map((z) => [z.id, z.hp, z.look.scale, z.look.skin, z.look.glow])).toMatchSnapshot();
  });
});
