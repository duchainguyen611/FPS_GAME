// Các sửa đổi Đại Dịch người dùng yêu cầu 2026-12-27.
import { describe, expect, it } from 'vitest';
import type { Game } from '../src/game/game';
import { Character, newWeapon, RADIUS } from '../src/game/character';
import { CLAW, HEROES, INFECTION, SKILL } from '../src/game/infection/config';
import { fullReserve, InfectionMode } from '../src/game/infection/mode';
import { markTransform } from '../src/ui/infectionHud';
import type { AABB } from '../src/world/collision';

const DT = 1 / 60;
function scene(boxes: AABB[] = []) {
  const chars = [1, 2, 3].map((id) => { const c = Object.assign(new Character(`c${id}`, id === 1 ? 'orange' : 'blue', false, id), { slots: { knife: newWeapon('dao') }, current: 'knife', alive: true, health: 100 }); c.pos.set(id * 40, 0, 0); c.onGround = true; return c; });
  let cleared = 0;
  const g = { time: 10, boxes, chars, player: chars[1], sounds: [], emit() {}, ui() {}, humanOf: () => null, wallMark: () => null, nav: null, grenades: { clear: () => { cleared++; } }, infectionKill(_a: Character, v: Character) { v.alive = false; } };
  const m = new InfectionMode(g as unknown as Game), r = m.rules;
  r.drain();
  chars[1].human = true;   // người thật: đồ mặc định, bot không tự chọn
  r.phase = 'active'; r.time = 10; r.timeLeft = 100;
  Object.assign(r.get(1), { role: 'zombie', cls: 'mutant', nextCls: 'mutant' });
  return { m, r, g, z: chars[0], h: chars[1], o: chars[2], cleared: () => cleared, inner: m as unknown as { makeHuman(c: Character): void; makeHero(c: Character): void; apply(e: unknown): void; flush(): void; pickSupplies(): void } };
}

describe('Đại Dịch: icon người trong mắt Quái Trùm', () => {
  it('thu nhỏ tại chỗ sau khi đặt đúng toạ độ, không nhân tỉ lệ vào quãng dịch', () => {
    expect(markTransform(800, 300)).toBe('translate(800.0px, 300.0px)');
    expect(markTransform(800, 300, 0.55)).toBe('translate(800.0px, 300.0px) scale(0.55)');
  });
});

describe('Đại Dịch: xác Chiến Giáp', () => {
  it('ngã rồi vẫn là hình Chiến Giáp, không phải quái vật; qua mạng cũng vậy', () => {
    const s = scene(), v = s.r.get(2);
    Object.assign(v, { role: 'hero', hero: 'guardian' }); s.inner.makeHero(s.h);
    expect(s.r.heroDown(2, 1)).toBe(true);
    s.inner.flush();
    expect(s.r.get(2).role).toBe('eliminated');
    expect(s.m.look(s.h)!.form).toBe('guardian');
    const guest = scene();
    guest.m.applyNet(JSON.parse(JSON.stringify(s.m.net(true))));
    expect(guest.m.look(guest.h)!.form).toBe('guardian');
  });
});

describe('Đại Dịch: đạn', () => {
  it('hòm đạn làm đầy cả băng đang lắp lẫn dự trữ, bỏ lần nạp dở; chỉ thiếu băng cũng nhặt được', () => {
    const s = scene(); s.inner.makeHuman(s.h);
    const w = s.h.slots.primary!, q = s.h.slots.secondary!;
    expect(s.m.needsAmmo(s.h)).toBe(false);
    w.mag = 1; q.mag = 0; q.reserve = 3; s.h.reloadEnd = 99;
    expect(s.m.needsAmmo(s.h)).toBe(true);
    s.r.supplies = [{ id: 7, x: s.h.pos.x, y: 0, z: 0, until: 999 }];
    s.inner.pickSupplies();
    expect([w.mag, w.reserve, q.mag, q.reserve, s.h.reloadEnd]).toEqual([w.def.mag, fullReserve(w.def), q.def.mag, fullReserve(q.def), 0]);
    expect(s.r.supplies).toHaveLength(0);
  });
  it('lúc đếm lùi bắn và ném được; hết đếm thì đạn, lựu đầy lại và khói lửa được dọn', () => {
    const s = scene(); s.inner.makeHuman(s.h);
    s.r.phase = 'prep';
    expect([s.m.canShoot(s.h), s.m.control({ c: s.h } as never, {} as never)]).toEqual([true, false]);
    const w = s.h.slots.primary!, had = [...s.h.grenades];
    w.mag = 2; w.reserve = 5; s.h.grenades = []; s.h.refreshGrenadeSlot();
    s.r.phase = 'active';
    s.inner.apply({ t: 'selected', zombies: [], boss: 1 });
    expect([w.mag, w.reserve, s.h.grenades, s.cleared()]).toEqual([w.def.mag, fullReserve(w.def), had, 1]);
    expect(had).toEqual([...INFECTION.defaultGrenades]);
    s.r.phase = 'result';
    expect(s.m.canShoot(s.h)).toBe(false);
  });
});

describe('Đại Dịch: đòn cào và chém trúng đúng thân đang thấy', () => {
  const R = CLAW.light.range, hit = (s: ReturnType<typeof scene>) => s.m.inReach(s.z, R, CLAW.arc, CLAW.reachY, 'blue').includes(s.h);
  const face = (s: ReturnType<typeof scene>, x: number, z: number, pitch = 0) => { s.z.pos.set(0, 0, 0); s.z.yaw = 0; s.z.pitch = pitch; s.h.pos.set(x, 0, z); return hit(s); };
  it('tầm và góc tính tới mép thân', () => {
    const s = scene();
    expect([face(s, 0, -(R + RADIUS - 0.05)), face(s, 0, -(R + RADIUS + 0.05))]).toEqual([true, false]);
    expect([face(s, 1.1, -1), face(s, 1.5, -0.3), face(s, 0, 1.2)]).toEqual([true, false, false]);   // chếch 48° chạm mép; ngang vai và sau lưng thì không
  });
  it('người dùng 2026-12-28: tầm trúng không xa hơn tay, lưỡi nhìn thấy quá một bước chồm', () => {
    for (const c of [CLAW.light, CLAW.heavy]) expect(c.range).toBeLessThanOrEqual(1.7);
    for (const c of [CLAW.bossLight, CLAW.bossHeavy]) expect(c.range).toBeLessThanOrEqual(2.2);
    for (const h of Object.values(HEROES)) expect([h.light.range <= 2.1, h.heavy.range <= 2.2, h.e.range <= 2.6]).toEqual([true, true, true]);
  });
  it('nhìn lên trời thì cào không trúng người đứng trước mặt', () => {
    const s = scene();
    expect([face(s, 0, -1.6, 0), face(s, 0, -1.6, -0.6), face(s, 0, -1.6, 1.3)]).toEqual([true, true, false]);
  });
  it('người ngồi kín sau vật thấp: đường cào chạm vật thì không trúng, đứng dậy thì trúng', () => {
    const s = scene([{ minX: -2, maxX: 2, minY: 0, maxY: 1.45, minZ: -0.9, maxZ: -0.7, kind: 'wall' } as AABB]);
    s.h.crouchAmt = 1;
    expect(face(s, 0, -1.6)).toBe(false);
    s.h.crouchAmt = 0;
    expect(face(s, 0, -1.6)).toBe(true);
  });
});

describe('Đại Dịch: Vượn Dịch', () => {
  const apex = (mul: number) => { const c = new Character('', 'blue', false, 9); c.alive = true; c.slots = { knife: newWeapon('dao') }; c.current = 'knife'; c.pos.set(0, 0, 0); c.onGround = true; c.jumpMul = Math.sqrt(mul); let top = 0; const floor = [{ minX: -9, maxX: 9, minY: -1, maxY: 0, minZ: -9, maxZ: 9, kind: 'wall' } as AABB]; for (let i = 0; i < 120; i++) { c.move(0, 0, i === 0, DT, floor); top = Math.max(top, c.pos.y); } return top; };
  it('Siêu nhảy cao ít nhất gấp đôi người', () => { expect(apex(1)).toBeGreaterThan(1); expect(apex(SKILL.jumpHeight) / apex(1)).toBeGreaterThan(2); });
});
