import { describe, expect, it } from 'vitest';
import { ALL_MAPS, bombsiteAt, isAnyMapId, isMapId, MAPS } from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';
import { blockedAt, lineOfSight, moveCharacter, supportBelow } from '../src/world/collision';
import { WEAPONS } from '../src/game/weapons';
import { HALLS, LANES, SP, WALL_T } from '../src/world/saPa/layout';

const { map, nav } = prepareMap('sa_pa');
const SIDES = ['attack', 'defend'] as const;
const RADIUS = 0.4, STAND = 1.8, EYE = 1.62;
const spawns = map.tdmSpawns!;
const at = (p: { x: number; z: number; y?: number }, h = 0) => ({ x: p.x, y: (p.y ?? 0) + h, z: p.z });
const centre = (s: typeof SIDES[number]) => ({ x: 0, z: spawns[s].reduce((a, p) => a + p.z, 0) / spawns[s].length });
/** Quãng đường đi bộ (m) từ `from` tới `to` theo lưới đi lại. */
const walk = (from: { x: number; z: number }, to: { x: number; z: number; y?: number }) => {
  const path = nav.findPath(from.x, from.z, to.x, to.z, 0, to.y ?? 0);
  if (!path?.length) return Infinity;
  let d = 0, a = from;
  for (const p of path) { d += Math.hypot(p.x - a.x, p.z - a.z); a = p; }
  return Math.hypot(a.x - to.x, a.z - to.z) < 1 ? d : Infinity;
};

describe('map Sa Pa', () => {
  it('nằm ngoài 4 map đặt bom, không có khu đặt bom', () => {
    expect(MAPS.map((m) => m.id)).toEqual(['hue', 'ha_noi', 'sai_gon', 'da_nang']);
    expect(ALL_MAPS.map((m) => m.id)).toContain('sa_pa');
    expect(isMapId('sa_pa')).toBe(false);
    expect(isAnyMapId('sa_pa')).toBe(true);
    expect(map.bombless).toBe(true);
    for (const k of map.sites) expect(bombsiteAt(map, map.siteCenters[k]!.x, map.siteCenters[k]!.z)).toBeNull();
  });

  it('mỗi phe 12–16 điểm hồi sinh, đứng được, không chồng nhau, quay mặt ra lối đi', () => {
    for (const s of SIDES) {
      expect(spawns[s].length).toBeGreaterThanOrEqual(12);
      expect(spawns[s].length).toBeLessThanOrEqual(16);
      spawns[s].forEach((p, i) => {
        expect(blockedAt(map.boxes, p.x, (p.y ?? 0) + 0.02, p.z, RADIUS, STAND), `${s} ${i}`).toBe(false);
        expect(supportBelow(map.boxes, p.x, 0.05, p.z, RADIUS, 0.2)).toBeCloseTo(0, 2);
        for (const q of spawns[s].slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(1.5);
        const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
        expect(lineOfSight(map.boxes, at(p, EYE), { x: p.x + f.x * 3, y: EYE, z: p.z + f.z * 3 }), `${s} ${i} nhìn vào tường`).toBe(true);
        expect(Math.sign(f.z)).toBe(-Math.sign(p.z));
      });
    }
  });

  it('không có đường ngắm nào giữa hai khu hồi sinh (cả sân, đứng hoặc nhảy)', () => {
    const yard = (r: { minX: number; maxX: number; minZ: number; maxZ: number }) => {
      const out = [];
      for (let x = r.minX + 0.5; x < r.maxX; x += 1.5) for (const z of [r.minZ + 0.5, (r.minZ + r.maxZ) / 2, r.maxZ - 0.5]) out.push({ x, z });
      return out;
    };
    const A = [...spawns.attack, ...yard(map.buyZones.attack)], D = [...spawns.defend, ...yard(map.buyZones.defend)];
    const seen: string[] = [];
    for (const a of A) for (const d of D) for (const h of [EYE, 2.7])
      if (lineOfSight(map.boxes, at(a, h), at(d, h))) seen.push(`${a.x},${a.z} → ${d.x},${d.z}`);
    expect(seen).toEqual([]);
  });

  it('mọi điểm hồi sinh đi bộ tới được mọi điểm tuần tra', () => {
    expect(map.patrol!.length).toBeGreaterThanOrEqual(20);
    for (const q of map.patrol!) {
      expect(blockedAt(map.boxes, q.x, 0.02, q.z, RADIUS, STAND), `tuần tra ${q.x},${q.z}`).toBe(false);
      const f = nav.distanceField(q.x, q.z, q.y ?? 0);
      for (const s of SIDES) for (const p of spawns[s]) expect(Number.isFinite(nav.distanceAt(f, p.x, p.z, 0)), `${p.x},${p.z} → ${q.x},${q.z}`).toBe(true);
    }
  });

  it('điểm tuần tra không nằm trong khu hồi sinh', () => {
    for (const q of map.patrol!) expect(Math.abs(q.z)).toBeLessThan(27);
  });

  it('chạy từ giữa khu hồi sinh tới giữa / A / B mất 5–9 giây, hai phe chênh không quá 0,5 giây', () => {
    const speed = WEAPONS.ak47.speed;
    for (const [name, to] of Object.entries(LANES)) {
      const t = SIDES.map((s) => walk(centre(s), to) / speed);
      console.log(`${name}: Tấn công ${t[0].toFixed(2)} s, Phòng thủ ${t[1].toFixed(2)} s`);
      for (const v of t) { expect(v, name).toBeGreaterThanOrEqual(5); expect(v, name).toBeLessThanOrEqual(9); }
      expect(Math.abs(t[0] - t[1]), name).toBeLessThanOrEqual(0.5);
    }
  });

  it('mỗi khu hồi sinh có ít nhất hai lối ra xa nhau: một địch không ngắm được cả hai lối', () => {
    for (const s of [1, -1]) {
      const exits = [-20.5, 0, 20.5].map((x) => ({ x, z: 24.5 * s }));
      for (const e of exits) expect(Number.isFinite(walk({ x: 0, z: 33 * s }, e))).toBe(true);
      // Chỗ đứng của địch ngoài khu hồi sinh: đếm số lối ra nhìn thấy
      for (let x = -31; x <= 31; x += 1) for (let z = -20; z <= 20; z += 1) {
        if (blockedAt(map.boxes, x, 0.02, z, RADIUS, STAND)) continue;
        const n = exits.filter((e) => lineOfSight(map.boxes, { x, y: EYE, z }, at(e, 1.2))).length;
        expect(n, `đứng ${x},${z}`).toBeLessThan(3);
      }
    }
  });

  it('không có điểm kẹt: mọi chỗ đứng được trên mặt đất đều nối với khu hồi sinh', () => {
    const f = nav.distanceField(0, 33, 0), stuck: string[] = [];
    for (let x = -SP.halfX + 0.5; x < SP.halfX; x += 0.5) for (let z = -SP.halfZ + 0.5; z < SP.halfZ; z += 0.5) {
      // Chỗ đủ rộng cho người đứng thoải mái (lưới đi lại nới 5 cm)
      if (blockedAt(map.boxes, x, 0.02, z, 0.6, STAND)) continue;
      if (!Number.isFinite(nav.distanceAt(f, x, z, 0))) stuck.push(`${x},${z}`);
    }
    expect(stuck).toEqual([]);
  });

  it('đi thật bằng vật lý của game từ mọi chỗ (cả sát vách) tới các điểm tuần tra không bị kẹt', () => {
    const speed = WEAPONS.ak47.speed, dt = 1 / 60, stuck: string[] = [];
    const from = [...SIDES.flatMap((s) => spawns[s]), ...map.patrol!];
    // Sát hai mặt mọi vách mỏng của hai nhà vào được
    for (const h of Object.values(HALLS)) for (const x of [h.x0 - 0.42, h.x0 + WALL_T + 0.42, h.x1 - WALL_T - 0.42, h.x1 + 0.42]) for (const z of [-4.9, -1.7, 1.7, 4.9])
      if (!blockedAt(map.boxes, x, 0.02, z, RADIUS, STAND)) from.push({ x, z, y: 0 } as (typeof from)[number]);
    for (const a of from) for (const b of map.patrol!) {
      if (a === b) continue;
      const path = nav.findPath(a.x, a.z, b.x, b.z, 0, 0) ?? [];
      const pos = at(a), vel = { x: 0, y: 0, z: 0 };
      let ground = true, i = 0, t = 0;
      while (i < path.length && t < 40) {
        const q = path[i], d = Math.hypot(q.x - pos.x, q.z - pos.z);
        if (d < 0.1) { i++; continue; }
        vel.x = ((q.x - pos.x) / d) * speed; vel.z = ((q.z - pos.z) / d) * speed; vel.y = ground ? 0 : vel.y - 20 * dt;
        ground = moveCharacter(map.boxes, pos, vel, dt, RADIUS, STAND, ground);
        t += dt;
      }
      if (!path.length || i < path.length) stuck.push(`${a.x},${a.z} → ${b.x},${b.z} kẹt ở ${pos.x.toFixed(1)},${pos.z.toFixed(1)}`);
    }
    expect(stuck).toEqual([]);
  });

  it('không vị trí nào nhìn được quá nửa số điểm tuần tra', () => {
    let best = 0, where = '';
    for (let x = -31; x <= 31; x += 1.5) for (let z = -26; z <= 26; z += 1.5) {
      if (blockedAt(map.boxes, x, 0.02, z, RADIUS, STAND)) continue;
      const n = map.patrol!.filter((p) => lineOfSight(map.boxes, { x, y: EYE, z }, at(p, 1.2))).length;
      if (n > best) { best = n; where = `${x},${z}`; }
    }
    console.log(`chỗ nhìn được nhiều nhất: ${where} thấy ${best}/${map.patrol!.length}`);
    expect(best).toBeLessThan(map.patrol!.length / 2);
  });
});
