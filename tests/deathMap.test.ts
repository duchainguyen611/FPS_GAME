import { afterEach, describe, expect, it, vi } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import { DEATH_MAP } from '../src/ai/config';
import { DeathMap } from '../src/ai/tactics/deathMap';
import type { KV } from '../src/ai/store';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';

// Bản đồ chỗ chết (người dùng 2026-12-11): chỗ phe mình hay chết thì bot cẩn trọng khi đến gần.

/** Kho lưu trong bộ nhớ (thay localStorage). */
function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => { data.set(k, v); }, remove: (k) => { data.delete(k); } };
}

const SPOT = { x: 10, z: 10 }, KILLER = { x: 10, z: 24 };

describe('bản đồ chỗ chết', () => {
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('chết một lần chưa cẩn trọng, chết đủ ngưỡng thì báo nguy hiểm kèm chỗ kẻ bắn', () => {
    const dm = new DeathMap('hue');
    dm.note('attack', SPOT, KILLER);
    expect(dm.danger('attack', SPOT.x, SPOT.z)).toBeNull();
    dm.note('attack', { x: SPOT.x + 1, z: SPOT.z }, { x: KILLER.x + 2, z: KILLER.z });
    const d = dm.danger('attack', SPOT.x, SPOT.z)!;
    expect(d.level).toBeGreaterThanOrEqual(DEATH_MAP.careful);
    expect(d.from.x).toBeCloseTo(KILLER.x + 1, 5);
    expect(d.from.z).toBeCloseTo(KILLER.z, 5);
  });

  it('xa chỗ chết thì không nguy hiểm', () => {
    const dm = new DeathMap('hue');
    for (let i = 0; i < 3; i++) dm.note('attack', SPOT, KILLER);
    expect(dm.danger('attack', SPOT.x + DEATH_MAP.radius + 5, SPOT.z)).toBeNull();
  });

  it('chỗ chết của phe Công không làm phe Thủ sợ', () => {
    const dm = new DeathMap('hue');
    for (let i = 0; i < 3; i++) dm.note('attack', SPOT, KILLER);
    expect(dm.danger('defend', SPOT.x, SPOT.z)).toBeNull();
    expect(dm.hotspots('attack')).toHaveLength(1);
    expect(dm.hotspots('defend')).toHaveLength(0);
  });

  it('nhớ qua trận (lưu máy theo bản đồ) và phai dần mỗi trận mới', () => {
    vi.useFakeTimers();
    const kv = memKV();
    const a = new DeathMap('hue', kv);
    for (let i = 0; i < 3; i++) a.note('attack', SPOT, KILLER);
    vi.advanceTimersByTime(1000);
    const b = new DeathMap('hue', kv);
    expect(b.hotspots('attack')[0].n).toBe(3);
    expect(new DeathMap('ha_noi', kv).hotspots('attack')).toHaveLength(0);
    b.newMatch();
    expect(b.hotspots('attack')[0].n).toBeCloseTo(3 * DEATH_MAP.decay, 5);
    // Không chết thêm ở đó qua nhiều trận thì quên hẳn
    for (let i = 0; i < 20; i++) b.newMatch();
    expect(b.danger('attack', SPOT.x, SPOT.z)).toBeNull();
  });
});

describe('bot cẩn trọng ở chỗ hay chết', () => {
  afterEach(() => vi.restoreAllMocks());
  const { map, nav } = prepareMap('hue');

  function setup(deaths: number, flash: boolean) {
    const brain = new TeamBrain('blue', map);
    const c = new Character('b0', 'blue', false, 100);
    c.prepareRound('attack', false);
    c.pos.set(SPOT.x, 0, SPOT.z - 8);
    if (flash) c.grenades.push('luuChop');
    c.refreshGrenadeSlot();
    const bot = new Bot(c, 'normal', brain);
    bot.traits.patience = 0.8;
    const w = {
      time: 30, boxes: map.boxes, nav, map, chars: [c], sounds: [], phase: 'live', roundElapsed: 20, timeLeft: 90, bombTimeLeft: 0,
      bomb: { state: 'carried', carrier: null, pos: new Vector3(), site: null, defuser: null },
      items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
      throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
    } as unknown as BotWorld;
    brain.newRound('attack', [bot], null);
    brain.goAt = null;
    brain.attackStyle = 'default';
    for (let i = 0; i < deaths; i++) brain.deaths.note('attack', SPOT, KILLER);
    // Đang đi thẳng tới chỗ hay chết
    const b = bot as unknown as { state: string; path: { x: number; z: number }[]; pathIdx: number; sneak: boolean; attention: Vector3 | null; thinkDeathSpots(w: BotWorld): void };
    b.state = 'move'; b.path = [SPOT]; b.pathIdx = 0; b.sneak = false; b.attention = null;
    return { bot, b, w, brain };
  }

  it('chưa từng chết ở đó: đi bình thường', () => {
    const { b, w } = setup(0, false);
    b.thinkDeathSpots(w);
    expect(b.sneak).toBe(false);
    expect(b.attention).toBeNull();
  });

  it('hay chết ở đó: đi chậm không tiếng và chĩa súng về chỗ kẻ địch hay đứng bắn', () => {
    const { b, w } = setup(3, false);
    b.thinkDeathSpots(w);
    expect(b.sneak).toBe(true);
    expect(b.attention!.x).toBeCloseTo(KILLER.x, 5);
    expect(b.attention!.z).toBeCloseTo(KILLER.z, 5);
  });

  it('có lựu chớp: ném chớp mở góc trước, chỉ một lần mỗi chỗ mỗi vòng', () => {
    const { bot, b, w } = setup(3, true);
    vi.spyOn(Math, 'random').mockReturnValue(0);   // luôn trúng xác suất ném chớp
    b.thinkDeathSpots(w);
    expect(bot.busyThrowing).toBe(true);
    const jobs = (bot as unknown as { jobs: unknown[] }).jobs.length;
    b.thinkDeathSpots(w);
    expect((bot as unknown as { jobs: unknown[] }).jobs.length).toBe(jobs);
  });
});
