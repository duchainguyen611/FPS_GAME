import { describe, expect, it } from 'vitest';
import { ammoFrac, healthBar, ReloadClock } from '../../../src/ui/hudPlates';
import { badgeHtml } from '../../../src/ui/killBadge';
import { clock, esc } from '../../../src/ui/tabBoard';
import { soloGap } from '../../../src/ui/tabModes';

describe('thanh đạn', () => {
  it('dài bằng phần băng còn lại, băng 30 hay 200 viên đều vậy', () => {
    expect([ammoFrac(15, 30), ammoFrac(150, 200), ammoFrac(0, 30), ammoFrac(40, 30), ammoFrac(1, 0)]).toEqual([0.5, 0.75, 0, 1, 0]);
  });
});

describe('thanh máu', () => {
  it('không có lá chắn: dài theo phần máu còn lại của chế độ đang chơi', () => {
    expect(healthBar(60, 120)).toEqual({ hp: 0.5, shield: 0 }); expect(healthBar(-4, 100)).toEqual({ hp: 0, shield: 0 });
  });
  it('Vượt ải: lá chắn nối sau máu, tổng quá máu đầy thì cả thanh co lại', () => {
    expect(healthBar(60, 120, 30)).toEqual({ hp: 0.5, shield: 0.25 }); expect(healthBar(120, 120, 120)).toEqual({ hp: 0.5, shield: 0.5 });
  });
});

describe('thanh nạp đạn', () => {
  it('chạy từ 0 tới 1 trong thời gian nạp, xong thì thôi', () => {
    const r = new ReloadClock();
    expect(r.at('a', 10, 12)).toBe(0);
    expect(r.at('a', 11, 12)).toBeCloseTo(0.5);
    expect(r.at('a', 12, 12)).toBeNull();
    expect(r.at('a', 20, 22)).toBe(0);
  });
  it('súng nạp từng viên: mỗi viên chạy lại từ đầu', () => {
    const r = new ReloadClock();
    r.at('a', 0, 1); expect(r.at('a', 0.9, 1)).toBeCloseTo(0.9);
    expect(r.at('a', 1, 1.6)).toBe(0);
  });
  it('được tăng tốc nạp (giờ xong lùi gần lại) thì không chạy lại từ đầu', () => {
    const r = new ReloadClock();
    r.at('a', 0, 2); expect(r.at('a', 1, 1.5)).toBeCloseTo(1 / 1.5);
  });
  it('đổi người đang xem thì tính lượt mới', () => {
    const r = new ReloadClock();
    r.at('a', 0, 2); r.at('a', 1, 2); expect(r.at('b', 1, 2)).toBe(0);
  });
});

describe('huy hiệu', () => {
  it('trúng đầu có dòng HEADSHOT, hạ thường thì không', () => {
    expect(badgeHtml(2, true)).toContain('HEADSHOT'); expect(badgeHtml(2, false)).not.toContain('HEADSHOT');
  });
  it('ACE vẽ ngôi sao thay cho số', () => {
    expect(badgeHtml(5, false, true)).not.toContain('<text'); expect(badgeHtml(5, false)).toContain('>5</text>');
  });
  it('mã của từng huy hiệu khác nhau để hai cái cùng lúc không lẫn màu', () => {
    const id = (h: string) => /id="(kb\d+)f"/.exec(h)![1]; expect(id(badgeHtml(1, false))).not.toBe(id(badgeHtml(1, false)));
  });
});

describe('bảng Tab', () => {
  it('đồng hồ và khoảng cách tới người trên', () => {
    expect([clock(125), clock(59.2), clock(-3)]).toEqual(['2:05', '1:00', '0:00']);
    expect(soloGap(1, { kills: 9 })).toBe('Bạn đang dẫn đầu');
    expect(soloGap(3, { kills: 4 }, { name: 'Tuấn', kills: 7 })).toBe('Kém Tuấn (hạng 2) 3 mạng');
    expect(soloGap(3, { kills: 7 }, { name: 'Tuấn', kills: 7 })).toBe('Bằng mạng với Tuấn (hạng 2)');
  });
  it('tên người chơi online không chèn được mã HTML', () => {
    expect(esc('<img src=x onerror="a">')).toBe('&lt;img src=x onerror=&quot;a&quot;&gt;');
  });
});
