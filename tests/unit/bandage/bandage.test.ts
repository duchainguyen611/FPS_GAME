import { describe, expect, it } from 'vitest';
import { CLOTH_MAX, clothLayers } from '../../../src/audio/bandageSynth';
import { BANDAGE, BANDAGE_BEATS, BandageClock, bandagePose, wrapCount, wrapGeometry, wrapRadius } from '../../../src/game/fpBandage';
import { RULES } from '../../../src/game/vucDa/config';

const T = RULES.medkit.time, STEPS = 300, at = (i: number) => bandagePose(i / STEPS), DT = 1 / 60;

describe('Động tác tự băng bó', () => {
  it('trọn trong thời gian của luật: đầu và cuối súng ở chỗ thường, hai tay khuất', () => {
    for (const f of [at(0), at(STEPS)]) { expect(f.stow).toBeCloseTo(0, 5); expect(f.sink).toBeCloseTo(1, 5); }
    expect(bandagePose(0.5)).toMatchObject({ stow: 1, sink: 0 });
  });
  it('liền mạch: không nhịp nào nhảy, băng chỉ quấn thêm chứ không tháo ra, đủ số vòng', () => {
    for (let i = 1; i <= STEPS; i++) {
      const a = at(i - 1), b = at(i);
      for (const k of ['stow', 'sink', 'tug'] as const) expect(Math.abs(b[k] - a[k]), `${k} ở ${i}`).toBeLessThan(0.09);
      expect(b.turns).toBeGreaterThanOrEqual(a.turns); expect(b.turns - a.turns).toBeLessThan(0.03);
    }
    expect(at(STEPS).turns).toBeCloseTo(BANDAGE.turns, 5);
  });
  it('hai tay chỉ hiện khi súng gần cất xong, và khuất trước khi súng lên lại hẳn', () => {
    for (let i = 0; i <= STEPS; i++) { const f = at(i); if (f.sink < 0.9) expect(f.stow, `${i}`).toBeGreaterThan(0.6); }
  });
  it('bị ngắt giữa chừng: tay rút xuống mềm rồi súng mới lên, dưới nửa giây', () => {
    const c = new BandageClock(); let t = 0;
    for (; t < T / 2; t += DT) c.step(T, t, DT);
    expect(c.sink).toBe(0); expect(c.stow).toBe(1);
    let n = 0, sink = c.sink;
    while (c.step(-1, t, DT)) { expect(c.sink - sink).toBeLessThan(0.12); if (c.sink < 0.6) expect(c.stow).toBe(1); sink = c.sink; t += DT; n++; }
    expect(c.sink).toBe(1); expect(c.stow).toBe(0); expect(n * DT).toBeGreaterThan(0.2); expect(n * DT).toBeLessThan(0.5);
  });
  it('máy khách nhận lại mốc mỗi gói tin, lệch vài mili giây: động tác không giật lùi', () => {
    const c = new BandageClock(); let last = 0;
    for (let i = 0, t = 0; t < T * 0.8; t += DT, i++) { c.step(T + (i % 3 - 1) * 0.02, t, DT); expect(c.f.turns).toBeGreaterThanOrEqual(last); last = c.f.turns; }
    expect(last).toBeGreaterThan(1);
  });
  it('dải băng ôm ngoài cẳng tay, vòng sau nằm ngoài vòng trước, số mặt hiện dần theo số vòng', () => {
    const sec = [0.05, 0.05, 0.045] as const, g = wrapGeometry(() => sec, 0, 2, 0, -0.08), p = g.getAttribute('position');
    expect(g.getIndex()!.count).toBe(wrapCount(2)); expect(wrapCount(1) * 2).toBe(wrapCount(2)); expect(wrapCount(0)).toBe(0);
    for (const a of [0, 0.7, 1.6, 2.4, 3.1]) expect(wrapRadius(sec, a)).toBeGreaterThan(0.044);
    let min = 9; for (let i = 0; i < p.count; i++) min = Math.min(min, Math.hypot(p.getX(i), p.getZ(i)));
    expect(min).toBeGreaterThan(0.038);   // mép băng gấp xuống sát tay, không đâm qua trục
  });
});

describe('Tiếng tự băng bó', () => {
  it('xé băng trước, sột soạt theo vòng quấn, kéo chặt sau cùng, tất cả nằm trong lúc băng', () => {
    const k = BANDAGE_BEATS.map((b) => b.k); expect(k[0]).toBe('tear'); expect(k.at(-1)).toBe('cinch'); expect(k.filter((v) => v === 'rub').length).toBeGreaterThanOrEqual(3);
    for (const l of clothLayers(BANDAGE_BEATS, T, () => 0.5)) { expect(l.at).toBeGreaterThanOrEqual(0); expect(l.at + l.dur).toBeLessThanOrEqual(T); }
  });
  it('nhỏ và vào êm nên không rè: cộng mọi lớp cùng lúc vẫn dưới mức trần', () => {
    for (const r of [0, 0.5, 1]) { const l = clothLayers(BANDAGE_BEATS, T, () => r); for (const q of l) expect(q.attack).toBeGreaterThanOrEqual(0.008); for (let t = 0; t < T; t += 0.005) expect(l.reduce((s, q) => s + (t >= q.at && t < q.at + q.dur ? q.gain * Math.min(1, (t - q.at) / q.attack) * (1 - Math.max(0, t - q.at - q.attack) / (q.dur - q.attack)) : 0), 0)).toBeLessThan(CLOTH_MAX); }
  });
});
