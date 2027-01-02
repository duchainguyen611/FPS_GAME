import { describe, expect, it } from 'vitest';
import { SpectatePick } from '../src/game/spectate';

/** Đội năm người, xếp theo thứ tự trong trận. */
const team = () => Array.from({ length: 5 }, (_, i) => ({ id: i * 10, up: true }));
const alive = (t: { id: number; up: boolean }[]) => t.filter((c) => c.up);

describe('xem đồng đội lúc đã chết', () => {
  it('chuột trái đi lần lượt từng người rồi vòng lại', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>();
    expect(s.of(t, t)).toBe(t[0]);
    for (const i of [1, 2, 3, 4, 0]) expect(s.step(t, t, 1)).toBe(t[i]);
  });

  it('chuột phải quay lại đúng người vừa xem', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>();
    s.of(t, t);
    s.step(t, t, 1); s.step(t, t, 1);
    expect(s.step(t, t, -1)).toBe(t[1]);
    expect(s.step(t, t, -1)).toBe(t[0]);
    expect(s.step(t, t, -1)).toBe(t[4]);
  });

  it('người đã gục thì bỏ qua ở cả hai chiều', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>();
    t[1].up = t[3].up = false;
    expect(s.of(t, alive(t))).toBe(t[0]);
    expect(s.step(t, alive(t), 1)).toBe(t[2]);
    expect(s.step(t, alive(t), 1)).toBe(t[4]);
    expect(s.step(t, alive(t), -1)).toBe(t[2]);
  });

  it('đồng đội khác gục: vẫn ở người đang xem', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>();
    s.of(t, t); s.step(t, t, 1); s.step(t, t, 1);
    t[0].up = false;
    expect(s.of(t, alive(t))).toBe(t[2]);
  });

  it('người đang xem gục: sang người kế tiếp và ở yên đó', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>();
    s.of(t, t); s.step(t, t, 1);
    t[1].up = false;
    expect(s.of(t, alive(t))).toBe(t[2]);
    t[1].up = true;
    expect(s.of(t, alive(t))).toBe(t[2]);
  });

  it('còn một người thì bấm vẫn ở người đó; hết người thì không có ai', () => {
    const t = team(), s = new SpectatePick<(typeof t)[0]>(), one = [t[3]];
    expect(s.step(t, one, 1)).toBe(t[3]);
    expect(s.step(t, one, -1)).toBe(t[3]);
    expect(s.of(t, [])).toBeNull();
  });

  it('chưa xem ai mà bấm chuột phải: bắt đầu từ người cuối', () => {
    const t = team();
    expect(new SpectatePick<(typeof t)[0]>().step(t, t, -1)).toBe(t[4]);
  });
});
