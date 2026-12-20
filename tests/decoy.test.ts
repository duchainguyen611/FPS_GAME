import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Character, newWeapon } from '../src/game/character';
import { GRENADE_RULES, Grenades } from '../src/game/grenades';
import { decoyGun, WEAPONS, type GrenadeId, type WeaponId } from '../src/game/weapons';
import type { AABB } from '../src/world/collision';

// Lựu mồi (người dùng 2026-12-11): chạm đất thì giả tiếng súng mạnh nhất người ném mang ~15 giây, rồi tự nổ nhỏ.

const FLOOR = [{ minX: -50, minY: -1, minZ: -50, maxX: 50, maxY: 0, maxZ: 50 }] as AABB[];

/** Ném một quả lựu mồi xuống sàn phẳng rồi chạy mô phỏng `secs` giây, ghi lại các sự kiện. */
function runDecoy(owner: Character, secs: number) {
  const shots: { gun: WeaponId; t: number }[] = [];
  const blasts: GrenadeId[] = [];
  const g = new Grenades(new THREE.Scene(), {
    detonate: (type) => blasts.push(type),
    bounce() {}, smokePop() {}, fireSound() {},
    decoyShot: (_p, _o, gun) => shots.push({ gun, t }),
  });
  g.throw(owner, 'luuMoi', new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(2, 0, 0));
  const dt = 1 / 64;
  let t = 0;
  for (; t < secs; t += dt) g.update(dt, t, FLOOR);
  return { g, shots, blasts };
}

function thief(primary: WeaponId | null) {
  const c = new Character('Khủng bố', 'orange', false);
  c.side = 'attack';
  c.slots = { knife: newWeapon('dao'), secondary: newWeapon('glock18') };
  if (primary) c.slots.primary = newWeapon(primary);
  return c;
}

describe('lựu mồi', () => {
  it('giả tiếng súng chính khi có, không thì súng lục', () => {
    expect(decoyGun(thief('awp'))).toBe('awp');
    expect(decoyGun(thief(null))).toBe('glock18');
  });

  it('nằm yên trên đất thì bắn giả bằng súng người ném đang mang', () => {
    const { g, shots } = runDecoy(thief('ak47'), 5);
    expect(g.decoys).toHaveLength(1);
    expect(shots.length).toBeGreaterThan(2);
    expect(shots.every((s) => s.gun === 'ak47')).toBe(true);
  });

  it('súng tự động bắn theo loạt đúng nhịp bắn của súng', () => {
    const { shots } = runDecoy(thief('ak47'), 6);
    const gaps = shots.slice(1).map((s, i) => s.t - shots[i].t);
    const inBurst = gaps.filter((d) => d < GRENADE_RULES.decoyGap[0]);
    expect(inBurst.length).toBeGreaterThan(0);
    for (const d of inBurst) expect(d).toBeCloseTo(60 / WEAPONS.ak47.rpm, 1);
  });

  it('hết thời gian thì ngừng bắn, tự nổ một lần và biến mất', () => {
    const { g, shots, blasts } = runDecoy(thief('ak47'), GRENADE_RULES.decoyDuration + 3);
    expect(blasts).toEqual(['luuMoi']);
    expect(g.decoys).toHaveLength(0);
    const last = shots[shots.length - 1].t;
    expect(last).toBeLessThan(GRENADE_RULES.decoyDuration + 2);
  });

  it('át tiếng: chỉ khi đang bắn và ở gần', () => {
    const { g } = runDecoy(thief('ak47'), 3);
    const d = g.decoys[0];
    expect(g.decoyNear(d.pos.x + 3, d.pos.z, d.lastShot + 0.1)).toBe(true);
    expect(g.decoyNear(d.pos.x + GRENADE_RULES.decoyMaskRadius + 5, d.pos.z, d.lastShot + 0.1)).toBe(false);
    expect(g.decoyNear(d.pos.x + 3, d.pos.z, d.lastShot + 5)).toBe(false);
  });
});
