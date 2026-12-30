import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Character } from '../../src/game/character';
import { WEAPONS, type WeaponId } from '../../src/game/weapons';
import { GIFT_IDS, GIFTS } from '../../src/game/vucDa/an';
import type { Brush } from '../../src/game/vucDa/art/kit';
import { FIELD_ART, SealFields } from '../../src/game/vucDa/art/sealFields';
import { SealArt, type SealFrame } from '../../src/game/vucDa/art/seals';
import { STAT_ART } from '../../src/game/vucDa/art/sealStats';
import { SealTouches, TOUCH_ART } from '../../src/game/vucDa/art/sealTouches';
import { LIGHT_GUNS, lightOf, type LightKind } from '../../src/game/vucDa/lightGuns';
import type { Mob } from '../../src/game/vucDa/mobs';
import { arena } from './drive';

/**
 * Người dùng 2026-12-30: "tất cả đều có hiệu ứng", thấy ở mắt mình và ở mắt người khác. Bài này gộp mọi danh sách hình của 74 ấn:
 * thêm ấn mới mà quên vẽ thì hỏng. 25 ấn cộng chỉ số được chạy thử ở sealStats.test.ts; 49 ấn còn lại chạy thử ngay đây, qua luật thật.
 */
interface Ink { what: string; x: number; y: number; z: number; r: number }
/** Bộ bút giả: ghi lại nét vẽ và chỗ vẽ, màn diễn chạy theo giờ như thật. */
class Pen {
  t = 0; dt = 1 / 30; calm = false; ink: Ink[] = []; private plays: { at: number; life: number; draw(age: number): void }[] = [];
  play(life: number, draw: (age: number) => void, wait = 0) { this.plays.push({ at: this.t + wait, life, draw }); }
  begin(t: number) { this.t = t; this.plays = this.plays.filter((p) => { const age = t - p.at; if (age > p.life) return false; if (age >= 0) p.draw(age); return true; }); }
  private put(what: string, x: number, y: number, z: number, r = 0) { for (const v of [x, y, z, r]) expect(Number.isFinite(v), what).toBe(true); this.ink.push({ what, x, y, z, r }); }
  decal(k: string, o: any) { if ((o.k ?? 1) > 0.02) this.put(k, o.x, o.y, o.z, o.len ?? o.r * (o.grow ?? 1)); }
  wall(k: string, o: any) { if ((o.k ?? 1) > 0.02) { if (o.len) this.put(k, o.x - Math.sin(o.yaw) * o.len / 2, o.y, o.z - Math.cos(o.yaw) * o.len / 2); else if (o.arc < 6) this.put(k, o.x - Math.sin(o.yaw) * o.r, o.y + o.h / 2, o.z - Math.cos(o.yaw) * o.r); else this.put(k, o.x, o.y, o.z, o.r); } }
  bolt(p: any, q: any, o: any) { if ((o.k ?? 1) > 0.02) { this.put('bolt', p.x, p.y, p.z); this.put('bolt', q.x, q.y, q.z); } }
  sprite(k: string, x: number, y: number, z: number, o: any) { if ((o.k ?? 1) > 0.02) this.put(k, x, y, z); }
  slash(k: string, o: any) { this.put(k, o.x, o.y, o.z); }
  solid(k: string, o: any) { this.put(k, o.x, o.y, o.z); }
  sparks(x: number, y: number, z: number) { this.put('sparks', x, y, z); }
  smoke(_: string, x: number, y: number, z: number) { this.put('smoke', x, y, z); }
  often() { return 0; }
  focus() {}
}

/** Góc lệch của một điểm so với hướng nhìn, và khoảng cách tới mắt. */
function look(c: Character, p: { x: number; y: number; z: number }) {
  const dx = p.x - c.pos.x, dy = p.y - c.pos.y - c.eyeHeight(), dz = p.z - c.pos.z, d = Math.hypot(dx, dy, dz) || 1, k = Math.cos(c.pitch), f = [-Math.sin(c.yaw) * k, Math.sin(c.pitch), -Math.cos(c.yaw) * k], along = dx * f[0] + dy * f[1] + dz * f[2];
  const side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)), up = Math.abs(dy - along * f[1]);
  return { d, off: Math.acos(Math.min(1, along / d)), in: along > 0 && side / along < 1.3 && up / along < 0.74 };
}
/** Nét này có nằm trong khung hình không. Bộ bút thật tự làm mờ thứ cách mắt dưới 1,6 m; vành trên sàn tính ở mép gần nhất trước mặt. */
const sees = (c: Character, i: Ink) => { const ahead = i.r ? [{ x: i.x - Math.sin(c.yaw) * i.r, y: i.y, z: i.z - Math.cos(c.yaw) * i.r }, i] : [i]; return ahead.some((p) => { const v = look(c, p); return v.in && v.d > 1.6 && v.d < 40; }); };

/** Sân tập có đủ bộ hình, nối sự kiện đúng thứ tự của visuals.ts. `own`: xem bằng mắt người giữ ấn, không thì bằng mắt đồng đội đứng chếch phía sau. */
function stage(took: string[], own: boolean, o: { boss?: boolean } = {}) {
  const a = arena(took, o), pen = new Pen(), brush = pen as unknown as Brush, touches = new SealTouches(brush), areas = new SealFields(brush), seals = new SealArt(brush), pal = a.mates[0]; a.put(pal, 4, 3); pal.yaw = Math.atan2(4, 5.5);
  const view = own ? a.me : pal, show = a.m.onFx, got: string[] = []; a.m.onFx = (e) => { show(e); if (e.k === 'gift') got.push(e.id); if (!touches.event(e) && !areas.event(e)) seals.event(e, () => {}); };
  const frame = () => { pen.begin(a.b.time); const f = { m: a.m, t: a.b.time, dt: a.b.dt, chars: a.b.chars, view, ground: () => 0, mobAt: (id) => a.m.mobs.get(id) ?? null, jet: (p, q) => { pen.ink.push({ what: 'jet', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2, r: 0 }); } } as SealFrame; seals.frame(f); touches.frame(f); areas.frame(f); };
  const run = (secs: number, each: () => void = () => {}) => a.play(secs, () => { each(); for (const c of [a.me, pal]) c.prevPos.copy(c.pos); frame(); });
  frame(); run(0.1); pen.ink.length = 0; got.length = 0;
  const g = (id: string) => a.m.gifts['of'](a.s, id), muzzle = () => new THREE.Vector3(a.me.pos.x + 0.15, a.me.pos.y + 1.4, a.me.pos.z - 0.8);
  return { a, pen, touches, areas, seals, pal, view, got, run, frame, g, muzzle, visible: () => pen.ink.filter((i) => sees(view, i)) };
}
type Stage = ReturnType<typeof stage>;

const near = (s: Stage) => [s.a.mob('N1', 0, -5), s.a.mob('N1', 1.5, -5.5), s.a.mob('N1', -1.5, -6)];
/** Hạ một con bằng súng, cạnh hai con khác. */
const fell = (s: Stage) => { const [q] = near(s); q.hp = 1; s.a.hit(q); s.run(0.5); };
const key = (ready: (s: Stage) => void = () => {}, secs = 0.5) => (s: Stage) => { near(s); ready(s); s.a.press(); s.run(secs); };
const burst = (s: Stage, q: Mob, n: number) => { for (let i = 0; i < n; i++) { s.a.hit(q); s.run(0.05); } s.run(0.3); };
const lob = (s: Stage) => { s.a.hit(s.a.mob('N1', 0, -7)); s.run(1.1); };
const beam = (id: WeaponId) => (s: Stage) => {
  const [q] = near(s), end = new THREE.Vector3(q.x, q.y + 0.6, q.z), dir = { x: 0, y: 0, z: -1 }; for (let i = 0; i < (GIFTS[id].p.hits ?? 1); i++) s.a.m.forge.shot(s.a.me, WEAPONS[id], s.a.ref(q), dir, end);
  s.seals.shot(id, s.a.me, s.muzzle(), end, [{ x: end.x, y: end.y, z: end.z, wall: false }]); s.run(0.3);
};
const lit = (id: 'light_sun' | 'light_bolt' | 'light_moon') => (s: Stage) => { const [q] = near(s); expect(lightOf(s.a.m, s.a.me)).toBe(id); s.seals.lightShot(id, s.muzzle(), { x: q.x, y: q.y + 0.6, z: q.z }); s.run(0.1); };

/** 11 ấn tự chạy và 11 ấn đặt vùng, nối đòn. */
const OURS: Record<(typeof TOUCH_ART)[number] | (typeof FIELD_ART)[number], (s: Stage) => void> = {
  ward(s) { s.a.me.health = Math.ceil(s.a.m.hpMax(s.a.me) * GIFTS.ward.p.threshold) + 1; s.a.bite(s.a.me, 13); s.run(0.3); }, pearl_shield(s) { s.a.m.gifts['sectionStart'](); s.run(0.8); }, sun_crest(s) { s.a.m.gifts.event('revive', s.a.me, s.pal); s.run(0.5); },
  boar_arm(s) { near(s); for (let lost = 0; lost < GIFTS.boar_arm.p.damageTaken;) { s.a.me.health = s.a.m.hpMax(s.a.me); lost += s.a.bite(s.a.me, 13); } s.run(0.4); }, snake_shed(s) { s.a.me.health = 50; s.run(GIFTS.snake_shed.p.noHit + 0.6); }, tiger_fang: fell, rat_coin(s) { s.g('rat_coin').n = GIFTS.rat_coin.p.kills - 1; fell(s); },
  monkey_hook(s) { s.a.m.gifts.event('pickup', s.a.me, undefined, { x: s.a.me.pos.x + 1, y: 0, z: s.a.me.pos.z - 5 }); s.run(0.5); }, burst_coil: fell,
  hot_swap(s) { const w = s.a.me.slots.primary!; w.mag = 1; w.reserve = 90; s.a.me.startReload(s.a.b.time); s.run(w.def.reloadTime + 0.3); }, return_mag(s) { const w = s.a.me.slots.primary!; s.run(1.3); w.mag = 5; w.reserve = 90; burst(s, s.a.mob('N1', 0, -5), GIFTS.return_mag.p.hits); },
  med_beacon: key(), fog_bomb: key(), cat_bell: key(), hunter: key(), iron_fan(s) { const [q] = near(s); s.g('iron_fan').n = 1; s.a.hit(q, 'body', GIFTS.iron_fan.p.range - 1); s.run(0.3); },
  hound_coil(s) { const q = s.a.mob('V1', 0, -5); near(s); q.state = 'wind'; q.broken = 1e5; s.a.hit(q, 'cut'); s.run(0.3); }, horse_hoof(s) { Object.assign(s.g('horse_hoof'), { sum: GIFTS.horse_hoof.p.distance - 0.1, at: s.a.b.time }); s.run(0.4, () => s.a.me.vel.set(0, 0, -5)); },
  line_bore(s) { const q = s.a.mob('N1', 0, -4); s.a.mob('N1', 0, -6.5); s.a.hit(q); s.run(0.2); }, echo_shot(s) { const [q] = near(s); s.a.hit(q, 'head'); s.run(0.3); }, thunder_pin(s) { burst(s, s.a.mob('V1', 0, -6), GIFTS.thunder_pin.p.hits); }, chain_thunder: fell,
};
/** 19 ấn vẽ ở seals.ts: lựu tự ném, kỹ năng bấm phím, giáp, bùa, túi thuốc. */
const SEALS: Record<string, (s: Stage) => void> = {
  nade_pouch: lob, bloom: lob, powder_keg: lob, firecracker: key(), gong: key(), arrow_rain: key((s) => { s.a.me.pitch = -Math.atan2(s.a.me.eyeHeight(), 8); }, 1), lotus_lamp: key(), iron_armour: key(), bull_horn: key(), goat_ice: key(), cleanser: key(), spring_boots: key(undefined, 0.3), whirlwind: key((s) => s.a.me.vel.set(0, 0, -5)),
  ginger_tea: key((s) => { s.a.me.health = 50; }), spare_mag: key((s) => { s.a.me.slots.primary!.mag = 3; }), field_kit: key((s) => { s.pal.health = 40; }),
  death_ward(s) { s.a.me.health = 5; s.a.bite(s.a.me, 13); s.run(0.4); }, dragon_scale(s) { s.a.s.shield = { hp: 0, until: 0 }; s.a.s.hit = { at: s.a.b.time - GIFTS.dragon_scale.p.rest - 1 } as typeof s.a.s.hit; s.run(0.5); }, herb(s) { s.a.s.kits = 1; s.a.me.health = 10; s.run(0.5); },
};
const GUNS: Record<string, (s: Stage) => void> = {
  forge_crossbow: beam('forge_crossbow' as WeaponId), forge_cannon: beam('forge_cannon' as WeaponId), forge_flame: beam('forge_flame' as WeaponId), forge_drum: beam('forge_drum' as WeaponId), forge_ray: beam('forge_ray' as WeaponId),
  light_sun: lit('light_sun'), light_bolt: lit('light_bolt'), light_moon: lit('light_moon'),
};
const WHEN: Record<string, (s: Stage) => void> = { ...OURS, ...SEALS, ...GUNS };

describe('Vượt ải: ấn nào cũng có hình', () => {
  it('đủ 74 ấn, mỗi ấn nằm đúng một danh sách hình', () => {
    const all = [...STAT_ART, ...TOUCH_ART, ...FIELD_ART, ...Object.keys(SEALS), ...Object.keys(GUNS)] as string[];
    expect(GIFT_IDS.filter((id) => !all.includes(id)), 'ấn chưa có hình').toEqual([]); expect(all.filter((id) => !GIFTS[id]), 'hình của ấn không còn').toEqual([]);
    expect(all.filter((id, i) => all.indexOf(id) !== i), 'trùng').toEqual([]); expect(GIFT_IDS).toHaveLength(74); expect([...STAT_ART, ...Object.keys(WHEN)].sort()).toEqual([...GIFT_IDS].sort());
  });
  it.each(Object.keys(WHEN).flatMap((id) => [[id, 'mắt mình'], [id, 'mắt đồng đội']] as const))('%s: thấy được ở %s', (id, from) => {
    const s = stage([id], from === 'mắt mình'); WHEN[id](s); expect(s.visible().length, `có vẽ ${s.pen.ink.length} nét`).toBeGreaterThan(0);
  });
  it.each([...Object.keys(OURS), ...Object.keys(SEALS)])('%s: không giữ ấn thì không vẽ gì', (id) => { const s = stage([], true); WHEN[id](s); expect(s.pen.ink.map((i) => i.what)).toEqual([]); });
  it.each(Object.keys(OURS))('%s: diễn xong là tắt', (id) => { const s = stage([id], true); OURS[id as keyof typeof OURS](s); s.a.me.vel.set(0, 0, 0); s.a.me.health = s.a.m.hpMax(s.a.me); s.run(7); s.pen.ink.length = 0; s.run(0.3); expect(s.pen.ink.map((i) => i.what)).toEqual([]); });
  it('mắt mình: hình gắn với người không chắn tâm ngắm', () => {
    for (const id of ['ward', 'pearl_shield', 'sun_crest', 'boar_arm', 'snake_shed', 'burst_coil', 'hot_swap', 'return_mag', 'med_beacon', 'fog_bomb', 'horse_hoof'] as const) {
      const s = stage([id], true), bad: string[] = [], run = s.run; OURS[id]({ ...s, run: (secs, each) => run(secs, () => { each?.(); for (const i of s.pen.ink.splice(0)) { const v = look(s.a.me, i); if (v.d > 0.6 && v.d < 4.5 && v.off < 0.12) bad.push(`${i.what} ${v.off.toFixed(2)}`); } }) }); expect(bad, id).toEqual([]);
    }
  });
});

describe('Vượt ải: hình của ấn khớp với luật', () => {
  it('Bùa Bình An: tấm chắn dựng đúng phía đòn tới', () => {
    for (const [dx, dz] of [[0, -3], [3, 0], [-3, 0], [0, 3]]) {
      const s = stage(['ward'], false), c = s.a.me; s.a.open(c); c.health = Math.ceil(s.a.m.hpMax(c) * GIFTS.ward.p.threshold) + 1; s.a.m.hurt(c, 13, 'suu_n1', { x: c.pos.x + dx, z: c.pos.z + dz }); s.run(0.1);
      const w = s.pen.ink.find((i) => i.what === 'light')!; expect(Math.sign(Math.round(w.x - c.pos.x)) || 0).toBe(Math.sign(dx)); expect(Math.sign(Math.round(w.z - c.pos.z)) || 0).toBe(Math.sign(dz));
    }
  });
  it('Mào Bình Minh: vành sáng dâng lên ở cả người cứu lẫn người được cứu', () => {
    const s = stage(['sun_crest'], false); OURS.sun_crest(s); for (const c of [s.a.me, s.pal]) expect(s.pen.ink.some((i) => Math.hypot(i.x - c.pos.x, i.z - c.pos.z) < 3), c.name).toBe(true);
  });
  it('Giáp Nanh Đen: sóng lan tới đúng bán kính đẩy', () => { const s = stage(['boar_arm'], false); OURS.boar_arm(s); expect(Math.max(...s.pen.ink.map((i) => i.r))).toBeCloseTo(GIFTS.boar_arm.p.radius, 0); });
  it('Giáp Ngọc Trai: phim ra mắt boss chưa hết thì chưa diễn', () => {
    const s = stage(['pearl_shield'], false, { boss: true }), b = s.a.m.boss!, was = b.state; b.state = 'intro' as typeof b.state; s.a.m.gifts['sectionStart'](); s.frame(); s.frame(); expect(s.pen.ink).toEqual([]);
    b.state = was; s.run(0.3); expect(s.pen.ink.length).toBeGreaterThan(0);
  });
  it('Băng Đạn Hồi Lưu: đạn vẫn về đủ, nhưng hình có nhịp nghỉ để không loé liên tục', () => {
    const s = stage(['return_mag'], true), w = s.a.me.slots.primary!, q = s.a.mob('N1', 0, -5), p = GIFTS.return_mag.p; s.run(1.3); w.mag = 1; w.reserve = 90; for (let i = 0; i < p.hits * 5; i++) { s.a.hit(q); s.run(1 / 30); }
    expect(w.mag).toBe(1 + p.transfer * 5); expect(s.got).toEqual(['return_mag']);
  });
  it('Nòng Liên Hỏa, Bật Khóa: súng đổi màu đúng lúc ấn chạy, đè lên súng được cường hóa, hết giờ thì trả lại', () => {
    for (const id of ['burst_coil', 'hot_swap'] as const) {
      const s = stage([id, 'light_moon'], false), k = (): LightKind | null => lightOf(s.a.m, s.a.me); expect(k()).toBe('light_moon'); OURS[id](s); expect(k()).toBe(id); expect(LIGHT_GUNS[id].n).toBeGreaterThan(2);
      s.a.me.current = 'secondary'; expect(k()).toBeNull(); s.a.me.current = 'primary'; s.run(GIFTS[id].p.duration + 0.1); expect(k()).toBe('light_moon');
    }
  });
  it('đòn điện nào cũng gửi kèm mã ấn, để máy khách vẽ đúng hình của ấn đó', () => {
    for (const id of ['hound_coil', 'echo_shot', 'thunder_pin', 'chain_thunder'] as const) { const s = stage([id], true); OURS[id](s); const l = s.a.fx('arc'); expect(l.length, id).toBeGreaterThan(0); expect(l.every((e) => e.id === id), id).toBe(true); }
  });
  it('Nỏ Săn Đêm: dấu hiện trên đầu mục tiêu, tắt sau đúng số giây của luật', () => {
    const s = stage(['hunter'], false), q = s.a.mob('N1', 0, -6); s.a.me.pitch = Math.atan2(q.y + 0.4 - s.a.me.eyeHeight(), 6); s.a.press(); s.run(0.6); const above = () => s.pen.ink.splice(0).some((i) => i.what === 'bolt' && Math.hypot(i.x - q.x, i.z - q.z) < 0.6 && i.y > q.y + 0.9);
    s.pen.ink.length = 0; s.run(0.1); expect(above()).toBe(true); s.run(GIFTS.hunter.p.markS); above(); s.run(0.1); expect(above()).toBe(false);
  });
  it('Đèn Trạm Xá: hướng đặt đèn đi qua mạng, máy khách thấy đèn cùng chỗ', () => {
    const s = stage(['med_beacon'], true); s.a.me.yaw = 1.2; s.a.press(); const [f] = s.a.m.fields, wire = JSON.parse(JSON.stringify(s.a.m.net())); expect(f.yaw).toBeCloseTo(1.2); expect(wire.fi[0][4]).toBeCloseTo(1.2, 1);
  });
});
