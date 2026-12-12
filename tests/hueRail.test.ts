import { describe, expect, it } from 'vitest';
import { blockedAt, moveCharacter, type Vec3 } from '../src/world/collision';
import { buildMapData } from '../src/world/mapData';

// Đình Sân Điện (khu A, Huế v4: đình cũ xoay 180° đặt ở (37,5; 14,25)): thanh lan can vàng phía bắc ở
// z 11,43…11,53, x 36,35…38,65 (sàn 2 m). Người đi từ ngoài vào giữa đình qua đúng thanh này phải bị chặn.
describe('lan can đình Sân Điện (Huế)', () => {
  it('chặn người đi xuyên qua thanh lan can vàng', () => {
    const { boxes } = buildMapData('hue');
    const r = 0.35, h = 1.8;
    const pos: Vec3 = { x: 37.5, y: 2, z: 9.75 };
    let grounded = true;
    for (let i = 0; i < 180; i++) {
      const vel: Vec3 = { x: 0, y: grounded ? 0 : -1, z: 5 };
      grounded = moveCharacter(boxes, pos, vel, 1 / 60, r, h, grounded);
    }
    expect(pos.z).toBeLessThan(11.43);
  });

  it('không cho đứng lọt vào tán cây bonsai trên chậu', () => {
    const { boxes } = buildMapData('hue');
    // Bốn chậu bonsai: mặt chậu cao 3 m, tán 3,22–4,22 m; người đứng trên mặt chậu ngay giữa tán phải bị chặn
    for (const [x, z] of [[42.9, 18.15], [31.9, 18.15], [31.9, 10.65], [59.15, 33.65]]) {
      expect(blockedAt(boxes, x, 3, z, 0.35, 1.8)).toBe(true);
    }
  });
});
