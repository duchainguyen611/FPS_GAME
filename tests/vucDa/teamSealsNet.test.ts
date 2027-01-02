import { describe, expect, it } from 'vitest';
import { GIFTS, SKILL_MAX } from '../../src/game/vucDa/an';
import type { VucDaMode } from '../../src/game/vucDa/mode';
import { infoHtml, rowsHtml, sealCells, type SealRow } from '../../src/ui/vucDaTeamSeals';
import { bench } from './drive';

/** Nhãn của bốn phím ấn, và ấn lấy từ dữ liệu thật để không phụ thuộc tên ấn. */
const KEYS = ['E', 'Q', 'C', 'X'], plain = Object.values(GIFTS).filter((g) => g.set !== 'forge' && g.id !== 'twin_seal');
const KEYED = plain.filter((g) => g.manual).map((g) => g.id).slice(0, SKILL_MAX), AUTO = plain.filter((g) => !g.manual).map((g) => g.id);
/** Bot giữ ấn tự chạy xen giữa ấn bấm phím: phím phải theo thứ tự ấn bấm phím của chính bot đó. */
const BOT = [AUTO[0], KEYED[1], AUTO[1], KEYED[0]], WAIT = 12;
const cellsOf = (m: VucDaMode, i: number) => sealCells(m.slot(m.host.chars[i]), m.gifts, KEYS);
const row = (m: VucDaMode, i: number): SealRow => ({ id: i, me: false, name: `Bot ${i}`, role: '', face: '', seals: cellsOf(m, i) });
/** Trận trên máy chủ phòng: mình có đủ bốn ấn bấm phím, bot có hai ấn, ấn đầu của bot vừa dùng. */
function host() {
  const m = bench('thuong', 9).mode, bot = m.slot(m.host.chars[1]);
  m.slot(m.host.chars[0]).took = [...KEYED]; bot.took = [...BOT];
  bot.g[KEYED[1]] = { ...bot.g[KEYED[1]], cd: m.time + WAIT, until: 0, n: 0 } as (typeof bot.g)[string];
  return m;
}

describe('ấn bấm phím của đồng đội trên bảng ấn', () => {
  it('bot: nhãn E, Q theo thứ tự ô của chính bot, ấn tự chạy không có nhãn', () => {
    const m = host(), cells = cellsOf(m, 1);
    expect(cells.map((c) => c.key)).toEqual(['', 'E', '', 'Q']);
    expect(cellsOf(m, 0).map((c) => c.key)).toEqual(KEYS);
    expect(rowsHtml([row(m, 1)]).match(/<kbd>\w<\/kbd>/g)).toEqual(['<kbd>E</kbd>', '<kbd>Q</kbd>']);
  });

  it('khung chi tiết của ấn đồng đội: phím, giây hồi thật và tên người giữ', () => {
    const m = host(), r = row(m, 1), cool = infoHtml({ row: r, seal: r.seals[1] }, '1', ''), ready = infoHtml({ row: r, seal: r.seals[3] }, '1', '');
    expect(cool).toContain('Bấm phím <kbd>E</kbd>');
    expect(cool).toContain(`Còn hồi ${WAIT}`);
    expect(cool).toContain('Của Bot 1');
    expect(ready).toContain('Sẵn sàng');
  });

  it('máy khách dựng từ một gói net(): cùng ấn, cùng nhãn, cùng giờ hồi của người khác', () => {
    const m = host(), guest = bench('thuong', 9).mode;
    const pack = JSON.parse(JSON.stringify(m.net()));
    pack.u.forEach((u: number[], i: number) => { u[0] = guest.host.chars[i].id; });   // hai bàn thử đánh số người khác nhau, online thì trùng
    guest.applyNet(pack);
    const a = cellsOf(m, 1), b = cellsOf(guest, 1);
    expect(b.map((c) => [c.id, c.key, c.stock, c.all])).toEqual(a.map((c) => [c.id, c.key, c.stock, c.all]));
    expect(b[1].wait).toBeCloseTo(WAIT, 0);
    expect(b[3].wait).toBe(0);
  });

  it('có Song Ấn thì ghi số lần còn dùng của chính người đó', () => {
    const m = host(), s = m.slot(m.host.chars[1]); s.took.push('twin_seal');
    const cell = cellsOf(m, 1)[3], r = row(m, 1);
    expect(cell.all).toBe(GIFTS.twin_seal.p.charges);
    expect(infoHtml({ row: r, seal: cell }, '1', '')).toContain(`còn ${cell.stock}/${cell.all} lần`);
  });
});
