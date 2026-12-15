import type { Character, Side, Team } from '../../game/character';
import type { DeathMap } from '../tactics/deathMap';
import type { MapData } from '../../world/mapData';
import type { Bot } from '../bot';
import { MEMORY, RETREAT } from '../config';
import type { DecisionLearner } from '../decisions';
import type { AttackPlay, DefendPlay } from '../learning';
import type { OpponentBook } from '../opponents';
import { TeamBrain, type BrainKind } from '../teamBrain';
import type { BotWorld, Difficulty, SiteId } from '../types';
import { PRO } from './config';
import { ProBot } from './proBot';
import { antiReadPenalty, guideWinProb, saveVerdict } from './rules';

/**
 * Não đội "pro": giữ kế hoạch vòng, chia người, mua đồ, xoay quân của não cũ; thay đổi theo cẩm nang:
 * - D2: ước lượng P(thắng vòng) theo bảng của cẩm nang (thay luật Lanchester của não cũ) — bot dùng trong D1.
 * - F2 / F-SAVE-02 / L6: save khi P < 20 % và có súng đáng giữ; không save khi P ≥ 30 % hoặc vòng quyết định.
 * - N3: không chơi một lối quá 2 vòng liền cùng phe (trừ điểm lối vừa dùng khi chọn).
 * - Q8: theo dõi pha trình diễn (1 lần mỗi hiệp).
 */
export class ProTeamBrain extends TeamBrain {
  override readonly kind: BrainKind = 'pro';
  /** P(thắng vòng) theo D2, cập nhật 2 lần/giây (ProBot đọc). */
  winProb = 0.5;
  /** Pha trình diễn Q8 đã dùng trong hiệp này. */
  showboatUsed = false;
  /** Lối chơi các vòng trước, theo phe (N3). */
  private history: Record<Side, string[]> = { attack: [], defend: [] };
  private nextProCheck = 0;
  private lastSide: Side | null = null;

  constructor(team: Team, map: MapData, decisions?: DecisionLearner, opponents?: OpponentBook, deaths?: DeathMap) {
    super(team, map, decisions, opponents, deaths);
  }

  override createBot(c: Character, difficulty: Difficulty): Bot { return new ProBot(c, difficulty, this); }

  override newRound(side: Side, bots: Bot[], player: Character | null) {
    // Đổi phe = sang hiệp mới: được trình diễn lại một lần
    if (this.lastSide !== null && side !== this.lastSide) this.showboatUsed = false;
    this.lastSide = side;
    this.winProb = 0.5;
    this.nextProCheck = 0;
    super.newRound(side, bots, player);
    const h = this.history[side];
    h.push(this.play);
    if (h.length > PRO.antiRead.memory) h.shift();
  }

  /** Lịch sử lối chơi cùng phe, không tính vòng đang chọn. */
  private past(side: Side): string[] { return this.history[side]; }

  protected override attackPrior(): Partial<Record<AttackPlay, number>> {
    const prior = super.attackPrior();
    for (const p of this.allPlays(prior)) prior[p as AttackPlay] = (prior[p as AttackPlay] ?? 0) + antiReadPenalty(p, this.past('attack'));
    return prior;
  }

  protected override defendPrior(habit: SiteId | null): Partial<Record<DefendPlay, number>> {
    const prior = super.defendPrior(habit);
    for (const p of this.allPlays(prior)) prior[p as DefendPlay] = (prior[p as DefendPlay] ?? 0) + antiReadPenalty(p, this.past('defend'));
    return prior;
  }

  /** Các lối cần xét trừ điểm: lối đã có điểm cộng + lối đã chơi gần đây. */
  private allPlays(prior: object): string[] {
    return [...new Set([...Object.keys(prior), ...this.history[this.side]])];
  }

  override update(w: BotWorld, bots: Bot[], player: Character | null) {
    super.update(w, bots, player);
    if (w.phase !== 'live' || w.time < this.nextProCheck) return;
    this.nextProCheck = w.time + 0.5;
    const alive = bots.filter((b) => b.c.alive);
    this.winProb = this.estimate(w, alive);
    this.checkSave(w, alive);
  }

  /** D2 chỉ từ thông tin hợp lệ: số người sống (HUD), bom (HUD), súng địch đội đã thấy, tin vị trí trên bảng chung. */
  private estimate(w: BotWorld, alive: Bot[]): number {
    const t = w.time;
    const mine = w.chars.filter((c) => c.alive && c.team === this.team);
    const foes = w.chars.filter((c) => c.alive && c.team !== this.team);
    const gun = (c: Character) => c.slots.primary?.def.price ?? c.slots.secondary?.def.price ?? 0;
    const myGun = mine.length ? mine.reduce((s, c) => s + gun(c), 0) / mine.length : 0;
    // Súng địch: chỉ những người đội đã tận mắt thấy trong vòng; chưa thấy ai thì coi như ngang mình
    const seen = foes.filter((c) => this.observedPrices.has(c.id));
    const enemyGun = seen.length ? seen.reduce((s, c) => s + this.observedPrices.get(c.id)!, 0) / seen.length : myGun;
    const planted = w.bomb.state === 'planted';
    let defuseNeed = 10;
    if (this.side === 'defend' && planted && alive.length) {
      const bomb = w.bomb.pos;
      defuseNeed = Math.min(...alive.map((b) => (b.c.kit ? 5 : 10) + b.c.pos.distanceTo(bomb) / MEMORY.runSpeed + 1));
    }
    let known = 0;
    for (const [id] of this.memory.live(t, 0.25)) if (foes.some((f) => f.id === id)) known++;
    const hurt = mine.filter((c) => t - c.lastHurtTime < 2).length;
    const nades = mine.reduce((s, c) => s + c.grenades.length, 0);
    return guideWinProb({
      side: this.side,
      my: mine.length,
      enemy: foes.length,
      timeLeft: w.timeLeft,
      planted,
      bombTimeLeft: w.bombTimeLeft,
      defuseNeed,
      // Công không biết Thủ có kit không: coi như có (không đoán bừa có lợi cho mình)
      defKit: this.side === 'defend' ? mine.some((c) => c.kit) : true,
      myGun,
      enemyGun,
      // Utility: so số lựu còn trong tay với mức đầy đủ (2 quả mỗi người) — dương khi đội còn nhiều
      utilEdge: nades - mine.length * 2,
      infoEdge: known - hurt,
    });
  }

  /** F2: P < 20 % và có súng đáng giữ → người cầm súng đắt rút về giữ súng. Có người thật trong đội thì không tự save. */
  private checkSave(w: BotWorld, alive: Bot[]) {
    if (this.saving || !alive.length || w.roundElapsed < PRO.save.notBefore) return;
    if (w.chars.some((c) => c.human && c.alive && c.team === this.team)) return;
    // Còn một mình và chưa đặt bom (Công): clutch, không save (không còn ai để giữ kinh tế cho)
    if (alive.length === 1 && this.side === 'attack' && !this.planted) return;
    // Súng đáng giữ: cùng ngưỡng với người sẽ thật sự rút (startSave) — không thì đội "save" mà không ai rút
    const valuable = alive.some((b) => (b.c.slots.primary?.def.price ?? 0) > RETREAT.saveMinPrice);
    if (saveVerdict(this.winProb, valuable, this.keyRound, 'play') !== 'save') return;
    const my = alive.length, foe = w.chars.filter((c) => c.alive && c.team !== this.team).length;
    const spots = this.side === 'attack' ? this.map.spawns.attack : this.map.spawns.defend;
    this.startSave(alive, spots, `${my} versus ${foe}, ${Math.round(this.winProb * 100)}% — saving guns!`);
  }
}
