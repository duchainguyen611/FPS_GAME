import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Character, newWeapon } from '../src/game/character';
import type { Game } from '../src/game/game';
import { BeastFx } from '../src/game/infection/beastFx';
import { CLAW, clawOf, clawRange, ZOMBIES, type ZombieId } from '../src/game/infection/config';
import { BEAT, beastKick, BONES, clawAt, clawPush, rakeArm, type SwingPose } from '../src/game/infection/creature';
import { InfectionMode } from '../src/game/infection/mode';
import { RAKE, RAKE_JOINT, rakeFly, type RakeCut } from '../src/game/infection/rake';
import { BODY_ARC, reachOut } from '../src/game/infection/slashFx';
import { beastClaw, beastWave, VmCreature } from '../src/game/infection/vmCreature';

const IDS = Object.keys(RAKE) as ZombieId[], HIT = 0.42, DEG = Math.PI / 180;
/** Mọi nhát của 8 quái vật: đòn thường tay phải, tay trái, rồi từng nhát của đòn mạnh. */
const STROKES = IDS.flatMap((form) => (['light', 'heavy'] as const).flatMap((kind) => RAKE[form][kind].map((s, step) => ({ form, heavy: kind === 'heavy', left: kind === 'light' && step === 1, step: kind === 'heavy' ? step : 0, ...s, name: `${form} ${kind} ${step} ${s.cut}` }))));
const pose = (s: (typeof STROKES)[number], k: number): SwingPose => ({ k, hit: HIT, heavy: s.heavy, arm: s.left ? 'L' : 'R', step: s.step });
const T = Array.from({ length: 41 }, (_, i) => i / 40), at = (t: number) => HIT * (BEAT.from + (BEAT.to - BEAT.from) * t);

function scene(cls: ZombieId) {
  const p = new Character('Quái', 'orange', true, 1), v = new Character('Người', 'blue', false, 2);
  for (const c of [p, v]) Object.assign(c, { alive: true, health: 100, slots: { knife: newWeapon('dao') }, current: 'knife' });
  v.pos.z = -30;
  const g = { time: 10, chars: [p, v], player: p, boxes: [], humanOf: () => null, ui() {}, emit() {}, wallMark: () => null }, m = new InfectionMode(g as unknown as Game, false);
  m.rules.phase = 'active'; m.rules.time = g.time;
  Object.assign(m.slot(p), { role: 'zombie', cls, boss: cls === 'boss' }); Object.assign(m.slot(v), { role: 'human' });
  const fx = new BeastFx(new THREE.Group(), []);
  const to = (el: number, calm = false) => { for (let t = Math.round((g.time - 10) * 60) + 1; t <= Math.round(el * 60); t++) { g.time = m.rules.time = 10 + t / 60; fx.update(m, g.time, null, calm); } };
  return { p, m, g, fx, to };
}

describe('Quái vật cào: mỗi con một kiểu', () => {
  it('đòn mạnh có đúng số nhát trúng, đòn thường đổi tay, không con nào trùng cả bộ', () => {
    for (const id of IDS) { expect(RAKE[id].heavy, id).toHaveLength(clawOf(id === 'boss', true).hits.length); expect(RAKE[id].light.map((s) => s.arms.join('')), id).toEqual(['R', 'L']); }
    const key = (id: ZombieId) => [...RAKE[id].light, { cut: '|' }, ...RAKE[id].heavy].map((s) => s.cut).join(' ');
    expect(new Set(IDS.map(key)).size).toBe(IDS.length);
  });

  it('khuỷu, cẳng tay, cổ tay luôn trong tầm khớp người thật', () => {
    const SLACK = 4;   // độ, bù số làm tròn của thế tay
    for (const view of ['tp', 'fp'] as const) for (const s of STROKES) for (const side of s.arms) for (const t of T) {
      const { l, h } = rakeArm(s.form, view, pose(s, at(t)), side), f = side === 'L' ? -1 : 1;
      const deg = { elbow: l[0] / DEG, twist: (f * l[1]) / DEG, flex: h[0] / DEG, dev: (f * h[2]) / DEG };
      for (const j of ['elbow', 'twist', 'flex', 'dev'] as const) { expect(deg[j], `${view} ${s.name} ${j} ${t}`).toBeGreaterThan(RAKE_JOINT[j][0] - SLACK); expect(deg[j], `${view} ${s.name} ${j} ${t}`).toBeLessThan(RAKE_JOINT[j][1] + SLACK); }
    }
  });

  it('trước mắt: hai bàn tay không đan vào nhau suốt cú cào, cào xong về đúng thế cũ', () => {
    const vm = new VmCreature(new THREE.Group()), c = new Character('Quái', 'orange', true, 1); c.alive = c.onGround = true;
    const bones = (vm.root.getObjectByProperty('isSkinnedMesh', true) as THREE.SkinnedMesh).skeleton.bones, hand = (n: 'Hand_L' | 'Hand_R') => bones[BONES.indexOf(n)].localToWorld(new THREE.Vector3(0, -0.12, 0));
    for (const s of STROKES) {
      const K = ZOMBIES[s.form].look, show = (swing: SwingPose | null) => { vm.update({ form: s.form, scale: K.scale, arm: K.arm, head: K.head, finish: 'base', swing, bomb: null, cast: 0, guard: false, dash: 0 } as Parameters<VmCreature['update']>[0], c, 0, 0, 0, 0); vm.root.updateMatrixWorld(true); return [hand('Hand_L'), hand('Hand_R')]; };
      const rest = show(null);
      for (let k = 0; k <= 1; k += 1 / 60) { const [l, r] = show(pose(s, k)); expect(r.x - l.x, `${s.name} ${k.toFixed(2)}`).toBeGreaterThan(0.02); expect(l.distanceTo(r), `${s.name} ${k.toFixed(2)}`).toBeGreaterThan(0.14); }
      for (const [i, p] of show(pose(s, 1)).entries()) expect(p.distanceTo(rest[i]), s.name).toBeLessThan(1e-3);
    }
  });

  it('trước mắt: vuốt quét hết màn hình đúng chiều từng kiểu', () => {
    const h = Math.tan(Math.PI / 6);
    for (const s of STROKES) for (const arm of s.arms) {
      const m = arm === 'R' ? 1 : -1, path = T.map((t) => { const p = beastClaw(s.form, pose(s, at(t)), arm); p.x -= m * rakeFly(s.cut, 'fp', t); return { x: (m * p.x) / (-p.z * h * (16 / 9)), y: p.y / (-p.z * h) }; }), a = path[0], z = path.at(-1)!, n = `${s.name} ${arm} ${[a.x, a.y, z.x, z.y].map((v) => v.toFixed(2))}`;
      // Quãng tâm vuốt đi được so với cả màn hình (2 = từ mép này sang mép kia; vệt còn toả rộng thêm hai bên), dấu là chiều đi của tay phải
      const WAY: Record<RakeCut, [number, number]> = { slash: [-1.4, -1.4], swat: [0, -1.5], wide: [-1.9, 0], rise: [-1.4, 1.5], cross: [-1.4, -1.4], chop: [0, -1.8], scissor: [-0.7, 0], lift: [0, 1.5], rip: [0.8, 0] };
      const [dx, dy] = WAY[s.cut];
      if (dx) expect((z.x - a.x) * Math.sign(dx), n).toBeGreaterThan(Math.abs(dx));
      if (dy) expect((z.y - a.y) * Math.sign(dy), n).toBeGreaterThan(Math.abs(dy));
      // Kẹp và xé: mỗi tay một nửa màn hình, từ mép vào giữa hoặc từ giữa ra mép
      if (s.cut === 'scissor') { expect(a.x, n).toBeGreaterThan(0.85); expect(z.x, n).toBeLessThan(0.25); }
      if (s.cut === 'rip') { expect(a.x, n).toBeLessThan(0.25); expect(z.x, n).toBeGreaterThan(0.95); }
    }
  });

  it('nhìn từ ngoài: vệt tới đâu trúng tới đó, cả tầm xa lẫn bề ngang', () => {
    for (const s of STROKES) for (const arm of s.arms) {
      const reach = clawRange(s.form, s.heavy), f = reachOut((t) => { const c = clawAt(s.form, pose(s, at(t)), arm)[1]; c.x += (arm === 'R' ? 1 : -1) * rakeFly(s.cut, 'tp', t); return [new THREE.Vector3(0, 0.05, 0), c]; }, reach, CLAW.arc), tips = T.map((t) => f(t)[1]);
      const far = Math.max(...tips.map((p) => Math.hypot(p.x, p.z)));
      expect(far, s.name).toBeLessThan(reach + 0.01); expect(far, s.name).toBeGreaterThan(reach - 0.12);
      for (const p of tips) if (Math.hypot(p.x, p.z) > 0.8) expect(Math.abs(Math.atan2(p.x, p.z)) / DEG, s.name).toBeLessThan(CLAW.arc + BODY_ARC + 0.5);
    }
  });

  it('7 quái thường: tầm trúng, vệt trước mắt và vệt nhìn từ ngoài cùng xa thêm đúng 0,1 m; Quái Trùm giữ nguyên', () => {
    const measure = () => STROKES.flatMap((s) => s.arms.map((arm) => {
      const range = clawRange(s.form, s.heavy), fp = beastWave(s.form, pose(s, 0), arm);
      const f = reachOut((t) => { const c = clawAt(s.form, pose(s, at(t)), arm)[1]; c.x += (arm === 'R' ? 1 : -1) * rakeFly(s.cut, 'tp', t); return [new THREE.Vector3(0, 0.05, 0), c]; }, range);
      return { s, range, claw: T.map((t) => clawAt(s.form, pose(s, at(t)), arm)[1]), fp: T.map((t) => fp(t).c), tp: Math.max(...Array.from({ length: 401 }, (_, i) => { const p = f(i / 400)[1]; return Math.hypot(p.x, p.z); })) };
    }));
    const now = measure(), was = CLAW.longer;
    CLAW.longer = 0;
    try {
      measure().forEach((o, i) => {
        const n = now[i], more = o.s.form === 'boss' ? 0 : 0.1;
        expect(n.range - o.range, o.s.name).toBeCloseTo(more, 6);
        n.claw.forEach((p, j) => expect(p.distanceTo(o.claw[j]) * ZOMBIES[o.s.form].look.scale[2], `${o.s.name} vuốt vươn theo vệt`).toBeCloseTo(more, 6));
        for (const side of ['L', 'R'] as const) for (const k of [0, 1]) expect(clawPush(o.s.form, pose(o.s, k), side), `${o.s.name} thế nghỉ`).toBeCloseTo(0, 6);
        expect(n.tp - o.tp, `${o.s.name} nhìn từ ngoài`).toBeCloseTo(more, 2);
        n.fp.forEach((p, j) => { expect(p.length() - o.fp[j].length(), `${o.s.name} trước mắt`).toBeCloseTo(more, 6); expect(p.angleTo(o.fp[j]), o.s.name).toBeLessThan(1e-3); });
      });
    } finally { CLAW.longer = was; }
  });

  it('máy quay nảy đúng lúc vung rồi về không', () => {
    for (const s of STROKES) {
      const size = (k: number) => Math.hypot(...beastKick(s.form, pose(s, k)));
      expect(size(0), s.name).toBeLessThan(1e-6); expect(size(HIT * BEAT.to), s.name).toBeGreaterThan(0.01); expect(size(1), s.name).toBeLessThan(1e-3);
    }
  });
});

describe('Quái vật: hiệu ứng đòn mạnh và kỹ năng', () => {
  it('Quái Trùm, Vượn Dịch cào mạnh trên không: tay không chạm đất thì đất không nứt, không rung; sát đất thì có', () => {
    for (const id of ['boss', 'ape'] as const) for (const [y, n] of [[0, 1], [0.3, 1], [1, 0], [3.5, 0], [6, 0]]) {
      const { p, m, fx, to } = scene(id), slam = vi.fn(), t = clawOf(id === 'boss', true).hits.at(-1)! + 0.08;
      fx.onSlam = slam; p.pos.y = y; p.onGround = y === 0;
      expect(m.attack(p, true)).toBe(true); fx.swing(p, id, 10); to(t);
      expect(slam, `${id} cao ${y}`).toHaveBeenCalledTimes(n); expect(fx.active > 0, `${id} cao ${y}`).toBe(n > 0);
    }
  });
  it('đòn mạnh con nào cũng có hiệu ứng, hiện lúc trúng và tắt hết sau đó, kể cả khi bật Giảm hiệu ứng', () => {
    for (const id of IDS) for (const calm of [false, true]) {
      const { p, m, fx, to } = scene(id), a = clawOf(id === 'boss', true);
      fx.swing = vi.fn(fx.swing.bind(fx));
      expect(m.attack(p, true), id).toBe(true);
      fx.swing(p, id, 10);
      to(a.hits.at(-1)! + 0.08, calm);
      expect(fx.active, `${id} ${calm}`).toBeGreaterThan(0);
      to(a.hits.at(-1)! + 4, calm);
      expect(fx.active, `${id} ${calm}`).toBe(0);
    }
  });
});
