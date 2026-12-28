import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/than';
import { BODY } from '../../src/game/vucDa/bosses/than.body';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, sceneFrame, SCENES } from '../../src/game/vucDa/cutscene';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { toWorld } from '../../src/world/kheVong/layout';

function monkey() {
  const model = view();
  const b: BossPose = {
    kind: 'than', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, end: number, start = 0) {
    Object.assign(b, { state, phase, frac: [1, .61, .3][phase] });
    for (let i = Math.round(start*30); i <= Math.round(end*30); i++) {
      model.update({ ...b, introT: i/30 }, i/30, 1/30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose };
}

describe('Thân · Lục Tý Hầu Vương', () => {
  it('đu xích, đáp hai tay, ngẩng mặt đúng khung rồi vào thế chiến đấu', () => {
    const { b, model, pose, get } = monkey();
    Object.assign(b, toWorld(SCENES.than.stage,24,30), { yaw: Math.PI });
    const frame = sceneFrame('than', b, () => true);
    pose('intro',0,1.32);
    expect(model.root.position.y).toBeGreaterThan(b.y + 1.5);
    expect(get('hook').position.y).toBeGreaterThan(get('bF').position.y);
    pose('intro',0,2.61,1.35);
    expect(get('daVo').visible).toBe(true);
    for (const n of ['aF','bF']) expect(get(n).position.y).toBeCloseTo(.52,1);
    expect(get('eyeL').scale.y).toBeLessThan(.03);
    pose('intro',0,3.85,2.64);
    const c = sceneCam('than',3.85,frame), cam = new PerspectiveCamera(c.fov,16/9,.05,100);
    cam.position.set(c.x,c.y,c.z);
    cam.lookAt(c.lx,c.ly,c.lz);
    cam.updateMatrixWorld();
    for (const n of ['eyeL','eyeR']) {
      expect(get(n).scale.y).toBeCloseTo(1);
      const eye = get(n).getWorldPosition(new Vector3()).project(cam);
      expect(Math.abs(eye.x)).toBeLessThan(.62);
      expect(Math.abs(eye.y)).toBeLessThan(.54);
      expect(Math.abs(eye.z)).toBeLessThan(1);
    }
    pose('intro',0,INTRO,3.88);
    expect(model.root.position.distanceTo(new Vector3(b.x,b.y,b.z))).toBeLessThan(.001);
    expect(SCENES.than.secs).toBe(INTRO);
    expect(SCENES.chet_than.secs).toBe(RULES.slain);
  });

  it('bung đúng cặp tay, buông cột lần lượt và tắt sét khi gục hoặc chơi lại', () => {
    const { model, get, pose } = monkey();
    const arms = () => ['aF','bF','eF','fF','gF','hF'].filter(n => get(n).scale.x > .1).length;
    pose('ready',0,1);
    expect(arms()).toBe(2);
    pose('shift',1,2);
    expect(arms()).toBe(4);
    expect(get('ore0').scale.x).toBeGreaterThan(.8);
    expect(get('loiHoan').visible).toBe(false);
    pose('shift',2,2);
    expect(arms()).toBe(6);
    expect(get('plume').scale.x).toBeCloseTo(1);
    expect(get('loiHoan').visible).toBe(true);
    pose('dead',2,1.04);
    expect(get('pil0').position.y).toBeLessThan(get('pil1').position.y);
    pose('dead',2,RULES.slain,1.07);
    for (const name of ['pil0','pil1']) expect(get(name).position.y).toBeCloseTo(.48);
    for (const name of ['daVo','loiHoan','tiaLua']) expect(get(name).visible).toBe(false);
    expect(get('eyeR').scale.y).toBeLessThan(.01);
    model.reset();
    pose('intro',0,.71);
    expect(arms()).toBe(2);
    expect(get('eyeR').scale.y).toBe(1);
    expect(get('plume').scale.x).toBeLessThan(.01);
  });

  it('không nhấc lại cột đã rơi khi hạ boss đang lộ ngực', () => {
    const { get, pose } = monkey();
    pose('exposed',2,1.6);
    const at = get('pil0').position.clone();
    pose('dead',2,1.17);
    expect(get('pil0').position.distanceTo(at)).toBeLessThan(.001);
    expect(get('daVo').visible).toBe(false);
  });

  it.each([0,1,2])('tâm đĩa sáng nằm trong vùng trúng đạn pha %i', phase => {
    const { b, get, pose } = monkey();
    b.weak = { id: 'open', until: 5 };
    const box = BODY.phases[phase].weak[0];
    for (let tick = 0; tick <= 90; tick++) {
      pose('exposed',phase,tick/30,tick/30);
      if (tick < 12) continue;
      const center = phase === 0 ? get('sock').localToWorld(new Vector3(.01,-.02,-.16))
        : phase === 1 ? get('palm').localToWorld(new Vector3(.04,0,0))
          : get('hub').localToWorld(new Vector3(0,0,-.04));
      center.toArray().forEach((x,i) => {
        expect(x).toBeGreaterThanOrEqual(box[i]);
        expect(x).toBeLessThanOrEqual(box[i+3]);
      });
      expect(get('loiHoan').visible).toBe(false);
    }
  });
});
