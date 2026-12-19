import { describe, it, expect } from 'vitest';
import { newStreak, streakCall, STREAK } from '../src/game/killstreak';

const k = (time: number, streak: number, o: Partial<{ head: boolean; knife: boolean; firstOfMatch: boolean }> = {}) =>
  ({ time, streak, head: false, knife: false, firstOfMatch: false, ...o });

describe('tiếng xướng chuỗi hạ gục', () => {
  it('hạ liên tiếp trong cửa sổ thời gian: Double → Multi → Ultra → Monster', () => {
    const s = newStreak();
    expect(streakCall(s, k(10, 1))).toBeNull();
    expect(streakCall(s, k(11, 2))?.text).toBe('Double kill!');
    expect(streakCall(s, k(12, 3))?.text).toBe('Multi kill!');
    expect(streakCall(s, k(13, 4))?.text).toBe('Ultra kill!');
    expect(streakCall(s, k(14, 5))?.text).toBe('Monster kill!');
    expect(streakCall(s, k(15, 6))?.text).toBe('Monster kill!');
  });
  it('quá cửa sổ thì loạt bắt đầu lại, chuỗi chưa chết vẫn xướng', () => {
    const s = newStreak();
    streakCall(s, k(0, 1));
    expect(streakCall(s, k(STREAK.multiWindow + 1, 2))).toBeNull();
    expect(streakCall(s, k(20, 3))?.text).toBe('Killing spree!');
  });
  it('máu đầu, dao, trúng đầu khi không có gì hiếm hơn', () => {
    expect(streakCall(newStreak(), k(1, 1, { firstOfMatch: true, head: true }))?.text).toBe('First blood!');
    expect(streakCall(newStreak(), k(1, 1, { knife: true }))?.text).toBe('Humiliation!');
    expect(streakCall(newStreak(), k(1, 1, { head: true }))?.text).toBe('Headshot!');
  });
});
