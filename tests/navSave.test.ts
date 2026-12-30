import { describe, expect, it } from 'vitest';
import { computeNav, prepareMap } from '../src/world/mapAuto';
import { NavGrid, type NavSave } from '../src/world/nav';

/** Lưới đường đi lấy lại từ kho (navStore.ts) phải y hệt lưới tính mới, kể cả khi đi qua structuredClone như IndexedDB. */
const run = (boxes: ConstructorParameters<typeof NavGrid>[0], saved?: NavSave) => {
  const nav = new NavGrid([], undefined, true);
  let steps = 0;
  for (const _ of nav.steps(boxes, undefined, saved)) steps++;
  return { nav, steps };
};

describe('cất và lấy lại lưới đường đi', () => {
  for (const id of ['da_nang', 'khe_vong'] as const) {
    it(`${id}: giống lưới tính mới`, () => {
      const { map } = prepareMap(id), fresh = run(map.boxes), again = run(map.boxes, structuredClone(fresh.nav.save()));
      expect(again.steps).toBeLessThan(fresh.steps);
      expect(again.nav.save()).toEqual(fresh.nav.save());
      const c = map.origin + map.size / 2, free: { x: number; z: number }[] = [];
      for (let d = -map.size / 2 + 2; d < map.size / 2; d += 7) for (const [x, z] of [[c + d, c], [c, c + d], [c + d, c + d / 2]]) if (fresh.nav.isFree(x, z)) free.push({ x, z });
      const paths = (n: NavGrid) => free.slice(1).map((b, i) => n.findPath(free[i].x, free[i].z, b.x, b.z));
      expect(free.length).toBeGreaterThan(5);
      expect(paths(again.nav)).toEqual(paths(fresh.nav));
    }, 30000);
  }

  // Hà Nội có hồ lội được, Khe Vọng có vùng cấm bước: hai thứ dễ sót nhất khi tính ở nơi khác
  for (const id of ['ha_noi', 'khe_vong'] as const) {
    it(`${id}: lưới tính ở luồng phụ giống lưới tính tại chỗ`, () => {
      const here = prepareMap(id).nav.save();
      prepareMap('da_nang');   // biến chung đang là của bản đồ khác
      expect(computeNav(id)).toEqual(here);
    }, 30000);
  }

  it('số hộp khác lúc cất thì tính lại', () => {
    const { map } = prepareMap('da_nang'), save = { ...run(map.boxes).nav.save(), boxes: -1 };
    expect(run(map.boxes, save).nav.save().boxes).toBeGreaterThan(0);
  }, 30000);
});
