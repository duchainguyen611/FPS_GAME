import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { view } from '../../src/game/vucDa/bosses/mao';
import { BODY } from '../../src/game/vucDa/bosses/mao.body';
import { C, M } from '../../src/game/vucDa/bosses/mao_phim';
import { SCENES } from '../../src/game/vucDa/cutscene';
import { film } from '../../src/game/vucDa/films/mao';
import { INTRO, type BossPose } from '../../src/game/vucDa/zodiac';
import { RULES } from '../../src/game/vucDa/config';

function cat() {
  const model = view();
  const b: BossPose = {
    kind: 'mao', phase: 0, state: 'ready', x: 0, y: 0, z: 0, yaw: 0, at: 0, until: 5, action: '',
    beat: 0, beatAt: 0, beatFire: 0, beatEnd: 1, look: null, locks: {}, weak: null, ghosts: [], introT: 0, frac: 1,
  };
  const get = (name: string) => model.root.getObjectByName(name)!;
  const run = (state: BossPose['state'], phase: number, end: number, start = 0) => {
    Object.assign(b, { state, phase, frac: [1, 0.61, 0.3][phase] });
    for (let i = Math.round(start * 30); i <= Math.round(end * 30); i++) {
      model.update({ ...b, introT: i / 30 }, i / 30, 1 / 30);
    }
    model.root.updateMatrixWorld(true);
  };
  return { model, b, get, run };
}

describe('Mão · Nguyệt Miêu Thực Ảnh', () => {
  it('phim ra mắt: bóng đen trên vách ngoài sân, đi liền mạch qua xà cổng, đáp đúng chỗ rồi đứng yên', () => {
    const { model, b, get } = cat(), root = model.root.position, open = SCENES.mao.open ?? 0, home = new Vector3(7, 0.41, 2), was = new Vector3(), body = new Vector3(), hips = get('hips');
    Object.assign(b, { x: home.x, y: home.y, z: home.z, yaw: Math.PI / 2 });
    let longest = 0, top = 0;
    for (let n = Math.round(-open * 60); n <= film.calm[1] * 60; n++) {
      const i = n / 60;
      model.update({ ...b, state: 'intro', introT: i }, i + open, 1 / 60);
      model.root.updateMatrixWorld(true);
      hips.getWorldPosition(body);
      if (n > -open * 60) longest = Math.max(longest, was.distanceTo(body));
      was.copy(body); top = Math.max(top, body.y - b.y);
      if (i < M.jump) {
        expect(root.y).toBeGreaterThan(b.y + 13);
        expect(Math.hypot(root.x - b.x, root.z - b.z)).toBeGreaterThan(24);
      }
      if (i < M.look - 0.1) expect(get('matL').scale.y).toBeLessThan(0.04);
      if (i > M.pad && i < M.tip) expect(root.y - b.y).toBeCloseTo(13, 1);
      if (i >= film.calm[0]) {
        expect(root.distanceTo(home)).toBeLessThan(0.02);
        expect(model.root.rotation.y).toBeCloseTo(b.yaw);
        expect(model.root.rotation.z).toBeCloseTo(0);
        expect(get('matL').scale.y).toBeCloseTo(1);
      }
    }
    expect(longest).toBeLessThan(1);   // không khung nào nhảy cóc
    expect(top).toBeGreaterThan(18);
    expect(SCENES.mao.secs).toBe(INTRO);
    expect(SCENES.chet_mao.secs).toBe(RULES.slain);
  });

  it('bỏ qua giữa cú nhảy thì về đúng chỗ đánh, thân thẳng lại', () => {
    const { model, b, run } = cat();
    Object.assign(b, { x: 7, y: 0.41, z: 2, yaw: Math.PI / 2 });
    run('intro', 0, 3.2);
    expect(Math.abs(model.root.rotation.z)).toBeGreaterThan(1);
    run('ready', 0, 0.05);
    expect(model.root.position.toArray()).toEqual([b.x, b.y, b.z]);
    expect(model.root.rotation.toArray().slice(0, 3)).toEqual([0, b.yaw, 0]);
  });

  it('lúc nói: đứng dậy vươn vuốt trái, xoay trọn một vòng, rạp xuống quất đuôi rồi về đúng chỗ', () => {
    const { model, b, get } = cat(), root = model.root.position, home = new Vector3(7, 0.41, 2), paw = new Vector3(), tip = new Vector3(), head = new Vector3();
    Object.assign(b, { x: home.x, y: home.y, z: home.z, yaw: Math.PI / 2 });
    let high = 0, turned = 0, last = b.yaw, strikes = 0;
    for (let n = 0; n <= 224; n++) {
      const s = n / 224;
      model.update({ ...b, state: 'intro', introT: film.stood + 0.5 * s, boast: s }, 20 + n / 60, 1 / 60);
      model.root.updateMatrixWorld(true);
      expect(root.distanceTo(home)).toBeLessThan(4);
      if (s < C.grab) high = Math.max(high, get('haL').getWorldPosition(paw).y - b.y);
      const step = model.root.rotation.y - last; turned += Math.atan2(Math.sin(step), Math.cos(step)); last = model.root.rotation.y;
      // Chót đuôi vượt qua đầu ra trước mặt ở mỗi nhát (mặt nhìn về −x khi yaw = π/2)
      for (const [j, c] of C.cut.entries()) if (Math.abs(s - c - 0.02) < 0.003) { get(j ? 'b8' : 'a8').localToWorld(tip.set(0, 0, 0.62)); get('head').getWorldPosition(head); if (tip.x < head.x - 0.2) strikes++; }
    }
    expect(high).toBeGreaterThan(6);
    expect(turned).toBeCloseTo(Math.PI * 2, 1);
    expect(strikes).toBeGreaterThanOrEqual(2);
    expect(root.distanceTo(home)).toBeLessThan(0.02);
    for (let n = 0; n <= 102; n++) model.update({ ...b, state: 'intro', introT: M.hush + n / 60 }, 24 + n / 60, 1 / 60);
    expect(root.distanceTo(home)).toBeLessThan(0.02);
    expect(get('head').position.y).toBeGreaterThan(2.4);
  });

  it('máy quay luôn nằm trong sân, tiếng không để trống quá lâu trên đường vào', () => {
    for (const v of SCENES.mao.shots) for (const p of [v.from, v.to]) {
      expect(v.yard).toBe(true);
      expect(p[0]).toBeGreaterThan(0); expect(p[0]).toBeLessThan(56);
      expect(p[1]).toBeGreaterThan(0); expect(p[1]).toBeLessThan(44);
    }
    const times = film.cues.map((c) => c[0]);
    for (let n = 1; n < times.length; n++) { expect(times[n]).toBeGreaterThan(times[n - 1]); expect(times[n] - times[n - 1]).toBeLessThan(2.5); }
    for (const c of [...film.cues, ...(film.say ?? [])]) expect(c[3] ?? 1).toBeLessThan(1.2);
  });

  it('đứng vững khi mở gương, dựng song vĩ và thu trăng vào chuông khi gục', () => {
    const { model, get, run } = cat();
    run('ready', 0, 0);
    const disk = get('trangMao');
    expect(disk.visible).toBe(false);
    run('shift', 1, 2);
    run('ready', 1, 3, 2);
    expect(disk.visible).toBe(true);
    expect(disk.position.y).toBeGreaterThan(get('head').position.y + 3);
    for (const wrist of ['haL', 'haR']) expect(get(wrist).position.y).toBeCloseTo(0.6, 1);
    for (let i = 0; i < 6; i++) expect(get('g' + i).scale.x).toBeCloseTo(1, 1);
    run('shift', 2, 2);
    run('ready', 2, 3, 2);
    for (const id of ['luoiA', 'luoiB']) {
      const blade = get(id), tip = blade.localToWorld(new Vector3(0, 2.35, 2.36));
      expect(Math.abs(blade.position.x)).toBeGreaterThan(2);
      expect(tip.x * blade.position.x).toBeLessThan(0);
      expect(tip.y).toBeGreaterThan(get('head').position.y + 1);
    }
    run('dead', 2, 3.5);
    expect(disk.position.distanceTo(get('chuong').position)).toBeLessThan(0.85);
    run('dead', 2, RULES.slain, 3.53);
    expect(get('matR').scale.y).toBeLessThan(0.04);
    expect(disk.visible).toBe(false);
    model.reset();
    run('intro', 0, 0.8);
    expect(get('matR').scale.y).toBeCloseTo(1);
    expect(disk.visible).toBe(false);
    // Tên g2 và g3 cũng được dùng cho xương của hai gương.
    const layers = model.root.children.filter(o => o.type === 'SkinnedMesh' && ['g2', 'g3', 'guong'].includes(o.name));
    expect(layers.length).toBeGreaterThan(0);
    expect(layers.every(o => !o.visible)).toBe(true);
  });

  it.each([0, 1, 2])('tâm điểm yếu pha %i nằm trong hộp đạn cũ khi lộ', phase => {
    const { b, get, run } = cat();
    b.weak = { id: 'open', until: 5 };
    run('exposed', phase, 2);
    const point = phase === 0 ? get('chuong').localToWorld(new Vector3(0, -0.66, 0))
      : phase === 1 ? get('head').localToWorld(new Vector3(0, 0.714, -0.79)) : get('nut').position;
    const box = BODY.phases[phase].weak[0];
    point.toArray().forEach((q, i) => {
      expect(q).toBeGreaterThanOrEqual(box[i]);
      expect(q).toBeLessThanOrEqual(box[i + 3]);
    });
  });
});
