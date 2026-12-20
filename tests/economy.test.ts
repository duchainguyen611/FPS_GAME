import { describe, expect, it } from 'vitest';
import { addMoney, BUY_ITEMS, checkBuy, costOf, ECON, lossBonus, roundIncome, type BuyGroup, type Buyer } from '../src/game/economy';
import { DEFAULT_PISTOL } from '../src/game/weapons';

const buyer = (o: Partial<Buyer> = {}): Buyer => ({
  money: 16000, side: 'attack', armor: 0, helmet: false, kit: false, grenades: [], primaryId: null, secondaryId: 'glock18', ...o,
});

describe('kinh tế', () => {
  it('thua liên tiếp: 1.400 rồi mỗi vòng +500, tối đa 3.400', () => {
    expect([1, 2, 3, 4, 5, 6].map(lossBonus)).toEqual([1400, 1900, 2400, 2900, 3400, 3400]);
  });
  it('thắng: 3.250 khi hạ hết / hết giờ, 3.500 khi bom nổ / gỡ bom', () => {
    expect(roundIncome(true, 'elimination', 0, 'attack', false)).toBe(3250);
    expect(roundIncome(true, 'time', 0, 'defend', false)).toBe(3250);
    expect(roundIncome(true, 'bomb', 0, 'attack', true)).toBe(3500);
    expect(roundIncome(true, 'defuse', 0, 'defend', true)).toBe(3500);
  });
  it('phe Tấn công thua nhưng đã đặt bom: thêm 800', () => {
    expect(roundIncome(false, 'defuse', 1, 'attack', true)).toBe(1400 + 800);
    expect(roundIncome(false, 'elimination', 2, 'defend', true)).toBe(1900);
  });
  it('tiền tối đa 16.000, thắng liên tiếp cũng không vượt', () => {
    expect(ECON.max).toBe(16000);
    expect(addMoney(15800, 3250)).toBe(16000);
    let m = ECON.start;
    for (let i = 0; i < 15; i++) m = addMoney(m, ECON.winObjective + 300);
    expect(m).toBe(16000);
  });
});

describe('mua đồ', () => {
  it('súng theo phe', () => {
    expect(checkBuy('ak47', buyer()).ok).toBe(true);
    expect(checkBuy('m4a1s', buyer()).ok).toBe(false);
    expect(checkBuy('m4a1s', buyer({ side: 'defend' })).ok).toBe(true);
    expect(checkBuy('kit', buyer()).ok).toBe(false);
    expect(checkBuy('kit', buyer({ side: 'defend' })).ok).toBe(true);
  });
  // Kiểm tra thứ tự món theo từng nhóm của hai phe.
  const shop = (side: 'attack' | 'defend', groups: BuyGroup[]) =>
    BUY_ITEMS.filter((i) => groups.includes(i.group) && (i.side === 'both' || i.side === side)).map((i) => i.id);
  it('khủng bố thấy đúng súng lục, hạng trung, súng trường, lựu theo bảng', () => {
    expect(shop('attack', ['pistol'])).toEqual(['glock18', 'dual_berettas', 'p250', 'tec9', 'deagle']);
    expect(shop('attack', ['smg', 'heavy'])).toEqual(['sawedoff', 'xm1014', 'mp5sd', 'p90', 'mac10']);
    expect(shop('attack', ['rifle', 'sniper'])).toEqual(['galil', 'ak47', 'ssg08', 'sg553', 'awp']);
    expect(shop('attack', ['grenade'])).toEqual(['luuChop', 'luuKhoi', 'luuNo', 'luuChay', 'luuMoi']);
    expect(shop('attack', ['gear'])).toEqual(['vest', 'vestHelmet']);
  });
  it('cảnh sát thấy đúng súng lục, hạng trung, súng trường, lựu theo bảng', () => {
    expect(shop('defend', ['pistol'])).toEqual(['usp_s', 'dual_berettas', 'p250', 'five_seven', 'deagle']);
    expect(shop('defend', ['smg', 'heavy'])).toEqual(['nova', 'xm1014', 'mp5sd', 'mp7', 'p90']);
    expect(shop('defend', ['rifle', 'sniper'])).toEqual(['famas', 'm4a4', 'm4a1s', 'ssg08', 'awp']);
    expect(shop('defend', ['grenade'])).toEqual(['luuChop', 'luuKhoi', 'luuNo', 'luuChay', 'luuMoi']);
    expect(shop('defend', ['gear'])).toEqual(['vest', 'vestHelmet', 'kit']);
  });
  it('súng lục mặc định là món đầu cột súng lục của mỗi phe', () => {
    expect(DEFAULT_PISTOL).toEqual({ attack: 'glock18', defend: 'usp_s' });
  });
  it('gỡ bốn khẩu thêm riêng cho Phòng tập khỏi danh sách mua', () => {
    for (const id of ['r8', 'g3sg1', 'scar20', 'aug'] as const) {
      expect(checkBuy(id, buyer()).ok).toBe(false);
      expect(checkBuy(id, buyer({ side: 'defend' })).ok).toBe(false);
    }
  });
  it('không đủ tiền thì không mua được', () => {
    const r = checkBuy('awp', buyer({ money: 4700 }));
    expect(r.ok).toBe(false);
    expect(r.cost).toBe(4750);
  });
  it('giáp + mũ: đã có giáp đủ chỉ trả tiền mũ', () => {
    expect(costOf('vestHelmet', { side: 'attack', armor: 0, helmet: false })).toBe(1000);
    expect(costOf('vestHelmet', { side: 'attack', armor: 100, helmet: false })).toBe(350);
    expect(checkBuy('vestHelmet', buyer({ armor: 100, helmet: true })).ok).toBe(false);
    expect(checkBuy('vest', buyer({ armor: 100 })).ok).toBe(false);
  });
  it('lựu cháy: phe Phòng thủ đắt hơn', () => {
    expect(checkBuy('luuChay', buyer()).cost).toBe(400);
    expect(checkBuy('luuChay', buyer({ side: 'defend' })).cost).toBe(600);
  });
  it('giới hạn lựu: chớp tối đa 2, mỗi loại khác 1, tổng 4', () => {
    expect(checkBuy('luuChop', buyer({ grenades: ['luuChop'] })).ok).toBe(true);
    expect(checkBuy('luuChop', buyer({ grenades: ['luuChop', 'luuChop'] })).ok).toBe(false);
    expect(checkBuy('luuNo', buyer({ grenades: ['luuNo'] })).ok).toBe(false);
    expect(checkBuy('luuChay', buyer({ grenades: ['luuNo', 'luuKhoi', 'luuChop', 'luuChop'] })).ok).toBe(false);
  });
});
