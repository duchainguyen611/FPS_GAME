import { describe, expect, it } from 'vitest';
import { BOSS_RULES as BR } from '../../src/game/vucDa/config';
import { mainOf, MOVES } from '../../src/game/vucDa/moves';
import { inside } from '../../src/game/vucDa/strikes';
import type { BossKind } from '../../src/game/vucDa/zodiac';
import { bench } from './drive';

/** Người dùng 2026-12-30: "boss có biết đuổi người và dùng skill vào người không". */
// Tê tê đánh hai làn hai bên người: đứng giữa là chỗ né, nên chỉ đòi vùng đánh ôm sát người (2,4 m)
const BITE: [BossKind, 'D' | 'E'][] = [['suu', 'D'], ['tuat', 'D'], ['dan', 'E'], ['thiet_giac', 'D']];
/** Boss đứng chỗ gốc, sắp ra đòn áp sát `a`; cả đội đứng yên ở những chỗ `at` (mét so với boss, về phía giữa sân). */
function hunt(kind: BossKind, a: 'D' | 'E', at: [number, number][]) {
  const b = bench('thuong', 7), m = b.mode; m.jump(1, kind, 'boss'); const boss = m.boss!; boss.skipIntro(); b.run(0.1);
  const mid = m.midYard(), l = Math.hypot(mid.x - boss.x, mid.z - boss.z), f = { x: (mid.x - boss.x) / l, z: (mid.z - boss.z) / l }, o = { x: boss.x, z: boss.z };
  const spots = b.chars.map((_, i) => { const [ahead, side] = at[Math.min(i, at.length - 1)]; return { x: o.x + f.x * ahead - f.z * side, z: o.z + f.z * ahead + f.x * side }; });
  const pin = (i: number, p: { x: number; z: number }) => { const c = b.chars[i]; c.pos.set(p.x, m.floorAt(p.x, p.z), p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); m.slot(c).guard = 0; c.health = 100; };
  const hold = () => { b.chars.forEach((_, i) => pin(i, spots[i])); boss.hp = boss.max; };
  hold(); boss['next'] = a; boss['begin'](); boss.target = b.chars[0].id; return { b, m, boss, hold, spots, pin };
}

describe('Vượt ải: boss đuổi người', () => {
  it.each(BITE)('%s: chiêu %s chạy tới tận nơi rồi mới đánh, vùng đánh nằm đúng phía người', (kind, a) => {
    const { b, m, boss, hold } = hunt(kind, a, [[15, 0]]), reach = MOVES[kind][a].reach!; expect(a).not.toBe(mainOf(0));
    let hit = false, near = Infinity; const c = b.chars[0];
    for (const end = m.time + 14; m.time < end;) { hold(); b.step(); if (boss.state === 'warn' && near === Infinity) near = Math.hypot(boss.x - c.pos.x, boss.z - c.pos.z); if (boss.state === 'recover') break; hit ||= m.strikes.some((s) => s.owner === -1 && b.chars.some((q) => inside(s.shape, q.pos.x, q.pos.z, q.pos.y, 2.4))); }
    expect(near).toBeLessThan(reach + 2.6); expect(hit).toBe(true);
  });
  it('đuổi càng lâu chạy càng nhanh, nhưng không quá mức trần', () => {
    const { b, m, boss, hold, spots } = hunt('suu', 'D', [[34, 0]]), v: number[] = [];
    for (const end = m.time + 4; m.time < end && boss.state === 'track';) { hold(); const w = { x: boss.x, z: boss.z }; b.step(); v.push(Math.hypot(boss.x - w.x, boss.z - w.z) / b.dt); }
    expect(spots.length).toBe(5); expect(Math.max(...v)).toBeLessThan(BR.walk * BR.chase.top + 0.3); expect(Math.max(...v)).toBeGreaterThan(BR.walk * 1.5); expect(v[8]).toBeLessThan(BR.walk * 1.35);
  });
  it('người bị nhắm ở quá xa thì quay sang người gần hơn hẳn, và không tính người chạy thoát là đã tới lượt', () => {
    const { b, m, boss, hold } = hunt('suu', 'D', [[34, 0], [14, 9], [14, 10], [14, 11], [14, 12]]);
    for (const end = m.time + BR.chase.swap + 0.3; m.time < end;) { hold(); b.step(); }
    expect(boss.target).not.toBe(b.chars[0].id); expect(boss['aimed'][b.chars[0].id]).toBeLessThan(0); expect(boss['aimed'][boss.target]).toBeGreaterThan(0);
  });
  it('đuổi mãi không kịp thì ném quặng đúng chỗ người đứng, không vung vào chỗ trống', () => {
    const { b, m, boss, hold, spots } = hunt('suu', 'D', [[30, 0]]), home = { x: boss.x, z: boss.z };
    for (const end = m.time + 9; m.time < end && boss.state === 'track';) { boss.x = home.x; boss.z = home.z; hold(); b.step(); }   // ghìm boss lại: người luôn ngoài tầm
    expect(boss.state).toBe('warn'); expect(boss.action).toBe('Y');
    const s = m.strikes.find((q) => q.owner === -1)!; expect(inside(s.shape, spots[0].x, spots[0].z, m.floorAt(spots[0].x, spots[0].z), 0)).toBe(true);
  });
});
