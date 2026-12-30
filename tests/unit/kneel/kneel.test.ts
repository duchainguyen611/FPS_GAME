import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Bot } from '../../../src/ai/bot';
import { BOMB_CLOSE_IN } from '../../../src/ai/config';
import { TeamBrain } from '../../../src/ai/teamBrain';
import type { BotWorld } from '../../../src/ai/types';
import { Character } from '../../../src/game/character';
import { kneelSpot } from '../../../src/game/fpBombHands';
import { KNEEL_REACH, KNEEL_TIME, KNEEL_TOP, kneelStep } from '../../../src/game/kneel';
import { prepareMap } from '../../../src/world/mapAuto';
import type { AABB } from '../../../src/world/collision';

// Người dùng 2026-12-30: người quỳ đặt / gỡ bom thì vùng trúng đạn hạ theo hình; bot lại sát bom rồi mới gỡ.
const FEET = { x: 2, y: 0.5, z: -3 }, STAND_TOP = 1.86;
const box = (minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number): AABB => ({ minX, maxX, minY, maxY, minZ, maxZ, kind: 'wall' as AABB['kind'] });
const FLOOR = box(-20, 20, -1, 0, -20, 20);
const person = (kneel: number, yaw = 0, side: 'attack' | 'defend' = 'defend') => {
  const c = new Character('Test', side === 'attack' ? 'orange' : 'blue', false, 1);
  c.prepareRound(side, false); c.pos.set(FEET.x, FEET.y, FEET.z); c.yaw = yaw; c.kneel = kneel; c.kneelAt = { x: 0, y: 0, z: 0, yaw };
  return c;
};
const of = (c: Character, g: string) => c.hitboxes().find((h) => h.group === g)!.box;

describe('vùng trúng đạn của người đang quỳ', () => {
  it('không quỳ thì đúng bốn hộp đứng như trước', () => expect(person(0).hitboxes().map((h) => h.group)).toEqual(['head', 'chest', 'stomach', 'legs']));
  it('quỳ hẳn: nóc hộp thấp dưới một nửa lúc đứng, bắn vào chỗ đầu lúc đứng thì trượt', () => {
    const top = Math.max(...person(1).hitboxes().map((h) => h.box.maxY)) - FEET.y;
    expect(top).toBeCloseTo(KNEEL_TOP, 6); expect(top).toBeLessThan(STAND_TOP / 2);
  });
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2])('quay mặt %d rad: đầu chìa ra trước chân, hông ở sau', (yaw) => {
    const c = person(1, yaw), fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const ahead = (g: string) => { const b = of(c, g); return ((b.minX + b.maxX) / 2 - FEET.x) * fx + ((b.minZ + b.maxZ) / 2 - FEET.z) * fz; };
    expect(ahead('head')).toBeGreaterThan(0.35); expect(ahead('stomach')).toBeLessThan(0);
  });
  it('quỳ xuống và đứng dậy: hộp trôi liền, không nhảy', () => {
    let prev = person(0.001).hitboxes();
    for (let k = 0.02; k <= 1; k += 0.02) {
      const now = person(k).hitboxes();
      now.forEach((h, i) => { for (const e of ['minX', 'maxX', 'minY', 'maxY', 'minZ', 'maxZ'] as const) expect(Math.abs(h.box[e] - prev[i].box[e])).toBeLessThan(0.05); });
      prev = now;
    }
  });
  it('hai phe quỳ như nhau thì hộp như nhau', () => expect(person(1, 0.4, 'attack').hitboxes()).toEqual(person(1, 0.4, 'defend').hitboxes()));
  it('bot ngắm đúng vào hộp đầu và hộp ngực đang quỳ, tầm nhìn dò theo thân đang cúi', () => {
    const c = person(1), p = new Vector3(), b = of(c, 'head'); c.aimAt('head', p);
    expect(p.y).toBeCloseTo((b.minY + b.maxY) / 2, 6); expect(p.z).toBeCloseTo((b.minZ + b.maxZ) / 2, 6);
    expect(c.sightHeight()).toBeCloseTo(KNEEL_TOP, 6); expect(person(0).sightHeight()).toBe(person(0).height()); expect(person(0).sightFeet(p)).toEqual(new Vector3(FEET.x, FEET.y, FEET.z));
  });
  it('sang vòng mới thì hết quỳ', () => { const c = person(1); c.prepareRound('defend', false); expect(c.kneel).toBe(0); });
});

describe('nhịp quỳ', () => {
  const act = { kind: 'defuse' as const, start: 0, end: 10 }, DT = 1 / 60;
  const secondsTo = (k: number, goal: number, a: typeof act | null, acted: boolean) => { let t = 0; while (Math.abs(k - goal) > 1e-6 && t < 3) { t += DT; k = kneelStep(k, a, acted, t, DT); } return t; };
  it('gỡ: quỳ xuống, bỏ gỡ: đứng dậy, bỏ gỡ rồi bắn: bật dậy', () => {
    expect(secondsTo(0, 1, act, false)).toBeCloseTo(KNEEL_TIME.down, 1);
    expect(secondsTo(1, 0, null, false)).toBeCloseTo(KNEEL_TIME.up, 1);
    expect(secondsTo(1, 0, null, true)).toBeCloseTo(KNEEL_TIME.snap, 1);
  });
});

describe('chỗ quỳ gỡ bom', () => {
  const w = { boxes: [FLOOR], surfaces: null }, at = { x: 0, y: 0, z: 0 };
  it.each([0.1, 0.35, 0.6, 0.9, 1.2, 1.5])('đứng cách bom %d m: quỳ hẳn thì bom vừa tầm tay', (d) => {
    const s = kneelSpot(w, at, 0, { x: d * 0.6, z: d * 0.8 }), left = Math.hypot(d * 0.6 - s.x, d * 0.8 - s.z);
    expect(left).toBeGreaterThan(KNEEL_REACH.near - 0.02); expect(left).toBeLessThan(KNEEL_REACH.far + 0.02);
  });
  it('quay mặt về phía bom dù đang nhìn chỗ khác', () => { const s = kneelSpot(w, at, 2, { x: 1, z: 0 }); expect(-Math.sin(s.yaw)).toBeCloseTo(1, 6); });
  it('có tường chắn giữa thì không quỳ xuyên qua tường', () => {
    const s = kneelSpot({ boxes: [FLOOR, box(-2, 2, 0, 2, -0.8, -0.6)], surfaces: null }, at, 0, { x: 0, z: -1.3 });
    expect(-s.z).toBeLessThan(0.6);
  });
});

describe('bot gỡ bom', () => {
  const { map, nav } = prepareMap('ha_noi');
  function setup(bombTimeLeft: number, from: number) {
    const c = new Character('Gỡ', 'blue', false, 300); c.prepareRound('defend', false); c.kit = false;
    const brain = new TeamBrain('blue', map), bot = new Bot(c, 'normal', brain), site = map.siteCenters.A;
    brain.newRound('defend', [bot], null);
    const pos = new Vector3(site.x, site.y ?? 0, site.z); c.pos.set(pos.x, pos.y, pos.z + from);
    let started = 0;
    const w = {
      time: 50, boxes: [box(-200, 200, pos.y - 1, pos.y, -200, 200)], nav, map, chars: [c], sounds: [], phase: 'live', roundElapsed: 40, timeLeft: 60, bombTimeLeft,
      bomb: { state: 'planted', carrier: null, pos, site: 'A', defuser: null, spot: { x: pos.x, z: pos.z - 0.36 } },
      items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: (_c: Character, k: string) => { if (k === 'defuse') started++; return true; }, cancelAction() {}, pickupItem: () => false,
      throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
    } as unknown as BotWorld;
    (brain as unknown as { assignments: Map<number, unknown> }).assignments.set(c.id, { kind: 'retake', site: 'A', route: [], goal: { x: pos.x, y: pos.y, z: pos.z }, defuse: true, wait: false });
    const priv = bot as unknown as { followPlan(w: BotWorld): void; closeIn: { x: number; z: number } | null; quietSince: number };
    priv.quietSince = 0;
    return { c, w, priv, started: () => started, left: () => Math.hypot(pos.x - c.pos.x, pos.z - 0.36 - c.pos.z) };
  }
  it('còn cách bom thì bước tới chỗ quả bom nằm, sát rồi mới gỡ', () => {
    const s = setup(35, 0.9); s.priv.followPlan(s.w);
    expect(s.started()).toBe(0); expect(s.priv.closeIn).toEqual(s.w.bomb.spot);
    s.priv.closeIn = null; s.c.pos.z -= 0.9; expect(s.left()).toBeLessThan(BOMB_CLOSE_IN.reach);
    s.w.time += 0.4; s.priv.followPlan(s.w); expect(s.priv.closeIn).toBeNull(); expect(s.started()).toBe(1);
  });
  it('bị chắn lối thì hết hạn cũng gỡ, không đứng chờ mãi', () => { const s = setup(35, 0.9); s.priv.followPlan(s.w); s.w.time += BOMB_CLOSE_IN.maxTime + 0.1; s.priv.followPlan(s.w); expect(s.started()).toBe(1); });
  it('sắp nổ thì gỡ ngay từ chỗ đang đứng', () => { const s = setup(10 + BOMB_CLOSE_IN.spare - 0.2, 0.9); s.priv.followPlan(s.w); expect(s.started()).toBe(1); });
});
