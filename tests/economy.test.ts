import { describe, expect, it } from 'vitest';
import { addMoney, checkBuy, costOf, ECON, lossBonus, roundIncome, type Buyer } from '../src/game/economy';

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
    expect(checkBuy('m4a4', buyer()).ok).toBe(false);
    expect(checkBuy('m4a4', buyer({ side: 'defend' })).ok).toBe(true);
    expect(checkBuy('kit', buyer()).ok).toBe(false);
    expect(checkBuy('kit', buyer({ side: 'defend' })).ok).toBe(true);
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
