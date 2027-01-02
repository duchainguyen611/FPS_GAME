import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HostSession } from '../../../src/net/session';

/** Người dùng 2027-01-01: tạo phòng online chơi một mình được để xem map, nên phòng chờ có nút "Không có bot". */
const NONE = { blue: 0, orange: 0 };
let s: HostSession;
beforeEach(() => {
  vi.useFakeTimers();
  s = new HostSession({} as any, { send: () => {}, broadcast: () => {}, kick: () => {}, close: () => {} } as any, { name: 'Chủ', team: 'blue' });
});
afterEach(() => { vi.useRealTimers(); });

describe('Phòng online không có bot', () => {
  it('bỏ hết bot rồi cho bot trở lại', () => {
    expect(s.bots()).toEqual({ blue: 4, orange: 5 });
    s.setNoBots(true); expect(s.bots()).toEqual(NONE);
    s.setNoBots(false); expect(s.bots()).toEqual({ blue: 4, orange: 5 });
  });
  it('đang không có bot mà bấm Thêm bot thì chỉ thêm đúng một con', () => {
    s.setNoBots(true); s.addBot('orange');
    expect(s.bots()).toEqual({ blue: 0, orange: 1 });
  });
  it('2 đến 5 người, đứng đội nào ở phòng chờ cũng đổi sang Vượt ải được, bot lấp cho đủ 5', () => {
    for (let n = 2; n <= 5; n++) for (const team of ['blue', 'orange'] as const) {
      s.setMode('bomb'); s.lobby.clear();
      for (let i = 1; i < n; i++) s.lobby.set(`k${i}`, { key: `k${i}`, name: `Bạn ${i}`, team });
      expect(s.setMode('vd'), `${n} người, bạn ở đội ${team}`).toBe(true);
      const b = s.bots(); expect(Math.min(5, Math.ceil(n + b.blue + b.orange))).toBe(5);
      s.setNoBots(true); expect(s.bots()).toEqual(NONE); s.setNoBots(false);
    }
  });
  it('người trong phòng rời đi thì bot không tự vào thay', () => {
    s.room.onMessage('b', { k: 'team', team: 'orange' });
    s.lobby.set('b', { key: 'b', name: 'Khách', team: 'orange' });
    s.setNoBots(true); s.room.onLeave('b');
    expect(s.bots()).toEqual(NONE);
  });
  it('giữ lựa chọn khi đổi qua Tử chiến, Vua súng, Đấu đội, Vượt ải; Đại Dịch vẫn có bot', () => {
    s.setNoBots(true);
    for (const m of ['dm', 'gg', 'tdm', 'vd'] as const) { s.setMode(m); expect(s.bots(), m).toEqual(NONE); }
    s.setMode('inf'); expect(s.bots()).toEqual({ blue: 7, orange: 8 });
    s.setMode('bomb'); expect(s.bots()).toEqual(NONE);
  });
});
