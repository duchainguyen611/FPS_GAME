import { describe, expect, it } from 'vitest';
import { bombDamageAt, bombSafeRadius, defuseNeed, shouldEscape } from '../src/ai/tactics/bombEscape';

describe('chạy khỏi bom sắp nổ', () => {
  it('bán kính an toàn: sát thương ở mép còn nhỏ, ở gần bom thì chết', () => {
    const R = bombSafeRadius();
    expect(bombDamageAt(R)).toBeLessThanOrEqual(15.01);
    expect(bombDamageAt(10)).toBeGreaterThan(100);
    expect(R).toBeGreaterThan(25);
  });

  it('bên Công: bên Thủ còn kịp gỡ thì ở lại đấu súng, dù bom sắp nổ', () => {
    expect(shouldEscape({ side: 'attack', runDist: 30, bombTimeLeft: 6, defuseWillFinish: false, defuseStillPossible: true })).toBe(false);
  });

  it('bên Công: bên Thủ không còn ai kịp gỡ thì chạy', () => {
    expect(shouldEscape({ side: 'attack', runDist: 30, bombTimeLeft: 9, defuseWillFinish: false, defuseStillPossible: false })).toBe(true);
  });

  it('bên Công không chạy khi địch đang gỡ kịp (phải cản gỡ)', () => {
    expect(shouldEscape({ side: 'attack', runDist: 30, bombTimeLeft: 3, defuseWillFinish: true, defuseStillPossible: false })).toBe(false);
  });

  it('bên Thủ còn người kịp gỡ thì ở lại; hết ai kịp gỡ thì chạy', () => {
    const base = { side: 'defend' as const, runDist: 30, bombTimeLeft: 7, defuseWillFinish: false };
    expect(shouldEscape({ ...base, defuseStillPossible: true })).toBe(false);
    expect(shouldEscape({ ...base, defuseStillPossible: false })).toBe(true);
  });

  it('kịp gỡ hay không: có kit nhanh hơn, ở xa thì cần thêm thời gian chạy tới', () => {
    expect(defuseNeed(0, true)).toBeLessThan(defuseNeed(0, false));
    expect(defuseNeed(20, true)).toBeGreaterThan(defuseNeed(0, true));
  });

  it('đã ở ngoài bán kính nổ thì không cần chạy', () => {
    expect(shouldEscape({ side: 'attack', runDist: 0, bombTimeLeft: 1, defuseWillFinish: false, defuseStillPossible: false })).toBe(false);
  });
});
