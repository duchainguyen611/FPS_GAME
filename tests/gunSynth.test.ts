import { describe, expect, it } from 'vitest';
import { impactLayers, reloadLayers, reloadOptsFor } from '../src/audio/gunSynth';
import { WEAPONS } from '../src/game/weapons';

const mid = () => 0.5;

describe('gunSynth', () => {
  it('nạp đạn có rút băng, lắp băng, kéo khóa nòng theo thứ tự', () => {
    const L = reloadLayers(mid);
    expect(L.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < L.length; i++) expect(L[i].at).toBeGreaterThanOrEqual(L[i - 1].at);
  });

  it('nạp đạn giãn theo thời gian nạp', () => {
    const last = (d: number) => Math.max(...reloadLayers(mid, { style: 'rifle', duration: d }).map((l) => l.at));
    expect(last(3)).toBeCloseTo(last(1.5) * 2);
  });

  it('kiểu nạp chọn đúng theo súng', () => {
    expect(reloadOptsFor(WEAPONS.nova, 3)).toMatchObject({ style: 'shell', shells: 3 });
    expect(reloadOptsFor(WEAPONS.awp).style).toBe('bolt');
    expect(reloadOptsFor(WEAPONS.glock18).style).toBe('pistol');
    expect(reloadOptsFor(WEAPONS.m249).style).toBe('box');
    expect(reloadOptsFor(WEAPONS.ak47)).toMatchObject({ style: 'rifle', duration: WEAPONS.ak47.reloadTime });
  });

  it('shotgun nạp từng viên: mỗi viên một tiếng tách, cách đúng thời gian mỗi viên', () => {
    const L = reloadLayers(mid, { style: 'shell', shells: 3, shellTime: 0.5 });
    const clicks = L.filter((l) => l.type === 'noise' && l.freq > 2000 && l.q === 4);
    expect(clicks.length).toBe(3);
    expect(clicks[1].at - clicks[0].at).toBeCloseTo(0.5);
  });

  it('súng ngắn khác súng trường; sniper có kéo khóa nòng nhiều tiếng hơn', () => {
    expect(reloadLayers(mid, { style: 'pistol' })).not.toEqual(reloadLayers(mid, { style: 'rifle' }));
    expect(reloadLayers(mid, { style: 'bolt' }).length).toBeGreaterThan(reloadLayers(mid, { style: 'rifle' }).length);
  });

  it('đạn trúng kim loại có tiếng ngân dài, vật liệu lạ dùng tiếng cũ', () => {
    const metal = impactLayers('car', mid);
    expect(metal.some((l) => l.type === 'tone' && l.dur >= 0.2)).toBe(true);
    expect(impactLayers(undefined, mid)).toEqual([{ type: 'noise', at: 0, dur: 0.05, freq: 2200, q: 2, gain: 0.25, filter: 'bandpass' }]);
    expect(impactLayers('wood', mid)).not.toEqual(impactLayers('wall', mid));
  });
});
