import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Quaternion, type Object3D } from 'three';
import { BOSS_VIEW } from '../../src/game/vucDa/bosses';
import { JAW, singing, VOICED } from '../../src/game/vucDa/mouth';
import { INTRO, type BossKind, type BossPose, type BossState } from '../../src/game/vucDa/zodiac';

/** Vải vẽ giả: chỉ để dựng được hình, không xem màu. */
const blank: unknown = new Proxy(function () { /* rỗng */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 22) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
const JAWS = ['jaw', 'jawM', 'hamHoi'], HEADS = ['head', 'headM', 'dauHoi'], STEP = 1 / 60;
const pose = (kind: BossKind, state: BossState, t: number): BossPose => ({ kind, x: 0, y: 0, z: 0, yaw: 0, phase: 0, state, at: 0, until: INTRO, action: '', beat: 0, beatAt: 0, beatFire: 0, beatEnd: 0, look: null, weak: null, locks: {}, ghosts: [], introT: state === 'intro' ? t : INTRO, frac: 1 });
/** Góc giữa hàm dưới và đầu trong hình thật. */
const gape = (root: Object3D, view: unknown) => {
  const at = (names: string[]) => names.map((n) => root.getObjectByName(n)).find(Boolean), jaw = at(JAWS) ?? (view as { m: { jaw: Object3D } }).m.jaw, head = at(HEADS);
  root.updateMatrixWorld(true);
  const q = jaw.getWorldQuaternion(new Quaternion());
  return (head ?? jaw.parent!).getWorldQuaternion(new Quaternion()).angleTo(q);
};

describe('hàm boss theo tiếng', () => {
  beforeAll(() => { vi.stubGlobal('document', { createElement: () => blank, createElementNS: () => blank }); });
  afterAll(() => { vi.unstubAllGlobals(); });

  it('không kêu thì giữ nguyên hoạt ảnh; tiếng làm chủ hẳn thì đúng góc ngậm và góc gầm', () => {
    for (const k of VOICED) expect([singing(k, 0.3), singing(k, 0.3, null), singing(k, 0.3, { open: 1, on: 0 }), singing(k, 0.3, { open: 0, on: 1 }), singing(k, 0.3, { open: 1, on: 1 })].map((v) => +v.toFixed(6))).toEqual([0.3, 0.3, 0.3, ...JAW[k]!]);
    expect(VOICED).toHaveLength(12);   // cả 12 boss đều nối hàm theo tiếng (trâu là con cuối, 2026-12-30)
  });
  it.each(VOICED)('%s: trên hình thật, tiếng to thì há rộng, tiếng ngắt thì ngậm ngay khung đó', (kind) => {
    const v = BOSS_VIEW[kind](), [shut, wide] = JAW[kind]!, turn = kind === 'hac_long_dia_tam' ? 0.54 : 1;
    for (const state of ['intro', 'recover'] as const) {
      v.reset();
      let t = 0;
      const draw = (open: number) => { t += STEP; v.update(pose(kind, state, t), t, STEP, undefined, { open, on: 1 }); return gape(v.root, v); };
      while (t < 5.2) draw(0.5);   // tới lúc gầm trong phim
      const a = draw(0), b = draw(1), c = draw(0);
      expect(b - a).toBeGreaterThan((wide - shut) * turn * 0.75);
      expect(Math.abs(c - a)).toBeLessThan((wide - shut) * turn * 0.1);
    }
  });
});
