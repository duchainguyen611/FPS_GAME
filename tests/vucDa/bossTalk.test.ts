import { describe, expect, it } from 'vitest';
import { talkRandom } from '../../src/game/infection/talk';
import { LINES, TAUNTS, lineFiles, lineSecs, tauntLine, type Cue } from '../../src/game/vucDa/lines';
import { BOSS, BossTalk, CALLS, MateTalk, type Line } from '../../src/game/vucDa/talk';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

const nodeFs = 'node:fs', { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync(p: string): { length: number; readUInt32LE(at: number): number } };
const VIET = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i, CUES: readonly Cue[] = ['A', 'B', 'C', 'D', 'E', 'F', 'shut', 'kill'];
const secs = (en: string) => 0.5 + en.length * 0.055;

/** Trận boss `k` bằng luật và bot thật, ghi lời boss và lời đồng đội. */
function fight(k: BossKind, seconds: number, seed = 5) {
  const h = new Bench('thuong', seed, { humans: 0, dt: 1 / 30 }), m = h.mode, mates = new MateTalk(talkRandom(seed)), boss = new BossTalk(mates);
  const said: { t: number; c: Cue; i: number; en: string; state: string }[] = [], team: { t: number; en: string }[] = [], phases: number[] = [];
  m.jump(5, k, 'boss'); m.onFx = (e) => { if (e.k === 'phase') phases.push(m.time); mates.on(e, m); boss.on(e, m); }; m.boss!.skipIntro();
  for (const end = h.time + seconds; h.time < end && m.boss && m.boss.state !== 'dead';) {
    h.step(); const s = mates.tick(m); if (s) team.push({ t: m.time, en: s.en });
    const b = boss.tick(m); if (b) { said.push({ t: m.time, ...b, en: TAUNTS[k][b.c][b.i][0], state: m.boss!.state }); m.fx({ k: 'bossSay', b: k, ...b }); }
  }
  return { said, team, phases, time: m.time };
}

describe('Boss Vượt ải nói lúc ra chiêu', () => {
  it('chiêu nào, lúc khép giáp và lúc hạ người đều có câu; tiếng Anh ngắn, chữ tiếng Việt, không câu nào trùng', () => {
    const all: Line[] = BOSS_IDS.flatMap((k) => { expect(Object.keys(TAUNTS[k]).sort()).toEqual([...CUES].sort()); return [...LINES[k], ...CUES.flatMap((c) => { expect(TAUNTS[k][c].length).toBeGreaterThan(0); return TAUNTS[k][c]; })]; });
    for (const [en, vi] of BOSS_IDS.flatMap((k) => CUES.flatMap((c) => TAUNTS[k][c]))) { expect(en).toMatch(/^[\x20-\x7e]+[.!?]$/); expect(en.length).toBeLessThanOrEqual(40); expect(vi).toMatch(VIET); }
    expect(new Set(all.map((l) => l[0])).size).toBe(all.length); expect(new Set(all.map((l) => l[1])).size).toBe(all.length);
    const names = BOSS_IDS.flatMap(lineFiles); expect(new Set(names).size).toBe(all.length); expect(names).toContain(tauntLine('dan', 'A', 1));
  });
  it.each(['dan', 'hac_long_dia_tam', 'thiet_giac'] as const)('%s · nói thưa, không chen lời đồng đội, không lặp ngay câu cũ', (k) => {
    const { said, team, phases, time } = fight(k, 100);
    expect(said.length, `${said.length} câu trong ${time.toFixed(0)} giây`).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < said.length; i++) { expect(said[i].t - said[i - 1].t - lineSecs(tauntLine(k, said[i - 1].c, said[i - 1].i))).toBeGreaterThanOrEqual(BOSS.gap - 0.05); expect(said[i].en).not.toBe(said[i - 1].en); }
    for (const s of said) {
      expect(['intro', 'shift', 'dead']).not.toContain(s.state);
      for (const p of phases) expect(s.t < p || s.t > p + BOSS.gap).toBe(true);   // vừa nói câu sang pha thì thôi
      for (const q of team) expect(q.t + secs(q.en) <= s.t + 0.05 || q.t >= s.t + lineSecs(tauntLine(k, s.c, s.i)) - 0.05, `${s.en} / ${q.en}`).toBe(true);
    }
  });
  it('câu nào cũng có số giây đo từ đúng tệp giọng của nó', () => {
    for (const f of BOSS_IDS.flatMap(lineFiles)) { const b = readFileSync(`public/assets/audio/creatures/${f}.wav`), secs = (b.length - 44) / 2 / b.readUInt32LE(24); expect(Math.abs(lineSecs(f) - secs), f).toBeLessThan(0.02); expect(secs, f).toBeLessThan(8); }
  });
  it('đồng đội vẫn báo đòn như cũ dù boss nói nhiều hơn', () => { const { team } = fight('dan', 60); expect(team.filter((q) => 'ABCDEF'.split('').some((a) => CALLS.dan[a as 'A'][0] === q.en)).length).toBeGreaterThan(1); });
});
