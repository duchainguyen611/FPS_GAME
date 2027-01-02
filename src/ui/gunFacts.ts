import { BUY_ITEMS } from '../game/economy';
import { computeDamage, MELEE, type HitGroup } from '../game/damage';
import { GRENADE_RULES } from '../game/grenadePhysics';
import { LEVELS } from '../game/gunGame';
import { rigOf } from '../game/gunRigs';
import { INFECTION } from '../game/infection/config';
import { TDM } from '../game/teamDeathmatch';
import { GIFTS } from '../game/vucDa/an';
import { BOSS_RULES, pveMul, RULES } from '../game/vucDa/config';
import { DEFAULT_PISTOL, GRENADES, isGun, suppressorOf, WEAPONS, type WeaponDef, type WeaponId } from '../game/weapons';
import type { ShopList } from './gunShop';
import { GUN_TABS, listsOf } from './gunTabs';

/**
 * Số liệu cho màn "Bộ sưu tập" (docs/SANH_GAME.md): chỉ tính toán, không đụng tới giao diện. Mọi con số lấy từ WEAPONS và từ hằng số, hàm tính
 * sát thương mà trận đấu đang dùng, nên chỉnh cân bằng ở đó thì bảng tự đổi theo.
 */

/** Ba hệ số trận đấu viết thẳng trong mã (vucDa/mobs.ts `mul`, vucDa/mode.ts `stab`, game.ts `detonate`); test gunFacts so với đúng các hàm đó. */
const HEAD_ON_MOB = 1.5, STAB_ON_MOB = 2.2, HE_ARMOR_PEN = 0.575;
const HUMAN_HP = 100, ARMOR = 100;

const defs = Object.values(WEAPONS);
/** Mọi khẩu súng của game, kể cả súng lò rèn. */
export const GUNS: readonly WeaponDef[] = defs.filter(isGun);
/** Danh sách bên trái: các loại súng như ở cửa hàng, súng lò rèn của Vượt ải, rồi dao và lựu đạn. */
export const GALLERY_LISTS: readonly ShopList[] = [
  ...listsOf(GUN_TABS),
  { name: 'Súng lò rèn', items: GUNS.filter((d) => d.forge).map((d) => d.id) },
  { name: 'Dao, lựu đạn', items: ['dao', ...GRENADES] },
];
/** Tên loại của một món, đúng tên nhóm đang chứa nó. */
export const groupOf = (id: WeaponId) => GALLERY_LISTS.find((l) => l.items.includes(id))?.name ?? '';
/** Vào Khởi động bắn thử được không. */
export const canTry = (id: WeaponId) => isGun(WEAPONS[id]) && !WEAPONS[id].forge;

/** Số kiểu Việt Nam: 1.234,5. */
export const vi = (v: number, digits = 0) => v.toLocaleString('vi-VN', { maximumFractionDigits: digits });
const secs = (v: number) => `${vi(v, 2)} giây`;

// ───────────────────────── Sát thương ─────────────────────────

export const ZONES: readonly HitGroup[] = ['head', 'chest', 'stomach', 'legs'];
const ZONE_NAMES = ['Đầu', 'Ngực', 'Bụng', 'Chân'];

/** Một phát trúng hết (súng săn: mọi viên bi) vào người còn đủ máu ở khoảng cách `distance`: máu mất ở phát đầu, và số phát để hạ. */
export function onHuman(def: WeaponDef, group: HitGroup, armored: boolean, distance = 0): { dmg: number; shots: number } {
  let hp = HUMAN_HP, armor = armored ? ARMOR : 0, first = 0, shots = 0;
  while (hp > 0 && shots < 200) {
    shots++;
    for (let i = 0; i < (def.pellets ?? 1); i++) {
      const r = computeDamage({ base: def.damage, armorPen: def.armorPen, rangeMod: def.rangeMod, distance, group, armor, helmet: armor > 0 });
      hp -= r.health; armor = Math.max(0, armor - r.armor);
      if (shots === 1) first += r.health;
    }
    if (!first) break;
  }
  return { dmg: first, shots };
}
/** Một phát trúng hết vào quái vật Đại Dịch lúc đầu vòng, chưa cộng phần súng mạnh lên theo số người nhiễm (InfectionMode.damage). */
export function onZombie(def: WeaponDef, group: HitGroup, base = def.damage): number {
  const mul = def.kind === 'grenade' ? INFECTION.grenadeVsZombie : def.kind === 'knife' ? INFECTION.knifeVsZombie : INFECTION.gunVsZombie * (def.monster ?? 1);
  const hit = computeDamage({ base, armorPen: def.armorPen, rangeMod: def.rangeMod, distance: 0, group, armor: 0, helmet: false }).health;
  return Math.max(1, Math.round(hit * mul)) * (def.pellets ?? 1);
}
/** Một phát trúng hết ở Vượt ải khi chưa có ấn nào (VucDaMode.shot): quái thường, và boss theo từng chặng. */
export function onVuotAi(def: WeaponDef): { head: number; body: number; weak: number[]; dull: number } {
  const shot = def.damage * pveMul(def) * (def.pellets ?? 1), lens = def.id === 'forge_ray' ? GIFTS.forge_ray.p.weak : 1;
  return { head: shot * HEAD_ON_MOB, body: shot, weak: BOSS_RULES.spot.map((k) => shot * k * lens), dull: shot * BOSS_RULES.dull };
}

/** `sub`: chữ nhỏ dưới con số; `span`: chiếm mấy cột. */
export interface DamageCell { value: string; sub?: string; span?: number }
export interface DamageSection { title: string; rows: { label: string; cells: DamageCell[] }[]; note?: string }
export interface DamageTable { cols: string[]; sections: DamageSection[] }

const cell = (v: number, sub?: string, span?: number): DamageCell => ({ value: vi(v), sub, span });
const NONE: DamageCell = { value: '—' };

/** Bảng sát thương của một món: lên người và lên quái vật. */
export function damageTable(def: WeaponDef): DamageTable {
  if (def.kind === 'knife') return knifeTable(def);
  if (def.kind === 'grenade') return grenadeTable(def);
  const human = (armored: boolean) => ZONES.map((z) => { const h = onHuman(def, z, armored); return cell(h.dmg, `${h.shots} phát`); });
  const v = onVuotAi(def), weak = v.weak.map((x) => Math.round(x)), range = `${vi(Math.min(...weak))}–${vi(Math.max(...weak))}`;
  const vuotAi = [
    { label: 'Vượt ải: quái', cells: [cell(v.head, 'đầu', 2), cell(v.body, 'thân', 2)] },
    { label: 'Vượt ải: boss', cells: [{ value: range, sub: 'điểm yếu', span: 2 }, cell(v.dull, 'chỗ khác', 2)] },
  ];
  if (def.forge) return { cols: [], sections: [{ title: 'Lên quái vật', rows: vuotAi }] };
  return {
    cols: ZONE_NAMES,
    sections: [
      { title: 'Lên người', rows: [{ label: 'Không giáp', cells: human(false) }, { label: 'Giáp và mũ', cells: human(true) }] },
      { title: 'Lên quái vật', rows: [{ label: 'Đại Dịch', cells: ZONES.map((z) => cell(onZombie(def, z))) }, ...vuotAi] },
    ],
  };
}
function knifeTable(def: WeaponDef): DamageTable {
  const blows = [def.damage, MELEE.stab, MELEE.back], human = (armored: boolean) => blows.map((base) => {
    const h = onHuman({ ...def, damage: base }, 'chest', armored);
    return base === MELEE.back ? { value: 'Chết ngay' } : cell(h.dmg, `${h.shots} nhát`);
  });
  const mob = def.damage * pveMul(def), boss = mob * BOSS_RULES.dull;   // dao không tính đầu hay điểm yếu ở Vượt ải
  return {
    cols: ['Chém', 'Đâm', 'Sau lưng'],
    sections: [
      { title: 'Lên người', rows: [{ label: 'Không giáp', cells: human(false) }, { label: 'Giáp', cells: human(true) }] },
      {
        title: 'Lên quái vật', note: `Đại Dịch: quái nhấp nháy đỏ (còn ${vi(INFECTION.knifeFinish)} máu) thì một nhát là chết hẳn.`,
        rows: [
          { label: 'Đại Dịch', cells: blows.map((b) => cell(onZombie(def, 'chest', b))) },
          { label: 'Vượt ải: quái', cells: [cell(mob), cell(mob * STAB_ON_MOB), NONE] },
          { label: 'Vượt ải: boss', cells: [cell(boss), cell(boss * STAB_ON_MOB), NONE] },
        ],
      },
    ],
  };
}
function grenadeTable(def: WeaponDef): DamageTable {
  const G = GRENADE_RULES;
  if (def.id === 'luuNo') {
    const human = (armor: number) => cell(computeDamage({ base: G.heDamage, armorPen: HE_ARMOR_PEN, rangeMod: 1, distance: 0, group: 'chest', armor, helmet: false }).health);
    return {
      cols: ['Sát tâm nổ'],
      sections: [
        { title: 'Lên người', rows: [{ label: 'Không giáp', cells: [human(0)] }, { label: 'Có giáp', cells: [human(ARMOR)] }] },
        { title: 'Lên quái vật', rows: [{ label: 'Đại Dịch', cells: [cell(onZombie(def, 'chest', G.heDamage))] }, { label: 'Vượt ải', cells: [cell(RULES.nade.damage)] }] },
      ],
    };
  }
  if (def.id === 'luuChay') return {
    cols: ['Mỗi giây'],
    sections: [
      { title: 'Lên người', rows: [{ label: 'Đứng trong lửa', cells: [cell(G.fireDps)] }] },
      { title: 'Lên quái vật', rows: [{ label: 'Đại Dịch', cells: [cell(G.fireDps * INFECTION.grenadeVsZombie)] }] },
    ],
  };
  if (def.id === 'luuMoi') return { cols: ['Sát tâm nổ'], sections: [{ title: 'Lên người', rows: [{ label: 'Lúc tự nổ', cells: [cell(G.decoyDamage)] }] }] };
  return { cols: [], sections: [] };
}

/** Sát thương vào ngực người không giáp theo khoảng cách; null: đạn không bay tới. Súng lò rèn tính phần còn lại so với lúc sát mục tiêu. */
export const DISTANCES = [10, 20, 30, 50] as const;
export function falloff(def: WeaponDef): { at: number; dmg: number | null; keep: number }[] {
  const near = onHuman(def, 'chest', false).dmg;
  return DISTANCES.map((at) => { const dmg = at > def.range ? null : onHuman(def, 'chest', false, at).dmg; return { at, dmg, keep: near && dmg ? dmg / near : 0 }; });
}

// ───────────────────────── So với các súng khác ─────────────────────────

/** Tổng độ nảy nòng của mười phát đầu (độ). */
const climb = (d: WeaponDef) => d.pattern[Math.min(9, d.pattern.length - 1)][1];
const volley = (d: WeaponDef) => d.damage * (d.pellets ?? 1);
const BARS: { name: string; of: (d: WeaponDef) => number; text: (d: WeaponDef) => string }[] = [
  { name: 'Sát thương', of: volley, text: (d) => (d.pellets ? `${d.pellets} × ${vi(d.damage)}` : vi(d.damage)) },
  { name: 'Sát thương/giây', of: (d) => (volley(d) * d.rpm) / 60, text: (d) => vi((volley(d) * d.rpm) / 60) },
  { name: 'Tốc độ bắn', of: (d) => d.rpm, text: (d) => `${vi(d.rpm)} phát/phút` },
  { name: 'Băng đạn', of: (d) => d.mag, text: (d) => `${vi(d.mag)} viên` },
  { name: 'Độ giật', of: climb, text: (d) => `${vi(climb(d), 1)}°` },
  { name: 'Tốc độ chạy', of: (d) => d.speed, text: (d) => `${vi(d.speed, 2)} m/giây` },
];
export interface StatBar { name: string; text: string; /** 0..1: thứ hạng của con số này trong mọi khẩu súng. */ rank: number }
/** Các chỉ số chính; thanh dài hay ngắn là thứ hạng so với mọi súng (thanh đầy: lớn nhất), để vài khẩu quá lệch không làm các khẩu khác trông như bằng không. */
export function statBars(def: WeaponDef): StatBar[] {
  return BARS.map((b) => {
    const v = b.of(def), below = GUNS.filter((d) => b.of(d) < v).length, same = GUNS.filter((d) => b.of(d) === v).length;
    return { name: b.name, text: b.text(def), rank: same === GUNS.length ? 1 : Math.min(1, (below + (below + same === GUNS.length ? same : same / 2)) / GUNS.length) };
  });
}

// ───────────────────────── Thông số khác ─────────────────────────

const SHOWN_SPREAD = 20;
/** Đạn lệch xa nhất bao nhiêu cm ở 20 m, chưa tính phần cộng dồn khi xả đạn. */
export function spreadAt20(def: WeaponDef): { name: string; cm: number }[] {
  const cm = (deg: number) => Math.tan(((deg + (def.pelletSpread ?? 0)) * Math.PI) / 180) * SHOWN_SPREAD * 100;
  const rows = [{ name: 'Đứng', cm: cm(def.spreadStand) }, { name: 'Ngồi', cm: cm(def.spreadCrouch) }, { name: 'Chạy', cm: cm(def.spreadStand + def.spreadMove) }];
  return def.scope ? [{ name: 'Ngắm', cm: cm(def.scope.spread) }, ...rows] : rows;
}
export const length = (cm: number) => (cm >= 100 ? `${vi(cm / 100, 1)} m` : `${vi(cm, cm < 10 ? 1 : 0)} cm`);

/** Đường tâm ngắm chạy khi giữ cò (tối đa 30 phát), đã co vào khung `w` × `h`; phát đầu ở đáy, sang phải là phải, đi lên là nảy lên. */
export function recoilPath(def: WeaponDef, w: number, h: number, pad = 6): [number, number][] {
  const pts: [number, number][] = [[0, 0], ...def.pattern.slice(0, 29)];
  const xs = pts.map((p) => p[0]), top = Math.max(...pts.map((p) => p[1]), 0.01), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const k = Math.min((w - pad * 2) / Math.max(x1 - x0, 0.01), (h - pad * 2) / top), mid = (x0 + x1) / 2;
  return pts.map(([x, y]) => [w / 2 + (x - mid) * k, h - pad - y * k]);
}

export interface Fact { name: string; value: string }
/** Bảng thông số nhỏ. Giá, phe và tiền thưởng chỉ có ở súng bán trong Đặt bom. */
export function facts(def: WeaponDef): Fact[] {
  const G = GRENADE_RULES, out: Fact[] = [], add = (name: string, value: string) => out.push({ name, value });
  if (def.kind === 'grenade') {
    if (def.id === 'luuNo') { add('Bán kính nổ', `${vi(G.heRadius, 1)} m`); add('Bán kính ở Vượt ải', `${vi(RULES.nade.radius, 1)} m`); }
    if (def.id === 'luuKhoi') { add('Che khuất', secs(G.smokeDuration)); add('Bán kính khói', `${vi(G.smokeRadius, 1)} m`); }
    if (def.id === 'luuChay') { add('Cháy trong', secs(G.fireDuration)); add('Bán kính lửa', `${vi(G.fireRadius, 1)} m`); }
    if (def.id === 'luuChop') add('Nổ sau', secs(G.fuse));
    if (def.id === 'luuMoi') { add('Giả tiếng súng', secs(G.decoyDuration)); add('Bán kính tự nổ', `${vi(G.decoyRadius, 1)} m`); }
  } else if (def.kind === 'knife') {
    add('Tầm chém', `${vi(def.range, 1)} m`); add('Tầm đâm', `${vi(MELEE.stabRange, 1)} m`); add('Rút dao', secs(def.drawTime)); add('Tốc độ chạy', `${vi(def.speed, 2)} m/giây`);
  } else {
    add('Đạn', `${vi(def.mag)} / ${vi(def.reserve)}`);
    add('Nạp đạn', def.shellReload ? `${vi(def.reloadTime, 2)} giây/viên` : secs(def.reloadTime));
    add('Rút súng', secs(def.drawTime));
    if (!def.forge) add('Xuyên giáp', `${vi(def.armorPen * 100, 1)}%`);
    add('Xuyên vật mỏng', def.penetration >= 2 ? 'Mạnh' : def.penetration > 0 ? 'Vừa' : 'Không');
    add('Tầm bắn', `${vi(def.range)} m`);
  }
  const item = BUY_ITEMS.find((i) => i.id === def.id);
  if (item) {
    add('Giá', `${vi(def.price)}$`);
    add('Phe', { both: 'Cả hai', attack: 'Tấn công', defend: 'Phòng thủ' }[item.side]);
  }
  if ((item || def.kind === 'knife') && def.kind !== 'grenade') add('Thưởng hạ địch', `${vi(def.killReward)}$`);
  return out;
}

/** Nét riêng của món, mỗi dòng một ý ngắn. */
export function traits(def: WeaponDef): string[] {
  const out: string[] = [], R = GRENADE_RULES;
  if (def.forge) {   // lời của chính ấn, bỏ phần mở đầu "Thêm một súng chính, bấm 1 để đổi qua lại:"
    const say = GIFTS[def.id].effect.split(': ').slice(1).join(': ');
    return [say.charAt(0).toUpperCase() + say.slice(1).replace(/\.$/, '')];
  }
  if (def.kind === 'knife') return ['Chuột trái chém, chuột phải đâm', 'Chém sau lưng là hạ ngay'];
  if (def.id === 'luuChop') return ['Làm chói mắt ai nhìn thấy nó nổ'];
  if (def.id === 'luuMoi') return ['Phát tiếng của khẩu mạnh nhất đang mang'];
  if (def.id === 'luuKhoi') return ['Che tầm nhìn cả hai phe'];
  if (def.id === 'luuChay') return [`Tự nổ nếu bay quá ${vi(R.molotovAirTime, 1)} giây`];
  if (def.kind === 'grenade') return ['Chạm đất rồi mới nổ'];
  if (rigOf(def.id) === 'dual_berettas') out.push('Mỗi tay một khẩu');
  if (def.pellets) out.push(`Mỗi phát ${def.pellets} viên bi`);
  if (def.shellReload) out.push('Nạp từng viên, bắn được giữa chừng');
  if (def.scope) {
    const n = def.scope.fov.length;
    out.push(def.scope.sight === 'dot' ? 'Kính điểm đỏ' : def.scope.sight === 'iron' ? 'Ngắm qua thước ngắm' : n > 1 ? `Ống ngắm ${n} nấc` : 'Ống ngắm');
  }
  if (suppressorOf(def.id)) out.push('Giảm thanh, tháo lắp bằng chuột phải');
  else if (def.sound === 'silenced') out.push('Tiếng súng nhỏ');
  if (def.burst) out.push('Chuột phải: bắn loạt 3 viên');
  if (def.fan) out.push(`Giữ chuột phải: bắn nhanh ${vi(def.fan.rpm)} phát/phút`);
  if (def.spinUp) out.push(def.spinUp.hold ? `Quay nòng ${vi(def.spinUp.time, 1)} giây rồi mới bắn` : `Bắn nhanh dần, từ ${vi(def.spinUp.rpmStart)} phát/phút`);
  if (def.wallPierce) out.push(`Xuyên tường dày ${vi(def.wallPierce, 2)} m`);
  if (def.arc) out.push(`Điện nảy sang ${def.arc.count} quái đứng gần`);
  if (def.monster) out.push(def.monster > 1 ? `Bắn quái mạnh thêm ${vi((def.monster - 1) * 100)}%` : `Bắn quái yếu đi ${vi((1 - def.monster) * 100)}%`);
  if (!def.automatic && !def.pellets) out.push('Bắn từng phát');
  return out;
}

/** Các chế độ có món này. */
export function modesOf(id: WeaponId): string[] {
  const def = WEAPONS[id], shop = isGun(def) && !def.forge, own = Object.values(DEFAULT_PISTOL) as WeaponId[];
  if (def.forge) return ['Vượt ải'];
  if (def.kind === 'knife') return ['mọi chế độ'];
  const level = LEVELS.find((l) => l.weapons.includes(id)), nade = def.kind === 'grenade';
  const has: [string, boolean][] = [
    ['Đặt lõi', BUY_ITEMS.some((i) => i.id === id) || own.includes(id)],
    ['Tử chiến', shop || nade],
    ['Vua súng', !!level],
    ['Đấu đội', nade ? (TDM.grenades as WeaponId[]).includes(id) : !!level && TDM.gunGroups.includes(level.id)],
    ['Đại Dịch', shop || (nade && !(INFECTION.bannedGrenades as WeaponId[]).includes(id))],
    ['Vượt ải', shop || id === 'luuNo'],
  ];
  return has.filter(([, on]) => on).map(([n]) => n);
}
