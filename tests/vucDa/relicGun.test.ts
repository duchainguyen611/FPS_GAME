import { describe, expect, it } from 'vitest';
import { dieCryAt, MOB_CRY } from '../../src/audio/monster';
import type { Character } from '../../src/game/character';
import { LOADOUT } from '../../src/game/vucDa/config';
import { GIFTS } from '../../src/game/vucDa/an';
import { WEAPONS, type WeaponId } from '../../src/game/weapons';
import { columnHtml } from '../../src/ui/hudPlates';
import { arena, bench } from './drive';

/** Người dùng 2026-12-31: "Các khẩu súng tạo tác là cộng thêm vào người nghĩa là ấn 1 hai lần là đổi súng chính với súng tạo tác". */
const RELIC: WeaponId = 'forge_drum';
/** Người thật vừa nhận ấn súng: tay cầm súng tạo tác, súng thường cất bên mình. */
const armed = (more: string[] = []) => { const a = arena([RELIC, ...more]); a.s.gun.primary = LOADOUT.primary; a.s.gun.relic = true; a.m['arm'](a.me); a.me.current = 'primary'; a.me.drawEnd = 0; return a; };
const hands = (c: Character) => [c.slots.primary!.def.id, c.stowed?.def.id];
const full = (c: Character) => [c.slots.primary!, c.stowed!, c.slots.secondary!].map((w) => [w.mag, w.reserve]);

describe('súng tạo tác là khẩu cộng thêm', () => {
  it('nhận ấn thì cầm ngay súng tạo tác, súng chính đang dùng vẫn còn, và báo đúng một lần', () => {
    const b = bench('thuong', 7, 1), m = b.mode, me = b.chars[0], s = m.slot(me);
    m.jump(5); s.gun.primary = 'ak47'; m['arm'](me); expect(me.stowed).toBeNull();
    m['reward'](); m['setPhase']('gift', 25); s.offer = [RELIC, ...s.offer.filter((x) => x !== RELIC).slice(0, 3)];
    expect(m.request(me, 'gift', 0)).toBe(true); m['takeGifts']();
    expect(hands(me)).toEqual([RELIC, 'ak47']); expect(s.gun.primary).toBe('ak47');
    expect(b.events.filter((e) => e.t === 'vuc' && e.ev.k === 'relicGun' && e.ev.c === me.id)).toHaveLength(1);
  });
  it('bấm 1 khi cầm súng chính thì đổi qua lại, có giờ rút súng, bỏ nạp và ngắm dở; Q vẫn về món trước', () => {
    const { b, m, me } = armed(); me.lastSlot = 'knife'; me.scope = 1; me.slots.primary!.mag = 1; me.startReload(b.time); expect(me.isReloading(b.time)).toBe(true);
    expect(m.swapGun(me)).toBe(true); expect(hands(me)).toEqual([LOADOUT.primary, RELIC]); expect(m.slot(me).gun.relic).toBe(false);
    expect(me.isReloading(b.time)).toBe(false); expect(me.scope).toBe(0); expect(me.drawEnd).toBeCloseTo(b.time + WEAPONS[LOADOUT.primary].drawTime); expect(me.lastSlot).toBe('knife');
    expect(m.swapGun(me)).toBe(true); expect(hands(me)).toEqual([RELIC, LOADOUT.primary]); expect(m.slot(me).gun.relic).toBe(true); expect(me.stowed!.mag).toBeGreaterThan(1); expect(me.slots.primary!.mag).toBe(1);
  });
  it('cầm món khác thì bấm 1 chỉ rút khẩu dùng gần nhất; dở tay hay chưa có ấn thì không đổi', () => {
    const { b, m, me } = armed(); m.swapGun(me); me.switchTo('knife', b.time); expect(m.swapGun(me)).toBe(false); expect(hands(me)).toEqual([LOADOUT.primary, RELIC]);
    me.switchTo('primary', b.time); me.action = {} as never; expect(m.swapGun(me)).toBe(false); me.action = null;
    const none = arena(); none.me.current = 'primary'; expect(none.m.swapGun(none.me)).toBe(false); expect(none.me.stowed).toBeNull();
  });
  it('bấm dồn dập không mất khẩu, không sinh đạn, không bắn được trước khi rút xong', () => {
    const { b, m, me } = armed(); me.slots.primary!.mag = 3; me.slots.primary!.reserve = 11; me.stowed!.mag = 4; me.stowed!.reserve = 22; const before = [me.slots.primary, me.stowed];
    for (let i = 0; i < 41; i++) { expect(m.swapGun(me)).toBe(true); expect(me.canFire(b.time)).toBe(false); }
    expect([me.stowed, me.slots.primary]).toEqual(before); expect([me.stowed!.mag, me.stowed!.reserve, me.slots.primary!.mag, me.slots.primary!.reserve]).toEqual([3, 11, 4, 22]);
  });
  it('hai khẩu có băng riêng theo ấn; thùng đạn, đạn thưởng và mức đạn tính cả khẩu đang cất', () => {
    const a = armed(['spare_mag']), { m, me } = a, all = full(me), k = m['gifts'].mag(a.s);
    for (const w of [me.slots.primary!, me.stowed!]) expect(w.cap).toBeCloseTo(w.def.mag * k, -0.5);
    expect(m.needsAmmo(me)).toBe(false); expect(m.ammoShare(me)).toBeCloseTo(1);
    me.stowed!.mag = 0; me.stowed!.reserve = 0; expect(m.needsAmmo(me)).toBe(true); expect(m.ammoShare(me)).toBeCloseTo(0.5);
    m.giveAmmo(me, 0.5); expect(me.stowed!.reserve).toBeGreaterThan(0); expect(me.slots.primary!.reserve).toBe(all[0][1]);
    m['fillAmmo'](me); expect(full(me)).toEqual(all); expect(m.needsAmmo(me)).toBe(false);
  });
  it('kho súng: đổi súng chính thường được, khẩu tạo tác vẫn mang theo và không xin được khẩu của ấn khác', () => {
    const { m, me } = armed(); m['setPhase']('prep', 20);
    expect(m.request(me, 'gun', 'm4a1s')).toBe(true); expect(hands(me)).toEqual(['m4a1s', RELIC]);
    expect(m.request(me, 'gun', RELIC)).toBe(true); expect(hands(me)).toEqual([RELIC, 'm4a1s']);
    expect(m.request(me, 'gun', 'forge_ray')).toBe(false); expect(hands(me)).toEqual([RELIC, 'm4a1s']);
  });
  it('bot cạn sạch khẩu đang cầm thì lấy khẩu kia trước khi xuống súng lục', () => {
    const { b, m, mates } = armed(), c = mates[0]; m.slot(c).took = [RELIC]; m['arm'](c); c.current = 'primary'; c.drawEnd = 0; expect(hands(c)[0]).toBe(RELIC);
    c.slots.primary!.mag = c.slots.primary!.reserve = 0; for (let i = 0; i < 6; i++) { b.time += b.dt; m.bots.update(b.dt); }
    expect(hands(c)).toEqual([c.slots.primary!.def.id, RELIC]); expect(c.slots.primary!.def.forge).toBeUndefined(); expect(c.current).toBe('primary');
  });
});

describe('súng tạo tác qua lưu lượt và mạng', () => {
  const reload = (snap: string, change: (o: any) => void = () => {}) => { const o = JSON.parse(snap); change(o); const v = bench('thuong', 9, 1).mode; v.resume(o); return v; };
  const saved = () => { const b = bench('thuong', 7, 1), m = b.mode, c = b.chars[0]; m.jump(5); m.slot(c).took = [RELIC]; m.slot(c).gun = { ...m.slot(c).gun, primary: 'm4a1s', relic: true }; m['arm'](c); c.current = 'primary'; m.swapGun(c); c.slots.primary!.mag = 7; c.stowed!.mag = 5; c.stowed!.reserve = 33; return { m, c }; };
  it('lưu rồi chơi tiếp: đủ hai khẩu, đúng đạn, đúng khẩu đang cầm', () => {
    const { m, c } = saved(), v = reload(JSON.stringify(m.dump())), w = v.host.chars[0];
    expect(hands(w)).toEqual(['m4a1s', RELIC]); expect(w.slots.primary!.mag).toBe(7); expect([w.stowed!.mag, w.stowed!.reserve]).toEqual([5, 33]); expect(w.stowed!.cap).toBe(c.stowed!.cap); expect(v.slot(w).gun.relic).toBe(false);
  });
  it('lượt lưu bản cũ (súng chính chính là khẩu tạo tác): súng chính về khẩu mặc định, đầy đạn', () => {
    const { m, c } = saved(); m.swapGun(c);
    const v = reload(JSON.stringify(m.dump()), (o) => { const t = o.team[0]; t.slot.gun.primary = RELIC; delete t.slot.gun.relic; t.guns.length = 2; }), w = v.host.chars[0];
    expect(hands(w)).toEqual([RELIC, LOADOUT.primary]); expect(v.slot(w).gun).toMatchObject({ primary: LOADOUT.primary, relic: true }); expect(w.slots.primary!.mag).toBe(5); expect(w.stowed!.cap).toBeGreaterThan(0); expect(w.stowed!.mag).toBe(w.stowed!.cap); expect(w.stowed!.reserve).toBeGreaterThan(0);
  });
  it('máy khách thấy khẩu đang cất và đạn của nó; người không có thì không có', () => {
    const { m, c } = saved(), g = bench('thuong', 9).mode, n = JSON.parse(JSON.stringify(m.net())); n.u.forEach((a: unknown[], i: number) => { a[0] = g.host.chars[i].id; }); g.applyNet(n);
    const w = g.host.chars[0]; expect([w.stowed!.def.id, w.stowed!.mag, w.stowed!.reserve]).toEqual([RELIC, 5, 33]); expect(w.stowed!.cap).toBe(c.stowed!.cap); expect(g.host.chars[1].stowed).toBeNull();
    const same = w.stowed; g.applyNet(n); expect(w.stowed).toBe(same);
  });
  it('cột vũ khí: khẩu đang cất là hàng nhỏ ngay sau hàng 1, cùng phím 1; không có thì không thêm hàng', () => {
    const { me } = armed(), rows = [...columnHtml(me).matchAll(/data-id="(\w+)"/g)].map((r) => r[1]);
    expect(rows.slice(0, 2)).toEqual(['primary', 'stowed']); expect(columnHtml(me).match(/<kbd>1<\/kbd>/g)).toHaveLength(2);
    me.stowed = null; expect(columnHtml(me)).not.toContain('stowed');
  });
  it('mô tả năm ấn nói rõ là khẩu cộng thêm', () => { for (const g of Object.values(GIFTS).filter((x) => x.set === 'forge')) expect(g.effect).toMatch(/^Thêm một súng chính, bấm 1 để đổi qua lại: /); });
});

describe('quái con gục thì kêu', () => {
  it('chết lẻ kêu ngay; chết cùng lúc thì kêu cách nhau, con phải chờ quá lâu thì thôi', () => {
    expect(dieCryAt(10, -9)).toBe(10);
    const heard: number[] = []; let last = -9; for (let i = 0; i < 12; i++) { const at = dieCryAt(10, last); if (at !== null) { heard.push(at); last = at; } }
    expect(heard).toHaveLength(1 + Math.floor(MOB_CRY.dieWait / MOB_CRY.dieGap + 1e-6)); heard.slice(1).forEach((t, i) => expect(t - heard[i]).toBeCloseTo(MOB_CRY.dieGap)); expect(heard.at(-1)! - 10).toBeLessThanOrEqual(MOB_CRY.dieWait + 1e-6);
    expect(dieCryAt(last + 1, last)).toBe(last + 1);
  });
});
