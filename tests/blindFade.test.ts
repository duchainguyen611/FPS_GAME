import { describe, expect, it } from 'vitest';
import { BLIND_FADE, Character } from '../src/game/character';

const START = 10;
/** Nhân vật vừa dính lựu chớp `dur` giây. */
function flashed(dur: number) {
  const c = Object.create(Character.prototype) as Character;
  c.blindUntil = START + dur;
  c.blindDur = dur;
  return c;
}

describe('lóa mắt tan dần', () => {
  for (const dur of [4.8, 2.2, 0.5]) {
    it(`lóa ${dur} giây: trắng kín trước, tan dần sau, hết đúng giờ`, () => {
      const c = flashed(dur), tail = Math.min(BLIND_FADE.tail, dur * BLIND_FADE.share), end = START + dur;
      expect(c.blindness(START)).toBe(1);
      expect(c.blindness(end - tail - 0.01)).toBe(1);
      let last = 1;
      for (let i = 1; i < 10; i++) {
        const v = c.blindness(end - tail * (1 - i / 10));
        expect(v).toBeLessThan(last);
        expect(v).toBeGreaterThan(0);
        last = v;
      }
      expect(last).toBeLessThan(0.1);
      expect(c.blindness(end)).toBe(0);
      expect(c.isBlind(end)).toBe(false);
    });
  }

  it('chưa dính lựu chớp thì không trắng', () => {
    const c = flashed(0);
    c.blindUntil = 0;
    expect(c.blindness(START)).toBe(0);
  });
});
