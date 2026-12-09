import { describe, expect, it } from 'vitest';
import { BOMB_SPAWN, bombSpawnPoint } from '../src/game/items';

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
