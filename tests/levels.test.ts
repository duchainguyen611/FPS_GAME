import { describe, expect, it } from 'vitest';
import { moveCharacter, raycastWorld, type AABB } from '../src/world/collision';
import { stairBoxes } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';
import { integrateGrenade } from '../src/game/grenadePhysics';

/**
 * Bản đồ thử: sàn tầng trên cao 3 m (x 10..20, z -5..5),
 * cầu thang 10 bậc lên từ phía −x (x 4..10), dốc 26° lên từ phía +z (z 5..11).
 */
const H = 3;
const platform: AABB = { minX: 10, maxX: 20, minY: 0, maxY: H, minZ: -5, maxZ: 5, kind: 'wall' };
const stairs = stairBoxes({ minX: 4, maxX: 10, minY: 0, maxY: H, minZ: -2, maxZ: 2, kind: 'wall' }, { axis: 'x', up: 1, steps: 10 });
const ramp: AABB = { minX: 12, maxX: 16, minY: 0, maxY: H, minZ: 5, maxZ: 11, kind: 'wall', ramp: { axis: 'z', up: -1 } };

const R = 0.4, BODY = 1.8, G = 20;

/** Đi bộ theo hướng (dx, dz) với tốc độ 5 m/s trong `secs` giây; trả về vị trí và số khung lơ lửng. */
function walk(boxes: AABB[], from: { x: number; y: number; z: number }, dx: number, dz: number, secs: number) {
  const pos = { ...from }, vel = { x: 0, y: 0, z: 0 };
  let grounded = true, air = 0;
  const dt = 1 / 60;
  for (let t = 0; t < secs; t += dt) {
    vel.x = dx * 5; vel.z = dz * 5;
    if (!grounded) vel.y -= G * dt; else vel.y = Math.min(vel.y, 0) - G * dt;
    grounded = moveCharacter(boxes, pos, vel, dt, R, BODY, grounded);
    if (!grounded) air++;
  }
  return { pos, air };
}

describe('cầu thang và dốc', () => {
  it('đi bộ lên cầu thang tới tầng trên', () => {
    const { pos } = walk([platform, ...stairs], { x: 0, y: 0, z: 0 }, 1, 0, 4);
    expect(pos.x).toBeGreaterThan(14);
    expect(pos.y).toBeCloseTo(H, 1);
  });

  it('đi xuống cầu thang bám từng bậc, không lơ lửng', () => {
    const { pos, air } = walk([platform, ...stairs], { x: 15, y: H, z: 0 }, -1, 0, 4);
    expect(pos.x).toBeLessThan(2);
    expect(pos.y).toBeCloseTo(0, 2);
    expect(air).toBeLessThan(5);
  });

  it('đi bộ lên dốc và xuống dốc mượt', () => {
    const up = walk([platform, ramp], { x: 14, y: 0, z: 14 }, 0, -1, 3);
    expect(up.pos.z).toBeLessThan(4);
    expect(up.pos.y).toBeCloseTo(H, 1);
    const down = walk([platform, ramp], { x: 14, y: H, z: 0 }, 0, 1, 3);
    expect(down.pos.z).toBeGreaterThan(12);
    expect(down.pos.y).toBeCloseTo(0, 2);
    expect(down.air).toBeLessThan(5);
  });

  it('walks from a gentle ramp onto a steeper ramp joined to it without being pushed back', () => {
    // Chân dốc thoải (z 5..6, cao 0..0,4) nối dốc đứng hơn (z 0..5, cao 0,4..3) — kiểu dốc trơn phủ cầu thang
    const foot: AABB = { minX: 12, maxX: 16, minY: 0, maxY: 0.4, minZ: 5, maxZ: 6, kind: 'wall', ramp: { axis: 'z', up: -1 } };
    const rest: AABB = { minX: 12, maxX: 16, minY: 0.4, maxY: H, minZ: 0, maxZ: 5, kind: 'wall', ramp: { axis: 'z', up: -1 } };
    const top: AABB = { minX: 12, maxX: 16, minY: 0, maxY: H, minZ: -5, maxZ: 0, kind: 'wall' };
    const { pos } = walk([top, foot, rest], { x: 14, y: 0, z: 8 }, 0, -1, 2);
    expect(pos.z).toBeLessThan(-1);
    expect(pos.y).toBeCloseTo(H, 1);
  });

  it('dốc quá đứng (> 45°) chặn như tường', () => {
    const steep: AABB = { minX: 12, maxX: 16, minY: 0, maxY: H, minZ: 5, maxZ: 6, kind: 'wall', ramp: { axis: 'z', up: -1 } };
    const { pos } = walk([platform, steep], { x: 14, y: 0, z: 10 }, 0, -1, 3);
    expect(pos.y).toBeLessThan(0.5);
    expect(pos.z).toBeGreaterThan(6);
  });

  it('không nhảy lên được bậc cao hơn 0,45 m khi chỉ đi bộ', () => {
    const { pos } = walk([platform], { x: 0, y: 0, z: 0 }, 1, 0, 3);
    expect(pos.y).toBe(0);
    expect(pos.x).toBeLessThan(10);
  });

  it('đạn / tầm nhìn chạm đúng mặt dốc, pháp tuyến nghiêng', () => {
    // Bắn thẳng xuống giữa dốc (z = 8: cao 1,5 m)
    const hit = raycastWorld([ramp], { x: 14, y: 10, z: 8 }, { x: 0, y: -1, z: 0 }, 50)!;
    expect(hit.box).toBe(ramp);
    expect(10 - hit.t).toBeCloseTo(1.5, 2);
    expect(hit.ny).toBeGreaterThan(0.8);
    expect(hit.nz).toBeGreaterThan(0.1);   // đầu cao ở −z → mặt nghiêng quay về phía đầu thấp (+z)
    // Tia ngang ở độ cao 2,5 m qua chỗ dốc chỉ cao 1 m: không chạm
    expect(raycastWorld([ramp], { x: 14, y: 2.5, z: 20 }, { x: 0, y: 0, z: -1 }, 10)).toBeNull();
  });

  it('lựu rơi lên dốc lăn xuống phía chân dốc', () => {
    const pos = { x: 14, y: 4, z: 7 }, vel = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 300; i++) integrateGrenade(pos, vel, 1 / 60, [platform, ramp]);
    expect(pos.z).toBeGreaterThan(9);
  });
});

describe('tìm đường nhiều tầng', () => {
  const boxes = [platform, ...stairs, ramp];
  const nav = new NavGrid(boxes);

  it('bản đồ có tầng trên thì không còn là bản đồ phẳng', () => {
    expect(nav.flat).toBe(false);
  });

  it('tìm được đường từ mặt đất lên tầng trên', () => {
    const path = nav.findPath(-10, 0, 17, 0, 0, H)!;
    expect(path).not.toBeNull();
    expect(path[path.length - 1].y).toBeCloseTo(H, 1);
    // Đi bộ theo đường thật sự lên tới nơi
    let at = { x: -10, y: 0, z: 0 };
    for (const p of path) {
      const dx = p.x - at.x, dz = p.z - at.z, len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      at = walk(boxes, at, dx / len, dz / len, len / 5).pos;
    }
    expect(at.y).toBeCloseTo(H, 1);
  });

  it('lối lên ở xa: đường vòng qua dốc, đi theo thật sự lên tới nơi', () => {
    // Từ phía +z, cầu thang ở bên kia: phải vòng qua dốc
    const from = { x: 25, y: 0, z: 20 };
    const path = nav.findPath(from.x, from.z, 17, 0, 0, H)!;
    expect(path).not.toBeNull();
    expect(path[path.length - 1].y).toBeCloseTo(H, 1);
    let at = { ...from };
    for (const p of path) {
      const dx = p.x - at.x, dz = p.z - at.z, len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      at = walk(boxes, at, dx / len, dz / len, len / 5).pos;
    }
    expect(at.y).toBeCloseTo(H, 1);
  });

  it('từ tầng trên xuống mặt đất', () => {
    const path = nav.findPath(17, 0, -10, 0, H, 0)!;
    expect(path).not.toBeNull();
    expect(path[path.length - 1].y).toBeCloseTo(0, 1);
  });

  it('đứng dưới đất thì chỗ đứng là mặt đất, đứng trên sàn thì là sàn', () => {
    expect(nav.isFree(15, 0, H)).toBe(true);
    expect(nav.isFree(15, 0, 0)).toBe(false);
    expect(nav.isFree(-10, 0, 0)).toBe(true);
  });

  it('sàn không có lối lên thì không tìm đường lên đó', () => {
    const alone = new NavGrid([platform]);
    expect(alone.flat).toBe(true);
    const path = alone.findPath(-10, 0, 15, 0, 0, H);
    expect(path === null || path[path.length - 1].y < 0.5).toBe(true);
  });
});
