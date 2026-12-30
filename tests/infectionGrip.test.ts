import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { swordPose, type SwingPose } from '../src/game/infection/creature';
import { GRIP, gripSword, handMatrix, JOINT, SHOULDER, wristOf } from '../src/game/infection/grip';

/** Chém thường phải, chém thường trái, chuột phải, E. */
const MOVES: Omit<SwingPose, 'k' | 'hit'>[] = [{ heavy: false, arm: 'R' }, { heavy: false, arm: 'L' }, { heavy: true, arm: 'R' }, { heavy: false, arm: 'R', skill: true }];
/** Khoảng hở (m) giữa lòng bàn tay trái và chỗ nắm trên chuôi. */
const slip = (view: 'tp' | 'fp', sw: SwingPose | null, lift = 0) => {
  const g = gripSword(swordPose(view, sw, lift), view), [x, y, z] = SHOULDER[view];
  const hold = new THREE.Vector3(0, -GRIP.palm, -GRIP.gap).applyMatrix4(handMatrix(g.R, [-x, y, z])), palm = new THREE.Vector3(0, -GRIP.palm, 0).applyMatrix4(handMatrix(g.L, [x, y, z]));
  return hold.distanceTo(palm);
};
describe('Hộ Vệ cầm đại kiếm hai tay', () => {
  for (const view of ['tp', 'fp'] as const) {
    it(`${view}: tay trái không rời chuôi khi đứng, biến hình`, () => {
      for (const lift of [0, 0.5, 1]) expect(slip(view, null, lift)).toBeLessThan(0.02);
    });
    it(`${view}: tay trái không rời chuôi suốt mọi đòn`, () => {
      for (const m of MOVES) for (let i = 0; i <= 60; i++) expect(slip(view, { k: i / 60, hit: 0.42, ...m }), `${JSON.stringify(m)} k=${i / 60}`).toBeLessThan(0.03);
    });
  }
  it('cổ tay, cẳng tay không vượt tầm khớp người thật suốt mọi đòn', () => {
    const SLACK = 4;   // độ, bù số làm tròn của thế kiếm
    for (const view of ['tp', 'fp'] as const) for (const m of MOVES) for (let i = 0; i <= 60; i++) {
      const g = gripSword(swordPose(view, { k: i / 60, hit: 0.42, ...m }, 0), view);
      for (const s of ['R', 'L'] as const) { const w = wristOf(g[s]); for (const j of ['dev', 'flex', 'twist'] as const) { const at = `${view} ${JSON.stringify(m)} tay ${s} ${j} k=${i / 60}`; expect(w[j], at).toBeGreaterThan(JOINT[j][0] - SLACK); expect(w[j], at).toBeLessThan(JOINT[j][1] + SLACK); } }
    }
  });
});
