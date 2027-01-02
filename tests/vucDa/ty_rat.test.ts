import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ty_rat';
import { BODY } from '../../src/game/vucDa/bosses/ty_rat.body';
import { C, M } from '../../src/game/vucDa/bosses/ty_rat_phim';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { film } from '../../src/game/vucDa/films/ty_rat';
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
  it('phim ra mắt: chui ra từ vách ngoài sân, bò chúc đầu, đi liền mạch tới đúng chỗ rồi đứng yên', () => {
    const { model, b } = rat(), root = model.root, was = new Vector3(), open = SCENES.ty_rat.open ?? 0, spot = new Vector3(7, .41, 2), head = new Vector3();
    b.x = spot.x; b.y = spot.y; b.z = spot.z; b.yaw = Math.PI / 2;
    let longest = 0, steep = 0;
    for (let n = Math.round(-open * 60); n <= film.calm[1] * 60; n++) {
      const i = n / 60;
      model.update({ ...b, state: 'intro', introT: i }, i + open, 1 / 60);
      if (n > -open * 60) longest = Math.max(longest, was.distanceTo(root.position));
      was.copy(root.position);
      if (i < M.burst - .2) {
        expect(root.position.y).toBeGreaterThan(b.y + 7);
        expect(Math.hypot(root.position.x - b.x, root.position.z - b.z)).toBeGreaterThan(26);
      }
      // Bám vách: mũi chúc thẳng xuống, lưng quay ra sân
      if (i > M.cling && i < M.kick) steep = Math.max(steep, -head.set(0, 0, -1).applyQuaternion(root.quaternion).y);
      if (i > M.land) expect(root.position.y).toBeGreaterThan(b.y - .6);
      if (i >= film.calm[0]) {
        expect(root.position.distanceTo(spot)).toBeLessThan(.02);
        expect(root.rotation.y).toBeCloseTo(b.yaw);
        expect(root.rotation.x).toBeCloseTo(0);
      }
    }
    expect(steep).toBeGreaterThan(.8);
    expect(longest).toBeLessThan(1.2);   // không khung nào nhảy cóc
  });
  it('bỏ qua phim giữa chừng thì đứng ngay đúng chỗ, không còn nghiêng theo vách', () => {
    const { model, pose, get, point } = rat();
    pose('intro', 0, .5);
    expect(model.root.position.y).toBeGreaterThan(4);
    pose('ready', 0, .53, .53);
    expect(model.root.position.toArray()).toEqual([0, 0, 0]);
    expect(model.root.rotation.x).toBeCloseTo(0);
    expect(model.root.rotation.z).toBeCloseTo(0);
    expect(point('head').y).toBeGreaterThan(2);
    expect(get('daTy').visible).toBe(false);
  });
  it('lúc nói: dựng hai chân chỉ mặt, rạp xuống gạch bốn đường, rồi giáng bàn tay đúng chữ cuối', () => {
    const { model, b, point } = rat(), tall: number[] = [], low = (s: number) => tall[Math.round(s * 196)];
    let palm = 9;
    for (let n = 0; n <= 196; n++) {
      const s = n / 196;
      model.update({ ...b, state: 'intro', introT: M.stood + .8 * s, boast: s }, 20 + n / 60, 1 / 60);
      tall.push(point('head').y);
      if (n === Math.round((C.seal + .02) * 196)) palm = point('haR').y;
    }
    for (const c of C.jab) expect(low(c)).toBeGreaterThan(tall[0] + 1.5);
    for (const c of C.mark) expect(low(c + .02)).toBeLessThan(tall[0]);
    expect(low(.82)).toBeGreaterThan(tall[0] + 1.5);
    expect(palm).toBeLessThan(.7);
    // Hết cảnh hiện tên thì đã lùi về chỗ đứng
    for (let n = 0; n <= 102; n++) model.update({ ...b, state: 'intro', introT: M.hush + n / 60 }, 24 + n / 60, 1 / 60);
    expect(model.root.position.length()).toBeLessThan(.05);
  });
  it('máy quay phim ra mắt nằm trong sân 52 × 44, cảnh đứng nói đủ dài', () => {
    for (const v of SCENES.ty_rat.shots) for (const p of [v.from, v.to ?? v.from]) {
      expect(Math.min(p[0], p[1])).toBeGreaterThanOrEqual(0);
      expect(p[0]).toBeLessThanOrEqual(52); expect(p[1]).toBeLessThanOrEqual(44);
    }
    expect(film.calm[0]).toBeGreaterThanOrEqual(film.stood);
    expect(film.calm[1] - film.calm[0]).toBeGreaterThan(.3);
    expect(SCENES.ty_rat.shots.at(-1)!.at).toBeLessThan(6.6);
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
      for (const { at } of scene.shots.filter(v => !v.yard)) {
        const c = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const moved = sceneCam(id, at, { x: 13, z: -6, yaw: Math.PI / 2 });
        expect(moved.x).toBeCloseTo(13 + c.z);
        expect(moved.lz).toBeCloseTo(-6 - c.lx);
      }
    }
  });
});
