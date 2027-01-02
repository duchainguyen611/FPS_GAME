import { describe, expect, it } from 'vitest';
import { isSteady, STEADY } from '../../src/game/steady';

const run = (ms: number, gap: number) => Array.from({ length: Math.ceil(ms / gap) }, () => gap);

describe('khung hình đều rồi mới đếm', () => {
  it('đủ một đoạn liền đều nhịp thì mới tính là đều, ở màn 60 và 240 Hz', () => {
    for (const gap of [1000 / 60, 1000 / 240]) {
      expect(isSteady(run(STEADY.span - gap * 2, gap))).toBe(false);
      expect(isSteady(run(STEADY.span + gap, gap))).toBe(true);
    }
  });
  it('vừa khựng thì chờ tiếp, khựng đã qua lâu thì thôi', () => {
    const gap = 1000 / 60, hitch = [...run(500, gap), 120];
    expect(isSteady([...hitch, ...run(100, gap)])).toBe(false);
    expect(isSteady([...hitch, ...run(STEADY.span + gap, gap)])).toBe(true);
  });
  it('máy chậm mà đều nhịp thì vẫn là đều', () => expect(isSteady(run(900, 50))).toBe(true));
});
