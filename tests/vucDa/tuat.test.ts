import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/tuat';
import { BODY } from '../../src/game/vucDa/bosses/tuat.body';
import { RULES } from '../../src/game/vucDa/config';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';

function dog() {
  const model = view();
  const b: BossPose = {
    kind: 'tuat', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, t: number, start = 0) {
    for (let i = Math.round(start * 30); i <= Math.round(t * 30); i++) {
      model.update({ ...b, state, phase, frac: [1, 0.62, 0.2][phase], introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose, fx: get('loiKhuyen') as InstancedMesh };
}

describe('Tuất · Tam Thủ Lôi Khuyển', () => {
  it('đổi cả yếm, giáp đầu và chân khi từ một đầu qua song ảnh rồi tam thủ', () => {
    const { get, pose, fx } = dog();
    const silver = ['giapBac', 'tranBac', 'giapChanL', 'giapChanR', 'shoulders'];
    const gold = ['muVang', 'ungL', 'ungR', 'taL', 'taR'];
    pose('ready', 0, 1);
    expect(get('neckL').scale.x).toBeLessThan(0.01);
    expect(get('bib').scale.x).toBe(1);
    for (const n of [...silver, ...gold]) expect(get(n).scale.x).toBeLessThan(0.01);
    pose('shift', 1, 2);
    expect(get('neckL').scale.x).toBeCloseTo(1);
    expect(get('bib').scale.x).toBeLessThan(0.01);
    for (const n of silver) expect(get(n).scale.x).toBeCloseTo(1);
    for (const n of gold) expect(get(n).scale.x).toBeLessThan(0.01);
    const blue = fx.count;
    pose('shift', 2, 2);
    for (const n of silver) expect(get(n).scale.x).toBeLessThan(0.01);
    for (const n of gold) expect(get(n).scale.x).toBeCloseTo(1);
    expect(fx.count).toBeGreaterThan(blue + 150);
    expect(fx.count).toBeLessThanOrEqual(fx.instanceMatrix.count);
    expect(get('muVang').parent).toBe(get('headM'));
    expect(get('ungL').parent).toBe(get('a1'));
  });

  it.each([
    { phase: 0, bone: 'gem', y: 0, z: -0.02 },
    { phase: 1, bone: 'coil', y: 0.77, z: -0.62 },
    { phase: 2, bone: 'cell', y: -0.054, z: -0.35 },
  ])('tâm lõi $bone còn nằm trong vùng trúng đạn khi mở', ({ phase, bone, y, z }) => {
    const { b, pose, get, fx } = dog();
    b.weak = { id: 'a', until: 5 };
    pose('exposed', phase, 1.5);
    const box = BODY.phases[phase].weak![0];
    const p = get(bone).localToWorld(new Vector3(0, y, z));
    p.toArray().forEach((v, i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i + 3]);
    });
    expect(fx.count).toBeLessThan(60);
  });

  it('tiếp đất đúng điểm xuất phát và không bị treo giữa không trung khi bỏ qua', () => {
    const { b, model, pose, fx } = dog();
    b.x = 12; b.y = 0.51; b.z = -22; b.yaw = Math.PI / 2;
    pose('intro', 0, 1.7);
    expect(model.root.position.y).toBeGreaterThan(b.y + 2);
    pose('ready', 0, 0);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    model.reset();
    pose('intro', 0, 2.32);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    expect(fx.count).toBeGreaterThan(20);
  });

  it('gông tách thành ba mảnh, vòng sét tắt và có thể dựng lại boss', () => {
    const { pose, fx, get, model } = dog();
    pose('ready', 2, 1);
    const high = get('headM').getWorldPosition(new Vector3()).y;
    pose('dead', 2, 4.7);
    expect(get('headM').getWorldPosition(new Vector3()).y).toBeLessThan(high - 2);
    expect(get('yoke0').rotation.z).toBeGreaterThan(1);
    expect(get('yoke2').rotation.z).toBeLessThan(-1);
    expect(fx.visible).toBe(false);
    model.reset(); pose('ready', 0, 1);
    expect(fx.visible).toBe(true);
    expect(get('muVang').scale.x).toBeLessThan(0.01);
  });

  it('phim xuất hiện và phim gục bám vị trí sân, giữ thời lượng và nhịp theo thứ tự', () => {
    for (const id of ['tuat', 'chet_tuat'] as const) {
      const scene = SCENES[id];
      expect(scene.secs).toBe(id === 'tuat' ? INTRO : RULES.slain);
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
