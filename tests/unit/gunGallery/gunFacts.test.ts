import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { Character } from '../../../src/game/character';
import type { HitGroup } from '../../../src/game/damage';
import { checkBuy, type Buyer } from '../../../src/game/economy';
import { Game } from '../../../src/game/game';
import { isFunGun } from '../../../src/game/gunRigs';
import { InfectionMode } from '../../../src/game/infection/mode';
import { Match } from '../../../src/game/match';
import { Beast } from '../../../src/game/vucDa/beast';
import { VucDaMode } from '../../../src/game/vucDa/mode';
import { Mobs } from '../../../src/game/vucDa/mobs';
import { MOB_KINDS } from '../../../src/game/vucDa/config';
import { WEAPONS, type WeaponDef, type WeaponId } from '../../../src/game/weapons';
import {
  canTry, damageTable, facts, falloff, GALLERY_LISTS, groupOf, GUNS, modesOf, onHuman, onVuotAi, onZombie, recoilPath, spreadAt20, statBars, traits, ZONES,
} from '../../../src/ui/gunFacts';

type Any = Record<string, any>;

/** Trận người đấu người với đúng hàm trừ máu của game, phần hiển thị thay bằng hàm rỗng. */
function fight(armored: boolean) {
  const g = Object.create(Game.prototype) as Any, kills: Character[] = [];
  const man = (id: number, team: 'blue' | 'orange') => {
    const c = new Character(`c${id}`, team, false, id);
    c.prepareRound(team === 'blue' ? 'defend' : 'attack', false);
    c.armor = armored ? 100 : 0; c.helmet = armored; c.spawnProtectedUntil = 0;
    return c;
  };
  Object.assign(g, {
    time: 50, boxes: [], match: new Match('attack'), settings: { ff: 'off' }, inf: null, sounds: [], ui() {}, presentDetonate() {}, guessFrom: () => null,
    brains: { blue: { report() {}, nadeResult() {} }, orange: { report() {}, nadeResult() {} } }, kill(_a: Character, v: Character) { v.alive = false; kills.push(v); },
  });
  const a = man(1, 'blue'), v = man(2, 'orange');
  g.chars = [a, v];
  return { g, a, v, kills };
}
/** Bắn từng phát trúng hết: máu mất ở phát đầu (đo trên người nhiều máu để mọi viên bi đều được tính) và số phát để hạ người 100 máu. */
function shootDown(def: WeaponDef, group: HitGroup, armored: boolean) {
  const volley = (f: ReturnType<typeof fight>) => { for (let i = 0; i < (def.pellets ?? 1); i++) f.g.applyDamage(f.a, f.v, def, def.damage, def.armorPen, group, 0); };
  const tough = fight(armored), f = fight(armored);
  tough.v.health = 1e6; volley(tough);
  let shots = 0;
  while (!f.kills.length && shots < 200) { shots++; volley(f); }
  return { dmg: 1e6 - tough.v.health, shots };
}
/** Sát thương một phát ở Đại Dịch, lấy ở cửa vào của hàm trừ máu quái vật. */
function zombieHit(def: WeaponDef, group: HitGroup, base = def.damage, raw = false) {
  let total = 0;
  const m = Object.assign(Object.create(InfectionMode.prototype), {
    rules: { combat: true, gunBuff: 1 }, g: { time: 50 }, isZombie: () => true, isHuman: () => true, finishable: () => false,
    hurtZombie: (_a: unknown, _v: unknown, dmg: number) => { total += Math.max(1, Math.round(dmg)); },
  }) as Any;
  for (let i = 0; i < (def.pellets ?? 1); i++) m.damage({}, { alive: true, health: 1e6, isSpawnProtected: () => false }, def, base, def.armorPen, group, 0, raw);
  return total;
}
/** Sát thương một phát ở Vượt ải khi chưa có ấn nào, qua đúng `shot` / `stab` của chế độ và hệ số vùng trúng của quái, boss. */
function vuotAi(def: WeaponDef, kind: 'mob' | 'boss', part: string, how: 'shot' | 'stab' | 'heavy' = 'shot', phase = 0) {
  let total = 0;
  const mob = { id: 1, kind: MOB_KINDS[0], x: 0, y: 0, z: 0, yaw: 0, state: 'walk', shield: -1, hp: 1e9, max: 1e9 }, slot = { score: { damage: 0 }, tally: { core: 0, cuts: 0 } };
  const ref = { kind, id: 1, part, t: 0, impact: { x: 0, y: 0, z: 0, head: false, rank: 'mob' } };
  const lens = (_s: unknown, r: Any, d: WeaponDef) => (d.id === 'forge_ray' && r.kind === 'boss' && r.part === 'weak' ? 1.35 : 1);
  const boss = Object.assign(Object.create(Beast.prototype), { weak: { x: 0 }, phase, hp: 1e9, hurt: (d: number) => { total += d; return d; }, x: 0, y: 0, z: 0 });
  const m = Object.assign(Object.create(VucDaMode.prototype), {
    run: { seals: 0 }, quest: { power: 1 }, slot: () => slot, gifts: { gunMul: lens, power: () => 1, hit() {} }, host: { boxes: [], vucHit() {} }, boss, trace: () => ref,
    mobs: { get: () => mob, mul: (o: Any, p: string, d: { x: number; z: number }) => Mobs.prototype.mul.call({ m: { time: 0 } } as never, o as never, p, d), hurt: (_o: unknown, d: number) => { total += d; return { real: d, cut: false }; } },
  }) as Any;
  const who = { human: true, id: 0, damageDealt: 0, kills: 0, roundKills: 0, slots: { knife: { def } } };
  if (how !== 'shot') m.stab(who, new Vector3(), new Vector3(0, 0, -1), 2, how === 'heavy');
  else for (let i = 0; i < (def.pellets ?? 1); i++) m.shot(who, ref, def, 1, { x: 0, z: -1 });
  return total;
}

const buyer: Buyer = { money: 99999, side: 'attack', armor: 0, helmet: false, kit: false, grenades: [], primaryId: null, secondaryId: null };
const sold = GUNS.filter((d) => !d.forge);

describe('danh sách bộ sưu tập', () => {
  it('có đủ mọi khẩu súng của game, mỗi khẩu đúng một lần', () => {
    const ids = GALLERY_LISTS.flatMap((l) => l.items), guns = (Object.keys(WEAPONS) as WeaponId[]).filter((id) => ['primary', 'secondary'].includes(WEAPONS[id].slot));
    expect(new Set(ids).size).toBe(ids.length);
    expect(guns.filter((id) => !ids.includes(id))).toEqual([]);
    expect(ids.filter((id) => !guns.includes(id))).toEqual(['dao', 'luuNo', 'luuChop', 'luuKhoi', 'luuChay', 'luuMoi']);
    expect(guns.length).toBeGreaterThanOrEqual(56);
  });
  it('súng lò rèn nằm riêng một nhóm và không bắn thử được', () => {
    const forged = GUNS.filter((d) => d.forge);
    expect(forged.length).toBe(5);
    for (const d of forged) { expect(groupOf(d.id)).toBe('Súng lò rèn'); expect(canTry(d.id)).toBe(false); expect(modesOf(d.id)).toEqual(['Vượt ải']); }
    expect(canTry('dao')).toBe(false);
    for (const d of sold) expect(canTry(d.id)).toBe(true);
  });
});

describe('sát thương lên người khớp với hàm trừ máu của trận đấu', () => {
  for (const armored of [false, true]) it(armored ? 'đủ giáp và mũ' : 'không giáp', () => {
    for (const d of sold) for (const z of ZONES) expect([d.id, z, onHuman(d, z, armored)]).toEqual([d.id, z, shootDown(d, z, armored)]);
  });
  it('dao: chém, đâm, sau lưng', () => {
    const d = WEAPONS.dao, rows = damageTable(d).sections[0].rows;
    for (const [i, armored] of [false, true].entries()) for (const [k, base] of [40, 65].entries()) {
      const real = shootDown({ ...d, damage: base }, 'chest', armored);
      expect(rows[i].cells[k]).toMatchObject({ value: String(real.dmg), sub: `${real.shots} nhát` });
    }
    expect(shootDown({ ...d, damage: 300 }, 'legs', true).shots).toBe(1);
  });
  it('lựu nổ ngay sát người', () => {
    const [bare, vest] = damageTable(WEAPONS.luuNo).sections[0].rows.map((r) => Number(r.cells[0].value));
    for (const [armored, shown] of [[false, bare], [true, vest]] as const) {
      const { g, a, v } = fight(armored);
      a.pos.set(500, 0, 0);
      g.onDetonate('luuNo', new Vector3(v.pos.x, v.pos.y + v.height() * 0.6 - 0.3, v.pos.z), a, false);
      expect(100 - v.health).toBe(shown);
    }
  });
});

describe('sát thương lên quái vật khớp với hai chế độ', () => {
  it('Đại Dịch: mọi khẩu, mọi vùng', () => {
    for (const d of sold) for (const z of ZONES) expect([d.id, z, onZombie(d, z)]).toEqual([d.id, z, zombieHit(d, z)]);
  });
  it('Đại Dịch: dao và lựu', () => {
    const shown = (id: WeaponId, row = 0) => damageTable(WEAPONS[id]).sections[1].rows[row].cells.map((c) => Number(c.value.replace(/\./g, '')));
    expect(shown('dao')).toEqual([40, 65, 300].map((b) => zombieHit(WEAPONS.dao, 'chest', b)));
    expect(shown('luuNo')).toEqual([zombieHit(WEAPONS.luuNo, 'chest', 98)]);
    expect(shown('luuChay')).toEqual([zombieHit(WEAPONS.luuChay, 'legs', 40, true)]);
  });
  it('Vượt ải: quái thường và boss, kể cả súng lò rèn', () => {
    for (const d of GUNS) {
      const v = onVuotAi(d);
      expect(v.head, d.id).toBeCloseTo(vuotAi(d, 'mob', 'head'), 3);
      expect(v.body, d.id).toBeCloseTo(vuotAi(d, 'mob', 'body'), 3);
      expect(v.dull, d.id).toBeCloseTo(vuotAi(d, 'boss', 'body'), 3);
      v.weak.forEach((w, phase) => expect(w, d.id).toBeCloseTo(vuotAi(d, 'boss', 'weak', 'shot', phase), 3));
    }
  });
  it('Vượt ải: chém và đâm', () => {
    const d = WEAPONS.dao, [, mob, boss] = damageTable(d).sections[1].rows.map((r) => r.cells.slice(0, 2).map((c) => Number(c.value)));
    expect(mob).toEqual((['stab', 'heavy'] as const).map((h) => Math.round(vuotAi(d, 'mob', 'body', h))));
    expect(boss).toEqual((['stab', 'heavy'] as const).map((h) => Math.round(vuotAi(d, 'boss', 'body', h))));
  });
});

describe('các số còn lại', () => {
  it('sát thương giảm dần theo khoảng cách và hết tầm thì không có', () => {
    for (const d of GUNS) { const v = falloff(d).map((x) => x.dmg ?? -1); expect(v, d.id).toEqual([...v].sort((a, b) => b - a)); }
    expect(falloff(WEAPONS.sawedoff).at(-1)!.dmg).toBeNull();
  });
  it('thanh so sánh: khẩu lớn nhất đầy thanh, mọi khẩu nằm trong 0..1', () => {
    const all = GUNS.map((d) => statBars(d));
    all[0].forEach((b, i) => { const r = all.map((x) => x[i].rank); expect(Math.max(...r), b.name).toBeCloseTo(1, 5); expect(Math.min(...r)).toBeGreaterThanOrEqual(0); });
  });
  it('đường giật nằm trọn trong khung và bắt đầu ở đáy', () => {
    for (const d of GUNS) for (const [x, y] of recoilPath(d, 120, 150)) { expect(x).toBeGreaterThanOrEqual(5.9); expect(x).toBeLessThanOrEqual(114.1); expect(y).toBeGreaterThanOrEqual(5.9); expect(y).toBeLessThanOrEqual(144.1); }
    expect(recoilPath(WEAPONS.ak47, 120, 150)[0][1]).toBeCloseTo(144, 5);
  });
  it('chỉ súng bán trong Đặt lõi mới có giá, phe và chế độ Đặt lõi', () => {
    for (const d of sold) {
      const names = facts(d).map((f) => f.name), modes = modesOf(d.id), normal = checkBuy(d.id, buyer).reason === undefined || checkBuy(d.id, { ...buyer, side: 'defend' }).reason === undefined;
      expect(names.includes('Giá'), d.id).toBe(normal);
      expect(names.includes('Phe'), d.id).toBe(normal);
      expect(modes.includes('Đặt lõi'), d.id).toBe(normal);
      expect(modes.length, d.id).toBe(normal ? 6 : 5);
      if (isFunGun(d.id)) expect(normal, d.id).toBe(false);
    }
  });
  it('chữ hiện ra không để lộ tên súng ngoài đời', () => {
    const real = /\b(ak|m4|awp|aug|famas|galil|mp[579]|ump|p90|glock|usp|deagle|desert|eagle|nova|xm|mag|bizon|barrett|kar98|scar|kriss|vector|thompson|gatling|tesla|rpk|negev|m249|tec|cz|beretta|p2000|p250)/i;
    for (const l of GALLERY_LISTS) for (const id of l.items) {
      const d = WEAPONS[id], text = [d.name, l.name, ...traits(d), ...modesOf(id), ...facts(d).flatMap((f) => [f.name, f.value]), ...spreadAt20(d).map((s) => s.name)].join(' ');
      expect(text, id).not.toMatch(real);
    }
  });
});
