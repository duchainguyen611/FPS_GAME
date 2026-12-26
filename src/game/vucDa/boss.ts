import { marks, overHole, room, toRoom, toWorld } from '../../world/kheVong/layout';
import type { Character } from '../character';
import { abilities, BOAR, BOSS_RULES as BR, BOSSES, cycles, DRAGON, PACE, RULES, SHRIMP, type AbilitySpec, type BossKind } from './config';
import { part, type Part, type Unit } from './mobs';
import type { MachineObj, VucDaMode } from './mode';
import { along, dist, escape, fwd, inside, wrap, yawTo, type Shape, type Strike } from './strikes';

/**
 * Bộ điều khiển boss dùng chung (mục 13):
 * intro → ready → select → track → warn → active → recover → select; exposed khi lộ điểm yếu; shift khi đổi pha; dead từ mọi trạng thái.
 * Lớp con chỉ khai báo: chiêu nào hợp lệ, khoá vùng nào, làm gì khi đánh, di chuyển ra sao.
 */
export type BossState = 'intro' | 'ready' | 'select' | 'track' | 'warn' | 'active' | 'recover' | 'exposed' | 'shift' | 'dead';

export abstract class Boss {
  x = 0; y = 0; z = 0; yaw = 0;
  hp: number; readonly max: number;
  state: BossState = 'intro'; at: number; until: number;
  phase = 0; action = ''; target = -1;
  /** Điểm yếu đang mở: vùng và lúc đóng. */
  weak: { id: string; until: number } | null = null;
  protected cursor = 0;
  protected step = 0;
  protected cds: Record<string, number> = {};
  protected last = '';
  protected strikes: Strike[] = [];
  private aimed = new Map<number, number>();
  readonly spec: Record<string, AbilitySpec>;
  /** Số lần dùng từng chiêu và số người trúng (đo cân bằng). */
  readonly used: Record<string, number> = {};
  readonly born: number;

  constructor(readonly kind: BossKind, protected m: VucDaMode) {
    this.spec = abilities(kind);
    this.max = this.hp = m.hpOf(BOSSES[kind].hp);
    this.born = this.at = m.time;
    this.until = m.time + (m.attempt > 0 ? BOSSES[kind].again : BOSSES[kind].intro);
  }

  abstract units(): Unit[];
  abstract mul(part: string): number;
  protected abstract valid(a: string): boolean;
  /** Khoá vùng đánh. Trả về false: không có đường né hợp lệ → bỏ lượt. */
  protected abstract lock(a: string): boolean;
  protected onActive(_dt: number) { /* lớp con */ }
  /** Hết phần gây sát thương; trả true nếu lớp con tự chuyển trạng thái. */
  protected onEnd(): boolean { return false; }
  protected onPhase(_p: number) { /* lớp con */ }
  protected onClose() { /* lớp con */ }
  protected idle(_dt: number) { /* lớp con */ }
  protected tick(_dt: number) { /* lớp con */ }
  onHit(_s: Strike, _c: Character) { /* lớp con */ }
  machineDone(_o: MachineObj) { /* lớp con */ }
  get solid() { return 2; }
  get hidden() { return false; }
  get vulnerable() { return this.state !== 'intro' && this.state !== 'dead' && !this.hidden; }
  /** Giây trong phim ra mắt (đánh lại thì vào thẳng đoạn cuối). */
  get introT() { return BOSSES[this.kind].intro - Math.max(0, this.until - this.m.time); }
  /** Chỉ cho bài kiểm tra và công cụ chụp ảnh: trong game phim boss luôn chiếu hết (người dùng 2026-12-26). */
  skipIntro() { if (this.state === 'intro') this.until = this.m.time; }
  get frac() { return Math.max(0, this.hp / this.max); }

  protected set(s: BossState, secs: number) { this.state = s; this.at = this.m.time; this.until = this.m.time + secs; }

  update(dt: number) {
    const t = this.m.time;
    if (this.state === 'dead') return;
    this.tick(dt);
    switch (this.state) {
      case 'intro': if (t >= this.until) this.set('ready', BR.ready); break;
      case 'ready': case 'recover': case 'shift': this.idle(dt); if (t >= this.until) this.set('select', 0); break;
      case 'select': this.select(); break;
      case 'track': this.track(dt); if (t >= this.until) this.commit(); break;
      case 'warn': this.duringWarn(dt); if (t >= this.until) { this.set('active', this.activeTime()); this.m.fx({ k: 'bossFire', a: this.action, x: this.x, y: this.y, z: this.z }); } break;
      case 'active': this.onActive(dt); if (this.state === 'active' && t >= this.until) this.finish(); break;
      case 'exposed': if (t >= this.until) { this.weak = null; this.cool(); this.onClose(); this.set('recover', BR.rest); } break;
    }
  }
  protected activeTime() { return this.spec[this.action].activeMax; }
  protected duringWarn(_dt: number) { /* lớp con */ }
  protected track(dt: number) { const c = this.m.char(this.target); if (c) this.face(c.pos, 2, dt); }
  protected cool() { if (this.action) this.cds[this.action] = this.m.time + this.spec[this.action].cooldown * PACE[this.m.tier].bossCoolMul; }
  protected finish() {
    this.strikes = [];
    if (this.onEnd()) return;
    this.cool();
    this.set('recover', Math.max(BR.rest, this.spec[this.action].recovery));
  }

  private select() {
    const p = this.phaseNow();
    if (p > this.phase) {
      this.phase = p; this.cursor = 0;
      this.set('shift', BR.shift);
      this.m.fx({ k: 'phase', p, x: this.x, y: this.y, z: this.z });
      this.m.onBossPhase();
      this.onPhase(p);
      return;
    }
    const list = cycles(this.kind)[this.phase];
    for (const pass of [0, 1]) for (let i = 0; i < list.length; i++) {
      const a = this.swap(list[(this.cursor + i) % list.length]);
      if (!a || this.m.time < (this.cds[a] ?? 0) || (pass === 0 && a === this.last && list.length > 1) || !this.valid(a)) continue;
      this.cursor = (this.cursor + i + 1) % list.length;
      if (this.begin(a)) return;
    }
    this.set('recover', BR.wait);
  }
  /** Đổi chiêu trong chuỗi theo hoàn cảnh (vd. không ai ở gần thì Dậm ray). */
  protected swap(a: string): string | null { return a; }
  private phaseNow() { return BOSSES[this.kind].thresholds.filter((v) => this.hp <= (this.max * v) / 100).length; }

  protected begin(a: string): boolean {
    this.action = a; this.step = 0;
    this.used[a] = (this.used[a] ?? 0) + 1;
    this.target = this.pick()?.id ?? -1;
    if (this.target >= 0) this.aimed.set(this.target, this.m.time);
    const s = this.spec[a];
    if (s.tracking > 0) { this.set('track', s.tracking); this.m.fx({ k: 'bossTrack', a, x: this.x, y: this.y, z: this.z }); return true; }
    return this.commit();
  }
  protected commit(): boolean {
    if (this.lock(this.action)) { this.last = this.action; return true; }
    this.m.stats.skipped++;
    this.m.log(`bỏ lượt ${this.action}: không có đường né hợp lệ`);
    this.cds[this.action] = this.m.time + 2;
    this.set('recover', BR.wait);
    return false;
  }
  /** Người bị nhắm: chưa bị nhắm lâu nhất, rồi gần hơn, hoà thì theo seed; bỏ người vừa được cứu. */
  protected pick(ok: (c: Character) => boolean = () => true): Character | null {
    const up = this.m.up(), free = up.filter((c) => this.m.time >= this.m.slot(c).guard && ok(c)), list = free.length ? free : up.filter(ok);
    const v = (c: Character) => (this.aimed.get(c.id) ?? -1e3) + dist(c.pos, this) * 0.02 + this.m.rand() * 0.001;
    return list.map((c) => ({ c, v: v(c) })).sort((a, b) => a.v - b.v)[0]?.c ?? null;
  }
  /** Thời gian báo đủ để mọi người đang đứng thoát ra; null: có người không có lối. */
  protected safeWarn(shapes: Shape[], base: number, need?: (c: Character) => number): number | null {
    let w = base;
    for (const c of this.m.up()) {
      const e = need ? need(c) : escape(this.m.host.nav, c.pos, shapes)?.d ?? Infinity;
      if (!Number.isFinite(e)) return null;
      if (e > 0) w = Math.max(w, RULES.reaction + e / RULES.walk + RULES.margin);
    }
    return w;
  }
  protected warn(shapes: Shape[], opts: { need?: (c: Character) => number; from?: Strike['from']; hits?: Set<number>; active?: number } = {}): boolean {
    const s = this.spec[this.action], w = this.safeWarn(shapes, s.lockedWarning, opts.need);
    if (w === null) return false;
    const fire = this.m.time + w, hits = opts.hits ?? new Set<number>();
    this.strikes = shapes.map((shape) => this.m.strike(this.action, shape, { fire, active: opts.active ?? s.activeMax, dmg: s.damageNormal, owner: -1, from: opts.from, hits }));
    this.set('warn', w);
    if (!s.tracking) this.m.fx({ k: 'bossWarn', a: this.action, x: this.x, y: this.y, z: this.z });   // đòn có ngắm trước đã gầm ở bossTrack
    return true;
  }
  /** Lộ điểm yếu: huỷ đòn chưa đánh, nhân sát thương đúng vùng trong `secs` giây. */
  protected expose(id: string, secs: number) {
    this.m.cancelStrikes((s) => s.owner === -1);
    this.strikes = [];
    this.set('exposed', secs);
    this.weak = { id, until: this.until };
    this.m.fx({ k: 'expose', x: this.x, y: this.y, z: this.z });
  }
  hurt(dmg: number): number {
    if (!this.vulnerable) return 0;
    const real = Math.min(this.hp, dmg);
    this.hp -= dmg;
    if (this.hp <= 0) { this.hp = 0; this.weak = null; this.set('dead', 0); }
    return real;
  }
  protected face(p: { x: number; z: number }, rate: number, dt: number) { const d = wrap(yawTo(p.x - this.x, p.z - this.z) - this.yaw), k = rate * dt; this.yaw = wrap(this.yaw + Math.max(-k, Math.min(k, d))); }
  /** Dữ liệu riêng gửi máy khách. */
  extra(): number[] { return []; }
  applyExtra(_v: number[]) { /* lớp con */ }
}

// ───────────────────────── Thiết Giác ─────────────────────────

const BOAR_PARTS: Part[] = [
  part('head', -1, 0.7, -4.3, 1, 3.3, -2.3), part('sideL', -1.6, 1.1, -2.3, 0, 5, 2.2), part('sideR', 0, 1.1, -2.3, 1.6, 5, 2.2), part('sideL', -1.6, 0, -2.2, -0.7, 1.1, -1.1), part('sideR', 0.7, 0, -2.2, 1.6, 1.1, -1.1),
  part('rear', -1.45, 0, 2.2, 1.45, 3.8, 3.9), part('vent', -2.1, 3, -2.1, -1.5, 4.6, -0.3), part('vent', 1.5, 3, -2.1, 2.1, 4.6, -0.3),
];
export class Boar extends Boss {
  pillars = marks(2, 'R').map((p) => ({ x: p.x, z: p.z, ready: 0 }));
  /** Bên mất giáp ở pha 2: −1 trái, 1 phải. */
  bare: -1 | 1;
  private plan = { len: 0, went: 0, pillar: -1, x: 0, z: 0 };
  private combo = false;
  constructor(m: VucDaMode) {
    super('thiet_giac', m);
    const b = marks(2, 'B')[0];
    this.x = b.x; this.z = b.z; this.yaw = Math.PI;
    this.bare = m.rand() < 0.5 ? -1 : 1;
  }
  get solid() { return this.state === 'active' ? 0 : 2; }
  units(): Unit[] { return [{ x: this.x, y: this.y, z: this.z, yaw: this.yaw, reach: 6.2, parts: BOAR_PARTS }]; }
  mul(p: string) {
    if (p === 'vent') return this.weak ? BOAR.vent : BOAR.side;
    if (p === 'head') return BOAR.head;
    if (p === 'rear') return BOAR.rear;
    return this.phase > 0 && p === (this.bare < 0 ? 'sideL' : 'sideR') ? BOAR.bare : BOAR.side;
  }
  lit(i: number) { return this.m.time >= this.pillars[i].ready; }
  /** Trụ gần đường ngắm nhất đang sáng (HUD, bot). */
  baitPillar(from: { x: number; z: number }): number {
    let best = -1, bv = Infinity;
    this.pillars.forEach((p, i) => { const v = dist(p, from) + dist(p, this) * 0.35; if (this.lit(i) && dist(p, this) > 5 && v < bv) { bv = v; best = i; } });
    return best;
  }
  protected swap(a: string) { return a === 'tusk' && !this.valid('tusk') ? 'rails' : a; }
  private tusk() { const f = fwd(this.yaw); return { k: 'fan', x: this.x + f.x * 1.5, z: this.z + f.z * 1.5, r: BOAR.tuskRange, yaw: this.yaw, arc: (BOAR.tuskArc * Math.PI) / 180 } as const; }
  protected valid(a: string) {
    if (a === 'tusk') { const s = this.tusk(); return this.m.up().some((c) => inside(s, c.pos.x, c.pos.z)); }
    return this.m.up().length > 0;
  }
  protected begin(a: string) {
    // Không còn trụ sáng: bật lại trụ xa nhất trước lượt đánh dấu
    if (a === 'rush' && !this.pillars.some((_, i) => this.lit(i))) this.pillars.map((p) => ({ p, d: dist(p, this) })).sort((x, y) => y.d - x.d)[0].p.ready = 0;
    return super.begin(a);
  }
  protected track(dt: number) { const c = this.m.char(this.target); if (c) this.face(c.pos, BOAR.turn, dt); }
  /** Quãng lao thẳng từ chỗ đứng: dừng ở mặt trụ hoặc tường. */
  path(yaw = this.yaw) {
    const f = fwd(yaw), r = room(2);
    let pillar = -1, len = BOAR.rushSpeed * this.spec.rush.activeMax;
    this.pillars.forEach((p, i) => { const q = along({ x: this.x, z: this.z, yaw }, p.x, p.z); if (q.a > 0 && Math.abs(q.b) < BOAR.half + 1 && q.a - 1 - BOAR.nose < len) { len = Math.max(0, q.a - 1 - BOAR.nose); pillar = i; } });
    for (let s = 0; s < len; s += 0.25) { const p = toRoom(2, this.x + f.x * (s + BOAR.nose), this.z + f.z * (s + BOAR.nose)); if (p.x < 0.6 || p.y < 0.6 || p.x > r.width - 0.6 || p.y > r.depth - 0.6) { len = s; pillar = -1; break; } }
    return { len, pillar };
  }
  protected lock(a: string) {
    if (a === 'tusk') return this.warn([this.tusk()]);
    if (a === 'rails') return this.warn(BOAR.railX.map((x) => { const p = toWorld(2, x, 0); return { k: 'strip', x: p.x, z: p.z, yaw: 0, len: room(2).depth, w: BOAR.railWidth } as const; }));
    const { len, pillar } = this.path();
    this.plan = { len, went: 0, pillar, x: this.x, z: this.z };
    return this.warn([{ k: 'strip', x: this.x, z: this.z, yaw: this.yaw, len: len + BOAR.nose + 0.4, w: BOAR.rushWidth }], { active: len / BOAR.rushSpeed + 0.05 });
  }
  protected activeTime() { return this.action === 'rush' ? this.plan.len / BOAR.rushSpeed + 0.02 : super.activeTime(); }
  protected onActive(dt: number) {
    if (this.action !== 'rush') return;
    const p = this.plan, f = fwd(this.yaw), was = p.went;
    p.went = Math.min(p.len, p.went + BOAR.rushSpeed * dt);
    this.x = p.x + f.x * p.went; this.z = p.z + f.z * p.went;
    if (this.strikes[0]) this.strikes[0].sweep = [was - 1, p.went + BOAR.nose + 0.4];
  }
  protected onEnd() {
    if (this.action !== 'rush') return false;
    const f = fwd(this.yaw), p = this.plan;
    this.x = p.x + f.x * p.len; this.z = p.z + f.z * p.len;
    const hit = p.pillar >= 0 && this.lit(p.pillar);
    this.m.stats.rush++;
    if (hit) {
      this.m.stats.pillar++;
      this.combo = false;
      this.pillars[p.pillar].ready = this.m.time + BOAR.pillarCooldown;
      this.m.fx({ k: 'pillar', x: this.pillars[p.pillar].x, y: 1.6, z: this.pillars[p.pillar].z });
      this.expose('vent', BOSSES.thiet_giac.expose);
      return true;
    }
    this.cool();
    this.set('recover', this.spec.rush.recovery);
    // Pha cuối: hụt cú đầu được đúng một cú nối, báo lại đầy đủ
    if (this.phase === 2 && !this.combo) { this.combo = true; this.cds.rush = 0; this.last = ''; this.cursor = 0; } else this.combo = false;
    return true;
  }
  onHit(s: Strike, c: Character) {
    if (s.src !== 'rush') return;
    const q = along({ x: this.x, z: this.z, yaw: this.yaw }, c.pos.x, c.pos.z), f = fwd(this.yaw), k = q.b >= 0 ? 1 : -1;
    const at = { x: c.pos.x - f.z * k * BOAR.push, z: c.pos.z + f.x * k * BOAR.push };
    if (this.m.host.nav.walkable(c.pos.x, c.pos.z, at.x, at.z, c.pos.y, c.pos.y) && this.m.fits(at.x, c.pos.y, at.z)) { c.pos.x = at.x; c.pos.z = at.z; }
  }
  protected onPhase(p: number) { if (p === 1) this.m.summon('bat_nhay', BOAR.adds); }
  protected idle(dt: number) {
    if (this.state === 'shift') return;
    const near = this.m.up().map((c) => ({ c, d: dist(c.pos, this) })).sort((a, b) => a.d - b.d)[0];
    if (!near) return;
    this.face(near.c.pos, BOAR.turn, dt);
    if (near.d < 6.5) return;
    const f = fwd(this.yaw), r = room(2);
    let nx = this.x + f.x * BOAR.walk * dt, nz = this.z + f.z * BOAR.walk * dt;
    for (const p of this.pillars) { const d = Math.hypot(nx - p.x, nz - p.z), min = BOAR.half + 1.7; if (d < min) { nx = p.x + ((nx - p.x) / (d || 1)) * min; nz = p.z + ((nz - p.z) / (d || 1)) * min; } }
    const q = toRoom(2, nx, nz), w = toWorld(2, Math.min(r.width - 4, Math.max(4, q.x)), Math.min(r.depth - 4, Math.max(4, q.y)));
    this.x = w.x; this.z = w.z;
  }
  extra() { return [this.bare, ...this.pillars.map((p) => +Math.max(0, p.ready - this.m.time).toFixed(1))]; }
  applyExtra(v: number[]) { this.bare = v[0] < 0 ? -1 : 1; this.pillars.forEach((p, i) => { p.ready = this.m.time + (v[i + 1] ?? 0); }); }
}

// ───────────────────────── Liêm Triều ─────────────────────────

const SHRIMP_PARTS: Part[] = [
  part('body', -1.3, 0.5, -2, 1.3, 3.2, 7.5), part('body', -0.9, 3.2, -3.2, 0.9, 5.4, -1.4), part('eye', -1.2, 5.4, -3.2, -0.45, 6.3, -2.4), part('eye', 0.45, 5.4, -3.2, 1.2, 6.3, -2.4),
  part('claw', -2.9, 0.8, -5, -1.5, 4.6, -2.2), part('claw', 1.5, 0.8, -5, 2.9, 4.6, -2.2), part('gill', -2.6, 2.4, -1.8, -1.3, 4.6, 2), part('gill', 1.3, 2.4, -1.8, 2.6, 4.6, 2),
];
export class Shrimp extends Boss {
  cabinet = 0;
  private cabinets: MachineObj[];
  private exit = { x: 0, z: 0 };
  constructor(m: VucDaMode) {
    super('liem_trieu', m);
    const b = marks(3, 'B')[0];
    this.x = b.x; this.z = b.z; this.yaw = Math.PI;
    this.cabinets = marks(3, 'F').map((p, i) => m.addMachine('cabinet', p, i ? 'Tủ điện đông' : 'Tủ điện tây', 'off'));
  }
  get hidden() { return this.action === 'dive' && (this.state === 'warn' || this.state === 'active'); }
  units(): Unit[] { return this.hidden ? [] : [{ x: this.x, y: this.y, z: this.z, yaw: this.yaw, reach: 9, parts: SHRIMP_PARTS }]; }
  mul(p: string) { return p === 'gill' ? (this.weak ? SHRIMP.gill : SHRIMP.body) : p === 'claw' ? SHRIMP.claw : p === 'eye' ? SHRIMP.eye : SHRIMP.body; }
  private bound() { return this.m.up().some((c) => this.m.slot(c).cocoon > 0); }
  protected valid(a: string) {
    const up = this.m.up();
    if (a === 'cocoon') return up.length > 1 && up.some((c) => this.canWrap(c));
    if (a === 'discharge') return !this.bound();   // không phóng điện khi còn người bị trói
    if (a === 'slash') return !this.bound() && up.some((c) => dist(c.pos, this) < SHRIMP.reach + 3);
    return !this.bound() && up.length > 0;
  }
  private canWrap(c: Character) { const s = this.m.slot(c); return this.m.time >= s.guard && !s.use; }
  /** Hai dải nước trống ở hai đầu nhà bơm. */
  private band(p: { x: number; z: number }) { const q = toRoom(3, p.x, p.z), y = q.y < room(3).depth / 2 ? Math.min(7, Math.max(2.5, q.y)) : Math.min(41.5, Math.max(37, q.y)); return toWorld(3, Math.min(43, Math.max(7, q.x)), y); }
  protected lock(a: string) {
    const c = this.m.char(this.target) ?? this.pick();
    if (!c) return false;
    if (a === 'slash') {
      const side = this.step === 0 ? -1 : 1, f = fwd(this.yaw), ox = this.x + f.x * 2 - f.z * side * 2, oz = this.z + f.z * 2 + f.x * side * 2;
      const yaw = yawTo(c.pos.x - ox, c.pos.z - oz) + side * SHRIMP.slashAngle * 0.5;
      return this.warn([{ k: 'strip', x: ox, z: oz, yaw, len: SHRIMP.slashLen, w: SHRIMP.slashWidth }]);
    }
    if (a === 'cocoon') {
      const v = this.pick((o) => this.canWrap(o));
      if (!v) return false;
      this.target = v.id;
      return this.warn([{ k: 'circle', x: v.pos.x, z: v.pos.z, r: SHRIMP.cocoonRadius }]);
    }
    if (a === 'dive') {
      let e = this.band(c.pos);
      const bad = (p: { x: number; z: number }) => [...this.m.chars().filter((o) => o.alive && this.m.slot(o).state === 'down').map((o) => o.pos), ...this.m.machines].some((o) => dist(o, p) < SHRIMP.diveRadius + 1);
      for (const dx of [0, 4, -4, 8, -8]) { const p = this.band({ x: e.x + dx, z: e.z }); if (!bad(p)) { e = p; break; } }
      this.exit = e;
      if (!this.warn([{ k: 'circle', x: e.x, z: e.z, r: SHRIMP.diveRadius }])) return false;
      const d = dist(e, this);
      if (d > 1) this.m.strike('dive', { k: 'strip', x: this.x, z: this.z, yaw: yawTo(e.x - this.x, e.z - this.z), len: d, w: 5 }, { fire: this.until, active: 0, dmg: 0, owner: -1, mark: true });
      return true;
    }
    // Triều điện: một tủ sáng, tây trước rồi luân phiên
    const o = this.cabinets[this.cabinet % 2];
    if (!this.warn([{ k: 'flood', stage: 3 }], { need: (x) => this.m.dryPath(x) })) return false;
    o.state = 'ready'; o.until = this.until; o.held = 0;
    this.cabinet++;
    this.m.stats.discharge++;
    this.m.freeAll();
    return true;
  }
  machineDone(o: MachineObj) {
    if (o.kind !== 'cabinet' || this.action !== 'discharge' || this.state !== 'warn') return;
    this.m.stats.cabinet++;
    this.shut();
    this.expose('gill', BOSSES.liem_trieu.expose);
  }
  private shut() { for (const o of this.cabinets) { o.state = 'off'; o.held = 0; } }
  protected onEnd() {
    if (this.action === 'slash' && this.step === 0) { this.step = 1; if (this.lock('slash')) return true; }
    if (this.action === 'dive') { this.x = this.exit.x; this.z = this.exit.z; this.m.fx({ k: 'splash', x: this.x, y: 0.3, z: this.z }); const c = this.m.char(this.target); if (c) this.yaw = yawTo(c.pos.x - this.x, c.pos.z - this.z); }
    if (this.action === 'discharge') { this.shut(); this.expose('gill', SHRIMP.missExpose); return true; }
    if (this.action === 'cocoon' && this.bound()) { this.cool(); this.set('recover', SHRIMP.cocoonTime + 0.2); return true; }   // hoãn đòn lớn tới khi có đường né
    return false;
  }
  onHit(s: Strike, c: Character) { if (s.src === 'cocoon' && this.m.up().length > 1) this.m.wrap(c, SHRIMP.cocoonTime, SHRIMP.cocoonHp); }
  protected onPhase(p: number) { if (p === 1) { this.m.summon('phun_bun', SHRIMP.adds[0]); this.m.summon('tho_lo', SHRIMP.adds[1]); } }
  protected idle(dt: number) {
    const up = this.m.up();
    if (!up.length || this.state === 'shift') return;
    const c = up.map((o) => ({ o, d: dist(o.pos, this) })).sort((a, b) => a.d - b.d)[0];
    this.face(c.o.pos, 1.4, dt);
    // Bò ngang dọc rãnh nước về phía có người, không chắn dốc
    const g = c.d > SHRIMP.slashLen ? this.band(c.o.pos) : this.band({ x: c.o.pos.x, z: this.z }), d = dist(g, this);
    if (d > 1 && c.d > 7) { const k = Math.min(d, SHRIMP.walk * dt) / d; this.x += (g.x - this.x) * k; this.z += (g.z - this.z) * k; }
    const q = toRoom(3, this.x, this.z);
    this.y += ((q.y > 9 && q.y < 35 ? 0.6 : 0) - this.y) * Math.min(1, dt * 4);
  }
  extra() { return [this.cabinet, +this.exit.x.toFixed(1), +this.exit.z.toFixed(1)]; }
  applyExtra(v: number[]) { this.cabinet = v[0]; this.exit = { x: v[1], z: v[2] }; }
}

// ───────────────────────── Hắc Long Địa Tâm ─────────────────────────

const DRAGON_PARTS: Part[] = [
  part('core', -1.25, 5.7, -4, 1.25, 8.3, -2.6), part('scale', -3.2, 0, -2.6, 3.2, 11, 2), part('neck', -1.2, 11, -3, 1.2, 14, -0.8), part('joint', -1.4, 13, -6, 1.4, 14.6, -3), part('scale', -1.7, 14.6, -6.4, 1.7, 18, -1),
];
const HAND_PARTS: Part[] = [part('wrist', -1.5, 0, -1.7, 1.5, 2.4, 1.7)];
export class Dragon extends Boss {
  winches: MachineObj[];
  /** Vị trí hai bàn tay (trái, phải) và lúc thôi cắm trên sàn. */
  hands = [toWorld(5, 23, 27), toWorld(5, 41, 27)].map((p) => ({ x: p.x, z: p.z, hx: p.x, hz: p.z, planted: 0 }));
  private hand = 0;
  private lane = 0;
  private laneDir = 1;
  private burnt = new Set<number>();
  private eclipsed = false;
  private latchedAt = 0;
  private extended = false;
  private opened = 0;
  private waves = 0;
  private waveAt = 0;
  constructor(m: VucDaMode) {
    super('hac_long_dia_tam', m);
    const b = toWorld(5, 32, 36.5);
    this.x = b.x; this.z = b.z; this.yaw = Math.PI;
    this.winches = marks(5, 'W').map((p, i) => m.addMachine('winch', p, i ? 'Tời phải' : 'Tời trái', 'ready'));
  }
  get solid() { return 0; }
  core(yaw = this.yaw) { const f = fwd(yaw); return { x: this.x + f.x * 3.2, y: DRAGON.coreY, z: this.z + f.z * 3.2 }; }
  units(): Unit[] { return [{ x: this.x, y: this.y, z: this.z, yaw: this.yaw, reach: 19, parts: DRAGON_PARTS }, ...this.hands.map((h) => ({ x: h.x, y: 0, z: h.z, yaw: this.yaw, reach: 3.2, parts: HAND_PARTS }))]; }
  mul(p: string) {
    if (p === 'core') return this.weak ? DRAGON.core : DRAGON.scale;
    if (p === 'joint') return DRAGON.joint;
    if (p === 'wrist') return !this.weak && this.hands.some((h) => this.m.time < h.planted) ? DRAGON.wrist : DRAGON.joint;
    if (p === 'neck') return this.frac < DRAGON.neckAt ? DRAGON.neck : DRAGON.scale;
    return DRAGON.scale;
  }
  protected valid(a: string) { return a === 'eclipse' ? !this.eclipsed : this.m.up().length > 0; }
  protected lock(a: string): boolean {
    const m = this.m, up = m.up();
    if (a === 'claw') {
      const c = m.char(this.target) ?? up[0];
      if (!c) return false;
      this.hand = c.pos.x < this.x ? 0 : 1;
      return this.warn([{ k: 'circle', x: c.pos.x, z: c.pos.z, r: DRAGON.clawRadius }]);
    }
    if (a === 'scales') {
      const at: Character[] = [], first = m.char(this.target);
      for (const c of [...(first ? [first] : []), ...up]) if (at.length < DRAGON.scaleMax && at.every((o) => dist(o.pos, c.pos) >= DRAGON.scaleGap)) at.push(c);
      return this.warn(at.map((c) => ({ k: 'circle', x: c.pos.x, z: c.pos.z, r: DRAGON.scaleRadius })));
    }
    if (a === 'breath') {
      if (this.step === 0) { this.laneDir = -this.laneDir; this.burnt = new Set(); }
      this.lane = this.laneDir > 0 ? this.step : 2 - this.step;
      const p = toWorld(5, DRAGON.lanes[this.lane], 0);
      return this.warn([{ k: 'strip', x: p.x, z: p.z, yaw: 0, len: room(5).depth, w: DRAGON.laneWidth }], { from: this.core(Math.PI), hits: this.burnt });
    }
    this.eclipsed = true;
    m.freeAll();
    return this.warn([{ k: 'all', stage: 5 }], { from: this.core(Math.PI), need: (c) => m.shelterPath(c)?.d ?? Infinity });
  }
  protected duringWarn(dt: number) {
    if (this.action !== 'claw') return;
    const h = this.hands[this.hand], s = this.strikes[0]?.shape;
    if (s?.k === 'circle') { const k = Math.min(1, dt * 3); h.x += (s.x - h.x) * k; h.z += (s.z - h.z) * k; }
  }
  protected onEnd(): boolean {
    if (this.action === 'claw') { const h = this.hands[this.hand]; h.planted = this.m.time + DRAGON.clawHold; this.m.fx({ k: 'slam', x: h.x, y: 0, z: h.z, r: DRAGON.clawRadius }); }
    if (this.action === 'breath' && this.step < 2) { this.step++; if (this.lock('breath')) return true; }
    return false;
  }
  machineDone(o: MachineObj) {
    if (o.kind !== 'winch') return;
    const m = this.m, solo = m.up().length === 1;
    if (this.winches.some((w) => w !== o && w.state === 'latched')) { this.open(); return; }
    this.latchedAt = m.time; this.extended = solo;
    o.state = 'latched'; o.until = m.time + (solo ? DRAGON.latchSolo : DRAGON.latch);
  }
  private open() {
    const m = this.m, close = m.time + BOSSES.hac_long_dia_tam.expose;
    m.stats.winch++; this.opened++;
    for (const w of this.winches) { m.creditWinch(w); w.state = 'cool'; w.held = 0; w.until = close + DRAGON.recharge; }
    for (const h of this.hands) h.planted = 0;
    this.expose('core', BOSSES.hac_long_dia_tam.expose);
  }
  protected onPhase(p: number) {
    if (p === 1) this.waves = Math.max(this.waves, 1);
    if (p === 2) for (const w of this.winches) if (w.state === 'cool') w.state = 'ready';   // làm mới tời đang hồi, giữ chốt đang có
    if (this.waves === 1) { this.m.summon('bat_nhay', DRAGON.adds.first[0]); this.m.summon('tho_lo', DRAGON.adds.first[1]); this.waves = 2; this.waveAt = this.m.time + DRAGON.adds.wait; }
  }
  protected tick(dt: number) {
    const m = this.m, t = m.time, latched = this.winches.find((w) => w.state === 'latched');
    if (latched) {
      if (!this.extended && m.up().length === 1) { this.extended = true; latched.until = Math.max(latched.until, this.latchedAt + DRAGON.latchSolo); }
      if (t > latched.until) { m.stats.winchMiss++; for (const w of this.winches) { w.state = 'cool'; w.held = 0; w.until = t + DRAGON.retry; } m.fx({ k: 'latchMiss', x: latched.x, y: 1, z: latched.z }); }
    }
    for (const w of this.winches) if (w.state === 'cool' && t >= w.until) w.state = 'ready';
    if (this.waves === 2 && t >= this.waveAt && !m.mobs.list.length) { this.waves = 3; m.summon('bat_nhay', DRAGON.adds.again); }
    for (const h of this.hands) if (t >= h.planted && !(this.action === 'claw' && this.state === 'warn')) { const k = Math.min(1, dt * 2.5); h.x += (h.hx - h.x) * k; h.z += (h.hz - h.z) * k; }
    // Ngực chỉ xoay nhẹ theo đội, gốc thân đứng yên
    const c = m.char(this.target);
    if (c && this.state !== 'exposed') { const want = Math.max(-0.9, Math.min(0.9, wrap(yawTo(c.pos.x - this.x, c.pos.z - this.z) - Math.PI))), d = wrap(Math.PI + want - this.yaw), k = 0.6 * dt; this.yaw = wrap(this.yaw + Math.max(-k, Math.min(k, d))); }
  }
  get cores() { return this.opened; }
  extra() { return this.hands.flatMap((h) => [+h.x.toFixed(1), +h.z.toFixed(1), +Math.max(0, h.planted - this.m.time).toFixed(1)]); }
  applyExtra(v: number[]) { this.hands.forEach((h, i) => { h.x = v[i * 3]; h.z = v[i * 3 + 1]; h.planted = this.m.time + v[i * 3 + 2]; }); }
}

export const makeBoss = (stage: number, m: VucDaMode): Boss => (stage === 2 ? new Boar(m) : stage === 3 ? new Shrimp(m) : new Dragon(m));
/** Người đứng trên miệng hố thì không nhắm vùng tròn vào đó (dùng khi kiểm tra). */
export const onFloor = (c: Character) => !overHole(c.pos.x, c.pos.z);
