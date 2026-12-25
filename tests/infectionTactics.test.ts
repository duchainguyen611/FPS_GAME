import { describe, expect, it } from 'vitest';
import { emptyStore, HUMAN_PLANS, InfectionTactics, LEARN, ZOMBIE_PLANS } from '../src/game/infection/tactics';

const rng = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Chơi `n` vòng giả: `humanWins` quyết định phe thắng theo chiến thuật đang dùng. */
function play(t: InfectionTactics, n: number, humanWins: (t: InfectionTactics) => boolean) {
  for (let i = 0; i < n; i++) {
    t.newRound();
    t.start(13);
    const w = humanWins(t);
    t.endRound(w ? 'human' : 'zombie', w ? 10 : 0);
  }
}
/** sampleBeta dùng Math.random: thay bằng dãy cố định trong lúc thử. */
function seeded<T>(seed: number, f: (rnd: () => number) => T): T { const old = Math.random, r = rng(seed); Math.random = r; try { return f(r); } finally { Math.random = old; } }
const share = (t: InfectionTactics, side: 'human' | 'zombie', id: string) => { let k = 0; for (let i = 0; i < 400; i++) if (t.choose(side, 'early') === id) k++; return k / 400; };

describe('Đại Dịch — bot tự học chiến thuật', () => {
  it('phe người học ra chiến thuật hay thắng và dùng nhiều hơn', () => seeded(1, (r) => {
    const t = new InfectionTactics(emptyStore(), r);
    expect(share(t, 'human', 'fort')).toBeLessThan(0.35);
    play(t, 120, (x) => x.human === 'fort');
    expect(share(t, 'human', 'fort')).toBeGreaterThan(0.6);
  }));

  it('phe zombie cũng vậy, và học lại khi đối thủ đổi cách chơi', () => seeded(2, (r) => {
    const t = new InfectionTactics(emptyStore(), r);
    play(t, 120, (x) => x.zombie !== 'pincer');
    expect(share(t, 'zombie', 'pincer')).toBeGreaterThan(0.6);
    play(t, 400, (x) => x.zombie !== 'swarm');
    expect(share(t, 'zombie', 'swarm')).toBeGreaterThan(share(t, 'zombie', 'pincer'));
  }));

  it('tự nghĩ chiến thuật mới, có giới hạn số lượng và khoảng số; chiến thuật gốc không mất', () => seeded(3, (r) => {
    const t = new InfectionTactics(emptyStore(), r);
    play(t, 300, () => r() < 0.5);
    for (const side of ['human', 'zombie'] as const) {
      const made = Object.keys(t.store.invented[side]);
      expect(made.length).toBeGreaterThan(0);
      expect(made.length).toBeLessThanOrEqual(LEARN.invented);
      for (const id of Object.keys(side === 'human' ? HUMAN_PLANS : ZOMBIE_PLANS)) expect(t.plans(side)).toHaveProperty(id);
    }
    expect(t.store.serial).toBeGreaterThan(LEARN.invented * 2);   // có cái bị bỏ để thay cái mới
    for (const p of Object.values(t.store.invented.zombie)) { expect(p.flank).toBeGreaterThanOrEqual(0); expect(p.flank).toBeLessThanOrEqual(1); expect(p.gather).toBeLessThanOrEqual(4); }
  }));

  it('hết chặng hoặc còn ít người thì được đổi chiến thuật giữa vòng', () => seeded(4, (r) => {
    const t = new InfectionTactics(emptyStore(), r);
    t.newRound();
    t.start(13);
    expect(t.tick(LEARN.segment - 1, 12)).toBe(false);
    expect(t.tick(LEARN.segment, 12)).toBe(true);
    expect(t.tick(LEARN.segment + 1, LEARN.lateHumans)).toBe(true);
    expect(t.tick(LEARN.segment + 2, LEARN.lateHumans)).toBe(false);
    t.endRound('zombie', 0);
    const n = Object.entries(t.store.arms).filter(([k]) => k.startsWith('human:')).reduce((a, [, x]) => a + x[0], 0);
    expect(n).toBe(3);
  }));

  it('nhớ khu giữ được lâu, khu hay mất người và chủng lây giỏi', () => seeded(5, (r) => {
    const t = new InfectionTactics(emptyStore(), r);
    t.held('altar', 4000); t.lost('altar');
    t.held('pond', 400); for (let i = 0; i < 12; i++) t.lost('pond');
    expect(t.areaBonus('altar')).toBeGreaterThan(0);
    expect(t.areaBonus('pond')).toBeLessThan(0);
    expect(Math.abs(t.areaBonus('pond'))).toBeLessThanOrEqual(LEARN.areaWeight);
    expect(t.heat('pond')).toBeGreaterThan(t.heat('altar'));
    for (let i = 0; i < 60; i++) { t.life('ape'); t.life('shade'); if (i % 2) t.infected('ape'); if (i % 10 === 0) t.infected('shade'); }
    let ape = 0;
    for (let i = 0; i < 600; i++) if (t.pickClass(['ape', 'shade'] as const) === 'ape') ape++;
    expect(ape / 600).toBeGreaterThan(0.6);
    expect(ape / 600).toBeLessThan(0.9);   // vẫn đủ loại
  }));
});
