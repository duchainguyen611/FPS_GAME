import { InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/dan';
import { BODY } from '../../src/game/vucDa/bosses/dan.body';
import { RULES } from '../../src/game/vucDa/config';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { film } from '../../src/game/vucDa/films/dan';

function tiger() {
  const model = view();
  const b: BossPose = {
    kind: 'dan', x: 0, y: 0, z: 0, yaw: 0, phase: 0, state: 'ready', at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  function pose(state: BossPose['state'], phase: number, t: number, start = 0) {
    for (let i = Math.round(start * 30); i <= Math.round(t * 30); i++) {
      model.update({ ...b, state, phase, frac: [1, 0.62, 0.2][phase], introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  }
  return { model, b, get, pose, fx: get('tanLuaDan') as InstancedMesh };
}

describe('Dần · Hổ Vương Tu La', () => {
  it('rình thấp, đứng rút song đao rồi bỏ giáp vai và nâng hai linh hổ', () => {
    const { pose, get, fx } = tiger();
    pose('ready', 0, 1);
    expect(get('head').position.y).toBeLessThan(3.2);
    expect(get('g2').visible).toBe(false);
    expect(get('p3').visible).toBe(false);
    pose('shift', 1, 2);
    pose('ready', 1, 1);
    expect(get('head').position.y).toBeGreaterThan(6);
    expect(get('g2').visible).toBe(true);
    expect(get('giR').scale.x).toBeCloseTo(1);
    expect(get('kiemL').localToWorld(new Vector3(0,3.48,-.05)).x).toBeGreaterThan(0);
    expect(get('kiemR').localToWorld(new Vector3(0,3.48,-.05)).x).toBeLessThan(0);
    pose('shift', 2, 2);
    pose('ready', 2, 1);
    expect(get('g2').visible).toBe(false);
    expect(get('p3').visible).toBe(true);
    expect(get('luan').scale.x).toBeGreaterThan(1);
    for (const n of ['L','R']) {
      expect(get('ho'+n).position.y).toBeGreaterThan(get('ha'+n+'2').position.y);
      expect(get('ha'+n+'2').position.y).toBeGreaterThan(get('ha'+n).position.y+2);
      expect(get('kiem'+n).scale.x).toBeLessThan(.02);
    }
    expect(fx.count).toBeGreaterThan(120);
    expect(fx.count).toBeLessThanOrEqual(fx.instanceMatrix.count);
  });

  it.each([
    { phase: 0, bone: 'haR', offset: [0,-.6,-.3] },
    { phase: 1, bone: 'chest', offset: [-1.39,.08,-1.4] },
    { phase: 2, bone: 'gay', offset: [0,.32,0] },
  ])('điểm yếu $bone khớp vùng trúng đạn khi lộ giáp', ({ phase, bone, offset }) => {
    const { pose, b, get } = tiger();
    b.weak = { id: 'a', until: 5 };
    pose('exposed', phase, 1.5);
    const point = get(bone).localToWorld(new Vector3().fromArray(offset));
    const box = BODY.phases[phase].weak![0];
    point.toArray().forEach((v,i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
  });

  it('chốt đồng khi sáng nằm đúng dưới họng, rơi khỏi cổ khi vỡ', () => {
    const { pose, b, get } = tiger();
    pose('ready', 2, 1);
    expect(get('khoaCo').visible).toBe(false);
    b.locks = { k1:'lit' };
    pose('solve', 2, 1.5);
    expect(get('khoaCo').visible).toBe(true);
    const box = BODY.phases[2].locks!.k1[0];
    get('k1').localToWorld(new Vector3(0,-.22,-.36)).toArray().forEach((v,i) => {
      expect(v).toBeGreaterThanOrEqual(box[i]);
      expect(v).toBeLessThanOrEqual(box[i+3]);
    });
    b.locks = { k1:'broken' };
    pose('solve', 2, 3, 1.54);
    expect(get('k1').scale.x).toBeLessThan(.02);
  });

  it('không để ánh mắt, hào quang hay giáp lộ thân thật trong chiêu Hổ ảnh', () => {
    const { pose, b, fx, get } = tiger();
    b.action = 'C';
    b.ghosts = [-1,0,1].map(x => ({x:x*3, z:0, yaw:0, real:x===0}));
    pose('warn', 2, .44);
    expect(fx.visible).toBe(false);
    for (const name of ['than','g2','p2','p3','khoaCo']) expect(get(name).visible).toBe(false);
    b.ghosts = [];
    pose('ready', 2, 1);
    expect(get('than').visible).toBe(true);
    expect(fx.visible).toBe(true);
  });

  it('tiếp đất đúng chỗ kể cả khi bỏ qua, hai hồn bay lên và tắt khi gục', () => {
    const { pose, b, model, get, fx } = tiger();
    b.x=7; b.y=.41; b.z=2; b.yaw=Math.PI/2;
    pose('intro', 0, 1.7);   // đang bay từ nóc cổng sang vách phải
    expect(model.root.position.y).toBeGreaterThan(b.y+8);
    expect(Math.hypot(model.root.position.x-b.x, model.root.position.z-b.z)).toBeGreaterThan(10);
    pose('ready', 0, .05);
    expect(model.root.position.toArray()).toEqual([b.x,b.y,b.z]);
    pose('intro', 0, 5);
    expect(fx.count).toBeGreaterThan(40);
    pose('ready', 2, 1);
    const height = get('hoL').position.y;
    pose('dead', 2, 2.4);
    expect(get('hoL').position.y).toBeGreaterThan(height);
    pose('dead', 2, 4.97, 2.43);
    expect(get('hoL').scale.x).toBeLessThan(.02);
    expect(get('head').position.y).toBeLessThan(2);
    model.reset();
    expect(fx.visible).toBe(false);
    pose('ready', 0, 1);
    expect(get('p3').visible).toBe(false);
    expect(get('than').visible).toBe(true);
  });

  it('phim ra mắt: rình trên vách ngoài sân, đi liền mạch, trượt tới đúng chỗ rồi đứng yên', () => {
    const { model, b } = tiger(), root = model.root.position, was = new Vector3(), open = SCENES.dan.open ?? 0;
    b.x=7; b.y=.41; b.z=2; b.yaw=Math.PI/2;
    let longest = 0;
    for (let n = Math.round(-open*60); n <= 5.6*60; n++) {
      const i = n/60;
      model.update({ ...b, state: 'intro', introT: i }, i+open, 1/60);
      if (n > -open*60) longest = Math.max(longest, was.distanceTo(root));
      was.copy(root);
      if (i < -1.9) {
        expect(root.y).toBeGreaterThan(b.y+12);
        expect(Math.hypot(root.x-b.x, root.z-b.z)).toBeGreaterThan(30);
      }
      if (i >= film.calm[0]) {
        expect(root.distanceTo(new Vector3(b.x,b.y,b.z))).toBeLessThan(.02);
        expect(model.root.rotation.y).toBeCloseTo(b.yaw);
        expect(model.root.rotation.x).toBeCloseTo(0);
      }
    }
    expect(longest).toBeLessThan(1.2);   // không khung nào nhảy cóc
  });

  it('lúc nói: rảo sang bên rồi về, chồm lên xé, hết câu đứng đúng chỗ và hướng cũ', () => {
    const { model, b, get } = tiger(), root = model.root.position;
    b.x=7; b.y=.41; b.z=2; b.yaw=Math.PI/2;
    let aside = 0, tall = 0; const still: number[] = [];
    for (let n = 0; n <= 236; n++) {
      const s = n/236;
      model.update({ ...b, state: 'intro', introT: 5+.87*s, boast: s }, 20+n/60, 1/60);
      aside = Math.max(aside, Math.hypot(root.x-b.x, root.z-b.z));
      if (n === 0) still.push(get('head').position.y);
      tall = Math.max(tall, get('head').position.y);
    }
    expect(aside).toBeGreaterThan(2);
    expect(aside).toBeLessThan(4);
    expect(tall).toBeGreaterThan(still[0]+2);
    expect(root.distanceTo(new Vector3(b.x,b.y,b.z))).toBeLessThan(.02);
    expect(model.root.rotation.y).toBeCloseTo(b.yaw);
  });

  it('máy quay phim ra mắt nằm trong sân 52 × 52, cảnh đứng nói đủ dài', () => {
    for (const v of SCENES.dan.shots) for (const p of [v.from, v.to ?? v.from]) {
      expect(Math.min(p[0], p[1])).toBeGreaterThanOrEqual(0);
      expect(Math.max(p[0], p[1])).toBeLessThanOrEqual(52);
    }
    expect(film.calm[0]).toBeGreaterThanOrEqual(film.stood);
    expect(film.calm[1]-film.calm[0]).toBeGreaterThan(.3);
    expect(SCENES.dan.shots.at(-1)!.at).toBeLessThan(6.6);
  });

  it('phim xuất hiện và phim gục bám vị trí sân, giữ thời lượng và nhịp theo thứ tự', () => {
    for (const id of ['dan', 'chet_dan'] as const) {
      const scene = SCENES[id];
      expect(scene.secs).toBe(id === 'dan' ? INTRO : RULES.slain);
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
