import { describe, expect, it } from 'vitest';
import { GIFTS, keyed } from '../../src/game/vucDa/relics';
import { squadSize, WAVES } from '../../src/game/vucDa/rules';
import { hasSkillIcon } from '../../src/ui/skillIcons';
import { bench } from './drive';

type Mode = ReturnType<typeof bench>['mode'];
/** Tới màn chọn kỹ năng sau ải `floor`. */
function reach(m: Mode, floor: number) { m.jump(floor); m['reward'](); m['setPhase']('gift', 25); }
/** Người đầu tiên (người thật) chọn `v` rồi cả đội chốt. */
function take(m: Mode, floor: number, v: unknown) {
  reach(m, floor);
  const c = m.host.chars[0], offer = m.slot(c).offer.slice(), ok = m.request(c, 'gift', v);
  m['takeGifts']();
  return { offer, ok };
}
const team = () => bench('thuong', 7, 1).mode;

describe('Vượt ải: bốn kỹ năng E, Q, C, X', () => {
  it('mỗi kỹ năng có biểu tượng riêng', () => { for (const id of Object.keys(GIFTS)) expect(hasSkillIcon(id), id).toBe(true); });
  it('đủ 4 kỹ năng bấm phím thì khoá: ba ô ngẫu nhiên đều tự chạy, món bấm phím của boss không lấy được', () => {
    const m = team(), c = m.host.chars[0], s = m.slot(c), full = ['med_beacon', 'ward', 'fog_bomb', 'cat_bell', 'hunter'], suu = m.run.order.indexOf('suu') + 1;
    s.took = full.slice(); reach(m, suu);
    expect(s.offer[0]).toBe('bull_horn'); expect(s.offer.slice(1).some((id) => GIFTS[id].manual)).toBe(false);
    expect(m.request(c, 'gift', 0)).toBe(false); expect(m.request(c, 'gift', [0, 1])).toBe(false); expect(m.request(c, 'gift', 2)).toBe(true);
    const id = s.offer[2]; m['takeGifts'](); expect(s.took).toEqual([...full, id]);
  });
  it('hết giờ: lấy món của boss vừa hạ, món đó bị khoá thì lấy món tự chạy kế', () => {
    const m = team(), s = m.slot(m.host.chars[0]); reach(m, 2); const relic = s.offer[0]; m['takeGifts'](); expect(s.took).toEqual([relic]);
    s.took = ['med_beacon', 'fog_bomb', 'cat_bell', 'hunter']; reach(m, m.run.order.indexOf('suu') + 1); const next = s.offer[1]; m['takeGifts'](); expect(s.took[4]).toBe(next);
  });
  it('sau 11 lần chọn không ai quá 4 kỹ năng bấm phím, không ai có món trùng', () => {
    for (let k = 0; k < 4; k++) {
      const m = team(); for (let f = 1; f <= 11; f++) { reach(m, f); m.request(m.host.chars[0], 'gift', k); m['takeGifts'](); }
      for (const c of m.host.chars) { const s = m.slot(c); expect(s.took).toHaveLength(11); expect(keyed(s).length).toBeLessThanOrEqual(4); expect(new Set(s.took)).toHaveLength(11); }
    }
  });
  it('mỗi phím dùng đúng ô, hồi riêng; món tự chạy không chiếm ô, ô trống không làm gì; giảm sát thương nhân nhau', () => {
    const m = bench().mode, c = m.host.chars[0], s = m.slot(c), G = m.gifts;
    m['startWave'](0); s.took = ['counter_ngo', 'bull_horn', 'med_beacon'];
    const fire = GIFTS.counter_ngo.p.damageMul, horn = GIFTS.bull_horn.p.damageMul;
    expect(m.request(c, 'skill', 2)).toBe(false); expect(m.request(c, 'skill', 3)).toBe(false);
    expect(G.armour(c, s, 'ngo:A', false)).toBeCloseTo(fire);
    expect(m.request(c, 'skill', 1)).toBe(true); expect(m.fields).toHaveLength(1); expect(G.ready(s, 'bull_horn')).toBe(true);
    expect(m.request(c, 'skill', 0)).toBe(true); expect(G.armour(c, s, 'ngo:A', false)).toBeCloseTo(fire * horn);
    expect(m.request(c, 'skill', 0)).toBe(false);
  });
  it('máy khách nhận đúng kỹ năng đang có và bốn món được mời', () => {
    const m = team(); take(m, 1, 2); reach(m, 2);
    const g = bench('thuong', 9).mode, n = JSON.parse(JSON.stringify(m.net()));
    n.u.forEach((a: unknown[], i: number) => { a[0] = g.host.chars[i].id; });   // mỗi nhân vật có id riêng
    g.applyNet(n);
    m.host.chars.forEach((c, i) => { const a = m.slot(c), b = g.slot(g.host.chars[i]); expect(b.took).toEqual(a.took); expect(b.offer).toEqual(a.offer); });
  });
  it('lưu rồi chơi tiếp vẫn còn; lượt lưu từ bản cũ đổi được, quá 4 kỹ năng bấm phím thì giữ 4 món mới nhất', () => {
    const m = team(); take(m, 1, 0); take(m, 2, 1); const snap = JSON.stringify(m.dump()), s = m.slot(m.host.chars[0]);
    const load = (change: (slot: any) => void) => { const o = JSON.parse(snap); for (const t of o.team) { delete t.slot.offer; change(t.slot); } const v = bench('thuong', 9).mode; v.resume(o); return v.slot(v.host.chars[0]); };
    expect(load(() => {}).took).toEqual(s.took);
    const old = load((q) => { delete q.took; q.g = { cd: 5, until: 0, n: 2, at: 0, used: false, sum: 0, mark: -1, x: 0, z: 0, cur: '', re: 1 }; });
    expect(old.took).toEqual([s.gift]); expect(old.g[s.gift!]).toMatchObject({ cd: 5, n: 2, re: 0 });
    expect(load((q) => { q.took = ['hunter', '', 'drum', 'bull_horn', 'cat_bell', 'goat_ice', 'cleanser']; }).took).toEqual(['drum', 'bull_horn', 'cat_bell', 'goat_ice', 'cleanser']);
  });
});

describe('Vượt ải: băng đạn và sức quái theo sức đội', () => {
  it('qua ải thì băng đang lắp to hơn, nạp và tiếp đạn đều đầy băng mới', () => {
    const b = bench('thuong', 7, 1), m = b.mode, c = m.host.chars[0]; m.jump(1, undefined, 'prep'); b.step(); m['fillAmmo'](c);
    const w = () => c.slots.primary!, base = w().def.mag; expect(w().mag).toBe(base);
    m.run.seals = 11; b.step(); m['fillAmmo'](c); const big = w().mag; expect(big).toBe(Math.floor(base * 1.55 + 0.5));
    expect(m.needsAmmo(c)).toBe(false);
    c.current = 'primary'; w().mag = base; c.reloadEnd = 0; const spare = w().reserve;
    expect(c.startReload(100)).toBe(true); c.tickWeapon(200, 0.1, false); expect(w().mag).toBe(big); expect(w().reserve).toBe(spare - (big - base));
  });
  it('ải 1 chưa có món thì giữ số gốc; càng nhiều món công quái càng dày, càng nhiều món thủ đòn càng đau', () => {
    const m = bench('thuong', 7).mode, set = (l: string[]) => { for (const c of m.host.chars) m.slot(c).took = l; };
    m.jump(1); expect(m.foeDmg).toBe(1); expect(m.foeSpeed).toBe(1); expect(m.squadNow).toEqual(WAVES[0]);
    m.jump(6); set([]); const hp = m.mobHp('suu_n1'), boss = m.bossHp(), hit = m.foeDmg;
    set(['sealbreaker', 'bloom']); expect(m.mobHp('suu_n1')).toBeGreaterThan(hp); expect(m.bossHp()).toBeGreaterThan(boss); expect(m.foeDmg).toBeCloseTo(hit);
    set(['ward', 'med_beacon']); expect(m.mobHp('suu_n1')).toBe(hp); expect(m.foeDmg).toBeGreaterThan(hit);
    m.jump(12); expect(squadSize(m.squadNow)).toBeGreaterThan(squadSize(WAVES[0])); expect(m.squadNow.count.E).toBe(WAVES[0].count.E);
  });
});
