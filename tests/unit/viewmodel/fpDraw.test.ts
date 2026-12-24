import { describe, expect, it } from 'vitest';
import { DRAW_STYLES, drawOffset, drawStyleFor } from '../../../src/game/fpDraw';

describe('fpDraw — lớp rút dao', () => {
  it('về 0 lúc bắt đầu và lúc rút xong (không giật hình)', () => {
    for (const p of [0, 0.999, 1]) for (const v of Object.values(drawOffset(DRAW_STYLES.knife, p))) expect(Math.abs(v)).toBeLessThan(1e-3);
  });
  it('liên tục: hai mẫu cách 1/240 tiến độ không nhảy lớn', () => {
    let prev = drawOffset(DRAW_STYLES.knife, 0);
    for (let i = 1; i <= 240; i++) {
      const o = drawOffset(DRAW_STYLES.knife, i / 240);
      expect(Math.abs(o.rz - prev.rz)).toBeLessThan(0.25);
      expect(Math.abs(o.y - prev.y)).toBeLessThan(0.03);
      prev = o;
    }
  });
  it('chỉ dao có lớp rút; súng / lựu / bom theo clip gốc', () => {
    expect(drawStyleFor('dao', 'knife')).toBe(DRAW_STYLES.knife);
    expect(drawStyleFor('ak47', 'rifle')).toBeNull();
    expect(drawStyleFor('glock18', 'pistol')).toBeNull();
    expect(drawStyleFor('he', 'grenade')).toBeNull();
    expect(drawStyleFor('bom', 'bomb')).toBeNull();
  });
});
