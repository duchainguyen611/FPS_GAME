import { describe, expect, it } from 'vitest';
import { ATTACK_PLAYS, DEFEND_PLAYS, Learner, resetLearning } from '../src/ai/learning';

describe('bot tự học', () => {
  it('học chuỗi đổi khu, giảm tin khi đối thủ đổi thói quen và không đoán khi mất dấu', () => {
    resetLearning();
    const learner = new Learner();
    const note = (site: 'A' | 'B' | null) => learner.record('defend', 'balanced', 0, 1, false, { site });
    note('A'); note('B'); note('A');
    expect(learner.nextSite()).toBeNull();
    note('B'); note('A');
    expect(learner.nextSite()).toBe('B');
    note('A');
    expect(learner.nextSite()).toBeNull();
    note(null);
    expect(learner.nextSite()).toBeNull();
    resetLearning();
  });
  it('chỉ hỗ trợ phe yếu theo kết quả thật, tách từng bản đồ và bỏ dần kết quả cũ', () => {
    resetLearning();
    const learner = new Learner('ha_noi');
    const hueStart = new Learner('hue').reactionOffset('attack');
    for (let i = 0; i < 23; i++) {
      learner.record('attack', 'A-fast', 1, 1, true);
      learner.record('defend', 'balanced', 0, 1, false);
    }
    expect(learner.support('defend')).toBe(0);
    expect(learner.reactionOffset('attack')).toBe(0.2);
    learner.record('attack', 'A-fast', 1, 1, true);
    expect(learner.reactionOffset('attack')).toBeGreaterThan(0);
    expect(learner.reactionOffset('defend')).toBe(-learner.reactionOffset('attack'));
    expect(new Learner('hue').reactionOffset('attack')).toBe(hueStart);
    expect(new Learner('ha_noi').support('defend')).toBe(1);
    expect(learner.support('attack')).toBe(0);
    expect(new Learner('hue').support('defend')).toBe(0);
    for (let i = 0; i < 96; i++) learner.record('attack', 'B-fast', 0.7, 1, i % 2 === 0);
    expect(learner.support('defend')).toBe(0);
    expect(learner.support('attack')).toBe(0);
    for (let i = 0; i < 64; i++) learner.record('attack', 'B-fast', 0.7, 1, false);
    expect(learner.support('attack')).toBe(1);
    expect(learner.reactionOffset('attack')).toBe(-0.2);
    expect(learner.support('defend')).toBe(0);
    resetLearning();
  });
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

  it('thua 2 vòng liền cùng một lối → vòng sau bắt buộc đổi lối, dù lối đó từng thắng nhiều', () => {
    resetLearning();
    const l = new Learner();
    for (let i = 0; i < 40; i++) l.record('attack', 'A-default', 1, 1, true);
    l.record('attack', 'A-default', 0, 1, false);
    l.record('attack', 'A-default', 0, 1, false);
    expect(l.lostStreak('attack')).not.toBeNull();
    for (let i = 0; i < 200; i++) expect(l.choose('attack', ATTACK_PLAYS)).not.toBe('A-default');
  });

  it('thua 2 vòng liền với 2 lối khác nhau → không lặp lại lối nào trong 2 vòng đó; cấm thêm theo khu', () => {
    resetLearning();
    const l = new Learner();
    l.record('attack', 'A-fast', 0, 1, false, { site: 'A' });
    l.record('attack', 'A-split', 0, 1, false, { site: 'A' });
    for (let i = 0; i < 200; i++) {
      const p = l.choose('attack', ATTACK_PLAYS, {}, (q) => q[0] === 'A');
      expect(p.startsWith('B')).toBe(true);
    }
    // Thủ: thua 2 vòng liền → đổi cách xếp người
    l.record('defend', 'stackA', 0, 1, false);
    l.record('defend', 'balanced', 0, 1, false);
    for (let i = 0; i < 200; i++) expect(['stackA', 'balanced']).not.toContain(l.choose('defend', DEFEND_PLAYS));
  });

  it('thắng lại thì hết bị ép đổi', () => {
    resetLearning();
    const l = new Learner();
    l.record('attack', 'B-fast', 0, 1, false);
    l.record('attack', 'B-fast', 0, 1, false);
    l.record('attack', 'B-fast', 1, 1, true);
    expect(l.lostStreak('attack')).toBeNull();
  });
});
