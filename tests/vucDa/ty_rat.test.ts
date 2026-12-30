import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ty_rat';
import { BODY } from '../../src/game/vucDa/bosses/ty_rat.body';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';

function rat() {
  const model = view();
  const b: BossPose = {
    kind: 'ty_rat', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  const point = (name: string) => get(name).getWorldPosition(new Vector3());
  function pose(state: BossPose['state'], phase: number, end: number, start = 0) {
    for (let i = Math.round(start * 30); i <= Math.round(end * 30); i++) {
      model.update({ ...b, state, phase, frac: [1, 0.6, 0.2][phase], introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, point, pose };
}

function inside(point: Vector3, box: readonly number[]) {
  point.toArray().forEach((v, i) => {
    expect(v).toBeGreaterThanOrEqual(box[i]);
    expect(v).toBeLessThanOrEqual(box[i + 3]);
  });
}

describe('Tý · Phán Quan Âm Phủ', () => {
  it('trồi khỏi đất, có thể bỏ qua phim trước khi nện vuốt', () => {
    const { model, pose, get, point } = rat();
    pose('intro', 0, 0.54);
    expect(model.root.position.y).toBeLessThan(-1);
    expect(get('daTy').visible).toBe(true);
    pose('ready', 0, 0.57, 0.57);
    expect(model.root.position.y).toBe(0);
    expect(point('head').y).toBeGreaterThan(2);
    expect(get('daTy').visible).toBe(false);
  });
  it('pha hai ghì xích, pha ba giương tay và mở vòng ấn cùng áo choàng', () => {
    const { get, pose, point } = rat();
    pose('ready', 1, 1);
    expect(point('day').distanceTo(point('haR'))).toBeLessThan(0.01);
    expect(point('lu').y).toBeLessThan(3);
    expect(point('biaR').y).toBeGreaterThan(5);
    expect(get('aoR').scale.x).toBeLessThan(0.01);
    expect(get('anTy').scale.x).toBeLessThan(0.01);
    const wrist = point('haL');
    pose('shift', 2, 1);
    expect(get('anTy').scale.x).toBeCloseTo(0.5, 1);
    pose('ready', 2, 2);
    expect(point('haL').y - wrist.y).toBeGreaterThan(1);
    expect(point('lu').y).toBeGreaterThan(3.5);
    expect(get('aoR').scale.x).toBeCloseTo(1);
    expect(get('anTy').scale.x).toBeCloseTo(1);
    expect(get('hon0').scale.x).toBeGreaterThan(0.8);
  });
  it.each(['khoaHam', 'tui', 'truc'])('điểm yếu %s nằm đúng vùng trúng đạn khi mở', name => {
    const { b, pose, point, get } = rat();
    const phase = ['khoaHam', 'tui', 'truc'].indexOf(name);
    b.weak = { id: 'a', until: 5 };
    pose('exposed', phase, 2);
    inside(point(name), BODY.phases[phase].weak![0]);
    if (phase === 1) expect(get('lu').scale.x).toBeLessThan(0.02);
    expect(get('anTy').scale.x).toBeLessThan(0.01);
  });
  it('thu ấn cho người chơi ngắm hai khóa đuôi', () => {
    const { b, pose, get } = rat();
    b.locks = { k1: 'lit', k2: 'lit' };
    pose('solve', 2, 2);
    expect(get('anTy').scale.x).toBeLessThan(0.01);
    expect(get('hon0').scale.x).toBeLessThan(0.01);
    for (const key of ['k1', 'k2']) {
      inside(get(key).localToWorld(new Vector3(0, -0.44, 0)), BODY.phases[2].locks![key][0]);
    }
  });
  it('răng rời hàm, lư lật và hồn bay lên trước khi kết thúc phim', () => {
    const { pose, point, model, get } = rat();
    pose('ready', 2, 1);
    pose('dead', 2, 2.55);
    const tooth = point('nanh'), spirit = point('hon1');
    expect(tooth.y).toBeLessThan(0.25);
    expect(point('lu').y).toBeLessThan(1);
    pose('dead', 2, 3.4, 2.58);
    expect(point('hon1').y).toBeGreaterThan(spirit.y);
    expect(point('nanh').distanceTo(tooth)).toBeLessThan(0.01);
    pose('dead', 2, 4.6, 3.43);
    expect(get('hon1').scale.x).toBeLessThan(0.02);
    model.reset();
    pose('ready', 0, 0);
    expect(point('nanh').y).toBeGreaterThan(1);
  });
  it('cả hai cảnh giữ đúng thời lượng và bám vị trí Tý trên sân', () => {
    for (const id of ['ty_rat', 'chet_ty_rat'] as const) {
      const scene = SCENES[id];
      expect(scene.secs).toBe(id === 'ty_rat' ? INTRO : RULES.slain);
      expect(scene.title).toBeLessThan(scene.secs);
      expect(scene.shots.length).toBeGreaterThanOrEqual(4);
      for (const { at } of scene.shots) {
        const c = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const moved = sceneCam(id, at, { x: 13, z: -6, yaw: Math.PI / 2 });
        expect(moved.x).toBeCloseTo(13 + c.z);
        expect(moved.lz).toBeCloseTo(-6 - c.lx);
      }
    }
  });
});
