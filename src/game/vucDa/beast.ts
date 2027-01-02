import { inRoom } from '../../world/kheVong/layout';
import type { Character } from '../character';
import { homeOf } from './bossHome';
import { BossRoom, type Hull } from './bossRoom';
import { BOSS_BODY } from './bosses/bodies';
import { filmTime, introSecs, poseTime } from './entrance';
import { BOSS_RULES as BR, BOSSES, RULES, SIDE } from './config';
import { LOOKS, MADE } from './devices';
import type { VucDaMode } from './mode';
import { partOf, type Part, type Unit } from './mobs';
import { FALLEN, leapSecs, mainOf, MOVES, ON_FOURS, rotation, SPARE, TRAIL, type Aim, type Move, type P2 } from './moves';
import { PuzzleBox } from './puzzle';
import { PUZZLES } from './puzzles';
import { along, dist, escape, fwd, inside, wrap, yawTo, type Shape } from './strikes';
import { INTRO, type BossKind, type BossPose, type BossState, type Making, type Skill } from './zodiac';

/** Một nhịp đã khoá của chiêu đang đánh. */
interface Beat { at: number; fire: number; end: number; locked: boolean; fired: boolean; shapes: Shape[]; ids: number[]; dash: { x: number; z: number; yaw: number; /** Thân chạy tới đâu thì phanh. */ len: number; /** Đòn quét tới đâu: tận vách, để nép vào tường cũng không thoát. */ hit: number } | null; /** Đạo cụ chặn cú lao này. */ stop: string; /** Lệch khỏi đầu đường lao lúc bắt đầu lao. */ slip?: P2; /** Chỗ đáp của cú vồ và số giây bay tới đó. */ land?: { x: number; z: number; secs: number } }
export const BOSS_STATES: readonly BossState[] = ['intro', 'ready', 'select', 'track', 'warn', 'active', 'recover', 'solve', 'exposed', 'shift', 'dead'];
/** Boss đứng yên một chỗ: rồng mọc từ giếng. */
const ROOTED: Partial<Record<BossKind, true>> = { hac_long_dia_tam: true };
/** Mũi boss nhô ra trước tâm ít nhất chừng này (m); số thật lấy theo thân của từng pha. */
const NOSE = 1.6;
/** Vật thấp hơn chừng này chắn được chân và ngực: bề rộng lối đi tính theo phần thân dưới mức đó. */
const CHEST = 2.4;
/** Đường lao phải thoáng ít nhất chừng này (m) thì mới lao. */
const RUN_UP = 5;
/** Người dùng 2026-12-30: "đừng cho boss đi sát tường nhé". Thân quay hướng nào cũng còn cách vách sân chừng này (m). */
const CLEAR = 2;
/** Cú vồ được đáp gần vách hơn lúc đi chừng này (m), để vẫn rơi trúng vòng báo. */
const POUNCE = 1;
/** Lao gặp vật cản thì phanh trước nó chừng này (m). */
const BRAKE = 1;
/** Lỡ lọt vào dải sát vách (húc trụ, vồ) thì bước ngang ra với tốc độ này (m/s). */
const SIDLE = 2.6;
/** Các góc đầu có thể văng đi sau cú húc trụ (rad), ưu tiên từ trái sang; dương: về phía có khoá. */
const REEL = [0.65, -0.65, 1.15, -1.15, 0.3, 0, 1.7, -1.7] as const;
/** Thân lùi khỏi vật nhanh nhất chừng này (m/s) để không giật hình. */
const EASE = 7;
/** Chỗ gục: trước mặt cần trống `see` mét cho máy quay, bí hoàn toàn thì đáng dời thêm `blind` mét; xoay 1 rad coi như dời `turn` mét. */
const BED = { see: 13, blind: 70, turn: 0.8 };
/** Bàn tay rồng, bóng mèo: khối nhỏ đặt xuống sàn. */
const PALM: readonly Hull[] = [[-1.3, 0, -1.3, 1.3, 2, 1.3]];

/**
 * Bộ điều khiển chung của 12 boss (KheVong_23.md mục 6), chạy theo bảng chiêu (moves.ts) và bảng câu đố (puzzles.ts):
 * intro → ready → track → warn ⇄ active (từng nhịp) → solve (chờ đội làm nốt) → exposed → recover → track…; shift khi qua mốc 70 / 35 % máu; còn `SIDE.fin.at` máu thì hoá điên (`fin`), chỉ việc riêng của ải mới hạ được.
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
  /** Hoá điên ở `SIDE.fin.at` máu: 1 là đạn không ăn nữa, chờ đội làm việc riêng để kết liễu; 2 là đã trúng đòn kết liễu, đứng sững chờ gục. */ fin: 0 | 1 | 2 = 0;
  /** Chiêu sẽ ra sau quãng nghỉ này. */
  get upcoming(): Skill { return this.next; }
  private cursor = 0; private next: Skill = 'A'; private beats: Beat[] = []; private start = 0; private side: 1 | -1 = 1; private r = 0; private hits = new Set<number>(); private aims: P2[] = [];
  private aimed: Record<number, number> = {}; private due = false; private idleAt = 0; private real = 0; private face0 = 0;
  private path: P2[] | null = null; private pi = 0; private pathAt = 0;
  /** Giây liền thân bị vật cản ghìm lại: đã sát hết mức thì ra chiêu từ chỗ đó. */
  private snug = 0;
  /** Người bị nhắm nép sau nhà, tường cao: thôi chừa thêm chỗ quanh vật đó. */
  private tight = false;
  /** Lúc áp sát: tâm được cách vách gần nhất chừng này mét, vừa đủ để đòn với tới người đứng sát vách. */
  private gap = 9;
  /** Còn phải lùi bao xa nữa mới hết chạm. */
  private off = 0;
  lanes: number[] = [];
  private yard: BossRoom | null = null;

  constructor(readonly kind: BossKind, private m: VucDaMode) {
    this.max = this.hp = m.bossHp();
    this.born = this.at = m.time; this.until = m.time + introSecs(kind);
    const b = this.home; this.x = b.x; this.z = b.z; this.y = this.ground(b);
    this.puzzle = new PuzzleBox(kind, m, () => this.expose());
    if (!m.client) this.puzzle.load(0, this.until + BR.make.first);
  }
  /** Boss đang làm ra đạo cụ nào (quăng móc, phóng lông ghim, đùn đất…), tính cả lúc lấy đà; `null`: không làm gì. Máy khách cũng đọc được vì mốc `born` đi cùng đạo cụ. */
  get making(): Making | null {
    let best: Making | null = null; const t = this.m.time;
    for (const d of this.m.devices) if (d.born !== undefined) { const s = t - d.born; if (s >= -BR.make.wind && s < (MADE[d.look] ?? 0) && (!best || s < best.t)) best = { t: s, x: d.x, y: d.y, z: d.z }; }
    return best;
  }
  get home(): P2 { return homeOf(this.kind, this.m.stage); }
  /** Đang chờ người dụ đòn hoặc giải giáp: từ lúc đạo cụ sáng tới khi chiêu chính xong. */
  get baiting() { return this.puzzle.active && (this.attacking || this.state === 'ready' || this.state === 'recover'); }
  /** Lúc nhịp cuối cùng cần người dụ đứng yên khoá vùng (0: không cần). */
  get stayUntil() { const n = this.puzzle.def.stay; return n === undefined || !this.puzzle.active || (this.state !== 'warn' && this.state !== 'active') ? 0 : this.start + (this.move().beats[n]?.lock ?? 0) + 0.1; }
  private ground(p: P2) { return ROOTED[this.kind] ? 0 : this.m.floorAt(p.x, p.z); }
  get locks() { return this.puzzle.s.locks; }
  get body() { return BOSS_BODY[this.kind].phases[this.phase]; }
  /** Sân đang đứng, dựng một lần: vật che cố định, thùng đạn và đạo cụ đặc. */
  private get place(): BossRoom {
    const m = this.m; if (this.yard?.stage === m.stage) return this.yard;
    return this.yard = new BossRoom(m.stage, m.host.boxes, (x, z) => m.floorAt(x, z), () => m.devices.filter((d) => LOOKS[d.look].solid && d.state !== 'broken').map((d) => ({ x: d.x, z: d.z, r: LOOKS[d.look].solid, top: d.y + LOOKS[d.look].y1 })).concat(m.quest.solids().map((d) => ({ ...d, job: true }))));
  }
  /** Khối thân lúc này để va vào vật trong sân: theo pha, lúc gục, và các chiêu boss hạ xuống bốn chân. */
  get hulls(): readonly Hull[] { return [...this.torso, ...this.trail]; }
  private get trail(): readonly Hull[] { return TRAIL[this.kind]?.(this.phase, this.action) ?? []; }
  /** Riêng thân, không tính xích, đuôi, vật kéo theo: dùng cho mũi húc và bề rộng lối đi. */
  private get torso(): readonly Hull[] {
    const all = BOSS_BODY[this.kind].phases, b = this.state === 'exposed' && this.body.slump ? this.body.slump : (this.phase && this.action && ON_FOURS[this.kind]?.includes(this.action) && this.state !== 'solve' ? all[0] : this.body).parts;
    return b.map(([, ...q]) => q as unknown as Hull);
  }
  /** Mũi nhô ra trước, và nửa bề rộng phần thân dưới. */
  private get nose() { return Math.max(NOSE, ...this.torso.filter((h) => h[1] < CHEST).map((h) => -h[2])); }
  get girth() { return Math.max(1, ...this.torso.filter((h) => h[1] < CHEST).map((h) => Math.max(-h[0], h[3]))) + 0.1; }
  /** Tâm phải cách vách sân bao nhiêu mét để cả mũi lẫn đuôi còn hở {@link CLEAR} mét, kể cả thân của pha kế (gà bung cánh lúc sang pha); không đòi rộng hơn chỗ gốc của chính nó. */
  get berth() { return Math.min(7.5, this.place.rim(this.home), CLEAR + Math.max(1, ...[...this.torso, ...(BOSS_BODY[this.kind].phases[this.phase + 1]?.parts ?? []).map(([, ...q]) => q as unknown as Hull)].flatMap((h) => [-h[0], -h[2], h[3], h[5]]))); }
  /** Lúc đứng chờ: tâm cách nhà, cột cao bao nhiêu mét. */
  private get aside() { return Math.min(this.berth - CLEAR + BRAKE, this.place.tower(this.home)); }
  /** Khoảng cách tâm tới vách phải giữ lúc này. */
  private get margin() { return this.state === 'track' ? Math.min(this.gap, this.berth) : this.berth; }
  /** Đòn áp sát này cần tâm vào gần vách tới đâu thì mới với tới `p`. */
  private lean(mv: Move, p: P2): number {
    const most = this.berth, R = this.place; if (!mv.reach || R.rim(p) >= most) return most;
    const k = this.aim(), far = Math.max(...mv.beats[0].zones(k).map((s) => (s.k === 'fan' ? dist(s, this) + s.r : s.k === 'ring' ? s.r1 : 99))) - 1.1;
    let m = most; while (m > this.girth && dist(R.inward(p, m), p) > far) m -= 0.5;
    return Math.max(this.girth, m);
  }
  get solid() { return this.state === 'active' && this.beats[this.beat]?.dash ? 0 : BOSS_BODY[this.kind].solid; }
  get hidden() { return false; }
  get vulnerable() { return this.state !== 'intro' && this.state !== 'dead' && this.state !== 'shift'; }
  /** Đang báo hoặc đang đánh một chiêu. */
  get attacking() { return this.state === 'warn' || this.state === 'active' || this.state === 'track'; }
  /** Đang giải giáp / lộ điểm yếu: không thả thêm lính, quái ngừng ra chiêu. */
  get solving() { return this.state === 'solve' || this.state === 'exposed' || (this.puzzle.active && this.puzzle.s.step > 0); }
  /** Giờ phim ra mắt: câu nói dài thì quãng đang nói chạy chậm lại (entrance.ts). */
  get filmT() { return Math.min(INTRO, filmTime(this.kind, introSecs(this.kind) - Math.max(0, this.until - this.m.time))); }
  /** Giờ phim mà dáng boss đọc: lúc nói thì đứng yên cho thấy miệng. */
  get introT() { return poseTime(this.kind, this.filmT); }
  /** Chỉ cho bài kiểm tra và công cụ chụp ảnh: trong game phim boss luôn chiếu hết (người dùng 2026-12-26). */
  skipIntro() { if (this.state !== 'intro') return; const cut = this.until - this.m.time; this.until = this.m.time; for (const d of this.m.devices) { if (d.born !== undefined) d.born -= cut; if (d.up !== undefined) d.up -= cut; } }
  get frac() { return Math.max(0, this.hp / this.max); }
  private move(a = this.action): Move { return a === 'X' || a === 'Y' ? SPARE[a] : MOVES[this.kind][a as 'A']; }
  /** Giây báo và sát thương gốc theo thẻ. */
  spec(a: Skill): { warn: number; dmg: number } {
    if (a === 'X' || a === 'Y') return BR.spare[a];
    const p = BOSSES[this.kind].phases, i = 'ABC'.indexOf(a), s = i >= 0 ? p[i] : p.find((q) => q.second.key === a)!.second;
    return { warn: s.warn, dmg: s.dmg };
  }
  /** Sát thương lên người trước khi áp trần: tầng × pha × độ khó, làm tròn một lần. */
  damage(a: Skill) { return this.spec(a).dmg * this.m.foeDmg * BR.phaseDmg[this.phase]; }

  // ── Vùng trúng đạn ──
  units(): Unit[] {
    const b = this.body, over: Part[] = [];
    if (this.weak) for (const w of b.weak) over.push(partOf('weak', w));
    for (const [id, v] of Object.entries(this.locks)) if (v === 'lit') for (const w of b.locks?.[id] ?? []) over.push(partOf(id, w));
    return [{ x: this.x, y: this.y, z: this.z, yaw: this.yaw, reach: Math.max(b.height, 6) + 1.5, parts: (this.state === 'exposed' && b.slump || b.parts).map(([id, ...q]) => partOf(id, q)), over }];
  }
  mul(part: string) { return part === 'weak' && this.weak ? BR.spot[this.phase] : BR.dull; }
  /** Đạn và ấn chỉ bào được máu tới mức này; 0: sân không có việc riêng nên bắn là gục. */
  get floor() { return this.m.side ? this.max * SIDE.fin.at : 0; }
  hurt(dmg: number): number {
    if (!this.vulnerable || this.fin) return 0;
    const real = Math.max(0, Math.min(this.hp - this.floor, dmg));
    this.hp -= real;
    if (this.hp <= 0) this.die();
    else if (BOSSES[this.kind].thresholds.filter((v) => this.hp <= (this.max * v) / 100).length > this.phase) this.due = true;
    return real;
  }
  private die() { this.hp = 0; this.weak = null; this.clear(); this.puzzle.s.step = -1; this.puzzle.rest(); this.layDown(); this.set('dead', 0); }
  /** Còn đúng phần máu cuối: giáp khoá kín, bỏ câu đố và chiêu chính, ra đòn dồn hơn. */
  private corner() {
    this.fin = 1; this.weak = null; this.clear(); this.puzzle.quit(); this.cursor = 0;
    this.m.fx({ k: 'final', x: this.x, y: this.y, z: this.z, yaw: this.yaw, b: this.kind });
    this.m.onBossFinal(); this.rest();
  }
  /** Đòn kết liễu đang bay tới: bỏ chiêu đang ra, đứng sững. */
  brace(secs: number) { this.fin = 2; this.clear(); this.action = ''; this.set('solve', secs); }
  /** Gục vì đòn kết liễu; trả về phần máu vừa mất. */
  fall(): number { const left = this.hp; if (this.state !== 'dead') this.die(); return left; }

  // ── Vòng trạng thái ──
  private set(s: BossState, secs: number) { this.state = s; this.at = this.m.time; this.until = this.m.time + secs; }
  private clear() { this.m.cancelStrikes((s) => s.owner === -1); this.beats = []; this.ghosts = []; }
  update(dt: number) { const was = this.yaw; this.think(dt); this.settle(dt, was); }
  /** Phim gục quay cận: dời tới chỗ trống gần nhất đủ cho cả thân ngã xuống, mặt hướng về phía sân còn trống để máy quay đứng được trước mặt (máy quay vừa cắt cảnh nên không thấy bước dời). */
  private layDown() {
    if (ROOTED[this.kind]) return;
    const hull = FALLEN[this.kind], to = this.place.bed(hull, this, this.yaw, 18, BED) ?? { ...this.place.clear([hull], this.x, this.z, this.yaw, 12, true), yaw: this.yaw };
    this.x = to.x; this.z = to.z; this.yaw = wrap(to.yaw); this.y = this.ground(to);
  }
  /** Sau mỗi nhịp nghĩ: thân nào còn lấn vào vật che, đạo cụ hay vách thì lùi ra; đang lao, đang vồ thì đường đã dò trước nên bỏ qua. */
  private settle(dt: number, was: number) {
    const s = this.state, b = this.beats[this.beat], t = this.m.time;
    if (ROOTED[this.kind] || s === 'dead' || s === 'intro' || ((s === 'warn' || s === 'active') && this.beats.some((q) => q.land && t >= q.fire - q.land.secs && t < q.fire)) || (s === 'active' && b?.dash)) return;
    const R = this.place, H = this.hulls; let p = R.push(H, this.x, this.z, this.yaw, this.y), d = Math.hypot(p.x, p.z);
    const turn = wrap(this.yaw - was), most = EASE * dt;
    if (d > most * 1.5 && Math.abs(turn) > 1e-4) { const q = R.push(H, this.x, this.z, was, this.y); if (Math.hypot(q.x, q.z) < d) { this.yaw = wrap(was + turn * 0.35); p = R.push(H, this.x, this.z, this.yaw, this.y); d = Math.hypot(p.x, p.z); } }   // đầu quét vào vật: quay chậm lại trong lúc thân lùi
    this.snug = d > 1e-3 ? this.snug + dt : Math.max(0, this.snug - dt * 2);
    this.off = Math.max(0, d - most);
    if (d <= 1e-3) {
      // Hết vướng vật mà còn đứng trong dải sát vách thì bước ngang ra
      const q = s === 'ready' || s === 'recover' || s === 'track' ? R.inward(this, this.margin, s === 'track' && this.move().reach ? 0 : this.aside, this.girth) : null, e = q ? dist(q, this) : 0;
      if (q && e > 0.05) { const v = Math.min(1, (SIDLE * dt) / e), dx = (q.x - this.x) * v, dz = (q.z - this.z) * v, to = [[dx, dz], [dx, 0], [0, dz]].find(([a, b]) => R.fits(H, this.x + a, this.z + b, this.yaw)); if (to) { this.x += to[0]; this.z += to[1]; } }
      return;
    }
    const k = Math.min(1, most / d); this.x += p.x * k; this.z += p.z * k; this.y += (this.ground(this) - this.y) * Math.min(1, dt * 8);
  }
  private think(dt: number) {
    const t = this.m.time;
    if (this.state === 'dead') return;
    if (this.due && this.state !== 'intro' && this.state !== 'shift') { this.shift(); return; }
    if (this.fin === 2) return;
    if (!this.fin && this.phase === BOSSES[this.kind].thresholds.length && this.vulnerable && this.floor > 0 && this.hp <= this.floor + 0.01) { this.corner(); return; }
    this.puzzle.tick();
    switch (this.state) {
      case 'intro': if (t >= this.until) { this.set('ready', BR.ready); this.choose(); } break;
      case 'shift': if (t >= this.until) { this.set('ready', BR.wait); this.choose(); } break;
      case 'ready': case 'recover': this.roam(dt); if (t >= this.until) this.set('select', 0); break;
      case 'select': this.begin(); break;
      case 'track': if (this.approach(dt) && t >= this.until) this.commit(); break;
      case 'warn': case 'active': this.fight(dt); break;
      case 'solve': if (!this.puzzle.active) this.rest(); else if (!ROOTED[this.kind]) this.turnTo(this.face0, 2.5 * dt); break;
      case 'exposed': this.turnTo(this.face0, 4 * dt); if (t >= this.until) { this.weak = null; this.puzzle.rest(); this.rest(); } break;
    }
  }
  private rest() { this.action = ''; this.ghosts = []; this.beats = []; this.set('recover', this.m.pause(BR.rest) * (this.fin ? SIDE.fin.rage : 1)); this.choose(); }
  private shift() {
    const p = BOSSES[this.kind].thresholds.filter((v) => this.hp <= (this.max * v) / 100).length;
    this.due = false; this.phase = p; this.cursor = 0; this.weak = null; this.action = ''; this.clear();
    this.set('shift', BR.shift);
    this.puzzle.load(p, this.m.time + BR.make.shift);
    this.m.fx({ k: 'phase', p, x: this.x, y: this.y, z: this.z, yaw: this.yaw, b: this.kind });
    this.m.onBossPhase();
  }
  /** Chọn trước chiêu kế; là chiêu chính thì bật đạo cụ ngay để đội có 5 giây chuẩn bị. */
  private choose() { const l = rotation(this.kind)[this.phase].filter((a) => !this.fin || a !== mainOf(this.phase)); this.next = l[this.cursor % l.length]; this.idleAt = this.m.time; if (this.next === mainOf(this.phase)) { this.target = this.pick(this.baiters())?.id ?? this.target; this.puzzle.arm(); } }
  private begin() {
    const t = this.m.time, set = this.next === mainOf(this.phase) ? this.m.char(this.target) : null, c = set && this.m.standing(set) ? set : this.pick(this.next === mainOf(this.phase) ? this.baiters() : []);   // chiêu chính: người bị nhắm đã chọn từ lúc đạo cụ sáng
    if (!c) { this.set('recover', BR.wait); return; }
    this.action = this.next; this.tight = false; this.gap = this.berth; this.target = c.id; this.aimed[c.id] = t; this.side = this.m.rand() < 0.5 ? -1 : 1; this.r = this.m.rand(); this.look = { x: c.pos.x, z: c.pos.z };
    const mv = this.move(), main = this.action === mainOf(this.phase);
    this.set('track', Math.max(mv.track ?? 0.3, main ? this.puzzle.s.armedAt + (this.m.people().length ? BR.prepMan : BR.prep) - t : 0));
    this.m.stats.used[`${this.kind}:${this.action}`] = (this.m.stats.used[`${this.kind}:${this.action}`] ?? 0) + 1;
    this.m.fx({ k: 'bossTrack', a: this.action, x: this.x, y: this.y, z: this.z, c: c.id });
  }
  /** Tới chỗ ra chiêu và ngắm; true khi đã sẵn sàng. */
  private approach(dt: number): boolean {
    const mv = this.move(), c = this.m.char(this.target), ran = this.m.time - this.at, late = ran > BR.chase.give, pace = Math.min(BR.chase.top, 1.25 + Math.max(0, ran - BR.chase.warm) * BR.chase.gain);
    if (!c || !this.m.standing(c)) { const n = this.pick(); if (n) this.target = n.id; }
    else if (mv.reach && ran > BR.chase.swap && dist(this, c.pos) > mv.reach + BR.chase.near) this.swap(c);
    const p = (this.m.char(this.target) ?? this.m.up()[0])?.pos;
    if (!p) return false;
    this.look = { x: p.x, z: p.z };
    if (!ROOTED[this.kind]) {
      this.gap = this.lean(mv, p);
      const held = this.snug > 0.3, end = this.path?.[this.path.length - 1];   // held: bị vật che ghìm lại, gần thêm chừng nào hay chừng ấy
      if (mv.home && dist(this, this.home) > (held ? 1.5 : 0.2) && !late) { this.walk(this.home, dt, 1.7); return false; }
      // Bị vật che đẩy dạt vào dải sát vách thì bước ra phía sân rồi mới ra chiêu
      if (!mv.reach && !late && this.place.rim(this) < this.margin - 0.6) { this.walk(this.home, dt, 1.25); return false; }
      if (mv.reach && dist(this, p) > mv.reach + (held ? 2.5 : 0) && !late) {
        // Tới hết lối thoáng mà đòn chưa với tới (người nép sau nhà, tường cao) thì mới lấn thêm, vừa đủ tầm là dừng
        const hits = this.spans(mv), there = !!end && this.pi === this.path!.length - 1 && dist(this, end) < (hits ? 1.2 : 0.45);   // đã tới cuối lối đi được
        if (there && !this.tight && !hits) { this.tight = true; this.path = null; this.walk(p, dt, pace); return false; }
        if (!there && !((this.tight || this.gap < this.berth) && hits)) { this.walk(p, dt, pace); return false; }
      }
      // Hết giờ đuổi mà đòn không với tới ai: ném quặng vào người đó. Chiêu chính thì giữ, vì câu đố phá giáp cần nó
      if (mv.reach && late && this.action !== mainOf(this.phase) && !this.spans(mv)) this.action = 'Y';
      // Cú lao cần lấy đà: đứng úp mặt vào vật che thì vòng ra chỗ thoáng rồi mới ngắm
      if (mv.beats[0].dash && !mv.home && !late) { const yaw = yawTo(p.x - this.x, p.z - this.z), far = Math.min(RUN_UP, dist(this, p)); if (Math.min(this.place.run(this.hulls, this, yaw, far), this.place.glide(this, yaw, far, this.berth)) < far - 0.3 && dist(this, this.home) > 1.5) { this.walk(this.home, dt, 1.25); return false; } }
    }
    this.turnTo(yawTo(p.x - this.x, p.z - this.z), BR.turn * dt);
    return this.off < 0.15 || late;
  }
  /** Người bị nhắm chạy xa quá: quay sang người gần hơn hẳn, nếu có. */
  private swap(c: Character) {
    const d = dist(c.pos, this), n = this.m.up().filter((o) => o !== c && this.m.time >= this.m.slot(o).guard && dist(o.pos, this) < d - BR.chase.near).sort((a, b) => dist(a.pos, this) - dist(b.pos, this))[0]; if (!n) return;
    this.aimed[c.id] = -1e3; this.target = n.id; this.aimed[n.id] = this.m.time; this.path = null; this.tight = false;
  }
  /** Đứng ngay đây thì chiêu có với tới người bị nhắm không. */
  private spans(mv: Move): boolean { const k = this.aim(); return mv.beats.some((b) => b.zones(k).some((s) => (s.k === 'fan' ? dist(s, k.t) < s.r - 0.3 : s.k === 'ring' ? dist(s, k.t) < s.r1 - 0.3 : true))); }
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
      // Đi một mình: nửa sân không có ai thì tay rồng đập thẳng xuống phiến bên đó, không thì một người không thể dụ đủ hai phiến
      halfOf: (s) => { const v = spots[0].props[s < 0 ? '1A' : '1B'], g = v ? m.spot(v.x, v.y) : t.pos, c = [...all].filter((o) => (o.pos.x - axis) * s > 0).sort((a, b) => dist(a.pos, g) - dist(b.pos, g))[0]; return c ? q(c) : m.host.chars.length < 2 ? { x: g.x, z: g.z } : q(t); },
    };
  }
  /** Khoá vùng của nhịp i ngay lúc này. */
  private lock(i: number): boolean {
    const m = this.m, t = m.time, def = this.move().beats[i], b = this.beats[i], a = this.action as Skill, spec = this.spec(a), main = a === mainOf(this.phase);
    let k = this.aim();
    if (def.next && main) { const left = this.puzzle.stops(), c = m.up().map((o) => ({ o, at: [...left].sort((p, q) => dist(p, o.pos) - dist(q, o.pos))[0] })).filter((q) => q.at && dist(q.at, q.o.pos) < 8).sort((p, q) => dist(p.at, p.o.pos) - dist(q.at, q.o.pos))[0]; if (c) { this.target = c.o.id; k = { ...this.aim(), t: { x: c.at.x, z: c.at.z } }; } }   // có người đứng cạnh trụ còn sáng: lao thẳng vào trụ đó
    // Rồng đập tay, mèo hiện bóng: chỗ đặt xuống phải nằm ngoài vật che
    const palm = (ROOTED[this.kind] && a === 'A') || (this.kind === 'mao' && !!this.move().ghosts);
    let shapes = def.zones(k).map((s): Shape => (s.k === 'all' ? { ...s, stage: m.stage } : s.k === 'circle' && palm ? { ...s, ...this.place.clear(PALM, s.x, s.z, 0, 7) } : s)), active = def.active ?? 0.25;
    const nose = this.nose;
    if (def.dash && shapes[0].k === 'strip') {
      const s = shapes[0], from = this.move().ghosts ? s : this, stop = main ? this.stopper(from, s.yaw) : null, len = this.reach(from, s.yaw, s.len, stop);
      b.dash = { x: from.x, z: from.z, yaw: s.yaw, len, hit: len }; b.stop = stop && this.place.run(this.hulls, from, s.yaw, s.len, stop) > stop.a - nose - 1.6 ? stop.tag : ''; active = len / BR.rush + 0.05;   // chỉ có trụ này cản đường: đầu, ngực hay chân chạm trước đều là húc trúng
      if (!b.stop) b.dash.len = Math.min(len, Math.max(0, len < s.len ? len - BRAKE : len), this.place.glide(from, s.yaw, len, this.berth));   // vùng đánh giữ nguyên, chỉ thân phanh sớm
      shapes = shapes.map((q) => (q.k === 'strip' ? { ...q, len: Math.max(len + nose + (stop && shapes.length > 1 ? 1 : 0), b.stop ? stop!.a : 0) } : q));   // hai sừng: phủ qua cả hai cọc dù lao hơi chéo
    }
    else {
      // Lửa, băng, móc xích phóng thẳng từ boss: gặp vách hay vật che cao thì dừng ở đó. Chiêu cần chạm đạo cụ thì giữ nguyên đường
      const free = !(main && this.puzzle.active) && this.action !== 'X' && this.action !== 'Y';
      if (free) shapes = shapes.map((q) => (q.k === 'strip' && (ROOTED[this.kind] || dist(q, this) < 9) ? { ...q, len: Math.min(q.len, this.place.beam(q, q.yaw, q.len, q.w)) } : q));
    }
    const solo = m.up().length < 2 ? BR.soloWarn[this.kind] ?? 0 : 0;
    let warn = def.warn ?? spec.warn;
    if (def.from && main) warn = Math.max(warn, solo) + (this.puzzle.s.misses >= BR.misses ? BR.help : 0);
    const safe = this.safeWarn(shapes, warn, !!def.from);
    if (safe === null) { if (i === 0) return false; } else warn = safe;
    b.at = t; b.fire = t + warn + (def.late ?? 0); b.end = b.fire + active; b.locked = true; b.shapes = shapes;
    if (def.leap && shapes[0].k === 'circle') { const s = shapes[0], prev = this.beats[i - 1], from = prev?.land ?? this, q = this.place.inward(s, this.berth - POUNCE), p = this.place.clear(this.hulls, q.x, q.z, yawTo(s.x - from.x, s.z - from.z), 5); b.land = { ...p, secs: Math.min(leapSecs(dist(from, p)), warn, prev ? Math.max(0.3, b.fire - prev.fire - 0.1) : 9) }; }
    for (const s of shapes) if (s.k === 'circle') this.aims.push({ x: s.x, z: s.z });
    if (!i && shapes.length === 2 && shapes[0].k === 'strip') { const c = m.char(this.target); if (c) this.aims = [{ x: c.pos.x, z: c.pos.z }]; }
    // Cú vồ, quét ngay trước ngực: nấp sau vật cao thì không trúng xuyên qua
    const chest = def.from ?? ((shapes[0].k === 'fan' || shapes[0].k === 'ring') && dist(shapes[0], this) < 2 ? 3 : 0), from = chest ? { x: this.x, y: this.y + chest, z: this.z } : undefined;
    b.ids = shapes.map((shape) => m.strike(`${this.kind}:${a}`, shape, { fire: b.fire, active, dmg: this.damage(a), owner: -1, from, hits: this.hits }).id);
    return true;
  }
  /** Đạo cụ đang chờ nằm trên đường lao (gần nhất). */
  private stopper(from: P2, yaw: number): { tag: string; a: number; x: number; z: number; r: number } | null {
    return this.puzzle.stops().map((d) => ({ d, q: along({ x: from.x, z: from.z, yaw }, d.x, d.z) })).filter(({ d, q }) => q.a > 1 && Math.abs(q.b) < 1.8 + LOOKS[d.look].r).sort((a, b) => a.q.a - b.q.a).map(({ d, q }) => ({ tag: d.tag, a: q.a, x: d.x, z: d.z, r: LOOKS[d.look].r }))[0] ?? null;
  }
  /** Lao thẳng được bao xa: tới tường, vật cản, hoặc đạo cụ `stop` (mũi chạm vào nó). */
  private reach(from: P2, yaw: number, max: number, stop: { a: number; x: number; z: number; r: number } | null = null): number {
    const free = this.place.run(this.hulls, from, yaw, max), hit = stop ? stop.a - this.nose - stop.r * 0.5 : Infinity;
    return Math.max(0.5, Math.min(free, hit));   // trụ có khối đặc thì thân chạm mặt trụ là dừng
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
      if (!b.locked) { if (t >= this.start + (def.lock ?? 0) && !(def.dash && this.beats[i - 1] && t < this.beats[i - 1].end)) this.lock(i); else if (def.next && t >= (this.beats[i - 1]?.end ?? t + 1)) { const d = this.puzzle.stops()[0]; if (d && dist(d, this) > 8) this.walk(d, dt, 1.6); } continue; }   // vòng ra khỏi trụ vừa húc rồi mới lao tiếp
      if (b.land && !b.fired) {
        this.turnTo(yawTo(b.land.x - this.x, b.land.z - this.z), (t >= b.fire - b.land.secs ? 5 : BR.turn) * dt);
        if (t >= b.fire - b.land.secs) { const s = b.land, k = Math.min(1, dt / Math.max(dt, b.fire - t)); this.x += (s.x - this.x) * k; this.z += (s.z - this.z) * k; this.y = this.ground(this); }
      }
      // Cú lao kế khác hướng: quay mình kịp trước khi lao, không xoay phắt trong một khung
      if (b.dash && !b.fired && !mv.ghosts && i === this.beat) { const off = Math.abs(wrap(b.dash.yaw - this.yaw)); this.turnTo(b.dash.yaw, Math.max(BR.turn, off / Math.max(dt, b.fire - t - 0.25)) * dt); }
      if (!b.fired && t >= b.fire) {
        b.fired = true;
        if (b.dash && !mv.ghosts) b.slip = { x: this.x - b.dash.x, z: this.z - b.dash.z };   // lúc báo đòn đã lùi khỏi vật che: trượt dần vào đường lao, không nhảy cóc về chỗ cũ
        const s0 = b.shapes[0], cross = b.shapes.length === 2 && s0.k === 'strip' && !def.dash;
        this.m.fx({ k: 'bossFire', a: this.action, n: i, x: s0 && 'x' in s0 ? s0.x : this.x, y: this.y, z: s0 && 'z' in s0 ? s0.z : this.z, b: this.kind });
        if (this.action === mainOf(this.phase)) this.puzzle.onFire(i, b.shapes, s0?.k === 'circle' ? s0 : cross ? this.aims[0] ?? null : null, b.stop);
        if (this.state === 'exposed') return;
        if (def.back) { const f = fwd(this.yaw), away = wrap(this.yaw + Math.PI), n = Math.min(this.reach(this, away, def.back), this.place.glide(this, away, def.back, this.berth)); this.x -= f.x * n; this.z -= f.z * n; this.y = this.ground(this); }
      }
      if (b.dash && b.fired && t < b.end + dt) {
        const d = b.dash, f = fwd(d.yaw), swept = Math.min(d.hit, (t - b.fire) * BR.rush), went = Math.min(d.len, swept), g = mv.ghosts ? this.ghosts[i] : null, k = b.slip ? Math.max(0, 1 - went / 5) : 0, at = { x: d.x + f.x * went + (b.slip?.x ?? 0) * k, z: d.z + f.z * went + (b.slip?.z ?? 0) * k };
        if (g) { g.x = at.x; g.z = at.z; }
        if (!g || i === this.real) { this.x = at.x; this.z = at.z; this.yaw = d.yaw; this.y = this.ground(this); }
        for (const s of this.m.strikes) if (b.ids.includes(s.id)) s.sweep = [swept - 2, swept + this.nose + 0.4];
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
    if (secs > 0) { const hit = this.beats.some((b) => b.stop); this.beats = []; this.set('solve', secs); this.reel(hit); return; }
    this.rest();
  }
  /** Húc trụ xong thì choáng, đầu văng sang một bên. Khoá trên thân đang chờ bắn thì văng về phía làm khoá ló ra khỏi trụ cho người chơi thấy (cả đội toàn bot thì cho bot). */
  private reel(hit: boolean) {
    this.face0 = this.yaw;
    const id = Object.keys(this.locks).find((k) => this.locks[k] === 'lit'), w = id ? this.body.locks?.[id]?.[0] : undefined; if (!hit || !id || !w) return;
    const was = this.yaw, out = Math.sign(w[0] + w[3]) || 1; let best = -1, face = was;
    for (const d of REEL) {
      this.yaw = wrap(was - out * d); let v = 0;
      for (const o of this.m.up()) if (this.bare(id, { x: o.pos.x, y: o.pos.y + 1.5, z: o.pos.z })) v += this.m.isPerson(o) ? 4 : o.id === this.target ? 1 : 0.2;
      if (v > best + 1e-6) { best = v; face = this.yaw; }
    }
    this.yaw = was; this.face0 = face;
  }
  /** Tâm khoá `id` trong thế giới; null khi khoá không sáng. */
  lockAt(id: string): { x: number; y: number; z: number } | null {
    const w = this.locks[id] === 'lit' ? this.body.locks?.[id]?.[0] : undefined; if (!w) return null;
    const lx = (w[0] + w[3]) / 2, lz = (w[2] + w[5]) / 2, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    return { x: this.x + lx * c + lz * s, y: this.y + (w[1] + w[4]) / 2, z: this.z - lx * s + lz * c };
  }
  /** Bắn thẳng từ `eye` thì trúng khoá `id`: không vướng vật che, không vướng chính thân boss. */
  bare(id: string, eye: { x: number; y: number; z: number }): boolean {
    const at = this.lockAt(id); if (!at || !this.m.seesFrom(eye, at)) return false;
    const d = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
    return this.m.trace(eye, { x: d.x / l, y: d.y / l, z: d.z / l }, l + 1)?.part === id;
  }
  /** Câu đố xong: huỷ đòn, giáp bật mở, quay điểm yếu về phía đội. */
  private expose() {
    const w = this.body.weak[0], up = this.m.up(), secs = BOSSES[this.kind].expose[this.phase] * this.m.gifts.open();
    if (this.attacking) this.cursor++;
    this.clear(); this.opened++; this.m.stats.opened[`${this.kind}${this.phase + 1}`] = (this.m.stats.opened[`${this.kind}${this.phase + 1}`] ?? 0) + 1;
    this.set('exposed', secs); this.weak = { id: 'weak', until: this.until };
    const mid = up.reduce((s, c) => ({ x: s.x + c.pos.x / up.length, z: s.z + c.pos.z / up.length }), { x: 0, z: 0 }), local = Math.atan2(-(w[0] + w[3]) / 2, -(w[2] + w[5]) / 2), off = Math.abs(local) > 0.6 ? local : 0;
    this.face0 = up.length && !ROOTED[this.kind] ? wrap(yawTo(mid.x - this.x, mid.z - this.z) - off) : this.yaw;
    this.m.fx({ k: 'expose', x: this.x, y: this.y, z: this.z, by: this.puzzle.s.by });
    const s = this.m.slots.get(this.puzzle.s.by); if (s) s.score.objectives++;
  }

  // ── Đi lại ──
  /** Đòn cần dụ: lượt đầu nhắm ai cũng được, đã hụt một lượt thì nhắm bot (bot biết chỗ dụ), người thật không bắt buộc phải làm. */
  private baiters() { return this.puzzle.s.misses && this.puzzle.def.steps.some((q) => q.t === 'bait') ? this.m.up().filter((c) => !this.m.isPerson(c)) : []; }
  /** Người bị nhắm: chưa bị nhắm lâu nhất, rồi gần hơn, hoà thì theo số ngẫu nhiên; bỏ người vừa được cứu. `among`: chỉ chọn trong nhóm này. */
  private pick(among: Character[] = []): Character | null {
    const up = among.length ? among : this.m.up(), free = up.filter((c) => this.m.time >= this.m.slot(c).guard), v = (c: Character) => (this.aimed[c.id] ?? -1e3) + dist(c.pos, this) * 0.02 + this.m.rand() * 0.001;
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
    const R = this.place, r = this.girth, t = this.m.time, m = this.margin, tall = this.tight ? 0 : undefined; R.fitProps(this.torso, this.trail);
    let dir: P2;
    const straight = () => { const d = dist(g, this) || 1; return { x: (g.x - this.x) / d, z: (g.z - this.z) / d }; };
    if (R.open(this, g, r, m, tall)) { this.path = null; dir = straight(); }
    else {
      if (!this.path || t > this.pathAt) { this.pathAt = t + 1; this.path = R.path(this, g, r, m, tall); this.pi = 0; }
      const p = this.path;
      if (!p?.length) dir = straight();
      else { while (this.pi < p.length - 1 && dist(p[this.pi], this) < 0.8) this.pi++; const d = dist(p[this.pi], this) || 1; if (this.pi === p.length - 1 && d < 0.3) { this.turnTo(yawTo(g.x - this.x, g.z - this.z), BR.turn * dt); return; } dir = { x: (p[this.pi].x - this.x) / d, z: (p[this.pi].z - this.z) / d }; }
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
      [p.step, p.got, p.misses, p.deadline ? r(p.deadline - t) : 0, p.locks, p.wait ? 1 : 0, p.hp], this.fin];
  }
  applyNet(a: any[]) {
    const t = this.m.time, p = a[19];
    [this.x, this.y, this.z, this.yaw, this.hp] = a; (this as { max: number }).max = a[5]; this.state = BOSS_STATES[a[6]]; this.phase = a[7]; this.action = a[8]; this.at = t - a[9]; this.until = t + a[10]; this.beat = a[11]; this.beatAt = t + a[12]; this.beatFire = t + a[13]; this.beatEnd = t + a[14];
    this.look = a[15] ? { x: a[15][0], z: a[15][1] } : null; this.weak = a[16] ? { id: 'weak', until: t + a[16] } : null; this.ghosts = a[17].map((g: number[]) => ({ x: g[0], z: g[1], yaw: g[2], real: !!g[3] })); this.target = a[18];
    this.puzzle.phase = this.phase; Object.assign(this.puzzle.s, { step: p[0], got: p[1], misses: p[2], deadline: p[3] ? t + p[3] : 0, locks: p[4], wait: !!p[5], hp: p[6] }); this.fin = a[20] ?? 0;
  }
  /** Lưu / nạp lượt: chép mọi trường dữ liệu, trừ liên kết tới chế độ. */
  dump(): Record<string, unknown> { const { m: _m, yard: _y, puzzle, hits, ...rest } = this as any; void _m; void _y; return { ...rest, hits: [...hits], puzzle: { s: puzzle.s, phase: puzzle.phase, lastBait: puzzle.lastBait } }; }
  load(d: any, id: (v: number) => number) {
    const { puzzle, hits, kind: _k, aimed, target, ...rest } = d; void _k;
    Object.assign(this, rest); this.hits = new Set((hits as number[]).map(id)); this.target = id(target); this.aimed = Object.fromEntries(Object.entries(aimed as Record<number, number>).map(([k, v]) => [id(+k), v]));
    this.puzzle.s = puzzle.s; this.puzzle.phase = puzzle.phase; (this.puzzle as any).lastBait = puzzle.lastBait;
  }
}
