import { NavGrid } from '../world/nav';
import { Vector3 } from 'three';
import { clamp, DEG, gauss, pitchTo, rand, wrapAngle, yawTo } from '../core/math';
import { headCenterY, type Character } from '../game/character';
import type { GroundItem } from '../game/items';
import { patternAt, type GrenadeId } from '../game/weapons';
import { lineOfSight } from '../world/collision';
import type { P, SiteId } from '../world/mapData';
import { BOMB_CLOSE_IN, CALM_LOOK, CARRIER, COURAGE, DEATH_MAP, DECISION_LEARN, DUEL, FLASH_READ, HIDDEN_PLANT, LINEUPS, QUIET, REACTION, RETREAT, SMOKE_SPRAY, LANE_SPLIT, SNIPER_THREAT, STAR, SURVIVAL, THINK_SPREAD, ESCAPE_PICK, VISION, WITNESS } from './config';
import type { DecisionCtx, DecisionKind, DecisionLearner } from './decisions';

/** Bật để in ra console mỗi lần bot chọn khác luật sẵn có (window.__botDecisions = true trong DevTools cũng được). */
export const DEBUG_DECISIONS = { get on() { return !!(globalThis as { __botDecisions?: boolean }).__botDecisions; } };
import type { Lineup } from './lineups';
import { awarenessRate, sampleReaction } from './perception/awareness';
import { hear } from './perception/hearing';
import { seeEnemy, type SightResult } from './perception/vision';
import { AngleChecker } from './tactics/angleCheck';
import { pickHiddenPlant } from './tactics/hiddenPlant';
import { pursuitPoint } from './tactics/pathFollow';
import { bombSafeRadius, defuseNeed, shouldEscape } from './tactics/bombEscape';
import { duelScore, duelVerdict, gunEdge, type DuelInput, type DuelVerdict } from './tactics/duelScore';
import { estimateWinProb, fallbackReason, localForceRatio, type ForceUnit } from './tactics/forceRatio';
import { notePlay, starBonus, type StarCtx, type StarProfile } from './star';
import { nadeSafe, type Mate } from './tactics/nadeSafety';
import type { Assignment, TeamBrain } from './teamBrain';
import { areOpponents } from '../game/match';
import { TDM } from '../game/teamDeathmatch';
import { DIFFICULTY, isFfa, type BotWorld, type Difficulty, type DiffParams } from './types';
import { solveThrow, THROW, type ThrowSolution } from './utility';
import { rollTraits, type Personality } from './personality';
import { tacticalMapFor } from './world/tacticalMap';

/** Thời gian tối thiểu bot chờ sau khi thấy người chơi rồi mới được bắn (giây). */
export const PLAYER_REACT_MIN = 0.5;

type State = 'idle' | 'move' | 'hold' | 'engage' | 'search' | 'plant' | 'defuse' | 'throw';

/** Vai trò trong đội: mở đường, yểm trợ (khói/chớp), bắn tỉa, đánh lén (đi đường vòng), linh hoạt. */
export type Role = 'entry' | 'support' | 'sniper' | 'lurker' | 'flex';

export const ROLE_NAME: Record<Role, string> = { entry: 'mở đường', support: 'yểm trợ', sniper: 'bắn tỉa', lurker: 'đánh lén', flex: 'linh hoạt' };

/** Một lần ném lựu: chờ tới khi ném được từ chỗ đang đứng thì dừng lại, ngắm, ném. */
interface ThrowJob {
  type: GrenadeId;
  target: Vector3;
  until: number;
  say?: string;
  sol: ThrowSolution | null;
  still: boolean;     // đã tính lại khi đứng yên
  nextTry: number;
  /** Ném gấp (khói để rút lui): ném cả khi đang đấu súng. */
  urgent?: boolean;
  /** Ném theo điểm ném sinh sẵn: đi tới chỗ đứng rồi ném đúng thông số (§8.2). */
  lineup?: Lineup;
  /** Gỡ lỗi: vì sao bỏ chỗ đứng của điểm ném (đi không tới / đang giao tranh / chỗ đứng lộ). */
  dropWhy?: 'path' | 'fight' | 'exposed';
  /** Không ném trước lúc này (chớp canh giờ nổ đúng lúc đồng đội xông vào). */
  notBefore?: number;
  /** Đang đọ súng mà đứng giữa trống: chỗ nấp gần đó sẽ chạy vào rồi mới ném. */
  cover?: P;
  /** Lần tìm chỗ nấp kế tiếp (tìm không ra thì hoãn ném, thử lại sau). */
  nextCover?: number;
}

/** Vừa đọ súng trong khoảng này (giây) thì coi như đang giao tranh: không đứng giữa trống mà ném lựu. */
const NADE_FIGHT_HOT = 3;

export interface Traits {
  aggression: number; // liều lĩnh
  patience: number;   // kiên nhẫn
  aim: number;        // tay ngắm
  teamwork: number;   // làm việc nhóm: báo nhanh, bắn trả sát sao
}

const _eye = new Vector3();
const _feet = new Vector3();
/** Tối đa 1 lần tính đường ném mỗi tick (cả 9 bot) để không bị khựng hình. */
let lastSolveTick = -1;
const _tp = new Vector3();
const _tp2 = new Vector3();
const _sa = new Vector3();
const _sb = new Vector3();

/**
 * Tầng cá nhân của bot: nhìn (nón 100° + tia dò), nghe, nhớ, tìm đường,
 * ngắm không hoàn hảo, phản xạ dao động, dừng lại để bắn, bắn theo loạt.
 */
/** Chiếm lại khu khi ít người hơn: đi bộ khi cách bom dưới radius m, còn đủ giờ (đi bộ walkSpeed m/s + gỡ bom + spare giây); vừa nổ súng trong revealed giây thì chạy. */
const RETAKE_QUIET = { radius: 35, walkSpeed: 2.5, spare: 4, revealed: 10 };
/** Bot đi nhặt AWP của đồng đội đã ngã trong bán kính này (m). */
const AWP_SAVE_DIST = 60;

export class Bot {
  state: State = 'idle';
  d: DiffParams;
  traits: Traits;
  /** Tính cách (personality.ts): đặt khoảng chỉ số và độ ham ném lựu. */
  personality: Personality;
  private path: P[] = [];
  private pathIdx = 0;
  private pathGoal: P | null = null;
  private lastRepath = -10;
  private nextThink = 0;
  private stage = 0; // 0: đi theo route, 1: tới đích, 2: đi săn
  private routeIdx = 0;
  private arrivedAt = 0;

  target: Character | null = null;
  protected targetSeenAt = 0;
  protected lastSeenPos = new Vector3();
  private reactAt = 0;
  private aimHead = false;
  private errYaw = 0;
  private errPitch = 0;
  private jitYaw = 0;
  private jitPitch = 0;
  private stopToShoot = false;
  private burst = 0;
  private burstMax = 30;
  private burstPauseUntil = 0;
  private strafeDir = 1;
  private strafeUntil = 0;
  private anchored = false;

  private lookYaw = 0;
  private lookPitch = 0;
  private attention: Vector3 | null = null;
  private attentionUntil = 0;
  private lastSoundCheck = 0;
  private noisePriority = 0;
  private noiseAt = -10;
  private holdLooks: number[] = [];
  private holdLookIdx = 0;
  private nextHoldLook = 0;
  private stuckTime = 0;
  private progressAt = 0;
  private progressPos = new Vector3();
  private escapeDir = 1;
  private blocked: { x: number; z: number; until: number } | null = null;
  private sidestep: { x: number; z: number; until: number } | null = null;
  /** Chỗ đứng lúc tìm đường (đầu đoạn đầu tiên của đường đi). */
  private pathStart = { x: 0, z: 0 };
  private jumpNext = false;
  private fetchItem: GroundItem | null = null;
  private nextItemScan = 0;
  private quietSince = 0;
  private sneak = false;
  /** Đang bước nốt lại sát quả bom để gỡ: đi thẳng tới đây (chọn lại mỗi lần nghĩ), và hạn chót phải thôi bước mà gỡ. */
  private closeIn: { x: number; z: number } | null = null;
  private closeInUntil = -Infinity;

  role: Role = 'flex';
  /** Kỹ năng ngôi sao (Phần Q) — TeamBrain chia khi bot vào trận. */
  star: StarProfile | null = null;
  /** Pha ngôi sao đang chờ kết quả tới lúc này (0: không có). */
  private starPlayUntil = 0;
  /** Trong vòng: số pha ngôi sao thành công / thất bại, sát thương lúc đầu vòng, đã từng phải clutch chưa. */
  starWins = 0;
  starFails = 0;
  dmgAtStart = 0;
  wasClutch = false;
  /** Chỉ nhớ vị trí ước lượng và thời điểm, không biết danh tính từ âm thanh. */
  private heardReload: { pos: Vector3; time: number } | null = null;
  /** Đã tới điểm tập kết, chờ cả đội ập vào. */
  atStaging = false;
  private goJitter = 0;
  private jobs: ThrowJob[] = [];
  private nextNade = 0;
  private dodgeUntil = 0;
  /** Đang quay khỏi quả chớp (hoặc lựu mồi) của ĐỊCH: quay cả khi đang đấu súng. */
  private dodgeEnemy = false;
  /** Quả chớp địch đã xét (mỗi quả một lần). */
  private readFlashes = new WeakSet<object>();
  private dodgeFrom = new Vector3();
  private fakeDefuse = 0;  // 0: chưa, 1: đang giả gỡ, 2: xong
  private fakeEnd = 0;
  private resumeAt = 0;
  private retakeFlash = false;
  private retakeSmoke = false;
  private postPlantNade = false;
  /** Công xả vào khói phủ bom: còn xả tới lúc này, ngắm quanh điểm sprayAt (bom). */
  private sprayUntil = 0;
  private sprayAt = new Vector3();
  /** Xả liên tục (nghe tiếng gỡ) hay bắn thăm dò từng phát (chỉ đoán theo thói quen Thủ). */
  private sprayHard = false;
  private sprayNextTap = 0;
  /** Đã hỏi bộ học cho đám khói này chưa, và nó chọn xả hay không. */
  private sprayAsked = false;
  private sprayChoice = false;
  private peekNext = 0;
  private peekUntil = 0;
  private peekDir = 1;
  /** Lần cuối tâm nằm trong người địch (đủ chuẩn để bắn). */
  private aimOnAt = -10;

  // Phòng thủ: ra sớm, đổi chỗ, canh cùng người chơi, khói rút lui
  private contact = false;          // vòng này đã chạm trán địch
  private earlyDone = false;
  protected repositionAt = Infinity;  // lúc đổi sang điểm đứng khác
  protected exposed = false;          // vừa lộ vị trí sau giao tranh → đổi chỗ ngay cả khi địch còn gần
  private guardSpot: P | null = null;
  private guardSide = 1;
  private guardNext = 0;
  private fallbackUntil = 0;
  /** Chạy khỏi bom sắp nổ: điểm an toàn, quãng đường chạy (m), đã quyết định chạy chưa. */
  private escapeGoal: P | null = null;
  private escapeDist = 0;
  private escaping = false;
  private nextEscapeCheck = 0;
  private nextEscapePick = 0;
  private fallbackGoal: P | null = null;
  private support: { caller: Character; goal: P; threat: Vector3; until: number } | null = null;
  private fallbackFrom = new Vector3();
  private fallbacks = 0;
  private nextFallbackCheck = 0;

  // Nhận thức: mức "đã để ý" từng địch (0..1) — chỉ phát hiện khi đạt 1 (§3.1)
  private aware = new Map<number, number>();
  /** Góc lệch (độ) lúc bắt đầu thoáng thấy từng địch — để biết có thật sự "ngắm sẵn" không. */
  private glimpseOff = new Map<number, number>();
  private lastThinkT = 0;
  private lastHurtSeen = -10;
  /** Lúc nghe tiếng gỡ bom gần nhất (phe Tấn công sau khi đặt bom). */
  private heardDefuseAt = -10;
  /** Kiểm tra góc khi di chuyển (§7.2). */
  private angles = new AngleChecker();
  private angleAim: { x: number; y: number; z: number; slice: boolean } | null = null;
  /** Lý do rút lui hiện tại (để nói và gỡ lỗi). */
  retreatR = Infinity;
  difficulty: Difficulty;
  readonly decisions: DecisionLearner;
  private confidence = 0;
  private pressure = 0;

  roundMood(won: boolean) {
    this.confidence = clamp(this.confidence * 0.65 + (won ? 0.12 : -0.12), -0.3, 0.3);
  }

  constructor(public c: Character, difficulty: Difficulty, public brain: TeamBrain) {
    this.d = DIFFICULTY[difficulty];
    this.difficulty = difficulty;
    this.decisions = brain.decisions.forBot(c.team, c.name);
    this.personality = brain.personalities.next();
    this.traits = rollTraits(this.personality, COURAGE.aggressionMin);
    c.persona = this.personality.label;
  }

  /** Xác suất dùng lựu: theo độ khó, nhân hệ số tính cách. */
  get utility() { return Math.min(1, this.d.utility * this.personality.utilityMul); }

  setDifficulty(difficulty: Difficulty) { this.d = DIFFICULTY[difficulty]; this.difficulty = difficulty; }

  newRound() {
    this.decisions.newRound();
    this.state = 'idle';
    this.pressure = 0;
    this.stuckTime = 0;
    this.progressAt = 0;
    this.escapeDir = this.c.id % 2 ? 1 : -1;
    this.blocked = null;
    this.noiseAt = -10;
    this.noisePriority = 0;
    this.sidestep = null;
    this.deathSpotsDone.clear();
    this.target = null;
    this.path = [];
    this.pathGoal = null;
    this.stage = 0;
    this.routeIdx = 0;
    this.attention = null;
    this.calmUntil = this.urgentUntil = 0;
    this.witnessStopUntil = this.witnessTurnUntil = this.witnessReactUntil = 0;
    this.witnessKiller = -1;
    this.holdLooks = [];
    this.burst = 0;
    this.burstPauseUntil = 0;
    this.nextThink = -1;   // đầu vòng: chọn lúc nghĩ đầu tiên lệch ngẫu nhiên (THINK_SPREAD.startSpread)
    this.lookYaw = this.calmYaw = this.c.yaw;
    this.lookPitch = 0;
    this.fetchItem = null;
    this.nextItemScan = 0;
    this.atStaging = false;
    this.goJitter = Math.random() * 0.6;
    this.jobs = [];
    this.nextNade = 0;
    this.dodgeUntil = 0;
    this.dodgeEnemy = false;
    this.fakeDefuse = 0;
    this.resumeAt = 0;
    this.closeIn = null;
    this.closeInUntil = -Infinity;
    this.retakeFlash = false;
    this.retakeSmoke = false;
    this.postPlantNade = false;
    this.sprayUntil = 0;
    this.sprayAsked = false;
    this.sprayChoice = false;
    this.contact = false;
    this.earlyDone = false;
    this.repositionAt = Infinity;
    this.exposed = false;
    this.guardSpot = null;
    this.guardSide = Math.random() < 0.5 ? -1 : 1;
    this.guardNext = 0;
    this.fallbackUntil = 0;
    this.fallbackGoal = null;
    this.support = null;
    this.fallbacks = 0;
    this.nextFallbackCheck = 0;
    this.escapeGoal = null;
    this.escapeDist = 0;
    this.escaping = false;
    this.nextEscapeCheck = 0;
    this.nextEscapePick = 0;
    this.aware.clear();
    this.glimpseOff.clear();
    this.lastThinkT = 0;
    this.lastHurtSeen = this.c.lastHurtTime;
    this.heardDefuseAt = -10;
    this.angles.reset(0);
    this.angleAim = null;
    this.retreatR = Infinity;
    this.aimOnAt = -10;
    this.tradeAt = -10;
    this.starPlayUntil = 0;
    this.starWins = 0;
    this.starFails = 0;
    this.dmgAtStart = this.c.damageDealt;
    this.wasClutch = false;
    this.heardReload = null;
  }

  // ───────────────────────── Lựu đạn ─────────────────────────

  /** Còn quả lựu loại này chưa được giao ném. */
  hasNade(type: GrenadeId) {
    return this.c.grenades.filter((g) => g === type).length > this.jobs.filter((j) => j.type === type).length;
  }

  get busyThrowing() { return this.jobs.length > 0; }

  /** Nhận việc ném lựu tới target (trước thời điểm until). */
  queueThrow(type: GrenadeId, target: Vector3, until: number, say?: string, urgent = false): boolean {
    if (urgent) this.jobs = [];
    if (!this.hasNade(type) || this.jobs.length >= 2) return false;
    this.jobs.push({ type, target: target.clone(), until, say, sol: null, still: false, nextTry: 0, urgent });
    return true;
  }

  /** Nhận việc ném theo điểm ném sinh sẵn: đi tới chỗ đứng của điểm ném rồi ném. */
  queueLineup(l: Lineup, until: number, say?: string, notBefore?: number): boolean {
    if (!this.hasNade(l.type) || this.jobs.length >= 2) return false;
    this.jobs.push({ type: l.type, target: new Vector3(l.land.x, l.land.y, l.land.z), until, say, sol: null, still: false, nextTry: 0, lineup: l, notBefore });
    return true;
  }

  /** Điểm ném đang dùng (cho lớp gỡ lỗi). */
  get currentLineup(): Lineup | null { return this.jobs[0]?.lineup ?? null; }

  /** Đứng đúng chỗ của điểm ném: gần trên mặt đất và cùng tầng (dưới ban công không phải trên ban công). */
  private atLineupSpot(l: Lineup): boolean {
    const c = this.c;
    return Math.hypot(c.pos.x - l.from.x, c.pos.z - l.from.z) <= LINEUPS.standTol && Math.abs(c.pos.y - (l.from.y ?? 0)) < 0.6;
  }

  /** Tính cách ném từ chỗ đứng hiện tại, cộng sai số tay theo độ khó. */
  private solveJob(w: BotWorld, job: ThrowJob): ThrowSolution | null {
    const c = this.c;
    c.eye(_eye);
    const l = job.lineup;
    // Đứng đúng chỗ của điểm ném: dùng thông số sẵn (vẫn có sai số tay)
    const atLineup = !!l && this.atLineupSpot(l);
    const sol = l && atLineup
      ? { yaw: l.yaw, pitch: l.pitch, strength: l.strength, land: { ...l.land }, err: 0, time: l.flightTime }
      : solveThrow(w.boxes, { x: _eye.x, y: c.pos.y + 1.65, z: _eye.z }, job.target, job.type);
    if (!sol) return null;
    // Ném theo điểm ném đã thuộc (ngắm theo mốc) chuẩn hơn hẳn ném ước lượng
    const k = atLineup ? LINEUPS.handErrScale : 1;
    const e = this.d.throwErr * (1.3 - this.traits.aim * 0.6) * DEG * k;
    sol.yaw += gauss() * e;
    sol.pitch += gauss() * e * 0.7;
    sol.strength = clamp(sol.strength * (1 + gauss() * this.d.throwErr * 0.01 * k), 0, 1);
    return sol;
  }

  /** Xử lý việc ném lựu. Trả về true nếu bot đang bận ném (bỏ qua kế hoạch). */
  private thinkThrow(w: BotWorld): boolean {
    const c = this.c, t = w.time;
    while (this.jobs.length && (t > this.jobs[0].until || !c.grenades.includes(this.jobs[0].type))) this.jobs.shift();
    const job = this.jobs[0];
    if (!job || c.action) return false;
    if (this.state === 'engage' && !job.urgent) { job.sol = null; job.still = false; return false; }
    // Vừa đọ súng: không đứng giữa trống rút lựu ra ném — chạy vào chỗ nấp khuất địch rồi mới ném
    if (!job.urgent) {
      const cv = this.throwCover(w, job);
      if (cv === 'moving') return true;
      if (cv === 'wait') { job.sol = null; job.still = false; return false; }
    }
    // Ném theo điểm ném: đi tới chỗ đứng trước (không tới được thì tự tính đường ném như thường)
    const l = job.lineup;
    if (l && !this.atLineupSpot(l)) {
      if (!this.pathGoal || this.pathGoal.x !== l.from.x || this.pathGoal.z !== l.from.z || (!this.path.length && t - this.lastRepath > 1)) {
        if (this.pathGoal && this.pathGoal.x === l.from.x && this.pathGoal.z === l.from.z && !this.path.length) { job.lineup = undefined; job.dropWhy = 'path'; return false; }
        this.setPath(w, { x: l.from.x, z: l.from.z, y: l.from.y });
      }
      job.sol = null;
      job.still = false;
      this.state = 'move';
      this.sneak = false;
      return true;
    }
    // Tới chỗ rồi mà chưa tới giờ ném: đứng chờ, chĩa về hướng sẽ ném
    if (job.notBefore !== undefined && t < job.notBefore) {
      this.state = 'hold';
      if (l) { this.holdLooks = [l.yaw]; this.holdLookIdx = 0; }
      return true;
    }
    if (!job.sol) {
      if (t < job.nextTry || lastSolveTick === t) return false;
      lastSolveTick = t;
      job.nextTry = t + 0.7;
      job.sol = this.solveJob(w, job);
      if (!job.sol) return false;
    }
    // Đứng lại rồi tính lại cho chuẩn
    if (!job.still && c.hSpeed() < 0.4 && lastSolveTick !== t) {
      lastSolveTick = t;
      job.still = true;
      job.sol = this.solveJob(w, job);
      if (!job.sol) { job.still = false; return false; }
    }
    this.state = 'throw';
    if (c.current !== 'grenade' || c.slots.grenade?.def.id !== job.type) {
      const holding = c.current === 'grenade';
      c.refreshGrenadeSlot(job.type);
      if (holding) c.drawEnd = Math.max(c.drawEnd, t + 0.3);
      else w.switchWeapon(c, 'grenade');
    }
    return true;
  }

  /** Chỗ địch vừa đọ súng / vừa bị báo ở gần (rỗng nếu không đang giao tranh). */
  private fightDanger(w: BotWorld): Vector3[] {
    const c = this.c, t = w.time;
    const out: Vector3[] = [];
    const hot = t - this.targetSeenAt < NADE_FIGHT_HOT || t - c.lastHurtTime < NADE_FIGHT_HOT;
    if (hot && t - this.targetSeenAt < NADE_FIGHT_HOT + 2) out.push(this.lastSeenPos);
    const m = this.brain.freshest(c.pos, t, 1.5, 30);
    if (m && hot) out.push(m);
    return out;
  }

  /** Đứng ở (x, z) có lộ ra trước một trong các chỗ địch không (khói che thì coi như khuất). */
  private exposedAt(w: BotWorld, x: number, z: number, danger: Vector3[]) {
    const eye = new Vector3(x, this.c.pos.y + 1.6, z);
    return danger.some((d) => {
      const de = _tp2.set(d.x, d.y + 1.5, d.z);
      return lineOfSight(w.boxes, de, eye) && !w.smokeBlocks(de, eye);
    });
  }

  /**
   * Đang giao tranh mà chỗ đứng lộ ra trước địch: tìm chỗ nấp gần (khuất mọi chỗ địch vừa thấy) và chạy tới đó.
   * 'ok': ném được (không giao tranh, hoặc đã khuất); 'moving': đang chạy đi nấp; 'wait': lộ mà không có chỗ nấp → hoãn ném.
   */
  private throwCover(w: BotWorld, job: ThrowJob): 'ok' | 'moving' | 'wait' {
    const c = this.c, t = w.time;
    const danger = this.fightDanger(w);
    if (!danger.length) { job.cover = undefined; return 'ok'; }
    if (!this.exposedAt(w, c.pos.x, c.pos.z, danger)) {
      // Đã khuất: ném từ đây (đứng lại cho chuẩn)
      if (job.cover) { job.cover = undefined; this.path = []; this.pathGoal = null; }
      job.lineup = undefined; job.dropWhy = 'fight'; // đang giao tranh: ném luôn từ chỗ khuất, không ra chỗ đứng điểm ném
      return 'ok';
    }
    if (job.cover && this.exposedAt(w, job.cover.x, job.cover.z, danger)) job.cover = undefined; // địch đổi chỗ: chỗ cũ hết khuất
    if (!job.cover) {
      if (job.nextCover !== undefined && t < job.nextCover) return 'wait';
      job.nextCover = t + 1;
      // Vòng quanh mình, gần trước; ưu tiên hướng xa địch
      const d0 = danger[0];
      let best: P | null = null, bestScore = Infinity;
      for (const r of [2, 3.5, 5, 6.5, 8]) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const x = c.pos.x + Math.cos(a) * r, z = c.pos.z + Math.sin(a) * r;
          if (!w.nav.isFree(x, z) || this.exposedAt(w, x, z, danger)) continue;
          const toward = (Math.hypot(d0.x - c.pos.x, d0.z - c.pos.z) - Math.hypot(d0.x - x, d0.z - z)) / r; // 1 = tiến về phía địch
          const score = r + toward * 2;
          if (score < bestScore) { bestScore = score; best = { x, z }; }
        }
        if (best) break;
      }
      if (!best) return 'wait'; // giữa trống không có chỗ nấp: hoãn ném, đánh tiếp bình thường
      job.cover = best;
      job.lineup = undefined; job.dropWhy = 'exposed'; // chỗ đứng điểm ném đang lộ: tự tính đường ném từ chỗ nấp
    }
    if (!this.pathGoal || this.pathGoal.x !== job.cover.x || this.pathGoal.z !== job.cover.z) this.setPath(w, job.cover);
    if (!this.path.length && t - this.lastRepath > 1) { job.cover = undefined; return 'wait'; }
    job.sol = null;
    job.still = false;
    this.state = 'move';
    this.sneak = false;
    // Đã rút lựu sẵn thì cất, cầm súng chạy vào chỗ nấp
    if (c.current === 'grenade') w.switchWeapon(c, c.bestSlot());
    return 'moving';
  }

  private updateThrow(w: BotWorld) {
    const c = this.c, t = w.time;
    const job = this.jobs[0];
    if (!job || !job.sol || !job.still) return;
    if (c.current !== 'grenade' || c.slots.grenade?.def.id !== job.type || t < c.drawEnd || c.hSpeed() > 0.5) return;
    const ey = Math.abs(wrapAngle(job.sol.yaw - c.yaw));
    const ep = Math.abs(job.sol.pitch - THROW.pitchBias - c.pitch);
    if (ey > 1.2 * DEG || ep > 1.2 * DEG) return;
    // Không gây hại đồng đội (§8.4): chớp không nổ trước mặt đồng đội sẽ không kịp quay đi,
    // lựu nổ / lửa không rơi gần đồng đội dưới 6 m. Chưa an toàn thì chờ (hết hạn thì bỏ).
    if (!nadeSafe(w.boxes, job.type, job.sol.land, this.matesAtRisk(w, job.type))) return;
    // Báo trước khi ném để đồng đội quay mặt đi
    if (job.say) this.brain.say(c, job.say);
    w.throwFor(c, job.sol.strength);
    if (job.lineup) this.brain.lineupThrown(c, job.lineup, t);
    this.jobs.shift();
    this.state = 'move';
    this.nextNade = t + 2;
  }

  /**
   * Đồng đội có thể bị lựu của mình gây hại. Với lựu chớp: người chơi (không tự quay đi được)
   * và bot đang đấu súng (không kịp quay đi); bot khác nghe báo sẽ quay mặt đi.
   */
  private matesAtRisk(w: BotWorld, type: GrenadeId): Mate[] {
    const out: Mate[] = [];
    for (const m of w.chars) {
      if (!m.alive || !this.isMate(w, m)) continue;
      if (type === 'luuChop' && !m.human) {
        const b = this.brain.botOf?.(m);
        if (b && b.state !== 'engage') continue;
      }
      out.push({ pos: m.pos, eye: m.eye(new Vector3()), yaw: m.yaw });
    }
    return out;
  }

  /** Bỏ giao tranh, rút về theo kế hoạch mới (không đuổi theo địch vừa thấy). */
  retreat() {
    if (this.state === 'engage' || this.state === 'search') this.state = 'move';
    this.target = null;
    this.jobs = [];
  }

  /** Đang mang bom bên Tấn công: chơi phía sau, không đi đầu, không đuổi theo địch (bom quý hơn một mạng). */
  private carrierStage: { from: P; at: P } | null = null;
  get isCarrier() { return this.brain.side === 'attack' && this.c.hasBomb; }

  /** Đồng đội vừa ngã: lao tới chỗ kẻ bắn để đổi mạng. */
  trade(w: BotWorld, pos: Vector3): boolean {
    if (this.state === 'engage' || this.c.action || this.jobs.length || this.fallingBack(w.time) || this.isCarrier) return false;
    this.state = 'search';
    this.lastSeenPos.copy(pos);
    this.setPath(w, { x: pos.x, z: pos.z, y: pos.y });
    this.tradeAt = w.time;
    return true;
  }

  /** Lúc lao lên đổi mạng: vài giây sau đó chạy, không đi bộ. */
  private tradeAt = -10;
  /** Địch vừa mất dấu (để D1 biết mình đã bắn nó bao nhiêu). */
  private lostTargetId = -1;

  /**
   * Đồng đội vừa ngã: thấy (trong tầm mắt rộng, không bị che) hoặc nghe (đứng gần) thì phản ứng ngay —
   * quay súng nhanh về phía kẻ bắn, khựng lại giữ góc một lúc, kẻ bắn còn trong tầm mắt thì gần như nhận ra ngay
   * khi nó ló tiếp. Trả về true nếu bot này biết chuyện (thấy / nghe).
   */
  witnessDeath(w: BotWorld, victim: Character, killer: Character | null, guess: Vector3): boolean {
    const c = this.c, t = w.time, W = WITNESS;
    if (!c.alive || c === victim) return false;
    c.eye(_eye);
    const vx = victim.pos.x, vz = victim.pos.z;
    const d = Math.hypot(vx - c.pos.x, vz - c.pos.z);
    let noticed = d <= W.hearR;
    if (!noticed && d <= W.seeR && c.blindUntil - t <= 0.4) {
      const off = Math.abs(wrapAngle(yawTo(vx - c.pos.x, vz - c.pos.z) - c.yaw)) / DEG;
      _tp2.set(vx, victim.pos.y + 1.0, vz);
      noticed = off <= W.fovDeg / 2 && lineOfSight(w.boxes, _eye, _tp2) && !w.smokeBlocks(_eye, _tp2);
    }
    if (!noticed) return false;
    // Hướng kẻ bắn (người ngã báo lại); thấy luôn kẻ bắn thì canh đúng chỗ nó và nhận ra nó gần như ngay
    const at = guess.clone();
    if (killer && killer.alive) {
      _tp2.set(killer.pos.x, killer.pos.y + 1.4, killer.pos.z);
      if (_eye.distanceTo(_tp2) <= W.seeR && lineOfSight(w.boxes, _eye, _tp2) && !w.smokeBlocks(_eye, _tp2)) {
        at.copy(killer.pos);
        this.aware.set(killer.id, Math.max(this.aware.get(killer.id) ?? 0, W.awareBoost));
      }
      this.witnessKiller = killer.id;
      this.witnessReactUntil = t + W.holdLook[1];
    }
    if (this.state === 'engage') return true;          // đang bắn nhau: cứ bắn tiếp
    this.attention = at;
    this.attentionUntil = t + rand(...W.holdLook);
    this.witnessTurnUntil = t + W.holdLook[0];
    // Khựng lại giữ góc (đang đặt / gỡ bom, đang mang bom chạy về chỗ đặt thì không)
    if (!c.action) this.witnessStopUntil = t + W.stop[0] + (W.stop[1] - W.stop[0]) * this.traits.patience;
    this.nextThink = t;                                  // nghĩ lại ngay trong khung hình này
    return true;
  }
  /** Đang khựng lại giữ góc sau khi thấy đồng đội chết (lao lên đổi mạng / đang bắn nhau thì không). */
  holdingAfterDeath(t: number): boolean {
    return t < this.witnessStopUntil && this.state !== 'engage' && this.state !== 'search' && this.state !== 'throw';
  }
  private witnessStopUntil = 0;
  private witnessTurnUntil = 0;
  private witnessKiller = -1;
  private witnessReactUntil = 0;

  onNewAssignment() {
    this.support = null;
    this.stage = 0;
    this.routeIdx = 0;
    this.path = [];
    this.pathGoal = null;
    this.holdLooks = [];
    this.atStaging = false;
    if (this.state === 'hold' || this.state === 'plant' || this.state === 'defuse') this.state = 'move';
  }

  update(w: BotWorld, dt: number) {
    const c = this.c;
    if (!c.alive) return;
    if (w.phase === 'freeze') {
      c.move(0, 0, false, dt, w.boxes);
      return;
    }
    if (w.modeControl?.(c, dt)) return;
    if (this.nextThink < 0) this.nextThink = w.time + Math.random() * THINK_SPREAD.startSpread;
    // Tìm đường trong nhịp này đã tốn quá ngân sách → chờ nhịp sau (bot đầu tiên của nhịp luôn được nghĩ)
    if (w.time >= this.nextThink && w.nav.spentMs <= THINK_SPREAD.pathMsPerTick) {
      // Ác mộng luôn dùng nhịp suy nghĩ giao tranh.
      const interval = this.state === 'engage' || this.difficulty === 'nightmare' ? 0.05 : 0.1;
      this.nextThink = w.time + interval + Math.random() * 0.02;
      this.think(w);
    }
    this.updateAim(w, dt);
    this.updateFire(w);
    this.updateMove(w, dt);
  }

  // ───────────────────────── Nhận thức ─────────────────────────

  /**
   * Nhìn thấy địch không (§3.1): nón 100°, tầm xa theo độ khó, tia dò tới đầu / ngực / hông —
   * bị che bởi mọi hộp va chạm (kể cả thùng gỗ đạn xuyên được) và bởi khói.
   * Trả về khoảng cách và góc lệch khỏi hướng nhìn (độ), hoặc null nếu không thấy.
   */
  private sight(w: BotWorld, e: Character): SightResult | null {
    const c = this.c;
    // Bị lóa: không thấy gì (trừ khi sắp hết lóa)
    if (c.blindUntil - w.time > 0.4) return null;
    c.eye(_eye);
    return seeEnemy(w.boxes, _eye, c.yaw, e.sightFeet(_feet), e.sightHeight(), this.d.vision, (a, b) => w.smokeBlocks(a as Vector3, b as Vector3));
  }

  private think(w: BotWorld) {
    this.closeIn = null;
    this.thinkInner(w);
    this.findWayAgain(w);
    if (w.deathmatch) return;
    this.thinkAngles(w);
    this.thinkDeathSpots(w);
  }

  /** Hết đường mà chưa tới nơi (bị đẩy lệch, đường bị bỏ giữa chừng): dò lại, mỗi lần hụt thì chờ lâu gấp đôi. Không có bước này bot đứng im tới hết vòng. */
  private findWayAgain(w: BotWorld) {
    const g = this.pathGoal;
    if (this.state !== 'move' || !g || this.pathIdx < this.path.length || this.reached(g, 2.5)) { this.wayTries = 0; return; }
    if (w.time - this.lastRepath < 2 ** this.wayTries) return;
    this.wayTries = Math.min(4, this.wayTries + 1);
    this.setPath(w, g);
  }
  private wayTries = 0;

  /** Chỗ hay chết đã xử lý trong vòng này (khoá ô của bản đồ chỗ chết): mỗi chỗ chỉ ném chớp / báo một lần. */
  private deathSpotsDone = new Set<string>();

  /**
   * Sắp đi vào chỗ phe mình hay bị bắn hạ (bản đồ chỗ chết, học qua nhiều trận): cẩn trọng —
   * đi chậm không tiếng (trừ khi đang gấp), chĩa súng sẵn về chỗ địch hay đứng bắn, ném chớp mở góc trước
   * nếu có, và báo đồng đội khi chỗ đó chết nhiều.
   */
  private thinkDeathSpots(w: BotWorld) {
    const c = this.c, t = w.time;
    if (!c.alive || (this.state !== 'move' && this.state !== 'search') || this.escaping || this.fallingBack(t) || this.pathIdx >= this.path.length) return;
    const n = this.path[this.pathIdx];
    const dx = n.x - c.pos.x, dz = n.z - c.pos.z, l = Math.hypot(dx, dz);
    const k = l > 0.1 ? Math.min(l, DEATH_MAP.lookAhead) / l : 0;
    const danger = this.brain.deaths.danger(this.brain.side, c.pos.x + dx * k, c.pos.z + dz * k);
    if (!danger) return;
    const a = this.brain.assignments.get(c.id);
    const hurry = a?.kind === 'fetchBomb' || a?.kind === 'retake' || t - this.tradeAt < 4
      || (this.brain.side === 'attack' && (this.brain.attackStyle === 'fast' || this.brain.goAt !== null)) || w.timeLeft < 35
      || (w.bomb.state === 'planted' && this.brain.side === 'defend');
    // 1. Đi chậm, không tiếng
    if (!hurry && this.traits.patience > 0.15) this.sneak = true;
    // 2. Chĩa súng sẵn về chỗ địch hay đứng bắn (nếu chưa có gì đáng nhìn hơn)
    if (this.state === 'move' && (!this.attention || t > this.attentionUntil)) {
      this.attention = new Vector3(danger.from.x, c.pos.y, danger.from.z);
      this.attentionUntil = t + 0.8;
    }
    // 3. Mỗi chỗ một lần mỗi vòng: chớp mở góc trước, hoặc báo đồng đội
    if (this.deathSpotsDone.has(danger.key)) return;
    this.deathSpotsDone.add(danger.key);
    const from = new Vector3(danger.from.x, c.pos.y + 2, danger.from.z);
    const d = Math.hypot(from.x - c.pos.x, from.z - c.pos.z);
    const place = this.brain.placeName(danger.at.x, danger.at.z);
    if (!hurry && this.hasNade('luuChop') && d >= DEATH_MAP.flashMin && d <= DEATH_MAP.flashMax && Math.random() < DEATH_MAP.flashChance * this.utility
      && this.queueThrow('luuChop', from, t + 3, `We keep dying at ${place}, flashing it!`)) { this.brain.deathWarned.add(place); return; }
    // Cả đội chỉ nhắc một lần mỗi khu mỗi vòng (một khu gồm nhiều ô)
    if (danger.level >= DEATH_MAP.warnLevel && !this.brain.deathWarned.has(place)) {
      this.brain.deathWarned.add(place);
      this.brain.say(c, `Careful at ${place}, we keep dying there!`);
    }
  }

  private thinkInner(w: BotWorld) {
    const c = this.c;
    const t = w.time;
    const dtThink = Math.min(0.25, Math.max(0, t - this.lastThinkT));
    // Đã từng phải 1 chọi nhiều (để chấm "thắng clutch" cuối vòng, Q6)
    if (!this.wasClutch && this.brain.advantage < 0 && this.matesAlive(w) === 0) this.wasClutch = true;
    this.lastThinkT = t;

    // 1. Nhìn: phát hiện tích luỹ dần (awareness 0 → 1), chỉ khi đủ 1 mới coi là thấy địch
    let best: Character | null = null, bestD = Infinity;
    for (const e of w.chars) {
      if (!e.alive || !areOpponents(c, e, isFfa(w))) continue;
      const v = this.sight(w, e);
      let a = this.aware.get(e.id) ?? 0;
      if (!v) {
        if (a > 0) this.aware.set(e.id, Math.max(0, a - VISION.awarenessDecay * dtThink));
        if (a <= 0) this.glimpseOff.delete(e.id);
        continue;
      }
      if (!this.glimpseOff.has(e.id) || a <= 0) this.glimpseOff.set(e.id, v.offDeg);
      if (a < 1 && e !== this.target && this.difficulty !== 'nightmare') {
        a = Math.min(1, a + awarenessRate({ dist: v.dist, offDeg: v.offDeg * (this.steady() ? CALM_LOOK.edgeSight : 1), enemyMoving: e.hSpeed() > 1.5, enemyFiring: t - e.lastShotTime < 0.3 }) * dtThink);
        this.aware.set(e.id, a);
        if (a < 1) {
          // Thoáng thấy gì đó ở rìa mắt → quay về phía đó (chưa biết chắc là địch)
          if (a > 0.35 && this.state !== 'engage' && (!this.attention || t > this.attentionUntil)) {
            this.attention = e.pos.clone();
            this.attentionUntil = t + 0.6;
          }
          continue;
        }
      }
      this.aware.set(e.id, 1);
      // Báo lên bảng thông tin (độ trễ gọi 0,3–0,8 giây) và xếp câu báo
      if (!isFfa(w)) this.brain.spot(c, e, t, this.traits.teamwork);
      const dd = v.dist * (e === this.target ? 0.7 : 1);
      if (dd < bestD) { bestD = dd; best = e; }
    }
    // Bị bắn mà không thấy kẻ bắn → báo đồng đội chỗ mình đứng
    if (c.lastHurtTime > this.lastHurtSeen) {
      this.lastHurtSeen = c.lastHurtTime;
      if (!best && !isFfa(w)) this.brain.hurtCall(c, t, w);
    }
    if (best) {
      if (best !== this.target) this.acquire(w, best);
      this.targetSeenAt = t;
      this.lastSeenPos.copy(best.pos);
      this.quietSince = t;
      this.contact = true;
      if (c.action) {
        // Đang gỡ bom gần xong và địch còn xa thì liều gỡ tiếp
        const a = c.action;
        const frac = (t - a.start) / (a.end - a.start);
        const dist = best.pos.distanceTo(c.pos);
        if (!(a.kind === 'defuse' && (frac > 0.75 || w.bombTimeLeft < a.end - t + 1.5) && dist > 8)) w.cancelAction(c);
      }
      if (!c.action) this.state = 'engage';
    } else if (this.target) {
      if (!this.target.alive) {
        this.target = null; this.state = 'move';
        // Bị đông hơn: vừa bắn hạ một người là lộ chỗ — đổi góc ngay, đừng đứng chờ đứa tiếp theo ló vào
        if (this.survival(w)) { this.exposed = true; this.repositionAt = Math.min(this.repositionAt, t + rand(...SURVIVAL.moveAfterKill)); }
      }
      else if (t - this.targetSeenAt > 0.6) {
        // Mất dấu → đi tìm (liều thì đuổi, thận trọng thì canh; máu thấp thì nấp chờ)
        this.lostTargetId = this.target.id;
        this.target = null;
        // Chỉ còn mình: không còn ai để chờ, đi tìm địch mà bắn (kể cả máu thấp)
        const clutch = this.matesAlive(w) === 0;
        // Điểm giao tranh D1 (+ điểm ngôi sao nếu cửa sổ mở): ló lại / đuổi theo địch vừa khuất
        const lost = w.chars.find((e) => e.id === this.lostTargetId) ?? null;
        const duel = this.duelCheck(w, this.lastSeenPos, lost);
        const lowHp = c.health < RETREAT.lowHp && this.traits.aggression < 0.85 && !clutch;
        // Phòng thủ vừa lộ vị trí: phần lớn sẽ đổi chỗ thay vì đứng nguyên góc cũ
        if (this.brain.side === 'defend' && (this.traits.patience < 0.8 || c.weapon.def.kind === 'sniper')) { this.exposed = true; this.repositionAt = Math.min(this.repositionAt, t + rand(1.2, 2.8)); }
        // Bị đông hơn (phòng thủ, bom chưa đặt): không đuổi — canh tại chỗ rồi đổi góc
        const surv = this.survival(w);
        const hardNo = surv || lowHp || this.fallingBack(t) || (this.isCarrier && !clutch);
        let push = !hardNo && (duel.verdict === 'fight' || (duel.verdict === 'maybe' && (clutch || this.traits.aggression > 0.35 || this.brain.side === 'attack')));
        // Học: đuổi hay canh trong tình huống này lần trước ra sao (chỉ còn mình / máu thấp / mang bom thì theo luật)
        // Học chỉ quyết ca D1 lưng chừng; D1 rõ ràng (đánh / tránh) thì theo D1
        if (duel.verdict === 'maybe' && !hardNo && !clutch && this.decisions.canAsk(c.id, 'chase', t)) push = this.learnChoice(w, 'chase', push, 'push', 'hold');
        if (push) {
          if (duel.star) this.beginStarPlay(w);
          this.state = 'search';
          this.setPath(w, { x: this.lastSeenPos.x, z: this.lastSeenPos.z, y: this.lastSeenPos.y });
          // Chớp trước khi ló vào góc địch vừa khuất
          const d = c.pos.distanceTo(this.lastSeenPos);
          if (d > 7 && d < 22 && this.hasNade('luuChop') && Math.random() < this.utility * 0.45) {
            this.queueThrow('luuChop', _tp.set(this.lastSeenPos.x, this.lastSeenPos.y + 2, this.lastSeenPos.z), t + 2.5, 'Flashing!');
          }
        } else {
          this.state = this.stage >= 1 ? 'hold' : 'move';
          this.attention = this.lastSeenPos.clone();
          this.attentionUntil = t + 3 + this.traits.patience * 4;
        }
      }
    }

    // 2. Nghe (§3.2): chỉ biết vị trí ƯỚC LƯỢNG (sai hướng ±15°, khoảng cách ±25%), tường làm nhỏ tiếng
    c.eye(_eye);
    for (const s of w.sounds) {
      if (s.time <= this.lastSoundCheck || !areOpponents(c, { id: s.sourceId, team: s.team }, isFfa(w))) continue;
      // Lựu mồi đang bắn gần người nghe hoặc gần nguồn: tiếng súng giả át tiếng bước chân, tiếng gỡ bom
      if ((s.kind === 'step' || s.kind === 'land' || s.kind === 'defuse') && w.decoyNear && (w.decoyNear(_eye.x, _eye.z) || w.decoyNear(s.pos.x, s.pos.z))) continue;
      const h = hear(w.boxes, _eye, s.pos, s.radius);
      if (!h) continue;
      if (s.kind === 'defuse') this.heardDefuseAt = t;
      if (s.kind === 'reload') this.heardReload = { pos: new Vector3(h.pos.x, s.pos.y, h.pos.z), time: s.time };
      const guess = new Vector3(h.pos.x, s.pos.y, h.pos.z);
      const dist = h.dist;
      const sniperShot = s.kind === 'shot' && s.shotSound === 'sniper';
      if (sniperShot && !w.deathmatch) this.brain.hearSniper(w, this, s.sourceId, s.time, guess, !h.muffled && dist >= SNIPER_THREAT.heardOpenRange);
      if (this.state === 'engage') continue;
      // Giữ chú ý ngắn hạn thay vì quay theo mọi tiếng chân ở xa.
      const importance = s.kind === 'defuse' || s.kind === 'plant' ? 4 : s.kind === 'shot' ? 2 : 1;
      const priority = importance / (1 + dist / 12);
      const focus = 0.35 + this.traits.patience * 0.5;
      if (priority < this.noisePriority * (1 - (t - this.noiseAt) / focus)) continue;
      this.noiseAt = t;
      this.noisePriority = priority;
      if (dist < CALM_LOOK.urgentR && t > this.urgentUntil + CALM_LOOK.settle / 2) this.urgentUntil = t + 0.5;   // hai địch hai bên: không quật qua lại theo từng bước chân
      if (this.worthTurning(guess, t)) {
        // Cùng hướng đang chú ý: giữ nguyên chỗ nhìn (mỗi tiếng đoán lệch một chút, đổi theo là tâm cứ giật)
        const same = this.attention && t < this.attentionUntil
          && Math.abs(wrapAngle(yawTo(guess.x - _eye.x, guess.z - _eye.z) - yawTo(this.attention.x - _eye.x, this.attention.z - _eye.z))) < CALM_LOOK.sameDir * DEG;
        if (!same) this.attention = guess;
        this.attentionUntil = t + 2.5 + this.traits.patience * 3;
      }
      if (!w.deathmatch) this.brain.hearNoise(guess, s.time);
      // Liều lĩnh + gần → chủ động đi tìm
      if (s.kind === 'shot' && !sniperShot && dist < 28 && this.state !== 'search' && !this.fallingBack(t) && !this.isCarrier && !this.survival(w)
        && this.decisions.canAsk(c.id, 'investigate', t) && this.investigate(w, guess, null)) {
        this.state = 'search';
        this.lastSeenPos.copy(guess);
        this.setPath(w, { x: guess.x, z: guess.z, y: guess.y });
      }
    }
    this.lastSoundCheck = t;

    // 3. Trí nhớ chung của đội: đồng đội vừa thấy địch gần đây → chĩa tâm sẵn
    if (this.state !== 'engage' && (!this.attention || t > this.attentionUntil)) {
      const m = this.brain.freshest(c.pos, t, 2.5, 35);
      if (m && this.worthTurning(m, t)) { this.attention = m.clone(); this.attentionUntil = t + 2.5; }
    }

    // 3b. Đồng đội ném chớp sắp nổ gần đây → quay mặt đi
    for (const f of w.flashesInAir()) {
      if (areOpponents(c, f.owner, isFfa(w)) || f.type !== 'luuChop' || f.age < 0.9 || f.pos.distanceTo(c.pos) > 35 || !lineOfSight(w.boxes, _eye, f.pos)) continue;   // khuất tường thì không lóa, khỏi quay
      this.dodgeUntil = t + 0.9;
      this.dodgeEnemy = false;
      this.dodgeFrom.copy(f.pos);
    }
    // 3b'. Thấy quả "chớp" của địch bay tới → có thể quay mặt đi; lựu mồi trông y hệt nên cũng lừa được bot
    for (const f of w.flashesInAir()) {
      if (!areOpponents(c, f.owner, isFfa(w)) || f.age < FLASH_READ.minAge || this.readFlashes.has(f)) continue;
      const d = f.pos.distanceTo(_eye);
      if (d > FLASH_READ.range || w.smokeBlocks(_eye, f.pos) || !lineOfSight(w.boxes, _eye, f.pos)) continue;
      const fx = (f.pos.x - _eye.x) / d, fy = (f.pos.y - _eye.y) / d, fz = (f.pos.z - _eye.z) / d;
      const cp = Math.cos(c.pitch);
      const look = -Math.sin(c.yaw) * cp * fx + Math.sin(c.pitch) * fy - Math.cos(c.yaw) * cp * fz;
      if (look < FLASH_READ.frontCos) continue;
      this.readFlashes.add(f);
      if (f.type === 'luuMoi' && Math.random() < FLASH_READ.decoySpot) continue;
      if (Math.random() >= FLASH_READ.turnChance) continue;
      this.dodgeUntil = t + FLASH_READ.turnTime;
      this.dodgeEnemy = true;
      this.dodgeFrom.copy(f.pos);
    }

    // 3c. Tự ném lựu vào chỗ địch vừa được báo mà không thấy
    if (!this.jobs.length && this.state !== 'engage' && !c.action && t >= this.nextNade) {
      this.nextNade = t + 1;
      // Bị đông hơn: lựu là thứ giữ mạng — ném vào chỗ địch vừa được báo (tin mới hơn, gần hơn), thiếu lựu nổ thì khói chắn
      const surv = this.survival(w);
      const m = this.brain.freshest(c.pos, t, surv ? 2.5 : 1.5, 28);
      if (m && m.distanceTo(c.pos) > (surv ? 7 : 9) && Math.random() < (surv ? SURVIVAL.nadeChance : this.utility * 0.2)) {
        let type: GrenadeId | null = this.hasNade('luuNo') ? 'luuNo' : this.brain.side === 'defend' && this.hasNade('luuChay') ? 'luuChay' : null;
        if (!type && surv && this.hasNade('luuKhoi') && this.knownNear(w, 20) >= SURVIVAL.smokeWhen) type = 'luuKhoi';
        const say = type === 'luuNo' ? 'Nade out, finish him!' : type === 'luuChay' ? 'Molly out!' : 'Smoking them off!';
        if (type) this.queueThrow(type, type === 'luuKhoi' ? _tp.copy(c.pos).lerp(m, 0.6) : m, t + 2.5, say);
      }
    }

    // Giả vờ gỡ bom: gỡ một chút rồi bỏ để dụ địch ló ra
    if (c.action && this.fakeDefuse === 1 && t >= this.fakeEnd) {
      w.cancelAction(c);
      this.fakeDefuse = 2;
      this.resumeAt = t + rand(1.2, 2.2);
      const m = this.brain.freshest(c.pos, t, 10, 30);
      if (m) { this.attention = m.clone(); this.attentionUntil = this.resumeAt; }
    }

    // 3c'. Phòng thủ bị dồn đông: khói rồi rút
    this.checkFallback(w);

    // 3d. Đang có việc ném lựu
    if (this.thinkThrow(w)) return;
    if (this.state === 'throw') this.state = 'move';

    // 4. Nạp đạn / đổi súng
    const wpn = c.weapon;
    const isGun = wpn.def.slot === 'primary' || wpn.def.slot === 'secondary';
    if (c.action) {
      // đang đặt/gỡ bom: không đổi súng
    } else if (isGun && !c.isReloading(t)) {
      if (wpn.mag === 0) {
        if (this.state === 'engage' && this.target && this.target.pos.distanceTo(c.pos) < 18 && c.current === 'primary' && (c.slots.secondary?.mag ?? 0) > 0) {
          w.switchWeapon(c, 'secondary');
        } else if (wpn.reserve > 0) w.startReload(c);
        else if (c.current === 'primary' && c.slots.secondary) w.switchWeapon(c, 'secondary');
        else w.switchWeapon(c, 'knife');
      } else if (this.state !== 'engage' && !(t < this.sprayUntil) && t - this.targetSeenAt > 1.5 && wpn.mag < wpn.def.mag * 0.45 && wpn.reserve > 0) {
        w.startReload(c);
      }
    } else if (!isGun && c.current !== 'knife') {
      w.switchWeapon(c, c.bestSlot());
    } else if (wpn.def.kind === 'sniper' && this.state === 'engage' && this.target && this.target.pos.distanceTo(c.pos) < DUEL.awpSwapDist && (c.slots.secondary?.mag ?? 0) > 0) {
      // AWP bị áp sát: đổi súng lục thay vì cố quick-scope (K-AWP-04)
      w.switchWeapon(c, 'secondary');
    }
    const prim = c.slots.primary;
    // Còn chiến với địch sát bên khi cầm AWP thì giữ súng lục
    const awpClose = prim?.def.kind === 'sniper' && c.current === 'secondary' && t - this.targetSeenAt < 2 && this.lastSeenPos.distanceTo(c.pos) < DUEL.awpSwapDist * 1.5;
    if (!c.action && this.state !== 'engage' && !awpClose && c.current !== 'primary' && prim && (prim.mag > 0 || prim.reserve > 0) && !c.isReloading(t)) {
      w.switchWeapon(c, 'primary');
    } else if (!c.action && this.state !== 'engage' && c.current === 'knife' && c.slots.secondary && (c.slots.secondary.mag > 0 || c.slots.secondary.reserve > 0)) {
      w.switchWeapon(c, 'secondary');
    }
    // Súng bắn tỉa: ngắm ống khi giao tranh hoặc đứng canh, bỏ ống khi di chuyển
    if (c.weapon.def.scope && !c.isReloading(t) && t >= c.drawEnd) {
      const want = (this.state === 'engage' && this.target && this.target.pos.distanceTo(c.pos) > 5) || this.state === 'hold' ? 1 : 0;
      if (c.rescopeLevel === 0) c.scope = want;
      else if (!want) c.rescopeLevel = 0;
    }

    // 4b. Nhặt súng tốt hơn nằm gần đó; hết sạch đạn thì đi xa hơn nhặt súng của người đã ngã (khi quanh mình không có địch)
    const starved = this.outOfAmmo();
    const safe = starved && this.noEnemyNearby(w);
    if (!c.action && this.state !== 'engage' && t >= this.nextItemScan) {
      this.nextItemScan = t + 1;
      if (!this.fetchItem || !w.items.includes(this.fetchItem) || (safe && this.fetchItem.w.mag + this.fetchItem.w.reserve === 0)) {
        this.fetchItem = safe ? this.findAmmoItem(w) : this.findBetterItem(w);
      }
    }

    // 5. Kế hoạch
    this.sneak = false;
    // Bom sắp nổ: bỏ mọi việc (kể cả gỡ dở không kịp), chạy ra xa
    if (this.escapePlan(w)) return;
    if (c.action) { this.state = c.action.kind; return; }
    if (this.state === 'plant' || this.state === 'defuse') this.state = 'move';
    if (this.state === 'idle') this.state = 'move';
    if (this.fallbackPlan(w)) return;
    if (this.fetchItem && this.state !== 'engage' && (this.state !== 'search' || safe)) {
      const it = this.fetchItem;
      if (!w.items.includes(it)) this.fetchItem = null;
      else if (Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z) < 1.3) { w.pickupItem(c, it); this.fetchItem = null; this.pathGoal = null; }
      else {
        if (!this.pathGoal || Math.hypot(this.pathGoal.x - it.pos.x, this.pathGoal.z - it.pos.z) > 0.8) this.setPath(w, { x: it.pos.x, z: it.pos.z, y: it.pos.y });
        this.state = 'move';
        return;
      }
    }
    if (this.state === 'search') {
      if (c.pos.distanceTo(this.lastSeenPos) < 2.5 || !this.path.length) {
        this.state = this.stage >= 1 ? 'hold' : 'move';
        this.pathGoal = null;
      }
    }
    if (this.state === 'move' || this.state === 'hold') this.followPlan(w);
    if (!this.sneak && this.walkQuiet(w)) this.sneak = true;
  }

  /**
   * Bị đông hơn mà bom chưa đặt (phòng thủ): chơi để sống lâu — không đuổi, ném lựu từ chỗ nấp, ló lấy tin, bắn xong đổi chỗ.
   */
  private survival(w: BotWorld): boolean {
    if (w.deathmatch || this.brain.side !== 'defend' || w.bomb.state === 'planted') return false;
    const adv = this.brain.advantage;
    return adv <= SURVIVAL.outnumbered || (this.matesAlive(w) === 0 && adv <= SURVIVAL.aloneOutnumbered);
  }

  /** Số địch đội biết đang ở trong r mét. */
  private knownNear(w: BotWorld, r: number): number {
    const c = this.c;
    let n = 0;
    for (const [, m] of this.brain.memory.live(w.time, 0.25)) if (Math.hypot(m.pos.x - c.pos.x, m.pos.z - c.pos.z) < r) n++;
    return n;
  }

  /**
   * Đi bộ cho khỏi tiếng bước chân: đã chạm địch gần đây (mình thấy / đồng đội báo trong QUIET.radius m),
   * hoặc đã vào khu bom mà vòng này đội biết có địch trong khu. Chưa chạm địch (đang trên đường tới khu) thì cứ chạy.
   * Không đi bộ khi cần nhanh: chạy khỏi bom, đang rút, đi nhặt bom, gỡ bom gấp, sắp hết giờ.
   */
  private walkQuiet(w: BotWorld): boolean {
    const c = this.c, t = w.time;
    if (this.state !== 'move' && this.state !== 'search') return false;
    if (this.escaping || this.fallingBack(t) || this.jobs.length) return false;
    const a = this.brain.assignments.get(c.id);
    if (a?.kind === 'fetchBomb' || a?.kind === 'save') return false;
    // Bom đã đặt, địch chết hết: chạy vào gỡ
    if (w.bomb.state === 'planted' && this.brain.enemyAlive === 0) return false;
    if (w.bomb.state === 'planted' && (this.brain.side === 'defend' ? w.bombTimeLeft < (c.kit ? 5 : 10) + 8 : w.bombTimeLeft < 12)) return false;
    if (this.brain.side === 'attack' && w.bomb.state !== 'planted' && w.timeLeft < 25) return false;
    // Lao lên đổi mạng đồng đội vừa ngã: chạy
    if (t - this.tradeAt < 4) return false;
    // Phe Thủ chiếm lại khu đã có bom (người dùng 2026-12-21):
    // - Thủ còn ≥ Công: chạy thẳng vào bắn.
    // - Thủ ít hơn Công: tới gần khu thì đi bộ không tiếng để bắn lén lật kèo; đã nổ súng (địch biết chỗ rồi) thì chạy.
    // Chỉ đi bộ khi còn đủ giờ đi bộ tới bom và gỡ xong.
    if (this.brain.side === 'defend' && w.bomb.state === 'planted' && a?.kind === 'retake'
      && this.brain.advantage < 0 && t - c.lastShotTime > RETAKE_QUIET.revealed) {
      const d = Math.hypot(w.bomb.pos.x - c.pos.x, w.bomb.pos.z - c.pos.z);
      if (d < RETAKE_QUIET.radius && w.bombTimeLeft > (c.kit ? 5 : 10) + RETAKE_QUIET.spare + d / RETAKE_QUIET.walkSpeed) return true;
    }
    if (this.state === 'search' && c.pos.distanceTo(this.lastSeenPos) > QUIET.radius) return false;
    if (t - this.targetSeenAt < QUIET.fresh && c.pos.distanceTo(this.lastSeenPos) < QUIET.radius) return true;
    if (this.brain.freshest(c.pos, t, QUIET.fresh, QUIET.radius)) return true;
    const site = w.inBombsite(c.pos.x, c.pos.z);
    return !!site && !!this.brain.freshest(c.pos, t, QUIET.siteFresh, QUIET.radius * 1.6);
  }

  /** Không còn viên đạn nào: súng chính (nếu có) đã cạn, súng lục cũng cạn hoặc không có. */
  private outOfAmmo(): boolean {
    const { primary, secondary } = this.c.slots;
    const left = (s: typeof primary) => (s ? s.mag + s.reserve : 0);
    if (primary && left(primary) === 0) return true;
    return left(primary) + left(secondary) === 0;
  }

  /** Quanh mình không có địch: không đang thấy, bảng chung không ghi địch nào trong ~25 m, vừa rồi không bị bắn. */
  private noEnemyNearby(w: BotWorld): boolean {
    const c = this.c, t = w.time;
    if (this.state === 'engage' || t - this.targetSeenAt < 3 || t - c.lastHurtTime < 3) return false;
    for (const [, m] of this.brain.memory.live(t, 0.25)) {
      if (Math.hypot(m.pos.x - c.pos.x, m.pos.z - c.pos.z) < 25) return false;
    }
    return true;
  }

  /** Hết đạn: tìm súng còn đạn gần nhất (theo đường đi thật, ≤ 60 m), ưu tiên súng chính và súng xịn. */
  private findAmmoItem(w: BotWorld): GroundItem | null {
    const c = this.c;
    const a = this.brain.assignments.get(c.id);
    if (a?.plant || a?.defuse || a?.kind === 'fetchBomb') return null;
    const cands: { it: GroundItem; d: number }[] = [];
    for (const it of w.items) {
      const def = it.w.def;
      if (def.slot !== 'primary' && def.slot !== 'secondary') continue;
      if (it.w.mag + it.w.reserve === 0) continue;
      // Còn súng chính dùng được thì không đổi lấy súng lục
      if (def.slot === 'secondary' && c.slots.primary && c.slots.primary.mag + c.slots.primary.reserve > 0) continue;
      const d = Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z);
      if (d > 50 || Math.abs(it.pos.y - c.pos.y) > 4) continue;
      cands.push({ it, d });
    }
    cands.sort((p, q) => p.d - q.d);
    let best: GroundItem | null = null, bestScore = -Infinity;
    for (const { it } of cands.slice(0, 5)) {
      // Chỉ cần biết đường có quá 60 m không: dừng làm mượt khi đã quá (kết quả như tính hết đường)
      const path = w.nav.findPath(c.pos.x, c.pos.z, it.pos.x, it.pos.z, undefined, undefined, undefined, undefined, 60 + 1e-6);
      if (!path) continue;
      let len = 0, px = c.pos.x, pz = c.pos.z;
      for (const q of path) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
      if (len > 60) continue;
      const def = it.w.def;
      const score = (def.slot === 'primary' ? 1500 : 0) + def.price * 0.3 - len * 40;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return best;
  }

  /** Súng nằm gần (≤ 10 m) tốt hơn súng đang có. */
  /**
   * AWP của đồng đội đã ngã nằm dưới đất: khi quanh mình đã sạch địch (hoặc vòng đã kết thúc), bot còn sống gần nhất
   * chưa có súng bắn tỉa đi nhặt về dùng (người dùng 2026-12-21). Chỉ một bot đi (bot gần nhất), tối đa AWP_SAVE_DIST m.
   */
  private teamAwpToSave(w: BotWorld): GroundItem | null {
    const c = this.c;
    if (c.slots.primary?.def.kind === 'sniper' || c.hasBomb) return null;
    if (w.phase !== 'end' && !this.noEnemyNearby(w)) return null;
    let best: GroundItem | null = null, bd = AWP_SAVE_DIST;
    for (const it of w.items) {
      if (it.w.def.kind !== 'sniper' || it.w.mag + it.w.reserve === 0) continue;
      const owner = w.chars.find((x) => x.id === it.droppedBy);
      if (!owner || owner.team !== c.team || owner.alive) continue;
      const d = Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z);
      if (d >= bd) continue;
      // Đồng đội bot khác (chưa có súng bắn tỉa) gần hơn thì để người đó đi
      const closer = w.chars.some((x) => x !== c && x.alive && !x.human && x.team === c.team && x.slots.primary?.def.kind !== 'sniper'
        && Math.hypot(it.pos.x - x.pos.x, it.pos.z - x.pos.z) < d);
      if (closer) continue;
      bd = d; best = it;
    }
    return best;
  }

  private findBetterItem(w: BotWorld): GroundItem | null {
    const c = this.c;
    const a = this.brain.assignments.get(c.id);
    if (a?.plant || a?.defuse || a?.kind === 'fetchBomb') return null;
    const awp = this.teamAwpToSave(w);
    if (awp) {
      if (this.fetchItem !== awp) { this.brain.say(c, "Picking up the AWP!"); this.brain.mapPing(c, awp.pos.x, awp.pos.z, 'coming'); }
      return awp;
    }
    const myPrice = c.slots.primary?.def.price ?? 0;
    let best: GroundItem | null = null, bestScore = 0;
    for (const it of w.items) {
      const def = it.w.def;
      if (def.slot !== 'primary' && !(def.slot === 'secondary' && !c.slots.secondary)) continue;
      if (it.w.mag + it.w.reserve === 0) continue;
      const d = Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z);
      if (d > 10 || Math.abs(it.pos.y - c.pos.y) > 1.5) continue;
      const gain = def.slot === 'primary' ? def.price - myPrice : 300;
      if (gain < 400) continue;
      const score = gain - d * 40;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return best;
  }

  private acquire(w: BotWorld, e: Character) {
    const c = this.c;
    this.target = e;
    const dx = e.pos.x - c.pos.x, dz = e.pos.z - c.pos.z;
    const off = Math.abs(wrapAngle(yawTo(dx, dz) - c.yaw));
    const behind = off > 35 * DEG;
    // Đứng canh với tâm đặt sẵn đúng hướng địch ló ra → phản xạ nhanh và chuẩn hơn hẳn
    const prepared = !behind && off < 28 * DEG && c.hSpeed() < 1.5 && (this.state === 'hold' || this.state === 'idle');
    // Đang canh góc thì đứng yên bắn (không lắc người → đạn chuẩn), người kiên nhẫn còn ngồi xuống
    this.anchored = prepared && c.weapon.def.kind !== 'knife' && c.weapon.def.kind !== 'shotgun';
    // Phản xạ log-normal theo độ khó (§9): rìa tầm nhìn chậm hơn, ngắm sẵn đúng chỗ nhanh hơn
    // Góc lệch tính từ lúc mới thoáng thấy (quay người về phía địch rồi mới phát hiện thì không phải ngắm sẵn).
    // Đầu đang yên thì rìa mắt không bị chậm thêm, nhưng lệch vẫn là lệch: không được tính là ngắm sẵn.
    const wide = Math.max(off / DEG, this.glimpseOff.get(e.id) ?? 0);
    let react = sampleReaction({
      difficulty: this.difficulty,
      offDeg: this.steady() ? Math.min(wide, REACTION.edgeDeg - 1) : wide,
      botMoving: c.hSpeed() > 1.5,
      recentlyBlind: c.blindUntil > 0 && w.time - c.blindUntil < 1,
    });
    if (w.time - c.lastHurtTime < 0.3) react += 0.08;
    // Đang canh kẻ vừa bắn hạ đồng đội: nó ló ra là bắn nhanh hơn
    if (e.id === this.witnessKiller && w.time < this.witnessReactUntil) react *= WITNESS.reactScale;
    // Người chơi có ít nhất 0,5 giây để phản ứng, trừ ở độ khó Ác mộng.
    if (this.difficulty === 'nightmare') this.reactAt = w.time;
    else this.reactAt = w.time + (e.human ? Math.max(PLAYER_REACT_MIN, react) : Math.max(0.12, react + this.brain.reactionOffset));
    const scale = 1.25 - this.traits.aim * 0.5;
    const dist = Math.hypot(dx, dz);
    const distScale = clamp(0.7 + dist / 40, 0.7, 1.8);
    const sign = () => (Math.random() < 0.5 ? -1 : 1);
    const prep = prepared ? 0.55 : 1;
    this.errYaw = sign() * this.d.initialError * scale * distScale * prep * rand(0.4, 1) * DEG;
    this.errPitch = sign() * this.d.initialError * 0.5 * scale * distScale * prep * rand(0.3, 1) * DEG;
    this.aimHead = Math.random() < this.d.headChance;
    this.stopToShoot = Math.random() < this.d.counterStrafe;
    this.burst = 0;
  }

  // ───────────────────────── Kế hoạch ─────────────────────────

  /** Đấu đội: chỗ đồng đội gọi tới (ping, chat "cứu", bot cần hỗ trợ). Tới nơi, hết giờ hoặc chết là xong. */
  private rally: { goal: P; at: number } | null = null;
  rallyTo(goal: P, time: number) { this.rally = { goal, at: time }; this.pathGoal = null; }

  private followPlan(w: BotWorld) {
    const c = this.c;
    if (w.deathmatch) {
      this.state = 'move';
      const r = this.rally;
      if (r) {
        if (w.time - r.at > TDM.rallySeconds || c.deathTime > r.at || this.reached(r.goal, 3)
          || (this.pathGoal === r.goal && this.pathIdx >= this.path.length)) { this.rally = null; this.pathGoal = null; }
        else { if (this.pathGoal !== r.goal) this.setPath(w, r.goal); return; }
      }
      if (this.pathGoal && !this.reached(this.pathGoal, 2.5) && this.pathIdx < this.path.length && w.time - this.lastRepath < 12) return;
      if (w.time - this.lastRepath < 0.7) return;
      const contact = w.time < this.attentionUntil ? this.attention : null;
      // Đấu đội: đi tới điểm tuần tra của bản đồ (ba đường A / giữa / B), không tràn vào khu hồi sinh của địch
      const lanes = isFfa(w) ? undefined : w.map.patrol;
      const patrol = (lanes?.length ? lanes : [...w.map.holds.mid, ...w.map.sites.flatMap((site) => w.map.holds[site]), ...w.map.spawns.attack, ...w.map.spawns.defend])
        .filter((point) => !this.reached(point, 8) && point !== this.pathGoal);
      const goal = contact && !this.reached(contact, 3) ? contact : patrol[Math.floor(Math.random() * patrol.length)];
      if (goal) this.setPath(w, goal);
      return;
    }
    const a = this.brain.assignments.get(c.id);
    if (!a) return;
    const t = w.time;
    if (this.support) {
      if (this.isSupporting(t) && this.canLeaveForSupport(w)) {
        const { goal, threat } = this.support;
        if (this.reached(goal, 2)) {
          this.state = 'hold';
          this.attention = threat;
          this.attentionUntil = t + 0.3;
        } else {
          this.state = 'move';
          if (this.pathGoal !== goal) this.setPath(w, goal);
        }
        return;
      }
      this.support = null;
      this.pathGoal = null;
      this.holdLooks = [];
    }

    // Đi nhặt bom rơi
    if (a.kind === 'fetchBomb') {
      this.state = 'move';
      const d = Math.hypot(a.goal.x - c.pos.x, a.goal.z - c.pos.z), same = !!this.pathGoal && Math.hypot(this.pathGoal.x - a.goal.x, this.pathGoal.z - a.goal.z) <= 0.5;
      // Tới sát mà chưa tự nhặt được (lõi kẹt mép tường, trên bục): với tay nhặt như người chơi bấm E
      const it = d < 1.6 ? w.items.find((i) => i.w.def.kind === 'bomb') : undefined;
      if (it && Math.abs(it.pos.y - c.pos.y) < 2.2 && w.pickupItem(c, it)) return;
      if (same && (this.path.length || t - this.lastRepath <= 1)) return;
      this.setPath(w, a.goal);
      // Lưới đi lại hết ở gần lõi: đi thẳng nốt, vướng thì phần chống kẹt lách hoặc nhảy
      if (same && d < 4) { this.path = [{ x: a.goal.x, z: a.goal.z, y: a.goal.y ?? c.pos.y }]; this.pathIdx = 0; }
      return;
    }
    // Rút lui giữ súng
    if (a.kind === 'save') {
      if (!this.reached(a.goal, 2)) { this.state = 'move'; if (this.pathGoal !== a.goal) this.setPath(w, a.goal); }
      else { this.state = 'hold'; this.ensureHoldLooks(w, a.goal); }
      return;
    }
    // Phòng thủ chiếm lại khu bom và gỡ
    if (a.kind === 'retake') {
      const bomb = w.bomb.pos;
      // Chờ ở điểm tập trung cho tới khi cả nhóm cùng vào
      const rg = this.brain.retakeGoAt;
      const goDelay = a.defuse ? 0.8 : this.role === 'entry' ? 0 : 0.3 + this.goJitter;
      if (a.wait && a.route.length && (rg === null || t < rg + goDelay)) {
        const st = a.route[0];
        this.atStaging = this.reached(st, 2.5);
        if (!this.atStaging) { this.state = 'move'; if (this.pathGoal !== st) this.setPath(w, st); return; }
        this.state = 'hold';
        if (!this.holdLooks.length) { this.holdLooks = [yawTo(bomb.x - st.x, bomb.z - st.z)]; this.holdLookIdx = 0; this.nextHoldLook = t + 99; }
        return;
      }
      if (this.atStaging) { this.atStaging = false; this.holdLooks = []; }
      const dB = Math.hypot(bomb.x - c.pos.x, bomb.z - c.pos.z);
      const known = this.brain.freshest(bomb, t, 12, 25);
      // Chớp vào khu trước khi ập vào gỡ
      if (!this.retakeFlash && dB > 8 && dB < 24 && w.bomb.state === 'planted') {
        this.retakeFlash = true;
        if (known && this.hasNade('luuChop') && Math.random() < this.utility) this.queueThrow('luuChop', _tp.set(bomb.x, bomb.y + 2.5, bomb.z), t + 4, 'Flashing the core!');
      }
      if (a.defuse && w.bomb.state === 'planted') {
        const d = dB;
        // Khói lên bom rồi gỡ trong khói
        if (!this.retakeSmoke && d < 16 && d > 3) {
          this.retakeSmoke = true;
          if (known && this.hasNade('luuKhoi') && w.bombTimeLeft > (c.kit ? 9 : 14) && Math.random() < this.utility) this.queueThrow('luuKhoi', bomb, t + 3, "Smoking the core, I'll defuse!");
        }
        if (d < 1.2) {
          this.state = 'hold';
          if (t < this.resumeAt) return;
          // Chỉ gỡ khi xung quanh yên một lúc (hoặc không còn thời gian)
          const need = c.kit ? 5 : 10;
          // Bước lại sát quả bom cho tay chạm tới rồi mới gỡ (người dùng 2026-12-30); hết giờ hoặc bị chắn lối thì gỡ từ chỗ đang đứng
          const at = w.bomb.spot ?? bomb;
          if (this.closeInUntil < t - 2) this.closeInUntil = t + BOMB_CLOSE_IN.maxTime;   // lần đầu, hoặc quay lại sau một trận bắn
          if (Math.hypot(at.x - c.pos.x, at.z - c.pos.z) > BOMB_CLOSE_IN.reach && t < this.closeInUntil && w.bombTimeLeft > need + BOMB_CLOSE_IN.spare) { this.closeIn = at; return; }
          const calm = t - this.quietSince > 1.2 || w.bombTimeLeft < need + 2;
          if (calm && !w.bomb.defuser) {
            if (this.fakeDefuse === 0) {
              // Biết địch đang canh gần bom và còn dư giờ → giả vờ gỡ để dụ địch ló ra
              if (known && w.bombTimeLeft > need + 5 && Math.random() < 0.3 + this.traits.patience * 0.4) {
                if (w.startAction(c, 'defuse')) { this.fakeDefuse = 1; this.fakeEnd = t + rand(0.5, 1); this.brain.say(c, 'Fake defuse, peek now!'); }
                return;
              }
              this.fakeDefuse = 2;
            }
            if (w.startAction(c, 'defuse')) { this.brain.say(c, 'Defusing, cover me!'); this.brain.mapPing(c, w.bomb.pos.x, w.bomb.pos.z, 'help'); }
          }
          return;
        }
        this.state = 'move';
        if (!this.pathGoal || Math.hypot(this.pathGoal.x - bomb.x, this.pathGoal.z - bomb.z) > 0.5 || (!this.path.length && t - this.lastRepath > 1)) this.setPath(w, { x: bomb.x, z: bomb.z, y: bomb.y });
        // Gần bom: đi chậm cho khỏi lộ tiếng
        this.sneak = d < 12 && this.traits.patience > 0.4 && this.brain.enemyAlive > 0;
        return;
      }
      if (!this.reached(a.goal, 2.2)) { this.state = 'move'; if (this.pathGoal !== a.goal) this.setPath(w, a.goal); }
      else { this.state = 'hold'; this.ensureHoldLooks(w, a.goal); }
      return;
    }
    // Tấn công sau khi đặt bom: đứng canh, nghe tiếng gỡ bom thì lao ra
    if (a.kind === 'postPlant') {
      const bomb = w.bomb.pos;
      // Chỉ biết có người gỡ bom khi NGHE tiếng gỡ (hoặc thấy tận mắt)
      const defusing = t - this.heardDefuseAt < 2.5 || (!!this.target && this.target.action?.kind === 'defuse' && t - this.targetSeenAt < 0.5);
      // Thủ khói phủ bom: nhớ chỗ bom, đứng ngoài khói xả vào
      if (this.smokeDefuseSpray(w, bomb, defusing)) return;
      if (defusing) {
        if (!this.postPlantNade) {
          this.postPlantNade = true;
          const type: GrenadeId | null = this.hasNade('luuChay') ? 'luuChay' : this.hasNade('luuNo') ? 'luuNo' : null;
          if (type && Math.random() < 0.4 + this.utility * 0.6) { this.queueThrow(type, bomb, t + 3, type === 'luuChay' ? 'Molly on the core!' : 'Nade on the core!'); this.thinkThrow(w); return; }
        }
        this.state = 'search';
        this.lastSeenPos.copy(bomb);
        this.setPath(w, { x: bomb.x, z: bomb.z, y: bomb.y });
        return;
      }
      if (!this.reached(a.goal, 2.2)) { this.state = 'move'; if (this.pathGoal !== a.goal) this.setPath(w, a.goal); }
      else { this.state = 'hold'; this.ensureHoldLooks(w, a.goal); }
      return;
    }
    // Người mang bom đã tới khu: đặt bom khi yên
    // (kể cả khi chưa tới điểm đặt định sẵn: đã đứng trong vùng đặt bom thì đặt luôn, đừng đi tiếp vào chỗ nguy hiểm)
    const inSite = a.plant && c.hasBomb ? w.inBombsite(c.pos.x, c.pos.z) : null;
    if (a.plant && c.hasBomb && (this.stage >= 1 || inSite)) {
      if (inSite) {
        // Chỗ đặt khuất (HIDDEN_PLANT): đã vào khu nhưng chưa tới chỗ khuất lối vào của Thủ → đi tiếp tới đó.
        // Đặt luôn tại chỗ khi: sắp hết giờ, vừa chạm trán địch, hoặc không đi tới được chỗ đó.
        const goal = a.goal;
        const far = Math.hypot(goal.x - c.pos.x, goal.z - c.pos.z) > HIDDEN_PLANT.reachTol;
        const rush = w.timeLeft < HIDDEN_PLANT.minTimeLeft || t - this.quietSince < HIDDEN_PLANT.contactPlant;
        const stuck = this.pathGoal === goal && this.pathIdx >= this.path.length && t - this.lastRepath > 1;
        if (far && !rush && !stuck && w.inBombsite(goal.x, goal.z) === inSite) {
          this.state = 'move';
          if (this.pathGoal !== goal) this.setPath(w, goal);
          return;
        }
        this.state = 'hold';
        // Yên ≥ 1 giây (đang hơn người thì 0,6 giây) mới đặt
        const quiet = this.brain.advantage >= 1 ? CARRIER.quietAhead : CARRIER.quiet;
        if ((t - this.quietSince > quiet || w.timeLeft < 15) && w.startAction(c, 'plant')) { this.brain.say(c, 'Planting, cover me!'); this.brain.mapPing(c, c.pos.x, c.pos.z, 'help'); }
        return;
      }
      // Lệch khỏi vùng đặt bom → đi thẳng vào tâm khu
      this.stage = 0;
      this.routeIdx = a.route.length;
      const ps: SiteId = a.site === 'mid' ? 'A' : a.site;
      a.goal = pickHiddenPlant(w.map, ps) ?? pick2(w.map.plantSpots[ps]);
    }

    // Đi theo yểm trợ người chơi
    if (a.followPlayer) {
      const pl = w.chars.find((ch) => ch.id === a.leaderId && ch.alive) ?? w.chars.find((ch) => ch.human && ch.team === c.team && ch.alive);
      if (pl && w.roundElapsed < 45 && pl.pos.distanceTo(c.pos) > 5) {
        const back = { x: pl.pos.x + Math.sin(pl.yaw) * 3 + rand(-1, 1), z: pl.pos.z + Math.cos(pl.yaw) * 3 + rand(-1, 1) };
        if (!this.pathGoal || Math.hypot(this.pathGoal.x - back.x, this.pathGoal.z - back.z) > 4) this.setPath(w, back);
        this.state = 'move';
        return;
      }
    }

    if (a.kind === 'hold' && (this.bombWatchPlan(w, a) || this.guardPlan(w, a) || this.earlyPlan(w, a))) return;

    if (this.stage === 0) {
      // Tấn công giả: đi về khu giả trước, tới giờ thì quay sang khu thật
      if (a.fakeSite && w.roundElapsed < this.brain.fakeSwitchAt) {
        const fr = w.map.routes[a.fakeSite][0];
        const g = fr[Math.min(1, fr.length - 1)];
        if (!this.pathGoal || this.pathGoal !== g) this.setPath(w, g);
        if (this.reached(g, 3)) { this.state = 'hold'; this.ensureHoldLooks(w, g); }
        return;
      }
      // Đánh lén: đi chậm không tiếng
      this.sneak = !!a.lurk && w.roundElapsed < 70;
      // Tới điểm tập kết: chờ cả đội rồi mới ập vào
      if (a.wait && a.route.length && this.routeIdx >= a.route.length && !this.mayGo(w, a)) {
        const st = this.stagingPoint(a);
        this.atStaging = true;
        if (!this.reached(st, 2.5)) { this.state = 'move'; if (this.pathGoal !== st) this.setPath(w, st); return; }
        this.state = 'hold';
        if (!this.holdLooks.length) {
          const sc = w.map.siteCenters[a.site === 'mid' ? 'A' : a.site];
          const base = yawTo(sc.x - st.x, sc.z - st.z);
          this.holdLooks = [base, base + rand(-0.35, 0.35)];
          this.holdLookIdx = 0;
          this.nextHoldLook = t + 2;
        }
        return;
      }
      const wp = this.routeIdx < a.route.length ? a.route[this.routeIdx] : a.goal;
      if (this.pathGoal !== wp) { this.setPath(w, wp); if (this.atStaging) this.holdLooks = []; }
      this.atStaging = false;
      this.state = 'move';
      // Người mang bom đi sau: còn đồng đội đang tới ở phía sau mình thì đi chậm cho họ vượt lên
      // (đã ập khu mà đội đang hơn người thì chạy thẳng vào đặt, không chờ)
      const hurry = this.brain.goAt !== null && this.brain.advantage >= 1;
      if (this.isCarrier && a.kind === 'attack' && !hurry && this.trailing(w, wp)) this.sneak = true;
      if (this.reached(wp, 2.2) || (this.path.length === 0 && t - this.lastRepath > 1)) {
        if (this.routeIdx < a.route.length) this.routeIdx++;
        else {
          this.stage = 1; this.arrivedAt = t; this.state = 'hold'; this.ensureHoldLooks(w, a.goal);
          // Phòng thủ: đứng một lúc rồi đổi sang góc khác (người kiên nhẫn đứng lâu hơn)
          if (a.kind === 'hold') this.repositionAt = t + rand(14, 30) * (0.6 + this.traits.patience * 0.8);
        }
      }
    } else if (this.stage === 1) {
      this.state = 'hold';
      this.ensureHoldLooks(w, a.goal);
      if (a.kind === 'hold' && t >= this.repositionAt && this.reposition(w, a)) return;
      // Phe tấn công: giữ khu che cho người đặt bom; chỉ đi săn khi không còn ai mang bom
      // (bom rơi / đã chết) hoặc đã chờ khá lâu
      const carrierAlive = w.bomb.state === 'carried' && !!w.bomb.carrier?.alive && w.bomb.carrier.team === c.team;
      const waitFor = carrierAlive ? 25 + this.traits.patience * 15 : this.brain.advantage >= 2 ? 3 : 8 + this.traits.patience * 15;
      if (a.kind === 'attack' && !a.plant && t - this.arrivedAt > waitFor) this.stage = 2;
      // Phe phòng thủ liều lĩnh: cuối vòng có thể đi tìm địch đã biết
      // (hoặc đang hơn người thì chủ động dồn lên)
      if (a.kind === 'hold' && !this.survival(w) && ((this.traits.aggression > 0.8 && w.roundElapsed > 60) || (this.brain.advantage >= 2 && this.traits.aggression > 0.4 && w.roundElapsed > 30))) {
        const m = this.brain.freshest(c.pos, t, 8, 40);
        const duel = m ? this.duelCheck(w, m, null) : null;
        if (m && duel!.verdict !== 'avoid') {
          if (duel!.star) this.beginStarPlay(w);
          this.state = 'search'; this.lastSeenPos.copy(m); this.setPath(w, { x: m.x, z: m.z, y: m.y });
        }
      }
    } else {
      // Đi săn: tới vị trí địch đã biết, nếu không thì đi về các điểm giữ của địch
      this.state = 'move';
      if (!this.path.length || !this.pathGoal || this.reached(this.pathGoal, 2.5)) {
        const m = this.brain.freshest(c.pos, t, 15);
        if (m) this.setPath(w, { x: m.x, z: m.z, y: m.y });
        else {
          const all = [...w.map.sites.flatMap((s) => w.map.holds[s]), ...w.map.holds.mid, ...w.map.spawns.defend];
          const g = all[Math.floor(Math.random() * all.length)];
          this.setPath(w, g);
        }
      }
    }
  }

  // ───────────────────────── Phòng thủ theo tình huống ─────────────────────────

  private fallingBack(t: number) { return t < this.fallbackUntil && !!this.fallbackGoal; }

  isSupporting(t: number) {
    return !!this.support && this.support.caller.alive && t < this.support.until;
  }

  private canLeaveForSupport(w: BotWorld) {
    const a = this.brain.assignments.get(this.c.id);
    return w.bomb.state !== 'planted' && !this.committed(w) && !this.c.action && !this.isCarrier
      && !this.fallingBack(w.time) && !this.escaping
      && (a?.kind === 'hold' || (a?.kind === 'attack' && this.brain.executeAt === null))
      && !a.watchBomb && !a.guardPlayer && !a.followPlayer && !a.lurk;
  }

  supportOffer(w: BotWorld, goal: P): number {
    if (w.deathmatch) return Infinity;   // đấu đơn không giúp ai; Đấu đội bot tự đi săn, không theo lệnh yểm trợ rút lui
    if (!this.c.alive || this.c.health < RETREAT.lowHp || this.busyThrowing || this.state === 'engage'
      || this.state === 'search' || this.isSupporting(w.time) || !this.canLeaveForSupport(w)) return Infinity;
    const distance = Math.hypot(goal.x - this.c.pos.x, (goal.y ?? this.c.pos.y) - this.c.pos.y, goal.z - this.c.pos.z);
    return distance <= 22 ? distance + (1 - this.traits.teamwork) * 4 : Infinity;
  }

  acceptSupport(w: BotWorld, caller: Character, goal: P, threat: Vector3) {
    this.support = { caller, goal, threat: threat.clone(), until: w.time + 7 };
    this.fetchItem = null;
    this.holdLooks = [];
    this.pathGoal = null;
    this.brain.say(this.c, 'On my way!');
  }

  /** Đổi sang điểm đứng khác cùng khu (không đổi khi địch vừa ở gần, trừ khi vừa lộ vị trí). */
  private reposition(w: BotWorld, a: Assignment): boolean {
    const c = this.c, t = w.time;
    this.repositionAt = Infinity;
    if (this.state === 'engage' || this.jobs.length) return false;
    if (!this.exposed && this.brain.freshest(c.pos, t, 4, 25)) { this.repositionAt = t + rand(4, 8); return false; }
    const h = this.brain.pickHold(a.site, { x: c.pos.x, z: c.pos.z });
    if (!h) return false;
    a.goal = h.p;
    a.holdKey = h.key;
    if (this.exposed) this.brain.say(c, "I'm spotted, switching angles!");
    this.exposed = false;
    this.stage = 0;
    this.holdLooks = [];
    this.pathGoal = null;
    this.state = 'move';
    this.setPath(w, a.goal);
    return true;
  }

  /** Ra sớm bắt góc trên đường địch tới; chạm địch hoặc hết giờ thì lùi về chỗ giữ. */
  private earlyPlan(w: BotWorld, a: Assignment): boolean {
    if (!a.early || this.earlyDone) return false;
    const t = w.time;
    if (this.contact || w.roundElapsed > (a.earlyUntil ?? 0)) {
      this.earlyDone = true;
      this.stage = 0; this.holdLooks = []; this.pathGoal = null;
      this.brain.say(this.c, this.contact ? 'Got contact, falling back to site!' : 'Nothing here, heading back to site.');
      return false;
    }
    const g = a.early;
    if (!this.reached(g, 1.5)) { this.state = 'move'; if (this.pathGoal !== g) this.setPath(w, g); return true; }
    this.state = 'hold';
    if (this.pathGoal !== g) this.pathGoal = g;
    if (!this.holdLooks.length) {
      const look = a.earlyLook ?? w.map.spawns.attack[0];
      this.holdLooks = [this.lookAlong(w, g, look) ?? yawTo(look.x - g.x, look.z - g.z)];
      this.holdLookIdx = 0;
      this.nextHoldLook = t + 99;
    }
    return true;
  }

  /** Phòng thủ canh bom địch làm rơi: tới chỗ đứng (cách bom vài mét) rồi đứng yên nhìn vào bom. */
  private bombWatchPlan(w: BotWorld, a: Assignment): boolean {
    if (!a.watchBomb || w.bomb.state !== 'dropped') return false;
    const g = a.goal, bp = w.bomb.pos, t = w.time;
    if (!this.reached(g, 1.5)) { this.state = 'move'; if (this.pathGoal !== g) this.setPath(w, g); return true; }
    this.state = 'hold';
    if (this.pathGoal !== g) this.pathGoal = g;
    if (!this.holdLooks.length) {
      this.holdLooks = [yawTo(bp.x - g.x, bp.z - g.z)];
      this.holdLookIdx = 0;
      this.nextHoldLook = t + 99;
    }
    return true;
  }

  /** Đứng canh cạnh người chơi cùng phe: lệch sang một bên, che sườn và sau lưng. */
  private guardPlan(w: BotWorld, a: Assignment): boolean {
    if (!a.guardPlayer) return false;
    const c = this.c, t = w.time;
    const pl = w.chars.find((ch) => ch.id === a.leaderId && ch.alive) ?? w.chars.find((ch) => ch.human && ch.team === c.team && ch.alive);
    if (!pl) { if (this.guardSpot) { this.guardSpot = null; this.holdLooks = []; this.pathGoal = null; this.stage = 0; } return false; }
    if (t >= this.guardNext && (!this.guardSpot || Math.hypot(this.guardSpot.x - pl.pos.x, this.guardSpot.z - pl.pos.z) > 5)) {
      this.guardNext = t + 1;
      // Hướng trước mặt người chơi: (-sin, -cos); bên cạnh: (cos, -sin)
      const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw), sx = Math.cos(pl.yaw), sz = -Math.sin(pl.yaw);
      let spot: P | null = null;
      for (const side of [this.guardSide, -this.guardSide]) {
        const q = { x: pl.pos.x + sx * side * 2.6 - fx * 1.4, z: pl.pos.z + sz * side * 2.6 - fz * 1.4 };
        if (w.nav.isFree(q.x, q.z)) { spot = q; this.guardSide = side; break; }
      }
      spot ??= w.nav.isFree(pl.pos.x - fx * 2.5, pl.pos.z - fz * 2.5) ? { x: pl.pos.x - fx * 2.5, z: pl.pos.z - fz * 2.5 } : { x: pl.pos.x, z: pl.pos.z };
      this.guardSpot = spot;
      this.holdLooks = [];
    }
    const g = this.guardSpot!;
    if (!this.reached(g, 1.4)) { this.state = 'move'; if (this.pathGoal !== g) this.setPath(w, g); return true; }
    this.state = 'hold';
    if (this.pathGoal !== g) this.pathGoal = g;
    if (!this.holdLooks.length) {
      // Người chơi nhìn đằng trước; mình canh sườn phía mình đứng, thỉnh thoảng ngó sau lưng
      this.holdLooks = [pl.yaw - this.guardSide * 0.9, pl.yaw - this.guardSide * 0.35, pl.yaw + Math.PI];
      this.holdLookIdx = 0;
      this.nextHoldLook = t + 2;
    }
    return true;
  }

  /**
   * Đã bị cam kết, không được rút (§7.1): Công khi bom đã đặt hoặc sắp hết giờ phải vào;
   * Thủ khi bom sắp nổ hoặc mình là người duy nhất có thể gỡ.
   */
  protected committed(w: BotWorld): boolean {
    if (w.deathmatch) return false;
    const side = this.brain.side;
    // Chỉ còn mình: không ai để lùi về, phải đánh — trừ phòng thủ khi bom chưa đặt (lùi về góc khác để sống)
    if (this.matesAlive(w) === 0 && !(side === 'defend' && w.bomb.state !== 'planted')) return true;
    if (side === 'attack') return w.bomb.state === 'planted' || w.timeLeft < COURAGE.attackCommitTime;
    if (w.bomb.state !== 'planted') return false;
    return w.bombTimeLeft < 15;
  }

  /** Số đồng đội còn sống (không tính bản thân). */
  /** Tình huống hiện tại để học quyết định: phe, máu, thế quân, loại súng chính. */
  private decisionCtx(): DecisionCtx {
    const c = this.c;
    return { side: this.brain.side, hp: c.health, advantage: this.brain.advantage, weapon: c.slots.primary?.def.kind ?? 'pistol' };
  }

  /**
   * Hỏi bộ học quyết định: chọn `yes` hay `no` (ruleYes: luật sẵn có khuyên `yes`). Ghi nhật ký chuyển trạng thái
   * khi bot chọn khác luật (để gỡ lỗi / thấy bot đang học).
   */
  /**
   * Công sau khi đặt bom: khói phủ lên bom (Thủ khói rồi gỡ) → nhớ chỗ bom, đứng ngoài khói xả súng vào.
   * Nghe tiếng gỡ: xả liên tục. Chưa nghe mà đội đã học là Thủ hay khói-gỡ: bắn thăm dò từng phát.
   * Xả hay đi vào khói tìm là quyết định được học (kind 'smokeDefuse'): xả mà hạ được người gỡ thì lần sau xả nhiều hơn.
   * Trả về true nếu đang xả (bot đứng yên, không đi tiếp).
   */
  private smokeDefuseSpray(w: BotWorld, bomb: Vector3, defusing: boolean): boolean {
    const c = this.c, t = w.time;
    _sa.set(bomb.x, bomb.y + 0.3, bomb.z);
    _sb.set(bomb.x, bomb.y + 1.3, bomb.z);
    if (!w.smokeBlocks(_sa, _sb)) { this.sprayAsked = false; return false; }
    this.brain.noteBombSmoked();
    // Chỉ xả khi có dấu hiệu đang gỡ: nghe tiếng, hoặc Thủ hay khói-gỡ (đã học)
    const habit = this.brain.smokeDefuseHabit() >= SMOKE_SPRAY.habitMin;
    if (!defusing && !habit) return false;
    if (!c.slots.primary && !c.slots.secondary) return false;
    c.eye(_eye);
    _tp2.set(bomb.x, bomb.y + SMOKE_SPRAY.aimH, bomb.z);
    // Phải nhìn thẳng tới bom (chỉ khói che, không tường), trong tầm
    if (_eye.distanceTo(_tp2) > SMOKE_SPRAY.maxDist || !lineOfSight(w.boxes, _eye, _tp2)) return false;
    if (!this.sprayAsked) {
      this.sprayAsked = true;
      this.sprayChoice = this.learnChoice(w, 'smokeDefuse', true, 'spray', 'walk');
      if (this.sprayChoice) this.brain.say(c, defusing ? 'Spraying the smoke on the core!' : 'Tapping the smoke, they always smoke-defuse!');
    }
    if (!this.sprayChoice) return false;
    this.state = 'hold';
    this.path = [];
    this.sprayAt.copy(_tp2);
    this.sprayHard = defusing;
    this.sprayUntil = t + 0.6;
    return true;
  }

  // ───────────────────────── Điểm giao tranh D1 & ngôi sao (Phần Q) ─────────────────────────

  /** Nghe tiếng súng gần: đi tìm hay giữ chỗ — D1 quyết rõ ràng, ca lưng chừng để luật + bộ học. */
  private investigate(w: BotWorld, at: Vector3, enemy: Character | null): boolean {
    const duel = this.duelCheck(w, at, enemy);
    if (duel.verdict === 'avoid') return false;
    const go = duel.verdict === 'fight' || this.learnChoice(w, 'investigate', this.traits.aggression > 0.55, 'go', 'stay');
    if (go && duel.star) this.beginStarPlay(w);
    return go;
  }

  /** Tình huống để xét cửa sổ ngôi sao (Q3, Q7). Chỉ dùng thông tin hợp lệ (số người sống, thời gian, bom ai cũng thấy). */
  private starCtx(w: BotWorld, enemyWeak: boolean): StarCtx {
    const c = this.c, side = this.brain.side;
    const my = this.matesAlive(w) + 1, enemy = Math.max(0, my - this.brain.advantage);
    const planted = w.bomb.state === 'planted';
    const winProb = estimateWinProb({ side, my, enemy, timeLeft: w.timeLeft, planted, bombTimeLeft: w.bombTimeLeft, defuseNeed: c.kit ? 5 : 10 });
    return {
      ecoPistol: this.brain.ecoRound && !c.slots.primary,
      lastAlive: my === 1,
      keyRound: this.brain.keyRound,
      winProb,
      enemyWeak,
      openingRole: this.role === 'sniper' || this.role === 'entry',
      roundElapsed: w.roundElapsed,
      carrier: this.isCarrier,
      advantage: this.brain.advantage,
      gunPrice: c.slots.primary?.def.price ?? 0,
      // Thủ không còn kịp gỡ (B1, J6): không pha ngôi sao nào cứu được
      timeForbids: side === 'defend' && planted && w.bombTimeLeft < (c.kit ? 5 : 10),
    };
  }

  /**
   * Điểm giao tranh D1 khi định ló / đuổi / đi tìm địch ở `p` (`e`: địch cụ thể nếu biết là ai).
   * star = true: chỉ nhờ điểm ngôi sao mới đủ đánh → là một pha ngôi sao (chấm kết quả để cập nhật phong độ).
   */
  protected duelCheck(w: BotWorld, p: Vector3, e: Character | null): { verdict: DuelVerdict; star: boolean; score: number } {
    const c = this.c, t = w.time;
    const dist = Math.hypot(p.x - c.pos.x, p.z - c.pos.z);
    let enemiesNear = 0;
    for (const [, m] of this.brain.memory.live(t, 0.25)) if (Math.hypot(m.pos.x - p.x, m.pos.z - p.z) < DUEL.areaRadius) enemiesNear++;
    enemiesNear = Math.max(1, enemiesNear);
    let alliesNear = 1, tradeable = false;
    for (const m of w.chars) {
      if (m === c || !m.alive || areOpponents(c, m, isFfa(w))) continue;
      const d = m.pos.distanceTo(c.pos);
      if (d < DUEL.areaRadius) alliesNear++;
      if (d < DUEL.tradeDist) tradeable = true;
    }
    // Điểm yếu địch: chỉ khi vừa thấy (≤ 1 giây) hoặc nghe được (tiếng nạp đạn, tiếng gỡ bom)
    const seenRecently = !!e && t - this.targetSeenAt < 1;
    const enemyWeak = (!!e && seenRecently && (e.isReloading(t) || e.isBlind(t) || !!e.action))
      || (!!this.heardReload && t - this.heardReload.time < 2 && this.heardReload.pos.distanceTo(p) < 5)
      || t - this.heardDefuseAt < 1.5;
    const flash = this.jobs.some((j) => j.type === 'luuChop')
      || w.flashesInAir().some((f) => (f.owner === c || this.isMate(w, f.owner)) && f.type === 'luuChop' && f.pos.distanceTo(p) < 12);
    const myKind = c.weapon.def.kind;
    const theirKind = e && seenRecently ? e.weapon.def.kind : myKind;
    const look = Math.abs(wrapAngle(yawTo(p.x - c.pos.x, p.z - c.pos.z) - c.yaw));
    const inp: DuelInput = {
      flash,
      tradeable,
      preaimed: look < 10 * DEG,
      enemyWeak,
      // Máu địch: chỉ biết qua sát thương chính mình đã gây (C-FAIR-02)
      enemyLowHp: !!e && (e.damageThisRound.get(c.id) ?? 0) >= 50,
      hp: c.health,
      gunEdge: gunEdge(myKind, theirKind, dist),
      angles: enemiesNear,
      extraEnemies: enemiesNear - alliesNear,
      peeker: true,
      carrier: this.isCarrier,
      awpNoExit: myKind === 'sniper' && dist < DUEL.awpSwapDist * 1.5,
      mustFight: this.committed(w),
    };
    const pressure = (this.matesAlive(w) === 0 ? 0.12 : 0)
      + (w.time - c.lastHurtTime < 2 ? 0.14 : 0);
    this.pressure += (pressure - this.pressure) * 0.35;
    const base = duelScore(inp) + this.confidence * (0.5 + this.traits.aggression)
      - this.pressure * (1.25 - this.traits.patience);
    const bonus = this.star ? starBonus(this.star, this.starCtx(w, enemyWeak)) : 0;
    const score = base + bonus;
    const verdict = duelVerdict(score);
    return { verdict, score, star: bonus > 0 && verdict === 'fight' && duelVerdict(base) !== 'fight' };
  }

  /** Bắt đầu một pha ngôi sao: gọi pha trước khi làm (Q9), chấm kết quả trong STAR.playWindow giây. */
  private beginStarPlay(w: BotWorld) {
    if (w.time < this.starPlayUntil) return;
    this.starPlayUntil = w.time + STAR.playWindow;
    const alone = this.matesAlive(w) === 0;
    this.brain.say(this.c, alone ? 'Leave it to me, I got this!' : "I'm taking this fight, trade me!");
    if (DEBUG_DECISIONS.on) console.debug(`[bot ${this.c.name}] pha ngôi sao (${this.star?.archetype}, rating ${this.star?.rating.toFixed(2)}, form ${this.star?.form.toFixed(2)})`);
  }

  /** TeamBrain báo: bot vừa hạ được địch (true) / vừa bị hạ (false) — chấm pha ngôi sao đang chờ. */
  starResult(success: boolean) {
    if (!this.star || this.starPlayUntil <= 0 || this.lastThinkT > this.starPlayUntil) return;
    this.starPlayUntil = 0;
    if (success) this.starWins++; else this.starFails++;
    this.star = notePlay(this.star, success);
  }

  private learnChoice(w: BotWorld, d: DecisionKind, ruleYes: boolean, yes: string, no: string): boolean {
    const r = this.decisions.decide(this.c.id, d, this.decisionCtx(), w.time, yes, no, ruleYes);
    if (r !== ruleYes && DEBUG_DECISIONS.on) console.debug(`[bot ${this.c.name}] ${d}: ${r ? yes : no} (luật: ${ruleYes ? yes : no})`);
    return r;
  }

  /** `m` có phải đồng đội không. Tử chiến / Vua súng: không ai là đồng đội, kể cả người mặc đồ cùng phe. */
  private isMate(w: BotWorld, m: Character): boolean { return m !== this.c && !areOpponents(this.c, m, isFfa(w)); }

  protected matesAlive(w: BotWorld): number {
    if (w.deathmatch) return 0;   // có hồi sinh: luôn đánh như chỉ còn mình, đuổi theo địch chứ không chờ ai
    let n = 0;
    for (const ch of w.chars) if (ch !== this.c && ch.alive && ch.team === this.c.team) n++;
    return n;
  }

  /**
   * Rút lui theo lực lượng cục bộ (§7.1): R = sức mạnh phe mình gần đây / sức mạnh địch đã biết gần đây.
   * R dưới ngưỡng (≈ 0,6, người liều chịu được thấp hơn) và chưa bị cam kết → ném khói chắn
   * rồi lùi về phía đồng đội, vừa lùi vừa ngắm về phía địch. Máu thấp đang đấu súng mà địch chưa
   * bị thương thì cắt tầm nhìn và lùi.
   */
  private checkFallback(w: BotWorld) {
    const c = this.c, t = w.time;
    if (c.action || this.fallbacks >= RETREAT.maxPerRound) return;
    if (t < this.nextFallbackCheck || this.fallingBack(t)) return;
    this.nextFallbackCheck = t + 0.4;
    const a = this.brain.assignments.get(c.id);
    if (!a || a.kind === 'save' || this.committed(w)) { this.retreatR = Infinity; return; }
    const enemies: ForceUnit[] = [];
    const seenIds = new Set<number>();
    let cx = 0, cz = 0;
    // Súng của địch chưa thấy: coi như cùng loại với súng mình (hai đội thường mua như nhau);
    // địch đang thấy thì nhìn được súng nó cầm
    const myKind = c.slots.primary?.def.kind ?? c.slots.secondary?.def.kind ?? 'pistol';
    for (const [id, m, conf] of this.brain.memory.live(t, 0.25)) {
      if (Math.hypot(m.pos.x - c.pos.x, m.pos.z - c.pos.z) > RETREAT.enemyRadius) continue;
      enemies.push({ x: m.pos.x, z: m.pos.z, hp: 100, armor: true, weapon: myKind, conf });
      seenIds.add(id);
      cx += m.pos.x; cz += m.pos.z;
    }
    // Địch mình đang thấy (bảng chung có thể chưa nhận tin vì độ trễ báo)
    const tg = this.target;
    if (tg && tg.alive && t - this.targetSeenAt < 0.5 && !seenIds.has(tg.id)) {
      enemies.push({ x: tg.pos.x, z: tg.pos.z, hp: 100, armor: tg.armor > 0, weapon: tg.weapon.def.kind, conf: 1 });
      cx += tg.pos.x; cz += tg.pos.z;
    }
    if (!enemies.length) { this.retreatR = Infinity; return; }
    cx /= enemies.length; cz /= enemies.length;
    const unit = (ch: Character): ForceUnit => ({ x: ch.pos.x, z: ch.pos.z, hp: ch.health, armor: ch.armor > 0, weapon: ch.slots.primary?.def.kind ?? ch.slots.secondary?.def.kind ?? 'knife' });
    const allies = w.chars.filter((ch) => ch.alive && this.isMate(w, ch)).map(unit);
    const R = localForceRatio(unit(c), allies, enemies);
    this.retreatR = R;
    const engagedClose = this.state === 'engage' && !!tg && tg.pos.distanceTo(c.pos) < 8;
    // Máu thấp đang đấu súng: chỉ đánh tiếp nếu địch cũng yếu (biết qua sát thương mình đã gây)
    const lowHp = this.state === 'engage' && !!tg && c.health < RETREAT.lowHp && (c.dmgGiven.get(tg.id)?.dmg ?? 0) < 50;
    // Lối giữ chắc (Thủ đã học): lùi sớm hơn; lối ra sớm: lì hơn
    const bias = (this.brain.cautious ? 1.15 : this.brain.aggro ? 0.85 : 1) * (this.isCarrier ? CARRIER.retreatBias : 1);
    // Người mang bom đi một mình mà bị đọ súng tầm xa → tránh mặt, không đổi bom lấy một mạng
    const exposedCarrier = this.isCarrier && this.state === 'engage' && !!tg && tg.pos.distanceTo(c.pos) > CARRIER.avoidRange
      && !w.inBombsite(c.pos.x, c.pos.z) && !allies.some((u) => Math.hypot(u.x - c.pos.x, u.z - c.pos.z) < CARRIER.escortRange);
    const reason = fallbackReason({ matesAlive: allies.length, R, aggression: this.traits.aggression, bias, lowHp, engagedClose, exposedCarrier });
    if (!reason) return;
    // Học: thế này lần trước lùi hay đánh tiếp thì tốt hơn (người mang bom bị bắn xa thì luôn tránh)
    if (reason !== 'carrier' && this.decisions.canAsk(c.id, 'fallback', t) && !this.learnChoice(w, 'fallback', true, 'retreat', 'fight')) {
      // Đã quyết đánh tiếp: giữ quyết định đó, không xét lùi lại ngay
      this.nextFallbackCheck = t + DECISION_LEARN.cooldown;
      return;
    }
    const goal = this.fallbackPoint(w, cx, cz);
    if (!goal) return;
    this.fallbacks++;
    this.fallbackGoal = goal;
    this.fallbackFrom.set(cx, c.pos.y, cz);
    this.fallbackUntil = t + 7 + this.traits.patience * 7;
    this.holdLooks = [];
    this.pathGoal = null;
    if (this.state === 'engage' || this.state === 'search') { this.state = 'move'; this.target = null; }
    // Khói chắn giữa mình và địch
    const dx = cx - c.pos.x, dz = cz - c.pos.z, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(d * 0.6, 7) / d;
    const smoked = this.hasNade('luuKhoi') && this.queueThrow('luuKhoi', _tp.set(c.pos.x + dx * k, c.pos.y, c.pos.z + dz * k), t + 1.6, undefined, true);
    const n = enemies.length;
    const msg = reason === 'carrier' ? 'Core is under fire, backing off!' : reason === 'lowHp' ? "I'm low, falling back!" : n >= 2 ? `Too many (${n})! ${smoked ? 'Smoking, ' : ''}falling back, need help!` : `Bad odds, ${smoked ? 'smoking and ' : ''}falling back!`;
    if (this.isSupporting(t) || !this.brain.requestCover(w, this, goal, this.fallbackFrom)) {
      this.brain.say(c, msg);
      // Bị đông địch: ping chỗ địch (thấy thật); không thì ping rút lui ngay chỗ mình
      if (n >= 2) this.brain.mapPing(c, cx, cz, 'enemy'); else this.brain.mapPing(c, c.pos.x, c.pos.z, 'retreat');
    }
  }

  /** Điểm rút: đi ~14 m về phía đồng đội ở xa địch hơn (hoặc chỗ xuất phát), phải xa địch hơn chỗ đang đứng. */
  private fallbackPoint(w: BotWorld, cx: number, cz: number): P | null {
    const c = this.c;
    const myD = Math.hypot(c.pos.x - cx, c.pos.z - cz);
    const mates = w.chars.filter((ch) => ch.alive && this.isMate(w, ch) && Math.hypot(ch.pos.x - cx, ch.pos.z - cz) > myD + 5)
      .sort((p, q) => p.pos.distanceTo(c.pos) - q.pos.distanceTo(c.pos));
    const home = this.brain.side === 'attack' ? w.map.spawns.attack : w.map.spawns.defend;
    const targets: P[] = [...mates.slice(0, 1).map((m) => ({ x: m.pos.x, z: m.pos.z })), ...home.slice(0, 1)];
    for (const tg of targets) {
      const path = w.nav.findPath(c.pos.x, c.pos.z, tg.x, tg.z, undefined, undefined, undefined, undefined, 14);   // chỉ cần 14 m đầu
      if (!path || !path.length) continue;
      let px = c.pos.x, pz = c.pos.z, acc = 0, q: P = path[path.length - 1];
      for (const nd of path) {
        acc += Math.hypot(nd.x - px, nd.z - pz); px = nd.x; pz = nd.z;
        if (acc >= 14) { q = nd; break; }
      }
      if (Math.hypot(q.x - cx, q.z - cz) > myD + 4) return q;
    }
    return null;
  }

  /**
   * Bom sắp nổ: tính quãng chạy tới chỗ an toàn; hết kịp thì bỏ mọi việc mà chạy, vừa chạy vừa bắn trả
   * nếu đang đấu súng; tới nơi thì đứng canh hướng bom. Bom sẽ được gỡ kịp thì không chạy.
   */
  private escapePlan(w: BotWorld): boolean {
    const c = this.c, t = w.time;
    if (w.bomb.state !== 'planted') { this.escaping = false; this.escapeGoal = null; return false; }
    const bomb = w.bomb.pos;
    const R = bombSafeRadius();
    const dBomb = Math.hypot(c.pos.x - bomb.x, c.pos.z - bomb.z);
    // Chỉ tính khi bom còn ít thời gian (đỡ tốn tìm đường)
    if (!this.escaping && w.bombTimeLeft > 20) return false;
    if (t >= this.nextEscapeCheck) {
      this.nextEscapeCheck = t + 0.4;
      if (!this.escaping && dBomb < R && t >= this.nextEscapePick) { this.nextEscapePick = t + 1.5; this.pickEscape(w, R); }
      // Bên Thủ (đồng đội nếu mình là Thủ, địch nếu mình là Công) có ai đang gỡ xong kịp / còn kịp chạy tới gỡ không
      const meDefend = this.brain.side === 'defend';
      let defuseWillFinish = false, defuseStillPossible = false;
      for (const ch of w.chars) {
        if (!ch.alive || (ch.team === c.team) !== meDefend) continue;
        if (ch.action?.kind === 'defuse' && ch.action.end - t < w.bombTimeLeft) defuseWillFinish = true;
        if (defuseNeed(Math.hypot(ch.pos.x - bomb.x, ch.pos.z - bomb.z), ch.kit) < w.bombTimeLeft) defuseStillPossible = true;
      }
      const runDist = dBomb >= R ? 0 : this.escapeGoal ? this.escapeDist : R - dBomb;
      const go = shouldEscape({ side: this.brain.side, bombTimeLeft: w.bombTimeLeft, runDist, defuseWillFinish, defuseStillPossible });
      if (go && !this.escaping) {
        this.escaping = true;
        if (c.action) w.cancelAction(c);
        this.fallbackGoal = null; this.fallbackUntil = 0;
        this.jobs = [];
        this.fetchItem = null;
        this.holdLooks = [];
        this.pathGoal = null;
        if (this.state === 'search') this.state = 'move';
        if (!this.brain.escapeCalled) { this.brain.escapeCalled = true; this.brain.say(c, "Core's gonna blow, get out!"); }
      } else if (!go && this.escaping && defuseWillFinish) {
        this.escaping = false;
      }
    }
    if (!this.escaping) return false;
    if (c.action) w.cancelAction(c);
    const g = this.escapeGoal;
    // Không có đường nào ra đủ xa: chạy thẳng hướng ngược bom
    if (!g) return false;
    if (dBomb < R && !this.reached(g, 1.5)) {
      if (this.pathGoal !== g) this.setPath(w, g);
      if (this.state !== 'engage') this.state = 'move';
      return true;
    }
    if (this.state === 'engage') return true;
    this.state = 'hold';
    if (!this.holdLooks.length) {
      this.holdLooks = [yawTo(bomb.x - c.pos.x, bomb.z - c.pos.z)];
      this.holdLookIdx = 0;
      this.nextHoldLook = t + 99;
    }
    return true;
  }

  /** Chọn chỗ ra khỏi bán kính nổ gần nhất theo đường đi: thử các hướng về khu xuất phát, các khu và mặt bản đồ. */
  private pickEscape(w: BotWorld, R: number) {
    const c = this.c, bomb = w.bomb.pos;
    const cands: P[] = [...w.map.spawns.attack.slice(0, 2), ...w.map.spawns.defend.slice(0, 2), ...w.map.zones.map((z) => ({ x: (z.minX + z.maxX) / 2, z: (z.minZ + z.maxZ) / 2 }))];
    let best: P | null = null, bestLen = Infinity, far: P | null = null, farD = -1, farLen = 0;
    // Hướng ra xa quả bom thử trước, chỉ thử ESCAPE_PICK.maxTries điểm (mỗi điểm một lần tìm đường)
    const ax = c.pos.x - bomb.x, az = c.pos.z - bomb.z, al = Math.hypot(ax, az) || 1;
    const away = (p: P) => { const dx = p.x - c.pos.x, dz = p.z - c.pos.z; return (dx * ax + dz * az) / ((Math.hypot(dx, dz) || 1) * al); };
    const tries = cands.filter((p) => Math.hypot(p.x - bomb.x, p.z - bomb.z) >= R * 0.6)
      .sort((p, q) => away(q) - away(p)).slice(0, ESCAPE_PICK.maxTries);
    for (const cand of tries) {
      // Đã có lối thoát dài bestLen: đường khác chỉ cần xét tới chừng đó (dài hơn thì chắc chắn không tốt hơn)
      const path = w.nav.findPath(c.pos.x, c.pos.z, cand.x, cand.z, undefined, undefined, undefined, undefined, bestLen);
      if (!path || !path.length) continue;
      let px = c.pos.x, pz = c.pos.z, len = 0, hit: P | null = null;
      for (const nd of path) {
        len += Math.hypot(nd.x - px, nd.z - pz); px = nd.x; pz = nd.z;
        const d = Math.hypot(nd.x - bomb.x, nd.z - bomb.z);
        if (d >= R + 2) { hit = { x: nd.x, z: nd.z }; break; }
        if (d > farD) { farD = d; far = { x: nd.x, z: nd.z }; farLen = len; }
      }
      if (hit && len < bestLen) { bestLen = len; best = hit; }
    }
    if (best) { this.escapeGoal = best; this.escapeDist = bestLen; }
    else if (far) { this.escapeGoal = far; this.escapeDist = farLen; }
  }

  /** Đang rút lui: chạy về điểm rút (địch sát thì bắn trả), tới nơi thì núp canh lối địch theo vào. */
  private fallbackPlan(w: BotWorld): boolean {
    const c = this.c, t = w.time;
    if (!this.fallbackGoal) return false;
    const allies = w.chars.filter((ch) => ch.alive && this.isMate(w, ch) && ch.pos.distanceTo(c.pos) < 12).length;
    const alone = this.matesAlive(w) === 0 && !this.survival(w);
    if (t >= this.fallbackUntil || w.bomb.state === 'planted' || allies >= 2 || alone) {
      if (allies >= 2 && t < this.fallbackUntil) this.brain.say(c, "Help's here, pushing back!");
      this.fallbackGoal = null;
      this.fallbackUntil = 0;
      this.holdLooks = [];
      this.pathGoal = null;
      this.stage = 0;
      return false;
    }
    const g = this.fallbackGoal;
    if (!this.reached(g, 1.5)) {
      // Đang đấu súng: vừa lùi vừa bắn (đi giật lùi theo đường rút)
      if (this.state === 'engage') { if (this.pathGoal !== g) this.setPath(w, g); return true; }
      this.state = 'move';
      if (this.pathGoal !== g) this.setPath(w, g);
      return true;
    }
    if (this.state === 'engage') return true;
    this.state = 'hold';
    if (this.pathGoal !== g) this.pathGoal = g;
    if (!this.holdLooks.length) {
      const f = this.fallbackFrom;
      const yaw = this.lookAlong(w, g, { x: f.x, z: f.z }) ?? yawTo(f.x - g.x, f.z - g.z);
      this.holdLooks = [yaw, yaw + rand(-0.3, 0.3)];
      this.holdLookIdx = 0;
      this.nextHoldLook = t + 3;
    }
    return true;
  }

  /**
   * Kiểm tra góc khi di chuyển (§7.2): tâm đặt ở góc nguy hiểm nhất chưa kiểm tra (đội chia nhau góc),
   * người đi cuối thỉnh thoảng ngoái lại; tới gần góc nguy hiểm thì đi chậm (cắt bánh).
   */
  private thinkAngles(w: BotWorld) {
    const c = this.c, t = w.time;
    if (!c.alive || this.state !== 'move' || this.fallingBack(t) || this.escaping || this.pathIdx >= this.path.length) { this.angleAim = null; return; }
    const n = this.path[this.pathIdx];
    const mdx = n.x - c.pos.x, mdz = n.z - c.pos.z;
    if (Math.hypot(mdx, mdz) < 0.3) return;
    const moveYaw = yawTo(mdx, mdz);
    // Người đi cuối: không đồng đội nào ở phía sau mình (trong 12 m)
    const fx = -Math.sin(moveYaw), fz = -Math.cos(moveYaw);
    let near = 0, behind = 0;
    for (const m of w.chars) {
      if (!m.alive || !this.isMate(w, m)) continue;
      const dx = m.pos.x - c.pos.x, dz = m.pos.z - c.pos.z;
      if (Math.hypot(dx, dz) > 12) continue;
      near++;
      if (dx * fx + dz * fz < -1) behind++;
    }
    c.eye(_eye);
    this.angleAim = this.angles.update(tacticalMapFor(w.map, w.nav), this.brain.angles, w.boxes, {
      t, elapsed: w.roundElapsed, me: c.id, eye: _eye, groundY: c.pos.y, yaw: c.yaw, moveYaw,
      enemySide: this.brain.side === 'attack' ? 'defend' : 'attack',
      rearmost: near > 0 && behind === 0,
    });
    // Cắt bánh: đi chậm (không tiếng) khi sắp ló vào góc nguy hiểm — trừ khi đang ập nhanh / chạy gấp
    const a = this.brain.assignments.get(c.id);
    const hurry = a?.kind === 'fetchBomb' || a?.kind === 'retake' || (this.brain.side === 'attack' && (this.brain.attackStyle === 'fast' || this.brain.goAt !== null)) || w.timeLeft < 35;
    if (this.angleAim?.slice && !hurry && this.traits.patience > 0.25) this.sneak = true;
  }

  /** Có đồng đội cùng đi (không phải người đánh lén) đang ở xa đích hơn mình ≥ 4 m và còn di chuyển. */
  /** Điểm tập kết. Người mang bom đứng lùi về sau vài mét để đồng đội đỡ đạn trước. */
  private stagingPoint(a: Assignment): P {
    const r = a.route, last = r[r.length - 1];
    if (!this.isCarrier || r.length < 2) return last;
    if (this.carrierStage?.from === last) return this.carrierStage.at;
    const prev = r[r.length - 2];
    const d = Math.hypot(prev.x - last.x, prev.z - last.z);
    const k = d > 0.1 ? Math.min(1, CARRIER.stagingBack / d) : 0;
    const at = { x: last.x + (prev.x - last.x) * k, z: last.z + (prev.z - last.z) * k };
    this.carrierStage = { from: last, at };
    return at;
  }

  private trailing(w: BotWorld, wp: P): boolean {
    const c = this.c;
    const me = Math.hypot(wp.x - c.pos.x, wp.z - c.pos.z);
    for (const m of w.chars) {
      if (!m.alive || !this.isMate(w, m) || m.hSpeed() < 1) continue;
      const a = this.brain.assignments.get(m.id);
      if (a?.lurk || a?.kind !== 'attack') continue;
      if (Math.hypot(wp.x - m.pos.x, wp.z - m.pos.z) > me + 4 && m.pos.distanceTo(c.pos) < 30) return true;
    }
    return false;
  }

  /** Hướng nhìn về góc khuất ~7 m dọc đường đi từ at tới to (chỗ địch sẽ ló ra). */
  private lookAlong(w: BotWorld, at: P, to: P): number | null {
    const path = w.nav.findPath(at.x, at.z, to.x, to.z, undefined, undefined, undefined, undefined, 8);   // chỉ cần ~7 m đầu
    if (!path || !path.length) return null;
    let px = at.x, pz = at.z, acc = 0, q: P = path[0];
    for (const n of path) {
      const seg = Math.hypot(n.x - px, n.z - pz);
      q = n;
      if (acc + seg > 7) { const k = (7 - acc) / seg; q = { x: px + (n.x - px) * k, z: pz + (n.z - pz) * k }; break; }
      acc += seg; px = n.x; pz = n.z;
    }
    return Math.hypot(q.x - at.x, q.z - at.z) > 0.5 ? yawTo(q.x - at.x, q.z - at.z) : null;
  }

  /** Đã tới lượt mình ập vào khu chưa (mở đường đi trước, yểm trợ và người mang bom theo sau). */
  private mayGo(w: BotWorld, a: { plant?: boolean; lurk?: boolean; group?: number }) {
    const go = this.brain.goAt;
    if (go === null) return false;
    const delay = a.lurk ? 0 : this.role === 'entry' ? 0 : a.plant ? 1.4 : this.role === 'support' ? (this.jobs.length ? 99 : 1) : 0.6 + this.goJitter;
    // Chia quân: mũi gần khu chờ thêm để hai mũi ló vào cùng lúc
    const sync = a.group !== undefined ? this.brain.groupDelay.get(a.group) ?? 0 : 0;
    return w.time >= go + delay + sync;
  }

  /** Đã tới nơi. Đích nằm trong vật cản thì tới chỗ gần nhất đi được cũng là tới, không thì bot đứng im ở cuối đường. */
  private reached(p: P, r: number) {
    const { x, z } = this.c.pos, e = this.pathEnd;
    return Math.hypot(x - p.x, z - p.z) < r || (!!e && p === this.pathGoal && Math.hypot(x - e.x, z - e.z) < 1);
  }
  /** Cuối đường đi, chỉ có khi đường dừng trước đích (đích không đứng được). */
  private pathEnd: P | null = null;

  private setPath(w: BotWorld, goal: P) {
    this.pathGoal = goal;
    this.lastRepath = w.time;
    const avoid = this.brain.threatAvoid(w.time);
    if (this.blocked && this.blocked.until > w.time) {
      avoid.push({ x: this.blocked.x, z: this.blocked.z, r: 1.3 });
    }
    // Không có góc chết cần né: đồng đội Thủ cùng về một khu thì chia lối (né mềm đường họ đang đi)
    const lanes = avoid.length ? [] : this.brain.laneAvoid(this, this.c.pos, goal);
    this.path = w.nav.findPath(this.c.pos.x, this.c.pos.z, goal.x, goal.z, this.c.pos.y, goal.y, avoid.length ? avoid : undefined, SNIPER_THREAT.avoidCost) ?? [];
    if (lanes.length && this.path.length) {
      const alt = w.nav.findPath(this.c.pos.x, this.c.pos.z, goal.x, goal.z, this.c.pos.y, goal.y, lanes, LANE_SPLIT.avoidCost);
      const len = (p: P[]) => NavGrid.pathLength(this.c.pos.x, this.c.pos.z, p);
      if (alt?.length && len(alt) <= len(this.path) * LANE_SPLIT.maxExtra) this.path = alt;
    }
    const end = this.path.at(-1);
    this.pathEnd = end && Math.hypot(end.x - goal.x, end.z - goal.z) > 1 ? end : null;
    this.pathIdx = 0;
    this.pathStart = { x: this.c.pos.x, z: this.c.pos.z };
  }

  /** Đích và phần đường còn lại đang đi (cho đồng đội chia lối), null nếu không đi đâu. */
  route(): { goal: P; rest: P[] } | null {
    if (!this.pathGoal || this.pathIdx >= this.path.length) return null;
    return { goal: this.pathGoal, rest: this.path.slice(this.pathIdx) };
  }

  /** Điểm nhắm khi đang đi tới điểm đường thứ i: theo đoạn (điểm trước → điểm i), không nhắm thẳng điểm i. */
  private aimOnPath(i: number) {
    return pursuitPoint(i > 0 ? this.path[i - 1] : this.pathStart, this.path[i], this.c.pos);
  }

  /** Góc chết mới (đội báo): đường đang đi cắt qua vùng đó thì tìm đường khác (tránh vùng chưa có khói che). */
  dodgeThreat(w: BotWorld) {
    if (!this.pathGoal || this.pathIdx >= this.path.length || this.state === 'engage') return;
    const zones = this.brain.threatAvoid(w.time);
    const rest = this.path.slice(this.pathIdx);
    if (rest.some((q) => zones.some((z) => (q.x - z.x) ** 2 + (q.z - z.z) ** 2 < z.r * z.r)
      || this.brain.waitingSmoke(q.x, q.z, w.time))) this.setPath(w, this.pathGoal);
  }

  /** Các hướng cần canh khi đứng giữ: theo đường địch có thể tới. */
  private ensureHoldLooks(w: BotWorld, at: P) {
    if (this.holdLooks.length) return;
    const kind = this.brain.assignments.get(this.c.id)?.kind;
    // Phòng thủ: canh đúng các lối phe Tấn công đi vào (điểm trên các tuyến đường trong tầm 45 m)
    const entries: P[] = [];
    if (this.brain.side === 'defend' && kind !== 'retake' && kind !== 'save') {
      for (const site of w.map.sites) for (const route of w.map.routes[site]) {
        const near = route.filter((q) => Math.hypot(q.x - at.x, q.z - at.z) < 45);
        if (near.length) entries.push(near[near.length - 1]);
      }
      if (!entries.length) entries.push(w.map.spawns.attack[0]);
    }
    const targets: P[] = kind === 'postPlant'
      ? [w.map.spawns.defend[0], { x: 0, z: 0 }, ...w.map.sites.map((s) => w.map.siteCenters[s]), w.map.spawns.attack[0]]
      : entries.length
        ? entries
        : this.brain.side === 'defend'
          ? [w.map.spawns.attack[0], ...w.map.sites.map((s) => w.map.siteCenters[s]), { x: 0, z: 0 }]
          : [w.map.spawns.defend[0], { x: 0, z: -10 }];
    for (const tgt of targets) {
      if (Math.hypot(tgt.x - at.x, tgt.z - at.z) < 12) continue;
      const path = w.nav.findPath(at.x, at.z, tgt.x, tgt.z, undefined, undefined, undefined, undefined, 8);   // chỉ cần ~7 m đầu
      if (!path || !path.length) continue;
      // Điểm cách ~7 m dọc đường đi — chính là góc khuất địch sẽ ló ra
      let px = at.x, pz = at.z, acc = 0, q: P = path[0];
      for (const n of path) {
        const seg = Math.hypot(n.x - px, n.z - pz);
        q = n;
        if (acc + seg > 7) { const k = (7 - acc) / seg; q = { x: px + (n.x - px) * k, z: pz + (n.z - pz) * k }; break; }
        acc += seg; px = n.x; pz = n.z;
      }
      const yaw = yawTo(q.x - at.x, q.z - at.z);
      if (!this.holdLooks.some((y) => Math.abs(wrapAngle(y - yaw)) < 15 * DEG)) this.holdLooks.push(yaw);
    }
    // Ngẫu nhiên lối canh đầu tiên (mỗi người một kiểu)
    if (this.holdLooks.length > 1 && Math.random() < 0.5) this.holdLooks.reverse();
    if (!this.holdLooks.length) this.holdLooks.push(this.c.yaw);
    this.holdLookIdx = 0;
    this.nextHoldLook = w.time + 2 + this.traits.patience * 5;
  }

  // ───────────────────────── Ngắm ─────────────────────────

  private aimPoint(e: Character, out: Vector3) {
    if (e.kneel > 0) return e.aimAt(this.aimHead ? 'head' : 'chest', out);   // đang quỳ đặt / gỡ bom: thân cúi thấp, đầu chìa ra trước
    const h = e.height();
    return out.set(e.pos.x, e.pos.y + (this.aimHead ? headCenterY(e.crouchAmt) : h * 0.68), e.pos.z);
  }

  /** Đáng quay sang nhìn không: đang chạy mà chỗ đó xa và lệch hẳn đường đi thì chỉ cần nhớ. */
  private worthTurning(at: P, t: number): boolean {
    const c = this.c, dx = at.x - c.pos.x, dz = at.z - c.pos.z;
    if (this.state !== 'move' || this.pathIdx >= this.path.length || this.fallingBack(t) || Math.hypot(dx, dz) < CALM_LOOK.farR) return true;
    const n = this.pathAhead(CALM_LOOK.ahead[1]);
    return Math.abs(wrapAngle(yawTo(dx, dz) - yawTo(n.x - c.pos.x, n.z - c.pos.z))) < CALM_LOOK.farOff * DEG;
  }

  /** Điểm cách `left` m dọc đường còn phải đi. */
  private pathAhead(left: number): P {
    let x = this.c.pos.x, z = this.c.pos.z, y = this.c.pos.y;
    for (let i = this.pathIdx; i < this.path.length; i++) {
      const n = this.path[i], d = Math.hypot(n.x - x, n.z - z);
      if (d >= left) return { x: x + ((n.x - x) * left) / d, z: z + ((n.z - z) * left) / d, y };
      left -= d; x = n.x; z = n.z; y = n.y ?? y;
    }
    return { x, z, y };
  }

  /** Chỗ nhìn lúc đi: điểm xa nhất trên đường còn thấy được, dò lại mỗi 0,15 giây. Nhìn xa thì hướng đổi từ từ, không giật theo từng điểm đường. */
  private roadLook(w: BotWorld): P {
    if (this.road && w.time < this.roadAt + 0.15 && this.road.path === this.path) return this.road.at;
    const A = CALM_LOOK.ahead;
    let at = this.pathAhead(A[A.length - 1]);
    this.c.eye(_eye);
    for (const d of A.slice(0, -1)) {
      const q = this.pathAhead(d);
      if (!lineOfSight(w.boxes, _eye, _tp2.set(q.x, (q.y ?? this.c.pos.y) + 1.4, q.z))) continue;
      at = q; break;
    }
    this.road = { at, path: this.path };
    this.roadAt = w.time;
    return at;
  }
  private road: { at: P; path: P[] } | null = null;
  private roadAt = -1;

  /** Hướng nhìn đang giữ lúc không bắn, và giữ tới lúc nào (sau một lần quay lớn). */
  private calmYaw = 0;
  private calmUntil = 0;
  private urgentUntil = 0;
  /** Tốc độ quay đầu gần đây (độ/giây). */
  private turnRate = 0;
  private steady() { return this.turnRate < CALM_LOOK.steadyTurn; }
  /** Vừa quay lớn xong thì giữ hướng một lúc rồi mới quay lớn tiếp; việc gấp thì quay ngay. */
  private settleLook(want: number, t: number, urgent: boolean): number {
    if (Math.abs(wrapAngle(want - this.calmYaw)) > CALM_LOOK.bigTurn * DEG) {
      if (!urgent && t < this.calmUntil) return this.calmYaw;
      this.calmUntil = t + CALM_LOOK.settle;
    }
    return this.calmYaw = want;
  }

  private updateAim(w: BotWorld, dt: number) {
    const c = this.c;
    const t = w.time;
    /** Nhìn lúc rảnh: đi đường, soi góc, nghe tiếng. Quay từ tốn, không đổi hướng liên tục. */
    let calm = false;
    c.eye(_eye);
    // Ngoài lúc giao tranh: mặc định nhìn ngang (thân trên không cúi theo góc nhìn cũ, vd. sau khi ném lựu)
    let wantYaw = this.lookYaw, wantPitch = this.state === 'engage' ? this.lookPitch : 0;
    let speed = this.d.aimSpeed * 0.6;

    // Rung tay: bước ngẫu nhiên êm
    const j = this.d.jitter * DEG;
    this.jitYaw += (gauss() * j - this.jitYaw) * Math.min(1, dt * 4);
    this.jitPitch += (gauss() * j * 0.6 - this.jitPitch) * Math.min(1, dt * 4);

    const job = this.jobs[0];
    if (this.state === 'throw' && job?.sol) {
      wantYaw = job.sol.yaw;
      wantPitch = job.sol.pitch - THROW.pitchBias;
      speed = this.d.aimSpeed;
    } else if (t < this.dodgeUntil && (this.state !== 'engage' || this.dodgeEnemy)) {
      // Quay mặt khỏi quả chớp của đồng đội (hoặc quả "chớp" địch vừa thấy bay tới), vừa đủ để không lóa, về phía gần nhất
      const flash = yawTo(this.dodgeFrom.x - c.pos.x, this.dodgeFrom.z - c.pos.z), off = wrapAngle(c.yaw - flash), need = FLASH_READ.awayDeg * DEG;
      wantYaw = Math.abs(off) >= need ? c.yaw : flash + (off < 0 ? -need : need) * 1.05;
      wantPitch = 0;
      speed = this.d.aimSpeed;
    } else if (this.state === 'engage' && this.target && t >= this.reactAt) {
      const e = this.target;
      this.aimPoint(e, _tp);
      // Bám theo vị trí cuối cùng thấy nếu vừa khuất
      if (t - this.targetSeenAt > 0.15) {
        const aimHeight = this.difficulty === 'nightmare' ? _tp.y - e.pos.y : e.sightHeight() * 0.8;
        _tp.set(this.lastSeenPos.x, this.lastSeenPos.y + aimHeight, this.lastSeenPos.z);
      }
      const dx = _tp.x - _eye.x, dy = _tp.y - _eye.y, dz = _tp.z - _eye.z;
      // Chỉnh tâm dần (hụt/lố rồi kéo lại)
      const decay = Math.exp(-this.d.errorDecay * (0.6 + this.traits.aim * 0.8) * dt);
      this.errYaw *= decay;
      this.errPitch *= decay;
      // Ghìm giật: bù một phần mẫu giật
      const [ry, rp] = patternAt(c.weapon.def, c.recoil);
      wantYaw = yawTo(dx, dz) + this.errYaw + this.jitYaw + ry * DEG * this.d.recoilComp;
      wantPitch = pitchTo(dx, dy, dz) + this.errPitch + this.jitPitch - rp * DEG * this.d.recoilComp;
      speed = this.d.aimSpeed;
    } else if (this.state === 'engage' && this.target) {
      // Chưa phản xạ kịp: vẫn nhìn như cũ
    } else if (t < this.sprayUntil && this.state === 'hold') {
      // Xả vào khói phủ bom: quét ngang quanh bom, bù giật như lúc bắn thật
      const bx = this.sprayAt.x - _eye.x, bz = this.sprayAt.z - _eye.z, len = Math.hypot(bx, bz) || 1;
      const sw = Math.sin(t * 3.2) * SMOKE_SPRAY.sweep;
      const dx = bx - (bz / len) * sw, dz = bz + (bx / len) * sw;
      const [ry, rp] = patternAt(c.weapon.def, c.recoil);
      wantYaw = yawTo(dx, dz) + ry * DEG * this.d.recoilComp;
      wantPitch = pitchTo(dx, this.sprayAt.y - _eye.y, dz) - rp * DEG * this.d.recoilComp;
      speed = this.d.aimSpeed;
    } else if (this.state === 'search') {
      const dx = this.lastSeenPos.x - _eye.x, dz = this.lastSeenPos.z - _eye.z;
      wantYaw = yawTo(dx, dz);
      wantPitch = pitchTo(dx, this.lastSeenPos.y + 1.5 - _eye.y, dz);
    } else if (this.attention && t < this.attentionUntil && this.worthTurning(this.attention, t)) {
      const dx = this.attention.x - _eye.x, dz = this.attention.z - _eye.z;
      wantYaw = yawTo(dx, dz);
      wantPitch = clamp(pitchTo(dx, this.attention.y + 1.5 - _eye.y, dz), -0.3, 0.3);
      // Vừa thấy đồng đội ngã: quay phắt súng về phía kẻ bắn
      if (t < this.witnessTurnUntil) speed = this.d.aimSpeed * WITNESS.turnBoost;
      else calm = true;
    } else if (this.fallingBack(t) && this.state === 'move') {
      // Rút lui: đi giật lùi, tâm vẫn hướng về phía địch (không quay lưng)
      const f = this.fallbackFrom;
      const dx = f.x - _eye.x, dz = f.z - _eye.z;
      wantYaw = yawTo(dx, dz);
      wantPitch = clamp(pitchTo(dx, f.y + 1.5 - _eye.y, dz), -0.3, 0.3);
      speed = this.d.aimSpeed;
    } else if (this.angleAim && this.state === 'move') {
      // Kiểm tra góc: tâm đặt sẵn ở góc nguy hiểm, đúng độ cao đầu
      const g = this.angleAim;
      const dx = g.x - _eye.x, dz = g.z - _eye.z;
      wantYaw = yawTo(dx, dz);
      wantPitch = clamp(pitchTo(dx, g.y - _eye.y, dz), -0.4, 0.4);
      speed = this.d.aimSpeed * 0.75;
      calm = true;
    } else if (this.state === 'hold' && this.holdLooks.length) {
      if (t > this.nextHoldLook) {
        this.holdLookIdx = (this.holdLookIdx + 1) % this.holdLooks.length;
        // Hướng chính (lối địch tới) được canh lâu gấp đôi
        this.nextHoldLook = t + (2.5 + this.traits.patience * 6 + Math.random() * 2) * (this.holdLookIdx === 0 ? 2 : 0.7);
      }
      wantYaw = this.holdLooks[this.holdLookIdx];
      wantPitch = 0;
    } else if (this.path.length && this.pathIdx < this.path.length) {
      // Di chuyển: tâm ngang tầm đầu, hướng về phía trước đường đi
      const n = this.roadLook(w);
      const dx = n.x - c.pos.x, dz = n.z - c.pos.z;
      if (Math.hypot(dx, dz) > 0.5) wantYaw = yawTo(dx, dz);
      wantPitch = 0;
      calm = true;
    }
    // Vừa bị bắn thì coi là gấp
    const urgent = t < this.urgentUntil || t - c.lastHurtTime < 0.6;
    if (calm) wantYaw = this.settleLook(wantYaw, t, urgent);   // quay vẫn nhanh: quay chậm thì thua súng (đo 2027-01-02: 42 % so với 49 %)
    else { this.calmYaw = wantYaw; this.calmUntil = 0; }
    // Không bắn / không ném thì đứng thẳng: chỉ ngẩng / cúi rất nhẹ
    if (this.state !== 'engage' && this.state !== 'throw' && !(t < this.sprayUntil)) wantPitch = clamp(wantPitch, -0.1, 0.1);
    this.lookYaw = wantYaw;
    this.lookPitch = wantPitch;

    const dyaw = wrapAngle(wantYaw - c.yaw);
    const dpitch = wantPitch - c.pitch;
    const k = 1 - Math.exp(-speed * dt);
    const maxStep = this.d.maxTurn * DEG * dt;
    const step = clamp(dyaw * k, -maxStep, maxStep);
    c.yaw = wrapAngle(c.yaw + step);
    this.turnRate += (Math.abs(step) / DEG / Math.max(dt, 1e-3) - this.turnRate) * Math.min(1, dt * 5);
    c.pitch = clamp(c.pitch + clamp(dpitch * k, -maxStep, maxStep), -1.4, 1.4);
  }

  // ───────────────────────── Bắn ─────────────────────────

  private updateFire(w: BotWorld) {
    const c = this.c;
    const t = w.time;
    if (this.state === 'throw') { this.updateThrow(w); return; }
    const e = this.target;
    if (c.blindUntil > t) return;
    // Bắn ngắt nhịp vào khói phủ bom khi có dấu hiệu đối thủ đang gỡ.
    if (this.state === 'hold' && t < this.sprayUntil && (c.weapon.def.slot === 'primary' || c.weapon.def.slot === 'secondary')) {
      c.eye(_eye);
      const dx = this.sprayAt.x - _eye.x, dz = this.sprayAt.z - _eye.z;
      if (t >= this.sprayNextTap && Math.abs(wrapAngle(yawTo(dx, dz) - c.yaw)) < 6 * DEG && c.canFire(t)) {
        w.tryFire(c, true);
        this.sprayNextTap = t + (this.sprayHard ? SMOKE_SPRAY.defuseTapGap : SMOKE_SPRAY.tapGap);
      }
      return;
    }
    if (this.state !== 'engage' || !e || !e.alive || t < this.reactAt || t - this.targetSeenAt > 0.25) {
      if (this.burst > 0 && t - c.lastShotTime > 0.3) this.burst = 0;
      return;
    }
    if (t < this.burstPauseUntil) return;
    c.eye(_eye);
    this.aimPoint(e, _tp);
    const dist = _eye.distanceTo(_tp);
    const dx = _tp.x - _eye.x, dy = _tp.y - _eye.y, dz = _tp.z - _eye.z;
    const [ry, rp] = patternAt(c.weapon.def, c.recoil);
    // Hướng đạn thật = tâm + giật
    const shotYaw = c.yaw - ry * DEG, shotPitch = c.pitch + rp * DEG;
    const errY = Math.abs(wrapAngle(yawTo(dx, dz) - shotYaw));
    const errP = Math.abs(pitchTo(dx, dy, dz) - shotPitch);
    const size = this.aimHead ? 0.14 : 0.28;
    const tol = Math.atan(size / Math.max(1, dist)) * this.d.fireTolerance + 0.004;
    if (errY > tol * 1.4 || errP > tol * 1.4) return;
    if (!lineOfSight(w.boxes, _eye, _tp) || w.smokeBlocks(_eye, _tp)) return;
    // Tâm đã vào người địch: updateMove sẽ khựng lại (counter-strafe) nếu súng cần đứng yên mới bắn chuẩn
    this.aimOnAt = t;

    const kind = c.weapon.def.kind;
    // Súng bắn tỉa: phải đứng yên và ngắm ống
    if (kind === 'sniper' && (c.hSpeed() > 1.2 || (c.scope === 0 && dist > 5))) return;
    // Dừng lại rồi mới bắn (súng trường)
    if (this.stopToShoot && kind === 'rifle' && c.hSpeed() > c.weapon.def.speed * 0.36 && dist > 6) return;
    // Súng săn ở xa: phí đạn
    if (kind === 'shotgun' && dist > 22) return;
    // Dao: chỉ chém khi địch trong tầm (vung vào không khí làm thân trên góc nhìn thứ ba luôn chạy clip chém)
    if (kind === 'knife' && dist > c.weapon.def.range + 0.3) return;

    // Loạt ngắn để súng kịp hồi tâm, kể cả khi địch ở gần.
    if (this.burst === 0) {
      this.burstMax = (dist > 28 ? 2 : dist > 14 ? 4 : dist > 6 ? 6 : 10) * (c.weapon.def.spinUp?.hold ? 4 : 1);   // súng 6 nòng giật nhẹ, bắn dài cho nòng khỏi mất đà
    }
    if (c.weapon.def.automatic) {
      if (c.canFire(t)) {
        w.tryFire(c, true);
        this.burst++;
      }
    } else if (c.canFire(t) && (this.difficulty === 'nightmare' || t - c.lastShotTime > 60 / c.weapon.def.rpm * rand(1.2, 1.8))) {
      w.tryFire(c, true);
      this.burst++;
    }
    if (this.burst >= this.burstMax) {
      this.burst = 0;
      this.burstPauseUntil = t + (dist > 28 ? rand(0.3, 0.55) : rand(0.2, 0.35));
    }
  }

  // ───────────────────────── Di chuyển ─────────────────────────

  private updateMove(w: BotWorld, dt: number) {
    const c = this.c;
    const t = w.time;
    let wx = 0, wz = 0;
    c.walking = this.sneak && (this.state === 'move' || this.state === 'search');
    c.wantCrouch = false;
    if (c.action) {
      c.wantCrouch = true;
      c.move(0, 0, false, dt, w.boxes);
      return;
    }
    if (this.state === 'throw' || this.holdingAfterDeath(t)) {
      c.move(0, 0, false, dt, w.boxes);
      return;
    }

    if (this.state === 'engage' && this.target && t >= this.reactAt - 0.1) {
      const e = this.target;
      const dx = e.pos.x - c.pos.x, dz = e.pos.z - c.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const shooting = t - c.lastShotTime < 0.25;
      const kind = c.weapon.def.kind;
      // Tâm đã vào địch mà súng cần đứng yên (súng trường dừng-bắn, bắn tỉa): khựng lại bắn, kể cả đang rút lui —
      // trước đây bot cứ chạy (lắc / lùi) nên không bao giờ đủ chậm để bóp cò
      const aimOn = t - this.aimOnAt < 0.2 && t - this.targetSeenAt < 0.25;
      const mustStop = aimOn && !this.escaping && (kind === 'sniper' || (this.stopToShoot && kind === 'rifle' && dist > 6));
      if (mustStop) {
        // Bấm ngược hướng đang trôi cho dừng nhanh (counter-strafe)
        const sp = Math.hypot(c.vel.x, c.vel.z);
        if (sp > 1) { wx = -c.vel.x / sp; wz = -c.vel.z / sp; }
      } else if ((this.escaping || this.fallingBack(t)) && this.path.length && this.pathIdx < this.path.length && (dist > 7 || this.escaping)) {
        // Rút lui / chạy khỏi bom khi đang giao tranh: đi theo đường rút, mặt vẫn hướng về địch
        while (this.pathIdx < this.path.length && this.reached(this.path[this.pathIdx], 0.7)) this.pathIdx++;
        const n = this.aimOnPath(Math.min(this.pathIdx, this.path.length - 1));
        wx = n.x - c.pos.x; wz = n.z - c.pos.z;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l; wz /= l;
      } else if (this.anchored && dist > 5) {
        // Giữ góc: đứng yên bắn (đứng thẳng, không cúi — cúi lên cúi xuống trông giật cục)
      } else if (kind === 'sniper') {
        // Bắn tỉa: đứng yên, thỉnh thoảng lùi lại sau khi bắn
        if (t - c.lastShotTime < 0.6 && t - c.lastShotTime > 0.1 && this.traits.patience < 0.5) { wx = -dx / dist * 0.6; wz = -dz / dist * 0.6; }
      } else if (kind === 'shotgun' && dist > 10) {
        wx = dx / dist; wz = dz / dist; // áp sát
      } else if (shooting && this.stopToShoot) {
        // Khựng lại để bắn chuẩn (đứng thẳng)
      } else {
        // Lắc trái/phải (peek) quanh vị trí, liều thì áp sát
        if (t > this.strafeUntil) {
          this.strafeDir = Math.random() < 0.5 ? -1 : 1;
          this.strafeUntil = t + rand(0.35, 0.9);
        }
        const px = -dz / dist, pz = dx / dist;
        wx = px * this.strafeDir;
        wz = pz * this.strafeDir;
        if (this.traits.aggression > 0.6 && dist > 15) { wx += dx / dist * 0.8; wz += dz / dist * 0.8; }
        if (c.weapon.def.kind === 'knife') { wx = dx / dist; wz = dz / dist; }
        if (!w.nav.isFree(c.pos.x + wx * 0.8, c.pos.z + wz * 0.8, c.pos.y)) { this.strafeDir *= -1; wx = -wx; wz = -wz; }
      }
    } else if (this.state === 'engage') {
      // đang phản xạ: giữ nguyên quán tính
    } else if (c.isReloading(t) && t - this.targetSeenAt < 4 && this.state !== 'hold') {
      // Nạp đạn: lùi về chỗ khuất, tránh xa chỗ địch vừa thấy
      const dx = c.pos.x - this.lastSeenPos.x, dz = c.pos.z - this.lastSeenPos.z;
      const l = Math.hypot(dx, dz) || 1;
      if (l < 30 && w.nav.isFree(c.pos.x + dx / l, c.pos.z + dz / l, c.pos.y)) { wx = dx / l; wz = dz / l; c.walking = false; }
    } else if (this.state !== 'hold' && this.path.length) {
      // Đi tới chỗ đứng của điểm ném: điểm cuối phải tới thật sát (ném theo thông số sẵn)
      const exact = !!this.jobs[0]?.lineup;
      const tolAt = (i: number) => (exact && i === this.path.length - 1 ? 0.2 : 0.7);
      while (this.pathIdx < this.path.length && this.reached(this.path[this.pathIdx], tolAt(this.pathIdx))) this.pathIdx++;
      if (this.pathIdx < this.path.length) {
        const n = this.aimOnPath(this.pathIdx);
        wx = n.x - c.pos.x; wz = n.z - c.pos.z;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l; wz /= l;
        if (exact && this.pathIdx === this.path.length - 1 && this.reached(this.path[this.pathIdx], 1.5)) c.walking = true;
        // Gần chỗ có địch → đi chậm cho khỏi phát tiếng
        if (this.state === 'search' && this.traits.patience > 0.6 && c.pos.distanceTo(this.lastSeenPos) < 15) c.walking = true;
      } else this.path = [];
    } else if (this.state === 'hold' && this.closeIn) {
      const dx = this.closeIn.x - c.pos.x, dz = this.closeIn.z - c.pos.z, l = Math.hypot(dx, dz);
      if (l > BOMB_CLOSE_IN.reach) { wx = dx / l; wz = dz / l; c.walking = true; }
    } else if (this.state === 'hold' && this.pathGoal) {
      const g = this.pathGoal;
      const d = Math.hypot(g.x - c.pos.x, g.z - c.pos.z);
      if (d > 0.8 && this.path.length && this.pathIdx < this.path.length) {
        while (this.pathIdx < this.path.length && this.reached(this.path[this.pathIdx], 0.7)) this.pathIdx++;
        const n = this.aimOnPath(Math.min(this.pathIdx, this.path.length - 1));
        wx = n.x - c.pos.x; wz = n.z - c.pos.z;
        const l = Math.hypot(wx, wz) || 1;
        wx /= l; wz /= l;
      } else if (this.attention && t < this.attentionUntil && (this.traits.aggression > 0.45 || this.survival(w)) && c.weapon.def.kind !== 'sniper') {
        // Ló góc: bước ngang ra nhìn một chút rồi rút lại (bị đông hơn: ló nhanh lấy thông tin rồi núp)
        if (t > this.peekNext) {
          const surv = this.survival(w);
          this.peekNext = t + (surv ? rand(...SURVIVAL.peekEvery) : rand(1.4, 2.8));
          this.peekUntil = t + (surv ? rand(...SURVIVAL.peekLen) : rand(0.22, 0.35));
          this.peekDir = Math.random() < 0.5 ? -1 : 1;
        }
        const out = t < this.peekUntil ? 1 : t < this.peekUntil + 0.25 ? -1 : 0;
        if (out) {
          const px = Math.cos(c.yaw) * this.peekDir * out, pz = -Math.sin(c.yaw) * this.peekDir * out;
          if (w.nav.isFree(c.pos.x + px * 1.2, c.pos.z + pz * 1.2, c.pos.y)) { wx = px; wz = pz; }
        }
      }
    }

    // Giữ hướng tránh vật cản qua nhiều khung hình. Dừng ngay khi hết ý định đi.
    if (this.sidestep) {
      if (t >= this.sidestep.until || (!wx && !wz) || this.state === 'engage' || c.action) this.sidestep = null;
      else { wx = this.sidestep.x; wz = this.sidestep.z; }
    }
    // Góc chết đang chờ khói nở: đứng ngoài chờ, không bước vào đường bắn (đang đứng trong thì đi tiếp cho ra)
    if ((wx || wz) && this.state !== 'engage' && !this.brain.waitingSmoke(c.pos.x, c.pos.z, t)
      && this.brain.waitingSmoke(c.pos.x + wx * 1.5, c.pos.z + wz * 1.5, t)) { wx = 0; wz = 0; }
    // Không bước vào vùng lửa (đang đứng trong lửa thì đi tiếp cho ra)
    if ((wx || wz) && !w.inFire(c.pos.x, c.pos.y, c.pos.z) && w.inFire(c.pos.x + wx * 1.3, c.pos.y, c.pos.z + wz * 1.3)) { wx = 0; wz = 0; }

    // Kẹt → nhảy và tìm đường lại
    const wishing = Math.hypot(wx, wz) > 0.1;
    // Tốc độ vẫn có thể cao khi đổi hướng liên tục ở mép vật cản.
    const navigating = wishing && !c.action && this.state !== 'engage' && !!this.pathGoal;
    if (!navigating || !this.progressAt || c.pos.distanceToSquared(this.progressPos) > 0.6 ** 2) {
      this.progressAt = navigating ? t : 0;
      this.progressPos.copy(c.pos);
    }
    const stalled = navigating && t - this.progressAt > 1.4;
    if (wishing && (c.hSpeed() < 0.6 || stalled) && c.onGround) {
      this.stuckTime += dt;
      if (this.stuckTime > 0.8 || stalled) {
        this.stuckTime = 0;
        if (stalled) {
          this.progressAt = t;
          this.progressPos.copy(c.pos);
          const job = this.jobs[0];
          if (job?.lineup && this.pathGoal && job.lineup.from.x === this.pathGoal.x
            && job.lineup.from.z === this.pathGoal.z && this.reached(this.pathGoal, 1.5)) {
            // Điểm đích không thể tới đủ sát. Bỏ yêu cầu đứng chính xác thay vì lặp đường cũ.
            job.lineup = undefined;
            job.dropWhy = 'path';
            this.path = [];
            this.pathGoal = null;
          }
          // Đã vào vùng đứng chờ, không cố ép tới đúng tâm khi đồng đội chắn lối.
          if (this.state === 'hold' && this.pathGoal && this.reached(this.pathGoal, 1.6) && !this.jobs[0]?.lineup) {
            this.path = [];
            this.sidestep = null;
            c.move(0, 0, false, dt, w.boxes);
            this.jumpNext = false;
            return;
          }
          this.blocked = { x: c.pos.x + wx * 1.4, z: c.pos.z + wz * 1.4, until: t + 4 };
        }
        if (this.pathGoal && (stalled || t - this.lastRepath > 1.5)) this.setPath(w, this.pathGoal);
        if (!c.action && this.state !== 'engage') {
          const dir = this.escapeDir;
          this.escapeDir = -dir;
          for (const k of [dir, -dir]) {
            const x = -wz * k, z = wx * k;
            const tx = c.pos.x + x, tz = c.pos.z + z;
            if (w.nav.walkable(c.pos.x, c.pos.z, tx, tz, c.pos.y, c.pos.y)
              && !w.inFire(tx, c.pos.y, tz) && !this.brain.waitingSmoke(tx, tz, t)) {
              this.sidestep = { x, z, until: t + 0.18 };
              break;
            }
          }
        }
        if (!this.sidestep) this.jumpNext = true;
      }
    } else this.stuckTime = Math.max(0, this.stuckTime - dt);

    c.move(wx, wz, this.jumpNext, dt, w.boxes);
    this.jumpNext = false;
  }
}

function pick2<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)]; }
