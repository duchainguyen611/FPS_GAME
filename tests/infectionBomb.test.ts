import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Game } from '../src/game/game';
import { Character, newWeapon } from '../src/game/character';
import { CLAW, THROW, ZOMBIES, type ZombieId } from '../src/game/infection/config';
import { HAND_BOMB_RADIUS, handBomb, updateHandBomb } from '../src/game/infection/handBomb';
import { InfectionMode, nextSwing, type InfNet } from '../src/game/infection/mode';
import { GRENADE_RULES } from '../src/game/grenadePhysics';
import type { InputSource } from '../src/net/netInput';

// Người dùng 2026-12-26: bấm E thì cầm bom lên tay trước rồi ném như ném lựu đạn; hồi chiêu, tầm ném và mọi luật khác giữ nguyên.
const DT = 1 / 60;

/** Bàn phím và chuột giả: `press` là phím vừa bấm trong nhịp. */
class Keys implements InputSource {
  private key: string | null = null; private l = false; private r = false;
  mouseLeft = false; mouseRight = false; locked = true;
  tap(code: string) { this.key = code; return this; }
  left(on: boolean) { this.l = on && !this.mouseLeft; this.mouseLeft = on; return this; }
  right(on: boolean) { this.r = on && !this.mouseRight; this.mouseRight = on; return this; }
  quick() { this.l = true; return this; }
  done() { this.key = null; this.l = this.r = false; }
  isDown(code: string) { return this.key === code; }
  wasPressed(code: string) { return this.key === code; }
  wasClicked() { return this.l; }
  wasRightClicked() { return this.r; }
}

function scene(cls: ZombieId = 'healer', client = false) {
  const chars = [1, 2, 3].map((id) => { const c = Object.assign(new Character(`c${id}`, id === 1 ? 'orange' : 'blue', false, id), { slots: { knife: newWeapon('dao') }, current: 'knife', alive: true, health: 4000 }); c.pos.set(id === 1 ? 0 : 60 + id, 0, 0); c.onGround = true; return c; });
  const g = { time: 10, boxes: [], chars, player: chars[0], sounds: [] as unknown[], sent: [] as unknown[], emit(e: unknown) { this.sent.push(e); }, ui() {}, humanOf: () => null, wallMark: () => null, nav: null };
  const m = new InfectionMode(g as unknown as Game, client), r = m.rules, c = chars[0], inp = new Keys(), h = { c, local: true } as never;
  r.phase = 'active'; r.time = 10; r.timeLeft = 100;
  Object.assign(r.get(1), { role: 'zombie', cls, nextCls: cls, readyE: 0 });
  const fx: string[] = [];
  m.onFx = (_c, f) => { fx.push(f.k); };
  const inner = m as unknown as { updateThrows(dt: number): void };
  /** Chạy `n` nhịp với trạng thái phím hiện tại. */
  const step = (n = 1) => { for (let i = 0; i < n; i++) { if (client) m.aimInput(c, inp); else { m.control(h, inp); inner.updateThrows(DT); } inp.done(); g.time += DT; r.time += DT; } };
  const drawn = Math.ceil(THROW.draw / DT) + 1;
  return { m, r, c, g, inp, fx, step, drawn };
}
const only = (cls: ZombieId) => ZOMBIES[cls].kind;

describe('Đại Dịch: cầm bom rồi ném', () => {
  for (const cls of ['healer', 'frenzy'] as const) it(`${ZOMBIES[cls].name}: E cầm lên tay, chưa ném và chưa tốn hồi chiêu; giữ chuột trái ngắm; thả thì ném`, () => {
    const s = scene(cls);
    s.inp.tap('KeyE'); s.step();
    expect(s.m.holding(s.c)).toBe('held');
    expect(s.fx).toEqual(['hold']);
    s.step(s.drawn * 3);
    expect([s.m.holding(s.c), s.m.aiming(s.c), s.m.orbs.length, s.r.get(1).readyE]).toEqual(['held', false, 0, 0]);
    expect(s.m.look(s.c)!.bomb).toEqual({ kind: only(cls), aim: false, draw: 1, thrown: 0, low: false });
    s.inp.left(true); s.step(30);
    expect(s.m.aiming(s.c)).toBe(true);
    expect(s.m.look(s.c)!.bomb!.aim).toBe(true);
    expect(s.m.orbs).toHaveLength(0);
    const at = s.r.time;
    s.inp.left(false); s.step();
    // Hồi chiêu tính từ lúc ném, đúng số giây cũ
    expect(s.r.get(1).readyE).toBeCloseTo(at + ZOMBIES[cls].cooldown, 5);
    expect(s.m.holding(s.c)).toBeNull();
    expect(s.m.look(s.c)!.bomb).toMatchObject({ thrown: 0, draw: 1 });   // còn trên tay tới đỉnh động tác vung
    expect(s.m.look(s.c)!.swing!.arm).toBe('R');
    s.step(Math.ceil(CLAW.light.hits[0] / DT) + 1);
    expect(s.m.orbs.map((o) => o.kind)).toEqual([only(cls)]);
    expect(s.m.look(s.c)!.bomb!.thrown).toBeGreaterThan(0);
    s.step(Math.ceil(THROW.follow / DT) + 1);
    expect(s.m.look(s.c)!.bomb).toBeNull();
    // Đang hồi: bấm E không có gì để rút
    s.inp.tap('KeyE'); s.step();
    expect(s.m.holding(s.c)).toBeNull();
  });
  it('ném như lựu đạn của người: trái xa, phải gần, cả hai vừa; cộng đà đang chạy; rơi cùng trọng lực', () => {
    for (const [l, r, power] of [[true, false, 1], [false, true, 0.35], [true, true, 0.6]] as const) {
      const s = scene();
      s.c.pitch = 0.2;
      s.inp.tap('KeyE'); s.step(s.drawn);
      s.inp.left(l).right(r); s.step(5);
      expect(s.m.look(s.c)!.bomb!.low).toBe(power < 0.6);
      s.inp.left(false); s.step(2); s.inp.right(false); s.step();   // hai nút nhả lệch nhau một chút vẫn là ném vừa
      expect(s.m.throwPower(s.c)).toBe(power);
      for (let i = 0; i < 30 && !s.m.orbs.length; i++) s.step();
      const o = s.m.orbs[0], up = o.vy;
      expect(Math.hypot(o.vx, o.vz)).toBeCloseTo((4 + 15 * power) * Math.cos(0.26), 2);   // công thức của Game.throwGrenade
      s.step();
      expect((up - o.vy) / DT).toBeCloseTo(GRENADE_RULES.gravity, 5);
    }
    const s = scene();
    s.c.human = true; s.c.vel.set(5, 0, 0);
    s.inp.tap('KeyE'); s.step(s.drawn); s.inp.left(true); s.step(3); s.inp.left(false); s.step(15);
    expect(s.m.orbs[0].vx).toBeCloseTo(4.5, 5);
  });
  it('quả bay đúng tốc độ và hướng nhìn như trước', () => {
    const s = scene();
    s.c.yaw = 0.7; s.c.pitch = 0.3;
    s.inp.tap('KeyE'); s.step(s.drawn);
    s.inp.left(true); s.step(5); s.inp.left(false); s.step();
    const want = s.m.aimOrb(s.c);
    let o = s.m.orbs[0];
    for (let i = 0; i < 30 && !o; i++) { s.step(); o = s.m.orbs[0]; }
    expect(Math.hypot(o.vx, o.vz)).toBeCloseTo(Math.hypot(want.vx, want.vz), 5);
    expect(Math.hypot(want.vx, want.vy, want.vz)).toBeCloseTo(THROW.min + THROW.gain, 5);
  });
  it('bấm chuột nhanh lúc bom còn đang rút: ném ngay khi vừa lên tay', () => {
    const s = scene();
    s.inp.tap('KeyE'); s.step(2);
    s.inp.quick(); s.step(2);
    expect(s.r.get(1).readyE).toBe(0);
    s.step(s.drawn);
    expect(s.r.get(1).readyE).toBeGreaterThan(s.r.time);
  });
  it('đang ngắm bấm E: cất, không tốn hồi chiêu và không cào nhầm', () => {
    const s = scene();
    s.inp.tap('KeyE'); s.step(s.drawn);
    s.inp.left(true); s.step(5);
    s.inp.tap('KeyE'); s.step(10);
    expect([s.m.holding(s.c), s.r.get(1).readyE, s.m.orbs.length]).toEqual([null, 0, 0]);
    expect(s.fx).toEqual(['hold']);   // còn giữ chuột: không vung cào
    s.inp.left(false); s.step(2);
    s.inp.left(true); s.step();
    expect(s.fx.at(-1)).toBe('swing');   // nhả rồi bấm lại thì cào bình thường
  });
  it('E lần nữa là cất, bấm lại thì cầm lên tiếp', () => {
    const s = scene();
    s.inp.tap('KeyE'); s.step(s.drawn);
    s.inp.tap('KeyE'); s.step(2);
    expect([s.m.holding(s.c), s.m.look(s.c)!.bomb, s.r.get(1).readyE]).toEqual([null, null, 0]);
    s.inp.tap('KeyE'); s.step();
    expect(s.m.holding(s.c)).toBe('held');
  });
  it('đang giữ chuột cào mà bấm E: không tự ngắm, phải nhả rồi bấm lại; đang cầm thì không cào', () => {
    const s = scene();
    s.inp.left(true); s.step(2);
    const swings = () => s.fx.filter((x) => x === 'swing').length, n = swings();
    s.inp.tap('KeyE'); s.step(90);
    expect([s.m.holding(s.c), swings()]).toEqual(['held', n]);
    s.inp.left(false); s.step(5);
    expect(s.m.holding(s.c)).toBe('held');
    s.inp.left(true); s.step(5);
    expect(s.m.aiming(s.c)).toBe(true);
  });
  it('chết, hết hiệp, đổi chủng: bom mất, không ném', () => {
    for (const stop of [(s: ReturnType<typeof scene>) => { s.c.alive = false; }, (s: ReturnType<typeof scene>) => { s.r.phase = 'result'; }, (s: ReturnType<typeof scene>) => { s.r.get(1).cls = 'mutant'; }]) {
      const s = scene();
      s.inp.tap('KeyE'); s.step(s.drawn);
      s.inp.left(true); s.step(5);
      stop(s);
      expect(s.m.holding(s.c)).toBeNull();
      s.inp.left(false); s.step(30);
      expect([s.m.orbs.length, s.r.get(1).readyE]).toEqual([0, 0]);
    }
  });
  it('mở bảng lúc đang ngắm: hạ tay về thế cầm, đóng bảng không ném', () => {
    const s = scene();
    s.inp.tap('KeyE'); s.step(s.drawn);
    s.inp.left(true); s.step(5);
    s.m.lowerBomb(s.c);
    s.inp.left(false); s.step(10);
    expect([s.m.holding(s.c), s.r.get(1).readyE]).toEqual(['held', 0]);
  });
  it('chủng khác bấm E vẫn dùng kỹ năng ngay như cũ', () => {
    const s = scene('mutant');
    s.inp.tap('KeyE'); s.step();
    expect([s.m.holding(s.c), s.fx.at(-1), s.r.get(1).readyE > s.r.time]).toEqual([null, 'skill', true]);
  });
  it('bot: cầm đủ lâu mới ném được, bỏ ngang để cào thì cất', () => {
    const s = scene('frenzy');
    expect(s.m.holdBomb(s.c)).toBe(true);
    expect([s.m.bombReady(s.c), s.m.look(s.c)!.bomb!.draw]).toEqual([false, 0]);
    s.g.time += THROW.draw + 0.01;
    expect(s.m.holdBomb(s.c) && s.m.bombReady(s.c)).toBe(true);
    s.m.attack(s.c, false);
    expect(s.m.holding(s.c)).toBeNull();
  });
});

describe('Đại Dịch: bom trên tay qua mạng', () => {
  const wire = (n: InfNet) => JSON.parse(JSON.stringify(n)) as InfNet;
  it('máy khác thấy bom của người đang cầm, đang ngắm, rồi cất; chỉ gửi khi đổi; gói cũ thiếu trường vẫn đọc được', () => {
    const host = scene('frenzy'), guest = scene('frenzy', true);
    guest.g.player = guest.g.chars[1];   // máy khách là người khác, đang nhìn con số 1
    guest.m.applyNet(wire(host.m.net(true)));
    host.inp.tap('KeyE'); host.step();
    const a = host.m.net();
    expect(a.a).toEqual([[1, 1, 10]]);
    expect(host.m.net().a).toBeUndefined();
    guest.m.applyNet(wire(a));
    guest.g.time = 10 + THROW.draw / 2;
    expect(guest.m.look(guest.c)!.bomb!.draw).toBeCloseTo(0.5, 1);
    host.step(host.drawn); host.inp.left(true); host.step(2);
    guest.m.applyNet(wire(host.m.net()));
    guest.g.time = host.g.time;
    expect(guest.m.look(guest.c)!.bomb).toMatchObject({ aim: true, draw: 1 });
    const { a: _drop, ...old } = wire(host.m.net(true));
    guest.m.applyNet(old);
    expect(guest.m.holding(guest.c)).toBe('on');
    host.inp.tap('KeyE'); host.step();
    guest.m.applyNet(wire(host.m.net()));
    expect(guest.m.look(guest.c)!.bomb).toBeNull();
  });
  it('máy của người ném: bom lên tay ngay khi bấm, giữ trên tay cho tới khi máy chủ báo đã ném', () => {
    const s = scene('healer', true);
    s.inp.tap('KeyE'); s.step(s.drawn);
    expect(s.m.holding(s.c)).toBe('held');
    s.inp.left(true); s.step(5);
    expect(s.m.aiming(s.c)).toBe(true);
    s.inp.left(false); s.step(3);
    expect([s.m.aiming(s.c), s.m.orbs.length]).toEqual([false, 0]);
    expect(s.m.look(s.c)!.bomb).toMatchObject({ aim: false, draw: 1, thrown: 0 });
    s.m.presentFx(s.c, { k: 'skill', key: 'E' });
    s.g.time += CLAW.light.hits[0] + 0.05;
    expect(s.m.look(s.c)!.bomb!.thrown).toBeGreaterThan(0);
  });
  it('máy chủ không nhận cú rút (rớt nhịp): máy khách tự bỏ bom sau chốc lát', () => {
    const s = scene('healer', true);
    s.inp.tap('KeyE'); s.step(10);
    s.m.applyNet({ h: s.m.net(true).h, a: [] });
    expect(s.m.holding(s.c)).toBe('held');
    s.step(40);
    expect(s.m.holding(s.c)).toBeNull();
  });
});

describe('Quả bom cầm tay', () => {
  it('hai loại khác hình, cỡ vừa nắm tay, lõi đập', () => {
    const size = (['parasite', 'impulse'] as const).map((k) => { const o = handBomb(k), b = new THREE.Box3().setFromObject(o), v = b.getSize(new THREE.Vector3()); return { n: ((o.children[1] as THREE.Mesh).geometry.getAttribute('position')).count, r: Math.max(v.x, v.y, v.z) / 2, o }; });
    expect(size[0].n).not.toBe(size[1].n);
    for (const { r, o } of size) {
      expect(r).toBeGreaterThan(HAND_BOMB_RADIUS * 0.9); expect(r).toBeLessThan(HAND_BOMB_RADIUS * 1.6);
      const core = o.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, a = core.material.color.r + core.material.color.g;
      updateHandBomb(o, 0.2, true);
      expect(core.material.color.r + core.material.color.g).not.toBeCloseTo(a, 3);
    }
  });
});

// Người dùng 2026-12-27: chuột trái cào tay phải rồi tay trái, chuột phải cào cả hai tay.
describe('thứ tự tay cào', () => {
  const arm = (n: number) => (n % 2 ? 'phải' : 'trái'), light = (at: number, n: number) => ({ at, heavy: false, n });
  it('cào nhẹ liên tiếp: phải, trái, phải, trái', () => {
    let last: ReturnType<typeof light> | undefined; const out: string[] = [];
    for (let i = 0; i < 4; i++) { const at = i * CLAW.light.interval; last = light(at, nextSwing(last, at, false)); out.push(arm(last.n)); }
    expect(out).toEqual(['phải', 'trái', 'phải', 'trái']);
  });
  it('nghỉ tay lâu, sau cào mạnh hoặc sau ném bom thì bắt đầu lại từ tay phải', () => {
    expect(arm(nextSwing(light(0, 1), 5, false))).toBe('phải');
    expect(arm(nextSwing({ at: 0, heavy: true, n: 1 }, 0.9, false))).toBe('phải');
    expect(arm(nextSwing({ at: 0, heavy: false, n: 3, toss: true }, 0.5, false))).toBe('phải');
    expect(arm(nextSwing(light(0, 1), 0.5, true))).toBe('phải');
  });
});
