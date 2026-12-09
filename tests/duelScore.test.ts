import { describe, expect, it } from 'vitest';
import { DUEL } from '../src/ai/config';
import { duelScore, duelVerdict, gunEdge } from '../src/ai/tactics/duelScore';

describe('điểm giao tranh D1', () => {
  it('không có yếu tố nào: 0 điểm, cân nhắc', () => {
    expect(duelScore({ hp: 100 })).toBe(0);
    expect(duelVerdict(0)).toBe('maybe');
  });

  it('có chớp + đồng đội trade được thì đánh', () => {
    const s = duelScore({ hp: 100, flash: true, tradeable: true });
    expect(s).toBe(DUEL.w.flash + DUEL.w.trade);
    expect(duelVerdict(s)).toBe('fight');
  });

  it('máu thấp, bị nhìn hai hướng, đông địch thì tránh', () => {
    const s = duelScore({ hp: 40, angles: 2, extraEnemies: 2 });
    expect(s).toBe(DUEL.w.selfLowHp + DUEL.w.multiAngle + 2 * DUEL.w.perExtraEnemy);
    expect(duelVerdict(s)).toBe('avoid');
  });

  it('người mang bom bị trừ điểm, bị buộc phải đánh thì được cộng', () => {
    expect(duelScore({ hp: 100, carrier: true })).toBe(DUEL.w.carrier);
    expect(duelScore({ hp: 100, carrier: true, mustFight: true })).toBe(DUEL.w.carrier + DUEL.w.mustFight);
  });

  it('điểm ngôi sao cộng thẳng vào tổng', () => {
    expect(duelScore({ hp: 100, peeker: true, star: 2 })).toBe(DUEL.w.peeker + 2);
  });
});

describe('so súng theo tầm', () => {
  it('AWP xa mạnh hơn SMG, gần thì yếu hơn shotgun', () => {
    expect(gunEdge('sniper', 'smg', 40)).toBe(1);
    expect(gunEdge('sniper', 'shotgun', 4)).toBe(-1);
  });
  it('cùng loại súng: ngang', () => {
    expect(gunEdge('rifle', 'rifle', 15)).toBe(0);
  });
});
