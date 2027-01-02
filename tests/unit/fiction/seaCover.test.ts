import { describe, expect, it } from 'vitest';
import { SEA_COVER, SEA_FLOOR, seaCoverBoxes } from '../../../src/world/maps/seaCover';
import { seaCoverGeometry } from '../../../src/world/fiction/seaCoverArt';
import { prepareMap } from '../../../src/world/mapAuto';
import { headTopY } from '../../../src/game/character';

/** Đỉnh đầu lúc ngồi và lúc đứng; khoảng cách dò lối chạy tính từ cạnh vật che (m). */
const CROUCH_TOP = headTopY(1), STAND_TOP = headTopY(0), PROBES = [0.5, 0.75, 1, 1.25, 1.5];

describe('vật che Phố Biển', () => {
  const { map, nav } = prepareMap('da_nang'), boxes = seaCoverBoxes();

  it('chỉ hai món, đặc nên đạn không xuyên', () => {
    expect(SEA_COVER).toHaveLength(2);
    expect(new Set(SEA_COVER.map((c) => c.look)).size).toBe(2);
    expect(boxes.every((b) => b.kind === 'wall')).toBe(true);
    for (const b of boxes) expect(map.boxes.some((m) => m.kind === 'wall' && m.minX === b.minX && m.minZ === b.minZ && m.maxY === b.maxY)).toBe(true);
  });

  it('ngồi sau thì kín đầu, đứng lên thì bắn qua được', () => {
    for (const c of SEA_COVER) {
      const top = Math.max(...boxes.filter((b) => b.minX <= c.x && b.maxX >= c.x && b.minZ <= c.z && b.maxZ >= c.z).map((b) => b.maxY)) - SEA_FLOOR;
      expect(top).toBeGreaterThanOrEqual(CROUCH_TOP);
      expect(top).toBeLessThan(STAND_TOP - 0.2);
    }
  });

  it('đứng trên đường trống, hai bên vẫn còn lối chạy', () => {
    for (const c of SEA_COVER) {
      const own = boxes.filter((b) => Math.hypot((b.minX + b.maxX) / 2 - c.x, (b.minZ + b.maxZ) / 2 - c.z) < 2.5);
      const x0 = Math.min(...own.map((b) => b.minX)), x1 = Math.max(...own.map((b) => b.maxX)), z0 = Math.min(...own.map((b) => b.minZ)), z1 = Math.max(...own.map((b) => b.maxZ));
      const other = map.boxes.filter((m) => m.maxY > SEA_FLOOR + 0.3 && m.minY < SEA_FLOOR + 1.8 && !own.some((b) => b.minX === m.minX && b.minZ === m.minZ && b.maxY === m.maxY));
      expect(other.filter((m) => m.minX < x1 && m.maxX > x0 && m.minZ < z1 && m.maxZ > z0), c.look).toHaveLength(0);
      // Lưới đi lại đã trừ bề ngang thân người, nên chỉ cần có ô đi được sát mỗi cạnh
      const open = (dx: number, dz: number, x: number, z: number) => PROBES.some((d) => nav.isFree(x + dx * d, z + dz * d));
      expect([open(0, -1, c.x, z0), open(0, 1, c.x, z1), open(-1, 0, x0, c.z), open(1, 0, x1, c.z)], c.look).toEqual([true, true, true, true]);
    }
  });

  it('hình nằm gọn trong hộp va chạm', () => {
    const p = seaCoverGeometry().getAttribute('position');
    let out = 0;
    for (let i = 0; i < p.count; i++) if (!boxes.some((b) => p.getX(i) > b.minX - 0.15 && p.getX(i) < b.maxX + 0.15 && p.getY(i) < b.maxY + 0.15 && p.getZ(i) > b.minZ - 0.15 && p.getZ(i) < b.maxZ + 0.15)) out++;
    expect(out / p.count).toBeLessThan(0.02);
  });
});
