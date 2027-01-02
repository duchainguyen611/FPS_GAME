import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClientSession, HostSession } from '../../../src/net/session';

/** Người dùng 2026-12-31: bảng F3 chỉ hiện Ping và FPS. Ping đo bằng gói "còn đây" gửi mỗi giây, chủ phòng trả nguyên mốc giờ. */
const LAG = 40;
afterEach(() => { vi.useRealTimers(); });

describe('Ping tới chủ phòng', () => {
  it('chủ phòng trả lại đúng mốc giờ cho đúng người hỏi', () => {
    vi.useFakeTimers();
    const sent: [string, any][] = [], room: any = { send: (k: string, m: unknown) => sent.push([k, m]), broadcast: () => {}, kick: () => {}, close: () => {} };
    new HostSession({} as any, room, { name: 'Chủ', team: 'blue' } as any);
    room.onMessage('b', { k: 'ka', t: 123.5 }); room.onMessage('c', { k: 'ka' });   // bản cũ gửi không kèm mốc giờ thì thôi
    expect(sent).toEqual([['b', { k: 'ka', t: 123.5 }]]);
  });
  it('máy khách đo được độ trễ đi và về, rời phòng thì về 0', () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'performance', 'Date'] });
    const game: any = { ping: 0 }, room: any = { close: () => {}, send: (m: any) => { if (m.k === 'ka') setTimeout(() => room.onMessage({ k: 'ka', t: m.t }), LAG); } };
    const s = new ClientSession(game, room, 'Khách');
    room.onMessage({ k: 'ka' }); expect(game.ping).toBe(0);
    vi.advanceTimersByTime(5100); expect(game.ping).toBeCloseTo(LAG, 0);
    s.close(); expect(game.ping).toBe(0);
  });
});
