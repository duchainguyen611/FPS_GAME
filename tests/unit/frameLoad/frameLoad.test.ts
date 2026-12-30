import { describe, expect, it } from 'vitest';
import { FrameLoad, isWeakGpu, LOAD } from '../../../src/game/frameLoad';

/** Chạy `seconds` giây với khung dài `ms(scale, perf)`, phần CPU `cpu`; trả trạng thái cuối và số lần đổi độ phân giải. */
function play(load: FrameLoad, seconds: number, ms: (scale: number, perf: number) => number, cpu: number, { low = false, perf = 0, from = 0 } = {}) {
  let now = from, changes = 0, least = load.scale;
  while (now < from + seconds * 1000) {
    const frame = ms(load.scale, perf);
    now += frame;
    const act = load.step(frame / 1000, cpu, now, low, perf);
    if (act && 'perf' in act) perf = act.perf;
    if (act && 'scale' in act) { changes++; least = Math.min(least, act.scale); }
  }
  return { perf, changes, least, now };
}

describe('FrameLoad', () => {
  it('leaves a smooth game alone', () => {
    expect(play(new FrameLoad(), 60, () => 16, 5)).toMatchObject({ perf: 0, changes: 0 });
  });

  it('lowers the resolution on Low for a slow card, down to the Low floor, without touching effects', () => {
    const load = new FrameLoad();
    const end = play(load, 20, (scale) => 40 * scale * scale, 6, { low: true });
    expect(load.scale).toBeLessThan(0.75);
    expect(end.least).toBeGreaterThanOrEqual(LOAD.minScaleLow);
    expect(end.perf).toBe(0);
  });

  it('keeps the picture sharp and drops effects when the CPU is the bottleneck', () => {
    const load = new FrameLoad();
    const end = play(load, 30, () => 26, 24);
    expect(end.changes).toBe(0);
    expect(end.perf).toBe(LOAD.maxPerf);
  });

  it('gives the resolution back when lowering it did not help', () => {
    const load = new FrameLoad();
    const end = play(load, 30, () => 33, 6, { low: true });
    expect(end.least).toBe(LOAD.minScaleLow);
    expect(load.scale).toBe(1);
  });

  it('raises the resolution again once the game is smooth', () => {
    const load = new FrameLoad();
    const slow = play(load, 8, (scale) => 30 * scale, 6, { low: true });
    expect(load.scale).toBeLessThan(1);
    play(load, 90, () => 14, 6, { low: true, from: slow.now });
    expect(load.scale).toBe(1);
  });
});

describe('isWeakGpu', () => {
  it.each(['Intel(R) UHD Graphics 620', 'Intel(R) Iris(R) Xe Graphics', 'Intel(R) HD Graphics 4000', 'AMD Radeon(TM) Graphics', 'NVIDIA GeForce MX150', 'NVIDIA GeForce GT 730',
    'NVIDIA GeForce 940MX', 'AMD Radeon HD 7700 Series', 'AMD Radeon(TM) R5 M330', 'Microsoft Basic Render Driver'])('treats %s as weak', (name) => expect(isWeakGpu(name)).toBe(true));
  it.each(['NVIDIA GeForce RTX 3060', 'NVIDIA GeForce GTX 1650', 'NVIDIA GeForce GTX 750 Ti', 'AMD Radeon RX 6600', 'Intel(R) Arc(TM) A750 Graphics', ''])('treats %s as capable', (name) => expect(isWeakGpu(name)).toBe(false));
});
