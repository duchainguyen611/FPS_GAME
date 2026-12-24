import { describe, expect, it } from 'vitest';
import { Bot } from '../src/ai/bot';
import { Character } from '../src/game/character';

/** Gọi thẳng luật "ai là đồng đội" của bot, không dựng cả trận. */
const isMate = (me: Character, other: Character, w: object) =>
  (Bot.prototype as unknown as { isMate(this: { c: Character }, w: object, m: Character): boolean }).isMate.call({ c: me }, w, other);

describe('bot phân biệt đấu đơn / đấu đội', () => {
  const me = new Character('A', 'blue', false), sameTeam = new Character('B', 'blue', false), foe = new Character('C', 'orange', false);
  it.each([
    ['Tử chiến / Vua súng', { deathmatch: true, ffa: true }, false],
    ['Đấu đội', { deathmatch: true, ffa: false }, true],
    ['Đặt bom', { deathmatch: false }, true],
  ])('%s', (_name, w, mate) => {
    expect(isMate(me, sameTeam, w)).toBe(mate);
    expect(isMate(me, foe, w)).toBe(false);
    expect(isMate(me, me, w)).toBe(false);
  });
});
