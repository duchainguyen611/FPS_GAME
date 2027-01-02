import { describe, expect, it } from 'vitest';
import { isAce, killTier, killTitle, LifeKills } from '../../../src/ui/killStreak';

/** Một người với tổng mạng, số lần chết và số mạng trong vòng. */
const person = (o: Partial<{ id: number; kills: number; deaths: number; alive: boolean; roundKills: number }> = {}) => ({ id: 1, kills: 0, deaths: 0, alive: true, roundKills: 0, ...o });

describe('bậc và tên huy hiệu hạ gục', () => {
  it('tên bậc theo số mạng, từ 6 trở lên là chuỗi', () => {
    expect([1, 2, 3, 4, 5, 6, 12].map((n) => killTitle(n))).toEqual(['HẠ GỤC', 'HẠ ĐÔI', 'HẠ BA', 'HẠ BỐN', 'HẠ NĂM', 'CHUỖI 6 MẠNG', 'CHUỖI 12 MẠNG']);
  });
  it('bậc màu dừng ở 5, từ 10 mạng thì viền vàng', () => {
    expect([1, 5, 9, 10, 40].map(killTier)).toEqual([1, 5, 5, 6, 6]);
  });
  it('ACE chỉ có ở Đặt bom khi hạ đủ 5 trong vòng', () => {
    expect([isAce(true, 5), isAce(true, 4), isAce(true, 6), isAce(false, 5)]).toEqual([true, false, false, false]);
    expect(killTitle(8, true)).toBe('ACE');
  });
});

describe('chuỗi hạ gục theo chế độ', () => {
  it('Đặt lõi đặt lại thẻ và huy hiệu mỗi vòng dù sống qua nhiều vòng', () => {
    const l = new LifeKills(), p = person();
    for (let round = 0; round < 3; round++) {
      p.roundKills = 0;
      expect(l.of(p, true)).toBe(0);
      for (let n = 1; n <= 5; n++) {
        p.kills++; p.roundKills++;
        expect(l.of(p, true)).toBe(n);
      }
      expect(isAce(true, p.roundKills)).toBe(true);
    }
    expect(p.kills).toBe(15);
  });
  it('Đặt lõi lấy đúng số theo vòng khi xem đồng đội hoặc bỏ lỡ khung đầu vòng', () => {
    const l = new LifeKills(), p = person({ kills: 17, roundKills: 4 });
    expect(l.of(p, true)).toBe(4);
    p.kills = 19; p.roundKills = 2;
    expect(l.of(p, true)).toBe(2);
    p.alive = false;
    expect(l.of(p, true)).toBe(0);
  });
  it('chế độ hồi sinh vẫn đếm theo mạng sống', () => {
    const l = new LifeKills(), p = person();
    l.of(p);
    p.kills = p.roundKills = 3; expect(l.of(p)).toBe(3);
    p.roundKills = 0; expect(l.of(p)).toBe(3);      // vòng mới
    p.kills = 4; p.roundKills = 1; expect(l.of(p)).toBe(4);
  });
  it('chết thì về 0, sống lại đếm từ đầu', () => {
    const l = new LifeKills(), p = person();
    l.of(p); p.kills = 5; l.of(p);
    p.alive = false; p.deaths = 1; expect(l.of(p)).toBe(0);
    p.alive = true; expect(l.of(p)).toBe(0);
    p.kills = 6; expect(l.of(p)).toBe(1);
  });
  it('chết rồi sống lại giữa hai lần xem (máy khách online): dựa vào số lần chết', () => {
    const l = new LifeKills(), p = person({ kills: 2 });
    l.of(p); p.kills = 4; expect(l.of(p)).toBe(2);
    p.deaths = 1; expect(l.of(p)).toBe(0);
  });
  it('mạng do lựu nổ sau khi mình chết không tính cho mạng sống sau', () => {
    const l = new LifeKills(), p = person();
    l.of(p); p.alive = false; p.deaths = 1; l.of(p); p.kills = 1; l.of(p);
    p.alive = true; expect(l.of(p)).toBe(0);
  });
  it('trận mới (tổng mạng về 0) và mỗi người một số riêng', () => {
    const l = new LifeKills(), a = person(), b = person({ id: 2 });
    l.of(a); l.of(b); a.kills = 7; b.kills = 1;
    expect([l.of(a), l.of(b)]).toEqual([7, 1]);
    a.kills = 0; expect(l.of(a)).toBe(0);
    l.reset(); b.kills = 9; expect(l.of(b)).toBe(0);
  });
});
