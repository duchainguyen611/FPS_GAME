import { describe, expect, it } from 'vitest';
import { Character, newWeapon, RADIUS } from '../src/game/character';
import type { Game } from '../src/game/game';
import { CLAW, HEROES, type HeroHit } from '../src/game/infection/config';
import { FORMS, isHeroForm, type FormId } from '../src/game/infection/creature';
import { HIT_FIT } from '../src/game/infection/hitFit';
import { InfectionMode } from '../src/game/infection/mode';
import { rayAABB } from '../src/world/collision';

/** Tâm khuôn mặt đo trên mô hình trong game (scripts/infection-hitbox-check.mjs, 2026-12-29): [cao khi đứng, cao khi ngồi, chìa ra trước khi đứng]. */
const FACE: Record<FormId, [number, number, number]> = {
  boss: [2.25, 1.9, 0.02], mutant: [1.71, 1.37, 0.11], armored: [1.69, 1.36, 0.05], shade: [1.75, 1.41, 0.12], healer: [1.67, 1.35, 0.06], mist: [1.73, 1.39, 0.03], ape: [1.58, 1.28, 0.18], frenzy: [1.8, 1.46, 0.16],
  guardian: [1.78, 1.43, 0.02], blade: [1.78, 1.4, 0.02], thunder: [1.8, 1.43, 0.11],
};
function make(form: FormId | null, crouch = 0, yaw = 0, was: FormId | null = null) {
  const p = new Character('Hero', 'blue', true, 1), z = new Character('Quái', 'orange', false, 2);
  for (const c of [p, z]) Object.assign(c, { alive: true, health: 100, slots: { knife: newWeapon('dao') }, current: 'knife' });
  const g = { time: 10, chars: [p, z], player: p, boxes: [], humanOf: () => null, ui() {}, emit() {}, wallMark: () => null }, m = new InfectionMode(g as unknown as Game, false), s = m.slot(z);
  m.rules.phase = 'active';
  if (was) { Object.assign(s, { role: 'zombie', cls: was }); m['fitBody'](z); expect(z.hitFit).not.toBeNull(); }
  Object.assign(s, form === null ? { role: 'human' } : isHeroForm(form) ? { role: 'hero', hero: form } : { role: 'zombie', cls: form, boss: form === 'boss' });
  m['fitBody'](z);
  z.pos.set(0, 0, 0); z.yaw = yaw; z.crouchAmt = crouch;
  return z;
}
/** Bắn ngang ở độ cao `y` từ hướng `ang` (0: từ trước mặt) nhắm vào điểm cách tâm `ahead` m về phía trước: trúng vùng nào. */
function shoot(c: Character, y: number, ang: number, ahead = 0, side = 0) {
  const f = [-Math.sin(c.yaw), -Math.cos(c.yaw)], r = [Math.cos(c.yaw), -Math.sin(c.yaw)], d = c.yaw + ang, from = { x: -Math.sin(d) * 8, y, z: -Math.cos(d) * 8 };
  const to = { x: f[0] * ahead + r[0] * side, z: f[1] * ahead + r[1] * side }, dir = { x: to.x + Math.sin(d) * 4, y: 0, z: to.z + Math.cos(d) * 4 }, a = { x: from.x + to.x, y, z: from.z + to.z }, l = Math.hypot(dir.x - to.x, dir.z - to.z);
  let t = 99, g: string | null = null;
  for (const h of c.hitboxes()) { const k = rayAABB(a as never, { x: (dir.x - to.x) / l, y: 0, z: (dir.z - to.z) / l } as never, h.box, 99); if (k >= 0 && k < t) { t = k; g = h.group; } }
  return g;
}

describe('hộp trúng đạn vừa theo hình quái vật và Chiến Giáp', () => {
  it('bắn vào giữa mặt là trúng đầu, từ mọi phía, đứng hay ngồi, quay hướng nào cũng vậy', () => {
    for (const form of FORMS) for (const yaw of [0, 0.7, Math.PI / 2, 2.6]) for (const ang of [0, Math.PI / 2, Math.PI, Math.PI / 4]) {
      const [y, low, ahead] = FACE[form], n = `${form} ${yaw} ${ang}`;
      expect(shoot(make(form, 0, yaw), y, ang, ahead), n).toBe('head');
      expect(shoot(make(form, 1, yaw), low, ang, HIT_FIT[form].lean[1]), n).toBe('head');
    }
  });
  it('góc nhìn thứ nhất: địch đứng cuối tầm mà vệt quét ngang qua trên màn hình 16:9 thì trúng', () => {
    // Nửa màn hình là 53,3° (góc nhìn dọc 74°); tim địch còn thấy rõ trong 90% bề ngang (50,3°)
    const wide = (range: number, arc: number, n: string) => expect(arc + (Math.asin(RADIUS / (range + RADIUS)) * 180) / Math.PI, n).toBeGreaterThan(50.3);
    for (const [id, r] of Object.entries(CLAW.reach)) for (const x of r) wide(x, CLAW.arc, id);
    const H: [string, HeroHit][] = [['Hộ Vệ thường', HEROES.guardian.light], ['Hộ Vệ E', HEROES.guardian.e], ...(['light', 'heavy', 'e'] as const).map((k): [string, HeroHit] => [`Lưỡi Kiếm ${k}`, HEROES.blade[k]]), ['Lôi Kích thường', HEROES.thunder.light], ['Lôi Kích E', HEROES.thunder.e]];
    for (const [n, h] of H) wide(h.range, h.arc, n);
  });
  it('đang trên không: chỉ trúng khi tay với tới; nhảy thấp trúng, ở cao tay cách đầu cả mét thì không', () => {
    const a = new Character('Quái', 'orange', false, 1), v = new Character('Người', 'blue', false, 2);
    for (const c of [a, v]) Object.assign(c, { alive: true, health: 100, slots: { knife: newWeapon('dao') }, current: 'knife' });
    const m = new InfectionMode({ time: 10, chars: [a, v], player: a, boxes: [], humanOf: () => null, ui() {}, emit() {}, wallMark: () => null } as unknown as Game, false), r = CLAW.reach.ape[0];
    const hit = (y: number, vy = 0) => { a.pos.y = y; v.pos.set(0, vy, -(r + RADIUS - 0.05)); return m.inReach(a, r, CLAW.arc, CLAW.reachY, 'blue').length > 0; };
    expect([0, 0.4, 0.7, 1.2, 1.6].map((y) => hit(y))).toEqual([true, true, true, false, false]);
    expect([hit(0, 0.6), hit(0, 1.2)]).toEqual([true, true]);   // người đứng trên thùng thấp vẫn cào trúng chân
  });
  it('chạy hết tốc độ: người chúi thì hộp đầu chúi theo, Hắc Vụ lướt thẳng người thì không', () => {
    const face = (form: FormId, v: number) => { const c = make(form); c.vel.set(0, 0, -v); const b = c.hitboxes()[0].box; return [-(b.minZ + b.maxZ) / 2, b.minY]; };
    const move = (form: FormId) => { const a = face(form, 0), b = face(form, 6); return [b[0] - a[0], a[1] - b[1]]; };
    expect(move('mutant')[0]).toBeGreaterThan(0.04); expect(move('mutant')[1]).toBeGreaterThan(0.04);
    expect(move('mist')[0]).toBeCloseTo(0); expect(move('mist')[1]).toBeLessThan(0.03);
    expect(move('boss')[1]).toBeCloseTo(0);
  });
  it('các vùng nối liền từ chân tới đầu, không hở, không chồng', () => {
    for (const form of FORMS) for (const crouch of [0, 0.4, 1]) {
      const b = make(form, crouch).hitboxes(), of = (g: string) => b.filter((h) => h.group === g).map((h) => h.box), [head] = of('head'), [chest] = of('chest'), [belly] = of('stomach'), legs = of('legs');
      expect(chest.maxY, form).toBeCloseTo(head.minY); expect(belly.maxY, form).toBeCloseTo(chest.minY); expect(chest.maxY - chest.minY, form).toBeGreaterThan(0.2); expect(belly.maxY - belly.minY, form).toBeGreaterThan(0.1);
      for (const l of legs) { expect(l.minY).toBe(0); expect(l.maxY, form).toBeCloseTo(belly.minY); }
    }
  });
  it('đứng dạng chân: bắn vào đùi ngoài vẫn trúng chân, bắn cách thân 15 cm thì trượt', () => {
    for (const form of FORMS) { const w = HIT_FIT[form].legW, c = make(form); for (const s of [-1, 1]) { expect(shoot(c, 0.4, 0, 0, s * (w - 0.05)), form).toBe('legs'); expect(shoot(c, 0.4, 0, 0, s * (w + 0.15)), form).toBeNull(); } }
  });
  it('người thường giữ nguyên hộp cũ, kể cả sau khi từng làm quái vật', () => {
    const fresh = new Character('A', 'blue', false, 3), m = make(null, 0, 0, 'boss');
    expect(m.hitFit).toBeNull();
    expect(m.hitboxes().map((h) => [h.group, h.box])).toEqual(fresh.hitboxes().map((h) => [h.group, h.box]));
  });
});
