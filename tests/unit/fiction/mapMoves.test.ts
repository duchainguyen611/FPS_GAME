import { describe, expect, it } from 'vitest';
import { MAP_MOVES, moveBoxes } from '../../../src/world/maps/mapMoves';
import { moodOf } from '../../../src/game/graphics';
import { buildMapData } from '../../../src/world/mapData';

describe('vật dời trong map', () => {
  const m = MAP_MOVES.sai_gon[0], [x0, , z0, x1, , z1] = m.from, [tx, tz] = m.to;
  it('thùng hàng Thành Phố: chỗ cũ trống, khu A có vật che cao quá đầu', () => {
    const map = buildMapData('sai_gon'), A = map.siteCenters.A!, boxes = map.boxes, mid = (b: { minX: number; maxX: number; minZ: number; maxZ: number }) => [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
    const old = boxes.filter((b) => { const [x, z] = mid(b); return b.minY < 1 && b.maxY > 1.8 && b.maxY < 4 && x > x0 && x < x1 && z > z0 && z < z1; });
    const now = boxes.filter((b) => { const [x, z] = mid(b); return b.maxY > 2 && b.maxY < 4 && Math.hypot(x - tx, z - tz) < 1.5; });
    expect(old).toHaveLength(0);
    expect(now.length).toBeGreaterThan(0);
    expect(Math.hypot(A.x - tx, A.z - tz)).toBeLessThan(6);
  });
  it('map không có vật dời thì hộp giữ nguyên', () => {
    const b = [{ minX: 0, minY: 0, minZ: 0, maxX: 1, maxY: 1, maxZ: 1 }] as never[];
    expect(moveBoxes('hue', b)).toEqual(b);
  });
});

describe('ánh sáng chỗ râm của 4 map đặt lõi', () => {
  it('ngang các map giải trí, không quay lại mức gần đen', () => {
    for (const id of ['hue', 'ha_noi', 'sai_gon', 'da_nang']) { const m = moodOf(id); expect(m.skyK).toBeGreaterThanOrEqual(1.05); expect(m.env).toBeGreaterThanOrEqual(0.34); expect(m.floor).toBeGreaterThan(0); }
  });
});
