import { afterEach, describe, expect, it } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import { InfectionBots } from '../src/game/infection/bots';
import { AI, CLAW, INFECTION } from '../src/game/infection/config';
import { fullReserve, type InfectionMode } from '../src/game/infection/mode';
import { prepareMap } from '../src/world/mapAuto';

// Quyết định của bot Đại Dịch (người dùng 2026-12-26): liều chém con nháy đỏ khi còn huyết thanh, Hero không bỏ chạy khi đã bị áp sát,
// người bị đuổi leo nóc, zombie cuối vòng dồn sức.
const { map, nav } = prepareMap('co_lang');
interface Slot { serum: boolean; boss: boolean; hero: string | null; role: string; cls: string; offer: boolean; readyE: number }
interface Brain {
  mind(c: Character): { state: string; goal: { x: number; y: number; z: number } | null; target: number | null; mending: boolean; known: Map<number, unknown>; roam: number };
  finisher(b: unknown): Character | null; thinkHero(b: unknown): void; thinkZombie(b: unknown): void; catches(b: unknown, x: unknown): boolean; resupply(b: unknown, th: unknown): boolean; threats(b: unknown, age: number): unknown; pickEscape(b: unknown): void; isNest(p: unknown): boolean; perchAt(p: unknown): unknown;
}
function scene(timeLeft = 100) {
  const chars: Character[] = [], slots = new Map<number, Slot>(), supplies: { id: number; x: number; y: number; z: number; until: number }[] = [];
  const g = { time: 10, nav, boxes: map.boxes, chars, sounds: [] };
  const role = (c: Character) => slots.get(c.id)!.role;
  const rules = { combat: true, time: 10, timeLeft, supplies, canTake: () => true, get survivors() { return chars.filter((c) => role(c) === 'human').length; }, get infectedLeft() { return chars.filter((c) => role(c) === 'zombie').length; }, skillActive: () => false, all: () => [...slots.values()] };
  const m = {
    g, rules, role, slot: (c: Character) => slots.get(c.id)!, char: (id: number) => chars.find((c) => c.id === id), isHuman: (c: Character) => role(c) === 'human', isZombie: (c: Character) => role(c) === 'zombie', isHero: (c: Character) => role(c) === 'hero',
    maxHp: () => 5000, turning: () => false, hidden: () => false, marked: () => false, skill: () => false, bossSees: () => false, finishable: (c: Character) => role(c) === 'zombie' && c.health <= INFECTION.knifeFinish,
  };
  const bots = new InfectionBots(m as unknown as InfectionMode) as unknown as Brain;
  const add = (kind: 'human' | 'zombie' | 'hero', x: number, z: number, hp: number, more: Partial<Slot> = {}) => {
    const c = Object.assign(new Character('', kind === 'zombie' ? 'orange' : 'blue', false, chars.length + 1), { slots: { knife: newWeapon('dao') }, current: 'knife', alive: true, health: hp });
    c.pos.set(x, 0, z); c.onGround = true;
    chars.push(c);
    slots.set(c.id, { serum: true, boss: false, hero: kind === 'hero' ? 'guardian' : null, role: kind, cls: 'mutant', offer: false, readyE: 1e9, ...more });
    return c;
  };
  const see = (c: Character) => { const b = bots.mind(c); for (const o of chars) if (o.team !== c.team) b.known.set(o.id, { x: o.pos.x, y: o.pos.y, z: o.pos.z, vx: 0, vz: 0, t: g.time, visible: true, react: 0 }); return b; };
  return { bots, add, see, supplies };
}
/** Sân trống để đứng gần nhau mà không vướng tường. */
const X = 0, Z = -9.6, weak: number = INFECTION.knifeFinish, full = 5000;
const smart: typeof AI.smart = { ...AI.smart };
afterEach(() => { Object.assign(AI.smart, smart); });

describe('Đại Dịch: người chém con nháy đỏ', () => {
  const at = (d: number, serum: boolean, hp = weak, healthy = 0) => {
    const s = scene(), c = s.add('human', X, Z, 100, { serum }), o = s.add('zombie', X + d, Z, hp);
    for (let i = 0; i < healthy; i++) s.add('zombie', X + d, Z + 1 + i * 0.5, full);
    return s.bots.finisher(s.see(c)) === o;
  };
  it('còn huyết thanh: lao ra trong tầm, kể cả có vài con khoẻ bên cạnh; quá đông hoặc con mồi còn khoẻ thì thôi', () => {
    expect(at(AI.finisher.range - 0.5, true)).toBe(true);
    expect(at(4, true, weak, AI.finisher.others)).toBe(true);
    expect(at(4, true, weak, AI.finisher.others + 1)).toBe(false);
    expect(at(4, true, weak + 1)).toBe(false);
  });
  it('hết huyết thanh: giữ chỗ, chỉ chém con đã vào sát tay', () => {
    expect(at(4, false)).toBe(false);
    expect(at(1.5, false)).toBe(true);
  });
});

describe('Đại Dịch: Hero không sợ', () => {
  const state = (hp: number, d: number, n: number) => {
    const s = scene(), c = s.add('hero', X, Z, hp);
    for (let i = 0; i < n; i++) s.add('zombie', X + d, Z + i * 0.4, full);
    const b = s.see(c); s.bots.thinkHero(b);
    return b.state;
  };
  it('bị vây hoặc yếu máu mà zombie đã sát: vẫn đánh', () => {
    expect(state(5000, 2, 6)).toBe('HeroFight');
    expect(state(500, 2, 4)).toBe('HeroFight');
  });
  it('gần gục mà zombie còn xa: rút', () => { expect(state(500, 7, 4)).toBe('HeroRetreat'); });
});

describe('Đại Dịch: người leo nóc, zombie dồn sức', () => {
  it('bị đuổi gần bệ đá: có lúc chọn leo lên nóc vuốt không với tới', () => {
    let high = 0;
    for (let i = 0; i < 40; i++) {
      const s = scene(), c = s.add('human', 12.2, -13.4, 100);
      s.add('zombie', 12.2, -19, full);
      const b = s.see(c); s.bots.pickEscape(b);
      if (b.goal && b.goal.y > CLAW.reachY && s.bots.perchAt(b.goal)) high++;
    }
    expect(high).toBeGreaterThan(0);
  }, 30000);   // lần đầu dò mọi nóc của map mất vài giây khi máy bận
  it('gần hết đạn: đi nhặt hòm gần, bỏ hòm có zombie chắn đường, còn nhiều đạn thì ở lại', () => {
    const run = (left: number, block: boolean) => {
      const s = scene(), c = s.add('human', X, Z, 100), gun = newWeapon('ak47');
      gun.reserve = Math.round(fullReserve(gun.def) * left); c.slots.primary = gun; c.current = 'primary';
      s.supplies.push({ id: 1, x: X + 14, y: 0, z: Z, until: 999 });
      if (block) for (const dz of [0, 1, -1]) s.add('zombie', X + 9, Z + dz, full);
      const b = s.see(c); return s.bots.resupply(b, s.bots.threats(b, 3)) && b.goal!.x === X + 14;
    };
    expect(run(0.2, false)).toBe(true);
    expect(run(0.2, true)).toBe(false);
    expect(run(0.9, false)).toBe(false);
  });
  it('Đột Biến chỉ bật Cuồng tốc khi đuổi kịp và với tới được', () => {
    const go = (d: number, away: number, y = 0) => { const s = scene(), z = s.add('zombie', X, Z, full), h = s.add('human', X + d, Z, 100); h.pos.y = y; const b = s.see(z); Object.assign(b.known.get(h.id)!, { vx: away }); return s.bots.catches(b, { id: h.id, k: b.known.get(h.id), d }); };
    expect(go(8, 6)).toBe(true);
    expect(go(16, 6)).toBe(false);
    expect(go(16, 0)).toBe(true);
    expect(go(8, 0, CLAW.reachY + 0.5)).toBe(false);
  });
  it('con nháy đỏ lui về hồi máu khi còn giờ, cuối vòng thì xông', () => {
    const run = (timeLeft: number) => { const s = scene(timeLeft), z = s.add('zombie', X, Z, weak), h = s.add('human', X + 25, Z, 100); const b = s.see(z); s.bots.thinkZombie(b); return { mending: b.mending, target: b.target === h.id }; };
    expect(run(AI.lastRush - 1)).toEqual({ mending: false, target: true });
    expect(run(100).mending).toBe(true);
  });
});
