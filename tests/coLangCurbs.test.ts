import { describe, expect, it } from 'vitest';
import { SOLIDS, solidBoxes } from '../src/world/coLang/layout';
import { curbTop } from '../src/world/coLang/build';

// Lỗi 2026-12-25 "thanh hành lang tàng hình": mặt trên thành cầu thang quay xuống nên bị ẩn, còn hộp va chạm vẫn chặn.
describe('thành cầu thang và bi đình Di Tích Cổ', () => {
  it('mặt trên mọi thành cầu thang ngửa lên trời', () => {
    const curbs = SOLIDS.filter((s) => s.stairs && s.lift);
    expect(curbs.length).toBeGreaterThan(0);
    for (const s of curbs) {
      const [a, b, c] = curbTop(s).pts;
      const u = [b[0] - a[0], b[2] - a[2]], v = [c[0] - a[0], c[2] - a[2]];
      expect(u[1] * v[0] - u[0] * v[1], JSON.stringify(s)).toBeGreaterThan(0);
    }
  });
  it('hai bi đình để trống: không còn bia, đứng và đi xuyên giữa bốn cột được', () => {
    for (const [x0, z0, x1, z1] of [[-26, -14, -21, -9], [18, -21, 23, -16]]) {
      const inside = SOLIDS.flatMap(solidBoxes).filter((b) => b.maxY > 0.05 && b.minY < 2 && b.maxX > x0 + 0.6 && b.minX < x1 - 0.6 && b.maxZ > z0 + 0.6 && b.minZ < z1 - 0.6);
      expect(inside).toEqual([]);
    }
  });
});
