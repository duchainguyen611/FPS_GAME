import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { TeamBrain } from '../src/ai/teamBrain';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';

const { map, nav } = prepareMap('sai_gon');
const player = (id: number, team: 'blue' | 'orange') => {
  const c = new Character(String(id), team, false, id);
  c.prepareRound(team === 'blue' ? 'attack' : 'defend', false);
  return c;
};

describe('Team observations', () => {
  it('keeps varied destinations on the same walkable floor', () => {
    const brain = new TeamBrain('blue', map, undefined, undefined, undefined, nav);
    for (const base of map.holds.mid) {
      for (let i = 0; i < 12; i++) {
        const point = brain['varyPoint'](base, 1);
        expect(point.y).toBe(base.y);
        expect(nav.isFree(point.x, point.z, point.y)).toBe(true);
      }
    }
  });
  it('records each opponent once at the observed site while the callout is pending', () => {
    const brain = new TeamBrain('blue', map);
    const observer = player(1, 'blue');
    const enemy = player(2, 'orange');
    const { x, z } = map.siteCenters.C;
    enemy.pos.set(x, 0, z);
    brain.spot(observer, enemy, 1);
    brain.spot(observer, enemy, 1.1);
    expect(brain['defSeen'].C.size).toBe(1);
    expect(brain['defSeen'].A.size).toBe(0);
    expect(brain.memory.has(enemy.id)).toBe(false);
    const price = enemy.weapon.def.price;
    enemy.current = 'knife';
    enemy.pos.set(0, 0, 0);
    brain.memory.flush(4);
    expect(brain.memory.get(enemy.id)?.pos.x).toBe(x);
    expect(brain['observedPrices'].get(enemy.id)).toBe(price);
    brain.forget(enemy.id);
    expect(brain['observedPrices'].has(enemy.id)).toBe(false);
  });

  it('updates the last observed site on defense', () => {
    const brain = new TeamBrain('orange', map);
    brain.side = 'defend';
    const observer = player(3, 'orange');
    const enemy = player(4, 'blue');
    for (const site of map.sites) {
      const { x, z } = map.siteCenters[site];
      enemy.pos.set(x, 0, z);
      brain.spot(observer, enemy, 2);
      expect(brain['attackSeen'].get(enemy.id)).toBe(site);
    }
  });

  it('keeps anonymous noise separate from sightings and expires it', () => {
    const brain = new TeamBrain('blue', map);
    const here = new Vector3();
    const sound = new Vector3(1, 0, 1);
    brain.hearNoise(sound, 2);
    sound.set(9, 0, 9);
    expect(brain.memory.size).toBe(0);
    expect(brain.freshest(here, 2.5, 3)?.x).toBe(1);
    expect(brain.freshest(here, 4, 3)).toBeNull();
  });
});
