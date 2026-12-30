import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/dau';
import { BODY } from '../../src/game/vucDa/bosses/dau.body';
import { RULES } from '../../src/game/vucDa/config';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';

function rooster() {
  const model = view();
  const b: BossPose = {
    kind: 'dau', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, t: number, start = 0) {
    for (let i = Math.round(start * 30); i <= Math.round(t * 30); i++) {
      model.update({ ...b, state, phase, frac: [1, 0.62, 0.2][phase], introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose, fx: get('tanLuaDau') as InstancedMesh };
}

describe('Dậu · Kim Kê Phá Nhật', () => {
  it('thay cánh thép bằng giáp tướng và đao rồi bung đủ ba đôi cánh', () => {
    const { get, pose, fx } = rooster();
    pose('ready', 0, 1);
    expect(get('padL').scale.x).toBeLessThan(.01);
    expect(get('halo').scale.x).toBeLessThan(.01);
    pose('shift', 1, 2);
    expect(get('padL').scale.x).toBeCloseTo(1);
    expect(get('dao').scale.x).toBeCloseTo(1);
    pose('ready', 1, 1);
    expect(get('aF').position.x).toBeLessThan(get('bF').position.x);
    pose('shift', 2, 2);
    expect(get('padL').scale.x).toBeLessThan(.01);
    for (const side of ['L','R']) for (let i=0; i<3; i++) {
      expect(get('wa'+i+side).scale.x).toBeCloseTo(1);
    }
    expect(get('halo').scale.x).toBeGreaterThan(.8);
    expect(fx.count).toBeGreaterThan(80);
    expect(fx.count).toBeLessThanOrEqual(fx.instanceMatrix.count);
  });

  it.each([0, 1, 2])('tâm lõi pha %i vẫn nằm trong vùng trúng đạn khi mở', phase => {
    const { b, pose, get, fx } = rooster();
    b.weak = { id: 'a', until: 5 };
    pose('exposed', phase, 1.5);
    const box = BODY.phases[phase].weak![0];
    const p = get('hub').getWorldPosition(new Vector3());
    p.toArray().forEach((v, i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i + 3]);
    });
    expect(fx.count).toBeLessThan(60);
  });

  it('giữ hai nửa cán đao liền nhau khi bổ và quét ngang, thu đao lúc hóa phượng', () => {
    const { b, get, pose, fx } = rooster();
    b.beatFire = 1;
    for (const action of ['B', 'E'] as const) {
      b.action = action;
      pose('warn', 1, .96);
      expect(get('truongDao').visible).toBe(true);
      expect(get('luoiNgoc').visible).toBe(true);
      const before = get('dao').localToWorld(new Vector3(0, 4.42, .57));
      pose('active', 1, 1.28, 1);
      const after = get('dao').localToWorld(new Vector3(0, 4.42, .57));
      expect(before.distanceTo(after)).toBeGreaterThan(1);
      expect(get('dao').matrixWorld.equals(get('dao2').matrixWorld)).toBe(true);
    }
    b.action = '';
    pose('shift', 2, .65);
    expect(get('dao').position.distanceTo(get('dao2').position)).toBeGreaterThan(1);
    pose('shift', 2, 2, .68);
    expect(get('truongDao').visible).toBe(false);
    expect(get('luoiNgoc').visible).toBe(false);
    b.action = 'F';
    for (const beat of [0, 1, 2]) {
      b.beat = beat;
      pose('warn', 2, .96);
      expect(get('hot' + beat + 'R').scale.x).toBeGreaterThan(.5);
      expect(fx.count).toBeLessThanOrEqual(fx.instanceMatrix.count);
    }
  });

  it('chốt đồng vẫn hiện đúng bên ngoài giáp khi khóa sáng', () => {
    const { b, pose, get } = rooster();
    b.locks = { k1: 'lit' };
    pose('solve', 2, 1);
    const box = BODY.phases[2].locks!.k1[0];
    get('knot').getWorldPosition(new Vector3()).toArray().forEach((v,i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
  });

  it('tiếp đất đúng điểm xuất phát và không bị treo giữa không trung khi bỏ qua', () => {
    const { b, model, pose, fx } = rooster();
    b.x = 12; b.y = 0.51; b.z = -22; b.yaw = Math.PI / 2;
    pose('intro', 0, 0.74);
    expect(model.root.position.y).toBeGreaterThan(b.y + 2);
    pose('ready', 0, 0);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    model.reset();
    pose('intro', 0, 2.32);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    expect(fx.count).toBeGreaterThan(20);
  });

  it('tan thành đàn chim, để lại lông đồng rồi khôi phục khi chơi lại', () => {
    const { pose, fx, get, model } = rooster();
    pose('ready', 2, .2);
    pose('dead', 2, 1.15);
    expect(fx.count).toBeLessThanOrEqual(fx.instanceMatrix.count);
    pose('dead', 2, 2, 1.18);
    expect(get('chim0').position.y).toBeGreaterThan(3);
    expect(get('long').position.y).toBeGreaterThan(2);
    pose('dead', 2, 4.4, 2.03);
    expect(get('long').position.y).toBeLessThan(.2);
    expect(get('body').scale.x).toBeLessThan(.01);
    model.reset();
    expect(fx.visible).toBe(false);
    pose('ready', 0, 1);
    expect(get('body').scale.x).toBeCloseTo(1);
    expect(get('halo').scale.x).toBeLessThan(.01);
  });

  it('phim xuất hiện và phim gục bám vị trí sân, giữ thời lượng và nhịp theo thứ tự', () => {
    for (const id of ['dau', 'chet_dau'] as const) {
      const scene = SCENES[id];
      expect(scene.secs).toBe(id === 'dau' ? INTRO : RULES.slain);
      expect(scene.shots.length).toBeGreaterThanOrEqual(4);
      expect(scene.title).toBeLessThan(scene.secs);
      const times = scene.beats.map(b => b.at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      for (const { at } of scene.shots) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const turned = sceneCam(id, at, { x: 7, z: 11, yaw: Math.PI / 2 });
        expect(turned.x).toBeCloseTo(7 + cam.z);
        expect(turned.lz).toBeCloseTo(11 - cam.lx);
      }
    }
  });
});
