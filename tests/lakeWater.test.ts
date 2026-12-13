import { describe, expect, it } from 'vitest';
import { LAKE, reflFade } from '../src/world/lakeWater';

describe('phản chiếu mặt nước', () => {
  it('fades real reflection in over LAKE.reflect.fade metres instead of switching it on at maxDist', () => {
    // Người dùng báo nhìn xa nước xanh, lại gần đổi màu (2026-12-13): phản chiếu thật bật / tắt đột ngột ở maxDist
    const { maxDist, fade } = LAKE.reflect;
    expect(reflFade(0)).toBe(1);
    expect(reflFade(maxDist - fade)).toBe(1);
    expect(reflFade(maxDist - fade / 2)).toBeCloseTo(0.5);
    expect(reflFade(maxDist)).toBe(0);
    expect(reflFade(maxDist + 10)).toBe(0);
  });

  it('caps the reflection brightness near the fake-sky level so the water does not wash out up close', () => {
    expect(LAKE.reflect.cap).toBeGreaterThan(0.5);
    expect(LAKE.reflect.cap).toBeLessThanOrEqual(1);
  });
});
