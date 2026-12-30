import type { Tier } from '../../src/game/vucDa/config';
import type { UnitRef, VucDaMode } from '../../src/game/vucDa/mode';
import type { Mob } from '../../src/game/vucDa/mobs';
import type { WeaponDef } from '../../src/game/weapons';
import { BODY, RULES, squad } from '../../src/game/vucDa/config';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { YARDS } from '../../src/game/vucDa/run';
import { Bench } from './host';

export const bench = (tier: Tier = 'thuong', seed = 7, humans = 0) => new Bench(tier, seed, { humans, dt: 1 / 30 });
/** Chạy luật mà không cho bot hành động: người đứng yên, bài kiểm tra tự xếp chỗ. */
export function idle(b: Bench, secs: number, until: () => boolean = () => false) {
  for (const end = b.time + secs - 1e-6; b.time < end;) { b.time += b.dt; b.mode.tick(b.dt); if (until()) return true; }
  return false;
}
/** Chỗ người đứng sát một món đồ (thùng đạn, máy) theo bốn phía, trong tầm bấm; phía bị chắn thì bỏ. */
export function sidesOf(m: VucDaMode, p: { x: number; y: number; z: number }) {
  const out: { x: number; y: number; z: number; side: string }[] = [];
  for (const [side, dx, dz] of [['phải', 1, 0], ['trái', -1, 0], ['sau', 0, 1], ['trước', 0, -1]] as const) for (let r = BODY.radius; r <= RULES.useRange - 0.05; r += 0.05) {
    const x = p.x + dx * r, z = p.z + dz * r, y = m.floorAt(x, z);
    if (Math.abs(y - p.y) < 0.5 && m.fits(x, y, z)) { out.push({ x, y, z, side }); break; }
  }
  return out;
}

/** Đưa đội tới đúng sân bất kể đang ở tầng nào. */
export function yard(m: VucDaMode, stage: number) {
  const kind = BOSS_IDS.find((k) => YARDS[k].waves === stage || YARDS[k].boss === stage)!;
  m.jump(1, kind);
  if (stage !== m.stage) { m['moveTo'](stage); m['startStation'](); }
}

/** Máu của bia tập: đủ dày để không phát nào kết liễu. */
const TOUGH = 1e6;
/**
 * Khoảng sân trống bán kính 13 m của ải Sửu, đang giữa hiệp (hoặc giữa trận boss) mà không con quái nào tự ra: bài kiểm tra tự xếp chỗ.
 * `me`: người thật duy nhất, mang sẵn các ấn `took`; bốn đồng đội đứng xa, không ai mất máu tới khi bài kiểm tra gọi `open`.
 */
export function arena(took: string[] = [], o: { boss?: boolean; tier?: Tier } = {}) {
  const b = bench(o.tier ?? 'thuong', 7, 1), m = b.mode, [me, ...mates] = b.chars, s = m.slot(me);
  m.jump(1, 'suu', o.boss ? 'boss' : 'prep');
  s.took = took.slice(); for (const id of took) m.gifts.taken(s, id);
  if (o.boss) { m.boss!.skipIntro(); idle(b, 0.1); m['gifts'].sectionStart(); } else m['startWave'](0);
  m['groups'] = [];
  const at = m.spot(28, 18), far = m.spot(28, 40);
  const put = (c: typeof me, dx: number, dz: number) => { c.pos.set(at.x + dx, 0, at.z + dz); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); };
  put(me, 0, 0); me.yaw = me.pitch = 0;
  mates.forEach((c, i) => c.pos.set(far.x + (i - 1.5) * 2, 0, far.z));
  for (const c of b.chars) m.slot(c).guard = 1e9;
  const gun = () => me.slots.primary!.def, pistol = () => me.slots.secondary!.def;
  /** Bia tập cách `me` (dx, dz): đứng yên, máu rất dày. */
  const mob = (role: 'N1' | 'N2' | 'V1' | 'V2' | 'E', dx: number, dz: number): Mob => { const q = m.mobs.add(squad('suu', role), me.pos.x + dx, me.pos.z + dz); q.hp = q.max = TOUGH; q.state = 'stun'; q.until = 1e9; return q; };
  const lost = (q: Mob) => q.max - q.hp;
  const ref = (q: Mob | 'boss', part = 'body', t = 5): UnitRef => { const v = q === 'boss' ? m.boss! : q; return { kind: q === 'boss' ? 'boss' : 'mob', id: q === 'boss' ? 0 : q.id, part, t, impact: { x: v.x, y: v.y + 1, z: v.z, head: false, rank: q === 'boss' ? 'boss' : 'mob' } }; };
  /** Một viên trúng thật (qua VucDaMode.shot), trả về máu mất của đúng con đó. */
  const hit = (q: Mob | 'boss', part = 'body', t = 5, def: WeaponDef = gun()) => { const v = q === 'boss' ? m.boss! : q, hp = v.hp; m.shot(me, ref(q, part, t), def, 1, { x: 0, z: -1 }); return hp - v.hp; };
  /** Cùng một phát, có và không có các ấn đang mang: gấp mấy lần. */
  const ratio = (q: Mob | 'boss', part = 'body', t = 5, def: WeaponDef = gun()) => { const own = s.took, a = hit(q, part, t, def); s.took = []; const k = a / hit(q, part, t, def); s.took = own; return k; };
  /** Chạy luật và súng, bot đứng yên. `each`: việc làm ở mỗi nhịp. */
  const play = (secs: number, each: () => void = () => {}) => { for (const end = b.time + secs - 1e-6; b.time < end;) { b.time += b.dt; each(); for (const c of b.chars) if (c.alive) c.tickWeapon(b.time, b.dt, false); m.tick(b.dt); } };
  /** Từ giờ người này ăn đòn được. */
  const open = (...l: (typeof me)[]) => { for (const c of l) { const v = m.slot(c); v.guard = v.big = v.cc = 0; v.recent = { at: 0, sum: 0 }; } };
  /** Một đòn thật của quái (hoặc boss) vào `c`; trả về máu mất. */
  const bite = (c: typeof me, base: number, boss = false) => { const v = m.slot(c), hp = c.health; v.guard = v.big = 0; v.recent = { at: 0, sum: 0 }; m.hurt(c, base, boss ? 'suu:A' : 'suu_n1', { x: c.pos.x, z: c.pos.z - 2 }, boss); return hp - c.health; };
  const press = (k = 0) => m.request(me, 'skill', k);
  const fx = (k: string) => b.events.filter((e) => e.t === 'vuc' && e.ev.k === k).map((e) => e.ev as Record<string, any>);
  return { b, m, me, mates, s, put, at, gun, pistol, mob, lost, ref, hit, ratio, play, open, bite, press, fx };
}
export type Arena = ReturnType<typeof arena>;
