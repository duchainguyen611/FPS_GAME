/**
 * Bot của chế độ Đại Dịch, chơi được cả ba vai (đặc tả mục 13). Mỗi bot là một máy trạng thái + chấm điểm:
 * Prepare, HumanDefend, HumanEscape, HumanSupply, ZombiePursue, ZombieSkill, HeroFight, HeroRetreat, Respawn, Spectate.
 *
 * Không gian lận: chỉ biết kẻ địch qua tầm nhìn (góc nhìn + không vướng tường / khói), âm thanh trong bán kính (vị trí ước
 * lượng), tin đồng đội vừa thấy (có hạn), và vị trí thấy cuối cùng. Đi, bắn, cào, kỹ năng đều qua cùng hàm và luật với người.
 */
import { Vector3 } from 'three';
import { clamp, DEG, wrapAngle, yawTo } from '../../core/math';
import { hear } from '../../ai/perception/hearing';
import { blockedAt, floorAt, lineOfSight, supportBelow } from '../../world/collision';
import type { NavPoint } from '../../world/nav';
import { AREAS, CAGE, HOP, JUMP_LINKS, landing, LEAP_LINKS, mustCrawl, PERCHES, RAMPART, type Area, type At, type Climb, type Perch } from '../../world/coLang/layout';
import { RADIUS, type Character } from '../character';
import { pickBotGun } from '../botGuns';
import { WEAPONS, type GrenadeId, type GunId } from '../weapons';
import { AI, BOT, CLAW, clawOf, clawRange, HEROES, HERO_LIST, HERO_REACH_Y, HERO_WINDOW, IMPULSE, INFECTION, PARASITE, REGEN, SCORE, SKILL, THROW, ZOMBIES, type HeroId } from './config';
import { GRENADE_RULES } from '../grenadePhysics';
import { HOPS, landed, steerJump } from './hops';
import { reserveFrac, type InfectionMode } from './mode';
import { stepOrb } from './orbs';
import { InfectionTactics, loadTactics, saveTactics } from './tactics';

export type BotState = 'Prepare' | 'HumanDefend' | 'HumanEscape' | 'HumanSupply' | 'ZombiePursue' | 'ZombieSkill' | 'HeroFight' | 'HeroRetreat' | 'Respawn' | 'Spectate';

/** Điều một bot biết về một kẻ địch. */
interface Known { x: number; y: number; z: number; /** Hướng chạy lúc thấy. */ vx?: number; vz?: number; t: number; visible: boolean; /** Lúc bắt đầu phản ứng được. */ react: number }

interface Mind {
  c: Character;
  state: BotState;
  nextThink: number;
  known: Map<number, Known>;
  target: number | null;
  /** Đích đang đi, đường đi và chỉ số mốc. */
  goal: At | null;
  path: NavPoint[] | null;
  pi: number;
  pathAt: number;
  /** Chống kẹt: chỗ và lúc còn tiến triển, số lần đi lại đường thất bại. */
  mark: { x: number; z: number; t: number };
  fails: number;
  dodge: { x: number; z: number; until: number };
  jumpAt: number;
  /** Khu đang giữ và chỗ đứng. */
  area: Area | null;
  post: At | null;
  moveAt: number;
  scanYaw: number;
  scanAt: number;
  /** Sai số ngắm hiện tại (radian), đổi chậm. */
  errY: number;
  errP: number;
  errAt: number;
  /** Cá tính (0..1): thích giữ chỗ cao, thích chạy, thích đi đường vòng. */
  hold: number;
  roam: number;
  flank: number;
  strafe: number;
  strafeAt: number;
  heroAt: number;
  nadeAt: number;
  hurtSum: number;
  hurtAt: number;
  deathsHere: number;
  /** Đường vòng: đi qua khu này trước. */
  via: At | null;
  avoid: Map<number, number>;
  jump: { via: At[]; i: number; until: number } | null;
  /** Lối nhảy đã chọn để lên một bệ cao. */
  climb: { perch: string; way: Climb } | null;
  /** Lúc bot chọn xong chủng khi đang biến đổi. */
  turnPickAt: number;
  /** Bắt đầu đợi đàn lúc nào (chiến thuật tụ đàn). */
  waitAt: number;
  /** Đồng đội đang đi nhặt đạn mà mình bảo kê. */
  cover: number | null;
  /** Zombie nháy đỏ đang lao vào chém. */
  prey: number | null;
  /** Zombie yếu đang lui về đứng hồi máu; lúc được xét lui lần nữa. */
  mending: boolean;
  mendAt: number;
  /** Góc ném đang giữ tới lúc quả rời tay. */
  lob: { yaw: number; pitch: number; power: number; until: number; thrown: boolean } | null;
  lobAt: number;
  cutAt: number;
  /** Lần cuối tiến gần mục tiêu thêm được: khoảng cách và lúc đó. */
  gain: { id: number; d: number; t: number };
  /** Nhát của địch vừa để ý: ai, nhát thứ mấy, lúc kịp phản ứng. */
  seen: { id: number; n: number; at: number };
}

/** Nửa bề rộng trong tường bao Di Tích Cổ (m). */
const HALF = { x: 38.5, z: 31.5 };
const _eye = new Vector3(), _t = new Vector3();
const GUNS = (kinds: string[], slot: string) => (Object.values(WEAPONS).filter((d) => d.slot === slot && kinds.includes(d.kind)).map((d) => d.id) as GunId[]);
/** Nhóm súng bot chọn trong shop (đa dạng theo nhóm, mục 13.2). */
const POOLS: { ids: GunId[]; w: number }[] = [
  { ids: ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'aug', 'sg553', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70'], w: 0.4 },
  { ids: GUNS(['smg'], 'primary'), w: 0.22 },
  { ids: GUNS(['shotgun'], 'primary'), w: 0.12 },
  { ids: ['m249', 'negev', 'm240b', 'm240_tesla', 'rpk', 'gatling'], w: 0.2 },
  { ids: ['kar98k', 'vsk94', 'm200', 'barrett'], w: 0.06 },   // bắn tỉa: ít thôi, quái áp sát thì khó đỡ
];
const NADES: GrenadeId[][] = [['luuNo', 'luuChay'], ['luuNo', 'luuNo'], ['luuChay', 'luuNo']];
const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
/** Vị trí ước lượng theo tiếng động có thể lọt ra ngoài tường bao: kéo về trong bản đồ. */
const inMap = (x: number, y: number, z: number) => {
  const w = clamp(z, -HALF.z, HALF.z);
  // Dưới chân tường thành là khối đặc: lấy mép sân sát tường
  const west = y < 1 && w > RAMPART.z0 - 1 && w < RAMPART.z1 + 1 ? RAMPART.x1 + 1 : -HALF.x;
  return { x: clamp(x, west, HALF.x), y, z: w };
};
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** Mọi lối nhảy tắt từ mặt đất lên sàn trên. */
const LINKS = [...JUMP_LINKS, ...LEAP_LINKS];
const inside = (a: Area, p: { x: number; y: number; z: number }) => (!a.perch || Math.abs(p.y - a.y) < 0.6) && p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1;
const on = (p: { x: number; y: number; z: number }) => (q: Perch) => Math.abs(p.y - q.y) < 0.6 && p.x > q.x0 - 0.35 && p.x < q.x1 + 0.35 && p.z > q.z0 - 0.35 && p.z < q.z1 + 0.35;

export class InfectionBots {
  private minds = new Map<number, Mind>();
  /** Tin đội vừa thấy: phe → id địch → chỗ thấy. */
  private shared = { blue: new Map<number, Known>(), orange: new Map<number, Known>() };
  private searched = new Map<string, number>();
  /** Lần gần nhất một con trong đàn bật khiên / xung phong. */
  private guardAt = -99;
  private pathBudget = 0;
  /** Số đo cho script: số lần đi lại đường, số lần bỏ đích vì kẹt, chỗ kẹt. */
  readonly stats = { replans: 0, giveUps: 0, jumps: 0, jumpFails: 0, skill: {} as Record<string, number>, heroPicked: 0, heroKept: 0, stuckAt: [] as string[] };

  /** Chiến thuật đang dùng của hai phe và những gì đã học. */
  readonly tactics = new InfectionTactics(loadTactics());

  /** Một bot người vừa bắt đầu đi nhặt đạn, kèm bot nhận bảo kê (để nói bộ đàm). */
  onFetch: ((c: Character, cover: Character | null) => void) | null = null;

  constructor(private m: InfectionMode) {}
  private get g() { return this.m.g; }
  /** Bệ cao hoặc nóc nhảy tới được đang đứng (hoặc đích nằm trên đó); chỗ lưới đi bộ tới được thì không tính. */
  private perchAt(p: { x: number; y: number; z: number }): Perch | undefined {
    if (p.y < 0.4) return undefined;
    const near = [...PERCHES.filter(on(p)), ...HOPS.filter(on(p))].sort((a, b) => Math.abs(a.y - p.y) - Math.abs(b.y - p.y))[0];
    if (near && (near.leap || PERCHES.includes(near))) return near;
    return near && !this.g.nav.heightsAt(p.x, p.z).some((y) => Math.abs(y - p.y) < Math.abs(near.y - p.y) + 0.05) ? near : undefined;
  }
  private readonly cfg = BOT;

  private mind(c: Character): Mind {
    let b = this.minds.get(c.id);
    if (!b) {
      b = {
        c, state: 'Prepare', nextThink: 0, known: new Map(), target: null, goal: null, path: null, pi: 0, pathAt: -9, mark: { x: 0, z: 0, t: 0 }, fails: 0,
        dodge: { x: 0, z: 0, until: 0 }, jumpAt: 0, area: null, post: null, moveAt: 0, scanYaw: 0, scanAt: 0, errY: 0, errP: 0, errAt: 0, hold: Math.random(), roam: Math.random(),
        flank: Math.random(), strafe: 1, strafeAt: 0, heroAt: 0, nadeAt: 0, hurtSum: 0, hurtAt: 0, deathsHere: 0, via: null, avoid: new Map(), jump: null, climb: null, turnPickAt: 0, waitAt: 0,
        cover: null, prey: null, mending: false, mendAt: 0, lob: null, lobAt: 0, cutAt: 0, gain: { id: -1, d: 0, t: 0 }, seen: { id: -1, n: -1, at: 0 },
      };
      this.minds.set(c.id, b);
    }
    return b;
  }
  /** Biến đổi xong: nhìn lại quanh mình ngay. */
  turned(c: Character) { if (!c.human) this.mind(c).nextThink = 0; }
  stateOf(c: Character) { return this.minds.get(c.id)?.state; }

  /** Đầu vòng: quên hết, chọn chủng cho lần nhiễm tới. */
  newRound() {
    this.shared.blue.clear();
    this.shared.orange.clear();
    this.searched.clear();
    this.guardAt = -99;
    this.tactics.newRound();
    for (const c of this.g.chars) {
      const b = this.mind(c);
      this.reset(b);
      b.area = b.post = null;
      b.deathsHere = 0;
      if (!c.human) this.pickClass(c);
    }
  }
  /** Bot chọn chủng trong số còn suất. */
  private pickClass(c: Character) { const free = this.m.rules.freeClasses(c.id); if (free.length) this.m.rules.chooseClass(c.id, this.tactics.pickClass(free)); }
  /** Vừa bùng dịch: đánh giá lại ngay. */
  outbreak() {
    this.tactics.start(this.m.rules.survivors);
    for (const c of this.g.chars) if (this.m.isZombie(c)) this.tactics.life(this.m.slot(c).cls);
    for (const c of this.g.chars) if (!c.human) { const b = this.mind(c); if (this.m.isZombie(c)) this.reset(b); b.nextThink = 0; }
  }
  /** Một người vừa bị lây: nhớ chỗ bị hạ và chủng đã lây được. */
  infected(v: Character, by: Character | null) {
    const a = this.areaOf(v.pos);
    if (a) this.tactics.lost(a.id);
    if (by) this.tactics.infected(this.m.slot(by).cls);
  }
  /** Hết vòng: chấm điểm chiến thuật, lưu trên máy này. */
  result(winner: 'human' | 'zombie' | 'draw') { this.tactics.endRound(winner, this.m.rules.survivors); saveTactics(this.tactics.store); }
  /** Khu chứa một điểm (tầng cao nhất dưới chân). */
  private areaOf(p: { x: number; y: number; z: number }) { let best: Area | null = null; for (const a of AREAS) if (p.y > a.y - 1 && p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1 && (!best || a.y > best.y)) best = a; return best; }
  /** Đổi vai / chết / hồi sinh: huỷ việc cũ, đổi trí nhớ đúng nhịp đó. */
  changed(c: Character) {
    const b = this.mind(c);
    if (this.m.role(c) === 'respawning') { b.deathsHere++; if (!c.human) this.pickClass(c); }
    if (this.m.role(c) !== 'eliminated') this.tactics.life(this.m.slot(c).nextCls);
    this.reset(b);
    this.shared.blue.delete(c.id);
    this.shared.orange.delete(c.id);
    for (const o of this.minds.values()) o.known.delete(c.id);
  }
  private reset(b: Mind) {
    b.known.clear();
    b.target = null;
    b.goal = b.path = b.via = b.jump = b.climb = null;
    b.fails = 0;
    b.mending = false;
    b.prey = b.cover = null;
    b.lob = null;
    b.cutAt = b.mendAt = 0;
    b.gain.id = -1;
    b.hurtSum = 0;
    b.nextThink = 0;
    b.moveAt = 0;
    b.mark = { x: b.c.pos.x, z: b.c.pos.z, t: this.g.time };
  }

  /** Chọn súng qua đúng các ô của shop B. */
  pickLoadout(c: Character) {
    let r = Math.random();
    const pool = POOLS.find((p) => (r -= p.w) < 0) ?? POOLS[0];
    c.dmLoadout.primary = pickBotGun(pool.ids);
    c.dmLoadout.secondary = pick(['deagle', 'usp_s', 'five_seven', 'tec9', 'p250', 'cz75', 'dual_berettas'] as GunId[]);
    this.m.setNades(c, pick(NADES));
  }

  /** Vừa mất máu: biết hướng bị đánh. */
  hurt(vic: Character, att: Character, dmg: number) {
    const b = this.minds.get(vic.id), t = this.g.time;
    if (!b || vic.human) return;
    b.hurtSum = (t - b.hurtAt > 2 ? 0 : b.hurtSum) + dmg;
    b.hurtAt = t;
    const old = b.known.get(att.id);
    if (!old?.visible) {
      const h = hear([], _eye.set(vic.pos.x, vic.pos.y + 1.6, vic.pos.z), att.pos, Infinity);
      if (h) b.known.set(att.id, { ...inMap(h.pos.x, att.pos.y, h.pos.z), t, visible: false, react: t + this.cfg.react[0] });
    }
  }

  // ───────── Nhịp ─────────

  update(dt: number) {
    const t = this.g.time;
    this.pathBudget = AI.pathsPerTick;
    if (this.m.rules.combat && this.tactics.tick(this.m.rules.elapsed, this.m.rules.survivors)) {
      // Đổi chiến thuật: người chưa vào chỗ thủ kín thì chọn lại chỗ
      for (const b of this.minds.values()) if (this.m.isHuman(b.c) && b.area && !(b.area.door && inside(b.area, b.c.pos))) b.area = b.post = null;
    }
    for (const c of this.g.chars) {
      if (c.human) continue;
      const b = this.mind(c), role = this.m.role(c);
      if (!c.alive) { b.state = role === 'respawning' ? 'Respawn' : 'Spectate'; continue; }
      if (t >= b.nextThink) {
        b.nextThink = t + this.cfg.think * (0.85 + Math.random() * 0.3);
        this.look(b);
        if (role === 'human') this.thinkHuman(b);
        else if (role === 'zombie') this.thinkZombie(b);
        else if (role === 'hero') this.thinkHero(b);
      }
      if (role === 'human') this.actHuman(b, dt);
      else if (role === 'zombie') this.actZombie(b, dt);
      else if (role === 'hero') this.actHero(b, dt);
    }
  }

  // ───────── Nhận biết ─────────

  private look(b: Mind) {
    const { g, m } = this, c = b.c, t = g.time, foe = c.team === 'blue' ? 'orange' : 'blue', team = this.shared[c.team];
    c.eye(_eye);
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    for (const o of g.chars) {
      const k = b.known.get(o.id);
      if (!o.alive || o.team !== foe) { if (k) b.known.delete(o.id); continue; }
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      let sees = !c.isBlind(t) && d < AI.sight && (d < 1.2 || (dx * fx + dz * fz) / d > AI.fovCos) && !(m.hidden(o) && d > SKILL.shadeBotSight);
      if (sees) {
        _t.set(o.pos.x, o.pos.y + 1.55 * o.hitScale[1], o.pos.z);
        sees = lineOfSight(g.boxes, _eye, _t) || lineOfSight(g.boxes, _eye, _t.setY(o.pos.y + 0.95));
        if (sees && g.grenades.smokeBlocks(_eye, _t, t)) sees = false;
      }
      if (sees) {
        const fresh = !k?.visible;
        const react = fresh ? t + (k && t - k.t < 1.5 ? 0.08 : this.cfg.react[0] + Math.random() * (this.cfg.react[1] - this.cfg.react[0])) : k!.react;
        const n = { x: o.pos.x, y: o.pos.y, z: o.pos.z, vx: o.vel.x, vz: o.vel.z, t, visible: true, react };
        b.known.set(o.id, n);
        team.set(o.id, n);
      } else if (k) {
        k.visible = false;
        if (t - k.t > AI.memory) b.known.delete(o.id);
      }
    }
    // Quái Trùm có icon trên đầu mọi người còn sống như người chơi (InfectionMode.bossSees): biết chỗ, nhưng không tính là đang thấy
    if (AI.smart.pack) for (const o of g.chars) {
      if (o.team !== foe || !m.bossSees(c, o) || b.known.get(o.id)?.visible) continue;
      b.known.set(o.id, { x: o.pos.x, y: o.pos.y, z: o.pos.z, t, visible: false, react: t + this.cfg.react[0] });
    }
    for (const s of g.sounds) {
      if (s.team === c.team || t - s.time > this.cfg.think * 1.2) continue;
      const src = m.char(s.sourceId);
      if (!src?.alive || src.team !== foe || b.known.get(src.id)?.visible) continue;
      const h = hear(g.boxes, _eye, s.pos, s.radius);
      if (h) b.known.set(src.id, { ...inMap(h.pos.x, s.pos.y, h.pos.z), t, visible: false, react: t });
    }
    // Tin đồng đội: nghe theo mức phối hợp của độ khó, chỉ khi còn mới
    for (const [id, n] of team) {
      if (t - n.t > AI.sharedMemory) { team.delete(id); continue; }
      const k = b.known.get(id);
      if ((!k || (!k.visible && k.t < n.t - 0.5)) && Math.random() < this.cfg.teamwork) b.known.set(id, { ...n, visible: false });
    }
  }

  /** Kẻ địch đang biết, gần nhất trước. */
  private threats(b: Mind, maxAge: number = AI.memory) {
    const t = this.g.time, out: { id: number; k: Known; d: number }[] = [];
    for (const [id, k] of b.known) if (t - k.t <= maxAge) out.push({ id, k, d: Math.hypot(k.x - b.c.pos.x, (k.y - b.c.pos.y) * 1.5, k.z - b.c.pos.z) });
    return out.sort((x, y) => x.d - y.d);
  }

  // ───────── Người ─────────

  private crowd(a: Area, me: Mind) { let n = 0; for (const o of this.minds.values()) if (o !== me && o.c.alive && o.c.team === 'blue' && o.area === a) n++; return n; }

  /** Chọn khu giữ: sức chứa, độ cao, đường thoát, gần, xa zombie đã biết, tuỳ cá tính. */
  private chooseArea(b: Mind, far: boolean) {
    const c = b.c, bad = this.threats(b, 4), plan = this.tactics.humanPlan;
    let best: Area | null = null, at: At | null = null, score = -Infinity;
    for (const a of AREAS) {
      const n = this.crowd(a, b);
      if (n >= a.capacity || (far && a === b.area)) continue;
      const p = pick(a.posts), d = dist(p, c.pos);
      let near = 30;
      for (const z of bad) near = Math.min(near, dist(z.k, p));
      let v = a.y * (3 + 5 * b.hold) * plan.high - d * (far ? 0.12 : 0.18) + (a.door ? AI.strongBonus * (0.4 + b.hold) * plan.door : a.links.length * 1.2) + near * 0.7 + Math.random() * 9 * (1.5 - this.cfg.teamwork) + (n && n < a.capacity ? 4 * this.cfg.teamwork * plan.crowd : 0) + this.tactics.areaBonus(a.id);
      // Đường tới khu không được đâm thẳng vào zombie
      for (const z of bad) if (z.d < 14 && ((p.x - c.pos.x) * (z.k.x - c.pos.x) + (p.z - c.pos.z) * (z.k.z - c.pos.z)) > 0.55 * d * z.d) v -= (14 - z.d) * 2.2;
      if (b.avoid.has(p.x * 1000 + p.z) && this.g.time < b.avoid.get(p.x * 1000 + p.z)!) v -= 60;
      if (v > score) { score = v; best = a; at = p; }
    }
    b.area = best;
    b.post = at;
    b.goal = at;
    b.path = null;
    b.moveAt = this.g.time;
  }

  private thinkHuman(b: Mind) {
    const { m, g } = this, c = b.c, r = m.rules, t = g.time;
    if (!r.combat) {
      b.state = 'Prepare';
      if (!b.area && r.phase === 'prep') this.chooseArea(b, false);
      return;
    }
    if (m.slot(c).offer) this.considerHero(b); else b.heroAt = 0;
    const th = this.threats(b, 3), near = th[0], close = th.filter((x) => x.d < AI.crowdRange).length, plan = this.tactics.humanPlan, roam = plan.roam > 0.5;
    if (b.area && inside(b.area, c.pos)) this.tactics.held(b.area.id, this.cfg.think);
    // Sắp hết đạn mà quanh đây đang vắng: rời chỗ thủ đi nhặt ngay, đừng đợi cạn rồi mới chạy
    if (AI.smart.supply && (!near || near.d > AI.refill.calm) && this.resupply(b, th)) return;
    if (b.cover !== null && (!near || near.d > AI.dangerRange) && this.escort(b)) return;
    // Đang đứng trên nóc vuốt không với tới: ở lại bắn; có con leo lên cùng mặt thì nhảy xuống phía vắng
    const nest = AI.smart.parkour && near && near.d < AI.crowdRange * 1.5 && c.onGround && !b.jump ? this.perchAt(c.pos) : undefined;
    if (nest && this.isNest(nest)) {
      const up = th.some((x) => x.d < AI.perchBail && Math.abs(x.k.y - c.pos.y) < AI.nest.level);
      if (up || reserveFrac(c) <= 0.05) { if (b.state !== 'HumanEscape' || !b.goal || this.perchAt(b.goal) === nest) this.pickEscape(b, nest); b.state = 'HumanEscape'; return; }
      b.state = 'HumanDefend';
      if (!b.goal || this.perchAt(b.goal) !== nest) { b.goal = this.nestPost(nest, c.pos); b.path = null; }
      return;
    }
    // Đã vào chỗ thủ một cửa: tử thủ, chạy ra chỉ đâm đầu vào zombie. Giữ tới khi hết đạn dự trữ
    if (b.area?.door && inside(b.area, c.pos) && reserveFrac(c) > 0.05 && !(roam && close)) {
      // Zombie đã nhảy lên tới mặt bệ: nhảy xuống bỏ chạy, còn hơn đứng chịu trận
      if (b.area.perch && near && near.d < AI.perchBail && Math.abs(near.k.y - c.pos.y) < 1.2) { b.state = 'HumanEscape'; this.pickEscape(b); return; }
      b.state = 'HumanDefend';
      if (!b.post || !b.area.posts.includes(b.post)) b.post = pick(b.area.posts);
      if (b.goal !== b.post) { b.goal = b.post; b.path = null; }
      return;
    }
    const danger = AI.dangerRange * plan.danger * (0.8 + 0.5 * b.roam) * (m.slot(c).serum ? 0.85 : 1.1) * (AI.smart.supply && (c.reloadEnd || c.weapon.mag === 0) ? AI.refill.unarmed : 1);   // súng đang rỗng thì giữ khoảng cách xa hơn
    if ((near && near.d < danger) || close >= AI.crowdCount) {
      if (b.state !== 'HumanEscape' || !b.goal || t - b.moveAt > AI.escapeRepick || dist(b.goal, c.pos) < 1.5) this.pickEscape(b);
      b.state = 'HumanEscape';
      return;
    }
    if (b.state === 'HumanEscape' && near && near.d < danger * 1.7 && b.goal && dist(b.goal, c.pos) > 1.5) return;   // chạy cho hết đà
    if (this.resupply(b, th)) return;
    if (roam && !near && t - b.moveAt > AI.roamSeconds) { b.state = 'HumanDefend'; this.chooseArea(b, true); return; }
    if (b.state !== 'HumanDefend' || !b.post) {
      b.state = 'HumanDefend';
      if (!b.area || !b.post || this.crowd(b.area, b) >= b.area.capacity || (near && dist(near.k, b.post) < 9)) this.chooseArea(b, !!near);
      else { b.goal = b.post; b.path = null; }
    }
  }

  /** Thiếu đạn: chọn hòm gần, đường tới và chỗ rơi ít zombie, còn kịp trước khi hòm mất. Trả true khi đang đi nhặt. */
  private resupply(b: Mind, th: { id: number; k: Known; d: number }[]): boolean {
    const { m } = this, c = b.c, r = m.rules, left = reserveFrac(c), S = AI.refill, smart = AI.smart.supply;
    if (!(left < (smart ? S.low : AI.lowReserve) || (left < 0.6 && b.state === 'HumanSupply'))) return false;
    let box: (typeof r.supplies)[number] | null = null, bs = smart ? S.range : AI.supplyRange;
    if (left < 0.1) bs = AI.supplyRange * 2;
    for (const s of r.supplies) {
      if (!r.canTake(c.id, s.id)) continue;
      const d = dist(s, c.pos);
      let risk = th.filter((x) => dist(x.k, s) < 8).length * 10
        + ((smart || SCORE.damagePer) && [...this.minds.values()].some((o) => o !== b && o.c.alive && o.state === 'HumanSupply' && o.goal && dist(o.goal, s) < 0.3) ? AI.supplyRange / 2 : 0);   // đồng đội sắp nhặt thì nhường
      // Zombie nằm chắn ngay trên đường tới hòm
      if (smart) for (const x of th) if (x.d < d && ((s.x - c.pos.x) * (x.k.x - c.pos.x) + (s.z - c.pos.z) * (x.k.z - c.pos.z)) > 0.7 * d * dist(x.k, c.pos)) risk += S.block;
      if (d + risk < bs && (s.until - r.time) * 4.5 > d) { bs = d + risk; box = s; }
    }
    if (!box) return false;
    if (smart && b.state !== 'HumanSupply') this.onFetch?.(c, this.askCover(b));
    b.state = 'HumanSupply';
    if (!b.goal || dist(b.goal, box) > 0.3) { b.goal = box; b.path = null; }
    return true;
  }

  /** Nhờ bot gần nhất còn đạn và đang rảnh đi theo bảo kê. */
  private askCover(b: Mind): Character | null {
    const E = AI.escort, c = b.c;
    let best: Mind | null = null, bd: number = E.range;
    for (const o of this.minds.values()) {
      if (o === b || o.c.human || !o.c.alive || this.m.role(o.c) !== 'human') continue;
      if (o.cover === c.id) return o.c;
      const d = dist(o.c.pos, c.pos);
      if (d < bd && o.cover === null && o.state === 'HumanDefend' && Math.abs(o.c.pos.y - c.pos.y) < 1 && reserveFrac(o.c) > E.ammo) { best = o; bd = d; }
    }
    if (best) best.cover = c.id;
    return best?.c ?? null;
  }
  /** Đang bảo kê: bám theo người đi nhặt tới khi họ nhặt xong. Trả false khi hết việc. */
  private escort(b: Mind): boolean {
    const o = b.cover === null ? null : this.m.char(b.cover), q = o && this.minds.get(o.id);
    if (!o || !q || !o.alive || q.state !== 'HumanSupply') { b.cover = null; return false; }
    b.state = 'HumanDefend';
    if (dist(o.pos, b.c.pos) < AI.escort.keep) { b.goal = null; b.path = null; }
    else if (!b.goal || dist(b.goal, o.pos) > AI.escort.keep / 2) { b.goal = { x: o.pos.x, y: o.pos.y, z: o.pos.z }; b.path = null; }
    return true;
  }

  /** Đường thoát: chỗ xa mọi zombie đã biết, hướng chạy không xuyên qua chúng, không quá đông. */
  private pickEscape(b: Mind, not?: Perch) {
    const c = b.c, th = this.threats(b, 3.5), t = this.g.time;
    let best: At | null = null, score = -Infinity, area: Area | null = null;
    for (const a of AREAS) for (const p of [...a.escape, ...a.posts]) {
      const d = dist(p, c.pos);
      if (d < 5 || d > 42) continue;
      const until = b.avoid.get(p.x * 1000 + p.z);
      if (until && t < until) continue;
      let v = -d * 0.16 + a.links.length * 1.5 + Math.random() * 4;
      let near = 28;
      for (const z of th) {
        near = Math.min(near, dist(z.k, p));
        const cos = ((p.x - c.pos.x) * (z.k.x - c.pos.x) + (p.z - c.pos.z) * (z.k.z - c.pos.z)) / (d * Math.max(0.5, dist(z.k, c.pos)));
        if (z.d < 12) v -= Math.max(0, cos + 0.25) * (13 - z.d) * 2.6;
      }
      v += near;
      if (p.y > 2) v += 3 * b.hold;
      if (a.capacity <= this.crowd(a, b)) v -= 6;
      if (v > score) { score = v; best = p; area = a; }
    }
    // Parkour: nóc nào tới chân bậc trước zombie và chưa đủ người thì leo lên đó
    const N = AI.nest;
    if (AI.smart.parkour && this.m.isHuman(c) && c.onGround) for (const p of [...PERCHES, ...HOPS]) {
      if (p === not || !this.isNest(p) || dist(p.top, c.pos) > N.range) continue;
      const way = p.climbs.map((w) => ({ w, d: dist(w.from, c.pos) })).filter(({ w, d }) => d < N.range && Math.abs(w.from.y - c.pos.y) < 1.5 && th.every((z) => dist(z.k, w.from) > d + N.lead)).sort((x, y) => x.d - y.d)[0];
      if (!way || b.avoid.get(p.top.x * 1000 + p.top.z)! > t) continue;
      let mates = 0;
      for (const o of this.minds.values()) if (o !== b && o.c.alive && o.c.team === 'blue' && o.goal && Math.abs(o.goal.y - p.y) < 0.6 && on(o.goal)(p)) mates++;
      if (mates >= p.cap) continue;
      const v = N.safe + N.bonus * (0.6 + 0.8 * b.roam) - way.d * 0.6 - way.w.via.length + Math.random() * 4;
      if (v > score) { score = v; best = this.nestPost(p, way.w.via.at(-1) ?? way.w.from); area = null; b.climb = { perch: p.id, way: way.w }; }
    }
    if (best) { b.goal = best; b.path = null; if (area) { b.climb = null; b.area = area; b.post = area.posts.includes(best) ? best : pick(area.posts); } else b.area = b.post = null; }
    b.moveAt = t;
  }

  /** Mặt nóc đủ cao so với chỗ bật để zombie ở dưới không cào tới. */
  private isNest(p: Perch) { return p.climbs.every((w) => p.y - w.from.y >= AI.nest.height); }
  /** Chỗ đứng trên nóc gần `from` nhất. */
  private nestPost(p: Perch, from: { x: number; z: number }): At { return p.posts.map(([x, z]) => ({ x, y: p.y, z })).sort((a, b) => dist(a, from) - dist(b, from))[0]; }

  /** Thanh đầy: còn đạn và vị trí yên thì có thể giữ súng, bị áp sát thì hoá Hero (mục 13.2). */
  private considerHero(b: Mind) {
    const { m, g } = this, t = g.time;
    if (!b.heroAt) { b.heroAt = t + AI.heroThink[0] + Math.random() * (AI.heroThink[1] - AI.heroThink[0]); return; }
    if (t < b.heroAt) return;
    const c = b.c, th = this.threats(b, 3), left = m.rules.timeLeft;
    const need = (1 - reserveFrac(c)) * 0.8 + Math.min(4, th.filter((x) => x.d < 14).length) * 0.35 + clamp(left / 90, 0, 1) * 0.6 + (m.slot(c).serum ? 0 : 0.25);
    if (need < AI.heroNeed) { b.heroAt = t + AI.heroThink[1]; this.stats.heroKept++; return; }   // còn giữ được thì để dành, lát xét lại
    // Đội hình đa dạng, vẫn có thể trùng: giữ chỗ hợp Hộ Vệ, còn Quái Trùm hợp Lôi Kích, cơ động hợp Lưỡi Kiếm
    const P = AI.heroPick, taken = (id: HeroId) => m.rules.all().filter((s) => s.hero === id).length, boss = m.rules.all().some((s) => s.boss && s.role !== 'eliminated');
    const fit: Record<HeroId, number> = { guardian: m.rules.survivors > 1 ? b.hold * 0.6 : 0, blade: b.roam * 0.5, thunder: boss ? P.boss : 0 };
    const hero = [...HERO_LIST].map((id) => ({ id, v: fit[id] - taken(id) * P.taken + Math.random() * P.jitter })).sort((p, q) => q.v - p.v)[0].id;
    if (m.request(c, 'hero', hero)) this.stats.heroPicked++;
  }

  private actHuman(b: Mind, dt: number) {
    const { g, m } = this, c = b.c, t = g.time;
    if (m.rules.combat) this.seekRescue(b);
    const step = this.follow(b, dt);
    const combat = m.rules.combat;
    const run = combat ? this.evade(b) : null;
    if (run) { step.x = run.x; step.z = run.z; step.jump = false; b.mark = { x: c.pos.x, z: c.pos.z, t }; }
    let tgt: { id: number; k: Known; d: number } | null = null;
    if (combat) tgt = this.shootTarget(b);
    // Đứng tại chỗ giữ: né ngang nhẹ khi đang bắn
    let wx = step.x, wz = step.z;
    if (!wx && !wz && !b.jump && tgt && tgt.d < 22) {
      if (t > b.strafeAt) { b.strafeAt = t + 0.5 + Math.random() * 0.8; b.strafe = -b.strafe; }
      const s = b.strafe * 0.45, nx = Math.cos(c.yaw) * s, nz = -Math.sin(c.yaw) * s;
      if (g.nav.isFree(c.pos.x + nx * 1.6, c.pos.z + nz * 1.6, c.pos.y)) { wx = nx; wz = nz; }
    }
    const prey = combat && !b.jump ? this.knifePrey(b) : null;
    const mate = combat && !prey ? this.rescueTarget(b, tgt?.d ?? 99) : null;
    if (mate) this.rescue(b, mate, dt);
    else if (prey) { const s = this.knife(b, prey, dt); if (m.slot(c).serum || !AI.smart.knife) { wx = s.x; wz = s.z; } }
    else if (tgt) this.shoot(b, tgt, dt);
    else {
      this.scan(b, wx, wz, dt);
      this.manage(b);
    }
    c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, wx);
    c.walking = false;
    c.move(wx, wz, step.jump, dt, g.boxes);
  }

  /** Quả sắp nổ ở gần: chạy ra xa tâm, không chạy hụt mép. null: không có gì phải né. */
  private evade(b: Mind): { x: number; z: number } | null {
    const c = b.c, t = this.g.time, human = this.m.isHuman(c);
    for (const o of this.m.orbs) {
      if (!o.boom || (o.kind === 'parasite' && !human)) continue;
      const O = o.kind === 'impulse' ? IMPULSE : PARASITE, dx = c.pos.x - o.x, dz = c.pos.z - o.z, d = Math.hypot(dx, dz) || 0.01;
      if (t < o.boom - O.fuse + this.cfg.react[1] || d > O.radius * AI.fleeBlast || Math.abs(o.y - c.pos.y - 1) > O.radius || o.on === c.id) continue;
      const a0 = Math.atan2(dx, dz);
      for (const a of [0, 0.7, -0.7, 1.4, -1.4]) {
        const x = Math.sin(a0 + a), z = Math.cos(a0 + a);
        if (this.clear(c, { x: c.pos.x + x * 1.5, y: c.pos.y, z: c.pos.z + z * 1.5 })) return { x, z };
      }
      return { x: 0, z: 0 };   // bốn bề là mép: đứng yên còn hơn tự nhảy xuống
    }
    return null;
  }
  /** Dính ký sinh thì không tự gỡ được: chưa có đồng đội nào ở gần nhìn thấy mình thì chạy lại chỗ người gần nhất. */
  private seekRescue(b: Mind) {
    const { m, g } = this, c = b.c;
    if (!m.marked(c) || m.rules.time < m.slot(c).markUntil - PARASITE.seconds + this.cfg.react[1]) return;
    const mates = g.chars.filter((o) => o !== c && o.alive && m.isHuman(o) && !m.marked(o)).sort((p, q) => dist(p.pos, c.pos) - dist(q.pos, c.pos));
    if (!mates.length || mates.some((o) => dist(o.pos, c.pos) < AI.rescue.mate && lineOfSight(g.boxes, o.eye(_eye), _t.set(c.pos.x, c.pos.y + 1.2, c.pos.z)))) return;
    const to = mates[0].pos;
    if (b.goal && dist(b.goal, to) < 2 && Math.abs(b.goal.y - to.y) < 1) return;
    b.goal = { x: to.x, y: to.y, z: to.z };
    b.path = null;
  }
  /** Đồng đội dính ký sinh đang thấy và bắn tới được. */
  private rescueTarget(b: Mind, danger: number): Character | null {
    const { m, g } = this, c = b.c, w = c.weapon, R = AI.rescue;
    if (danger < R.busy || (c.current !== 'primary' && c.current !== 'secondary') || w.mag <= 0 || c.reloadEnd) return null;
    let best: Character | null = null, bd: number = R.range;
    for (const o of g.chars) {
      if (o === c || !o.alive || !m.marked(o) || m.rules.time < m.slot(o).markUntil - PARASITE.seconds + this.cfg.react[1]) continue;
      const d = dist(o.pos, c.pos);
      if (d < bd && lineOfSight(g.boxes, c.eye(_eye), _t.set(o.pos.x, o.pos.y + 1.2, o.pos.z)) && !g.grenades.smokeBlocks(_eye, _t, g.time)) { best = o; bd = d; }
    }
    return best;
  }
  private rescue(b: Mind, o: Character, dt: number) {
    const c = b.c;
    c.eye(_eye);
    const dx = o.pos.x - _eye.x, dz = o.pos.z - _eye.z, d = Math.hypot(dx, dz);
    const off = this.turn(c, yawTo(dx, dz), Math.atan2(o.pos.y + 1.15 - _eye.y, d) - Math.min(4, c.recoil) * 0.0035, dt, 1.3);
    if (off < Math.max(2 * DEG, Math.atan2(0.25, d))) { c.semiReady = true; this.g.tryFire(c, true); }
  }

  /** Zombie nhấp nháy ở sát bên, quanh đó vắng: đáng rút dao kết liễu cho khỏi hồi sinh. Còn huyết thanh mới dám. */
  private knifePrey(b: Mind) {
    const { m, g } = this, c = b.c;
    if (AI.smart.knife) return this.finisher(b);
    if (!m.slot(c).serum || c.isBlind(g.time)) return null;
    const near = this.threats(b, 1).filter((x) => x.k.visible && x.d < 7), extra = this.tactics.humanPlan.knife;
    if (near.length > AI.knifeCrowd + (extra > 1 ? 2 : 1)) return null;
    for (const x of near) {
      const o = m.char(x.id)!;
      if (g.time >= x.k.react && x.d < AI.knifeRange + extra && Math.abs(o.pos.y - c.pos.y) < 0.8 && m.finishable(o) && !o.isSpawnProtected(g.time) && g.nav.walkable(c.pos.x, c.pos.z, o.pos.x, o.pos.z, c.pos.y, o.pos.y)) return o;
    }
    return null;
  }
  /**
   * Chọn con nháy đỏ để rút dao: súng bắn chết thì nó hồi sinh, một nhát dao là loại hẳn. Còn huyết thanh thì chủ
   * động lao ra; hết huyết thanh thì giữ chỗ, chỉ chém con đã ở sát tay. Quá nhiều con khoẻ bám quanh con mồi thì thôi. Đã lao ra thì đuổi tới cùng, không đổi ý giữa chừng.
   */
  private finisher(b: Mind) {
    const { m, g } = this, c = b.c, F = AI.finisher, old = b.prey, serum = m.slot(c).serum;
    b.prey = null;
    if (c.isBlind(g.time)) return null;
    const seen = this.threats(b, 1).filter((x) => x.k.visible && g.time >= x.k.react);
    for (const x of seen) {
      const o = m.char(x.id)!, d = dist(o.pos, c.pos), reach = d < WEAPONS.dao.range!;
      if (d > (!serum ? F.bare : x.id === old ? F.chase : F.range + this.tactics.humanPlan.knife) || !m.finishable(o) || o.isSpawnProtected(g.time) || Math.abs(o.pos.y - c.pos.y) > 0.8) continue;
      const others = seen.filter((y) => y !== x && dist(y.k, o.pos) < F.crowd && !m.finishable(m.char(y.id)!)).length;
      if (others > (serum ? F.others : F.bareOthers) + (reach ? 1 : 0)) continue;
      if (!reach && !g.nav.walkable(c.pos.x, c.pos.z, o.pos.x, o.pos.z, c.pos.y, o.pos.y)) continue;
      b.prey = o.id;
      return o;
    }
    return null;
  }
  private knife(b: Mind, o: Character, dt: number) {
    const { g } = this, c = b.c, dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    if (c.current !== 'knife') { c.reloadEnd = 0; c.scope = 0; g.switchWeapon(c, 'knife'); }
    const off = this.turn(c, yawTo(dx, dz), Math.atan2(o.pos.y + 1.1 - c.pos.y - 1.6, d), dt, 1.4);
    if (d < WEAPONS.dao.range! && off < 0.35) { c.semiReady = true; g.tryFire(c, true); }
    return d > 1 ? { x: dx / d, z: dz / d } : { x: 0, z: 0 };
  }

  /** Mục tiêu bắn: thấy rồi và đã qua thời gian phản ứng; gần trước, sắp chết ưu tiên hơn. */
  private shootTarget(b: Mind) {
    const t = this.g.time, focus = this.tactics.humanPlan.focus;
    let best: { id: number; k: Known; d: number } | null = null, bs = Infinity;
    const fetchers = AI.smart.supply ? [...this.minds.values()].filter((o) => o !== b && o.c.alive && o.state === 'HumanSupply' && this.m.role(o.c) === 'human').map((o) => o.c.pos) : [];   // bắn trước con đang dí người đi nhặt đạn
    const range = b.c.weapon.def.kind === 'shotgun' ? 16 : b.c.weapon.def.kind === 'smg' ? 34 : 60;
    for (const x of this.threats(b)) {
      if (!x.k.visible || t < x.k.react || x.d > range) continue;
      const o = this.m.char(x.id)!;
      let mates = 0;
      if (focus) for (const q of this.minds.values()) if (q !== b && q.target === x.id && q.c.alive && q.c.team === 'blue') mates++;
      const v = x.d - Math.min(3, mates) * focus + (o.isSpawnProtected(t) ? 40 : 0) + (o.health / Math.max(1, this.m.maxHp(o))) * 5 * this.tactics.humanPlan.finish - (x.id === b.target ? 3 : 0) - (fetchers.some((p) => dist(p, x.k) < AI.escort.guard) ? AI.escort.focus : 0);
      if (v < bs) { bs = v; best = x; }
    }
    b.target = best?.id ?? null;
    return best;
  }

  private turn(c: Character, yaw: number, pitch: number, dt: number, mul = 1) {
    const k = this.cfg.turn * mul, dy = wrapAngle(yaw - c.yaw), dp = pitch - c.pitch;
    const s = Math.min(1, k * dt * 1.6);
    c.yaw = wrapAngle(c.yaw + clamp(dy * s, -k * dt, k * dt));
    c.pitch = clamp(c.pitch + clamp(dp * s, -k * dt, k * dt), -1.4, 1.4);
    return Math.hypot(dy, dp);
  }

  private shoot(b: Mind, x: { id: number; d: number }, dt: number) {
    const { g } = this, c = b.c, o = this.m.char(x.id)!, t = g.time, def = c.weapon.def;
    if (this.throwNade(b, o, x.d, dt)) return;
    // Sai số ngắm: đổi chậm như tay người, lớn hơn khi mục tiêu chạy ngang
    if (t > b.errAt) {
      b.errAt = t + 0.25 + Math.random() * 0.3;
      const e = this.cfg.aimErr * DEG * (0.45 + 0.08 * Math.min(8, Math.hypot(o.vel.x, o.vel.z)));
      b.errY = (Math.random() + Math.random() - 1) * e;
      b.errP = (Math.random() + Math.random() - 1) * e * 0.7;
    }
    c.eye(_eye);
    const h = (x.d < 14 && this.cfg.aimErr < 3 ? 1.6 : 1.25) * o.hitScale[1];
    const ahead = o.headLean() * (h > 1.5 * o.hitScale[1] ? 1 : 0.4);   // ngắm đúng chỗ đầu, ngực đang chìa ra trước
    const dx = o.pos.x - Math.sin(o.yaw) * ahead - _eye.x, dz = o.pos.z - Math.cos(o.yaw) * ahead - _eye.z, dh = Math.hypot(dx, dz), dy = o.pos.y + h - _eye.y;
    const off = this.turn(c, yawTo(dx, dz) + b.errY, Math.atan2(dy, dh) + b.errP - Math.min(4, c.recoil) * 0.0035, dt);
    this.manage(b, x.d);
    if (def.slot !== 'primary' && def.slot !== 'secondary') {
      if (def.kind === 'knife' && x.d < 2) g.tryFire(c, true);
      return;
    }
    if (def.scope && def.kind === 'sniper' && x.d > 14 && c.scope === 0 && t > c.drawEnd && !c.reloadEnd) c.scope = 1;
    const tol = Math.max(3.2 * DEG, Math.atan2(0.45, dh));
    // Bắn xa thì nhả từng loạt cho đỡ giật
    if (off < tol && !(x.d > 20 && c.recoil > 6)) { c.semiReady = true; g.tryFire(c, true); }
  }

  /** Ném lựu vào cụm zombie (≥ 2) ở 7–20 m. Trả true khi đang bận ném. */
  private throwNade(b: Mind, o: Character, d: number, dt: number): boolean {
    const { g } = this, c = b.c, t = g.time;
    if (c.current === 'grenade') {
      if (t < c.drawEnd || t < b.nadeAt) return true;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, dh = Math.hypot(dx, dz);
      const off = this.turn(c, yawTo(dx, dz), clamp(0.02 + dh * 0.012, 0, 0.35), dt, 1.6);
      if (off < 0.12) { g.throwFor(c, dh > 13 ? 1 : 0.6); b.nadeAt = t + 6 + Math.random() * 10; }
      return true;
    }
    if (!c.grenades.length || t < b.nadeAt || d < 7 || d > 20 || c.reloadEnd) return false;
    const pack = this.threats(b, 0.6).filter((x) => x.k.visible && Math.hypot(x.k.x - o.pos.x, x.k.z - o.pos.z) < 5).length;
    if (pack < 2) { b.nadeAt = t + 0.5; return false; }
    g.switchWeapon(c, 'grenade');
    b.nadeAt = t + 0.4;
    return true;
  }

  /** Nạp đạn khi an toàn, đổi súng khi hết. */
  private manage(b: Mind, near = 99) {
    const { g } = this, c = b.c, w = c.weapon, t = g.time;
    if (c.current === 'grenade' && t > b.nadeAt + 0.5) { g.switchWeapon(c, c.bestSlot()); return; }
    if (t < c.drawEnd || c.reloadEnd) return;
    const p = c.slots.primary, s = c.slots.secondary;
    if (c.current === 'primary' && w.mag === 0) {
      if (near < 6 && s && s.mag > 0) { g.switchWeapon(c, 'secondary'); return; }
      if (w.reserve > 0) g.startReload(c); else g.switchWeapon(c, s && s.mag + s.reserve > 0 ? 'secondary' : 'knife');
      return;
    }
    if (c.current !== 'primary' && p && p.mag + p.reserve > 0 && (near > 9 || (p.mag > 0 && w.mag === 0))) { g.switchWeapon(c, 'primary'); return; }
    if (c.current === 'knife' && s && s.mag + s.reserve > 0) { g.switchWeapon(c, 'secondary'); return; }
    if (w.def.slot === 'knife') return;
    if ((w.mag === 0 || (near > 14 && w.mag < w.def.mag * 0.45)) && w.reserve > 0) { c.scope = 0; g.startReload(c); }
  }

  /** Không có mục tiêu: nhìn về phía nghe / thấy lần cuối, không thì nhìn đường đi hoặc quét các lối vào. */
  private scan(b: Mind, wx: number, wz: number, dt: number) {
    const c = b.c, t = this.g.time, k = this.threats(b, 5)[0];
    if (k) b.scanYaw = yawTo(k.k.x - c.pos.x, k.k.z - c.pos.z);
    else if (wx || wz) b.scanYaw = yawTo(wx, wz);
    else if (t > b.scanAt) {
      b.scanAt = t + 1.2 + Math.random() * 1.8;
      const door = b.area?.door;
      // Chỗ thủ một cửa: phần lớn thời gian canh cửa
      if (door && Math.random() < 0.7) { b.scanYaw = yawTo(door.x - c.pos.x, door.z - c.pos.z) + (Math.random() - 0.5) * 0.3; return; }
      const link = b.area ? AREAS.find((a) => a.id === pick(b.area!.links)) : null;
      b.scanYaw = link ? yawTo((link.x0 + link.x1) / 2 - c.pos.x, (link.z0 + link.z1) / 2 - c.pos.z) + (Math.random() - 0.5) * 0.7 : c.yaw + (Math.random() - 0.5) * 3;
    }
    this.turn(c, b.scanYaw, k ? Math.atan2(k.k.y - c.pos.y, Math.max(2, k.d)) : 0, dt, 0.8);
  }

  // ───────── Zombie ─────────

  private thinkZombie(b: Mind) {
    const { m, g } = this, c = b.c, t = g.time, th = this.threats(b), base = this.tactics.zombiePlan;
    // Sắp hết giờ là người thắng: cả đàn thôi đợi, thôi đi vòng
    const plan = AI.smart.pack && m.rules.timeLeft < AI.lastRush ? { ...base, gather: 0, flank: 0, spread: Math.min(0, base.spread) } : base, rush = plan !== base;
    b.state = 'ZombiePursue';
    let best: (typeof th)[number] | null = null, score = Infinity;
    for (const x of th) {
      const until = b.avoid.get(x.id);
      if (until && t < until) continue;
      let hunters = 0;
      for (const o of this.minds.values()) if (o !== b && o.target === x.id && o.c.alive && o.c.team === 'orange') hunters++;
      const o = m.char(x.id)!, hero = m.isHero(o);
      const F = AI.heroFocus, crowd = hero && AI.smart.pack ? -Math.min(F.max, hunters) * F.mate - (x.k.visible ? (1 - o.health / m.maxHp(o)) * F.hurt : 0) : (plan.spread > 0 ? Math.max(0, hunters - 1) : Math.min(4, hunters)) * plan.spread;
      const v = x.d + (x.k.visible ? 0 : 7 + (t - x.k.t) * 2) + crowd + (plan.lone ? th.filter((y) => y !== x && dist(y.k, x.k) < AI.loneRadius).length * plan.lone : 0) + (hero ? 7 : m.slot(o).serum ? 0 : -plan.weak) + Math.abs(x.k.y - c.pos.y) * 1.2 - (x.id === b.target ? 4 : 0);
      if (v < score) { score = v; best = x; }
    }
    const before = b.target;
    b.target = best?.id ?? null;
    if (this.mend(b, th)) return;
    if (!best) {
      // Không biết ai ở đâu: đi lục các khu lâu chưa ai trong đàn ghé
      if (!b.goal || dist(b.goal, c.pos) < 2.2 || t - b.moveAt > 14) {
        this.search(b);
      }
      return;
    }
    // Bị bắn gục nhiều lần ở cùng hướng: vòng qua một khu kề khác
    if (before !== b.target && (b.deathsHere >= 2 || b.flank > 1 - plan.flank) && best.d > 14) {
      const home = AREAS.filter((a) => best!.k.y > a.y - 1 && best!.k.x > a.x0 && best!.k.x < a.x1 && best!.k.z > a.z0 && best!.k.z < a.z1).sort((p, q) => q.y - p.y)[0];
      const alt = home && AREAS.filter((a) => home.links.includes(a.id));
      // Ép nhiều phía: mỗi con lấy một lối khác nhau
      if (alt?.length) { b.via = pick((plan.flank > 0.5 ? alt[c.id % alt.length] : pick(alt)).posts); b.deathsHere = 0; }
    }
    // Bị bắn lùi mãi không tới gần thêm: đổi nhánh, đừng chạy lại cùng hành lang
    const G = b.gain, S = AI.stall;
    if (G.id !== best.id || best.d < G.d - S.gain) b.gain = { id: best.id, d: best.d, t };
    else if (t - G.t > S.seconds) {
      b.gain = { id: best.id, d: best.d, t };
      if (t - b.hurtAt < 1.2 && best.d > S.min && !b.via) { const home = this.areaOf(best.k), alt = home && AREAS.filter((a) => home.links.includes(a.id)); if (alt?.length) b.via = pick(pick(alt).posts); }
    }
    // Đã đủ bạn bám đuôi: chặn ở lối ra theo hướng cuối cùng thấy họ chạy
    const C = AI.cut;
    if (!b.via && t > b.cutAt && best.d > C.min && Math.hypot(best.k.vx ?? 0, best.k.vz ?? 0) > C.speed) {
      let chasers = 0;
      for (const o of this.minds.values()) if (o !== b && o.target === best.id && o.c.alive && o.c.team === 'orange' && dist(o.c.pos, best.k) < best.d) chasers++;
      if (chasers >= C.hunters) { b.cutAt = t + C.again; b.via = this.exitAhead(best.k); }
    }
    if (b.via && (dist(b.via, c.pos) < 3 || (best.d < 10 && best.k.visible))) b.via = null;
    // Mục tiêu là Hero: đi lẻ là nộp mạng, tụ đủ đàn rồi mới xông
    const hero = !rush && CLAW.edge && m.isHero(m.char(best.id)!), want = hero ? Math.max(AI.heroPack, plan.gather) : plan.gather;
    const rally = want > 1 && (hero || !best.k.visible) && best.d > AI.rally.min && best.d < AI.rally.max ? this.rally(b, best.k, want) : null;
    if (rally) { if (!b.goal || dist(b.goal, rally) > 1.5) { b.goal = rally; b.path = null; } return; }
    const to = b.via ?? { x: best.k.x, y: best.k.y, z: best.k.z };
    if (!b.goal || dist(b.goal, to) > (best.d > 12 ? 2 : 0.8) || Math.abs(b.goal.y - to.y) > 1) { b.goal = to; b.path = null; }
    if (!best.k.visible && dist(best.k, c.pos) < 1.8) b.known.delete(best.id);   // tới nơi không thấy ai: quên đi
    this.zombieSkill(b, best);
  }

  /** Đi lục khu lâu chưa ai trong phe ghé. */
  private search(b: Mind) {
    const c = b.c, t = this.g.time, blue = c.team === 'blue', key = (id: string) => (blue ? `h:${id}` : id);
    for (const a of AREAS) if (a.posts.some((p) => dist(p, c.pos) < 5 && Math.abs(p.y - c.pos.y) < 1.5)) this.searched.set(key(a.id), t);
    const a = [...AREAS].map((x) => ({ x, v: Math.min(40, t - (this.searched.get(key(x.id)) ?? t - 40)) + (blue ? 0 : x.y * 1.5 + this.tactics.heat(x.id)) - dist(x.posts[0], c.pos) * 0.35 + Math.random() * 14 })).sort((p, q) => q.v - p.v)[0].x;
    this.searched.set(key(a.id), t);
    b.goal = pick(a.posts);
    b.path = null;
    b.moveAt = t;
  }

  /** Chỗ của khu kề nằm đúng hướng mục tiêu đang chạy. */
  private exitAhead(k: Known): At | null {
    const home = this.areaOf(k), vx = k.vx ?? 0, vz = k.vz ?? 0, v = Math.hypot(vx, vz) || 1;
    let best: At | null = null, score = 0.35;
    for (const a of AREAS) if (home?.links.includes(a.id)) for (const p of a.posts) {
      const l = dist(p, k) || 1, cos = ((p.x - k.x) * vx + (p.z - k.z) * vz) / (l * v);
      if (cos > score) { score = cos; best = p; }
    }
    return best;
  }

  /** Zombie yếu: lui sau vật cản, đứng yên hồi tới mức rồi quay lại. Không để cả đàn cùng lui. */
  private mend(b: Mind, th: { id: number; k: Known; d: number }[]): boolean {
    const { m, g } = this, c = b.c, t = g.time, M = AI.mend, hp = c.health / m.maxHp(c);
    if (!REGEN.hp) return false;
    const stop = () => { if (b.mending) { b.mending = false; b.mendAt = t + REGEN.wait * 3; b.goal = b.path = null; } return false; };
    const near = th.find((x) => x.k.visible), weak = AI.smart.pack && m.finishable(c);   // nháy đỏ: một nhát dao là mất hẳn, luôn được lui
    if (AI.smart.pack && m.rules.timeLeft < AI.lastRush) return stop();
    if (hp >= (b.mending ? M.until : M.below) || m.rules.timeLeft < M.time || (near && near.d < M.near) || (b.mending && t - b.hurtAt < 0.3 && b.goal && dist(b.goal, c.pos) < 1)) return stop();
    if (b.mending) { b.state = 'ZombiePursue'; return true; }
    if (t < b.mendAt) return false;
    const pack = [...this.minds.values()].filter((o) => o.c.alive && m.isZombie(o.c)), away = pack.filter((o) => o.mending).length;
    if (!weak && away + 1 > Math.max(1, pack.length * M.share)) return false;
    let best: At | null = null, bs = Infinity;
    for (const a of AREAS) if (!a.perch) for (const p of a.posts) {
      const d = dist(p, c.pos);
      if (d > M.search || d + 0.01 > bs) continue;
      if (th.some((x) => dist(x.k, p) < M.near * 2 || lineOfSight(g.boxes, _eye.set(x.k.x, x.k.y + 1.6, x.k.z), _t.set(p.x, p.y + 1, p.z)))) continue;
      best = p; bs = d;
    }
    if (!best) { b.mendAt = t + 2; return false; }
    b.mending = true;
    b.goal = best;
    b.path = b.via = null;
    this.stats.skill.mend = (this.stats.skill.mend ?? 0) + 1;
    return true;
  }

  /** Tụ đàn: con gần mục tiêu nhất đứng đợi, con khác tới chỗ nó; đủ đàn hoặc đợi quá lâu thì xông. */
  private rally(b: Mind, k: Known, want: number): At | null {
    const t = this.g.time, c = b.c;
    if (t - b.waitAt > AI.rally.wait + AI.rally.again) b.waitAt = t;
    if (t - b.waitAt > AI.rally.wait || t - b.hurtAt < 1.5) return null;
    const pack = this.g.chars.filter((o) => o.alive && this.m.isZombie(o) && !this.m.turning(o) && dist(o.pos, k) < AI.rally.max + 8);
    if (pack.length < 2 || pack.filter((o) => dist(o.pos, c.pos) < AI.rally.radius).length >= Math.min(Math.round(want), pack.length)) { b.waitAt = t - AI.rally.wait - 0.01; return null; }
    const lead = pack.reduce((p, o) => (dist(o.pos, k) < dist(p.pos, k) ? o : p));
    return { x: lead.pos.x, y: lead.pos.y, z: lead.pos.z };
  }

  /** Mỗi kỹ năng một điều kiện dùng (V4.1.1 mục 7; năm loại cuối là của V4). */
  private zombieSkill(b: Mind, x: { id: number; k: Known; d: number }) {
    const { m, g } = this, c = b.c, s = m.slot(c), t = g.time;
    if (m.rules.time < s.readyE || b.lob) return;
    const pressed = t - b.hurtAt < 0.8, vis = x.k.visible, kind = ZOMBIES[s.cls].kind, dy = x.k.y - c.pos.y;
    let go = false;
    if (AI.smart.pack && (kind === 'dash' || kind === 'shield' || kind === 'rush')) {
      if (this.catches(b, x) && (kind === 'dash' || t - this.guardAt > AI.shieldStagger)) this.cast(b);
      return;
    }
    switch (kind) {
      // Một con mở đường, con sau chờ qua đợt bắn đầu
      case 'shield': go = t - this.guardAt > AI.shieldStagger && vis && x.d < 16 && x.d > 2 && (pressed || x.d > 6); break;
      case 'rush': go = t - this.guardAt > AI.shieldStagger && x.d < 24 && ((pressed && b.hurtSum > 260) || (vis && x.d > 6 && x.d < 14)); break;
      case 'dash': go = vis && x.d > 5 && x.d < 20; break;
      case 'veil': go = x.d > 5 && x.d < 24 && (vis || t - x.k.t < 2); break;
      case 'parasite': case 'impulse': this.planLob(b, kind === 'impulse'); return;
      case 'smoke': go = vis && x.d > 5 && x.d < 24 && (pressed || x.d > 9); break;
      case 'jump': go = vis && c.onGround && x.d > 3 && x.d < 14 && (dy > 1 || x.d > 5) && dy < 2.2 && this.leapClear(c, x.k); break;
      case 'rage': go = vis && x.d < 16 && x.d > 2 && (pressed || x.d > 6); break;
      case 'shell': go = pressed && b.hurtSum > 260 && x.d < 24; break;
      case 'heal': go = g.chars.filter((o) => o.alive && m.isZombie(o) && o.pos.distanceTo(c.pos) < SKILL.healRadius && o.health < m.maxHp(o) * 0.8).length >= 2 || c.health < m.maxHp(c) * 0.55; break;
      case 'leap':
        go = vis && c.onGround && ((x.d > 6 && x.d < 11 && dy < 1) || (dy > 1.5 && dy < 2.3 && x.d > 4 && x.d < 8)) && this.leapClear(c, x.k);
        if (go) c.yaw = yawTo(x.k.x - c.pos.x, x.k.z - c.pos.z);
        break;
      case 'grit': go = vis && pressed && x.d < 13; break;
    }
    if (go) this.cast(b);
  }
  /** Bật chạy nhanh lúc này thì có tới tầm cào trước khi hết hiệu lực không: mục tiêu đang thấy, với tới được, tính cả tốc độ họ chạy ra xa. */
  private catches(b: Mind, x: { id: number; k: Known; d: number }) {
    const c = b.c, C = AI.chase, def = ZOMBIES[this.m.slot(c).cls], dx = x.k.x - c.pos.x, dz = x.k.z - c.pos.z, d = Math.hypot(dx, dz) || 1;
    if (!x.k.visible || d < C.min || d > C.max || Math.abs(x.k.y - c.pos.y) > CLAW.reachY) return false;
    const away = ((x.k.vx ?? 0) * dx + (x.k.vz ?? 0) * dz) / d, close = def.speed * (def.mods?.speed ?? 1) - away;
    return d - clawRange(def.id, false) < close * def.duration * C.sure;
  }
  private cast(b: Mind) {
    const s = this.m.slot(b.c), kind = ZOMBIES[s.cls].kind;
    if (!this.m.skill(b.c, 'E')) return;
    if (kind === 'shield' || kind === 'rush') this.guardAt = this.g.time;
    b.state = 'ZombieSkill';
    this.stats.skill[s.cls] = (this.stats.skill[s.cls] ?? 0) + 1;
  }
  /** Chọn nơi ném: nhóm đông, đứng cao trong số người đang thấy; thử vài góc bằng đúng đường bay thật. */
  private planLob(b: Mind, impulse: boolean) {
    const { m, g } = this, c = b.c, t = g.time, L = AI.lob;
    if (t < b.lobAt) return;
    b.lobAt = t + 0.5;
    const seen = this.threats(b, 0.5).filter((x) => x.k.visible && t >= x.k.react && (impulse || m.isHuman(m.char(x.id)!)));
    const x = seen.filter((q) => q.d > L.min && q.d < L.max).map((q) => ({ q, v: seen.filter((o) => dist(o.k, q.k) < PARASITE.radius).length * 4 + q.k.y * 1.5 - q.d * 0.15 })).sort((p, q) => q.v - p.v)[0]?.q;
    if (!x) return;
    // Xung lực: rơi phía sau lưng họ để hất về phía đàn
    const dx = x.k.x - c.pos.x, dz = x.k.z - c.pos.z, d = Math.hypot(dx, dz) || 1, back = impulse ? 0.9 : 0;
    const aim = { x: x.k.x + (x.k.vx ?? 0) * 0.4 + (dx / d) * back + (Math.random() - 0.5) * L.err * 2, y: x.k.y, z: x.k.z + (x.k.vz ?? 0) * 0.4 + (dz / d) * back + (Math.random() - 0.5) * L.err * 2 };
    const yaw = yawTo(aim.x - c.pos.x, aim.z - c.pos.z), keep = { yaw: c.yaw, pitch: c.pitch }, R = (impulse ? IMPULSE : PARASITE).radius;
    // Ba mức lực như người ném lựu, mỗi mức một đường thấp và một đường cao; đường thấp thử trước, trúng sát thì thôi
    const run = d - THROW.handFront, drop = aim.y - c.pos.y - c.eyeHeight() + THROW.handDrop, G = GRENADE_RULES.gravity;
    const ways = [1, -1].flatMap((arc) => [THROW.far, THROW.both, THROW.near].flatMap((power) => {
      const v2 = (THROW.min + THROW.gain * power) ** 2, q = v2 * v2 - G * (G * run * run + 2 * drop * v2);
      return q < 0 || run <= 0 ? [] : [{ power, pitch: clamp(Math.atan((v2 - arc * Math.sqrt(q)) / (G * run)) - THROW.lift, -1.3, 1.3) }];
    }));
    let best: { power: number; pitch: number } | null = null, bs = R * 0.6;
    for (const w of ways) {
      if (bs < L.good) break;
      c.yaw = yaw; c.pitch = w.pitch;
      const o = m.aimOrb(c, w.power, false);
      let r: string = 'fly';
      for (let n = 0; n < 100 && r === 'fly'; n++) r = stepOrb(o, 1 / 30, g.boxes, []);
      const miss = Math.hypot(o.x - aim.x, (o.y - aim.y) * 0.6, o.z - aim.z);
      if (r === 'hit' && miss < bs) { bs = miss; best = w; }
    }
    c.yaw = keep.yaw; c.pitch = keep.pitch;
    if (best) b.lob = { yaw, ...best, until: t + 0.9, thrown: false };
  }
  /** Trần phía trên và đường bay thoáng. */
  private leapClear(c: Character, k: { x: number; y: number; z: number }) {
    _eye.set(c.pos.x, c.pos.y + 1.7, c.pos.z);
    return lineOfSight(this.g.boxes, _eye, _t.set(c.pos.x, c.pos.y + 4.5, c.pos.z)) && lineOfSight(this.g.boxes, _t, { x: k.x, y: k.y + 1.9, z: k.z });
  }

  private actZombie(b: Mind, dt: number) {
    const { g, m } = this, c = b.c;
    if (m.turning(c)) {
      const t = m.rules.time, [lo, hi] = AI.turnPick, from = m.slot(c).turnUntil - INFECTION.turnSeconds;
      if (b.turnPickAt < from) b.turnPickAt = from + lo + Math.random() * (hi - lo);
      if (t >= b.turnPickAt) m.request(c, 'class', m.slot(c).nextCls);
      b.mark = { x: c.pos.x, z: c.pos.z, t: g.time };   // đứng yên vì luật, không phải kẹt
      c.move(0, 0, false, dt, g.boxes);
      return;
    }
    if (!m.rules.combat) { c.move(0, 0, false, dt, g.boxes); return; }
    const o = b.target === null ? null : m.char(b.target), k = o ? b.known.get(o.id) : null;
    let step = { x: 0, z: 0, jump: false }, direct = false;
    if (b.mending) {
      const f = this.follow(b, dt);
      if (f.x || f.z) this.turn(c, yawTo(f.x, f.z), 0, dt, 1.2);
      c.walking = false;
      c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, f.x);
      c.move(f.x, f.z, f.jump, dt, g.boxes);
      return;
    }
    if (b.lob) {   // ngắm rồi giữ góc tới lúc quả rời tay, chân vẫn chạy
      const l = b.lob, off = this.turn(c, l.yaw, l.pitch, dt, 2);
      if (!l.thrown && m.holdBomb(c)) m.setPower(c, l.power);   // cầm bom lên tay trước, ai nhìn cũng thấy sắp ném
      if (!l.thrown && off < 0.07 && m.bombReady(c)) { this.cast(b); l.thrown = true; l.until = g.time + CLAW.light.hits[0] + 0.05; }
      if (g.time > l.until || !m.throws(c)) { b.lob = null; m.stowBomb(c); }
      const f = this.follow(b, dt);
      c.walking = false;
      c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, f.x);
      c.move(f.x, f.z, f.jump, dt, g.boxes);
      return;
    }
    if (o && k?.visible && g.time >= k.react) {
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1, dy = o.pos.y - c.pos.y;
      if (d < 7 && Math.abs(dy) < 1.4 && g.nav.walkable(c.pos.x, c.pos.z, o.pos.x, o.pos.z, c.pos.y, o.pos.y)) {
        direct = true;
        // Đón đầu một chút theo hướng mục tiêu chạy
        const lead = clamp(d / 9, 0, 0.45), ax = dx + o.vel.x * lead, az = dz + o.vel.z * lead, l = Math.hypot(ax, az) || 1;
        step = d > 0.9 ? { x: ax / l, z: az / l, jump: dy > 0.5 && c.onGround && d < 2.2 } : step;
        b.mark = { x: c.pos.x, z: c.pos.z, t: g.time };
      }
      const s = m.slot(c), skin = CLAW.edge ? RADIUS * o.hitScale[0] : 0, cls = s.boss ? 'boss' : s.cls, near = clawRange(cls, false) + skin, far = clawRange(cls, true) + skin, off = this.turn(c, yawTo(dx, dz), clamp(Math.atan2(dy, d), -0.9, 0.9), dt, 1.5);
      // Cào thường khi vừa tầm, cào mạnh khi với thêm; đang ẩn thân thì chờ chắc tầm mới cào
      if (d < (CLAW.edge ? (m.hidden(c) ? near - 0.1 : far) : near + (m.hidden(c) ? -0.35 : 0.35)) && Math.abs(dy) < CLAW.reachY && off < 0.6) m.attack(c, d > near - (CLAW.edge ? 0.05 : 0));
      // Vượn Dịch đang có cú nhảy: phóng thẳng về phía mục tiêu, kể cả khi họ đứng trên bệ
      if (c.jumpMul > SKILL.shadeJump && c.onGround && !b.jump && d > 2.6 && d < 8 && dy < 2.2 && off < 0.4 && this.leapClear(c, o.pos)) { direct = true; step = { x: dx / d, z: dz / d, jump: true }; }
      if (!direct && d < 2.4 && dy > 0.6 && dy < 1.4 && c.onGround) step.jump = true;
    }
    if (!direct) {
      const f = this.follow(b, dt);
      step = { x: f.x, z: f.z, jump: f.jump || step.jump };
      if (!(k?.visible) && (f.x || f.z)) this.turn(c, yawTo(f.x, f.z), 0, dt, 1.2);
    }
    // Đang bị bắn ở khoảng trống: chạy lắt léo cho khó trúng
    const weave = this.tactics.zombiePlan.weave;
    if (weave && k?.visible && !b.jump && !step.jump && (step.x || step.z) && g.time - b.hurtAt < AI.weave.memory && dist(k, c.pos) > AI.weave.min) {
      const s = Math.sin(g.time * AI.weave.rate + c.id * 1.7) > 0 ? weave : -weave, l = Math.hypot(1, s), x = (step.x - step.z * s) / l, z = (step.z + step.x * s) / l;
      if (g.nav.walkable(c.pos.x, c.pos.z, c.pos.x + x * 1.6, c.pos.z + z * 1.6, c.pos.y)) { step.x = x; step.z = z; }
    }
    c.walking = false;
    c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, step.x);
    c.move(step.x, step.z, step.jump, dt, g.boxes);
  }

  // ───────── Hero ─────────

  private thinkHero(b: Mind) {
    const { m, g } = this, c = b.c, s = m.slot(c), t = g.time, th = this.threats(b, 4), hp = c.health / m.maxHp(c), near = th.filter((x) => x.d < 5).length;
    const h = HEROES[s.hero!];
    const others = g.chars.filter((o) => o !== c && o.alive && o.team === 'blue');
    const enemies = m.rules.infectedLeft;
    // Máu thấp mà còn đông zombie: giữ sức chờ hết giờ; còn ít zombie thì cố kết liễu
    const H = AI.heroHunt, hunt = AI.smart.hero;
    // Hero nhanh nhất cũng chỉ bằng zombie: đã bị áp sát mà quay lưng chạy là ăn cào miễn phí, nên đứng lại chém
    const flee = AI.smart.hero ? hp < H.low && enemies > 2 && th.length > 0 && th[0].d > H.headStart && th[0].d < AI.crowdRange : (hp < AI.heroLow && near >= 1 && enemies > 2) || near >= AI.heroCrowd;
    if (flee) {
      if (b.state !== 'HeroRetreat' || !b.goal || dist(b.goal, c.pos) < 1.5 || t - b.moveAt > 2.5) this.pickEscape(b);
      b.state = 'HeroRetreat';
      if (h.q.kind === 'dash' && near && b.goal) { c.yaw = yawTo(b.goal.x - c.pos.x, b.goal.z - c.pos.z); if (g.nav.walkable(c.pos.x, c.pos.z, c.pos.x - Math.sin(c.yaw) * 4, c.pos.z - Math.cos(c.yaw) * 4, c.pos.y)) this.useHero(b, 'Q'); }
    } else {
      b.state = 'HeroFight';
      let best: (typeof th)[number] | null = null, bs = Infinity;
      for (const x of th) {
        const o = m.char(x.id)!, guard = s.hero === 'guardian' && others.length ? Math.min(...others.map((a) => dist(a.pos, x.k))) * 0.4 : 0;
        const strong = x.k.visible && s.hero === 'thunder' ? (this.shielded(o) ? -8 : m.slot(o).boss ? -4 : 0) : 0;
        const v = x.d + strong + (x.k.visible ? 0 : 6) + (o.health / (h.heavy.dmg * h.heavy.hits.length)) * 0.9 + guard + (o.isSpawnProtected(t) ? 12 : 0) - (hunt && x.k.visible && o.health <= h.heavy.dmg * h.heavy.hits.length ? (hp < 0.5 ? H.heal : H.kill) : 0);
        if (v < bs) { bs = v; best = x; }
      }
      // Không đuổi quá xa
      const leash = !hunt && s.hero === 'guardian' && others.length && CLAW.edge ? AI.guardLeash : AI.heroChase;
      b.target = best && best.d < leash ? best.id : null;
      if (b.target !== null && best) { if (!b.goal || dist(b.goal, best.k) > 0.8) { b.goal = { x: best.k.x, y: best.k.y, z: best.k.z }; b.path = null; } }
      else if (hunt && enemies > 0) { if (!b.goal || dist(b.goal, c.pos) < 2 || t - b.moveAt > 14) this.search(b); }
      else if (!b.goal || dist(b.goal, c.pos) < 1.5) {
        const mate = others[0];
        if (mate && dist(mate.pos, c.pos) > 8) { b.goal = { x: mate.pos.x, y: mate.pos.y, z: mate.pos.z }; b.path = null; }
        else { this.chooseArea(b, false); }
      }
    }
    if (h.q.kind === 'guard' && near >= 1 && (hp < 0.5 || near >= (hunt ? H.guard : 3))) this.useHero(b, 'Q');
  }
  /** Zombie đang bật khiên hoặc xung phong. */
  private shielded(o: Character) { const k = ZOMBIES[this.m.slot(o).cls].kind; return (k === 'shield' || k === 'rush') && this.m.rules.skillActive(o.id); }
  /** Thấy địch vung tay ở sát bên: đỡ, lướt ngang hoặc gạt sau khoảng phản ứng, trước khi nhát cuối trúng. */
  private answerSwing(b: Mind, o: Character, d: number) {
    const { m, g } = this, c = b.c, t = g.time, sw = m.lastSwing.get(o.id), q = HEROES[m.slot(c).hero!].q, boss = m.slot(o).boss;
    if (!sw || !CLAW.edge) return;
    const a = clawOf(boss, sw.heavy), end = sw.at + a.hits.at(-1)!;
    if (t > end || d > clawRange(boss ? 'boss' : m.slot(o).cls, sw.heavy) + RADIUS * c.hitScale[0] + 0.4) return;
    if (b.seen.id !== o.id || b.seen.n !== sw.n) b.seen = { id: o.id, n: sw.n, at: sw.at + this.cfg.react[0] + Math.random() * (this.cfg.react[1] - this.cfg.react[0]) };
    if (t < b.seen.at) return;
    if (q.kind === 'dash') {
      if (!sw.heavy && !boss) return;
      const yaw = c.yaw, side = b.strafe * Math.PI / 2;
      for (const k of [side, -side]) {
        const x = -Math.sin(yaw + k), z = -Math.cos(yaw + k);
        if (!g.nav.walkable(c.pos.x, c.pos.z, c.pos.x + x * 3, c.pos.z + z * 3, c.pos.y)) continue;
        c.yaw = yaw + k;
        this.useHero(b, 'Q');
        c.yaw = yaw;
        return;
      }
    } else if (sw.heavy || boss) this.useHero(b, 'Q');
  }
  private useHero(b: Mind, key: 'E' | 'Q') { if (this.m.skill(b.c, key)) { const k = `${this.m.slot(b.c).hero}${key}`; this.stats.skill[k] = (this.stats.skill[k] ?? 0) + 1; } }

  private actHero(b: Mind, dt: number) {
    const { g, m } = this, c = b.c;
    if (!m.rules.combat) { c.move(0, 0, false, dt, g.boxes); return; }
    const s = m.slot(c), h = HEROES[s.hero!];
    // Chém kẻ gần nhất đang thấy, kể cả lúc rút lui
    const x = this.threats(b, 0.6).find((k) => k.k.visible && g.time >= k.k.react);
    const o = x ? m.char(x.id)! : null;
    const step = this.follow(b, dt);
    let wx = step.x, wz = step.z, jump = step.jump;
    const run = this.evade(b);
    if (o) {
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1, dy = o.pos.y - c.pos.y;
      if (d < 8) {
        const off = this.turn(c, yawTo(dx, dz), clamp(Math.atan2(dy, d), -0.9, 0.9), dt, 1.6);
        if (b.state === 'HeroFight' && Math.abs(dy) < 1.2 && b.target === o.id && g.nav.walkable(c.pos.x, c.pos.z, o.pos.x, o.pos.z, c.pos.y, o.pos.y)) {
          // Đứng ở mép tầm kiếm: tiến khi xa, lùi khi quá sát (kiếm dài hơn vuốt)
          const want = (h.light.range + (CLAW.edge ? RADIUS * o.hitScale[0] : 0)) * 0.82, k = d > want ? 1 : d < want * 0.75 ? -0.9 : 0;
          wx = (dx / d) * k; wz = (dz / d) * k; jump = false;
          if (AI.smart.hero && d < want) {
            // Bị vây: lùi khỏi giữa đàn để tất cả ở trước mặt, một nhát quét được nhiều con
            const ring = this.threats(b, 0.6).filter((q) => dist(q.k, c.pos) < AI.heroHunt.ring);
            if (ring.length >= AI.heroHunt.pack) {
              const ax = c.pos.x - ring.reduce((a, q) => a + q.k.x, 0) / ring.length, az = c.pos.z - ring.reduce((a, q) => a + q.k.z, 0) / ring.length, l = Math.hypot(ax, az) || 1;
              if (this.clear(c, { x: c.pos.x + (ax / l) * 1.2, y: c.pos.y, z: c.pos.z + (az / l) * 1.2 })) { wx = ax / l; wz = az / l; }
            }
          }
          if (k < 0 && !g.nav.isFree(c.pos.x + wx * 1.2, c.pos.z + wz * 1.2, c.pos.y)) wx = wz = 0;
          b.mark = { x: c.pos.x, z: c.pos.z, t: g.time };
        }
        if (off < 0.7) this.answerSwing(b, o, d);
        if (off < 0.5 && Math.abs(dy) < HERO_REACH_Y - 0.1) {
          const skin = CLAW.edge ? RADIUS * o.hitScale[0] : 0, pack = m.inReach(c, h.e.range, h.e.arc, HERO_REACH_Y, 'orange').length;
          const sum = (a: { dmg: number; hits: number[] }) => a.dmg * a.hits.length, shield = this.shielded(o);
          // E: Hộ Vệ chờ đông; Lưỡi Kiếm chỉ cam kết khi còn trong tầm; Lôi Kích để dành phá khiên, Quái Trùm hoặc con còn nhiều máu
          const e = s.hero === 'guardian' ? pack >= Math.min(2, m.rules.infectedLeft) : s.hero === 'blade' ? pack >= 1 && d < h.e.range + skin - 0.3 && o.health > h.light.dmg : pack >= 1 && (shield || m.slot(o).boss || o.health > sum(h.heavy));
          if (e) this.useHero(b, 'E');
          if (d < h.light.range + skin - 0.1 || (d < h.heavy.range + skin && !CLAW.edge)) m.attack(c, o.health > sum(h.light) && d > clawRange(m.slot(o).boss ? 'boss' : m.slot(o).cls, false) + (CLAW.edge ? RADIUS : 0) - 0.4 && o.health <= sum(h.heavy));
          else if (h.q.kind === 'dash' && b.state === 'HeroFight' && d > 5 && this.threats(b, 1).filter((k) => k.d < 9).length <= (AI.smart.hero ? AI.heroHunt.dash : 3)) this.useHero(b, 'Q');
        }
      } else this.turn(c, yawTo(dx, dz), 0, dt);
    } else this.scan(b, wx, wz, dt);
    if (run) { wx = run.x; wz = run.z; jump = false; b.mark = { x: c.pos.x, z: c.pos.z, t: g.time }; }
    c.walking = false;
    c.wantCrouch = mustCrawl(c.pos.x, c.pos.y, c.pos.z, wx);
    c.move(wx, wz, jump, dt, g.boxes);
  }

  // ───────── Đi đường + chống kẹt (mục 13.5) ─────────

  private follow(b: Mind, _dt: number): { x: number; z: number; jump: boolean } {
    const none = { x: 0, z: 0, jump: false };
    if (b.jump) return this.followJump(b);
    if (!b.goal) return none;
    const perch = this.followPerch(b);
    if (perch) return perch;
    return this.walk(b);
  }

  /** Đi theo lưới tới `goal`. */
  private walk(b: Mind): { x: number; z: number; jump: boolean } {
    const { g } = this, c = b.c, t = g.time, none = { x: 0, z: 0, jump: false };
    if (!b.goal) return none;
    const arrive = Math.hypot(b.goal.x - c.pos.x, b.goal.z - c.pos.z);
    if (arrive < 0.35 && Math.abs(b.goal.y - c.pos.y) < 1) { b.mark = { x: c.pos.x, z: c.pos.z, t }; b.fails = 0; return none; }
    if (!b.path && t - b.pathAt > 0.12 && this.pathBudget > 0 && c.onGround) {
      this.pathBudget--;
      b.pathAt = t;
      const q = (v: number) => Math.round(v * 2) / 2;
      const s = this.startCell(c), out = s ? null : this.wayOut(c), from = s ?? out?.at(-1) ?? c.pos;
      b.path = g.nav.findPath(from.x, from.z, q(b.goal.x), q(b.goal.z), c.pos.y, b.goal.y);
      b.pi = 0;
      if (!b.path?.length && this.stepOff(b)) return this.followJump(b);
      if (!b.path?.length) { this.giveUp(b, 'không có đường'); return none; }
      if (out) b.path = [...out, ...b.path];   // lọt khe giữa các bục: lách ra lưới trước
      else if (dist(from, c.pos) > 0.05) b.path = [{ x: from.x, y: c.pos.y, z: from.z }, ...b.path];   // rời tường trước đã
      else if (b.path.length > 1 && dist(b.path[0], c.pos) < 0.7) b.pi = 1;
      this.tryJumpLink(b);
      if (b.jump) return this.followJump(b);
    }
    const p = b.path;
    if (!p) return none;
    while (b.pi < p.length - 1 && dist(p[b.pi], c.pos) < 0.5 && Math.abs(p[b.pi].y - c.pos.y) < 1) b.pi++;
    const w = p[b.pi], dx = w.x - c.pos.x, dz = w.z - c.pos.z, d = Math.hypot(dx, dz);
    // Rơi xuống tầng dưới (hụt mép cầu thang, lỗ sàn): mốc ở ngay trên đầu, tính lại đường
    if (c.onGround && d < 0.8 && w.y - c.pos.y > 1) { b.path = null; return none; }
    // Lưới hết ở gần đích mà còn cách một quãng (sát tường, sát mép): đi thẳng nốt nếu trống
    if (b.pi >= p.length - 1 && d < 1.5 && arrive < 2.5 && this.clear(c, b.goal)) { b.mark = { x: c.pos.x, z: c.pos.z, t }; return { x: (b.goal.x - c.pos.x) / arrive, z: (b.goal.z - c.pos.z) / arrive, jump: false }; }
    if (d < 0.3 && b.pi >= p.length - 1) { b.mark = { x: c.pos.x, z: c.pos.z, t }; return none; }
    // Kẹt: 0,7 s lách ngang + nhảy, 2 s tính lại đường, 3 lần thì bỏ đích
    if (dist(b.mark, c.pos) > 0.8) b.mark = { x: c.pos.x, z: c.pos.z, t };
    const idle = t - b.mark.t;
    let jump = false;
    if (idle > 0.7 && t > b.dodge.until) {
      const s = Math.random() < 0.5 ? 1 : -1;
      b.dodge = { x: (-dz / (d || 1)) * s, z: (dx / (d || 1)) * s, until: t + 0.45 };
      if (t > b.jumpAt) { jump = true; b.jumpAt = t + 1.4; }
    }
    if (idle > 2) {
      b.mark.t = t;
      b.fails++;
      this.stats.replans++;
      b.path = null;
      if (b.fails >= 3) this.giveUp(b, 'kẹt');
      return none;
    }
    let x = dx / (d || 1), z = dz / (d || 1);
    if (t < b.dodge.until) { x = x * 0.35 + b.dodge.x; z = z * 0.35 + b.dodge.z; const l = Math.hypot(x, z); x /= l; z /= l; }
    // Qua cửa cũi: nắn vào giữa cửa cho khỏi vướng cột
    else if (mustCrawl(c.pos.x, c.pos.y, c.pos.z, x)) { z += clamp(((CAGE.door[0] + CAGE.door[1]) / 2 - c.pos.z) * 2, -1, 1); const l = Math.hypot(x, z) || 1; x /= l; z /= l; }
    return { x, z, jump };
  }

  /** Điểm bắt đầu tìm đường: ô dưới chân; đang sát tường (ô bị chặn) thì ô kề bước tới được thật, không lấy nhầm ô bên kia tường. */
  private startCell(c: Character): { x: number; z: number } | null {
    const nav = this.g.nav, { x, y, z } = c.pos;
    if (nav.isFree(x, z, y)) return { x, z };
    let best: { x: number; z: number } | null = null, bd = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const q = { x: Math.floor(x) + 0.5 + i, y, z: Math.floor(z) + 0.5 + j }, d = dist(q, c.pos);
      if (d < bd && nav.isFree(q.x, q.z, y) && this.clear(c, q)) { best = q; bd = d; }
    }
    return best;
  }
  /** Đứng trong khe hẹp mà lưới coi là chặn hết (giữa các bục nhảy): dò từng bước ngắn bằng va chạm thật tới ô đi được gần nhất. */
  private wayOut(c: Character): At[] | null {
    const { x, y, z } = c.pos, S = 0.3, N = 12, seen = new Set(['0,0']), line: { i: number; j: number; p: At; prev: number }[] = [{ i: 0, j: 0, p: { x, y, z }, prev: -1 }];
    for (let n = 0; n < line.length; n++) {
      const a = line[n];
      if (n && this.g.nav.isFree(a.p.x, a.p.z, y)) { const way: At[] = []; for (let k = n; k > 0; k = line[k].prev) way.unshift(line[k].p); return way; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i = a.i + di, j = a.j + dj, k = `${i},${j}`, p = { x: x + i * S, y, z: z + j * S };
        if (Math.abs(i) > N || Math.abs(j) > N || seen.has(k)) continue;
        seen.add(k);
        if (this.clear(c, p, a.p)) line.push({ i, j, p, prev: n });
      }
    }
    return null;
  }
  /** Đi thẳng tới `q` được không: không vướng, không hụt chân. */
  private clear(c: Character, q: At, from: At = c.pos) {
    const n = Math.ceil(dist(from, q) / 0.3), y = from.y;
    if (Math.abs(q.y - y) > 0.6) return false;
    for (let i = 1; i <= n; i++) {
      const x = from.x + ((q.x - from.x) * i) / n, z = from.z + ((q.z - from.z) * i) / n;
      if (blockedAt(this.g.boxes, x, y + 0.5, z, 0.4, 1.3) || (supportBelow(this.g.boxes, x, y + 0.5, z, 0.3, 1) < y - 0.5 && floorAt(x, z) < y - 0.5)) return false;
    }
    return true;
  }

  /** Đổi mục tiêu / đường sau 3 lần thất bại, ghi lại chỗ kẹt để sửa lưới. */
  private giveUp(b: Mind, why: string) {
    const c = b.c, t = this.g.time;
    this.stats.giveUps++;
    if (this.stats.stuckAt.length < 60) this.stats.stuckAt.push(`${this.m.role(c)} ${why} (${c.pos.x.toFixed(1)},${c.pos.y.toFixed(1)},${c.pos.z.toFixed(1)}) → (${b.goal?.x.toFixed(1)},${b.goal?.y.toFixed(1)},${b.goal?.z.toFixed(1)})`);
    if (b.target !== null) b.avoid.set(b.target, t + 5);
    if (b.goal) b.avoid.set(b.goal.x * 1000 + b.goal.z, t + 12);
    b.target = null;
    b.goal = b.path = b.via = b.area = b.post = null;
    b.fails = 0;
    b.nextThink = 0;
  }

  /** Lối nhảy: chân bục ở gần, đích ở phía trên → nhảy tắt thay vì vòng cầu thang (cá tính cơ động, ít người dùng cùng lúc). */
  private tryJumpLink(b: Mind) {
    const c = b.c, g = b.goal!;
    for (const l of LINKS) {
      if (dist(l.from, c.pos) > 7 || Math.abs(c.pos.y - l.from.y) > 0.6 || g.y < l.to.y - 0.6 || dist(g, l.to) > 14 || (b.roam < 0.35 && !(AI.smart.parkour && b.state === 'HumanEscape') && !(AI.smart.pack && c.team === 'orange'))) continue;
      if ([...this.minds.values()].filter((o) => o !== b && o.jump?.via[0] === l.from).length >= AI.perchClimbers - 1) continue;
      if (!this.g.nav.walkable(c.pos.x, c.pos.z, l.from.x, l.from.z, c.pos.y, l.from.y)) continue;
      b.jump = { via: [l.from, ...l.via, l.to], i: 0, until: this.g.time + AI.jumpSeconds * (l.via.length + 2) };
    }
  }
  /** Đang đứng trên nóc hòm, nóc vật nấp (lưới không có lối ra): bước / nhảy sang chỗ gần nhất có đường tới đích. */
  private stepOff(b: Mind) {
    const c = b.c, nav = this.g.nav;
    for (const r of [1, 1.6, 2.4]) for (let i = 0; i < 8; i++) {
      const x = c.pos.x + Math.sin((i * Math.PI) / 4) * r, z = c.pos.z + Math.cos((i * Math.PI) / 4) * r;
      const y = nav.heightsAt(x, z).filter((h) => h < c.pos.y + HOP).at(-1);
      if (y === undefined || !lineOfSight(this.g.boxes, { x: c.pos.x, y: c.pos.y + 1.2, z: c.pos.z }, { x, y: c.pos.y + 1.2, z })) continue;
      const g = b.goal!;
      if (!nav.findPath(x, z, g.x, g.z, y, g.y)?.length) continue;   // chỗ đó cũng không ra được
      b.path = null;
      b.jump = { via: [{ x, y, z }], i: 0, until: this.g.time + AI.jumpSeconds };
      return true;
    }
    // Trên nóc tường bao: dưới chân là một bệ cao thì xuống bệ đó trước (từ bệ đã biết đường xuống)
    const p = PERCHES.map((q) => ({ q, l: landing(q, c.pos) })).filter(({ q, l }) => q.y < c.pos.y - 0.5 && dist(l, c.pos) < 3.5).sort((q, r) => dist(q.l, c.pos) - dist(r.l, c.pos))[0];
    if (!p) return false;
    b.path = null;
    b.jump = { via: [p.l], i: 0, until: this.g.time + AI.jumpSeconds };
    return true;
  }

  /** Lên, xuống, đi lại trên bệ cao: lưới đi bộ không có các bệ này. null: đi theo lưới như thường. */
  private followPerch(b: Mind): { x: number; z: number; jump: boolean } | null {
    const c = b.c, t = this.g.time, goal = b.goal!, want = this.perchAt(goal), here = c.onGround ? this.perchAt(c.pos) : undefined, none = { x: 0, z: 0, jump: false };
    if (!want && !here) return null;
    const start = (via: At[]) => { b.path = null; b.jump = { via, i: 0, until: t + AI.jumpSeconds * (via.length + 1) }; return this.followJump(b); };
    if (here && want === here) {
      const dx = goal.x - c.pos.x, dz = goal.z - c.pos.z, d = Math.hypot(dx, dz);
      b.mark = { x: c.pos.x, z: c.pos.z, t };
      if (d < 0.3) return none;
      if (!here.exits || this.clear(c, goal)) return { x: dx / d, z: dz / d, jump: false };
      // Vướng giữa đường (thân cây, vách): vòng qua một điểm đứng khác trên cùng nóc
      const mid = here.posts.map(([x, z]) => ({ x, y: here.y, z })).filter((p) => dist(p, c.pos) > 0.12 && this.clear(c, p) && this.clear(c, goal, p)).sort((p, q) => dist(p, c.pos) + dist(p, goal) - dist(q, c.pos) - dist(q, goal))[0];
      if (mid) { const l = dist(mid, c.pos); return { x: (mid.x - c.pos.x) / l, z: (mid.z - c.pos.z) / l, jump: false }; }
      b.climb = null;
    }
    if (here) return start(want?.over === here.id ? [...want.overVia!, landing(want, want.overVia!.at(-1)!)] : [this.wayDown(b, here)]);
    // Chọn một trong các lối nhảy: gần hơn thì tốt, lệch ngẫu nhiên để cả đàn toả ra hai phía
    if (b.climb?.perch !== want!.id) b.climb = { perch: want!.id, way: [...want!.climbs].map((way) => ({ way, v: dist(way.from, c.pos) + (way.land ? dist(way.land, goal) * AI.hop.landWeight : Math.random() * AI.climbSpread) + (AI.smart.pack && c.team === 'orange' ? [...this.minds.values()].filter((o) => o !== b && o.c.alive && o.climb?.way === way).length * AI.climbShare : 0) })).sort((p, q) => p.v - q.v)[0].way };
    const { from, via, land } = b.climb!.way;
    if (dist(from, c.pos) < 0.9 && Math.abs(c.pos.y - from.y) < 0.5) {
      b.mark = { x: c.pos.x, z: c.pos.z, t };
      let busy = 0;
      for (const o of this.minds.values()) if (o !== b && o.c.alive && o.jump && o.climb?.way.from === from) busy++;
      if (busy >= AI.perchClimbers && AI.smart.pack && c.team === 'orange' && want!.climbs.length > 1) { b.climb = null; return none; }   // lối này kẹt: vòng sang lối khác
      return busy >= AI.perchClimbers ? none : start([from, ...via, land ?? landing(want!, via.at(-1)!)]);
    }
    // Còn xa: đi bộ tới chân bậc
    b.goal = from;
    if (b.path?.length && dist(b.path[b.path.length - 1], from) > 1) b.path = null;
    const f = this.walk(b);
    if (b.goal === from) b.goal = goal;
    return f;
  }
  /** Chỗ nhảy xuống: gần nhất; người đang bị đuổi thì phía xa zombie. */
  private wayDown(b: Mind, p: Perch): At {
    const c = b.c, all = p.exits?.length ? p.exits : [p.exit], th = AI.smart.parkour && this.m.role(c) === 'human' ? this.threats(b, 2) : [];
    const v = (q: At) => dist(q, c.pos) - 1.5 * Math.min(12, ...th.map((z) => dist(z.k, q)));
    return [...all].sort((q, r) => (th.length ? v(q) - v(r) : dist(q, c.pos) - dist(r, c.pos)))[0];
  }
  private followJump(b: Mind): { x: number; z: number; jump: boolean } {
    const c = b.c, j = b.jump!, w = j.via[j.i], t = this.g.time;
    const failed = t > j.until || (j.i > 0 && c.onGround && c.pos.y < Math.min(w.y, j.via[j.i - 1].y) - 0.3);   // hết giờ hoặc trượt chân rơi xuống
    if (failed) {
      this.stats.jumpFails++;
      b.jump = b.path = b.climb = null;
      if (++b.fails >= 3) this.giveUp(b, `nhảy hụt mốc ${j.i} [${j.via.map((v) => `${v.x.toFixed(1)},${v.y.toFixed(1)},${v.z.toFixed(1)}`).join(' > ')}] mặt đất ${c.onGround}`);
      return { x: 0, z: 0, jump: false };
    }
    if (landed(c, w)) {
      if (++j.i >= j.via.length) { this.stats.jumps++; b.fails = 0; b.jump = b.path = null; b.mark = { x: c.pos.x, z: c.pos.z, t }; }
      return { x: 0, z: 0, jump: false };
    }
    return steerJump(c, w, this.g.boxes);
  }

  /** Số đo cho script cân bằng. */
  snapshot() { return { ...this.stats, maxHeroes: HERO_WINDOW.maxHeroes, players: INFECTION.players }; }
}
