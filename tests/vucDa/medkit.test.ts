import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/game/vucDa/config';
import { arena, bench } from './drive';

const T = RULES.medkit.time, HURT = 40;
/** Người chơi mất máu, đồng đội đầu tiên cũng mất máu và đứng ngay trước mặt. */
function hurtPair(took: string[] = []) {
  const a = arena(took), mate = a.mates[0];
  a.me.health = mate.health = HURT;
  mate.pos.set(a.me.pos.x, 0, a.me.pos.z - 1); mate.prevPos.copy(mate.pos);
  return { ...a, mate };
}
/** Bấm phím G thật qua phần điều khiển của luật. */
const pressG = (a: ReturnType<typeof arena>) => a.m.control(a.me, { isDown: () => false, wasPressed: (k: string) => k === 'KeyG', wasClicked: () => false, wasRightClicked: () => false, mouseLeft: false, mouseRight: false, locked: true } as Parameters<typeof a.m.control>[1], 1 / 30);

describe('Vượt ải: phím G tự băng bó', () => {
  it('chỉ hồi máu cho mình, đồng đội mất máu đứng ngay trước mặt không được hồi', () => {
    const a = hurtPair(), kits = a.s.kits;
    pressG(a);
    expect(a.s.heal).not.toBeNull(); expect(a.m.slot(a.mate).heal).toBeNull();
    expect(a.fx('bandage').map((e) => e.c)).toEqual([a.me.id]);
    a.play(T - 0.2); expect(a.me.health).toBe(HURT); expect(a.s.kits).toBe(kits);
    a.play(0.3);
    expect(a.me.health).toBeCloseTo(HURT + RULES.medkit.heal); expect(a.mate.health).toBe(HURT); expect(a.s.kits).toBe(kits - 1); expect(a.s.heal).toBeNull();
  });
  it('đủ máu, hết túi, hoặc đang băng dở thì không tốn thêm túi', () => {
    const a = arena(), kits = a.s.kits;
    a.me.health = a.m.hpMax(a.me); expect(a.m.startHeal(a.me)).toBe(false); a.play(T + 0.2); expect(a.s.kits).toBe(kits); expect(a.fx('bandage')).toHaveLength(0);
    a.me.health = HURT; expect(a.m.startHeal(a.me)).toBe(true); expect(a.m.startHeal(a.me)).toBe(false); a.play(T + 0.2); expect(a.s.kits).toBe(kits - 1);
    a.s.kits = 0; a.me.health = HURT; expect(a.m.startHeal(a.me)).toBe(false); expect(a.me.health).toBe(HURT);
  });
  it('đang băng thì không bắn, không đi, không thao tác được; băng xong thì bắn lại được ngay', () => {
    const a = hurtPair(); a.play(0.1);
    expect(a.m.canShoot(a.me)).toBe(true); const free = a.me.speedMul;
    a.m.startHeal(a.me); a.play(0.1);
    expect(a.m.canShoot(a.me)).toBe(false); expect(a.me.speedMul).toBeLessThan(free * 0.01); expect(a.press()).toBe(false);
    a.play(T); expect(a.m.canShoot(a.me)).toBe(true); expect(a.me.speedMul).toBeCloseTo(free);
  });
  it('gục giữa chừng: không mất túi, không hồi máu, hết động tác', () => {
    const a = hurtPair(), kits = a.s.kits;
    a.m.startHeal(a.me); a.play(T / 2); a.open(a.me); a.m.hurt(a.me, 9999, 'fall', a.me.pos);
    expect(a.s.state).not.toBe('up'); expect(a.s.heal).toBeNull(); expect(a.s.kits).toBe(kits);
    a.play(T); expect(a.s.kits).toBe(kits); expect(a.fx('heal').filter((e) => e.c === a.me.id)).toHaveLength(0);
  });
  it('ấn Thuốc Nam tự dùng túi thì không có động tác băng bó', () => {
    const a = arena(['herb']); a.me.health = 5; a.play(0.3);
    expect(a.me.health).toBeGreaterThan(5); expect(a.s.heal).toBeNull(); expect(a.fx('bandage')).toHaveLength(0); expect(a.m.canShoot(a.me)).toBe(true);
  });
  it('máy khách nhận đúng ai đang băng và còn bao lâu', () => {
    const a = hurtPair(); a.m.startHeal(a.me); a.play(0.5);
    const n = JSON.parse(JSON.stringify(a.m.net())), g = bench('thuong', 9).mode;
    n.u.forEach((row: number[], i: number) => { row[0] = g.host.chars[i].id; });
    g.applyNet(n);
    const mine = g.slot(g.host.chars[a.b.chars.indexOf(a.me)]), left = a.s.heal!.until - a.m.time;
    expect(mine.heal!.until - g.time).toBeCloseTo(left, 1);
    expect(g.host.chars.filter((c) => g.slot(c).heal)).toHaveLength(1);
  });
});
