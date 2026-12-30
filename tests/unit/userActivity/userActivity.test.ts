import { describe, expect, it } from 'vitest';
import { watchActivity } from '../../../src/core/userActivity';

/** Đồng hồ giả + chỗ nhận thao tác giả */
function setup() {
  const clock = { t: 1000 }, target = new EventTarget();
  return { clock, target, idle: watchActivity(target, () => clock.t) };
}

describe('theo dõi người chơi còn thao tác không', () => {
  it('chưa động gì thì tính từ lúc bắt đầu theo dõi', () => {
    const { clock, idle } = setup();
    clock.t += 700;
    expect(idle()).toEqual({ press: 700, any: 700 });
  });

  it.each(['pointerdown', 'pointerup', 'keydown'])('%s tính là bấm', (type) => {
    const { clock, target, idle } = setup();
    clock.t += 2000;
    target.dispatchEvent(new Event(type));
    expect(idle()).toEqual({ press: 0, any: 0 });
    clock.t += 300;
    expect(idle()).toEqual({ press: 300, any: 300 });
  });

  it.each(['pointermove', 'wheel', 'touchmove'])('%s chỉ tính là rê, không phải bấm', (type) => {
    const { clock, target, idle } = setup();
    clock.t += 2000;
    target.dispatchEvent(new Event(type));
    expect(idle()).toEqual({ press: 2000, any: 0 });
  });

  it('việc khác của trang (tải xong ảnh, đổi cỡ) không tính', () => {
    const { clock, target, idle } = setup();
    clock.t += 2000;
    target.dispatchEvent(new Event('resize'));
    target.dispatchEvent(new Event('load'));
    expect(idle()).toEqual({ press: 2000, any: 2000 });
  });
});
