import { describe, expect, it } from 'vitest';
import { buildMapData } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';

// Số ngẫu nhiên lặp lại được
let seed = 4242;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 0x100000000);

describe('tìm đường: nhớ kết quả, không xóa trạng thái mỗi lần tìm', () => {
  const map = buildMapData('hue');
  const half = map.size / 2, c = map.origin + half;
  const pick = (nav: NavGrid) => {
    for (;;) {
      const x = c + (rnd() * 2 - 1) * half * 0.8, z = c + (rnd() * 2 - 1) * half * 0.8;
      if (nav.isFree(x, z)) return { x, z };
    }
  };

  it('kết quả không phụ thuộc các lần tìm trước (thứ tự xuôi / ngược, có và không có vùng tránh)', () => {
    const fwd = new NavGrid(map.boxes), rev = new NavGrid(map.boxes);
    const qs = Array.from({ length: 40 }, () => [pick(fwd), pick(fwd)] as const);
    const avoid = [{ x: c, z: c, r: 12 }];
    const ask = (nav: NavGrid, i: number) => { const [a, b] = qs[i]; return nav.findPath(a.x, a.z, b.x, b.z, undefined, undefined, i % 3 === 0 ? avoid : undefined); };
    const got = qs.map((_, i) => ask(fwd, i));
    const again = qs.map((_, i) => ask(fwd, i));            // lần hai: câu không có vùng tránh lấy từ bộ nhớ
    const back: ReturnType<NavGrid['findPath']>[] = [];
    for (let i = qs.length - 1; i >= 0; i--) back[i] = ask(rev, i); // lưới khác, lịch sử tìm ngược lại
    for (let i = 0; i < qs.length; i++) {
      expect(got[i]).toEqual(back[i]);
      expect(again[i]).toEqual(back[i]);
    }
    expect(got.filter((p) => p && p.length > 2).length).toBeGreaterThan(10);
  }, 60000);

  it('sửa đường đã nhận không làm hỏng kết quả nhớ cho lần hỏi sau', () => {
    const nav = new NavGrid(map.boxes);
    const a = pick(nav), b = pick(nav);
    const first = nav.findPath(a.x, a.z, b.x, b.z)!;
    const want = first.map((q) => ({ ...q }));
    first[0].x += 100; first.length = 0;
    expect(nav.findPath(a.x, a.z, b.x, b.z)).toEqual(want);
  });

  it('maxLen trả về đúng đoạn đầu của đường đầy đủ, đủ dài để dùng', () => {
    const nav = new NavGrid(map.boxes);
    let cut = 0;
    for (let i = 0; i < 40; i++) {
      const a = pick(nav), b = pick(nav);
      const full = nav.findPath(a.x, a.z, b.x, b.z);
      for (const L of [7, 14, 30]) {
        const part = nav.findPath(a.x, a.z, b.x, b.z, undefined, undefined, undefined, undefined, L);
        if (!full) { expect(part).toBeNull(); continue; }
        expect(part).toEqual(full.slice(0, part!.length));
        if (part!.length < full.length) {
          cut++;
          // Bị cắt thì đoạn đã đủ dài (≥ L) — người gọi luôn tìm thấy điểm cần trong đoạn này
          expect(NavGrid.pathLength(a.x, a.z, part!)).toBeGreaterThanOrEqual(L);
          // và bỏ điểm cuối thì chưa đủ (không trả dư)
          expect(NavGrid.pathLength(a.x, a.z, part!.slice(0, -1))).toBeLessThan(L);
        }
      }
    }
    expect(cut).toBeGreaterThan(20);
  }, 60000);
});
