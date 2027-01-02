import { describe, expect, it } from 'vitest';
import { talkRandom } from '../../src/game/infection/talk';
import { facing, filmTime, hushAt, hushed, introSecs, openAt, poseTime, realAt, saidAfter, sayAt, standAt } from '../../src/game/vucDa/entrance';
import { FILMS } from '../../src/game/vucDa/films';
import { bossLine, LINES, TAUNTS, lineFiles, lineNames, lineSecs, recorded, tauntLine, type Cue } from '../../src/game/vucDa/lines';
import { BOSS, BossTalk, CALLS, CRY, MateTalk, type Line } from '../../src/game/vucDa/talk';
import { BOSS_IDS, INTRO, type BossKind } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

const nodeFs = 'node:fs', { existsSync, readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync(p: string): boolean; readFileSync(p: string): { length: number; readUInt32LE(at: number): number } };
const VIET = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i, CUES: readonly Cue[] = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'shut', 'kill', 'hurt', 'mad', 'call'];
/** Tiếng kêu và tiếng gọi: theo quãng nghỉ riêng của từng loại, không theo BOSS.gap. */
const cryGap = (c: Cue) => (CRY.gap as Partial<Record<Cue, number>>)[c];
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

describe('Phim ra mắt: boss nói trọn câu trước máy quay cận mặt, không gầm (người dùng 2027-01-01)', () => {
  it.each(BOSS_IDS)('%s · vào sân xong, đứng lại nửa giây rồi mới nói, hết câu mới sang cảnh hiện tên, chỉ cảnh đứng nói mới chiếu chậm', (k) => {
    const long = introSecs(k), voice = lineSecs(bossLine(k, 0)) - 0.2, stand = standAt(k), stood = realAt(k, stand), end = hushAt(k);
    expect(stand).toBeGreaterThanOrEqual(FILMS[k].stood); expect(saidAfter(k) - stood).toBeCloseTo(0.5, 5); expect(hushed(k) - saidAfter(k)).toBeCloseTo(voice, 5); expect(end).toBeLessThan(INTRO - 0.8);
    expect(filmTime(k, 0)).toBeCloseTo(openAt(k), 5); expect(filmTime(k, stood)).toBeCloseTo(stand, 5); expect(filmTime(k, saidAfter(k))).toBeCloseTo(sayAt(k), 5); expect(filmTime(k, hushed(k))).toBeCloseTo(end, 5); expect(filmTime(k, long)).toBeCloseTo(INTRO, 5);
    expect([facing(k, stand), facing(k, end)]).toEqual([0, 1]);
    for (let t = 0.05; t <= long; t += 0.05) { const v = (filmTime(k, t) - filmTime(k, t - 0.05)) / 0.05; expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(1.001); }
  });
  it.each(BOSS_IDS)('%s · lúc đứng nói dáng chỉ lấy ở đoạn đã đứng lại và vẫn nhúc nhích', (k) => {
    const held: number[] = []; for (let t = saidAfter(k); t < hushed(k); t += 0.05) held.push(poseTime(k, filmTime(k, t)));
    expect(Math.min(...held)).toBeGreaterThanOrEqual(FILMS[k].stood); expect(Math.max(...held) - Math.min(...held)).toBeGreaterThan(0.3); expect(poseTime(k, 1)).toBe(1); expect(poseTime(k, 7)).toBe(7);
  });
});

describe('Boss kêu đau, hoá điên, gọi quái con (người dùng 2027-01-01)', () => {
  /** Trận chỉ có luật, mất máu theo ý bài kiểm tra. */
  function scene(k: BossKind) {
    const h = new Bench('thuong', 7, { humans: 5, dt: 1 / 30 }), m = h.mode, mates = new MateTalk(talkRandom(7)), boss = new BossTalk(mates), said: { t: number; c: Cue; i: number }[] = [];
    m.jump(5, k, 'boss'); m.onFx = (e) => { mates.on(e, m); boss.on(e, m); }; m.boss!.skipIntro();
    for (const c of h.chars) m.slot(c).guard = 1e9;
    const run = (secs: number, each: () => void = () => {}) => { for (const end = h.time + secs; h.time < end;) { h.step(); each(); const s = boss.tick(m); if (s) { said.push({ t: m.time, ...s }); m.fx({ k: 'bossSay', b: k, ...s }); } } };
    return { m, b: m.boss!, said, run, of: (c: Cue) => said.filter((s) => s.c === c) };
  }
  it('máu tụt nhanh mà không trúng điểm yếu thì không kêu (người dùng bỏ câu đó)', () => { const q = scene('dan'); q.run(12); q.run(3, () => { q.b.hurt(q.b.max * 0.002); }); expect(q.of('hurt')).toEqual([]); });
  it('hai đòn boss nào cũng có (quật gần, ném quặng) cũng có câu riêng lúc ra đòn', () => {
    for (const a of ['X', 'Y'] as const) { const q = scene('dan'); q.run(14); q.run(25, () => { (q.b as unknown as { next: string }).next = a; }); expect(q.of(a).length, a).toBeGreaterThan(0); }
  });
  it('trúng điểm yếu thì kêu đúng chỗ đau của hình thái đó, nhường đồng đội chỉ chỗ bắn trước; trúng chỗ khác lúc đang lộ thì không kêu', () => {
    for (const spot of [true, false]) {
      const q = scene('suu'), s = q.m.slot(q.m.host.chars[0]); q.run(12); q.said.length = 0;
      (q.b as unknown as { expose(): void }).expose(); const at = q.m.time;
      q.run(5, () => { const d = q.b.hurt(q.b.max * 0.001); if (spot) s.tally.core += d; });
      expect(q.of('hurt').map((v) => v.i)).toEqual(spot ? [0] : []);
      if (spot) expect(q.of('hurt')[0].t - at).toBeGreaterThanOrEqual(CRY.after - 0.05);
    }
  });
  it('hoá điên thì nói ngay, lâu chưa bị kết liễu thì nhắc đạn không ăn, rồi thôi', () => {
    const q = scene('than'); q.run(3); for (const v of [70, 35, 8]) { q.b.hurt(q.b.hp - (q.b.max * v) / 100); q.run(3); }
    const from = q.m.time; q.run(45); expect(q.b.fin).toBe(1); expect(q.of('mad').map((v) => v.i)).toEqual([0, 1]); expect(q.of('mad')[0].t - from).toBeLessThan(3); expect(q.of('hurt').filter((v) => v.t > from)).toEqual([]);
  });
  it('quái con ra từ cửa hang thì boss gọi, mỗi đợt một câu, hai câu thay nhau', () => {
    const q = scene('mao'); q.run(100); const l = q.of('call');   // đợt nào ra đúng lúc boss vừa nói thì nhường, nên phải chờ vài đợt
    expect(l.length).toBeGreaterThan(1); expect(l[0].i).not.toBe(l[1].i); for (let i = 1; i < l.length; i++) expect(l[i].t - l[i - 1].t).toBeGreaterThanOrEqual(CRY.gap.call - 0.05);
  });
});

describe('Boss Vượt ải nói lúc ra chiêu', () => {
  it('chiêu nào, lúc khép giáp và lúc hạ người đều có câu; tiếng Anh ngắn, chữ tiếng Việt, không câu nào trùng', () => {
    const all: Line[] = BOSS_IDS.flatMap((k) => { expect(Object.keys(TAUNTS[k]).sort()).toEqual([...CUES].sort()); return [...LINES[k], ...CUES.flatMap((c) => { expect(TAUNTS[k][c].length).toBeGreaterThan(0); return TAUNTS[k][c]; })]; });
    for (const [en, vi] of BOSS_IDS.flatMap((k) => CUES.flatMap((c) => TAUNTS[k][c]))) { expect(en).toMatch(/^[\x20-\x7e]+[.!?]$/); expect(en.length).toBeLessThanOrEqual(40); expect(vi).toMatch(VIET); }
    expect(new Set(all.map((l) => l[0])).size).toBe(all.length); expect(new Set(all.map((l) => l[1])).size).toBe(all.length);
    for (const k of BOSS_IDS) { expect(TAUNTS[k].hurt).toHaveLength(3); for (const c of ['mad', 'call'] as const) expect(TAUNTS[k][c]).toHaveLength(2); }
    const names = BOSS_IDS.flatMap(lineNames); expect(new Set(names).size).toBe(all.length); expect(names).toContain(tauntLine('dan', 'A', 1));
  });
  it.each(['dan', 'hac_long_dia_tam', 'thiet_giac'] as const)('%s · nói thưa, không chen lời đồng đội, không lặp ngay câu cũ', (k) => {
    const { said, team, phases, time } = fight(k, 100);
    expect(said.length, `${said.length} câu trong ${time.toFixed(0)} giây`).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < said.length; i++) {
      const q = said[i], was = said[i - 1], rest = q.t - was.t - lineSecs(tauntLine(k, was.c, was.i));
      expect(rest, `${was.en} / ${q.en}`).toBeGreaterThanOrEqual((cryGap(q.c) ? CRY.rest[q.c as keyof typeof CRY.rest] : cryGap(was.c) && was.c !== 'call' && was.c !== 'mad' ? CRY.calm : BOSS.gap) - 0.05);
      if (q.c !== 'hurt') expect(q.en).not.toBe(was.en);
      const same = said.slice(0, i).reverse().find((o) => o.c === q.c); if (same && cryGap(q.c)) expect(q.t - same.t, q.en).toBeGreaterThanOrEqual(cryGap(q.c)! - 0.05);
    }
    expect(said.length, 'không nói liên tục').toBeLessThan(time / 5);
    for (const s of said) {
      expect(['intro', 'shift', 'dead']).not.toContain(s.state);
      for (const p of phases) expect(s.t < p || s.t > p + (cryGap(s.c) ? CRY.rest[s.c as keyof typeof CRY.rest] : BOSS.gap), s.en).toBe(true);   // vừa nói câu sang pha thì thôi
      for (const q of team) expect(q.t + secs(q.en) <= s.t + 0.05 || q.t >= s.t + lineSecs(tauntLine(k, s.c, s.i)) - 0.05, `${s.en} / ${q.en}`).toBe(true);
    }
  });
  it('câu nào đã thu cũng có số giây đo từ đúng tệp giọng của nó; câu chưa thu thì chưa có tệp, chỉ hiện chữ', () => {
    for (const f of BOSS_IDS.flatMap(lineNames)) expect(existsSync(`public/assets/audio/creatures/${f}.wav`), f).toBe(recorded(f));
    for (const f of BOSS_IDS.flatMap(lineFiles)) { const b = readFileSync(`public/assets/audio/creatures/${f}.wav`), secs = (b.length - 44) / 2 / b.readUInt32LE(24); expect(Math.abs(lineSecs(f) - secs), f).toBeLessThan(0.02); expect(secs, f).toBeLessThan(8); }
  });
  it('đồng đội vẫn báo đòn như cũ dù boss nói nhiều hơn', () => { const { team } = fight('dan', 60); expect(team.filter((q) => 'ABCDEF'.split('').some((a) => CALLS.dan[a as 'A'][0] === q.en)).length).toBeGreaterThan(1); });
});
