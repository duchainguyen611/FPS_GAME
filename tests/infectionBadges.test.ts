import { describe, expect, it } from 'vitest';
import { BADGE, badgeArt, BadgeChain, captionOf, classify, placeBadge, type Strike } from '../src/ui/infectionBadges';

const strike = (o: Partial<Strike>): Strike => ({ by: 'human', target: 'zombie', means: 'gun', lethal: true, ...o });

describe('Huy hiệu hạ gục Đại Dịch', () => {
  it('Chiến Binh: súng trúng thân, trúng đầu, lựu đạn, dao', () => {
    expect(classify(strike({}))).toBe('kill');
    expect(classify(strike({ head: true }))).toBe('headshot');
    expect(classify(strike({ means: 'grenade', head: true }))).toBe('kill');
    expect(classify(strike({ means: 'knife', head: true }))).toBe('blade');
  });

  it('Chiến Giáp hạ quái luôn là huy hiệu chém', () => {
    expect(badgeArt('blade', strike({ by: 'hero', means: 'knife' }))).toBe('chien_giap_chem_ha.png');
    expect(badgeArt('blade', strike({ means: 'knife' }))).toBe('blade.webp');
    expect(classify(strike({ by: 'hero', means: 'knife' }))).toBe('blade');
    expect(classify(strike({ by: 'hero', means: 'knife', head: true }))).toBe('blade');
  });

  it('quái lây nhiễm người hoặc hạ Chiến Giáp là huy hiệu cào, chữ đúng việc', () => {
    const claw = strike({ by: 'zombie', target: 'human', means: 'claw' }), hero = strike({ by: 'zombie', target: 'hero', means: 'claw' }), orb = strike({ by: 'zombie', target: 'human', means: 'parasite' });
    for (const e of [claw, hero, orb]) expect(classify(e)).toBe('claw');
    expect([claw, hero, orb].map((e) => badgeArt('claw', e))).toEqual(['claw.webp', 'ha_chien_giap.webp', 'claw.webp']);
    expect([claw, hero, orb].map((e) => captionOf('claw', e))).toEqual(['Vết cào', 'Hạ Chiến Giáp', 'Lây nhiễm']);
  });

  it('chỉ cú cào được huyết thanh đỡ mới có huy hiệu Phá huyết thanh', () => {
    const hit = strike({ by: 'zombie', target: 'human', means: 'claw', lethal: false, absorbed: true });
    expect(classify(hit)).toBe('serum');
    expect(badgeArt('serum', hit)).toBe('pha_huyet_thanh.webp');
    expect(captionOf('serum', hit)).toBe('Phá huyết thanh');
    expect(classify({ ...hit, means: 'parasite' })).toBeNull();
    expect(classify({ ...hit, target: 'hero' })).toBeNull();
    expect(classify({ ...hit, target: 'zombie' })).toBeNull();
    expect(classify({ ...hit, by: 'human' })).toBeNull();
    expect(classify({ ...hit, absorbed: false })).toBeNull();
  });

  it('đòn thường chưa hạ, dữ liệu mâu thuẫn hoặc cùng phe thì không hiện', () => {
    expect(classify(strike({ lethal: false }))).toBeNull();
    expect(classify(strike({ by: 'zombie', target: 'human', means: 'claw', absorbed: true }))).toBeNull();
    expect(classify(strike({ by: 'zombie', target: 'zombie', means: 'claw' }))).toBeNull();
    expect(classify(strike({ target: 'human' }))).toBeNull();
  });

  it('một nạn nhân báo hai lần sát nhau chỉ tính một; chuỗi cộng trong 3 giây rồi về 1', () => {
    const c = new BadgeChain();
    expect(c.add(7, 10)).toBe(1);
    expect(c.add(7, 10.02)).toBe(0);
    expect(c.add(8, 11)).toBe(2);
    expect(c.add(7, 11 + BADGE.chain)).toBe(3);
    expect(c.add(9, 14.01 + BADGE.chain)).toBe(1);
    c.clear();
    expect(c.add(9, 14.02 + BADGE.chain)).toBe(1);
  });

  it('đặt ở giữa, 73% chiều cao; né cụm thông tin dưới và ô cảnh báo', () => {
    expect(placeBadge(1920, 1080, 200, 210, [])).toEqual({ x: 960, y: 1080 * 0.73 });
    const me = { left: 500, right: 780, top: 520, bottom: 566 }, up = placeBadge(1280, 720, 140, 150, [me]);
    expect(up.y + 75).toBeLessThan(me.top);
    const alert = { left: 520, right: 760, top: 446, bottom: 510 }, side = placeBadge(1280, 720, 140, 150, [], [alert]);
    expect(side.x - 70).toBeGreaterThan(alert.right);
    // Ô ở hai góc không ảnh hưởng
    expect(placeBadge(1280, 720, 140, 150, [{ left: 0, right: 200, top: 400, bottom: 700 }]).x).toBe(640);
  });
});
