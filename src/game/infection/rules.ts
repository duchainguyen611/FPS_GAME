/**
 * Luật trận Đại Dịch: máy trạng thái thuần (không Three.js, không giao diện), máy chủ phòng / chơi đơn chạy.
 *
 *   Preparation (20 s) → InfectionSelection (tức thì) → ActiveRound (180 s) → RoundResult (5 s) → Preparation | MatchResult
 *
 * Vai: human → (cào / ký sinh) → zombie ⇄ respawning; human → hero → eliminated (vẫn phe người, V4.1.1 mục 4.0);
 * zombie → (dao hoặc Hero kết liễu) → eliminated. Người bị loại mà `hero` khác null là Hero đã ngã.
 * Game gọi các hàm "xảy ra chuyện gì" (claw, zombieDown, heroDown…) trong nhịp, rồi gọi {@link InfectionRules.tick}
 * sau cùng: sát thương của nhịp cuối luôn tính trước khi xét hết giờ (đặc tả mục 3.1.6).
 */
import {
  CHASE, DEFAULT_CLASS, evolution, flag, HERO_HEAL, HERO_LIST, HERO_WINDOW, HEROES, INFECTION, PARASITE, PICKABLE, REGEN, SCORE, SKILL, SUPPLY, V42, ZOMBIES, type HeroId, type ZombieId,
} from './config';

export type InfPhase = 'prep' | 'active' | 'result' | 'over';
export type Role = 'human' | 'zombie' | 'respawning' | 'hero' | 'eliminated' | 'spectator';
export type RoundWinner = 'human' | 'zombie' | 'draw';

/** Trạng thái một chỗ trong trận (16 chỗ, không bao giờ thêm bớt). */
export interface InfSlot {
  readonly id: number;
  role: Role;
  boss: boolean;
  cls: ZombieId;
  /** Chủng chọn cho lần nhiễm / hồi sinh tới. */
  nextCls: ZombieId;
  hero: HeroId | null;
  /** Cấp tiến hoá 1..4 và số người tự mình lây trong vòng. */
  level: number;
  infections: number;
  serum: boolean;
  /** Đang được mời biến hình (cửa sổ 5 giây). */
  offer: boolean;
  respawnAt: number;
  /** Đang biến đổi (chọn chủng) tới lúc này; 0 = không. */
  turnUntil: number;
  /** Lúc dùng lại được kỹ năng chính (E) và phụ (Q), lúc hết hiệu lực. */
  readyE: number;
  readyQ: number;
  activeE: number;
  activeQ: number;
  healedAt: number;
  /** Khiên sét / Xung phong đã bị Phá giáp: hết phần phòng thủ tới lúc này, tốc độ vẫn còn. */
  brokenUntil: number;
  /** Ẩn Ảnh trúng đạn khi đang ẩn: lộ tới lúc này. */
  revealUntil: number;
  /** Siêu nhảy: số cú còn lại. */
  hops: number;
  /** Hồi tĩnh: lúc được hồi nhịp tới; 0 = chưa đứng yên. */
  regenAt: number;
  /** Dấu ký sinh: hết giờ lúc nào (0 = không có), người ném, số phát cứu đã trúng, hết miễn nhiễm lúc nào. */
  markUntil: number;
  markBy: number;
  markHits: number;
  immuneUntil: number;
  /** V4.2 M2: Lưỡi Kiếm chạy nhanh nhờ vừa chém trúng tới lúc này. M8: Hero duy nhất, máu nhiều hơn. M13: đợt hòm đã nhặt (mã vòng × 100 + đợt). */
  hasteUntil: number;
  solo: boolean;
  tookWave: number;
  /** Phần dư sát thương chưa đủ một điểm. */
  damageLeft: number;
  /** Số lần đã mở đầu vòng là zombie / là Boss (luân phiên). */
  startedZombie: number;
  startedBoss: number;
  /** Đếm mạng sống: khoá chống tính điểm hai lần cho cùng một cái chết. */
  life: number;
  score: number;
  roundScore: number;
  stats: { infected: number; zombieKills: number; permanent: number; survived: number; heroTimes: number; ammo: number };
}

export interface Supply { id: number; x: number; y: number; z: number; until: number }

/** Zombie bị hạ bằng gì: dao và vũ khí Hero là cận chiến, không cho hồi sinh. */
export type DownCause = 'gun' | 'knife' | 'hero';

/** Sự kiện cho phần hiển thị / phần điều khiển nhân vật. */
export type InfEvent =
  | { t: 'prep'; round: number }
  | { t: 'selected'; boss: number; zombies: number[] }
  | { t: 'infected'; id: number; by: number | null; wasHero: boolean; how?: 'claw' | 'parasite' }
  | { t: 'heroDown'; id: number; by: number | null }
  | { t: 'mark'; id: number; by: number }
  | { t: 'cleansed'; id: number; by: number | null }
  | { t: 'turned'; id: number }
  | { t: 'serum'; id: number; by: number; how?: 'claw' | 'parasite' }
  | { t: 'evolved'; id: number; level: number }
  | { t: 'down'; id: number; by: number | null; permanent: boolean; cause: DownCause }
  | { t: 'respawn'; id: number }
  | { t: 'offer'; ids: number[] }
  | { t: 'offerEnd' }
  /** V4.2: M6 bật / tắt; M7 rút ngắn đồng hồ còn `left` giây; M8 `id` là Hero duy nhất. */
  | { t: 'stall'; on: boolean }
  | { t: 'cut'; left: number }
  | { t: 'hero'; id: number; hero: HeroId }
  | { t: 'supplies'; list: Supply[] }
  | { t: 'supplyGone'; id: number; by: number | null }
  | { t: 'result'; winner: RoundWinner; mvp: number | null }
  | { t: 'over'; ranking: number[] };

export type Rand = () => number;
/** Điểm đặt hòm; `cluster` là cụm, `lane` là lối đi trong cụm (hai hòm một cụm nên ở hai lối). */
export interface SupplyPoint { x: number; y: number; z: number; cluster?: string; lane?: string }

/** Bốc `n` phần tử khác nhau. */
export function sample<T>(list: readonly T[], n: number, random: Rand): T[] {
  const a = [...list];
  for (let i = 0; i < Math.min(n, a.length); i++) {
    const j = i + Math.floor(random() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

const spot = (p: SupplyPoint) => `${p.x},${p.y},${p.z}`;
/**
 * Chọn chỗ cho một đợt hòm (V4.1.1 mục 5.1): mỗi cụm `per` điểm, ưu tiên không trùng đợt trước, cách nhau ≥ `gap` m, ở hai lối khác nhau,
 * tránh chỗ `busy`. Cụm thiếu điểm thì lấy điểm gần nhất của cụm khác. Không bao giờ hai hòm cùng chỗ.
 */
export function pickSupplyWave(points: readonly SupplyPoint[], per: number, total: number, prev: ReadonlySet<string>, random: Rand, busy: (p: SupplyPoint) => boolean = () => false): SupplyPoint[] {
  const clusters = [...new Set(points.map((p) => p.cluster ?? ''))], out: SupplyPoint[] = [], used = new Set<string>();
  const near = (p: SupplyPoint, q: SupplyPoint) => Math.hypot(p.x - q.x, p.z - q.z);
  const cost = (p: SupplyPoint, mates: SupplyPoint[]) => (busy(p) ? 8 : 0) + (prev.has(spot(p)) ? 4 : 0) + (out.some((q) => near(p, q) < SUPPLY.gap) ? 2 : 0) + (mates.some((q) => q.lane && q.lane === p.lane) ? 1 : 0);
  for (const c of sample(clusters, clusters.length, random)) {
    const mates: SupplyPoint[] = [];
    for (let i = 0; i < per && out.length < total; i++) {
      const free = sample(points.filter((p) => (p.cluster ?? '') === c && !used.has(spot(p))), points.length, random);
      const best = free.sort((a, b) => cost(a, mates) - cost(b, mates))[0];
      if (!best) break;
      used.add(spot(best)); mates.push(best); out.push(best);
    }
  }
  while (out.length < total) {
    const from = out.at(-1), rest = points.filter((p) => !used.has(spot(p)));
    if (!rest.length) break;
    const p = [...rest].sort((a, b) => (from ? near(a, from) - near(b, from) : 0))[0];
    used.add(spot(p)); out.push(p);
  }
  return out;
}

/** Cấp tiến hoá theo số người đã tự lây (mục 5). */
export function levelFor(infections: number): number {
  let lv = 1;
  evolution().at.forEach((n, i) => { if (infections >= n) lv = i + 1; });
  return lv;
}
/** Máu tối đa của zombie theo chủng, cấp (Boss có trần riêng). */
export function zombieMaxHp(cls: ZombieId, level: number): number {
  const mul = cls === 'boss' ? evolution().bossHp : evolution().hp;
  return Math.round(ZOMBIES[cls].hp * mul[Math.max(1, Math.min(mul.length, level)) - 1]);
}

export class InfectionRules {
  phase: InfPhase = 'prep';
  round = 1;
  /** Giờ còn lại của giai đoạn (giây) và đồng hồ chạy suốt trận. */
  timeLeft: number = INFECTION.prepSeconds;
  time = 0;
  readonly slots = new Map<number, InfSlot>();
  /** Số người bị nhiễm trong vòng (không tính 3 zombie ban đầu). */
  infectedCount = 0;
  /** Cửa sổ biến hình: đã mở trong vòng này chưa, đóng lúc nào. */
  heroOpened = false;
  offerUntil = 0;
  supplies: Supply[] = [];
  winner: RoundWinner | null = null;
  roundWins: Record<RoundWinner, number> = { human: 0, zombie: 0, draw: 0 };
  mvp: number | null = null;
  /** Số đợt hòm đã ra trong vòng. */
  wave = 0;
  /** M7: số giây đã cắt khỏi đồng hồ vòng. M6: đang hồi chiêu nhanh vì bế tắc. */
  cutSeconds = 0;
  stalled = false;
  /** M3: sát thương zombie thường đã gây lên từng Hero trong cửa sổ trượt. M9: cặp zombie – nạn nhân đang khoá lây. M12: ai mở đầu vòng trước. */
  private heroTaken = new Map<number, { t: number; dmg: number }[]>();
  private locks = new Map<string, number>();
  private lastPicked = new Set<number>();
  private lastWave = new Set<string>();
  /** Chỗ đang có đông người đứng: đợt hòm tránh ra nếu được (game đặt). */
  crowded: (p: SupplyPoint) => boolean = () => false;
  private hurt = new Set<number>();
  private healPending = new Map<number, number>();
  private events: InfEvent[] = [];
  private scored = new Set<string>();

  constructor(ids: readonly number[], private random: Rand = Math.random, private supplyPoints: readonly SupplyPoint[] = [], readonly rounds: number = INFECTION.rounds) {
    if (new Set(ids).size !== ids.length || ids.length > INFECTION.players) throw new Error('Đại Dịch: tối đa 16 người, id không trùng');
    for (const id of ids) {
      this.slots.set(id, {
        id, role: 'human', boss: false, cls: DEFAULT_CLASS, nextCls: DEFAULT_CLASS, hero: null, level: 1, infections: 0, serum: true, offer: false,
        respawnAt: 0, turnUntil: 0, readyE: 0, readyQ: 0, activeE: 0, activeQ: 0, healedAt: -1e9, brokenUntil: 0, revealUntil: 0, hops: 0, regenAt: 0,
        markUntil: 0, markBy: 0, markHits: 0, immuneUntil: 0, hasteUntil: 0, solo: false, tookWave: 0, damageLeft: 0, startedZombie: 0, startedBoss: 0, life: 0, score: 0, roundScore: 0,
        stats: { infected: 0, zombieKills: 0, permanent: 0, survived: 0, heroTimes: 0, ammo: 0 },
      });
    }
    this.beginPrep();
  }

  get(id: number): InfSlot { return this.slots.get(id)!; }
  all(): InfSlot[] { return [...this.slots.values()]; }
  /** Người và Hero còn sống. */
  get survivors() { return this.all().filter((s) => s.role === 'human' || s.role === 'hero').length; }
  /** Zombie còn sống hoặc đang chờ hồi sinh. */
  get infectedLeft() { return this.all().filter((s) => s.role === 'zombie' || s.role === 'respawning').length; }
  isZombieSide(s: InfSlot) { return s.role === 'zombie' || s.role === 'respawning' || (s.role === 'eliminated' && !s.hero); }
  /** Hero đã ngã trong vòng này: ngồi xem đồng đội phe người, không hồi sinh, không đổi phe. */
  fallen(s: InfSlot) { return s.role === 'eliminated' && !!s.hero; }
  /** Cùng phe: người bị loại chỉ được xem góc nhìn của phe mình (người dùng 2026-12-26). */
  sameSide(a: InfSlot, b: InfSlot) { return this.isZombieSide(a) === this.isZombieSide(b); }
  /** Còn hỗ trợ đội cho zombie: tắt tới hết vòng ngay khi lần đầu còn 1–3 người. */
  get support() { return this.combat && !this.heroOpened && this.survivors > HERO_WINDOW.maxAlive; }
  /** Hàng hỗ trợ theo số người đã nhiễm; null khi đã tắt. */
  get tier() { return this.support ? CHASE.tiers.filter((x) => this.infectedCount >= x.min).at(-1) ?? null : null; }
  /** Đợt hòm kế tiếp tới sau mấy giây (null: hết đợt). */
  get nextSupply(): number | null {
    const left = this.combat && this.wave < SUPPLY.at.length ? SUPPLY.at[this.wave] - this.elapsed : null;
    return left !== null && this.cutSeconds && left >= this.timeLeft ? null : left;   // đợt sau giờ kết thúc mới: không tới nữa
  }
  /** Giây đã qua của vòng chính. */
  get elapsed() { return this.phase === 'active' ? INFECTION.roundSeconds - this.cutSeconds - this.timeLeft : 0; }
  /** Hệ số sát thương súng của người thường (mục 3); Hero không hưởng. */
  get gunBuff() { return 1 + Math.min(INFECTION.gunBuffMax, this.infectedCount * INFECTION.gunBuffPerInfection); }
  /** Thanh năng lượng: đã bao nhiêu người hoá zombie, bao nhiêu thì đầy (người còn sống được hoá Hero). */
  get charge(): { now: number; full: number } {
    const full = Math.max(1, this.slots.size - HERO_WINDOW.maxAlive);
    return { now: this.heroOpened ? full : Math.min(full, Math.max(0, this.slots.size - this.survivors)), full };
  }
  get combat() { return this.phase === 'active'; }
  maxHp(id: number): number {
    const s = this.get(id);
    return s.role === 'hero' ? Math.round(HEROES[s.hero!].hp * (s.solo ? V42.M8.hp : 1)) : s.role === 'human' ? INFECTION.humanHealth : zombieMaxHp(s.cls, s.level);
  }

  /** Lấy và xoá các sự kiện đang chờ. */
  drain(): InfEvent[] { const e = this.events; this.events = []; return e; }

  // ───────── Vòng ─────────

  private beginPrep() {
    this.phase = 'prep';
    this.timeLeft = INFECTION.prepSeconds;
    this.infectedCount = 0;
    this.heroOpened = this.stalled = false;
    this.cutSeconds = 0;
    this.heroTaken.clear();
    this.locks.clear();
    this.offerUntil = 0;
    this.supplies = [];
    this.wave = 0;
    this.lastWave.clear();
    this.hurt.clear();
    this.healPending.clear();
    this.winner = null;
    this.mvp = null;
    this.scored.clear();
    for (const s of this.slots.values()) {
      s.role = 'human';
      s.boss = false;
      s.cls = s.nextCls = DEFAULT_CLASS;   // mỗi vòng mặc định lại là zombie số 1 (người dùng 2026-12-25)
      s.hero = null;
      s.level = 1;
      s.infections = 0;
      s.serum = true;
      s.offer = s.solo = false;
      s.tookWave = 0;
      s.respawnAt = s.turnUntil = s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
      s.healedAt = -1e9;
      this.clean(s);
      s.immuneUntil = 0;
      s.life++;
      s.roundScore = 0;
    }
    this.events.push({ t: 'prep', round: this.round });
  }

  /** Hết chuẩn bị: bốc 3 người khác nhau, ưu tiên người ít mở đầu là zombie; trong đó người ít làm Boss nhất làm Boss. */
  private select() {
    const m12 = flag('M12'), order = sample([...this.slots.values()], this.slots.size, this.random).sort((a, b) => a.startedZombie - b.startedZombie);
    const count = Math.min(INFECTION.initialZombies, this.slots.size - 1);
    let picked = order.slice(0, count), boss = [...picked].sort((a, b) => a.startedBoss - b.startedBoss)[0];
    if (m12) {
      // Ai vừa mở đầu vòng trước thì đứng cuối hàng. Chọn Boss trước (ít làm Boss nhất), rồi mới tới hai con còn lại;
      // hoà lượt thì hai con này lấy người đã làm Boss, để dành người chưa làm cho các vòng sau.
      const late = (s: InfSlot) => Number(this.lastPicked.has(s.id));
      boss = [...order].sort((a, b) => late(a) - late(b) || a.startedBoss - b.startedBoss || a.startedZombie - b.startedZombie)[0];
      const rest = order.filter((s) => s !== boss).sort((a, b) => late(a) - late(b) || a.startedZombie - b.startedZombie || b.startedBoss - a.startedBoss);
      picked = [boss, ...rest.slice(0, count - 1)];
    }
    this.lastPicked = new Set(picked.map((s) => s.id));
    for (const s of picked) {
      s.startedZombie++;
      s.boss = s === boss;
      if (s.boss) s.startedBoss++;
      if (m12) this.award(s, `bù:${s.id}`, V42.M12.bonus);
      this.makeZombie(s);
      s.level = INFECTION.pickedLevel;
      s.infections = evolution().at[s.level - 1];   // coi như đã lây đủ để tới cấp này, lây tiếp thì lên cấp sau
      if (!s.boss) s.turnUntil = this.time + INFECTION.turnSeconds;
    }
    this.phase = 'active';
    this.timeLeft = INFECTION.roundSeconds;
    this.events.push({ t: 'selected', boss: boss.id, zombies: picked.map((s) => s.id) });
  }

  /** Xoá mọi trạng thái tạm gắn với một vai: dấu ký sinh, hồi tĩnh, phần dư điểm… */
  private clean(s: InfSlot) {
    s.brokenUntil = s.revealUntil = s.hops = s.regenAt = s.markUntil = s.markBy = s.markHits = s.hasteUntil = s.damageLeft = 0;
    this.heroTaken.delete(s.id);
  }

  // ───────── M4: suất từng chủng ─────────

  /** Chủng mà một zombie đang giữ suất: chủng đang mang và chủng đã chọn cho lần tới; đang chờ hồi sinh / biến đổi thì chỉ chủng tới. */
  private holds(s: InfSlot, cls: ZombieId) {
    if (s.boss) return false;
    if (s.role === 'zombie' && !s.turnUntil) return s.cls === cls || s.nextCls === cls;
    return (s.role === 'zombie' || s.role === 'respawning') && s.nextCls === cls;
  }
  seats(cls: ZombieId, but = -1) { let n = 0; for (const s of this.slots.values()) if (s.id !== but && this.holds(s, cls)) n++; return n; }
  seatLimit(cls: ZombieId) { return flag('M4') ? V42.M4[cls] : Infinity; }
  /** Chủng `id` còn chọn được. */
  freeClasses(id: number): ZombieId[] { return PICKABLE.filter((x) => this.seats(x, id) < this.seatLimit(x)); }
  /** Vừa thành zombie: chủng muốn dùng đã hết suất thì lấy chủng còn suất ít người dùng nhất. */
  private seat(s: InfSlot) {
    if (s.boss || !flag('M4') || this.seats(s.nextCls, s.id) < this.seatLimit(s.nextCls)) return;
    let free = this.freeClasses(s.id);
    if (!free.length) {
      // Mọi suất đang bị giữ trước cho lần hồi sinh tới: thu lại một suất giữ trước (người đang mang chủng thì không đụng)
      const spare = this.all().find((x) => x.id !== s.id && !x.boss && x.role === 'zombie' && !x.turnUntil && x.nextCls !== x.cls);
      if (spare) spare.nextCls = spare.cls;
      free = this.freeClasses(s.id);
    }
    if (free.length) s.nextCls = free.sort((a, b) => this.seats(a, s.id) - this.seats(b, s.id))[0];
  }

  private makeZombie(s: InfSlot) {
    this.clean(s);
    if (!PICKABLE.includes(s.nextCls)) s.nextCls = DEFAULT_CLASS;
    this.seat(s);
    s.role = 'zombie';
    s.cls = s.boss ? 'boss' : s.nextCls;
    s.hero = null;
    s.serum = false;
    s.offer = false;
    s.level = 1;
    s.infections = 0;
    s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
    s.life++;
  }

  /** Đang đứng biến đổi: chưa cào, chưa dùng kỹ năng, không bị thương. */
  turning(id: number) { const s = this.slots.get(id); return !!s && s.role === 'zombie' && this.time < s.turnUntil; }
  private turned(s: InfSlot) {
    s.turnUntil = 0;
    s.cls = s.nextCls;
    this.events.push({ t: 'turned', id: s.id });
  }

  // ───────── Chuyện xảy ra trong nhịp ─────────

  /**
   * Đòn cào hợp lệ của `by` trúng `victim`. `late`: đòn đã phát trước khi người đánh gục trong chính nhịp này.
   * 'hero': trừ máu Hero (game lo số máu); 'serum': mất huyết thanh; 'infected': đã chuyển phe.
   */
  claw(by: number, victim: number, late = false): 'none' | 'hero' | 'serum' | 'infected' {
    const z = this.slots.get(by), v = this.slots.get(victim);
    if (!this.combat || !z || !v || !(z.role === 'zombie' || (late && this.isZombieSide(z))) || this.turning(by)) return 'none';
    if (v.role === 'hero') return 'hero';
    if (v.role !== 'human') return 'none';
    if (v.serum) {
      v.serum = false;
      if (flag('M9')) this.locks.set(`${by}:${victim}`, this.time + V42.M9.lock);
      this.brokeSerum(z, v);
      this.events.push({ t: 'serum', id: victim, by, how: 'claw' });
      return 'serum';
    }
    if (this.time < (this.locks.get(`${by}:${victim}`) ?? 0) - 1e-6) return 'none';   // M9: chính con vừa phá huyết thanh
    this.infect(z, v, 'claw');
    return 'infected';
  }

  /** M11: điểm phá huyết thanh, mỗi huyết thanh một lần. */
  private brokeSerum(z: InfSlot | undefined, v: InfSlot) { if (flag('M11') && z && this.isZombieSide(z)) this.award(z, `ht:${v.id}`, V42.M11.serum); }

  /** M3: phần sát thương (trước Thủ thế) mà đòn của zombie `by` còn được gây lên Hero `victim`. Quái Trùm không bị giới hạn, không dùng chung trần. */
  heroDamage(victim: number, by: number, dmg: number): number {
    if (!flag('M3') || this.slots.get(by)?.boss) return dmg;
    const list = (this.heroTaken.get(victim) ?? []).filter((x) => this.time - x.t <= V42.M3.window + 1e-6);
    const out = Math.max(0, Math.min(dmg, V42.M3.cap - list.reduce((a, x) => a + x.dmg, 0)));
    if (out) list.push({ t: this.time, dmg: out });
    this.heroTaken.set(victim, list);
    return out;
  }
  /** M2: Lưỡi Kiếm vừa lấy được máu zombie: chạy nhanh hơn, trúng tiếp thì tính lại từ đầu. */
  bladeHit(id: number) { const s = this.get(id); if (flag('M2') && s.role === 'hero' && s.hero === 'blade') s.hasteUntil = this.time + V42.M2.seconds; }
  hasted(id: number) { return this.time < this.get(id).hasteUntil - 1e-6; }

  /** Hero hết máu vì zombie `by`: bị loại tới hết vòng, giữ phe người (V4: hoá zombie thường, tính như một lần lây). */
  heroDown(victim: number, by: number | null) {
    const v = this.slots.get(victim), z = by === null ? null : this.slots.get(by) ?? null;
    if (!this.combat || !v || v.role !== 'hero') return false;
    if (INFECTION.heroDeath === 'infect') { this.infect(z, v, 'claw', true); return true; }
    this.clean(v);
    v.role = 'eliminated';
    v.activeE = v.activeQ = 0;
    this.healPending.delete(victim);
    if (z && this.isZombieSide(z)) { z.stats.zombieKills++; this.award(z, `hero:${victim}:${v.life}`, flag('M11') ? V42.M11.heroDown : SCORE.heroDown); }
    this.events.push({ t: 'heroDown', id: victim, by });
    return true;
  }

  private infect(z: InfSlot | null, v: InfSlot, how: 'claw' | 'parasite', wasHero = false) {
    v.boss = false;
    this.makeZombie(v);
    v.turnUntil = this.time + INFECTION.turnSeconds;
    this.infectedCount++;
    if (this.stalled) { this.stalled = false; this.events.push({ t: 'stall', on: false }); }
    this.events.push({ t: 'infected', id: v.id, by: z?.id ?? null, wasHero, how });
    if (!z || !this.isZombieSide(z)) return;
    z.stats.infected++;
    this.award(z, `inf:${v.id}:${v.life}`, flag('M11') ? V42.M11.infect : SCORE.infect);
    if (z.role !== 'zombie') return;   // người đánh đã gục: có điểm, không tiến hoá (cấp tính lại từ lúc hồi sinh)
    z.infections++;
    const lv = levelFor(z.infections);
    if (lv > z.level) { z.level = lv; z.regenAt = 0; this.events.push({ t: 'evolved', id: z.id, level: lv }); }
  }

  /**
   * Zombie hết máu. `by` = người gây đòn cuối, `cause` cận chiến (dao của người, vũ khí / kỹ năng Hero) → loại hẳn; còn lại hồi sinh sau 5 giây.
   * `helpers`: người khác đã gây đủ sát thương trong mạng này (hỗ trợ).
   */
  zombieDown(victim: number, by: number | null, cause: DownCause, helpers: readonly number[] = []): boolean {
    const v = this.slots.get(victim);
    if (!this.combat || !v || v.role !== 'zombie' || this.turning(victim)) return false;   // đã chết trong nhịp này: không xử lý hai lần
    const killer = by === null ? null : this.slots.get(by) ?? null, isHero = killer?.role === 'hero' || (!!killer && this.fallen(killer));
    const permanent = (cause === 'hero' && isHero) || (cause === 'knife' && killer?.role === 'human');
    v.role = permanent ? 'eliminated' : 'respawning';
    const M5 = V42.M5, wait = !flag('M5') ? INFECTION.respawnSeconds : this.infectedCount === 0 ? M5.none : this.infectedLeft >= M5.swarmCount ? M5.swarm : M5.normal;
    v.respawnAt = permanent ? 0 : this.time + wait;
    v.level = 1;   // bị hạ là về cấp đầu, cả Quái Trùm (người dùng 2026-12-27)
    v.infections = 0;
    v.activeE = v.activeQ = v.regenAt = v.brokenUntil = v.revealUntil = v.hops = 0;
    const key = `${victim}:${v.life}`;
    if (killer && !this.isZombieSide(killer)) {
      killer.stats.zombieKills++;
      if (permanent) killer.stats.permanent++;
      // Mỗi lần hạ chỉ một loại thưởng
      this.award(killer, `kill:${key}`, !permanent ? SCORE.gunKill : cause === 'knife' ? SCORE.knifeKill : v.boss ? SCORE.heroBossKill : SCORE.heroKill);
      if (permanent && killer.role === 'hero') this.healPending.set(killer.id, Math.max(this.healPending.get(killer.id) ?? 0, v.boss ? HERO_HEAL.boss : HERO_HEAL.normal));
    }
    if (SCORE.assist) for (const h of new Set(helpers)) {
      const a = this.slots.get(h);
      if (a && h !== by && !this.isZombieSide(a)) this.award(a, `as:${h}:${key}`, SCORE.assist);
    }
    this.events.push({ t: 'down', id: victim, by, permanent, cause });
    return true;
  }

  /** Trả về riêng số điểm từ máu thật vừa lấy của zombie. Gọi trước {@link zombieDown} để tách điểm hạ gục. */
  dealt(id: number, hp: number) {
    const s = this.slots.get(id);
    if (!this.combat || !SCORE.damagePer || s?.role !== 'human' || hp <= 0) return 0;
    s.damageLeft += hp;
    const n = Math.floor(s.damageLeft / SCORE.damagePer + 1e-9);
    s.damageLeft -= n * SCORE.damagePer;
    s.score += n;
    s.roundScore += n;
    return n;
  }

  /** Máu Hero được hồi nhờ các lần kết liễu trong nhịp vừa rồi (gọi sau khi mọi đòn đã tính xong). Hero đã ngã không có. */
  heroHeals(): { id: number; hp: number }[] {
    const out: { id: number; hp: number }[] = [];
    for (const [id, hp] of this.healPending) {
      const s = this.get(id);
      if (s.role !== 'hero' || !hp || this.time - s.healedAt < HERO_HEAL.gap) continue;
      s.healedAt = this.time;
      out.push({ id, hp });
    }
    this.healPending.clear();
    return out;
  }

  // ───────── Hồi tĩnh (V4.1.1 mục 2.2) ─────────

  /** Trúng đòn, cào, dùng kỹ năng, bị đẩy: ngắt hồi, đợi lại từ đầu. */
  interrupt(id: number) { this.hurt.add(id); }
  /**
   * Gọi mỗi nhịp cho từng zombie sống, sau mọi đòn đánh. `idle`: đang đứng yên trên nền, không bấm di chuyển, không dùng kỹ năng.
   * Trả về số máu được hồi trong nhịp này.
   */
  regen(id: number, idle: boolean, hp: number): number {
    const s = this.get(id), hit = this.hurt.delete(id), max = this.maxHp(id);
    if (!REGEN.hp || !this.combat || s.role !== 'zombie' || this.turning(id) || !idle || hp <= 0 || hp >= max) { s.regenAt = 0; return 0; }
    if (hit || !s.regenAt) { s.regenAt = this.time + REGEN.wait; return 0; }
    if (this.time < s.regenAt - 1e-6) return 0;
    s.regenAt += REGEN.period;
    return Math.min(REGEN.hp, max - hp);
  }

  // ───────── Bom ký sinh (V4.1.1 mục 3.1) ─────────

  /** `victim` dính bom của `by`: còn huyết thanh thì chặn trọn lần này, hết thì gắn dấu 5 giây. */
  expose(by: number, victim: number): 'none' | 'serum' | 'mark' {
    const v = this.slots.get(victim);
    if (!this.combat || !v || v.role !== 'human' || v.markUntil || this.time < v.immuneUntil) return 'none';
    if (v.serum) {
      v.serum = false;
      v.immuneUntil = this.time + PARASITE.immune;
      this.brokeSerum(this.slots.get(by), v);
      this.events.push({ t: 'serum', id: victim, by, how: 'parasite' });
      return 'serum';
    }
    v.markUntil = this.time + PARASITE.seconds;
    v.markBy = by;
    v.markHits = 0;
    this.events.push({ t: 'mark', id: victim, by });
    return 'mark';
  }
  marked(id: number) { const s = this.slots.get(id); return !!s && s.role === 'human' && s.markUntil > 0; }
  /** Đồng đội bắn trúng lớp ký sinh; `shot` là mã phát súng, nhiều viên của một phát chỉ tính một lần. */
  rescueHit(id: number, by: number, shot: number): boolean {
    const s = this.slots.get(id), a = this.slots.get(by), key = `cứu:${by}:${shot}:${id}`;
    if (!this.combat || !s || id === by || a?.role !== 'human' || !this.marked(id) || this.scored.has(key)) return false;
    this.scored.add(key);
    if (++s.markHits >= PARASITE.hits) this.cleanse(id, by);
    return true;
  }
  /** Gỡ dấu: đủ 3 phát của đồng đội hoặc lựu của đồng đội; chính người dính (`by` = `id`) không tự gỡ được. Không có điểm. */
  cleanse(id: number, by: number | null): boolean {
    if (!this.combat || id === by || !this.marked(id)) return false;
    const s = this.get(id);
    s.markUntil = s.markBy = s.markHits = 0;
    s.immuneUntil = this.time + PARASITE.immune;
    this.events.push({ t: 'cleansed', id, by });
    return true;
  }
  private award(s: InfSlot, key: string, points: number) {
    if (!points || this.scored.has(key)) return;
    this.scored.add(key);
    s.score += points;
    s.roundScore += points;
  }

  // ───────── Yêu cầu của người chơi / bot (kiểm tra ở đây, máy khách không tự quyết) ─────────

  /** Chọn chủng cho lần nhiễm / hồi sinh tới (đang biến đổi thì đổi ngay sang chủng đó). Boss không chọn được và không đổi chủng. */
  chooseClass(id: number, cls: unknown): boolean {
    const s = this.slots.get(id);
    if (!s || !PICKABLE.includes(cls as ZombieId) || s.role === 'eliminated') return false;
    if ((s.role === 'zombie' || s.role === 'respawning') && this.seats(cls as ZombieId, id) >= this.seatLimit(cls as ZombieId)) return false;   // người thường chọn trước chỉ là nguyện vọng, chưa giữ suất
    s.nextCls = cls as ZombieId;
    if (this.turning(id)) this.turned(s);   // đang biến đổi mà chọn xong: hoá zombie ngay
    return true;
  }

  /** Xác nhận biến hình: chỉ người còn trong danh sách mời, trước khi hết vòng, tối đa 3 Hero. */
  chooseHero(id: number, hero: unknown): boolean {
    const s = this.slots.get(id);
    if (!s || !this.combat || s.role !== 'human' || !s.offer || this.time >= this.offerUntil) return false;   // đang dính ký sinh vẫn biến được, biến xong là hết dấu (người dùng 2026-12-28; clean() bên dưới)
    if (!HERO_LIST.includes(hero as HeroId)) return false;
    if (this.all().filter((x) => x.role === 'hero' || this.fallen(x)).length >= HERO_WINDOW.maxHeroes) return false;
    this.clean(s);
    s.role = 'hero';
    s.hero = hero as HeroId;
    s.offer = false;
    s.serum = false;
    s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
    s.life++;
    s.stats.heroTimes++;
    this.events.push({ t: 'hero', id, hero: s.hero });
    return true;
  }

  /** Dùng kỹ năng E / Q. Trả true khi dùng được (đã tính hồi chiêu); hiệu ứng do game làm. */
  useSkill(id: number, key: 'E' | 'Q'): boolean {
    const s = this.slots.get(id);
    if (!s || !this.combat || this.turning(id)) return false;
    if (s.role === 'zombie' && key === 'E') {
      if (this.time < s.readyE) return false;
      const d = ZOMBIES[s.cls];
      s.readyE = this.time + d.cooldown * (this.stalled ? V42.M6.mul : 1);
      s.activeE = this.time + d.duration;
      s.brokenUntil = s.revealUntil = 0;
      s.hops = d.kind === 'jump' ? SKILL.jumps : 0;
      this.interrupt(id);
      return true;
    }
    if (s.role === 'hero') {
      const h = HEROES[s.hero!];
      if (key === 'E') {
        if (this.time < s.readyE) return false;
        s.readyE = this.time + h.e.cooldown;
        s.activeE = this.time + h.e.interval;
      } else {
        if (this.time < s.readyQ) return false;
        s.readyQ = this.time + h.q.cooldown;
        s.activeQ = this.time + h.q.duration;
      }
      return true;
    }
    return false;
  }
  skillActive(id: number, key: 'E' | 'Q' = 'E') { const s = this.get(id); return this.combat && this.time < (key === 'E' ? s.activeE : s.activeQ); }

  /** Hệ số khi kỹ năng zombie đang bật; phần phòng thủ mất nếu đã bị Phá giáp. */
  mods(id: number): { speed: number; gun: number; melee: number; nade: number; push: number } {
    const s = this.get(id), m = s.role === 'zombie' && this.skillActive(id) ? ZOMBIES[s.cls].mods : undefined, on = this.time >= s.brokenUntil;
    return { speed: m?.speed ?? 1, gun: (on && m?.gun) || 1, melee: (on && m?.melee) || 1, nade: (on && m?.nade) || 1, push: (on && m?.push) || 1 };
  }
  /** Lôi Kích phá Khiên sét / Xung phong: hết phần giảm sát thương, tốc độ và hồi chiêu giữ nguyên. */
  breakGuard(id: number): boolean {
    const s = this.get(id), kind = ZOMBIES[s.cls].kind;
    if (s.role !== 'zombie' || !this.skillActive(id) || (kind !== 'shield' && kind !== 'rush') || this.time < s.brokenUntil) return false;
    s.brokenUntil = s.activeE;
    return true;
  }
  /** Gạt đòn: Hero đang giơ rìu chặn đúng một nhát rồi hết. */
  parry(id: number): boolean {
    const s = this.get(id);
    if (s.role !== 'hero' || HEROES[s.hero!].q.kind !== 'parry' || !this.skillActive(id, 'Q')) return false;
    s.activeQ = this.time;
    return true;
  }

  /** M13: mỗi người một hòm mỗi đợt (mã hòm = vòng × 1000 + đợt × 10 + thứ tự). */
  canTake(id: number, supply: number) { return !flag('M13') || this.get(id).tookWave !== Math.floor(supply / 10); }

  /** Nhặt hộp đạn: người đầu tiên lấy được, chỉ người thường. `needs` = còn thiếu đạn dự trữ. */
  takeSupply(id: number, supply: number, needs: boolean): boolean {
    const s = this.slots.get(id), i = this.supplies.findIndex((x) => x.id === supply);
    if (!s || !this.combat || s.role !== 'human' || !needs || i < 0 || !this.canTake(id, supply)) return false;
    s.tookWave = Math.floor(supply / 10);
    this.supplies.splice(i, 1);
    s.stats.ammo++;
    this.events.push({ t: 'supplyGone', id: supply, by: id });
    return true;
  }

  // ───────── Đồng hồ ─────────

  /** Tiến luật một nhịp. Gọi sau khi mọi đòn đánh của nhịp đã tính xong. */
  tick(dt: number) {
    if (this.phase === 'over') return;
    this.time += dt;
    this.timeLeft -= dt;
    if (this.phase === 'prep') {
      if (this.timeLeft <= 1e-9) this.select();
      return;
    }
    if (this.phase === 'result') {
      if (this.timeLeft > 1e-9) return;
      if (this.round >= this.rounds) {
        this.phase = 'over';
        this.timeLeft = 0;
        this.events.push({ t: 'over', ranking: this.ranking() });
      } else { this.round++; this.beginPrep(); }
      return;
    }
    // Dấu ký sinh hết giờ (cào và cứu trong nhịp này đã tính trước)
    for (const s of this.slots.values()) if (s.role === 'human' && s.markUntil && this.time >= s.markUntil - 1e-6) this.infect(this.slots.get(s.markBy) ?? null, s, 'parasite');
    const humans = this.survivors, zombies = this.infectedLeft;
    if (humans === 0 && zombies === 0) { this.finish('draw'); return; }
    if (humans === 0) { this.finish('zombie'); return; }
    if (zombies === 0) { this.finish('human'); return; }
    if (this.timeLeft <= 1e-9) { this.finish('human'); return; }
    this.updateOffer(humans);
    this.updateStall();
    this.updateSupplies();
    for (const s of this.slots.values()) {
      if (s.role === 'zombie' && s.turnUntil && this.time >= s.turnUntil) this.turned(s);
      if (s.role !== 'respawning' || this.time < s.respawnAt) continue;
      s.role = 'zombie';
      if (!s.boss) s.cls = s.nextCls;
      s.life++;
      this.events.push({ t: 'respawn', id: s.id });
    }
  }

  private updateOffer(humans: number) {
    if (!this.heroOpened && humans <= HERO_WINDOW.maxAlive) {
      this.heroOpened = true;
      this.offerUntil = this.time + Math.min(HERO_WINDOW.seconds, this.timeLeft);
      const ids = this.all().filter((s) => s.role === 'human').map((s) => s.id);
      for (const id of ids) this.get(id).offer = true;
      if (flag('M8') && ids.length === V42.M8.count) for (const id of ids) this.get(id).solo = true;
      this.events.push({ t: 'offer', ids });
      if (flag('M7') && this.timeLeft > V42.M7.max) { this.cutSeconds = this.timeLeft - V42.M7.max; this.timeLeft = V42.M7.max; this.events.push({ t: 'cut', left: V42.M7.max }); }
    } else if (this.offerUntil > 0 && this.time >= this.offerUntil) {
      this.offerUntil = 0;
      for (const s of this.slots.values()) s.offer = false;
      this.events.push({ t: 'offerEnd' });
    }
  }

  /** M6: tới mốc mà chưa lây được ai thì zombie hồi chiêu nhanh hơn, tới lần lây đầu. */
  private updateStall() {
    if (!flag('M6') || this.stalled || this.infectedCount || this.elapsed < V42.M6.after - 1e-6) return;
    this.stalled = true;
    for (const s of this.slots.values()) if ((s.role === 'zombie' || s.role === 'respawning') && s.readyE > this.time) s.readyE = this.time + (s.readyE - this.time) * V42.M6.mul;
    this.events.push({ t: 'stall', on: true });
  }

  private updateSupplies() {
    for (const b of [...this.supplies]) {
      if (this.time < b.until - 1e-6) continue;   // sai số cộng dồn không được để hai đợt chồng nhau
      this.supplies.splice(this.supplies.indexOf(b), 1);
      this.events.push({ t: 'supplyGone', id: b.id, by: null });
    }
    if (this.wave < SUPPLY.at.length && this.elapsed >= SUPPLY.at[this.wave] - 1e-9) {
      this.wave++;
      const at = SUPPLY.clustered ? pickSupplyWave(this.supplyPoints, SUPPLY.perCluster, SUPPLY.perWave, this.lastWave, this.random, this.crowded) : sample(this.supplyPoints, SUPPLY.perWave, this.random);
      if (at.length < SUPPLY.perWave) console.warn(`Đại Dịch: thiếu chỗ đặt hòm đạn, vòng ${this.round} đợt ${this.wave}: ${at.length}/${SUPPLY.perWave}`);
      this.lastWave = new Set(at.map(spot));
      // Mã hòm = vòng, đợt, thứ tự 0–9: không trùng trong cả trận
      const list = at.map((p, i) => ({ id: this.round * 1000 + this.wave * 10 + i, x: p.x, y: p.y, z: p.z, until: this.time + SUPPLY.life }));
      this.supplies.push(...list);
      if (list.length) this.events.push({ t: 'supplies', list });
    }
  }

  private finish(winner: RoundWinner) {
    if (this.phase !== 'active') return;   // kết quả chỉ xác nhận một lần
    this.phase = 'result';
    this.timeLeft = INFECTION.resultSeconds;
    this.winner = winner;
    this.roundWins[winner]++;
    this.supplies = [];
    this.offerUntil = 0;
    for (const s of this.slots.values()) {
      s.offer = false;
      s.activeE = s.activeQ = 0;
      const zombie = this.isZombieSide(s), alive = s.role === 'human' || s.role === 'hero';
      this.clean(s);
      if (alive) { s.stats.survived++; this.award(s, `sv:${s.id}`, SCORE.survive); }
      if (winner === 'zombie' && zombie) this.award(s, `win:${s.id}`, flag('M11') ? V42.M11.zombieWin : SCORE.zombieWin);
      if (winner === 'human' && !zombie) { this.award(s, `win:${s.id}`, SCORE.humanWin); if (alive) this.award(s, `live:${s.id}`, SCORE.surviveWin); }
    }
    this.mvp = this.all().sort((a, b) => b.roundScore - a.roundScore || a.id - b.id)[0]?.id ?? null;
    this.events.push({ t: 'result', winner, mvp: this.mvp });
  }

  /** Xếp hạng cá nhân cả trận. */
  ranking(): number[] {
    return this.all().sort((a, b) => b.score - a.score || b.stats.infected + b.stats.zombieKills - a.stats.infected - a.stats.zombieKills || a.id - b.id).map((s) => s.id);
  }
}
