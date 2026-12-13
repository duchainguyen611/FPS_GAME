import { describe, expect, it } from 'vitest';
import { lineOfSight, rayAABB, raycastWorld, traceBullet, type AABB } from '../src/world/collision';
import { buildMapData, type MapId } from '../src/world/mapData';

/** Bản duyệt hết mọi hộp (không lưới) để so với bản dùng lưới chia ô. */
function bruteRay(boxes: AABB[], o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, maxT: number) {
  let best = maxT, hit: AABB | null = null;
  if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) best = t; }
  for (const b of boxes) { if (b.noShot || b.kind === 'boundary') continue; const t = rayAABB(o, d, b, best); if (t >= 0 && t < best) { best = t; hit = b; } }
  return { t: best, hit };
}

// Số ngẫu nhiên lặp lại được
let seed = 12345;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 0x100000000);

describe('lưới chia ô cho tia (đạn, tầm nhìn)', () => {
  for (const id of ['hue', 'ha_noi', 'sai_gon', 'da_nang'] as MapId[]) {
    it(`${id}: cho cùng kết quả với duyệt hết hộp`, () => {
      const map = buildMapData(id);
      const half = map.size / 2, c = map.origin + half;
      for (let i = 0; i < 1500; i++) {
        const o = { x: c + (rnd() * 2 - 1) * half, y: rnd() * 6, z: c + (rnd() * 2 - 1) * half };
        const yaw = rnd() * Math.PI * 2, pitch = (rnd() - 0.5) * 0.6;
        const d = { x: Math.cos(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.sin(yaw) * Math.cos(pitch) };
        const maxT = 5 + rnd() * 80;
        const want = bruteRay(map.boxes, o, d, maxT);
        const got = raycastWorld(map.boxes, o, d, maxT);
        expect(got ? got.t : maxT).toBeCloseTo(want.t, 6);
        const p = { x: o.x + d.x * maxT, y: o.y + d.y * maxT, z: o.z + d.z * maxT };
        const losWant = !map.boxes.some((b) => !b.noShot && b.kind !== 'boundary' && rayAABB(o, d, b, maxT) >= 0);
        expect(lineOfSight(map.boxes, o, p)).toBe(losWant);
        // Đạn không xuyên (sức xuyên 0) dừng đúng chỗ tia chạm đầu tiên
        expect(traceBullet(map.boxes, o, d, maxT, 0).stopT).toBeCloseTo(want.t, 6);
      }
    }, 30000);   // 1500 tia duyệt hết hộp: ~1,7 s khi rảnh, gấp 3 khi cả bộ test chạy song song
  }
});
