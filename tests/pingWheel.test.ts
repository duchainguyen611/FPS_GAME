import { describe, expect, it } from 'vitest';
import { PING_WHEEL, wheelDrag, wheelLabel, wheelPick } from '../src/ui/pingWheel';

const far = PING_WHEEL.deadzone + 10;

describe('vòng ping bản đồ lớn', () => {
  it('kéo chưa qua vùng chết thì chưa chọn (thả ra = ping Địch)', () => {
    expect(wheelPick(0, 0)).toBeNull();
    expect(wheelPick(PING_WHEEL.deadzone - 1, 0)).toBeNull();
  });

  it('4 hướng: lên Địch, phải Hỗ trợ tôi, xuống Site clear, trái Đặt bom', () => {
    expect(wheelPick(0, -far)).toBe('enemy');
    expect(wheelPick(far, 0)).toBe('watch');
    expect(wheelPick(0, far)).toBe('help');
    expect(wheelPick(-far, 0)).toBe('mark');
  });

  it('kéo chéo thì theo trục lớn hơn', () => {
    expect(wheelPick(far, -far + 5)).toBe('watch');
    expect(wheelPick(-far + 5, far)).toBe('help');
  });

  it('tay chỉ không đi quá maxDrag nhưng giữ hướng', () => {
    const w = { dx: 0, dy: 0 };
    wheelDrag(w, 500, 0);
    expect(Math.hypot(w.dx, w.dy)).toBeCloseTo(PING_WHEEL.maxDrag);
    expect(wheelPick(w.dx, w.dy)).toBe('watch');
  });

  it('chữ 4 hướng: Cảnh báo, Đang canh, Cần hỗ trợ, Điểm hẹn', () => {
    expect(wheelLabel('enemy')).toBe('Cảnh báo');
    expect(wheelLabel('watch')).toBe('Đang canh');
    expect(wheelLabel('help')).toBe('Cần hỗ trợ');
    expect(wheelLabel('mark')).toBe('Điểm hẹn');
  });
});
