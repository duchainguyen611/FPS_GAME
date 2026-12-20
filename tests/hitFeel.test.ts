import { describe, it, expect } from 'vitest';
import { HIT_FEEL, markerScale } from '../src/game/hitFeel';

describe('cảm giác bắn trúng', () => {
  it('dấu trúng to dần theo sát thương và dừng ở mức tối đa', () => {
    expect(markerScale(0)).toBeCloseTo(HIT_FEEL.markerMin);
    expect(markerScale(HIT_FEEL.dmgFull / 2)).toBeGreaterThan(markerScale(5));
    expect(markerScale(500)).toBeCloseTo(HIT_FEEL.markerMax);
  });
});
