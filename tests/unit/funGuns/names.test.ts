import { describe, expect, it } from 'vitest';
import { HEROES, ZOMBIES } from '../../../src/game/infection/config';
import { BOSSES, BOTS, MOBS } from '../../../src/game/vucDa/config';
import { SIDE_TEXT } from '../../../src/game/vucDa/sideTypes';
import { WEAPONS } from '../../../src/game/weapons';

// Người dùng 2026-12-29: "nhớ check tất cả tên cũ nữa không trùng"; Trâu Rừng nghe như Châu Chấu, Châu Chấu lại lẫn với Bọ Ngựa (đôi lục) → cả hai đã đổi tên.
const GUNS = Object.values(WEAPONS).map((d) => d.name);
const names = (t: Record<string, { name: string }>) => Object.values(t).map((x) => x.name);
/** Đọc theo giọng Bắc: tr = ch, s = x, r / gi = d. */
const say = (s: string) => s.normalize('NFC').toLowerCase().split(/\s+/).map((w) => w.replace(/^tr/, 'ch').replace(/^s/, 'x').replace(/^(gi|r)(?=\p{L})/u, 'd')).join(' ');

describe('tên súng', () => {
  it('không khẩu nào trùng tên khẩu nào, đọc lên cũng không trùng', () => {
    expect(new Set(GUNS.map(say)).size).toBe(GUNS.length);
  });
  it('không trùng tên quái, boss, Hero, chủng quái vật, bot và việc trong ải', () => {
    const others = new Set([HEROES, ZOMBIES, MOBS, BOSSES, SIDE_TEXT].flatMap((t) => names(t as Record<string, { name: string }>)).concat(BOTS.map((b) => b.name)).map(say));
    expect(others.size).toBeGreaterThan(40);
    expect(GUNS.filter((n) => others.has(say(n)))).toEqual([]);
  });
  it('chữ đầu viết khác nhau thì đọc cũng khác nhau (Trâu … / Châu …)', () => {
    const first = [...new Set(GUNS.map((n) => n.toLowerCase().split(' ')[0]))];
    expect(first.filter((a, i) => first.some((b, j) => j !== i && say(a) === say(b)))).toEqual([]);
  });
});
