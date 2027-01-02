import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { GIFTS } from '../../src/game/vucDa/an';
import { MOBS, pveMul, squad } from '../../src/game/vucDa/config';
import type { Mob } from '../../src/game/vucDa/mobs';
import { WEAPONS, type WeaponId } from '../../src/game/weapons';
import { bench, idle } from './drive';

/** Luật bắn của năm súng lò rèn (src/game/vucDa/forgeGuns.ts), chạy qua đúng đường đạn của bàn thử. */
const STAGE_FLOOR = 5;
/** Người bắn ở giữa sân trống, quay mặt về −Z, quái đứng thẳng hàng trước mặt ở các quãng `at` (mét, lệch ngang). */
function range(id: WeaponId, at: [number, number][], big = false) {
  const b = bench('thuong', 7, 5), m = b.mode, c = b.chars[0];
  m.jump(STAGE_FLOOR); m['startWave'](0); m['groups'] = []; m.mobs.clear();
  for (const o of b.chars) m.slot(o).guard = 1e9;
  m.slot(c).took = [id]; m.slot(c).gun.relic = true; m['arm'](c); c.current = 'primary'; c.drawEnd = 0; c.nextFire = 0;
  const mid = m.midYard(), open = (x: number, z: number) => m.fits(x, m.floorAt(x, z), z);
  // Tìm một dải trống thật trong sân để bắn dọc theo −Z
  const spots: { x: number; z: number }[] = [];
  for (let dx = -12; dx <= 12; dx += 0.5) for (let dz = -14; dz <= 14; dz += 0.5) spots.push({ x: mid.x + dx, z: mid.z + dz });
  const p = spots.find((q) => open(q.x, q.z) && at.every(([f, s]) => open(q.x + s, q.z - f) && m.seesFrom({ x: q.x, y: 1.5, z: q.z }, { x: q.x + s, y: 1, z: q.z - f })))!;
  expect(p, 'có chỗ trống để đo').toBeDefined();
  b.chars.forEach((o, i) => { o.pos.set(p.x + (i ? 30 + i : 0), m.floorAt(p.x, p.z), p.z + (i ? 30 : 0)); });
  c.pos.set(p.x, m.floorAt(p.x, p.z), p.z); c.yaw = 0;
  const mobs = at.map(([f, s]) => { const o = m.mobs.add(squad(m.kind, big ? 'N2' : 'N1'), p.x + s, p.z - f); o.lair = -1; o.hp = o.max = 1e6; return o; });
  const eye = c.eye(new Vector3()), o = mobs[0]; if (o) c.pitch = Math.atan2(o.y + MOBS[o.kind].fly + MOBS[o.kind].height * 0.5 - eye.y, at[0][0]);
  return { b, m, c, mobs, shoot: () => { b.time += 5; c.nextFire = c.reloadEnd = 0; c.recoil = 0; c.weapon.mag = 5; b.tryFire(c); } };
}
const lost = (o: Mob) => o.max - o.hp;

describe('súng lò rèn', () => {
  it('năm khẩu mạnh hơn súng thường của chế độ, và chỉ tồn tại nhờ ấn', () => {
    for (const id of ['forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'] as const) {
      const d = WEAPONS[id], shot = d.damage * (d.pellets ?? 1) * pveMul(d), dps = (shot * d.mag) / ((d.mag * 60) / d.rpm + d.reloadTime);
      expect(GIFTS[id].set).toBe('forge'); expect(d.name).toBe(GIFTS[id].name); expect(dps, id).toBeCloseTo(200 * d.forge!, 0);
      const { m, c } = range(id, []), mate = m.host.chars[1]; expect(c.slots.primary!.def.id).toBe(id);
      m['setPhase']('prep', 20); expect(m.shopping).toBe(true); expect(m.request(mate, 'gun', id), 'kho không phát').toBe(false); expect(m.request(c, 'gun', id)).toBe(true);
    }
  });
  it('Nỏ Năm Tên: tên xuyên thêm đúng số quái ghi trên ấn', () => {
    const { c, mobs, shoot } = range('forge_crossbow', [[3, 0], [4.5, 0], [6, 0], [7.5, 0]]), pierce = GIFTS.forge_crossbow.p.pierce;
    c.weapon.def = { ...c.weapon.def, pellets: 1, pelletSpread: 0, spreadStand: 0, spreadCrouch: 0, spreadMove: 0, spreadPerShot: 0 };
    shoot(); expect(mobs.map((o) => lost(o) > 0)).toEqual(mobs.map((_, i) => i <= pierce));
  });
  it('Tia Xuyên Mây: tia xuyên cả hàng, và vào điểm yếu boss mạnh thêm', () => {
    const { m, c, mobs, shoot } = range('forge_ray', [[3, 0], [4.5, 0], [6, 0], [7.5, 0]]), def = { ...c.weapon.def, spreadStand: 0, spreadCrouch: 0, spreadMove: 0 };
    c.weapon.def = def; shoot(); expect(mobs.every((o) => lost(o) > 0)).toBe(true);
    const s = m.slot(c), at = (part: string) => m.gifts.gunMul(s, { kind: 'boss', id: 0, part, t: 5 }, def);
    expect(at('weak') / at('body')).toBeCloseTo(GIFTS.forge_ray.p.weak);
  });
  it('Pháo Rung Núi: nổ quanh chỗ trúng, đúng bán kính, không hại đồng đội; bắn vào đất cạnh quái vẫn nổ', () => {
    const { b, m, c, mobs, shoot } = range('forge_cannon', [[6, 0], [6, 2.2], [6, 6]]), p = GIFTS.forge_cannon.p, mate = b.chars[1];
    mate.pos.set(mobs[0].x - 1, mobs[0].y, mobs[0].z); m.slot(mate).guard = 0; const hp = mate.health;
    shoot();
    expect(lost(mobs[0])).toBeGreaterThan(0); expect(lost(mobs[1])).toBeCloseTo(p.damage * m.gunScale(c, WEAPONS.forge_cannon, { kind: 'mob', id: 0, part: 'body', t: 0 }), 0); expect(lost(mobs[2])).toBe(0); expect(mate.health).toBe(hp);
    const before = lost(mobs[1]); m.forge.shot(c, WEAPONS.forge_cannon, null, { x: 0, y: -1, z: 0 }, { x: mobs[1].x + 1, y: mobs[1].y, z: mobs[1].z });
    expect(lost(mobs[1])).toBeGreaterThan(before);
  });
  it('Họng Lửa: phun trúng mọi quái phía trước trong tầm, cháy tiếp rồi tắt; sau lưng và ngoài tầm thì không', () => {
    const { b, m, mobs, shoot } = range('forge_flame', [[4, 0], [5, 1], [8, -1], [13, 0], [-3, 0]]), p = GIFTS.forge_flame.p;
    shoot(); expect(mobs.map((o) => lost(o) > 0)).toEqual([true, true, true, false, false]);
    const hp = mobs[1].hp, dps = mobs[1].burnDps!; expect(dps).toBeCloseTo(p.burnDps * m.gunScale(b.chars[0], WEAPONS.forge_flame, { kind: 'mob', id: 0, part: 'body', t: 0 }), 3);
    for (const o of mobs) o.state = 'stun', o.until = 1e9;
    idle(b, p.burn + 0.4); const burned = hp - mobs[1].hp;
    expect(burned).toBeGreaterThan(dps * p.burn * 0.75); expect(burned).toBeLessThanOrEqual(dps * p.burn * 1.01);
    idle(b, 1); expect(hp - mobs[1].hp).toBeCloseTo(burned);
  });
  it('Rền Vang: đủ số viên trúng mới dội sóng, quái nhỏ choáng', () => {
    const { m, mobs, shoot } = range('forge_drum', [[5, 0], [5, 3], [5, 8]]), p = GIFTS.forge_drum.p;
    for (let i = 0; i < p.hits - 1; i++) shoot(); expect(lost(mobs[1])).toBe(0);
    shoot(); expect(lost(mobs[1])).toBeGreaterThanOrEqual(p.damage); expect(mobs[1].state).toBe('stun'); expect(mobs[1].until - m.time).toBeCloseTo(p.stun); expect(lost(mobs[2])).toBe(0);
  });
  it('máy khách biết con nào đang cháy', () => {
    const { m, mobs, shoot } = range('forge_flame', [[4, 0]]); shoot();
    const g = bench('thuong', 9).mode, n = JSON.parse(JSON.stringify(m.net())); g.applyNet(n);
    expect(g.mobs.get(mobs[0].id)!.burn! - g.time).toBeCloseTo(GIFTS.forge_flame.p.burn, 1);
  });
});
