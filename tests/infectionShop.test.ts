import { describe, expect, it } from 'vitest';
import { INFECTION, pickGrenade } from '../src/game/infection/config';
import { DEATHMATCH } from '../src/game/match';
import { TDM } from '../src/game/teamDeathmatch';
import { WEAPONS } from '../src/game/weapons';
import { SHOP_ITEMS } from '../src/ui/infectionHud';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { existsSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync: (p: string) => boolean };

describe('Đại Dịch: cửa hàng và giọng đếm lùi', () => {
  it('có 7 nhóm, đủ mọi súng và lựu đạn, mỗi món đúng một chỗ và bấm số tới được', () => {
    const all = Object.values(WEAPONS).filter((d) => d.slot === 'primary' || d.slot === 'secondary' || (d.kind === 'grenade' && d.id !== 'luuMoi')).map((d) => d.id);
    expect(SHOP_ITEMS).toHaveLength(7);
    expect(SHOP_ITEMS.flat().sort()).toEqual(all.sort());
    expect(Math.max(...SHOP_ITEMS.map((l) => l.length))).toBeLessThanOrEqual(10);
  });
  it('không chọn thì mang 4 quả lựu mặc định, không có lựu mồi', () => {
    expect([...INFECTION.defaultGrenades].sort()).toEqual(['luuChay', 'luuChop', 'luuKhoi', 'luuNo']);
    expect(INFECTION.grenadeSlots).toBe(4);
    expect(SHOP_ITEMS.flat()).not.toContain('luuMoi');
  });
  it('mỗi loại lựu tối đa 2 quả, cả người tối đa 4: bấm thêm, đủ 2 thì bấm nữa để bỏ', () => {
    const full = [...INFECTION.defaultGrenades], two = pickGrenade(full, 'luuNo');
    expect(two.filter((x) => x === 'luuNo')).toHaveLength(2);
    expect(two).toHaveLength(4);
    expect(pickGrenade(two, 'luuNo')).not.toContain('luuNo');
    expect(pickGrenade(pickGrenade([], 'luuChay'), 'luuChay')).toEqual(['luuChay', 'luuChay']);
    expect(pickGrenade(['luuNo', 'luuNo', 'luuChop', 'luuChop'], 'luuKhoi')).toEqual(['luuNo', 'luuChop', 'luuChop', 'luuKhoi']);
    expect(full).toEqual(INFECTION.defaultGrenades);
  });
  it('có đủ file giọng đọc cho từng giây đếm lùi của mọi chế độ giải trí', () => {
    for (let n = 1; n <= Math.max(INFECTION.prepSeconds, DEATHMATCH.countdown, TDM.countdownSeconds); n++) expect(existsSync(`public/assets/audio/announcer_v2/num_${n}.wav`), `num_${n}`).toBe(true);
    expect(existsSync('public/assets/audio/announcer_v2/go.wav')).toBe(true);
  });
});
