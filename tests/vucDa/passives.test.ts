import { describe, expect, it, vi } from 'vitest';

vi.mock('../../src/ui/vucDaPassives.css', () => ({}));
import { GIFTS } from '../../src/game/vucDa/an';
import { VucDaMode } from '../../src/game/vucDa/mode';
import { passives, TRACKED } from '../../src/ui/vucDaPassives';
import { Bench } from './host';

/** Trận thật, một người giữ các ấn `took`. */
function hold(...took: string[]) {
  const h = new Bench('thuong', 4, { humans: 5, dt: 1 / 60 }), m = h.mode, c = h.chars[0]; m.jump(3); (m as unknown as { startWave(i: number): void }).startWave(0);
  const s = m.slot(c); s.took = took; s.guard = 1e9;
  return { h, m, c, s, see: () => passives(s, m.gifts, m.time), one: (id: string) => passives(s, m.gifts, m.time).find((p) => p.id === id) };
}

describe('Icon ấn tự chạy trên HUD (người dùng 2027-01-01)', () => {
  it('Bật Khóa: chưa nạp thì tối, nạp xong thì sáng đủ 4 giây, rồi đếm giây hồi, hồi xong lại tối', () => {
    const q = hold('hot_swap'), w = q.c.weapon, p = GIFTS.hot_swap.p; q.h.run(0.1); expect(q.one('hot_swap')!.mode).toBe('idle');
    w.mag = 2; q.c.startReload(q.h.time); q.h.run(8, () => q.one('hot_swap')!.mode !== 'idle');
    expect(q.one('hot_swap')!.mode).toBe('on'); expect(q.one('hot_swap')!.k).toBeGreaterThan(0.95);
    q.h.run(p.duration + 0.05); const cool = q.one('hot_swap')!; expect(cool.mode).toBe('cool'); expect(cool.left).toBeGreaterThan(p.cd - p.duration - 0.3); expect(cool.k).toBeCloseTo(cool.left / p.cd, 5);
    q.h.run(p.cd - p.duration + 0.1); expect(q.one('hot_swap')!.mode).toBe('idle');
  });
  it('Tản Đạn Thiết Phiến: nạp đầy thì báo đã lên nòng', () => {
    const q = hold('iron_fan'); q.c.weapon.mag = 2; q.c.startReload(q.h.time); expect(q.one('iron_fan')!.mode).toBe('idle'); q.h.run(8, () => q.one('iron_fan')!.mode !== 'idle'); expect(q.one('iron_fan')!.mode).toBe('armed');
  });
  it('ấn bấm phím, ấn cộng chỉ số và ấn chạy theo từng phát súng không hiện', () => {
    const q = hold('bull_horn', 'drum', 'echo_shot', 'line_bore', 'light_moon'); for (const id of q.s.took) if (id !== 'drum') Object.assign(q.m.gifts.of(q.s, id), { cd: q.m.time + 0.4, until: q.m.time + 0.4 });
    expect(q.see().map((p) => p.id)).toEqual([]);
  });
  it('mọi ấn tự chạy có giây hồi từ 3 giây hoặc có lúc hiệu lực đều có icon', () => {
    const need = Object.values(GIFTS).filter((g) => !g.manual && g.set !== 'forge' && ((g.p.cd ?? 0) >= 3 || g.p.duration)).map((g) => g.id); expect(need.length).toBeGreaterThan(12); for (const id of need) expect(TRACKED.has(id), id).toBe(true);
    for (const id of TRACKED) expect(GIFTS[id]?.manual, id).toBe(false);
  });
  it('máy khách thấy y như máy chủ', () => {
    const q = hold('hot_swap', 'boar_arm', 'sun_crest', 'snake_shed', 'iron_fan', 'tiger_fang'), t = q.m.time, set = (id: string, v: object) => Object.assign(q.m.gifts.of(q.s, id), v);
    set('hot_swap', { cd: t + 9, until: t + 3 }); set('boar_arm', { cd: t + 12 }); set('sun_crest', { until: t + 6 }); set('snake_shed', { cd: t + 20, until: t + 2 }); set('iron_fan', { n: 1 });
    const guest = new VucDaMode(q.h, 'de', 42, true); guest.applyNet(JSON.parse(JSON.stringify(q.m.net())));
    const near = (l: ReturnType<typeof passives>) => l.map((p) => [p.id, p.mode, p.k.toFixed(1), p.left.toFixed(1)]);
    expect(near(passives(guest.slot(q.c), guest.gifts, guest.time))).toEqual(near(q.see())); expect(q.see().map((p) => p.mode)).toEqual(['on', 'cool', 'on', 'on', 'armed', 'idle']);
  });
  it('Giáp Nanh Đen: lá chắn bị phá hết thì icon chuyển ngay sang đếm giây hồi', () => {
    const q = hold('boar_arm'); q.m.gifts.hurt(q.c, q.s, 40); expect(q.one('boar_arm')!.mode).toBe('on');
    q.m.gifts.absorb(q.c, q.s, 200); expect(q.one('boar_arm')!.mode).toBe('cool');
  });
});
