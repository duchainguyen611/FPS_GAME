import { describe, expect, it } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import { InfectionBots } from '../src/game/infection/bots';
import { HOPS, scanHops } from '../src/game/infection/hops';
import type { InfectionMode } from '../src/game/infection/mode';
import { blockedAt } from '../src/world/collision';
import { AREAS, HUMAN_SPAWNS, mustCrawl, PERCHES, ZOMBIE_SPAWNS, type At, type Climb } from '../src/world/coLang/layout';
import { prepareMap } from '../src/world/mapAuto';

// Bot Đại Dịch đi và nhảy tới mọi chỗ trên Di Tích Cổ, bằng đúng mã lái của bot và vật lý của Character.
const { map, nav } = prepareMap('co_lang');
const dt = 1 / 60, SPEEDS = [0.8, 1, 1.3];   // súng nặng, thường, Quái Trùm nổi giận
interface Pilot { mind(c: Character): { goal: At | null; climb: { perch: string; way: Climb } | null; roam: number }; follow(b: unknown, dt: number): { x: number; z: number; jump: boolean }; pathBudget: number; stats: { jumpFails: number } }
function go(from: At, goal: At, speed: number, climb?: { perch: string; way: Climb }) {
  const g = { time: 0, nav, boxes: map.boxes, chars: [] }, bots = new InfectionBots({ g, role: () => 'human', slot: () => ({}) } as unknown as InfectionMode) as unknown as Pilot;
  const c = Object.assign(new Character('', 'blue', false, 1), { slots: { knife: newWeapon('dao') }, current: 'knife', speedMul: speed, alive: true });
  c.pos.set(from.x, from.y + 0.02, from.z);
  const b = bots.mind(c);
  Object.assign(b, { goal, roam: 1, climb: climb ?? null });
  while (g.time < 45) {
    g.time += dt; bots.pathBudget = 5; b.goal ??= goal;
    const s = bots.follow(b, dt);
    c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, s.x);
    c.move(s.x, s.z, s.jump, dt, map.boxes);
    if (Math.abs(c.pos.y - goal.y) < 0.6 && Math.hypot(c.pos.x - goal.x, c.pos.z - goal.z) < 0.6) return { ok: true, falls: bots.stats.jumpFails };
  }
  return { ok: false, falls: bots.stats.jumpFails };
}

describe('Đại Dịch: bot nhảy và đi mọi chỗ', () => {
  it('nóc nhảy dò sẵn khớp với map (sai thì chạy npm run gen:hops)', () => {
    expect(JSON.stringify(HOPS)).toBe(JSON.stringify(scanHops(nav, map.boxes)));
  }, 30000);
  it('lọt vào khe giữa các bục ở góc đông đài tế lễ: tự lách ra được', () => {
    const bad: string[] = [];
    for (const v of SPEEDS) for (const [x, z] of [[23.6, -5], [22.8, -5], [23.7, -5], [22.8, -3.6]]) for (const [gx, gz] of [[27, 13], [37.5, 19.4], [32, 13], [-8, 3]]) if (!go({ x, y: 0, z }, { x: gx, y: 0, z: gz }, v).ok) bad.push(`${x},${z} → ${gx},${gz} ×${v}`);
    expect(bad).toEqual([]);
  }, 30000);
  it('mọi lối lên bệ cao: từ mọi hướng, ba mức tốc độ, không hụt lần nào', () => {
    const bad: string[] = [];
    for (const v of SPEEDS) for (const p of PERCHES) for (const way of p.climbs) for (let s = 0; s < 12; s++) {
      const r = 1 + (s % 4), from = { x: way.from.x + Math.sin(s * 0.7) * r, y: way.from.y, z: way.from.z + Math.cos(s * 0.7) * r };
      if (Math.abs(from.x) > 39.5 || Math.abs(from.z) > 32.5 || !nav.isFree(from.x, from.z, from.y) || blockedAt(map.boxes, from.x, from.y + 0.02, from.z, 0.42, 1.8)) continue;
      const q = go(from, { x: p.posts[0][0], y: p.y, z: p.posts[0][1] }, v, { perch: p.id, way });
      if (!q.ok || q.falls) bad.push(`${p.id} ${from.x.toFixed(1)},${from.z.toFixed(1)} ×${v} hụt ${q.falls}`);
    }
    expect(bad).toEqual([]);
  }, 30000);
  it('từ mọi khu và chỗ hồi sinh tới mọi chỗ giữ, thoát, tiếp tế: ≥ 99,5% tới nơi, không nhảy hụt', () => {
    const goals = AREAS.flatMap((a) => [...a.posts, ...a.escape, ...a.supply]), starts = [...AREAS.map((a) => a.posts[0]), ...ZOMBIE_SPAWNS, HUMAN_SPAWNS[4]];
    let n = 0, miss = 0, falls = 0;
    for (const [i, a] of starts.entries()) for (const [j, q] of goals.entries()) if ((i + j) % 2 === 0) { const r = go(a, q, SPEEDS[(i + j / 2) % 3 | 0]); n++; miss += r.ok ? 0 : 1; falls += r.falls; }
    expect(n).toBeGreaterThan(2000);
    expect(falls).toBe(0);
    expect(miss / n).toBeLessThan(0.005);
  }, 60000);
  it('nóc vật nấp, tường thấp, bồn cây người nhảy lên được: bot lên được ≥ 99% và xuống được hết', () => {
    const hops = HOPS, stuck: string[] = [];
    let n = 0, miss = 0;
    expect(hops.length).toBeGreaterThan(60);
    for (const h of hops) for (const [k, [x, z]] of h.posts.entries()) {
      if (k % 2) continue;
      n++;
      if (!go(ZOMBIE_SPAWNS[(k * 5 + n) % ZOMBIE_SPAWNS.length], { x, y: h.y, z }, SPEEDS[n % 3]).ok) miss++;
      if (!go({ x, y: h.y, z }, HUMAN_SPAWNS[4], 1).ok) stuck.push(`${h.id} ${x},${h.y},${z}`);
    }
    expect(stuck).toEqual([]);
    expect(miss / n).toBeLessThan(0.01);
  }, 60000);
  it('nóc tường bao bị chặn: không ai đứng được trên đó (chạy nhảy thử ở coLangRim.test.ts)', () => {
    for (const x of [-7.4, -5, 12, -20]) expect(blockedAt(map.boxes, x, 5.02, 33.5, 0.35, 1.8), `x ${x}`).toBe(true);
  });
});
