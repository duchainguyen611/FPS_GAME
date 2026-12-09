import { describe, expect, it } from 'vitest';
import { traceBullet, type AABB, type ShapeCheck } from '../src/world/collision';

const box = (kind: AABB['kind'], minX: number, maxX: number): AABB => ({ minX, minY: 0, minZ: -1, maxX, maxY: 2, maxZ: 1, kind });
const o = { x: 0, y: 1, z: 0 }, d = { x: 1, y: 0, z: 0 };

describe('Đạn đối chiếu hộp thô với hình thật', () => {
  it('hộp tán cây không có hình trên đường đạn: đạn bay qua, không dừng, không mất sát thương', () => {
    // Tán cây: không chạm hình; tường: hình nằm đúng mặt hộp
    const shape: ShapeCheck = (b, _o, _d, tIn) => (b.kind === 'foliage' ? null : tIn);
    const tr = traceBullet([box('foliage', 5, 6), box('wall', 10, 11)], o, d, 50, 2, shape);
    expect(tr.layers.length).toBe(0);
    expect(tr.stopHit?.box?.kind).toBe('wall');
    expect(tr.stopT).toBeCloseTo(10);
  });

  it('đạn dừng đúng ở mặt hình thật nằm trong hộp, không ở mặt hộp', () => {
    const real: ShapeCheck = (_b, _o, _d, _tIn, _tOut, n) => { n.x = -1; n.y = 0; n.z = 0; return 7.4; };
    const tr = traceBullet([box('crate', 5, 9)], o, d, 50, 0, real);
    expect(tr.stopT).toBeCloseTo(7.4);
    expect(tr.stopHit?.nx).toBe(-1);
  });

  it('lưới hình chưa dựng (undefined) hoặc không đối chiếu: giữ hộp như cũ', () => {
    const unknown: ShapeCheck = () => undefined;
    expect(traceBullet([box('crate', 5, 9)], o, d, 50, 0, unknown).stopT).toBeCloseTo(5);
    expect(traceBullet([box('wall', 5, 6)], o, d, 50, 2).stopT).toBeCloseTo(5);
  });

  it('mép bản đồ (boundary) không bao giờ chặn đạn', () => {
    expect(traceBullet([box('boundary', 5, 6)], o, d, 50, 2).stopHit).toBeNull();
  });

  it('tượng, vạc (loại tường cỡ vừa) cũng đối chiếu hình thật', () => {
    const ghost: ShapeCheck = () => null;
    const statue: AABB = { minX: 5, minY: 0, minZ: -1, maxX: 6.5, maxY: 3, maxZ: 1, kind: 'wall' };
    expect(traceBullet([statue], o, d, 50, 2, ghost).stopHit).toBeNull();
  });
});
