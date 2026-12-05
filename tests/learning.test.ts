import { describe, expect, it } from 'vitest';
import { ATTACK_PLAYS, Learner, resetLearning } from '../src/ai/learning';

describe('bot tự học', () => {
  it('chọn lối hay thắng nhiều hơn sau khi học', () => {
    resetLearning();
    const l = new Learner();
    for (let i = 0; i < 30; i++) {
      l.record('attack', 'B-fast', 1, 1);
      l.record('attack', 'A-default', 0, 1);
    }
    let fast = 0, bad = 0;
    for (let i = 0; i < 400; i++) {
      const p = l.choose('attack', ATTACK_PLAYS);
      if (p === 'B-fast') fast++;
      if (p === 'A-default') bad++;
    }
    expect(fast).toBeGreaterThan(200);
    expect(bad).toBe(0);
  });

  it('vẫn thử lối chưa biết khi chưa có kinh nghiệm', () => {
    resetLearning();
    const l = new Learner();
    const seen = new Set<string>();
    for (let i = 0; i < 300; i++) seen.add(l.choose('attack', ATTACK_PLAYS));
    expect(seen.size).toBe(ATTACK_PLAYS.length);
  });

  it('tìm góc hay bị bắn chết', () => {
    resetLearning();
    const l = new Learner();
    expect(l.hotspot('A')).toBeNull();
    l.danger('A', { x: 5, z: 5 });
    l.danger('A', { x: 6, z: 5.5 });
    l.danger('A', { x: 30, z: 30 });
    const h = l.hotspot('A')!;
    expect(Math.hypot(h.x - 5.5, h.z - 5.2)).toBeLessThan(2);
  });
});
