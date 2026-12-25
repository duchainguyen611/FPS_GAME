import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Character } from '../src/game/character';
import { Game, type ShotFx } from '../src/game/game';
import { Match } from '../src/game/match';
import { WEAPONS, type WeaponDef } from '../src/game/weapons';
import type { AABB } from '../src/world/collision';

// Người dùng 2026-12-25: chém thường sau lưng chết luôn; một viên xiên chết cả hai đối thủ đứng cùng hàng; không để vết dao dưới nước.

interface Setup { inf?: unknown; boxes?: AABB[]; match?: Match; surface?: number | null; waterY?: number | null }
function arena(o: Setup = {}) {
  const g = Object.create(Game.prototype) as Record<string, any>;
  const kills: Character[] = [], melee: any[] = [];
  Object.assign(g, {
    time: 50, boxes: o.boxes ?? [], match: o.match ?? new Match('attack'), settings: { ff: 'off' }, inf: o.inf ?? null, shotNo: 0,
    effects: { surfaces: { along: (_e: Vector3, _d: Vector3, _r: number, n: Vector3) => { n.set(0, 0, 1); return o.surface ?? null; }, shapeHit: () => null } },
    water: {
      hitDistance: (e: Vector3, d: Vector3, max: number) => {
        if (o.waterY == null || d.y >= -1e-6) return null;
        const t = (o.waterY - e.y) / d.y;
        return t >= 0 && t <= max ? t : null;
      },
    },
    ui() {}, emit(e: any) { if (e.t === 'melee') melee.push(e); }, attackEndsGuard() {}, presentMelee() {}, guessFrom: () => null,
    brains: { blue: { report() {} }, orange: { report() {} } },
    kill(_a: Character, v: Character) { v.alive = false; v.health = 0; kills.push(v); },
  });
  return { g, kills, melee };
}
function man(id: number, team: 'blue' | 'orange', z: number, armor = 100) {
  const c = new Character(`c${id}`, team, false, id);
  c.prepareRound(team === 'blue' ? 'defend' : 'attack', false);
  c.pos.set(0, 0, z);
  c.yaw = 0;                                       // nhìn về −Z
  c.armor = armor; c.helmet = armor > 0;
  c.spawnProtectedUntil = 0;
  return c;
}
const shoot = (g: Record<string, any>, c: Character, def: WeaponDef, y: number) => {
  const fx: ShotFx = { imp: [], blood: [] };
  const eye = new Vector3(c.pos.x, y, c.pos.z);
  g.traceShot(c, def, eye, new Vector3(0, 0, -1), false, fx);
  return fx;
};
const AWP = WEAPONS.awp, HEAD = 1.65, CHEST = 1.25;

describe('dao sau lưng, người với người', () => {
  it('chém thường sau lưng giết ngay người đủ máu, đủ giáp', () => {
    const { g, kills } = arena(), a = man(1, 'blue', 0), v = man(2, 'orange', -1);
    g.chars = [a, v]; a.switchTo('knife', 0);
    g.melee(a);
    expect(kills).toEqual([v]);
  });
  it('chém thường trước mặt không giết ngay', () => {
    const { g, kills } = arena(), a = man(1, 'blue', 0), v = man(2, 'orange', -1);
    v.yaw = Math.PI; g.chars = [a, v]; a.switchTo('knife', 0);
    g.melee(a);
    expect(kills).toEqual([]);
    expect(v.health).toBeLessThan(100);
  });
});

describe('đạn xiên qua người', () => {
  it('một viên trúng ngực giết cả hai đối thủ đứng cùng hàng, kể cả người sau ở xa', () => {
    for (const back of [-11, -45]) {
      const { g, kills } = arena(), a = man(1, 'blue', 0), v1 = man(2, 'orange', -10), v2 = man(3, 'orange', back);
      g.chars = [a, v2, v1];
      const fx = shoot(g, a, AWP, CHEST);
      expect(kills).toEqual([v1, v2]);
      expect(fx.blood).toHaveLength(2);
    }
  });
  it('súng trường trúng đầu cũng giết cả hai, sát thương người sau bằng người trước', () => {
    const { g, kills } = arena(), a = man(1, 'blue', 0), v1 = man(2, 'orange', -10), v2 = man(3, 'orange', -30);
    g.chars = [a, v1, v2];
    shoot(g, a, WEAPONS.ak47, HEAD);
    expect(kills).toEqual([v1, v2]);
    const w = arena(), b = man(1, 'blue', 0), w1 = man(2, 'orange', -10), w2 = man(3, 'orange', -30);
    w.g.chars = [b, w1, w2];
    shoot(w.g, b, WEAPONS.ak47, CHEST);
    expect(w1.health).toBeLessThan(100);
    expect(w2.health).toBe(w1.health);
  });
  it('tối đa hai người, và tường đặc chắn giữa thì người sau không sao', () => {
    const { g, kills } = arena(), a = man(1, 'blue', 0), v = [-6, -8, -10].map((z, i) => man(i + 2, 'orange', z));
    g.chars = [a, ...v];
    shoot(g, a, AWP, CHEST);
    expect(kills).toEqual([v[0], v[1]]);
    const wall: AABB = { minX: -5, maxX: 5, minY: 0, maxY: 5, minZ: -9, maxZ: -7, kind: 'wall' };
    const w = arena({ boxes: [wall] }), b = man(1, 'blue', 0), w1 = man(2, 'orange', -5), w2 = man(3, 'orange', -11);
    w.g.chars = [b, w1, w2];
    shoot(w.g, b, AWP, CHEST);
    expect(w.kills).toEqual([w1]);
  });
  it('không xiên vào đồng đội; Tử chiến thì ai cũng là đối thủ', () => {
    const { g, kills } = arena(), a = man(1, 'blue', 0), v = man(2, 'orange', -6), mate = man(3, 'blue', -8);
    g.chars = [a, v, mate];
    shoot(g, a, AWP, CHEST);
    expect(kills).toEqual([v]);
    const d = arena({ match: new Match('attack', false, true) }), b = man(1, 'blue', 0), w1 = man(2, 'orange', -6), w2 = man(3, 'blue', -8);
    Object.assign(d.g, { ggEventNow: null });
    d.g.chars = [b, w1, w2];
    shoot(d.g, b, AWP, CHEST);
    expect(d.kills).toEqual([w1, w2]);
  });
  it('Đại Dịch giữ luật cũ: đạn dừng ở con đầu tiên', () => {
    const hit: Character[] = [], inf = { marked: () => false, damage: (_a: Character, v: Character) => hit.push(v) };
    const { g } = arena({ inf }), a = man(1, 'blue', 0), v1 = man(2, 'orange', -6), v2 = man(3, 'orange', -8);
    g.chars = [a, v1, v2];
    shoot(g, a, AWP, CHEST);
    expect(hit).toEqual([v1]);
  });
});

describe('vết dao dưới nước', () => {
  const swing = (waterY: number | null, pitch = -1.2) => {
    const { g, melee } = arena({ surface: 1.6, waterY }), a = man(1, 'blue', 0);
    a.pitch = pitch; g.chars = [a]; a.switchTo('knife', 0);
    g.melee(a);
    return melee[0].s;
  };
  it('chém xuống nước: không để lại vết trên đáy, chỉ toé nước ở mặt nước', () => {
    const s = swing(0.3);
    expect(s[6]).toBe('water');
    expect(s[1]).toBeCloseTo(0.3, 1);
  });
  it('mắt cũng ngập dưới nước: không để vết', () => { expect(swing(1.9, 0)).toBeNull(); });
  it('không có nước, hoặc mặt nước nằm dưới chỗ chém: vẫn có vết', () => {
    expect(swing(null)[6]).toBe('wall');
    expect(swing(-2)[6]).toBe('wall');
  });
});
