import { describe, expect, it } from 'vitest';
import { radioVi } from '../src/ai/radioVi';
import { HEROES, TALK } from '../src/game/infection/config';
import type { InfEvent } from '../src/game/infection/rules';
import { CHAT, InfectionTalk, RADIO, talkRandom, type TalkMember, type TalkView } from '../src/game/infection/talk';

/** 5 người: 0 là người chơi, 1–2 bot người; 3 là Quái Trùm bot, 4 là zombie bot. */
const member = (id: number, o: Partial<TalkMember> = {}): TalkMember => ({ id, name: `Tên${id}`, bot: id !== 0, alive: true, side: id >= 3 ? 'zombie' : 'human', boss: id === 3, hero: false, ...o });
const view = (time: number, o: Partial<TalkView> = {}): TalkView => ({ time, survivors: 8, members: [0, 1, 2, 3, 4].map((i) => member(i)), ...o });
const low = () => 0;   // mọi tỉ lệ đều trúng, luôn lấy câu đầu
const infected = (id: number, by = 4): InfEvent => ({ t: 'infected', id, by, wasHero: false });

describe('bot nói trong Đại Dịch', () => {
  it('mọi câu tiếng Anh có chữ tiếng Việt, đủ chỗ điền tên', () => {
    for (const [en, vi] of Object.values(RADIO).flat()) {
      expect(vi.length).toBeGreaterThan(0);
      expect(vi).not.toBe(en);
      expect(vi.match(/\{.\}/g)).toEqual(en.match(/\{.\}/g));
    }
    expect(radioVi('Copy that!')).not.toBe('Copy that!');
  });

  it('không nhắc bom, tiền, khu', () => {
    const all = [...Object.values(RADIO).flat().map((l) => l[1]), ...Object.values(CHAT).flat()];
    for (const t of all) expect(t).not.toMatch(/round|tiền|eco|site|khu [ABC]|gỡ (bom|lõi)/i);
  });

  it('bùng dịch: mỗi phe một câu, chỉ bot còn sống đúng phe nói', () => {
    const lines = new InfectionTalk(low).on({ t: 'selected', boss: 3, zombies: [3, 4] }, view(20, { members: [0, 1, 2, 3, 4].map((i) => member(i, { alive: i !== 1 })) }));
    expect(lines.map((l) => [l.k, l.side, l.by])).toEqual([['radio', 'human', 2], ['radio', 'zombie', 3]]);
  });

  it('người chơi không bao giờ bị nói thay', () => {
    const t = new InfectionTalk(talkRandom(5)), only = view(0, { members: [member(0), member(4, { bot: false })] });
    const events: InfEvent[] = [{ t: 'prep', round: 1 }, { t: 'selected', boss: 4, zombies: [4] }, infected(0), { t: 'mark', id: 0, by: 4 }, { t: 'supplies', list: [] }, { t: 'hero', id: 0, hero: 'blade' }, { t: 'result', winner: 'human', mvp: null }, { t: 'over', ranking: [] }];
    expect(events.flatMap((e) => t.on(e, only))).toEqual([]);
  });

  it('bộ đàm cách nhau đủ giây, trừ tin quan trọng', () => {
    const t = new InfectionTalk(low), radios = (time: number, e: InfEvent) => t.on(e, view(time)).filter((l) => l.k === 'radio' && l.side === 'human').length;
    expect(radios(30, { t: 'supplies', list: [] })).toBe(1);
    expect(radios(30 + TALK.radioGapSeconds - 0.1, { t: 'supplies', list: [] })).toBe(0);
    expect(radios(30 + TALK.radioGapSeconds - 0.1, { t: 'mark', id: 1, by: 4 })).toBe(1);
  });

  it('còn ít người: nhắc đúng số, một lần mỗi vòng; người vừa bị nhiễm không nói', () => {
    const t = new InfectionTalk(low), few = (time: number) => t.on(infected(1), view(time, { survivors: 3 })).filter((l) => l.k === 'radio');
    const first = few(50);
    expect(first.map((l) => (l.k === 'radio' ? l.vi : ''))).toEqual(['Còn 3 Chiến Binh thôi, đứng sát nhau!', 'Còn 3 Chiến Binh thôi, dứt điểm đi!']);
    expect(first.every((l) => l.by !== 1)).toBe(true);
    expect(few(80).some((l) => l.k === 'radio' && l.vi.includes('Còn 3'))).toBe(false);
    t.on({ t: 'prep', round: 2 }, view(200));
    expect(few(250)).toHaveLength(2);
  });

  it('đi nhặt đạn: xin bảo kê; có bot đi theo thật thì bot đó đáp; mỗi bot không báo dồn dập, người chơi không bị nói thay', () => {
    const t = new InfectionTalk(low), say = (id: number, cover: number | null, time: number) => t.fetching(id, cover, view(time)).map((l) => [l.by, l.k === 'radio' ? l.vi : '']);
    expect(say(1, 2, 40)).toEqual([[1, 'Tôi đi nhặt băng đạn, mọi người bảo kê tôi!'], [2, 'Tên1 đi đi, tôi bảo kê!']]);
    expect(say(1, 2, 40 + TALK.fetchGapSeconds - 1)).toEqual([]);
    expect(say(2, null, 100)).toHaveLength(1);
    expect(say(0, 1, 200)).toEqual([]);
  });

  it('bot hoá Hero tự xưng đúng tên; người chơi hoá Hero thì đồng đội gọi tên', () => {
    const vi = (id: number) => new InfectionTalk(low).on({ t: 'hero', id, hero: 'thunder' }, view(60)).map((l) => (l.k === 'radio' ? l.vi : ''));
    expect(vi(1)[0]).toBe(`Tôi là ${HEROES.thunder.name}, nấp sau tôi!`);
    expect(vi(0)[0]).toBe('Có Chiến Giáp rồi, đánh cùng Tên0!');
  });

  it('chat đội: hỏi giúp thì nói đúng chỗ đang đứng, không hứa sẽ tới', () => {
    const t = new InfectionTalk(low);
    expect(t.teamReply('cứu tôi', 'human', 'Sân chầu')).toBe('Tôi ở Sân chầu, chạy qua đây!');
    expect(t.teamReply('help', 'zombie', 'Sân chầu')).toContain('săn');
    expect(t.teamReply('cứu tôi', 'human', '')).not.toMatch(/tới|ở /);
    expect(new InfectionTalk(() => 0.99).teamReply('abc xyz', 'human', 'Sân chầu')).toBeNull();
  });

  it('không nói dồn: 20 lần liên tiếp trong 10 giây chỉ vài câu', () => {
    const t = new InfectionTalk(talkRandom(1));
    let n = 0;
    for (let i = 0; i < 20; i++) n += t.on(infected(1), view(100 + i / 2, { survivors: 12 })).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(5);
  });
});
