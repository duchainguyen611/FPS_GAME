import { beforeEach, describe, expect, it } from 'vitest';
import { AIM, AIM_DRILLS, AIM_OPTIONS, canSpray, DEFAULT_AIM, DRILL_IDS, type AimConfig } from '../../../src/game/aim/config';
import { bestText, guideAngles, offAngle, pickSpot, recordLow, ringAt, scoreSpray, scoreText, Tally, type Spot } from '../../../src/game/aim/rules';
import { bestOf, cleanAim, keepBest, loadAim, recordKey, saveAim } from '../../../src/game/aim/store';
import { WEAPONS } from '../../../src/game/weapons';

const cfg = (o: Partial<AimConfig> = {}): AimConfig => ({ ...DEFAULT_AIM, ...o });
/** Bộ nhớ giả thay localStorage. */
beforeEach(() => {
  const m = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } });
});

describe('Khởi động: chọn chỗ hiện bia', () => {
  const eye = { x: 0, y: 0, z: 0 };
  const spots: Spot[] = [];
  for (let x = -28; x <= 28; x += 2) for (let z = -28; z <= 28; z += 2) spots.push({ x, y: 0, z });
  const base = { eye, yaw: 0, taken: [] as Spot[], last: null, sees: () => true, rnd: () => 0.5 };

  it('góc: hướng 0 nhìn về −Z, bên phải là +X', () => {
    expect(offAngle(eye, { x: 0, z: -5 }, 0)).toBeCloseTo(0);
    expect(offAngle(eye, { x: 5, z: 0 }, 0)).toBeCloseTo(90);
    expect(offAngle(eye, { x: 5, z: 0 }, -Math.PI / 2)).toBeCloseTo(0);
    expect(offAngle(eye, { x: 0, z: 5 }, 0)).toBeCloseTo(180);
  });

  it.each(['near', 'mid', 'far', 'mix'] as const)('cự ly %s: bia luôn nằm trong khoảng đã chọn, cả ba cung', (range) => {
    const [a, b] = AIM.ranges[range];
    for (const arc of ['front', 'half', 'full'] as const) for (let i = 0; i < 20; i++) {
      const s = pickSpot(spots, { ...base, range, arc, rnd: () => i / 20 })!;
      const d = Math.hypot(s.x, s.z);
      expect(d).toBeGreaterThanOrEqual(a); expect(d).toBeLessThanOrEqual(b);
      expect(offAngle(eye, s, 0)).toBeLessThanOrEqual(AIM.arcs[arc]);
    }
  });

  it('không hiện sát bia đang sống, không hiện ở chỗ bị che', () => {
    const taken = [{ x: 0, y: 0, z: -10 }], s = pickSpot(spots, { ...base, range: 'near', arc: 'front', taken })!;
    expect(Math.hypot(s.x, s.z + 10)).toBeGreaterThanOrEqual(AIM.spacing);
    expect(pickSpot(spots, { ...base, range: 'mix', arc: 'full', sees: () => false })).toBeNull();
  });

  it('chỗ mới cách chỗ vừa hạ; hết chỗ xa thì vẫn dùng chỗ gần còn hơn không có bia', () => {
    const last = { x: 0, y: 0, z: -10 }, s = pickSpot(spots, { ...base, range: 'near', arc: 'half', last })!;
    expect(Math.hypot(s.x, s.z + 10)).toBeGreaterThanOrEqual(AIM.freshSpacing);
    expect(pickSpot([{ x: 1, y: 0, z: -10 }], { ...base, range: 'near', arc: 'half', last })).not.toBeNull();
  });
});

describe('Khởi động: đếm và chấm điểm', () => {
  it('súng săn nhiều viên bi trúng cùng lúc chỉ tính một phát trúng', () => {
    const t = new Tally();
    t.shot(); t.hit(1); t.hit(1); t.hit(1); t.shot(); t.kill(true); t.kill(false);
    expect([t.shots, t.hits, t.accuracy, t.headRate]).toEqual([2, 1, 50, 50]);
  });
  it('chưa bắn gì thì mọi tỉ lệ là 0', () => { const t = new Tally(); expect([t.accuracy, t.headRate]).toEqual([0, 0]); });

  it('chấm loạt: đếm viên nằm trong vòng và độ lệch trung bình', () => {
    const r = scoreSpray([{ x: 0, y: 0 }, { x: 0.3, y: 0.4 }, { x: 0, y: 0.2 }, { x: 1, y: 0 }], 0.25);
    expect(r.shots).toBe(4); expect(r.inside).toBe(50); expect(r.mean).toBeCloseTo(0.425);
    expect(scoreSpray([], 0.25)).toEqual({ shots: 0, mean: 0, inside: 0 });
  });
  it('đứng xa gấp ba thì vòng rộng gấp ba', () => { expect(ringAt(30)).toBeCloseTo(ringAt(10) * 3); });

  it('chấm dẫn kéo ngược chiều giật: đạn vọt lên thì chấm xuống, đạn lệch thì chấm sang phía kia', () => {
    const [yaw, pitch] = guideAngles(0.1, 0.2, [2, 6]);
    expect(pitch).toBeLessThan(0.2); expect(yaw).toBeGreaterThan(0.1);
    expect(guideAngles(0.1, 0.2, [0, 0])).toEqual([0.1, 0.2]);
  });
  it('chỉ súng liên thanh một viên mỗi phát mới có đường giật để tập', () => {
    expect(canSpray(WEAPONS.ak47)).toBe(true); expect(canSpray(WEAPONS.awp)).toBe(false); expect(canSpray(WEAPONS.xm1014)).toBe(false);
  });
});

describe('Khởi động: nhớ lựa chọn và kỷ lục', () => {
  it('mỗi bài chỉ hiện lựa chọn có thật, giá trị mặc định luôn hợp lệ', () => {
    for (const d of DRILL_IDS) for (const o of AIM_DRILLS[d].options) expect(AIM_OPTIONS[o].values.map(([v]) => v)).toContain(DEFAULT_AIM[o]);
  });
  it('bản lưu lạ thì từng mục về mặc định, mục đúng vẫn giữ', () => {
    expect(cleanAim({ drill: 'xyz', gun: 'khong_co', arc: 'full', wall: 7 })).toEqual(cfg({ arc: 'full' }));
    expect(cleanAim({ gun: 'knife' }).gun).toBe(DEFAULT_AIM.gun);
  });
  it('lưu rồi mở lại y như cũ', () => { const c = cfg({ drill: 'spray', gun: 'm4a4', wall: '30' }); saveAim(c); expect(loadAim()).toEqual(c); });

  it('60 giây: nhiều mạng hơn là tốt hơn; 100 mạng: ít giây hơn là tốt hơn; tự do: không ghi', () => {
    expect([recordLow(cfg()), recordLow(cfg({ run: 'kills' })), recordLow(cfg({ run: 'free' }))]).toEqual([false, true, null]);
    expect([keepBest('a', 50, false), keepBest('a', 49, false), keepBest('a', 51, false), bestOf('a')]).toEqual([true, false, true, 51]);
    expect([keepBest('b', 50, true), keepBest('b', 51, true), keepBest('b', 49, true), bestOf('b')]).toEqual([true, false, true, 49]);
    expect(keepBest('c', NaN, false)).toBe(false);
  });
  it('đổi lựa chọn làm bài khó dễ khác nhau thì kỷ lục tách riêng; đổi giáp hay băng đạn thì không', () => {
    const k = recordKey(cfg());
    for (const o of [{ move: 'strafe' }, { range: 'near' }, { arc: 'full' }, { run: 'kills' }, { headOnly: 'on' }] as Partial<AimConfig>[]) expect(recordKey(cfg(o))).not.toBe(k);
    expect(recordKey(cfg({ drill: 'spray', gun: 'ak47' }))).not.toBe(recordKey(cfg({ drill: 'spray', gun: 'm4a4' })));
  });
  it('chữ thành tích', () => {
    expect([scoreText(cfg(), 42), scoreText(cfg({ run: 'kills' }), 75.5), scoreText(cfg({ drill: 'reflex' }), 28), scoreText(cfg({ drill: 'spray' }), 66.7)]).toEqual(['42 mạng', '75,5 giây', '28/30 lần trúng', '67% trong vòng']);
    expect([bestText(cfg()), bestText(cfg({ run: 'free' }))]).toEqual(['Chưa có kỷ lục', 'Không tính kỷ lục']);
    keepBest(recordKey(cfg()), 40, false); expect(bestText(cfg())).toBe('Kỷ lục: 40 mạng');
  });
});
