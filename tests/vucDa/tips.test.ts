import { expect, it } from 'vitest';
import { tipTime } from '../../src/game/vucDa/guide';

it('ô gợi ý chỉ hiện ở ải 1, lúc nghỉ', () => {
  for (const p of ['prep', 'gap', 'station']) { expect(tipTime(1, p), p).toBe(true); expect(tipTime(2, p), p).toBe(false); }
  for (const p of ['wave', 'boss', 'slain', 'hint', 'gift', 'march', 'victory', 'defeat', 'over']) expect(tipTime(1, p), p).toBe(false);
});
