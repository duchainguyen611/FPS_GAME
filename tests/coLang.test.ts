import { describe, expect, it } from 'vitest';
import { ALL_MAPS, isAnyMapId, isMapId } from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';
import { blockedAt, floorAt, lineOfSight, moveCharacter, supportBelow } from '../src/world/collision';
import { AREAS, CAGE, CL, GRILLES, HUMAN_SPAWNS, JUMP_LINKS, landing, mustCrawl, PERCHES, SUPPLY_CLUSTERS, SUPPLY_POINTS, ZOMBIE_SPAWNS, type At } from '../src/world/coLang/layout';
import { CROUCH_H, STAND_H } from '../src/game/character';
import { ZOMBIES } from '../src/game/infection/config';

const { map, nav } = prepareMap('co_lang');
const R = 0.4, H = 1.8, SPEED = 5.6, dt = 1 / 60;
/** Người thật (vật lý của game) chạy theo đường của lưới; trả về giây, hoặc null nếu kẹt. */
function walk(a: At, b: At): number | null {
  const path = nav.findPath(a.x, a.z, b.x, b.z, a.y, b.y);
  if (!path?.length) return null;
  const pos = { ...a, y: a.y + 0.02 }, vel = { x: 0, y: 0, z: 0 };
  let ground = true, i = 0, t = 0;
  while (i < path.length && t < 60) {
    const q = path[i], d = Math.hypot(q.x - pos.x, q.z - pos.z);
    if (d < 0.12) { i++; continue; }
    const dx = (q.x - pos.x) / d, low = mustCrawl(pos.x, pos.y, pos.z, dx), v = low ? SPEED * 0.34 : SPEED;
    vel.x = dx * v; vel.z = ((q.z - pos.z) / d) * v; vel.y = ground ? 0 : vel.y - 20 * dt;
    ground = moveCharacter(map.boxes, pos, vel, dt, R, low ? CROUCH_H : H, ground);
    t += dt;
  }
  for (let k = 0; k < 60 && !ground; k++) { vel.x = vel.z = 0; vel.y -= 20 * dt; ground = moveCharacter(map.boxes, pos, vel, dt, R, H, ground); }   // vừa nhảy xuống: chờ chạm đất
  return i < path.length || Math.abs(pos.y - b.y) > 0.6 ? null : t;
}
const POSTS = AREAS.flatMap((a) => a.posts.map((p, i) => ({ ...p, name: `${a.id}#${i}` })));

describe('map Di Tích Cổ', () => {
  it('là bản đồ riêng của Đại Dịch, không vào danh sách đặt bom', () => {
    expect(ALL_MAPS.map((m) => m.id)).toContain('co_lang');
    expect([isMapId('co_lang'), isAnyMapId('co_lang')]).toEqual([false, true]);
  });
  it('đủ 16 chỗ người, ≥ 12 chỗ zombie, ≥ 12 điểm tiếp tế; mọi điểm đứng được, đúng mặt sàn', () => {
    expect(HUMAN_SPAWNS).toHaveLength(16);
    expect(ZOMBIE_SPAWNS.length).toBeGreaterThanOrEqual(12);
    expect(SUPPLY_POINTS.length).toBeGreaterThanOrEqual(12);
    const all = [...HUMAN_SPAWNS.map((p) => ({ ...p, name: 'người' })), ...ZOMBIE_SPAWNS.map((p) => ({ ...p, name: 'zombie' })), ...SUPPLY_POINTS.map((p) => ({ ...p, name: 'đạn' })), ...SUPPLY_CLUSTERS.map((p) => ({ ...p, name: `đạn ${p.cluster}` })), ...POSTS,
      ...AREAS.flatMap((a) => a.escape.map((p) => ({ ...p, name: `thoát ${a.id}` })))];
    const bad: string[] = [];
    for (const p of all) {
      const top = Math.max(supportBelow(map.boxes, p.x, p.y + 0.1, p.z, 0.1, 0.4), p.y < 0.2 ? floorAt(p.x, p.z) : -9);
      if (blockedAt(map.boxes, p.x, p.y + 0.02, p.z, R, H) || Math.abs(top - p.y) > 0.12) bad.push(`${p.name} ${p.x},${p.y},${p.z} mặt ${top.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
    HUMAN_SPAWNS.forEach((p, i) => { for (const q of HUMAN_SPAWNS.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(2); });
  });
  it('đi thật bằng vật lý của game: từ mọi chỗ xuất phát tới mọi chỗ giữ, thoát, tiếp tế đều tới', () => {
    const goals = [...POSTS.filter((p) => !AREAS.some((a) => a.perch && p.name.startsWith(a.id + '#'))), ...SUPPLY_POINTS.map((p) => ({ ...p, name: 'đạn' })), ...SUPPLY_CLUSTERS.map((p) => ({ ...p, name: `đạn ${p.cluster}` })), ...AREAS.flatMap((a) => a.escape.map((p) => ({ ...p, name: `thoát ${a.id}` })))], bad: string[] = [];
    for (const a of [HUMAN_SPAWNS[4], HUMAN_SPAWNS[11], ZOMBIE_SPAWNS[0], ZOMBIE_SPAWNS[8], ZOMBIE_SPAWNS[12], ZOMBIE_SPAWNS[18]]) for (const b of goals)
      if (walk(a, b) === null) bad.push(`${a.x},${a.z} → ${b.name} ${b.x},${b.y},${b.z}`);
    for (const b of goals) if (walk(b, HUMAN_SPAWNS[0]) === null) bad.push(`${b.name} ${b.x},${b.y},${b.z} → sân chầu`);
    expect(bad).toEqual([]);
  });
  it('hòm đạn V4.1.1: 5 cụm, mỗi cụm ≥ 4 điểm ở ≥ 2 lối, không trùng, không ở chỗ thủ hay chỗ zombie hồi sinh', () => {
    const names = [...new Set(SUPPLY_CLUSTERS.map((p) => p.cluster))];
    expect(names).toHaveLength(5);
    expect(SUPPLY_CLUSTERS.length).toBeGreaterThanOrEqual(20);
    expect(new Set(SUPPLY_CLUSTERS.map((p) => `${p.x},${p.z}`)).size).toBe(SUPPLY_CLUSTERS.length);
    for (const n of names) { const l = SUPPLY_CLUSTERS.filter((p) => p.cluster === n); expect(l.length).toBeGreaterThanOrEqual(4); expect(new Set(l.map((p) => p.lane)).size).toBeGreaterThanOrEqual(2); }
    const near = (p: { x: number; y: number; z: number }, list: At[], r: number) => list.some((q) => Math.abs(q.y - p.y) < 1 && Math.hypot(p.x - q.x, p.z - q.z) < r);
    expect(SUPPLY_CLUSTERS.filter((p) => near(p, ZOMBIE_SPAWNS, 3)).map((p) => `${p.x},${p.z}`)).toEqual([]);
    expect(SUPPLY_CLUSTERS.filter((p) => near(p, POSTS, 1.5)).map((p) => `${p.x},${p.z}`)).toEqual([]);
  });
  it('từ sân chầu ra khu xa: 8–15 giây', () => {
    const out: Record<string, number> = {};
    for (const id of ['rampart', 'belfry', 'tomb_top', 'crypt', 'altar', 'pond', 'south']) { const p = AREAS.find((a) => a.id === id)!.posts[0]; out[id] = Math.round(walk({ x: 0, y: 0, z: -9.6 }, p)! * 10) / 10; }
    console.log(out);
    expect(Math.max(...Object.values(out))).toBeLessThanOrEqual(15);
    expect(Object.values(out).filter((t) => t >= 8).length).toBeGreaterThanOrEqual(3);
  });
  it('mỗi chỗ giữ trên cao có ≥ 2 đường đi bộ độc lập', () => {
    // Chặn đường ngắn nhất ngay trước khi lên tới nơi: phải còn đường khác
    for (const id of ['rampart', 'gallery', 'belfry', 'altar', 'crypt', 'tomb_top']) {
      const a = AREAS.find((x) => x.id === id)!;
      const ends = new Set<string>();
      for (const b of a.posts) for (const s of ZOMBIE_SPAWNS) {
        const path = nav.findPath(s.x, s.z, b.x, b.z, s.y, b.y)!;
        // Cửa vào = nơi đường đi vượt qua mép khu
        const inside = (p: { x: number; z: number; y: number }) => p.x > a.x0 - 0.3 && p.x < a.x1 + 0.3 && p.z > a.z0 - 0.3 && p.z < a.z1 + 0.3 && (a.y < 1 || p.y > a.y - 1.4);
        const i = path.findIndex(inside);
        if (i >= 0) ends.add(`${Math.round(path[i].x / 5)},${Math.round(path[i].z / 5)}`);
      }
      expect(ends.size, `${id}: ${[...ends]}`).toBeGreaterThanOrEqual(2);
    }
  });
  it('lối nhảy lên tường thành: người nhảy thường tới được từng bục', () => {
    for (const l of [...JUMP_LINKS, ...PERCHES.flatMap((p) => p.climbs.map((c) => ({ ...c, to: landing(p, c.via.at(-1)!) })))]) {
      const pos = { ...l.from }, vel = { x: 0, y: 0, z: 0 };
      let ground = true;
      for (const q of [...l.via, l.to]) {
        for (let t = 0; t < 3; t += dt) {
          const d = Math.hypot(q.x - pos.x, q.z - pos.z);
          if (d < 0.25 && Math.abs(pos.y - q.y) < 0.05) break;
          vel.x = d > 0.05 ? ((q.x - pos.x) / d) * Math.min(4, d * 8) : 0; vel.z = d > 0.05 ? ((q.z - pos.z) / d) * Math.min(4, d * 8) : 0;
          vel.y = ground ? (q.y > pos.y + 0.3 ? 7 : 0) : vel.y - 20 * dt;
          ground = moveCharacter(map.boxes, pos, vel, dt, R, H, ground && vel.y <= 0);
        }
        expect(pos.y, `bục ${q.x},${q.y}`).toBeCloseTo(q.y, 1);
      }
    }
  });
  it('bệ cao: không đi bộ lên được, chân bậc tới được, nhảy xuống có chỗ đáp', () => {
    for (const p of PERCHES) {
      expect(nav.heightsAt(p.top.x, p.top.z).some((y) => Math.abs(y - p.y) < 0.3), p.id).toBe(false);
      expect(p.climbs.length, p.id).toBeGreaterThanOrEqual(2);
      for (const c of p.climbs) expect(walk(HUMAN_SPAWNS[4], c.from), `${p.id} chân bậc ${c.from.x},${c.from.z}`).not.toBeNull();
      expect(walk(p.exit, HUMAN_SPAWNS[0]), `${p.id} chỗ đáp`).not.toBeNull();
      expect(p.y - 0).toBeGreaterThan(2.4);
    }
  });
  it('cũi sắt: đạn và tầm nhìn lọt qua song, người không lọt', () => {
    const out = { x: 14.7, y: 1.4, z: 26 }, inn = { x: 14.7, y: 1.4, z: 21 };
    expect(lineOfSight(map.boxes, out, inn)).toBe(true);
    const pos = { x: 14.7, y: 0.02, z: 25 }, vel = { x: 0, y: 0, z: -SPEED };
    for (let t = 0; t < 1.5; t += dt) { moveCharacter(map.boxes, pos, vel, dt, R, H, true); vel.z = -SPEED; }
    expect(pos.z).toBeGreaterThan(Math.max(...GRILLES.map((g) => g.maxZ)));
  });
  it('cửa cũi sắt có thanh chắn: đứng thì vướng, nhảy cũng không vào, ngồi mới chui qua (cả vào lẫn ra)', () => {
    const go = (from: number, dir: 1 | -1, h: number, jump = false) => {
      const pos = { x: from, y: 0.02, z: 21.5 }, vel = { x: 0, y: 0, z: 0 };
      let ground = true;
      for (let t = 0; t < 2; t += dt) { vel.x = dir * 3; vel.y = ground && jump ? 6 : vel.y - 20 * dt; ground = moveCharacter(map.boxes, pos, vel, dt, R, h, ground); }
      return pos.x;
    };
    expect(CAGE.doorH).toBeGreaterThan(CROUCH_H);
    expect(CAGE.doorH).toBeLessThan(STAND_H);
    expect([go(10.6, 1, STAND_H), go(10.6, 1, STAND_H, true)].every((x) => x < CAGE.x0)).toBe(true);
    expect(go(10.6, 1, CROUCH_H)).toBeGreaterThan(CAGE.x0 + 1);
    expect(go(13.6, -1, STAND_H)).toBeGreaterThan(CAGE.x0);
    expect(go(13.6, -1, CROUCH_H)).toBeLessThan(CAGE.x0 - 1);
    // Cửa sau (V4.2 M14)
    expect([go(15.8, 1, STAND_H), go(15.8, 1, STAND_H, true)].every((x) => x < CAGE.x1)).toBe(true);
    expect(go(15.8, 1, CROUCH_H)).toBeGreaterThan(CAGE.x1);
    expect(go(18.4, -1, CROUCH_H)).toBeLessThan(CAGE.x1 - 1);
  });
  it('không có ngõ cụt: mọi chỗ đứng trên mặt đất đều nối với sân chầu', () => {
    const f = nav.distanceField(0, -9.6, 0), stuck: string[] = [];
    for (let x = -CL.halfX + 0.5; x < CL.halfX; x += 0.5) for (let z = -CL.halfZ + 0.5; z < CL.halfZ; z += 0.5) {
      const y = floorAt(x, z);
      if (blockedAt(map.boxes, x, y + 0.02, z, 0.65, H)) continue;
      if (!Number.isFinite(nav.distanceAt(f, x, z, y))) stuck.push(`${x},${z}`);
    }
    expect(stuck).toEqual([]);
  });
  it('mọi cửa đủ rộng cho Boss; zombie hồi sinh khuất tầm nhìn giữa sân chầu', () => {
    expect(ZOMBIES.boss.look.scale[0] * R * 2).toBeLessThan(2.4);
    expect(ZOMBIE_SPAWNS.filter((p) => lineOfSight(map.boxes, { x: 0, y: 1.6, z: -9.6 }, { x: p.x, y: 1.4, z: p.z })).length).toBeLessThan(4);
  });
});
