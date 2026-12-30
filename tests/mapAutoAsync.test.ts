import { describe, expect, it, vi } from 'vitest';

/**
 * prepareMapAsync (mapAuto.ts): dựng lưới đường đi từng lát để sảnh không đứng hình khi dựng sẵn bản đồ.
 * Kết quả phải y hệt prepareMap, kể cả khi prepareMap được gọi giữa chừng (đổi bản đồ / vào trận lúc đang dựng).
 */
type Mod = typeof import('../src/world/mapAuto');
type Data = typeof import('../src/world/mapData');
const fresh = async () => {
  vi.resetModules();
  return { A: (await import('../src/world/mapAuto')) as Mod, D: (await import('../src/world/mapData')) as Data };
};
/** Lưới + dữ liệu bản đồ → chuỗi so sánh được (bỏ bộ nhớ tạm của A*). */
const SKIP = new Set(['memo', 'spentMs', 'searchId', 'g', 'f', 'parent', 'state', 'seen', 'heap', 'heapSize', 'near', 'onTop', 'onTopCells']);
const print = (o: unknown) => JSON.stringify(o, (k, v) => (SKIP.has(k) ? undefined : ArrayBuffer.isView(v) ? Array.from(v as unknown as number[]) : v));

describe('dựng bản đồ từng lát (prepareMapAsync)', () => {
  it('prepareMap giữa chừng dựng nốt ngay, kết quả như dựng một lần; biến chung của bản đồ đang dùng không bị đổi', async () => {
    const ref = await fresh();
    const want = ref.A.prepareMap('ha_noi');
    const wantPrint = print({ map: want.map, nav: want.nav });

    const { A, D } = await fresh();
    A.prepareMap('hue');
    const hueOrigin = D.ORIGIN, hueSize = D.MAP_SIZE;
    let release: () => void = () => {};
    let slices = 0;
    const pause = () => new Promise<void>((r) => { slices++; release = r; });
    const done = A.prepareMapAsync('ha_noi', pause, () => 1);
    expect(A.prepareMapAsync('ha_noi', pause, () => 1)).toBe(done);   // gọi lại: chờ chung, không dựng lần hai
    for (let i = 0; i < 3; i++) { release(); await new Promise((r) => setTimeout(r, 0)); }
    expect(slices).toBeGreaterThan(1);
    // Giữa các lát: kích thước bản đồ chung vẫn là của Huế
    expect(D.ORIGIN).toBe(hueOrigin);
    expect(D.MAP_SIZE).toBe(hueSize);
    const got = A.prepareMap('ha_noi');   // cần ngay → dựng nốt
    release();
    await done;
    expect(print({ map: got.map, nav: got.nav })).toBe(wantPrint);
    expect(A.prepareMap('ha_noi').nav).toBe(got.nav);
  }, 120000);
});
