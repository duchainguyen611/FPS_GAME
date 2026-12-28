import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/mao';
import { BODY } from '../../src/game/vucDa/bosses/mao.body';
import { sceneCam, sceneFrame, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { RULES } from '../../src/game/vucDa/config';
import { marks } from '../../src/world/kheVong/layout';

function cat() {
  const model = view();
  const b: BossPose = {
    kind: 'mao', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  const run = (state: BossPose['state'], phase: number, end: number, start = 0) => {
    Object.assign(b, { state, phase, frac: [1, 0.61, 0.3][phase] });
    for (let i = Math.round(start * 30); i <= Math.round(end * 30); i++) {
      model.update({ ...b, introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  };
  return { model, b, get, run };
}

describe('Mão · Nguyệt Miêu Thực Ảnh', () => {
  it('mở mắt trong khung phim, bật khỏi mặt đất rồi đáp đúng chỗ đánh', () => {
    const { model, b, get, run } = cat();
    Object.assign(b, marks(SCENES.mao.stage, 'B')[0], { yaw: Math.PI });
    const frame = sceneFrame('mao', b, () => true);
    run('intro', 0, 0);
    expect(get('matL').scale.y).toBeLessThan(0.04);
    run('intro', 0, 0.73);
    const p = sceneCam('mao', 0.73, frame);
    const camera = new PerspectiveCamera(p.fov, 16 / 9, 0.05, 100);
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(p.lx, p.ly, p.lz);
    camera.updateMatrixWorld();
    for (const name of ['matL', 'matR']) {
      const eye = get(name).getWorldPosition(new Vector3()).project(camera);
      expect(Math.abs(eye.x)).toBeLessThan(0.66);
      expect(Math.abs(eye.y)).toBeLessThan(0.4);
      expect(eye.z).toBeLessThan(1);
    }
    run('intro', 0, 2.13, 0.77);
    expect(get('haR').position.y).toBeGreaterThan(1.4);
    run('intro', 0, INTRO, 2.16);
    expect(model.root.position.distanceTo(new Vector3(b.x, b.y, b.z))).toBeLessThan(0.001);
    expect(SCENES.mao.secs).toBe(INTRO);
    expect(SCENES.chet_mao.secs).toBe(RULES.slain);
  });

  it('đứng vững khi mở gương, dựng song vĩ và thu trăng vào chuông khi gục', () => {
    const { model, get, run } = cat();
    run('ready', 0, 0);
    const disk = get('trangMao');
    expect(disk.visible).toBe(false);
    run('shift', 1, 2);
    run('ready', 1, 3, 2);
    expect(disk.visible).toBe(true);
    expect(disk.position.y).toBeGreaterThan(get('head').position.y + 3);
    for (const wrist of ['haL', 'haR']) expect(get(wrist).position.y).toBeCloseTo(0.6, 1);
    for (let i = 0; i < 6; i++) expect(get('g' + i).scale.x).toBeCloseTo(1, 1);
    run('shift', 2, 2);
    run('ready', 2, 3, 2);
    for (const id of ['luoiA', 'luoiB']) {
      const blade = get(id), tip = blade.localToWorld(new Vector3(0, 2.35, 2.36));
      expect(Math.abs(blade.position.x)).toBeGreaterThan(2);
      expect(tip.x * blade.position.x).toBeLessThan(0);
      expect(tip.y).toBeGreaterThan(get('head').position.y + 1);
    }
    run('dead', 2, 3.5);
    expect(disk.position.distanceTo(get('chuong').position)).toBeLessThan(0.85);
    run('dead', 2, RULES.slain, 3.53);
    expect(get('matR').scale.y).toBeLessThan(0.04);
    expect(disk.visible).toBe(false);
    model.reset();
    run('intro', 0, 0.8);
    expect(get('matR').scale.y).toBeCloseTo(1);
    expect(disk.visible).toBe(false);
    // Tên g2 và g3 cũng được dùng cho xương của hai gương.
    const layers = model.root.children.filter(o => o.type === 'SkinnedMesh' && ['g2', 'g3', 'guong'].includes(o.name));
    expect(layers.length).toBeGreaterThan(0);
    expect(layers.every(o => !o.visible)).toBe(true);
  });

  it.each([0, 1, 2])('tâm điểm yếu pha %i nằm trong hộp đạn cũ khi lộ', phase => {
    const { b, get, run } = cat();
    b.weak = { id: 'open', until: 5 };
    run('exposed', phase, 2);
    const point = phase === 0 ? get('chuong').localToWorld(new Vector3(0, -0.66, 0))
      : phase === 1 ? get('head').localToWorld(new Vector3(0, 0.714, -0.79)) : get('nut').position;
    const box = BODY.phases[phase].weak[0];
    point.toArray().forEach((q, i) => {
      expect(q).toBeGreaterThanOrEqual(box[i]);
      expect(q).toBeLessThanOrEqual(box[i + 3]);
    });
  });
});
