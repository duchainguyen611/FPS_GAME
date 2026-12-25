import { describe, expect, it } from 'vitest';
import { SOLIDS, solidBoxes } from '../src/world/coLang/layout';
import { curbTop } from '../src/world/coLang/build';

// Lỗi 2026-12-25 "thanh hành lang tàng hình": mặt trên thành cầu thang quay xuống nên bị ẩn, còn hộp va chạm vẫn chặn.
describe('thành cầu thang và bia Di Tích Cổ nhìn thấy được', () => {
  it('mặt trên mọi thành cầu thang ngửa lên trời', () => {
    const curbs = SOLIDS.filter((s) => s.stairs && s.lift);
    expect(curbs.length).toBeGreaterThan(0);
    for (const s of curbs) {
      const [a, b, c] = curbTop(s).pts;
      const u = [b[0] - a[0], b[2] - a[2]], v = [c[0] - a[0], c[2] - a[2]];
      expect(u[1] * v[0] - u[0] * v[1], JSON.stringify(s)).toBeGreaterThan(0);
    }
  });
  it('hộp va chạm bia đá ôm theo tấm bia, không phình ra khoảng trống hai bên', () => {
    const steles = SOLIDS.filter((s) => s.shape === 'stele');
    expect(steles.length).toBe(2);
    for (const s of steles) {
      const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2, tall = solidBoxes(s).filter((b) => b.maxY > 1);
      const hit = (px: number, pz: number) => tall.some((b) => px > b.minX && px < b.maxX && pz > b.minZ && pz < b.maxZ);
      expect(hit(x, z)).toBe(true);
      expect(hit(x, z + 0.4)).toBe(false);
      expect(hit(x + 0.72, z)).toBe(false);
    }
  });
});
