import { describe, expect, it } from 'vitest';
import { damagePointGroups } from '../src/ui/infectionHud';

describe('Đại Dịch – gộp thông báo điểm sát thương', () => {
  it('gộp năm mốc 1.000 ở 5.000 rồi gộp tiếp ở 10.000', () => {
    expect(damagePointGroups(0)).toEqual([]);
    expect(damagePointGroups(4)).toEqual([1, 1, 1, 1]);
    expect(damagePointGroups(5)).toEqual([5]);
    expect(damagePointGroups(9)).toEqual([5, 1, 1, 1, 1]);
    expect(damagePointGroups(10)).toEqual([10]);
  });

  it('giữ phần lẻ khi vượt mốc và dùng chung một dòng cho nhiều mốc 10.000', () => {
    expect(damagePointGroups(6)).toEqual([5, 1]);
    expect(damagePointGroups(12)).toEqual([10, 1, 1]);
    expect(damagePointGroups(15)).toEqual([10, 5]);
    expect(damagePointGroups(27)).toEqual([20, 5, 1, 1]);
    expect(damagePointGroups(19, true)).toEqual([10, 5, 4]);
    expect(damagePointGroups(20, true)).toEqual([20]);
  });

  it('xếp sát thương từ lớn đến nhỏ trên cả màn hình thường và màn hình hẹp', () => {
    for (const compact of [false, true]) for (let total = 0; total <= 120; total++) {
      const groups = damagePointGroups(total, compact);
      expect(groups).toEqual([...groups].sort((a, b) => b - a));
      expect(groups.length).toBeLessThanOrEqual(compact ? 3 : 6);
      expect(groups.reduce((n, points) => n + points, 0)).toBe(total);
    }
  });
});
