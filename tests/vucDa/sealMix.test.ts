import { describe, expect, it } from 'vitest';
import { magOf } from '../../src/game/character';
import { CAPS, GIFT_IDS, GIFTS, keyed, offers, tierAt } from '../../src/game/vucDa/an';
import { MOBS, RULES } from '../../src/game/vucDa/config';
import { FLOORS, newRun } from '../../src/game/vucDa/run';
import { seeded } from '../../src/game/vucDa/rules';
import { WEAPONS, type WeaponId } from '../../src/game/weapons';
import { arena, type Arena } from './drive';

/**
 * Người dùng 2026-12-30: "Xem tương tác giữa các ấn nhé để không bị lỗi". Mỗi cặp dưới đây từng làm mất tác dụng của nhau khi cầm chung;
 * bài cuối chạy những bộ đủ 11 ấn rút ngẫu nhiên và soi từng nhịp xem có số nào vượt trần hay hỏng không.
 */
const P = (id: string) => GIFTS[id].p;
const forge = (id: WeaponId, more: string[] = []) => { const a = arena([id, ...more]); a.s.gun.primary = id; a.m['arm'](a.me); a.me.current = 'primary'; return a; };
/** Một viên của súng lò rèn: trúng thẳng (nếu có `q`) rồi phần nổ, phun, dội sóng. `end`: chỗ đạn dừng, tính từ người bắn. */
const fire = (a: Arena, q: ReturnType<Arena['mob']> | null, end = { x: 0, y: 0.6, z: -5 }) => { const def = a.gun(), ref = q ? a.ref(q) : null; if (ref) a.m.shot(a.me, ref, def, 1, { x: 0, z: -1 }); a.m.forge.shot(a.me, def, ref, { x: 0, y: -0.1, z: -1 }, q ? { x: q.x, y: q.y + 0.6, z: q.z } : { x: a.me.pos.x + end.x, y: end.y, z: a.me.pos.z + end.z }); };
const gifts = (a: Arena, id: string) => a.fx('gift').filter((e) => e.id === id).length;

describe('Vượt ải: ấn cầm chung không làm hỏng nhau', () => {
  it('lá chắn của các ấn khác nhau cộng lại; cái ngắn hạn hết giờ thì cái lâu dài vẫn còn', () => {
    const a = arena(['pearl_shield', 'dragon_scale', 'sun_crest']); a.play(0.1);
    const base = P('pearl_shield').shield + P('dragon_scale').shield; expect(a.s.shield.hp).toBe(base);
    a.m.gifts.event('bandage', a.me); expect(a.s.shield.hp).toBe(base + P('sun_crest').shield);
    a.m.gifts.event('bandage', a.me); expect(a.s.shield.hp, 'cùng một ấn thì không cộng').toBe(base + P('sun_crest').shield);
    expect(a.bite(a.me, 13)).toBe(0); expect(a.s.shield.hp).toBeGreaterThan(base);   // phần sắp hết hạn đỡ trước
    a.play(P('sun_crest').duration + 0.1); expect(a.s.shield.hp).toBe(base);
  });
  it('Bùa Bình An chỉ dùng khi lá chắn đỡ không hết', () => {
    const a = arena(['dragon_scale', 'ward']); a.play(0.1); a.me.health = 55;
    expect(a.bite(a.me, 13)).toBe(0); expect(a.m.gifts.of(a.s, 'ward').used, 'lá chắn đỡ hết thì bùa còn nguyên').toBe(false);
    a.s.shield = { hp: 0, until: 0 }; a.s.hit = { src: 'suu_n1', at: a.b.time }; expect(a.bite(a.me, 13)).toBe(0); expect(a.m.gifts.of(a.s, 'ward').used).toBe(true);
  });
  it('Thuốc Nam tự băng bó thì Mào Bình Minh vẫn cho lá chắn', () => {
    const a = arena(['herb', 'sun_crest']); a.me.health = 30; a.play(0.1); expect(a.s.kits).toBe(0); expect(a.s.shield.hp).toBe(P('sun_crest').shield);
  });
  it('Đinh Lôi: súng trúng nhiều con cùng lúc vẫn đếm đủ trên từng con', () => {
    const a = arena(['thunder_pin']), [q, w] = [a.mob('V1', -1, -5), a.mob('V1', 1, -5)], n = a.mob('N1', 0, -4);
    for (let i = 0; i < P('thunder_pin').hits; i++) { a.b.time += 0.2; for (const o of [q, w, n]) a.hit(o); }
    expect(gifts(a, 'thunder_pin')).toBe(1); expect(a.lost(q)).toBeGreaterThan(P('thunder_pin').damage);
    const z = arena(['thunder_pin']), v = z.mob('V1', 0, -5); for (let i = 0; i < P('thunder_pin').hits * 2; i++) z.hit(v); expect(gifts(z, 'thunder_pin'), 'nhiều viên một lần bóp cò vẫn là một phát').toBe(0);
  });
  it('Lôi Tâm phóng điện dù chiêu bị ngắt bằng sét, bằng choáng, hay con đang ra chiêu chết vì ấn khác', () => {
    const start = (more: string[]) => { const a = arena(['hound_coil', ...more]), q = a.mob('V1', 0, -5), by = a.mob('N2', 2, -5); q.state = 'wind'; q.until = 1e9; return { a, q, by }; };
    { const { a, q } = start(['thunder_pin']); for (let i = 0; i < P('thunder_pin').hits; i++) { a.b.time += 0.2; a.hit(q); } expect(q.state).toBe('stun'); expect(gifts(a, 'hound_coil')).toBe(1); }
    { const { a, q } = start(['gong']); expect(a.press()).toBe(true); expect(q.state).toBe('stun'); expect(gifts(a, 'hound_coil')).toBe(1); }
    { const { a, q, by } = start([]); q.hp = 1; a.m.direct(a.me, q, 50); expect(a.lost(by)).toBeCloseTo(P('hound_coil').damage); }
    { const a = arena(['gong']), q = a.mob('V1', 0, -5); q.state = 'wind'; a.press(); expect(gifts(a, 'hound_coil'), 'không có ấn thì không').toBe(0); }
  });
  it('quái chết vì đạn nổ, vì cháy, vì sét của súng vẫn là hạ bằng súng; chết vì lựu tự ném thì không', () => {
    const c = forge('forge_cannon', ['chain_thunder']), side = c.mob('N1', 1.5, -5), next = c.mob('N1', 1.5, -5 - P('forge_cannon').radius - 2); side.hp = 1;
    fire(c, null); expect(side.hp).toBe(0); expect(c.lost(next), 'sấm nối tiếp').toBeCloseTo(P('chain_thunder').damage);
    const f = forge('forge_flame', ['tiger_fang']), q = f.mob('N1', 0, -4); f.me.health = 50; fire(f, q); q.hp = 1; f.play(0.7); expect(q.hp).toBe(0); expect(gifts(f, 'tiger_fang')).toBe(1);
    const l = arena(['light_bolt', 'rat_coin']), v = l.mob('V1', 0, -5), small = l.mob('N1', 2, -5); small.hp = 1; l.m.gifts.of(l.s, 'rat_coin').n = P('rat_coin').kills - 1; for (let i = 0; i < P('light_bolt').hits; i++) { l.b.time += 0.1; l.hit(v); } expect(small.hp).toBe(0); expect(gifts(l, 'rat_coin')).toBe(1);
    const n = arena(['nade_pouch', 'chain_thunder']), t = n.mob('V1', 0, -6), dead = n.mob('N1', 1, -6); dead.hp = 1; n.hit(t); n.play(0.6); expect(dead.hp).toBe(0); expect(n.fx('arc')).toHaveLength(0);
  });
  it('Pháo Rung Núi bắn xuống đất mà nổ trúng quái vẫn là đang bắn trúng địch', () => {
    const a = forge('forge_cannon', ['light_moon', 'nade_pouch']); a.mob('N1', 1, -5); a.me.health = 50; fire(a, null); expect(a.m.fields.map((f) => f.src)).toEqual(['nade_pouch']); a.play(0.4); expect(a.me.health).toBeGreaterThan(50);
    const z = forge('forge_cannon', ['light_moon', 'nade_pouch']); z.mob('N1', 9, -5); fire(z, null); expect(z.m.fields, 'nổ không trúng ai').toHaveLength(0);
  });
  it('Song Ấn: bấm hai lần liền thì hiệu lực nối dài, không phí lần nào', () => {
    for (const id of ['iron_armour', 'bull_horn']) { const a = arena([id, 'twin_seal']); expect([a.press(), a.press(), a.press()]).toEqual([true, true, false]); expect(a.m.gifts.of(a.s, id).until - a.b.time).toBeCloseTo(P(id).duration * 2); }
    const w = arena(['whirlwind', 'twin_seal']); w.press(); w.press(); expect(w.s.haste.until - w.b.time).toBeCloseTo(P('whirlwind').duration * 2);
    const c = arena(['cleanser', 'twin_seal']); c.press(); c.press(); expect(c.s.clean - c.b.time).toBeCloseTo(P('cleanser').duration * 2);
    const f = arena(['fog_bomb', 'twin_seal']); f.press(); f.press(); expect(f.m.fields).toHaveLength(1); expect(f.m.fields[0].until - f.b.time).toBeCloseTo(P('fog_bomb').duration * 2);
    const d = arena(['cat_bell', 'twin_seal']); d.press(); d.press(); expect(d.m.decoy!.until - d.b.time).toBeCloseTo(P('cat_bell').duration * 2);
  });
  it('Song Ấn: bot không bấm lần hai khi lần trước còn chạy', () => {
    const cases: Record<string, (a: Arena) => void> = { iron_armour() {}, bull_horn() {}, whirlwind() {}, cleanser() {}, cat_bell() {}, fog_bomb() {}, med_beacon() {}, lotus_lamp() {}, goat_ice(a) { a.mob('N1', 0, -4); }, gong(a) { a.mob('N1', 0, -4).state = 'walk'; } };
    for (const [id, set] of Object.entries(cases)) { const a = arena([id, 'twin_seal']); set(a); const run = () => a.m.gifts.running(a.me, a.s, id); expect(run(), id).toBe(false); expect(a.press(), id).toBe(true); expect(run(), id).toBe(true); a.play((P(id).duration ?? P(id).stun) + 0.2); if (id !== 'gong') expect(run(), id).toBe(false); }
  });
  it('Băng Dự Phòng cũng là một lần nạp đầy: Tản Đạn Thiết Phiến và Bật Khóa chạy', () => {
    const a = arena(['spare_mag', 'iron_fan', 'hot_swap']), w = a.me.slots.primary!; w.mag = 2; a.me.current = 'primary'; a.play(0.1); expect(a.press()).toBe(true); a.play(0.1); expect(w.mag).toBe(magOf(w)); expect(a.m.gifts.on(a.s, 'hot_swap')).toBe(true); expect(a.m.gifts.of(a.s, 'iron_fan').n).toBe(1);
    const z = arena(['spare_mag', 'hot_swap']), v = z.me.slots.primary!; v.mag = magOf(v) - 2; z.me.current = 'primary'; z.press(); z.play(0.1); expect(z.m.gifts.on(z.s, 'hot_swap'), 'băng còn quá nửa thì không').toBe(false);
  });
  it('Ống Ngắm Sương Mai với Họng Lửa: tính từ tầm gần hơn, vì lửa không phun tới tầm thường', () => {
    const p = P('fog_scope'), a = forge('forge_flame', ['fog_scope']), q = a.mob('V1', 0, -5); expect(WEAPONS.forge_flame.range).toBeLessThan(p.rangeMin); expect(p.near).toBeLessThan(WEAPONS.forge_flame.range);
    expect(a.ratio(q, 'body', p.near)).toBeCloseTo(p.mult); expect(a.ratio(q, 'body', p.near - 1)).toBeCloseTo(1); const z = arena(['fog_scope']), v = z.mob('V1', 0, -5); expect(z.ratio(v, 'body', p.near)).toBeCloseTo(1);
  });
  it('Đèn Sen dựng đồng đội dậy cũng là cứu được: Mào Bình Minh cho lá chắn, Túi Cứu Viện cho đủ máu', () => {
    const a = arena(['lotus_lamp', 'sun_crest', 'rapid_aid']), [v] = a.mates, z = a.m.slot(v); a.open(v); a.m.hurt(v, 999, 'fall', v.pos); v.pos.set(a.me.pos.x + 1, 0, a.me.pos.z); a.press(); a.play(P('lotus_lamp').raise + 0.1);
    expect(z.state).toBe('up'); expect(v.health).toBeGreaterThanOrEqual(P('rapid_aid').hp); expect([a.s.shield.hp, z.shield.hp]).toEqual([P('sun_crest').shield, P('sun_crest').shield]);
  });
  it('đã chạy gần trần thì không mời ấn chỉ cho tốc độ nữa', () => {
    const seen = (own: string[]) => { const l = new Set<string>(); for (let k = 0; k < 400; k++) for (const f of [1, 3]) for (const id of offers(newRun(k), f, k % 5, own)) l.add(id); return l; };
    const free = seen([]), fast = seen(['iron_horse', 'thousand_mile', 'war_flag']);
    for (const id of ['whirlwind', 'drum']) { expect(free.has(id), id).toBe(true); expect(fast.has(id), id).toBe(false); }
    expect(seen(['drum']).has('whirlwind')).toBe(true);
  });

  /** Bộ 11 ấn đúng thứ tự mốc của lượt, đúng luật mời, rút theo hạt giống. */
  const build = (seed: number) => { const own: string[] = [], rand = seeded(seed), run = newRun(seed); for (let f = 1; f < FLOORS; f++) { const l = offers(run, f, seed % 5, own); expect(l.length).toBe(4); expect(l.every((id) => GIFTS[id].tier === tierAt(run, f))).toBe(true); own.push(l[Math.floor(rand() * 4)]); } return own; };
  /** Một trận dồn dập: bắn, nạp, ăn đòn, băng bó, cứu người, lấy đạn, bấm mọi phím; mỗi nhịp soi các số. */
  function brawl(took: string[], boss: boolean) {
    const a = arena([], { boss }), { b, m, me, mates, s } = a, gun = took.find((id) => GIFTS[id].set === 'forge'), bad = new Set<string>(), t0 = b.time; let spawn = 0, bite = 1, big = 0;
    s.took = took.slice(); for (const id of took) m.gifts.taken(s, id); if (gun) s.gun.primary = gun as WeaponId;
    m.gifts.floorStart(); m['refill'](me); a.put(me, 0, 0); m.gifts.sectionStart(); me.current = 'primary';
    const check = () => {
      const w = me.slots.primary!, nums = { máu: me.health, băng: w.mag, kho: w.reserve, chắn: s.shield.hp, tốc: m.gifts.speed(me, s), nạp: m.gifts.reload(me, s), nhịp: m.gifts.rate(me), hồi: Math.max(0, ...keyed(s).map((id) => m.gifts.wait(s, id))) };
      for (const [k, v] of Object.entries(nums)) if (!Number.isFinite(v) || v < 0) bad.add(`${k} = ${v}`);
      if (me.health > m.hpMax(me) + 1e-6) bad.add('máu quá tối đa'); if (!Number.isInteger(w.mag) || !Number.isInteger(w.reserve)) bad.add('đạn lẻ'); if (w.mag > magOf(w)) bad.add('băng quá đầy');
      if (nums.tốc > 1 + CAPS.speed + 1e-6) bad.add('quá trần tốc độ'); if (Math.min(m.gifts.armour(me, s, true), m.gifts.armour(me, s, false)) < 1 - CAPS.guard - 1e-6) bad.add('quá trần giảm sát thương');
      for (const o of m.mobs.list) if (!Number.isFinite(o.hp) || !Number.isFinite(o.x)) bad.add('quái hỏng số');
    };
    a.play(12, () => {
      const t = b.time - t0, foe = m.mobs.list.filter((o) => o.hp > 0)[Math.floor(t) % 4], pick = foe ?? m.boss;
      if (!boss && t >= spawn && m.mobs.list.length < 9) { spawn = t + 1.5; for (const x of [-1.5, 0, 1.5]) { const o = a.mob('N1', x, -6); o.hp = o.max = 150; } const v = a.mob('V1', 0.6, -5); v.hp = v.max = 1500; v.state = 'wind'; v.until = 1e9; }
      if (pick) { const dx = pick.x - me.pos.x, dz = pick.z - me.pos.z; me.yaw = Math.atan2(-dx, -dz); me.pitch = Math.atan2(pick.y + (foe ? MOBS[foe.kind].height * 0.7 : 1.8) - me.pos.y - me.eyeHeight(), Math.hypot(dx, dz)); }
      if (!s.use && !s.heal) { b.tryFire(me); if (me.weapon.mag <= magOf(me.weapon) * 0.3) me.startReload(b.time); }
      me.vel.set(0, 0, t > 2 && t < 6 ? -5 : 0);
      if (t >= bite) { bite = t + 0.7; a.bite(me, ++big % 4 ? 13 : 45, boss && big % 3 === 0); s.guard = 1e9; if (s.state === 'down') m.raise(me, RULES.reviveHp, me.id); }
      if (t > 4 && m.slot(mates[0]).state === 'up' && !m.slot(mates[0]).score.damage) { const v = m.slot(mates[0]); v.score.damage = 1; v.state = 'down'; v.bleed = 60; mates[0].pos.set(me.pos.x + 0.8, 0, me.pos.z); }
      if (m.slot(mates[0]).state === 'down') m.use(me, true, b.dt, { kind: 'revive', id: mates[0].id });
      if (t > 8 && s.kits > 0) m.startHeal(me); if (Math.abs(t - 7) < b.dt / 2) m['finishUse'](me, { kind: 'ammo', id: 0, held: 0, need: 0, label: '', v: 0 } as never);
      for (let k = 0; k < 4; k++) m.request(me, 'skill', k); check();
    });
    return [...bad];
  }
  it('80 bộ đủ 11 ấn: không số nào vượt trần hay hỏng, ở cả hiệp quái và trận boss', () => {
    const met = new Set<string>(); for (let i = 0; i < 80; i++) { const l = build(1000 + i); expect(new Set(l).size).toBe(11); expect(keyed({ took: l }).length).toBeLessThanOrEqual(4); l.forEach((id) => met.add(id)); expect([...brawl(l, false), ...brawl(l, true)], l.join(' + ')).toEqual([]); }
    expect(met.size, 'các bộ phải chạm gần hết 74 ấn').toBeGreaterThan(GIFT_IDS.length * 0.95);
  }, 60000);
});
