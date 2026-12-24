import { describe, it, expect } from 'vitest';
import { boltRecoil, BOLT_CYCLE, BOLT_BACK_FRAC } from '../../../src/game/fpBolt';

const STEP = 1 / 60;

describe('boltRecoil', () => {
  it('bắt đầu và kết thúc ở 0', () => {
    expect(boltRecoil(0)).toBe(0);
    expect(boltRecoil(BOLT_CYCLE)).toBe(0);
    expect(boltRecoil(-0.01)).toBe(0);
  });
  it('lùi hết ở cuối pha lùi, trong 60–80 ms', () => {
    expect(boltRecoil(BOLT_CYCLE * BOLT_BACK_FRAC)).toBeCloseTo(1, 5);
    expect(BOLT_CYCLE).toBeGreaterThanOrEqual(0.06);
    expect(BOLT_CYCLE).toBeLessThanOrEqual(0.08);
  });
  it('luôn trong [0,1] và đơn điệu giảm sau đỉnh', () => {
    let prev = 1;
    for (let t = BOLT_CYCLE * BOLT_BACK_FRAC; t < BOLT_CYCLE; t += STEP / 4) {
      const v = boltRecoil(t);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(prev + 1e-9);
      prev = v;
    }
  });
  it('bắn liên tục không cộng dồn: phát mới đặt lại t, giá trị không vượt 1', () => {
    let t = 0, max = 0;
    for (let i = 0; i < 600; i++) { t += STEP; if (i % 6 === 0) t = 0; max = Math.max(max, boltRecoil(t)); }
    expect(max).toBeLessThanOrEqual(1);
  });
});
