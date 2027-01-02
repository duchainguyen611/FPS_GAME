import { describe, expect, it } from 'vitest';
import { COVER, minimapCover } from '../src/ui/minimapCover';
import { minimapFloor, type MinimapFloor } from '../src/ui/minimap';
import { prepareMap } from '../src/world/mapAuto';
import type { AABB } from '../src/world/collision';

const SIZE = 30;
/** Sân phẳng ở cao độ `y`, khoét trống ở mỗi khối `[x, z, rộng, sâu, cao, đáy]`, kèm hộp va chạm của nó. */
function yard(blocks: number[][], y = 0, extra: Partial<AABB> = {}) {
  const cells = new Uint8Array(SIZE * SIZE).fill(1), level = new Float32Array(SIZE * SIZE).fill(y), boxes: AABB[] = [];
  for (const [x, z, w, d, h, base = 0] of blocks) {
    for (let i = 0; i < d; i++) cells.fill(0, (z + i) * SIZE + x, (z + i) * SIZE + x + w);
    boxes.push({ minX: x, maxX: x + w, minZ: z, maxZ: z + d, minY: y + base, maxY: y + base + h, kind: 'crate', ...extra } as AABB);
  }
  const cover = minimapCover({ origin: 0, size: SIZE, cells, level } satisfies MinimapFloor, boxes);
  return { at: (x: number, z: number) => cover[z * SIZE + x], count: cover.reduce((a, b) => a + b, 0) };
}

describe('vật che trên minimap và bản đồ M được tô đặc', () => {
  it('thùng giữa sân là vật che, kể cả khi sàn không ở y = 0', () => {
    for (const y of [0, -6.5, 12]) { const q = yard([[10, 10, 3, 2, 1.2]], y); expect(q.count).toBe(6); expect(q.at(11, 11)).toBe(1); }
  });
  it('thùng dựa vào tường bao vẫn là vật che, tường nhà cao thì trong suốt', () => {
    const q = yard([[0, 0, SIZE, 3, 8], [10, 3, 2, 2, 1.2]]);
    expect(q.at(10, 3)).toBe(1); expect(q.at(10, 1)).toBe(0); expect(q.count).toBe(4);
  });
  it('cột cao đứng riêng là vật che, cả khối nhà thì không', () => {
    expect(yard([[10, 10, 2, 2, 9]]).count).toBe(4);
    expect(yard([[5, 5, 9, 9, 9]]).count).toBe(0);
  });
  it('tường thấp chạy ra ngoài map bị cắt', () => {
    const cells = new Uint8Array(SIZE * SIZE); for (let z = 15; z < 25; z++) cells.fill(1, z * SIZE + 5, z * SIZE + 20);
    const wall = { minX: 10, maxX: 11, minZ: 3, maxZ: 15, minY: 0, maxY: 2, kind: 'wall' } as AABB, cover = minimapCover({ origin: 0, size: SIZE, cells }, [wall]);
    expect(cover.reduce((a, b) => a + b, 0)).toBe(COVER.reach); expect(cover[14 * SIZE + 10]).toBe(1);
  });
  it('tường vô hình và hố trống không thành vật che', () => {
    expect(yard([[10, 10, 3, 3, 2]], 0, { noShot: true }).count).toBe(0);
    expect(yard([[10, 10, 3, 3, 0.1]]).count).toBe(0);
  });
  it('mái che phía trên không biến thùng thấp thành nhà', () => {
    const cells = new Uint8Array(SIZE * SIZE).fill(1); cells[10 * SIZE + 10] = 0;
    const box = (minY: number, maxY: number, r: number) => ({ minX: 10 - r, maxX: 11 + r, minZ: 10 - r, maxZ: 11 + r, minY, maxY, kind: 'crate' }) as AABB;
    expect(minimapCover({ origin: 0, size: SIZE, cells }, [box(0, 1, 0), box(3, 3.2, 5)])[10 * SIZE + 10]).toBe(1);
  });
});

describe('vật che trên map thật', () => {
  it.each(['hue', 'co_lang'] as const)('%s: có vật che, không đè lên lối đi, không tô cả khối nhà lớn', (id) => {
    const { map, nav } = prepareMap(id), floor = minimapFloor(map, nav), cover = minimapCover(floor, map.boxes);
    let n = 0, walk = 0;
    for (let i = 0; i < cover.length; i++) { if (cover[i]) { n++; expect(floor.cells[i]).toBe(0); } if (floor.cells[i]) walk++; }
    expect(n).toBeGreaterThan(COVER.area); expect(n).toBeLessThan(walk / 2);
  }, 30000);
});
