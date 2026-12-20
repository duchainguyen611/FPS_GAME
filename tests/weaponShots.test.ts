import { describe, expect, it } from 'vitest';
import { WEAPON_SHOTS, weaponShot, type Layer } from '../src/audio/gunSynth';
import { SUPPRESSORS, WEAPONS, type ShotSound } from '../src/game/weapons';

/** Giữ tiếng cũ theo yêu cầu người dùng (2026-12-19). */
const KEEP_OLD = ['ak47', 'm4a1s'];
/** Độ to 3 lớp lõi của tiếng cũ theo kiểu (thân + nổ đầu + nện trầm), từ audio.ts bản gốc. */
const OLD_CORE: Partial<Record<ShotSound, number>> = { rifle: 2.4, rifle2: 2.4, smg: 2.25, pistol: 2.4, heavy: 2.6, shotgun: 2.8, sniper: 3.1, silenced: 0.55 };

/** Mọi trạng thái súng có thể bắn: [mã, kiểu tiếng, đang gắn giảm thanh]. */
const states = Object.values(WEAPONS)
  .filter((d) => d.sound !== 'knife')
  .flatMap((d) => {
    const s: [string, ShotSound, boolean][] = [[d.id, d.sound, d.sound === 'silenced']];
    const sup = SUPPRESSORS[d.id as keyof typeof SUPPRESSORS];
    if (sup) s.push([d.id, sup.sound as ShotSound, false]);
    return s;
  });
const coreGain = (L: Layer[]) => L.slice(0, 3).reduce((n, l) => n + l.gain, 0);

describe('tiếng bắn riêng từng khẩu', () => {
  it('AK-47 và M4A1-S (gắn hay tháo ống) giữ tiếng cũ', () => {
    for (const [id, , sil] of states) if (KEEP_OLD.includes(id)) expect(weaponShot(id, sil)).toBeUndefined();
  });
  it('mọi khẩu khác, mọi trạng thái đều có tiếng riêng', () => {
    const missing = states.filter(([id, , sil]) => !KEEP_OLD.includes(id) && !weaponShot(id, sil)).map(([id, , s]) => id + (s ? ':s' : ''));
    expect(missing).toEqual([]);
  });
  it('không có hai khẩu trùng tiếng', () => {
    const seen = new Map<string, string>();
    for (const [k, L] of Object.entries(WEAPON_SHOTS)) {
      const sig = JSON.stringify(L);
      expect(seen.get(sig), `${k} trùng ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, k);
    }
  });
  it('mọi khoá trong bảng là súng có thật', () => {
    for (const k of Object.keys(WEAPON_SHOTS)) expect(WEAPONS[k.replace(/:s$/, '') as keyof typeof WEAPONS], k).toBeDefined();
  });
  it('độ to lõi không thấp hơn 90 % tiếng cũ cùng kiểu (giữ "lực")', () => {
    for (const [id, kind, sil] of states) {
      const L = weaponShot(id, sil);
      if (!L || !OLD_CORE[kind]) continue;
      expect(coreGain(L), `${id}${sil ? ':s' : ''}`).toBeGreaterThanOrEqual(OLD_CORE[kind]! * 0.9);
    }
  });
});
