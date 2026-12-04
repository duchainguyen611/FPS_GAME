import { describe, expect, it } from 'vitest';
import { computeDamage } from '../src/game/damage';
import { WEAPONS } from '../src/game/weapons';
import { traceBullet, traceMulAt } from '../src/world/collision';

const hit = (id: keyof typeof WEAPONS, group: 'head' | 'chest' | 'stomach' | 'legs', armor = 100, helmet = true, distance = 5) => {
  const w = WEAPONS[id];
  return computeDamage({ base: w.damage, armorPen: w.armorPen, rangeMod: w.rangeMod, distance, group, armor, helmet });
};

describe('sát thương', () => {
  it('Đại Bàng: 1 phát vào đầu hạ gục kể cả có mũ', () => {
    expect(hit('daiBang', 'head').health).toBeGreaterThanOrEqual(100);
  });
  it('Kim Ưng: cần 2 phát vào đầu nếu có mũ, 1 phát nếu không mũ', () => {
    expect(hit('kimUng', 'head').health).toBeLessThan(100);
    expect(hit('kimUng', 'head', 0, false).health).toBeGreaterThanOrEqual(100);
  });
  it('mũ chặn phát vào đầu của súng lục thường', () => {
    expect(hit('ongVoVe', 'head').health).toBeLessThan(100);
    expect(hit('sonCa', 'head').health).toBeLessThan(100);
    expect(hit('ongVoVe', 'head', 100, false).health).toBeGreaterThanOrEqual(100);
  });
  it('chân không được giáp bảo vệ, hệ số 0,75', () => {
    const r = hit('daiBang', 'legs', 100, true, 0);
    expect(r.health).toBe(27);
    expect(r.armor).toBe(0);
  });
  it('bụng x1,25 và có giáp giảm sát thương', () => {
    const noArmor = hit('daiBang', 'stomach', 0, false, 0).health;
    const armored = hit('daiBang', 'stomach', 100, true, 0).health;
    expect(noArmor).toBe(45);
    expect(armored).toBeLessThan(noArmor);
  });
  it('sát thương giảm theo khoảng cách', () => {
    expect(hit('daiBang', 'chest', 0, false, 60).health).toBeLessThan(hit('daiBang', 'chest', 0, false, 1).health);
  });
  it('hết giáp thì phần thiếu dồn sang máu', () => {
    const r = hit('daiBang', 'chest', 1, true, 0);
    expect(r.armor).toBe(1);
    expect(r.health).toBeGreaterThan(Math.floor(36 * 0.775));
  });
  it('Hổ Mang: 1 phát vào đầu hạ gục kể cả có mũ', () => {
    expect(hit('hoMang', 'head', 100, true, 10).health).toBeGreaterThanOrEqual(100);
  });
  it('Diều Hâu: 1 phát vào thân là hạ (có giáp), vào chân thì không', () => {
    expect(hit('dieuHau', 'chest', 100, true, 30).health).toBeGreaterThanOrEqual(100);
    expect(hit('dieuHau', 'legs', 100, true, 30).health).toBeLessThan(100);
  });
  it('Búa Tạ: cả chùm 9 viên ở gần đủ hạ, ở xa yếu hẳn', () => {
    const near = hit('buaTa', 'chest', 100, true, 3).health * 9;
    const far = hit('buaTa', 'chest', 100, true, 30).health * 9;
    expect(near).toBeGreaterThanOrEqual(100);
    expect(far).toBeLessThan(near * 0.5);
  });
});

describe('xuyên vật mỏng', () => {
  const wood = { minX: -1, maxX: 1, minY: 0, maxY: 3, minZ: 4.9, maxZ: 5.05, kind: 'wood' as const };
  const wall = { ...wood, kind: 'wall' as const };
  const thickCrate = { minX: -1, maxX: 1, minY: 0, maxY: 3, minZ: 4, maxZ: 6, kind: 'crate' as const };
  const o = { x: 0, y: 1.5, z: 0 }, d = { x: 0, y: 0, z: 1 };
  it('đạn súng trường xuyên ván gỗ, sát thương giảm', () => {
    const tr = traceBullet([wood], o, d, 50, WEAPONS.daiBang.penetration);
    expect(tr.stopT).toBe(50);
    expect(tr.layers.length).toBe(1);
    const m = traceMulAt(tr, 10);
    expect(m).toBeGreaterThan(0.5);
    expect(m).toBeLessThan(1);
    expect(traceMulAt(tr, 3)).toBe(1);
  });
  it('tường và thùng dày thì chặn đạn', () => {
    expect(traceBullet([wall], o, d, 50, 2.5).stopT).toBeCloseTo(4.9);
    expect(traceBullet([thickCrate], o, d, 50, 2.5).stopT).toBeCloseTo(4);
  });
});
