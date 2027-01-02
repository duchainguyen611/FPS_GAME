import { describe, expect, it } from 'vitest';
import { boastHits, drumHits, posed } from '../../src/game/vucDa/boast';
import { FILMS } from '../../src/game/vucDa/films';
import { SCENES } from '../../src/game/vucDa/cutscene';
import { filmTime, hushAt, hushed, introSecs, realAt, realOf, saidAfter, standAt } from '../../src/game/vucDa/entrance';
import { filmFiles, filmScore, filmTrack } from '../../src/game/vucDa/filmSound';
import made from './phim_tieng.json';
import { BOSS_IDS, type BossPose } from '../../src/game/vucDa/zodiac';

/** Mọi dải tiếng phim có trên đĩa. */
const ON_DISK = Object.keys(import.meta.glob('../../public/assets/audio/creatures/phim/*.*', { query: '?url' })).map((f) => f.replace(/.*\/(phim\/.+)$/, '$1')).filter((f) => !f.endsWith('.txt'));
/** Trong phim này không được có quãng không động tác nào có tiếng dài hơn chừng này giây thật, trừ lúc boss nói. */ const QUIET = 3.3; // dài nhất là cú bay quay chậm: lúc đó chỉ có gió rít

describe('Tiếng động phim xuất hiện và phim chết (người dùng 2027-01-01: "nghe tiếng lồng vào mà chối quá, bạn không biết gì về âm thanh tự nhiên à")', () => {
  it('mỗi phim một dải riêng, dải nào cũng có, không tệp thừa', () => { expect([...ON_DISK].sort()).toEqual(BOSS_IDS.flatMap(filmFiles).sort()); });
  it.each(BOSS_IDS)('%s · dải tiếng dựng đúng giờ động tác hiện tại (lệch thì chạy tools/creature-voices/lam_tieng_phim.mjs)', (k) => {
    for (const id of [k, `chet_${k}`] as const) {
      const s = filmScore(id)!, [secs, ...was] = (made as Record<string, string>)[id].split(' '); expect(Number(secs)).toBeCloseTo(s.secs, 1); expect(was).toHaveLength(s.cues.length);
      s.cues.forEach((c, i) => { const m = /^([a-z]+)(-?[\d.]+)$/.exec(was[i])!; expect(m[1]).toBe(c.note); expect(Math.abs(Number(m[2]) - c.at)).toBeLessThan(0.05); });
    }
  });
  it.each(BOSS_IDS)('%s · động tác nằm trong phim, xếp theo giờ, không có quãng câm dài', (k) => {
    for (const id of [k, `chet_${k}`] as const) {
      const s = filmScore(id)!; let last = 0; expect(s.secs).toBeCloseTo(id === k ? introSecs(k) : SCENES[id].secs, 5);
      for (const c of s.cues) { expect(c.at).toBeGreaterThanOrEqual(last); expect(c.at).toBeLessThan(s.secs); if (c.part === 'vào' || c.part === 'chết') expect(c.at - last).toBeLessThan(QUIET); last = c.at; }
    }
  });
  it('giây thật và giờ phim đổi qua lại khớp nhau', () => { for (const k of BOSS_IDS) for (let r = 0.2; r < introSecs(k); r += 0.37) expect(realOf(k, filmTime(k, r))).toBeCloseTo(r, 2); });
  it('phim mở màn và phim lượt cuối giữ tiếng cũ', () => { expect(filmTrack('mo_dau')).toBeNull(); expect(filmTrack('ket_than')).toBeNull(); });
});

describe('Màn ra oai lúc boss đứng nói (người dùng 2027-01-01: "mỗi khỉ múa và các con khác không múa à")', () => {
  const boss = (kind: BossPose['kind']) => ({ kind, x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'intro', at: 0, until: 9, action: '', beat: 0, beatAt: 0, beatFire: 0, beatEnd: 0, look: null, weak: null, locks: {}, ghosts: [], introT: 0, frac: 1 }) as BossPose;
  it.each(BOSS_IDS)('%s · có ít nhất một cú ra đòn lúc đang nói, chỉ bộ hình thấy, boss thật đứng yên', (k) => {
    const hits = boastHits(k), b = boss(k), was = JSON.stringify(b); let strikes = 0, old = '';
    expect(hits.length).toBeGreaterThan(0); for (const t of hits) { expect(t).toBeGreaterThan(standAt(k)); expect(t).toBeLessThan(hushAt(k)); }
    for (let real = saidAfter(k) - 1; real < hushed(k) + 0.5; real += 1 / 60) {
      const f = filmTime(k, real), p = posed(b, f, 100 + real), s = p.state; if (s === 'active' && old !== 'active') strikes++; old = s;
      if (f < standAt(k) || f >= hushAt(k)) expect(p).toBe(b); else expect(p.boast).toBeGreaterThanOrEqual(0);
      if (s === 'warn') expect(100 + real).toBeLessThan(p.beatFire);
    }
    expect(JSON.stringify(b)).toBe(was); expect(strikes).toBe((FILMS[k].boast ?? []).filter((v) => v.hit !== undefined).length);
  });
  it('khỉ đấm ngực đều tay rồi mới xé', () => { const l = drumHits(), gap = l.slice(1).map((t, i) => realAt('than', standAt('than')) && t - l[i]); expect(l.length).toBeGreaterThanOrEqual(3); expect(Math.max(...gap) - Math.min(...gap)).toBeLessThan(1e-6); expect(l.at(-1)!).toBeLessThan(boastHits('than')[0]); });
});
