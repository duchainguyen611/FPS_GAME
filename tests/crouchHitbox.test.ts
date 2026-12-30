import { describe, expect, it } from 'vitest';
import { Character, HIT_ZONES, headCenterY } from '../src/game/character';

// Số đo CrouchIdle trên mô hình GLB (scripts/head-hitbox-shots.mjs, 2026-12-19): cổ ≈1,16 m, đỉnh đầu ≈1,47 m, xương Head ≈1,24 m.
const CROUCH_NECK = 1.16, CROUCH_TOP = 1.47, CROUCH_HEAD_BONE = 1.24;

function make(crouch: number) {
  const c = new Character('Test', 'blue', false, 1);
  c.pos.set(2, 0.5, -3);
  c.crouchAmt = crouch;
  return c;
}
const head = (c: Character) => c.hitboxes().find((h) => h.group === 'head')!.box;

describe('hộp trúng đạn khi ngồi', () => {
  it('đứng: nóc hộp đầu bao đỉnh đầu Idle đo được (1,825 m)', () => {
    const c = make(0);
    expect(c.hitboxes().map((h) => [h.group, +(h.box.minY - 0.5).toFixed(3), +(h.box.maxY - 0.5).toFixed(3)])).toEqual([
      ['head', 1.5, 1.86], ['chest', 1.08, 1.5], ['stomach', 0.82, 1.08], ['legs', 0, 0.82],
    ]);
    expect(head(c).maxX - head(c).minX).toBeCloseTo(0.28);
  });
  it('ngồi hẳn: hộp đầu bao đầu đo được', () => {
    const b = head(make(1));
    expect(b.minY - 0.5).toBeGreaterThanOrEqual(CROUCH_NECK);
    expect(b.minY - 0.5).toBeLessThan(CROUCH_HEAD_BONE);
    expect(b.maxY - 0.5).toBeGreaterThanOrEqual(CROUCH_TOP);
  });
  it('đang chuyển tư thế: nội suy liền, các vùng nối nhau không hở', () => {
    let prev = head(make(0)).maxY;
    for (let k = 0.1; k <= 1.0001; k += 0.1) {
      const hb = make(k).hitboxes();
      expect(hb[0].box.maxY).toBeLessThan(prev);
      prev = hb[0].box.maxY;
      for (let i = 0; i < hb.length - 1; i++) expect(hb[i].box.minY).toBeCloseTo(hb[i + 1].box.maxY);
    }
  });
  it('đặc nhiệm và khủng bố có vùng trúng đạn giống hệt nhau (đứng, ngồi)', () => {
    for (const k of [0, 0.5, 1]) {
      const [a, b] = (['blue', 'orange'] as const).map((team) => {
        const c = new Character('Test', team, false, 1);
        c.prepareRound(team === 'blue' ? 'defend' : 'attack', false);
        c.pos.set(2, 0.5, -3);
        c.crouchAmt = k;
        return c.hitboxes();
      });
      expect(a).toEqual(b);
    }
  });
  it('headCenterY khớp tâm hộp đầu', () => {
    for (const k of [0, 0.5, 1]) {
      const b = head(make(k));
      expect(headCenterY(k) + 0.5).toBeCloseTo((b.minY + b.maxY) / 2);
    }
    expect(HIT_ZONES).toHaveLength(4);
  });
});
