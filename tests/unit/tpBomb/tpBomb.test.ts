import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { bodyWorld } from '../../../src/game/bodyGround';
import { PLANT_BOMB_FORWARD, plantBack, plantSpot } from '../../../src/game/fpBombHands';
import { WorkBreak } from '../../../src/game/kneel';
import { cutTimes, solveLeg, stepOf } from '../../../src/game/tpBomb';
import type { AABB } from '../../../src/world/collision';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const box = (minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number, more: Partial<AABB> = {}): AABB => ({ minX, maxX, minY, maxY, minZ, maxZ, kind: 'wall' as AABB['kind'], ...more });
const FLOOR = box(-20, 20, -1, 0, -20, 20);

describe('solveLeg: chân quỳ', () => {
  const THIGH = 0.44, SHIN = 0.43, thigh = new THREE.Quaternion(), shin = new THREE.Quaternion();
  it.each([[V(0.1, 0.4, -0.18), V(0.29, 0.085, 0.1), V(0.38, 0.7, 0.6)], [V(-0.1, 0.4, -0.18), V(-0.19, 0.19, -0.32), V(-0.12, -0.36, 0.9)], [V(0.1, 0.94, 0), V(0.1, 0.09, 0), V(0, 0, 1)]])('hông %o: cổ chân tới đúng chỗ, gối gập về phía đã chọn', (hip, ankle, knee) => {
    expect(solveLeg(hip, ankle, knee, thigh, shin)).toBeCloseTo(0, 6);
    const k = V(0, -THIGH, 0).applyQuaternion(thigh).add(hip), a = V(0, -SHIN, 0).applyQuaternion(shin).add(k);
    expect(a.distanceTo(ankle)).toBeLessThan(1e-3);
    expect(k.sub(hip.clone().lerp(ankle, 0.5)).dot(knee)).toBeGreaterThan(0);
  });
  it('xa quá tầm chân thì báo đúng khoảng hụt', () => expect(solveLeg(V(0, 1.2, 0), V(0, 0, 0), V(0, 0, 1), thigh, shin)).toBeCloseTo(1.2 - THIGH - SHIN, 2));
});

describe('quỳ xuống / đứng dậy', () => {
  it('hai chân bước lần lượt: lúc nào cũng còn một chân chạm đất', () => {
    for (let k = 0; k <= 1.0001; k += 0.01) {
      const up = (['L', 'R'] as const).map((s) => Math.sin(Math.PI * stepOf(s, k)));
      expect(Math.min(...up)).toBeLessThan(1e-6);
    }
    expect([stepOf('L', 0), stepOf('R', 0), stepOf('L', 1), stepOf('R', 1)]).toEqual([0, 0, 1, 1]);
  });
});

describe('cutTimes', () => {
  it('kìm cắt ba dây lần lượt trong lúc gỡ; bộ gỡ bật cả ba ở cuối', () => {
    const [a, b, c] = cutTimes(false);
    expect(a).toBeGreaterThan(0.12); expect(b).toBeGreaterThan(a + 0.2); expect(c).toBeGreaterThan(b + 0.2); expect(c).toBeLessThan(1);
    expect(new Set(cutTimes(true)).size).toBe(1); expect(cutTimes(true)[0]).toBeGreaterThan(0.9);
  });
});

describe('WorkBreak: thôi gỡ giữa chừng rồi đánh ngay', () => {
  const START = 5, END = 15, STOP = 7, FRAME = 1 / 60;
  /** Người đã gỡ từ giây 5 tới giây 7 (cần tới giây 15) rồi thả phím. */
  const quit = (over: { lastShotTime?: number; pinPulled?: boolean; scope?: number; reload?: boolean } = {}) => {
    const w = new WorkBreak(), c = { action: { end: END } as { end: number } | null, lastShotTime: START - 1, pinPulled: false, scope: 0, isReloading: () => !!over.reload };
    for (let t = START; t <= STOP + 1e-9; t += FRAME) expect(w.step(c, t)).toBe(false);   // đang gỡ thì không bao giờ cầm súng
    c.action = null; const { reload: _r, ...rest } = over; Object.assign(c, rest);
    return { w, c, acted: w.step(c, STOP + 2 * FRAME) };
  };
  it('chưa làm gì thì để tay rút, súng rút như thường', () => { const { w, acted } = quit(); expect(acted).toBe(false); expect(w.stopped).toBe(true); });
  it('bắn ngay khung sau thì cầm súng liền, và giữ nguyên tới lần gỡ sau', () => {
    const { w, c, acted } = quit({ lastShotTime: STOP + FRAME });
    expect(acted).toBe(true); expect(w.step(c, STOP + 3)).toBe(true);
    c.action = { end: END + 5 }; expect(w.step(c, STOP + 4)).toBe(false);
  });
  it.each([['rút chốt lựu đạn', { pinPulled: true }], ['bật ống ngắm', { scope: 1 }], ['nạp đạn', { reload: true }]])('%s cũng tính là đã đánh', (_n, over) => expect(quit(over).acted).toBe(true));
  it('làm xong trọn vẹn thì không tính là bỏ dở', () => { const w = new WorkBreak(), c = { action: { end: END } as { end: number } | null, lastShotTime: -10, pinPulled: false, scope: 0, isReloading: () => false }; w.step(c, END - 0.01); c.action = null; expect(w.step(c, END + 0.01)).toBe(false); expect(w.stopped).toBe(false); });
  it('sang trận mới (đồng hồ về 0) thì quên lần cũ', () => { const { w, c } = quit({ lastShotTime: STOP + FRAME }); c.lastShotTime = -10; expect(w.step(c, 0.1)).toBe(false); });
});

describe('plantSpot: chỗ bom nằm', () => {
  afterEach(() => { bodyWorld.boxes = []; bodyWorld.surfaces = null; });
  it('chỗ trống: ngay trước mặt, trên sàn', () => {
    bodyWorld.boxes = [FLOOR];
    const p = plantSpot({ x: 1, y: 0, z: 2 }, 0, V(0, 0, 0));
    expect(p.x).toBeCloseTo(1, 6); expect(p.y).toBeCloseTo(0, 6); expect(p.z).toBeCloseTo(2 - PLANT_BOMB_FORWARD, 6);
  });
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2])('mặt sát tường, quay %f: bom và đầu người không vào tường', (yaw) => {
    const f = V(-Math.sin(yaw), 0, -Math.cos(yaw)), gap = 0.35, c = f.clone().multiplyScalar(gap + 0.2), r = V(Math.abs(f.z) * 4 + 0.2, 0, Math.abs(f.x) * 4 + 0.2);
    bodyWorld.boxes = [FLOOR, box(c.x - r.x, c.x + r.x, 0, 3, c.z - r.z, c.z + r.z)];
    const back = plantBack({ x: 0, y: 0, z: 0 }, yaw, V(0, 0, 0)), p = plantSpot({ x: 0, y: 0, z: 0 }, yaw, V(0, 0, 0));
    expect(back.dot(f)).toBeLessThan(-0.1);
    expect(p.dot(f)).toBeLessThan(gap - 0.08);   // nửa bề dày quả bom
  });
  it('trên dốc: bom nằm theo mặt dốc ngay chỗ nó, không theo độ cao chân', () => {
    bodyWorld.boxes = [FLOOR, box(-3, 3, 0, 2, -2, 2, { ramp: { axis: 'z', up: -1 } })];
    const p = plantSpot({ x: 0, y: 1, z: 0 }, 0, V(0, 0, 0));
    expect(p.y).toBeCloseTo((2 - p.z) / 2, 2); expect(p.y).toBeGreaterThan(1.05);
  });
});
