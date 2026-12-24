import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { KIT_STEPS, PLANT_KEYS, cutPose, keyPos, kitPose, plantPose } from '../../../src/game/fpBombHands';

const STEPS = 3000;
const frames = () => Array.from({ length: STEPS + 1 }, (_, i) => { const k = new THREE.Vector3(); return { p: i / STEPS, k, f: plantPose(i / STEPS, k) }; });

describe('nhịp đặt bom (plantPose)', () => {
  it('bắt đầu ở tư thế cầm, kết thúc buông bom với đủ chữ số', () => {
    const a = plantPose(0, new THREE.Vector3()), b = plantPose(1, new THREE.Vector3());
    expect(a).toMatchObject({ down: 0, reach: 0, press: 0, lift: 0, digits: 0 });
    expect(b.down).toBeCloseTo(1);
    expect(b.lift).toBeCloseTo(1);
    expect(b.digits).toBe(PLANT_KEYS.length);
  });
  it('mỗi chữ số đúng một lần ấn chạm đáy, đèn sáng đúng lúc ấn', () => {
    let presses = 0, wasDown = false, lastDigits = 0;
    for (const { f } of frames()) {
      const down = f.press > 0.99;
      if (down && !wasDown) presses++;
      wasDown = down;
      expect(f.digits).toBeGreaterThanOrEqual(lastDigits);
      lastDigits = f.digits;
    }
    expect(presses).toBe(PLANT_KEYS.length);
  });
  it('không giật: mọi đại lượng đổi ít giữa hai khung liền nhau (đặt 3 s, 60 khung/s)', () => {
    // 3 s ở 60 khung/s = 180 khung → bước p = 1/180; so từng cặp khung 60 Hz
    const lim = { down: 0.15, reach: 0.25, press: 0.6, lift: 0.25 };
    const fs = frames();
    const stride = Math.round(STEPS / 180);
    for (let i = stride; i < fs.length; i += stride) {
      const a = fs[i - stride], b = fs[i];
      for (const k of Object.keys(lim) as (keyof typeof lim)[]) expect(Math.abs(b.f[k] - a.f[k])).toBeLessThan(lim[k]);
      expect(b.k.distanceTo(a.k)).toBeLessThan(0.02);
    }
  });
  it('lúc ấn, đầu ngón nằm đúng trên phím của chữ số đó (không rê giữa chừng)', () => {
    const want = new THREE.Vector3();
    for (const { f, k } of frames()) {
      if (f.press < 0.5 || f.lift > 0) continue;
      const hit = PLANT_KEYS.some((key) => keyPos(key, want).distanceTo(k) < 1e-6);
      expect(hit).toBe(true);
    }
  });
});

describe('nhịp cắt dây (cutPose)', () => {
  it('hàm mở khi đưa tới, khép hẳn lúc dây đứt (85%), mở lại ở cuối', () => {
    expect(cutPose(0.1).open).toBeCloseTo(0.35);
    expect(cutPose(0.85).open).toBeCloseTo(0);
    expect(cutPose(0.85).squeeze).toBe(1);
    expect(cutPose(0.999).open).toBeGreaterThan(0.3);
  });
  it('liên tục, không giật', () => {
    let prev = cutPose(0);
    for (let i = 1; i <= 1000; i++) {
      const c = cutPose(i / 1000);
      expect(Math.abs(c.open - prev.open)).toBeLessThan(0.03);
      expect(Math.abs(c.roll - prev.roll)).toBeLessThan(0.03);
      expect(Math.abs(c.tug - prev.tug)).toBeLessThan(0.002);
      prev = c;
    }
  });
});

describe('nhịp bộ gỡ bom (kitPose)', () => {
  it('mỗi bước (đèn) ấn nút đúng một lần', () => {
    let n = 0, was = false;
    for (let i = 0; i <= 5000; i++) { const d = kitPose(i / 5000).thumb > 0.99; if (d && !was) n++; was = d; }
    expect(n).toBe(KIT_STEPS);
  });
  it('liên tục, không giật; đầu và cuối đứng yên', () => {
    expect(kitPose(0)).toEqual({ thumb: 0, roll: 0, push: 0 });
    expect(kitPose(1)).toEqual({ thumb: 0, roll: 0, push: 0 });
    // gỡ 5 s, 60 khung/s, phần thao tác 86% → bước work ≈ 1/258
    let prev = kitPose(0);
    for (let i = 1; i <= 258; i++) {
      const c = kitPose(i / 258);
      expect(Math.abs(c.thumb - prev.thumb)).toBeLessThan(0.5);
      expect(Math.abs(c.roll - prev.roll)).toBeLessThan(0.03);
      prev = c;
    }
  });
});
