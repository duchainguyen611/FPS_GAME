/** Tải trận theo chế độ (src/game/matchLoad.ts): đúng nhóm file, thanh tiến độ, mạng lỗi và kẹt. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KIND_OF, loadParts, partsOf, type MatchKind } from '../../../src/game/matchLoad';

const audio = { preloadGuns: () => Promise.resolve(), preloadCries: () => Promise.resolve() } as unknown as Parameters<typeof partsOf>[3];
const texts = (kind: MatchKind) => partsOf(kind, 'hue', 'Cung Đình', audio).map((p) => p.text);
/** Nhóm file giả: báo tiến độ và xong khi bài kiểm tra bảo. */
function fake(text: string, mb: number) {
  let on: (k: number) => void = () => {}, done: () => void = () => {}, fail: (e: Error) => void = () => {};
  const run = (cb: (k: number) => void) => { on = cb; return new Promise<void>((r, x) => { done = r; fail = x; }); };
  return { part: { text, mb, run }, to: (k: number) => on(k), done: () => done(), fail: (e: Error) => fail(e) };
}

describe('Mỗi chế độ chỉ tải đồ của mình', () => {
  it('chế độ nào cũng có bản đồ, súng, âm thanh', () => {
    for (const kind of new Set(Object.values(KIND_OF))) expect(texts(kind).slice(0, 3)).toEqual(['Đang tải bản đồ Cung Đình', 'Đang tải súng', 'Đang tải âm thanh']);
  });
  it('quái Đại Dịch chỉ tải ở Đại Dịch, tiếng quái Vượt ải chỉ tải ở Vượt ải', () => {
    const only = (text: string) => [...Object.values(KIND_OF), 'aim' as const].filter((k) => texts(k).includes(text));
    expect(only('Đang tải quái vật')).toEqual(['infection']);
    expect(only('Đang tải tiếng quái vật')).toEqual(['vucda']);
  });
});

describe('Thanh tiến độ', () => {
  afterEach(() => { vi.useRealTimers(); });

  it('chạy theo dung lượng, không lùi, ghi tên nhóm còn nặng nhất', async () => {
    const a = fake('bản đồ', 30), b = fake('súng', 10), seen: [string, number][] = [];
    const all = loadParts([a.part, b.part], (t, k) => seen.push([t, k]));
    a.to(0.5); a.to(0.2); b.to(1); a.done(); b.done();
    await all;
    const ks = seen.map((s) => s[1]);
    expect(seen[0]).toEqual(['bản đồ', 0]);
    expect(ks[1]).toBeCloseTo(15 / 40);
    expect(ks).toEqual([...ks].sort((x, y) => x - y));
    expect(ks.at(-1)).toBe(1);
  });
  it('một nhóm hỏng thì báo lỗi của nhóm đó', async () => {
    const a = fake('bản đồ', 30), b = fake('súng', 10), seen: string[] = [], all = loadParts([a.part, b.part], (t) => seen.push(t));
    b.fail(new Error('Không tải được 3 file'));
    await expect(all).rejects.toThrow('Không tải được 3 file');
    const shown = seen.length;
    a.to(0.8);   // nhóm kia vẫn tải tiếp phía sau: không được ghi đè lời báo lỗi
    expect(seen).toHaveLength(shown);
  });
  it('đứng yên quá lâu thì báo mạng chậm; còn nhích thì vẫn chờ', async () => {
    vi.useFakeTimers();
    const a = fake('bản đồ', 30), all = loadParts([a.part], () => {}, 5000), failed = vi.fn();
    all.catch(failed);
    for (let i = 1; i <= 4; i++) { await vi.advanceTimersByTimeAsync(4000); a.to(i / 10); }
    expect(failed).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(6000);
    expect(failed).toHaveBeenCalledOnce();
    expect(failed.mock.calls[0][0].message).toBe('Mạng đang quá chậm');
  });
});
