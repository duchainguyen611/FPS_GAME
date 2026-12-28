import { describe, expect, it, vi } from 'vitest';
import { MOB_KINDS, MOBS, RULES } from '../../src/game/vucDa/config';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { FLOORS, newRun, offers, sealHp, wavesAt, YARDS } from '../../src/game/vucDa/run';
import { GIFTS } from '../../src/game/vucDa/relics';
import { claimRun, recordRun, savedRuns } from '../../src/game/vucDa/save';
import { nadeDamage, planGroups, points, seeded, WAVES } from '../../src/game/vucDa/rules';
import { WEAPONS } from '../../src/game/weapons';
import { GUN_TABS, itemsOf } from '../../src/ui/gunTabs';
import { toWorld } from '../../src/world/kheVong/layout';
import { bench, idle, yard, sidesOf } from './drive';

describe('Vượt ải 2.3', () => {
  it('12 tầng, 48 hiệp, 60 loài và 44 đề nghị không trùng', () => {
    expect(MOB_KINDS).toHaveLength(60);
    expect(Object.keys(GIFTS)).toHaveLength(48);
    for (let seed = 1; seed <= 32; seed++) {
      const run = newRun(seed);
      expect(new Set(run.order)).toEqual(new Set(BOSS_IDS));
      expect(run.order.flatMap((k) => [...new Set(Object.values(YARDS[k]))])).toEqual([1, 2, 3, 4, 13, 6, 7, 8, 9, 10, 11, 12, 5]);
      expect(run.order.reduce((n, _, i) => n + wavesAt(i + 1), 0)).toBe(48);
      for (let f = 1; f < FLOORS; f++) for (let who = 0; who < 5; who++) {
        const own = ['hunter', 'med_beacon', 'ward'], ids = offers(run, f, who, own);
        expect(new Set(ids)).toHaveLength(4); expect(offers(run, f, who, own)).toEqual(ids);
        expect(GIFTS[ids[0]].group).toBe('relic');
        expect(ids.slice(1).filter((id) => GIFTS[id].manual)).toHaveLength(1);
        for (const id of ids) { expect(GIFTS[id]).toBeDefined(); expect(own).not.toContain(id); }
      }
      expect(offers(run, FLOORS)).toEqual([]);
    }
    for (const k of BOSS_IDS) for (const w of WAVES) {
      const g = planGroups(k, w, seeded(5));
      expect(g.every((a) => a.length <= RULES.spawn.group)).toBe(true);
      for (const role of ['N1', 'N2', 'V1', 'V2'] as const) expect(g.flat().filter((id) => MOBS[id].role === role && MOBS[id].boss === k)).toHaveLength(w.count[role]);
    }
  });
  it('ấn cộng máu, cứu người cộng điểm', () => {
    expect(sealHp(0)).toBe(120); expect(sealHp(2)).toBe(130);
    expect(points({ damage: 0, rescues: 1, objectives: 0, stages: 0 })).toBe(RULES.score.rescue);
  });
  it('lựu đạn giảm dần theo khoảng cách', () => { expect(nadeDamage(0)).toBe(RULES.nade.damage); expect(nadeDamage(RULES.nade.radius)).toBe(0); expect(nadeDamage(1)).toBeGreaterThan(nadeDamage(2)); });
  it('tiếp đạn đầy luôn băng đang lắp, và mỗi phút một lần', () => {
    const b = bench(), m = b.mode, a = b.chars[0]; yard(m, 1); m['startWave'](0); m['groups'] = [];
    const s = sidesOf(m, m.ammoSpots()[0])[0], p = a.slots.primary!, q = a.slots.secondary!, full = [p.reserve, q.reserve];
    const take = (secs: number) => idle(b, secs, () => { a.pos.set(s.x, s.y, s.z); m.slot(a).guard = b.time + 9; m.use(a, true, b.dt); return p.mag === p.def.mag; });
    p.mag = 1; q.mag = 0;   // kho còn đầy, chỉ vơi băng: vẫn lấy được
    take(RULES.ammo.hold + 0.3);
    expect([p.mag, q.mag, p.reserve, q.reserve]).toEqual([p.def.mag, q.def.mag, ...full]);
    p.mag = p.reserve = 1; take(55); expect(p.mag).toBe(1);
    take(8); expect([p.mag, p.reserve]).toEqual([p.def.mag, full[0]]);
  });
  it('cạn sạch đạn ở xa thùng: 5 giây sau có một băng súng phụ, rồi mỗi 20 giây một băng', () => {
    const b = bench(), m = b.mode, a = b.chars[0]; yard(m, 4); m['startWave'](0); m['groups'] = [];
    const p = toWorld(4, 14, 95), q = a.slots.secondary!, empty = () => { a.pos.set(p.x, 0, p.z); m.slot(a).guard = b.time + 9; a.slots.primary!.mag = a.slots.primary!.reserve = q.mag = q.reserve = 0; };
    expect(Math.hypot(p.x - m.ammoSpots()[0].x, p.z - m.ammoSpots()[0].z)).toBeGreaterThan(40);
    empty(); idle(b, RULES.ammo.dryWait - 0.3); expect(q.reserve).toBe(0); idle(b, 0.6); expect(q.reserve).toBe(q.def.mag);
    empty(); idle(b, RULES.ammo.dryEvery - 1); expect(q.reserve).toBe(0); idle(b, 1.5); expect(q.reserve).toBe(q.def.mag);
  });

  it('kho súng có đủ mọi súng, và lấy được từng khẩu', () => {
    const all = Object.values(WEAPONS).filter((d) => d.slot === 'primary' || d.slot === 'secondary').map((d) => d.id), list = itemsOf(GUN_TABS).flat();
    expect([...list].sort()).toEqual([...all].sort()); expect(Math.max(...itemsOf(GUN_TABS).map((l) => l.length))).toBeLessThanOrEqual(10);
    const b = bench(), a = b.chars[0];
    for (const id of list) { expect(b.mode.request(a, 'gun', id), id).toBe(true); expect(a.slots[WEAPONS[id].slot as 'primary' | 'secondary']!.def.id).toBe(id); }
  });
  it('gục, cứu dậy, rồi bị loại nếu không ai cứu', () => {
    const b = bench(), m = b.mode, [a, c] = b.chars;
    yard(m, 1); m['startWave'](0); m['groups'] = [];
    m.hurt(a, 999, 'fall', c.pos); expect(m.slot(a).state).toBe('down');
    c.pos.set(a.pos.x + 0.8, a.pos.y, a.pos.z);
    idle(b, 6, () => { m.use(c, true, b.dt, { kind: 'revive', id: a.id }); return m.slot(a).state === 'up'; });
    expect(m.slot(a).state).toBe('up'); expect(a.health).toBe(RULES.reviveHp); expect(m.hurt(a, 10, 'fall', c.pos)).toBe(false);
    m.slot(a).guard = m.slot(a).big = 0; m.hurt(a, 999, 'fall', c.pos);
    idle(b, RULES.bleed + 0.5, () => { for (const o of b.chars) if (o !== a) m.slot(o).guard = b.time + 9; return false; });   // đợt sau vẫn ra: đồng đội đứng yên không được gục theo
    expect(m.slot(a).state).toBe('out');
  });

  it.each(['de', 'thuong', 'kho'] as const)('cả đội gục ở %s thì thua trước khi lưu', (tier) => {
    const b = bench(tier, 3, 1), m = b.mode;
    m['startWave'](0);
    m.request(b.chars[0], 'pause', null);
    for (const c of b.chars) m.hurt(c, 999, 'fall', c.pos);
    b.step();
    expect(m.ended).toBe('failed'); expect(m.suspend()).toBe(false);
  });
  it('đa số người thật mới được lưu, ghi lỗi không đóng trận', () => {
    const b = bench('thuong', 3, 2), [a,c] = b.chars, m = b.mode;
    m.onSave = () => false;
    m.request(a,'pause',null); b.step(); expect(m.votes).toEqual({ yes: 1, need: 2 });
    m.request(c,'pause',null); b.step(); expect(m.votes.yes).toBe(0);
    expect(m.ended).toBe(''); expect(m.run.status).toBe('active');
  });
  it('nạp đúng pha và máu, không nhân đôi máy, chỉ cho nhận một lần rồi khóa khi thua', async () => {
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', { get length() { return data.size; }, key: (i: number) => [...data.keys()][i], getItem: (k: string) => data.get(k), setItem: (k: string, v: string) => data.set(k, v) });
    try {
      const b = bench('kho', 7, 1), m = b.mode;
      m.jump(9,'thiet_giac','boss'); m.boss!.skipIntro(); b.step();
      m.boss!.hurt(1300); b.chars[0].health = 31;
      m.onSave = recordRun; m.request(b.chars[0], 'pause', null); b.step();
      expect(m.ended).toBe('suspended');
      const [entry] = savedRuns(), { id, revision } = entry.run;
      expect(await claimRun(id, revision - 1)).toBeNull();
      const snap = await claimRun(id, revision);
      expect(await claimRun(id, revision)).toBeNull();
      const next = bench('de', 88, 1), v = next.mode;
      v.resume(snap!); v.onSave = recordRun;
      expect(v.run.order).toEqual(m.run.order); expect(v.devices).toHaveLength(m.devices.length);
      expect(v.boss!.hp).toBe(m.boss!.hp); expect(v.floor).toBe(9); expect(v.tier).toBe('kho');
      const t = v.time; idle(next, 2.5); expect(v.time).toBeCloseTo(t); expect(next.chars[0].health).toBe(31);
      idle(next, 0.7); expect(v.frozen).toBe(false); expect(v.time).toBeGreaterThan(t);
      v['wipe'](); expect(savedRuns()).toHaveLength(0); expect(recordRun(entry.run, snap)).toBe(false);
    } finally { vi.unstubAllGlobals(); }
  });
});
