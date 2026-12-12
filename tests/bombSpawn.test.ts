import { describe, expect, it } from 'vitest';
import { BOMB_SPAWN, bombSpawnPoint, spawnYaw } from '../src/game/items';
import { prepareMap } from '../src/world/mapAuto';
import { MAPS, type MapId } from '../src/world/mapData';

// 5 chỗ xuất phát xếp hàng ngang ở z = 0..2; yaw 0 nhìn về phía −z
const SPAWNS = [{ x: -4, z: 0 }, { x: -2, z: 1 }, { x: 0, z: 2 }, { x: 2, z: 1 }, { x: 4, z: 0 }];
const open = () => true;

describe('bom đầu vòng nằm trước mặt đội Công', () => {
  it('trước người đứng đầu tiên BOMB_SPAWN.ahead mét theo hướng nhìn, ngang giữa đội', () => {
    const p = bombSpawnPoint(SPAWNS, 0, open);
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(Math.min(...SPAWNS.map((s) => s.z)) - BOMB_SPAWN.ahead);
    // Mọi người đều đứng sau quả bom (theo hướng nhìn −z)
    for (const s of SPAWNS) expect(s.z).toBeGreaterThan(p.z);
  });

  it('quay mặt hướng khác thì bom theo hướng đó', () => {
    const p = bombSpawnPoint(SPAWNS, Math.PI, open); // nhìn về +z
    for (const s of SPAWNS) expect(s.z).toBeLessThan(p.z);
  });

  it('chỗ trước mặt vướng vật thì lùi dần về phía đội', () => {
    const wallBefore = -1; // không đứng được ở z < −1
    const p = bombSpawnPoint(SPAWNS, 0, (_x, z) => z >= wallBefore);
    expect(p.z).toBeGreaterThanOrEqual(wallBefore);
    expect(p.z).toBeLessThan(0.8); // điểm giữa đội: z = 0,8
  });

  it('không chỗ nào đứng được thì về giữa đội', () => {
    const p = bombSpawnPoint(SPAWNS, 0, () => false);
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(0.8);
  });
});

describe('hướng nhìn đầu vòng (spawnYaw)', () => {
  const NORTH = [{ x: -2, z: -50 }, { x: 2, z: -50 }];
  const SOUTH = [{ x: -2, z: 50 }, { x: 4, z: 52 }];

  it('đội ở nam nhìn về bắc (yaw 0), đội ở bắc nhìn về nam (yaw π)', () => {
    expect(spawnYaw(SOUTH, NORTH)).toBe(0);
    expect(Math.abs(spawnYaw(NORTH, SOUTH))).toBeCloseTo(Math.PI);
  });

  it('đội đối diện lệch chéo thì làm tròn về hướng chính gần nhất', () => {
    expect(spawnYaw([{ x: 0, z: 0 }], [{ x: -60, z: -10 }])).toBeCloseTo(Math.PI / 2); // nhìn về −x
  });

  it.each(MAPS.map((m) => m.id))('bản đồ %s: hai đội mở mắt ra là nhìn về phía nhau', (id: MapId) => {
    const { map } = prepareMap(id);
    for (const [own, foe] of [[map.spawns.attack, map.spawns.defend], [map.spawns.defend, map.spawns.attack]]) {
      const yaw = spawnYaw(own, foe);
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
      const mid = (s: { x: number; z: number }[]) => [s.reduce((a, q) => a + q.x, 0) / s.length, s.reduce((a, q) => a + q.z, 0) / s.length];
      const [ax, az] = mid(own), [bx, bz] = mid(foe);
      expect((bx - ax) * fx + (bz - az) * fz).toBeGreaterThan(0);
    }
  }, 60000);
});
