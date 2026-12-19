import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import { HELP_ROTATE } from '../src/ai/config';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';
import type { SiteId } from '../src/world/mapData';

// Người dùng 2026-12-12: bot ở một khu chết thì bot các khu khác sang ứng cứu ngay; đợi lâu không thấy địch tới
// khu mình thì phải tự hiểu địch đang đánh khu khác.
const { map, nav } = prepareMap('ha_noi');
type Slot = SiteId | 'mid';
/** Xếp 2-1-2 cố định (không để ngẫu nhiên đầu vòng chen vào). */
const SLOTS: Slot[] = ['A', 'A', 'mid', 'B', 'B'];

function world(chars: Character[], time: number, elapsed: number): BotWorld {
  return {
    time, boxes: map.boxes, nav, map, chars, sounds: [], phase: 'live', roundElapsed: elapsed, timeLeft: 115 - elapsed, bombTimeLeft: 0,
    bomb: { state: 'carried', carrier: null, pos: new Vector3(), site: null, defuser: null },
    items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
    throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
  } as unknown as BotWorld;
}

type Asg = { kind: string; site: Slot; route: unknown[]; goal: { x: number; z: number } };
function setup() {
  const brain = new TeamBrain('orange', map);
  const team = SLOTS.map((_, i) => { const c = new Character(`d${i}`, 'orange', false, 300 + i); c.prepareRound('defend', false); return c; });
  const bots = team.map((c) => new Bot(c, 'normal', brain));
  const enemy = new Character('t', 'blue', false, 400);
  enemy.prepareRound('attack', false);
  enemy.pos.set(0, 0, 60);   // bãi Công, xa cả hai khu
  brain.newRound('defend', bots, null);
  const asg = (brain as unknown as { assignments: Map<number, Asg> }).assignments;
  SLOTS.forEach((s, i) => {
    const h = s === 'mid' ? map.holds.mid[0] : map.holds[s][i % 2];
    team[i].pos.set(h.x, h.y ?? 0, h.z);
    asg.set(team[i].id, { kind: 'hold', site: s, route: [], goal: { x: h.x, z: h.z } });
  });
  const siteOf = (i: number) => asg.get(team[i].id)?.site;
  return { brain, bots, team, enemy, siteOf };
}
const idx = (s: Slot) => SLOTS.flatMap((x, i) => (x === s ? [i] : []));

describe('bot gọi yểm trợ qua bộ đàm', () => {
  it('đồng đội nhận lời, canh hướng địch rồi trở về nhiệm vụ cũ', () => {
    const { brain, bots, team, enemy } = setup();
    const caller = bots[0], helper = bots[2], anchor = bots[3];
    team[1].alive = team[4].alive = false;
    const goal = { x: helper.c.pos.x, y: helper.c.pos.y, z: helper.c.pos.z };
    anchor.c.pos.copy(helper.c.pos);
    helper.traits.teamwork = 0;
    anchor.traits.teamwork = 1;
    const threat = helper.c.pos.clone().add(new Vector3(4, 0, 0));
    const assignment = brain.assignments.get(helper.c.id);
    const radio: string[] = [];
    brain.onSay = (c, line) => radio.push(`${c.name}: ${line}`);
    const w = world([...team, enemy], 40, 25);

    expect(brain.requestCover(w, caller, goal, threat)).toBe(true);
    expect(radio).toEqual([`${caller.c.name}: Falling back, cover me!`, `${helper.c.name}: On my way!`]);
    expect(anchor.isSupporting(w.time)).toBe(false);
    helper['followPlan'](w);
    expect(helper.state).toBe('hold');
    expect(helper['attention']).toEqual(threat);
    expect(brain.assignments.get(helper.c.id)).toBe(assignment);

    w.time += 8;
    helper['followPlan'](w);
    expect(helper['support']).toBeNull();
    expect(brain.assignments.get(helper.c.id)).toBe(assignment);
  });

  it('ưu tiên nhiệm vụ sau khi bom được đặt', () => {
    const { brain, bots, team, enemy } = setup();
    const w = world([...team, enemy], 40, 25);
    w.bomb.state = 'planted';
    const at = bots[2].c.pos.clone();
    expect(brain.requestCover(w, bots[0], at, at)).toBe(false);
  });
});

describe('phe Thủ ứng cứu khi đồng đội ngã ở một khu', () => {
  it('không chọn trùng điểm đã có người nhận nếu còn chỗ trống', () => {
    const { brain, team } = setup();
    brain.assignments.clear();
    const keys = new Set<string>();
    for (const c of team.slice(0, map.holds.A.length)) {
      const h = brain.pickHold('A')!;
      expect(keys.has(h.key)).toBe(false);
      keys.add(h.key);
      brain.assignments.set(c.id, { kind: 'hold', site: 'A', holdKey: h.key, goal: h.p, route: [] });
    }
    expect(brain.pickHold('A')).not.toBeNull();
    team[0].alive = false;
    expect(brain.pickHold('A')?.key).toBe(brain.assignments.get(team[0].id)?.holdKey);
  });
  it('người giữ giữa và người dư ở khu kia sang ứng cứu ngay, khu kia còn giữ một người neo', () => {
    const s = setup();
    const victim = s.team[idx('A')[0]];
    s.enemy.pos.set(victim.pos.x - 6, 0, victim.pos.z - 6);
    victim.alive = false;
    const w = world([...s.team, s.enemy], 40, 25);
    s.brain.onDeath(w, s.bots, victim, s.enemy, s.enemy.pos.clone());
    expect(s.siteOf(idx('mid')[0])).toBe('A');
    const fromB = idx('B').map(s.siteOf);
    expect(fromB.filter((x) => x === 'A').length).toBe(idx('B').length - HELP_ROTATE.keepAnchor);
    expect(fromB.filter((x) => x === 'B').length).toBe(HELP_ROTATE.keepAnchor);
  });

  it('người ngã ngoài khu (giữa bản đồ) thì không kéo người khỏi khu', () => {
    const s = setup();
    const victim = s.team[idx('mid')[0]];
    s.enemy.pos.set(victim.pos.x, 0, victim.pos.z + 8);
    victim.alive = false;
    const w = world([...s.team, s.enemy], 40, 25);
    s.brain.onDeath(w, s.bots, victim, s.enemy, s.enemy.pos.clone());
    for (const i of [...idx('A'), ...idx('B')]) expect(s.siteOf(i)).toBe(SLOTS[i]);
  });
});

describe('phe Thủ tự suy ra khu bị đánh khi khu mình im lặng lâu', () => {
  /** Vòng chạy tới `elapsed` giây; lúc `seenAt` một địch lộ ra ở đường vào khu A (tín hiệu yếu, chưa đủ kéo cả đội). */
  function run(elapsed: number, seenAt: number | null) {
    const s = setup();
    const t0 = 100;
    const c = map.siteCenters.A;
    for (let e = 0; e <= elapsed; e += 0.5) {
      const time = t0 + e;
      const w = world([...s.team, s.enemy], time, e);
      if (seenAt !== null && Math.abs(e - seenAt) < 0.25) {
        s.enemy.pos.set(c.x + 30, 0, c.z + 15);
        s.brain.report(s.enemy, s.enemy.pos.clone(), time, 'seen');
      }
      s.brain.update(w, s.bots, null);
    }
    return s;
  }

  it('khu B im lặng lâu, khu A vừa có động → người dư ở B xoay sang A, B còn người neo', () => {
    const s = run(HELP_ROTATE.quietMin + 5, HELP_ROTATE.quietMin + 1);
    const fromB = idx('B').map(s.siteOf);
    expect(fromB.filter((x) => x === 'A').length).toBe(idx('B').length - HELP_ROTATE.keepAnchor);
    expect(fromB.filter((x) => x === 'B').length).toBe(HELP_ROTATE.keepAnchor);
  });

  it('cả hai khu cùng im lặng (không có tin gì) → không ai đổi khu', () => {
    const s = run(HELP_ROTATE.quietMin + 20, null);
    SLOTS.forEach((slot, i) => expect(s.siteOf(i)).toBe(slot));
  });

  it('đầu vòng (chưa đợi lâu) một tin lẻ ở A chưa đủ kéo người khỏi B', () => {
    const s = run(12, 10);
    for (const i of idx('B')) expect(s.siteOf(i)).toBe('B');
  });
});
