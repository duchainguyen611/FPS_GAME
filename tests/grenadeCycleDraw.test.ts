import { expect, it } from 'vitest';
import { Character } from '../src/game/character';

const make = () => {
  const c = new Character('p', 'blue', true);
  c.prepareRound('defend', false);
  c.grenades = ['luuNo', 'luuChop', 'luuKhoi'];
  c.refreshGrenadeSlot('luuNo');
  c.switchTo('grenade', 0);
  return c;
};

it('đổi lựu khi đang cầm lựu: rút quả mới lên (drawEnd, chốt cắm lại, chưa được ném)', () => {
  const c = make();
  c.pinPulled = true;
  c.cycleGrenade(10);
  expect(c.weapon.def.id).toBe('luuChop');
  expect(c.drawEnd).toBeCloseTo(10 + c.weapon.def.drawTime);
  expect(c.nextFire).toBeGreaterThanOrEqual(c.drawEnd);
  expect(c.pinPulled).toBe(false);
});

it('đổi lựu không truyền time (đường cũ): chỉ đổi loại, không chạm drawEnd', () => {
  const c = make();
  const before = c.drawEnd;
  c.cycleGrenade();
  expect(c.weapon.def.id).toBe('luuChop');
  expect(c.drawEnd).toBe(before);
});

it('đang đặt/gỡ bom thì phím đổi lựu không làm gì', () => {
  const c = make();
  c.action = { kind: 'defuse', start: 0, end: 10 };
  c.cycleGrenade(5);
  expect(c.weapon.def.id).toBe('luuNo');
});
