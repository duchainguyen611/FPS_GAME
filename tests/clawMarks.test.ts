import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { ZombieId } from '../src/game/infection/config';
import { BEAT, bladeAt, clawAt, type SwingPose } from '../src/game/infection/creature';
import { COMBO } from '../src/game/infection/grip';
import { RAKE, type RakeCut } from '../src/game/infection/rake';
import { strokesOf } from '../src/game/infection/slashFx';
import { wallMarks, type StrikeKind } from '../src/game/infection/wallMarks';

const IDS = Object.keys(RAKE) as ZombieId[], DEG = 180 / Math.PI, HEROES = ['guardian', 'blade', 'thunder'] as const;
const claws = (id: ZombieId, kind: 'light' | 'heavy', step: number) => wallMarks(id, kind, kind === 'light' && step === 1, kind === 'heavy' ? step : 0);
/** Góc lệch giữa hai đường thẳng (độ), không kể chiều. */
const apart = (a: number, b: number) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); };

describe('vết cào của quái trên tường đúng theo cách cào', () => {
  it('mỗi bàn tay một chùm, nghiêng đúng chiều của từng kiểu cào', () => {
    // Tay phải: chém từ trên phải xuống dưới trái là dương, móc từ dưới phải lên trên trái là âm; tay trái soi gương
    const LEAN: Record<RakeCut, [number, number]> = { slash: [15, 45], swat: [35, 65], wide: [0, 15], rise: [-45, -15], cross: [20, 50], chop: [70, 90], scissor: [5, 30], lift: [70, 90], rip: [0, 20] };
    for (const id of IDS) for (const kind of ['light', 'heavy'] as const) RAKE[id][kind].forEach(({ cut, arms }, step) => {
      const list = claws(id, kind, step), [lo, hi] = LEAN[cut]; expect(list, id).toHaveLength(arms.length);
      list.forEach((m, i) => { const a = m.angle * DEG * (arms[i] === 'L' ? -1 : 1); expect(a, `${id} ${kind} ${cut} ${arms[i]}`).toBeGreaterThanOrEqual(lo); expect(a, `${id} ${kind} ${cut} ${arms[i]}`).toBeLessThanOrEqual(hi); });
    });
  });

  it('hai tay cùng cào: hai chùm soi gương; bổ, kẹp, hất, xé thì mỗi chùm một bên, chữ X thì cắt nhau ở giữa', () => {
    for (const id of IDS) RAKE[id].heavy.forEach(({ cut, arms }, step) => {
      if (arms.length < 2) return;
      const [r, l] = claws(id, 'heavy', step);
      expect(r.side + l.side, id).toBeCloseTo(0); expect(r.angle + l.angle, id).toBeCloseTo(0); expect(r.up, id).toBeCloseTo(l.up);
      if (cut === 'cross') expect(Math.abs(r.side), id).toBeLessThan(0.12); else expect(r.side, `${id} ${cut}`).toBeGreaterThan(0.2);
    });
  });

  it('vết nào cũng nằm trên tường ngay trước mặt, đứng xa thì lệch rộng hơn', () => {
    for (const id of IDS) for (const kind of ['light', 'heavy'] as const) RAKE[id][kind].forEach((_, step) => { for (const m of claws(id, kind, step)) { expect(Math.abs(m.side), id).toBeLessThan(0.7); expect(Math.abs(m.up), id).toBeLessThan(0.35); } });
    expect(wallMarks('ape', 'heavy', false, 0, 1.6)[0].side).toBeGreaterThan(wallMarks('ape', 'heavy', false, 0, 0.7)[0].side);
  });
});

describe('vết chém của Chiến Giáp trên tường đúng theo cách chém', () => {
  it('Hộ Vệ: chém thường chéo và đổi bên, chuột phải bổ dọc, Trấn môn quét ngang', () => {
    const a = (kind: StrikeKind, left = false) => wallMarks('guardian', kind, left)[0].angle * DEG;
    expect(a('light')).toBeGreaterThan(25); expect(a('light')).toBeLessThan(55); expect(a('light', true)).toBeLessThan(-25); expect(Math.abs(a('heavy'))).toBeGreaterThan(75); expect(Math.abs(a('e'))).toBeLessThan(10);
  });

  it('Lôi Kích bổ hai rìu: hai rãnh song song hai bên, không chồng thành chữ X', () => {
    const [r, l] = wallMarks('thunder', 'heavy', false, 0), half = (r.long / 2) * Math.cos(r.angle);
    expect(r.side).toBeGreaterThan(0); expect(l.side).toBeCloseTo(-r.side); expect(r.side - half).toBeGreaterThan(-0.02);
  });

  it('Lưỡi Kiếm: nhát ngang ra vết ngang, hất ngược ngược chiều với chém xuống, nhát kết ra chữ X', () => {
    const a = (kind: StrikeKind, step: number) => wallMarks('blade', kind, step % 2 === 1, step).map((m) => m.angle * DEG);
    expect(Math.abs(a('heavy', 0)[0])).toBeLessThan(8); expect(Math.abs(a('heavy', 1)[0])).toBeLessThan(8);
    expect(a('light', 0)[0]).toBeGreaterThan(25); expect(a('heavy', 2)[0]).toBeGreaterThan(20); expect(a('heavy', 3)[0]).toBeLessThan(-20);
    const [r, l] = a('e', 3); expect(r).toBeGreaterThan(30); expect(l).toBeCloseTo(-r);
  });

  it('sóng kiếm nghiêng cùng góc với lưỡi', () => {
    for (const form of HEROES) for (const kind of ['light', 'heavy', 'e'] as const) for (let step = 0; step < (form === 'guardian' ? 1 : COMBO[form][kind].length); step++) {
      const marks = wallMarks(form, kind, step % 2 === 1, step); strokesOf(form, kind, step % 2 === 1, step).forEach((s, i) => expect(apart(s.roll * DEG, marks[i].angle * DEG), `${form} ${kind} ${step}`).toBeLessThan(5));
    }
  });
});

it('người đứng ngoài nhìn: vuốt và lưỡi cũng quét cùng chiều với vết để lại', () => {
  const HIT = 0.5, eye = 0.34;   // mắt cao hơn ngực (m)
  const lean = (tip: (t: number) => THREE.Vector3) => { const q = Array.from({ length: 41 }, (_, i) => tip(i / 40)).filter((p) => p.z > 0.3).map((p) => [-p.x / p.z, (p.y - eye) / p.z]).filter(([x, y]) => Math.abs(x) < 1.2 && Math.abs(y) < 1.2), [a, b] = [q[0], q.at(-1)!]; return Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG; };
  const k = (t: number) => HIT * (BEAT.from + (BEAT.to - BEAT.from) * t), off: string[] = [];
  for (const id of IDS) for (const kind of ['light', 'heavy'] as const) RAKE[id][kind].forEach(({ cut, arms }, step) => claws(id, kind, step).forEach((m, i) => {
    const heavy = kind === 'heavy', d = apart(lean((t) => clawAt(id, { k: k(t), hit: HIT, heavy, arm: !heavy && step === 1 ? 'L' : 'R', step: heavy ? step : 0 }, arms[i])[1]), m.angle * DEG);
    if (d > 40) off.push(`${id} ${kind} ${cut} ${arms[i]} lệch ${d.toFixed(0)}°`);
  }));
  for (const form of HEROES) for (const kind of ['light', 'heavy', 'e'] as const) for (let step = 0; step < (form === 'guardian' ? 1 : COMBO[form][kind].length); step++) wallMarks(form, kind, step % 2 === 1, step).forEach((m, i) => {
    const arm = form === 'guardian' ? 'R' : COMBO[form][kind][step].arms[i], sw: SwingPose = { k: 0, hit: HIT, heavy: kind === 'heavy', skill: kind === 'e', arm: step % 2 ? 'L' : 'R', step: form === 'guardian' ? undefined : step };
    const d = apart(lean((t) => bladeAt(form, { ...sw, k: k(t) }, arm)[1]), m.angle * DEG); if (d > 40) off.push(`${form} ${kind} ${step} ${arm} lệch ${d.toFixed(0)}°`);
  });
  expect(off).toEqual([]);
});
