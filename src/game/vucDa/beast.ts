import { blockedAt, STEP_HEIGHT } from '../../world/collision';
import { inRoom, marks } from '../../world/kheVong/layout';
import type { NavPoint } from '../../world/nav';
import type { Character } from '../character';
import { BOSS_BODY } from './bosses/bodies';
import { BOSS_RULES as BR, BOSSES, RULES, TIERS } from './config';
import { LOOKS } from './devices';
import type { VucDaMode } from './mode';
import { partOf, type Part, type Unit } from './mobs';
import { mainOf, MOVES, rotation, SPARE, type Aim, type Move, type P2 } from './moves';
import { PuzzleBox } from './puzzle';
import { PUZZLES } from './puzzles';
import { bossHpAt, damageAt } from './run';
import { along, dist, escape, fwd, inside, wrap, yawTo, type Shape } from './strikes';
import { INTRO, type BossKind, type BossPose, type BossState, type Skill } from './zodiac';

/** Một nhịp đã khoá của chiêu đang đánh. */
interface Beat { at: number; fire: number; end: number; locked: boolean; fired: boolean; shapes: Shape[]; ids: number[]; dash: { x: number; z: number; yaw: number; len: number } | null; /** Đạo cụ chặn cú lao này. */ stop: string }
export const BOSS_STATES: readonly BossState[] = ['intro', 'ready', 'select', 'track', 'warn', 'active', 'recover', 'solve', 'exposed', 'shift', 'dead'];
/** Boss đứng yên một chỗ: rồng mọc từ giếng. */
const ROOTED: Partial<Record<BossKind, true>> = { hac_long_dia_tam: true };
/** Chỗ boss đứng đầu sân khi khác mốc 'B' của sân (toạ độ sân). */
const HOMES: Partial<Record<BossKind, [number, number]>> = { than: [24, 30], hac_long_dia_tam: [32, 36.5] };
/** Mũi boss nhô ra trước tâm (m), để vùng lao tới đúng mặt vật cản. */
const NOSE = 1.6;

/**
 * Bộ điều khiển chung của 12 boss (KheVong_23.md mục 6), chạy theo bảng chiêu (moves.ts) và bảng câu đố (puzzles.ts):
 * intro → ready → track → warn ⇄ active (từng nhịp) → solve (chờ đội làm nốt) → exposed → recover → track…; shift khi qua mốc 70 / 35 % máu.
 * Mọi trường là dữ liệu thuần để lưu lượt giữa chừng.
 */
export class Beast implements BossPose {
  x = 0; y = 0; z = 0; yaw = Math.PI;
  hp: number; readonly max: number;
  state: BossState = 'intro'; at: number; until: number;
  phase = 0; action: Skill | '' = '';
  beat = 0; beatAt = 0; beatFire = 0; beatEnd = 0;
  look: P2 | null = null;
  weak: { id: string; until: number } | null = null;
  ghosts: { x: number; z: number; yaw: number; real: boolean }[] = [];
  target = -1;
  readonly puzzle: PuzzleBox;
  born: number; opened = 0;
  private cursor = 0; private next: Skill = 'A'; private beats: Beat[] = []; private start = 0; private side: 1 | -1 = 1; private r = 0; private hits = new Set<number>(); private aims: P2[] = [];
  private aimed: Record<number, number> = {}; private due = false; private idleAt = 0; private real = 0; private face0 = 0;
  private path: NavPoint[] | null = null; private pi = 0; private pathAt = 0;

  constructor(readonly kind: BossKind, private m: VucDaMode) {
    this.max = this.hp = bossHpAt(m.floor, TIERS[m.tier].hp);
    this.born = this.at = m.time; this.until = m.time + INTRO;
    const b = this.home; this.x = b.x; this.z = b.z; this.y = this.ground(b);
    this.puzzle = new PuzzleBox(kind, m, () => this.expose());
    if (!m.client) this.puzzle.load(0);
  }
  get home(): P2 { const h = HOMES[this.kind]; return h ? this.m.spot(h[0], h[1]) : marks(this.m.stage, 'B')[0] ?? this.m.midYard(); }
  /** Đang chờ người dụ đòn hoặc giải giáp: từ lúc đạo cụ sáng tới khi chiêu chính xong. */
  get baiting() { return this.puzzle.active && (this.attacking || this.state === 'ready' || this.state === 'recover'); }
  /** Lúc nhịp cuối cùng cần người dụ đứng yên khoá vùng (0: không cần). */
  get stayUntil() { const n = this.puzzle.def.stay; return n === undefined || !this.puzzle.active || (this.state !== 'warn' && this.state !== 'active') ? 0 : this.start + (this.move().beats[n]?.lock ?? 0) + 0.1; }
  private ground(p: P2) { return ROOTED[this.kind] ? 0 : this.m.floorAt(p.x, p.z); }
  get locks() { return this.puzzle.s.locks; }
  get body() { return BOSS_BODY[this.kind].phases[this.phase]; }
  get solid() { return this.state === 'active' && this.beats[this.beat]?.dash ? 0 : BOSS_BODY[this.kind].solid; }
  get hidden() { return false; }
  get vulnerable() { return this.state !== 'intro' && this.state !== 'dead' && this.state !== 'shift'; }
  /** Đang báo hoặc đang đánh một chiêu. */
  get attacking() { return this.state === 'warn' || this.state === 'active' || this.state === 'track'; }
  /** Đang giải giáp / lộ điểm yếu: không thả thêm lính, quái ngừng ra chiêu. */
  get solving() { return this.state === 'solve' || this.state === 'exposed' || (this.puzzle.active && this.puzzle.s.step > 0); }
  get introT() { return INTRO - Math.max(0, this.until - this.m.time); }
  /** Chỉ cho bài kiểm tra và công cụ chụp ảnh: trong game phim boss luôn chiếu hết (người dùng 2026-12-26). */
  skipIntro() { if (this.state === 'intro') this.until = this.m.time; }
  get frac() { return Math.max(0, this.hp / this.max); }
  private move(a = this.action): Move { return a === 'X' || a === 'Y' ? SPARE[a] : MOVES[this.kind][a as 'A']; }
  /** Giây báo và sát thương gốc theo thẻ. */
  spec(a: Skill): { warn: number; dmg: number } {
    if (a === 'X' || a === 'Y') return BR.spare[a];
    const p = BOSSES[this.kind].phases, i = 'ABC'.indexOf(a), s = i >= 0 ? p[i] : p.find((q) => q.second.key === a)!.second;
    return { warn: s.warn, dmg: s.dmg };
  }
  /** Sát thương lên người trước khi áp trần: tầng × pha × độ khó, làm tròn một lần. */
  damage(a: Skill) { return this.spec(a).dmg * damageAt(this.m.floor) * BR.phaseDmg[this.phase]; }

  // ── Vùng trúng đạn ──
  units(): Unit[] {
    const b = this.body, over: Part[] = [];
    if (this.weak) for (const w of b.weak) over.push(partOf('weak', w));
    for (const [id, v] of Object.entries(this.locks)) if (v === 'lit') for (const w of b.locks?.[id] ?? []) over.push(partOf(id, w));
    return [{ x: this.x, y: this.y, z: this.z, yaw: this.yaw, reach: Math.max(b.height, 6) + 1.5, parts: (this.state === 'exposed' && b.slump || b.parts).map(([id, ...q]) => partOf(id, q)), over }];
  }
  mul(part: string) { return part === 'weak' && this.weak ? BR.spot[this.phase] : BR.dull; }
  hurt(dmg: number): number {
    if (!this.vulnerable) return 0;
    const real = Math.min(this.hp, dmg);
    this.hp -= real;
    if (this.hp <= 0) { this.hp = 0; this.weak = null; this.clear(); this.puzzle.s.step = -1; this.puzzle.rest(); this.set('dead', 0); }
    else if (BOSSES[this.kind].thresholds.filter((v) => this.hp <= (this.max * v) / 100).length > this.phase) this.due = true;
    return real;
  }

  // ── Vòng trạng thái ──
  private set(s: BossState, secs: number) { this.state = s; this.at = this.m.time; this.until = this.m.time + secs; }
  private clear() { this.m.cancelStrikes((s) => s.owner === -1); this.beats = []; this.ghosts = []; }
  update(dt: number) {
    const t = this.m.time;
    if (this.state === 'dead') return;
    if (this.due && this.state !== 'intro' && this.state !== 'shift') { this.shift(); return; }
    this.puzzle.tick();
    switch (this.state) {
      case 'intro': if (t >= this.until) { this.set('ready', BR.ready); this.choose(); } break;
      case 'shift': if (t >= this.until) { this.set('ready', BR.wait); this.choose(); } break;
      case 'ready': case 'recover': this.roam(dt); if (t >= this.until) this.set('select', 0); break;
      case 'select': this.begin(); break;
      case 'track': if (this.approach(dt) && t >= this.until) this.commit(); break;
      case 'warn': case 'active': this.fight(dt); break;
      case 'solve': if (!this.puzzle.active) this.rest(); break;
      case 'exposed': this.turnTo(this.face0, 4 * dt); if (t >= this.until) { this.weak = null; this.puzzle.rest(); this.rest(); } break;
    }
  }
  private rest() { this.action = ''; this.ghosts = []; this.beats = []; this.set('recover', this.m.pause(BR.rest)); this.choose(); }
  private shift() {
    const p = BOSSES[this.kind].thresholds.filter((v) => this.hp <= (this.max * v) / 100).length;
    this.due = false; this.phase = p; this.cursor = 0; this.weak = null; this.action = ''; this.clear();
    this.set('shift', BR.shift);
    this.puzzle.load(p);
    this.m.fx({ k: 'phase', p, x: this.x, y: this.y, z: this.z, b: this.kind });
    this.m.onBossPhase();
  }
  /** Chọn trước chiêu kế; là chiêu chính thì bật đạo cụ ngay để đội có 5 giây chuẩn bị. */
  private choose() { const l = rotation(this.kind)[this.phase]; this.next = l[this.cursor % l.length]; this.idleAt = this.m.time; if (this.next === mainOf(this.phase)) { this.puzzle.arm(); this.target = this.pick()?.id ?? this.target; } }
  private begin() {
    const t = this.m.time, set = this.next === mainOf(this.phase) ? this.m.char(this.target) : null, c = set && this.m.standing(set) ? set : this.pick();   // chiêu chính: người bị nhắm đã chọn từ lúc đạo cụ sáng
    if (!c) { this.set('recover', BR.wait); return; }
    this.action = this.next; this.target = c.id; this.aimed[c.id] = t; this.side = this.m.rand() < 0.5 ? -1 : 1; this.r = this.m.rand(); this.look = { x: c.pos.x, z: c.pos.z };
    const mv = this.move(), main = this.action === mainOf(this.phase);
    this.set('track', Math.max(mv.track ?? 0.3, main ? this.puzzle.s.armedAt + BR.prep - t : 0));
    this.m.stats.used[`${this.kind}:${this.action}`] = (this.m.stats.used[`${this.kind}:${this.action}`] ?? 0) + 1;
    this.m.fx({ k: 'bossTrack', a: this.action, x: this.x, y: this.y, z: this.z, c: c.id });
  }
  /** Tới chỗ ra chiêu và ngắm; true khi đã sẵn sàng. */
  private approach(dt: number): boolean {
    const mv = this.move(), c = this.m.char(this.target), late = this.m.time > this.at + 6.5;
    if (!c || !this.m.standing(c)) { const n = this.pick(); if (n) this.target = n.id; }
    const p = (c ?? this.m.up()[0])?.pos;
    if (!p) return false;
    this.look = { x: p.x, z: p.z };
    if (!ROOTED[this.kind]) {
      if (mv.home && dist(this, this.home) > 0.6 && !late) { this.walk(this.home, dt, 1.7); return false; }
      if (mv.reach && dist(this, p) > mv.reach && !late) { this.walk(p, dt, 1.25); return false; }
    }
    this.turnTo(yawTo(p.x - this.x, p.z - this.z), BR.turn * dt);
    return true;
  }
  private commit() {
    const t = this.m.time, mv = this.move();
    this.start = t; this.hits = new Set(); this.aims = []; this.beat = 0; this.real = Math.floor(this.r * 3);
    this.beats = mv.beats.map(() => ({ at: 0, fire: 0, end: 0, locked: false, fired: false, shapes: [], ids: [], dash: null, stop: '' }));
    if (!this.lock(0)) {
      // Không có đường né hợp lệ: hoãn, thử chiêu khác; quá 5 giây thì đánh phụ
      this.m.stats.skipped++; this.beats = [];
      if (this.action === mainOf(this.phase)) this.puzzle.miss('Boss đổi đòn');
      this.cursor++; const spare = t - this.idleAt > BR.stall && this.action !== 'X' && this.action !== 'Y';
      this.set('recover', BR.wait); this.action = '';
      if (spare) { const c = this.m.char(this.target); this.next = c && dist(c.pos, this) < 5 ? 'X' : 'Y'; } else this.choose();
      return;
    }
    mv.beats.forEach((b, i) => { if (i && !(b.lock ?? 0)) this.lock(i); });
    if (mv.ghosts) this.ghosts = this.beats.map((b, i) => { const s = b.shapes[0] as { x: number; z: number; yaw?: number }; return s ? { x: s.x, z: s.z, yaw: s.yaw ?? yawTo(this.look!.x - s.x, this.look!.z - s.z), real: i === this.real } : { x: this.x, z: this.z, yaw: this.yaw, real: false }; });
    this.set('warn', this.beats[0].fire - t); this.sync();
    this.m.fx({ k: 'bossWarn', a: this.action, x: this.x, y: this.y, z: this.z, b: this.kind });
  }
  private aim(): Aim {
    const m = this.m, up = m.up(), c = m.char(this.target), t = c && m.standing(c) ? c : up[0] ?? c!, q = (o: Character): P2 => ({ x: o.pos.x, z: o.pos.z }), axis = m.midYard().x;
    const all = [t, ...up.filter((o) => o !== t)], spots = PUZZLES[this.kind];
    return {
      x: this.x, z: this.z, yaw: this.yaw, side: this.side, r: this.r, t: q(t), all: all.map(q), far: q([...all].sort((a, b) => dist(b.pos, this) - dist(a.pos, this))[0]), mid: m.midYard(), w: (x, y) => m.spot(x, y),
      switched: this.kind === 'ngo' && this.phase === 0 && this.puzzle.s.step === 1,
      at: (tag) => { if (tag === 'aim') return this.aims[0] ?? q(t); if (tag === 'aim2') return this.aims[1] ?? { x: q(t).x + 4, z: q(t).z }; for (const p of [spots[this.phase], ...spots]) { const v = p.props[tag]; if (v) return m.spot(v.x, v.y); } return q(t); },
      halfOf: (s) => { const v = spots[0].props[s < 0 ? '1A' : '1B'], g = v ? m.spot(v.x, v.y) : t.pos; return q([...all].filter((o) => (o.pos.x - axis) * s > 0).sort((a, b) => dist(a.pos, g) - dist(b.pos, g))[0] ?? t); },
    };
  }
  /** Khoá vùng của nhịp i ngay lúc này. */
  private lock(i: number): boolean {
    const m = this.m, t = m.time, def = this.move().beats[i], b = this.beats[i], a = this.action as Skill, spec = this.spec(a), main = a === mainOf(this.phase);
    if (def.next && main) { const left = this.puzzle.stops(), c = m.up().map((o) => ({ o, d: Math.min(99, ...left.map((d) => dist(d, o.pos))) })).sort((p, q) => p.d - q.d)[0]; if (c && c.d < 8) this.target = c.o.id; }
    let shapes = def.zones(this.aim()).map((s) => (s.k === 'all' ? { ...s, stage: m.stage } : s)), active = def.active ?? 0.25;
    if (def.dash && shapes[0].k === 'strip') {
      const s = shapes[0], from = this.move().ghosts ? s : this, stop = main ? this.stopper(from, s.yaw) : null, len = this.reach(from, s.yaw, s.len, stop);
      b.dash = { x: from.x, z: from.z, yaw: s.yaw, len }; b.stop = stop && len > stop.a - NOSE - 1.6 ? stop.tag : ''; active = len / BR.rush + 0.05;
      shapes = shapes.map((q) => (q.k === 'strip' ? { ...q, len: len + NOSE } : q));
    }
    const solo = m.up().length < 2 ? BR.soloWarn[this.kind] ?? 0 : 0;
    let warn = def.warn ?? spec.warn;
    if (def.from && main) warn = Math.max(warn, solo) + (this.puzzle.s.misses >= BR.misses ? BR.help : 0);
    const safe = this.safeWarn(shapes, warn, !!def.from);
    if (safe === null) { if (i === 0) return false; } else warn = safe;
    b.at = t; b.fire = t + warn + (def.late ?? 0); b.end = b.fire + active; b.locked = true; b.shapes = shapes;
    for (const s of shapes) if (s.k === 'circle') this.aims.push({ x: s.x, z: s.z });
    if (!i && shapes.length === 2 && shapes[0].k === 'strip') { const c = m.char(this.target); if (c) this.aims = [{ x: c.pos.x, z: c.pos.z }]; }
    const from = def.from ? { x: this.x, y: this.y + def.from, z: this.z } : undefined;
    b.ids = shapes.map((shape) => m.strike(`${this.kind}:${a}`, shape, { fire: b.fire, active, dmg: this.damage(a), owner: -1, from, hits: this.hits }).id);
    return true;
  }
  /** Đạo cụ đang chờ nằm trên đường lao (gần nhất). */
  private stopper(from: P2, yaw: number): { tag: string; a: number; x: number; z: number; r: number } | null {
    return this.puzzle.stops().map((d) => ({ d, q: along({ x: from.x, z: from.z, yaw }, d.x, d.z) })).filter(({ d, q }) => q.a > 1 && Math.abs(q.b) < 1.8 + LOOKS[d.look].r).sort((a, b) => a.q.a - b.q.a).map(({ d, q }) => ({ tag: d.tag, a: q.a, x: d.x, z: d.z, r: LOOKS[d.look].r }))[0] ?? null;
  }
  /** Lao thẳng được bao xa: tới tường, vật cản, hoặc đạo cụ `stop` (mũi chạm vào nó). */
  private reach(from: P2, yaw: number, max: number, stop: { a: number; x: number; z: number; r: number } | null = null): number {
    const f = fwd(yaw), m = this.m; let len = max;
    for (let s = 0.5; s < len; s += 0.25) { const x = from.x + f.x * (s + NOSE), z = from.z + f.z * (s + NOSE); if (stop && s + NOSE > stop.a - stop.r - 1.6) return Math.max(0.5, stop.a - NOSE - stop.r * 0.5); if (!inRoom(m.stage, x, z, 0.8) || blockedAt(m.host.boxes, x, m.floorAt(x, z) + STEP_HEIGHT, z, 0.9, 1.4)) { len = Math.max(0.5, s - 0.25); break; } }
    return len;
  }
  /** Thời gian báo đủ để mọi người đang đứng thoát ra; null: có người không có lối. */
  private safeWarn(shapes: Shape[], base: number, cover: boolean): number | null {
    let w = base;
    for (const c of this.m.up()) {
      const e = cover ? this.m.shelterPath(c)?.d ?? 0 : escape(this.m.ground, c.pos, shapes)?.d ?? Infinity;
      if (!Number.isFinite(e)) return null;
      if (e > 0) w = Math.max(w, Math.min(base + 3, RULES.reaction + e / RULES.walk + RULES.margin));
    }
    return w;
  }
  private fight(dt: number) {
    const t = this.m.time, mv = this.move();
    for (let i = 0; i < this.beats.length; i++) {
      const b = this.beats[i], def = mv.beats[i];
      if (!b.locked) { if (t >= this.start + (def.lock ?? 0) && !(def.dash && this.beats[i - 1] && t < this.beats[i - 1].end)) this.lock(i); continue; }
      if (def.leap && !b.fired && t >= b.fire - 0.45) { const s = b.shapes[0] as P2, k = Math.min(1, dt / Math.max(dt, b.fire - t)); this.x += (s.x - this.x) * k; this.z += (s.z - this.z) * k; this.y = this.ground(this); }
      if (!b.fired && t >= b.fire) {
        b.fired = true;
        const s0 = b.shapes[0], cross = b.shapes.length === 2 && s0.k === 'strip' && !def.dash;
        this.m.fx({ k: 'bossFire', a: this.action, n: i, x: s0 && 'x' in s0 ? s0.x : this.x, y: this.y, z: s0 && 'z' in s0 ? s0.z : this.z, b: this.kind });
        if (this.action === mainOf(this.phase)) this.puzzle.onFire(i, b.shapes, s0?.k === 'circle' ? s0 : cross ? this.aims[0] ?? null : null, b.stop);
        if (this.state === 'exposed') return;
        if (def.back) { const f = fwd(this.yaw), n = this.reach(this, wrap(this.yaw + Math.PI), def.back); this.x -= f.x * n; this.z -= f.z * n; this.y = this.ground(this); }
      }
      if (b.dash && b.fired && t < b.end + dt) {
        const d = b.dash, f = fwd(d.yaw), went = Math.min(d.len, (t - b.fire) * BR.rush), g = mv.ghosts ? this.ghosts[i] : null, at = { x: d.x + f.x * went, z: d.z + f.z * went };
        if (g) { g.x = at.x; g.z = at.z; }
        if (!g || i === this.real) { this.x = at.x; this.z = at.z; this.yaw = d.yaw; this.y = this.ground(this); }
        for (const s of this.m.strikes) if (b.ids.includes(s.id)) s.sweep = [went - 2, went + NOSE + 0.4];
      }
    }
    this.sync();
    const cur = this.beats[this.beat], want: BossState = t < cur.fire || !cur.locked ? 'warn' : 'active';
    if (want !== this.state) this.set(want, (want === 'warn' ? cur.fire : cur.end) - t);
    const c = this.m.char(this.target), s1 = cur.shapes[0]; this.look = s1?.k === 'circle' ? { x: s1.x, z: s1.z } : c ? { x: c.pos.x, z: c.pos.z } : this.look;   // tay, chân đập đúng tâm vòng của nhịp này
    if (this.beats.every((b) => b.fired && t >= b.end)) this.finish();
  }
  /** Nhịp đang diễn ra cho phần hình. */
  private sync() { const t = this.m.time; let i = this.beats.findIndex((b) => !b.locked || t < b.end); if (i < 0) i = this.beats.length - 1; const b = this.beats[i]; this.beat = i; this.beatAt = b.locked ? b.at : t; this.beatFire = b.locked ? b.fire : t + 1; this.beatEnd = b.locked ? b.end : t + 1.2; }
  private finish() {
    this.cursor++;
    const main = this.action === mainOf(this.phase), secs = main ? this.puzzle.after() : 0;
    if (this.state === 'exposed') return;
    if (secs > 0) { this.beats = []; this.set('solve', secs); return; }
    this.rest();
  }
  /** Câu đố xong: huỷ đòn, giáp bật mở, quay điểm yếu về phía đội. */
  private expose() {
    const w = this.body.weak[0], up = this.m.up(), secs = BOSSES[this.kind].expose[this.phase];
    if (this.attacking) this.cursor++;
    this.clear(); this.opened++; this.m.stats.opened[`${this.kind}${this.phase + 1}`] = (this.m.stats.opened[`${this.kind}${this.phase + 1}`] ?? 0) + 1;
    this.set('exposed', secs); this.weak = { id: 'weak', until: this.until };
    const mid = up.reduce((s, c) => ({ x: s.x + c.pos.x / up.length, z: s.z + c.pos.z / up.length }), { x: 0, z: 0 }), local = Math.atan2(-(w[0] + w[3]) / 2, -(w[2] + w[5]) / 2), off = Math.abs(local) > 0.6 ? local : 0;
    this.face0 = up.length && !ROOTED[this.kind] ? wrap(yawTo(mid.x - this.x, mid.z - this.z) - off) : this.yaw;
    this.m.fx({ k: 'expose', x: this.x, y: this.y, z: this.z, by: this.puzzle.s.by });
    const s = this.m.slots.get(this.puzzle.s.by); if (s) s.score.objectives++;
    this.m.relicEvent('unlockOwner', this.puzzle.s.by);
  }

  // ── Đi lại ──
  /** Người bị nhắm: chưa bị nhắm lâu nhất, rồi gần hơn, hoà thì theo số ngẫu nhiên; bỏ người vừa được cứu. */
  private pick(): Character | null {
    const up = this.m.up(), free = up.filter((c) => this.m.time >= this.m.slot(c).guard), v = (c: Character) => (this.aimed[c.id] ?? -1e3) + dist(c.pos, this) * 0.02 + this.m.rand() * 0.001;
    return (free.length ? free : up).map((c) => ({ c, v: v(c) })).sort((a, b) => a.v - b.v)[0]?.c ?? null;
  }
  private turnTo(yaw: number, k: number) { if (this.kind === 'hac_long_dia_tam') yaw = Math.PI + Math.max(-0.9, Math.min(0.9, wrap(yaw - Math.PI))); const d = wrap(yaw - this.yaw); this.yaw = wrap(this.yaw + Math.max(-k, Math.min(k, d))); }
  private roam(dt: number) {
    if (this.state === 'ready' && this.at === this.born) return;
    const up = this.m.up(); if (!up.length) return;
    const near = up.map((c) => c.pos).sort((a, b) => dist(a, this) - dist(b, this))[0]; this.look = { x: near.x, z: near.z };
    const mv = this.move(this.next);
    if (!ROOTED[this.kind]) {
      if (mv.home) { if (dist(this, this.home) > 0.6) { this.walk(this.home, dt, 1.4); return; } }
      else if (dist(near, this) > 10) { this.walk(near, dt, 1); return; }
    }
    this.turnTo(yawTo(near.x - this.x, near.z - this.z), BR.turn * 0.7 * dt);
  }
  private walk(g: P2, dt: number, k: number) {
    const nav = this.m.host.nav, t = this.m.time, y = this.y;
    let dir: P2;
    const straight = () => { const d = dist(g, this) || 1; return { x: (g.x - this.x) / d, z: (g.z - this.z) / d }; };
    if (dist(g, this) < 3 || nav.walkable(this.x, this.z, g.x, g.z, y, y)) { this.path = null; dir = straight(); }
    else {
      if (!this.path || t > this.pathAt) { this.pathAt = t + 1; this.path = nav.findPath(this.x, this.z, g.x, g.z, y, 0); this.pi = 0; }
      const p = this.path;
      if (!p?.length) dir = straight();
      else { while (this.pi < p.length - 1 && dist(p[this.pi], this) < 0.8) this.pi++; const d = dist(p[this.pi], this) || 1; dir = { x: (p[this.pi].x - this.x) / d, z: (p[this.pi].z - this.z) / d }; }
    }
    const v = Math.min(dist(g, this), BR.walk * k * dt), nx = this.x + dir.x * v, nz = this.z + dir.z * v;
    if (inRoom(this.m.stage, nx, nz, 0.8)) { this.x = nx; this.z = nz; }
    this.y += (this.ground(this) - this.y) * Math.min(1, dt * 8);
    this.turnTo(yawTo(dir.x, dir.z), BR.turn * 1.4 * dt);
  }
  /** Người này đứng trong vùng sắp nổ của boss. */
  threatens(c: Character, pad = 0) { return this.m.strikes.some((s) => s.owner === -1 && !s.mark && inside(s.shape, c.pos.x, c.pos.z, c.pos.y, pad)); }

  // ── Mạng ──
  net(): unknown[] {
    const t = this.m.time, r = (v: number) => Math.round(v * 100) / 100, p = this.puzzle.s;
    return [r(this.x), r(this.y), r(this.z), r(this.yaw), Math.ceil(this.hp), this.max, BOSS_STATES.indexOf(this.state), this.phase, this.action, r(t - this.at), r(this.until - t), this.beat, r(this.beatAt - t), r(this.beatFire - t), r(this.beatEnd - t), this.look ? [r(this.look.x), r(this.look.z)] : 0, this.weak ? r(this.weak.until - t) : 0, this.ghosts.map((g) => [r(g.x), r(g.z), r(g.yaw), g.real ? 1 : 0]), this.target,
      [p.step, p.got, p.misses, p.deadline ? r(p.deadline - t) : 0, p.locks, p.wait ? 1 : 0, p.hp]];
  }
  applyNet(a: any[]) {
    const t = this.m.time, p = a[19];
    [this.x, this.y, this.z, this.yaw, this.hp] = a; (this as { max: number }).max = a[5]; this.state = BOSS_STATES[a[6]]; this.phase = a[7]; this.action = a[8]; this.at = t - a[9]; this.until = t + a[10]; this.beat = a[11]; this.beatAt = t + a[12]; this.beatFire = t + a[13]; this.beatEnd = t + a[14];
    this.look = a[15] ? { x: a[15][0], z: a[15][1] } : null; this.weak = a[16] ? { id: 'weak', until: t + a[16] } : null; this.ghosts = a[17].map((g: number[]) => ({ x: g[0], z: g[1], yaw: g[2], real: !!g[3] })); this.target = a[18];
    this.puzzle.phase = this.phase; Object.assign(this.puzzle.s, { step: p[0], got: p[1], misses: p[2], deadline: p[3] ? t + p[3] : 0, locks: p[4], wait: !!p[5], hp: p[6] });
  }
  /** Lưu / nạp lượt: chép mọi trường dữ liệu, trừ liên kết tới chế độ. */
  dump(): Record<string, unknown> { const { m: _m, puzzle, hits, ...rest } = this as any; void _m; return { ...rest, hits: [...hits], puzzle: { s: puzzle.s, phase: puzzle.phase, lastBait: puzzle.lastBait } }; }
  load(d: any, id: (v: number) => number) {
    const { puzzle, hits, kind: _k, aimed, target, ...rest } = d; void _k;
    Object.assign(this, rest); this.hits = new Set((hits as number[]).map(id)); this.target = id(target); this.aimed = Object.fromEntries(Object.entries(aimed as Record<number, number>).map(([k, v]) => [id(+k), v]));
    this.puzzle.s = puzzle.s; this.puzzle.phase = puzzle.phase; (this.puzzle as any).lastBait = puzzle.lastBait;
  }
}
