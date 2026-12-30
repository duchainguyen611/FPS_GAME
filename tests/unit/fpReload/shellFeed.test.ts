import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { FEED_T, HOLD, SHELL_FEED, shellFeed, type FeedState } from '../../../src/game/fpShellFeed';

/** Khung tay nắm ốp giả định: cổ tay dưới ốp, lòng bàn tay hướng lên. */
const grip = () => new THREE.Matrix4().makeRotationX(-0.4).setPosition(0.03, -0.09, 0.27);
const pos = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
const STEP = 1 / 200;
/** Tay không được nhảy quá quãng này giữa hai mốc sát nhau (m): 1,5 cm mỗi 1/200 pha, cỡ mức 2 cm của bài thử P90/R8. */
const MAX_STEP = 0.015;

function walk(spec: (typeof SHELL_FEED)[string], phase: FeedState['phase'], last: boolean) {
  const out = [];
  for (let i = 0; i <= 200; i++) out.push({ q: i * STEP, ...shellFeed(spec, { phase, q: i * STEP, last }, grip()) });
  return out;
}

describe('shellFeed — nhét đạn từng viên cho súng săn', () => {
  for (const [id, spec] of Object.entries(SHELL_FEED)) {
    it(`${id}: tay đi liền mạch trong từng pha`, () => {
      for (const [phase, last] of [['start', false], ['loop', false], ['loop', true], ['end', false]] as const) {
        const w = walk(spec, phase, last);
        for (let i = 1; i < w.length; i++) expect(pos(w[i].hand).distanceTo(pos(w[i - 1].hand)), `${phase} q=${w[i].q}`).toBeLessThan(MAX_STEP);
      }
    });

    it(`${id}: nối pha không giật (mở nạp → viên → viên → đóng nạp)`, () => {
      const at = (phase: FeedState['phase'], q: number, last = false) => pos(shellFeed(spec, { phase, q, last }, grip()).hand);
      expect(at('start', 0).distanceTo(pos(grip()))).toBeLessThan(1e-6);
      expect(at('start', 1).distanceTo(at('loop', 0))).toBeLessThan(1e-6);
      expect(at('loop', 1).distanceTo(at('loop', 0))).toBeLessThan(1e-6);
      expect(at('loop', 1, true).distanceTo(at('end', 0))).toBeLessThan(1e-6);
      expect(at('end', 1).distanceTo(pos(grip()))).toBeLessThan(1e-6);
    });

    it(`${id}: viên đạn chỉ hiện lúc tay đang đưa, ấn vào xong thì mất`, () => {
      for (const s of walk(spec, 'loop', false)) expect(s.shell !== null, `q=${s.q}`).toBe(s.q > FEED_T.show && s.q < FEED_T.in);
      for (const phase of ['start', 'end'] as const) expect(walk(spec, phase, false).every((s) => s.shell === null)).toBe(true);
    });

    it(`${id}: tay đưa viên đạn tới đúng cửa nạp`, () => {
      const s = shellFeed(spec, { phase: 'loop', q: FEED_T.touch, last: false }, grip());
      expect(new THREE.Vector3(...HOLD).applyMatrix4(s.hand).distanceTo(new THREE.Vector3(...spec.port))).toBeLessThan(0.002);
    });
  }
});
