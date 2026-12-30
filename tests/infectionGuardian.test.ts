import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import type { Game } from '../src/game/game';
import { HEROES } from '../src/game/infection/config';
import { BEAT, bladeAt, swordKick, type SwingPose } from '../src/game/infection/creature';
import { HeroShields, SHIELD } from '../src/game/infection/heroShield';
import { InfectionMode } from '../src/game/infection/mode';
import { strokesOf } from '../src/game/infection/slashFx';
import { guardianBlade } from '../src/game/infection/vmCreature';

const LIGHT_R: Omit<SwingPose, 'k' | 'hit'> = { heavy: false, arm: 'R' }, LIGHT_L = { ...LIGHT_R, arm: 'L' as const }, HEAVY = { ...LIGHT_R, heavy: true }, E = { ...LIGHT_R, skill: true };
const HIT = 0.42, T = Array.from({ length: 41 }, (_, i) => i / 40), at = (m: typeof LIGHT_R, t: number): SwingPose => ({ ...m, hit: HIT, k: HIT * (BEAT.from + (BEAT.to - BEAT.from) * t) });
/** Mũi kiếm trên màn hình 16:9, góc nhìn dọc 60°: mép màn hình là ±1; null khi mũi ở sau mắt. */
const onScreen = (m: typeof LIGHT_R) => T.map((t) => { const p = guardianBlade(at(m, t))[1], h = Math.tan(Math.PI / 6); return p.z > -0.05 ? null : { x: p.x / (-p.z * h * (16 / 9)), y: p.y / (-p.z * h) }; });
const seen = (m: typeof LIGHT_R) => onScreen(m).filter((p) => !!p);

function scene() {
  const p = new Character('Hero', 'blue', true, 1), z = new Character('Quái', 'orange', false, 2);
  for (const c of [p, z]) Object.assign(c, { alive: true, health: 12000, slots: { knife: newWeapon('dao') }, current: 'knife' });
  z.pos.z = -10;
  const g = { time: 10, chars: [p, z], player: p, boxes: [], humanOf: () => null, ui() {}, emit() {}, wallMark: () => null }, m = new InfectionMode(g as unknown as Game, false);
  m.rules.phase = 'active'; m.rules.time = g.time;
  Object.assign(m.slot(p), { role: 'hero', hero: 'guardian' }); Object.assign(m.slot(z), { role: 'zombie', cls: 'mutant' });
  return { p, z, g, m, wait: (s: number) => { g.time += s; m.rules.time = g.time; } };
}

describe('Hộ Vệ: mỗi đòn một động tác', () => {
  it('chém thường luôn đổi bên, kể cả khi nghỉ tay lâu; chuột phải và E chỉ một kiểu', () => {
    const { p, m, wait } = scene(), arms: string[] = [];
    for (const rest of [0.8, 0.8, 5, 0.8]) { expect(m.attack(p, false)).toBe(true); wait(0.1); arms.push(m.look(p)!.swing!.arm); wait(rest); }
    expect(arms).toEqual(['R', 'L', 'R', 'L']);
    for (let i = 0; i < 2; i++) { expect(m.attack(p, true)).toBe(true); wait(0.1); expect(m.look(p)!.swing).toMatchObject({ heavy: true, arm: 'R' }); wait(2); }
    expect(m.skill(p, 'E')).toBe(true); wait(0.1);
    expect(m.look(p)!.swing).toMatchObject({ heavy: false, skill: true, arm: 'R' });
  });

  it('góc thứ nhất: lưỡi quét từ mép này sang hẳn mép kia màn hình', () => {
    const [R, L, H, S] = [LIGHT_R, LIGHT_L, HEAVY, E].map(seen), first = (a: typeof R) => a[0]!, last = (a: typeof R) => a.at(-1)!;
    // chém thường: chéo từ trên phải xuống dưới trái, và ngược lại
    expect(first(R).x).toBeGreaterThan(1); expect(last(R).x).toBeLessThan(-1); expect(first(R).y).toBeGreaterThan(0.5); expect(last(R).y).toBeLessThan(-1);
    expect(first(L).x).toBeLessThan(-1); expect(last(L).x).toBeGreaterThan(1); expect(first(L).y).toBeGreaterThan(0.5); expect(last(L).y).toBeLessThan(-1);
    // chuột phải: bổ dọc giữa màn hình, từ trên cùng xuống dưới cùng
    expect(first(H).y).toBeGreaterThan(1); expect(last(H).y).toBeLessThan(-1);
    for (const q of H) if (Math.abs(q!.y) < 1) expect(Math.abs(q!.x)).toBeLessThan(0.4);
    // E: quét ngang
    expect(first(S).x).toBeGreaterThan(1); expect(last(S).x).toBeLessThan(-1);
    const ys = S.filter((q) => Math.abs(q!.x) < 1).map((q) => q!.y);
    expect(ys.length).toBeGreaterThan(3); expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(0.5);
  });

  it('góc thứ ba: chém thường sang hai bên, chuột phải bổ dọc, E quét ngang rộng', () => {
    const path = (m: typeof LIGHT_R) => T.map((t) => bladeAt('guardian', at(m, t), 'R')[1]), span = (a: THREE.Vector3[], k: 'x' | 'y') => Math.max(...a.map((p) => p[k])) - Math.min(...a.map((p) => p[k]));
    const [R, L, H, S] = [LIGHT_R, LIGHT_L, HEAVY, E].map(path);   // x dương là bên trái người chém
    expect(R[0].x).toBeLessThan(-0.4); expect(R.at(-1)!.x).toBeGreaterThan(0.4);
    expect(L[0].x).toBeGreaterThan(0.4); expect(L.at(-1)!.x).toBeLessThan(-0.4);
    expect(span(H, 'x')).toBeLessThan(0.6); expect(span(H, 'y')).toBeGreaterThan(1.6);
    expect(span(S, 'x')).toBeGreaterThan(2.2); expect(span(S, 'y')).toBeLessThan(0.7);
  });

  it('vết trên tường theo đúng chiều chém', () => {
    const roll = (kind: 'light' | 'heavy' | 'e', left = false) => (strokesOf('guardian', kind, left)[0].roll * 180) / Math.PI;
    expect(roll('light')).toBeCloseTo(-roll('light', true)); expect(roll('heavy')).toBeGreaterThan(80); expect(Math.abs(roll('e'))).toBeLessThan(15);
  });

  it('máy quay nảy theo cú chém rồi về đúng chỗ, không lệch tâm ngắm', () => {
    for (const m of [LIGHT_R, LIGHT_L, HEAVY, E]) for (const k of [0, 1]) for (const v of swordKick({ ...m, hit: HIT, k })) expect(v).toBeCloseTo(0);
    expect(swordKick(at(LIGHT_R, 1))[2]).toBeCloseTo(-swordKick(at(LIGHT_L, 1))[2]);
  });
});

describe('Hộ Vệ: khiên bao quanh người khi bật Q', () => {
  it('hiện ở cả hai góc nhìn suốt lúc Q còn tác dụng, hết thì tan; người khác không có khiên', () => {
    const { p, m, g, wait } = scene(), group = new THREE.Group(), shields = new HeroShields(group), mesh = () => group.children.filter((o) => o.visible) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[];
    shields.update(m, g.time, p, false); expect(mesh()).toHaveLength(0);
    expect(m.skill(p, 'Q')).toBe(true);
    for (const eye of [p, null]) {
      wait(0.5); shields.update(m, g.time, eye, false);
      expect(mesh()).toHaveLength(1); expect(mesh()[0].material.uniforms.inside.value).toBe(eye ? 1 : 0);
    }
    shields.hit(p, { x: 0, z: -5 }, g.time); shields.update(m, g.time, p, false);
    expect(mesh()[0].material.uniforms.hit.value.w).toBe(0);
    wait(HEROES.guardian.q.duration); shields.update(m, g.time, p, false); expect(mesh()).toHaveLength(1);   // đang tan
    wait(SHIELD.close + 0.05); shields.update(m, g.time, p, false); expect(mesh()).toHaveLength(0); expect(shields.active).toBe(0);
  });

  it('hai Hero khác bật Q thì không có khiên', () => {
    for (const hero of ['blade', 'thunder'] as const) {
      const { p, m, g, wait } = scene(), group = new THREE.Group(), shields = new HeroShields(group);
      m.slot(p).hero = hero; m.skill(p, 'Q'); wait(0.1); shields.update(m, g.time, null, false);
      expect(group.children.some((o) => o.visible)).toBe(false);
    }
  });
});
