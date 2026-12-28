import { lineOfSight, raycastWorld } from '../../world/collision';
import { magOf, type Character } from '../character';
import type { WeaponDef } from '../weapons';
import { BOSSES, MOBS, RULES } from './config';
import RW from './data/rewards.json';
import type { Mob } from './mobs';
import type { Slot, UnitRef, VucDaMode } from './mode';
import { BOSS_IDS } from './zodiac';
import { dist, fwd, inside, yawTo } from './strikes';

/**
 * 48 bảo vật của Vượt ải (Phan_Thuong.md): món tự chạy giữ đến hết lượt, món bấm phím mang nhiều nhất 4 (người dùng 2026-12-28), số liệu đọc từ data/rewards.json.
 * Món có trigger `manual…` bấm phím của ô (E, Q, C, X) để dùng; các món khác tự chạy. Đòn do bảo vật sinh ra không kích hoạt thêm bảo vật.
 */
export type GiftGroup = 'counter' | 'weapon' | 'support' | 'relic';
export interface Gift { id: string; group: GiftGroup; name: string; effect: string; trigger: string; manual: boolean; p: Record<string, number>; bot: string }
interface RawGift { id: string; name: string; effect: string; trigger: string; params: Record<string, number>; bot: string }
/** Lời của 12 món khắc chế (cột "Hiệu lực trong tầng"). */
const COUNTER_TEXT: Record<string, string> = {
  ty_rat: 'Thấy đường đào của Tý sớm hơn 1 giây.', suu: 'Giảm 60% quãng bị Sửu đẩy lùi.', dan: 'Giảm 25% sát thương cú vồ.', mao: 'Bắn trúng thân thật thì thấy viền nó thêm 2 giây.', hac_long_dia_tam: 'Chốt tời chỉ còn 1,3 giây thay vì 2.', ti_snake: 'Giảm 40% sát thương độc.',
  ngo: 'Giảm 40% sát thương lửa.', mui: 'Không trượt trên băng.', than: 'Giảm 60% quãng bị Thân kéo.', dau: 'Giảm 25% sát thương lông bay.', tuat: 'Giảm 35% sát thương điện.', thiet_giac: 'Giảm 30% sát thương cú húc.',
};
/** Súng trường trong game không có chế độ ngắm riêng, nên Ống Ngắm Sương Mai tính bằng quãng ghìm súng yên. */
const TEXT: Record<string, string> = { fog_scope: 'Ghìm súng yên 0,7 giây (không bắn, không chạy): phát kế tiếp ở cự ly từ 14 m gây thêm 20% lên thân địch, không cộng vào điểm yếu Boss.', monkey_hook: 'Lấy đạn từ thùng cách tới 9 m nếu nhìn thấy thùng, thời gian chờ thùng còn 25 giây.' };
const of = (group: GiftGroup) => (g: RawGift): Gift => ({ id: g.id, group, name: g.name.replace(/^.* · /, ''), effect: TEXT[g.id] ?? g.effect, trigger: g.trigger, manual: g.trigger.startsWith('manual'), p: g.params, bot: g.bot });
export const GIFTS: Record<string, Gift> = Object.fromEntries([
  ...BOSS_IDS.map((b) => { const { id, name, tag, ...p } = RW.counters[b] as { id: string; name: string; tag: string }; return { id, group: 'counter' as const, name, effect: COUNTER_TEXT[b], trigger: tag, manual: false, p: p as Record<string, number>, bot: `Hợp khi sắp gặp ${BOSSES[b].sign}.` }; }),
  ...(RW.weapons as unknown as RawGift[]).map(of('weapon')), ...(RW.support as unknown as RawGift[]).map(of('support')), ...BOSS_IDS.map((b) => of('relic')(RW.relics[b] as unknown as RawGift)),
].map((g) => [g.id, g]));

/** Kỹ năng bấm phím đang có, theo thứ tự ô E, Q, C, X. */
export const keyed = (s: { took: string[] }): string[] => s.took.filter((id) => GIFTS[id]?.manual);
/** Món giúp sống dai (chặn đòn, hồi máu, né, cứu); các món còn lại, trừ món khắc chế, là món công. */
const GUARD = new Set(['rapid_aid', 'pearl_shield', 'spring_boots', 'med_beacon', 'ward', 'fog_bomb', 'tether', 'field_kit', 'cleanser', 'bull_horn', 'tiger_fang', 'cat_bell', 'dragon_scale', 'snake_shed', 'sun_crest', 'boar_arm']);
/** Sức đội: số món công và món thủ trung bình mỗi người, để địch mạnh lên tương xứng. */
export function might(team: readonly { took: readonly string[] }[]): { attack: number; guard: number } {
  let attack = 0, guard = 0;
  for (const s of team) for (const id of s.took) { const g = GIFTS[id]; if (!g) continue; if (g.group === 'counter') guard += RULES.foe.half; else if (GUARD.has(id)) guard++; else attack++; }
  const n = Math.max(1, team.length);
  return { attack: attack / n, guard: guard / n };
}
/** Số thứ tự cố định của từng món, để gửi qua mạng cho gọn. */
export const GIFT_IDS = Object.keys(GIFTS);

/** Bộ đếm của một món; dữ liệu thuần để lưu lượt. `cd`: hết hồi; `until`: hết hiệu lực; `n`: đếm; `at`: mốc; `used`: đã dùng trong hiệp / pha này. */
export interface GiftState { cd: number; until: number; n: number; at: number; used: boolean; sum: number; mark: number; x: number; z: number; cur: string; re: number }
export const noGift = (): GiftState => ({ cd: 0, until: 0, n: 0, at: 0, used: false, sum: 0, mark: -1, x: 0, z: 0, cur: '', re: 0 });
/** Vùng do bảo vật đặt xuống sân: đèn hồi máu, màn khói lam, vệt lửa. `done`: đã nhận bao nhiêu theo id. */
export interface Field { id: number; k: 'med' | 'smoke' | 'trail'; x: number; z: number; yaw: number; r: number; len: number; until: number; owner: number; done: Record<number, number> }

const FIRE = /^ngo[:_]/, SHOCK = /^tuat[:_]/, POISON = /^ti_snake(:[ACDF]|_)/, POUNCE = new Set(['dan:A', 'dan_n1']), FEATHER = new Set(['dau:A', 'dau:D', 'dau_v1']), CHARGE = new Set(['thiet_giac:A', 'thiet_giac:C', 'thiet_giac_n2']);
const small = (o: Mob) => MOBS[o.kind].size !== 'elite';
const flat = (o: { x: number; z: number }, c: Character) => dist(o, c.pos);

/** Phần chạy của bảo vật; chỉ ở máy chủ phòng. */
export class Gifts {
  constructor(private m: VucDaMode) {}
  has(s: Slot, id: string) { return s.took.includes(id); }
  /** Bộ đếm riêng của món `id`. */
  of(s: Slot, id: string): GiftState { return (s.g[id] ??= noGift()); }
  ready(s: Slot, id: string) { return this.m.time >= (s.g[id]?.cd ?? 0); }
  /** Đang trong hiệu lực của món `id`. */
  private on(s: Slot, id: string) { return this.has(s, id) && this.m.time < this.of(s, id).until; }
  /** Tăng tốc tạm: đang có mức cao hơn thì giữ mức đó. */
  private hasten(s: Slot, mul: number, secs: number) { if (mul >= s.haste.mul || this.m.time >= s.haste.until) s.haste = { mul, until: this.m.time + secs }; }
  private spend(c: Character, s: Slot, id: string, secs = GIFTS[id].p.cd ?? 0) { this.of(s, id).cd = this.m.time + secs; this.m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z }); }
  /** Lá chắn tạm: không cộng dồn, lấy cái lớn hơn. */
  shield(s: Slot, hp: number, secs: number) { if (hp >= s.shield.hp || this.m.time >= s.shield.until) s.shield = { hp, until: this.m.time + secs }; }
  private near(at: { x: number; z: number }, r: number, not?: Mob) { return this.m.mobs.list.filter((o) => o !== not && small(o) && o.lair < 0 && dist(o, at) <= r).sort((a, b) => dist(a, at) - dist(b, at)); }

  /** Vào hiệp mới hoặc pha mới. */
  sectionStart() {
    for (const s of this.m.slots.values()) { for (const g of Object.values(s.g)) g.used = false; if (this.has(s, 'pearl_shield') && s.state === 'up') s.shield = { hp: GIFTS.pearl_shield.p.shield, until: 1e9 }; }
  }

  // ── Bắn ──
  /** Hệ số của phát đang bay tới `ref`. */
  gunMul(c: Character, s: Slot, ref: UnitRef, def: WeaponDef): number {
    const t = this.m.time; let k = 1;
    for (const id of s.took) switch (id) {
      case 'sealbreaker': if (ref.kind === 'boss' && ref.part === 'weak' && def.slot === 'primary') k *= GIFTS[id].p.mult; break;
      case 'guard_round': if (ref.kind === 'mob' && ref.part === 'cut' && def.slot === 'primary') k *= GIFTS[id].p.mult; break;
      case 'fog_scope': if (t !== this.of(s, id).at || ref.part === 'weak' || ref.t < GIFTS[id].p.rangeMin) break; if (this.ready(s, id)) this.spend(c, s, id); k *= GIFTS[id].p.mult; break;
      case 'hot_swap': { const g = this.of(s, id); if (def.slot === 'secondary' && t < g.until && g.n > 0) k *= GIFTS[id].p.mult; break; }
    }
    return k;
  }
  /** Mỗi lần bóp cò (trước khi tính đạn). */
  trigger(c: Character) {
    const s = this.m.slot(c), t = this.m.time;
    if (this.has(s, 'fog_scope')) { const g = this.of(s, 'fog_scope'); g.at = this.ready(s, 'fog_scope') && g.sum >= GIFTS.fog_scope.p.aim ? t : -1; g.sum = 0; }
    if (c.current === 'secondary' && this.on(s, 'hot_swap')) { const g = this.of(s, 'hot_swap'); if (g.n <= 0) g.until = 0; else g.mark = 1; }
  }
  /** Nhịp bắn nhanh hơn bao nhiêu lần. */
  rate(c: Character) { const s = this.m.slot(c); return c.current === 'primary' && this.on(s, 'burst_coil') ? GIFTS.burst_coil.p.rateMul : 1; }
  /** Sau khi một viên trúng: các hiệu ứng nối. `cut`: vừa ngắt chiêu. */
  hit(c: Character, s: Slot, ref: UnitRef, def: WeaponDef, dmg: number, d: { x: number; y?: number; z: number }, o: Mob | null, res: { killed: boolean; cut: boolean }) {
    const primary = def.slot === 'primary';
    if (res.cut && this.has(s, 'hound_coil') && o) this.arc(c, s, o);
    if (o && res.killed && small(o)) this.killed(c, s, o, primary);
    for (const id of s.took) if (GIFTS[id]) this.hitOne(id, c, s, ref, def, dmg, d, o);
  }
  private hitOne(id: string, c: Character, s: Slot, ref: UnitRef, def: WeaponDef, dmg: number, d: { x: number; y?: number; z: number }, o: Mob | null) {
    const m = this.m, t = m.time, g = this.of(s, id), p = GIFTS[id].p, primary = def.slot === 'primary';
    switch (id) {
      case 'echo_shot': {
        if (!o || !small(o) || def.slot !== 'secondary' || ref.part !== 'head' || !this.ready(s, id)) return;
        const v = this.near(o, p.radius, o).find((q) => m.clear(o, q));
        if (v) { this.spend(c, s, id); m.fx({ k: 'arc', x: o.x, y: o.y + 1, z: o.z, tx: v.x, ty: v.y + 1, tz: v.z }); m.direct(c, v, dmg * p.mult); }
        return;
      }
      case 'iron_fan': {
        if (!o || !primary || g.n !== 1 || ref.t > p.range || !this.ready(s, id)) return;
        g.n = 0; this.spend(c, s, id);
        const yaw = yawTo(d.x, d.z), fan = { k: 'fan' as const, x: o.x, z: o.z, yaw, r: p.length, arc: (p.arc * Math.PI) / 180 };
        for (const v of this.near(o, p.length, o).filter((q) => inside(fan, q.x, q.z)).slice(0, p.maxTargets)) m.direct(c, v, p.damage);
        m.fx({ k: 'shards', x: o.x, y: o.y + 1, z: o.z, yaw });
        return;
      }
      case 'thunder_pin': {
        if (!o || MOBS[o.kind].size !== 'mid') { g.n = 0; g.mark = -1; return; }
        if (g.mark !== o.id || t > g.at + p.window) { g.mark = o.id; g.n = 0; g.at = t; g.sum = -1; }
        if (g.sum === t) return;   // cùng một lần bóp cò
        g.sum = t; g.n++;
        if (g.n < p.hits || !this.ready(s, id)) return;
        g.n = 0; this.spend(c, s, id); m.fx({ k: 'arc', x: o.x, y: o.y + 3, z: o.z, tx: o.x, ty: o.y + 0.5, tz: o.z });
        if (o.state === 'wind') m.mobs.interrupt(o);
        m.direct(c, o, p.damage);
        return;
      }
      case 'return_mag': {
        if (!primary || c.current !== 'primary' || !(o || ref.kind === 'boss')) return;
        if (++g.n < p.hits) return;
        g.n = 0; const w = c.weapon, k = Math.min(p.transfer, w.reserve, magOf(w) - w.mag); w.mag += k; w.reserve -= k;
        return;
      }
      case 'line_bore': {
        if (!o || !small(o) || !this.ready(s, id)) return;
        const l = Math.hypot(d.x, d.z) || 1, dir = { x: d.x / l, z: d.z / l };
        const v = this.near(o, p.distance, o).find((q) => { const x = q.x - o.x, z = q.z - o.z, a = x * dir.x + z * dir.z; return a > 0 && Math.abs(x * dir.z - z * dir.x) < MOBS[q.kind].radius + 0.25 && m.clear(o, q); });
        if (v) { g.cd = t + p.cd; m.direct(c, v, dmg * p.mult); m.fx({ k: 'bore', x: o.x, y: o.y + 1, z: o.z, tx: v.x, tz: v.z }); }
        return;
      }
      case 'counter_mao': if (ref.kind === 'boss' && m.boss?.kind === 'mao') g.until = t + p.outlineS; return;
    }
  }
  /** Tự tay hạ một con quái thường. */
  private killed(c: Character, s: Slot, o: Mob, primary: boolean) {
    const t = this.m.time;
    for (const id of s.took) {
      if (!GIFTS[id]) continue;
      const p = GIFTS[id].p;
      if (id === 'burst_coil' && primary && this.ready(s, id)) { this.spend(c, s, id); this.of(s, id).until = t + p.duration; }
      else if (id === 'tiger_fang' && flat(o, c) <= p.distance && this.ready(s, id)) { this.spend(c, s, id); this.m.heal(c, p.heal); this.hasten(s, p.speedMul, p.duration); }
      else if (id === 'rat_coin' && ++this.of(s, id).n >= p.kills && this.ready(s, id)) { this.of(s, id).n = 0; this.spend(c, s, id); this.m.giveAmmo(c, p.reserve); this.m.early = p.preview; }
    }
  }
  private arc(c: Character, s: Slot, o: Mob) {
    const p = GIFTS.hound_coil.p;
    if (!this.ready(s, 'hound_coil')) return;
    const list = this.near(o, p.radius, o).slice(0, p.maxTargets);
    if (!list.length) return;
    this.spend(c, s, 'hound_coil');
    for (const v of list) { this.m.fx({ k: 'arc', x: o.x, y: o.y + 1, z: o.z, tx: v.x, ty: v.y + 1, tz: v.z }); this.m.direct(c, v, p.damage); }
  }
  /** Quả lựu nổ. */
  blast(c: Character, at: { x: number; y: number; z: number }) {
    const s = this.m.slot(c), p = GIFTS.bloom.p;
    if (!this.has(s, 'bloom') || this.of(s, 'bloom').used) return;
    this.of(s, 'bloom').used = true; this.spend(c, s, 'bloom', 0);
    const petals = Array.from({ length: p.petals }, (_, i) => { const a = (i / p.petals) * Math.PI * 2 + 0.6; return { x: at.x + Math.sin(a) * p.offset, z: at.z + Math.cos(a) * p.offset }; });
    for (const q of petals) this.m.fx({ k: 'petal', x: q.x, y: at.y, z: q.z });
    for (const o of [...this.m.mobs.list]) if (small(o) && petals.some((q) => dist(q, o) <= p.radius)) this.m.direct(c, o, p.damage);
  }

  // ── Đỡ đòn ──
  /** Hệ số sát thương nhận vào. */
  armour(c: Character, s: Slot, src: string, mob: boolean): number {
    let k = 1;
    for (const id of s.took) if (GIFTS[id] && this.guards(id, c, s, src, mob)) k *= GIFTS[id].p.damageMul;
    return k;
  }
  /** Món `id` có đỡ đòn `src` không. */
  private guards(id: string, c: Character, s: Slot, src: string, mob: boolean): boolean {
    switch (id) {
      case 'counter_dan': return POUNCE.has(src);
      case 'counter_ti_snake': return POISON.test(src);
      case 'counter_ngo': return FIRE.test(src);
      case 'counter_dau': return FEATHER.has(src);
      case 'counter_tuat': return SHOCK.test(src);
      case 'counter_thiet_giac': return CHARGE.has(src);
      case 'bull_horn': return this.on(s, id);
      case 'tether': { const p = GIFTS.tether.p; return mob && this.m.up().some((o) => o !== c && dist(o.pos, c.pos) >= p.near && dist(o.pos, c.pos) <= p.far); }
    }
    return false;
  }
  /** Quãng bị đẩy / kéo còn lại bao nhiêu phần. */
  shoveMul(s: Slot, kind: 'push' | 'pull') { return kind === 'push' && this.has(s, 'counter_suu') ? GIFTS.counter_suu.p.distanceMul : kind === 'pull' && this.has(s, 'counter_than') ? GIFTS.counter_than.p.forceMul : 1; }
  /** Bùa Bình An và lá chắn đỡ bớt; trả về phần máu thật sự mất. */
  absorb(c: Character, s: Slot, dmg: number): number {
    const p = GIFTS.ward.p, max = this.m.maxHp;
    if (this.has(s, 'ward') && !this.of(s, 'ward').used && c.health - dmg < max * p.threshold) { this.of(s, 'ward').used = true; dmg = Math.max(0, dmg - p.absorb); this.spend(c, s, 'ward', 0); }
    if (this.m.time < s.shield.until && s.shield.hp > 0) { const k = Math.min(s.shield.hp, dmg); s.shield.hp -= k; dmg -= k; if (s.shield.hp <= 0) this.m.fx({ k: 'shieldOut', c: c.id }); }
    return dmg;
  }
  /** Vừa mất `real` máu. */
  hurt(c: Character, s: Slot, real: number) {
    if (this.has(s, 'snake_shed')) { const q = this.of(s, 'snake_shed'); q.until = 0; q.at = this.m.time; }
    if (!this.has(s, 'boar_arm') || !this.ready(s, 'boar_arm')) return;
    const p = GIFTS.boar_arm.p, g = this.of(s, 'boar_arm');
    if ((g.sum += real) < p.damageTaken) return;
    g.sum = 0; this.spend(c, s, 'boar_arm'); this.shield(s, p.shield, p.duration);
    for (const o of this.near(c.pos, p.radius).slice(0, p.maxTargets)) { const d = flat(o, c) || 1; for (let i = 0; i < p.push / 0.25; i++) if (!this.m.mobs.nudge(o, ((o.x - c.pos.x) / d) * 0.25, ((o.z - c.pos.z) / d) * 0.25)) break; }
  }

  // ── Việc trong trận ──
  reviveTime(s: Slot) { return this.has(s, 'rapid_aid') ? GIFTS.rapid_aid.p.seconds : RULES.revive; }
  reviveHp(s: Slot) { return this.has(s, 'rapid_aid') ? GIFTS.rapid_aid.p.hp : RULES.reviveHp; }
  winchTime(s: Slot, base: number) { return this.has(s, 'counter_hac_long_dia_tam') ? GIFTS.counter_hac_long_dia_tam.p.holdS : base; }
  ammoRange(s: Slot) { return this.has(s, 'monkey_hook') ? GIFTS.monkey_hook.p.range : RULES.useRange; }
  ammoCool(s: Slot) { return this.has(s, 'monkey_hook') ? GIFTS.monkey_hook.p.crateCD : RULES.ammo.cooldown; }
  event(k: 'unlockOwner' | 'revive' | 'pickup' | 'machine', c: Character, other?: Character) {
    const m = this.m, s = m.slot(c), mates = (r: number) => m.up().filter((o) => o !== c && dist(o.pos, c.pos) <= r), id = { unlockOwner: 'dragon_scale', revive: 'sun_crest', pickup: 'belt', machine: 'drum' }[k];
    if (!this.has(s, id) || !this.ready(s, id) || (k === 'revive' && !other)) return;
    const p = GIFTS[id].p;
    this.spend(c, s, id);
    if (k === 'unlockOwner') this.shield(s, p.shield, p.duration);
    else if (k === 'revive') { this.shield(s, p.shield, p.duration); this.shield(m.slot(other!), p.shield, p.duration); }
    else if (k === 'pickup') for (const o of mates(p.radius)) m.giveAmmo(o, p.fraction);
    else for (const o of [c, ...mates(p.radius)]) this.hasten(m.slot(o), p.speedMul, p.duration);
  }
  /** Đi nhanh / chậm do bảo vật. */
  speed(s: Slot) { const t = this.m.time; return (t < s.haste.until ? s.haste.mul : 1) * (this.on(s, 'bull_horn') ? GIFTS.bull_horn.p.speedMul : 1); }

  /** Dùng kỹ năng ở ô `k` (0…3 = E, Q, C, X). false: ô trống, đang hồi hoặc chưa dùng được. */
  use(c: Character, k: number): boolean { const s = this.m.slot(c), id = keyed(s)[k]; return !!id && this.useOne(c, s, id); }
  private useOne(c: Character, s: Slot, id: string): boolean {
    const m = this.m, t = m.time, gift = GIFTS[id], g = this.of(s, id);
    if (!this.has(s, id) || !gift.manual || !this.ready(s, id) || !m.standing(c) || !m.fighting || m.scene || m.frozen || s.use || s.heal) return false;
    const p = gift.p;
    switch (gift.id) {
      case 'bull_horn': g.until = t + p.duration; break;
      case 'cat_bell': { const l = this.near(c.pos, p.radius).filter((o) => o.state === 'walk').slice(0, p.maxTargets); m.decoy = { x: c.pos.x, z: c.pos.z, until: t + p.duration, c: c.id }; for (const o of l) { o.fooled = t + p.duration; o.path = null; } break; }
      case 'goat_ice': { const l = this.near(c.pos, p.radius).slice(0, p.maxTargets); if (!l.length) return false; for (const o of l) { o.chill = t + p.duration; o.chillMul = 1 - p.slow; } break; }
      case 'spring_boots': { const v = Math.hypot(c.vel.x, c.vel.z), f = v > 0.8 ? { x: c.vel.x / v, z: c.vel.z / v } : fwd(c.yaw); if (!m.shove(c, f.x, f.z, p.distance, false)) return false; break; }
      case 'med_beacon': m.addField({ k: 'med', x: c.pos.x, z: c.pos.z, r: p.radius, until: t + p.duration, owner: c.id }); break;
      case 'fog_bomb': m.addField({ k: 'smoke', x: c.pos.x, z: c.pos.z, r: p.radius, until: t + p.duration, owner: c.id }); break;
      case 'field_kit': {
        const o = m.up().filter((q) => q !== c && q.health < m.maxHp - 1 && dist(q.pos, c.pos) <= p.range && lineOfSight(m.host.boxes, { x: c.pos.x, y: c.pos.y + 1.3, z: c.pos.z }, { x: q.pos.x, y: q.pos.y + 1.2, z: q.pos.z })).sort((a, b) => a.health - b.health)[0];
        if (!o) return false;
        m.heal(o, p.heal); break;
      }
      case 'cleanser': for (const o of m.up()) if (dist(o.pos, c.pos) <= p.radius) { const v = m.slot(o); v.slow = v.grey = v.scent = 0; v.clean = t + p.immunity; } break;
      case 'hunter': this.bolt(c, p); break;
      default: return false;
    }
    this.spend(c, s, id);
    return true;
  }
  /** Nỏ Săn Đêm: một tên bay thẳng theo tâm ngắm. */
  private bolt(c: Character, p: Record<string, number>) {
    const m = this.m, eye = { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }, k = Math.cos(c.pitch), d = { x: -Math.sin(c.yaw) * k, y: Math.sin(c.pitch), z: -Math.cos(c.yaw) * k }, wall = raycastWorld(m.host.boxes, eye, d, 80)?.t ?? 80, ref = m.trace(eye, d, wall), far = ref?.t ?? wall;
    m.fx({ k: 'bolt', x: eye.x, y: eye.y - 0.1, z: eye.z, tx: eye.x + d.x * far, ty: eye.y + d.y * far, tz: eye.z + d.z * far });
    if (ref?.kind === 'mob') { const o = m.mobs.get(ref.id)!; m.fx({ k: 'tagged', id: o.id, secs: p.markS }); m.direct(c, o, p.mob); } else if (ref?.kind === 'boss') { m.fx({ k: 'tagged', id: -1, secs: p.markS }); m.directBoss(c, p.boss); }
  }

  /** Mỗi nhịp của một người: các món tự chạy theo trạng thái. */
  tick(c: Character, s: Slot, dt: number) {
    if (s.state === 'up') for (const id of s.took) if (GIFTS[id]) this.tickOne(id, c, s, dt);
  }
  private tickOne(id: string, c: Character, s: Slot, dt: number) {
    const m = this.m, t = m.time, ht = m.host.time, g = this.of(s, id), p = GIFTS[id].p, w = c.weapon, loading = c.reloadEnd > ht;
    switch (id) {
      case 'loader': if (loading && g.re !== c.reloadEnd) { if (!g.re && w.mag > 0 && w.mag <= magOf(w) * p.threshold) { c.reloadEnd = ht + (c.reloadEnd - ht) * p.durationMul; m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z }); } g.re = c.reloadEnd; } else if (!loading) g.re = 0; break;
      case 'iron_fan': if (loading) g.re = 1; else if (g.re) { g.re = 0; if (c.current === 'primary' && w.mag >= magOf(w)) g.n = 1; } break;
      case 'burst_coil': if (c.current !== 'primary') g.until = 0; break;
      case 'fog_scope': g.sum = c.hSpeed() < 1.2 && c.weapon.def.slot === 'primary' ? g.sum + dt : 0; break;
      case 'hot_swap': {
        const q = c.slots.primary;
        if (g.cur === 'primary' && c.current === 'secondary' && q && q.mag === 0 && this.ready(s, id)) { const k = Math.min(p.transfer, w.reserve, magOf(w) - w.mag); w.mag += k; w.reserve -= k; g.n = p.shots; g.until = t + p.duration; this.spend(c, s, id); }
        if (g.mark === 1) { g.mark = -1; g.n--; }
        g.cur = c.current; break;
      }
      case 'snake_shed': {
        if (g.until > t) { if (c.health < m.maxHp) c.health = Math.min(m.maxHp, c.health + p.rate * dt); } else if (this.ready(s, id) && t - g.at >= p.noHit && c.health < m.maxHp - 1) { g.until = t + p.duration; this.spend(c, s, id); }
        break;
      }
      case 'horse_hoof': {
        const v = c.hSpeed();
        if (v < 3 || !this.ready(s, id)) { g.sum = 0; g.at = t; break; }
        g.sum += v * dt;
        if (t - g.at > p.window) { g.sum = 0; g.at = t; }
        if (g.sum >= p.distance) { g.sum = 0; this.spend(c, s, id); const l = Math.hypot(c.vel.x, c.vel.z) || 1; m.addField({ k: 'trail', x: c.pos.x, z: c.pos.z, yaw: yawTo(-c.vel.x / l, -c.vel.z / l), r: 0.8, len: p.length, until: t + p.duration, owner: c.id }); }
        break;
      }
    }
  }
  /** Các vùng đang nằm trên sân. */
  fields(dt: number) {
    const m = this.m, t = m.time;
    m.fields = m.fields.filter((f) => f.until > t);
    if (m.decoy && t >= m.decoy.until) m.decoy = null;
    for (const f of m.fields) {
      if (f.k === 'med') { const p = GIFTS.med_beacon.p, cap = p.rate * p.duration; for (const c of m.up()) { const got = f.done[c.id] ?? 0; if (got >= cap || dist(c.pos, f) > f.r || c.health >= m.maxHp) continue; const k = Math.min(p.rate * dt, cap - got, m.maxHp - c.health); c.health += k; f.done[c.id] = got + k; } }
      if (f.k === 'trail') { const who = m.char(f.owner); if (who) for (const o of [...m.mobs.list]) if (small(o) && !f.done[o.id] && inside({ k: 'strip', x: f.x, z: f.z, yaw: f.yaw, len: f.len, w: f.r * 2 }, o.x, o.z, 0, 0.3)) { f.done[o.id] = 1; m.direct(who, o, GIFTS.horse_hoof.p.damage); } }
    }
  }
}
