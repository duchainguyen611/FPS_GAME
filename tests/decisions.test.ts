import { describe, expect, it } from 'vitest';
import { DECISION_LEARN } from '../src/ai/config';
import { ctxKeys, DecisionLearner, type DecisionCtx } from '../src/ai/decisions';
import type { KV } from '../src/ai/store';

const CTX: DecisionCtx = { side: 'defend', hp: 80, advantage: 0, weapon: 'rifle' };
const W = DECISION_LEARN.window;

function memKV(): KV & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, get: (k) => data.get(k) ?? null, set: (k, v) => { data.set(k, v); }, remove: (k) => { data.delete(k); } };
}

describe('học từng quyết định của bot', () => {
  it('hạ được địch trong hạn thì lựa chọn được 1 điểm', () => {
    const L = new DecisionLearner();
    const pushed = L.decide(1, 'chase', CTX, 0, 'push', 'hold', true);
    L.kill(1, W - 1);
    expect(L.rate('chase', CTX, pushed ? 'push' : 'hold')).toBe(1);
    expect(L.pendingOf(1)).toBe(0);
  });

  it('bị hạ trong hạn thì lựa chọn bị 0 điểm', () => {
    const L = new DecisionLearner();
    const r = L.decide(1, 'fallback', CTX, 0, 'retreat', 'fight', true);
    L.death(1, 2);
    expect(L.rate('fallback', CTX, r ? 'retreat' : 'fight')).toBe(0);
  });

  it('hết hạn không có gì xảy ra thì nhận điểm trung tính của lựa chọn', () => {
    const L = new DecisionLearner();
    const r = L.decide(1, 'investigate', CTX, 0, 'go', 'stay', false);
    const action = r ? 'go' : 'stay';
    L.tick(W + 0.1);
    expect(L.rate('investigate', CTX, action)).toBeCloseTo(DECISION_LEARN.neutral[action]);
  });

  it('hạ được địch sau khi hết hạn thì không tính cho lựa chọn cũ', () => {
    const L = new DecisionLearner();
    const r = L.decide(1, 'chase', CTX, 0, 'push', 'hold', true);
    L.kill(1, W + 1);
    expect(L.rate('chase', CTX, r ? 'push' : 'hold')).toBeNull();
  });

  it('kết quả của bot này không chấm cho lựa chọn của bot khác', () => {
    const L = new DecisionLearner();
    L.decide(1, 'chase', CTX, 0, 'push', 'hold', true);
    L.kill(2, 1);
    expect(L.pendingOf(1)).toBe(1);
  });

  it('cùng loại quyết định phải chờ hết thời gian nghỉ mới hỏi lại', () => {
    const L = new DecisionLearner();
    L.decide(1, 'chase', CTX, 10, 'push', 'hold', true);
    expect(L.canAsk(1, 'chase', 10 + DECISION_LEARN.cooldown - 0.1)).toBe(false);
    expect(L.canAsk(1, 'chase', 10 + DECISION_LEARN.cooldown)).toBe(true);
    expect(L.canAsk(1, 'fallback', 10)).toBe(true);
  });

  it('học đủ nhiều thì chọn lựa chọn hay thắng dù luật khuyên ngược lại', () => {
    const L = new DecisionLearner();
    // Đuổi theo luôn chết, đứng canh luôn hạ được địch
    for (let i = 0; i < 200; i++) {
      const t = i * 100;
      const push = L.decide(1, 'chase', CTX, t, 'push', 'hold', true);
      if (push) L.death(1, t + 1); else L.kill(1, t + 1);
    }
    let holds = 0;
    for (let i = 0; i < 50; i++) if (!L.decide(2, 'chase', CTX, 1e6 + i * 100, 'push', 'hold', true)) holds++;
    expect(holds).toBeGreaterThanOrEqual(45);
  });

  it('kinh nghiệm tình huống thô dùng được cho tình huống chi tiết chưa gặp', () => {
    const [fine, coarse] = ctxKeys('chase', CTX);
    const [fine2, coarse2] = ctxKeys('chase', { ...CTX, hp: 20, weapon: 'smg' });
    expect(fine).not.toBe(fine2);
    expect(coarse).toBe(coarse2);
  });

  it('lưu kinh nghiệm vào kho và nạp lại được', async () => {
    const kv = memKV();
    const L = new DecisionLearner(kv);
    const r = L.decide(1, 'chase', CTX, 0, 'push', 'hold', true);
    L.kill(1, 1);
    await new Promise((res) => setTimeout(res, 600));
    const L2 = new DecisionLearner(kv);
    expect(L2.rate('chase', CTX, r ? 'push' : 'hold')).toBe(1);
  });

  it('mỗi bot học riêng và nạp lại đúng hồ sơ của mình', async () => {
    const profiles = new DecisionLearner(memKV());
    const first = profiles.forBot('blue', 'An');
    const second = profiles.forBot('blue', 'Bình');
    const pick = first.decide(1, 'chase', CTX, 0, 'push', 'hold', true);
    const action = pick ? 'push' : 'hold';
    first.kill(1, 1);
    expect(second.rate('chase', CTX, action)).toBeNull();
    await new Promise((res) => setTimeout(res, 600));
    expect(profiles.forBot('blue', 'An').rate('chase', CTX, action)).toBe(1);
    expect(profiles.forBot('blue', 'Bình').rate('chase', CTX, action)).toBeNull();
  });
});
