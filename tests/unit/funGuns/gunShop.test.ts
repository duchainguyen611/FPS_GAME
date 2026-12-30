import { describe, expect, it } from 'vitest';
import { checkBuy, isBuyId, type Buyer } from '../../../src/game/economy';
import { WEAPONS } from '../../../src/game/weapons';
import { SOLO_SHOP } from '../../../src/ui/buyMenu';
import { findItems, searchKey } from '../../../src/ui/gunShop';

describe('bảng chọn súng chung của các chế độ giải trí', () => {
  it('ô tìm: gõ có dấu, không dấu, chữ hoa hay tên gốc của súng đều ra', () => {
    expect(searchKey('Đại Bàng – AK-47')).toBe('daibangak47');
    for (const q of ['Thần Công', 'than cong', 'THANCONG', 'gatling', 'gat']) expect(findItems(SOLO_SHOP, q), q).toContain('gatling');
    expect(findItems(SOLO_SHOP, 'ak-47')).toEqual(['ak47']);
    for (const q of ['', '   ', '-', 'khongcosungnay']) expect(findItems(SOLO_SHOP, q), q).toEqual([]);
  });
  it('xếp từ súng trường tới súng lục rồi lựu đạn, không món nào lặp', () => {
    expect(SOLO_SHOP.map((l) => l.name)).toEqual(['Súng trường', 'Tiểu liên', 'Súng săn', 'Súng ngắm', 'Súng máy', 'Súng lục', 'Lựu đạn']);
    const all = SOLO_SHOP.flatMap((l) => l.items);
    expect(new Set(all).size).toBe(all.length);
  });
  it('gõ đúng tên khẩu nào ra khẩu đó, dù đang ở nhóm khác', () => {
    for (const id of SOLO_SHOP.flatMap((l) => l.items)) expect(findItems(SOLO_SHOP, WEAPONS[id].name)).toContain(id);
  });
  it('Tử chiến không chia phe: phe nào cũng mua được mọi khẩu trong bảng, Đặt bom vẫn chia', () => {
    const buyer = (side: Buyer['side'], fun: boolean): Buyer => ({ money: 16000, side, fun, armor: 0, helmet: false, kit: false, grenades: [], primaryId: null, secondaryId: null });
    const guns = Object.values(WEAPONS).filter((d) => (d.slot === 'primary' || d.slot === 'secondary') && !d.forge).map((d) => d.id);
    expect(SOLO_SHOP.slice(0, -1).flatMap((l) => l.items).sort()).toEqual([...guns].sort());
    for (const side of ['attack', 'defend'] as const) for (const id of SOLO_SHOP.flatMap((l) => l.items)) expect(checkBuy(id, buyer(side, true)).ok, `${side} ${id}`).toBe(true);
    // Bạn bè chơi online: máy chủ phòng nhận lệnh mua của mọi khẩu trong bảng, bỏ mã lạ
    for (const id of SOLO_SHOP.flatMap((l) => l.items)) expect(isBuyId(id), id).toBe(true);
    for (const id of ['constructor', 'dao', '', 7, null]) expect(isBuyId(id), String(id)).toBe(false);
    expect(checkBuy('ak47', buyer('defend', false)).ok).toBe(false);
    expect(checkBuy('dao', buyer('attack', true)).ok).toBe(false);
  });
});
