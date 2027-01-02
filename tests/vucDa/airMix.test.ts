import { describe, expect, it } from 'vitest';
import { CLOUDS } from '../../src/game/graphics';
import { kheVongAir } from '../../src/world/kheVong/air';
import { airAt, AirMix, mixHex, PASS, walkedPast } from '../../src/world/kheVong/airMix';
import { crosses, jointShift, LINK, room, ROUTE, toWorld } from '../../src/world/kheVong/layout';

const LEGS = ROUTE.slice(0, 11).map((from, i) => [from, ROUTE[i + 1]] as const);
/** Đi thẳng giữa lối từ 14 m trước cổng ra tới 20 m sau cửa vào; qua hầm nối thì được chuyển hầm ở giữa như trong trận. */
function path(from: number, to: number, gap = 0.05) {
  const cross = crosses(from, 'exit'), a = room(from), b = room(to), way = LINK.len, out: { d: number; x: number; z: number }[] = [];
  for (let d = -14; d <= way + 20; d += gap) {
    const p = cross && d > LINK.len / 2 ? toWorld(to, b.width / 2, d - way) : d < way ? toWorld(from, a.width / 2, a.depth + d) : toWorld(to, b.width / 2, d - way);
    out.push({ d, x: p.x, z: p.z });
  }
  return out;
}
/** Chênh lớn nhất trên một kênh màu. */
const gap = (a: number, b: number) => Math.max(...[16, 8, 0].map((s) => Math.abs(((a >> s) & 255) - ((b >> s) & 255))));

describe('Vượt ải · thời tiết đổi dần khi qua cổng', () => {
  it.each(LEGS)('sân %i → %i: số mét đi được liền mạch cả lối, kể cả lúc chuyển hầm', (from, to) => {
    const P = path(from, to); for (const p of P) expect(walkedPast(from, to, p.x, p.z)).toBeCloseTo(p.d, 5);
    if (crosses(from, 'exit')) { const s = jointShift(from, to), r = room(from), a = toWorld(from, r.width / 2 + 1, r.depth + 7); expect(airAt(from, to, a.x + s.x, a.z + s.z)).toBeCloseTo(airAt(from, to, a.x, a.z), 6); }
  });
  it.each(LEGS)('sân %i → %i: hai đầu đúng số gốc, chỉ tăng dần, mỗi khung đổi rất ít', (from, to) => {
    const K = path(from, to).map((p) => airAt(from, to, p.x, p.z)); expect(K[0]).toBe(0); expect(K.at(-1)).toBe(1);
    for (let i = 1; i < K.length; i++) { expect(K[i]).toBeGreaterThanOrEqual(K[i - 1]); expect(K[i] - K[i - 1]).toBeLessThan(0.003); }   // 5 cm mỗi bước
  });
  it('chạy qua cổng ở 60 khung/giây: màu mỗi khung lệch không quá 2/255, cuối cùng đúng bằng trời của sân mới', () => {
    for (const [from, to] of LEGS) {
      const m = new AirMix(); let t = 0; m.settle(from); m.step(from, null, 0, 0, t); m.paint(from); let was = { ...m.mood };
      const go = (stage: number, march: { from: number; to: number } | null, x: number, z: number) => {
        t += 1 / 60; m.step(stage, march, x, z, t); m.paint(stage); const n = m.mood;
        for (const c of ['sun', 'sky', 'fog', 'top', 'mid', 'low', 'cloud'] as const) expect(gap(was[c], n[c]), `${from}→${to} ${c}`).toBeLessThanOrEqual(2);
        expect(Math.abs(n.visibility - was.visibility)).toBeLessThan(2); expect(Math.abs(n.sunK - was.sunK)).toBeLessThan(0.03); was = { ...n };
      };
      const P = path(from, to, 6 / 60), stop = P.findIndex((p) => p.d > 11);   // người chạy 6 m/s; vào sân 1 m là hết chặng
      P.slice(0, stop).forEach((p) => go(p.d > 5 ? to : from, { from, to }, p.x, p.z));
      expect(m.k).toBeGreaterThan(0.3); expect(m.k).toBeLessThan(1);
      for (let i = 0; i < PASS.settle * 60 + 5; i++) go(to, null, P[stop].x, P[stop].z);
      expect(m.k).toBe(1); expect(m.mixing).toBe(false); expect(m.mood).toMatchObject(Object.fromEntries((['sun', 'sunK', 'sky', 'ground', 'skyK', 'env', 'fog', 'visibility', 'top', 'mid', 'low', 'glow', 'cloud'] as const).map((k) => [k, kheVongAir(to).mood[k]])));
      expect(m.fill).toMatchObject(kheVongAir(to).fill); expect(m.cloudK).toBe(0); expect(m.clouds).toEqual(kheVongAir(to).mood.clouds ?? CLOUDS);
    }
  });
  it('người còn ở sau thì trời chưa đổi, dù cả trận đã tính là sang sân mới', () => {
    const m = new AirMix(), a = toWorld(1, 24, 10); m.settle(1); for (let i = 1; i < 600; i++) m.step(i > 60 ? 2 : 1, { from: 1, to: 2 }, a.x, a.z, i / 60);
    m.settle(2); m.paint(2); expect(m.k).toBe(0); expect(m.mood.fog).toBe(kheVongAir(1).mood.fog); expect(m.grain).toEqual({ stage: 1, fade: 1 }); expect(m.near(1) && m.near(2)).toBe(true);
  });
  it('sang sân không qua đi bộ thì đặt thẳng; đổi người đang xem thì trời vẫn trôi dần', () => {
    const m = new AirMix(); m.settle(1); m.step(9, null, 0, 0, 1); m.paint(9); expect(m.k).toBe(1); expect(m.mood.fog).toBe(kheVongAir(9).mood.fog); expect(m.moonK).toBe(1); expect(m.moon).toEqual(kheVongAir(9).mood.moon);
    const n = new AirMix(), far = toWorld(2, 29, 20); n.settle(1); n.step(1, { from: 1, to: 2 }, far.x, far.z, 1); let was = n.k; for (let i = 1; i < 200; i++) { n.step(2, { from: 1, to: 2 }, far.x, far.z, 1 + i / 60); expect(n.k - was).toBeLessThan(0.013); was = n.k; } expect(n.k).toBe(1);
  });
  it('thứ bay mờ hết ở giữa đường rồi mới thay', () => {
    const m = new AirMix(); m.from = 10; m.to = 11; m.k = 0.499; expect(m.grain.stage).toBe(10); expect(m.grain.fade).toBeLessThan(0.001); m.k = 0.5; expect(m.grain.stage).toBe(11); expect(m.grain.fade).toBe(0); m.k = 1; expect(m.grain).toEqual({ stage: 11, fade: 1 });
    expect(mixHex(0x102030, 0x506070, 0.5)).toBe(0x304050);
  });
});
