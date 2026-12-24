import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import '../../../src/game/fpReloadIndex';
import { reloadStyleOf, type ReloadSample } from '../../../src/game/fpReloadApi';
import { P90_T, R8_CYL, R8_T, r8Open, sampleP90, sampleR8 } from '../../../src/game/fpReloadHeld';

const N = 400;
const us = Array.from({ length: N + 1 }, (_, i) => i / N);
const part = (s: ReloadSample, name: string) => s.parts!.find((p) => p.name === name)!;
const posOf = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
const handM = (s: ReloadSample) => new THREE.Matrix4().compose(s.leftTarget!.pos, s.leftTarget!.quat!, new THREE.Vector3(1, 1, 1));

describe('nạp P90 / R8 (vật luôn trong tay)', () => {
  it('hai khẩu dùng động tác mới thay clip gốc, súng khác giữ nguyên', () => {
    expect(reloadStyleOf('p90')?.held).toBe(true);
    expect(reloadStyleOf('r8')?.held).toBe(true);
    for (const id of ['ak47', 'deagle', 'mp7', 'nova']) expect(reloadStyleOf(id)?.held).toBeFalsy();
  });

  it.each([['Magazine', sampleP90, 0.18, 0.62], ['R8Loader', (u: number) => sampleR8(u), 0.45, 0.67]] as const)('%s: lúc cầm, vật ở đúng một chỗ trong bàn tay', (name, sample, a, b) => {
    let first: THREE.Vector3 | null = null;
    for (const u of us) {
      if (u < a || u > b) continue;
      const s = sample(u), rel = posOf(handM(s).invert().multiply(part(s, name).m));
      first ??= rel;
      expect(rel.distanceTo(first)).toBeLessThan(1e-4);
    }
  });

  it.each([['p90', sampleP90], ['r8', (u: number) => sampleR8(u)]] as const)('%s: tay trái đi liền mạch, bắt đầu và kết thúc ở chỗ cầm', (_id, sample) => {
    expect(sample(0).leftTarget).toBeNull();
    expect(sample(1).leftTarget).toBeNull();
    let last: THREE.Vector3 | null = null;
    for (const u of us) {
      const t = sample(u).leftTarget;
      if (t && last) expect(t.pos.distanceTo(last), `u=${u}`).toBeLessThan(0.02);   // ≤ 2 cm mỗi 1/400 lượt
      last = t ? t.pos : null;
    }
  });

  it('P90: băng nằm trong ổ ở đầu và cuối, đổi băng lúc khuất khung hình', () => {
    const rest = posOf(part(sampleP90(0), 'Magazine').m);
    expect(posOf(part(sampleP90(1), 'Magazine').m).distanceTo(rest)).toBeLessThan(1e-6);
    expect(posOf(part(sampleP90(P90_T.seat), 'Magazine').m).distanceTo(rest)).toBeLessThan(1e-6);
    expect(part(sampleP90((P90_T.gone + P90_T.fresh) / 2), 'Magazine').visible).toBe(false);
    for (const u of [P90_T.gone - 0.001, P90_T.fresh]) expect(posOf(part(sampleP90(u), 'Magazine').m).y).toBeLessThan(rest.y - 0.2);
    // Băng không chìm vào thân súng (nóc thân ở dưới tâm băng 9 mm)
    for (const u of us) if (Math.abs(posOf(part(sampleP90(u), 'Magazine').m).x) < 0.03) expect(posOf(part(sampleP90(u), 'Magazine').m).y).toBeGreaterThan(rest.y - 1e-4);
  });

  it('R8: ổ mở trước khi vỏ rơi, vỏ rơi trước khi tra đạn, tra xong mới đóng ổ', () => {
    expect(r8Open(R8_T.push[0])).toBe(1);
    expect(r8Open(R8_T.fresh)).toBe(1);
    expect(r8Open(1)).toBe(0);
    expect(R8_T.push[1]).toBeLessThan(R8_T.load[0]);
    expect(R8_T.release).toBeLessThan(R8_T.close[0]);
    expect(posOf(part(sampleR8(0), 'Cylinder').m).toArray()).toEqual([...R8_CYL.closed]);
    expect(part(sampleR8(0.5), 'R8Spent').visible).toBe(false);
    expect(part(sampleR8(R8_T.close[0]), 'R8Rounds').visible).toBe(true);
    // Hết nạp: không còn vật phụ nào hiện
    for (const n of ['R8Crane', 'R8Spent', 'R8Rounds', 'R8Loader']) expect(part(sampleR8(1), n).visible).toBe(false);
  });
});
