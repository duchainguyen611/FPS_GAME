import { describe, expect, it } from 'vitest';
import { DRAW_STYLES, drawOffset, drawStyleFor } from '../../../src/game/fpDraw';
import { WEAPONS } from '../../../src/game/weapons';

/**
 * Rút súng mượt ở 60 Hz (yêu cầu "tay mềm mại như video"): mỗi khung 1/60 s của drawTime thật, lớp rút không xoay quá
 * MAX_ROT rad và không dời quá MAX_POS m. Chỉ xét các kiểu CS2 (noSpin) — dao / AWP giữ kiểu cũ có chủ ý.
 */
const MAX_ROT = 0.25, MAX_POS = 0.035;
describe('fpDraw — mượt ở 60 Hz', () => {
  it('không khung nào xoay / dời quá ngưỡng', () => {
    for (const def of Object.values(WEAPONS) as { id: string; kind: string; drawTime: number }[]) {
      const s = drawStyleFor(def.id, def.kind);
      if (!s?.noSpin || !(def.drawTime > 0)) continue;
      const n = Math.round(def.drawTime * 60);
      let prev = drawOffset(s, 0), worstR = 0, worstP = 0;
      for (let i = 1; i <= n; i++) {
        const o = drawOffset(s, i / n);
        worstR = Math.max(worstR, Math.hypot(o.rx - prev.rx, o.ry - prev.ry, o.rz - prev.rz));
        worstP = Math.max(worstP, Math.hypot(o.x - prev.x, o.y - prev.y, o.z - prev.z));
        prev = o;
      }
      expect(worstR, `${def.id} xoay/khung`).toBeLessThan(MAX_ROT);
      expect(worstP, `${def.id} dời/khung`).toBeLessThan(MAX_POS);
    }
  });
  it('có kiểu CS2 cho mọi súng trừ AWP', () => {
    expect(Object.values(DRAW_STYLES).filter((s) => s.noSpin).length).toBeGreaterThan(20);
  });
});
