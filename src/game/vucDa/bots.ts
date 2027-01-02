import { lureSpot } from './guide';
import { lineOfSight, supportBelow } from '../../world/collision';
import { inRoom, room, toWorld } from '../../world/kheVong/layout';
import type { NavPoint } from '../../world/nav';
import { magOf, type Character } from '../character';
import { BOSS_RULES, BOTS, MOBS, SIDE, type BotRole } from './config';
import { LOOKS, type Device } from './devices';
import type { Mob, Part, Unit } from './mobs';
import type { UnitRef, Use, VucDaMode } from './mode';
import { isLock } from './puzzles';
import { GIFTS, keyed, type SealGroup } from './an';
import { isElite } from './rules';
import { SIDE_TEXT } from './sideTypes';
import { dist, escape, fwd, inside, wrap, yawTo, type Strike } from './strikes';

/** Cách bot nghĩ và ngắm (KheVong_23.md mục 6, AI đồng đội): số chỉnh được gom ở đây, không đổi theo độ khó. */
export const BOT = {
  think: [0.12, 0.2], react: [0.4, 0.75], turn: 5.5, aim: 2.8 * (Math.PI / 180), /** Phần đòn bot không kịp để ý (như người thật mải bắn). */ blind: 0.42, /** Phần lượt bot chọn nhầm van / gương. */ wrong: 0.12, /** Bắn theo loạt: giây bắn, giây nghỉ. */ burst: [0.7, 0.5], settle: 0.35, /** Kết liễu boss: tới gần món phải bắn chừng này mét. */ finish: 36, fire: 0.05, lease: 1, stuck: 1.5, tries: 3,
  /** Chờ quái ra thì đi dạo quanh sân: mỗi chặng dài bấy nhiêu mét, tới nơi dừng ngó bấy nhiêu giây, không xa người dẫn đầu quá `far`, không sát ai quá `near`. */ stroll: { leg: [4, 9], rest: [0.3, 1.4], far: 15, near: 2.5 },
  medkit: 0.5, spread: [4, 7], keep: { wave: 9, boss: 12 }, /** Khoá trên thân boss bị che: vòng tìm chỗ bắn cách khoá chừng này (m). */ lockRing: [8, 11], kite: 4.5, finishPad: 0.3, hunt: 4, /** Khoảng trống chừa quanh miệng hang quái khi chọn chỗ đứng (m). */ mouth: 4, /** Tới gần chừng này thì dừng lại giữ F: người gục; máy và thùng đạn có hộp chặn nên đứng xa hơn, vẫn trong RULES.useRange. */ reach: { revive: 1.4, prop: 2.1 },
  /** Đi nấp trước đòn cả sân bao lâu (giây dư). */ hide: 1.1,
  /** Né ngang lúc bắn tại chỗ: phần tốc độ chạy. Súng nặng cũng né (nhờ `pace` bước vẫn đủ nhanh để thắng ma sát): bot lỡ mắt `blind` số đòn, đứng ghì một chỗ là lãnh trọn. */
  strafe: 0.35,
  /** Bot mang súng nặng vẫn chạy ít nhất chừng này m/s (bằng người cầm AK), để kịp né đòn, kịp cứu người và không tụt lại sau đội. */
  pace: 5.45,
  /** Hệ số sát thương súng chính của bot, bù cho súng máy tản rộng. Người chơi không được cộng.
   * Đo bằng vuc-da-sim, 60 lượt mỗi mức (sai số khoảng ±12 điểm), tỉ lệ thắng Thường / Khó: đội toàn AK trước đây 63% / 48%; bot bốc trong `BOT_POOL` với ×1,1 là 60% / 52%. */
  gun: 1.1,
  /** Mỗi sân một thùng đạn: tối đa `team` bot đi lấy một lượt. low: còn dưới phần kho này thì đi; calm: lúc sân sạch quái thì đi sớm hơn, trong `far` m; áp tải xe mà có từ `swarm` con trong `near` m quanh mình thì ở lại đánh tới khi súng chính cạn hẳn. */
  ammo: { team: 2, low: 0.25, calm: 0.6, far: 30, swarm: 3, near: 14 },
} as const;

/** Mỗi vai bot thích nhóm ấn nào. */
const WANTS: Record<BotRole, Partial<Record<SealGroup, number>>> = {
  front: { guard: 4, fight: 2, speed: 2, control: 2, grow: 2 }, medic: { heal: 4, team: 3, guard: 2, skill: 1 },
  tech: { quest: 4, control: 3, skill: 2, ammo: 2, team: 2 }, gunner: { fight: 4, ammo: 3, grow: 3, team: 1 },
};
/** Ấn bot dùng giỏi hoặc dùng dở hơn người: súng lửa phải áp sát, súng nảy từ đầu cần ngắm đầu. */
const BOT_SEALS: Record<string, number> = { forge_flame: -6, echo_shot: -2, spring_boots: -1, whirlwind: -1 };
/** Ấn cả đội không cộng dồn: đồng đội có rồi thì thôi. */
const ONE_IS_ENOUGH = new Set(['east_spirit', 'sky_hammer', 'miner_guide', 'war_flag']);

interface P3 { x: number; y: number; z: number }
interface Mind {
  c: Character; role: BotRole; react: number; next: number;
  goal: P3 | null; path: NavPoint[] | null; pi: number; pathAt: number; pathFor: P3 | null;
  use: { kind: Use['kind']; id: number } | null; target: UnitRef | null; targetAt: number; seenAt: number; dodge: P3 | null; task: string;
  mark: { x: number; z: number; t: number }; fails: number; noise: { x: number; y: number; t: number }; side: number; strafeAt: number; avoid: Map<string, number>; nadeAt: number; follow: number;
  /** Chỗ đang đi dạo tới, và lúc được đi chặng kế; `calm`: đang đi dạo thì bước thong thả. */ stroll: P3 | null; strollAt: number; calm: boolean;
}
/** Quyền tạm cho một việc: một người cứu một nạn nhân, một người một máy. */
interface Lease { by: number; until: number }
const TECH: BotRole[] = ['tech', 'front', 'gunner', 'medic'];

/** Đồng đội bot: điều phối viên giao việc theo quyền tạm, mỗi bot tự né, đi và bắn bằng cùng đường với người thật. */
export class VucDaBots {
  private minds = new Map<number, Mind>();
  private leases = new Map<string, Lease>();
  constructor(private m: VucDaMode) {}

  reset() { this.leases.clear(); for (const b of this.minds.values()) { b.goal = b.path = b.use = b.target = b.dodge = null; b.fails = 0; b.avoid.clear(); } }
  roleIndex(c: Character) { const i = BOTS.findIndex((b) => b.name === c.name); return i >= 0 ? i : Math.max(0, this.m.host.chars.indexOf(c)) % BOTS.length; }
  private mind(c: Character): Mind {
    let b = this.minds.get(c.id);
    if (!b) this.minds.set(c.id, b = {
      c, role: BOTS[this.roleIndex(c)].role, react: BOT.react[0] + this.m.rand() * (BOT.react[1] - BOT.react[0]), next: 0, goal: null, path: null, pi: 0, pathAt: 0, pathFor: null, use: null, target: null, targetAt: 0, seenAt: 0, dodge: null, task: '',
      mark: { x: c.pos.x, z: c.pos.z, t: 0 }, fails: 0, noise: { x: 0, y: 0, t: 0 }, side: this.m.rand() < 0.5 ? -1 : 1, strafeAt: 0, avoid: new Map(), nadeAt: 0, follow: this.roleIndex(c), stroll: null, strollAt: 0, calm: false,
    });
    return b;
  }

  update(dt: number) {
    const m = this.m, t = m.time;
    if (m.frozen) return;
    for (const [k, l] of this.leases) if (t > l.until) this.leases.delete(k);
    for (const c of m.host.chars) {
      if (c.human || !c.alive) continue;
      const b = this.mind(c), s = m.slot(c);
      if (s.state === 'down') { m.use(c, false, dt); this.crawl(b, dt); continue; }
      if (s.state !== 'up') continue;
      if (t >= b.next) { b.next = t + BOT.think[0] + m.rand() * (BOT.think[1] - BOT.think[0]); this.think(b); s.task = b.task; }
      this.act(b, dt);
    }
  }

  // ───────────────────────── Chọn ấn ─────────────────────────

  /** Ô ấn bot lấy: vai nào thích nhóm nấy (WANTS), ấn đồng đội đã có thì bớt thích, sắp đủ kỹ năng bấm phím thì ngại lấy thêm; hoà thì ô đầu. */
  pickGift(c: Character): number {
    const m = this.m, s = m.slot(c), want = WANTS[this.mind(c).role], others = m.host.chars.filter((o) => o !== c).flatMap((o) => m.slot(o).took), keys = keyed(s).length;
    const value = (id: string) => { const g = GIFTS[id]; return (want[g.group] ?? 0) + (BOT_SEALS[id] ?? 0) - others.filter((x) => x === id).length * (ONE_IS_ENOUGH.has(id) ? 9 : 0.5) - (g.manual ? keys * 0.4 : 0); };
    let best = -1;
    s.offer.forEach((id, i) => { if (m.canTake(s, i) && (best < 0 || value(id) > value(s.offer[best]))) best = i; });
    return best;
  }
  /** Dùng kỹ năng bấm phím khi đáng dùng. */
  private useGift(b: Mind) {
    const s = this.m.slot(b.c);
    if (!b.use) for (const [k, id] of keyed(s).entries()) if (this.m.gifts.ready(s, id) && !this.m.gifts.running(b.c, s, id) && this.worth(b, id) && this.m.gifts.use(b.c, k)) return;
  }
  /** Lúc này kỹ năng `id` có đáng bấm không. */
  private worth(b: Mind, id: string): boolean {
    const m = this.m, c = b.c, s = m.slot(c), p = GIFTS[id].p, lost = (o: Character) => m.hpMax(o) - o.health;
    const foes = (r: number, at: { x: number; z: number } = c.pos) => m.mobs.list.filter((o) => o.lair < 0 && !isElite(o.kind) && dist(o, at) < r).length, threat = () => this.known(b).some((k) => k.fire - m.time < 0.8 && inside(k.shape, c.pos.x, c.pos.z, c.pos.y, 0.3));
    const hurtNear = (hp: number) => m.up().filter((o) => lost(o) > hp && dist(o.pos, c.pos) < p.radius).length, downNear = () => this.downed().some((o) => dist(o.pos, c.pos) < p.radius);
    const mark = () => { const at = b.target && b.target.kind !== 'device' && b.target.kind !== 'side' ? this.aim(b.target, c) : null; return at && lineOfSight(m.host.boxes, this.eye(c), at) && this.offAim(c, at) < 0.05 ? at : null; };
    switch (id) {
      case 'bull_horn': return threat() || (foes(5) >= 3 && c.health < m.hpMax(c) * 0.6);
      case 'iron_armour': return m.boss ? !!m.boss.weak || threat() : foes(12) >= 4;
      case 'cat_bell': return foes(p.radius) >= 2 && !m.devices.some((d) => m.openDevice(d) && dist(d, c.pos) < 5);
      case 'goat_ice': return foes(p.radius) >= 2;
      case 'gong': return foes(p.radius) >= 3;
      case 'firecracker': return foes(p.radius) >= 2;
      case 'spring_boots': return !!b.dodge && dist(b.dodge, c.pos) > 2.5 && c.hSpeed() > 2;
      case 'whirlwind': return !!b.dodge && dist(b.dodge, c.pos) > 3.5;
      case 'med_beacon': return hurtNear(15) >= 2;
      case 'lotus_lamp': return downNear() || hurtNear(45) >= 2;
      case 'ginger_tea': return lost(c) > p.heal;
      case 'field_kit': return m.up().some((o) => lost(o) > p.heal && dist(o.pos, c.pos) < p.range);
      case 'spare_mag': { const w = c.slots.primary; return !!w && !!b.target && w.mag <= magOf(w) * 0.12 && w.reserve > magOf(w); }
      case 'fog_bomb': return (this.downed().some((o) => dist(o.pos, c.pos) < 4) && foes(16) > 0) || (!m.boss && foes(9) >= 3 && c.health < m.hpMax(c) * 0.6);
      case 'cleanser': return threat() || m.up().some((o) => m.time < m.slot(o).slow && dist(o.pos, c.pos) < p.radius);
      case 'arrow_rain': { const at = mark(); return !!at && (b.target!.kind === 'boss' ? !!m.boss?.vulnerable : foes(p.radius, at) >= 3); }
      case 'hunter': return !!mark();
      default: void s; return false;
    }
  }

  // ───────────────────────── Nghĩ ─────────────────────────

  /** Vùng đánh bot đã kịp nhận ra (mỗi bot chậm 0,35–0,6 giây từ lúc có dấu báo). */
  private known(b: Mind): Strike[] { const t = this.m.time; return this.m.strikes.filter((s) => !s.mark && t >= s.start + b.react && t < s.until + 0.05 && !this.missed(b, s)); }
  /** Bot có lỡ mắt với đòn này không: cố định theo đòn và người, nên không nhấp nháy giữa các lần nghĩ. Đòn lớn cả sân thì luôn thấy. */
  private missed(b: Mind, s: Strike) { return s.shape.k !== 'all' && this.dice(b, s.id * 127.1) < BOT.blind; }
  /** Số 0…1 cố định theo người và một mã. */
  private dice(b: Mind, key: number) { const v = Math.sin(key + b.c.id * 311.7 + this.m.seed * 0.37) * 43758.5453; return v - Math.floor(v); }
  private claim(key: string, c: Character): boolean { const l = this.leases.get(key), t = this.m.time; if (l && l.by !== c.id) return false; this.leases.set(key, { by: c.id, until: t + BOT.lease }); return true; }
  private free(key: string, c: Character) { const l = this.leases.get(key); return !l || l.by === c.id; }
  /** Người thật đang cứu / vận hành thì bot không giành. */
  private taken(kind: Use['kind'], id: number, c: Character) { return this.m.host.chars.some((o) => o !== c && this.m.slots.get(o.id)?.use?.kind === kind && this.m.slots.get(o.id)!.use!.id === id); }

  private think(b: Mind) {
    const m = this.m, c = b.c, s = m.slot(c);
    b.goal = null; b.use = null; b.task = ''; b.calm = false;
    b.dodge = this.dodge(b);
    if (m.march) { b.target = null; b.dodge = null; b.goal = m.marchSpot(b.follow); b.task = 'Sang ải kế'; return; }
    if (!m.fighting) { b.task = 'Chuẩn bị'; b.target = null; this.stroll(b); return; }
    this.pickTarget(b);
    this.useGift(b);
    if (this.hide(b)) return;
    const job = this.job(b);
    if (job) { b.goal = job.at; b.use = job.use; b.task = job.task; return; }
    if (this.wantAmmo(b)) return;
    if (c.health < m.hpMax(c) * BOT.medkit && s.kits > 0 && !b.dodge && this.nearest(c) > 4) { m.startHeal(c); b.task = 'Dùng túi cứu thương'; }
    this.station(b);
    b.goal = this.offMouth(c, b.goal);
  }

  /** Tránh đòn: chỗ an toàn gần nhất theo những vùng đã nhận ra. */
  private dodge(b: Mind): P3 | null {
    const m = this.m, c = b.c, t = m.time, seen = this.known(b).filter((s) => s.shape.k !== 'all');
    const hot = seen.filter((s) => { if (s.hits.has(c.id) || !inside(s.shape, c.pos.x, c.pos.z, c.pos.y, 0.45)) return false; return !s.from || s.owner >= 0 || !this.covered(s, c.pos); });
    if (!hot.length) return null;
    // Đang giữ F mà xong kịp rồi vẫn thoát được với 0,3 giây dư thì làm nốt
    const u = m.slot(c).use, fire = Math.min(...hot.map((s) => s.fire));
    let e = escape(m.ground, c.pos, seen.map((s) => s.shape)) ?? escape(m.ground, c.pos, hot.map((s) => s.shape));
    // Đòn quét từng làn: làn bên cạnh tắt trước khi làn mình cháy thì đứng sát mép chờ rồi bước sang
    const early = seen.filter((s) => s.until + 0.55 < fire && !hot.includes(s));
    if (early.length) {
      const f = escape(m.ground, c.pos, seen.filter((s) => !early.includes(s)).map((s) => s.shape));
      if (f && (!e || f.d < e.d - 0.5)) { const burn = early.filter((s) => inside(s.shape, f.x, f.z, c.pos.y, 0.2)), k = burn.length ? Math.max(0, f.d - 1.9) / (f.d || 1) : 1; e = { x: c.pos.x + (f.x - c.pos.x) * k, z: c.pos.z + (f.z - c.pos.z) * k, d: f.d * k }; }
    }
    // Người đang dụ đòn đứng yên tới khi nhịp cần thiết khoá vùng, miễn là sau đó vẫn chạy kịp
    const stay = m.boss?.baiting && m.boss.target === c.id ? m.boss.stayUntil : 0;
    if (e && t < stay && (fire - stay) * 4.4 > e.d) return null;
    if (u && e && t + (u.need - u.held) + e.d / 4.6 + BOT.finishPad < fire) return null;
    if (!e) { const f = fwd(c.yaw); return { x: c.pos.x - f.x * 3, y: c.pos.y, z: c.pos.z - f.z * 3 }; }
    return { x: e.x, y: c.pos.y, z: e.z };
  }
  private covered(s: Strike, p: P3) { return !!s.from && [0.5, 1.2].every((h) => !lineOfSight(this.m.host.boxes, s.from!, { x: p.x, y: p.y + h, z: p.z })); }

  /** Đòn cả sân: tới lúc phải chạy thì bỏ mọi việc đi nấp sau vật chắn. true: đang đi nấp. */
  private hide(b: Mind): boolean {
    const m = this.m, c = b.c, all = this.known(b).find((s) => s.shape.k === 'all');
    if (!all) return false;
    const g = m.shelterPath(c);
    if (!g) return false;
    const u = m.slot(c).use;
    if (m.time + g.d / 4.4 + BOT.hide + (u ? u.need - u.held : 0) < all.fire && (u || this.puzzleWork())) return false;   // còn kịp làm nốt máy rồi mới chạy
    b.goal = { x: g.x, y: 0, z: g.z }; b.task = 'Nấp sau vật chắn'; b.dodge = null;
    return true;
  }
  private puzzleWork() { const st = this.m.boss?.puzzle.current; return !!st && (st.t === 'use' || st.t === 'shoot'); }
  private team() { return this.m.up().filter((c) => !c.human); }
  private downed() { return this.m.host.chars.filter((c) => c.alive && this.m.slot(c).state === 'down'); }
  private nearest(c: Character) { return Math.min(99, ...this.m.mobs.list.map((o) => dist(o, c.pos))); }
  /** Bot hợp việc nhất: gần hơn, đúng vai được cộng điểm, bỏ người đang giữ việc khác hoặc đang cứu. */
  private best(at: { x: number; z: number }, key: string, roles: BotRole[]): Character | null {
    const l = this.leases.get(key), hold = l && this.m.char(l.by);
    if (hold && this.m.standing(hold)) return hold;
    const others = [...this.leases].filter(([k]) => k !== key), busy = new Set(others.map(([, v]) => v.by)), tied = new Set(others.filter(([k]) => k !== 'hold' && !k.startsWith('ammo')).map(([, v]) => v.by));
    const v = (c: Character) => dist(c.pos, at) + Math.max(0, roles.indexOf(this.mind(c).role)) * 3 + (c.health < 35 ? 6 : 0) + (this.m.boss?.target === c.id && this.m.boss.attacking ? 8 : 0);
    const team = this.team(), able = team.filter((c) => !(team.length > 1 && c.id === this.m.standIn && /^(bait|machine|plate)/.test(key))).filter((c) => (this.mind(c).avoid.get(key) ?? 0) < this.m.time).sort((a, b) => v(a) - v(b));
    // Hết người rảnh: người đang giữ vòng / đi lấy đạn bỏ đó ra làm, không thì bot sống sót cuối cùng đứng chờ mãi
    return able.find((c) => !busy.has(c.id)) ?? able.find((c) => !tied.has(c.id)) ?? null;
  }

  private job(b: Mind): { at: P3; use: Mind['use']; task: string } | null {
    const m = this.m, c = b.c, t = m.time, o = m.order;
    // Cứu người: sắp hết giờ trước; hai người gục thì cử hai người
    for (const d of this.downed().sort((p, q) => m.slot(p).bleed - m.slot(q).bleed)) {
      const key = `revive${d.id}`;
      if (this.taken('revive', d.id, c) && !m.slot(c).use) continue;
      const wait = m.strikes.some((s) => s.owner === -1 && !s.mark && s.shape.k !== 'all' && inside(s.shape, d.pos.x, d.pos.z, d.pos.y, 0.6));
      if (wait && m.slot(d).bleed > 6) continue;
      if (this.best(d.pos, key, o?.kind === 'revive' && o.id === d.id ? [] : ['medic', 'front', 'tech', 'gunner']) === c && this.claim(key, c)) return { at: { x: d.pos.x, y: d.pos.y, z: d.pos.z }, use: { kind: 'revive', id: d.id }, task: `Tới cứu ${d.name} (${Math.round(dist(d.pos, c.pos))} m)` };
    }
    const z = this.puzzleJob(b);
    if (z) return z;
    // Kết liễu boss: hai bot lo việc riêng cùng người chơi, số còn lại giữ chân quái
    const f = m.quest.boss ? m.quest.chore(c) : null;
    if (f && (c.id === m.standIn || ['fin1', 'fin2'].some((k) => this.leases.get(k)?.by === c.id || (this.free(k, c) && this.claim(k, c))))) {
      for (const k of ['fin1', 'fin2']) if (this.leases.get(k)?.by === c.id) this.claim(k, c);
      const w = this.duty(c, f); if (w) return w;
    }
    // Máy của hiệp
    for (const x of m.devices) {
      if (x.tag[0] !== 'W' || !m.openDevice(x) || this.taken('machine', x.id, c) || (this.nearest(c) < 3 && !m.slot(c).use)) continue;
      if (this.best(x, `machine${x.id}`, TECH) === c && this.claim(`machine${x.id}`, c)) return { at: x, use: { kind: 'machine', id: x.id }, task: x.label };
    }
    // Lệnh chuột giữa của người chơi
    if (o?.kind === 'go' && t < o.until) return { at: { x: o.x + Math.sin(b.follow * 1.7) * 2, y: o.y, z: o.z + Math.cos(b.follow * 1.7) * 2 }, use: null, task: 'Tập kết' };
    // Giữ vòng, đi cùng xe: luôn có một bot
    const k = m.task;
    if (k && m.phase === 'wave' && k.got < k.need && (k.kind === 'circle' || k.kind === 'guard' || k.kind === 'cart') && this.best(k, 'hold', ['front', 'tech', 'medic', 'gunner']) === c && this.claim('hold', c)) {
      if (k.foe) return null;   // quái đang trong vòng: đánh đã
      return { at: m.cart ? { ...m.byCart(2.1, 1.5), y: 0 } : k, use: null, task: k.name };
    }
    // Việc riêng của sân: một bot, khi không còn việc nào ở trên và quái chưa áp sát
    const calm = this.nearest(c) > BOT.kite && !this.downed().length, j = calm && m.side && !m.quest.boss ? m.quest.chore(c) : null;
    if (j && this.best(j.go ?? j.shoot ?? c.pos, 'side', TECH) === c && this.claim('side', c)) { const w = this.duty(c, j); if (w) return w; }
    const q = b.role === 'tech' && calm ? m.quest.tempt() : null;
    if (q?.act === 'use' && !this.taken('side', q.id, c) && this.claim('side', c)) return { at: q, use: { kind: 'side', id: q.id }, task: SIDE_TEXT[m.side!.kind].name };
    return null;
  }
  /** Nhận việc riêng `f` rồi đi làm; null: đang ở đúng chỗ, chỉ còn bắn. */
  private duty(c: Character, f: NonNullable<ReturnType<VucDaMode['quest']['chore']>>): { at: P3; use: Mind['use']; task: string } | null {
    const m = this.m, p = f.shoot ? m.quest.aim(f.shoot.id) : null, name = SIDE_TEXT[m.side!.kind].name;
    m.quest.send(c);
    if (f.go && !(f.use && this.taken('side', f.use.id, c))) return { at: f.go, use: f.use ? { kind: 'side', id: f.use.id } : null, task: name };
    return f.shoot && p && !(dist(p, c.pos) < BOT.finish && this.sees(c, p)) ? { at: { x: f.shoot.x, y: m.floorAt(f.shoot.x, f.shoot.z), z: f.shoot.z }, use: null, task: name } : null;
  }
  /** Bot đóng vai người thật khi đo độ khó: đọc xong bước mới rồi mới làm. */
  private slow(c: Character) { const s = this.m.boss?.puzzle.s; return c.id === this.m.standIn && !!s && this.m.time < s.from + BOSS_RULES.read; }
  /** Bước giải giáp đang chờ: dụ đòn, giữ F, đứng tấm áp lực. Bắn chốt nằm ở phần chọn mục tiêu. */
  private puzzleJob(b: Mind): { at: P3; use: Mind['use']; task: string } | null {
    const m = this.m, c = b.c, boss = m.boss, pz = boss?.puzzle, st = pz?.current;
    if (!boss || !pz || !st || m.time < pz.s.armedAt + b.react || this.slow(c)) return null;
    const man = c.id === m.standIn ? lureSpot(m, c) : null;
    if (man) return { at: man, use: null, task: st.text };
    if (st.t === 'bait' || (pz.bait && boss.target === c.id)) {
      const st = pz.bait;
      if (!st || !boss.baiting || c.id === m.standIn) return null;
      if (pz.def.pair) {   // hai người hai bên: ai gần bên nào thì ra bên đó; bên nào đã có người thật đứng thì thôi
        for (const i of [0, 1]) {
          const g = pz.lure(i), d = m.devices.find((x) => x.tag === st.ids[i]);
          if (!g || !d || d.state !== 'ready' || m.people().some((o) => o !== c && dist(o.pos, g) < 3)) continue;
          if (this.best(g, `bait${i}`, ['front', 'tech', 'gunner', 'medic']) === c && this.claim(`bait${i}`, c)) return { at: { ...g, y: m.floorAt(g.x, g.z) }, use: null, task: st.text };
        }
        return null;
      }
      // Cần hai trụ khác nhau: một bot nữa đón sẵn ở trụ thứ hai
      if (st.need === 2 && !pz.s.got.length && boss.target !== c.id) { const g = pz.lure(1); if (g && this.best(g, 'bait1', ['tech', 'gunner', 'medic', 'front']) === c && this.claim('bait1', c)) return { at: { ...g, y: m.floorAt(g.x, g.z) }, use: null, task: st.text }; }
      if (boss.target !== c.id) { const l = this.leases.get('bait1'), g = l?.by === c.id ? pz.lure(0) : null; if (!g) return null; this.claim('bait1', c); return { at: { ...g, y: m.floorAt(g.x, g.z) }, use: null, task: st.text }; }
      const g = pz.spotNow();
      return g ? { at: { ...g, y: m.floorAt(g.x, g.z) }, use: null, task: st.text } : null;
    }
    if (st.t === 'shoot' && pz.mayWork(c)) {   // vật phải bắn bị che: lại gần cho thấy
      const d = m.devices.find((x) => st.ids.includes(x.tag) && x.state === 'ready' && (!st.real || x.tell === 1));
      if (d && !this.sees(c, { x: d.x, y: d.y + (LOOKS[d.look].y0 + LOOKS[d.look].y1) / 2, z: d.z })) return { at: d, use: null, task: st.text };
      const k = st.ids.find((x) => isLock(x) && boss.locks[x] === 'lit'), g = k && !boss.bare(k, this.eye(c)) ? this.lockSpot(c, k) : null;
      if (g) return { at: g, use: null, task: st.text };
    }
    if (st.t === 'use' && st.order && !pz.s.wait && m.people().length && !m.isPerson(c)) {   // món phải làm theo thứ tự: món đang sáng có người lo rồi thì một bot đứng sẵn ở món sau
      const d = m.devices.find((x) => st.ids.includes(x.tag) && x.state === 'off'), now = m.devices.find((x) => st.ids.includes(x.tag) && x.state === 'ready'), by = now && this.leases.get(`machine${now.id}`)?.by;
      if (d && ((by !== undefined && by !== c.id) || (now && m.people().some((o) => dist(o.pos, now) < 3))) && this.best(d, `machine${d.id}`, TECH) === c && this.claim(`machine${d.id}`, c)) return { at: d, use: null, task: d.label };
    }
    if (st.t === 'use') {
      const wrong = st.pick && this.dice(b, Math.floor(pz.s.armedAt) * 7.3) < BOT.wrong;
      const open = m.devices.filter((d) => st.ids.includes(d.tag) && m.openDevice(d) && (!st.pick || (d.tell === 1) !== wrong) && pz.mayWork(c, d.tag)), mine = !!m.people().length && m.isPerson(c);
      for (const d of open.sort((p, q) => dist(p, c.pos) - dist(q, c.pos))) {
        if (this.taken('machine', d.id, c)) continue;
        if ((mine || this.best(d, `machine${d.id}`, TECH) === c) && this.claim(`machine${d.id}`, c)) return { at: d, use: { kind: 'machine', id: d.id }, task: d.label };
      }
    }
    if (st.t === 'stand') for (const d of m.devices.filter((x) => st.ids.includes(x.tag) && ((x.state === 'ready' && pz.mayWork(c, x.tag)) || (x.state === 'held' && x.user === c.id)))) if (((!!m.people().length && m.isPerson(c)) || this.best(d, `plate${d.id}`, ['front', 'tech', 'gunner', 'medic']) === c) && this.claim(`plate${d.id}`, c)) return { at: d, use: null, task: d.label };
    return null;
  }
  /** Chỗ gần nhất quanh boss bắn thẳng được vào khoá `id` (khoá đang bị thân nó hoặc vật che khuất). */
  private lockSpot(c: Character, id: string): P3 | null {
    const m = this.m, boss = m.boss!, at = boss.lockAt(id); if (!at) return null;
    let best: P3 | null = null, least = Infinity;
    for (const r of BOT.lockRing) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, d = Math.hypot(x - c.pos.x, z - c.pos.z);
      if (d < 1.5 || d >= least || !inRoom(m.stage, x, z, 1.2)) continue;   // sát chỗ đang đứng thì coi như đã tới, không nhúc nhích
      const y = m.floorAt(x, z); if (m.ground.isFree(x, z, y) && boss.bare(id, { x, y: y + 1.5, z })) { least = d; best = { x, y, z }; }
    }
    return best;
  }
  private wantAmmo(b: Mind): boolean {
    const m = this.m, c = b.c, p = c.slots.primary, A = BOT.ammo;
    if (!p) return false;
    const left = p.reserve + p.mag + (c.stowed ? c.stowed.reserve + c.stowed.mag : 0), share = m.ammoShare(c), calm = !m.boss && !m.mobs.list.length;
    if (m.crate && !m.crate.taken.includes(c.id) && share < 0.8 && dist(m.crate, c.pos) < 12 && !b.dodge) { b.goal = m.crate; b.task = 'Nhặt đạn'; return true; }
    if (share > (calm ? A.calm : A.low)) return false;
    if (left > 0 && m.cart && m.mobs.list.filter((o) => dist(o, c.pos) < A.near).length >= A.swarm) return false;
    if (m.boss?.weak && p.mag > 0) return false;
    const spots = m.ammoSpots().map((at, i) => ({ at, i, d: dist(at, c.pos) })).filter((x) => m.ammoLeft(c, x.i) <= 1.5).sort((a, q) => a.d - q.d);
    if (!spots.length || (share > A.low && spots[0].d > A.far)) return false;
    const mine = Array.from({ length: A.team }, (_, i) => `ammo${i}`), key = mine.find((k) => this.leases.get(k)?.by === c.id) ?? mine.find((k) => this.free(k, c));
    if (!key || !this.claim(key, c)) return false;
    b.goal = spots[0].at; b.use = { kind: 'ammo', id: spots[0].i }; b.task = 'Tiếp đạn';
    return true;
  }

  /** Không đứng chặn trước miệng hang: chỗ đứng nào lọt vào đó thì dời ra khỏi, về phía trong sân hoặc dọc vách. */
  private offMouth(c: Character, goal: P3 | null): P3 | null {
    const m = this.m, g = goal ?? { x: c.pos.x, y: c.pos.y, z: c.pos.z }, cave = m.caves.find((v) => dist(v.mouth, g) < BOT.mouth);
    if (!cave) return goal;
    const e = cave.mouth, R = BOT.mouth + 0.3, dz = Math.sqrt(R * R - Math.min(R, Math.abs(g.x - e.x)) ** 2), dx = Math.sqrt(R * R - Math.min(R, Math.abs(g.z - e.z)) ** 2);
    return [{ x: e.x - cave.side * dx, z: g.z }, { x: g.x, z: e.z + dz }, { x: g.x, z: e.z - dz }].map((p) => ({ ...p, y: m.floorAt(p.x, p.z) }))
      .filter((p) => inRoom(m.stage, p.x, p.z, 1) && m.ground.isFree(p.x, p.z, p.y)).sort((a, b) => dist(a, g) - dist(b, g))[0] ?? goal;
  }
  /** Chỗ đứng bắn khi không có việc: quanh đội / quanh boss, tản ra, có đường bắn, không chen trước mặt nhau. */
  private station(b: Mind) {
    const m = this.m, c = b.c, boss = m.boss;
    b.task ||= boss?.fin ? 'Giữ chân quái' : boss ? (boss.weak ? 'Bắn điểm yếu' : 'Bắn Boss') : 'Giữ đội hình';
    if (boss?.kind === 'hac_long_dia_tam') {   // rồng đứng yên trong giếng: mỗi người một chỗ có vật chắn gần đó
      const q = ([[17, 19], [27, 19], [37, 19], [47, 19], [32, 14]] as const)[b.follow % 5], p = toWorld(m.stage, q[0], q[1]);
      if (dist(p, c.pos) > 2.5) b.goal = p;
      return;
    }
    if (!boss && !b.target && !(m.cart && m.task && m.task.got < m.task.need) && m.mobs.list.every((o) => o.lair >= 0)) { this.stroll(b); return; }
    const near = m.mobs.list.map((o) => ({ o, d: dist(o, c.pos) })).sort((p, q) => p.d - q.d)[0];
    if ((!boss || boss.fin) && near && near.d < BOT.kite) { const g = this.back(b, near.o, 5); if (g) { b.goal = g; return; } }
    if (boss && !(boss.fin && (m.quest.rally || m.up().some((o) => o.human)))) {   // kết liễu: quây quanh người đang làm nhiệm vụ để giữ chân quái
      const want = Math.min(BOT.keep.boss, (c.slots.primary?.def.range ?? 99) * 0.7), d = dist(boss, c.pos), a = Math.atan2(c.pos.x - boss.x, c.pos.z - boss.z), crowd = m.up().find((o) => o !== c && dist(o.pos, c.pos) < 3), blocked = !b.target && m.time - b.seenAt > 1.2;
      if (d < want - 4 || d > want + 7 || crowd || blocked) {
        const turn = blocked ? 0.7 * b.side : crowd ? 0.4 * b.side : 0;
        for (const k of [0, 0.35 * b.side, -0.35 * b.side, 0.8 * b.side, -0.8 * b.side, 1.4, -1.4, 2.2]) { const x = boss.x + Math.sin(a + k + turn) * want, z = boss.z + Math.cos(a + k + turn) * want; if (inRoom(m.stage, x, z, 1.2) && m.ground.isFree(x, z, m.floorAt(x, z))) { b.goal = { x, y: m.floorAt(x, z), z }; return; } }
      }
      return;
    }
    const lead = m.up().find((x) => x.human), k = m.task, r0 = room(m.stage), centre = m.quest.rally ?? (m.cart && !boss ? m.byCart(2.6, 1.5) : k && k.got < k.need && k.kind !== 'clear' ? k : lead ? { x: lead.pos.x, z: lead.pos.z } : toWorld(m.stage, r0.width / 2, r0.depth * 0.42));
    const r = BOT.spread[0] + (b.follow % 2) * (BOT.spread[1] - BOT.spread[0]), a = (b.follow / 5) * Math.PI * 2 + 0.6, gx = centre.x + Math.sin(a) * (m.cart && !boss ? 2.6 : r), gz = centre.z + Math.cos(a) * r, g = { x: gx, y: m.floorAt(gx, gz), z: gz };
    if (dist(g, c.pos) > 3 && m.ground.isFree(g.x, g.z, g.y) && !(near && m.time - b.seenAt > BOT.hunt)) b.goal = g;
    else if (!b.target && near) { const o = near.o.lair >= 0 ? m.caveAt(near.o.x, near.o.z, 0.5)?.mouth ?? near.o : near.o; b.goal = { x: o.x, y: near.o.y, z: o.z }; }   // không thấy ai: ra tìm con gần nhất; con còn trong hang thì chờ ngoài miệng
  }
  /** Chưa có quái: đi dạo quanh sân từng chặng ngắn, dừng ngó rồi đi tiếp, không đứng im một chỗ (người dùng 2027-01-02). */
  private stroll(b: Mind) {
    const m = this.m, c = b.c, t = m.time, S = BOT.stroll, nav = m.ground;
    if (m.scene) return;
    b.calm = true;
    if (b.stroll && (dist(b.stroll, c.pos) < 0.7 || dist(b.stroll, c.pos) > S.leg[1] * 2)) { b.stroll = null; b.strollAt = t + S.rest[0] + m.rand() * (S.rest[1] - S.rest[0]); }
    if (!b.stroll && t >= b.strollAt) {
      const lead = m.up().find((x) => x.human && x !== c), turn = Math.atan2(-Math.sin(c.yaw), -Math.cos(c.yaw));
      for (let i = 0; i < 10 && !b.stroll; i++) {   // ưu tiên đi tiếp về phía trước, vướng thì rẽ dần rồi quay lại
        const a = turn + (m.rand() - 0.5) * (1.6 + i * 0.6), len = S.leg[0] + m.rand() * (S.leg[1] - S.leg[0]), x = c.pos.x + Math.sin(a) * len, z = c.pos.z + Math.cos(a) * len;
        if (!inRoom(m.stage, x, z, 1.5) || (lead && dist(lead.pos, { x, z }) > Math.max(S.far, dist(lead.pos, c.pos)))) continue;
        const y = m.floorAt(x, z);
        if (!nav.isFree(x, z, y) || !nav.walkable(c.pos.x, c.pos.z, x, z, c.pos.y, y) || m.caves.some((v) => dist(v.mouth, { x, z }) < BOT.mouth) || m.up().some((o) => o !== c && dist(o.pos, { x, z }) < S.near) || [...this.minds.values()].some((o) => o !== b && o.stroll && dist(o.stroll, { x, z }) < S.near)) continue;
        b.stroll = { x, y, z };
      }
      if (!b.stroll) b.strollAt = t + 0.5;
    }
    b.goal = b.stroll;
  }
  private back(b: Mind, o: { x: number; z: number }, len: number): P3 | null {
    const c = b.c, a0 = Math.atan2(c.pos.x - o.x, c.pos.z - o.z), nav = this.m.ground;
    for (const k of [0, 0.6 * b.side, -0.6 * b.side, 1.2 * b.side, -1.2 * b.side]) { const x = c.pos.x + Math.sin(a0 + k) * len, z = c.pos.z + Math.cos(a0 + k) * len; if (nav.walkable(c.pos.x, c.pos.z, x, z, c.pos.y, c.pos.y)) return { x, y: c.pos.y, z }; }
    b.side = -b.side;
    return null;
  }

  // ───────────────────────── Chọn mục tiêu bắn ─────────────────────────

  private eye(c: Character): P3 { return { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }; }
  private sees(c: Character, p: P3) { const e = this.eye(c); return this.m.throughMouth(e, p) && lineOfSight(this.m.host.boxes, e, p); }
  private offAim(c: Character, p: P3) { const e = this.eye(c), dx = p.x - e.x, dz = p.z - e.z; return Math.hypot(wrap(yawTo(dx, dz) - c.yaw), Math.atan2(p.y - e.y, Math.hypot(dx, dz)) - c.pitch); }
  private pickTarget(b: Mind) {
    const m = this.m, c = b.c, t = m.time, boss = m.boss, cand: { ref: UnitRef; v: number }[] = [], add = (kind: UnitRef['kind'], id: number, partId: string, v: number) => { const ref: UnitRef = { kind, id, part: partId, t: 0 }, p = this.aim(ref, c); if (p && (this.sees(c, p) || (kind === 'mob' && partId === 'body' && this.sees(c, this.high(ref, p))))) cand.push({ ref, v }); };
    for (const o of m.mobs.list) {
      const d = dist(o, c.pos), elite = isElite(o.kind), cast = o.state === 'wind' && t > o.at + b.react * 0.6 && MOBS[o.kind].breakHP > 0;
      let v = 40 - d * 1.4 + (o.target === c.id ? 5 : 0) + (d < 5 ? 10 : 0) + (1 - o.hp / o.max) * 6 + (elite ? 4 : 0) + (cast ? (elite ? 45 : 18) + (b.role === 'gunner' ? 10 : 0) : 0);
      if (o.state === 'leave') v -= 60;
      if (m.order?.kind === 'attack' && m.order.id === o.id) v += 40;
      if (o.target !== c.id && this.downed().some((x) => dist(x.pos, o) < 5)) v += 8;
      add('mob', o.id, cast ? 'cut' : 'body', v);
    }
    const q = m.quest.tempt();
    if (q?.act === 'shoot') add('side', q.id, 'side', SIDE.bot.want);
    const f = m.quest.hand(c) ? m.quest.chore(c) : null;
    if (f?.shoot) add('side', f.shoot.id, 'side', 95);
    if (f?.look && m.quest.boss && m.side!.nodes.some((n) => n.by === c.id)) add('boss', 0, 'body', 95);   // đứng trong bệ gương: nhìn vào boss là rọi trúng
    if (boss?.vulnerable && !boss.fin) {
      const pz = boss.puzzle, st = pz.current, seen = !!st && t > pz.s.armedAt + b.react * 1.5;
      if (st?.t === 'shoot' && seen && pz.mayWork(c) && !this.slow(c)) {
        const wrong = !!st.real && this.dice(b, Math.floor(pz.s.armedAt) * 3.1) < BOT.wrong;
        for (const id of st.ids) {
          if (isLock(id)) { if (boss.locks[id] === 'lit') add('boss', 0, id, 88); continue; }
          const d = m.devices.find((x) => x.tag === id);
          if (d?.state === 'ready' && (!st.real || (d.tell === 1) !== wrong)) add('device', d.id, 'device', 90);
        }
      }
      const hail = m.order?.kind === 'attack' && m.order.id === -1 ? 30 : 0;
      if (boss.weak) add('boss', 0, 'weak', 80 + hail);
      for (const p of new Set(boss.body.parts.map(([id]) => id))) add('boss', 0, p, 27 + hail - (p === 'head' ? 1 : 0));
    }
    cand.sort((p, q) => q.v - p.v);
    const top = cand[0]?.ref ?? null, cur = b.target;
    if (top && (!cur || cur.kind !== top.kind || cur.id !== top.id || cur.part !== top.part)) b.targetAt = t + (cur && top.kind === cur.kind && top.id === cur.id ? 0.15 : b.react);
    b.target = top;
    if (top || !m.mobs.list.length) b.seenAt = t;
  }
  /** Thân bị lan can che thì ngắm phần nhô lên. */
  private high(ref: UnitRef, p: P3): P3 { const o = this.m.mobs.get(ref.id); if (!o) return p; const u = this.m.mobs.unit(o); return { x: p.x, y: u.y + u.parts[0].box.maxY - 0.08, z: p.z }; }
  /** Điểm ngắm của một vùng trúng trong thế giới (vùng gần / thấy được nhất). */
  private aim(ref: UnitRef, c: Character): P3 | null {
    const m = this.m;
    if (ref.kind === 'side') return m.quest.aim(ref.id);
    if (ref.kind === 'device') { const d = m.devices.find((x) => x.id === ref.id), l = d && LOOKS[d.look]; return d && l && d.state === 'ready' ? { x: d.x, y: d.y + (l.y0 + l.y1) / 2, z: d.z } : null; }
    const o: Mob | undefined = ref.kind === 'boss' ? undefined : m.mobs.get(ref.id), units: Unit[] = ref.kind === 'boss' ? m.boss?.units() ?? [] : o ? [m.mobs.unit(o)] : [];
    let best: P3 | null = null, bd = Infinity;
    for (const u of units) for (const p of [...u.parts, ...(u.over ?? [])] as Part[]) {
      if (p.id !== ref.part && !(ref.kind === 'mob' && ref.part === 'body' && p === u.parts[0])) continue;
      const lx = (p.box.minX + p.box.maxX) / 2, lz = (p.box.minZ + p.box.maxZ) / 2, y = u.y + (p.box.minY + p.box.maxY) / 2, cs = Math.cos(u.yaw), sn = Math.sin(u.yaw);
      const w = { x: u.x + lx * cs + lz * sn, y, z: u.z - lx * sn + lz * cs }, d = dist(w, c.pos);
      if (d < bd) { bd = d; best = w; }
    }
    return best;
  }
  /** Bề ngang của thứ đang ngắm (m): ngắm vào vật nhỏ thì phải chuẩn hơn mới bóp cò. */
  private width(ref: UnitRef): number { if (ref.kind === 'side') return (this.m.quest.aim(ref.id)?.r ?? 0.6) * 0.7; if (ref.kind === 'device') { const d: Device | undefined = this.m.devices.find((x) => x.id === ref.id); return d ? LOOKS[d.look].r * 0.7 : 0.4; } return ref.kind === 'boss' ? (ref.part === 'weak' || isLock(ref.part) ? 0.3 : 0.9) : ref.part === 'cut' ? 0.2 : 0.3; }

  // ───────────────────────── Làm ─────────────────────────

  private act(b: Mind, dt: number) {
    const m = this.m, c = b.c, t = m.time, s = m.slot(c);
    let step: { x: number; z: number } | null = null, walkTo = b.dodge ?? b.goal;
    // Tới chỗ làm việc: đứng lại giữ F
    const u = b.use, near = u && b.goal && !b.dodge && dist(b.goal, c.pos) < (u.kind === 'revive' ? BOT.reach.revive : u.kind === 'ammo' ? Math.max(BOT.reach.prop, m.gifts.ammoRange(s) - 0.5) : BOT.reach.prop) && Math.abs(b.goal.y - c.pos.y) < 0.9;
    const can = near && u ? m.usable(c, u) : null, using = !!can && can.kind === u!.kind && can.id === u!.id;
    m.use(c, using, dt, u ?? undefined);
    if (using) walkTo = null;
    if (walkTo) step = b.dodge && dist(b.dodge, c.pos) < 8 && m.ground.walkable(c.pos.x, c.pos.z, b.dodge.x, b.dodge.z, c.pos.y, b.dodge.y) ? this.straight(c, b.dodge) : this.follow(b, walkTo);
    if (!s.use) this.shoot(b, dt, step);
    else if (u?.kind === 'revive') { const o = m.char(u.id); if (o) this.turn(c, yawTo(o.pos.x - c.pos.x, o.pos.z - c.pos.z), -0.5, dt); }
    // Đang bắn mà đứng tại chỗ: né ngang nhẹ, không bước hụt
    if (!step && b.target && !s.use && !s.heal && m.fighting && !b.goal) {
      if (t > b.strafeAt) { b.strafeAt = t + 0.6 + m.rand() * 0.9; b.side = -b.side; }
      const k = BOT.strafe, x = Math.cos(c.yaw) * b.side * k, z = -Math.sin(c.yaw) * b.side * k;
      if (m.ground.isFree(c.pos.x + x * 3, c.pos.z + z * 3, c.pos.y) && !this.known(b).some((q) => inside(q.shape, c.pos.x + x * 3, c.pos.z + z * 3, c.pos.y, 0.5))) step = { x, z };
    }
    // Không bước vào vùng đánh sắp nổ khi đang đứng ngoài
    if (step && !b.dodge) { const ax = c.pos.x + step.x * 0.9, az = c.pos.z + step.z * 0.9; if (this.known(b).some((k) => k.shape.k !== 'all' && k.fire - t < 1.4 && inside(k.shape, ax, az, c.pos.y, 0.35) && !inside(k.shape, c.pos.x, c.pos.z, c.pos.y, 0.35))) { step = null; b.mark.t = t; } }
    c.walking = b.calm && !b.target && !b.dodge; c.wantCrouch = false;
    if (step) step = this.rim(c, step, b.side);
    c.move(step?.x ?? 0, step?.z ?? 0, false, dt, m.host.boxes);
    this.unstick(b, !!step && !m.scene);   // đang chiếu phim thì ai cũng đứng yên, không phải kẹt
  }
  /** Bước tới có sàn không (khe ray, miệng giếng). */
  private solid(c: Character, s: { x: number; z: number }) { return [0.35, 0.8].every((d) => supportBelow(this.m.host.boxes, c.pos.x + s.x * d, c.pos.y + 0.3, c.pos.z + s.z * d, 0.1, 1.4) > -1.5); }
  /** Sắp bước ra mép khe: men theo mép thay vì bước hụt; không còn hướng nào thì đứng lại. */
  private rim(c: Character, s: { x: number; z: number }, side: number) {
    for (const a of [0, 0.5 * side, -0.5 * side, 1.1 * side, -1.1 * side, 1.6 * side, -1.6 * side]) { const cs = Math.cos(a), sn = Math.sin(a), v = { x: s.x * cs - s.z * sn, z: s.x * sn + s.z * cs }; if (this.solid(c, v)) return v; }
    return null;
  }
  private straight(c: Character, g: P3) { const dx = g.x - c.pos.x, dz = g.z - c.pos.z, d = Math.hypot(dx, dz); return d < 0.15 ? null : { x: dx / d, z: dz / d }; }
  private follow(b: Mind, g: P3): { x: number; z: number } | null {
    const c = b.c, nav = this.m.host.nav, t = this.m.time, d = dist(g, c.pos);
    if (d < 0.5) return null;
    if (d < 9 && nav.walkable(c.pos.x, c.pos.z, g.x, g.z, c.pos.y, g.y)) { b.path = null; return this.straight(c, g); }
    if (!b.path || !b.pathFor || dist(b.pathFor, g) > 1.2 || t > b.pathAt + 3) {
      b.path = nav.findPath(c.pos.x, c.pos.z, Math.round(g.x * 2) / 2, Math.round(g.z * 2) / 2, c.pos.y, g.y); b.pathAt = t; b.pathFor = { ...g }; b.pi = 0;
    }
    const p = b.path;
    if (!p?.length) return this.straight(c, g);
    while (b.pi < p.length - 1 && (dist(p[b.pi], c.pos) < 0.25 || (dist(p[b.pi], c.pos) < 0.7 && nav.walkable(c.pos.x, c.pos.z, p[b.pi + 1].x, p[b.pi + 1].z, c.pos.y, p[b.pi + 1].y)))) b.pi++;
    return this.straight(c, p[b.pi]);
  }
  /** 1,5 giây không tiến: tìm đường khác; 3 lần: nhả việc, để bot khác nhận. */
  private unstick(b: Mind, moving: boolean) {
    const c = b.c, t = this.m.time;
    if (!moving || dist(b.mark, c.pos) > 0.7) { b.mark = { x: c.pos.x, z: c.pos.z, t }; if (!moving) b.fails = 0; return; }
    if (t - b.mark.t < BOT.stuck) return;
    b.mark.t = t; b.path = null; b.fails++; b.side = -b.side;
    if (b.fails < BOT.tries) return;
    b.fails = 0; this.m.stats.botStuck++;
    this.m.log(`bot ${c.name} kẹt (${c.pos.x.toFixed(1)}, ${c.pos.z.toFixed(1)}) khi "${b.task}"`);
    for (const [k, l] of this.leases) if (l.by === c.id) { this.leases.delete(k); b.avoid.set(k, t + 6); }
    b.goal = b.use = null;
  }
  private crawl(b: Mind, dt: number) {
    const c = b.c, m = this.m, by = m.up().sort((p, q) => dist(p.pos, c.pos) - dist(q.pos, c.pos))[0];
    m.slot(c).task = 'Chờ cứu';
    const s = by && dist(by.pos, c.pos) > 1.2 ? this.straight(c, { x: by.pos.x, y: 0, z: by.pos.z }) : null;
    c.move(s && this.solid(c, s) ? s.x : 0, s && this.solid(c, s) ? s.z : 0, false, dt, m.host.boxes);
  }

  /** Xoay có giới hạn tốc độ; trả về góc còn lệch. */
  private turn(c: Character, yaw: number, pitch: number, dt: number) {
    const dy = wrap(yaw - c.yaw), dp = pitch - c.pitch, k = Math.min(1, dt * 9), max = BOT.turn * dt;
    c.yaw = wrap(c.yaw + Math.max(-max, Math.min(max, dy * k * 1.6))); c.pitch += Math.max(-max, Math.min(max, dp * k * 1.6));
    return Math.hypot(wrap(yaw - c.yaw), pitch - c.pitch);
  }
  private shoot(b: Mind, dt: number, step: { x: number; z: number } | null) {
    const m = this.m, c = b.c, t = m.time, ht = m.host.time, p = c.slots.primary, q = c.slots.secondary, mid = b.target && t >= b.targetAt ? this.aim(b.target, c) : null, at = mid && b.target!.kind === 'mob' && b.target!.part === 'body' && !this.sees(c, mid) ? this.high(b.target!, mid) : mid;
    // Đạn: đổi súng phụ khi băng chính cạn lúc quái ở sát, nạp khi rảnh
    // Hai súng chính: cạn sạch khẩu đang cầm thì lấy khẩu kia trước khi xuống súng lục; lúc rảnh mà súng tạo tác đã có lại đạn thì cầm lại nó
    const alt = c.stowed;
    if (p && alt && c.current === 'primary' && alt.mag + alt.reserve > 0 && (p.mag + p.reserve === 0 || (!at && alt.def.forge && alt.mag + alt.reserve >= magOf(alt))) && !c.isReloading(ht)) { m.swapGun(c); return; }
    if (p && c.current !== 'primary' && p.mag + p.reserve > 0 && (!at || (c.weapon.mag === 0 || this.nearest(c) > 7)) && !c.isReloading(ht)) m.host.switchWeapon(c, 'primary');
    else if (p && q && c.current === 'primary' && p.mag === 0 && q.mag > 0 && (p.reserve === 0 || (this.nearest(c) < 4 && b.target?.kind === 'mob'))) m.host.switchWeapon(c, 'secondary');
    const w = c.weapon, pz = m.boss?.puzzle;
    if (w.def.kind !== 'knife' && w.reserve > 0 && !c.isReloading(ht) && (w.mag === 0 || (!at && w.mag < (w.cap ?? w.def.mag) * 0.55) || (m.boss && !m.boss.weak && !pz?.active && w.mag < (w.cap ?? w.def.mag) * 0.3))) m.host.startReload(c);
    if (!at) { if (step) this.turn(c, yawTo(step.x, step.z), 0, dt); return; }
    // Lựu đạn vào cụm quái
    if (m.fighting && c.grenades.length && t > b.nadeAt && b.target?.kind === 'mob') {
      const o = m.mobs.get(b.target.id), d = o ? dist(o, c.pos) : 0;
      if (o && d > 7 && d < 15 && m.mobs.list.filter((x) => dist(x, o) < 3.2).length >= 3) { b.nadeAt = t + 12; const yaw = c.yaw, pitch = c.pitch; c.yaw = yawTo(o.x - c.pos.x, o.z - c.pos.z); c.pitch = Math.min(0.5, 0.012 * d + 0.02); m.throwNade(c); c.yaw = yaw; c.pitch = pitch; }
      else b.nadeAt = t + 0.6;
    }
    if (t > b.noise.t) { const e = BOT.aim * (1 + c.hSpeed() * 0.12); b.noise = { x: (m.rand() + m.rand() - 1) * e, y: (m.rand() + m.rand() - 1) * e * 0.7, t: t + BOT.settle }; }
    const e = this.eye(c), dx = at.x - e.x, dz = at.z - e.z, d = Math.hypot(dx, dz) || 0.1, kick = Math.min(5, c.recoil) * 0.004;
    const off = this.turn(c, yawTo(dx, dz) + b.noise.x, Math.atan2(at.y - e.y, d) + b.noise.y - kick, dt);
    // Súng 6 nòng: thấy quái là giữ cò cho nòng quay sẵn (chưa ra đạn), đủ đà thì bắn liền không nghỉ loạt
    const hold = w.def.spinUp?.hold, rev = hold && c.current === 'primary' && c.spin < 1;
    if (d <= w.def.range && (rev || (off < Math.max(BOT.fire, Math.atan2(this.width(b.target!), d)) && (hold || (t + b.follow * 0.31) % (BOT.burst[0] + BOT.burst[1]) < BOT.burst[0]))) && m.canShoot(c)) { c.semiReady = true; m.host.tryFire(c, true); }
  }
}
