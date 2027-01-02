import { beforeEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { ANGLES, CALM_LOOK } from '../src/ai/config';
import { AngleChecker, TeamAngles } from '../src/ai/tactics/angleCheck';
import { TeamBrain } from '../src/ai/teamBrain';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';

// Người dùng 2027-01-02: bot không lia cam linh tinh, không đứng kẹt. Số đo cả trận: scripts/bot-10.mjs.
const { map, nav } = prepareMap('hue');
const DEG = Math.PI / 180;

function squad(side: 'attack' | 'defend') {
  const brain = new TeamBrain('blue', map, undefined, undefined, undefined, nav);
  const team = [0, 1, 2, 3].map((i) => new Character(`c${i}`, 'blue', false, 601 + i)), enemy = new Character('địch', 'orange', false, 610);
  for (const c of team) { c.prepareRound(side, false); c.pos.set(map.spawns[side][0].x, map.spawns[side][0].y ?? 0, map.spawns[side][0].z); }
  enemy.prepareRound(side === 'attack' ? 'defend' : 'attack', false);
  const bots = team.map((c) => new Bot(c, 'normal', brain));
  brain.newRound(side, bots, null);
  const w = {
    time: 40, boxes: map.boxes, nav, map, chars: [...team, enemy], sounds: [], phase: 'live', roundElapsed: 30, timeLeft: 70, bombTimeLeft: 0,
    bomb: { state: 'carried', carrier: team[3], pos: new Vector3(), site: null, defuser: null }, items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false,
    cancelAction() {}, pickupItem: () => false, throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
  } as unknown as BotWorld;
  return { bots, team, w };
}

describe('nhìn cho đằm', () => {
  type Look = { settleLook(want: number, t: number, urgent: boolean): number };
  let bot: Look;
  beforeEach(() => { bot = squad('attack').bots[0] as unknown as Look; bot.settleLook(0, 0, true); });

  it('quay lớn một lần rồi giữ hướng, không quay ngược lại ngay', () => {
    expect(bot.settleLook(80 * DEG, 10, false)).toBeCloseTo(80 * DEG);
    expect(bot.settleLook(-20 * DEG, 10.4, false)).toBeCloseTo(80 * DEG);
    expect(bot.settleLook(-20 * DEG, 10 + CALM_LOOK.settle + 0.1, false)).toBeCloseTo(-20 * DEG);
  });

  it('việc gấp thì quay ngay', () => {
    bot.settleLook(80 * DEG, 10, false);
    expect(bot.settleLook(-20 * DEG, 10.4, true)).toBeCloseTo(-20 * DEG);
  });

  it('người đi cuối không ngoái ra sau ngay khi vòng bắt đầu', () => {
    const checker = new AngleChecker(), none = { near: () => [] } as never, start = 900;   // giây 900 của trận, không phải giây 0
    checker.reset(0);
    const look = (t: number) => checker.update(none, new TeamAngles(), [], { t, elapsed: t - start, me: 1, eye: { x: 0, y: 1.6, z: 0 }, groundY: 0, yaw: 0, moveYaw: 0, enemySide: 'attack', rearmost: true });
    for (let t = start; t < start + ANGLES.rearCheckEvery[0]; t++) expect(look(t)).toBeNull();
    expect(look(start + ANGLES.rearCheckEvery[0] + 1)!.z).toBeGreaterThan(0);   // phía sau
  });
});

describe('không đứng kẹt', () => {
  it('hết đường mà chưa tới nơi thì tự dò đường lại', () => {
    const { bots, team, w } = squad('attack'), far = map.holds.A[0];
    const b = bots[1] as unknown as { state: string; path: object[]; pathIdx: number; pathGoal: object; findWayAgain(w: BotWorld): void };
    Object.assign(b, { state: 'move', path: [], pathIdx: 4, pathGoal: { x: far.x, z: far.z, y: far.y }, lastRepath: w.time - 5 });
    b.findWayAgain(w);
    expect(team[1].pos.distanceTo(new Vector3(far.x, far.y ?? 0, far.z))).toBeGreaterThan(10);
    expect(b.path.length).toBeGreaterThan(0);
  });

  it('lưới đi lại không bắt leo kệ hàng ở chợ Thành Phố', () => {
    const { nav: net } = prepareMap('sai_gon');
    const path = net.findPath(-20.5, 14.5, -70, 14.4, 1.8, 0)!;   // từ sạp chợ cao 1,8 m ra khu A
    expect(path.length).toBeGreaterThan(0);
    expect(Math.max(...path.map((p) => p.y ?? 0))).toBeLessThan(3);   // mặt kệ ở 4 m, nhân vật leo không nổi
  });
});
