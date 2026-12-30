import { describe, expect, it } from 'vitest';
import { JUMP_V, GRAVITY } from '../src/game/character';
import { lineOfSight, type AABB } from '../src/world/collision';
import { BRIDGE_SCREEN, RELIC_DIM } from '../src/world/hue/layout';
import { buildMapData } from '../src/world/mapData';

// Người dùng 2026-12-26: Cung Đình không nhảy lên là thấy đối phương đi đâu; Thành Phố khu C có vật che giữa để Công dễ đặt bom.
const EYE = 1.65, JUMP = JUMP_V ** 2 / (2 * GRAVITY), BODY = 1.6, KNEEL = 1;
const at = (x: number, y: number, z: number) => ({ x, y, z });
const range = (a: number, b: number, step: number) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

describe('bình phong đầu nam cầu Cung Đình', () => {
  const { boxes } = buildMapData('hue'), D = RELIC_DIM.binhPhong;
  const isScreen = (b: AABB) => b.maxY === D.h && Math.abs((b.minX + b.maxX) / 2 - BRIDGE_SCREEN.x) < 0.01 && Math.abs((b.minZ + b.maxZ) / 2 - BRIDGE_SCREEN.z) < 0.01;
  /** Số cặp (chỗ nhảy ở Cổng Rồng, chỗ đứng ở Sân bình phong / trên cầu) nhìn thấy nhau. */
  const seen = (bs: AABB[]) => {
    let n = 0;
    for (const x of range(-10, -8, 1)) for (const z of range(28, 34, 2)) for (const tx of range(-11, -7, 1)) for (const [ty, tz] of [[0, -45], [0, -39], [0, -33], [1.8, -16]])
      for (const up of [0, JUMP]) if (lineOfSight(bs, at(x, EYE + up, z), at(tx, ty + BODY, tz)) || lineOfSight(bs, at(tx, ty + EYE + up, tz), at(x, BODY, z))) n++;
    return n;
  };
  it('đứng hay nhảy ở Cổng Rồng và phía bắc cầu đều không thấy nhau; bỏ bình phong đi thì thấy', () => {
    const open = boxes.filter((b) => !isScreen(b));
    expect(open).toHaveLength(boxes.length - 1);
    expect(seen(open)).toBeGreaterThan(0);
    expect(seen(boxes)).toBe(0);
  });
});

describe('đống bao gạo khu C Thành Phố', () => {
  const map = buildMapData('sai_gon'), props = map.props ?? [];
  const bare = map.boxes.filter((b) => !props.some((p) => b.minX === p.min[0] && b.minZ === p.min[2] && b.maxX === p.max[0] && b.maxZ === p.max[2]));
  const guards = [...range(-12, 6, 3).map((x) => at(x, EYE, 43)), at(-19, EYE, 33), at(12, EYE, 32)];
  const seenBy = (bs: AABB[]) => guards.filter((g) => lineOfSight(bs, g, at(-4, KNEEL, 29.7))).length;
  it('quỳ đặt bom sau đống bao thì phe Thủ ở nam, tây, đông không thấy; không có bao thì quá nửa số chỗ thấy', () => {
    expect(seenBy(bare)).toBeGreaterThan(guards.length / 2);
    expect(seenBy(map.boxes)).toBe(0);
  });
  it('phe Công ở phía bắc vẫn nhìn được chỗ đặt bom để giữ', () => {
    expect(lineOfSight(map.boxes, at(-4, EYE, 21), at(-4, KNEEL, 29.7))).toBe(true);
  });
});

describe('chỗ đặt bom an toàn ở khu A', () => {
  /** Chỗ Thủ đứng nhìn tới người quỳ ở `plant`; `open`: chỗ Công giữ bom. */
  const cases = [
    { id: 'hue' as const, y: 2, plant: [36, 21.7], guards: [[36, 35], [32, 35], [41, 33], [48, 27], [23, 28], [48.5, 22]], open: [36, 13], own: (b: AABB) => b.kind === 'planter' && b.minX >= 32 && b.maxX <= 40 && b.minZ >= 20.4 && b.maxZ <= 24.5 && b.minY >= 1.9 },
    { id: 'ha_noi' as const, y: 0, plant: [-30.2, -12.6], guards: [[-32, -25], [-36, -25], [-28, -25], [-38, -22], [-23, -12]], open: [-38, -5], own: (b: AABB) => b.minX >= -35 && b.maxX <= -28 && b.minZ >= -14.6 && b.maxZ <= -10.4 && b.maxY <= 2.6 },
  ];
  for (const c of cases) it(`${c.id}: quỳ sau vật che thì phe Thủ không thấy, phe Công giữ được bom; bỏ vật che thì lộ`, () => {
    const { boxes } = buildMapData(c.id), bare = boxes.filter((b) => !c.own(b)), p = at(c.plant[0], c.y + KNEEL, c.plant[1]);
    const n = (bs: AABB[]) => c.guards.filter(([x, z]) => lineOfSight(bs, at(x, c.y + EYE, z), p)).length;
    expect(n(bare)).toBeGreaterThan(c.guards.length / 2);
    expect(n(boxes)).toBe(0);
    expect(lineOfSight(boxes, at(c.open[0], c.y + EYE, c.open[1]), p)).toBe(true);
  });
});
