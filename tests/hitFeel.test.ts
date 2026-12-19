import { describe, it, expect } from 'vitest';
import { HIT_FEEL, markerScale, wantsSlowmo } from '../src/game/hitFeel';

describe('cảm giác bắn trúng', () => {
  it('dấu trúng to dần theo sát thương và dừng ở mức tối đa', () => {
    expect(markerScale(0)).toBeCloseTo(HIT_FEEL.markerMin);
    expect(markerScale(HIT_FEEL.dmgFull / 2)).toBeGreaterThan(markerScale(5));
    expect(markerScale(500)).toBeCloseTo(HIT_FEEL.markerMax);
  });
  it('chỉ chiếu chậm khi người chơi đơn hạ người cuối của đội địch', () => {
    const base = { online: false, practice: false, deathmatch: false, byPlayer: true, enemiesAlive: 0 };
    expect(wantsSlowmo(base)).toBe(true);
    expect(wantsSlowmo({ ...base, enemiesAlive: 1 })).toBe(false);
    expect(wantsSlowmo({ ...base, online: true })).toBe(false);
    expect(wantsSlowmo({ ...base, byPlayer: false })).toBe(false);
    expect(wantsSlowmo({ ...base, deathmatch: true })).toBe(false);
  });
});
