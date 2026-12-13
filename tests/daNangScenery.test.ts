import { describe, expect, it } from 'vitest';
import { glbTris } from '../scripts/lib/glbTris.mjs';
import { buildLandmarks } from '../src/world/landmarks';
import { DN_SCENE } from '../src/world/daNangScenery';

// Cảnh nền Đà Nẵng do game dựng (src/world/daNangScenery.ts) thay khối tượng Quan Âm + chùa Linh Ứng dính chung và
// Cầu Vàng trong DaNang.glb (người dùng 2026-12-13).
describe('cảnh nền Đà Nẵng', () => {
  it('builds the Đà Nẵng scenery as one mesh, with nothing poking into the play area', () => {
    const lm = buildLandmarks('da_nang');
    expect(lm).not.toBeNull();
    const pos = lm!.mesh.geometry.getAttribute('position');
    expect(pos.count).toBeGreaterThan(1000);
    // vùng chơi: x ±76, z −68…70 (đồ bãi biển bắt đầu từ z 76)
    let inside = 0;
    for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getX(i)) < 76 && pos.getZ(i) > -68 && pos.getZ(i) < 70) inside++;
    expect(inside).toBe(0);
  });

  it('stands the Quan Âm statue and Linh Ứng pagoda apart (not on one block)', () => {
    expect(Math.hypot(DN_SCENE.quanAm.x - DN_SCENE.linhUng.x, DN_SCENE.quanAm.z - DN_SCENE.linhUng.z)).toBeGreaterThan(60);
  });

  it('drops the old merged statue + pagoda and Golden Bridge from the imported map', () => {
    const tris = glbTris('public/assets/map/map_da_nang.glb');
    // tượng cũ cao tới y 136 trên đồi Sơn Trà; Cầu Vàng cũ cao tới y 154 ở phía tây bắc
    const old = tris.filter((t) => [0, 1, 2].every((v) => t.p[v * 3 + 1] > 40 && t.p[v * 3] > -160 && t.p[v * 3] < 83 && t.p[v * 3 + 2] > -266 && t.p[v * 3 + 2] < -81));
    expect(old.length).toBe(0);
  }, 60_000);
});
