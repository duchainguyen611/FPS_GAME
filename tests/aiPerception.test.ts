import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { REACTION, SOUND } from '../src/ai/config';
import { awarenessRate, sampleReaction } from '../src/ai/perception/awareness';
import { footstepRadius, hear } from '../src/ai/perception/hearing';
import { confidence, TeamMemory } from '../src/ai/perception/memory';
import { seeEnemy, seePoint } from '../src/ai/perception/vision';
import type { AABB } from '../src/world/collision';

/** Bộ sinh số có seed (Mulberry32) để test tất định. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const box = (minX: number, minZ: number, maxX: number, maxZ: number, h: number, kind: AABB['kind'] = 'wall'): AABB =>
  ({ minX, minY: 0, minZ, maxX, maxY: h, maxZ, kind });

/** yaw nhìn theo +X (yaw = 0 nhìn về −Z). */
const LOOK_PLUS_X = -Math.PI / 2;

describe('tầm nhìn (không gian lận)', () => {
  const eye = { x: 0, y: 1.6, z: 0 };

  it('thấy địch ở chỗ trống trước mặt', () => {
    expect(seeEnemy([], eye, LOOK_PLUS_X, { x: 20, y: 0, z: 0 }, 1.8, 90)).not.toBeNull();
  });

  it('không thấy địch sau tường', () => {
    const wall = [box(9, -3, 10, 3, 4)];
    expect(seeEnemy(wall, eye, LOOK_PLUS_X, { x: 20, y: 0, z: 0 }, 1.8, 90)).toBeNull();
  });

  it('thùng gỗ đạn xuyên được vẫn che tầm nhìn', () => {
    const crate = [box(9, -1, 10, 1, 2, 'crate')];
    expect(seeEnemy(crate, { x: 0, y: 1.2, z: 0 }, LOOK_PLUS_X, { x: 11, y: 0, z: 0 }, 1.2, 90)).toBeNull();
  });

  it('khói che tầm nhìn hoàn toàn', () => {
    expect(seeEnemy([], eye, LOOK_PLUS_X, { x: 20, y: 0, z: 0 }, 1.8, 90, () => true)).toBeNull();
  });

  it('không thấy địch ngoài nón 100° (sau lưng)', () => {
    expect(seeEnemy([], eye, LOOK_PLUS_X, { x: -20, y: 0, z: 0 }, 1.8, 90)).toBeNull();
    // 45° lệch: còn trong nón; 60° lệch: ngoài nón
    expect(seeEnemy([], eye, LOOK_PLUS_X, { x: 20, y: 0, z: 19 }, 1.8, 90)).not.toBeNull();
    expect(seeEnemy([], eye, LOOK_PLUS_X, { x: 10, y: 0, z: 17.3 }, 1.8, 90)).toBeNull();
  });

  it('nửa người lộ trên vật che thấp vẫn bị thấy', () => {
    const low = [box(9, -1, 10, 1, 1.0)];
    expect(seeEnemy(low, eye, LOOK_PLUS_X, { x: 12, y: 0, z: 0 }, 1.8, 90)).not.toBeNull();
  });
});

describe('phát hiện tích luỹ và phản xạ', () => {
  it('gần và giữa tầm nhìn phát hiện nhanh hơn xa và ở rìa', () => {
    const near = awarenessRate({ dist: 10, offDeg: 0, enemyMoving: false, enemyFiring: false });
    const far = awarenessRate({ dist: 60, offDeg: 0, enemyMoving: false, enemyFiring: false });
    const edge = awarenessRate({ dist: 10, offDeg: 45, enemyMoving: false, enemyFiring: false });
    const moving = awarenessRate({ dist: 60, offDeg: 0, enemyMoving: true, enemyFiring: false });
    expect(near).toBeGreaterThan(far);
    expect(near).toBeGreaterThan(edge);
    expect(moving).toBeGreaterThan(far);
    expect(awarenessRate({ dist: 10, offDeg: 80, enemyMoving: true, enemyFiring: true })).toBe(0);
    expect(awarenessRate({ dist: 2, offDeg: 0, enemyMoving: false, enemyFiring: false })).toBe(Infinity);
  });

  it('phản xạ trung bình đúng bảng độ khó ±10%', () => {
    const rnd = seeded(7);
    for (const d of ['easy', 'normal', 'hard'] as const) {
      let sum = 0;
      const N = 4000;
      for (let i = 0; i < N; i++) sum += sampleReaction({ difficulty: d, offDeg: 20, botMoving: false, recentlyBlind: false }, rnd);
      const mean = sum / N;
      expect(mean).toBeGreaterThan(REACTION.mean[d] * 0.9);
      expect(mean).toBeLessThan(REACTION.mean[d] * 1.1);
    }
  });

  it('ngắm sẵn nhanh hơn, ở rìa và đang chạy thì chậm hơn', () => {
    const avg = (off: number, moving: boolean) => {
      const rnd = seeded(3);
      let s = 0;
      for (let i = 0; i < 2000; i++) s += sampleReaction({ difficulty: 'normal', offDeg: off, botMoving: moving, recentlyBlind: false }, rnd);
      return s / 2000;
    };
    const base = avg(20, false);
    expect(avg(5, false)).toBeLessThan(base * 0.7);
    expect(avg(45, false)).toBeGreaterThan(base * 1.2);
    expect(avg(20, true)).toBeGreaterThan(base * 1.1);
  });
});

describe('nghe (SoundBus)', () => {
  const ear = { x: 0, y: 1.6, z: 0 };

  it('nghe tiếng chạy trong 35 m, ngoài 35 m thì không', () => {
    expect(hear([], ear, { x: 34, y: 0, z: 0 }, SOUND.step)).not.toBeNull();
    expect(hear([], ear, { x: 36, y: 0, z: 0 }, SOUND.step)).toBeNull();
  });

  it('đi chậm (Shift), ngồi hoặc đứng yên thì không phát ra tiếng bước chân', () => {
    expect(footstepRadius({ onGround: true, speed: 5, walking: false, crouch: 0 })).toBe(SOUND.step);
    expect(footstepRadius({ onGround: true, speed: 2.5, walking: true, crouch: 0 })).toBe(0);
    expect(footstepRadius({ onGround: true, speed: 4, walking: true, crouch: 0 })).toBe(0);
    expect(footstepRadius({ onGround: true, speed: 4, walking: false, crouch: 1 })).toBe(0);
    expect(footstepRadius({ onGround: true, speed: 0, walking: false, crouch: 0 })).toBe(0);
  });

  it('có tường chắn thì bán kính nghe giảm 40%', () => {
    const wall = [box(5, -3, 6, 3, 4)];
    expect(hear(wall, ear, { x: 20, y: 0, z: 0 }, SOUND.step)).not.toBeNull();  // 20 < 21
    expect(hear(wall, ear, { x: 22, y: 0, z: 0 }, SOUND.step)).toBeNull();      // 22 > 35 × 0,6
  });

  it('chỉ cho vị trí ước lượng: sai hướng ≤ 15°, sai khoảng cách ≤ 25%', () => {
    const rnd = seeded(11);
    const src = { x: 20, y: 0, z: 0 };
    let exact = 0;
    for (let i = 0; i < 300; i++) {
      const h = hear([], ear, src, SOUND.shot, rnd)!;
      const ang = Math.abs(Math.atan2(h.pos.z, h.pos.x)) * 180 / Math.PI;
      const d = Math.hypot(h.pos.x, h.pos.z);
      expect(ang).toBeLessThanOrEqual(15 + 1e-9);
      expect(d).toBeGreaterThanOrEqual(20 * 0.75 - 1e-9);
      expect(d).toBeLessThanOrEqual(20 * 1.25 + 1e-9);
      if (Math.hypot(h.pos.x - src.x, h.pos.z - src.z) < 0.3) exact++;
    }
    expect(exact).toBeLessThan(15);
  });
});

describe('trí nhớ đội (blackboard)', () => {
  it('tin đồng đội báo chỉ tới sau độ trễ gọi', () => {
    const m = new TeamMemory();
    m.report(1, new Vector3(5, 0, 5), 10, 'seen', 0.5);
    m.flush(10.2);
    expect(m.get(1)).toBeUndefined();
    m.flush(10.5);
    expect(m.get(1)?.pos.x).toBe(5);
  });

  it('độ tin cậy giảm dần theo thời gian', () => {
    const m = new TeamMemory();
    m.report(1, new Vector3(), 0, 'seen');
    const info = m.get(1)!;
    expect(confidence(info, 0)).toBeCloseTo(1);
    expect(confidence(info, 4)).toBeCloseTo(0.5);
    expect(confidence(info, 12)).toBeLessThan(0.15);
  });

  it('tiếng nghe được không ghi đè tin vừa thấy tận mắt', () => {
    const m = new TeamMemory();
    m.report(1, new Vector3(1, 0, 1), 0, 'seen');
    m.report(1, new Vector3(9, 0, 9), 0.2, 'heard');
    expect(m.get(1)!.pos.x).toBe(1);
    // …nhưng tin cũ đã lâu thì tin mới (dù kém hơn) được ghi
    m.report(1, new Vector3(9, 0, 9), 6, 'heard');
    expect(m.get(1)!.pos.x).toBe(9);
  });
});

describe('thấy quả bom rơi dưới đất', () => {
  const eye = { x: 0, y: 1.6, z: 0 }, bomb = { x: 12, y: 0.1, z: 0 };

  it('sees a bomb on open ground in front of the eye', () => {
    expect(seePoint([], eye, LOOK_PLUS_X, bomb)).toBe(true);
  });

  it('does not see a bomb behind the eye, behind a wall, or through smoke', () => {
    expect(seePoint([], eye, -LOOK_PLUS_X, bomb)).toBe(false);
    expect(seePoint([box(5, -2, 6, 2, 3)], eye, LOOK_PLUS_X, bomb)).toBe(false);
    expect(seePoint([], eye, LOOK_PLUS_X, bomb, () => true)).toBe(false);
  });
});
