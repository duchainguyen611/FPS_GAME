import { describe, expect, it } from 'vitest';
import { BOSSES, formOf, FORMS } from '../../src/game/vucDa/config';
import { WEAPONS } from '../../src/game/weapons';

describe('tên hình thái của boss', () => {
  const kinds = Object.keys(BOSSES) as (keyof typeof FORMS)[];
  it('hình thái đầu không có tên, hai hình thái sau có tên', () => {
    for (const k of kinds) { expect(formOf(k, 0)).toBe(''); expect([formOf(k, 1), formOf(k, 2)]).toEqual([...FORMS[k]]); }
  });
  it('không tên nào trùng nhau hay trùng tên súng, vừa dòng cạnh thanh máu', () => {
    const all = kinds.flatMap((k) => [...FORMS[k]]), guns = Object.values(WEAPONS).map((d) => d.name);
    expect(new Set(all).size).toBe(24);
    for (const n of all) { expect(n.length, n).toBeLessThanOrEqual(12); expect(guns, n).not.toContain(n); }
  });
});
