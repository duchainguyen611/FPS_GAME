import { InstancedMesh, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/tuat';
import { BODY } from '../../src/game/vucDa/bosses/tuat.body';
import { T, WAY } from '../../src/game/vucDa/bosses/tuat_duong';
import { RULES } from '../../src/game/vucDa/config';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { film } from '../../src/game/vucDa/films/tuat';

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

  /** Chạy phim ra mắt từ đầu tới cuối như trong game (60 hình mỗi giây, có đoạn chiếu chậm); `see` được gọi sau mỗi hình. */
  function play(see: (i: number, d: ReturnType<typeof dog>) => void) {
    const d = dog(), { b, model } = d, { open, slow } = film.scene; Object.assign(b, { x: 12, y: 0.51, z: -22, yaw: Math.PI, state: 'intro' });
    for (let i = -open!, t = 0; i < INTRO; t += 1 / 60) { model.update({ ...b, introT: i }, t, 1 / 60); model.root.updateMatrixWorld(true); see(i, d); i += (slow!.find(([from, to]) => i >= from && i < to)?.[2] ?? 1) / 60; }
    return d;
  }

  it('phim ra mắt đi từ ngoài sân vào, không nhảy cóc, đáp đúng chỗ rồi đứng yên', () => {
    const was = new Vector3(NaN), feet = ['aF', 'bF', 'cF', 'dF'], foot = feet.map(() => new Vector3(NaN)), p = new Vector3(); let far = 0, hop = 0, kick = 0, high = 0, still = 0, sparks = 0;
    play((i, { b, model, get, fx }) => {
      const at = model.root.position; if (!Number.isNaN(was.x)) hop = Math.max(hop, at.distanceTo(was)); was.copy(at);
      if (i >= film.from! && i < film.from! + 0.05) far = at.x - b.x + 28;   // toạ độ sân: x dưới 0 là ngoài vách trái
      if (i > T.leap && i < T.land) high = Math.max(high, at.y - b.y);
      if (i >= T.land) expect(at.distanceTo(p.set(b.x, b.y, b.z))).toBeLessThan(1e-6);
      if (i > T.land && i < T.land + 0.3) sparks = Math.max(sparks, fx.count);
      feet.forEach((n, f) => { model.root.worldToLocal(get(n).getWorldPosition(p)); if (i > film.from! && !Number.isNaN(foot[f].x)) kick = Math.max(kick, p.distanceTo(foot[f])); foot[f].copy(p); if (i >= film.calm[0] && i <= film.calm[1]) still = Math.max(still, Math.abs(p.y - 0.4)); });
    });
    expect(far).toBeLessThan(0);
    expect(high).toBeGreaterThan(20);
    expect(hop).toBeLessThan(0.8);
    expect(kick, 'bàn chân không nhảy chỗ').toBeLessThan(0.8);
    expect(still, 'đứng nói thì bốn chân chạm đất').toBeLessThan(0.06);
    expect(sparks).toBeGreaterThan(20);
  });

  it('bỏ qua phim giữa cú nhảy thì đứng ngay đúng chỗ', () => {
    const { b, model, pose } = dog();
    b.x = 12; b.y = 0.51; b.z = -22; b.yaw = Math.PI / 2;
    pose('intro', 0, 1.7);
    expect(model.root.position.y).toBeGreaterThan(b.y + 2);
    pose('ready', 0, 0);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
  });

  it('tiếng chân trong phim rơi đúng lúc bàn chân chạm gờ đá', () => {
    const feet = ['aF', 'bF', 'cF', 'dF'], up = [false, false, false, false], down: number[] = [], p = new Vector3();
    play((i, { b, get }) => { if (i > T.go && i < T.edge + 0.1) feet.forEach((n, f) => { get(n).getWorldPosition(p); const h = p.y - WAY.under(b, p.x, p.z); /* so với đá thật dưới chân, như lúc phim vẽ tia sét ở bàn chân */ if (h > 0.66) up[f] = true; else if (up[f] && h < 0.5) { up[f] = false; down.push(i); } }); });
    const steps = film.cues.filter((c) => c[1] === 's').map((c) => c[0]);
    expect(steps.length).toBeGreaterThanOrEqual(6);
    for (const at of steps) expect(Math.min(...down.map((v) => Math.abs(v - at))), `tiếng chân ${at}`).toBeLessThan(0.04);
  });

  it('hai đầu bóng chỉ hiện lúc đang nói, nói xong thì đầu bên lại khoá trong chụp giáp', () => {
    const { b, model, get } = dog(), ghosts: Object3D[] = [], say = (boast?: number) => { for (let n = 0; n < 40; n++) model.update({ ...b, state: 'intro', introT: 5.3, boast }, 9 + n / 60, 1 / 60); };
    model.root.traverse((o) => { if (o.name === 'bong') ghosts.push(o); });
    expect(ghosts.length).toBeGreaterThan(0);
    say(); expect(ghosts.some((o) => o.visible)).toBe(false); expect(get('neckL').scale.x).toBeLessThan(0.01);
    say(0.45); expect(ghosts.every((o) => o.visible)).toBe(true); for (const n of ['neckL', 'neckR']) expect(get(n).scale.x).toBeGreaterThan(0.9);
    say(0.99); expect(ghosts.some((o) => o.visible)).toBe(false);
    say(); for (const n of ['neckL', 'neckR']) expect(get(n).scale.x).toBeLessThan(0.01);
  });

  it('máy quay phim ra mắt luôn nằm trong sân 56 × 48', () => {
    for (const s of film.scene.shots) {
      expect(s.yard).toBe(true);
      for (const [x, y, h] of [s.from, s.to]) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(56); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(48); expect(h).toBeGreaterThan(0.3); }
    }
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
      for (const { at } of scene.shots.filter(v => !v.yard)) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const turned = sceneCam(id, at, { x: 7, z: 11, yaw: Math.PI / 2 });
        expect(turned.x).toBeCloseTo(7 + cam.z);
        expect(turned.lz).toBeCloseTo(11 - cam.lx);
      }
    }
  });
});
