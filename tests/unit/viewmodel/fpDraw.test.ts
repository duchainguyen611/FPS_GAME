import { describe, expect, it } from 'vitest';
import { DRAW_STYLES, drawOffset, drawStyleFor } from '../../../src/game/fpDraw';

describe('fpDraw — lớp rút súng', () => {
  it('mọi kiểu về 0 lúc bắt đầu và lúc rút xong (không giật hình)', () => {
    for (const s of Object.values(DRAW_STYLES)) {
      for (const p of [0, 0.999, 1]) for (const v of Object.values(drawOffset(s, p))) expect(Math.abs(v)).toBeLessThan(1e-3);
    }
  });
  it('liên tục: hai mẫu cách 1/240 tiến độ không nhảy lớn', () => {
    for (const s of Object.values(DRAW_STYLES)) {
      let prev = drawOffset(s, 0);
      for (let i = 1; i <= 240; i++) {
        const o = drawOffset(s, i / 240);
        expect(Math.abs(o.rz - prev.rz)).toBeLessThan(0.25);
        expect(Math.abs(o.y - prev.y)).toBeLessThan(0.03);
        prev = o;
      }
    }
  });
  it('chọn kiểu theo súng', () => {
    expect(drawStyleFor('ak47', 'rifle')).toBe(DRAW_STYLES.akStyle);
    expect(drawStyleFor('nova', 'shotgun')).toBe(DRAW_STYLES.shotgunRaise);
    expect(drawStyleFor('he', 'grenade')).toBeNull();
  });
});
