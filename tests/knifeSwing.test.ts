import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { WEAPONS } from '../src/game/weapons';

// Lỗi 2026-12-20: bot cầm dao vung dao liên tục khi địch còn ở xa → thân trên góc nhìn thứ ba
// gần như luôn chạy clip Slash_Knife, cả lúc chỉ đi / chạy. Bot chỉ được chém khi địch trong tầm dao.

function setup(dist: number) {
  const c = new Character('b0', 'blue', false, 100);
  c.prepareRound('attack', false);
  c.switchTo('knife', 0);
  const e = new Character('o0', 'orange', false, 101);
  e.prepareRound('defend', false);
  c.pos.set(0, 0, 0);
  e.pos.set(0, 0, -dist);                       // ngay trước mặt (yaw = 0 nhìn về −Z)
  c.yaw = 0;
  const brain = new TeamBrain('blue', { boxes: [] } as never);
  const bot = new Bot(c, 'normal', brain);
  let swings = 0;
  const w = {
    time: 30, boxes: [], chars: [c, e], sounds: [], items: [],
    tryFire() { swings++; }, startReload() {}, switchWeapon() {}, smokeBlocks: () => false,
  } as unknown as BotWorld;
  const b = bot as unknown as { state: string; target: Character; reactAt: number; targetSeenAt: number; aimHead: boolean; updateFire(w: BotWorld): void };
  b.state = 'engage'; b.target = e; b.reactAt = 0; b.targetSeenAt = 30; b.aimHead = false;
  c.eye(new Vector3());
  // Ngắm đúng điểm ngắm (pitch tới thân địch)
  const eye = c.eye(new Vector3());
  c.pitch = Math.atan2(e.height() * 0.68 - eye.y, dist);
  return { c, b, w, swings: () => swings };
}

describe('bot cầm dao chỉ chém khi địch trong tầm', () => {
  it('địch ở xa 10 m: không vung dao', () => {
    const s = setup(10);
    expect(s.c.weapon.def.kind).toBe('knife');
    s.b.updateFire(s.w);
    expect(s.swings()).toBe(0);
  });
  it('địch trong tầm dao: có chém', () => {
    const s = setup(WEAPONS.dao.range * 0.6);
    s.b.updateFire(s.w);
    expect(s.swings()).toBe(1);
  });
});
