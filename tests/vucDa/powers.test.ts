import { describe, expect, it } from 'vitest';
import { CAPS, GIFT_IDS, GIFTS, keyed, might, offers, redraw, SEAL_TIERS, SKILL_MAX, tierAt, type SealTier } from '../../src/game/vucDa/an';
import { RULES, type Tier } from '../../src/game/vucDa/config';
import { damageAt, FLOORS, half, fullTiers, newRun, sealMag, type Run } from '../../src/game/vucDa/run';
import { squadSize, WAVES } from '../../src/game/vucDa/rules';
import { newWeapon } from '../../src/game/character';
import { hasSkillIcon, skillIcon } from '../../src/ui/skillIcons';
import { arena, bench } from './drive';

type Bench = ReturnType<typeof bench>;
type Mode = Bench['mode'];
/** Số lần chọn sau ải; cộng thêm một lần lúc mở màn. */
const AFTER = FLOORS - 1, PICKS = FLOORS, SHARE = [5, 4, 3], TIER_LIST: SealTier[] = ['bac', 'vang', 'kim'];
/** Tới màn chọn ấn sau ải `floor`. */
function reach(m: Mode, floor: number) { m.jump(floor); m['reward'](); m['setPhase']('gift', RULES.gift); }
/** Người đầu tiên (người thật) chọn `v` rồi cả đội chốt. */
function take(m: Mode, floor: number, v: unknown) {
  reach(m, floor);
  const c = m.host.chars[0], offer = m.slot(c).offer.slice(), ok = m.request(c, 'gift', v);
  m['takeGifts']();
  return { offer, ok };
}
const team = (humans = 1) => bench('thuong', 7, humans).mode;
const tierOf = (id: string) => GIFTS[id].tier, groups = (l: string[]) => new Set(l.map((id) => GIFTS[id].group)).size, manual = (l: string[]) => l.filter((id) => GIFTS[id].manual).length;
/** Kiểm một lượt mời theo đúng luật đã duyệt. */
function legal(ids: string[], run: Run, floor: number, own: string[], why: string) {
  expect(new Set(ids).size, why).toBe(4);
  for (const id of ids) { expect(GIFTS[id], why).toBeDefined(); expect(tierOf(id), why).toBe(tierAt(run, floor)); expect(own, why).not.toContain(id); }
  expect(groups(ids), why).toBeGreaterThanOrEqual(3);
  if (keyed({ took: own }).length >= SKILL_MAX) expect(manual(ids), why).toBe(0); else { expect(manual(ids), why).toBeGreaterThanOrEqual(1); expect(manual(ids), why).toBeLessThanOrEqual(2); }
  if (!keyed({ took: own }).length) expect(ids.some((id) => GIFTS[id].group === 'skill'), why).toBe(false);
  for (const set of ['forge', 'light']) if (own.some((id) => GIFTS[id].set === set)) expect(ids.some((id) => GIFTS[id].set === set), why).toBe(false);
}

describe('Vượt ải: 74 ấn ba mốc', () => {
  it('đủ 74 ấn: 29 bạc, 24 vàng, 21 kim cương; tên không trùng, lời đã điền hết số, mỗi ấn một hình riêng', () => {
    expect(TIER_LIST.map((t) => GIFT_IDS.filter((id) => tierOf(id) === t).length)).toEqual([29, 24, 21]);
    expect(GIFT_IDS.filter((id) => GIFTS[id].manual)).toHaveLength(17);
    expect(new Set(GIFT_IDS.map((id) => GIFTS[id].name)).size).toBe(74); expect(new Set(GIFT_IDS.map((id) => skillIcon(id))).size).toBe(74);
    for (const id of GIFT_IDS) { expect(hasSkillIcon(id), id).toBe(true); expect(GIFTS[id].effect, id).not.toMatch(/[{}]|NaN|undefined/); }
    expect(TIER_LIST.map((t) => SEAL_TIERS[t].name)).toEqual(['Ấn Bạc', 'Ấn Vàng', 'Ấn Kim Cương']);
  });
  it('lần chọn đầu lúc mở màn theo mức chơi: Dễ bạc, Thường vàng, Khó kim cương; các lần sau ngẫu nhiên, cả lượt 5 bạc, 4 vàng, 3 kim cương', () => {
    const FIRST: Record<Tier, SealTier> = { de: 'bac', thuong: 'vang', kho: 'kim' }, SEEDS = 200;
    for (const tier of ['de', 'thuong', 'kho'] as const) {
      const plans = Array.from({ length: SEEDS }, (_, i) => { const run = newRun(i + 1, tier); return Array.from({ length: PICKS }, (_, k) => tierAt(run, k)); });
      for (const p of plans) { expect(p[0], tier).toBe(FIRST[tier]); expect(TIER_LIST.map((t) => p.filter((q) => q === t).length), tier).toEqual(SHARE); }
      for (let k = 1; k < PICKS; k++) expect(new Set(plans.map((p) => p[k])).size, `${tier} lần ${k + 1}`).toBe(3);
      expect(new Set(plans.map((p) => p.join())).size, tier).toBeGreaterThan(SEEDS / 2); expect(newRun(9, tier).tiers).toEqual(newRun(9, tier).tiers);
      expect(tierAt(bench(tier, 7).mode.run, 0), tier).toBe(FIRST[tier]);
    }
  });
  it('lưu rồi chơi tiếp thì giữ thứ tự mốc; lượt lưu từ bản trước chạy tiếp lịch cũ; máy khách biết mốc sắp chọn', () => {
    const save = (b: Bench) => structuredClone(b.mode.dump()), a = bench('kho', 11), s = save(a), c = bench('de', 3); c.mode.resume(s); expect(c.mode.run.tiers).toEqual(a.mode.run.tiers);
    const old = save(a); delete (old.run as Partial<Run>).tiers; c.mode.resume(old); expect(c.mode.run.tiers).toEqual(fullTiers());
    const far = bench('de', 3).mode; for (let f = 1; f <= AFTER; f++) { a.mode.jump(f); far.applyNet(JSON.parse(JSON.stringify(a.mode.net()))); expect(tierAt(far.run, f), `ải ${f}`).toBe(tierAt(a.mode.run, f)); }
  });
  it('bốn ấn mời: cùng mốc, từ ba nhóm trở lên, một hoặc hai ấn bấm phím khi còn ô phím, không có ấn đang có, không trùng bộ súng', () => {
    const OWN = [[], ['hunter'], ['ward', 'drum'], ['hunter', 'med_beacon', 'ward'], ['forge_drum', 'light_sun', 'gong'], ['light_moon'], ['hunter', 'bull_horn', 'gong', 'fog_bomb'], ['cat_bell', 'gong', 'iron_armour', 'lotus_lamp', 'forge_ray', 'light_bolt', 'twin_seal']];
    for (let seed = 1; seed <= 40; seed++) { const run = newRun(seed); for (let f = 0; f < FLOORS; f++) for (let who = 0; who < 5; who++) for (const own of OWN) { const ids = offers(run, f, who, own); legal(ids, run, f, own, `${seed} ải ${f} người ${who} có ${own}`); expect(offers(run, f, who, own)).toEqual(ids); } expect(offers(run, FLOORS)).toEqual([]); expect(offers(run, -1)).toEqual([]); }
  });
  it('mọi ấn đều có lúc được mời', () => {
    const seen = new Set<string>(); for (let seed = 1; seed <= 60; seed++) { const run = newRun(seed); for (let f = 1; f < FLOORS; f++) for (let who = 0; who < 5; who++) for (const id of offers(run, f, who, ['ginger_tea'])) seen.add(id); }
    seen.add('ginger_tea'); expect(GIFT_IDS.filter((id) => !seen.has(id))).toEqual([]);
  });
  it('rút ấn thế: cả đội tranh nhau từ cùng một lượt mời vẫn ra đủ bốn ấn hợp luật cho người chọn sau cùng', () => {
    for (let seed = 1; seed <= 40; seed++) { const run = newRun(seed); for (let f = 1; f < FLOORS; f++) for (const own of [[], ['hunter', 'bull_horn', 'gong', 'fog_bomb']] as string[][]) {
      let l = offers(run, f, 0, own); const gone: string[] = [];
      for (let k = 0; k < 4; k++) { const i = k % 4, was = l[i]; gone.push(was); l = l.map((q, j) => (j === i ? redraw(run, f, 0, own, l, i, gone) : q)); expect(l.some((id) => gone.includes(id)), `${seed} ải ${f}`).toBe(false); legal(l, run, f, own, `${seed} ải ${f} sau ${k + 1} lần đổi: ${l}`); }
    } }
  });
});

describe('Vượt ải: chọn ấn', () => {
  it('một ấn không hai người lấy cùng lượt: người chọn sau thấy ô đổi ngay, vẫn bốn ấn khác nhau', () => {
    const b = bench('thuong', 7, 3), m = b.mode, [a, c, d] = b.chars.map((x) => m.slot(x)); reach(m, 3);
    c.offer = a.offer.slice(); d.offer = a.offer.slice(); expect(m.request(b.chars[2], 'gift', 1)).toBe(true); const own = a.offer.slice();
    // d đã lấy ô 1: hai người kia đổi đúng ô đó, ô khác giữ nguyên
    for (const s of [a, c]) { expect(s.offer[1]).not.toBe(d.offer[1]); expect([0, 2, 3].map((i) => s.offer[i])).toEqual([0, 2, 3].map((i) => d.offer[i])); legal(s.offer, m.run, 3, [], s.offer.join()); }
    expect(own).toEqual(a.offer); expect(b.events.some((e) => e.t === 'vuc' && e.ev.k === 'swapped' && e.ev.c === b.chars[0].id && e.ev.by === b.chars[2].id && e.ev.i === 1)).toBe(true);
    const wish = a.offer[2]; expect(m.request(b.chars[1], 'gift', 2)).toBe(true); expect(c.offer[c.pick]).toBe(wish); expect(a.offer).not.toContain(wish);
    expect(m.request(b.chars[1], 'gift', 0), 'chốt rồi không đổi').toBe(false); expect(c.pick).toBe(2); expect(d.offer[d.pick], 'người chốt rồi giữ nguyên').toBe(own[1] === d.offer[1] ? own[1] : d.offer[1]);
    m['takeGifts'](); expect(new Set(b.chars.map((x) => m.slot(x).gift)).size).toBe(5);
  });
  it('chỉ nhận số ô có thật, chỉ ở màn chọn', () => {
    const m = team(), c = m.host.chars[0]; reach(m, 2); for (const v of [4, -1, 1.5, '0', [0, 1], null, NaN]) expect(m.request(c, 'gift', v), String(v)).toBe(false);
    m['setPhase']('hint', 5); expect(m.request(c, 'gift', 0)).toBe(false); m['setPhase']('gift', 5); expect(m.request(c, 'gift', 0)).toBe(true);
  });
  it('người thật chọn trước bot: bot chờ tới khi người thật chốt, không giành ấn người thật muốn', () => {
    const b = bench('thuong', 7, 1), m = b.mode, me = m.slot(b.chars[0]); reach(m, 2);
    const best = me.offer.slice(); for (const c of b.chars.slice(1)) m.slot(c).offer = best.slice();
    b.run(3); expect(b.chars.map((c) => m.slot(c).pick)).toEqual([-1, -1, -1, -1, -1]); expect(me.offer).toEqual(best);
    expect(m.request(b.chars[0], 'gift', 3)).toBe(true); b.run(2, () => m.phase !== 'gift'); expect(m.phase).not.toBe('gift');
    expect(me.gift).toBe(best[3]); const all = b.chars.map((c) => m.slot(c).gift); expect(new Set(all).size).toBe(5); expect(all).not.toContain(null);
  });
  it('mở màn: chọn ấn ngay rồi mới chuẩn bị ải 1; máy khách thấy đúng mốc, chưa biết boss ải 2, chưa có thang dây để lưu', () => {
    for (const [tier, first] of [['de', 'bac'], ['thuong', 'vang'], ['kho', 'kim']] as const) {
      const b = bench(tier, 7, 1), m = b.mode, me = m.slot(b.chars[0]); expect(m.phase).toBe('gift'); expect(m.firstPick).toBe(true); expect(m.ladder).toBeNull(); expect(m.nextStage).toBeNull();
      for (const c of b.chars) { expect(m.slot(c).offer).toHaveLength(4); for (const id of m.slot(c).offer) expect(tierOf(id), tier).toBe(first); }
      const far = bench('thuong', 3).mode; far.applyNet(JSON.parse(JSON.stringify(m.net()))); expect(far.pickNo).toBe(0); expect(tierAt(far.run, 0)).toBe(first); expect(far.run.order).toHaveLength(1);
      const id = me.offer[1]; expect(m.request(b.chars[0], 'gift', 1)).toBe(true); b.run(3, () => m.phase !== 'gift');
      expect(me.took).toEqual([id]); expect(m.picks).toBe(1); expect(m.phase).toBe('prep'); expect(m.floor).toBe(1); expect(m.stage).toBe(1); expect(m.run.seals).toBe(0); expect(m.left).toBeGreaterThan(RULES.ready - 1);
      m.request(b.chars[0], 'ready', null); b.run(1, () => m.phase === 'wave'); expect(m.phase).toBe('wave'); expect(m.floor).toBe(1);
      reach(m, 1); expect(m.firstPick).toBe(false); expect(m.pickNo).toBe(1); for (const c of b.chars) expect(tierOf(m.slot(c).offer[0])).toBe(tierAt(m.run, 1));
    }
  });
  it('hết giờ: người thật chưa chọn được ô đầu, vẫn trước bot', () => {
    const b = bench('thuong', 7, 1), m = b.mode, me = m.slot(b.chars[0]); reach(m, 2); const first = me.offer[0]; for (const c of b.chars.slice(1)) m.slot(c).offer = me.offer.slice();
    m['takeGifts'](); expect(me.took).toEqual([first]); for (const c of b.chars.slice(1)) expect(m.slot(c).took).not.toContain(first);
  });
  it('đủ 4 kỹ năng bấm phím thì khoá: cả bốn ấn mời đều tự chạy, ấn bấm phím không lấy được', () => {
    const m = team(), c = m.host.chars[0], s = m.slot(c), full = ['med_beacon', 'fog_bomb', 'cat_bell', 'hunter'];
    s.took = full.slice(); reach(m, 6); expect(manual(s.offer)).toBe(0); s.offer[0] = 'firecracker'; expect(m.request(c, 'gift', 0)).toBe(false);
    const id = s.offer[2]; expect(m.request(c, 'gift', 2)).toBe(true); m['takeGifts'](); expect(s.took).toEqual([...full, id]);
  });
  it('sau 12 lần chọn: 5 bạc, 4 vàng, 3 kim cương, không quá 4 kỹ năng bấm phím, không trùng, một lò rèn và một ánh sáng', () => {
    for (let k = 0; k < 4; k++) for (const seed of [7, 21]) {
      const m = bench('thuong', seed, 1).mode; for (let f = 0; f <= AFTER; f++) { if (f) reach(m, f); for (const c of m.host.chars) legal(m.slot(c).offer, m.run, f, m.slot(c).took, `ải ${f}: ${m.slot(c).took}`); m.request(m.host.chars[0], 'gift', k); m['takeGifts'](); expect(new Set(m.host.chars.map((c) => m.slot(c).gift)).size).toBe(5); }
      for (const c of m.host.chars) {
        const s = m.slot(c); expect(TIER_LIST.map((t) => s.took.filter((id) => tierOf(id) === t).length)).toEqual(SHARE); expect(new Set(s.took).size).toBe(PICKS);
        expect(keyed(s).length).toBeLessThanOrEqual(SKILL_MAX); for (const set of ['forge', 'light']) expect(s.took.filter((id) => GIFTS[id].set === set).length).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('Vượt ải: bốn kỹ năng E, Q, C, X', () => {
  it('mỗi phím dùng đúng ô, hồi riêng; ấn tự chạy không chiếm ô, ô trống không làm gì', () => {
    const a = arena(['anchor', 'bull_horn', 'ward', 'med_beacon']), G = a.m.gifts;
    expect(a.press(2)).toBe(false); expect(a.press(3)).toBe(false); expect(a.press(-1)).toBe(false); expect(a.press(1)).toBe(true); expect(a.m.fields.map((f) => f.k)).toEqual(['med']); expect(G.ready(a.s, 'bull_horn')).toBe(true); expect(G.ready(a.s, 'med_beacon')).toBe(false);
    expect(a.press(0)).toBe(true); expect(a.press(0)).toBe(false); expect(a.press(1)).toBe(false);
  });
  it('gục, đang giữ F, đang băng bó, ngoài lúc đánh thì không bấm được', () => {
    const a = arena(['whirlwind']); a.s.use = { kind: 'ammo', id: 0, held: 0, need: 1, label: '' }; expect(a.press()).toBe(false); a.s.use = null; a.s.heal = { until: 1e9 }; expect(a.press()).toBe(false); a.s.heal = null;
    a.m['setPhase']('prep', 9); expect(a.press()).toBe(false); a.m['setPhase']('wave'); a.open(a.me); a.m.hurt(a.me, 999, 'fall', a.me.pos); expect(a.press()).toBe(false);
  });
  it('các mức giảm sát thương nhân nhau nhưng không quá 60%; tốc độ không quá thêm 40%', () => {
    const a = arena(['bull_horn', 'anchor', 'east_spirit', 'iron_armour', 'thousand_mile', 'drum', 'iron_horse', 'war_flag', 'whirlwind']), G = a.m.gifts, P = (id: string) => GIFTS[id].p;
    expect(G.armour(a.me, a.s, false)).toBeCloseTo(P('anchor').damageMul * P('east_spirit').damageMul); a.press(0); expect(G.armour(a.me, a.s, false)).toBeCloseTo(P('anchor').damageMul * P('east_spirit').damageMul * P('bull_horn').damageMul);
    a.press(1); expect(P('iron_armour').damageMul * P('bull_horn').damageMul).toBeLessThan(1 - CAPS.guard); expect(G.armour(a.me, a.s, false)).toBeCloseTo(1 - CAPS.guard); expect(CAPS.guard).toBe(0.6);
    a.press(2); a.play(0.1); expect(P('thousand_mile').speed + P('drum').speed + P('iron_horse').speed + P('war_flag').speed + P('whirlwind').speedMul - 1).toBeGreaterThan(CAPS.speed); expect(a.me.speedMul).toBeCloseTo(1 + CAPS.speed); expect(CAPS.speed).toBe(0.4);
  });
});

describe('Vượt ải: chơi mạng và lưu lượt', () => {
  it('máy khách nhận đúng ấn đang có, máu tối đa, băng đạn, số lần trữ và giây hồi', () => {
    const m = team(), c = m.host.chars[0]; take(m, 1, 2); reach(m, 2); const s = m.slot(c); s.took.push('dragon_grow', 'light_sun', 'whirlwind', 'twin_seal', 'death_ward'); m.gifts.of(s, 'dragon_grow').n = 3;
    m.jump(3); m['startWave'](0); m.gifts.of(s, 'death_ward').n = 1; expect(m.request(c, 'skill', keyed(s).indexOf('whirlwind'))).toBe(true); m.tick(1 / 30);
    const g = bench('thuong', 9, 1).mode, n = JSON.parse(JSON.stringify(m.net())); (g.host as Bench).time = 100; g.host.chars[0].slots.primary = newWeapon(c.slots.primary!.def.id);   // súng đang cầm đi bằng gói khác (session.ts)
    n.u.forEach((a: unknown[], i: number) => { a[0] = g.host.chars[i].id; });   // mỗi nhân vật có id riêng
    g.applyNet(n); const v = g.slot(g.host.chars[0]);
    m.host.chars.forEach((x, i) => { const a = m.slot(x), b = g.slot(g.host.chars[i]); expect(b.took).toEqual(a.took); expect(g.hpMax(g.host.chars[i])).toBe(m.hpMax(x)); });
    expect(g.host.chars[0].speedMul, 'người thật đoán đúng tốc độ của mình').toBeCloseTo(c.speedMul);
    expect(g.host.chars[0].slots.primary!.cap).toBe(c.slots.primary!.cap); expect(g.gifts.stock(v, 'whirlwind')).toBe(1); expect(g.gifts.wait(v, 'whirlwind')).toBe(0); expect(v.g.death_ward.n).toBe(m.gifts.of(s, 'death_ward').n);
  });
  it('máy khách ở màn chọn thấy ấn đã chốt và ô vừa bị đổi', () => {
    const b = bench('thuong', 7, 2), m = b.mode; reach(m, 3); m.slot(b.chars[1]).offer = m.slot(b.chars[0]).offer.slice(); m.request(b.chars[0], 'gift', 1); const g = bench('thuong', 9).mode, n = JSON.parse(JSON.stringify(m.net())); n.u.forEach((a: unknown[], i: number) => { a[0] = g.host.chars[i].id; }); g.applyNet(n);
    const [x, y] = g.host.chars.map((c) => g.slot(c)); expect(x.pick).toBe(1); expect(y.pick).toBe(-1); expect(y.offer).toEqual(m.slot(b.chars[1]).offer); expect(y.offer).not.toContain(x.offer[1]); b.chars.forEach((c, i) => expect(g.slot(g.host.chars[i]).offer).toEqual(m.slot(c).offer));
  });
  const reload = (snap: string, change: (slot: any, i: number, o: any) => void = () => {}) => { const o = JSON.parse(snap); o.team.forEach((t: any, i: number) => change(t.slot, i, o)); const v = bench('thuong', 9, 1).mode; v.resume(o); return { v, s: v.slot(v.host.chars[0]), c: v.host.chars[0] }; };
  it('lưu rồi chơi tiếp vẫn còn đủ ấn, súng lò rèn, bộ đếm, ô đã chốt', () => {
    const b = bench('thuong', 7, 1), m = b.mode, me = m.slot(b.chars[0]); take(m, 1, 0); reach(m, 5); me.offer = ['forge_drum', ...me.offer.filter((x) => x !== 'forge_drum').slice(0, 3)]; m.request(b.chars[0], 'gift', 0); m['takeGifts'](); me.took.push('dragon_grow'); m.gifts.taken(me, 'dragon_grow'); reach(m, 6); m.request(b.chars[0], 'gift', 2);
    const { v, s, c } = reload(JSON.stringify(m.dump())); expect(s.took).toEqual(me.took); expect(s.offer).toEqual(me.offer); expect(s.pick).toBe(2); expect(s.gun.relic).toBe(true); expect(c.slots.primary!.def.id).toBe('forge_drum'); expect(v.hpMax(c)).toBe(m.hpMax(b.chars[0])); expect(v.request(c, 'gift', 0), 'chốt rồi vẫn là chốt').toBe(false);
  });
  it('lượt lưu từ bản cũ: đổi mã được thì đổi, mã đã bỏ thì thôi, đang ở màn chọn thì mời lại theo luật mới', () => {
    const m = team(); take(m, 1, 0); take(m, 2, 1); const snap = JSON.stringify(m.dump()), now = m.slot(m.host.chars[0]);
    const one = reload(snap, (q) => { delete q.offer; delete q.took; q.g = { cd: 5, until: 0, n: 2, at: 0, used: false, sum: 0, mark: -1, x: 0, z: 0, cur: '', re: 1 }; }).s;
    expect(one.took).toEqual([now.gift]); expect(one.g[now.gift!]).toMatchObject({ cd: 5, n: 2, re: 0 });
    expect(reload(snap, (q) => { q.took = ['hunter', '', 'drum', 'bull_horn', 'cat_bell', 'goat_ice', 'cleanser']; }).s.took, 'quá 4 kỹ năng thì giữ 4 món mới nhất').toEqual(['drum', 'bull_horn', 'cat_bell', 'goat_ice', 'cleanser']);
    expect(reload(snap, (q) => { q.took = ['counter_ty_rat', 'counter_ngo', 'counter_suu', 'quake_lens', 'ward']; }).s.took).toEqual(['quake_lens', 'anchor', 'ward']);
    reach(m, 4); const mid = reload(JSON.stringify(m.dump()), (q) => { q.took = ['counter_dan', 'hunter']; q.offer = ['counter_mao', 'ward', 'drum', 'loader']; q.pick = 1; }); expect(mid.s.took).toEqual(['padding', 'hunter']); expect(mid.s.pick).toBe(-1); legal(mid.s.offer, mid.v.run, 4, mid.s.took, mid.s.offer.join());
    mid.v['takeGifts'](); expect(mid.s.took).toHaveLength(3);
  });
});

describe('Vượt ải: băng đạn và sức quái theo sức đội', () => {
  it('qua ải thì băng đang lắp to hơn, nạp và tiếp đạn đều đầy băng mới', () => {
    const b = bench('thuong', 7, 1), m = b.mode, c = m.host.chars[0]; m.jump(1, undefined, 'prep'); b.step(); m['fillAmmo'](c);
    const w = () => c.slots.primary!, base = w().def.mag; expect(w().mag).toBe(base);
    m.run.seals = 11; b.step(); m['fillAmmo'](c); const big = w().mag; expect(big).toBe(half(base * sealMag(11))); expect(big).toBeGreaterThan(base);
    expect(m.needsAmmo(c)).toBe(false);
    c.current = 'primary'; w().mag = base; c.reloadEnd = 0; const spare = w().reserve;
    expect(c.startReload(100)).toBe(true); c.tickWeapon(200, 0.1, false); expect(w().mag).toBe(big); expect(w().reserve).toBe(spare - (big - base));
  });
  it('địch mạnh lên theo mốc ấn của đội: bạc 1%, vàng 3%, kim cương 10%; ấn công vào máu, ấn thủ vào sát thương, ấn đội chia đôi', () => {
    const one = (id: string) => might([{ took: [id] }]), foe = (t: SealTier) => SEAL_TIERS[t].foe;
    expect(TIER_LIST.map(foe)).toEqual([0.01, 0.03, 0.1]);
    for (const id of GIFT_IDS) { const { attack, guard } = one(id), side = GIFTS[id].side; expect(attack + guard, id).toBeCloseTo(foe(tierOf(id))); expect(side === 'attack' ? guard : side === 'guard' ? attack : attack - guard, id).toBeCloseTo(0); }
    expect(might([{ took: ['sealbreaker'] }, { took: [] }]).attack, 'chia đều đầu người').toBeCloseTo(foe('vang') / 2);
    const m = bench('thuong', 7).mode, set = (l: string[]) => { for (const c of m.host.chars) m.slot(c).took = l; };
    m.jump(1); expect(m.foeDmg).toBe(1); expect(m.foeSpeed).toBe(1); expect(m.squadNow).toEqual(WAVES[0]);
    m.jump(6); set([]); const kind = `${m.kind}_v1`, hp = m.mobHp(kind), boss = m.bossHp(), hit = m.foeDmg; expect(hit).toBeCloseTo(damageAt(6) * (1 + RULES.foe.hit * 5));
    set(['light_sun', 'sealbreaker']); expect(m.mobHp(kind) / hp).toBeCloseTo(1 + RULES.foe.mobHp * 0.13, 2); expect(m.bossHp() / boss).toBeCloseTo(1 + RULES.foe.bossHp * 0.13, 3); expect(m.foeDmg).toBeCloseTo(hit);
    set(['dragon_scale', 'ward']); expect(m.mobHp(kind)).toBe(hp); expect(m.bossHp()).toBe(boss); expect(m.foeDmg / hit).toBeCloseTo(1 + RULES.foe.dmg * 0.11);
    m.jump(12); expect(squadSize(m.squadNow)).toBeGreaterThan(squadSize(WAVES[0])); expect(m.squadNow.count.E).toBe(WAVES[0].count.E);
  });
});
