import { describe, expect, it } from 'vitest';
import { clearOf } from '../src/ui/infectionHud';

const note = { left: 400, right: 880, top: 206, bottom: 285 };

describe('Đại Dịch: biển tên trên đầu không đè lên thông báo và lên nhau', () => {
  it('không trùng gì thì giữ nguyên chỗ', () => {
    expect(clearOf(640, 420, null, [])).toBe(420);
    expect(clearOf(640, 420, note, [])).toBe(420);
    expect(clearOf(200, 260, note, [])).toBe(260);
  });
  it('trùng dòng thông báo thì né hẳn ra ngoài, về phía gần hơn', () => {
    expect(clearOf(640, 215, note, [])).toBeLessThan(note.top);
    expect(clearOf(640, 350, note, []) - 78).toBeGreaterThan(note.bottom);
  });
  it('hai biển đứng cạnh nhau thì biển sau nằm trên biển trước, xa nhau thì thôi', () => {
    expect(clearOf(660, 400, null, [[640, 402]])).toBe(402 - 78);
    expect(clearOf(640 + 184, 400, null, [[640, 402]])).toBe(400);
  });
  it('tiến lại gần nhau thì biển trượt lên dần, không nhảy', () => {
    let last = clearOf(840, 400, null, [[640, 400]]);
    for (let x = 839; x >= 640; x--) { const y = clearOf(x, 400, null, [[640, 400]]); expect(Math.abs(y - last)).toBeLessThan(2.5); last = y; }
  });
});
