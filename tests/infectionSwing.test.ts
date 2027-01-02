import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import type { Game } from '../src/game/game';
import { HEROES, type HeroId } from '../src/game/infection/config';
import { BEAT, bladeAt, BONES, FORMS, isHeroForm, type SwingPose } from '../src/game/infection/creature';
import { BLADE } from '../src/game/infection/grip';
import { CLAW_TIP, rakeStroke, type RakeCut } from '../src/game/infection/rake';
import { InfectionMode, type InfFx } from '../src/game/infection/mode';
import { VmCreature } from '../src/game/infection/vmCreature';

const wall = [0, 1.6, -1.5, 0, 0, 1, 'wall'];
function scene(hero: HeroId, surface: typeof wall | null = wall) {
  const p = new Character('Hero', 'blue', true, 1), z = new Character('Quái', 'orange', false, 2);
  for (const c of [p, z]) Object.assign(c, { alive: true, health: 12000, slots: { knife: newWeapon('dao') }, current: 'knife' });
  z.pos.z = -10;
  const fx: InfFx[] = [], sent: unknown[] = [];
  const g = { time: 10, chars: [p, z], player: p, boxes: [], humanOf: () => null, ui: vi.fn<(c: Character, key: string, ...args: unknown[]) => void>(), emit(e: unknown) { sent.push(e); }, wallMark: vi.fn(() => surface) };
  const m = new InfectionMode(g as unknown as Game, false);
  m.rules.phase = 'active'; m.rules.time = g.time;
  Object.assign(m.slot(p), { role: 'hero', hero });
  Object.assign(m.slot(z), { role: 'zombie', cls: 'mutant' });
  m.onFx = (_, e) => fx.push(e);
  const land = (elapsed: number) => { g.time = m.rules.time = 10 + elapsed; m['landSwings'](); };
  const numbers = () => g.ui.mock.calls.filter(([, key]) => key === 'infMelee').map(([c, , hp]) => [c.id, hp]);
  return { p, z, m, g, fx, sent, land, numbers };
}

describe('Đại Dịch – số sát thương cận chiến', () => {
  it('Hero chém trúng mới hiện số cho cả hai bên, không vẽ thêm số theo vị trí thế giới', () => {
    const { p, z, m, g, land, numbers } = scene('guardian');
    z.pos.z = -1;
    m.attack(p, false);
    land(HEROES.guardian.light.hits[0] - 0.001);
    expect(numbers()).toEqual([]);
    land(HEROES.guardian.light.hits[0]);
    m['sendDamage']();
    expect(numbers()).toEqual([[p.id, 2800], [z.id, -2800]]);
    expect(g.ui.mock.calls.map(([, k]) => k)).not.toContain('damage');
  });

  it('Liên trảm tách số của từng nhát kể cả khi xử lý chung một khung hình', () => {
    const { p, z, m, land, numbers } = scene('blade');
    z.pos.z = -1;
    m.skill(p, 'E');
    land(HEROES.blade.e.hits.at(-1)!);
    expect(numbers()).toEqual(Array(4).fill([[p.id, 2000], [z.id, -2000]]).flat());
    expect(m.slot(p).damageLeft).toBe(0);
  });

  it('không hiện số khi hụt hoặc mục tiêu được bảo vệ lúc hồi sinh', () => {
    for (const protectedTarget of [true, false]) {
      const { p, z, m, land, numbers } = scene('guardian');
      if (protectedTarget) { z.pos.z = -1; z.spawnProtectedUntil = 12; }
      m.attack(p, true);
      land(HEROES.guardian.heavy.hits[0]);
      expect(numbers()).toEqual([]);
    }
  });

  it('quái cào Hero báo máu thực mất cho đúng bên', () => {
    const { p, z, m, land, numbers } = scene('guardian');
    z.pos.z = -1; z.yaw = Math.PI;
    m.rules.drain();
    m.attack(z, false);
    land(0.2);
    expect(numbers()).toEqual([[z.id, 800], [p.id, -800]]);
  });
});

describe('Đại Dịch – đường vung', () => {
  it('góc thứ nhất: cả 8 chủng và 3 Hero giáng tiếp qua điểm trúng rồi mới thu tay', () => {
    const { p, m } = scene('guardian'), vm = new VmCreature(new THREE.Group());
    const hand = (vm.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones[BONES.indexOf('Hand_R')];
    // Quái vật cào nhiều chiều: hướng đi của vuốt tay phải trên màn hình [ngang, dọc] từ lúc lấy đà tới hết đà
    const WAY: Record<RakeCut, [number, number]> = { slash: [-1, -1], swat: [0, -1], wide: [-1, 0], rise: [-1, 1], cross: [0, -1], chop: [0, -1], scissor: [-1, 0], lift: [0, 1], rip: [1, 0] };
    for (const form of FORMS) for (const heavy of [false, true]) {
      const at = (fraction: number) => {
        const swing: SwingPose = { k: fraction * 0.42, hit: 0.42, heavy, arm: 'R' };
        vm.update({ ...m.look(p)!, form, swing }, p, 0, 0, 0, 0);
        const tip = isHeroForm(form) ? new THREE.Vector3(...BLADE[form].tip) : new THREE.Vector3(...CLAW_TIP[form].R);
        return hand.localToWorld(tip);
      };
      if (!isHeroForm(form)) {
        const { cut } = rakeStroke(form, heavy, false), [wx, wy] = WAY[cut], up = at(BEAT.from), hit = at(1), low = at(BEAT.to), name = `${form} ${cut}`;
        if (wx) { expect((hit.x - up.x) * wx, name).toBeGreaterThan(0.1); expect((low.x - hit.x) * wx, name).toBeGreaterThan(0.05); }
        if (wy) { expect((hit.y - up.y) * wy, name).toBeGreaterThan(0.1); expect((low.y - hit.y) * wy, name).toBeGreaterThan(0.05); }
        expect(at(1 / 0.42).distanceTo(at(0)), name).toBeLessThan(1e-3);   // cào xong tay về đúng chỗ cũ
        continue;
      }
      const y = (fraction: number) => at(fraction).y;
      const up = y(BEAT.from), hit = y(1), low = y(BEAT.to);
      expect(up, form).toBeGreaterThan(hit);
      expect(low, form).toBeLessThan(hit - 0.08);
      expect(low, form).toBeLessThan(-0.32);
      expect(y(1 / 0.42), form).toBeCloseTo(y(0));
    }
  });

  it('góc thứ ba: mũi kiếm và rìu bổ xuống dưới ngực sau khi trúng', () => {
    for (const form of ['guardian', 'blade', 'thunder'] as const) {
      const tip = (k: number) => bladeAt(form, { k, hit: 0.5, heavy: form !== 'blade', arm: 'R' }, 'R')[1].y;
      expect(tip(0.5 * BEAT.to), form).toBeLessThan(Math.min(-0.35, tip(0.5) - 0.2));
    }
  });
});

describe('Đại Dịch – vết chém trên tường', () => {
  it('đúng lúc trúng, đúng tầm, gửi cùng điểm và pháp tuyến cho máy khách', () => {
    const { p, m, g, fx, sent, land } = scene('guardian'), a = HEROES.guardian.heavy;
    expect(m.attack(p, true)).toBe(true);
    land(a.hits[0] - 0.001);
    expect(g.wallMark).not.toHaveBeenCalled();
    land(a.hits[0]);
    expect(g.wallMark).toHaveBeenCalledWith(p, a.range);
    expect(fx.at(-1)).toMatchObject({ k: 'scratch', at: wall, hero: 'guardian', heavy: true });
    expect(sent.at(-1)).toEqual({ t: 'infx', c: p.id, fx: fx.at(-1) });
  });

  it('liên trảm đổi tay đúng thứ tự dù một khung xử lý cả bốn nhát', () => {
    const { p, m, fx, land } = scene('blade');
    expect(m.skill(p, 'E')).toBe(true);
    land(HEROES.blade.e.hits.at(-1)!);
    expect(fx.filter(e => e.k === 'scratch').map(e => e.left)).toEqual([false, true, false, true]);
  });

  it('không để vết khi ngoài tầm, gặp nước hay đã chém trúng quái', () => {
    for (const surface of [null, [...wall.slice(0, 6), 'water'], wall]) {
      const { p, z, m, g, fx, land } = scene('guardian', surface);
      if (surface === wall) z.pos.z = -1;
      m.attack(p, false);
      land(HEROES.guardian.light.hits[0]);
      expect(fx.some(e => e.k === 'scratch')).toBe(false);
      if (surface === wall) {
        expect(g.wallMark).not.toHaveBeenCalled();
        expect(z.health).toBeLessThan(12000);
      }
    }
  });
});
