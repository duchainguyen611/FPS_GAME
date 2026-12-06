import { describe, expect, it } from 'vitest';
import { enemyReply, normalizeChat, parseCommand, teamReply } from '../src/ai/chatBot';

describe('bot đọc chat', () => {
  it('bỏ dấu tiếng Việt khi so khớp', () => {
    expect(normalizeChat('  Đánh   B đi!! ')).toBe('danh b di!!');
  });

  it('hiểu lệnh đánh / giữ khu', () => {
    for (const t of ['rush B', 'đánh a', 'Rush b!', 'go A', 'vào site B', 'B', 'b!!', 'giữ A', 'mọi người đánh B đi']) {
      expect(parseCommand(t)?.kind, t).toBe('site');
    }
    expect(parseCommand('rush B')).toEqual({ kind: 'site', site: 'B' });
    expect(parseCommand('giữ A')).toEqual({ kind: 'site', site: 'A' });
  });

  it('hiểu gọi trợ giúp', () => {
    for (const t of ['cứu', 'help!', 'theo tôi', 'qua đây', 'hỗ trợ với']) expect(parseCommand(t)?.kind, t).toBe('help');
  });

  it('câu thường không phải lệnh', () => {
    for (const t of ['bạn bắn hay quá', 'ai còn tiền không', 'abc', 'gg', 'ban nay vui']) expect(parseCommand(t), t).toBeNull();
  });

  it('đồng đội đáp đúng lệnh theo phe', () => {
    const r0 = () => 0;
    expect(teamReply('rush B', { kind: 'site', site: 'B' }, 'attack', r0)).toContain('B');
    expect(teamReply('giữ A', { kind: 'site', site: 'A' }, 'defend', r0)).toContain('A');
    expect(teamReply('nt', null, 'attack', r0)).toBeTruthy();
  });

  it('đối thủ đáp gg / ez, đôi khi lờ đi câu thường', () => {
    expect(enemyReply('gg', () => 0)).toMatch(/gg/);
    expect(enemyReply('ez', () => 0)).toBeTruthy();
    expect(enemyReply('hôm nay trời đẹp', () => 0.9)).toBeNull();
  });
});
