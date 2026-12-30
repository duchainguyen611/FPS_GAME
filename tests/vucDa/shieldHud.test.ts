import { describe, expect, it } from 'vitest';
import { VucDaMode } from '../../src/game/vucDa/mode';
import { arena, idle } from './drive';

/** Số lá chắn hiện trên màn hình (Relics.shieldOf). */
describe('số lá chắn đang có', () => {
  it('không có thì là 0; nhiều lá chắn thì cộng lại; hết giờ lá nào bớt lá đó', () => {
    const { b, m, s } = arena();
    expect(m.gifts.shieldOf(s)).toBe(0);
    m.gifts.shield(s, 'boar_arm', 40, 1); m.gifts.shield(s, 'pearl_shield', 25, 5);
    expect(m.gifts.shieldOf(s)).toBe(65);
    idle(b, 1.2); expect(m.gifts.shieldOf(s)).toBe(25);
    idle(b, 5); expect(m.gifts.shieldOf(s)).toBe(0);
  });
  it('ăn đòn thì số giảm đúng phần đã đỡ, máu còn nguyên tới khi lá chắn cạn', () => {
    const { m, me, s, bite } = arena();
    m.gifts.shield(s, 'boar_arm', 500, 60);
    const lost = bite(me, 20), left = m.gifts.shieldOf(s);
    expect(lost).toBe(0); expect(left).toBeLessThan(500); expect(left).toBeGreaterThan(400);
  });
  it('máy khách thấy đúng số của chủ phòng', () => {
    const { b, m, me, s } = arena();
    m.gifts.shield(s, 'boar_arm', 37.4, 9);
    const c = new VucDaMode(b, 'thuong', 7); (c as { client: boolean }).client = true; c.applyNet(JSON.parse(JSON.stringify(m.net())));
    expect(c.gifts.shieldOf(c.slot(me))).toBeCloseTo(37.4, 1);
  });
});
