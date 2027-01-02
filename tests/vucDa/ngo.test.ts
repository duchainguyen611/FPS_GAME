import { Euler, InstancedMesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/ngo';
import { BODY } from '../../src/game/vucDa/bosses/ngo.body';
import { HOOF } from '../../src/game/vucDa/bosses/ngo_hinh';
import { FILM, LOOP, RING, S, T, TALK } from '../../src/game/vucDa/bosses/ngo_phim';
import { RULES } from '../../src/game/vucDa/config';
import { sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { mix } from '../../src/game/vucDa/films/film';
import { film } from '../../src/game/vucDa/films/ngo';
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

  /** Chạy phim ra mắt như trong game (60 hình mỗi giây, có đoạn chiếu chậm); `see` được gọi sau mỗi hình. */
  function play(see: (i: number, h: ReturnType<typeof horse>) => void) {
    const h = horse(), { open, slow } = film.scene; Object.assign(h.boss, { x: 12, y: .51, z: -22, yaw: Math.PI, state: 'intro' });
    for (let i = -open!, t = 0; i < INTRO; t += 1 / 60) { h.model.update({ ...h.boss, introT: i }, t, 1 / 60); h.model.root.updateMatrixWorld(true); see(i, h); i += (slow!.find(([from, to]) => i >= from && i < to)?.[2] ?? 1) / 60; }
  }
  const FEET = ['aF', 'bF', 'cF', 'dF'];
  /** Từ lúc này nó đã chạy, còn khuất sau đỉnh đồi; phim không bật nó ra giữa cảnh nữa. */ const RUNS = T.crest - 0.4;

  it('phim ra mắt phi từ ngoài sân vào, không nhảy cóc, trượt về đúng chỗ rồi đứng yên', () => {
    const was = new Vector3(NaN), foot = FEET.map(() => new Vector3(NaN)), p = new Vector3(); let far = 0, hop = 0, kick = 0, high = 0, still = 0, plunge = 0, blaze = 0;
    play((i, { boss: b, model, bone }) => {
      const at = model.root.position; if (i < RUNS) return;
      if (!Number.isNaN(was.x)) hop = Math.max(hop, at.distanceTo(was)); was.copy(at);
      if (i < RUNS + .05) far = at.x - b.x + 32;   // toạ độ sân rộng 64: quá 64 là ngoài vách phải
      if (i > T.leap && i < T.land) high = Math.max(high, at.y - b.y);
      if (i > T.jump && i < T.touch) plunge = Math.max(plunge, at.y - b.y);
      if (i >= T.stop) expect(at.distanceTo(p.set(b.x, b.y, b.z))).toBeLessThan(1e-3);
      blaze = Math.max(blaze, bone('maneL').scale.x);
      FEET.forEach((n, f) => { model.root.worldToLocal(bone(n).getWorldPosition(p)); if (!Number.isNaN(foot[f].x)) kick = Math.max(kick, p.distanceTo(foot[f])); foot[f].copy(p); if (i >= film.calm[0] && i <= film.calm[1]) still = Math.max(still, Math.abs(p.y - HOOF)); });
    });
    expect(far).toBeGreaterThan(100);
    expect(high).toBeGreaterThan(11);
    expect(plunge).toBeGreaterThan(1.8);
    expect(hop).toBeLessThan(.8);
    expect(kick, 'móng không nhảy chỗ').toBeLessThan(.8);
    expect(still, 'đứng nói thì bốn móng chạm đất').toBeLessThan(.03);
    expect(blaze).toBeGreaterThan(1);
  });

  it('móng đang chạm đất thì đứng yên trong thế giới, không trượt', () => {
    for (const [ride, from, to] of [[FILM, T.land, T.jump], [LOOP, .05, TALK]] as const) ride.prints.forEach((list, f) => {
      const p = new Vector3(), e = new Euler(0, 0, 0, 'YXZ');
      for (const q of list.filter((v) => v.a > from && Math.min(v.b, TALK) < to && !v.slide)) for (const u of [.05, .5, .95]) { const t = mix(q.a, Math.min(q.b, TALK), u); expect(ride.foot(f, t, p)).toBe(-1); ride.at(t); p.applyEuler(e.set(ride.pitch, ride.yaw, ride.lean)).add(new Vector3(ride.x, ride.y, ride.z)); expect(p.distanceTo(q.p)).toBeLessThan(1e-6); }
    });
  });

  it('bỏ qua phim giữa cú nhảy khỏi vách thì đứng ngay đúng chỗ, tắt bờm lửa', () => {
    const { boss, model, draw, bone } = horse();
    boss.x = 5; boss.z = -3; boss.yaw = Math.PI / 2;
    draw('intro', 0, 0);
    expect(model.root.position.y).toBeGreaterThan(5);
    draw('ready', 0, .033);
    expect(model.root.position.toArray()).toEqual([5, 0, -3]);
    expect(model.root.rotation.x).toBe(0); expect(model.root.rotation.z).toBe(0);
    expect(model.root.rotation.y).toBeCloseTo(boss.yaw);
    expect(bone('maneL').scale.x).toBeLessThan(.01);
  });

  it('tiếng móng trong phim rơi đúng lúc móng chạm đất', () => {
    // Móng chạm đất là lúc nó đang lao tới thì dừng hẳn trong thế giới
    const fly = [false, false, false, false], down: number[] = [], p = new Vector3(), was = FEET.map(() => new Vector3()); let last = 0;
    play((i, { bone }) => { const dt = i - last; last = i; if (i > RUNS) FEET.forEach((n, f) => { const v = bone(n).getWorldPosition(p).distanceTo(was[f]) / dt; was[f].copy(p); if (v > 8) fly[f] = true; else if (fly[f] && v < 2) { fly[f] = false; down.push(i); } }); });
    const steps = film.cues.filter((c) => c[1] === 's').map((c) => c[0]);
    expect(steps.length).toBeGreaterThanOrEqual(20);
    for (const at of steps) expect(Math.min(...down.map((v) => Math.abs(v - at))), `tiếng móng ${at}`).toBeLessThan(.05);
  });

  it('lúc nói: dựng vó, phi trọn vòng quanh chỗ đứng rồi về đúng chỗ, mặt hướng về đội', () => {
    const { boss, model, bone } = horse(), was = new Vector3(NaN), around = new Set<number>(); let rear = 0, hop = 0, wide = 0;
    for (let n = 0; n <= 214; n++) {
      const s = n / 214; model.update({ ...boss, state: 'intro', introT: 5.3, boast: s }, n / 60, 1 / 60); const at = model.root.position, r = Math.hypot(at.x, at.z);
      if (!Number.isNaN(was.x)) hop = Math.max(hop, at.distanceTo(was)); was.copy(at); wide = Math.max(wide, r);
      if (s < S.smash) rear = Math.max(rear, bone('aF').position.y); if (r > RING * .8) around.add(Math.floor(((Math.atan2(at.x, at.z) + Math.PI) / (2 * Math.PI)) * 7.999));
      if (s >= S.smash && s < S.smash + .02) expect(bone('aF').position.y, 'hai vó đã nện xuống').toBeLessThan(HOOF + .1);
      if (s >= .9) { expect(r).toBeLessThan(.01); expect(Math.cos(model.root.rotation.y)).toBeCloseTo(1, 4); for (const f of FEET) expect(bone(f).position.y).toBeCloseTo(HOOF, 1); }
    }
    expect(rear).toBeGreaterThan(3);
    expect(wide).toBeGreaterThan(RING * .95); expect(wide).toBeLessThan(RING + .1);
    expect(around.size).toBeGreaterThanOrEqual(7);
    expect(hop).toBeLessThan(.6);
  });

  it('máy quay phim ra mắt luôn nằm trong sân 64 × 48', () => {
    for (const s of film.scene.shots) {
      expect(s.yard).toBe(true);
      for (const [x, y, h] of [s.from, s.to, s.via ?? s.to]) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(64); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(48); expect(h).toBeGreaterThan(.3); }
    }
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
      for (const { at } of s.shots.filter(v => !v.yard)) {
        const cam = sceneCam(id, at, { x: 0, z: 0, yaw: 0 });
        const rotated = sceneCam(id, at, { x: 4, z: 6, yaw: Math.PI / 2 });
        expect(rotated.x).toBeCloseTo(4 + cam.z);
        expect(rotated.lz).toBeCloseTo(6 - cam.lx);
      }
    }
  });
});
