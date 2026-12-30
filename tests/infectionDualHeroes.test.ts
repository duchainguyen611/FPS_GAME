import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import type { Game } from '../src/game/game';
import { HEROES } from '../src/game/infection/config';
import { BEAT, bladeAt, cutArm, heroKick, type SwingPose } from '../src/game/infection/creature';
import { COMBO, JOINT, wristOf, type DualCut, type DualId } from '../src/game/infection/grip';
import { HERO_FX, HeroFx } from '../src/game/infection/heroFx';
import { InfectionMode } from '../src/game/infection/mode';
import { bladeArms, strokesOf } from '../src/game/infection/slashFx';
import { heroBlade } from '../src/game/infection/vmCreature';
import type { AABB } from '../src/world/collision';

type Kind = 'light' | 'heavy' | 'e';
const KINDS: Kind[] = ['light', 'heavy', 'e'], DUAL: DualId[] = ['blade', 'thunder'], HIT = 0.42;
/** Mọi nhát của hai Chiến Giáp cầm hai vũ khí. */
const STROKES = DUAL.flatMap((form) => KINDS.flatMap((kind) => COMBO[form][kind].map((s, step) => ({ form, kind, step, ...s }))));
const pose = (kind: Kind, step: number, k: number): SwingPose => ({ k, hit: HIT, heavy: kind === 'heavy', skill: kind === 'e', arm: 'R', step });
const T = Array.from({ length: 41 }, (_, i) => i / 40), at = (t: number) => HIT * (BEAT.from + (BEAT.to - BEAT.from) * t);
/** Mũi vũ khí trên màn hình 16:9, góc nhìn dọc 60° (mép màn hình là ±1), bỏ lúc mũi còn ở sau mắt. */
const screen = (form: DualId, kind: Kind, step: number, arm: 'L' | 'R') => T.flatMap((t) => { const p = heroBlade(form, pose(kind, step, at(t)), arm)[1], h = Math.tan(Math.PI / 6); return p.z > -0.05 ? [] : [{ x: p.x / (-p.z * h * (16 / 9)), y: p.y / (-p.z * h) }]; });

function scene(hero: DualId, boxes: AABB[] = []) {
  const p = new Character('Hero', 'blue', true, 1), z = new Character('Quái', 'orange', false, 2);
  for (const c of [p, z]) Object.assign(c, { alive: true, health: 12000, slots: { knife: newWeapon('dao') }, current: 'knife' });
  z.pos.z = -30;
  const g = { time: 10, chars: [p, z], player: p, boxes, humanOf: () => null, ui() {}, emit() {}, wallMark: () => null }, m = new InfectionMode(g as unknown as Game, false);
  m.rules.phase = 'active'; m.rules.time = g.time;
  Object.assign(m.slot(p), { role: 'hero', hero }); Object.assign(m.slot(z), { role: 'zombie', cls: 'mutant' });
  const root = new THREE.Group(), fx = new HeroFx(root, boxes), slam = vi.fn();
  fx.onSlam = slam;
  /** Chạy tới `el` giây từ lúc bắt đầu, từng khung 1/60 giây. */
  const to = (el: number, calm = false) => { for (let t = Math.round((g.time - 10) * 60) + 1; t <= Math.round(el * 60); t++) { g.time = m.rules.time = 10 + t / 60; fx.update(m, g.time, null, calm); } };
  return { p, z, g, m, fx, root, slam, to };
}

describe('Lưỡi Kiếm và Lôi Kích: nhát chém', () => {
  it('mỗi nhát trúng có đúng một động tác; ba đòn của mỗi Hero khác nhau', () => {
    for (const form of DUAL) {
      for (const kind of ['heavy', 'e'] as const) expect(COMBO[form][kind], `${form} ${kind}`).toHaveLength(HEROES[form][kind].hits.length);
      const key = (kind: Kind) => COMBO[form][kind].map((s) => s.cut + s.arms.join('')).join(' ');
      expect(new Set(KINDS.map(key)).size, form).toBe(3);
      expect(COMBO[form].light.map((s) => s.arms[0]), form).toEqual(['R', 'L']);   // chém thường đổi tay
    }
  });

  it('cổ tay, cẳng tay không vượt tầm khớp người thật suốt mọi nhát', () => {
    const SLACK = 4;   // độ, bù số làm tròn của thế tay
    for (const view of ['tp', 'fp'] as const) for (const { form, kind, step } of STROKES) for (let i = 0; i <= 40; i++) {
      const w = wristOf(cutArm(form, view, pose(kind, step, at(i / 40)), 'R'));
      for (const j of ['dev', 'flex', 'twist'] as const) { const name = `${view} ${form} ${kind} ${step} ${j} ${i}`; expect(w[j], name).toBeGreaterThan(JOINT[j][0] - SLACK); expect(w[j], name).toBeLessThan(JOINT[j][1] + SLACK); }
    }
  });

  it('góc thứ nhất: lưỡi quét hết màn hình, đúng chiều từng kiểu', () => {
    for (const { form, kind, step, cut, arms } of STROKES) for (const arm of arms) {
      const path = screen(form, kind, step, arm), side = arm === 'R' ? 1 : -1, a = path[0], z = path.at(-1)!, name = `${form} ${kind} ${step} ${arm}`;
      const [x0, x1] = [a.x * side, z.x * side];   // tay trái là hình đối xứng
      const check: Record<DualCut, () => void> = {
        slash: () => { expect(x0, name).toBeGreaterThan(0.8); expect(a.y, name).toBeGreaterThan(0.6); expect(x1, name).toBeLessThan(-0.6); expect(z.y, name).toBeLessThan(-1); },
        wide: () => { expect(x0, name).toBeGreaterThan(1); expect(x1, name).toBeLessThan(-1); const ys = path.filter((p) => Math.abs(p.x) < 1).map((p) => p.y); expect(Math.max(...ys) - Math.min(...ys), name).toBeLessThan(0.6); },
        rise: () => { expect(x0, name).toBeLessThan(-0.6); expect(a.y, name).toBeLessThan(-0.8); expect(x1, name).toBeGreaterThan(0.8); expect(z.y, name).toBeGreaterThan(0.8); },
        scissor: () => { expect(x0, name).toBeGreaterThan(1); expect(Math.min(...path.map((p) => p.x * side)), name).toBeLessThan(0.15); },
        cross: () => { expect(x0, name).toBeGreaterThan(0.8); expect(a.y, name).toBeGreaterThan(0.8); expect(z.y, name).toBeLessThan(-0.8); },
        chop: () => { expect(a.y, name).toBeGreaterThan(1); expect(z.y, name).toBeLessThan(-1); },
      };
      check[cut]();
    }
  });

  it('góc thứ ba: mỗi kiểu một hướng, hai tay đối xứng', () => {
    const span = (form: DualId, kind: Kind, step: number, k: 'x' | 'y') => { const v = T.map((t) => bladeAt(form, pose(kind, step, at(t)), COMBO[form][kind][step].arms[0])[1][k]); return Math.max(...v) - Math.min(...v); };
    expect(span('blade', 'heavy', 0, 'x')).toBeGreaterThan(1.8); expect(span('blade', 'heavy', 0, 'y')).toBeLessThan(0.7);   // quét ngang
    expect(span('blade', 'heavy', 2, 'y')).toBeGreaterThan(1);   // hất ngược
    expect(span('thunder', 'heavy', 0, 'y')).toBeGreaterThan(1.5); expect(span('thunder', 'heavy', 0, 'x')).toBeLessThan(0.6);   // bổ dọc
    for (const { form, kind, step, arms } of STROKES) if (arms.length === 2) for (const t of T) {
      const [R, L] = (['R', 'L'] as const).map((s) => bladeAt(form, pose(kind, step, at(t)), s)[1]);
      expect(R.x).toBeCloseTo(-L.x, 4); expect(R.y).toBeCloseTo(L.y, 4);
    }
  });

  it('vết trên tường và số vệt theo đúng nhát; máy quay nảy rồi về đúng chỗ', () => {
    for (const { form, kind, step, arms } of STROKES) {
      expect(strokesOf(form, kind, false, step)).toHaveLength(arms.length); expect(bladeArms(form, kind, step)).toEqual(arms);
      for (const k of [0, 1]) for (const v of heroKick(form, pose(kind, step, k))) expect(v).toBeCloseTo(0);
    }
    expect(Math.abs(strokesOf('blade', 'heavy', false, 0)[0].roll)).toBeLessThan(0.3); expect(Math.abs(strokesOf('thunder', 'heavy', false, 0)[0].roll)).toBeGreaterThan(1.3);
  });

  it('Lướt né: hai kiếm dang ra ngay khi lướt rồi khép về', () => {
    const { p, g, m } = scene('blade'), look = (el: number) => { g.time = m.rules.time = 10 + el; return m.look(p)!.dash; }, D = HEROES.blade.q.duration;
    expect(look(0)).toBe(0);
    p.wishing = true; p.vel.set(0, 0, -4);
    expect(m.skill(p, 'Q')).toBe(true);
    expect(look(D / 2)).toBe(1); expect(look(D + 0.08)).toBeGreaterThan(0.2); expect(look(D + 0.08)).toBeLessThan(0.8); expect(look(D + 0.3)).toBe(0);
  });
});

describe('Lưỡi Kiếm và Lôi Kích: hiệu ứng chiêu', () => {
  const visible = (root: THREE.Group) => { const list: THREE.Object3D[] = []; root.traverseVisible((o) => { if ((o as THREE.Mesh).isMesh) list.push(o); }); return list; };

  it('E của Lưỡi Kiếm: mỗi nhát trúng một sóng kiếm, nhát cuối hai, không bay quá tầm, tan hết', () => {
    const { p, fx, to, root } = scene('blade'), H = HEROES.blade.e;
    fx.play(p, 'blade', 'e', 10);
    to(H.hits[0] - 0.03); expect(fx.active).toBe(0);
    let last = 0;
    H.hits.forEach((h, i) => { to(h + 0.03); const n = fx.active; expect(n, `nhát ${i + 1}`).toBeGreaterThan(0); last = n; for (const o of visible(root)) expect(-o.position.z).toBeLessThanOrEqual(H.range); });
    expect(last).toBeGreaterThanOrEqual(2);
    to(H.hits.at(-1)! + 0.6); expect(fx.active).toBe(0);
  });

  it('sét và rìu nện trước mặt đúng lúc trúng, một lần, không xuyên tường', () => {
    const wall = { minX: -5, minY: 0, minZ: -1.3, maxX: 5, maxY: 4, maxZ: -1.1, kind: 'wall' } as unknown as AABB;
    for (const [move, boxes] of [['e', []], ['heavy', []], ['e', [wall]]] as const) {
      const { p, fx, to, slam, root } = scene('thunder', [...boxes]), hit = HEROES.thunder[move].hits[0], far = HERO_FX.strike[move];
      fx.play(p, 'thunder', move, 10);
      to(hit - 0.03); expect(slam).not.toHaveBeenCalled();
      p.pos.x = 1;   // còn đi trong lúc giơ rìu: chỗ nện theo người
      to(hit + 0.05); expect(slam).toHaveBeenCalledTimes(1); expect(slam).toHaveBeenCalledWith(p, move === 'e');
      const at = root.children.find((o) => (o as THREE.Group).isGroup && o.visible)!.position;
      expect(at.x).toBeCloseTo(1); expect(-at.z).toBeCloseTo(boxes.length ? 0.8 : far, 1);
      to(hit + HERO_FX.strike.life + 0.1); expect(fx.active).toBe(0); expect(slam).toHaveBeenCalledTimes(1);
    }
  });

  it('Lôi Kích vung trên không: không nứt đất; E vẫn có sét đánh vào đầu rìu', () => {
    for (const [move, y, slams] of [['heavy', 1, 0], ['e', 1, 1], ['e', 5, 1], ['heavy', 0.3, 1]] as const) {
      const { p, fx, to, slam, root } = scene('thunder'), hit = HEROES.thunder[move].hits[0];
      p.pos.y = y; p.onGround = false; fx.play(p, 'thunder', move, 10); to(hit + 0.05);
      expect(slam, `${move} cao ${y}`).toHaveBeenCalledTimes(slams);
      const s = root.children.find((o) => (o as THREE.Group).isGroup && o.visible)!, onGround = visible(s as THREE.Group).some((o) => (o as THREE.InstancedMesh).isInstancedMesh);
      expect(onGround, `${move} cao ${y}: đá vụn`).toBe(y < 0.5); expect(s.position.y, `${move} cao ${y}`).toBeCloseTo(y < 0.5 ? 0 : y + 0.75);
    }
  });
  it('gục hoặc sang vòng mới thì hiệu ứng đang chờ và đang hiện đều bỏ', () => {
    for (const end of ['die', 'clear'] as const) {
      const { p, fx, to, slam } = scene('thunder');
      fx.play(p, 'thunder', 'e', 10); fx.play(p, 'thunder', 'q', 10);
      to(0.2);
      if (end === 'die') p.alive = false; else fx.clear();
      to(0.9); expect(slam, end).not.toHaveBeenCalled(); expect(fx.active, end).toBe(0);
    }
  });

  it('tấm chắn sét hiện suốt lúc Gạt đòn, gạt trúng thì còn loé thêm một nhịp', () => {
    const { p, m, fx, to } = scene('thunder'), D = HEROES.thunder.q.duration;
    expect(m.skill(p, 'Q')).toBe(true); fx.play(p, 'thunder', 'q', 10);
    to(0.1); expect(fx.active).toBe(1); to(D - 0.05); expect(fx.active).toBe(1); to(D + 0.3); expect(fx.active).toBe(0);
    const b = scene('thunder');
    expect(b.m.skill(b.p, 'Q')).toBe(true); b.fx.play(b.p, 'thunder', 'q', 10);
    b.to(0.2); b.m.slot(b.p).activeQ = 0; b.fx.parry(b.p, b.g.time); b.to(0.4); expect(b.fx.active).toBe(1); b.to(1); expect(b.fx.active).toBe(0);
  });

  it('Lướt né: có gió khi đang lướt, đứng yên một chỗ thì không; Giảm hiệu ứng thì không chớp sét', () => {
    const { p, fx, to, g } = scene('blade');
    fx.play(p, 'blade', 'q', 10);
    for (let i = 1; i <= 12; i++) { p.prevPos.copy(p.pos); p.pos.z = -(4 * i) / 12; to(i / 60); }
    expect(fx.active).toBe(1); to(0.8); expect(fx.active).toBe(0); expect(g.time).toBeCloseTo(10.8);
    const t = scene('thunder'), hit = HEROES.thunder.e.hits[0];
    t.to(1 / 60, true); t.fx.play(t.p, 'thunder', 'e', 10);
    t.to(hit + 0.05, true);
    const calm = visible(t.root).length, u = scene('thunder');
    u.fx.play(u.p, 'thunder', 'e', 10); u.to(hit + 0.05);
    expect(calm).toBeGreaterThan(0); expect(calm).toBeLessThan(visible(u.root).length);
  });
});
