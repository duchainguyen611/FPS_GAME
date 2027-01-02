import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/dau';
import { BODY } from '../../src/game/vucDa/bosses/dau.body';
import { C, M, WAY } from '../../src/game/vucDa/bosses/dau_phim';
import { RULES } from '../../src/game/vucDa/config';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { FILMS } from '../../src/game/vucDa/films';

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
    const { b, model, pose, fx, get } = rooster();
    b.x = 12; b.y = 0.51; b.z = -22; b.yaw = Math.PI / 2;
    pose('intro', 0, 0.74);
    expect(model.root.position.y).toBeGreaterThan(b.y + 2);
    expect(Math.hypot(get('body').rotation.x, get('body').rotation.z)).toBeGreaterThan(.5);
    pose('ready', 0, 0);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    expect(model.root.rotation.toArray().slice(0, 3)).toEqual([0, b.yaw, 0]);
    model.reset();
    pose('intro', 0, M.land + .2, M.land - 1);
    expect(model.root.position.y).toBeCloseTo(b.y);
    expect(fx.count).toBeGreaterThan(20);
    pose('intro', 0, M.stop + .1, M.land + .2);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
  });

  it('bay từ ngoài sân vào liền một mạch, không có khung nào nhảy chỗ', () => {
    const { b, model } = rooster();
    const first = WAY.spot(M.show), last = WAY.spot(M.stop);
    expect(first.x < 0 && first.y < 0 && first.h > 30).toBe(true);
    expect([last.x, last.y, last.h]).toEqual([20, 30, 0]);
    const was = new Vector3(), head = new Vector3(), old = new Vector3();
    let far = 99;
    for (let n = Math.round(M.show * 60); n <= M.stood * 60; n++) {
      model.update({ ...b, state: 'intro', introT: n / 60 }, n / 60 + 9, 1 / 60);
      model.root.updateMatrixWorld(true);
      const p = model.root.position, step = p.distanceTo(was), d = Math.hypot(p.x, p.z);
      model.root.getObjectByName('head')!.getWorldPosition(head);
      if (n > M.show * 60) {
        expect(step).toBeLessThan(n / 60 < M.low - .2 ? 5 : 1.1);
        if (n / 60 > M.low - .2) expect(head.distanceTo(old)).toBeLessThan(2);
      }
      expect(p.y).toBeGreaterThan(-.001);
      if (n / 60 > M.brake) { expect(d).toBeLessThanOrEqual(far + .001); far = d; }
      was.copy(p); old.copy(head);
    }
    expect(model.root.position.length()).toBeCloseTo(0);
  });

  it('đứng yên một chỗ suốt cảnh nói, hai cú đá giơ đúng chân, hai cánh khép chéo rồi về thế nghỉ', () => {
    const { b, model } = rooster();
    const film = FILMS.dau, at = (name: string) => model.root.getObjectByName(name)!;
    const tip = (side: 'L' | 'R') => at('ir0' + side).localToWorld(new Vector3(side === 'L' ? -.5 : .5, -3.4, .1));
    const go = (s: number, from: number) => {
      for (let n = Math.round(from * 90); n <= Math.round(s * 90); n++) {
        const k = n / 90;
        model.update({ ...b, state: 'intro', introT: film.calm[0] + .3, boast: k }, 20 + k * 3, 1 / 30);
        expect(model.root.position.x).toBeCloseTo(0);
        expect(model.root.position.z).toBeCloseTo(0);
        expect(model.root.position.y).toBeLessThan(2.2);
      }
      model.root.updateMatrixWorld(true);
    };
    go(C.rise + .03, 0);
    expect(tip('R').x - tip('L').x).toBeGreaterThan(7);
    go(C.kick[0], C.rise + .03);
    expect(model.root.position.y).toBeGreaterThan(.8);
    expect(at('cF').position.z).toBeLessThan(at('dF').position.z - 1);
    go(C.kick[1], C.kick[0]);
    expect(at('dF').position.z).toBeLessThan(at('cF').position.z - 1);
    go(C.cut + .02, C.kick[1]);
    expect(model.root.position.y).toBeCloseTo(0);
    expect(tip('R').x).toBeLessThan(tip('L').x);
    go(1, C.cut + .02);
    for (let n = 0; n <= 60; n++) model.update({ ...b, state: 'intro', introT: M.hush + n / 40 }, 24 + n / 30, 1 / 30);
    model.update({ ...b, state: 'ready' }, 27, 1 / 30);
    expect(model.root.position.toArray()).toEqual([0, 0, 0]);
  });

  it('máy quay của phim luôn đứng trong sân, tiếng và cú đánh lấy đúng mốc của thân', () => {
    const { scene, cues, hits } = FILMS.dau;
    for (const v of scene.shots) for (const [x, y, h] of [v.from, v.to]) {
      expect(x > 0 && x < 40 && y > 0 && y < 38 && h > .3).toBe(true);
    }
    for (const t of [M.stick, M.pull, M.fold, M.snap, M.jerk]) expect(cues.some((c) => c[0] === t)).toBe(true);
    expect(cues.some((c) => c[1] === 'd' && Math.abs(c[0] - M.land) < .05)).toBe(true);
    expect(hits).toEqual([C.kick[0], C.kick[1], C.down, C.cut]);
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
      for (const { at } of scene.shots.filter(v => !v.yard)) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const turned = sceneCam(id, at, { x: 7, z: 11, yaw: Math.PI / 2 });
        expect(turned.x).toBeCloseTo(7 + cam.z);
        expect(turned.lz).toBeCloseTo(11 - cam.lx);
      }
    }
  });
});
