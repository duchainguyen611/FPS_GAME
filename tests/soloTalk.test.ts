import { describe, expect, it } from 'vitest';
import { SOLO_CHAT, SOLO_TALK, SoloTalk, type SoloMember } from '../src/ai/soloTalk';
import { talkRandom } from '../src/game/infection/talk';

const list = (o: Record<number, Partial<SoloMember>> = {}): SoloMember[] => [0, 1, 2, 3].map((id) => ({ id, name: `Tên${id}`, bot: id !== 0, alive: true, kills: 0, ...o[id] }));
const low = () => 0;

describe('bot chat ở Tử chiến và Vua súng', () => {
  it('không nhắc đội, vòng, bom, tiền', () => {
    for (const t of Object.values(SOLO_CHAT).flat()) expect(t).not.toMatch(/đội|round|vòng|bom|lõi|tiền|eco|site/i);
  });
  it('đầu trận một bot chào, chỉ một lần', () => {
    const t = new SoloTalk(low);
    expect(t.tick(0, 600, () => list())).toHaveLength(1);
    expect(t.tick(1, 599, () => list())).toEqual([]);
  });
  it('người chơi không bao giờ bị nói thay', () => {
    const t = new SoloTalk(low), solo = () => list().slice(0, 1).map((m) => ({ ...m, kills: 20 }));
    expect([...t.tick(0, 600, solo), ...t.kill(30, 0, 0, 4, solo()), ...t.level(60, 0, 'Dao', true, solo()), ...t.tick(90, 50, solo), ...t.end(100, solo())]).toEqual([]);
  });
  it('người vừa chết gõ, rồi cả phòng đợi đủ khoảng cách', () => {
    const t = new SoloTalk(low);
    expect(t.kill(30, 0, 2, 1, list())).toMatchObject([{ by: 2, text: SOLO_CHAT.death[0] }]);
    expect(t.kill(30 + SOLO_TALK.gapSeconds[0] - 0.1, 0, 2, 1, list())).toEqual([]);
    expect(t.kill(30 + SOLO_TALK.gapSeconds[0], 0, 2, 1, list())).toHaveLength(1);
  });
  it('khoe chuỗi mạng và khoe khi giành ngôi đầu', () => {
    const t = new SoloTalk(low);
    expect(t.kill(30, 1, 2, 4, list())).toMatchObject([{ by: 1, text: SOLO_CHAT.streak[0] }]);
    const lead = (id: number) => list({ [id]: { kills: 6 } }).sort((a, b) => b.kills - a.kills);
    t.kill(60, 1, 0, 1, lead(1));   // người dẫn đầu tiên: không khoe
    expect(t.kill(90, 3, 0, 1, lead(3))).toMatchObject([{ by: 3, text: SOLO_CHAT.lead[0] }]);
  });
  it('Vua súng: lên cấp gọi đúng tên nhóm; cấp Dao báo ngay, người chơi thì bot nhắc cả phòng', () => {
    const t = new SoloTalk(low);
    expect(t.level(30, 1, 'Súng ngắm', false, list())[0].text).toBe('lên Súng ngắm rồi');
    expect(t.level(31, 1, 'Dao', true, list())).toMatchObject([{ by: 1, text: SOLO_CHAT.lastLevel[0] }]);
    expect(t.level(32, 0, 'Dao', true, list())[0].text).toBe('Tên0 cầm dao rồi, coi chừng!');
    expect(t.level(33, 0, 'Dao', true, list())).toEqual([]);
  });
  it('sắp hết giờ mà đang hoà ở Vua súng: chưa chào gg vì còn đấu dao', () => {
    const t = new SoloTalk(low);
    t.tick(0, 600, () => list()); t.tick(540, 60, () => list());
    expect(t.tick(596, 4, () => list(), () => true)).toEqual([]);
    expect(t.tick(597, 3, () => list(), () => false)).toHaveLength(2);
  });
  it('hết trận hai bot khác nhau chào gg, một lần dù thắng sớm hay hết giờ', () => {
    const t = new SoloTalk(talkRandom(3)), l = t.end(300, list());
    expect(new Set(l.map((x) => x.by)).size).toBe(2);
    t.tick(301, 600, () => list()); t.tick(302, 50, () => list());
    expect(t.tick(303, 3, () => list())).toEqual([]);
  });
});
