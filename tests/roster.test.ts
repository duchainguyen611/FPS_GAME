import { afterEach, describe, expect, it } from 'vitest';
import type { Team } from '../src/game/character';
import { Character } from '../src/game/character';
import { assignVariants, teamLineup, PLAYER_POLICE_SLOT, ROSTER, ROSTER_PER_OUTFIT, rosterOf, type RosterOutfit } from '../src/game/roster';

const OUTFITS: RosterOutfit[] = ['police', 'thief'];
/** Hai đội, mỗi đội `n` người; id xen kẽ hai đội như thứ tự vào phòng ngẫu nhiên. */
const teams = (n: number, first = 1) => Array.from({ length: n * 2 }, (_, i) => ({ id: first + i * 3, team: (i % 2 ? 'orange' : 'blue') as Team }));
const wornBy = (chars: { id: number; team: Team }[], team: Team, outfit: RosterOutfit) => chars.filter((c) => c.team === team).map((c) => rosterOf(outfit, c.id).id);

afterEach(() => assignVariants([]));

describe('roster 16 nhân vật', () => {
  it('đúng 8 đặc nhiệm và 8 khủng bố, id và ngoại hình không trùng', () => {
    for (const o of OUTFITS) expect(ROSTER.filter((r) => r.outfit === o)).toHaveLength(ROSTER_PER_OUTFIT);
    expect(new Set(ROSTER.map((r) => r.id)).size).toBe(16);
    expect(new Set(ROSTER.map((r) => `${r.file}|${r.look ?? ''}`)).size).toBe(16);
    expect(new Set(ROSTER.map((r) => r.name)).size).toBe(16);
  });

  it('chưa chia chỗ: số 0..7 ra đủ 8 mẫu, số lớn hoặc âm vẫn hợp lệ', () => {
    for (const o of OUTFITS) {
      expect(new Set(Array.from({ length: 8 }, (_, i) => rosterOf(o, i).id)).size).toBe(8);
      expect(rosterOf(o, 8)).toBe(rosterOf(o, 0));
      expect(rosterOf(o, -1)).toBe(rosterOf(o, 7));
    }
  });

  it.each([1, 5, 8])('đội %i người: không ai trong đội trùng mẫu, ở cả hai phe', (n) => {
    const chars = teams(n);
    assignVariants(chars, chars[2 % chars.length].id);
    for (const t of ['blue', 'orange'] as Team[]) for (const o of OUTFITS) expect(new Set(wornBy(chars, t, o)).size).toBe(n);
  });

  it('người chơi trên máy này mặc CT05 khi là đặc nhiệm, mẫu bốc ở sảnh thì theo mẫu đó', () => {
    const chars = teams(8);
    for (const me of chars) {
      assignVariants(chars, me.id);
      expect(rosterOf('police', me.id).id).toBe(`CT0${PLAYER_POLICE_SLOT + 1}`);
      for (let v = 0; v < ROSTER_PER_OUTFIT; v++) {
        assignVariants(chars, me.id, v);
        for (const o of OUTFITS) {
          expect(rosterOf(o, me.id)).toBe(rosterOf(o, 1000 * 8 + v));
          expect(new Set(wornBy(chars, me.team, o)).size).toBe(8);
        }
      }
    }
  });

  it('Đại Dịch: 16 người chung một đội, 8 đặc nhiệm + 8 thường phục, không ai trùng dù người chơi đổi mẫu', () => {
    const chars = Array.from({ length: 16 }, (_, i) => ({ id: 1 + i * 3, team: 'blue' as Team }));
    for (const [me, variant, seed] of [[0, null, null], [0, 6, 123], [11, 2, 9], [15, null, 4]] as const) {
      assignVariants(chars, chars[me].id, variant, seed);
      const worn = chars.map((c, i) => rosterOf((i < 8) !== (me >= 8 && i % 8 === me % 8) ? 'police' : 'thief', c.id).id);
      expect(new Set(worn).size).toBe(16);
    }
  });

  it('cùng danh sách thì cùng kết quả (các máy trong phòng thấy giống nhau)', () => {
    const chars = teams(5);
    assignVariants(chars);
    const a = chars.map((c) => rosterOf('thief', c.id).id);
    assignVariants([...chars]);
    expect(chars.map((c) => rosterOf('thief', c.id).id)).toEqual(a);
  });

  it('đội hình ở sảnh (teamLineup) là đội hình trong trận, người chơi đứng đầu danh sách', () => {
    const chars = teams(5);
    for (let seed = 0; seed < 50; seed++) {
      assignVariants(chars, chars[0].id, null, seed);
      for (const t of ['blue', 'orange'] as Team[]) for (const o of OUTFITS)
        expect(wornBy(chars, t, o)).toEqual(teamLineup(seed, t, 5).map((v) => rosterOf(o, 1000 * 8 + v).id));
    }
  });

  it('theo hạt giống của trận: ai cũng có thể ra đủ 8 mẫu, đội không trùng, mọi máy thấy giống nhau', () => {
    const chars = teams(8), seen = new Set<string>();
    for (let seed = 0; seed < 200; seed++) {
      assignVariants(chars, chars[0].id, null, seed);
      const worn = chars.map((c) => rosterOf('police', c.id).id);
      seen.add(worn[0]);
      for (const t of ['blue', 'orange'] as Team[]) for (const o of OUTFITS) expect(new Set(wornBy(chars, t, o)).size).toBe(8);
      assignVariants(chars, chars[5].id, null, seed);   // máy của người khác trong phòng
      expect(chars.map((c) => rosterOf('police', c.id).id)).toEqual(worn);
    }
    expect(seen.size).toBe(8);
  });

  it('chơi đơn: mẫu bốc ở sảnh thắng hạt giống, cả đội vẫn không trùng', () => {
    const chars = teams(8);
    for (let v = 0; v < 8; v++) {
      assignVariants(chars, chars[0].id, v, 1234);
      for (const o of OUTFITS) { expect(rosterOf(o, chars[0].id)).toBe(rosterOf(o, 8000 + v)); expect(new Set(wornBy(chars, 'blue', o)).size).toBe(8); }
    }
  });

  it('hộp trúng đạn như nhau cho mọi mẫu', () => {
    const box = (slot: number) => {
      const c = new Character('', 'blue', false, 0);
      c.prepareRound('attack', false);
      assignVariants([c], c.id, slot);
      return JSON.stringify(c.hitboxes());
    };
    expect(new Set(Array.from({ length: 8 }, (_, i) => box(i))).size).toBe(1);
  });
});
