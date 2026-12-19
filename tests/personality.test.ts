import { describe, it, expect } from 'vitest';
import { PERSONALITIES, PersonalityDeck, rollTraits } from '../src/ai/personality';

/** Bộ sinh số cố định để test lặp lại được. */
function seq(seed: number) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

describe('tính cách bot', () => {
  it('5 bot đầu của một đội có 5 tính cách khác nhau', () => {
    const d = new PersonalityDeck(seq(7));
    const ids = Array.from({ length: 5 }, () => d.next().id);
    expect(new Set(ids).size).toBe(5);
  });

  it('chỉ số nằm trong khoảng của tính cách và aggression không dưới sàn', () => {
    const rnd = seq(3);
    for (const p of Object.values(PERSONALITIES)) {
      for (let i = 0; i < 20; i++) {
        const t = rollTraits(p, 0.4, rnd);
        for (const k of ['patience', 'aim', 'teamwork'] as const) {
          expect(t[k]).toBeGreaterThanOrEqual(p.traits[k][0]);
          expect(t[k]).toBeLessThanOrEqual(p.traits[k][1]);
        }
        expect(t.aggression).toBeGreaterThanOrEqual(0.4);
      }
    }
  });

  it('xạ thủ ngắm giỏi hơn mọi tính cách khác, liều mạng liều hơn rình rập', () => {
    const P = PERSONALITIES;
    for (const p of Object.values(P)) if (p.id !== 'xathu') expect(P.xathu.traits.aim[0]).toBeGreaterThan(p.traits.aim[1] - 0.001);
    expect(P.lieu.traits.aggression[0]).toBeGreaterThan(P.rinh.traits.aggression[1]);
    expect(P.luu.utilityMul).toBeGreaterThan(1);
  });
});
