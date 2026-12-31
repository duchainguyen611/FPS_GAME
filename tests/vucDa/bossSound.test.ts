import { describe, expect, it } from 'vitest';
import { bossLayers, bossSound } from '../../src/audio/bossSynth';
import { MOVES, SPARE } from '../../src/game/vucDa/moves';
import { BOSS_IDS, type Skill } from '../../src/game/vucDa/zodiac';

describe('Tiếng chiêu của 12 boss Vượt ải', () => {
  it.each(BOSS_IDS)('%s có tiếng báo và tiếng đánh hữu hạn cho từng nhịp A–F, X, Y', kind => {
    const moves = { ...MOVES[kind], ...SPARE };
    for (const skill of Object.keys(moves) as Skill[]) {
      moves[skill].beats.forEach((beat, i) => {
        const sound = bossSound(kind, skill, i);
        for (const warn of [true, false]) {
          const layers = bossLayers(sound, warn, warn ? 3 : beat.active ?? 0.25, () => 0.5);
          expect(layers.length).toBeGreaterThan(0);
          expect(layers.length).toBeLessThanOrEqual(16);
          for (const l of layers) {
            expect(l.at >= 0 && l.at + l.dur < 6).toBe(true);
            expect(l.attack > 0 && l.attack < l.dur).toBe(true);
            expect(Math.min(l.f0, l.f1, l.gain)).toBeGreaterThan(0);
          }
        }
      });
    }
  });

  it('Hỏa tức lấy hơi, phun theo từng làn rồi còn tiếng than nổ khi luồng phun đã dứt', () => {
    const dragon = 'hac_long_dia_tam', sound = bossSound(dragon, 'B');
    expect(sound).toBe('breath');
    expect(bossSound('tuat', 'B')).toBe('bolt');
    const intake = bossLayers(sound, true, 3);
    expect(intake.some(l => l.attack > 2 && l.f1 > l.f0)).toBe(true);
    for (const beat of MOVES[dragon].B.beats) {
      const d = beat.active!, jet = bossLayers(sound, false, d), fire = bossLayers('embers', false, d);
      expect(Math.max(...jet.map(l => l.at + l.dur))).toBeCloseTo(d);
      expect(fire.every(l => l.at > 0 && l.at < d)).toBe(true);
      expect(fire.some(l => l.texture === 'crackle' && l.at + l.dur > d + 1)).toBe(true);
    }
  });

  it('đổi tiếng đúng nhịp khi Thiết Giác xả hơi rồi húc', () => {
    expect(MOVES.thiet_giac.C.beats.map((_, i) => bossSound('thiet_giac', 'C', i)))
      .toEqual(['steam', 'steam', 'rush', 'rush']);
  });
});
