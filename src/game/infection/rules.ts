/**
 * Luật trận Đại Dịch: máy trạng thái thuần (không Three.js, không giao diện), máy chủ phòng / chơi đơn chạy.
 *
 *   Preparation (20 s) → InfectionSelection (tức thì) → ActiveRound (180 s) → RoundResult (5 s) → Preparation | MatchResult
 *
 * Vai: human → (cào) → zombie ⇄ respawning; human → hero → zombie; zombie → (Hero kết liễu) → eliminated.
 * Game gọi các hàm "xảy ra chuyện gì" (claw, zombieDown, heroDown…) trong nhịp, rồi gọi {@link InfectionRules.tick}
 * sau cùng: sát thương của nhịp cuối luôn tính trước khi xét hết giờ (đặc tả mục 3.1.6).
 */
import {
  DEFAULT_CLASS, EVOLUTION, HERO_WINDOW, HEROES, INFECTION, PICKABLE, SCORE, SUPPLY, ZOMBIES, type HeroId, type ZombieId,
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
  | { t: 'infected'; id: number; by: number | null; wasHero: boolean }
  | { t: 'turned'; id: number }
  | { t: 'serum'; id: number; by: number }
  | { t: 'evolved'; id: number; level: number }
  | { t: 'down'; id: number; by: number | null; permanent: boolean; cause: DownCause }
  | { t: 'respawn'; id: number }
  | { t: 'offer'; ids: number[] }
  | { t: 'offerEnd' }
  | { t: 'hero'; id: number; hero: HeroId }
  | { t: 'supplies'; list: Supply[] }
  | { t: 'supplyGone'; id: number; by: number | null }
  | { t: 'result'; winner: RoundWinner; mvp: number | null }
  | { t: 'over'; ranking: number[] };

export type Rand = () => number;
export interface SupplyPoint { x: number; y: number; z: number }

/** Bốc `n` phần tử khác nhau. */
export function sample<T>(list: readonly T[], n: number, random: Rand): T[] {
  const a = [...list];
  for (let i = 0; i < Math.min(n, a.length); i++) {
    const j = i + Math.floor(random() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Cấp tiến hoá theo số người đã tự lây (mục 5). */
export function levelFor(infections: number): number {
  let lv = 1;
  EVOLUTION.at.forEach((n, i) => { if (infections >= n) lv = i + 1; });
  return lv;
}
/** Máu tối đa của zombie theo chủng, cấp (Boss có trần riêng). */
export function zombieMaxHp(cls: ZombieId, level: number): number {
  const mul = cls === 'boss' ? EVOLUTION.bossHp : EVOLUTION.hp;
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
  private wave = 0;
  private supplyId = 0;
  private events: InfEvent[] = [];
  private scored = new Set<string>();

  constructor(ids: readonly number[], private random: Rand = Math.random, private supplyPoints: readonly SupplyPoint[] = [], readonly rounds: number = INFECTION.rounds) {
    if (new Set(ids).size !== ids.length || ids.length > INFECTION.players) throw new Error('Đại Dịch: tối đa 16 người, id không trùng');
    for (const id of ids) {
      this.slots.set(id, {
        id, role: 'human', boss: false, cls: DEFAULT_CLASS, nextCls: DEFAULT_CLASS, hero: null, level: 1, infections: 0, serum: true, offer: false,
        respawnAt: 0, turnUntil: 0, readyE: 0, readyQ: 0, activeE: 0, activeQ: 0, healedAt: -1e9, startedZombie: 0, startedBoss: 0, life: 0, score: 0, roundScore: 0,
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
  isZombieSide(s: InfSlot) { return s.role === 'zombie' || s.role === 'respawning' || s.role === 'eliminated'; }
  /** Giây đã qua của vòng chính. */
  get elapsed() { return this.phase === 'active' ? INFECTION.roundSeconds - this.timeLeft : 0; }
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
    return s.role === 'hero' ? HEROES[s.hero!].hp : s.role === 'human' ? INFECTION.humanHealth : zombieMaxHp(s.cls, s.level);
  }

  /** Lấy và xoá các sự kiện đang chờ. */
  drain(): InfEvent[] { const e = this.events; this.events = []; return e; }

  // ───────── Vòng ─────────

  private beginPrep() {
    this.phase = 'prep';
    this.timeLeft = INFECTION.prepSeconds;
    this.infectedCount = 0;
    this.heroOpened = false;
    this.offerUntil = 0;
    this.supplies = [];
    this.wave = 0;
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
      s.offer = false;
      s.respawnAt = s.turnUntil = s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
      s.healedAt = -1e9;
      s.life++;
      s.roundScore = 0;
    }
    this.events.push({ t: 'prep', round: this.round });
  }

  /** Hết chuẩn bị: bốc 3 người khác nhau, ưu tiên người ít mở đầu là zombie; trong đó người ít làm Boss nhất làm Boss. */
  private select() {
    const order = sample([...this.slots.values()], this.slots.size, this.random).sort((a, b) => a.startedZombie - b.startedZombie);
    const picked = order.slice(0, Math.min(INFECTION.initialZombies, this.slots.size - 1));
    const boss = [...picked].sort((a, b) => a.startedBoss - b.startedBoss)[0];
    for (const s of picked) {
      s.startedZombie++;
      s.boss = s === boss;
      if (s.boss) s.startedBoss++;
      this.makeZombie(s);
      if (!s.boss) s.turnUntil = this.time + INFECTION.turnSeconds;
    }
    this.phase = 'active';
    this.timeLeft = INFECTION.roundSeconds;
    this.events.push({ t: 'selected', boss: boss.id, zombies: picked.map((s) => s.id) });
  }

  private makeZombie(s: InfSlot) {
    s.role = 'zombie';
    s.cls = s.boss ? 'boss' : PICKABLE.includes(s.nextCls) ? s.nextCls : DEFAULT_CLASS;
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
   * Đòn cào hợp lệ của `by` trúng `victim`.
   * 'hero': trừ máu Hero (game lo số máu); 'serum': mất huyết thanh; 'infected': đã chuyển phe.
   */
  claw(by: number, victim: number): 'none' | 'hero' | 'serum' | 'infected' {
    const z = this.slots.get(by), v = this.slots.get(victim);
    if (!this.combat || !z || !v || z.role !== 'zombie' || this.turning(by)) return 'none';
    if (v.role === 'hero') return 'hero';
    if (v.role !== 'human') return 'none';
    if (v.serum) {
      v.serum = false;
      this.events.push({ t: 'serum', id: victim, by });
      return 'serum';
    }
    this.infect(z, v, false);
    return 'infected';
  }

  /** Hero hết máu vì zombie `by`: thành zombie thường, tính như một lần lây. */
  heroDown(victim: number, by: number | null) {
    const v = this.slots.get(victim);
    if (!this.combat || !v || v.role !== 'hero') return false;
    this.infect(by === null ? null : this.slots.get(by) ?? null, v, true);
    return true;
  }

  private infect(z: InfSlot | null, v: InfSlot, wasHero: boolean) {
    v.boss = false;
    this.makeZombie(v);
    v.turnUntil = this.time + INFECTION.turnSeconds;
    this.infectedCount++;
    this.events.push({ t: 'infected', id: v.id, by: z?.id ?? null, wasHero });
    if (!z || z.role !== 'zombie') return;
    z.infections++;
    z.stats.infected++;
    this.award(z, 'infect', `inf:${v.id}:${v.life}`, SCORE.infect);
    const lv = levelFor(z.infections);
    if (lv > z.level) { z.level = lv; this.events.push({ t: 'evolved', id: z.id, level: lv }); }
  }

  /**
   * Zombie hết máu. `by` = người gây đòn cuối, `cause` cận chiến (dao của người, vũ khí / kỹ năng Hero) → loại hẳn; còn lại hồi sinh sau 5 giây.
   * `helpers`: người khác đã gây đủ sát thương trong mạng này (hỗ trợ).
   */
  zombieDown(victim: number, by: number | null, cause: DownCause, helpers: readonly number[] = []): boolean {
    const v = this.slots.get(victim);
    if (!this.combat || !v || v.role !== 'zombie' || this.turning(victim)) return false;   // đã chết trong nhịp này: không xử lý hai lần
    const killer = by === null ? null : this.slots.get(by) ?? null;
    const permanent = (cause === 'hero' && killer?.role === 'hero') || (cause === 'knife' && killer?.role === 'human');
    v.role = permanent ? 'eliminated' : 'respawning';
    v.respawnAt = permanent ? 0 : this.time + INFECTION.respawnSeconds;
    v.activeE = v.activeQ = 0;
    const key = `${victim}:${v.life}`;
    if (killer && !this.isZombieSide(killer)) {
      killer.stats.zombieKills++;
      this.award(killer, 'kill', `kill:${key}`, SCORE.kill);
      if (permanent) { killer.stats.permanent++; this.award(killer, 'perm', `perm:${key}`, SCORE.permanent); }
    }
    for (const h of new Set(helpers)) {
      const a = this.slots.get(h);
      if (a && h !== by && !this.isZombieSide(a)) this.award(a, 'assist', `as:${h}:${key}`, SCORE.assist);
    }
    this.events.push({ t: 'down', id: victim, by, permanent, cause });
    return true;
  }

  private award(s: InfSlot, _kind: string, key: string, points: number) {
    if (this.scored.has(key)) return;
    this.scored.add(key);
    s.score += points;
    s.roundScore += points;
  }

  // ───────── Yêu cầu của người chơi / bot (kiểm tra ở đây, máy khách không tự quyết) ─────────

  /** Chọn chủng cho lần nhiễm / hồi sinh tới (đang biến đổi thì đổi ngay sang chủng đó). Boss không chọn được và không đổi chủng. */
  chooseClass(id: number, cls: unknown): boolean {
    const s = this.slots.get(id);
    if (!s || !PICKABLE.includes(cls as ZombieId) || s.role === 'eliminated') return false;
    s.nextCls = cls as ZombieId;
    if (this.turning(id)) this.turned(s);   // đang biến đổi mà chọn xong: hoá zombie ngay
    return true;
  }

  /** Xác nhận biến hình: chỉ người còn trong danh sách mời, trước khi hết vòng, tối đa 3 Hero. */
  chooseHero(id: number, hero: unknown): boolean {
    const s = this.slots.get(id);
    if (!s || !this.combat || s.role !== 'human' || !s.offer || this.time >= this.offerUntil) return false;
    if (hero !== 'guardian' && hero !== 'blade') return false;
    if (this.all().filter((x) => x.role === 'hero').length >= HERO_WINDOW.maxHeroes) return false;
    s.role = 'hero';
    s.hero = hero;
    s.offer = false;
    s.serum = false;
    s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
    s.life++;
    s.stats.heroTimes++;
    this.events.push({ t: 'hero', id, hero });
    return true;
  }

  /** Từ chối biến hình: giữ súng, không hỏi lại. */
  declineHero(id: number) { const s = this.slots.get(id); if (s) s.offer = false; }

  /** Dùng kỹ năng E / Q. Trả true khi dùng được (đã tính hồi chiêu); hiệu ứng do game làm. */
  useSkill(id: number, key: 'E' | 'Q'): boolean {
    const s = this.slots.get(id);
    if (!s || !this.combat || this.turning(id)) return false;
    if (s.role === 'zombie' && key === 'E') {
      if (this.time < s.readyE) return false;
      const d = ZOMBIES[s.cls];
      s.readyE = this.time + d.cooldown;
      s.activeE = this.time + d.duration;
      return true;
    }
    if (s.role === 'hero') {
      const h = HEROES[s.hero!];
      if (key === 'E') {
        if (this.time < s.readyE) return false;
        s.readyE = this.time + h.e.cooldown;
        s.activeE = this.time + h.e.hits * h.e.gap + 0.35;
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

  /** Nhặt hộp đạn: người đầu tiên lấy được, chỉ người thường. `needs` = còn thiếu đạn dự trữ. */
  takeSupply(id: number, supply: number, needs: boolean): boolean {
    const s = this.slots.get(id), i = this.supplies.findIndex((x) => x.id === supply);
    if (!s || !this.combat || s.role !== 'human' || !needs || i < 0) return false;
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
    const humans = this.survivors, zombies = this.infectedLeft;
    if (humans === 0 && zombies === 0) { this.finish('draw'); return; }
    if (humans === 0) { this.finish('zombie'); return; }
    if (zombies === 0) { this.finish('human'); return; }
    if (this.timeLeft <= 1e-9) { this.finish('human'); return; }
    this.updateOffer(humans);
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
      this.offerUntil = this.time + this.timeLeft;   // đầy thanh rồi thì hoá Hero lúc nào cũng được tới hết vòng
      const ids = this.all().filter((s) => s.role === 'human').map((s) => s.id);
      for (const id of ids) this.get(id).offer = true;
      this.events.push({ t: 'offer', ids });
    } else if (this.offerUntil > 0 && this.time >= this.offerUntil) {
      this.offerUntil = 0;
      for (const s of this.slots.values()) s.offer = false;
      this.events.push({ t: 'offerEnd' });
    }
  }

  private updateSupplies() {
    for (const b of [...this.supplies]) {
      if (this.time < b.until) continue;
      this.supplies.splice(this.supplies.indexOf(b), 1);
      this.events.push({ t: 'supplyGone', id: b.id, by: null });
    }
    if (this.wave < SUPPLY.at.length && this.elapsed >= SUPPLY.at[this.wave] - 1e-9) {
      this.wave++;
      const list = sample(this.supplyPoints, SUPPLY.perWave, this.random).map((p) => ({ id: ++this.supplyId, x: p.x, y: p.y, z: p.z, until: this.time + SUPPLY.life }));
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
      const zombie = this.isZombieSide(s);
      if (!zombie) { s.stats.survived++; this.award(s, 'survive', `sv:${s.id}`, SCORE.survive); }
      if (winner !== 'draw' && (winner === 'zombie') === zombie) this.award(s, 'win', `win:${s.id}`, SCORE.win);
    }
    this.mvp = this.all().sort((a, b) => b.roundScore - a.roundScore || a.id - b.id)[0]?.id ?? null;
    this.events.push({ t: 'result', winner, mvp: this.mvp });
  }

  /** Xếp hạng cá nhân cả trận. */
  ranking(): number[] {
    return this.all().sort((a, b) => b.score - a.score || b.stats.infected + b.stats.zombieKills - a.stats.infected - a.stats.zombieKills || a.id - b.id).map((s) => s.id);
  }
}
