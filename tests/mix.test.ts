import { describe, expect, it } from 'vitest';
import { BUSES, CALM, levelsAt, mixPlan, type Duck } from '../src/audio/mix';

describe('bộ trộn êm tai của Vượt ải', () => {
  const ducks = (o: Partial<Record<Duck, number>>) => new Map(Object.entries(o) as [Duck, number][]);
  it('không có gì ưu tiên thì về mức thường ngày; súng đồng đội luôn nhỏ hơn súng mình', () => {
    expect(levelsAt(ducks({ voice: 3 }), 3)).toEqual(CALM.base);
    for (const k of [undefined, 'voice', 'radio', 'warn', 'strike'] as const) { const l = levelsAt(ducks(k ? { [k]: 1 } : {}), 0); expect(l.squad).toBeLessThan(l.own); }
  });
  it('giọng boss không bao giờ bị nhỏ đi, và lúc boss nói thì mọi tiếng khác nhỏ xuống', () => {
    const l = levelsAt(ducks({ voice: 2, warn: 2, strike: 2, radio: 2 }), 1);
    expect(l.voice).toBe(1);
    for (const b of BUSES) if (b !== 'voice') expect(l[b]).toBeLessThanOrEqual(CALM.base[b] * 0.5);
  });
  it('hai tiếng ưu tiên cùng lúc lấy mức nhỏ nhất, hết tiếng nào thì trả lại phần của tiếng đó', () => {
    const plan = mixPlan(ducks({ voice: 2, warn: 5 }), 1);
    expect(plan.map((p) => p.t)).toEqual([1, 2, 5]);
    expect(plan.map((p) => p.levels.own / CALM.base.own)).toEqual([CALM.duck.voice.own, CALM.duck.warn.own, 1].map((v) => expect.closeTo(v, 6)));
  });
});
