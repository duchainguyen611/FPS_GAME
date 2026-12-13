import { describe, expect, it } from 'vitest';
import { pursuitPoint, type XZ } from '../src/ai/tactics/pathFollow';
import { moveCharacter, type AABB } from '../src/world/collision';

/** Sạp hàng dài, mặt trước ở z = 0; đường lưới chạy song song cách mặt 0,5 m (thân 0,4 m: còn khe 0,1 m). */
const STALL: AABB = { minX: 2, maxX: 20, minY: 0, maxY: 2.5, minZ: 0, maxZ: 1, kind: 'stall' };
const A: XZ = { x: 0, z: -0.5 }, B: XZ = { x: 20, z: -0.5 };

/** Đi 2 giây với tốc độ 5 m/s về điểm `aim(pos)` chỉ ra; trả về chỗ dừng. */
function walk(aim: (pos: XZ) => XZ, start: XZ) {
  const pos = { x: start.x, y: 0, z: start.z }, vel = { x: 0, y: 0, z: 0 };
  let grounded = true;
  for (let t = 0; t < 120; t++) {
    const q = aim(pos), dx = q.x - pos.x, dz = q.z - pos.z, d = Math.hypot(dx, dz) || 1;
    vel.x = (dx / d) * 5; vel.z = (dz / d) * 5; vel.y = 0;
    grounded = moveCharacter([STALL], pos, vel, 1 / 60, 0.4, 1.8, grounded);
  }
  return pos;
}

describe('đi theo đường', () => {
  it('bot lệch khỏi đường trong ngưỡng "đã tới" vẫn đi qua sạp sát đường, không đứng cạ mép', () => {
    // Bot "tới" điểm A khi còn cách 0,7 m: ở đây lệch 0,3 m về phía sạp
    const end = walk((p) => pursuitPoint(A, B, p), { x: 0.2, z: -0.2 });
    expect(end.x).toBeGreaterThan(8);
  });

  it('điểm nhắm nằm trên đoạn, trước chỗ chiếu một khoảng look, không vượt điểm cuối', () => {
    expect(pursuitPoint(A, B, { x: 5, z: 3 }, 1.5)).toEqual({ x: 6.5, z: -0.5 });
    expect(pursuitPoint(A, B, { x: 19.5, z: -0.2 }, 1.5)).toEqual(B);
    expect(pursuitPoint(A, B, { x: -3, z: 0 }, 1.5)).toEqual({ x: 1.5, z: -0.5 });
    expect(pursuitPoint(A, A, { x: 4, z: 4 }, 1.5)).toEqual(A);
  });
});
