import { describe, expect, it } from 'vitest';
import { moveCharacter, type Vec3 } from '../src/world/collision';
import { buildMapData } from '../src/world/mapData';

// Đình Sân Điện (khu A, Huế): thanh lan can vàng giữa hai cột phía bắc ở z −35,28…−35,18, x −45,15…−42,85
// (sàn 2 m). Người đi từ ngoài vào giữa đình qua đúng thanh này phải bị chặn.
describe('lan can đình Sân Điện (Huế)', () => {
  it('chặn người đi xuyên qua thanh lan can vàng', () => {
    const { boxes } = buildMapData('hue');
    const r = 0.35, h = 1.8;
    const pos: Vec3 = { x: -44, y: 2, z: -33.5 };
    let grounded = true;
    for (let i = 0; i < 180; i++) {
      const vel: Vec3 = { x: 0, y: grounded ? 0 : -1, z: -5 };
      grounded = moveCharacter(boxes, pos, vel, 1 / 60, r, h, grounded);
    }
    expect(pos.z).toBeGreaterThan(-35.18);
  });
});
