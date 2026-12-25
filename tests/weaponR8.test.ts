import { describe, expect, it } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import { patternAt, WEAPONS } from '../src/game/weapons';

// Người dùng 2026-12-25: "sửa lại cách bắn của cối xay… đạn bay hẳn ra chỗ khác xa".
describe('Cối Xay (R8)', () => {
  const r8 = WEAPONS.r8, DT = 1 / 128;
  /** Bắn liên tiếp `n` phát cách nhau 60/rpm giây; trả về độ lệch xa nhất có thể (độ) của từng phát. */
  const worst = (n: number, rpm: number, extra: number) => {
    const c = new Character('thử', 'blue', false), out: number[] = [];
    c.prepareRound('defend', false); c.slots.secondary = newWeapon('r8'); c.current = 'secondary'; c.onGround = true;
    let t = 10;
    for (let i = 0; i < n; i++) {
      const [y, p] = patternAt(r8, c.recoil);
      out.push(Math.hypot(y, p) + c.inaccuracy() + extra);
      c.recoil += 1; c.lastShotTime = t; c.weapon.mag--;
      for (let k = 0; k < Math.round((60 / rpm) / DT); k++) { t += DT; c.tickWeapon(t, DT, false); }
    }
    return out;
  };
  it('bắn từng phát: phát nào cũng nằm trong nửa độ quanh tâm', () => {
    expect(Math.max(...worst(8, r8.rpm, 0))).toBeLessThanOrEqual(0.5);
  });
  it('quạt cò cả băng không văng quá 9 độ', () => {
    expect(r8.fan).toBeDefined();
    expect(Math.max(...worst(8, r8.fan!.rpm, r8.fan!.spread))).toBeLessThan(9);
  });
  it('vừa đi vừa bắn không tản hơn súng lục nặng khác', () => {
    expect(r8.spreadMove).toBeLessThanOrEqual(WEAPONS.deagle.spreadMove);
  });
});
