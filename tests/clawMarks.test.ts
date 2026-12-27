import { describe, expect, it } from 'vitest';
import { clawMarks } from '../src/game/effects';

describe('vết cào trên tường theo tay vung', () => {
  it('đòn nhẹ: tay phải lệch phải, tay trái lệch trái và soi gương', () => {
    const [r] = clawMarks(false, false), [l] = clawMarks(false, true);
    expect(clawMarks(false, false)).toHaveLength(1);
    expect(r.side).toBeGreaterThan(0); expect(r.angle).toBeGreaterThan(0);
    expect(l.side).toBe(-r.side); expect(l.angle).toBe(-r.angle);
  });
  it('đòn mạnh hai tay: hai chùm, mỗi bên một chùm, tay nào trước cũng vậy', () => {
    for (const left of [true, false]) expect(clawMarks(true, left).map((m) => [Math.sign(m.side), Math.sign(m.angle)])).toEqual([[-1, -1], [1, 1]]);
  });
});
