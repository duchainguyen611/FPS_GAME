import { describe, expect, it } from 'vitest';
import { clickKind, CLICKS } from '../src/audio/uiClick';
const b = (id: string, ...cls: string[]) => ({ id, classList: { contains: (c: string) => cls.includes(c) } });
describe('tiếng bấm nút ở sảnh', () => {
  it('nút vào trận, nút quay lại, thẻ và nút chọn kêu khác nhau', () => {
    expect(clickKind(b('dm-start', 'go'))).toBe('go');
    expect(clickKind(b('close-settings'))).toBe('back');
    expect(clickKind(b('tab-fun', 'hub-tab'))).toBe('tab');
    expect(clickKind(b('infection', 'fun-card'))).toBe('tab');
    expect(clickKind(b(''))).toBe('pick');
  });
  it('mọi tiếng đều ngắn', () => { for (const c of Object.values(CLICKS)) expect(c.dur + c.second).toBeLessThan(0.25); });
});
