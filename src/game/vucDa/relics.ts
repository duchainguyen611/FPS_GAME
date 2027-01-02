import { lineOfSight, raycastWorld } from '../../world/collision';
import { magOf, type Character } from '../character';
import type { WeaponDef } from '../weapons';
import { CAPS, GIFTS, keyed, LOB } from './an';
import { MOBS, RULES } from './config';
import type { Mob } from './mobs';
import type { Slot, UnitRef, VucDaMode } from './mode';
import { dist, fwd, inside, yawTo } from './strikes';

/**
 * Phần chạy của 74 ấn Vượt ải; danh sách, số liệu và luật mời nằm ở an.ts và data/an.json.
 * Ấn bấm phím dùng bằng E, Q, C, X; các ấn khác tự chạy. Đòn do ấn sinh ra không tính là phát trúng nên không kích hoạt thêm ấn, trừ: sấm của Sấm Dây Chuyền
 * tự nối; quái chết vì chính viên đạn (nổ, cháy, xuyên, nảy, sét của súng) vẫn là hạ bằng súng; ngắt chiêu bằng cách nào cũng là ngắt chiêu (Lôi Tâm).
 */

/** Bộ đếm của một ấn; dữ liệu thuần để lưu lượt. `cd`: hết hồi; `until`: hết hiệu lực; `n`: đếm; `at`: mốc; `used`: đã dùng trong hiệp / pha này. */
export interface GiftState { cd: number; until: number; n: number; at: number; used: boolean; sum: number; mark: number; x: number; z: number; cur: string; re: number }
/** Một phần lá chắn, theo ấn sinh ra nó. */
export interface ShieldPart { id: string; hp: number; until: number }
/** Lá chắn của một người: `hp` là tổng các phần còn hạn. Chỉ máy chủ phòng biết từng phần. */
export interface Shield { hp: number; until: number; parts?: ShieldPart[] }
export const noGift = (): GiftState => ({ cd: 0, until: 0, n: 0, at: 0, used: false, sum: 0, mark: -1, x: 0, z: 0, cur: '', re: 0 });
/**
 * Vùng do ấn đặt xuống sân. med, lotus: đèn hồi máu; smoke: khói lam; trail: vệt lửa; rain: mưa tên; lob: lựu tự ném đang bay, nổ khi hết giờ.
 * `done`: theo id: máu đã nhận (med), giây đã nằm trong đèn (lotus), đã dính (trail); `next`: nhịp kế của mưa tên; `src`: ấn sinh ra nó.
 */
export interface Field { id: number; k: 'med' | 'lotus' | 'smoke' | 'trail' | 'rain' | 'lob'; x: number; z: number; y?: number; yaw: number; r: number; len: number; until: number; owner: number; done: Record<number, number>; next?: number; src?: string }
/** Ấn mà máy khách cũng cần biết bộ đếm `n`: máu tối đa, số mạng còn lại, và Tản Đạn Thiết Phiến đã lên nòng, để hiện trên HUD. */
export const COUNTED: ReadonlySet<string> = new Set(['piggy', 'dragon_grow', 'death_ward', 'iron_fan']);

/** Ấn tự ném lựu, mỗi ấn hồi riêng. */
const LOBS = ['nade_pouch', 'bloom', 'powder_keg'];
/** Băng Đạn Hồi Lưu trả đạn liên tục khi xả súng: chỉ báo hình nhiều nhất một lần trong chừng này giây. */
const SHOW_GAP = 1.2;
const small = (o: Mob) => MOBS[o.kind].size !== 'elite';
const flat = (o: { x: number; z: number }, c: Character) => dist(o, c.pos);

/** Phần chạy của ấn; chỉ ở máy chủ phòng, trừ các hàm hỏi hệ số (máy khách cũng gọi để đoán chuyển động và vẽ HUD). */
export class Gifts {
  constructor(private m: VucDaMode) {}
  has(s: Slot, id: string) { return s.took.includes(id); }
  /** Bộ đếm riêng của ấn `id`. */
  of(s: Slot, id: string): GiftState { return (s.g[id] ??= noGift()); }
  /** Đang trong hiệu lực của ấn `id`. */
  on(s: Slot, id: string) { return this.has(s, id) && this.m.time < (s.g[id]?.until ?? 0); }
  /** Có ai trong đội mang ấn này không (ấn cả đội không cộng dồn). */
  private anyone(id: string) { return this.m.host.chars.some((c) => this.m.slots.get(c.id)?.took.includes(id)); }
  /** Một người đang đứng, mang ấn `id`, ở trong tầm `r` của `c` (tính cả chính họ). */
  private aura(c: Character, id: string, r: number) { return this.m.host.chars.some((o) => this.m.slots.get(o.id)?.took.includes(id) && (o === c || (this.m.standing(o) && dist(o.pos, c.pos) <= r))); }

  // ── Hồi chiêu ──
  private coolMul(s: Slot) { let k = 1; for (const id of ['incense', 'time_seal', 'twin_seal']) if (this.has(s, id)) k *= GIFTS[id].p.cool; return k; }
  /** Giây hồi của ấn `id` sau khi trừ các ấn giảm hồi (chỉ giảm cho ấn bấm phím). */
  cool(s: Slot, id: string) { return (GIFTS[id].p.cd ?? 0) * (GIFTS[id].manual ? this.coolMul(s) : 1); }
  /** Số lần trữ được của một kỹ năng bấm phím. */
  charges(s: Slot, id: string) { return GIFTS[id].manual && this.has(s, 'twin_seal') ? GIFTS.twin_seal.p.charges : 1; }
  /** Còn mấy lần dùng ngay được. `cd` là lúc đầy hẳn mọi lần trữ. */
  stock(s: Slot, id: string) { const left = (s.g[id]?.cd ?? 0) - this.m.time, all = this.charges(s, id); return left <= 0 ? all : Math.max(0, all - Math.ceil(left / Math.max(0.01, this.cool(s, id)) - 1e-6)); }
  /** Còn bao nhiêu giây nữa thì dùng được lần kế. */
  wait(s: Slot, id: string) { return Math.max(0, (s.g[id]?.cd ?? 0) - this.m.time - this.cool(s, id) * (this.charges(s, id) - 1)); }
  ready(s: Slot, id: string) { return this.stock(s, id) > 0; }
  /** Lần dùng trước của kỹ năng `id` còn đang chạy: bot có Song Ấn thì để dành lần thứ hai. */
  running(c: Character, s: Slot, id: string): boolean {
    const m = this.m, t = m.time, mine = (k: Field['k']) => m.fields.some((f) => f.k === k && f.owner === c.id && flat(f, c) <= f.r), held = (f: (o: Mob) => boolean) => { const l = this.near(c.pos, GIFTS[id].p.radius); return l.length > 0 && l.filter(f).length * 2 >= l.length; };
    switch (id) {
      case 'bull_horn': case 'iron_armour': return this.on(s, id);
      case 'whirlwind': return t < s.haste.until && s.haste.mul >= GIFTS[id].p.speedMul;
      case 'cleanser': return t < s.clean;
      case 'cat_bell': return m.decoy?.c === c.id;
      case 'fog_bomb': return mine('smoke');
      case 'med_beacon': return mine('med');
      case 'lotus_lamp': return mine('lotus');
      case 'goat_ice': return held((o) => t < o.chill);
      case 'gong': return held((o) => o.state === 'stun');
      default: return false;
    }
  }
  /** Bắt đầu hồi chiêu và báo cho phần hình. `more`: thứ phần hình cần thêm (hướng, người được hồi, các con bị trúng). */
  private spend(c: Character, s: Slot, id: string, secs = this.cool(s, id), more: Record<string, unknown> = {}) { const g = this.of(s, id), t = this.m.time; g.cd = (this.charges(s, id) > 1 ? Math.max(t, g.cd) : t) + secs; this.m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z, ...more }); }

  /** Tăng tốc tạm: đang có mức cao hơn thì giữ mức đó. */
  private hasten(s: Slot, mul: number, secs: number) { if (mul >= s.haste.mul || this.m.time >= s.haste.until) s.haste = { mul, until: this.m.time + secs }; }
  /** Các phần lá chắn còn dùng được. */
  private guards(s: Slot): ShieldPart[] { const t = this.m.time, v = s.shield; return v.hp <= 0 || t >= v.until ? [] : (v.parts ?? [{ id: '', hp: v.hp, until: v.until }]).filter((q) => q.hp > 0 && t < q.until); }
  /** Lá chắn của người này còn đỡ được bao nhiêu máu lúc này; 0: không có. Dùng cho màn hình, đúng cả ở máy khách. */
  shieldOf(s: Slot): number { return this.guards(s).reduce((k, q) => k + q.hp, 0); }
  private setGuards(s: Slot, parts: ShieldPart[]) { s.shield = { hp: parts.reduce((k, q) => k + q.hp, 0), until: Math.max(0, ...parts.map((q) => q.until)), parts }; }
  /** Lá chắn của ấn `id` đầy lại tới `hp` máu. Các ấn khác nhau thì cộng với nhau, cùng một ấn thì không. */
  shield(s: Slot, id: string, hp: number, secs: number) { this.setGuards(s, [...this.guards(s).filter((q) => q.id !== id), { id, hp, until: this.m.time + secs }]); }
  /** Lá chắn đỡ `dmg`: phần sắp hết hạn dùng trước. Trả về phần còn lọt qua. */
  private guard(s: Slot, dmg: number): number { const parts = this.guards(s).sort((a, b) => a.until - b.until); for (const q of parts) { const k = Math.min(q.hp, dmg); q.hp -= k; dmg -= k; } this.setGuards(s, parts.filter((q) => q.hp > 0)); return dmg; }
  /** Quái thường đã ra sân trong tầm `r`, gần trước. */
  private near(at: { x: number; z: number }, r: number, not?: Mob) { return this.m.mobs.list.filter((o) => o !== not && small(o) && o.lair < 0 && dist(o, at) <= r).sort((a, b) => dist(a, at) - dist(b, at)); }

  // ── Mốc của lượt ──
  /** Vừa nhận một ấn. */
  taken(s: Slot, id: string) { const g = this.of(s, id); g.at = this.m.time; if (id === 'dragon_grow') g.n = -1; }   // vào ải kế thì cộng lên 0: ải đầu chỉ có phần gốc
  /** Vào ải mới: ấn lớn dần thêm một nấc, Bùa Bất Tử đầy lại. */
  floorStart() { for (const s of this.m.slots.values()) { for (const id of ['piggy', 'dragon_grow']) if (this.has(s, id)) this.of(s, id).n++; if (this.has(s, 'death_ward')) this.of(s, 'death_ward').n = 0; } }
  /** Vào hiệp mới hoặc pha mới. */
  sectionStart() { for (const s of this.m.slots.values()) { for (const g of Object.values(s.g)) g.used = false; const c = this.has(s, 'pearl_shield') && s.state === 'up' ? this.m.char(s.id) : null; if (c) { this.shield(s, 'pearl_shield', GIFTS.pearl_shield.p.shield, 1e9); this.spend(c, s, 'pearl_shield', 0); } } }

  // ── Chỉ số ──
  /** Máu tối đa của người này: máu theo ấn đã qua, cộng ấn lớn dần, trừ Liều Ăn Nhiều. */
  maxHp(s: Slot, base: number) { let hp = base; for (const id of ['piggy', 'dragon_grow']) if (this.has(s, id)) hp += GIFTS[id].p.hp * Math.max(0, s.g[id]?.n ?? 0); return Math.round(hp * (this.has(s, 'gamble') ? GIFTS.gamble.p.hp : 1)); }
  /** Hệ số mọi sát thương người này gây ra (súng, lựu, ấn). Các phần tăng cộng với nhau, không nhân, để không vọt quá xa. */
  power(c: Character, s: Slot, ref: { kind: string; id: number }): number {
    let k = 1;
    for (const id of s.took) {
      const p = GIFTS[id]?.p;
      if (id === 'quake_lens') k += ref.kind === 'boss' ? p.dmg : 0;
      else if (id === 'hunt_mark') { const o = ref.kind === 'mob' ? this.m.mobs.get(ref.id) : null; if (o && MOBS[o.kind].size !== 'small') k += p.dmg; }
      else if (id === 'piggy') k += p.dmg * this.of(s, id).n;
      else if (id === 'dragon_grow') k += p.dmg + p.grow * Math.max(0, this.of(s, id).n);
      else if (id === 'gamble') k += p.dmg;
    }
    if (this.anyone('east_spirit')) k += GIFTS.east_spirit.p.dmg;
    if (this.anyone('miner_guide')) k += (this.m.side?.done ?? 0) > 0 ? GIFTS.miner_guide.p.dmg : GIFTS.miner_guide.p.base;
    if (this.on(s, 'monkey_hook')) k += GIFTS.monkey_hook.p.dmg;
    if (this.aura(c, 'war_flag', GIFTS.war_flag.p.radius)) k += GIFTS.war_flag.p.dmg;
    return k;
  }
  /** Tốc độ chạy: các phần tăng cộng với nhau, có trần. */
  speed(c: Character, s: Slot) {
    const t = this.m.time; let k = t < s.haste.until ? s.haste.mul - 1 : 0;
    for (const id of ['drum', 'thousand_mile', 'iron_horse']) if (this.has(s, id)) k += GIFTS[id].p.speed;
    if (this.aura(c, 'war_flag', GIFTS.war_flag.p.radius)) k += GIFTS.war_flag.p.speed;
    return 1 + Math.min(CAPS.speed, k);
  }
  /** Không bị làm chậm. */
  steady(s: Slot) { return this.has(s, 'thousand_mile') || this.on(s, 'bull_horn'); }
  /** Bám băng của ải Mùi như sàn thường. */
  grip(s: Slot) { return this.has(s, 'winch_glove'); }
  /** Thời gian nạp đạn còn lại bao nhiêu phần. */
  reload(c: Character, s: Slot) { let k = 1; for (const id of ['loader', 'iron_horse']) if (this.has(s, id)) k *= GIFTS[id].p.reload; if (c.current === 'primary' && this.has(s, 'light_sun')) k *= GIFTS.light_sun.p.reload; return k; }
  /** Băng súng chính to hơn bao nhiêu lần. */
  mag(s: Slot) { return (this.has(s, 'light_sun') ? GIFTS.light_sun.p.mag : 1) * (this.has(s, 'belt') ? 1 + GIFTS.belt.p.fraction : 1); }
  /** Kho đạn to hơn bao nhiêu lần. */
  reserve(s: Slot) { return this.has(s, 'belt') ? 1 + GIFTS.belt.p.fraction : 1; }
  /** Boss lộ điểm yếu lâu hơn bao nhiêu lần. */
  open() { return this.anyone('sky_hammer') ? GIFTS.sky_hammer.p.open : 1; }
  /** Nhịp bắn nhanh hơn bao nhiêu lần. */
  rate(c: Character) { const s = this.m.slot(c); return (c.current === 'primary' && this.on(s, 'burst_coil') ? GIFTS.burst_coil.p.rateMul : 1) * (this.has(s, 'iron_horse') ? GIFTS.iron_horse.p.rateMul : 1); }

  // ── Bắn ──
  /** Hệ số riêng của phát súng đang bay tới `ref`. */
  gunMul(s: Slot, ref: UnitRef, def: WeaponDef): number {
    const primary = def.slot === 'primary'; let k = this.on(s, 'iron_armour') ? GIFTS.iron_armour.p.gun : 1;
    if (primary) for (const id of s.took) switch (id) {
      case 'sealbreaker': if (ref.kind === 'boss' && ref.part === 'weak') k *= GIFTS[id].p.mult; break;
      case 'guard_round': if (ref.kind === 'mob' && ref.part === 'cut') k *= GIFTS[id].p.mult; break;
      case 'fog_scope': if (ref.part !== 'weak' && ref.t >= (def.range < GIFTS[id].p.rangeMin ? GIFTS[id].p.near : GIFTS[id].p.rangeMin)) k *= GIFTS[id].p.mult; break;
      case 'hot_swap': if (this.on(s, id)) k *= GIFTS[id].p.mult; break;
      case 'light_sun': case 'light_bolt': case 'light_moon': k *= GIFTS[id].p.dmg; break;
      case 'forge_ray': if (def.id === id && ref.kind === 'boss' && ref.part === 'weak') k *= GIFTS[id].p.weak; break;
    }
    return k;
  }
  /** Sau khi một viên trúng quái hoặc boss: các hiệu ứng nối. `cut`: vừa ngắt chiêu. */
  hit(c: Character, s: Slot, ref: UnitRef, def: WeaponDef, dmg: number, d: { x: number; y?: number; z: number }, o: Mob | null, res: { killed: boolean; cut: boolean }) {
    const primary = def.slot === 'primary';
    if ((res.cut || (res.killed && o?.state === 'wind')) && o) this.arc(c, s, o);
    if (o && res.killed && small(o)) this.killed(c, s, o, primary);
    for (const id of [...s.took]) if (GIFTS[id]) this.hitOne(id, c, s, ref, def, dmg, d, o);
  }
  /** Vừa hạ một con không phải bằng phát trúng trực tiếp. `wind`: nó đang ra chiêu; `gun`: chết vì chính viên đạn của súng chính. */
  felled(c: Character, s: Slot, o: Mob, wind: boolean, gun: boolean) { if (wind) this.arc(c, s, o); if (gun && small(o)) this.killed(c, s, o, true); }
  /** Làm choáng; con đang ra chiêu thì tính là bị ngắt chiêu. */
  daze(c: Character, o: Mob, secs: number) { const wind = o.state === 'wind'; this.m.mobs.stun(o, secs); if (wind) this.arc(c, this.m.slot(c), o); }
  private hitOne(id: string, c: Character, s: Slot, ref: UnitRef, def: WeaponDef, dmg: number, d: { x: number; y?: number; z: number }, o: Mob | null) {
    if (def.slot !== 'primary') return;
    const m = this.m, t = m.time, g = this.of(s, id), p = GIFTS[id].p, at = ref.impact ?? (o ? { x: o.x, y: o.y + 1, z: o.z } : null);
    /** Mỗi lần bóp cò chỉ đếm một lần, dù súng săn trúng nhiều viên. */
    const once = () => { if (g.sum === t) return false; g.sum = t; return true; };
    switch (id) {
      case 'echo_shot': {
        if (!o || !small(o) || ref.part !== 'head' || !this.ready(s, id)) return;
        const v = this.near(o, p.radius, o).find((q) => m.clear(o, q));
        if (v) { this.spend(c, s, id); this.zap(o, v, id); m.direct(c, v, dmg * p.mult, true); }
        return;
      }
      case 'iron_fan': {
        if (!o || g.n !== 1 || ref.t > p.range || !this.ready(s, id)) return;
        g.n = 0; this.spend(c, s, id);
        const yaw = yawTo(d.x, d.z), fan = { k: 'fan' as const, x: o.x, z: o.z, yaw, r: p.length, arc: (p.arc * Math.PI) / 180 };
        for (const v of this.near(o, p.length, o).filter((q) => inside(fan, q.x, q.z)).slice(0, p.maxTargets)) m.direct(c, v, p.damage, true);
        m.fx({ k: 'shards', x: o.x, y: o.y + 1, z: o.z, yaw });
        return;
      }
      case 'thunder_pin': {
        // Đếm riêng trên từng con: súng trúng nhiều con một lúc (lửa, xuyên, đạn chùm) không làm mất đếm của nhau
        if (!o || MOBS[o.kind].size !== 'mid') return;
        const pins = (o.pins ??= {}), q = pins[c.id] && t <= pins[c.id].at + p.window ? pins[c.id] : (pins[c.id] = { n: 0, at: t, last: -1 });
        if (q.last === t) return;
        q.last = t;
        if (++q.n < p.hits || !this.ready(s, id)) return;
        delete pins[c.id]; this.spend(c, s, id); m.fx({ k: 'arc', id, x: o.x, y: o.y + 3, z: o.z, tx: o.x, ty: o.y + 0.5, tz: o.z });
        if (o.state === 'wind') { m.mobs.interrupt(o); this.arc(c, s, o); }
        m.direct(c, o, p.damage);
        return;
      }
      case 'return_mag': {
        if (c.current !== 'primary' || !once() || ++g.n < p.hits) return;
        g.n = 0; const w = c.weapon, k = Math.min(p.transfer, w.reserve, magOf(w) - w.mag); w.mag += k; w.reserve -= k;
        if (k > 0 && t - g.at >= SHOW_GAP) { g.at = t; this.spend(c, s, id, 0); }
        return;
      }
      case 'line_bore': {
        if (!o || !small(o) || !this.ready(s, id)) return;
        const l = Math.hypot(d.x, d.z) || 1, dir = { x: d.x / l, z: d.z / l };
        const v = this.near(o, p.distance, o).find((q) => { const x = q.x - o.x, z = q.z - o.z, a = x * dir.x + z * dir.z; return a > 0 && Math.abs(x * dir.z - z * dir.x) < MOBS[q.kind].radius + 0.25 && m.clear(o, q); });
        if (v) { g.cd = t + p.cd; m.direct(c, v, dmg * p.mult, true); m.fx({ k: 'bore', x: o.x, y: o.y + 1, z: o.z, tx: v.x, tz: v.z }); }
        return;
      }
      case 'light_bolt': {
        if (!once() || ++g.n < p.hits || !at) return;
        g.n = 0; const hit = dmg * (def.pellets ?? 1) * p.mult;
        m.fx({ k: 'smite', x: at.x, y: at.y, z: at.z });
        if (o) { m.direct(c, o, hit, true); for (const v of this.near(o, p.radius, o).slice(0, p.targets)) { this.zap(o, v, id); m.direct(c, v, hit, true); } }
        else { m.directBoss(c, hit * m.boss!.mul(ref.part)); for (const v of this.near(at, p.radius).slice(0, p.targets)) { m.fx({ k: 'arc', id, x: at.x, y: at.y, z: at.z, tx: v.x, ty: v.y + 1, tz: v.z }); m.direct(c, v, hit, true); } }
        return;
      }
      case 'light_moon': g.until = t + p.linger; return;
      case 'chain_thunder': if (ref.kind === 'boss' && at && this.ready(s, id)) { this.spend(c, s, id); m.fx({ k: 'smite', x: at.x, y: at.y, z: at.z }); m.directBoss(c, p.boss); } return;
      default: if (LOBS.includes(id) && at && this.ready(s, id)) this.lob(c, s, id, at);
    }
  }
  /** Đòn nối từ con quái này sang con kia; `id`: ấn nào, để vẽ đúng hình của ấn đó. */
  private zap(a: Mob, b: Mob, id: string) { this.m.fx({ k: 'arc', id, x: a.x, y: a.y + 1, z: a.z, tx: b.x, ty: b.y + 1, tz: b.z }); }
  /** Tự tay hạ một con quái thường. */
  private killed(c: Character, s: Slot, o: Mob, primary: boolean) {
    const t = this.m.time;
    for (const id of s.took) {
      if (!GIFTS[id]) continue;
      const p = GIFTS[id].p;
      if (id === 'burst_coil' && primary && this.ready(s, id)) { this.spend(c, s, id); this.of(s, id).until = t + p.duration; }
      else if (id === 'tiger_fang' && flat(o, c) <= p.distance && this.ready(s, id)) { this.spend(c, s, id, undefined, { tx: o.x, ty: o.y, tz: o.z }); this.of(s, id).until = t + p.duration; this.m.heal(c, p.heal); this.hasten(s, p.speedMul, p.duration); }
      else if (id === 'rat_coin' && ++this.of(s, id).n >= p.kills && this.ready(s, id)) { this.of(s, id).n = 0; this.spend(c, s, id, undefined, { tx: o.x, ty: o.y, tz: o.z }); this.m.giveAmmo(c, p.reserve); this.m.early = p.preview; }
      else if (id === 'chain_thunder') this.chain(c, o, p);
    }
  }
  /** Sấm Dây Chuyền: con vừa chết nổ điện sang các con gần, con nào chết vì điện lại nổ tiếp. */
  private chain(c: Character, first: Mob, p: Record<string, number>) {
    const seen = new Set([first.id]); let from = [first];
    for (let i = 0; i < p.depth && from.length; i++) {
      const dead: Mob[] = [];
      for (const o of from) for (const v of this.near(o, p.radius).filter((q) => !seen.has(q.id)).slice(0, p.maxTargets)) { seen.add(v.id); this.zap(o, v, 'chain_thunder'); this.m.direct(c, v, p.damage); if (v.hp <= 0) dead.push(v); }
      from = dead;
    }
  }
  private arc(c: Character, s: Slot, o: Mob) {
    const p = GIFTS.hound_coil.p;
    if (!this.has(s, 'hound_coil') || !this.ready(s, 'hound_coil')) return;
    const list = this.near(o, p.radius, o).slice(0, p.maxTargets);
    if (!list.length) return;
    this.spend(c, s, 'hound_coil');
    for (const v of list) { this.zap(o, v, 'hound_coil'); this.m.direct(c, v, p.damage); }
  }

  // ── Lựu tự ném ──
  /** Ném một quả vào chỗ vừa bắn trúng: tay không rời súng, không tốn lựu mang theo. */
  private lob(c: Character, s: Slot, id: string, at: { x: number; y: number; z: number }) {
    const y = this.m.floorAt(at.x, at.z);
    this.spend(c, s, id);
    this.m.addField({ k: 'lob', x: at.x, z: at.z, y, r: GIFTS[id].p.radius, until: this.m.time + LOB.flight, owner: c.id, src: id });
    this.m.fx({ k: 'lob', c: c.id, id, x: at.x, y, z: at.z, secs: LOB.flight });
  }
  /** Nổ một vùng `r` mét: mọi quái không khuất vật cản, và boss khi trúng đòn được. Không hại đồng đội, không phá giáp. `not`: thứ không tính nổ; `gun`: đạn của súng chính nổ. */
  burst(c: Character, at: { x: number; y: number; z: number }, dmg: number, r: number, not: UnitRef | null = null, gun = false) {
    const m = this.m, src = { x: at.x, y: at.y + 0.35, z: at.z }, open = (x: number, y: number, z: number) => m.seesFrom(src, { x, y: y + 1, z });
    for (const o of [...m.mobs.list]) if (!(not?.kind === 'mob' && not.id === o.id) && dist(o, at) - MOBS[o.kind].radius <= r && open(o.x, o.y, o.z)) m.direct(c, o, dmg, gun);
    const b = m.boss;
    if (b?.vulnerable && not?.kind !== 'boss' && dist(b, at) - RULES.nade.boss <= r && open(b.x, b.y, b.z)) m.directBoss(c, dmg);
  }
  /** Bốn cánh lửa của Lựu Sen Lửa. */
  private petals(c: Character, at: { x: number; y: number; z: number }) {
    const p = GIFTS.bloom.p, list = Array.from({ length: p.petals }, (_, i) => { const a = (i / p.petals) * Math.PI * 2 + 0.6; return { x: at.x + Math.sin(a) * p.offset, z: at.z + Math.cos(a) * p.offset }; });
    for (const q of list) this.m.fx({ k: 'petal', x: q.x, y: at.y, z: q.z });
    for (const o of [...this.m.mobs.list]) if (o.lair < 0 && list.some((q) => dist(q, o) - MOBS[o.kind].radius * 0.5 <= p.petalRadius)) this.m.direct(c, o, p.petal);
  }
  /** Quả lựu ném tay nổ. */
  blast(c: Character, at: { x: number; y: number; z: number }) { if (this.has(this.m.slot(c), 'bloom')) this.petals(c, at); }

  // ── Đỡ đòn ──
  /** Hệ số sát thương nhận vào, không thấp hơn trần giảm. */
  armour(c: Character, s: Slot, mob: boolean): number {
    let k = this.m.time < s.clean ? GIFTS.cleanser.p.damageMul : 1;
    if (!mob && this.has(s, 'anchor')) k *= GIFTS.anchor.p.damageMul;
    if (mob && this.has(s, 'padding')) k *= GIFTS.padding.p.damageMul;
    if (mob && this.has(s, 'tether') && this.m.up().some((o) => o !== c && dist(o.pos, c.pos) <= GIFTS.tether.p.far)) k *= GIFTS.tether.p.damageMul;
    for (const id of ['bull_horn', 'iron_armour']) if (this.on(s, id)) k *= GIFTS[id].p.damageMul;
    if (this.anyone('east_spirit')) k *= GIFTS.east_spirit.p.damageMul;
    return Math.max(1 - CAPS.guard, k);
  }
  /** Đang bất tử nhờ Bùa Bất Tử. */
  immortal(s: Slot) { return this.on(s, 'death_ward'); }
  /** Sắp gục: Bùa Bất Tử còn lượt thì đứng lại. */
  cheat(c: Character, s: Slot): boolean {
    const p = GIFTS.death_ward.p;
    if (!this.has(s, 'death_ward') || this.of(s, 'death_ward').n >= p.lives) return false;
    const g = this.of(s, 'death_ward'); g.n++; g.until = this.m.time + p.safe;
    c.health = Math.max(1, Math.round(this.m.hpMax(c) * p.hp));
    this.m.fx({ k: 'gift', c: c.id, id: 'death_ward', x: c.pos.x, y: c.pos.y, z: c.pos.z });
    return true;
  }
  /** Quãng bị đẩy hoặc bị kéo còn lại bao nhiêu phần. */
  shoveMul(s: Slot) { return this.on(s, 'iron_armour') ? 0 : this.has(s, 'anchor') ? GIFTS.anchor.p.shove : 1; }
  /** Bùa Bình An và lá chắn đỡ bớt; trả về phần máu thật sự mất. `from`: chỗ đòn tới, chỉ để vẽ tấm chắn đúng hướng. */
  absorb(c: Character, s: Slot, dmg: number, from: { x: number; z: number } = c.pos): number {
    const p = GIFTS.ward.p, max = this.m.hpMax(c);
    // Lá chắn đỡ trước, Bùa Bình An chỉ dùng tới khi phần lọt qua thật sự làm máu tụt sâu
    if (s.shield.hp > 0) { const had = this.guards(s).length; dmg = this.guard(s, dmg); for (const id of ['boar_arm', 'sun_crest']) if (this.on(s, id) && !this.guards(s).some((q) => q.id === id)) this.of(s, id).until = 0; if (had && s.shield.hp <= 0) this.m.fx({ k: 'shieldOut', c: c.id }); }
    if (dmg > 0 && this.has(s, 'ward') && !this.of(s, 'ward').used && c.health - dmg < max * p.threshold) { this.of(s, 'ward').used = true; dmg = Math.max(0, dmg - p.absorb); this.spend(c, s, 'ward', 0, { yaw: flat(from, c) > 0.05 ? yawTo(from.x - c.pos.x, from.z - c.pos.z) : c.yaw }); }
    return dmg;
  }
  /** Vừa mất `real` máu. */
  hurt(c: Character, s: Slot, real: number) {
    if (this.has(s, 'snake_shed')) { const q = this.of(s, 'snake_shed'); q.until = 0; q.at = this.m.time; }
    if (!this.has(s, 'boar_arm') || !this.ready(s, 'boar_arm')) return;
    const p = GIFTS.boar_arm.p, g = this.of(s, 'boar_arm');
    if ((g.sum += real) < p.damageTaken) return;
    g.sum = 0; this.spend(c, s, 'boar_arm'); g.until = this.m.time + p.duration; this.shield(s, 'boar_arm', p.shield, p.duration);
    for (const o of this.near(c.pos, p.radius).slice(0, p.maxTargets)) { const d = flat(o, c) || 1, x = ((o.x - c.pos.x) / d) * 0.25, z = ((o.z - c.pos.z) / d) * 0.25; for (let i = 0; i < p.push / 0.25; i++) if (!this.m.mobs.nudge(o, x, z)) break; }
  }

  // ── Việc trong trận ──
  /** Giây phải giữ F cho một việc vốn mất `base` giây. */
  hold(s: Slot, base: number) { return base * (this.has(s, 'winch_glove') ? GIFTS.winch_glove.p.hold : 1); }
  reviveTime(s: Slot) { return this.hold(s, this.has(s, 'rapid_aid') ? GIFTS.rapid_aid.p.seconds : RULES.revive); }
  reviveHp(s: Slot) { return this.has(s, 'rapid_aid') ? GIFTS.rapid_aid.p.hp : RULES.reviveHp; }
  /** Số túi cứu thương mang theo mỗi ải. */
  kits(s: Slot) { return this.has(s, 'rapid_aid') ? GIFTS.rapid_aid.p.kits : 1; }
  /** Một túi cứu thương của người này hồi bao nhiêu máu. */
  kitHeal(s: Slot) { return this.has(s, 'herb') ? GIFTS.herb.p.heal : RULES.medkit.heal; }
  ammoRange(s: Slot) { return this.has(s, 'monkey_hook') ? GIFTS.monkey_hook.p.range : RULES.useRange; }
  ammoCool(s: Slot) { return this.has(s, 'monkey_hook') ? GIFTS.monkey_hook.p.crateCD : RULES.ammo.cooldown; }
  /** Vừa cứu xong `other`, vừa tự băng bó xong, hoặc vừa lấy đạn ở `at`. */
  event(k: 'revive' | 'bandage' | 'pickup', c: Character, other?: Character, at?: { x: number; y: number; z: number }) {
    const m = this.m, s = m.slot(c), id = k === 'pickup' ? 'belt' : 'sun_crest', p = GIFTS[id].p;
    if (k === 'pickup' && this.has(s, 'monkey_hook')) { this.spend(c, s, 'monkey_hook', 0, at && { tx: at.x, ty: at.y, tz: at.z }); this.of(s, 'monkey_hook').until = m.time + GIFTS.monkey_hook.p.duration; }
    if (!this.has(s, id)) return;
    this.spend(c, s, id, undefined, other && { to: other.id });
    if (k !== 'pickup') { this.of(s, id).until = m.time + p.duration; this.shield(s, id, p.shield, p.duration); if (other) this.shield(m.slot(other), id, p.shield, p.duration); }
    else for (const o of m.up()) if (o !== c && dist(o.pos, c.pos) <= p.radius) m.giveAmmo(o, p.fraction);
  }

  // ── Bấm phím ──
  /** Dùng kỹ năng ở ô `k` (0…3 = E, Q, C, X). false: ô trống, đang hồi hoặc chưa dùng được. */
  use(c: Character, k: number): boolean { const s = this.m.slot(c), id = keyed(s)[k]; return !!id && this.useOne(c, s, id); }
  private useOne(c: Character, s: Slot, id: string): boolean {
    const m = this.m, t = m.time, g = this.of(s, id), p = GIFTS[id].p;
    if (!this.ready(s, id) || !m.standing(c) || !m.fighting || m.scene || m.frozen || s.use || s.heal) return false;
    let more: Record<string, unknown> | undefined;
    const drop = (k: Field['k'], secs = p.duration) => m.addField({ k, x: c.pos.x, z: c.pos.z, r: p.radius, until: t + secs, owner: c.id, src: id, yaw: c.yaw });
    switch (id) {
      // Song Ấn bấm hai lần liền: lần sau nối thêm giờ, không đè lên lần trước
      case 'bull_horn': g.until = Math.max(t, g.until) + p.duration; s.slow = 0; break;
      case 'iron_armour': g.until = Math.max(t, g.until) + p.duration; break;
      case 'cat_bell': { const l = this.near(c.pos, p.radius).filter((o) => o.state === 'walk').slice(0, p.maxTargets); const until = Math.max(t, m.decoy?.c === c.id ? m.decoy.until : 0) + p.duration; m.decoy = { x: c.pos.x, z: c.pos.z, until, c: c.id }; for (const o of l) { o.fooled = until; o.path = null; } more = { ids: l.map((o) => o.id) }; break; }
      case 'goat_ice': { const l = this.near(c.pos, p.radius); if (!l.length) return false; for (const o of l) m.mobs.slow(o, 1 - p.slow, p.duration); more = { ids: l.map((o) => o.id) }; break; }
      case 'spring_boots': { const v = Math.hypot(c.vel.x, c.vel.z), f = v > 0.8 ? { x: c.vel.x / v, z: c.vel.z / v } : fwd(c.yaw); if (!m.shove(c, f.x, f.z, p.distance, false)) return false; more = { dx: f.x, dz: f.z }; break; }
      case 'whirlwind': this.hasten(s, p.speedMul, p.duration + (s.haste.mul === p.speedMul ? Math.max(0, s.haste.until - t) : 0)); break;
      case 'med_beacon': drop('med'); break;
      case 'lotus_lamp': drop('lotus'); break;
      case 'fog_bomb': { const f = m.fields.find((q) => q.k === 'smoke' && q.owner === c.id && flat(q, c) < 1.5); if (f) f.until += p.duration; else drop('smoke'); break; }
      case 'ginger_tea': if (c.health >= m.hpMax(c) - 1) return false; m.heal(c, p.heal); break;
      case 'spare_mag': { const w = c.slots.primary, k = w ? Math.min(magOf(w) - w.mag, w.reserve) : 0; if (!w || k <= 0) return false; /* cũng là một lần nạp đầy */ if (this.has(s, 'iron_fan')) this.of(s, 'iron_fan').re = 1; if (this.has(s, 'hot_swap') && w.mag <= magOf(w) / 2) this.of(s, 'hot_swap').re = 1; w.mag += k; w.reserve -= k; if (c.current === 'primary') c.reloadEnd = 0; break; }
      case 'field_kit': {
        const o = m.up().filter((q) => q.health < m.hpMax(q) - 1 && dist(q.pos, c.pos) <= p.range && (q === c || lineOfSight(m.host.boxes, { x: c.pos.x, y: c.pos.y + 1.3, z: c.pos.z }, { x: q.pos.x, y: q.pos.y + 1.2, z: q.pos.z }))).sort((a, b) => a.health / m.hpMax(a) - b.health / m.hpMax(b))[0];
        if (!o) return false;
        m.heal(o, p.heal); more = { to: o.id }; break;
      }
      case 'cleanser': more = { ids: m.up().filter((o) => dist(o.pos, c.pos) <= p.radius).map((o) => o.id) }; for (const o of m.up()) if (dist(o.pos, c.pos) <= p.radius) { const v = m.slot(o); v.slow = v.grey = v.scent = 0; v.clean = Math.max(t, v.clean) + p.duration; } break;
      case 'firecracker': { m.fx({ k: 'boom', id, x: c.pos.x, y: c.pos.y, z: c.pos.z, r: p.radius }); const l = this.near(c.pos, p.radius).filter((o) => MOBS[o.kind].size === 'small'); this.burst(c, c.pos, p.damage, p.radius); for (const o of l) if (o.hp > 0) this.daze(c, o, p.stun); break; }
      case 'gong': { m.fx({ k: 'wave', id, x: c.pos.x, y: c.pos.y, z: c.pos.z, r: p.radius }); for (const o of [...m.mobs.list]) if (o.lair < 0 && dist(o, c.pos) <= p.radius) { if (small(o)) this.daze(c, o, p.stun); else m.mobs.slow(o, 1 - p.slow, p.stun); } break; }
      case 'arrow_rain': { const at = this.aimed(c, p.range); m.addField({ k: 'rain', x: at.x, z: at.z, r: p.radius, until: t + p.duration, owner: c.id, src: id, next: t }); break; }
      case 'hunter': this.bolt(c, p); break;
      default: return false;
    }
    this.spend(c, s, id, undefined, more);
    return true;
  }
  private eye(c: Character) { const k = Math.cos(c.pitch); return { eye: { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }, d: { x: -Math.sin(c.yaw) * k, y: Math.sin(c.pitch), z: -Math.cos(c.yaw) * k } }; }
  /** Chỗ đang ngắm trên sân, xa nhất `range` mét. */
  private aimed(c: Character, range: number) { const { eye, d } = this.eye(c), wall = raycastWorld(this.m.host.boxes, eye, d, range)?.t ?? range, far = this.m.trace(eye, d, wall)?.t ?? wall; return { x: eye.x + d.x * far, z: eye.z + d.z * far }; }
  /** Nỏ Săn Đêm: một tên bay thẳng theo tâm ngắm. */
  private bolt(c: Character, p: Record<string, number>) {
    const m = this.m, { eye, d } = this.eye(c), wall = raycastWorld(m.host.boxes, eye, d, 80)?.t ?? 80, ref = m.trace(eye, d, wall), far = ref?.t ?? wall;
    m.fx({ k: 'bolt', c: c.id, x: eye.x, y: eye.y - 0.1, z: eye.z, tx: eye.x + d.x * far, ty: eye.y + d.y * far, tz: eye.z + d.z * far });
    if (ref?.kind === 'mob') { const o = m.mobs.get(ref.id)!; m.fx({ k: 'tagged', id: o.id, secs: p.markS }); m.direct(c, o, p.mob); } else if (ref?.kind === 'boss') { m.fx({ k: 'tagged', id: -1, secs: p.markS }); m.directBoss(c, p.boss); }
  }

  // ── Mỗi nhịp ──
  /** Mỗi nhịp của một người: các ấn tự chạy theo trạng thái. */
  tick(c: Character, s: Slot, dt: number) { if (s.shield.parts?.some((q) => this.m.time >= q.until)) this.setGuards(s, this.guards(s)); if (s.state === 'up') for (const id of s.took) if (GIFTS[id]) this.tickOne(id, c, s, dt); }
  private tickOne(id: string, c: Character, s: Slot, dt: number) {
    const m = this.m, t = m.time, g = this.of(s, id), p = GIFTS[id].p, w = c.weapon, loading = c.reloadEnd > m.host.time, max = m.hpMax(c);
    switch (id) {
      case 'iron_fan': if (loading) g.re = 1; else if (g.re) { g.re = 0; if (c.current === 'primary' && w.mag >= magOf(w)) g.n = 1; } break;
      case 'hot_swap': {
        if (c.current !== 'primary') { g.re = 0; break; }
        if (loading && w.mag <= magOf(w) / 2) g.re = 1;
        else if (!loading && w.mag > 0 && g.re) { g.re = 0; if (this.ready(s, id)) { g.until = t + p.duration; this.spend(c, s, id); } }
        break;
      }
      case 'herb': if (s.kits > 0 && c.health > 0 && c.health < max * p.threshold) { s.kits--; s.heal = null; m.heal(c, p.heal); m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z }); this.event('bandage', c); } break;
      case 'dragon_scale': if ((this.guards(s).find((q) => q.id === id)?.hp ?? 0) < p.shield && (!s.hit || t - s.hit.at >= p.rest)) { this.shield(s, id, p.shield, 1e9); m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z }); } break;
      case 'light_moon': if (t < g.until && c.health < max) c.health = Math.min(max, c.health + p.rate * dt); break;
      case 'snake_shed': {
        if (g.until > t) { if (c.health < max) c.health = Math.min(max, c.health + p.rate * dt); } else if (this.ready(s, id) && t - g.at >= p.noHit && c.health < max - 1) { g.until = t + p.duration; this.spend(c, s, id); }
        break;
      }
      case 'horse_hoof': {
        const v = c.hSpeed();
        if (v < 3 || !this.ready(s, id)) { g.sum = 0; g.at = t; break; }
        g.sum += v * dt;
        if (t - g.at > p.window) { g.sum = 0; g.at = t; }
        if (g.sum >= p.distance) { g.sum = 0; g.until = t + p.duration; this.spend(c, s, id); const l = Math.hypot(c.vel.x, c.vel.z) || 1; m.addField({ k: 'trail', x: c.pos.x, z: c.pos.z, yaw: yawTo(-c.vel.x / l, -c.vel.z / l), r: 0.8, len: p.length, until: t + p.duration, owner: c.id }); }
        break;
      }
    }
  }
  /** Các vùng đang nằm trên sân. */
  fields(dt: number) {
    const m = this.m, t = m.time;
    for (const f of m.fields) if (f.k === 'lob' && t >= f.until) {
      const c = m.char(f.owner), p = GIFTS[f.src ?? 'nade_pouch'].p, at = { x: f.x, y: f.y ?? 0, z: f.z };
      m.fx({ k: 'boom', id: f.src, ...at, r: f.r });
      if (c) { this.burst(c, at, p.damage, f.r); if (f.src === 'bloom') this.petals(c, at); }
    }
    m.fields = m.fields.filter((f) => f.until > t);
    if (m.decoy && t >= m.decoy.until) m.decoy = null;
    for (const f of m.fields) {
      const who = m.char(f.owner);
      if (f.k === 'med' || f.k === 'lotus') {
        const p = GIFTS[f.k === 'med' ? 'med_beacon' : 'lotus_lamp'].p;
        for (const c of m.up()) { const max = m.hpMax(c); if (dist(c.pos, f) <= f.r && c.health < max) c.health = Math.min(max, c.health + p.rate * dt); }
        if (f.k === 'lotus') for (const c of m.host.chars) if (m.slot(c).state === 'down' && dist(c.pos, f) <= f.r) { f.done[c.id] = (f.done[c.id] ?? 0) + dt; if (f.done[c.id] >= p.raise) { f.done[c.id] = 0; m.raise(c, who ? this.reviveHp(m.slot(who)) : RULES.reviveHp, f.owner); if (who && m.standing(who)) this.event('revive', who, c); } }
      }
      if (f.k === 'rain' && who && t >= (f.next ?? 0)) {
        const p = GIFTS.arrow_rain.p, part = 1 / Math.ceil(p.duration / p.every), b = m.boss; f.next = (f.next ?? t) + p.every;
        for (const o of [...m.mobs.list]) if (o.lair < 0 && dist(o, f) <= f.r + MOBS[o.kind].radius) m.direct(who, o, p.mob * part);
        if (b?.vulnerable && dist(b, f) <= f.r + RULES.nade.boss) m.directBoss(who, p.boss * part);
      }
      if (f.k === 'trail' && who) for (const o of [...m.mobs.list]) if (small(o) && !f.done[o.id] && inside({ k: 'strip', x: f.x, z: f.z, yaw: f.yaw, len: f.len, w: f.r * 2 }, o.x, o.z, 0, 0.3)) { f.done[o.id] = 1; m.direct(who, o, GIFTS.horse_hoof.p.damage); }
    }
  }
}
