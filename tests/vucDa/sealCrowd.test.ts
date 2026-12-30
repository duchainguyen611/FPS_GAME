import { describe, expect, it } from 'vitest';
import type { Breath } from '../../src/game/vucDa/breath';
import { Crowd, SHARE, WEIGHT } from '../../src/game/vucDa/art/crowd';
import { Brush } from '../../src/game/vucDa/art/kit';

/** Người dùng 2026-12-30: hình các ấn không được chồng lên nhau quá nhiều ở góc nhìn thứ nhất. Chạy qua bộ bút thật, đọc độ sáng nó đẩy lên card. */
const DT = 1 / 60;
function bench() {
  const brush = new Brush({ puff() {} } as unknown as Breath); let t = 10; brush.begin(t, DT, false);
  /** Độ sáng của từng vệt sàn vẽ ở khung này, đúng thứ tự vẽ. */
  const lit = () => { const l = (brush as any).decals as { a: Float32Array; n: number }, stride = l.a.length / 144; return Array.from({ length: l.n }, (_, i) => +l.a[i * stride + 11].toFixed(3)); };
  const frame = (n = 1) => { let out: number[] = []; for (let i = 0; i < n; i++) { (brush as any).decals.n = 0; t += DT; brush.begin(t, DT, false); out = lit(); } return out; };
  const paint = (id: string | null, weight: number = WEIGHT.auto, spot: 'me' | 'hit' = 'me', life = 1) => { brush.focus(id, weight, spot); brush.play(life, () => brush.decal('shock', { x: 0, y: 0, z: 0, r: 1, hot: 0xffffff, body: 0xffffff })); brush.focus(null); };
  return { brush, frame, paint };
}
const sum = (v: number[]) => v.reduce((p, q) => p + q, 0);

describe('Vượt ải: nhiều ấn cùng chạy thì chia sáng ở mắt mình', () => {
  it('một ấn chạy một mình thì sáng trọn, y như trước', () => { const b = bench(); b.paint('ward'); expect(b.frame()).toEqual([1]); expect(b.frame(20)).toEqual([1]); });
  it('bảy ấn cùng lúc: đúng một hình sáng trọn, tổng độ sáng dưới một nửa lúc chưa chia, không hình nào mất hẳn', () => {
    const b = bench(), ids = ['ward', 'pearl_shield', 'sun_crest', 'boar_arm', 'dragon_scale', 'padding', 'tether']; for (const id of ids) b.paint(id);
    const k = b.frame(10); expect(k).toHaveLength(7); expect(k.filter((v) => v > 0.99)).toHaveLength(1); expect(sum(k)).toBeLessThan(3.5); expect(Math.min(...k)).toBeGreaterThanOrEqual(SHARE[SHARE.length - 1] - 0.001);
  });
  it('ấn vừa bấm phím sáng nhất dù gọi sau hay trước ấn tự chạy và ấn cộng chỉ số', () => {
    for (const order of [['goat_ice', 'ward', 'padding'], ['padding', 'ward', 'goat_ice']]) { const b = bench(), w: Record<string, number> = { goat_ice: WEIGHT.key, ward: WEIGHT.auto, padding: WEIGHT.stat }; for (const id of order) b.paint(id, w[id]); const k = b.frame(10); expect(k[order.indexOf('goat_ice')]).toBe(1); expect(k[order.indexOf('ward')]).toBeGreaterThan(k[order.indexOf('padding')]); }
  });
  it('hình mới tới thì hình cũ mờ đi từ từ, hình mới tắt thì hình cũ sáng lại', () => {
    const b = bench(); b.paint('pearl_shield', WEIGHT.auto, 'me', 3); b.frame(12); b.paint('ward', WEIGHT.auto, 'me', 0.4); const first = b.frame(); expect(first[0]).toBeGreaterThan(0.9); expect(first[1]).toBe(1);
    expect(b.frame(15)[0]).toBeLessThan(0.72); expect(b.frame(60)).toEqual([expect.closeTo(1, 2)]);
  });
  it('hình ở chỗ đạn trúng không làm mờ hình quanh người, và ngược lại', () => { const b = bench(); b.paint('ward'); b.paint('gamble', WEIGHT.stat, 'hit'); expect(b.frame(5)).toEqual([1, 1]); });
  it('hình của đồng đội, của boss không bị mờ dù mình đang có nhiều ấn chạy', () => { const b = bench(); for (const id of ['ward', 'sun_crest', 'boar_arm']) b.paint(id); b.paint(null); expect(b.frame(10)[3]).toBe(1); });
  it('nhiều lớp của cùng một ấn sáng như nhau; hình gọi thêm từ trong màn diễn vẫn thuộc ấn đó', () => {
    const b = bench(); b.paint('sun_crest'); b.brush.focus('sun_crest'); let once = false; b.brush.play(1, () => { if (!once) { once = true; b.brush.play(1, () => b.brush.decal('sun', { x: 0, y: 0, z: 0, r: 1, hot: 0xffffff, body: 0xffffff })); } }); b.brush.focus(null); b.paint('ward');
    const k = b.frame(20); expect(k).toHaveLength(3); expect(k.filter((v) => v === 1), 'hai lớp của ấn thứ nhất').toHaveLength(2); expect(new Set(k).size).toBe(2);
  });
  it('dọn sân hoặc đồng hồ trận chạy lại từ đầu thì không còn nhớ ấn cũ', () => { const c = new Crowd(); c.enter('ward', WEIGHT.auto, 'me', 100); c.hold('ward', 105); c.step(1, DT); expect(c.enter('pearl_shield', WEIGHT.auto, 'me', 1)).toBe(1); c.clear(); expect(c.share('ward')).toBe(1); });
});
