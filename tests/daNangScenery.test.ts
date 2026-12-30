import { describe, expect, it } from 'vitest';
import { glbTris } from '../scripts/lib/glbTris.mjs';
import { buildBeachProps } from '../src/world/daNangScenery';

// Phố Biển: ngoài phố toàn biển, không còn tượng, chùa, cầu (người dùng 2026-12-30); chỉ giữ đồ bãi biển.
describe('cảnh nền Đà Nẵng', () => {
  it('keeps the beach props as one mesh on the sand south and north of the play area', () => {
    const pos = buildBeachProps().geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(500);
    // vùng chơi: z −68…70 (đồ bãi nam bắt đầu từ z 76, bãi bắc trước lan can đầu phố từ z −76)
    let inside = 0;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < 70 && pos.getZ(i) > -72) inside++;
    expect(inside).toBe(0);
  });

  it('drops the old merged statue + pagoda and Golden Bridge from the imported map', () => {
    const tris = glbTris('public/assets/map/map_da_nang.glb');
    // tượng cũ cao tới y 136 trên đồi Sơn Trà; Cầu Vàng cũ cao tới y 154 ở phía tây bắc
    const old = tris.filter((t) => [0, 1, 2].every((v) => t.p[v * 3 + 1] > 40 && t.p[v * 3] > -160 && t.p[v * 3] < 83 && t.p[v * 3 + 2] > -266 && t.p[v * 3 + 2] < -81));
    expect(old.length).toBe(0);
  }, 60_000);
});
