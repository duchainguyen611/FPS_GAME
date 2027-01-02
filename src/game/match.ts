import type { Side, Team } from './character';
import { MAX_PLAYERS, TDM, tdmWinner } from './teamDeathmatch';

/** Bậc tiền thua sau khi thua vòng súng lục (bậc 2 = $1.900). */
export const ECON_PISTOL_LOSS_STEP = 2;

export type Phase = 'freeze' | 'live' | 'end' | 'over';
export type RoundReason = 'elimination' | 'time' | 'bomb' | 'defuse';

export const RULES = {
  roundsToWin: 13,
  halfRounds: 12,
  /** Hiệp phụ (khi hòa 12–12): hai đội đổi phe sau mỗi vòng, phải thắng cách 2 vòng. */
  otHalfRounds: 1,
  otMoney: 10000,
  freezeTime: 15,     // thời gian mua đồ đứng yên
  buyTime: 0,         // còn được mua thêm bao lâu sau khi vào vòng: 0 = bắt đầu di chuyển là hết mua (mọi vòng)
  roundTime: 115,     // 1:55
  bombTime: 40,
  plantTime: 3,
  defuseTime: 10,
  defuseKitTime: 5,
  endTime: 5,
};

/** Sức nổ của bom: sát thương = damage · exp(−d² / 2σ²) theo khoảng cách d (m). */
export const BOMB_BLAST = { damage: 500, sigma: 13 };
/** Tử chiến: khẩu chính bot tự chọn lần đầu, phần lớn là súng mới (`pickBotGun`). Người chơi tự mua, mới vào chỉ có súng lục. */
export const DM_BOT_GUNS = ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'aug', 'sg553', 'mp9', 'ump45', 'p90', 'awp', 'xm1014',
  'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70', 'kriss', 'kriss_mk5', 'kriss_dual', 'thompson', 'rpk', 'm240b', 'm240_tesla', 'gatling',
  'kar98k', 'vsk94', 'm200', 'barrett'] as const;
/**
 * Tử chiến / Vua súng: 16 người = 8 đặc nhiệm + 8 khủng bố, mỗi người một bộ đồ khác nhau (roster.ts). Vẫn là đấu đơn.
 * `perOutfit` là số người theo bộ đồ phe (phe nào mặc cảnh sát tùy bên Thủ/Công của trận).
 */
export const DEATHMATCH = { playerCount: MAX_PLAYERS.dm, perOutfit: { police: 8, thief: 8 }, duration: 600, respawn: 2, spawnProtection: 1, countdown: 5 };

export function areOpponents(a: { id: number; team: Team }, b: { id: number; team: Team }, deathmatch = false) {
  return a.id !== b.id && (deathmatch || a.team !== b.team);
}

/** Số bốc thăm 0..1 của một người trong trận có hạt giống `seed`: máy nào tính cũng ra như nhau, không đổi giữa trận. */
export function tieDraw(seed: number, id: number): number {
  let t = (Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) + Math.imul(id + 1, 0x6d2b79f5)) | 0;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
}

/**
 * Xếp hạng Tử chiến, Vua súng (bảng Tab) và trong từng đội của Đấu đội (người dùng 2026-12-25): mạng hạ nhiều hơn → chết ít hơn →
 * sát thương nhiều hơn → bốc thăm theo hạt giống của trận. Không ai đồng hạng.
 */
export function deathmatchStandings<T extends { id: number; kills: number; deaths: number; damageDealt: number }>(players: readonly T[], seed = 0) {
  // Sát thương làm tròn như khi gửi qua mạng, để máy khách và chủ phòng ra cùng thứ tự
  return [...players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths || Math.round(b.damageDealt) - Math.round(a.damageDealt)
    || tieDraw(seed, a.id) - tieDraw(seed, b.id) || a.id - b.id).map((player, i) => ({ player, rank: i + 1 }));
}

export interface RoundEnd { winner: Team; reason: RoundReason; winnerSide: Side; bombPlanted: boolean }

/** Luật trận: vòng, đồng hồ, bom, tỉ số, đổi phe, chuỗi thua (logic thuần, kiểm thử được). */
export class Match {
  round = 1;
  score: Record<Team, number> = { blue: 0, orange: 0 };
  phase: Phase = 'freeze';
  timeLeft = RULES.freezeTime;
  roundElapsed = 0;
  sideOf: Record<Team, Side>;
  lastRound: RoundEnd | null = null;
  matchWinner: Team | null = null;
  history: RoundEnd[] = [];
  bombPlanted = false;
  bombTimeLeft = 0;
  /**
   * Đặt lõi online mà một đội không có ai (chủ phòng bỏ hết bot để đi xem map): đội trống. Vòng không tính giờ và không xử đội đó
   * bị hạ hết; người chơi chết, lõi nổ hay gỡ xong thì vẫn sang vòng mới. Xem {@link noteEmptyTeam}.
   */
  emptyTeam: Team | null = null;
  /** Hạt giống bốc thăm hạng khi bằng nhau mọi mặt; chủ phòng và máy khách dùng chung. */
  tieSeed = 0;
  /** Số vòng thua liên tiếp của mỗi đội (tính tiền thua). */
  /** Bậc tiền thua (0–5): thua +1, thắng −1 (kiểu CS:GO), về 0 khi đổi phe / hiệp phụ. */
  lossStreak: Record<Team, number> = { blue: 0, orange: 0 };

  /**
   * deathmatch: chế độ hồi sinh, một đồng hồ 10 phút, không có bom (Tử chiến, Vua súng, Đấu đội).
   * infection: Đại Dịch — đồng hồ và vòng do InfectionMode chạy rồi ghi sang đây (infection/mode.ts).
   * coop: Vực Đá Thức Giấc — năm người chống quái, tiến trình do VucDaMode chạy (vucDa/mode.ts).
   * teams: Đấu đội — tính điểm theo đội, chỉ người khác đội mới là địch.
   */
  constructor(blueSide: Side, readonly practice = false, readonly deathmatch = false, readonly teams = false, readonly infection = false, readonly coop = false) {
    this.sideOf = { blue: blueSide, orange: blueSide === 'attack' ? 'defend' : 'attack' };
    if (practice) { this.phase = 'live'; this.timeLeft = 0; }
    if (infection || coop) { this.phase = 'live'; this.timeLeft = 0; return; }
    // Tử chiến: đứng yên đếm ngược DEATHMATCH.countdown giây rồi mới bắt đầu 10 phút
    if (deathmatch) { this.phase = 'freeze'; this.timeLeft = teams ? TDM.countdownSeconds : DEATHMATCH.countdown; }
  }

  /** Ai cũng là địch của nhau (Tử chiến, Vua súng). */
  get ffa() { return this.deathmatch && !this.teams && !this.infection && !this.coop; }
  /** Thời lượng trận của chế độ hồi sinh (giây). */
  get duration() { return this.teams ? TDM.durationSeconds : DEATHMATCH.duration; }

  /** Gọi một lần khi đã đủ người vào trận (người rời giữa trận có bot thay nên đội không thành trống). */
  noteEmptyTeam(players: readonly { team: Team }[]) {
    const plain = !this.practice && !this.deathmatch && !this.infection && !this.coop;
    this.emptyTeam = plain ? (['blue', 'orange'] as Team[]).find((t) => !players.some((p) => p.team === t)) ?? null : null;
  }

  /** Vòng đang chạy mà không tính giờ (đội kia trống). */
  get untimed() { return this.emptyTeam !== null && this.phase === 'live'; }

  teamOnSide(side: Side): Team { return this.sideOf.blue === side ? 'blue' : 'orange'; }

  /** Vòng súng lục: vòng đầu mỗi hiệp. */
  get pistolRound() { return this.round === 1 || this.round === RULES.halfRounds + 1; }

  /** Hết vòng này hai đội đổi phe (vòng cuối hiệp một, hoặc vòng cuối một hiệp phụ). */
  get lastRoundBeforeSwitch() {
    const H = RULES.halfRounds, ot = this.round - H * 2;
    return this.round === H || (ot > 0 && ot % RULES.otHalfRounds === 0);
  }

  /** Đang đá hiệp phụ (sau vòng 24 khi hòa 12–12). */
  get overtime() { return this.round > RULES.halfRounds * 2; }

  /** Tỉ số a (đội mình) – b (đối thủ) đã đủ thắng trận chưa. */
  static wins(a: number, b: number) {
    const R = RULES.roundsToWin;
    // Giờ chính: 13 vòng khi đối thủ chưa tới 12. Hòa 12–12 → hiệp phụ: cần ≥ 14 và hơn 2 vòng.
    return (a >= R && b <= R - 2) || (a >= R + 1 && a - b >= 2);
  }

  /** Thắng thêm 1 vòng nữa là đội này thắng trận. */
  isMatchPoint(team: Team) {
    const other: Team = team === 'blue' ? 'orange' : 'blue';
    return Match.wins(this.score[team] + 1, this.score[other]);
  }

  /** Còn trong thời gian mua đồ không. */
  get canBuy() { return (this.deathmatch && this.phase !== 'over') || this.phase === 'freeze' || (this.phase === 'live' && this.roundElapsed < RULES.buyTime); }

  /**
   * Tiến đồng hồ. alive = số người còn sống của mỗi đội.
   * Trả về sự kiện: 'live', 'roundEnd', 'nextRound', 'sidesSwitched', 'overtime', 'matchOver'.
   */
  tick(dt: number, alive: Record<Team, number>): string[] {
    const ev: string[] = [];
    if (this.practice || this.infection || this.coop || this.phase === 'over') return ev;
    if (!this.untimed) this.timeLeft -= dt;
    if (this.deathmatch) {
      if (this.phase === 'freeze') {
        if (this.timeLeft > 0) return ev;
        this.phase = 'live';
        this.timeLeft = this.duration;
        this.roundElapsed = 0;
        return ['live'];
      }
      this.roundElapsed = Math.min(this.duration, this.roundElapsed + dt);
      if (this.timeLeft > 0) return ev;
      this.timeLeft = 0;
      this.phase = 'over';
      if (this.teams) this.matchWinner = tdmWinner(this.score);   // bằng điểm: null = hòa
      return ['matchOver'];
    }
    if (this.phase === 'live') {
      this.roundElapsed += dt;
      const att = this.teamOnSide('attack'), def = this.teamOnSide('defend');
      const wiped = (t: Team) => alive[t] === 0 && t !== this.emptyTeam;
      if (this.bombPlanted) {
        // Bom đã đặt: phe Tấn công chết hết vẫn chưa thắng — Phòng thủ phải gỡ bom
        this.bombTimeLeft -= dt;
        if (this.bombTimeLeft <= 0) this.endRound(att, 'bomb', ev);
        else if (wiped(def)) this.endRound(att, 'elimination', ev);
      } else if (wiped(att)) this.endRound(def, 'elimination', ev);
      else if (wiped(def)) this.endRound(att, 'elimination', ev);
      else if (this.timeLeft <= 0) this.endRound(def, 'time', ev);
    } else if (this.phase === 'freeze' && this.timeLeft <= 0) {
      this.phase = 'live';
      this.timeLeft = RULES.roundTime;
      this.roundElapsed = 0;
      ev.push('live');
    } else if (this.phase === 'end' && this.timeLeft <= 0) {
      if (this.matchWinner) { this.phase = 'over'; ev.push('matchOver'); }
      else {
        const H = RULES.halfRounds, ot = this.round - H * 2;
        if (ot === 0) {
          // Hết 24 vòng hòa 12–12 → vào hiệp phụ (giữ phe, tiền đặt lại)
          this.lossStreak = { blue: 0, orange: 0 };
          ev.push('overtime');
        } else if (this.round === H || (ot > 0 && ot % RULES.otHalfRounds === 0)) {
          this.sideOf = { blue: this.sideOf.orange, orange: this.sideOf.blue };
          this.lossStreak = { blue: 0, orange: 0 };
          ev.push('sidesSwitched');
        }
        this.round++;
        this.phase = 'freeze';
        this.timeLeft = RULES.freezeTime;
        this.roundElapsed = 0;
        this.bombPlanted = false;
        this.bombTimeLeft = 0;
        ev.push('nextRound');
      }
    }
    return ev;
  }

  /** Bom vừa được đặt xong. */
  plant(): boolean {
    if (this.deathmatch || this.phase !== 'live' || this.bombPlanted) return false;
    this.bombPlanted = true;
    this.bombTimeLeft = RULES.bombTime;
    return true;
  }

  /** Phe Phòng thủ gỡ bom xong. */
  defuse(ev: string[] = []): boolean {
    if (this.phase !== 'live' || !this.bombPlanted) return false;
    this.endRound(this.teamOnSide('defend'), 'defuse', ev);
    return true;
  }

  endRound(winner: Team, reason: RoundReason, ev: string[]) {
    const loser: Team = winner === 'blue' ? 'orange' : 'blue';
    this.score[winner]++;
    // Như CS:GO: thắng chỉ hạ bậc tiền thua 1 nấc (không về 0); bậc cao nhất là 5 ($3400)
    this.lossStreak[winner] = Math.max(0, this.lossStreak[winner] - 1);
    this.lossStreak[loser] = Math.min(5, this.lossStreak[loser] + 1);
    // Thua vòng súng lục: nhảy thẳng lên bậc 2 ($1.900) — Setup Cong Thu.md mục 7a (người dùng 2026-12-20)
    if (this.pistolRound) this.lossStreak[loser] = Math.max(this.lossStreak[loser], ECON_PISTOL_LOSS_STEP);
    this.lastRound = { winner, reason, winnerSide: this.sideOf[winner], bombPlanted: this.bombPlanted };
    this.history.push(this.lastRound);
    this.phase = 'end';
    this.timeLeft = RULES.endTime;
    if (Match.wins(this.score[winner], this.score[loser])) this.matchWinner = winner;
    ev.push('roundEnd');
  }
}
