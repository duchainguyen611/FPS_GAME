import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { SHELL_ANGLES, sampleHeavy, phaseOf, evalKeys, HEAVY_SCRIPTS, boxAt, applyBox, BOX } from '../../../src/game/fpReloadHeavy';
import { reloadStyleOf } from '../../../src/game/fpReloadApi';

const box = new THREE.Box3(new THREE.Vector3(-0.03, -0.1, -0.8), new THREE.Vector3(0.03, 0.06, 0.15));
const DUR = { nova: 0.5, xm1014: 0.45, sawedoff: 0.55, mag7: 2.5, awp: 3.7, ssg08: 2.9, g3sg1: 3.1, scar20: 3.1, m249: 5.7, negev: 5.0 } as Record<string, number>;

describe('fpReloadHeavy', () => {
  it('đăng ký đủ 10 khẩu', () => {
    for (const w of Object.keys(DUR)) expect(reloadStyleOf(w)).toBeDefined();
  });
  it('kịch bản có mốc tăng dần, mở đầu 0 kết thúc 1', () => {
    for (const keys of Object.values(HEAVY_SCRIPTS)) {
      expect(keys[0].at).toBe(0); expect(keys[keys.length - 1].at).toBe(1);
      for (let i = 1; i < keys.length; i++) expect(keys[i].at).toBeGreaterThan(keys[i - 1].at);
    }
  });
  it('băng/hộp: đầu và cuối súng về tư thế gốc; style không đè băng (FpHands.swapMag lo)', () => {
    for (const w of ['mag7', 'awp', 'ssg08', 'g3sg1', 'scar20', 'm249', 'negev']) {
      for (const t of [0, DUR[w]]) {
        const s = sampleHeavy(w, t, DUR[w], box);
        expect(s.gunOffset!.length()).toBeLessThan(1e-3);
        expect(s.leftTarget ?? null).toBeNull();
      }
      expect(sampleHeavy(w, DUR[w] * 0.3, DUR[w], box).magPos).toBeUndefined();
    }
  });
  it('pha đổi băng: súng nâng lên (ổ băng vào khung), không dùng tay trái', () => {
    for (const w of ['mag7', 'awp', 'g3sg1', 'm249']) {
      for (const f of [0.2, 0.35, 0.5]) {
        const s = sampleHeavy(w, DUR[w] * f, DUR[w], box);
        expect(s.gunOffset!.y).toBeGreaterThan(0.02);
        expect(s.leftTarget ?? null).toBeNull();
      }
    }
  });
  it('shotgun ống: pha lặp theo từng viên, kẹp viên giữa lượt', () => {
    expect(phaseOf('nova', 0.75, 0.5)).toBeCloseTo(0.5);
    expect(phaseOf('awp', 10, 3.7)).toBe(1);
    const s = sampleHeavy('nova', 0.5 * 2 + 0.25, 0.5, box);
    expect(s.leftHand).toBe('pinch');
    expect(s.magPos ?? null).toBeNull();
  });
  it('AWP: tay phải lên cần khoá rồi trả về', () => {
    expect(sampleHeavy('awp', 3.7 * 0.86, 3.7, box).rightTarget!.w).toBe(1);
    expect(sampleHeavy('awp', 3.7, 3.7, box).rightTarget ?? null).toBeNull();
  });
  it('giá trị liên tục (không nhảy lớn giữa hai khung 1/60 s)', () => {
    for (const [w, d] of Object.entries(DUR)) {
      let prev = sampleHeavy(w, 0, d, box).gunOffset!.clone();
      for (let t = 1 / 60; t < (w === 'nova' || w === 'xm1014' || w === 'sawedoff' ? d * 0.999 : d); t += 1 / 60) {
        const g = sampleHeavy(w, t, d, box).gunOffset!;
        expect(g.distanceTo(prev), w + '@' + (t / d).toFixed(3)).toBeLessThan(0.03);
        prev = g.clone();
      }
    }
  });
  it('MAG-7: tay phải rời báng (chỗ cắm băng) suốt lúc rút và cắm băng, về báng ở cuối', () => {
    for (const f of [0.2, 0.6]) expect(sampleHeavy('mag7', DUR.mag7 * f, DUR.mag7, box).rightTarget!.w).toBe(1);
    expect(sampleHeavy('mag7', DUR.mag7, DUR.mag7, box).rightTarget ?? null).toBeNull();
  });
  it('mốc kịch bản tăng dần ở mọi khẩu (byTime)', () => {
    for (const k of Object.values(HEAVY_SCRIPTS)) for (let i = 1; i < k.length; i++) expect(k[i].at).toBeGreaterThan(k[i - 1].at);
  });
  it('xoay súng mượt: < 0.12 rad mỗi khung 1/60 s', () => {
    for (const [w, d] of Object.entries(DUR)) {
      let prev = sampleHeavy(w, 0, d, box).gunRot!.clone();
      for (let t = 1 / 60; t < d * 0.999; t += 1 / 60) {
        const r = sampleHeavy(w, t, d, box).gunRot!;
        expect(Math.max(Math.abs(r.x - prev.x), Math.abs(r.y - prev.y), Math.abs(r.z - prev.z))).toBeLessThan(0.12);
        prev = r.clone();
      }
    }
  });
  it('hộp đạn súng máy: hạ ra khỏi khung, ẩn khi đổi, hộp mới về khớp; tay trái theo hộp rồi buông', () => {
    expect(boxAt(0).d).toBe(0); expect(boxAt(0).w).toBe(0);
    expect(boxAt(0.42).d).toBeCloseTo(BOX.d2); expect(boxAt(0.42).hidden).toBe(true);
    expect(boxAt(0.2).w).toBe(1); expect(boxAt(0.2).k).toBe(1); expect(boxAt(0.04).k).toBe(0); expect(boxAt(0.85).k).toBe(0); expect(boxAt(0.2).hidden).toBe(false);
    expect(boxAt(0.7).d).toBe(0); expect(boxAt(1).w).toBe(0);
    let prev = boxAt(0).d;
    for (let f = 1 / 300; f <= 1; f += 1 / 300) { const d = boxAt(f).d; expect(Math.abs(d - prev)).toBeLessThan(0.02); prev = d; }
  });
  it('applyBox: tay trái ở ngoài mặt trái hộp (không nắm xuyên hộp), cùng độ hạ với hộp', () => {
    const b = { base: new THREE.Vector3(0, -0.05, -0.2), ctr: new THREE.Vector3(0, -0.09, -0.2), left: new THREE.Vector3(-1, 0, 0), down: new THREE.Vector3(0, -1, 0), half: 0.05, via: new THREE.Vector3(0, -0.2, -0.4) };
    const s: Parameters<typeof applyBox>[0] = {};
    applyBox(s, 0.25, b);
    const d = boxAt(0.25).d;
    expect(s.magPos!.y).toBeCloseTo(-0.05 - d);
    expect(s.leftTarget!.pos.x).toBeCloseTo(-(0.05 + BOX.gap));
    expect(s.leftTarget!.pos.y).toBeCloseTo(-0.09 - d);
    expect(s.leftHand).toBe('open');
  });
  it('G3SG1 / SCAR-20: tay trái (không phải tay phải) kéo cần lên đạn sau khi thay băng', () => {
    for (const w of ['g3sg1', 'scar20']) {
      const s = sampleHeavy(w, DUR[w] * 0.84, DUR[w], box);
      expect(s.leftTarget!.w).toBe(1); expect(s.rightTarget ?? null).toBeNull();
    }
  });
  it('theo video CS2: MAG-7 hất ngóc đầu lượt, G3SG1 dựng nòng lúc thay băng, shotgun ống mỗi khẩu một góc', () => {
    expect(sampleHeavy('mag7', DUR.mag7 * 0.06, DUR.mag7, box).gunRot!.x).toBeGreaterThan(0.5);
    for (const f of [0.2, 0.5]) expect(sampleHeavy('g3sg1', DUR.g3sg1 * f, DUR.g3sg1, box).gunRot!.x).toBeGreaterThan(0.6);
    expect(sampleHeavy('scar20', DUR.scar20 * 0.3, DUR.scar20, box).gunRot!.x).toBeLessThan(0.5);
    for (const w of ['nova', 'sawedoff', 'xm1014'] as const) {
      const r = sampleHeavy(w, 0, DUR[w], box).gunRot!;
      expect(r.x).toBeCloseTo(SHELL_ANGLES[w][0]); expect(r.z).toBeCloseTo(SHELL_ANGLES[w][1]);
    }
  });
  it('evalKeys kẹp p ngoài 0..1', () => {
    expect(evalKeys(HEAVY_SCRIPTS.m249, 2).off).toEqual([0, 0, 0]);
  });
});
