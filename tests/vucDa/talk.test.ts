import { describe, expect, it } from 'vitest';
import { talkRandom } from '../../src/game/infection/talk';
import { bossLine, lineSecs, LINES, type Moment } from '../../src/game/vucDa/lines';
import { PUZZLES } from '../../src/game/vucDa/puzzles';
import { attackLine, CALLS, MateTalk, shootLine, type Line, type Said } from '../../src/game/vucDa/talk';
import { BOSSES, RULES } from '../../src/game/vucDa/config';
import { BOSS_IDS, type BossKind, type Skill } from '../../src/game/vucDa/zodiac';
import { Bench } from './host';

const VIET = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;
const good = ([en, vi]: Line) => { expect(en).toMatch(/^[\x20-\x7e]+[.!?]$/); expect(en.length).toBeLessThanOrEqual(48); expect(vi).toMatch(VIET); };
type Log = Said & { t: number };

/** Chạy trận boss `k` bằng luật và bot thật, ghi lại lời đồng đội cùng sự kiện. `humans`: số người thật (đứng yên). */
function fight(k: BossKind, floor = 5, seed = 3, humans = 0) {
  const h = new Bench('thuong', seed, { humans, dt: 1 / 30 }), m = h.mode, talk = new MateTalk(talkRandom(seed)), said: Log[] = [], fx: { k: string; a: string; t: number }[] = [];
  m.jump(floor, k, 'boss');
  m.onFx = (e) => { fx.push({ k: e.k, a: String(e.a ?? ''), t: m.time }); talk.on(e, m); };
  const run = (secs: number, until: () => boolean = () => false) => { for (const end = h.time + secs; h.time < end && !until();) { h.step(); const s = talk.tick(m); if (s) said.push({ ...s, t: m.time }); } };
  return { h, m, said, fx, run };
}

describe('Đồng đội nói trong trận boss Vượt ải', () => {
  it('mỗi boss có đủ câu đáp, câu báo từng đòn, câu chỉ điểm yếu; tiếng Anh ngắn, chữ tiếng Việt', () => {
    for (const k of BOSS_IDS) {
      expect(CALLS[k].reply).toHaveLength(LINES[k].length); expect(CALLS[k].spot).toHaveLength(BOSSES[k].phases.length);
      [...CALLS[k].reply, ...CALLS[k].spot, ...[...'ABCDEFXY'].map((a) => attackLine(k, a as Skill))].forEach(good);
    }
    const replies = BOSS_IDS.flatMap((k) => CALLS[k].reply.map((r) => r[0]));
    expect(new Set(replies).size).toBe(replies.length);
  });
  it('bước phá giáp nào phải bắn cũng có câu báo, chữ trùng dòng nhắc trên màn hình', () => {
    const texts = BOSS_IDS.flatMap((k) => PUZZLES[k].flatMap((p) => p.steps)).filter((s) => s.t === 'shoot');
    for (const s of texts) { const l = shootLine(s); expect(l, s.text).not.toBeNull(); good(l!); expect(l![1]).toBe(`${s.text}!`); }
    expect(Object.keys(CALLS.shoot).sort()).toEqual([...new Set(texts.map((s) => s.text))].sort());
    expect(shootLine({ t: 'use', text: 'Kéo cần' })).toBeNull();
  });
  it('đáp lại boss sau phim ra mắt, sau khi nó nói lúc sang pha và sau phim gục', () => {
    const { m, said, run } = fight('dan'), b = m.boss!, R = CALLS.dan.reply.map((r) => r[0]), at = (i: number) => said.find((s) => s.en === R[i])?.t ?? NaN;
    m.request(m.host.chars[0], 'ready', true);
    run(20, () => b.state === 'intro'); run(60, () => b.state !== 'intro'); expect(said).toEqual([]);   // phim mỗi con dài một kiểu: đợi hết phim
    run(7); expect(at(0)).toBeGreaterThan(0);
    for (const [i, v] of BOSSES.dan.thresholds.entries()) {
      const t = m.time, talk = lineSecs(bossLine('dan', (i + 1) as Moment)); b.hurt(b.hp - b.max * v / 100); run(talk + 4);
      expect(at(i + 1) - t).toBeGreaterThanOrEqual(talk); expect(at(i + 1) - t).toBeLessThan(talk + 4);
      expect(said.filter((s) => s.t >= t && s.t < t + talk)).toEqual([]);   // boss đang nói thì không ai chen
    }
    const t = m.time; m.fell(null); run(RULES.slain + 3);
    expect(at(3) - t).toBeGreaterThanOrEqual(RULES.slain);
    expect(said.filter((s) => R.includes(s.en))).toHaveLength(4);
  });
  it.each(['ty_rat', 'mui', 'dau'] as const)('%s · trận thật: đòn nào gặp lần đầu cũng được báo, lộ điểm yếu thì chỉ chỗ bắn, không nói dồn', (k) => {
    const { m, said, fx, run } = fight(k);
    run(70, () => said.some((s) => CALLS[k].spot.some((l) => l[0] === s.en)) && m.time > 40);
    const seen = new Set(fx.filter((e) => e.k === 'bossTrack' && e.t < m.time - 3).map((e) => e.a)), heard = new Set(said.map((s) => s.en));
    expect(seen.size).toBeGreaterThan(0);
    const missed = [...seen].filter((a) => !heard.has(attackLine(k, a as Skill)[0]));
    expect(missed.length, `chưa báo: ${missed}`).toBeLessThanOrEqual(1);   // chỉ được bỏ khi đòn đã qua trong lúc người khác đang nói
    if (fx.some((e) => e.k === 'expose' && e.t < m.time - 5)) expect(CALLS[k].spot.some((l) => heard.has(l[0]))).toBe(true);
    for (let i = 1; i < said.length; i++) expect(said[i].t - said[i - 1].t).toBeGreaterThan(1);
    expect(said.length).toBeLessThan((m.time / 60) * 24);
    expect(new Set(said.map((s) => s.by.id)).size).toBeGreaterThan(1);
  });
  it('chỉ bot nói; không có bot nào đứng thì im', () => {
    const { m, said, run } = fight('suu', 5, 3, 3);
    m.boss!.skipIntro(); run(15);
    expect(said.length).toBeGreaterThan(0); expect(said.every((s) => !s.by.human)).toBe(true);
    const all = fight('suu', 5, 3, 5); all.m.boss!.skipIntro(); all.run(15); expect(all.said).toEqual([]);
  });
});
