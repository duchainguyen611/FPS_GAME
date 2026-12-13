import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import { WITNESS } from '../src/ai/config';
import type { BotWorld } from '../src/ai/types';
import { Character, newWeapon } from '../src/game/character';
import { DEG, wrapAngle, yawTo } from '../src/core/math';
import { prepareMap } from '../src/world/mapAuto';

// Người dùng 2026-12-12: bot thấy đồng đội chết là phản ứng ngay — quay súng về phía kẻ bắn, không đi tiếp như không.
const { map, nav } = prepareMap('hue');

function world(chars: Character[], time = 30): BotWorld {
  return {
    time, boxes: map.boxes, nav, map, chars, sounds: [], phase: 'live', roundElapsed: 20, timeLeft: 90, bombTimeLeft: 0,
    bomb: { state: 'carried', carrier: null, pos: new Vector3(), site: null, defuser: null },
    items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
    throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
  } as unknown as BotWorld;
}

/** Khoảng trống ở góc đông bắc Huế (đã dò: cả ba điểm nhìn thấy nhau, sàn y = 0): người ngã ở VICTIM, kẻ bắn ở KILLER, bot chứng kiến ở WIT (nhìn về phía người ngã). */
const VICTIM = { x: 52, z: -36 }, KILLER = { x: 52, z: -50 }, WIT = { x: 64, z: -32 };

function setup(witness: { x: number; z: number }, faceVictim = true) {
  const brain = new TeamBrain('blue', map);
  const mk = (i: number) => { const c = new Character(`b${i}`, 'blue', false, 100 + i); c.prepareRound('attack', false); return c; };
  const victim = mk(0), wit = mk(1);
  victim.pos.set(VICTIM.x, 0, VICTIM.z);
  wit.pos.set(witness.x, 0, witness.z);
  wit.yaw = faceVictim ? yawTo(VICTIM.x - witness.x, VICTIM.z - witness.z) : yawTo(witness.x - VICTIM.x, witness.z - VICTIM.z);
  const bots = [victim, wit].map((c) => { const b = new Bot(c, 'normal', brain); b.traits.aggression = 0.1; return b; });
  const killer = new Character('e', 'orange', false, 200);
  killer.prepareRound('defend', false);
  killer.slots.primary = newWeapon('ak47');
  killer.current = 'primary';
  killer.pos.set(KILLER.x, 0, KILLER.z);
  const w = world([victim, wit, killer]);
  brain.newRound('attack', bots, null);
  bots[1].onNewAssignment();
  // Đứng yên nhìn theo hướng đang đứng (không có đường đi, không có góc canh)
  Object.assign(bots[1] as unknown as Record<string, unknown>, { lookYaw: wit.yaw, path: [], holdLooks: [], angleAim: null, state: 'move' });
  return { brain, bots, victim, wit, killer, w };
}

/** Cho bot quay tâm trong `secs` giây (chỉ phần ngắm, không chạy suy nghĩ / di chuyển). */
function turn(b: Bot, w: BotWorld, secs: number) {
  const aim = (b as unknown as { updateAim(w: BotWorld, dt: number): void });
  for (let t = 0; t < secs; t += 1 / 60) { w.time += 1 / 60; aim.updateAim(w, 1 / 60); }
}
const offKiller = (c: Character) => Math.abs(wrapAngle(yawTo(KILLER.x - c.pos.x, KILLER.z - c.pos.z) - c.yaw)) / DEG;

describe('thấy đồng đội chết', () => {
  it('bot ở xa (không lao lên đổi mạng) vẫn quay súng ngay về phía kẻ bắn', () => {
    const s = setup(WIT);
    expect(offKiller(s.wit)).toBeGreaterThan(30);
    s.victim.alive = false;
    s.brain.onDeath(s.w, s.bots, s.victim, s.killer, s.killer.pos.clone());
    turn(s.bots[1], s.w, WITNESS.turnWithin);
    expect(offKiller(s.wit)).toBeLessThan(15);
  });

  it('bot dừng lại giữ góc một lúc thay vì đi tiếp', () => {
    const s = setup(WIT);
    s.victim.alive = false;
    s.brain.onDeath(s.w, s.bots, s.victim, s.killer, s.killer.pos.clone());
    expect(s.bots[1].holdingAfterDeath(s.w.time)).toBe(true);
    expect(s.bots[1].holdingAfterDeath(s.w.time + WITNESS.stop[1] + 0.1)).toBe(false);
  });

  it('không thấy, không nghe (xa, sau tường) thì không giật mình', () => {
    const far = { x: -28, z: 40 }; // cách hơn 100 m, ngoài tầm thấy lẫn tầm nghe
    const s = setup(far);
    const yaw0 = s.wit.yaw;
    s.victim.alive = false;
    s.brain.onDeath(s.w, s.bots, s.victim, s.killer, s.killer.pos.clone());
    turn(s.bots[1], s.w, WITNESS.turnWithin);
    expect(s.wit.yaw).toBeCloseTo(yaw0, 5);
    expect(s.bots[1].holdingAfterDeath(s.w.time)).toBe(false);
  });

  it('đứng sát người ngã (nghe tiếng) dù quay lưng vẫn phản ứng', () => {
    const near = { x: VICTIM.x + 4, z: VICTIM.z + 3 };
    const s = setup(near, false);
    s.victim.alive = false;
    s.brain.onDeath(s.w, s.bots, s.victim, s.killer, s.killer.pos.clone());
    turn(s.bots[1], s.w, WITNESS.turnWithin * 1.5);
    expect(offKiller(s.wit)).toBeLessThan(20);
  });
});
