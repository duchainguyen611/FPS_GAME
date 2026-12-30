import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { ThietGiacView } from '../../src/game/vucDa/bosses/thiet_giac';
import { BODY } from '../../src/game/vucDa/bosses/thiet_giac.body';
import { spineY } from '../../src/game/vucDa/bosses/thiet_giac_giap';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, sceneFrame, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { marks } from '../../src/world/kheVong/layout';

function pig() {
  const model = new ThietGiacView(), wagon = model.wagon = new Group();
  const b: BossPose = {
    kind: 'thiet_giac', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, end: number, start = 0) {
    Object.assign(b, { state, phase });
    for (let i = Math.round(start * 30); i <= Math.round(end * 30); i++) {
      model.update({ ...b, introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose, wagon };
}

function inside(point: Vector3, box: readonly number[]) {
  point.toArray().forEach((n, i) => {
    expect(n).toBeGreaterThanOrEqual(box[i]);
    expect(n).toBeLessThanOrEqual(box[i + 3]);
  });
}

describe('Hợi · Thiết Trư Hỏa Giác', () => {
  it('toa nằm trên đường ray trước cú húc, văng lên, biến mất khi bỏ qua phim', () => {
    const { b, model, pose, wagon } = pig();
    Object.assign(b, marks(2, 'B')[0], {yaw: Math.PI});
    pose('intro', 0, 1.76);
    expect(wagon.visible).toBe(true);
    expect(wagon.position.y).toBeCloseTo(b.y);
    pose('intro', 0, 2.21, 1.8);
    expect(wagon.position.y).toBeGreaterThan(b.y + 2);
    expect(Math.abs(wagon.rotation.z)).toBeGreaterThan(1);
    pose('ready', 0, 2.24, 2.24);
    expect(wagon.visible).toBe(false);
    expect(model.root.position.x).toBeCloseTo(b.x);
    model.reset();
    expect(wagon.visible).toBe(false);
  });

  it('mắt nằm trong khung cận, há miệng khi gầm rồi trả về tư thế chiến đấu', () => {
    const { b, model, pose, get } = pig();
    Object.assign(b, marks(2, 'B')[0], {yaw: Math.PI});
    pose('intro', 0, 4.71);
    const c = sceneCam('thiet_giac', 4.71, sceneFrame('thiet_giac', b, () => true));
    const cam = new PerspectiveCamera(c.fov, 16 / 9, .05, 100);
    cam.position.set(c.x, c.y, c.z); cam.lookAt(c.lx, c.ly, c.lz); cam.updateMatrixWorld();
    for (const x of [-.62, .62]) {
      const eye = get('dauHoi').localToWorld(new Vector3(x, .24, -1.56)).project(cam);
      expect(Math.max(Math.abs(eye.x), Math.abs(eye.y))).toBeLessThan(.72);
      expect(Math.abs(eye.z)).toBeLessThan(1);
    }
    pose('intro', 0, 5.66, 4.74);
    expect(get('hamHoi').rotation.x).toBeLessThan(-.72);
    pose('intro', 0, INTRO, 5.69);
    expect(get('hamHoi').rotation.x).toBeGreaterThan(-.36);
    expect(model.root.position.distanceTo(new Vector3(b.x, b.y, b.z))).toBeLessThan(.001);
    expect(SCENES.thiet_giac.secs).toBe(INTRO);
    expect(SCENES.chet_thiet_giac.secs).toBe(RULES.slain);
  });

  it('khóa và tâm ba điểm yếu khớp vùng bắn', () => {
    const { b, get, pose } = pig();
    b.locks.k1 = 'lit';
    pose('solve', 0, 1);
    inside(get('khoaHoi').getWorldPosition(new Vector3()), BODY.phases[0].locks!.k1[0]);
    b.weak = {id: 'a', until: 5};
    pose('exposed', 0, 1);
    inside(get('dauHoi').localToWorld(new Vector3(-1, -.51, -1.52)), BODY.phases[0].weak[0]);
    pose('exposed', 1, 1);
    inside(get('vanHoiR').localToWorld(new Vector3(0, 0, .08)), BODY.phases[1].weak[0]);
    pose('exposed', 2, 1);
    inside(get('songHoi').localToWorld(new Vector3(0, spineY(-1.34), -1.34)), BODY.phases[2].weak[0]);
  });

  it('chồm lên ở pha hai, xòe kiếm từ hai thành tám ở pha ba', () => {
    const { get, pose } = pig();
    const blades = get('kiemHoi') as InstancedMesh, mat = new Matrix4();
    const lifted = () => Array.from({length: blades.count}, (_, i) => {
      blades.getMatrixAt(i, mat); return new Vector3(0, 1, 0).transformDirection(mat).y;
    }).filter(y => y > .33).length;
    pose('ready', 0, .7); expect(lifted()).toBe(0);
    pose('shift', 1, 1);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeGreaterThan(4);
    pose('ready', 1, 1); expect(lifted()).toBe(2);
    pose('ready', 2, 1); expect(lifted()).toBe(8);
  });

  it('khi gục tắt mắt, trả lại dáng ban đầu sau khi dựng lại', () => {
    const { model, pose, get } = pig();
    const eyes = (get('dauHoi').children[1] as Mesh).material as MeshBasicMaterial;
    pose('ready', 2, 1); pose('dead', 2, 4.6);
    expect(eyes.color.r).toBeLessThan(.01);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeLessThan(1.5);
    model.reset(); pose('ready', 0, 1);
    expect(eyes.color.r).toBeGreaterThan(1);
    expect(get('dauHoi').getWorldPosition(new Vector3()).y).toBeGreaterThan(2.6);
  });
});
