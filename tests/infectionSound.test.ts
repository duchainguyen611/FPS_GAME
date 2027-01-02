import { describe, expect, it } from 'vitest';
import { POINT_SOUND } from '../src/audio/infectionSynth';

describe('Âm thanh Đại Dịch', () => {
  it('tiếng nhận điểm có thời lượng, tần số và độ to hợp lệ', () => {
    expect(POINT_SOUND.length).toBeGreaterThan(0);
    for (const l of POINT_SOUND) {
      expect(l.at).toBeGreaterThanOrEqual(0);
      expect(l.attack).toBeLessThan(l.dur);
      expect(Math.min(l.f0, l.f1, l.gain)).toBeGreaterThan(0);
    }
  });
});
