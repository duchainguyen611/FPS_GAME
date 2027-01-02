import { describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import type { BotWorld } from '../src/ai/types';
import { CORE_LEAD } from '../src/ai/config';
import { radioVi } from '../src/ai/radioVi';
import { Character } from '../src/game/character';
import type { SiteId } from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';

// Người dùng 2027-01-02: "tự nhiên có 1 đồng đội đứng im". Bot được giao đi nhặt Lõi Nóng mà người chơi nhặt trước thì giữ
// mãi việc cũ và đứng im ở chỗ lõi rơi.
const { map, nav } = prepareMap('hue');

function setup() {
  const brain = new TeamBrain('blue', map);
  const spawn = map.spawns.attack[0];
  const person = new Character('Bạn', 'blue', true, 500);
  const team = [0, 1, 2, 3].map((i) => new Character(`c${i}`, 'blue', false, 501 + i));
  const enemies = [0, 1, 2, 3, 4].map((i) => new Character(`t${i}`, 'orange', false, 510 + i));
  for (const c of [person, ...team]) { c.prepareRound('attack', false); c.pos.set(spawn.x, spawn.y ?? 0, spawn.z); }
  enemies.forEach((c, i) => { const q = map.spawns.defend[i]; c.prepareRound('defend', false); c.pos.set(q.x, q.y ?? 0, q.z); });
  const bots = team.map((c) => new Bot(c, 'normal', brain));
  brain.newRound('attack', bots, person);
  const core = { state: 'dropped' as string, carrier: null as Character | null, pos: new Vector3(spawn.x + 1, spawn.y ?? 0, spawn.z), site: null, defuser: null };
  const w = {
    time: 20, boxes: map.boxes, nav, map, chars: [person, ...team, ...enemies], sounds: [], phase: 'live', roundElapsed: 1, timeLeft: 108, bombTimeLeft: 0,
    bomb: core, items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
    throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
  } as unknown as BotWorld;
  /** Một nhịp nghĩ của đội. */
  const think = () => { w.time += 0.6; w.roundElapsed += 0.6; brain.update(w, bots, person); };
  const job = (c: Character) => brain.assignments.get(c.id)!;
  const fetcher = () => team.find((c) => job(c)?.kind === 'fetchBomb');
  const take = (c: Character) => { core.state = 'carried'; core.carrier = c; c.slots.bomb = {} as never; };
  return { brain, bots, w, person, team, core, think, job, fetcher, take };
}

describe('lõi rơi, một bot được giao đi nhặt', () => {
  it('người chơi nhặt trước: bot đó về đánh cùng đội, cùng khu, có đường để đi', () => {
    const { brain, person, think, job, fetcher, take } = setup();
    think();
    const f = fetcher()!;
    expect(f).toBeDefined();
    take(person);
    think();
    expect(job(f)).toMatchObject({ kind: 'attack', site: brain.plan, wait: true });
    expect(job(f).route.length).toBeGreaterThan(0);
    expect(job(f).plant).toBeFalsy();
  });

  it('bot khác nhặt trước: bot đó cũng được thả việc, người nhặt thì đi đặt', () => {
    const { team, think, job, fetcher, take } = setup();
    think();
    const f = fetcher()!, other = team.find((c) => c !== f)!;
    take(other);
    think();
    expect(fetcher()).toBeUndefined();
    expect(job(f).kind).toBe('attack');
    expect(job(other)).toMatchObject({ kind: 'attack', plant: true });
  });

  it('bot làm rơi rồi tự nhặt lại lõi của mình vẫn đi đặt', () => {
    const { team, core, think, job, fetcher, take } = setup();
    take(team[0]);
    think();
    expect(job(team[0]).plant).toBe(true);
    core.state = 'dropped'; core.carrier = null; team[0].slots.bomb = undefined as never;
    for (const c of team.slice(1)) c.pos.x += 8;   // team[0] đứng gần lõi nhất
    think();
    expect(fetcher()).toBe(team[0]);
    take(team[0]);
    think();
    expect(job(team[0])).toMatchObject({ kind: 'attack', plant: true });
  });

  it('chưa ai nhặt thì vẫn giữ việc đi nhặt', () => {
    const { think, fetcher } = setup();
    think();
    const f = fetcher();
    think(); think();
    expect(fetcher()).toBe(f);
  });
});

describe('lõi nằm trên cầu, ban công', () => {
  it('bot chạy tới đúng tầng có lõi, không đứng dưới gầm', () => {
    const { map: pb, nav: net } = prepareMap('da_nang');
    const at = { x: -6.5, y: 4, z: -3.5 };   // mặt cầu giữa Phố Biển, dưới là mặt đường cao 1,5 m
    const from = pb.spawns.attack[0];
    expect(net.findPath(from.x, from.z, at.x, at.z, from.y ?? 0)!.at(-1)!.y).toBeLessThan(at.y - 1.6);
    expect(net.findPath(from.x, from.z, at.x, at.z, from.y ?? 0, at.y)!.at(-1)!.y).toBeCloseTo(at.y, 0);
  });

  it('việc đi nhặt có ghi độ cao của lõi', () => {
    const { core, think, job, fetcher } = setup();
    core.pos.y = 2.5;
    think();
    expect(job(fetcher()!).goal.y).toBe(2.5);
  });
});

describe('người chơi cầm lõi', () => {
  /** Đội đã chốt khu `brain.plan`, người chơi cầm lõi tới điểm tập kết của khu khác. */
  function carry(elapsed: number) {
    const s = setup();
    s.take(s.person);
    s.think();
    s.w.roundElapsed = elapsed; s.w.timeLeft = 108 - elapsed;
    const other = (Object.keys(map.siteCenters) as SiteId[]).find((k) => k !== s.brain.plan)!;
    const walkTo = (k: SiteId) => { const q = map.routes[k][0].at(-1)!; s.person.pos.set(q.x, q.y ?? 0, q.z); };
    return { ...s, other, walkTo };
  }

  it('đổi ý đi khu khác sau giây 15: cả đội đổi khu theo lõi và báo bằng bộ đàm', () => {
    const { brain, team, think, job, other, walkTo } = carry(30);
    const radio: string[] = [];
    brain.onSay = (_c, text) => radio.push(text);
    const was = brain.plan;
    walkTo(other);
    think();
    expect(brain.plan).toBe(was);   // mới thoáng qua thì chưa đổi
    for (let t = 0; t < CORE_LEAD.hold + 1; t += 0.6) think();
    expect(brain.plan).toBe(other);
    for (const c of team) expect(job(c)).toMatchObject({ kind: 'attack', site: other });
    const line = radio.find((x) => x.startsWith("Core's heading"))!;
    expect(radioVi(line)).toBe(`Lõi đang qua ${other}, cả team theo lõi!`);
  });

  it('bot đang ở giữa bản đồ thì vào tuyến mới từ chỗ đứng, không chạy ngược về bãi', () => {
    const { brain, bots, think, job, other, walkTo } = carry(30);
    const far = map.routes[other].flat().at(-1)!;
    bots[0].c.pos.set(far.x, far.y ?? 0, far.z);   // đã ở sát khu mới
    walkTo(other);
    for (let t = 0; t < CORE_LEAD.hold + 1.2; t += 0.6) think();
    expect(brain.plan).toBe(other);
    expect(job(bots[0].c).route.length).toBeLessThanOrEqual(1);
  });

  it('còn đứng ở bãi: đội giữ ngoài khu chờ lõi, lõi tới nơi mới ập vào', () => {
    const { brain, bots, think, walkTo } = carry(30);
    for (const b of bots) { b.atStaging = true; const q = brain.assignments.get(b.c.id)!.route.at(-1)!; b.c.pos.set(q.x, 0, q.z); }
    for (let i = 0; i < 4; i++) think();
    expect(brain.executeAt).toBeNull();
    walkTo(brain.plan);
    for (let i = 0; i < 2; i++) { for (const b of bots) b.atStaging = true; think(); }
    expect(brain.executeAt).not.toBeNull();
  });

  it('sắp hết giờ thì thôi chờ', () => {
    const { brain, think } = carry(108 - CORE_LEAD.late + 1);
    think();
    expect(brain.executeAt).not.toBeNull();
  });

  it('cả nhóm đã gục hết thì không hỏng trận', () => {
    const { team, think } = carry(30);
    for (const c of team) c.alive = false;
    expect(() => think()).not.toThrow();
  });
});

// Chơi thử 2027-01-02 ở Phố Biển: lõi đã đặt, điểm canh rơi vào trong vật cản nên bot đứng ở cuối đường hơn 20 giây.
describe('đích nằm trong vật cản', () => {
  const { map: pb, nav: net } = prepareMap('da_nang');

  it('lõi đặt xong, mọi bot đều nhận điểm canh đứng được', () => {
    const brain = new TeamBrain('blue', pb, undefined, undefined, undefined, net);
    const bots = [0, 1, 2, 3, 4].map((i) => new Bot(new Character(`c${i}`, 'blue', false, 521 + i), 'normal', brain));
    brain.newRound('attack', bots, null);
    const bad: string[] = [];
    let n = 0;
    const random = vi.spyOn(Math, 'random').mockImplementation(() => (n = (n * 16807 + 11) % 2147483647) / 2147483647);
    for (const site of pb.sites) for (const spot of pb.plantSpots[site]) for (let k = 0; k < 20; k++) {
      brain.onBombPlanted({ time: 60, bomb: { site, pos: new Vector3(spot.x, spot.y ?? 0, spot.z) } } as unknown as BotWorld, bots);
      for (const b of bots) { const g = brain.assignments.get(b.c.id)!.goal; if (!net.isFree(g.x, g.z, g.y)) bad.push(`${site} ${g.x.toFixed(1)},${g.z.toFixed(1)}`); }
    }
    random.mockRestore();
    expect(bad).toEqual([]);
  });

  it('đi hết đường tới chỗ gần nhất thì coi như tới nơi, chưa đi thì chưa', () => {
    const brain = new TeamBrain('blue', pb, undefined, undefined, undefined, net);
    const bot = new Bot(new Character('c', 'blue', false, 531), 'normal', brain);
    const goal = { x: -56, z: -23.25 }, from = pb.holds.B[2];
    bot.c.pos.set(from.x, from.y ?? 0, from.z);
    const inner = bot as unknown as { setPath(w: BotWorld, g: object): void; reached(g: object, r: number): boolean; path: { x: number; y?: number; z: number }[] };
    inner.setPath({ time: 60, nav: net } as unknown as BotWorld, goal);
    const end = inner.path.at(-1)!;
    expect(Math.hypot(end.x - goal.x, end.z - goal.z)).toBeGreaterThan(2.2);   // đúng ca đã gặp: đường dừng trước đích
    expect(inner.reached(goal, 2.2)).toBe(false);
    bot.c.pos.set(end.x, end.y ?? 0, end.z);
    expect(inner.reached(goal, 2.2)).toBe(true);
  });
});
