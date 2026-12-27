import { describe, expect, it } from 'vitest';
import { isNewer } from '../src/ui/updateNotice';

describe('báo có bản game mới', () => {
  it('chỉ báo khi biết cả hai bản và chúng khác nhau', () => {
    expect(isNewer('a', 'b')).toBe(true);
    expect(isNewer('a', 'a')).toBe(false);
    expect(isNewer('a', null)).toBe(false);
    expect(isNewer(null, 'b')).toBe(false);
  });
});
