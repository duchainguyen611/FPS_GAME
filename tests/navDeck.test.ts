import { describe, expect, it } from 'vitest';
import type { AABB } from '../src/world/collision';
import { NavGrid } from '../src/world/nav';

/**
 * Cầu bắc ngang kênh (mặt cầu 2–2,5 m, gầm cao 2 m đi lại được, rơi từ mặt cầu xuống kênh không quá MAX_DROP), có dốc lên ở phía nam và một thùng thấp 0,5 m
 * (cao hơn một bậc) đặt trên mặt cầu. Thân người chạm thùng thì không đứng được ở đó, nhưng mặt cầu vẫn là mặt cầu:
 * không có chuyện rơi xuyên mặt cầu xuống kênh.
 */
const box = (minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, kind: AABB['kind'] = 'wall'): AABB =>
  ({ minX, minY, minZ, maxX, maxY, maxZ, kind });
const DECK = box(-5, 2, -5, 5, 2.5, 5);
const RAMP: AABB = { ...box(-2, 0, -15, 2, 2.5, -5), ramp: { axis: 'z', up: 1 } };
const CRATE = box(-0.25, 2.5, 0, 0.25, 3, 0.25, 'crate');

describe('lưới đi lại trên mặt cầu có vật đặt lên', () => {
  it('từ mặt cầu xuống gầm cầu phải đi ra mép cầu, không rơi xuyên mặt cầu cạnh thùng', () => {
    // Arrange
    const nav = new NavGrid([DECK, RAMP, CRATE]);
    // Act: đứng trên cầu ngay cạnh thùng, đi tới chỗ dưới gầm ngay bên dưới
    const path = nav.findPath(0.5, -0.5, 0.5, 1.5, 2.5, 0);
    // Assert: đường phải ra tới mép cầu (|x| hoặc |z| ≥ 5) rồi mới xuống
    expect(path).not.toBeNull();
    const out = path!.some((q) => Math.abs(q.x) >= 4.5 || Math.abs(q.z) >= 4.5);
    expect(out).toBe(true);
    expect(NavGrid.pathLength(0.5, -0.5, path!)).toBeGreaterThan(8);
  });

  it('không nhảy xuống khe hẹp hơn thân người giữa bậc thang và mép cầu', () => {
    // Arrange: bậc thang cao 2,5 m (x ≥ 1, có dốc xuống đất ở phía đông), khe 0,75 m, rồi mặt cầu 2,5–3 m (x ≤ 0,25,
    // cao hơn bậc quá một bước), gầm cầu cao 2,5 m. Tâm ô x = 0,5 lọt khe đúng bằng thân, nhưng rơi xuống thì thân
    // quệt mép mặt cầu.
    const step = box(1, 0, -30, 6, 2.5, 30);
    const ramp: AABB = { ...box(6, 0, -2, 12, 2.5, 2), ramp: { axis: 'x', up: -1 } };
    const deck = box(-10, 2.5, -30, 0.25, 3, 30);
    const nav = new NavGrid([step, ramp, deck]);
    // Act: từ bậc trên cùng xuống gầm cầu ngay bên kia khe
    const path = nav.findPath(3.5, 0.5, -3.5, 0.5, 2.5, 0);
    // Assert: phải đi vòng (qua mép tây của cầu, xuống dốc hay ra đầu cầu), không rơi thẳng qua khe
    expect(path).not.toBeNull();
    expect(NavGrid.pathLength(3.5, 0.5, path!)).toBeGreaterThan(12);
  });
});
