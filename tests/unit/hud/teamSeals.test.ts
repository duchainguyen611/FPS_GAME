import { describe, expect, it } from 'vitest';
import { GIFTS } from '../../../src/game/vucDa/an';
import { gainHtml, infoHtml, PICKS, rowsHtml, sealKey, shown, type SealRow } from '../../../src/ui/vucDaTeamSeals';

/** Một ấn bấm phím và một ấn tự chạy, lấy từ dữ liệu thật để không phụ thuộc tên ấn. */
const KEYED = Object.values(GIFTS).find((g) => g.manual && g.set !== 'forge')!, AUTO = Object.values(GIFTS).find((g) => !g.manual && g.set !== 'forge')!;
const row = (id: number, me: boolean, seals: SealRow['seals'] = []): SealRow => ({ id, me, name: me ? 'Bạn' : `Bot ${id}`, role: 'Đột kích', face: '', seals });
const seal = (id: string, key = '', wait = 0) => ({ id, key, wait, stock: wait > 0 ? 0 : 1, all: 1 });
const count = (html: string, part: string) => html.split(part).length - 1;

describe('bảng ấn của đội', () => {
  it('mỗi người một hàng, đủ 12 ô; ô chưa chọn để mờ', () => {
    const html = rowsHtml([row(1, true, [seal(KEYED.id, 'E'), seal(AUTO.id)]), row(2, false)]);
    expect(PICKS).toBe(12);
    expect(count(html, 'class="ts-row')).toBe(2);
    expect(count(html, 'ts-row me')).toBe(1);
    expect(count(html, 'data-seal=')).toBe(2);
    expect(count(html, 'ts-none')).toBe(PICKS * 2 - 2);
    expect(html).toContain('<kbd>E</kbd>');
  });

  it('chưa bấm ấn nào: chọn sẵn ấn mới nhất của mình; chưa có thì của đồng đội', () => {
    const mine = row(1, true, [seal(KEYED.id), seal(AUTO.id)]), mate = row(2, false, [seal(KEYED.id)]);
    expect(shown([mine, mate], '')).toEqual({ row: mine, seal: mine.seals[1] });
    expect(shown([row(1, true), mate], '')).toEqual({ row: mate, seal: mate.seals[0] });
    expect(shown([row(1, true), row(2, false)], '')).toBeNull();
  });

  it('bấm vào ấn trùng loại của đồng đội: hiện đúng của người đó', () => {
    const mine = row(1, true, [seal(KEYED.id, 'E')]), mate = row(2, false, [seal(KEYED.id)]), at = shown([mine, mate], sealKey(mate, mate.seals[0]));
    expect(at?.row).toBe(mate);
    expect(infoHtml(at, '1', '')).toContain('Của Bot 2');
  });

  it('khung chi tiết ghi tên, phím và giây hồi còn lại; hết hồi thì không ghi', () => {
    const mine = row(1, true, [seal(KEYED.id, 'E', 7.2)]), html = infoHtml(shown([mine], ''), '1', '');
    expect(html).toContain(KEYED.name);
    expect(html).toContain('Bấm phím <kbd>E</kbd>');
    expect(html).toContain('Còn hồi 8');
    expect(infoHtml(shown([row(1, true, [seal(AUTO.id)])], ''), '1', '')).not.toContain('Còn hồi');
  });

  it('chưa ai có ấn: hiện câu chỉ cách lấy; tên người chơi không chèn được HTML', () => {
    expect(infoHtml(null, '1', 'Qua một ải để chọn ấn.')).toContain('Qua một ải để chọn ấn.');
    expect(rowsHtml([{ ...row(1, true), name: '<img src=x>' }])).not.toContain('<img');
    expect(gainHtml(3, [['+10%', 'sát thương']])).toContain('<b>+10%</b>sát thương');
  });
});
