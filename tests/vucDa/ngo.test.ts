import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ngo';
import { BODY } from '../../src/game/vucDa/bosses/ngo.body';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';

function horse() {
  const model = view();
  const boss: BossPose = {
    kind: 'ngo', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 2, beatEnd: 4, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const bone = (name: string) => model.root.getObjectByName(name)!;
  const sparks = bone('tanLuaNgo') as InstancedMesh;
  function draw(state: BossPose['state'], phase: number, end: number, start = 0) {
    for (let n = Math.round(start * 30); n <= Math.round(end * 30); n++) {
      model.update({ ...boss, state, phase, introT: n / 30, frac: [1, .62, .22][phase] }, n / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, boss, bone, sparks, draw };
}

describe('Ngọ · Thiên Mã Phần Thiên', () => {
  it('nâng giáp theo pha ở cả đầu, vai, ngực, chân và vạt áo', () => {
    const { bone, sparks, draw } = horse();
    const red = ['matNa', 'giapL', 'hongL', 'vaiR', 'ungbF', 'ungdF'];
    const gold = ['vuongMien', 'canhL', 'coR', 'daiLua', 'aoR', 'luabF', 'luacF'];
    draw('ready', 0, 1);
    for (const name of [...red, ...gold, 'wheelL']) expect(bone(name).scale.x).toBeLessThan(.01);
    expect(sparks.visible).toBe(true);
    draw('shift', 1, 1.94);
    for (const name of red) expect(bone(name).scale.x).toBeCloseTo(1);
    for (const name of gold) expect(bone(name).scale.x).toBeLessThan(.01);
    const width = bone('wheelR').position.x;
    draw('shift', 2, 1.94);
    draw('ready', 2, 1);
    for (const name of gold) expect(bone(name).scale.x).toBeCloseTo(1);
    expect(bone('wheelR').position.x).toBeGreaterThan(width + .9);
    expect(bone('aF').position.y).toBeGreaterThan(3);
    expect(bone('dF').position.y).toBeCloseTo(.5);
    expect(sparks.count).toBeGreaterThan(200);
    expect(sparks.count).toBeLessThanOrEqual(sparks.instanceMatrix.count);
  });

  it.each([
    { phase: 0, name: 'ember' },
    { phase: 1, name: 'lamp' },
    { phase: 2, name: 'heart' },
  ])('để lộ đúng tâm điểm yếu $name trong vùng bắn', ({ phase, name }) => {
    const { draw, boss, bone } = horse();
    boss.weak = { id: 'a', until: 5 };
    draw('exposed', phase, 1.5);
    const box = BODY.phases[phase].weak![0];
    expect(bone(name).scale.x).toBeGreaterThan(.9);
    bone(name).getWorldPosition(new Vector3()).toArray().forEach((v, i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
  });

  it('xoay bánh về đúng trục lăn khi phóng ở hai làn', () => {
    const { boss, draw, bone } = horse();
    boss.action = 'F';
    draw('warn', 2, 1.96);
    draw('active', 2, 3, 2);
    for (const [name, x] of [['wheelL', -4], ['wheelR', 4]] as const) {
      const wheel = bone(name);
      expect(wheel.position.x).toBeCloseTo(x);
      expect(wheel.position.y).toBeCloseTo(1.62);
      expect(new Vector3(1, 0, 0).applyQuaternion(wheel.quaternion).x).toBeCloseTo(1);
    }
  });

  it('phi từ sườn sân, dựng vó rồi hạ xuống đúng mốc trước khi hiện tên', () => {
    const { model, draw, bone } = horse();
    draw('intro', 0, 1.2);
    expect(model.root.position.x).toBeLessThan(-3);
    expect(model.root.position.z).toBeLessThan(2);
    draw('intro', 0, 4.7, 1.23);
    expect(bone('aF').position.y).toBeGreaterThan(3);
    draw('intro', 0, SCENES.ngo.title, 4.73);
    expect(model.root.position.length()).toBeLessThan(.01);
    expect(bone('aF').position.y).toBeCloseTo(.5, 1);
  });

  it('bỏ qua cảnh phi vào trả ngay vị trí và hướng trong sân', () => {
    const { boss, model, draw } = horse();
    boss.x = 5; boss.z = -3; boss.yaw = Math.PI / 2;
    draw('intro', 0, .3);
    expect(model.root.position.z).toBeGreaterThan(3);
    draw('ready', 0, .033);
    expect(model.root.position.toArray()).toEqual([5, 0, -3]);
    expect(model.root.rotation.y).toBeCloseTo(boss.yaw);
  });

  it('bánh lăn thành than, lửa tắt và không còn giáp pha cuối khi chơi lại', () => {
    const { model, draw, sparks, bone } = horse();
    draw('ready', 2, 1);
    draw('dead', 2, 2.2);
    expect(bone('wheelL').position.z).toBeLessThan(-5);
    draw('dead', 2, 4.94, 2.23);
    for (const name of ['wheelL', 'wheelR']) expect(bone(name).scale.x).toBeLessThan(.01);
    expect(bone('coal').scale.x).toBeCloseTo(1);
    expect(sparks.visible).toBe(false);
    model.reset();
    draw('ready', 0, .5);
    expect(sparks.visible).toBe(true);
    expect(bone('aoR').scale.x).toBeLessThan(.01);
  });

  it('máy quay và nhịp phim riêng bám theo hướng ngựa, giữ thời lượng', () => {
    for (const id of ['ngo', 'chet_ngo'] as const) {
      const s = SCENES[id];
      expect(s.secs).toBe(id === 'ngo' ? INTRO : RULES.slain);
      expect(s.title).toBeLessThan(s.secs);
      expect(s.shots.length).toBeGreaterThanOrEqual(5);
      expect(s.beats.map(b => b.at)).toEqual(s.beats.map(b => b.at).sort((a, b) => a-b));
      for (const { at } of s.shots) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const rotated = sceneCam(id, at, { x: 4, z: 6, yaw: Math.PI / 2 });
        expect(rotated.x).toBeCloseTo(4 + cam.z);
        expect(rotated.lz).toBeCloseTo(6 - cam.lx);
      }
    }
  });
});
