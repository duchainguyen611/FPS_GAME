import { describe, expect, it } from 'vitest';
import { BLASTS, Blasts, type BlastKind } from '../../../src/game/blastFx';
import type { GasFx } from '../../../src/game/gasFx';

/** Bộ vẽ giả: chỉ ghi lại chỗ và cỡ từng mảnh của khung đang vẽ. */
function fakeGas() {
  const seen: { kind: string; x: number; r: number; a: number }[] = [];
  const add = (kind: string) => (x: number, _y: number, _z: number, r: number, _c: unknown, a: number) => { seen.push({ kind, x, r, a }); };
  return { seen, gas: { lite: false, calm: false, sunAt: () => 1, puff: add('puff'), glow: add('glow'), ground: add('ground'), flame: () => {}, streak: (x: number) => { seen.push({ kind: 'streak', x, r: 0, a: 1 }); } } as unknown as GasFx };
}
const run = (b: Blasts, s: number) => { for (let i = 0; i < Math.round(s * 60); i++) b.update(1 / 60); };

describe('Hiệu ứng nổ (blastFx)', () => {
  it('lựu nổ: khói tan trong 2 giây để không che tầm nhìn, chỉ còn vệt cháy trên nền', () => {
    const { seen, gas } = fakeGas(), b = new Blasts(gas);
    b.spawn('he', 0, 0.1, 0, 0); run(b, 0.2); expect(seen.some((p) => p.kind === 'puff')).toBe(true);
    run(b, 1.8); seen.length = 0; run(b, 1 / 60);
    expect(seen.filter((p) => p.kind !== 'ground')).toEqual([]); expect(seen.some((p) => p.kind === 'ground')).toBe(true);
  });

  it('không mảnh khói, tia lửa nào có tâm chui qua bức tường cách 2 m', () => {
    for (const kind of Object.keys(BLASTS) as BlastKind[]) {
      const { seen, gas } = fakeGas(), b = new Blasts(gas), wall = 2;
      b.reach = (x, _y, _z, dx, _dy, _dz, max) => (dx > 1e-6 ? Math.min(max, (wall - x) / dx) : max);
      b.spawn(kind, 0, 0.1, 0, 0); run(b, 3);
      expect(Math.max(0, ...seen.filter((p) => p.kind !== 'ground').map((p) => p.x)), kind).toBeLessThan(wall + 0.05);
    }
  });

  it('nổ giữa không trung thì không để vệt cháy; `clear` xoá sạch', () => {
    const { seen, gas } = fakeGas(), b = new Blasts(gas);
    b.spawn('he', 0, 9, 0, 0); run(b, 0.1); expect(seen.some((p) => p.kind === 'ground')).toBe(false);
    b.spawn('bomb', 0, 0.1, 0, 0); b.clear(); seen.length = 0; run(b, 0.1); expect(seen).toEqual([]);
  });
});
