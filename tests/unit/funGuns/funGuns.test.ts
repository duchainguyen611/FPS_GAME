import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Character, newWeapon } from '../../../src/game/character';
import { computeDamage } from '../../../src/game/damage';
import { BUY_ITEMS, checkBuy, isWeaponBuy, type Buyer } from '../../../src/game/economy';
import { Game } from '../../../src/game/game';
import { LEVELS } from '../../../src/game/gunGame';
import { GUN_RIGS, isFunGun, rigOf } from '../../../src/game/gunRigs';
import { InfectionMode } from '../../../src/game/infection/mode';
import { DM_BOT_GUNS } from '../../../src/game/match';
import { BOT_POOL, pveMul, squad } from '../../../src/game/vucDa/config';
import { WEAPONS, type GunId, type WeaponDef, type WeaponId } from '../../../src/game/weapons';
import { SOLO_SHOP } from '../../../src/ui/buyMenu';
import { GUN_TABS, itemsOf } from '../../../src/ui/gunTabs';
import { SHOP_ITEMS } from '../../../src/ui/infectionHud';
import { ClientSession, HostSession } from '../../../src/net/session';
import { traceBullet, traceMulAt, type AABB } from '../../../src/world/collision';
import { bench } from '../../vucDa/drive';
import { BOSS_IDS } from '../../../src/game/vucDa/zodiac';

// 17 khẩu kiểu Đột Kích cho các chế độ giải trí (người dùng 2026-12-29).
const FUN = (Object.keys(GUN_RIGS) as GunId[]).filter((id) => !WEAPONS[id].forge);
/** 5 khẩu lò rèn (Ấn Kim Cương của Vượt ải): không cửa hàng hay bot nào được có. */
const FORGE = (Object.keys(GUN_RIGS) as GunId[]).filter((id) => WEAPONS[id].forge);
const wall = (minX: number, maxX: number, kind: AABB['kind'] = 'wall'): AABB => ({ minX, minY: 0, minZ: -1, maxX, maxY: 2, maxZ: 1, kind });
const O = { x: 0, y: 1, z: 0 }, X = { x: 1, y: 0, z: 0 };
const fire = (id: WeaponId, ...boxes: AABB[]) => traceBullet(boxes, O, X, 60, WEAPONS[id].penetration, undefined, 0, WEAPONS[id].wallPierce);

describe('súng chế độ giải trí: chỗ có mặt', () => {
  it('đủ 17 khẩu, mỗi khẩu mượn tay của một khẩu có sẵn', () => {
    expect(FUN).toHaveLength(17);
    for (const id of FUN) { expect(WEAPONS[id].slot).toBe('primary'); expect(isFunGun(rigOf(id))).toBe(false); expect(WEAPONS[rigOf(id) as WeaponId]).toBeTruthy(); }
    expect(new Set(Object.values(WEAPONS).map((d) => d.name)).size).toBe(Object.keys(WEAPONS).length);
  });
  it('có trong Vua súng / Đấu đội, Đại Dịch và Vượt ải, mỗi khẩu đúng một nhóm và có phím bấm', () => {
    const tabs = itemsOf(GUN_TABS);
    for (const id of FUN) {
      expect(LEVELS.filter((l) => l.weapons.includes(id))).toHaveLength(1);
      expect(tabs.filter((t) => t.includes(id))).toHaveLength(1);
    }
    expect(DM_BOT_GUNS.some((id) => isFunGun(id))).toBe(true);
  });
  it('Tử chiến mua được cả 17, Đặt bom không mua được khẩu nào', () => {
    const b: Buyer = { money: 16000, side: 'attack', armor: 0, helmet: false, kit: false, grenades: [], primaryId: null, secondaryId: null };
    for (const id of FUN) {
      expect(checkBuy(id, b)).toMatchObject({ ok: false, reason: 'Chỉ có ở chế độ giải trí' });
      for (const side of ['attack', 'defend'] as const) expect(checkBuy(id, { ...b, side, fun: true }).ok).toBe(true);
    }
    // Menu Đặt bom không có cột cho súng giải trí: lọt vào danh sách này là menu hỏng (2026-12-29)
    expect(BUY_ITEMS.filter((i) => isWeaponBuy(i.id) && isFunGun(i.id))).toEqual([]);
  });
});

describe('súng lò rèn của Vượt ải: không lọt ra ngoài chế độ đó', () => {
  it('đủ 5 khẩu, mượn tay của khẩu có sẵn và có hệ số sát thương riêng', () => {
    expect([...FORGE].sort()).toEqual(['forge_cannon', 'forge_crossbow', 'forge_drum', 'forge_flame', 'forge_ray']);
    for (const id of FORGE) { expect(WEAPONS[id].slot).toBe('primary'); expect(isFunGun(rigOf(id))).toBe(false); expect(WEAPONS[rigOf(id) as WeaponId]).toBeTruthy(); }
  });
  it('không có trong cửa hàng, Vua súng, Đấu đội, Đặt lõi và súng của bot', () => {
    const lists: Record<string, readonly string[]> = {
      'bảng súng': itemsOf(GUN_TABS).flat(), 'Tử chiến': SOLO_SHOP.flatMap((l) => l.items), 'Đại Dịch': SHOP_ITEMS.flat(), 'Vua súng, Đấu đội': LEVELS.flatMap((l) => [...l.weapons]),
      'Đặt lõi': BUY_ITEMS.map((i) => i.id), 'bot Tử chiến': DM_BOT_GUNS, 'bot Vượt ải': BOT_POOL,
    };
    for (const [name, list] of Object.entries(lists)) { expect(list.length, name).toBeGreaterThan(0); expect(list.filter((id) => (FORGE as string[]).includes(id)), name).toEqual([]); }
  });
  it('gửi lệnh mua thẳng qua mạng cũng bị từ chối, kể cả ở chế độ giải trí', () => {
    const b: Buyer = { money: 16000, side: 'attack', armor: 0, helmet: false, kit: false, grenades: [], primaryId: null, secondaryId: null };
    for (const id of FORGE) for (const fun of [false, true]) expect(checkBuy(id, { ...b, fun })).toMatchObject({ ok: false, reason: 'Chỉ rèn được trong Vượt ải' });
  });
  it('Đại Dịch: lệnh trang bị súng lò rèn bị bỏ qua, súng thường vẫn nhận', () => {
    const c = new Character('a', 'blue', true, 1); c.alive = true;
    const m = Object.create(InfectionMode.prototype) as Record<string, any>;
    Object.assign(m, { rules: { phase: 'prep', timeLeft: 10 }, isHuman: () => true, gun: (id: WeaponId) => newWeapon(id), g: { time: 5 } });
    for (const id of FORGE) expect(m.equip(c, id)).toBe(false);
    expect(c.slots.primary).toBeFalsy();
    expect(m.equip(c, 'ak47')).toBe(true); expect(c.slots.primary!.def.id).toBe('ak47');
  });
});

describe('Dung Nham (Barrett) xuyên tường', () => {
  it('xuyên tường đặc 0,4 m, giữ phần lớn sát thương; súng thường dừng ở mặt tường', () => {
    const tr = fire('barrett', wall(5, 5.4));
    expect(tr.stopHit).toBeNull();
    expect(traceMulAt(tr, 10)).toBeGreaterThan(0.75);
    expect(WEAPONS.barrett.damage * traceMulAt(tr, 10)).toBeGreaterThan(100);
    for (const id of ['awp', 'm200', 'kar98k', 'ak47'] as const) expect(fire(id, wall(5, 5.4)).stopT).toBeCloseTo(5);
  });
  it('tường dày hơn mức xuyên thì dừng; nhiều lớp cộng dồn', () => {
    expect(fire('barrett', wall(5, 6.2)).stopT).toBeCloseTo(5);
    expect(fire('barrett', wall(5, 5.4), wall(8, 8.4)).stopHit).toBeNull();
    expect(fire('barrett', wall(5, 5.4), wall(8, 8.4), wall(12, 12.4)).stopT).toBeCloseTo(12);
  });
  it('mép bản đồ và luật xuyên vật mỏng của súng cũ giữ nguyên', () => {
    const thin = [wall(5, 5.3, 'crate')];
    expect(traceBullet(thin, O, X, 60, 2)).toEqual(traceBullet(thin, O, X, 60, 2, undefined, 0, 0));
  });
});

describe('Thần Công (Gatling) quay nòng', () => {
  const holder = (human: boolean) => {
    const c = new Character('a', 'blue', human, 1); c.alive = true; c.slots.primary = newWeapon('gatling'); c.current = 'primary'; c.drawEnd = 0; c.nextFire = 0;
    const g = Object.create(Game.prototype) as Record<string, any>; let shots = 0;
    Object.assign(g, { time: 10, match: { phase: 'live' }, inf: null, vuc: null, attackEndsGuard() {}, fireBullet(x: Character) { shots++; x.nextFire = g.time + 60 / x.weapon.def.rpm; x.lastShotTime = g.time; } });
    const run = (sec: number, hold: boolean) => { const heard: string[] = [], n0 = shots; for (let i = 0; i < Math.round(sec * 60); i++) { g.time += 1 / 60; if (hold) g.tryFire(c, true); const s = c.tickSpin(g.time, 1 / 60); if (s) heard.push(s); } return { n: shots - n0, heard }; };
    return { c, run };
  };
  it('chưa đủ đà thì không ra đạn, đủ đà thì bắn; thả cò là chậm lại', () => {
    const { c, run } = holder(true), t = WEAPONS.gatling.spinUp!.time;
    expect(run(t * 0.9, true)).toEqual({ n: 0, heard: ['spinUp'] });
    expect(run(0.6, true).n).toBeGreaterThan(5);
    expect(run(0.5, false).heard).toEqual(['spinDown']);
    expect(c.spin).toBeLessThan(1); expect(c.spin).toBeGreaterThan(0);
    run(3, false); expect(c.spin).toBe(0);
  });
  it('bot bắn từng loạt vẫn giữ được đà; đổi súng là mất đà', () => {
    const { c, run } = holder(false);
    run(1.2, true); run(0.4, false);
    expect(run(0.2, true).n).toBeGreaterThan(0);
    c.slots.knife = newWeapon('dao'); c.switchTo('knife', 20);
    expect(c.spin).toBe(0);
  });
});

describe('súng bắn rất nhanh giữ đúng tốc độ thông số', () => {
  it.each(['kriss', 'kriss_mk5', 'kriss_dual', 'gatling'] as const)('%s bắn đủ số viên trong 1 giây ở nhịp 60 lần/giây', (id) => {
    const c = new Character('a', 'blue', true, 1); c.slots.primary = newWeapon(id); c.current = 'primary'; c.alive = true; c.drawEnd = 0; c.nextFire = 0; c.weapon.mag = 999;
    const g = Object.create(Game.prototype) as Record<string, any>; let n = 0;
    Object.assign(g, { time: 10, shotNo: 0, inf: null, vuc: null, match: { ffa: false }, sounds: [], spotted: { blue: new Map(), orange: new Map() }, chars: [c], traceShot: () => new Vector3(), presentShot() { n++; }, emit() {} });
    for (let i = 0; i < 60; i++) { g.time += 1 / 60; if (g.time >= c.nextFire) g.fireBullet(c); }
    expect(Math.abs(n - WEAPONS[id].rpm / 60)).toBeLessThanOrEqual(1);
  });
});

describe('Lươn Điện (Tesla) phóng điện', () => {
  const T = WEAPONS.m240_tesla, arc = T.arc!;
  it('Đại Dịch: nảy sang tối đa 3 con gần nhất trong tầm, không qua tường, không tới người', () => {
    const at = (id: number, x: number, z: number) => { const c = new Character(`c${id}`, 'orange', false, id); c.alive = true; c.pos.set(x, 0, z); c.spawnProtectedUntil = 0; return c; };
    const me = at(0, 0, 20), hit = at(1, 0, 0), near = [at(2, 1, 0), at(3, 2, 0), at(4, 3, 0), at(5, 4, 0)], far = at(6, arc.range + 1, 0), hidden = at(7, 0, 2), human = at(8, 0.5, 0.5), got: number[] = [];
    const g = Object.create(Game.prototype) as Record<string, any>;
    Object.assign(g, { time: 10, chars: [me, hit, ...near, far, hidden, human], boxes: [{ minX: -1, maxX: 0.4, minY: 0, maxY: 3, minZ: 1, maxZ: 1.2, kind: 'wall' }], inf: { isZombie: (c: Character) => c !== me && c !== human }, applyDamage(_a: Character, v: Character, _d: WeaponDef, dmg: number, _p: number, _g: string, _r: number, raw: boolean) { expect(raw).toBe(true); expect(dmg).toBeCloseTo(T.damage * arc.mul); got.push(v.id); } });
    const rays = g.arcZombies(me, hit, T, new Vector3(0, 1, 0));
    expect(got).toEqual([2, 3, 4]);
    expect(rays).toHaveLength(3); expect(rays[0]).toHaveLength(6);
  });
  it('Vượt ải: quái đứng gần mất máu theo hệ số chế độ, không quá 3 con', () => {
    const h = bench('thuong', 5), m = h.mode, c = h.chars[0];
    m.jump(3, BOSS_IDS[0]);
    m.mobs.clear();
    const s = c.pos, pack = [0, 0.8, 1.6, 2.4, 3.2].map((x) => m.mobs.add(squad(m.kind, 'N1'), s.x + x, s.z)), hp = pack.map((o) => o.hp);
    const rays = m.arc(c, { kind: 'mob', id: pack[0].id, part: 'body', t: 5 }, T, { x: 0, y: 1, z: 0 });
    expect(rays).toHaveLength(arc.count);
    expect(pack.map((o, i) => hp[i] > o.hp)).toEqual([false, true, true, true, false]);
  });
});

describe('chơi mạng: súng mới từ chủ phòng tới máy khách', () => {
  /** Hai phía nối thẳng, tin đi qua JSON như đi mạng; chỉ dựng phần Game mà hai phiên đọc tới. */
  const pair = () => {
    const chars = () => [0, 1].map((id) => { const c = new Character(`c${id}`, 'blue', false, id); c.alive = true; return c; });
    const game = (list: Character[]) => ({
      time: 10, chars: list, player: list[1], running: true, mode: 'client', roundElapsed: 0, spotted: { blue: new Map(), orange: new Map() }, bomb: { state: 'down', carrier: null, pos: new Vector3(), site: null, defuser: null },
      match: { round: 1, score: { blue: 0, orange: 0 }, phase: 'live', timeLeft: 60, roundElapsed: 0, sideOf: { blue: 'attack', orange: 'defend' }, lastRound: null, matchWinner: null, bombPlanted: false, bombTimeLeft: 0, lossStreak: { blue: 0, orange: 0 } },
      netGg: () => 0, applyNetGg() {}, clientGgWatch() {}, inf: null, vuc: null, shots: [] as { id: WeaponId; arc?: number[][] }[],
      presentShot(_c: Character, d: WeaponDef, _e: Vector3, fx: { arc?: number[][] }) { this.shots.push({ id: d.id, arc: fx.arc }); },
    });
    const h = game(chars()), g = game(chars()), S = Object.create(ClientSession.prototype), H = Object.create(HostSession.prototype);
    Object.assign(S, { game: g, myId: 1, samples: new Map(), pending: [], synced: false, held: null, lastMine: null });
    Object.assign(H, { game: h, inMatch: true, tickN: 0, slowCache: new Map(), inputs: new Map(), charOf: new Map(), events: [], room: { broadcast: (m: unknown) => S.onMessage(JSON.parse(JSON.stringify(m))) } });
    return { h, g, send: (...e: object[]) => { H.events.push(...e); H.tick(true); } };
  };
  it('mã của cả 17 khẩu và đà quay nòng của Thần Công tới nơi', () => {
    const { h, g, send } = pair();
    for (const id of FUN) { h.chars[0].slots.primary = newWeapon(id); h.chars[0].current = 'primary'; send(); expect(g.chars[0].weapon.def.id).toBe(id); }
    h.chars[0].slots.primary = newWeapon('gatling');
    for (const spin of [0.4, 1, 0]) { h.chars[0].spin = spin; send(); expect(g.chars[0].spin).toBeCloseTo(spin); }
  });
  it('tia điện của Lươn Điện đi kèm phát bắn', () => {
    const { g, send } = pair(), arc = [[0, 1, 0, 1, 1, 0], [0, 1, 0, 0, 1, 2]];
    send({ t: 'shot', c: 0, w: 'm240_tesla', e: [0, 1, 0], i: [], b: [], z: arc });
    expect(g.shots).toEqual([{ id: 'm240_tesla', arc }]);
  });
});

describe('cân bằng', () => {
  const OLD: Record<string, GunId[]> = { rifle: ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'sg553', 'aug'], smg: ['mp7', 'mp9', 'mac10', 'bizon', 'mp5sd', 'ump45', 'p90'], mg: ['m249', 'negev'], auto: ['g3sg1', 'scar20'] };
  const NEW: Record<string, GunId[]> = { rifle: ['scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70'], smg: ['kriss', 'kriss_mk5', 'kriss_dual', 'thompson'], mg: ['gatling', 'm240b', 'm240_tesla', 'rpk'], auto: ['vsk94'] };
  /** Giây hạ một người bắn vào ngực, trung bình có giáp và không giáp. */
  const kill = (d: WeaponDef, dist: number) => [0, 100].reduce((s, full) => {
    let hp = 100, armor = full, n = 0;
    while (hp > 0) { const r = computeDamage({ base: d.damage, armorPen: d.armorPen, rangeMod: d.rangeMod, distance: dist, group: 'chest', armor, helmet: armor > 0 }); hp -= r.health; armor -= r.armor; n++; }
    return s + ((n - 1) * 60) / d.rpm / 2;
  }, 0);
  const steady = (d: WeaponDef) => (d.damage * d.mag) / ((d.mag * 60) / d.rpm + d.reloadTime);
  it.each(Object.keys(NEW))('nhóm %s: không khẩu mới nào hạ người hay xả bền hơn khẩu tốt nhất đang có quá 10%', (k) => {
    for (const dist of [5, 15, 30]) { const best = Math.min(...OLD[k].map((id) => kill(WEAPONS[id], dist))); for (const id of NEW[k]) expect(kill(WEAPONS[id], dist), `${id} ở ${dist} m`).toBeGreaterThanOrEqual(best * 0.9); }
    const top = Math.max(...OLD[k].map((id) => steady(WEAPONS[id])));
    for (const id of NEW[k]) expect(steady(WEAPONS[id]), id).toBeLessThanOrEqual(top * 1.1);
  });
  it('bắn tỉa một phát chết: chậm hơn Diều Hâu; Dung Nham nặng nhất, nạp lâu nhất', () => {
    const { awp, barrett, m200, kar98k, ssg08, vsk94 } = WEAPONS;
    for (const d of [barrett, m200]) { expect(d.rpm).toBeLessThan(awp.rpm); expect(d.speed).toBeLessThan(awp.speed); }
    expect(barrett.reloadTime).toBeGreaterThan(Math.max(awp.reloadTime, m200.reloadTime));
    expect(barrett.drawTime).toBeGreaterThan(awp.drawTime);
    expect(kar98k.rpm).toBeLessThan(ssg08.rpm); expect(kar98k.speed).toBeLessThan(ssg08.speed); expect(kar98k.damage).toBeLessThan(100);
    expect(Math.min(...[awp, barrett, m200, kar98k, ssg08].map((d) => d.damage))).toBeGreaterThan(vsk94.damage);
  });
  it('súng máy chạy chậm hơn súng trường, Thần Công chậm nhất; hệ số lên quái không quá 1,15', () => {
    for (const id of NEW.mg) expect(WEAPONS[id].speed).toBeLessThan(Math.min(...NEW.rifle.map((r) => WEAPONS[r].speed)));
    expect(WEAPONS.gatling.speed).toBe(Math.min(...Object.values(WEAPONS).filter((d) => d.slot === 'primary').map((d) => d.speed)));
    for (const d of Object.values(WEAPONS)) expect(d.monster ?? 1).toBeLessThanOrEqual(1.15);
  });
  it('Vượt ải: sát thương bền của mọi khẩu mới nằm sát mức chung của loại', () => {
    for (const id of FUN) { const d = WEAPONS[id], v = steady(d) * pveMul(d); expect(v, id).toBeGreaterThan(185); expect(v, id).toBeLessThan(235); }
  });
});
