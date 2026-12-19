import { describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import { SNIPER_THREAT } from '../src/ai/config';
import type { BotWorld } from '../src/ai/types';
import { Character, newWeapon } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';
import { pitchTo, yawTo } from '../src/core/math';

// Góc chết (SNIPER_THREAT): đồng đội bị bắn tỉa / một góc hạ liền nhiều người → không lao lên đổi mạng
// theo cùng đường; có khói thì ném che và chờ khói nở, không có thì tránh vùng đó khi tìm đường.
const { map, nav } = prepareMap('hue');

/** Thế giới tối thiểu cho TeamBrain.onDeath (không chạy vòng lặp game). */
function world(chars: Character[], time = 30): BotWorld {
  return {
    time, boxes: map.boxes, nav, map, chars, sounds: [], phase: 'live', roundElapsed: 20, timeLeft: 90, bombTimeLeft: 0,
    bomb: { state: 'carried', carrier: null, pos: new Vector3(), site: null, defuser: null },
    items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
    throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
  } as unknown as BotWorld;
}

/** Đội 3 bot phe Công đứng quanh (x, z), một địch cầm súng `weapon` ở xa phía trước. */
function setup(weapon: 'awp' | 'ak47', smoke: boolean) {
  const brain = new TeamBrain('blue', map);
  const chars = [0, 1, 2].map((i) => new Character(`b${i}`, 'blue', false, 100 + i));
  chars.forEach((c, i) => { c.prepareRound('attack', false); c.pos.set(-2 + i * 2, 0, 30); });
  if (smoke) chars[2].grenades.push('luuKhoi');
  const bots = chars.map((c) => { const b = new Bot(c, 'normal', brain); b.traits.aggression = 1; return b; });
  const killer = new Character('e', 'orange', false, 200);
  killer.prepareRound('defend', false);
  killer.slots.primary = newWeapon(weapon);
  killer.current = 'primary';
  killer.pos.set(0, 0, 2);
  const w = world([...chars, killer]);
  brain.newRound('attack', bots, null);
  return { brain, bots, chars, killer, w };
}

/** Người ngã ở (0, 14), tức giữa đội và kẻ bắn. */
function kill(s: ReturnType<typeof setup>, who: number, at = { x: 0, z: 14 }) {
  const v = s.chars[who];
  v.pos.set(at.x, 0, at.z);
  v.alive = false;
  s.brain.onDeath(s.w, s.bots, v, s.killer, s.killer.pos.clone());
}

describe('góc chết (bắn tỉa / góc giữ)', () => {
  it('nghe súng tỉa thì báo đội và tránh đường bắn trước khi có ai chết', () => {
    const s = setup('awp', true);
    s.w.boxes = [];
    s.killer.pos.set(0, 0, 49);
    s.w.sounds = [{ pos: s.killer.pos.clone(), radius: 85, team: s.killer.team, sourceId: s.killer.id, time: s.w.time - 0.1, kind: 'shot', shotSound: 'sniper' }];
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    try {
      s.bots[0]['thinkInner'](s.w);
      expect(s.brain.threatAvoid(s.w.time).length).toBeGreaterThan(0);
      expect(s.bots[2].busyThrowing).toBe(true);
      expect(s.bots[0].state).not.toBe('search');
      expect(s.chars.every((c) => c.alive)).toBe(true);
    } finally {
      random.mockRestore();
    }
  });

  it('tiếng súng tỉa ngoài tầm nghe không tạo vùng nguy hiểm', () => {
    const s = setup('awp', false);
    s.w.sounds = [{ pos: new Vector3(200, 0, 200), radius: 85, team: s.killer.team, sourceId: s.killer.id, time: s.w.time - 0.1, kind: 'shot', shotSound: 'sniper' }];
    s.bots[0]['thinkInner'](s.w);
    expect(s.brain.threatAvoid(s.w.time)).toEqual([]);
  });

  it('bị bắn tỉa, có khói: người có khói nhận việc ném, vùng đó chờ khói nở, không ai lao lên đổi mạng', () => {
    const s = setup('awp', true);
    kill(s, 0);
    expect(s.bots[2].busyThrowing).toBe(true);
    expect(s.brain.waitingSmoke(0, 14, s.w.time)).toBe(true);
    expect(s.brain.waitingSmoke(0, 14, s.w.time + SNIPER_THREAT.smokeWait + 0.1)).toBe(false);   // khói nở rồi thì đi qua
    expect(s.bots[1].state).not.toBe('search');
  });

  it('bị bắn tỉa, không có khói: vùng đó thành vùng tránh khi tìm đường', () => {
    const s = setup('awp', false);
    kill(s, 0);
    const avoid = s.brain.threatAvoid(s.w.time);
    expect(avoid.some((z) => Math.hypot(z.x - 0, z.z - 14) < 0.01)).toBe(true);
    expect(s.brain.threatAvoid(s.w.time + SNIPER_THREAT.zoneTime + 1)).toEqual([]);   // hết hạn
    expect(s.bots[1].state).not.toBe('search');
  });

  it('súng thường hạ 1 người: vẫn lao lên đổi mạng; cùng góc hạ người thứ hai: thành góc chết', () => {
    const s = setup('ak47', false);
    kill(s, 0);
    expect(s.brain.threatAvoid(s.w.time)).toEqual([]);
    s.w.time += 3;
    kill(s, 1, { x: 1.5, z: 15 });
    expect(s.brain.threatAvoid(s.w.time).length).toBeGreaterThan(0);
  });
});

it('chỉ bắn khi đường đạn thông và ngắt loạt khi đấu xa', () => {
  const s = setup('ak47', false);
  const bot = s.bots[0], shooter = bot.c;
  s.w.boxes = [];
  shooter.slots.primary = newWeapon('ak47');
  shooter.current = 'primary';
  s.killer.pos.set(shooter.pos.x, 0, shooter.pos.z - 35);
  bot['acquire'](s.w, s.killer);
  bot['reactAt'] = s.w.time;
  bot['targetSeenAt'] = s.w.time;
  bot.state = 'engage';
  const delta = bot['aimPoint'](s.killer, new Vector3()).sub(shooter.eye(new Vector3()));
  shooter.yaw = yawTo(delta.x, delta.z);
  shooter.pitch = pitchTo(delta.x, delta.y, delta.z);
  const fire = vi.fn();
  s.w.tryFire = fire;
  s.w.smokeBlocks = () => true;
  bot['updateFire'](s.w);
  expect(fire).not.toHaveBeenCalled();

  s.w.smokeBlocks = () => false;
  bot['updateFire'](s.w);
  bot['updateFire'](s.w);
  bot['updateFire'](s.w);
  expect(fire).toHaveBeenCalledTimes(2);
});
