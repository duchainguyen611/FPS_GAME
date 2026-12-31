import { describe, expect, it } from 'vitest';
import { mobLayers, mobSound } from '../../src/audio/mobSynth';
import { MOB_KINDS } from '../../src/game/vucDa/config';

describe('tiếng quái con ra chiêu', () => {
  it('con nào cũng có một kiểu tiếng, ngắn dưới nửa giây để không chồng thành tiếng ồn', () => {
    for (const kind of MOB_KINDS) {
      const sound = mobSound(kind);
      expect(sound, kind).toBeDefined();
      for (const warn of [false, true]) for (const l of mobLayers(sound!, warn, () => 0.5)) {
        expect(l.at + l.dur, kind).toBeLessThan(0.5);
        expect(l.attack > 0 && l.attack < l.dur).toBe(true);
      }
    }
  });
});
