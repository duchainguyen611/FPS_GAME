import { describe, expect, it } from 'vitest';
import { prepareMap } from '../src/world/mapAuto';
import { blockedAt } from '../src/world/collision';
import { AREAS, CL, HOP, HUMAN_SPAWNS, LEAP_LINKS, LEAP_ROUTES, SOLIDS, solidBoxes, SUPPLY_CLUSTERS, ZOMBIE_SPAWNS, type At } from '../src/world/coLang/layout';
import { Character, newWeapon } from '../src/game/character';
import { HOPS, landed, steerJump } from '../src/game/infection/hops';
import { InfectionBots } from '../src/game/infection/bots';
import { pickSupplyWave } from '../src/game/infection/rules';
import { AI, SUPPLY } from '../src/game/infection/config';

const { map, nav } = prepareMap('co_lang'), DT = 1 / 60, PADS = SOLIDS.filter((s) => s.shape === 'leap');
/** Tốc độ thử: súng nặng, thường, Quái Trùm nổi giận. */
const SPEEDS = AI.hop.speeds;
const body = (at: At, speed = 1) => {
  const c = Object.assign(new Character('', 'blue', false, 1), { slots: { knife: newWeapon('dao') }, current: 'knife', speedMul: speed, alive: true });
  c.pos.set(at.x, at.y + 0.01, at.z); c.onGround = true;
  return c;
};
/** Nhảy cả chuỗi mốc bằng vật lý thật; trả về mốc hụt, -1 là tới nơi. */
function run(nodes: readonly At[], speed: number): number {
  const c = body(nodes[0], speed);
  for (let i = 1; i < nodes.length; i++) {
    let ok = false;
    for (let t = 0; t < 2.6 && !ok; t += DT) { const s = steerJump(c, nodes[i], map.boxes); c.move(s.x, s.z, s.jump, DT, map.boxes); ok = landed(c, nodes[i]); }
    if (!ok) return i;
  }
  return -1;
}

describe('Di Tích Cổ: chín tuyến nhảy', () => {
  it('đủ 33 bục, chín tuyến, mỗi bậc không cao hơn tầm nhảy của game', () => {
    expect(PADS).toHaveLength(33);
    expect(LEAP_ROUTES.map((r) => r.id).join('')).toBe('WENBTSLHP');
    for (const r of LEAP_ROUTES) r.nodes.slice(1).forEach((n, i) => expect(Math.abs(n.y - r.nodes[i].y), `${r.id} chặng ${i + 1}`).toBeLessThanOrEqual(HOP + 1e-6));
  });
  it('mọi tuyến đi được cả hai chiều, chậm lẫn nhanh', () => {
    const bad: string[] = [];
    for (const r of LEAP_ROUTES) for (const [name, nodes] of [['xuôi', r.nodes], ['ngược', [...r.nodes].reverse()]] as const) for (const speed of SPEEDS) {
      const at = run(nodes, speed);
      if (at >= 0) bad.push(`${r.name} ${name} ×${speed}: hụt mốc ${at}`);
    }
    expect(bad).toEqual([]);
  });
  it('hộp chắn đúng bằng hình, không đè vật khác, không leo được ra ngoài map', () => {
    const other = SOLIDS.filter((s) => s.shape !== 'leap').flatMap(solidBoxes), bad: string[] = [];
    for (const p of PADS) {
      expect(solidBoxes(p)).toEqual([expect.objectContaining({ minX: p.x0, maxX: p.x1, minY: p.y0, maxY: p.y1, minZ: p.z0, maxZ: p.z1 })]);
      for (const o of [...other, ...PADS.filter((q) => q !== p).flatMap(solidBoxes)])
        if (o.maxX - p.x0 > 0.02 && p.x1 - o.minX > 0.02 && o.maxZ - p.z0 > 0.02 && p.z1 - o.minZ > 0.02 && o.maxY - p.y0 > 0.02 && p.y1 - o.minY > 0.02) bad.push(`${p.x0},${p.z0} đè ${o.minX},${o.minZ}`);
      // Cách tường bao đủ xa: đứng trên bục vẫn không với tới nóc tường
      expect(Math.min(CL.halfX - Math.max(Math.abs(p.x0), Math.abs(p.x1)), CL.halfZ - Math.max(Math.abs(p.z0), Math.abs(p.z1)))).toBeGreaterThan(3);
    }
    expect(bad).toEqual([]);
  });
  it('không chắn chỗ xuất phát, chỗ hồi sinh, chỗ thủ, chỗ thoát, hòm đạn', () => {
    const all = [...HUMAN_SPAWNS, ...ZOMBIE_SPAWNS, ...AREAS.flatMap((a) => [...a.posts, ...a.escape, ...a.supply]), ...SUPPLY_CLUSTERS];
    expect(all.filter((p) => blockedAt(map.boxes, p.x, p.y + 0.02, p.z, 0.4, 1.8))).toEqual([]);
  });
  it('bot biết đủ 33 bục và tự lên được từng bục, tự xuống được', () => {
    const spots = HOPS.filter((h) => h.leap), bad: string[] = [];
    expect(spots).toHaveLength(33);
    const go = (from: At, goal: At, speed: number) => {
      const g: any = { time: 0, nav, boxes: map.boxes, chars: [] }, bots: any = new InfectionBots({ g, role: () => 'human', slot: () => ({}) } as any), c = body(from, speed), b = bots.mind(c);
      Object.assign(b, { goal, roam: 1, climb: null });
      while (g.time < 45) {
        g.time += DT; bots.pathBudget = 5; b.goal ??= goal;
        const s = bots.follow(b, DT);
        c.move(s.x, s.z, s.jump, DT, map.boxes);
        if (Math.abs(c.pos.y - goal.y) < 0.6 && Math.hypot(c.pos.x - goal.x, c.pos.z - goal.z) < 0.6) return true;
      }
      return false;
    };
    spots.forEach((h, i) => {
      if (!go(ZOMBIE_SPAWNS[(i * 5) % ZOMBIE_SPAWNS.length], h.top, SPEEDS[i % 3])) bad.push(`lên ${h.id} ${h.top.x},${h.top.z}`);
      if (!go(h.top, HUMAN_SPAWNS[4], SPEEDS[(i + 1) % 3])) bad.push(`xuống ${h.id} ${h.top.x},${h.top.z}`);
    });
    expect(bad).toEqual([]);
  }, 60000);
  it('sáu tuyến từ mặt đất lên sàn trên là lối nhảy tắt của bot', () => {
    expect(LEAP_LINKS).toHaveLength(6);
    for (const l of LEAP_LINKS) { expect(l.from.y).toBe(0); expect(l.to.y).toBeGreaterThan(2.5); expect(nav.walkable(l.from.x, l.from.z, l.from.x, l.from.z, 0, 0)).toBe(true); }
  });
});

describe('Di Tích Cổ: hòm đạn', () => {
  it('đủ 18 điểm của bộ nâng cấp; mỗi đợt 10 hòm khác chỗ, không lặp lại đợt trước', () => {
    expect(SUPPLY_CLUSTERS).toHaveLength(43);
    expect(SUPPLY.perWave).toBe(10);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let prev = new Set<string>(), high = 0;
    for (let i = 0; i < 300; i++) {
      const w = pickSupplyWave(SUPPLY_CLUSTERS, SUPPLY.perCluster, SUPPLY.perWave, prev, rnd), k = w.map((p) => `${p.x},${p.y},${p.z}`);
      expect(new Set(k).size).toBe(10);
      expect(k.filter((x) => prev.has(x))).toEqual([]);
      high += w.filter((p) => p.y > 1).length;
      prev = new Set(k);
    }
    expect(high / 300).toBeLessThan(2.5);   // đa số vẫn ở sân thấp: phải rời chỗ thủ mới có đạn
  });
});
