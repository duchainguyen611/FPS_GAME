import { describe, expect, it } from 'vitest';
import { HEROES, INFECTION, PICKABLE, SCORE, SUPPLY, ZOMBIES } from '../src/game/infection/config';
import { areOpponents, Match } from '../src/game/match';
import { pickZombieSpawn } from '../src/game/infection/spawns';
import { InfectionRules, levelFor, zombieMaxHp, type InfEvent } from '../src/game/infection/rules';

const DT = 1 / 60;
const ids = Array.from({ length: 16 }, (_, i) => i + 1);
function rng(seed: number) {
  let s = seed;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
const POINTS = Array.from({ length: 12 }, (_, i) => ({ x: i, y: 0, z: 0 }));
const make = (seed = 1, rounds?: number) => new InfectionRules(ids, rng(seed), POINTS, rounds);
function run(r: InfectionRules, seconds: number): InfEvent[] {
  const out: InfEvent[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) { r.tick(DT); out.push(...r.drain()); }
  return out;
}
const active = (seed = 1) => { const r = make(seed); run(r, INFECTION.prepSeconds); for (const s of r.all()) s.turnUntil = 0; return r; };   // bỏ 3 giây biến đổi đầu vòng, có test riêng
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
  it('tiến hoá ở 2/4/6 người, Boss có trần riêng, buff súng tối đa +100%', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 9].map(levelFor)).toEqual([1, 1, 2, 2, 3, 3, 4, 4]);
    expect(zombieMaxHp('mutant', 4)).toBe(9000);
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
  it('súng: hồi sinh sau 5 giây, giữ cấp và vai Boss; điểm tính một lần', () => {
    const r = active(), boss = r.all().find((s) => s.boss)!, [h, k] = of(r, 'human');
    boss.level = 3;
    expect(r.zombieDown(boss.id, h.id, 'gun', [k.id, h.id])).toBe(true);
    expect(r.zombieDown(boss.id, h.id, 'gun')).toBe(false);
    expect([h.score, k.score]).toEqual([SCORE.kill, SCORE.assist]);
    run(r, INFECTION.respawnSeconds - 0.1);
    expect(boss.role).toBe('respawning');
    run(r, 0.2);
    expect([boss.role, boss.boss, boss.level, boss.cls]).toEqual(['zombie', true, 3, 'boss']);
  });
  it('dao của người kết liễu: loại hẳn, +2 điểm; dao trong tay zombie khác hay Hero cầm súng thì không', () => {
    const r = active(), [a, b] = of(r, 'zombie'), h = of(r, 'human')[0];
    r.zombieDown(a.id, h.id, 'knife');
    expect([a.role, h.score, h.stats.permanent]).toEqual(['eliminated', SCORE.kill + SCORE.permanent, 1]);
    run(r, INFECTION.respawnSeconds + 0.1);
    expect(a.role).toBe('eliminated');
    r.zombieDown(b.id, of(r, 'zombie').find((s) => s !== b)!.id, 'knife');
    expect(b.role).toBe('respawning');
  });
  it('Hero kết liễu: loại hẳn kể cả Boss, +2 điểm; hết zombie thì người thắng ngay', () => {
    const r = active();
    thin(r, 3); run(r, DT);
    const hero = of(r, 'human')[0];
    expect(r.chooseHero(hero.id, 'blade')).toBe(true);
    run(r, INFECTION.turnSeconds);
    const before = hero.score;
    const zs = of(r, 'zombie');
    for (const z of zs) r.zombieDown(z.id, hero.id, 'hero');
    expect(hero.score - before).toBe(zs.length * (SCORE.kill + SCORE.permanent));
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
  it('còn 4 người chưa mở; còn 3 mở đúng một lần, bấm lúc nào cũng được tới khi bị nhiễm hoặc hết vòng', () => {
    const r = active();
    thin(r, 4);
    expect(run(r, 0.1).some((e) => e.t === 'offer')).toBe(false);
    thin(r, 3);
    const offers = run(r, 0.1).filter((e) => e.t === 'offer');
    expect(offers).toHaveLength(1);
    expect(of(r, 'human').every((s) => s.offer)).toBe(true);
    const more = run(r, 20);
    expect(more.some((e) => e.t === 'offer' || e.t === 'offerEnd')).toBe(false);
    const before = of(r, 'human').map((s) => s.id);
    thin(r, 2);
    expect(run(r, 6).some((e) => e.t === 'offer')).toBe(false);
    const lost = before.find((id) => r.get(id).role !== 'human')!;
    expect(r.get(lost).offer).toBe(false);   // đã thành zombie: hết quyền hoá Hero
    expect(r.chooseHero(lost, 'guardian')).toBe(false);
    expect(r.chooseHero(of(r, 'human')[0].id, 'guardian')).toBe(true);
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
    const [a, b, c] = of(r, 'human');
    expect(r.chooseHero(a.id, 'thần')).toBe(false);
    expect(r.chooseHero(a.id, 'guardian')).toBe(true);
    expect(r.chooseHero(a.id, 'blade')).toBe(false);
    expect(a.hero).toBe('guardian');
    const z = of(r, 'zombie')[0];
    r.claw(z.id, b.id); r.claw(z.id, b.id);
    expect(r.chooseHero(b.id, 'blade')).toBe(false);
    r.declineHero(c.id);
    expect(r.chooseHero(c.id, 'blade')).toBe(false);
    expect(r.all()).toHaveLength(16);
  });
  it('Hero 2500 máu, bị cào không nhiễm ngay, hết máu thành zombie thường, không có huyết thanh', () => {
    const r = active();
    thin(r, 2); r.tick(DT);
    const h = of(r, 'human')[0], z = of(r, 'zombie')[0];
    r.chooseHero(h.id, 'guardian');
    expect([r.maxHp(h.id), h.serum]).toEqual([HEROES.guardian.hp, false]);
    expect(r.claw(z.id, h.id)).toBe('hero');
    expect(r.heroDown(h.id, z.id)).toBe(true);
    expect(r.heroDown(h.id, z.id)).toBe(false);
    expect([h.role, h.boss]).toEqual(['zombie', false]);
  });
});

describe('Đại Dịch — hết vòng', () => {
  it('hết giờ còn người: người thắng, +5 sống sót +3 thắng', () => {
    const r = active(), h = of(r, 'human')[0];
    run(r, INFECTION.roundSeconds);
    expect([r.phase, r.winner, h.score]).toEqual(['result', 'human', SCORE.survive + SCORE.win]);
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
    expect(last.score).toBe(s0);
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
  it('hộp đạn đúng mốc 30/60/90/120/150, mỗi đợt 3 chỗ khác nhau, tồn tại 25 giây', () => {
    const r = active();
    const waves: number[] = [];
    let last = 0;
    for (let i = 0; i < 179 * 60; i++) {
      r.tick(DT);
      for (const e of r.drain()) if (e.t === 'supplies') {
        waves.push(Math.round(r.elapsed));
        expect(new Set(e.list.map((b) => b.x)).size).toBe(SUPPLY.perWave);
        last = r.time;
      }
      if (r.time - last > SUPPLY.life + 0.1) expect(r.supplies).toHaveLength(0);
    }
    expect(waves).toEqual([...SUPPLY.at]);
  });
  it('hai người tranh một hộp chỉ một người được; zombie và người đủ đạn không nhặt', () => {
    const r = active();
    run(r, 30.1);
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
