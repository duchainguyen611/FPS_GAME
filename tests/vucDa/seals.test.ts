import { describe, expect, it, vi } from 'vitest';
import { magOf } from '../../src/game/character';
import { BOSSES, MOBS, RULES, TIERS } from '../../src/game/vucDa/config';
import { CAPS, GIFT_IDS, GIFTS, keyed, LOB } from '../../src/game/vucDa/an';
import { half } from '../../src/game/vucDa/run';
import { dist } from '../../src/game/vucDa/strikes';
import { WEAPONS, type WeaponId } from '../../src/game/weapons';
import { arena, bench, sidesOf, type Arena } from './drive';

/**
 * Mỗi ấn một bài chứng minh tác dụng thật trên VucDaMode, đọc số từ chính `p` của ấn. Luật nổ, xuyên, đốt, dội sóng của năm súng lò rèn ở forge.test.ts.
 * Bài nào cũng có vế đối chứng: không có ấn, ngoài tầm, hoặc đang hồi thì chuyện đó không xảy ra.
 */
const P = (id: string) => GIFTS[id].p;
/** Sai số của hiệu ứng tính theo từng nhịp 1/30 giây. */
const TICK = 2 / 30;
/** Đẩy, lướt, hất đi từng nấc (m), dừng ở nấc gần nhất. */
const STEP = 0.25;
// Phép thử này soi tác dụng của ấn, không soi độ khó: ghim hệ số để chỉnh cân bằng không làm lệch các mốc máu bên dưới
Object.assign(TIERS.thuong, { hp: 1, mob: 2.1, dmg: 2.2, pace: 0.22, cap: 0.15, boss: 0.82, blow: 0 });
/** Đòn `base` sau độ khó và hệ số `mul`, đúng cách làm tròn của game. */
const blow = (base: number, mul = 1) => half(base * TIERS.thuong.dmg * mul);
/** Quái con cắn lúc đang có boss: từng con yếu hơn (`RULES.spawn.weak`). */ const nip = (base: number, mul = 1) => half(base * RULES.spawn.weak.dmg * TIERS.thuong.dmg * mul);
/** Gục rồi được `by` cứu; trả về số giây phải giữ F. */
function rescue(a: Arena, v: Arena['me'], by: Arena['me']) {
  a.open(v); a.m.hurt(v, 999, 'fall', v.pos); expect(a.m.slot(v).state).toBe('down');
  v.pos.set(by.pos.x + 0.8, 0, by.pos.z); const t0 = a.b.time;
  a.play(6, () => { if (a.m.slot(v).state === 'down') a.m.use(by, true, a.b.dt, { kind: 'revive', id: v.id }); else if (!t1) t1 = a.b.time; });
  return t1 - t0;
}
let t1 = 0;
/** Bắn liên tục trong `secs` giây (mỗi `every` giây một viên) vào `q`. */
const spray = (a: Arena, q: Parameters<Arena['hit']>[0], secs: number, every = 0.25) => { let next = a.b.time; a.play(secs, () => { if (a.b.time >= next) { next = a.b.time + every; a.hit(q); } }); };
/** Kỹ năng vừa bấm: chưa hết hồi thì bấm không ăn, hết hồi là bấm được. `again`: xếp lại điều kiện dùng. */
function recharge(a: Arena, id: string, again: () => void = () => {}) {
  expect(a.press(), 'đang hồi').toBe(false);
  a.b.time += P(id).cd - 0.05; again(); expect(a.press(), 'sắp hết hồi').toBe(false);
  a.b.time += 0.1; again(); expect(a.press(), 'hết hồi').toBe(true);
}
/** Ấn tự ném lựu: đúng chỗ, đúng sát thương, đúng nhịp, không hại đồng đội, không tốn lựu mang theo. */
function lobber(id: string) {
  const a = arena([id]), p = P(id), [mate] = a.mates, q = a.mob('V1', 0, -9), r = p.radius - 0.2, beside = a.mob('N1', Math.sin(1.385) * r, -9 + Math.cos(1.385) * r), out = a.mob('N1', p.radius + 2.2, -9), nades = a.me.grenades.slice();
  a.put(mate, 0.6, -8.2); a.open(mate, a.me);
  const hp = mate.health, shot = a.hit(q); expect(a.m.fields.map((f) => f.k)).toEqual(['lob']); a.hit(q);
  expect(a.m.fields, 'đang hồi thì không ném nữa').toHaveLength(1);
  expect(a.lost(beside), 'chưa rơi thì chưa nổ').toBe(0);
  a.play(LOB.flight + TICK);
  expect(a.lost(beside)).toBeCloseTo(p.damage); expect(a.lost(q)).toBeCloseTo(shot * 2 + p.damage); expect(a.lost(out)).toBe(0);
  expect(mate.health, 'không hại đồng đội').toBe(hp); expect(a.me.grenades, 'không tốn lựu').toEqual(nades);
  a.b.time += p.cd - LOB.flight - 0.2; a.hit(q); expect(a.m.fields).toHaveLength(0);
  a.b.time += 0.2; a.hit(q); expect(a.m.fields).toHaveLength(1);
  // Boss: ăn đúng số sát thương nhưng không chạm tới giáp
  const z = arena([id], { boss: true }), b = z.m.boss!, lock = vi.spyOn(b.puzzle, 'shot'); z.hit('boss'); const left = b.hp;
  z.play(LOB.flight + TICK); expect(left - b.hp).toBeCloseTo(p.damage); expect(lock).not.toHaveBeenCalled();
}
/** Chọn ấn bằng đúng luồng của trận (màn chọn sau ải `floor`), rồi sang ải kế. */
function pickIn(id: string, floor: number) {
  const b = bench('thuong', 7, 1), m = b.mode, me = b.chars[0], s = m.slot(me);
  m.jump(floor); m['reward'](); m['setPhase']('gift', 25); s.offer = [id, ...s.offer.filter((x) => x !== id).slice(0, 3)];
  expect(m.request(me, 'gift', 0)).toBe(true); m['takeGifts'](); expect(s.took).toEqual([id]);
  return { b, m, me, s, next: (f: number) => m.jump(f) };
}
/** Súng lò rèn: khẩu cộng thêm, nhận là cầm ngay, giữ tới hết lượt; kho vẫn đổi được súng chính thường. */
function forge(id: string) {
  const { b, m, me, s, next } = pickIn(id, 5), mate = b.chars[1]; next(6);
  const own = s.gun.primary; expect(s.gun.relic).toBe(true); expect(me.slots.primary!.def.id).toBe(id); expect(me.stowed!.def.id).toBe(own); expect(m.shopping).toBe(true);
  expect(m.request(me, 'gun', 'ak47'), 'vẫn đổi được súng chính thường').toBe(true); expect(me.slots.primary!.def.id).toBe('ak47'); expect(me.stowed!.def.id).toBe(id);
  expect(m.request(me, 'gun', 'deagle'), 'súng phụ vẫn đổi được').toBe(true); expect(me.slots.primary!.def.id).toBe('ak47'); expect(me.stowed!.def.id).toBe(id);
  for (const other of ['forge_crossbow', 'forge_cannon', 'forge_flame', 'forge_drum', 'forge_ray'] as WeaponId[]) { if (other !== id) expect(m.request(me, 'gun', other)).toBe(false); expect(m.request(mate, 'gun', other), 'kho không phát súng lò rèn').toBe(false); }
  expect(WEAPONS[id as WeaponId].name).toBe(GIFTS[id].name);
}
/** Vũ khí ánh sáng: chỉ súng chính mạnh lên. */
const light = (id: string) => { const a = arena([id]), q = a.mob('V1', 0, -6); expect(a.ratio(q)).toBeCloseTo(P(id).dmg); expect(a.ratio(q, 'body', 5, a.pistol())).toBeCloseTo(1); return a; };

const PROOF: Record<string, () => void> = {
  // ───────── Ấn Bạc ─────────
  quake_lens() {
    const a = arena(['quake_lens'], { boss: true }); expect(a.ratio('boss')).toBeCloseTo(1 + P('quake_lens').dmg); expect(a.ratio(a.mob('N1', 0, -5))).toBeCloseTo(1);
  },
  guard_round() {
    const a = arena(['guard_round']), q = a.mob('V1', 0, -5); q.state = 'wind';
    expect(a.ratio(q, 'cut')).toBeCloseTo(P('guard_round').mult); expect(a.ratio(q)).toBeCloseTo(1);
    // Ngắt chiêu tốn ít viên hơn
    const need = (took: string[]) => { const z = arena(took), v = z.mob('V1', 0, -5); v.state = 'wind'; let n = 0; while (v.state === 'wind') { z.hit(v, 'cut'); n++; } return n; };
    expect(need(['guard_round'])).toBeLessThan(need([]));
  },
  iron_fan() {
    const p = P('iron_fan'), a = arena(['iron_fan']), w = a.me.slots.primary!, reload = () => { w.mag = 0; a.me.startReload(a.b.time); a.play(w.def.reloadTime + TICK); };
    const q = a.mob('V1', 0, -4), back = [-0.9, 0, 0.9, 0.4].map((x, i) => a.mob('N1', x, -5.6 - i * 0.6)), front = a.mob('N1', 0, -2);
    a.hit(q, 'body', p.range - 1); expect(back.map(a.lost), 'chưa nạp đầy thì không văng').toEqual([0, 0, 0, 0]);
    reload(); a.hit(q, 'body', p.range - 1); expect(back.map(a.lost).filter((v) => v > 0).map(Math.round)).toEqual(Array(p.maxTargets).fill(p.damage)); expect(a.lost(front)).toBe(0);
    const n = back.map(a.lost); a.hit(q, 'body', p.range - 1); expect(back.map(a.lost), 'chỉ viên đầu').toEqual(n);
    a.b.time += p.cd; reload(); a.hit(q, 'body', p.range + 1); expect(back.map(a.lost), 'xa quá thì không').toEqual(n);
  },
  fog_scope() {
    const p = P('fog_scope'), a = arena(['fog_scope'], { boss: true }), q = a.mob('V1', 0, -5);
    expect(a.ratio(q, 'body', p.rangeMin)).toBeCloseTo(p.mult); expect(a.ratio(q, 'body', p.rangeMin - 0.1)).toBeCloseTo(1); expect(a.ratio('boss', 'weak', 20)).toBeCloseTo(1);
  },
  hound_coil() {
    const p = P('hound_coil'), a = arena(['hound_coil']), q = a.mob('V1', 0, -5), near = [2, 3, 4].map((x) => a.mob('N1', x, -5)), far = a.mob('N1', -p.radius - 0.5, -5), cut = () => { q.state = 'wind'; q.broken = 1e5; a.hit(q, 'cut'); expect(q.state).toBe('stun'); };
    a.hit(q); expect(near.map(a.lost)).toEqual([0, 0, 0]);
    cut(); expect(near.map((o) => Math.round(a.lost(o)))).toEqual([p.damage, p.damage, p.damage]); expect(a.lost(far)).toBe(0);
    cut(); expect(Math.round(a.lost(near[0])), 'đang hồi').toBe(p.damage); a.b.time += p.cd; cut(); expect(Math.round(a.lost(near[0]))).toBe(p.damage * 2);
    const z = arena(['hound_coil']), w = z.mob('N1', 0, -5), by = z.mob('V1', 3, -5); w.state = 'wind'; w.hp = 1; z.hit(w); expect(Math.round(z.lost(by)), 'hạ con đang ra chiêu').toBe(p.damage); const y = arena(['hound_coil']), calm = y.mob('N1', 0, -5), side = y.mob('V1', 3, -5); calm.hp = 1; y.hit(calm); expect(y.lost(side), 'con không ra chiêu thì không').toBe(0);
  },
  horse_hoof() {
    const p = P('horse_hoof'), a = arena(['horse_hoof']), run = (m: number, v = 5) => a.play(m / v, () => { a.me.vel.set(0, 0, -v); a.me.pos.z -= v * a.b.dt; });
    a.put(a.me, 0, 9); const on = a.mob('N1', 0, -p.distance + 2), old = a.mob('N1', 0, -p.distance + p.length + 2), big = a.mob('E', 0.3, -p.distance + 3);
    run(p.distance - 0.6); expect(a.m.fields).toHaveLength(0);
    run(1.2); const [f] = a.m.fields; expect([f?.k, f?.len]).toEqual(['trail', p.length]);
    a.play(1, () => a.me.vel.set(0, 0, 0)); expect(a.lost(on)).toBeCloseTo(p.damage); expect([a.lost(old), a.lost(big)]).toEqual([0, 0]);
    a.play(p.duration); expect(a.m.fields).toHaveLength(0);
    a.put(a.me, 0, 9); run(p.distance + 1); expect(a.m.fields, 'đang hồi').toHaveLength(0);
    a.b.time += p.cd; a.put(a.me, 0, 9); run(p.distance + 1); expect(a.m.fields).toHaveLength(1);
  },
  hunt_mark() {
    const a = arena(['hunt_mark']), k = 1 + P('hunt_mark').dmg; expect(a.ratio(a.mob('V1', 0, -5))).toBeCloseTo(k); expect(a.ratio(a.mob('E', 3, -5))).toBeCloseTo(k); expect(a.ratio(a.mob('N1', -3, -5))).toBeCloseTo(1);
  },
  anchor() {
    const p = P('anchor'), a = arena(['anchor'], { boss: true }); expect(a.bite(a.me, 25, true)).toBe(blow(25, p.damageMul)); expect(a.bite(a.me, 10)).toBe(nip(10));
    const push = (took: string[]) => { const z = arena(took, { boss: true }), b = z.m.boss!; b.state = 'recover'; b['until'] = 1e9; z.me.pos.set(b.x + 5, 0, b.z); z.open(z.me); z.m.strike('suu:A', { k: 'circle', x: z.me.pos.x, z: z.me.pos.z, r: 1 }, { fire: z.b.time, active: 0.1, dmg: 5, owner: -1 }); const from = z.me.pos.clone(); z.m['tickStrikes'](); return z.me.pos.distanceTo(from); };
    const bare = push([]); expect(bare).toBeCloseTo(2); expect(Math.abs(push(['anchor']) - bare * p.shove)).toBeLessThan(STEP); expect(p.shove).toBeLessThan(0.75);
  },
  padding() { const a = arena(['padding'], { boss: true }), k = P('padding').damageMul; expect(a.bite(a.me, 13)).toBe(nip(13, k)); expect(a.bite(a.me, 25, true)).toBe(blow(25)); },
  pearl_shield() {
    const p = P('pearl_shield'), a = arena(['pearl_shield']); expect(a.s.shield.hp).toBe(p.shield);
    expect(a.bite(a.me, 13)).toBe(blow(13) - p.shield); expect(a.bite(a.me, 13)).toBe(blow(13));
    a.m['startWave'](1); expect(a.s.shield.hp).toBe(p.shield); const z = arena(['pearl_shield'], { boss: true }); z.s.shield.hp = 0; z.m.onBossPhase(); expect(z.s.shield.hp, 'pha boss mới').toBe(p.shield);
  },
  ward() {
    const p = P('ward'), a = arena(['ward']), low = Math.ceil(a.m.hpMax(a.me) * p.threshold) + 3, hit = blow(13);
    expect(a.bite(a.me, 13), 'còn nhiều máu thì chưa dùng').toBe(hit);
    a.me.health = low; expect(a.bite(a.me, 13)).toBe(Math.max(0, hit - p.absorb)); a.me.health = low; expect(a.bite(a.me, 13), 'mỗi hiệp một lần').toBe(hit);
    a.m['startWave'](1); a.me.health = low; expect(a.bite(a.me, 13)).toBe(Math.max(0, hit - p.absorb));
  },
  drum() { const a = arena(['drum']); a.play(0.1); expect(a.me.speedMul).toBeCloseTo(1 + P('drum').speed); },
  spring_boots() {
    const p = P('spring_boots'), a = arena(['spring_boots']); expect(a.press()).toBe(true); expect(Math.abs(a.at.z - a.me.pos.z - p.distance)).toBeLessThan(STEP); expect(a.me.pos.x).toBeCloseTo(a.at.x);
    recharge(a, 'spring_boots', () => { a.put(a.me, 0, 0); a.me.vel.set(4, 0, 0); }); expect(Math.abs(a.me.pos.x - a.at.x - p.distance), 'theo hướng đang chạy').toBeLessThan(STEP);
    // Sát tường: lướt được bao nhiêu thì tới đó, không chui qua
    const z = arena(['spring_boots']); let x = 0; while (z.m.fits(z.at.x + x + 0.2, 0, z.at.z)) x += 0.2; z.put(z.me, x - 1, 0); z.me.vel.set(4, 0, 0); z.press();
    expect(z.me.pos.x - z.at.x).toBeLessThan(x + 0.3); expect(z.m.fits(z.me.pos.x, 0, z.me.pos.z)).toBe(true);
  },
  med_beacon() {
    const p = P('med_beacon'), a = arena(['med_beacon']), [inn, out] = a.mates; a.put(inn, p.radius - 0.3, 0); a.put(out, p.radius + 0.5, 0); for (const c of [a.me, inn, out]) c.health = 40;
    expect(a.press()).toBe(true); a.play(p.duration + 1);
    for (const c of [a.me, inn]) expect(Math.abs(c.health - 40 - p.rate * p.duration)).toBeLessThan(p.rate * TICK + 1e-6); expect(out.health).toBe(40);
    const z = arena(['med_beacon']); z.press(); recharge(z, 'med_beacon');
  },
  sun_crest() {
    const p = P('sun_crest'), a = arena(['sun_crest']), [v] = a.mates; t1 = 0; rescue(a, v, a.me); const b2 = arena([]); t1 = 0; rescue(b2, b2.mates[0], b2.me); expect(b2.s.shield.hp).toBe(0);
    expect([a.s.shield.hp, a.m.slot(v).shield.hp]).toEqual([p.shield, p.shield]); expect(a.bite(v, 13)).toBe(Math.max(0, blow(13) - p.shield));
    a.b.time += p.duration; expect(a.bite(a.me, 13), 'hết hạn').toBe(blow(13));
    const kit = (took: string[]) => { const z = arena(took); z.me.health = 40; expect(z.m['startHeal'](z.me)).toBe(true); z.play(RULES.medkit.time + TICK * 2); expect(z.me.health).toBeGreaterThan(40); return z.s.shield.hp; }; expect(kit(['sun_crest']), 'tự băng bó xong').toBe(p.shield); expect(kit([])).toBe(0);
  },
  herb() {
    const p = P('herb'), a = arena(['herb']), low = Math.floor(a.m.hpMax(a.me) * p.threshold) - 1; a.me.health = low + 5; a.play(0.2); expect(a.s.kits).toBe(1);
    a.me.health = low; a.play(0.1); expect([a.me.health, a.s.kits]).toEqual([Math.min(a.m.hpMax(a.me), low + p.heal), 0]); expect(a.m.canShoot(a.me)).toBe(true);
    a.me.health = low; a.play(0.2); expect(a.me.health, 'hết túi').toBe(low);
    const z = arena(['herb']); z.me.health = 45; z.m.startHeal(z.me); z.play(RULES.medkit.time + TICK); expect(z.me.health, 'tự bấm G').toBe(Math.min(z.m.hpMax(z.me), 45 + p.heal)); expect(p.heal).toBeGreaterThan(RULES.medkit.heal);
  },
  ginger_tea() { const p = P('ginger_tea'), a = arena(['ginger_tea']); expect(a.press(), 'đầy máu').toBe(false); a.me.health = 50; expect(a.press()).toBe(true); expect(a.me.health).toBe(50 + p.heal); recharge(a, 'ginger_tea'); },
  loader() { const a = arena(['loader']), w = a.me.slots.primary!; a.play(0.1); w.mag = 1; a.me.startReload(a.b.time); expect(a.me.reloadEnd - a.b.time).toBeCloseTo(w.def.reloadTime * P('loader').reload); a.play(w.def.reloadTime * P('loader').reload + TICK); expect(w.mag).toBe(magOf(w)); },
  belt() {
    const p = P('belt'), a = arena(['belt']), z = arena([]), [near, far] = a.mates, base = z.me.slots.primary!.reserve; expect(base).toBe(z.gun().mag * RULES.ammo.primary); expect(a.m.gifts.mag(a.s), 'băng súng').toBeCloseTo(1 + p.fraction); expect(z.m.gifts.mag(z.s)).toBe(1);
    a.m['fillAmmo'](a.me); expect(a.me.slots.primary!.reserve).toBe(half(base * (1 + p.fraction)));
    const box = a.m.ammoSpots()[0], at = sidesOf(a.m, box)[0]; a.me.pos.set(at.x, at.y, at.z); near.pos.set(at.x, at.y, at.z + p.radius - 1); far.pos.set(at.x, at.y, at.z + p.radius + 1);
    for (const c of [a.me, near, far]) c.slots.primary!.reserve = 5; a.play(RULES.ammo.hold + TICK, () => { if (a.me.slots.primary!.reserve === 5) a.m.use(a.me, true, a.b.dt, { kind: 'ammo', id: 0 }); });
    const own = (c: typeof near) => 5 + half(c.slots.primary!.def.mag * RULES.ammo.primary * p.fraction);
    expect(a.me.slots.primary!.reserve).toBe(half(base * (1 + p.fraction))); expect(near.slots.primary!.reserve).toBe(own(near)); expect(far.slots.primary!.reserve).toBe(5);
  },
  rat_coin() {
    const p = P('rat_coin'), a = arena(['rat_coin']), w = a.me.slots.primary!, base = w.def.mag * RULES.ammo.primary; w.reserve = 0;
    const kill = () => { const q = a.mob('N1', 0, -5); q.hp = 1; a.hit(q); expect(q.hp).toBe(0); };
    for (let i = 1; i < p.kills; i++) kill(); expect(w.reserve).toBe(0); kill(); expect(w.reserve).toBe(half(base * p.reserve));
    const warn = (z: Arena) => { z.m['groups'] = [['suu_n1']]; z.m['nextGroup'] = z.b.time; z.play(0.05); const [door] = z.fx('door').slice(-1); return door.until - door.at; };
    const bare = arena([]); expect(warn(a) - warn(bare)).toBeCloseTo(p.preview); a.b.time += 20; bare.b.time += 20; expect(warn(a), 'chỉ một lần').toBeCloseTo(warn(bare));
  },
  monkey_hook() {
    const p = P('monkey_hook'), a = arena(['monkey_hook']), box = a.m.ammoSpots()[0]; a.me.slots.primary!.reserve = 1;
    const stand = (r: number) => { for (let k = 0; k < 24; k++) { a.me.pos.set(box.x + Math.sin(k * 0.262) * r, 0, box.z + Math.cos(k * 0.262) * r); if (a.m.usable(a.me)?.kind === 'ammo') return true; } return false; };
    expect(stand(p.range + 0.2)).toBe(false); expect(stand(p.range - 0.5)).toBe(true); expect(p.range).toBeGreaterThan(RULES.useRange);
    a.s.took = []; expect(a.m.usable(a.me)).toBeNull(); a.s.took = ['monkey_hook'];
    a.play(RULES.ammo.hold + TICK, () => a.m.use(a.me, true, a.b.dt)); expect(a.me.slots.primary!.reserve).toBeGreaterThan(1); expect(a.m.ammoLeft(a.me, 0)).toBeGreaterThan(p.crateCD - 1); expect(a.m.ammoLeft(a.me, 0)).toBeLessThanOrEqual(p.crateCD);
    const z = arena(['monkey_hook']), q = z.mob('V1', 0, -5); expect(z.ratio(q)).toBeCloseTo(1); z.m.gifts.event('pickup', z.me); expect(z.ratio(q), 'vừa lấy đạn').toBeCloseTo(1 + p.dmg); z.b.time += p.duration; expect(z.ratio(q)).toBeCloseTo(1);
  },
  nade_pouch: () => lobber('nade_pouch'),
  spare_mag() {
    const a = arena(['spare_mag']), w = a.me.slots.primary!, full = magOf(w), spare = w.reserve; expect(a.press(), 'băng đầy').toBe(false);
    w.mag = 0; a.me.startReload(a.b.time); expect(a.press()).toBe(true); expect([w.mag, w.reserve]).toEqual([full, spare - full]); a.me.drawEnd = 0; expect(a.me.canFire(a.b.time + 0.5)).toBe(true);
    recharge(a, 'spare_mag', () => { w.mag = 3; });
  },
  fog_bomb() {
    const p = P('fog_bomb'), a = arena(['fog_bomb']), out = a.mob('N1', 0, -p.radius - 5), inn = a.mob('N1', 1.5, -1.5), big = a.mob('E', -6, -6), wake = () => { for (const q of [out, inn, big]) { q.state = 'walk'; q.next = q.hitAt = 1e9; q.target = a.me.id; q.retarget = 0; } };
    wake(); a.play(0.1); expect(out.target).toBe(a.me.id);
    expect(a.press()).toBe(true); wake(); a.play(0.1); expect(out.target).not.toBe(a.me.id); expect([inn.target, big.target]).toEqual([a.me.id, a.me.id]);
    const f = a.m.fields[0]; expect([f.k, f.r]).toEqual(['smoke', p.radius]); a.play(p.duration); expect(a.m.fields).toHaveLength(0); out.x = a.at.x; out.z = a.at.z - p.radius - 5; wake(); a.play(0.1); expect(out.target, 'khói tan thì thấy lại').toBe(a.me.id);
    const z = arena(['fog_bomb']); z.press(); recharge(z, 'fog_bomb');
  },
  firecracker() {
    const p = P('firecracker'), a = arena(['firecracker']), small = a.mob('N1', 0, -p.radius + 0.5), mid = a.mob('V1', 2, 1), out = a.mob('N1', 0, -p.radius - 2); for (const q of [small, mid]) q.state = 'walk';
    a.open(a.me); expect(a.press()).toBe(true); expect([a.lost(small), a.lost(mid), a.lost(out)].map(Math.round)).toEqual([p.damage, p.damage, 0]);
    expect(small.state).toBe('stun'); expect(small.until - a.b.time).toBeCloseTo(p.stun); expect(mid.state).toBe('walk'); expect(a.me.health).toBe(a.m.hpMax(a.me)); recharge(a, 'firecracker');
  },
  tether() {
    const p = P('tether'), a = arena(['tether']), [mate] = a.mates; expect(a.bite(a.me, 13)).toBe(blow(13)); a.put(mate, p.far - 0.2, 0); expect(a.bite(a.me, 13)).toBe(blow(13, p.damageMul)); a.put(mate, p.far + 0.3, 0); expect(a.bite(a.me, 13)).toBe(blow(13));
  },
  incense: () => faster('incense'),
  winch_glove() {
    const p = P('winch_glove'), a = arena(['winch_glove']), z = arena([]), box = a.m.ammoSpots()[0], at = sidesOf(a.m, box)[0], needOf = (q: Arena) => { q.me.pos.set(at.x, at.y, at.z); q.me.slots.primary!.reserve = 1; const ammo = q.m.usable(q.me, { kind: 'ammo', id: 0 })!; const d = q.m.devices.find((v) => q.m.openDevice(v))!; q.me.pos.set(d.x + 1, d.y, d.z); const dev = q.m.usable(q.me, { kind: 'machine', id: d.id })!; q.open(q.mates[0]); q.m.hurt(q.mates[0], 999, 'fall', q.me.pos); q.put(q.me, 0, 0); q.put(q.mates[0], 0.8, 0); const aid = q.m.usable(q.me, { kind: 'revive', id: q.mates[0].id })!; expect([ammo.kind, dev.kind, aid.kind]).toEqual(['ammo', 'machine', 'revive']); return [ammo.need, dev.need, aid.need]; };
    const bare = needOf(z); expect(bare).toEqual([RULES.ammo.hold, expect.any(Number), RULES.revive]); needOf(a).forEach((v, i) => expect(v).toBeCloseTo(bare[i] * p.hold));
    const ice = (took: string[]) => { const q = bench('thuong', 7, 1), m = q.mode; m.jump(1, 'mui', 'boss'); m.boss!.skipIntro(); m.slot(q.chars[0]).took = took; m.tick(q.dt); return q.chars[0].slip; }; expect([ice([]), ice(['winch_glove'])]).toEqual([RULES.ice, 1]);
  },
  piggy() {
    const p = P('piggy'), { b, m, me, s, next } = pickIn('piggy', 1); void b;
    for (const [i, f] of [2, 3, 4].entries()) { next(f); expect(m.hpMax(me) - m.maxHp).toBe(p.hp * (i + 1)); expect(me.health).toBe(m.hpMax(me)); expect(m.gifts.power(me, s, { kind: 'mob', id: 0 })).toBeCloseTo(1 + p.dmg * (i + 1)); }
  },
  // ───────── Ấn Vàng ─────────
  sealbreaker() {
    const p = P('sealbreaker'), a = arena(['sealbreaker'], { boss: true }); a.m.boss!['expose'](); expect(a.ratio('boss', 'weak')).toBeCloseTo(p.mult); expect(a.ratio('boss')).toBeCloseTo(1); expect(a.ratio('boss', 'weak', 5, a.pistol())).toBeCloseTo(1); expect(a.ratio(a.mob('N1', 0, -4), 'head')).toBeCloseTo(1);
  },
  line_bore() {
    const p = P('line_bore'), a = arena(['line_bore']), q = a.mob('N1', 0, -4), back = a.mob('N1', 0, -4 - p.distance + 1), aside = a.mob('N1', 3, -7), far = a.mob('N1', 0, -4 - p.distance - 1);
    const shot = a.hit(q); expect(a.lost(back)).toBeCloseTo(shot * p.mult); expect([a.lost(aside), a.lost(far)]).toEqual([0, 0]);
  },
  burst_coil() {
    const p = P('burst_coil'), a = arena(['burst_coil']), kill = (def = a.gun()) => { const q = a.mob('N1', 0, -5); q.hp = 1; a.hit(q, 'body', 5, def); }; kill(a.pistol()); expect(a.m.fireRate(a.me), 'súng phụ hạ thì không').toBe(1);
    kill(); expect(a.m.fireRate(a.me)).toBe(p.rateMul); a.b.time += p.duration + 0.01; expect(a.m.fireRate(a.me)).toBe(1); kill(); expect(a.m.fireRate(a.me), 'đang hồi').toBe(1); a.b.time += p.cd - p.duration; kill(); expect(a.m.fireRate(a.me)).toBe(p.rateMul);
  },
  hot_swap() {
    const p = P('hot_swap'), a = arena(['hot_swap']), w = a.me.slots.primary!, q = a.mob('V1', 0, -5), reload = (left: number) => { w.mag = left; w.reserve = 99; a.me.startReload(a.b.time); a.play(w.def.reloadTime + TICK); };
    const full = w.def.mag; reload(Math.floor(full / 2) + 1); expect(a.ratio(q), 'còn quá nửa băng thì không').toBeCloseTo(1); reload(Math.floor(full / 2)); expect(a.ratio(q), 'còn nửa băng').toBeCloseTo(p.mult); a.b.time += p.duration; expect(a.ratio(q)).toBeCloseTo(1); reload(0); expect(a.ratio(q), 'đang hồi').toBeCloseTo(1); a.b.time += p.cd; reload(0); expect(a.ratio(q)).toBeCloseTo(p.mult);
  },
  echo_shot() {
    const p = P('echo_shot'), a = arena(['echo_shot']), q = a.mob('N1', 0, -5), near = a.mob('N1', p.radius - 0.5, -5), far = a.mob('N1', -p.radius - 0.5, -5), body = a.hit(q); expect(a.lost(near)).toBe(0);
    a.hit(q, 'head'); expect(a.lost(near)).toBeCloseTo(body * p.mult); expect(a.lost(far)).toBe(0); a.hit(q, 'head'); expect(a.lost(near), 'đang hồi').toBeCloseTo(body * p.mult); a.b.time += p.cd; a.hit(q, 'head'); expect(a.lost(near)).toBeCloseTo(body * p.mult * 2);
  },
  hunter() {
    const p = P('hunter'), a = arena(['hunter']), q = a.mob('V1', 0, -7); q.yaw = Math.PI; aim(a, q.x, MOBS[q.kind].height * 0.5, q.z); expect(a.press()).toBe(true); expect(a.lost(q)).toBeCloseTo(p.mob); expect(a.fx('tagged').at(-1)).toMatchObject({ id: q.id, secs: p.markS }); recharge(a, 'hunter');
    const z = arena(['hunter'], { boss: true }), b = z.m.boss!; z.me.pos.set(b.x, 0, b.z + 9); aim(z, b.x, 2, b.z); const hp = b.hp; expect(z.press()).toBe(true); expect(hp - b.hp).toBeCloseTo(p.boss);
  },
  boar_arm() {
    const p = P('boar_arm'), a = arena(['boar_arm']), q = a.mob('N1', 0, -2), far = a.mob('N1', 0, -p.radius - 2), bites = Math.ceil(p.damageTaken / blow(5)); for (let i = 1; i < bites; i++) expect(a.bite(a.me, 5)).toBe(blow(5)); expect(a.s.shield.hp, 'chưa đủ máu mất').toBe(0); expect(q.z - a.me.pos.z).toBeCloseTo(-2);
    a.bite(a.me, 5); expect(a.s.shield.hp).toBe(p.shield); expect(Math.abs(dist(q, a.me.pos) - 2 - p.push)).toBeLessThan(STEP); expect(dist(far, a.me.pos)).toBeCloseTo(p.radius + 2);
    expect(a.bite(a.me, 13), 'lá chắn đỡ').toBe(Math.max(0, blow(13) - p.shield)); a.b.time += p.duration; expect(a.bite(a.me, 13)).toBe(blow(13));
  },
  bull_horn() {
    const p = P('bull_horn'), a = arena(['bull_horn'], { boss: true }); a.m.slowDown(a.me); expect(a.s.slow).toBeGreaterThan(a.b.time); expect(a.press()).toBe(true); expect(a.s.slow).toBe(0); a.m.slowDown(a.me); expect(a.s.slow).toBe(0);
    expect(a.bite(a.me, 13)).toBe(nip(13, p.damageMul)); expect(a.bite(a.me, 20, true)).toBe(blow(20, p.damageMul)); a.b.time += p.duration + 0.01; a.me.health = 100; expect(a.bite(a.me, 13)).toBe(nip(13));
    const z = arena(['bull_horn']); z.press(); recharge(z, 'bull_horn');
  },
  thousand_mile() { const a = arena(['thousand_mile']); a.play(0.1); expect(a.me.speedMul).toBeCloseTo(1 + P('thousand_mile').speed); a.m.slowDown(a.me); a.play(0.05); expect(a.me.speedMul).toBeCloseTo(1 + P('thousand_mile').speed); const z = arena([]); z.m.slowDown(z.me); z.play(0.05); expect(z.me.speedMul).toBeCloseTo(RULES.slow.mul); },
  whirlwind() { const p = P('whirlwind'), a = arena(['whirlwind']); expect(a.press()).toBe(true); a.play(p.duration - 0.2); expect(a.me.speedMul).toBeCloseTo(Math.min(p.speedMul, 1 + CAPS.speed)); a.play(0.4); expect(a.me.speedMul).toBeCloseTo(1); const z = arena(['whirlwind']); z.press(); recharge(z, 'whirlwind'); },
  rapid_aid() {
    const p = P('rapid_aid'), a = arena(['rapid_aid']), z = arena([]); t1 = 0; const quick = rescue(a, a.mates[0], a.me); t1 = 0; const slow = rescue(z, z.mates[0], z.me);
    expect(Math.abs(quick - p.seconds)).toBeLessThan(TICK * 2); expect(Math.abs(slow - RULES.revive)).toBeLessThan(TICK * 2); expect([a.mates[0].health, z.mates[0].health]).toEqual([p.hp, RULES.reviveHp]);
    a.m['startWave'](0); expect(a.m.gifts.kits(a.s), 'số túi mỗi ải').toBe(p.kits); expect(z.m.gifts.kits(z.s)).toBe(1);
  },
  field_kit() {
    const p = P('field_kit'), a = arena(['field_kit']), [worst, mild, far] = a.mates; a.put(worst, 3, 0); a.put(mild, -3, 0); a.put(far, 0, -p.range - 1); worst.health = 30; mild.health = 60; far.health = 5; a.me.health = 50;
    expect(a.press()).toBe(true); expect([worst.health, mild.health, far.health, a.me.health]).toEqual([30 + p.heal, 60, 5, 50]); a.b.time += p.cd; expect(a.press()).toBe(true); expect(a.me.health, 'kể cả mình').toBe(50 + p.heal);
    const z = arena(['field_kit']); expect(z.press(), 'không ai mất máu').toBe(false); z.me.health = 20; expect(z.press()).toBe(true); recharge(z, 'field_kit', () => { z.me.health = 20; });
  },
  snake_shed() {
    const p = P('snake_shed'), a = arena(['snake_shed']); a.me.health = 60; a.bite(a.me, 13); const hp = a.me.health; a.play(p.noHit - 0.2); expect(a.me.health).toBe(hp); a.play(p.duration + 0.5); expect(Math.abs(a.me.health - hp - p.rate * p.duration)).toBeLessThan(p.rate * TICK * 2);
    const now = a.me.health; a.play(p.cd - p.duration - 1); expect(a.me.health, 'đang hồi').toBeCloseTo(now); a.play(2); expect(a.me.health).toBeGreaterThan(now); const mid = a.me.health; a.bite(a.me, 5); const cut = a.me.health; a.play(2); expect(cut).toBeLessThan(mid); expect(a.me.health, 'trúng đòn thì ngừng hồi').toBe(cut);
  },
  tiger_fang() {
    const p = P('tiger_fang'), a = arena(['tiger_fang']), kill = (d: number) => { const q = a.mob('N1', 0, -d); q.hp = 1; a.hit(q); }; a.me.health = 50; kill(p.distance + 0.5); expect(a.me.health).toBe(50); kill(p.distance - 0.5); expect(a.me.health).toBe(50 + p.heal);
    a.play(0.05); expect(a.me.speedMul).toBeCloseTo(p.speedMul); kill(3); expect(a.me.health, 'đang hồi').toBe(50 + p.heal); a.play(p.duration); expect(a.me.speedMul).toBeCloseTo(1); a.b.time += p.cd; kill(3); expect(a.me.health).toBe(50 + p.heal * 2);
  },
  return_mag() {
    const p = P('return_mag'), a = arena(['return_mag']), w = a.me.slots.primary!, q = a.mob('V1', 0, -5), spare = w.reserve; w.mag = 10; for (let i = 1; i < p.hits; i++) { a.b.time += 0.1; a.hit(q); } expect(w.mag).toBe(10); a.b.time += 0.1; a.hit(q); expect([w.mag, w.reserve]).toEqual([10 + p.transfer, spare - p.transfer]);
    a.b.time += 0.1; for (let i = 0; i < p.hits * 2; i++) a.hit(q); expect(w.mag, 'nhiều viên một lần bóp cò tính một phát').toBe(10 + p.transfer);
  },
  bloom() {
    lobber('bloom'); const p = P('bloom');
    const petals = (a: Arena) => a.fx('petal'), near = (q: { x: number; z: number }, e: Record<string, any>[]) => e.some((v) => dist(v as any, q) <= p.petalRadius);
    const a = arena(['bloom']), q = a.mob('V1', 0, -8), ring = Array.from({ length: 12 }, (_, i) => a.mob('N1', Math.sin(i * 0.5236) * p.offset, -8 + Math.cos(i * 0.5236) * p.offset)), shot = a.hit(q); a.play(LOB.flight + TICK);
    expect(petals(a)).toHaveLength(p.petals); expect(a.lost(q), 'giữa bông không dính cánh').toBeCloseTo(shot + p.damage); const mid = { x: q.x, z: q.z }; for (const o of ring) expect(Math.round(a.lost(o))).toBe((dist(o, mid) - MOBS[o.kind].radius <= p.radius ? p.damage : 0) + (near(o, petals(a)) ? p.petal : 0)); expect(ring.some((o) => near(o, petals(a)))).toBe(true);
    // Lựu ném tay cũng nở
    const z = arena(['bloom']), v = Array.from({ length: 12 }, (_, i) => z.mob('N1', Math.sin(i * 0.5236) * 4.4, -8 + Math.cos(i * 0.5236) * 4.4)); z.m.blast(z.me, { x: z.at.x, y: 0, z: z.at.z - 8 }); expect(petals(z)).toHaveLength(p.petals); for (const o of v) if (dist(o, { x: z.at.x, z: z.at.z - 8 }) > RULES.nade.radius + MOBS[o.kind].radius) expect(Math.round(z.lost(o))).toBe(near(o, petals(z)) ? p.petal : 0); expect(v.some((o) => z.lost(o) > 0)).toBe(true);
  },
  thunder_pin() {
    const p = P('thunder_pin'), a = arena(['thunder_pin']), q = a.mob('V1', 0, -5), small = a.mob('N1', 3, -5), shoot = (o = q, gap = 0.2) => { a.b.time += gap; return a.hit(o); }; const one = shoot(small); for (let i = 0; i < 5; i++) expect(shoot(small)).toBeCloseTo(one);
    q.state = 'wind'; for (let i = 1; i < p.hits; i++) expect(shoot()).toBeCloseTo(one); expect(q.state).toBe('wind'); expect(shoot()).toBeCloseTo(one + p.damage); expect(q.state, 'ngắt chiêu').toBe('stun');
    for (let i = 0; i < p.hits; i++) expect(shoot(), 'đang hồi').toBeCloseTo(one); a.b.time += p.cd; for (let i = 0; i < p.hits; i++) expect(shoot(q, p.window * 0.7), 'bắn thưa quá thì không đủ').toBeCloseTo(one);
  },
  goat_ice() {
    const p = P('goat_ice'), a = arena(['goat_ice']); expect(a.press(), 'không có quái gần').toBe(false); const q = a.mob('N1', 0, -p.radius + 0.5), big = a.mob('E', 4, -3), far = a.mob('N1', -1.5, -p.radius - 2); for (const o of [q, far]) { o.state = 'walk'; o.target = a.me.id; o.retarget = 1e9; }
    expect(a.press()).toBe(true); a.play(0.6); const v = (o: typeof q) => Math.hypot(o.vel.x, o.vel.z); expect(v(q) / v(far)).toBeCloseTo(1 - p.slow, 1); expect(q.chill - a.b.time).toBeCloseTo(p.duration - 0.6, 1); expect(big.chill).toBe(0); rechargeAfter(a, 'goat_ice', 0.6);
  },
  cat_bell() {
    const p = P('cat_bell'), a = arena(['cat_bell']), pack = Array.from({ length: p.maxTargets + 2 }, (_, i) => a.mob('N1', (i - 3) * 1.4, -5)), out = a.mob('N1', 0, -p.radius - 2); for (const o of [...pack, out]) { o.state = 'walk'; o.next = o.hitAt = 1e9; o.target = a.me.id; o.retarget = 1e9; }
    expect(a.press()).toBe(true); const fooled = pack.filter((o) => o.fooled > a.b.time); expect(fooled).toHaveLength(p.maxTargets); expect(out.fooled).toBe(0); expect(a.m.decoy!.until - a.b.time).toBeCloseTo(p.duration);
    const spot = { x: a.me.pos.x, z: a.me.pos.z }; a.put(a.me, 0, 12); a.play(2.5); for (const o of fooled) expect(dist(o, spot), 'đuổi theo bóng, không theo người').toBeLessThan(dist(o, a.me.pos)); a.play(p.duration); expect(a.m.decoy).toBeNull();
    const z = arena(['cat_bell']); z.press(); recharge(z, 'cat_bell');
  },
  cleanser() {
    const p = P('cleanser'), a = arena(['cleanser']), [near, far] = a.mates; a.put(near, p.radius - 0.4, 0); a.put(far, p.radius + 1, 0); for (const c of [a.me, near, far]) { a.m.slowDown(c); a.m.slot(c).scent = a.m.slot(c).grey = 1e9; }
    expect(a.press()).toBe(true); for (const c of [a.me, near]) { const s = a.m.slot(c); expect([s.slow, s.scent, s.grey]).toEqual([0, 0, 0]); a.m.slowDown(c); expect(s.slow).toBe(0); expect(a.bite(c, 13)).toBe(blow(13, p.damageMul)); }
    expect(a.m.slot(far).slow).toBeGreaterThan(a.b.time); expect(a.bite(far, 13)).toBe(blow(13)); a.b.time += p.duration + 0.01; expect(a.bite(near, 13)).toBe(blow(13)); const z = arena(['cleanser']); z.press(); recharge(z, 'cleanser');
  },
  war_flag() {
    const p = P('war_flag'), a = arena(['war_flag']), [near, far] = a.mates, power = (c: typeof near) => a.m.gifts.power(c, a.m.slot(c), { kind: 'mob', id: 0 }); a.put(near, p.radius - 0.5, 0); a.put(far, p.radius + 0.5, 0);
    expect(a.ratio(a.mob('N1', 0, -5))).toBeCloseTo(1 + p.dmg); expect(power(near)).toBeCloseTo(1 + p.dmg); expect(power(far)).toBe(1); expect(a.m.gifts.speed(near, a.m.slot(near))).toBeCloseTo(1 + p.speed); expect(a.m.gifts.speed(far, a.m.slot(far))).toBe(1);
    a.m.slot(near).took = ['war_flag']; expect(power(near), 'hai cờ không cộng dồn').toBeCloseTo(1 + p.dmg); expect(a.m.gifts.speed(a.me, a.s)).toBeCloseTo(1 + p.speed);
  },
  time_seal: () => faster('time_seal'),
  miner_guide() {
    const p = P('miner_guide'), a = arena(['miner_guide']), [mate] = a.mates, q = a.mob('V1', 0, -5), power = () => a.m.gifts.power(mate, a.m.slot(mate), { kind: 'mob', id: 0 }); expect(a.ratio(q), 'chưa làm việc riêng').toBeCloseTo(1 + p.base); expect(power()).toBeCloseTo(1 + p.base); a.m.quest.done({ x: a.at.x, y: 0, z: a.at.z });
    expect(a.ratio(q)).toBeCloseTo(1 + p.dmg); expect(power(), 'cả đội').toBeCloseTo(1 + p.dmg); a.m['startWave'](1); a.m['groups'] = []; expect(power(), 'hiệp sau vẫn còn').toBeCloseTo(1 + p.dmg); a.m.jump(2); a.m['startWave'](0); expect(power(), 'sang ải khác thì về mức đầu').toBeCloseTo(1 + p.base);
  },
  gamble() { const p = P('gamble'), a = arena(['gamble']); expect(a.ratio(a.mob('N1', 0, -5))).toBeCloseTo(1 + p.dmg); expect(a.m.hpMax(a.me)).toBe(Math.round(a.m.maxHp * p.hp)); expect(a.m.hpMax(a.mates[0])).toBe(a.m.maxHp); a.m.heal(a.me, 999); expect(a.me.health).toBe(a.m.hpMax(a.me)); },
  // ───────── Ấn Kim Cương ─────────
  forge_crossbow: () => forge('forge_crossbow'), forge_cannon: () => forge('forge_cannon'), forge_flame: () => forge('forge_flame'), forge_drum: () => forge('forge_drum'), forge_ray: () => forge('forge_ray'),
  light_sun() { const p = P('light_sun'), a = light('light_sun'), w = a.me.slots.primary!; a.play(0.1); expect(magOf(w)).toBe(half(w.def.mag * p.mag)); w.mag = 0; a.me.startReload(a.b.time); expect(a.me.reloadEnd - a.b.time).toBeCloseTo(w.def.reloadTime * p.reload); a.play(w.def.reloadTime + TICK); expect(w.mag).toBe(half(w.def.mag * p.mag)); },
  light_bolt() {
    const p = P('light_bolt'), a = light('light_bolt'); a.s.g = {}; a.m.mobs.clear(); const q = a.mob('V1', 0, -8), near = [1.5, 3, 4.5, 5.5].map((x) => a.mob('N1', x, -8)), far = a.mob('N1', -p.radius - 1, -8), shoot = () => { a.b.time += 0.1; return a.hit(q); }, one = shoot();
    for (let i = 2; i < p.hits; i++) expect(shoot()).toBeCloseTo(one); expect(shoot()).toBeCloseTo(one * (1 + p.mult)); expect(near.map((o) => a.lost(o) > 0)).toEqual([true, true, true, false]); expect(near.filter((o) => a.lost(o) > 0)).toHaveLength(p.targets); expect(a.lost(near[0])).toBeCloseTo(one * p.mult); expect(a.lost(far)).toBe(0);
    const z = arena(['light_bolt'], { boss: true }), b = z.m.boss!; let last = 0; for (let i = 0; i < p.hits; i++) { z.b.time += 0.1; last = z.hit('boss'); } const plain = z.hit('boss'); expect(b.mul('body')).toBeLessThan(1); expect(last - plain).toBeCloseTo(plain * p.mult);
  },
  light_moon() { const p = P('light_moon'), a = light('light_moon'), q = a.mob('V1', 3, -5); a.me.health = 40; a.play(1); const hp = a.me.health; a.play(2); expect(a.me.health, 'không bắn thì không hồi').toBe(hp); spray(a, q, 4); expect(Math.abs(a.me.health - hp - p.rate * 4)).toBeLessThan(p.rate * TICK * 2); },
  arrow_rain() {
    const p = P('arrow_rain'), a = arena(['arrow_rain']), z0 = -8; aim(a, a.at.x, 0, a.at.z + z0); const inn = a.mob('V1', 3, z0), edge = a.mob('N1', 0, z0 + p.radius - 0.5), out = a.mob('N1', -p.radius - 2, z0), [mate] = a.mates; a.put(mate, 1, z0 + 2); a.open(mate); mate.health = 77;
    expect(a.press()).toBe(true); expect(dist(a.m.fields[0], { x: a.at.x, z: a.at.z + z0 })).toBeLessThan(0.5); a.play(p.duration + 0.5); expect(a.lost(inn)).toBeCloseTo(p.mob, 0); expect(a.lost(edge)).toBeCloseTo(p.mob, 0); expect(a.lost(out)).toBe(0); expect(mate.health).toBe(77); rechargeAfter(a, 'arrow_rain', p.duration + 0.5);
    const q = arena(['arrow_rain'], { boss: true }), b = q.m.boss!; q.me.pos.set(b.x, 0, b.z + 10); aim(q, b.x, 1.5, b.z); const hp = b.hp; expect(q.press()).toBe(true); q.play(p.duration + 0.5); expect(hp - b.hp).toBeCloseTo(p.boss, 0);
  },
  chain_thunder() {
    const p = P('chain_thunder'), a = arena(['chain_thunder']), first = a.mob('N1', 0, -5), next = [-1.5, 1.5, 3, -3].map((x) => a.mob('N1', x, -5)), fifth = a.mob('N1', p.radius - 0.5, -5), third = a.mob('N1', -p.radius - 2, -5); expect(p.maxTargets).toBe(next.length); first.hp = 1; next[3].hp = p.damage;
    a.hit(first); expect(next.slice(0, 3).map((o) => Math.round(a.lost(o) / p.damage))).not.toContain(0); expect(next[3].hp, 'con yếu chết theo').toBeLessThanOrEqual(0); expect(a.lost(third), 'con vừa chết nổ tiếp').toBeCloseTo(p.damage); expect(a.lost(fifth)).toBe(0);
    const z = arena(['chain_thunder'], { boss: true }), with1 = z.hit('boss'), plain = z.hit('boss'); expect(with1 - plain).toBeCloseTo(p.boss); z.b.time += p.cd; expect(z.hit('boss') - plain).toBeCloseTo(p.boss);
  },
  iron_armour() {
    const p = P('iron_armour'), cut = Math.max(p.damageMul, 1 - CAPS.guard), a = arena(['iron_armour'], { boss: true }), q = a.mob('V1', 0, -5); expect(a.press()).toBe(true); expect(a.ratio(q)).toBeCloseTo(p.gun); expect(a.ratio(q, 'body', 5, a.pistol())).toBeCloseTo(p.gun); expect(a.bite(a.me, 13)).toBe(nip(13, cut)); expect(a.bite(a.me, 25, true)).toBe(blow(25, cut)); expect(a.m.gifts.shoveMul(a.s)).toBe(0);
    a.b.time += p.duration + 0.01; expect(a.ratio(q)).toBeCloseTo(1); expect(a.bite(a.me, 10)).toBe(nip(10)); expect(a.m.gifts.shoveMul(a.s)).toBe(1); const z = arena(['iron_armour']); z.press(); recharge(z, 'iron_armour');
  },
  death_ward() {
    const p = P('death_ward'), a = arena(['death_ward']), max = a.m.hpMax(a.me), die = () => { a.me.health = 5; a.bite(a.me, 13); };
    for (let i = 0; i < p.lives; i++) { die(); expect(a.s.state).toBe('up'); expect(a.me.health).toBe(Math.round(max * p.hp)); expect(a.bite(a.me, 13), 'đang bất tử').toBe(0); a.b.time += p.safe - 0.1; expect(a.bite(a.me, 13)).toBe(0); a.b.time += 0.2; expect(a.bite(a.me, 13)).toBe(blow(13)); }
    die(); expect(a.s.state, 'hết mạng').toBe('down'); a.m.jump(2); a.m['startWave'](0); die(); expect(a.s.state, 'ải mới đầy lại').toBe('up');
  },
  dragon_scale() { const p = P('dragon_scale'), a = arena(['dragon_scale']); a.play(0.1); expect(a.s.shield.hp).toBe(p.shield); expect(a.bite(a.me, 13)).toBe(0); expect(a.s.shield.hp).toBe(p.shield - blow(13)); a.play(p.rest - 0.3); expect(a.s.shield.hp).toBe(p.shield - blow(13)); a.play(0.6); expect(a.s.shield.hp).toBe(p.shield); },
  iron_horse() {
    const p = P('iron_horse'), a = arena(['iron_horse']), w = a.me.slots.primary!; a.play(0.1); expect(a.me.speedMul).toBeCloseTo(1 + p.speed); expect(a.m.fireRate(a.me)).toBeCloseTo(p.rateMul); w.mag = 0; a.me.startReload(a.b.time); expect(a.me.reloadEnd - a.b.time).toBeCloseTo(w.def.reloadTime * p.reload); a.me.reloadEnd = 0;
    // Ra đạn thật qua khung bắn: cùng một giây, nhiều viên hơn đúng chừng ấy
    const shots = (z: Arena) => { const g = z.me.slots.primary!; g.mag = 30; z.me.reloadEnd = z.me.drawEnd = z.me.nextFire = 0; z.play(2, () => z.b.tryFire(z.me)); return 30 - g.mag; }, bare = arena([]); expect(shots(a) / shots(bare)).toBeGreaterThan(p.rateMul * 0.85);
  },
  lotus_lamp() {
    const p = P('lotus_lamp'), a = arena(['lotus_lamp']), [down, hurt, out] = a.mates; a.open(down); a.m.hurt(down, 999, 'fall', down.pos); a.put(down, 2, 0); a.put(hurt, p.radius - 0.5, 0); a.put(out, p.radius + 1, 0); hurt.health = out.health = 10; a.me.health = 10;
    expect(a.press()).toBe(true); a.play(p.raise - 0.2); expect(a.m.slot(down).state).toBe('down'); a.play(0.4); expect(a.m.slot(down).state, 'tự đứng dậy').toBe('up'); expect(down.health).toBeGreaterThanOrEqual(RULES.reviveHp);
    a.play(p.duration - p.raise); for (const c of [a.me, hurt]) expect(Math.abs(c.health - Math.min(a.m.hpMax(c), 10 + p.rate * p.duration))).toBeLessThan(p.rate * TICK * 2); expect(out.health).toBe(10); const z = arena(['lotus_lamp']); z.press(); recharge(z, 'lotus_lamp');
  },
  powder_keg: () => lobber('powder_keg'),
  gong() {
    const p = P('gong'), a = arena(['gong']), all = [a.mob('N1', 0, -4), a.mob('V1', 5, -p.radius + 5), a.mob('N2', -3, 6)], big = a.mob('E', 0, -7), out = a.mob('N1', 0, -p.radius - 1); for (const q of [...all, big, out]) q.state = 'walk';
    expect(a.press()).toBe(true); for (const q of all) { expect(q.state).toBe('stun'); expect(q.until - a.b.time).toBeCloseTo(p.stun); } expect([big.state, big.chillMul]).toEqual(['walk', 1 - p.slow]); expect(big.chill).toBeGreaterThan(a.b.time); expect([out.state, out.chill]).toEqual(['walk', 0]); recharge(a, 'gong');
  },
  east_spirit() {
    const p = P('east_spirit'), a = arena(['east_spirit']), [mate] = a.mates, power = () => a.m.gifts.power(mate, a.m.slot(mate), { kind: 'mob', id: 0 }); expect(a.ratio(a.mob('N1', 0, -5))).toBeCloseTo(1 + p.dmg); expect(power()).toBeCloseTo(1 + p.dmg); expect(a.bite(a.me, 13)).toBe(blow(13, p.damageMul)); expect(a.bite(mate, 13)).toBe(blow(13, p.damageMul));
    a.m.slot(mate).took = ['east_spirit']; expect(power(), 'hai người mang không cộng dồn').toBeCloseTo(1 + p.dmg); expect(a.bite(mate, 13)).toBe(blow(13, p.damageMul));
  },
  twin_seal() {
    const p = P('twin_seal'), a = arena(['whirlwind', 'twin_seal']), cd = P('whirlwind').cd * p.cool; for (let i = 0; i < p.charges; i++) expect(a.press()).toBe(true); expect(a.press()).toBe(false); expect(a.m.gifts.wait(a.s, 'whirlwind')).toBeCloseTo(cd);
    a.b.time += cd - 0.05; expect(a.press()).toBe(false); a.b.time += 0.1; expect(a.press()).toBe(true); expect(a.press()).toBe(false); a.b.time += cd * p.charges + 0.1; expect(a.m.gifts.stock(a.s, 'whirlwind')).toBe(p.charges);
  },
  sky_hammer() { const secs = (took: string[]) => { const a = arena(took, { boss: true }); a.m.boss!['expose'](); return a.m.boss!['until'] - a.b.time; }; expect(secs([])).toBeCloseTo(BOSSES.suu.expose[0]); expect(secs(['sky_hammer'])).toBeCloseTo(BOSSES.suu.expose[0] * P('sky_hammer').open); },
  dragon_grow() {
    const p = P('dragon_grow'), { m, me, s, next } = pickIn('dragon_grow', 5); for (const [i, f] of [6, 7, 8].entries()) { next(f); expect(m.gifts.power(me, s, { kind: 'mob', id: 0 })).toBeCloseTo(1 + p.dmg + p.grow * i); expect(m.hpMax(me) - m.maxHp).toBe(p.hp * i); }
  },
};
/** Ấn giảm hồi: kỹ năng nào cũng hồi nhanh hơn đúng chừng ấy. */
function faster(id: string) { const a = arena(['whirlwind', id]), cd = P('whirlwind').cd * P(id).cool; expect(a.press()).toBe(true); a.b.time += cd - 0.05; expect(a.press()).toBe(false); a.b.time += 0.1; expect(a.press()).toBe(true); for (const k of GIFT_IDS.filter((x) => GIFTS[x].manual)) expect(a.m.gifts.cool(a.s, k)).toBeCloseTo(P(k).cd * P(id).cool); }
function rechargeAfter(a: Arena, id: string, spent: number) { a.b.time += P(id).cd - spent - 0.1; expect(a.press()).toBe(false); a.b.time += 0.2; expect(a.press()).toBe(true); }
/** Ngắm thẳng vào một điểm. */
function aim(a: Arena, x: number, y: number, z: number) { const c = a.me, dx = x - c.pos.x, dy = y - c.pos.y - c.eyeHeight(), dz = z - c.pos.z; c.yaw = Math.atan2(-dx, -dz); c.pitch = Math.atan2(dy, Math.hypot(dx, dz)); }

describe('Vượt ải: từng ấn có tác dụng thật', () => {
  it('bài kiểm tra phủ đủ 74 ấn', () => { expect(GIFT_IDS).toHaveLength(74); expect(Object.keys(PROOF).sort()).toEqual([...GIFT_IDS].sort()); });
  it.each(GIFT_IDS.map((id) => [GIFTS[id].name, id]))('%s (%s)', (_, id) => PROOF[id]());
  it('ấn cũng chạy khi bot cầm: bot bấm được kỹ năng của mình', () => { const b = bench('thuong', 7), m = b.mode, c = b.chars[1]; m.jump(1, 'suu'); m['startWave'](0); m.slot(c).took = ['whirlwind']; expect(keyed(m.slot(c))).toEqual(['whirlwind']); expect(m.gifts.use(c, 0)).toBe(true); });
});
