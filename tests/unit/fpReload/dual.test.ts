import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { reloadLayers, reloadOptsFor } from '../../../src/audio/gunSynth';
import { DUAL_SPEC, DUAL_T, sampleDual, type DualGrasp, type DualSide } from '../../../src/game/fpReloadDual';
import { reloadStyleOf } from '../../../src/game/fpReloadApi';
import { WEAPONS } from '../../../src/game/weapons';

const IDS = ['dual_berettas', 'kriss_dual'] as const;
const flat = () => ({ t: [0, 0, 0, 0, 0], f: [0, 1, 2, 3].map(() => [0, 0, 0, 0]) });
/** Cách nắm băng giả: đủ để kiểm đường đi, không cần mô hình tay. */
const grasp = (): DualGrasp => ({
  frame: new THREE.Matrix4().makeTranslation(0.03, -0.09, -0.02), pose: flat() as DualGrasp['pose'],
  rest: new THREE.Matrix4().makeTranslation(0, -0.03, 0.01),
});
const at = (id: string, u: number) => sampleDual(id, u, WEAPONS[id as keyof typeof WEAPONS].reloadTime, grasp());
const pos = (m: THREE.Matrix4) => new THREE.Vector3().setFromMatrixPosition(m);
const STEPS = Array.from({ length: 401 }, (_, i) => i / 400);

describe.each(IDS)('nạp súng đôi: %s', (id) => {
  it('dùng cách nạp riêng, bỏ clip cũ', () => { expect(reloadStyleOf(id)?.held).toBe(true); });

  it('đầu và cuối lượt nạp hai khẩu nằm đúng chỗ cầm, băng nằm hẳn trong súng', () => {
    for (const u of [0, 1]) for (const s of Object.values(at(id, u)) as DualSide[]) {
      expect(s.p.length()).toBeLessThan(1e-6);
      expect(Math.abs(s.q.w)).toBeCloseTo(1, 6);
      expect(pos(s.mag).distanceTo(pos(grasp().rest))).toBeLessThan(1e-6);
      expect(s.magOn).toBe(true);
      expect(s.hand).toBeNull();
    }
  });

  it('mỗi lúc chỉ một tay rời súng, và khẩu của tay đó đã cất dưới mép màn hình', () => {
    const served = { R: 0, L: 0 };
    for (const u of STEPS) {
      const { R, L } = at(id, u);
      expect(!!R.hand && !!L.hand).toBe(false);
      if (R.hand) { served.L++; expect(R.p.y).toBeLessThan(-0.3); }
      if (L.hand) { served.R++; expect(L.p.y).toBeLessThan(-0.3); }
    }
    expect(served.R).toBeGreaterThan(80);
    expect(served.L).toBeGreaterThan(80);
  });

  it('lúc vào ổ băng chỉ trượt dọc trục ổ, không cắt ngang thành báng', () => {
    const axis = new THREE.Vector3(...DUAL_SPEC[id].axis), rest = pos(grasp().rest);
    for (const [side, [t0, w]] of [['R', DUAL_T.right], ['L', DUAL_T.left]] as const) for (let v = 0.41; v < 1; v += 0.01) {
      const d = pos(at(id, t0 + v * w)[side].mag).sub(rest);
      expect(d.clone().addScaledVector(axis, -d.dot(axis)).length()).toBeLessThan(1e-4);
      expect(d.dot(axis)).toBeGreaterThan(-1e-6);
    }
  });

  it('vỗ xong thì băng khớp hẳn, không tuột ra theo tay', () => {
    for (const u of STEPS) {
      const s = at(id, u), rest = pos(grasp().rest);
      if (u > 0.44) expect(pos(s.R.mag).distanceTo(rest)).toBeLessThan(1e-6);
      if (u > 0.81) expect(pos(s.L.mag).distanceTo(rest)).toBeLessThan(1e-6);
    }
  });

  it('súng không nhảy cóc giữa hai khung hình', () => {
    const dt = 1 / 60 / WEAPONS[id].reloadTime;
    for (let u = 0; u + dt <= 1; u += dt) for (const k of ['R', 'L'] as const) expect(at(id, u)[k].p.distanceTo(at(id, u + dt)[k].p)).toBeLessThan(0.07);
  });

  it('tiếng nạp khớp hai cú vỗ băng', () => {
    const o = reloadOptsFor(WEAPONS[id]), hits = reloadLayers(() => 0.5, o).filter((l) => l.type === 'tone').map((l) => l.at / WEAPONS[id].reloadTime);
    expect(o.style).toBe('dual');
    expect(hits).toHaveLength(2);
    expect(hits[0]).toBeCloseTo(DUAL_T.right[0] + 0.77 * DUAL_T.right[1], 2);
    expect(hits[1]).toBeCloseTo(DUAL_T.left[0] + 0.77 * DUAL_T.left[1], 2);
  });
});
