import { Box3, Vector3, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ti_snake';
import { BODY } from '../../src/game/vucDa/bosses/ti_snake.body';
import { sceneCam, sceneFrame } from '../../src/game/vucDa/cutscene';
import type { BossPose } from '../../src/game/vucDa/zodiac';

function snake() {
  const boss = view();
  const pose: BossPose = {
    kind: 'ti_snake', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 2,
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, action: '', look: null, locks: {}, weak: null,
    ghosts: [], introT: 0, frac: 1,
  };
  const get = (id: string) => boss.root.getObjectByName(id)!;
  const step = (t: number, opts: Partial<BossPose> = {}) => {
    Object.assign(pose, opts);
    boss.update(pose, t, 1 / 30, (_, z) => z < -3.7 ? 0.6 : 0);
  };
  return { boss, get, step };
}

describe('Xà Hậu Tam Ảnh', () => {
  it('dựng thân, mở mang rồi mới đội mão và dựng hai xác lột', () => {
    const { get, step } = snake();
    step(0);
    const height = get('head').position.y, width = get('bL').scale.x;
    expect(get('linh').visible || get('g3').visible).toBe(false);
    for (let i = 0; i <= 60; i++) step(i / 30, { phase: 1, state: 'shift', frac: 0.69 });
    expect(get('head').position.y).toBeGreaterThan(height + 1.2);
    expect(get('bL').scale.x).toBeGreaterThan(width);
    expect(get('linh').visible || get('g3').visible).toBe(false);
    step(2.9, { phase: 2, state: 'shift', at: 2, frac: 0.35 });
    const half = get('lH').position.y;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(5);
    step(4);
    expect(get('linh').visible && get('g3').visible).toBe(true);
    expect(get('lH').position.y).toBeGreaterThan(6);
    expect(get('rH').position.y).toBeGreaterThan(6);
  });

  it('Tam xà phán độc dùng đúng miệng cho từng nhịp', () => {
    const { boss, step } = snake();
    for (const beat of [0, 1, 2]) {
      boss.reset();
      step(0.1, { phase: 2, state: 'active', action: 'F', beat });
      const mouth = boss.mouth!(new Vector3());
      expect(mouth.z).toBeLessThan(-1.8);
      if (beat === 1) expect(Math.abs(mouth.x)).toBeLessThan(0.5);
      else expect(mouth.x * (beat - 1)).toBeGreaterThan(1);
    }
  });

  it('tắt bóng, đặt mão và đầu trên bệ rồi trở về pha đầu khi chơi lại', () => {
    const { get, step, boss } = snake();
    for (let i = 0; i <= 120; i++) step(i / 30, { phase: 2, state: 'dead', frac: 0 });
    expect(get('linh').visible).toBe(false);
    for (const id of ['mu', 'head']) {
      const p = get(id).position;
      expect(p.z).toBeLessThan(-3);
      expect(p.y).toBeGreaterThan(1.1);
      expect(p.y).toBeLessThan(1.5);
    }
    boss.reset();
    step(0, { state: 'intro', phase: 0, frac: 1 });
    expect(get('g3').visible || get('linh').visible).toBe(false);
    expect(boss.root.position.y).toBeLessThan(-2);
  });

  it('khi máy né vật cản, tiêu điểm vẫn theo hướng mặt boss', () => {
    const frame = sceneFrame('ti_snake', { x: 0, z: 16, yaw: Math.PI }, () => true);
    const a = sceneCam('ti_snake', 3.4, frame);
    const b = sceneCam('ti_snake', 3.4, { ...frame, yaw: frame.yaw + 0.5 });
    expect(a.x).not.toBeCloseTo(b.x);
    expect([a.lx, a.ly, a.lz]).toEqual([b.lx, b.ly, b.lz]);
  });

  it.each([0, 1, 2])('đầu gục lúc lộ điểm yếu nằm gọn trong vùng trúng đạn (pha %i)', (phase) => {
    const { boss, step } = snake(), body = BODY.phases[phase], [, ...h] = body.slump!.find(([id]) => id === 'head')!;
    for (let i = 0; i <= 90; i++) step(i / 30, { phase, state: 'exposed', until: 9 });
    boss.root.updateMatrixWorld(true);
    const box = new Box3(), v = new Vector3();
    boss.root.traverse((o) => {
      const m = o as SkinnedMesh; if (!m.isSkinnedMesh) return;
      const ids = ['head', 'jaw'].map((n) => m.skeleton.bones.findIndex((b) => b.name === n)), { position, skinIndex, skinWeight } = m.geometry.attributes;
      for (let i = 0; i < position.count; i++) if (ids.includes(skinIndex.getX(i)) && skinWeight.getX(i) > 0.9) box.expandByPoint(m.localToWorld(m.getVertexPosition(i, v)));
    });
    expect(box.isEmpty()).toBe(false);
    const hit = new Box3(new Vector3(h[0], h[1], h[2]), new Vector3(h[3], h[4], h[5]));
    expect(hit.clone().expandByScalar(0.08).containsBox(box)).toBe(true);
    // Hộp không rộng hơn hình quá nhiều, và vẫn đủ các vùng như lúc đứng
    expect(hit.getSize(v).x).toBeLessThan(box.getSize(new Vector3()).x + 0.3);
    expect(body.slump!.map(([id]) => id)).toEqual(body.parts.map(([id]) => id));
  });
});
