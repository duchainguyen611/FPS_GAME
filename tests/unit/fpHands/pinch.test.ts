import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HAND, buildHand, setPose } from '../../../src/game/fpHand';
import { STYLE_POSE } from '../../../src/game/fpHandRig';

/** Đầu ngón f (0 = cái) theo toạ độ thế giới. */
function tip(h: ReturnType<typeof buildHand>, f: number) {
  const len = f === 0 ? HAND.thumbSeg[2] : HAND.seg[f - 1][2];
  return h.j[f][2].localToWorld(new THREE.Vector3(0, -len, 0));
}

describe('tư thế kẹp (pinch) của style nạp đạn / lên đạn', () => {
  for (const side of ['R', 'L'] as const) {
    it(`tay ${side}: đầu ngón cái chạm đầu ngón trỏ (< 6 mm)`, () => {
      const h = buildHand(side, new THREE.MeshBasicMaterial(), new THREE.Color(), null);
      setPose(h, STYLE_POSE.pinch);
      h.root.updateMatrixWorld(true);
      expect(tip(h, 0).distanceTo(tip(h, 1))).toBeLessThan(0.006);
    });
  }
});
