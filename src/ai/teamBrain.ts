import { Vector3 } from 'three';
import { PersonalityDeck } from './personality';
import { pick, rand, shuffle } from '../core/math';
import type { Character, Side, Team } from '../game/character';
import { lossBonus, type BuyId } from '../game/economy';
import type { Match } from '../game/match';
import { RULES } from '../game/match';
import { WEAPONS, type GrenadeId } from '../game/weapons';
import type { MapData, P } from '../world/mapData';
import { lineOfSight } from '../world/collision';
import { Bot, ROLE_NAME, type Role } from './bot';
import { BOMB_GUARD, CORE_LEAD, COURAGE, HELP_ROTATE, LANE_SPLIT, LINEUPS, MEMORY, OPPONENTS, PLAYER_CALL, PLAYER_RETREAT, RETAKE, RETREAT, ROTATE, SNIPER_THREAT, SPLIT, STAR } from './config';
import { assignStars, normalStar, updateForm } from './star';
import { DecisionLearner } from './decisions';
import { OpponentBook } from './opponents';
import { DeathMap } from './tactics/deathMap';
import { headingSite, walkToSite } from './headingRead';
import { lineupDB, type Lineup, type LineupQuery, type PendingLineup } from './lineups';
import { attackPlays, defendPlays, Learner, PLAY_NAME, roundReward, type AttackPlay, type AttackStyle, type DefendPlay } from './learning';
import { canHear } from './perception/hearing';
import { confidence, TeamMemory, type InfoSource } from './perception/memory';
import { TeamAngles } from './tactics/angleCheck';
import { estimateWinProb } from './tactics/forceRatio';
import { buyPlan } from './tactics/buyPlan';
import { pickHiddenPlant } from './tactics/hiddenPlant';
import { retakeStages } from './tactics/retake';
import { CalloutQueue, hurtText, killText, mateDownText, respawnKillText } from './team/callouts';
import type { BotWorld, Difficulty, SiteId, SoundEvent } from './types';

/** Loại ping bản đồ bot dùng (khớp PingKind của giao diện). */
export type BotMapPingKind = 'enemy' | 'spot' | 'coming' | 'help' | 'retreat' | 'bomb';

export type { SiteId };

/** Bot đọc radar: số địch tối thiểu để kéo cả đội / gọi giúp, giây giao lại chỗ đứng, bán kính (m) bị áp sát, số địch dồn khu để Công đổi khu. */
const RADAR_RALLY = { minEnemies: 2, refresh: 3, helpR: 15, fightR: 40, stack: 3 };

export type AssignKind = 'attack' | 'hold' | 'fetchBomb' | 'postPlant' | 'retake' | 'save';

export interface Assignment {
  kind: AssignKind;
  site: SiteId | 'mid';
  route: P[];          // các điểm qua trước khi vào mục tiêu
  goal: P;             // điểm đứng cuối cùng
  fakeSite?: SiteId;   // tấn công giả: đi về khu này trước
  followPlayer?: boolean;
  /** Người thật mà bot đi theo / đứng canh (chơi online có thể có nhiều người thật trong đội). */
  leaderId?: number;
  /** Người mang bom: tới goal thì đặt bom. */
  plant?: boolean;
  /** Người được giao gỡ bom. */
  defuse?: boolean;
  /** Chờ ở điểm tập kết (điểm cuối route) cho tới khi cả đội ập vào. */
  wait?: boolean;
  /** Đánh lén: đi đường vòng, chậm, không tiếng. */
  lurk?: boolean;
  /** Phòng thủ: đứng canh cạnh người chơi (cùng phe), che hướng người chơi không nhìn. */
  guardPlayer?: boolean;
  /** Phòng thủ: đứng canh quả bom địch làm rơi (goal là chỗ đứng, nhìn vào bom). */
  watchBomb?: boolean;
  /** Phòng thủ: khoá điểm đứng (vd. "A:2") để học chỗ nào hay hạ được / hay chết. */
  holdKey?: string;
  /** Chia quân: chỉ số mũi (theo tuyến đường) để đồng bộ thời điểm ló vào. */
  group?: number;
  /** Phòng thủ: ra sớm bắt góc ở điểm này trên đường địch tới, nhìn về phía lookAt. */
  early?: P;
  earlyLook?: P;
  /** Đứng ở điểm ra sớm tới giây thứ mấy của vòng thì lùi về goal. */
  earlyUntil?: number;
}

/** Tên khu vực trên bản đồ → cách gọi tiếng Anh trên bộ đàm. */
const CALLOUT_EN: Record<string, string> = {
  'A · Chợ': 'A site', 'Cổng chợ': 'Market Gate', 'B · Ngã tư': 'B site', 'Công viên': 'Park',
  'Đường lớn': 'Long Street', 'Hẻm nhỏ': 'Alley', 'Nối A': 'A Connector', 'Nối B': 'B Connector',
};
const NADE_SAY: Record<GrenadeId, string> = { luuKhoi: 'Smoke', luuChop: 'Flash', luuNo: 'Nade', luuChay: 'Molly', luuMoi: 'Decoy' };
const ROLE_ORDER: Role[] = ['support', 'flex', 'entry', 'lurker', 'sniper'];

/** Khoảng cách mặt bằng từ điểm tới đường gấp khúc. */
function distToPolyline(p: P, ps: P[]): number {
  if (ps.length === 1) return Math.hypot(p.x - ps[0].x, p.z - ps[0].z);
  let best = Infinity;
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t));
  }
  return best;
}
/** Hai tuyến trùng lối bao nhiêu (0..1): tỉ lệ điểm (bỏ điểm cuối sát khu) nằm trong 7 m của tuyến kia. */
function pathSimilarity(a: P[], b: P[]): number {
  const frac = (x: P[], y: P[]) => {
    const pts = x.length > 1 ? x.slice(0, -1) : x;
    return pts.filter((p) => distToPolyline(p, y) < 7).length / (pts.length || 1);
  };
  return Math.max(frac(a, b), frac(b, a));
}

/** Loại não bot: bộ cũ hoặc bộ mới theo cẩm nang (để so ai thông minh hơn). */
export type BrainKind = 'classic' | 'pro';

/** Tầng đội: kế hoạch vòng, chia người, mua đồ, bom, trí nhớ chung về vị trí địch. */
export class TeamBrain {
  /** Chia tính cách cho bot của đội: 5 bot đầu luôn khác nhau. */
  readonly personalities = new PersonalityDeck();
  /** Não nào đang chơi: 'classic' (bot cũ) hoặc 'pro' (src/ai/pro, theo cẩm nang bot pro). */
  readonly kind: BrainKind = 'classic';
  /** Tạo bot cá nhân đi kèm não đội này (não pro tạo ProBot). */
  createBot(c: Character, difficulty: Difficulty): Bot { return new Bot(c, difficulty, this); }
  side: Side = 'attack';
  /** Bảng thông tin chung: địch đã biết (thấy / nghe / đồng đội báo), độ tin cậy giảm dần. */
  memory = new TeamMemory();
  /** Lúc gần nhất đội tận mắt thấy từng địch (cho radar của người chơi). */
  sighted = new Map<number, number>();
  protected observedPrices = new Map<number, number>();
  private noise: { pos: Vector3; time: number } | null = null;
  private coordination = 0;
  reactionOffset = 0;

  hearNoise(pos: Vector3, time: number) {
    if (!this.noise || time > this.noise.time) this.noise = { pos: pos.clone(), time };
  }
  /** Góc đã kiểm tra / đang có người ngắm (chia góc khi đi nhóm). */
  angles = new TeamAngles();
  private callouts = new CalloutQueue();
  /** Chia quân: mũi gần hơn chờ thêm bấy nhiêu giây để hai mũi ló vào cùng lúc. */
  groupDelay = new Map<number, number>();
  /** Số lần bị lừa xoay quân trong trận (tăng ngưỡng tín hiệu mạnh). */
  private fakedRotations = 0;
  /** Đồng đội vừa ngã (vị trí, lúc) — tín hiệu một khu đang bị đánh. */
  private recentDeaths: { x: number; z: number; time: number }[] = [];
  /**
   * Góc chết đang biết (SNIPER_THREAT): chỗ đồng đội ngã + hướng kẻ bắn. smokeAt: lúc khói che xong (null = không
   * có khói → tránh vùng tới hết hạn).
   */
  private threats: { x: number; z: number; kx: number; kz: number; until: number; smokeAt: number | null; soundOnly?: boolean }[] = [];
  private heardSnipers = new Map<number, { time: number; exposed: boolean }>();
  /** Lần ném theo điểm ném đang chờ kết quả để học (§10.4). */
  private pendingLineups: PendingLineup[] = [];
  /** Đếm cho mô phỏng: số lần ném theo điểm ném, số lần thành công. */
  lineupStats = { thrown: 0, judged: 0, success: 0 };
  /** Học trong trận: góc địch hay đứng bắn (tăng độ phổ biến góc nguy hiểm gần đó). */
  cornerBoost: P[] = [];
  plan: SiteId = 'A';
  fake = false;
  fakeSwitchAt = 25;
  /** Bộ tự học: chọn lối chơi theo kinh nghiệm thắng thua. */
  learner: Learner;
  /** Lối chơi vòng này. */
  play: AttackPlay | DefendPlay = 'A-default';
  attackStyle: AttackStyle = 'default';
  /** Thủ chọn lối giữ chắc: bot lùi sớm hơn khi bị dồn. */
  cautious = false;
  /** Thủ chọn lối ra sớm: bot ít lùi hơn. */
  aggro = false;
  private buyMode: 'pistol' | 'full' | 'force' | 'eco' = 'full';
  /** Lựa chọn mua cần chấm điểm cuối vòng này (force: vòng này; eco: vòng full buy sau eco). */
  private buyLearn: { key: string; mode: 'force' | 'eco' } | null = null;
  /** Vừa eco do bộ học chọn: khoá tình huống, chờ vòng full buy kế tiếp để chấm. */
  private ecoLearn: string | null = null;
  /** Công: vòng này bot đã thấy khói phủ lên bom đã đặt (Thủ khói rồi gỡ) — học thói quen Thủ. */
  private bombSmoked = false;

  /** Bot báo: khói đang phủ bom đã đặt. */
  noteBombSmoked() { if (this.side === 'attack' && this.planted) this.bombSmoked = true; }
  /** Thủ hay ném khói lên bom rồi gỡ cỡ nào (0..1, đã học qua các vòng / các trận trên bản đồ này). */
  smokeDefuseHabit() { return this.learner.smokeDefuseHabit(); }
  assignments = new Map<number, Assignment>();
  private followDecided = false;
  private lastPlanCheck = 0;
  rotatedTo: SiteId | null = null;
  private rotatedAt = 0;
  /** Chỗ giao trước khi xoay của những người đã xoay (để "Fake, về lại!" trả về đúng chỗ cũ). */
  private beforeRotate = new Map<number, Assignment>();
  /** Lựu địch nghe được theo khu (đếm "từ 3 quả lựu trở lên cùng lúc" — Setup Cong Thu.md mục 3). */
  private nadeLog: { site: SiteId; time: number }[] = [];
  private nadeSeen = new WeakSet<object>();
  private rushed = false;
  protected planted = false;
  /** Đã có người hô chạy khỏi bom trong vòng này. */
  escapeCalled = false;
  protected saving = false;
  private carrierId: number | null = null;
  /** Thời điểm cả đội bắt đầu ập vào khu (null: chưa). */
  executeAt: number | null = null;
  /** Thời điểm người mở đường xông vào (sau khi chớp nổ). */
  goAt: number | null = null;
  /** Chiếm lại khu sau khi bom đặt: thời điểm cả nhóm cùng vào (null: đang tập trung). */
  retakeGoAt: number | null = null;
  /** Số địch còn sống (cập nhật mỗi nhịp). */
  enemyAlive = 5;
  /** Vòng này đã ra lệnh "địch chết hết, chạy vào gỡ" chưa. */
  private clearRush = false;
  /** Số người sống bên mình trừ bên địch. */
  advantage = 0;
  private nadeCooldown = 0;
  private midRotated = false;
  /** Phòng thủ: số lần phe địch đánh vào mỗi khu ở các vòng trước (để đoán và dồn người). */
  private enemyHits: Record<SiteId, number> = { A: 0, B: 0, C: 0 };
  /** Khu địch đánh vào trong vòng này (ghi lại cuối vòng). */
  private hitSite: SiteId | null = null;
  /** Lần cuối mỗi khu có động (thấy / nghe địch, đồng đội ngã gần đó) — để suy ra khu im lặng lâu. */
  private siteContact = new Map<SiteId, number>();
  /** Khu đã cho người dư xoay đi vì im lặng lâu (mỗi khu một lần mỗi vòng). */
  private quietSent = new Set<SiteId>();
  /** Người chơi thật (để không điều bot đang đi kèm người chơi), cập nhật mỗi nhịp. */
  private lastPlayer: Character | null = null;
  /** Công: mức địch dồn người ở từng khu (số Thủ thấy ở khu vượt quá 2, cộng dồn và phai dần qua các vòng). */
  private siteHeavy: Record<SiteId, number> = { A: 0, B: 0, C: 0 };
  /** Công: các Thủ đã thấy ở khu mình đánh trước khi bom đặt (vòng này). */
  private defSeen: Record<SiteId, Set<number>> = { A: new Set(), B: new Set(), C: new Set() };
  private antiExecCd = 0;
  private delayCd = 0;
  private lastSay = new Map<string, number>();
  private lastSpot = new Map<string, number>();
  /** Bot nói qua bộ đàm (chỉ hiện với đội của người chơi). */
  onSay: (c: Character, text: string, pingAt?: Vector3) => void = () => {};
  /**
   * Bot ping bản đồ (như người chơi giữ M) theo tình huống: địch đánh khu, vào khu, chiếm lại, cần hỗ trợ, rút lui.
   * Đồng đội bot làm theo qua chính quyết định của não đội; người chơi thấy dấu trên màn hình / radar / bản đồ lớn.
   */
  onMapPing: (c: Character, x: number, z: number, kind: BotMapPingKind) => void = () => {};
  private lastMapPing = new Map<number, number>();
  private lastTeamMapPing = -1e9;

  /** Bot c ping bản đồ ở (x, z): mỗi bot tối đa 1 lần / 5 giây, cả đội 1 lần / 1,5 giây (không rối bản đồ). */
  mapPing(c: Character, x: number, z: number, kind: BotMapPingKind) {
    if (c.human || !c.alive) return;
    const now = performance.now();
    if (now - (this.lastMapPing.get(c.id) ?? -1e9) < 5000 || now - this.lastTeamMapPing < 1500) return;
    this.lastMapPing.set(c.id, now);
    this.lastTeamMapPing = now;
    this.onMapPing(c, x, z, kind);
  }

  /**
   * Bot ping "Cần hỗ trợ": 1 đồng đội bot gần nhất (không phải người gọi) tới chỗ đó và đáp lại, như khi người chơi ping.
   */
  private botHelp(w: BotWorld, caller: Character, at: Vector3) {
    if (w.phase !== 'live') return;
    const alive = this.bots.filter((b) => b.c.alive && b.c !== caller && b.state !== 'engage' && !b.isSupporting(w.time));
    const sent = alive.length ? this.sendHelpers(w, caller, at, alive).slice(0, 1) : [];
    if (sent[0]) setTimeout(() => this.say(sent[0], `Copy, coming to ${this.placeName(at.x, at.z)}!`), 700);
  }

  /** Các bot của đội (cập nhật mỗi vòng / mỗi nhịp). */
  private bots: Bot[] = [];
  botOf(c: Character): Bot | undefined { return this.bots.find((b) => b.c === c); }

  /** Vòng quyết định (cuối hiệp, match point của một trong hai đội, hiệp phụ) — cửa sổ ngôi sao Q-WIN-03, L6. */
  keyRound = false;
  /** Đội đang eco vòng này (cửa sổ ngôi sao Q-WIN-01). */
  get ecoRound() { return this.buyMode === 'eco'; }
  /** Theo dõi trong vòng để chấm phong độ (Q6): số người đã ngã (cả hai bên, theo đội này thấy), người chết đầu tiên. */
  private roundKillsSeen = 0;
  private firstDeath: { id: number; time: number; traded: boolean } | null = null;
  private openingKiller: number | null = null;

  /** Chia mức ngôi sao (Q1) cho các bot chưa có: cả đội lần đầu (1–2 ngôi sao), bot vào thay người chơi giữa trận thì mức thường. */
  private ensureStars(bots: Bot[]) {
    const fresh = bots.filter((b) => !b.star);
    if (!fresh.length) return;
    if (fresh.length === bots.length) {
      const st = assignStars(bots.map((b) => b.traits.aim * 0.6 + b.traits.aggression * 0.4), bots.map((b) => b.role));
      bots.forEach((b, i) => { b.star = st[i]; });
    } else for (const b of fresh) b.star = normalStar(b.role);
  }

  /**
   * decisions: tạo hồ sơ học riêng cho từng bot; opponents: hồ sơ từng đối thủ (dùng chung hai đội,
   * mỗi đội tra hồ sơ người bên kia). Không truyền: chỉ nhớ trong bộ nhớ (test).
   */
  constructor(public team: Team, protected map: MapData,
    readonly decisions = new DecisionLearner(), private opponents = new OpponentBook(map.id),
    /** Bản đồ chỗ chết theo phe (dùng chung hai đội, lưu máy theo bản đồ). */
    readonly deaths = new DeathMap(map.id), private nav?: BotWorld['nav']) {
    this.learner = new Learner(map.id);
  }

  /** Người bên kia (cập nhật mỗi nhịp từ thế giới game). */
  protected enemies: Character[] = [];
  /** Phòng thủ: đối thủ phe Công đã bị thấy gần khu nào trong vòng (để ghi khu họ hay đánh). */
  private attackSeen = new Map<number, SiteId>();
  private get enemySide(): Side { return this.side === 'attack' ? 'defend' : 'attack'; }

  /** Phòng thủ: đội vừa tự tay hạ người cầm bom (biết chỗ bom rơi). */
  private bombDropSeen = false;
  /** Bot đang canh bom → nhiệm vụ trước đó (trả lại khi bom được nhặt / đặt). */
  private bombGuards = new Map<number, Assignment | undefined>();

  /** Đồng đội vừa hạ người cầm bom của địch: bom rơi ngay chỗ đó, cả đội biết. */
  onEnemyBombDrop() { if (this.side === 'defend') this.bombDropSeen = true; }

  /**
   * Phòng thủ: bom địch nằm dưới đất mà đội biết chỗ → bot gần nhất (đang không đấu súng / gỡ bom) chạy tới điểm
   * cách bom BOMB_GUARD.dist m, đứng canh nhìn vào bom. Bom được nhặt lên / đặt xuống → trả lại nhiệm vụ cũ.
   */
  private guardDroppedBomb(w: BotWorld, alive: Bot[]) {
    const bomb = w.bomb;
    const dropped = bomb.state === 'dropped';
    if (!dropped) this.bombDropSeen = false;
    const known = dropped && (this.bombDropSeen
      || w.chars.some((c) => c.alive && c.team === this.team && Math.hypot(c.pos.x - bomb.pos.x, c.pos.z - bomb.pos.z) < BOMB_GUARD.knowRadius));
    if (!known) {
      for (const [id, prev] of this.bombGuards) {
        const b = alive.find((x) => x.c.id === id);
        if (b && this.assignments.get(id)?.watchBomb) {
          if (prev) this.assignments.set(id, prev); else this.assignments.delete(id);
          b.onNewAssignment();
        }
      }
      this.bombGuards.clear();
      return;
    }
    for (const id of [...this.bombGuards.keys()]) if (!alive.some((b) => b.c.id === id)) this.bombGuards.delete(id);
    const want = this.advantage >= 2 ? BOMB_GUARD.guardsAhead : BOMB_GUARD.guards;
    if (this.bombGuards.size >= want) return;
    const free = alive.filter((b) => !this.bombGuards.has(b.c.id) && !b.c.action && b.state !== 'engage' && !this.assignments.get(b.c.id)?.defuse)
      .sort((a, b) => a.c.pos.distanceTo(bomb.pos) - b.c.pos.distanceTo(bomb.pos));
    for (const b of free.slice(0, want - this.bombGuards.size)) {
      // Chỗ đứng nhìn thẳng thấy bom (không bị tường che), gần đường bot tới nhất
      const g = this.bombWatchSpot(w, b.c.pos);
      this.bombGuards.set(b.c.id, this.assignments.get(b.c.id));
      const site = this.nearestSite(bomb.pos.x, bomb.pos.z).s;
      this.assignments.set(b.c.id, { kind: 'hold', site, route: [], goal: { x: g.x, z: g.z }, watchBomb: true });
      b.onNewAssignment();
      if (this.bombGuards.size === 1) { this.say(b.c, `Core's down ${this.placeName(bomb.pos.x, bomb.pos.z)}, I'm watching it!`); this.mapPing(b.c, bomb.pos.x, bomb.pos.z, 'bomb'); }
    }
  }

  /**
   * Chỗ đứng canh bom rơi: trên ô đi được, cách bom khoảng BOMB_GUARD.dist m, từ tầm mắt NHÌN THẤY bom
   * (tia dò không bị hộp va chạm nào che). Trong các chỗ đạt, lấy chỗ có đường đi ngắn nhất từ bot.
   * Không chỗ nào thấy bom thì lùi về cách cũ (điểm trên đường thẳng từ bom về phía bot).
   */
  private bombWatchSpot(w: BotWorld, from: Vector3): P {
    const bp = w.bomb.pos;
    const target = new Vector3(bp.x, bp.y + 0.25, bp.z);
    const eye = new Vector3();
    const cands: { x: number; z: number; d: number }[] = [];
    for (const r of BOMB_GUARD.radii) {
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        const x = bp.x + Math.cos(a) * r, z = bp.z + Math.sin(a) * r;
        if (!w.nav.isFree(x, z, bp.y)) continue;
        const g = w.nav.centerOf(w.nav.nearestFree(x, z, bp.y));
        if (Math.hypot(g.x - x, g.z - z) > 0.8) continue;
        eye.set(g.x, bp.y + 1.6, g.z);
        if (!lineOfSight(w.boxes, eye, target)) continue;
        // Đứng giữa trống ngay sát bom thì dễ chết: ưu tiên chỗ cách đúng BOMB_GUARD.dist
        cands.push({ x: g.x, z: g.z, d: Math.hypot(g.x - from.x, g.z - from.z) + Math.abs(r - BOMB_GUARD.dist) * 1.5 });
      }
    }
    cands.sort((p, q) => p.d - q.d);
    let best: P | null = null, bestLen = Infinity;
    for (const c of cands.slice(0, 5)) {
      // Chỉ cần biết có ngắn hơn bestLen không: dừng làm mượt khi đã dài bằng (kết quả như tính hết đường)
      const path = w.nav.findPath(from.x, from.z, c.x, c.z, undefined, undefined, undefined, undefined, bestLen);
      if (!path) continue;
      let len = 0, px = from.x, pz = from.z;
      for (const q of path) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
      if (len < bestLen) { bestLen = len; best = { x: c.x, z: c.z }; }
    }
    if (best) return best;
    const dx = from.x - bp.x, dz = from.z - bp.z, d = Math.hypot(dx, dz) || 1;
    const k = Math.min(d, BOMB_GUARD.dist) / d;
    const g = w.nav.centerOf(w.nav.nearestFree(bp.x + dx * k, bp.z + dz * k));
    return { x: g.x, z: g.z };
  }

  /** Các khu bom của bản đồ đang chơi. */
  private get sites(): SiteId[] { return this.map.sites; }
  private isSite(id: string | undefined): id is SiteId { return !!id && (this.map.sites as string[]).includes(id); }
  /** Khu gần điểm (x, z) nhất và khoảng cách tới tâm khu đó. */
  private nearestSite(x: number, z: number): { s: SiteId; d: number } {
    let s = this.sites[0], d = Infinity;
    for (const k of this.sites) {
      const c = this.map.siteCenters[k], dd = Math.hypot(x - c.x, z - c.z);
      if (dd < d) { d = dd; s = k; }
    }
    return { s, d };
  }

  /** Khu hay chết đã có người trong đội cảnh báo / ném chớp vòng này (theo tên khu): cả đội chỉ nhắc một lần. */
  deathWarned = new Set<string>();

  /** Câu đầu vòng: lần lượt mỗi người nói một câu, để không nghe mãi một giọng (người dùng 2027-01-02). */
  private talkTurn = 0;
  private nextTalker<T>(list: readonly T[]): T { return list[this.talkTurn++ % list.length]; }

  say(c: Character, text: string) {
    const k = c.id + text;
    const now = performance.now();
    if (now - (this.lastSay.get(k) ?? -1e9) < 4000) return;
    this.lastSay.set(k, now);
    this.onSay(c, text);
  }

  /**
   * Bot vừa thấy địch: ghi lên bảng thông tin sau độ trễ gọi 0,3–0,8 giây và xếp lịch câu báo
   * có đếm số địch ("2 đứa vào Chợ!"). Bản thân bot thấy thì biết ngay.
   */
  spot(c: Character, e: Character, time: number, teamwork = 0.5) {
    const [a, b] = MEMORY.calloutDelay;
    const delay = a + (b - a) * Math.random() * (1.3 - teamwork * 0.6);
    this.report(e, e.pos, time, 'seen', a + (delay - a) * (1 - this.coordination * 0.5));
    const name = this.placeName(e.pos.x, e.pos.z);
    const isSite = !!this.map.zones.find((z) => this.isSite(z.id) && e.pos.x >= z.minX && e.pos.x <= z.maxX && e.pos.z >= z.minZ && e.pos.z <= z.maxZ);
    this.callouts.sighting(c, e.id, name, isSite, e.pos, time, teamwork);
  }

  /** Bị bắn mà không thấy kẻ bắn: báo chỗ mình đứng (tối đa 1 lần / 4 giây mỗi người). */
  hurtCall(c: Character, time: number, w?: BotWorld) {
    const k = `hurt${c.id}`;
    if (time - (this.lastSpot.get(k) ?? -1e9) < 4) return;
    this.lastSpot.set(k, time);
    this.say(c, hurtText(this.placeName(c.pos.x, c.pos.z)));
    // Bị bắn mà không thấy ai, máu dưới nửa: ping cần hỗ trợ, một đồng đội tới
    if (w && c.health < 50 && time - (this.lastSpot.get(`help${c.id}`) ?? -1e9) > 10) {
      this.lastSpot.set(`help${c.id}`, time);
      this.mapPing(c, c.pos.x, c.pos.z, 'help');
      this.botHelp(w, c, c.pos);
    }
  }

  /** Vừa hạ một địch: báo còn mấy đứa, đứa nào yếu máu ở đâu (biết qua sát thương đội mình gây ra). */
  killCall(w: BotWorld, killer: Character, victim?: Character) {
    if (w.deathmatch) {
      if (victim) this.say(killer, respawnKillText(this.placeName(victim.pos.x, victim.pos.z)));
      return;
    }
    const enemies = w.chars.filter((ch) => ch.team !== this.team && ch.alive);
    let weakAt: string | null = null;
    for (const e of enemies) {
      let dealt = 0;
      for (const m of w.chars) if (m.team === this.team) dealt += m.dmgGiven.get(e.id)?.dmg ?? 0;
      const info = this.memory.get(e.id);
      if (dealt >= 50 && info && w.time - info.time < 6) { weakAt = this.placeName(info.pos.x, info.pos.z); break; }
    }
    this.say(killer, killText(enemies.length, weakAt));
  }

  /** Đấu đội: đồng đội bot còn sống gần chỗ `victim` ngã nhất (trong 25 m) báo cho cả đội. */
  mateDownCall(victim: Character) {
    const near = this.bots.filter((b) => b.c.alive && b.c !== victim)
      .map((b) => ({ c: b.c, d: b.c.pos.distanceTo(victim.pos) })).filter((x) => x.d < 25).sort((a, b) => a.d - b.d)[0];
    if (near) this.say(near.c, mateDownText(victim.name, this.placeName(victim.pos.x, victim.pos.z)));
  }

  /** Tên nơi để báo (một nơi chỉ có một tên): khu bom "A · Chợ", giữa theo tên mid của map, còn lại theo callout gần nhất. */
  placeName(x: number, z: number): string {
    const zone = this.map.zones.find((zn) => x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ);
    if (this.isSite(zone?.id)) return `${zone!.id} site`;
    if (zone?.id === 'mid') return this.map.midName;
    if (zone?.id === 'D') return 'Defender Spawn';
    if (zone?.id === 'T') return 'Attacker Spawn';
    let best = this.map.callouts[0], bd = Infinity;
    for (const co of this.map.callouts) { const d = Math.hypot(co.x - x, co.z - z); if (d < bd) { bd = d; best = co; } }
    return CALLOUT_EN[best.name] ?? best.name;
  }

  /** Chia vai trò: tay ngắm tốt nhất bắn tỉa, liều nhất mở đường, kiên nhẫn nhất yểm trợ, (tấn công) đôi khi 1 người đánh lén. */
  private assignRoles(bots: Bot[], side: Side, lurk: boolean | null = null) {
    for (const b of bots) b.role = 'flex';
    if (!bots.length) return;
    const free = [...bots];
    const take = (key: (b: Bot) => number): Bot | undefined => {
      if (!free.length) return undefined;
      free.sort((a, b) => key(b) - key(a));
      return free.shift();
    };
    if (bots.length >= 3) { const s = take((b) => b.traits.aim); if (s) s.role = 'sniper'; }
    const e = take((b) => b.traits.aggression); if (e) e.role = 'entry';
    const sp = take((b) => b.traits.patience); if (sp) sp.role = 'support';
    if (side === 'attack' && bots.length >= 4 && (lurk ?? Math.random() < 0.45)) {
      const l = take((b) => b.traits.patience * 0.6 + (1 - b.traits.aggression) * 0.4); if (l) l.role = 'lurker';
    }
    this.ensureStars(bots);
    for (const b of bots) b.c.roleName = ROLE_NAME[b.role] + (b.star && b.star.rating >= STAR.starMin ? ' ★' : '');
  }

  newRound(side: Side, bots: Bot[], player: Character | null) {
    this.deathWarned.clear();
    this.side = side;
    this.coordination = this.learner.support(side);
    this.reactionOffset = this.learner.reactionOffset(side);
    this.bots = bots;
    this.memory.reset();
    this.sighted.clear();
    this.observedPrices.clear();
    this.noise = null;
    this.callouts.reset();
    this.groupDelay.clear();
    this.recentDeaths = [];
    this.threats = [];
    this.heardSnipers.clear();
    // Góc học được: chỗ địch đã bắn chết đồng đội (trong trận) + góc hay chết đã lưu (phe Công)
    const learned = side === 'attack' ? this.sites.map((s) => this.learner.hotspot(s)).filter((p): p is P => !!p) : [];
    // Hồ sơ đối thủ: chỗ quen của từng người bên kia (phe họ chơi vòng này) — mỗi chỗ tính 2 lần cho nặng ký
    const enemySide: Side = side === 'attack' ? 'defend' : 'attack';
    const habits = this.opponents.habits(this.enemies, enemySide).slice(0, 4);
    // Chỗ địch hay đứng bắn chết phe mình (bản đồ chỗ chết, qua nhiều trận)
    const killers = this.deaths.hotspots(side, 4).map((h) => h.from);
    this.angles.reset([...learned, ...this.cornerBoost, ...habits.flatMap((h) => [h.at, h.at]), ...killers]);
    this.attackSeen.clear();
    this.bombGuards.clear();
    this.bombDropSeen = false;
    const warn = habits.find((h) => this.enemies.some((e) => e.human && e.name === h.name));
    if (warn && bots.length && Math.random() < OPPONENTS.warnChance) {
      const place = this.placeName(warn.at.x, warn.at.z);
      const b = bots[Math.floor(Math.random() * bots.length)];
      this.say(b.c, `Careful, ${warn.name} likes to sit ${place}!`);
    }
    this.assignments.clear();
    this.roundKillsSeen = 0;
    this.firstDeath = null;
    this.openingKiller = null;
    this.followDecided = false;
    this.rotatedTo = null;
    this.beforeRotate.clear();
    this.nadeLog = [];
    this.rushed = false;
    this.planted = false;
    this.escapeCalled = false;
    this.saving = false;
    this.carrierId = null;
    this.lastPlanCheck = -10;
    this.executeAt = null;
    this.goAt = null;
    this.retakeGoAt = null;
    this.clearRush = false;
    this.calls = [];
    this.coreHeading = null;
    this.coreSwitchAt = -1e9;
    this.coreCalled = false;
    this.routeSite = null;
    this.generatedPlan = null;
    this.routeDied = false;
    this.advantage = 0;
    this.nadeCooldown = 0;
    this.midRotated = false;
    this.hitSite = null;
    this.siteContact.clear();
    this.quietSent.clear();
    for (const s of this.sites) this.defSeen[s].clear();
    this.radarSwitched = false;
    this.radarHelpAt.clear();
    this.antiExecCd = 0;
    this.delayCd = 0;
    this.cautious = false;
    this.aggro = false;
    if (side === 'attack') {
      // Tự học: chọn khu + lối đánh theo kinh nghiệm thắng thua (vẫn thử lối khác)
      // Thua 2 vòng liền: cấm lối của 2 vòng đó; thua cả 2 ở cùng một khu thì đổi hẳn sang khu kia
      const lost = this.learner.lostStreak('attack');
      const lostSite = lost && lost.every((r) => r.play[0] === lost[0].play[0]) ? lost[0].play[0] as SiteId : null;
      const play = this.learner.choose<AttackPlay>('attack', attackPlays(this.sites), this.attackPrior(), lostSite ? (p) => p[0] === lostSite : undefined);
      this.play = play;
      const [site, style] = play.split('-') as [SiteId, AttackStyle];
      this.plan = site;
      this.attackStyle = style;
      this.fake = style === 'fake';
      this.fakeSwitchAt = rand(18, 28);
      this.assignRoles(bots, side, style === 'slow' ? true : style === 'fast' ? false : null);
      if (lost && bots[0]) this.say(this.nextTalker(bots).c, lostSite ? `Lost twice at ${lostSite}, switching to ${site}!` : 'Lost twice, switching it up!');
      this.announcePlay(bots, 'attack', play, `${site} — ${PLAY_NAME[style]}`);
      this.assignAttack(bots, player);
    } else {
      this.assignRoles(bots, side);
      // Đọc thói quen địch: khu nào bị đánh nhiều gấp đôi khu kia → dồn 3 người về đó (thỉnh thoảng
      // vẫn chia đều để địch không đoán được)
      // (khu bị đánh nhiều nhất, gấp đôi khu nhiều thứ hai)
      const hits = [...this.sites].sort((p, q) => this.enemyHits[q] - this.enemyHits[p]);
      const total = this.sites.reduce((n, s) => n + this.enemyHits[s], 0);
      const habit: SiteId | null = total >= 3 && this.enemyHits[hits[0]] >= this.enemyHits[hits[1]] * 2 ? hits[0] : null;
      // Tự học: chọn cách xếp người; thói quen địch trong trận này được cộng điểm thêm
      const lost = this.learner.lostStreak('defend');
      // Hồ sơ đối thủ: người chơi thật bên kia hay đánh một khu (qua các trận) → cộng điểm dồn người về đó
      const lean = this.opponents.siteLean(this.enemies.filter((e) => e.human));
      const prior = this.defendPrior(habit);
      if (lean && this.isSite(lean.site)) {
        const k = `stack${lean.site}` as DefendPlay;
        prior[k] = (prior[k] ?? 0) + OPPONENTS.stackBonus;
      }
      const play = this.learner.choose<DefendPlay>('defend', defendPlays(this.sites), prior);
      this.play = play;
      this.cautious = play === 'passive';
      this.aggro = play === 'aggro';
      const stack: SiteId | null = play.startsWith('stack') && this.isSite(play.slice(5)) ? play.slice(5) as SiteId : null;
      if (lost && bots[0]) this.say(this.nextTalker(bots).c, 'Lost twice, switching it up!');
      this.announcePlay(bots, 'defend', play, PLAY_NAME[play]);
      // 2 khu: 2-1-2 (stack: 3 người một khu). 3 khu: mỗi khu 1 người + giữa + thêm một người khu A
      // (stack: 2 người khu đó, mỗi khu kia 1, 1 giữa).
      const others = this.sites.filter((s) => s !== stack);
      const order: (SiteId | 'mid')[] = this.sites.length >= 3
        ? (stack ? [stack, others[0], others[1], stack, 'mid'] : ['A', 'B', 'C', 'mid', 'A'])
        : stack ? [stack, others[0], stack, 'mid', stack] : ['A', 'B', 'A', 'B', 'mid'];
      const slots = order.slice(0, bots.length);
      if (stack && stack === habit && bots[0]) this.say(this.nextTalker(bots).c, `They keep hitting ${stack}, stacking ${stack}!`);
      else if (stack && lean && stack === lean.site && bots[0]) this.say(this.nextTalker(bots).c, `${lean.name} usually hits ${stack}, stacking ${stack}!`);
      // Bắn tỉa giữ B (khu đánh xa), các vai còn lại chia đều
      const ordered = [...bots].sort((a, b) => (b.role === 'sniper' ? 1 : 0) - (a.role === 'sniper' ? 1 : 0));
      if (ordered[0]?.role === 'sniper' && slots.includes('B')) { slots.splice(slots.indexOf('B'), 1); slots.unshift('B'); }
      const used: Record<string, number> = {};
      // Điểm đứng: chỗ nào từng hạ được nhiều / ít chết được ưu tiên (có nhiễu nên mỗi vòng vẫn khác)
      const lists: Partial<Record<SiteId | 'mid', ReturnType<TeamBrain['rankHolds']>>> = { mid: this.rankHolds('mid') };
      for (const s of this.sites) lists[s] = this.rankHolds(s);
      let early = 0;
      const maxEarly = this.aggro ? 2 : this.cautious ? 0 : 1;
      const earlyChance = this.aggro ? 0.9 : 0.4;
      ordered.forEach((b, i) => {
        const site = slots[i];
        const k = used[site] = (used[site] ?? -1) + 1;
        const list = lists[site]!;
        const { p: base, key } = list[k % list.length];
        const goal = this.varyPoint(base, 0.8);
        const a: Assignment = { kind: 'hold', site, route: [], goal, holdKey: key };
        // Người liều lĩnh có thể ra sớm bắt góc trên đường địch tới, đầu vòng rồi lùi về
        if (early < maxEarly && site !== 'mid' && b.role !== 'sniper' && b.traits.aggression > (this.aggro ? 0.3 : 0.55) && Math.random() < earlyChance) {
          const spot = this.earlySpot(site);
          if (spot) { early++; a.early = spot.at; a.earlyLook = spot.look; a.earlyUntil = rand(14, 24); }
        }
        this.assignments.set(b.c.id, a);
      });
      // Không tự cử bot đi kèm người chơi đầu vòng; muốn có người đi cùng thì gọi bằng bản đồ lớn (giữ M).
      for (const b of bots) { const a = this.assignments.get(b.c.id); if (a?.early) this.say(b.c, `Going for an early pick at ${this.placeName(a.early.x, a.early.z)}.`); }
    }
  }

  /**
   * Công: điểm cộng cho từng lối theo những gì đã thấy trong trận (khắc chế đối thủ):
   * - Khu nào địch hay dồn người (thấy ≥ 3 Thủ) → nghiêng sang khu kia.
   * - Vòng trước thua vì hết giờ → nên đánh nhanh, bớt đánh chậm.
   * - Vòng trước thua khi chưa đặt được bom (bị bắt bài ở khu) → thử fake / chia quân.
   * - Vòng trước đặt được bom mà vẫn thua (bị chiếm lại) → đánh khu đó tiếp nhưng chia quân / có người lurk để giữ bom.
   */
  protected attackPrior(): Partial<Record<AttackPlay, number>> {
    const prior: Partial<Record<AttackPlay, number>> = {};
    const add = (f: (site: SiteId, style: AttackStyle) => number) => {
      for (const p of attackPlays(this.sites)) {
        const [site, style] = p.split('-') as [SiteId, AttackStyle];
        prior[p] = (prior[p] ?? 0) + f(site, style);
      }
    };
    // Nghiêng khỏi khu địch hay dồn người (so với mức trung bình các khu)
    const mean = this.sites.reduce((n, s) => n + this.siteHeavy[s], 0) / this.sites.length;
    add((site) => -Math.max(-0.2, Math.min(0.2, (this.siteHeavy[site] - mean) * 0.2)));
    const last = this.learner.last('attack');
    if (last && !last.won) {
      const lastSite = last.play[0] as SiteId;
      if (last.reason === 'time') add((_, st) => (st === 'fast' ? 0.12 : st === 'slow' ? -0.1 : 0));
      else if (!last.planted) add((_, st) => (st === 'fake' || st === 'split' ? 0.06 : 0));
      else add((site, st) => (site === lastSite && (st === 'split' || st === 'slow') ? 0.06 : 0));
    }
    return prior;
  }

  /**
   * Thủ: điểm cộng cho từng cách xếp người:
   * - Địch quen đánh một khu → stack khu đó (habit).
   * - Thua 2 vòng liền đều bị đặt bom ở cùng một khu → dồn người về khu đó; thua ở 2 khu khác nhau →
   *   đứng đều và ra sớm lấy thông tin.
   * - Vòng trước thua vì địch rush (đặt bom mà ta chưa hạ được ai đáng kể) → lùi chắc, đỡ bị ập.
   */
  protected defendPrior(habit: SiteId | null): Partial<Record<DefendPlay, number>> {
    const prior: Partial<Record<DefendPlay, number>> = {};
    const add = (p: DefendPlay, v: number) => { prior[p] = (prior[p] ?? 0) + v; };
    // Điểm khởi đầu từ mô phỏng 5v5. Nhường cho thông tin đối thủ khi đã đọc được thói quen.
    if (!habit) {
      if (this.map.id === 'ha_noi') add('balanced', 0.13);
      if (this.map.id === 'sai_gon') { add('stackA', 0.1); add('stackB', 0.06); }
      if (this.map.id === 'da_nang') add('stackB', 0.1);
    }
    if (habit) add(`stack${habit}` as DefendPlay, 0.15);
    const predicted = this.learner.nextSite();
    if (predicted && !habit && this.isSite(predicted)) add(`stack${predicted}`, 0.1);
    const lost = this.learner.lostStreak('defend');
    if (lost) {
      const sites = lost.map((r) => r.site);
      if (sites[0] && sites.every((x) => x === sites[0])) add(`stack${sites[0]}` as DefendPlay, 0.2);
      else { add('balanced', 0.08); add('aggro', 0.06); }
    }
    const last = this.learner.last('defend');
    if (last && !last.won && last.planted && last.reason === 'bomb') add('passive', 0.06);
    return prior;
  }

  /** Bot nói lối chơi đội chọn vòng này (kèm tỉ lệ thắng đã học nếu có). */
  private announcePlay(bots: Bot[], kind: 'attack' | 'defend', play: string, name: string) {
    if (!bots.length) return;
    const c = this.nextTalker(bots).c, r = this.learner.rate(kind, play);
    this.say(c, r === null ? `Trying ${name} this round.` : `Going ${name} (won ${Math.round(r * 100)}% before).`);
  }

  /** Biến đổi nhỏ theo từng bot nhưng không dịch vào tường hoặc sang tầng khác. */
  private varyPoint(base: P, radius: number): P {
    for (let i = 0; i < 3; i++) {
      const x = base.x + rand(-radius, radius), z = base.z + rand(-radius, radius);
      if (!this.nav || (this.nav.isFree(x, z, base.y)
        && this.nav.walkable(base.x, base.z, x, z, base.y, base.y))) return { x, z, y: base.y };
    }
    return { ...base };
  }

  /** Điểm đó nếu đứng được, không thì ô trống gần nhất. */
  private standable(p: P): P {
    const nav = this.nav;
    if (!nav || nav.isFree(p.x, p.z, p.y)) return p;
    const i = nav.nearestFree(p.x, p.z, p.y);
    return i < 0 ? p : { ...nav.centerOf(i), y: p.y };
  }

  /** Các điểm giữ của một khu, xếp theo điểm đã học (cao trước). */
  private rankHolds(site: SiteId | 'mid') {
    return this.map.holds[site].map((p, i) => ({ p, key: `${site}:${i}`, s: this.learner.holdScore(`${site}:${i}`) }))
      .sort((a, b) => b.s - a.s);
  }

  /** Chọn một điểm giữ tốt của khu (tránh chỗ gần `avoid`). */
  pickHold(site: SiteId | 'mid', avoid?: P): { p: P; key: string } | null {
    const list = this.rankHolds(site).filter((h) => !avoid || Math.hypot(h.p.x - avoid.x, h.p.z - avoid.z) > 3);
    // Tính cả đồng đội đang trên đường. Khi hết chỗ, chia đều thay vì dồn một điểm.
    const occupancy = new Map<string, number>();
    for (const b of this.bots) {
      if (!b.c.alive) continue;
      const a = this.assignments.get(b.c.id);
      if (a?.kind !== 'hold' || a.site !== site || !a.holdKey) continue;
      occupancy.set(a.holdKey, (occupancy.get(a.holdKey) ?? 0) + 1);
    }
    const load = (h: typeof list[number]) => occupancy.get(h.key) ?? 0;
    const min = Math.min(...list.map(load));
    const choices = list.filter(h => load(h) === min);
    const h = choices[Math.random() < 0.65 ? 0 : Math.min(1, choices.length - 1)];
    return h ? { p: this.varyPoint(h.p, 0.8), key: h.key } : null;
  }

  /** Điểm ra sớm: trên một đường địch tới khu, cách tâm khu 14–28 m (chọn điểm xa nhất). */
  private earlySpot(site: SiteId): { at: P; look: P } | null {
    const c0 = this.map.siteCenters[site];
    const route = pick(this.map.routes[site]);
    let bi = -1, bd = 0;
    route.forEach((q, i) => {
      const d = Math.hypot(q.x - c0.x, q.z - c0.z);
      if (d >= 14 && d <= 28 && d > bd) { bd = d; bi = i; }
    });
    if (bi < 0) return null;
    const at = route[bi];
    const look = bi > 0 ? route[bi - 1] : this.map.spawns.attack[0];
    return { at: this.varyPoint(at, 0.5), look };
  }

  /** Điểm tập kết của phe Tấn công ngay trước một khu (điểm cuối mỗi đường vào). */
  private stagings(s: SiteId): P[] {
    return this.map.routes[s].map((r) => r[r.length - 1]);
  }

  /** Chọn người ném: còn loại lựu cần, không đang đấu súng / bận ném, đứng trong tầm ném. */
  private thrower(cands: Bot[], types: GrenadeId[], target: P, maxD = 38): { b: Bot; type: GrenadeId } | null {
    const list = cands.filter((b) => b.c.alive && b.state !== 'engage' && !b.busyThrowing)
      .map((b) => ({ b, d: Math.hypot(b.c.pos.x - target.x, b.c.pos.z - target.z) }))
      .filter((x) => x.d < maxD && x.d > 6)
      .sort((a, b) => a.d - b.d);
    for (const { b } of list) {
      const type = types.find((g) => b.hasNade(g));
      if (type) return { b, type };
    }
    return null;
  }

  /** Điểm ném sinh sẵn hợp với bot này (chỗ đứng gần, đúng phe). */
  private lineupFor(b: Bot, type: GrenadeId, q: Partial<LineupQuery> = {}): Lineup | null {
    return lineupDB(this.map.id).pick({ side: this.side === 'attack' ? 'T' : 'CT', type, near: { x: b.c.pos.x, z: b.c.pos.z }, maxWalk: LINEUPS.maxWalk, ...q });
  }

  /** Ném lựu tới target: có điểm ném sinh sẵn rơi gần target thì dùng, không thì tự tính đường ném. */
  throwAt(b: Bot, type: GrenadeId, target: Vector3, until: number, say?: string): boolean {
    const l = this.lineupFor(b, type, { land: { x: target.x, z: target.z }, landTol: 3.5 });
    if (l && b.queueLineup(l, until, say)) return true;
    return b.queueThrow(type, target, until, say);
  }

  /**
   * Giao lựu theo kho điểm ném: mỗi loại tối đa `count` quả, mỗi quả cho người có chỗ đứng ném gần nhất.
   * Trả về thời gian (giây) tới khi các quả đã giao nổ / nở xong.
   */
  private planLineups(crew: Bot[], site: SiteId, type: GrenadeId, count: number, until: number, used: Set<string>, q: Partial<LineupQuery> = {}, notBefore?: (l: Lineup, walk: number) => number): number {
    let ready = 0;
    for (let k = 0; k < count; k++) {
      let best: { b: Bot; l: Lineup; walk: number } | null = null;
      for (const b of crew) {
        if (!b.c.alive || b.state === 'engage' || !b.hasNade(type) || (type === 'luuChop' && b.role === 'entry')) continue;
        const l = this.lineupFor(b, type, { site, exclude: used, ...q });
        if (!l) continue;
        const walk = Math.hypot(b.c.pos.x - l.from.x, b.c.pos.z - l.from.z);
        if (!best || walk < best.walk) best = { b, l, walk };
      }
      if (!best) break;
      const { b, l, walk } = best;
      if (!b.queueLineup(l, until, `${NADE_SAY[type]} ${this.placeName(l.target.x, l.target.z)}!`, notBefore?.(l, walk))) break;
      used.add(l.purpose);
      ready = Math.max(ready, walk / MEMORY.runSpeed + LINEUPS.throwTime + l.flightTime + (type === 'luuKhoi' ? LINEUPS.smokeBloom : 0));
    }
    return ready;
  }

  /** Bot vừa ném theo điểm ném: chờ kết quả để học. */
  lineupThrown(c: Character, l: Lineup, t: number) {
    this.pendingLineups.push({ lineup: l, ownerId: c.id, thrownAt: t });
    this.lineupStats.thrown++;
  }

  /** Game báo: lựu của người phe mình vừa nổ / bung khói / bén lửa. */
  nadeResult(owner: Character, type: GrenadeId, pos: P, info: { blinded: number; damaged: number; fizzled: boolean }, t: number) {
    const i = this.pendingLineups.findIndex((p) => p.ownerId === owner.id && p.lineup.type === type && p.ignitedAt === undefined);
    if (i < 0) return;
    const p = this.pendingLineups[i];
    // Lửa: chờ xem có đốt trúng ai không
    if (type === 'luuChay' && !info.fizzled) { p.ignitedAt = t; return; }
    this.pendingLineups.splice(i, 1);
    const l = p.lineup;
    const ok = type === 'luuKhoi' ? Math.hypot(pos.x - l.target.x, pos.z - l.target.z) <= LINEUPS.smokeHitTol
      : type === 'luuChop' ? info.blinded > 0
      : type === 'luuNo' ? info.damaged > 0 : false;
    this.finishLineup(l, ok);
  }

  /** Game báo: lửa của người phe mình vừa đốt trúng địch. */
  fireHit(owner: Character) {
    const i = this.pendingLineups.findIndex((p) => p.ownerId === owner.id && p.ignitedAt !== undefined);
    if (i < 0) return;
    this.finishLineup(this.pendingLineups[i].lineup, true);
    this.pendingLineups.splice(i, 1);
  }

  private finishLineup(l: Lineup, ok: boolean) {
    lineupDB(this.map.id).record(l.id, ok);
    this.lineupStats.judged++;
    if (ok) this.lineupStats.success++;
  }

  /** Lửa cháy hết mà không trúng ai → thất bại; lựu không có kết quả quá lâu → bỏ. */
  private expireLineups(t: number) {
    if (!this.pendingLineups.length) return;
    this.pendingLineups = this.pendingLineups.filter((p) => {
      if (p.ignitedAt !== undefined && t - p.ignitedAt > LINEUPS.mollyWindow) { this.finishLineup(p.lineup, false); return false; }
      return p.ignitedAt !== undefined || t - p.thrownAt < 8;
    });
  }

  // ───────────────────────── Mua đồ ─────────────────────────

  /**
   * Mua đồ theo tiền cả đội:
   * - Đa số đủ tiền súng trường → cả đội mua đủ; ai giàu thì mua súng giúp đồng đội nghèo.
   * - Không đủ → cả đội tiết kiệm (hoặc mua liều khi thua liên tiếp / sắp thua trận).
   * - Người còn sống từ vòng trước giữ nguyên súng tốt, chỉ mua những thứ còn thiếu
   *   (vá giáp, mũ, lựu còn thiếu theo vai, bộ gỡ bom) — không mua lại súng.
   * - Luôn chừa tiền mua giáp trước khi chọn súng.
   */
  buyRound(bots: Bot[], match: Match, buy: (c: Character, id: BuyId, payer?: Character) => boolean) {
    const side = this.side;
    const members = bots.map((b) => b.c);
    const foe: Team = this.team === 'blue' ? 'orange' : 'blue';
    this.keyRound = match.round === RULES.halfRounds || match.isMatchPoint(foe) || match.isMatchPoint(this.team) || match.overtime;
    if (!members.length) return;
    const rifle: BuyId = side === 'attack' ? 'ak47' : 'm4a1s';
    const riflePrice = WEAPONS[rifle as 'ak47'].price;
    const fullCost = riflePrice + 1000;
    const price = (id: BuyId) => WEAPONS[id as keyof typeof WEAPONS].price;
    /** Chọn ngẫu nhiên theo trọng số trong các món mua được mà vẫn còn lại `keep` tiền. */
    const choose = (c: Character, opts: [BuyId, number][], keep = 0): boolean => {
      const ok = opts.filter(([id]) => c.money - keep >= price(id));
      let r = Math.random() * ok.reduce((s, [, w]) => s + w, 0);
      for (const [id, w] of ok) { if ((r -= w) <= 0) return buy(c, id); }
      return false;
    };
    const rifles: [BuyId, number][] = side === 'attack'
      ? [['ak47', 6], ['sg553', 1], ['galil', 1]]
      : [['m4a1s', 7], ['m4a4', 1], ['famas', 1]];
    const cheapRifles: [BuyId, number][] = side === 'attack' ? [['galil', 1]] : [['famas', 1]];
    // Chỉ món có trong cửa hàng phe mình (economy.ts BUY_ITEMS)
    const mids: [BuyId, number][] = side === 'attack'
      ? [['mac10', 3], ['sawedoff', 2], ['xm1014', 1], ['mp5sd', 1], ['p90', 0.5]]
      : [['mp7', 3], ['mp5sd', 1], ['nova', 1], ['xm1014', 0.5], ['p90', 0.5]];
    const pistols: [BuyId, number][] = side === 'attack'
      ? [['deagle', 3], ['p250', 2], ['tec9', 1.5], ['dual_berettas', 1]]
      : [['deagle', 3], ['p250', 2], ['five_seven', 1.5], ['dual_berettas', 0.5]];
    const hasGood = (c: Character) => !!c.slots.primary && c.slots.primary.def.price >= 2000;
    /** Tiền cần chừa để có giáp đầy (0 nếu giáp còn nguyên). */
    const armorNeed = (c: Character) => (c.armor >= 100 ? 0 : 650);
    /** Giáp: đã có mũ thì chỉ vá giáp; chưa có mũ thì mua cả bộ nếu đủ tiền, không thì giáp thường. */
    const armor = (c: Character, helmet = true) => {
      if (c.armor >= 100 && (c.helmet || !helmet)) return;
      if (c.helmet || !helmet) { buy(c, 'vest'); return; }
      if (!buy(c, 'vestHelmet')) buy(c, 'vest');
    };
    /** Còn cầm súng lục mặc định mà dư tiền → đổi súng lục tốt hơn. */
    const pistolUpgrade = (c: Character, keep: number) => {
      if ((c.slots.secondary?.def.price ?? 0) > 200) return;
      if (Math.random() < 0.6) choose(c, pistols, keep);
    };
    const botOf = (c: Character) => bots.find((b) => b.c === c)!;
    const say = (text: string) => { const up = members.filter((m) => m.alive); this.say(this.nextTalker(up.length ? up : members), text); };

    if (match.pistolRound) {
      this.buyMode = 'pistol';
      for (const c of members) {
        const r = Math.random();
        if (r < 0.45) buy(c, 'vest');
        else if (r < 0.7) choose(c, pistols);
        else if (r < 0.85 && side === 'defend') buy(c, 'kit');
        else this.buyNades(botOf(c), buy, 1);
      }
      return;
    }

    const kept = members.filter(hasGood);
    const enemy: Team = this.team === 'blue' ? 'orange' : 'blue';
    // Tiền không mang sang vòng sau (cuối hiệp) hoặc thua vòng này là thua trận → dồn hết
    const lastChance = match.round === RULES.halfRounds || match.isMatchPoint(enemy);
    // Vòng 2 của hiệp: đội thắng hay thua vòng súng lục (Setup Cong Thu.md 7c/7d)
    const prev = match.history.at(-1);
    const afterPistol = (match.round === 2 || match.round === RULES.halfRounds + 2) && prev ? (prev.winner === this.team ? 'won' : 'lost') : null;
    // Đoán tiền địch: trang bị thấy được ở bảng Tab (súng chính đang giữ) + tiền thưởng theo bậc thua của họ
    const foes = this.enemies;
    const enemyAvg = foes.length ? foes.reduce((s, c) => s + (c.slots.primary ? 4000 : 0) + lossBonus(Math.max(1, match.lossStreak[enemy])), 0) / foes.length : undefined;
    // Thua vòng trước mà bom vẫn được đặt → vòng đó mình là phe Công và đã đặt bom (có thêm tiền)
    const plantedLastLoss = !!prev && prev.winner !== this.team && prev.bombPlanted;
    const plan = buyPlan({
      members: members.map((c) => ({ money: c.money, hasGood: hasGood(c), armorOk: c.armor >= 100 })),
      fullCost, lossStreak: match.lossStreak[this.team],
      lastChance: lastChance || match.isMatchPoint(this.team) || match.lastRoundBeforeSwitch,
      afterPistol, enemyAvg, plantedLastLoss,
    });
    // Ca lưỡng lự: kinh nghiệm force / eco đã học quyết
    let mode: 'full' | 'force' | 'eco' = plan.mode;
    if (plan.contested && mode !== 'full') mode = this.learner.chooseBuy(side, plan.key, mode);
    this.buyMode = mode;
    // Chấm điểm: force chấm ngay vòng này; eco chấm vòng full buy kế tiếp (vòng "lật kèo")
    this.buyLearn = plan.contested && mode !== 'full' ? { key: plan.key, mode } : null;
    if (this.ecoLearn) {
      // Eco xong mà vòng này vẫn không đủ full buy: eco đó không đáng (chấm thua)
      if (mode === 'full') this.buyLearn = { key: this.ecoLearn, mode: 'eco' };
      else this.learner.recordBuy(side, this.ecoLearn, 'eco', false);
      this.ecoLearn = null;
    }

    if (mode === 'full') {
      // Bot có tay ngắm tốt nhất được ưu tiên cầm súng bắn tỉa
      // Ngôi sao kiểu AWP được ưu tiên cầm AWP (Q-TEAM-01)
      const awpStar = bots.find((b) => b.star?.archetype === 'awp' && b.star.rating >= STAR.starMin);
      const sniper = (awpStar ?? [...bots].sort((a, b) => b.traits.aim - a.traits.aim)[0])?.c;
      // 1. Tự mua súng chính (người giữ súng từ vòng trước thì bỏ qua), luôn chừa tiền giáp
      for (const c of members) {
        if (hasGood(c)) continue;
        const keep = armorNeed(c);
        const r = Math.random();
        if (c === sniper && c.money >= WEAPONS.awp.price + keep + 300 && r < 0.6) buy(c, r < 0.08 ? 'ssg08' : 'awp');
        else if (c.money >= riflePrice + keep) choose(c, rifles, keep);
      }
      // 2. Đồng đội giàu mua súng trường giúp người còn thiếu (sau khi đã lo đủ cho mình) — ngôi sao được drop trước (Q-TEAM-01)
      const starOf = (c: Character) => botOf(c).star?.rating ?? 0;
      for (const c of [...members].sort((x, y) => starOf(y) - starOf(x))) {
        if (hasGood(c)) continue;
        const payer = members
          .filter((m) => m !== c && hasGood(m) && m.money >= riflePrice + armorNeed(m) + 300)
          .sort((x, y) => y.money - x.money)[0];
        if (payer && buy(c, rifle, payer)) this.say(payer, `Dropped a gun for ${c.name}!`);
      }
      // 3. Ai vẫn chưa có súng tốt thì mua súng rẻ hơn (vẫn chừa tiền giáp)
      for (const c of members) {
        if (hasGood(c)) continue;
        const keep = armorNeed(c);
        if (c.money >= 2050 + keep) choose(c, cheapRifles, keep);
        else if (c.money >= 1250 + keep && !c.slots.primary) choose(c, mids, keep);
        // Không đủ chừa tiền giáp: vẫn mua súng trước, giáp tính sau
        else if (c.money >= 2050) choose(c, cheapRifles, 0);
        else if (c.money >= 1250 && !c.slots.primary) choose(c, mids, 0);
        else if (!c.slots.primary) choose(c, pistols, Math.min(keep, Math.max(0, c.money - 700)));
      }
      // 4. Đồ còn thiếu: giáp/mũ, bộ gỡ bom (đội giữ 2 bộ), lựu theo vai, súng lục nếu dư nhiều
      let kits = members.filter((c) => c.kit).length;
      for (const c of members) {
        armor(c);
        if (side === 'defend' && kits < 2 && !c.kit && buy(c, 'kit')) kits++;
        this.buyNades(botOf(c), buy, 4);
        if (c.money >= 1500) pistolUpgrade(c, 800);
      }
      say(this.buyLearn?.mode === 'eco' ? "Saved up, full buy now, let's turn it around!"
        : kept.length ? `Full buy! ${kept.length} saved guns, just topping up.` : 'Full buy: rifles, armor, nades!');
    } else if (mode === 'force') {
      for (const c of members) {
        if (!c.slots.primary) {
          const keep = armorNeed(c);
          if (c.money >= 2050 + keep && Math.random() < 0.4) choose(c, cheapRifles, keep);
          else if (c.money >= 1250 + keep) choose(c, mids, keep);
          else choose(c, pistols, Math.min(keep, Math.max(0, c.money - 700)));
        }
        armor(c, hasGood(c));
        this.buyNades(botOf(c), buy, 1);
      }
      say(lastChance ? 'Last chance, force buy everything!' : 'Force buy, SMGs and armor!');
    } else {
      for (const c of members) {
        if (hasGood(c)) {
          // Còn giữ súng tốt: không phí súng — vá giáp và 1 quả chớp nếu đủ
          armor(c, c.money >= 2500);
          if (c.money >= 1500) this.buyNades(botOf(c), buy, 1);
        } else if (c.money >= 3200 && Math.random() < 0.4) choose(c, pistols, 2500);
      }
      // Vòng sau đủ full buy: báo cả đội save
      say(kept.length ? 'Eco round, play your saved guns.' : plan.fullNext ? 'Eco now, full buy next round!' : 'Eco round, save for next!');
    }
  }

  /** Mua lựu theo vai trò (tối đa max quả). */
  private buyNades(b: Bot, buy: (c: Character, id: BuyId, payer?: Character) => boolean, max: number) {
    const fire: BuyId = 'luuChay';
    const lists: Record<Role, BuyId[]> = {
      support: ['luuKhoi', 'luuChop', fire, 'luuChop'],
      entry: ['luuChop', 'luuChop', 'luuNo', 'luuKhoi'],
      sniper: ['luuChop', 'luuKhoi'],
      lurker: ['luuChop', 'luuKhoi', 'luuNo'],
      flex: [Math.random() < 0.5 ? 'luuKhoi' : fire, 'luuNo', 'luuChop'],
    };
    let n = 0;
    for (const id of lists[b.role]) {
      if (n >= max) break;
      if (b.c.money < 300) break;
      if (buy(b.c, id)) n++;
    }
  }

  // ───────────────────────── Kế hoạch ─────────────────────────

  private assignAttack(bots: Bot[], _player: Character | null, followIds: number[] = [], direct = false) {
    const site = this.plan;
    const routes = this.map.routes[site];
    const fakeSite: SiteId = pick(this.sites.filter((s) => s !== site));
    // Cả đội đi chung một đường (để tập kết và ập vào cùng lúc), người đánh lén đi đường còn lại.
    // Chia quân (split): 2 người một mũi, 3 người mũi kia (người mang bom ở mũi đông), vào cùng lúc.
    // Tuyến chính: đã học tuyến nào hay mất người trước khi ập khu thì ít chọn (§10)
    const main = direct ? this.mainRoute % routes.length : this.pickAttackRoute(site);
    if (!direct) {
      this.mainRoute = main; this.routeSite = site; this.lastAttackPath = routes[main] ?? null;
      const rt = routes[main];
      if (rt?.length && bots[0] && routes.length > 1) {
        const m = rt[Math.floor((rt.length - 1) / 2)];
        this.say(this.nextTalker(bots).c, `Route: via ${this.placeName(m.x, m.z)}.`);
      }
    }
    const primary = routes[main] ?? [];
    const staging = primary.at(-1);
    const start = bots[0]?.c.pos;
    const generated = this.nav && start && staging && primary.length >= 3
      && !this.fake && !direct && this.executeAt === null && bots.length >= 4 && Math.random() < 0.28;
    const alternatives = generated ? [0.4, 0.7].flatMap((fraction, index) => {
      const anchor = primary[Math.floor((primary.length - 1) * fraction)];
      const route = this.nav!.findPath(start!.x, start!.z, staging!.x, staging!.z,
        start!.y, staging!.y, [{ x: anchor.x, z: anchor.z, r: 6 }], 12);
      if (!route || route.length < 2) return [];
      // Only keep detours with a waypoint away from the authored routes.
      const distinct = route.some(p => routes.every(existing => existing.every((b, i) => {
        const a = existing[i - 1] ?? b;
        const dx = b.x - a.x, dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t) > 4;
      })));
      if (!distinct || NavGridLen(start!, route) > NavGridLen(start!, primary) * 1.45) return [];
      return [1, 2].map(count => {
        const key = `${site}:${main}:detour:${index}:${count}`;
        const stats = this.generatedResults.get(key);
        const score = ((stats?.wins ?? 0) + 1) / ((stats?.rounds ?? 0) + 2)
          + Math.random() * 0.3;
        return { route, count, key, score };
      });
    }) : [];
    const plan = alternatives.sort((a, b) => b.score - a.score)[0];
    this.generatedPlan = plan?.key ?? null;
    const split = !direct && (!!plan || (routes.length > 1 && this.attackStyle === 'split'));
    const splitGroup = new Map<number, number>();
    if (split) {
      const order = [...bots].sort((a, b) => (b.c.hasBomb ? 1 : 0) - (a.c.hasBomb ? 1 : 0));
      const primaryCount = plan ? order.length - plan.count : Math.ceil(order.length * 0.6);
      order.forEach((b, k) => splitGroup.set(b.c.id, k < primaryCount ? main : plan ? routes.length : (main + 1) % routes.length));
    }
    bots.forEach((b, i) => {
      const lurk = !split && !direct && b.role === 'lurker' && !b.c.hasBomb && routes.length > 1;
      const group = split ? splitGroup.get(b.c.id)! : lurk ? (main + 1) % routes.length : main;
      const route = direct ? [] : plan && group === routes.length ? plan.route : routes[group];
      const holds = this.map.holds[site];
      const base = holds[i % holds.length];
      const carrier = b.c.hasBomb;
      const goal = carrier ? this.plantGoal(site) : this.varyPoint(base, 1.2);
      if (carrier) this.carrierId = b.c.id;
      const follow = !carrier && followIds.includes(b.c.id);
      // Điểm tập kết giữ nguyên (không lệch) để ai cũng đứng sau góc
      const pts = this.joinRoute(b, site, route.map((q, k) => this.varyPoint(q, k === route.length - 1 ? 0.6 : 1)));
      this.assignments.set(b.c.id, {
        kind: 'attack', site, route: pts,
        goal,
        fakeSite: this.fake && !direct && !lurk ? fakeSite : undefined,
        followPlayer: follow,
        leaderId: follow ? _player?.id : undefined,
        plant: carrier,
        wait: !direct && !follow && this.executeAt === null,
        lurk,
        group: split ? group : undefined,
      });
      b.onNewAssignment();
    });
  }

  /** Chỗ người mang bom sẽ đặt: chỗ khuất lối vào của Thủ (HIDDEN_PLANT), chưa tính sẵn thì điểm đặt mặc định. */
  private plantGoal(site: SiteId): P {
    const h = pickHiddenPlant(this.map, site);
    return h ? { x: h.x, z: h.z, y: h.y } : pick(this.map.plantSpots[site]);
  }

  /**
   * Nhận tuyến mới khi đang ở giữa bản đồ (đổi khu, vừa nhặt lõi): bỏ các chặng ở sau lưng, tức là xa khu hơn chỗ đang đứng,
   * không thì bot chạy ngược về gần bãi rồi mới đi lại từ đầu. Điểm tập kết luôn giữ.
   */
  private joinRoute(b: Bot, site: SiteId, pts: P[]): P[] {
    const nav = this.nav, { x, y, z } = b.c.pos;
    if (!nav || pts.length < 2 || this.map.spawns.attack.some((s) => Math.hypot(s.x - x, s.z - z) < CORE_LEAD.home)) return pts;
    const mine = walkToSite(nav, this.map, site, x, z, y);
    return pts.filter((q, k) => k === pts.length - 1 || walkToSite(nav, this.map, site, q.x, q.z, q.y) < mine);
  }

  private coreHeading: { site: SiteId; since: number } | null = null;
  private coreSwitchAt = -1e9;
  private coreCalled = false;

  /**
   * Người chơi cầm lõi: nhìn bản đồ thấy lõi đang đi khu nào thì cả đội đổi sang đánh khu đó, cả khi đã ập vào khu khác
   * (trước 2027-01-02 chỉ đọc hướng ở giây 4–15, sau đó người chơi đổi ý là vào khu một mình).
   */
  private followCore(w: BotWorld, alive: Bot[], core: Character, player: Character | null) {
    const time = w.time, { x, y, z } = core.pos;
    const walk = (s: SiteId) => walkToSite(w.nav, this.map, s, x, z, y);
    const close = [...this.sites].sort((a, b) => walk(a) - walk(b))[0];
    const site = walk(close) < CORE_LEAD.near ? close : headingSite(w.nav, this.map, x, z, y, CORE_LEAD.lead);
    if (!site || site === this.plan) { this.coreHeading = null; return; }
    if (this.coreHeading?.site !== site) { this.coreHeading = { site, since: time }; return; }
    if (time - this.coreHeading.since < CORE_LEAD.hold || time - this.coreSwitchAt < CORE_LEAD.again) return;
    this.coreHeading = null;
    this.coreSwitchAt = time;
    this.coreCalled = false;
    this.followDecided = true;
    this.plan = site;
    this.fake = false;
    this.attackStyle = this.attackStyle === 'fake' ? 'default' : this.attackStyle;
    this.play = `${site}-${this.attackStyle}`;
    // Lõi đã sát khu: chạy thẳng vào cùng; còn xa: tập kết lại ngoài khu rồi vào một lượt
    const rush = this.rushed || walk(site) < CORE_LEAD.near;
    this.executeAt = this.goAt = rush ? time : null;
    const crew = alive.filter((b) => this.assignments.get(b.c.id)?.kind !== 'fetchBomb');
    this.assignAttack(crew, player, [], rush);
    if (!crew[0]) return;
    this.say(crew[0].c, `Core's heading ${site}, everyone with it!`);
    const at = this.map.siteCenters[site];
    this.mapPing(crew[0].c, at.x, at.z, 'spot');
  }

  /** Lõi đã tới gần khu ngang với điểm tập kết của đội chưa. */
  private coreWithTeam(w: BotWorld, core: Character): boolean {
    const routes = this.map.routes[this.plan], st = routes[this.mainRoute % routes.length]?.at(-1);
    const stage = st ? walkToSite(w.nav, this.map, this.plan, st.x, st.z, st.y) : 0;
    return walkToSite(w.nav, this.map, this.plan, core.pos.x, core.pos.z, core.pos.y) <= Math.max(stage, CORE_LEAD.near) + CORE_LEAD.slack;
  }

  /**
   * Lõi đã có người cầm: bot đang được giao đi nhặt mà người khác (người chơi, bot khác) nhặt trước thì về đánh cùng đội;
   * không giao lại thì nó đứng im ở chỗ lõi rơi tới hết vòng (người dùng 2027-01-02).
   */
  private releaseFetchers(alive: Bot[], carrier: Character) {
    for (const b of alive) {
      if (this.assignments.get(b.c.id)?.kind !== 'fetchBomb') continue;
      if (b.c === carrier) { this.carrierId = null; continue; }   // chính nó nhặt được: đoạn "đi đặt" lo, kể cả khi nhặt lại lõi của mình
      const together = this.executeAt === null && !this.rushed;
      const route = together ? this.joinRoute(b, this.plan, this.teamRoute()) : [], holds = this.map.holds[this.plan];
      this.assignments.set(b.c.id, { kind: 'attack', site: this.plan, route, goal: this.varyPoint(holds[b.c.id % holds.length], 1.2), wait: together && route.length > 0 });
      b.onNewAssignment();
    }
  }

  /** Đường đi chung của đội tấn công vòng này (các điểm, lệch nhẹ). */
  private mainRoute = 0;
  private generatedPlan: string | null = null;
  private generatedResults = new Map<string, { wins: number; rounds: number }>();
  /** Khu của tuyến chính vòng này (null: chưa giao tuyến) và có người chết trên đường trước khi ập khu chưa. */
  private routeSite: SiteId | null = null;
  private routeDied = false;
  /** Tuyến chính vòng Tấn công trước (để vòng sau đi lối khác). */
  private lastAttackPath: P[] | null = null;

  /**
   * Chọn tuyến chính cho vòng này: ngẫu nhiên trong các tuyến KHÔNG trùng lối với vòng trước
   * (vd. vòng trước đi giữa → vòng này đi đường vòng), nghiêng nhẹ về tuyến hay đi an toàn (đã học).
   */
  private pickAttackRoute(site: SiteId): number {
    const routes = this.map.routes[site];
    if (routes.length <= 1) return 0;
    const all = routes.map((_, i) => i);
    const prev = this.lastAttackPath;
    const fresh = prev ? all.filter((i) => pathSimilarity(routes[i], prev) < 0.5) : all;
    const pool = fresh.length ? fresh : all.filter((i) => routes[i] !== prev);
    // Tuyến đi qua giữa map bị giảm trọng số (giữa vốn là chỗ đông người nhất)
    const mid = this.map.zones.find((z) => z.id === 'mid');
    const viaMid = (rt: P[]) => !!mid && rt.slice(0, -1).some((p) => p.x >= mid.minX && p.x <= mid.maxX && p.z >= mid.minZ && p.z <= mid.maxZ);
    const w = pool.map((i) => (0.4 + this.learner.routeSafety(site, i)) * (viaMid(routes[i]) ? 0.6 : 1));
    let r = Math.random() * w.reduce((s, v) => s + v, 0);
    for (let k = 0; k < pool.length; k++) if ((r -= w[k]) <= 0) return pool[k];
    return pool[pool.length - 1];
  }
  private teamRoute(): P[] {
    const routes = this.map.routes[this.plan];
    return (routes[this.mainRoute % routes.length] ?? []).map(q => this.varyPoint(q, 1));
  }

  /** Ghi tin về địch lên bảng (nguồn: thấy / nghe / đồng đội báo / bị bắn). */
  report(enemy: Character, pos: Vector3, time: number, source: InfoSource = 'team', delay = 0) {
    this.memory.report(enemy.id, pos, time, source, delay);
    if (source === 'seen') {
      this.observedPrices.set(enemy.id, enemy.weapon.def.price);
      this.sighted.set(enemy.id, time);
      // Công: đếm số Thủ đứng ở khu mình đánh (trước khi bom đặt) để biết địch có dồn người ở đây không
      if (this.side === 'attack' && !this.planted) {
        const { s, d } = this.nearestSite(pos.x, pos.z);
        if (d < 22) this.defSeen[s].add(enemy.id);
      }
      // Thủ: đối thủ phe Công xuất hiện gần khu nào (lần thấy gần nhất trước khi bom đặt)
      if (this.side === 'defend' && !this.planted) {
        const { s, d } = this.nearestSite(pos.x, pos.z);
        if (d < OPPONENTS.siteR) this.attackSeen.set(enemy.id, s);
      }
    }
  }

  forget(id: number) { this.memory.forget(id); this.sighted.delete(id); this.observedPrices.delete(id); }

  /** Có bot còn sống nào trong đội nghe được âm thanh này không (đội chỉ biết những gì nghe được). */
  heard(alive: Bot[], s: SoundEvent): boolean {
    for (const b of alive) {
      if (canHear(this.map.boxes, { x: b.c.pos.x, y: b.c.pos.y + 1.6, z: b.c.pos.z }, s.pos, s.radius)) return true;
    }
    return false;
  }

  /**
   * Khu đang bị phe Tấn công đánh vào, theo thông tin đội đang có:
   * - thấy địch ngay trong khu (≤ 26 m tính từ tâm khu), hoặc
   * - thấy từ 2 địch trở lên trên đường dẫn vào khu (≤ 42 m), hoặc
   * - nghe địch nổ súng trong khu.
   * Hai khu cùng có tin thì chọn khu có nhiều tin hơn.
   */
  siteUnderAttack(w: BotWorld, time: number, alive: Bot[] = []): { site: SiteId; score: number } | null {
    const score: Record<SiteId, number> = { A: 0, B: 0, C: 0 };
    const near: Record<SiteId, number> = { A: 0, B: 0, C: 0 };
    const siteOf = (x: number, z: number) => this.nearestSite(x, z);
    // Thấy địch trong khu (mạnh), nhiều địch trên đường vào khu (mạnh)
    for (const m of this.memory.values()) {
      if (time - m.time > 6 || confidence(m, time) < 0.2) continue;
      const { s, d } = siteOf(m.pos.x, m.pos.z);
      if (d < 26) score[s] += m.source === 'seen' || m.source === 'team' ? 2 : 1;
      else if (d < 42) near[s]++;
    }
    for (const s of this.sites) if (near[s] >= 2) score[s] += near[s];
    // Thấy từ 3 địch trở lên trong / sát khu → đánh thật (Setup Cong Thu.md mục 3)
    const seenAt: Record<SiteId, number> = { A: 0, B: 0, C: 0 };
    for (const m of this.memory.values()) {
      if (time - m.time > 4 || (m.source !== 'seen' && m.source !== 'team')) continue;
      const { s, d } = siteOf(m.pos.x, m.pos.z);
      if (d < 42) seenAt[s]++;
    }
    for (const s of this.sites) if (seenAt[s] >= ROTATE.seenCrowd) score[s] += ROTATE.crowdScore;
    // Âm thanh: chỉ tính những gì đội nghe được. Súng nổ liên tục (nhiều người bắn) mạnh hơn
    // một tiếng lựu đơn lẻ (dễ là đòn giả). Tiếng đặt bom là tín hiệu chắc chắn.
    const shooters: Record<SiteId, Set<number>> = { A: new Set(), B: new Set(), C: new Set() };
    const walkers: Record<SiteId, Set<number>> = { A: new Set(), B: new Set(), C: new Set() };
    for (const snd of w.sounds) {
      if (snd.team === this.team || time - snd.time > 1.5) continue;
      const { s, d } = siteOf(snd.pos.x, snd.pos.z);
      if (d > 30 || !this.heard(alive, snd)) continue;
      if (snd.kind === 'nade' && !this.nadeSeen.has(snd)) { this.nadeSeen.add(snd); this.nadeLog.push({ site: s, time: snd.time }); }
      if (snd.kind === 'step' || snd.kind === 'land') walkers[s].add(snd.sourceId);
      if (snd.kind === 'shot') shooters[s].add(snd.sourceId);
      else if (snd.kind === 'nade') score[s] += 0.5;
      else if (snd.kind === 'plant') score[s] += 6;
    }
    for (const s of this.sites) score[s] += Math.min(3, shooters[s].size * 1.5);
    // Tiếng bước chân 3–4 người, hoặc từ 3 quả lựu cùng lúc vào một khu → đánh thật
    this.nadeLog = this.nadeLog.filter((n) => time - n.time <= ROTATE.nadeWindow);
    for (const s of this.sites) {
      if (walkers[s].size >= ROTATE.stepCrowd) score[s] += ROTATE.crowdScore;
      if (this.nadeLog.filter((n) => n.site === s).length >= ROTATE.nadeBurst) score[s] += ROTATE.crowdScore;
    }
    // Đồng đội vừa ngã trong khu
    for (const dd of this.recentDeaths) {
      if (time - dd.time > 6) continue;
      const { s, d } = siteOf(dd.x, dd.z);
      if (d < 30) score[s] += 2.5;
    }
    const site = this.sites.reduce((b, s) => (score[s] > score[b] ? s : b), this.sites[0]);
    if (score[site] === 0) return null;
    return { site, score: score[site] };
  }

  /** Ngưỡng tín hiệu mạnh (kéo cả đội): tăng dần mỗi lần bị lừa trong trận. */
  private strongSignal() { return Math.min(ROTATE.maxStrong, ROTATE.strong + this.fakedRotations * ROTATE.fakePenalty); }

  /** Bot đang đi canh cùng người chơi còn sống (không bị điều đi khu khác). */
  private guarding(b: Bot, player: Character | null) {
    return !!this.assignments.get(b.c.id)?.guardPlayer && !!player && player.alive && player.team === this.team;
  }

  /** Vị trí địch mới biết gần nhất (trong maxAge giây). */
  freshest(from: Vector3, time: number, maxAge: number, maxDist = Infinity): Vector3 | null {
    let best: Vector3 | null = null, bestD = maxDist;
    // Người chơi vừa ping địch trên bản đồ: coi như tin đồng đội báo
    for (const cl of this.calls) {
      if (time - cl.time > Math.min(maxAge, PLAYER_CALL.memory)) continue;
      const d = cl.pos.distanceTo(from);
      if (d < bestD) { bestD = d; best = cl.pos; }
    }
    for (const m of this.memory.values()) {
      if (time - m.time > maxAge || confidence(m, time) < 0.12) continue;
      const d = m.pos.distanceTo(from);
      if (d < bestD) { bestD = d; best = m.pos; }
    }
    if (!best && this.noise && time - this.noise.time <= Math.min(maxAge, 1.5)
      && this.noise.pos.distanceTo(from) < maxDist) return this.noise.pos;
    return best;
  }

  /** Ping báo địch của người chơi (bản đồ lớn): bot ngắm sẵn / ném lựu về đó như tin đồng đội báo. */
  private calls: { pos: Vector3; time: number }[] = [];

  /** Khu bom mà ping thuộc về: gần khu này hơn hẳn khu kia (cách nhau ≥ margin m), không thì null (giữa bản đồ). */
  private sideOf(at: { x: number; z: number }, margin: number): SiteId | null {
    const ds = this.sites.map((s) => ({ s, d: Math.hypot(at.x - this.map.siteCenters[s].x, at.z - this.map.siteCenters[s].z) })).sort((p, q) => p.d - q.d);
    if (ds[1].d - ds[0].d < margin) return null;
    return ds[0].s;
  }

  /**
   * Người chơi ping trên bản đồ lớn và gọi đồng đội tới cùng. Hai loại ping:
   * - Ping "đánh" (chuột phải; ping địch vào khu cũng tính) — phe Công chưa đặt bom: ping ở phía khu nào
   *   (trong khu, đường vào khu) thì cả đội đổi sang đánh khu đó, đi cùng người chơi.
   * - Ping "địch ở đây" (chuột trái) — phe Thủ chưa mất bom: ping gần khu nào thì cả đội kéo về thủ khu đó
   *   cùng người chơi (người đang đấu súng đánh xong mới đi).
   * - Còn lại: 1–2 đồng đội gần người chơi nhất tới chỗ ping (trừ người mang bom, người đang đặt / gỡ bom, người đang giữ súng).
   * Trả về những người sẽ tới.
   */
  playerCall(w: BotWorld, player: Character, at: Vector3, enemy: boolean): Character[] {
    const time = w.time;
    if (enemy) {
      this.calls.push({ pos: groundAt(w, { x: at.x, z: at.z }), time });
      if (this.calls.length > 4) this.calls.shift();
    }
    if (w.phase !== 'live') return [];
    const alive = this.bots.filter((b) => b.c.alive && b.c.team === this.team);
    if (!alive.length) return [];
    if (w.deathmatch) return this.sendHelpers(w, player, at, alive);   // Đấu đội: không có khu bom để kéo cả đội
    if (this.side === 'attack' && !this.planted && !this.saving) {
      const near = this.sites.find((s) => Math.hypot(at.x - this.map.siteCenters[s].x, at.z - this.map.siteCenters[s].z) <= PLAYER_CALL.siteRadius);
      const site = near ?? (enemy ? null : this.sideOf(at, PLAYER_CALL.sideMargin));
      if (site) {
        this.plan = site;
        this.fake = false;
        this.followDecided = true;
        this.coreSwitchAt = time + CORE_LEAD.pinged;   // người chơi chỉ khu: theo lời, chưa đoán theo chân người cầm lõi
        this.attackStyle = this.attackStyle === 'fake' ? 'default' : this.attackStyle;
        this.play = `${site}-${this.attackStyle}`;
        if (this.executeAt === null) { this.executeAt = time; this.goAt = time; }
        const crew = alive.filter((b) => this.assignments.get(b.c.id)?.kind !== 'fetchBomb');
        this.assignAttack(crew, player, [], true);
        return crew.map((b) => b.c);
      }
    }
    if (enemy && this.side === 'defend' && !this.planted && !this.saving) {
      const site = this.sites.find((s) => Math.hypot(at.x - this.map.siteCenters[s].x, at.z - this.map.siteCenters[s].z) <= PLAYER_CALL.defendRadius);
      if (site) {
        this.rallyDefense(site, time);
        return alive.map((b) => b.c);
      }
    }
    return this.sendHelpers(w, player, at, alive);
  }

  /** Khu bom gần (x, z) trong PLAYER_CALL.defendRadius, không có thì null. */
  siteNear(x: number, z: number): SiteId | null {
    return this.sites.find((s) => Math.hypot(x - this.map.siteCenters[s].x, z - this.map.siteCenters[s].z) <= PLAYER_CALL.defendRadius) ?? null;
  }

  /**
   * Phe Thủ có người ping địch thật ở khu `site` (người chơi hay bot): TẤT CẢ đồng đội bot kéo về yểm trợ,
   * kể cả neo khu kia (người dùng 2026-12-21). Người đang đấu súng / đặt / gỡ bom / save làm xong mới đi.
   */
  rallyDefense(site: SiteId, time: number) {
    if (this.side !== 'defend' || this.planted || this.saving) return;
    this.rotatedTo = site;
    this.rotatedAt = time;
    this.hitSite = site;
    for (const b of this.bots) {
      if (!b.c.alive) continue;
      const a = this.assignments.get(b.c.id);
      if (a?.site === site || b.c.action || a?.kind === 'save' || b.state === 'engage') continue;
      const h = this.pickHold(site);
      if (!h) continue;
      this.assignments.set(b.c.id, { kind: 'hold', site, route: [], goal: h.p, holdKey: h.key });
      b.onNewAssignment();
    }
  }

  /**
   * Bot đọc radar / bản đồ nút M như người chơi (người dùng 2026-12-21). `onRadar`: các địch đội mình đang thấy trên
   * radar (đồng đội thấy, ping Z, tiếng súng không giảm thanh) — đúng những gì người chơi đội này thấy, không hơn.
   * - Ghi vào bảng tin của đội: mọi bot biết chỗ địch để canh góc, ném lựu, né, như thể vừa nhìn radar.
   * - Đồng đội (bot hay người) bị từ 2 địch áp sát: 1 bot rảnh gần nhất tới giúp.
   * - Công chưa vào khu: radar thấy địch dồn đông ở khu định đánh, khu kia trống → đổi sang khu kia (mỗi vòng 1 lần).
   * - Thủ: khu nào có từ 2 địch → cả đội kéo về (radarRally).
   */
  radarView(w: BotWorld, onRadar: { id: number; x: number; z: number }[]) {
    if (w.phase !== 'live' || !onRadar.length) return;
    const time = w.time;
    for (const e of onRadar) {
      const enemy = this.enemies.find((c) => c.id === e.id);
      if (enemy && time - (this.radarSeen.get(e.id) ?? -1e9) >= 0.5) { this.radarSeen.set(e.id, time); this.report(enemy, enemy.pos.clone(), time, 'team'); }
    }
    this.radarHelp(w, onRadar);
    this.radarSwitch(onRadar);
    this.radarRally(w, onRadar);
  }

  private radarSeen = new Map<number, number>();
  private radarHelpAt = new Map<number, number>();
  private radarSwitched = false;

  /** Đồng đội bị RADAR_RALLY.minEnemies địch trở lên trong RADAR_RALLY.helpR m: 1 bot rảnh gần nhất tới (mỗi người 8 giây 1 lần). */
  private radarHelp(w: BotWorld, onRadar: { x: number; z: number }[]) {
    const time = w.time;
    for (const m of w.chars) {
      if (!m.alive || m.team !== this.team) continue;
      // Phe Thủ: người chơi đang đấu súng (vừa bắn) với địch gần → chỉ cần 1 địch là có người tới giúp
      const need = this.side === 'defend' && m.human && time - m.lastShotTime < 1.5 ? 1 : RADAR_RALLY.minEnemies;
      const nearFight = onRadar.filter((e) => Math.hypot(e.x - m.pos.x, e.z - m.pos.z) < (need === 1 ? RADAR_RALLY.fightR : RADAR_RALLY.helpR)).length;
      if (nearFight < need || time - (this.radarHelpAt.get(m.id) ?? -1e9) < 8) continue;
      this.radarHelpAt.set(m.id, time);
      const free = this.bots.filter((b) => b.c.alive && b.c !== m && b.state !== 'engage' && !b.isSupporting(time)
        && b.c.pos.distanceTo(m.pos) > RADAR_RALLY.helpR);
      const sent = free.length ? this.sendHelpers(w, m, m.pos, free).slice(0, 1) : [];
      const h = this.bots.find((b) => b.c === sent[0]);
      if (h) {
        this.say(h.c, `Copy, coming to ${this.placeName(m.pos.x, m.pos.z)}!`);
        this.mapPing(h.c, m.pos.x, m.pos.z, 'coming');
      }
    }
  }

  /** Công: chưa vào khu mà radar thấy ≥ RADAR_RALLY.stack địch ở khu định đánh, khu khác không ai → đổi khu. */
  private radarSwitch(onRadar: { x: number; z: number }[]) {
    if (this.side !== 'attack' || this.planted || this.saving || this.radarSwitched || this.followDecided || this.executeAt !== null) return;
    const at = (s: SiteId) => onRadar.filter((e) => this.siteNear(e.x, e.z) === s).length;
    if (at(this.plan) < RADAR_RALLY.stack) return;
    const other = this.sites.find((s) => s !== this.plan && at(s) === 0);
    if (!other) return;
    this.radarSwitched = true;
    const from = this.plan;
    this.plan = other;
    this.fake = false;
    this.attackStyle = this.attackStyle === 'fake' ? 'default' : this.attackStyle;
    this.play = `${other}-${this.attackStyle}`;
    const crew = this.bots.filter((b) => b.c.alive && this.assignments.get(b.c.id)?.kind !== 'fetchBomb');
    this.assignAttack(crew, null);
    const lead = crew[0];
    if (lead) {
      this.say(lead.c, `They're stacked ${from}, switching to ${other}!`);
      const sc = this.map.siteCenters[other];
      this.mapPing(lead.c, sc.x, sc.z, 'spot');
    }
  }

  radarRally(w: BotWorld, onRadar: { x: number; z: number }[]) {
    if (w.phase !== 'live' || this.side !== 'defend' || this.planted || this.saving) return;
    const count = new Map<SiteId, { x: number; z: number }[]>();
    for (const e of onRadar) {
      const s = this.siteNear(e.x, e.z);
      if (s) count.set(s, [...(count.get(s) ?? []), e]);
    }
    let best: SiteId | null = null, n = 0;
    for (const [s, list] of count) if (list.length > n) { best = s; n = list.length; }
    if (!best || n < RADAR_RALLY.minEnemies) return;
    if (best === this.rotatedTo && w.time - this.rotatedAt < RADAR_RALLY.refresh) return;
    const fresh = best !== this.rotatedTo;
    this.rallyDefense(best, w.time);
    if (!fresh) return;
    const e = count.get(best)![0];
    const caller = this.bots.filter((b) => b.c.alive).sort((a, b) => Math.hypot(a.c.pos.x - e.x, a.c.pos.z - e.z) - Math.hypot(b.c.pos.x - e.x, b.c.pos.z - e.z))[0];
    if (caller) {
      this.say(caller.c, `${n} at ${best}! Everyone rotate ${best}!`);
      this.mapPing(caller.c, e.x, e.z, 'enemy');
    }
  }

  /** Ping "Hỗ trợ tôi" trên bản đồ lớn: những đồng đội gần nhất (PLAYER_CALL.helpers) tới chỗ ping, không đổi kế hoạch đội. */
  playerHelp(w: BotWorld, player: Character, at: Vector3): Character[] {
    if (w.phase !== 'live') return [];
    const alive = this.bots.filter((b) => b.c.alive && b.c.team === this.team);
    return alive.length ? this.sendHelpers(w, player, at, alive) : [];
  }

  /**
   * Ping "Rút lui": đồng đội đang ở gần chỗ ping (PLAYER_RETREAT.radius) bỏ góc, lùi PLAYER_RETREAT.back m về phía nhà
   * và giữ ở đó (người đang đấu súng / đặt / gỡ bom thì làm xong mới lùi). Trả về những người lùi.
   */
  playerRetreat(w: BotWorld, at: Vector3): Character[] {
    if (w.phase !== 'live') return [];
    const home = this.side === 'attack' ? this.map.spawns.attack[0] : this.map.spawns.defend[0];
    const dx = home.x - at.x, dz = home.z - at.z, d = Math.hypot(dx, dz) || 1;
    const back = Math.min(PLAYER_RETREAT.back, d);
    const cell = w.nav.nearestFree(at.x + (dx / d) * back, at.z + (dz / d) * back);
    const goal = w.nav.centerOf(cell);
    const out: Character[] = [];
    for (const b of this.bots) {
      if (!b.c.alive || b.c.action || b.state === 'engage' || b.c.pos.distanceTo(at) > PLAYER_RETREAT.radius) continue;
      if (w.deathmatch) { b.rallyTo({ x: goal.x, z: goal.z }, w.time); out.push(b.c); continue; }
      const a = this.assignments.get(b.c.id);
      this.assignments.set(b.c.id, { kind: 'hold', site: a?.site ?? 'mid', route: [], goal: { x: goal.x, z: goal.z } });
      b.onNewAssignment();
      out.push(b.c);
    }
    return out;
  }

  /** Một bot đang rút lui hỏi ai có thể tới che đường rút. */
  requestCover(w: BotWorld, caller: Bot, goal: P, threat: Vector3): boolean {
    if (w.phase !== 'live' || caller.brain !== this || !caller.c.alive) return false;
    let helper: Bot | undefined;
    let best = Infinity;
    for (const bot of this.bots) {
      if (bot === caller) continue;
      const offer = bot.supportOffer(w, goal);
      if (offer >= best) continue;
      const assignment = this.assignments.get(bot.c.id);
      if (this.side === 'defend' && assignment?.site !== 'mid') {
        const anchor = this.bots.some((mate) => mate !== bot && mate !== caller && mate.c.alive
          && !mate.isSupporting(w.time) && this.assignments.get(mate.c.id)?.site === assignment?.site);
        if (!anchor) continue;
      }
      helper = bot;
      best = offer;
    }
    if (!helper) return false;
    this.say(caller.c, "Falling back, cover me!");
    this.mapPing(caller.c, caller.c.pos.x, caller.c.pos.z, 'help');
    helper.acceptSupport(w, caller.c, goal, threat);
    return true;
  }

  private sendHelpers(w: BotWorld, player: Character, at: Vector3, alive: Bot[]): Character[] {
    const cell = w.nav.nearestFree(at.x, at.z);
    const goal = w.nav.centerOf(cell);
    // Người chơi đã chết (ping khi đang xem): gọi những đồng đội gần chỗ ping nhất
    const from = player.alive ? player.pos : at;
    const helpers = alive.filter((b) => {
      const a = this.assignments.get(b.c.id);
      return !b.c.hasBomb && !b.c.action && a?.kind !== 'save' && a?.kind !== 'fetchBomb' && !a?.defuse;
    }).sort((p, q) => p.c.pos.distanceTo(from) - q.c.pos.distanceTo(from)).slice(0, PLAYER_CALL.helpers);
    const site = this.nearestSite(at.x, at.z).s;
    for (const b of helpers) {
      const g = { x: goal.x + rand(-1.2, 1.2), z: goal.z + rand(-1.2, 1.2) };
      if (w.deathmatch) { b.rallyTo(g, w.time); continue; }
      const attacking = this.side === 'attack' && !this.planted;
      this.assignments.set(b.c.id, attacking
        ? { kind: 'attack', site: this.plan, route: [], goal: g }
        : { kind: 'hold', site, route: [], goal: g });
      b.onNewAssignment();
    }
    return helpers.map((b) => b.c);
  }

  /** Chạy 2 lần/giây. */
  update(w: BotWorld, bots: Bot[], player: Character | null) {
    const time = w.time, elapsed = w.roundElapsed;
    this.bots = bots;
    this.enemies = w.chars.filter((c) => c.team !== this.team);
    for (const bot of bots) bot.decisions.tick(time);
    // Tin đồng đội báo / câu báo tới lúc (mỗi nhịp, không chờ nhịp 2 Hz)
    this.memory.flush(time);
    this.expireLineups(time);
    for (const cl of this.callouts.due(time)) this.onSay(cl.who, cl.text, cl.ping);
    if (time - this.lastPlanCheck < 0.5) return;
    this.lastPlanCheck = time;
    if (w.phase !== 'live') return;
    const alive = bots.filter((b) => b.c.alive);
    // Người thật trong đội (người chơi trên máy này và người chơi online) cũng tính quân số
    const myAlive = w.chars.filter((c) => c.alive && c.team === this.team).length;
    const enemyAlive = w.chars.filter((c) => c.alive && c.team !== this.team).length;
    this.advantage = w.deathmatch ? 0 : myAlive - enemyAlive;
    if (w.deathmatch) return;
    this.enemyAlive = enemyAlive;
    // Bom đã đặt mà địch chết hết: không chờ tập trung, không đi bộ — bot gần bom nhất (ưu tiên có bộ gỡ) chạy thẳng vào gỡ,
    // người khác cũng chạy tới (người dùng 2026-12-21)
    if (this.side === 'defend' && this.planted && enemyAlive === 0 && !this.clearRush && alive.length) {
      this.clearRush = true;
      this.retakeGoAt = time - 60;
      const bomb = w.bomb.pos, site = w.bomb.site ?? 'A';
      const order = [...alive].sort((a, b) => (a.c.pos.distanceTo(bomb) - (a.c.kit ? 8 : 0)) - (b.c.pos.distanceTo(bomb) - (b.c.kit ? 8 : 0)));
      order.forEach((b, i) => {
        const goal = i === 0 ? { x: bomb.x, z: bomb.z } : { x: bomb.x + rand(-4, 4), z: bomb.z + rand(-4, 4) };
        this.assignments.set(b.c.id, { kind: 'retake', site, route: [], goal, defuse: i === 0 });
        b.onNewAssignment();
      });
      this.say(order[0].c, 'All clear, defusing!');
      this.mapPing(order[0].c, bomb.x, bomb.z, 'bomb');
    }

    if (this.side === 'attack' && !this.planted) {
      // Đọc hướng đi của người chơi trong 15 giây đầu vòng
      if (player && player.alive && !this.followDecided && elapsed > 4 && elapsed < 15) {
        const x = player.pos.x, z = player.pos.z;
        // Một luật cho mọi bản đồ: đang đi đúng đường tới khu nào (đi vòng ít hơn hẳn) → khu đó;
        // chưa rõ mà đã tới gần hẳn một khu thì theo khu đó
        let site = headingSite(w.nav, this.map, x, z, player.pos.y);
        if (!site && this.nearestSite(x, z).d < 40) site = this.sideOf({ x, z }, 12);
        if (site) {
          this.followDecided = true;
          this.plan = site;
          this.fake = false;
          // Đổi theo người chơi: ghi điểm cho lối thật sự đã đánh
          this.attackStyle = this.attackStyle === 'fake' ? 'default' : this.attackStyle;
          this.play = `${site}-${this.attackStyle}`;
          // Cả đội đánh cùng khu với người chơi, nhưng không bot nào đi bám theo (gọi bằng bản đồ lớn nếu cần)
          this.assignAttack(alive, player, []);
        }
      }
      const core = w.bomb.state === 'carried' && w.bomb.carrier?.human && w.bomb.carrier.alive && w.bomb.carrier.team === this.team ? w.bomb.carrier : null;
      if (core && !this.saving) this.followCore(w, alive, core, player);
      // Bom rơi → người gần nhất đi nhặt
      if (w.bomb.state === 'dropped') {
        const cur = alive.find((b) => this.assignments.get(b.c.id)?.kind === 'fetchBomb');
        const fetcher = cur ?? [...alive].sort((a, b) => a.c.pos.distanceTo(w.bomb.pos) - b.c.pos.distanceTo(w.bomb.pos))[0];
        if (fetcher) {
          const a = this.assignments.get(fetcher.c.id);
          const goal = { x: w.bomb.pos.x, z: w.bomb.pos.z, y: w.bomb.pos.y };   // có độ cao: lõi rơi trên cầu thì không chạy xuống gầm cầu
          if (a?.kind !== 'fetchBomb' || Math.hypot(a.goal.x - goal.x, a.goal.z - goal.z) > 1) {
            this.assignments.set(fetcher.c.id, { kind: 'fetchBomb', site: this.plan, route: [], goal });
            fetcher.onNewAssignment();
          }
        }
      }
      // Bot vừa nhặt được bom → đi đặt
      const carrier = w.bomb.state === 'carried' ? w.bomb.carrier : null;
      if (carrier) this.releaseFetchers(alive, carrier);
      if (carrier && !carrier.human && carrier.team === this.team && carrier.id !== this.carrierId) {
        const b = alive.find((x) => x.c === carrier);
        if (b) {
          this.carrierId = carrier.id;
          const prev = this.assignments.get(carrier.id);
          // Chưa ập khu: đi theo đường chung của đội, chờ ở điểm tập kết như mọi người
          const keepRoute = this.executeAt === null && !this.rushed;
          const route = keepRoute ? this.joinRoute(b, this.plan, prev?.kind === 'attack' && prev.route.length ? prev.route : this.teamRoute()) : [];
          this.assignments.set(carrier.id, { kind: 'attack', site: this.plan, route, goal: this.plantGoal(this.plan), plant: true, wait: keepRoute && route.length > 0 });
          b.onNewAssignment();
          if (keepRoute) this.say(carrier, 'I have the core!');
        }
      }
      // Cả nhóm đã tập kết (hoặc chờ quá lâu) → ập vào cùng lúc
      if (this.executeAt === null && !this.saving) {
        const group = alive.filter((b) => { const a = this.assignments.get(b.c.id); return a?.kind === 'attack' && a.wait && !a.lurk; });
        const ready = group.filter((b) => b.atStaging).length;
        // Ập nhanh: chỉ cần 1/3 đội tới là vào (tối thiểu 2 người); đánh chậm: chờ lâu hơn
        const need = this.attackStyle === 'fast' ? 0.34 : 0.6;
        const maxWait = COURAGE.maxWait[this.attackStyle] ?? COURAGE.maxWait.default;
        let groupsReady = ready >= Math.min(group.length, Math.max(this.attackStyle === 'fast' ? 2 : 3, Math.ceil(group.length * need)));
        if (this.attackStyle === 'split' || this.generatedPlan) {
          // Chia quân: mỗi mũi phải có ít nhất một nửa số người đã tới điểm tập kết
          const ids = new Set(group.map((b) => this.assignments.get(b.c.id)?.group ?? 0));
          groupsReady = [...ids].every((g) => {
            const mem = group.filter((b) => (this.assignments.get(b.c.id)?.group ?? 0) === g);
            return mem.filter((b) => b.atStaging).length >= Math.ceil(mem.length / 2);
          });
        }
        // Đang hơn người (≥ 2) → đẩy nhanh vào khu, không chờ đủ quân (§5.4)
        const ahead = this.advantage >= 2 && elapsed > 12;
        if (ahead && group.length && !groupsReady) this.say(group[0].c, `We're up ${this.advantage}, hit ${this.plan} now!`);
        // Người chơi cầm lõi còn ở xa: giữ ngoài khu chờ lõi tới, không ập vào rồi ngồi không (đang hơn 2 người thì vào dọn khu trước)
        const waitCore = !!core && !!group.length && !ahead && w.timeLeft >= CORE_LEAD.late && !this.coreWithTeam(w, core);
        if (waitCore && groupsReady && !this.coreCalled) {
          this.coreCalled = true;
          this.say(group[0].c, `Holding outside ${this.plan}, bring the core!`);
        }
        if (group.length && !waitCore && (groupsReady || ahead || elapsed > maxWait || w.timeLeft < 48)) this.startExecute(w, alive);
      }
      // Sắp hết giờ mà chưa đặt bom, hoặc chỉ còn 1 người (clutch) → dồn vào khu đặt bom ngay
      const clutch = COURAGE.clutchRush && myAlive === 1 && alive.length === 1;
      if (clutch && this.saving) this.saving = false;
      if (clutch && !this.rushed) this.say(alive[0].c, `Last one, going in ${this.plan}!`);
      if (!this.rushed && !this.saving && (w.timeLeft < 38 || clutch)) {
        this.rushed = true;
        this.fake = false;
        if (this.executeAt === null) { this.executeAt = time; this.goAt = time; }
        this.assignAttack(alive.filter((b) => this.assignments.get(b.c.id)?.kind !== 'fetchBomb'), player, [], true);
      }
      // Biết lượng sức: P(thắng) quá thấp → ai cầm súng đắt thì rút về giữ súng (§7.1)
      if (COURAGE.attackSave && !this.saving && elapsed > 20) {
        const p = estimateWinProb({ side: 'attack', my: myAlive, enemy: enemyAlive, timeLeft: w.timeLeft, planted: false, bombTimeLeft: 0 });
        if (p < RETREAT.savePWin) this.startSave(alive, this.map.spawns.attack, "Round's lost, saving!");
      }
    }

    if (this.side === 'defend' && !this.planted) {
      // Nghe tiếng súng ở một khu → người giữ giữa sang hỗ trợ
      // (tín hiệu yếu cũng đủ để người xoay quân dịch lại gần; người giữ khu thì đứng yên)
      if (!this.midRotated && !this.rotatedTo) {
        for (const s of this.sites) {
          const c0 = this.map.siteCenters[s];
          const hot = w.sounds.some((snd) => (snd.kind === 'shot' || snd.kind === 'nade') && snd.team !== this.team && time - snd.time < 1 && Math.hypot(snd.pos.x - c0.x, snd.pos.z - c0.z) < 28 && this.heard(alive, snd));
          if (!hot) continue;
          this.midRotated = true;
          for (const b of alive.filter((x) => this.assignments.get(x.c.id)?.site === 'mid' && !this.guarding(x, player))) {
            const h = this.pickHold(s)!;
            this.assignments.set(b.c.id, { kind: 'hold', site: s, route: [], goal: h.p, holdKey: h.key });
            b.onNewAssignment();
            this.say(b.c, `Shots at ${s}, rotating!`);
          }
          break;
        }
      }
      // Địch đang áp sát khu → ném lửa / lựu / khói chặn lối
      if (time >= this.nadeCooldown && elapsed < 100) {
        for (const s of this.sites) {
          const c0 = this.map.siteCenters[s];
          let target: Vector3 | null = null;
          for (const m of this.memory.values()) {
            if (time - m.time < 1.5 && Math.hypot(m.pos.x - c0.x, m.pos.z - c0.z) < 26) { target = m.pos; break; }
          }
          if (!target) continue;
          const util = alive[0]?.d.utility ?? 0;
          if (Math.random() > util * 0.7) { this.nadeCooldown = time + 2; break; }
          const near = alive.filter((b) => b.state !== 'engage' && !b.busyThrowing && b.c.pos.distanceTo(target!) < 35 && b.c.pos.distanceTo(target!) > 7)
            .sort((a, b) => a.c.pos.distanceTo(target!) - b.c.pos.distanceTo(target!));
          for (const b of near) {
            const type = (['luuChay', 'luuNo', 'luuKhoi'] as GrenadeId[]).find((g) => b.hasNade(g));
            if (type && this.throwAt(b, type, target, time + 3, `${NADE_SAY[type]} out, stalling ${s}!`)) { this.nadeCooldown = time + 6; break; }
          }
          break;
        }
      }
    }

    this.lastPlayer = player;
    if (this.side === 'defend' && !this.planted) this.inferQuietSite(w, alive);
    if (this.side === 'defend' && !this.planted) this.defendTactics(w, alive);
    if (this.side === 'defend' && !this.planted) this.guardDroppedBomb(w, alive);

    if (this.side === 'defend' && !this.planted) {
      // Có tin địch đánh vào một khu → MỌI người phòng thủ không ở khu đó lập tức kéo về
      // Chỉ kéo cả đội khi tín hiệu MẠNH (thấy ≥ 2 địch, súng nổ liên tục, đồng đội ngã, tiếng đặt bom);
      // tín hiệu yếu (1 tiếng lựu, không thấy người) thì người giữ khu đứng yên — chống bị lừa (§6.4).
      const sig = this.siteUnderAttack(w, time, alive);
      const hot = sig && sig.score >= this.strongSignal() ? sig.site : null;
      // Đổi khu khi tin mới chỉ sang khu kia (địch giả vờ đánh một khu rồi chuyển) — tối đa mỗi 6 giây
      if (hot && hot !== this.rotatedTo && (!this.rotatedTo || time - this.rotatedAt > 6)) {
        // Đã kéo cả đội sang khu kia mà giờ địch lộ ra ở khu này → vừa bị lừa: lần sau cần tín hiệu mạnh hơn
        if (this.rotatedTo) {
          this.fakedRotations++;
          const caller = alive[0];
          if (caller) this.say(caller.c, `It was a fake! They're ${hot}!`);
        }
        this.rotatedTo = hot;
        this.rotatedAt = time;
        this.hitSite = hot;
        const caller = alive.find((b) => this.assignments.get(b.c.id)?.site === hot) ?? alive[0];
        if (caller) {
          this.say(caller.c, `They're hitting ${hot}! Everyone rotate ${hot}!`);
          // Chỉ ping chỗ đã thật sự thấy / được báo địch (không ping bừa giữa khu)
          const sc = this.map.siteCenters[hot];
          let seen: Vector3 | null = null;
          for (const m of this.memory.values()) if (time - m.time < 3 && Math.hypot(m.pos.x - sc.x, m.pos.z - sc.z) < PLAYER_CALL.defendRadius) { seen = m.pos; break; }
          if (seen) this.mapPing(caller.c, seen.x, seen.z, 'enemy');
        }
      }
      // Kiểm tra lại mỗi nhịp: ai chưa về khu đang giao tranh thì giao lệnh về ngay.
      // Người đang đấu súng thì đánh xong mới đi (bỏ chạy giữa trận đấu súng là chết).
      const to = this.rotatedTo;
      if (to) {
        // Neo ở khu không bị đánh tuyệt đối không xoay (Setup Cong Thu.md mục 3): mỗi khu khác giữ ROTATE.keepAnchor
        // người đang giữ khu đó (người đã xoay đi không tính); chỉ người dư và người giữ giữa chạy sang.
        const anchors = new Set<Bot>();
        // Người vốn giữ khu bị đánh (và người chơi đang ở đó) đã chết hết, hoặc đội còn ≤ 2 người: không giữ neo nữa, tất cả về giúp (người dùng 2026-12-21)
        const hc = this.map.siteCenters[to];
        const holdingHot = alive.filter((b) => this.assignments.get(b.c.id)?.site === to && !this.beforeRotate.has(b.c.id)).length
          + w.chars.filter((c) => c.human && c.alive && c.team === this.team && Math.hypot(c.pos.x - hc.x, c.pos.z - hc.z) < PLAYER_CALL.defendRadius).length;
        const keepAnchors = holdingHot > 0 && alive.length > 2;
        if (keepAnchors) for (const s of this.sites) {
          if (s === to) continue;
          alive.filter((b) => this.assignments.get(b.c.id)?.site === s && !this.beforeRotate.has(b.c.id))
            .slice(0, ROTATE.keepAnchor).forEach((b) => anchors.add(b));
        }
        for (const b of alive) {
          const a = this.assignments.get(b.c.id);
          if (a?.site === to || a?.watchBomb || b.state === 'engage' || this.guarding(b, player) || anchors.has(b)) continue;
          const h = this.pickHold(to)!;
          if (a && !this.beforeRotate.has(b.c.id)) this.beforeRotate.set(b.c.id, a);
          this.assignments.set(b.c.id, { kind: 'hold', site: to, route: [], goal: h.p, holdKey: h.key });
          b.onNewAssignment();
          if (a?.site && a.site !== 'mid') {
            this.say(b.c, `Leaving ${a.site}, rotating ${to}!`);
            this.mapPing(b.c, h.p.x, h.p.z, 'coming');
          }
        }
        // Không còn tự hô "Fake, về lại!" khi chỉ vì lâu không thấy ai: bot chỉ đổi khu theo tin thật
        // (thấy địch, ping địch, súng nổ, đồng đội ngã) — người dùng 2026-12-21.
      }
    }

    // Chiếm lại khu: chờ cả nhóm tập trung rồi cùng vào (hoặc sắp hết giờ thì vào luôn)
    if (this.side === 'defend' && this.planted && !this.saving && this.retakeGoAt === null) {
      const group = alive.filter((b) => this.assignments.get(b.c.id)?.wait);
      const ready = group.filter((b) => b.atStaging).length;
      const kit = alive.some((b) => b.c.kit);
      const late = w.bombTimeLeft < (kit ? 5 : 10) + 13;
      if (!group.length || ready >= Math.max(1, group.length - (group.length >= 3 ? 1 : 0)) || late) {
        this.retakeGoAt = time + 0.3;
        const lead = group.find((b) => b.atStaging) ?? alive[0];
        if (lead) {
          this.say(lead.c, `Retake ${w.bomb.site ?? 'the site'}! Together!`);
          if (w.bomb.pos) this.mapPing(lead.c, w.bomb.pos.x, w.bomb.pos.z, 'spot');
        }
      }
    }
    // Biết lượng sức: bom đã đặt, P(thắng) quá thấp (vd. 1 chọi 3) → người cầm súng đắt rút giữ súng
    if (this.side === 'defend' && this.planted && !this.saving && alive.length) {
      const bomb = w.bomb.pos;
      const best = Math.min(...alive.map((b) => (b.c.kit ? RULES.defuseKitTime : RULES.defuseTime) + b.c.pos.distanceTo(bomb) / MEMORY.runSpeed + 1));
      const p = estimateWinProb({ side: 'defend', my: myAlive, enemy: enemyAlive, timeLeft: w.timeLeft, planted: true, bombTimeLeft: w.bombTimeLeft, defuseNeed: best });
      if (p < RETREAT.savePWin && !w.chars.some((c) => c.human && c.alive && c.team === this.team)) this.startSave(alive, this.map.spawns.defend, `${myAlive} versus ${enemyAlive}, no time, saving!`);
    }
    // Phòng thủ sau khi bom đặt: đi gỡ, hết kịp thì rút để giữ súng
    if (this.side === 'defend' && this.planted && !this.saving) {
      const bomb = w.bomb.pos;
      let defuser = alive.find((b) => this.assignments.get(b.c.id)?.defuse);
      if (!defuser) {
        defuser = [...alive].sort((a, b) => (a.c.pos.distanceTo(bomb) - (a.c.kit ? 8 : 0)) - (b.c.pos.distanceTo(bomb) - (b.c.kit ? 8 : 0)))[0];
        if (defuser) {
          this.assignments.set(defuser.c.id, { kind: 'retake', site: w.bomb.site ?? 'A', route: [], goal: { x: bomb.x, z: bomb.z }, defuse: true });
          defuser.onNewAssignment();
        }
      }
      const humanNear = w.chars.some((c) => c.human && c.alive && c.team === this.team && c.pos.distanceTo(bomb) < 12);
      if (defuser && !humanNear) {
        // Chỉ gỡ khi kịp: còn lại > thời gian gỡ + thời gian chạy tới bom + 1 giây (§5.4)
        const need = (defuser.c.kit ? RULES.defuseKitTime : RULES.defuseTime) + defuser.c.pos.distanceTo(bomb) / MEMORY.runSpeed + 1;
        if (w.bombTimeLeft < need && !defuser.c.action) {
          // Không kịp gỡ → rút về để giữ súng cho vòng sau
          this.saving = true;
          for (const b of alive) {
            const g = pick(this.map.spawns.defend);
            this.assignments.set(b.c.id, { kind: 'save', site: 'mid', route: [], goal: { x: g.x + rand(-2, 2), z: g.z + rand(-1, 1) } });
            b.onNewAssignment();
          }
        }
      }
    }
  }

  /**
   * Giữ súng (§7.1): chỉ người cầm súng đắt (> 2.700) rút về chỗ địch khó tới nhất; người cầm súng rẻ
   * vẫn chơi tiếp (không có gì để mất).
   */
  protected startSave(alive: Bot[], spots: P[], text: string) {
    this.saving = true;
    let said = false;
    for (const b of alive) {
      const price = b.c.slots.primary?.def.price ?? 0;
      if (price <= RETREAT.saveMinPrice) continue;
      const g = pick(spots);
      this.assignments.set(b.c.id, { kind: 'save', site: 'mid', route: [], goal: { x: g.x + rand(-2, 2), z: g.z + rand(-1, 1) } });
      b.onNewAssignment();
      if (!said) { this.say(b.c, text); said = true; }
    }
  }

  /**
   * Phòng thủ xử lý theo tình huống (chạy 2 lần/giây, trước khi bom đặt):
   * - Chống ập khu: địch tụ ở điểm tập kết trước khu (thấy hoặc nghe tiếng chân) → ném lửa / lựu nổ vào.
   * - Câu giờ: khu đang bị đánh mà người giữ ít hơn địch → khói / lửa chặn lối vào, chờ đồng đội xoay tới.
   */
  private defendTactics(w: BotWorld, alive: Bot[]) {
    const time = w.time, elapsed = w.roundElapsed;
    const util = alive[0]?.d.utility ?? 0;

    // Chống ập khu
    if (time >= this.antiExecCd && elapsed < 100) {
      for (const s of this.sites) {
        for (const st of this.stagings(s)) {
          let seen = 0;
          for (const m of this.memory.values()) if (time - m.time < 3 && Math.hypot(m.pos.x - st.x, m.pos.z - st.z) < 9) seen++;
          // Tiếng chân địch mà người phòng thủ nghe được
          const steps = new Set<number>();
          for (const snd of w.sounds) {
            if (snd.kind !== 'step' || snd.team === this.team || time - snd.time > 1.5) continue;
            if (Math.hypot(snd.pos.x - st.x, snd.pos.z - st.z) > 9) continue;
            if (alive.some((b) => b.c.pos.distanceTo(snd.pos) < snd.radius)) steps.add(snd.sourceId);
          }
          if (Math.max(seen, steps.size) < 2) continue;
          if (Math.random() > util) { this.antiExecCd = time + 3; continue; }
          const t = this.thrower(alive, ['luuChay', 'luuNo'], st);
          if (t && this.throwAt(t.b, t.type, groundAt(w, st), time + 3, `They're stacked outside ${s}! ${NADE_SAY[t.type]} out!`)) {
            this.antiExecCd = time + 8;
            this.hitSite ??= s;
            return;
          }
        }
      }
    }

    // Câu giờ khi khu bị đánh mà ít người hơn
    const hot = this.rotatedTo;
    if (hot && time >= this.delayCd) {
      const c0 = this.map.siteCenters[hot];
      const seen = [...this.memory.values()].filter((m) => time - m.time < 4 && Math.hypot(m.pos.x - c0.x, m.pos.z - c0.z) < 40);
      const holders = alive.filter((b) => Math.hypot(b.c.pos.x - c0.x, b.c.pos.z - c0.z) < 26);
      if (seen.length && seen.length > holders.length) {
        const cx = seen.reduce((s, m) => s + m.pos.x, 0) / seen.length, cz = seen.reduce((s, m) => s + m.pos.z, 0) / seen.length;
        // Địch còn ở ngoài khu → chặn lối vào gần chúng nhất
        if (Math.hypot(cx - c0.x, cz - c0.z) > 8) {
          const st = [...this.stagings(hot)].sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0];
          const t = this.thrower([...holders, ...alive], ['luuKhoi', 'luuChay'], st);
          if (t && Math.random() < util + 0.2 && this.throwAt(t.b, t.type, groundAt(w, st), time + 3, `${NADE_SAY[t.type]} on ${hot} entrance, hold for the rotate!`)) this.delayCd = time + 10;
          else this.delayCd = time + 2;
        }
      }
    }

  }

  /** Bắt đầu ập vào khu: giao lựu theo bản đồ (khói chặn lối, lửa đốt góc, chớp), mở đường xông vào khi chớp nổ. */
  private startExecute(w: BotWorld, alive: Bot[]) {
    const time = w.time;
    this.executeAt = time;
    const site = this.plan;
    const util = alive[0]?.d.utility ?? 0;
    let flash = false;
    const spots = shuffle([...this.map.utility[site]]).sort((a, b) => (a.type === 'luuChop' ? 1 : 0) - (b.type === 'luuChop' ? 1 : 0));
    const crew = alive.filter((b) => { const a = this.assignments.get(b.c.id); return a?.kind === 'attack' && !a.lurk && !a.followPlayer; })
      .sort((a, b) => ROLE_ORDER.indexOf(a.role) - ROLE_ORDER.indexOf(b.role));
    const crewOf = () => crew;
    // Dọn góc: chỗ đã thấy người phòng thủ đứng trong khu → ném lửa / lựu nổ vào trước khi ập
    const c0 = this.map.siteCenters[site];
    const known = [...this.memory.values()].filter((m) => time - m.time < 12 && Math.hypot(m.pos.x - c0.x, m.pos.z - c0.z) < 22).slice(0, 2);
    for (const m of known) {
      if (Math.random() > util + 0.2) continue;
      const t = this.thrower(crewOf(), ['luuChay', 'luuNo'], m.pos);
      if (t) this.throwAt(t.b, t.type, new Vector3(m.pos.x, m.pos.y, m.pos.z), time + 8, `${NADE_SAY[t.type]} on their spot, ${this.placeName(m.pos.x, m.pos.z)}!`);
    }
    // Đã học: góc hay bị bắn chết ở khu này → đốt / nổ trước khi vào
    const hs = known.length ? null : this.learner.hotspot(site);
    if (hs && Math.random() < util + 0.3) {
      const t = this.thrower(crewOf(), ['luuChay', 'luuNo'], hs);
      if (t) this.throwAt(t.b, t.type, groundAt(w, hs), time + 8, `Someone always sits ${this.placeName(hs.x, hs.z)}, ${NADE_SAY[t.type].toLowerCase()} it first!`);
    }
    // Lựu theo kho điểm ném (§8.2, §8.3): khói che và lửa đốt góc trước, rồi tính giờ để chớp nổ
    // đúng lúc cả đội xông vào. Độ khó càng cao càng ném đủ (Thường ~90%, Khó 100%, Dễ ~50%).
    const used = new Set<string>();
    const until = time + 14;
    const full = () => Math.random() <= Math.min(1, util + 0.3);
    let ready = 0;
    if (full()) ready = Math.max(ready, this.planLineups(crew, site, 'luuKhoi', 2, until, used));
    if (full()) ready = Math.max(ready, this.planLineups(crew, site, 'luuChay', 1, until, used));
    const covered = new Set<GrenadeId>([...used].map((u) => (u.startsWith('smoke') ? 'luuKhoi' : u.startsWith('molly') ? 'luuChay' : 'luuChop') as GrenadeId));
    // Không có điểm ném sẵn cho loại nào thì ném theo bài của bản đồ, tự tính đường ném
    for (const sp of spots) {
      if (sp.type === 'luuChop' || covered.has(sp.type) || !full()) continue;
      const target = new Vector3(sp.at.x, sp.y, sp.at.z);
      for (const b of crew) if (b.queueThrow(sp.type, target, time + 10, `${NADE_SAY[sp.type]} ${sp.name}!`)) break;
    }
    // Khói phải nở xong rồi mới vào (tối đa chờ LINEUPS.maxExecuteWait giây)
    const wait = Math.min(LINEUPS.maxExecuteWait, ready);
    let goIn = time + Math.max(0.8, wait);
    if (full()) {
      // Chớp: ném muộn sao cho nổ ngay trước khi vào (mỗi quả mất ~1,1 s rút chốt + vung tay)
      const flashReady = this.planLineups(crew, site, 'luuChop', 2, until, used, {}, (l) => goIn - LINEUPS.throwTime - l.flightTime);
      if (flashReady > 0) { flash = true; goIn = Math.max(goIn, time + flashReady); }
      else {
        for (const sp of spots) {
          if (sp.type !== 'luuChop' || !full()) continue;
          for (const b of crew) {
            if (b.role === 'entry') continue; // người mở đường không tự chớp mình
            if (b.queueThrow(sp.type, new Vector3(sp.at.x, sp.y, sp.at.z), time + 6, `${NADE_SAY[sp.type]} ${sp.name}!`)) { flash = true; break; }
          }
        }
        if (flash) goIn = Math.max(goIn, time + 2.6);
      }
    }
    this.goAt = goIn;
    // Chia quân: mũi gần khu hơn chờ thêm để hai mũi ló vào cùng lúc (lệch ≤ 1,5 giây) (§6.2)
    this.groupDelay.clear();
    if (this.attackStyle === 'split' || this.generatedPlan) {
      const travel = new Map<number, number>();
      for (const b of crew) {
        const a = this.assignments.get(b.c.id);
        if (a?.group === undefined || travel.has(a.group)) continue;
        const st = a.route[a.route.length - 1] ?? { x: b.c.pos.x, z: b.c.pos.z };
        const path = w.nav.findPath(st.x, st.z, c0.x, c0.z);
        travel.set(a.group, path ? NavGridLen(st, path) : Math.hypot(st.x - c0.x, st.z - c0.z));
      }
      const far = Math.max(0, ...travel.values());
      for (const [g, d] of travel) this.groupDelay.set(g, Math.max(0, (far - d) / SPLIT.runSpeed - SPLIT.tolerance * 0.3));
    }
    const lead = crew.find((b) => b.role === 'entry') ?? crew[0];
    if (lead) {
      this.say(lead.c, `Go ${site}! Go go go!`);
      const sc = this.map.siteCenters[site];
      this.mapPing(lead.c, sc.x, sc.z, 'spot');
    }
  }

  /** Đồng đội vừa ngã: 1–2 người gần nhất lao tới đổi mạng. */
  /**
   * Phe Thủ: đồng đội ngã ở một khu → ghi khu có động và cho người sang ứng cứu ngay
   * (người giữ giữa + người dư các khu khác; mỗi khu khác giữ lại người neo).
   */
  private helpOnDeath(w: BotWorld, bots: Bot[], victim: Character) {
    const H = HELP_ROTATE;
    const a = this.assignments.get(victim.id);
    const near = this.nearestSite(victim.pos.x, victim.pos.z);
    let site: SiteId | null = near.d < H.siteR ? near.s : null;
    if (!site && a && a.site !== 'mid') {
      const c0 = this.map.siteCenters[a.site];
      if (Math.hypot(victim.pos.x - c0.x, victim.pos.z - c0.z) < H.siteR * 1.5) site = a.site;
    }
    if (!site) return;
    this.siteContact.set(site, w.time);
    this.hitSite ??= site;
    const alive = bots.filter((b) => b.c.alive && b.c !== victim);
    this.sendHelp(alive, site, null, () => `${victim.name} down at ${site}! Coming to help!`);
  }

  /**
   * Phe Thủ: khu mình im lặng lâu mà khu khác vừa có động → địch đang đánh khu đó: người dư ở khu im lặng xoay sang.
   * Ghi lại lần cuối mỗi khu có động (tin thấy / nghe địch gần khu, đồng đội ngã gần khu) mỗi nhịp.
   */
  private inferQuietSite(w: BotWorld, alive: Bot[]) {
    const H = HELP_ROTATE, time = w.time;
    for (const m of this.memory.values()) {
      if (time - m.time > 1) continue;
      const { s, d } = this.nearestSite(m.pos.x, m.pos.z);
      if (d < H.contactR) this.siteContact.set(s, Math.max(this.siteContact.get(s) ?? -Infinity, m.time));
    }
    for (const snd of w.sounds) {
      if (snd.team === this.team || time - snd.time > 1 || snd.kind === 'step') continue;
      const { s, d } = this.nearestSite(snd.pos.x, snd.pos.z);
      if (d < H.contactR && this.heard(alive, snd)) this.siteContact.set(s, Math.max(this.siteContact.get(s) ?? -Infinity, snd.time));
    }
    if (this.rotatedTo || w.roundElapsed < H.quietMin) return;
    const roundStart = time - w.roundElapsed;
    const last = (s: SiteId) => Math.max(this.siteContact.get(s) ?? -Infinity, roundStart);
    // Khu vừa có động (gần đây nhất)
    const hot = this.sites.filter((s) => this.siteContact.has(s) && time - this.siteContact.get(s)! <= H.contactAge)
      .sort((p, q) => this.siteContact.get(q)! - this.siteContact.get(p)!)[0];
    if (!hot) return;
    for (const s of this.sites) {
      if (s === hot || this.quietSent.has(s) || time - last(s) < H.quietFor) continue;
      this.quietSent.add(s);
      this.sendHelp(alive, hot, s, () => `Nothing at ${s} for a while, they must be ${hot}! Rotating!`);
    }
  }

  /**
   * Cho người sang khu `to`: người giữ giữa và người dư của các khu khác (chỉ khu `from` nếu có),
   * mỗi khu giữ lại `keepAnchor` người neo (người đứng gần khu nhất). Người đang đấu súng, canh bom,
   * đi kèm người chơi thì để yên.
   */
  private sendHelp(alive: Bot[], to: SiteId, from: SiteId | null, line: (b: Bot) => string) {
    const H = HELP_ROTATE;
    const free = (b: Bot) => {
      const a = this.assignments.get(b.c.id);
      return !!a && a.site !== to && !a.watchBomb && b.state !== 'engage' && !this.guarding(b, this.lastPlayer);
    };
    // Khu `to` không còn ai đứng giữ (đồng đội ở đó chết hết, người chơi cũng không ở đó) hoặc đội còn ≤ 2 người:
    // không giữ neo, người neo khu kia cũng sang (người dùng 2026-12-21)
    const tc = this.map.siteCenters[to];
    const holders = alive.filter((b) => this.assignments.get(b.c.id)?.site === to).length
      + (this.lastPlayer?.alive && this.lastPlayer.team === this.team && Math.hypot(this.lastPlayer.pos.x - tc.x, this.lastPlayer.pos.z - tc.z) < H.siteR ? 1 : 0);
    const keep = holders > 0 && alive.length > 2 ? H.keepAnchor : 0;
    const movers: Bot[] = [];
    for (const s of [...this.sites, 'mid'] as (SiteId | 'mid')[]) {
      if (s === to || (from && s !== from)) continue;
      const here = alive.filter((b) => this.assignments.get(b.c.id)?.site === s);
      if (s === 'mid') { movers.push(...here.filter(free)); continue; }
      const c0 = this.map.siteCenters[s];
      // Người neo: đứng gần khu nhất
      here.sort((p, q) => Math.hypot(p.c.pos.x - c0.x, p.c.pos.z - c0.z) - Math.hypot(q.c.pos.x - c0.x, q.c.pos.z - c0.z));
      movers.push(...here.slice(keep).filter(free));
    }
    let said = false;
    for (const b of movers) {
      const h = this.pickHold(to);
      if (!h) continue;
      this.assignments.set(b.c.id, { kind: 'hold', site: to, route: [], goal: h.p, holdKey: h.key });
      b.onNewAssignment();
      if (!said) { said = true; this.say(b.c, line(b)); this.mapPing(b.c, h.p.x, h.p.z, 'coming'); }
    }
  }

  onDeath(w: BotWorld, bots: Bot[], victim: Character, killer: Character | null, killerGuess?: Vector3) {
    bots.find((bot) => bot.c === victim)?.decisions.death(victim.id, w.time);
    this.botOf(victim)?.starResult(false);
    if (this.roundKillsSeen++ === 0) this.firstDeath = { id: victim.id, time: w.time, traded: false };
    if (!killer || killer.team === this.team) return;
    // Bản đồ chỗ chết: phe mình chết ở đây, bị bắn từ chỗ kẻ địch đứng (gồm cả người chơi thật trong đội)
    this.deaths.note(this.side, { x: victim.pos.x, z: victim.pos.z }, { x: killer.pos.x, z: killer.pos.z });
    // Hồ sơ đối thủ: chỗ người này đứng khi bắn hạ (theo phe họ đang chơi)
    this.opponents.noteKill(killer, this.enemySide, { x: killer.pos.x, z: killer.pos.z });
    this.recentDeaths.push({ x: victim.pos.x, z: victim.pos.z, time: w.time });
    if (this.recentDeaths.length > 10) this.recentDeaths.shift();
    // Học trong trận: góc kẻ địch đứng bắn → lần sau kiểm tra / ném lựu vào đó trước
    this.cornerBoost.push({ x: killer.pos.x, z: killer.pos.z });
    if (this.cornerBoost.length > 24) this.cornerBoost.shift();
    // Đồng đội chỉ biết HƯỚNG kẻ bắn (người ngã báo lại), không biết chính xác vị trí
    const guess = killerGuess ?? killer.pos;
    // Ai thấy / nghe đồng đội ngã thì phản ứng ngay: quay súng về phía kẻ bắn, khựng lại giữ góc
    for (const b of bots) b.witnessDeath(w, victim, killer, guess);
    // Học: Thủ chết ở điểm giữ nào; Công bị bắn chết từ góc nào gần khu
    if (this.side === 'defend' && !this.planted) {
      const a = this.assignments.get(victim.id);
      if (a?.holdKey && Math.hypot(victim.pos.x - a.goal.x, victim.pos.z - a.goal.z) < 6) this.learner.holdDeath(a.holdKey);
    } else if (this.side === 'attack' && !this.planted) {
      const va = this.assignments.get(victim.id);
      if (this.executeAt === null && va?.kind === 'attack' && !va.lurk) this.routeDied = true;
      for (const s of this.sites) {
        const c0 = this.map.siteCenters[s];
        if (Math.hypot(killer.pos.x - c0.x, killer.pos.z - c0.z) < 30) { this.learner.danger(s, { x: killer.pos.x, z: killer.pos.z }); break; }
      }
    }
    if (this.side === 'defend' && !this.planted) this.helpOnDeath(w, bots, victim);
    if (this.onThreat(w, bots, victim, killer, guess)) return;
    const near = bots.filter((b) => b.c.alive && b.c !== victim && b.c.pos.distanceTo(victim.pos) < 25 && b.traits.aggression > 0.25)
      .sort((a, b) => a.c.pos.distanceTo(victim.pos) - b.c.pos.distanceTo(victim.pos)).slice(0, 2);
    let said = false;
    for (const b of near) {
      if (b.trade(w, guess) && !said) {
        said = true;
        this.say(b.c, `${victim.name} down, ${this.placeName(victim.pos.x, victim.pos.z)}! Trade!`);
        const at = guess ?? victim.pos;
        this.mapPing(b.c, at.x, at.z, 'enemy');
      }
    }
  }

  /**
   * Đồng đội ngã vì góc chết (súng bắn tỉa, hoặc cùng chỗ hạ liền nhiều người): ghi vùng nguy hiểm, không lao lên
   * đổi mạng. Có khói → người gần ném che đường bắn, cả đội chờ khói nở; không có → đi đường vòng, phe Công chưa
   * vào khu thì đổi khu. Trả về true nếu đã xử lý (bỏ qua đổi mạng thường).
   */
  private onThreat(w: BotWorld, bots: Bot[], victim: Character, killer: Character, guess: Vector3): boolean {
    const T = SNIPER_THREAT, time = w.time;
    const oneShot = T.oneShotKinds.includes(killer.weapon.def.kind);
    const repeat = this.recentDeaths.filter((d) => time - d.time <= T.repeatWindow && Math.hypot(d.x - victim.pos.x, d.z - victim.pos.z) <= T.repeatR).length >= T.repeatKills;
    if (!oneShot && !repeat) return false;
    this.coverThreat(w, bots.filter((b) => b.c.alive && b.c !== victim), victim.pos, guess, oneShot ? 'Sniper' : 'They hold', T.zoneTime);
    return true;
  }

  /** Chỉ dùng vị trí ước lượng từ người thực sự nghe thấy tiếng súng tỉa. */
  hearSniper(w: BotWorld, listener: Bot, sourceId: number, shotAt: number, guess: Vector3, exposed: boolean) {
    if (w.phase !== 'live') return;
    const T = SNIPER_THREAT;
    const previous = this.heardSnipers.get(sourceId);
    if (previous && (previous.time > shotAt || (previous.time === shotAt && (previous.exposed || !exposed)))) return;
    this.heardSnipers.set(sourceId, { time: shotAt, exposed });
    this.threats = this.threats.filter((zone) => w.time < zone.until);
    if (this.threats.some((zone) => (!zone.soundOnly || !exposed) && Math.hypot(zone.kx - guess.x, zone.kz - guess.z) <= T.repeatR)) return;
    const alive = this.bots.filter((b) => b.c.alive);
    if (exposed) {
      this.coverThreat(w, alive, listener.c.pos, guess, 'Sniper', T.heardTime);
    } else {
      this.threats.push({ x: guess.x, z: guess.z, kx: guess.x, kz: guess.z, until: w.time + T.heardTime, smokeAt: null, soundOnly: true });
      this.say(listener.c, `Sniper ${this.placeName(guess.x, guess.z)}! Don't peek it, go around!`);
      for (const bot of alive) bot.dodgeThreat(w);
    }
  }

  private coverThreat(w: BotWorld, alive: Bot[], at: P, guess: Vector3, what: string, duration: number) {
    const T = SNIPER_THREAT, time = w.time;
    this.threats = this.threats.filter((z) => z.until > time);
    const known = this.threats.find((z) => !z.soundOnly && Math.hypot(z.x - at.x, z.z - at.z) <= T.repeatR);
    const zone = known ?? { x: at.x, z: at.z, kx: guess.x, kz: guess.z, until: 0, smokeAt: null as number | null };
    zone.until = Math.max(zone.until, time + duration);
    zone.kx = guess.x; zone.kz = guess.z;
    if (!known) this.threats.push(zone);
    if (!alive.length) return;
    const place = this.placeName(guess.x, guess.z);
    // Khói che đường bắn (chưa có khói nào đang che vùng này)
    if (zone.smokeAt === null || time > zone.smokeAt + 15) {
      const target = new Vector3(at.x + (guess.x - at.x) * T.smokeAlong, at.y ?? guess.y, at.z + (guess.z - at.z) * T.smokeAlong);
      const t = this.thrower(alive, ['luuKhoi'], target, T.smokeMaxD);
      if (t && this.throwAt(t.b, t.type, target, time + 4, `${what} ${place}! Smoke it, wait for it!`)) zone.smokeAt = time + T.smokeWait;
    }
    const smoked = zone.smokeAt !== null && zone.smokeAt > time;
    if (!smoked) {
      const human = w.chars.some((c) => c.alive && c.human && c.team === this.team);
      const crew = alive.filter((b) => this.assignments.get(b.c.id)?.kind === 'attack');
      // Phe Công chưa vào khu, không ai có khói: bỏ khu này, đánh khu khác (có người chơi thì để người chơi dẫn)
      const hitSite = this.nearestSite(at.x, at.z);
      if (this.side === 'attack' && !this.planted && w.bomb.state === 'carried' && !human && this.executeAt === null && crew.length >= T.switchMinAlive
        && hitSite.s === this.plan && this.sites.length > 1) {
        const other = this.sites.filter((s) => s !== this.plan)
          .sort((p, q) => Math.hypot(this.map.siteCenters[p].x - at.x, this.map.siteCenters[p].z - at.z) - Math.hypot(this.map.siteCenters[q].x - at.x, this.map.siteCenters[q].z - at.z)).pop()!;
        this.say(alive[0].c, `${what} ${place}, no smoke! Switching to ${other}!`);
        this.plan = other;
        this.fake = false;
        this.play = `${other}-${this.attackStyle}`;
        this.assignAttack(crew, null, []);
      } else this.say(alive[0].c, `${what} ${place}! Don't peek it, go around!`);
    }
    // Ai đang đi ngang vùng đó thì tìm đường khác / dừng chờ khói
    for (const b of alive) b.dodgeThreat(w);
  }

  /** Vùng cần tránh khi tìm đường: góc chết còn hạn mà chưa có khói che. */
  threatAvoid(time: number): { x: number; z: number; r: number }[] {
    const r = SNIPER_THREAT.zoneR, out: { x: number; z: number; r: number }[] = [];
    for (const z of this.threats) {
      if (time > z.until || (z.smokeAt !== null && time >= z.smokeAt)) continue;
      out.push({ x: z.x, z: z.z, r }, { x: (z.x + z.kx) / 2, z: (z.z + z.kz) / 2, r });
    }
    return out;
  }

  /**
   * Vùng nên né để chia lối với đồng đội (chỉ phe Thủ): các đồng đội còn sống đang đi về gần cùng đích, xuất phát gần
   * mình, đã có đường — trả các vòng dọc phần giữa đường của họ. Rỗng nếu không cần chia.
   */
  laneAvoid(self: Bot, from: { x: number; z: number }, goal: { x: number; z: number }): { x: number; z: number; r: number }[] {
    const L = LANE_SPLIT, out: { x: number; z: number; r: number }[] = [];
    if (this.side !== 'defend' || Math.hypot(goal.x - from.x, goal.z - from.z) < L.minDist) return out;
    for (const b of this.bots) {
      if (b === self || !b.c.alive) continue;
      const r = b.route();
      if (!r || Math.hypot(r.goal.x - goal.x, r.goal.z - goal.z) > L.goalR) continue;
      if (Math.hypot(b.c.pos.x - from.x, b.c.pos.z - from.z) > L.fromR) continue;
      // Rải điểm dọc đường còn lại của đồng đội, bỏ hai đầu
      let px = b.c.pos.x, pz = b.c.pos.z;
      for (const q of r.rest) {
        const seg = Math.hypot(q.x - px, q.z - pz), n = Math.max(1, Math.ceil(seg / L.step));
        for (let k = 1; k <= n; k++) {
          const x = px + (q.x - px) * k / n, z = pz + (q.z - pz) * k / n;
          if (Math.hypot(x - from.x, z - from.z) > L.clearEnds && Math.hypot(x - goal.x, z - goal.z) > L.clearEnds) out.push({ x, z, r: L.r });
        }
        px = q.x; pz = q.z;
      }
    }
    return out;
  }

  /** (x, z) nằm trong góc chết đang chờ khói nở → chưa được bước vào. */
  waitingSmoke(x: number, z: number, time: number): boolean {
    const r = SNIPER_THREAT.zoneR;
    return this.threats.some((t) => time < t.until && t.smokeAt !== null && time < t.smokeAt
      && (Math.hypot(x - t.x, z - t.z) < r || Math.hypot(x - (t.x + t.kx) / 2, z - (t.z + t.kz) / 2) < r));
  }

  /** Bom vừa đặt: phe Tấn công đứng canh quanh bom, phe Phòng thủ dồn về gỡ. */
  onBombPlanted(w: BotWorld, bots: Bot[]) {
    this.planted = true;
    const site = w.bomb.site ?? 'A';
    this.hitSite = site;
    const bomb = w.bomb.pos;
    const alive = bots.filter((b) => b.c.alive);
    if (this.side === 'attack') {
      const holds = this.map.holds[site];
      alive.forEach((b, i) => {
        const h = holds[i % holds.length];
        // Đứng ở các điểm giữ của khu, hơi kéo về phía bom
        // Điểm trộn có thể rơi vào tường, chậu cây: lấy ô đứng được gần nhất, cùng tầng với điểm giữ
        const goal = this.standable({ x: h.x * 0.7 + bomb.x * 0.3 + rand(-1, 1), z: h.z * 0.7 + bomb.z * 0.3 + rand(-1, 1), y: h.y });
        this.assignments.set(b.c.id, { kind: 'postPlant', site, route: [], goal });
        b.onNewAssignment();
      });
    } else {
      if (alive[0]) { this.say(alive[0].c, `Core's down ${site}! Group up for the retake!`); this.mapPing(alive[0].c, bomb.x, bomb.z, 'bomb'); }
      // Điểm tập trung: trên đường từ chỗ xuất phát tới bom, cách bom ~14 m; có lối thứ hai thì chia hai nhánh
      const sp = this.map.spawns.defend[2];
      const stages = retakeStages(w.nav, sp, bomb);
      // Ai đang có bộ gỡ bom hoặc gần nhất thì gỡ, còn lại yểm trợ
      const order = [...alive].sort((a, b) => (a.c.pos.distanceTo(bomb) - (a.c.kit ? 8 : 0)) - (b.c.pos.distanceTo(bomb) - (b.c.kit ? 8 : 0)));
      // Người ở xa gom về điểm tập trung; chia nhánh: nửa gần nhánh hai hơn (so với nhánh một) đi nhánh hai
      const far = order.filter((b) => b.c.pos.distanceTo(bomb) >= 15);
      const toSecond = new Set<Bot>();
      if (stages.length > 1 && far.length >= RETAKE.minGroup) {
        const lean = (b: Bot) => Math.hypot(b.c.pos.x - stages[1].x, b.c.pos.z - stages[1].z) - Math.hypot(b.c.pos.x - stages[0].x, b.c.pos.z - stages[0].z);
        for (const b of [...far].sort((p, q) => lean(p) - lean(q)).slice(0, Math.floor(far.length / 2))) toSecond.add(b);
        if (alive[0]) this.say(alive[0].c, 'Split the retake, two sides!');
      }
      order.forEach((b, i) => {
        const goal = i === 0 ? { x: bomb.x, z: bomb.z } : { x: bomb.x + rand(-5, 5), z: bomb.z + rand(-5, 5) };
        // Người đã ở sát bom thì không chạy ngược ra; còn lại gom về điểm tập trung
        const near = b.c.pos.distanceTo(bomb) < 15;
        const stage = toSecond.has(b) ? stages[1] : stages[0];
        const st = { x: stage.x + rand(-1.2, 1.2), z: stage.z + rand(-1.2, 1.2) };
        this.assignments.set(b.c.id, { kind: 'retake', site, route: near ? [] : [st], goal, defuse: i === 0, wait: !near });
        b.onNewAssignment();
      });
    }
  }

  /** Đồng đội vừa hạ một địch: Thủ ghi điểm cho chỗ đứng đó. */
  onKill(killer: Character, w?: BotWorld) {
    if (w) this.botOf(killer)?.decisions.kill(killer.id, w.time);
    if (killer.team === this.team) {
      this.botOf(killer)?.starResult(true);
      if (this.roundKillsSeen === 0) this.openingKiller = killer.id;
      // Đổi mạng cho người chết đầu tiên trong STAR.tradeWindow giây
      const fd = this.firstDeath;
      if (w && fd && !fd.traded && w.time - fd.time <= STAR.tradeWindow) fd.traded = true;
      this.roundKillsSeen++;
    }
    if (w && !killer.human && killer.team === this.team) this.killCall(w, killer);
    if (this.side !== 'defend' || this.planted) return;
    const a = this.assignments.get(killer.id);
    if (a?.holdKey && Math.hypot(killer.pos.x - a.goal.x, killer.pos.z - a.goal.z) < 6) this.learner.holdKill(a.holdKey);
  }

  /** Cuối vòng: cập nhật phong độ từng bot (Q6). */
  private updateStarForm(won: boolean) {
    for (const b of this.bots) {
      if (!b.star) continue;
      const fd = this.firstDeath;
      b.star = updateForm(b.star, {
        openingKill: this.openingKiller === b.c.id,
        kills: b.c.roundKills,
        clutchWon: won && b.c.alive && b.wasClutch,
        diedFirstUntraded: !!fd && fd.id === b.c.id && !fd.traded,
        damage: b.c.damageDealt - b.dmgAtStart,
        starWins: b.starWins,
        starFails: b.starFails,
      });
    }
  }

  /**
   * Cuối vòng: chấm điểm lối chơi đã chọn. Thắng = 1; thua vẫn được chút điểm nếu hạ được nhiều
   * (và Công đặt được bom). Vòng tiết kiệm / mua liều ít ý nghĩa hơn nên học nhẹ tay.
   */
  roundResult(won: boolean, info: { enemyDead: number; enemyTotal: number; planted: boolean; allyDead?: number; defused?: boolean; reason?: string } = { enemyDead: 0, enemyTotal: 1, planted: false }) {
    for (const bot of this.bots) bot.roundMood(won);
    if (this.generatedPlan) {
      const stats = this.generatedResults.get(this.generatedPlan) ?? { wins: 0, rounds: 0 };
      stats.rounds++;
      stats.wins += Number(won);
      this.generatedResults.set(this.generatedPlan, stats);
    }
    this.updateStarForm(won);
    const objective = this.side === 'attack' ? info.planted : !!info.defused;
    const reward = roundReward(won, info.enemyDead, info.allyDead ?? 0, objective);
    const weight = { full: 1, pistol: 0.8, force: 0.7, eco: 0.35 }[this.buyMode];
    // Tiếng động đơn lẻ có thể là đòn giả. Chỉ học chuỗi khu đã thấy hoặc đã đặt bom.
    const confirmed = info.planted || [...this.attackSeen.values()].some(s => s === this.hitSite);
    const site = this.side === 'attack' ? this.plan : confirmed ? this.hitSite : null;
    this.learner.record(this.side, this.play, reward, weight, won, { site, reason: info.reason, planted: info.planted });
    // Học tiền: force chấm theo vòng này; eco thì đợi vòng full buy sau mới chấm
    if (this.buyLearn) {
      if (this.buyLearn.mode === 'force' || this.buyMode === 'full') this.learner.recordBuy(this.side, this.buyLearn.key, this.buyLearn.mode, won);
      else this.ecoLearn = this.buyLearn.key;
      this.buyLearn = null;
    }
    // Học thói quen Thủ: vòng đã đặt bom, Thủ có ném khói phủ bom không
    if (this.side === 'attack' && info.planted) this.learner.noteSmokeDefuse(this.bombSmoked);
    this.bombSmoked = false;
    if (this.side === 'attack' && this.routeSite) this.learner.routeResult(this.routeSite, this.mainRoute, this.routeDied);
    if (this.side === 'attack') {
      // Nhớ khu nào địch dồn người (phai dần để bắt kịp khi địch đổi cách xếp)
      for (const s of this.sites) this.siteHeavy[s] *= 0.6;
      for (const s of this.sites) this.siteHeavy[s] += Math.max(0, this.defSeen[s].size - 2);
    }
    if (this.side === 'defend') {
      // Biết nơi đặt bom không có nghĩa là đã thấy mọi đối thủ ở đó.
      for (const e of this.enemies) this.opponents.noteAttack(e, this.attackSeen.get(e.id) ?? null);
      // Nhớ khu địch đánh (cũ dần theo thời gian để bắt kịp khi địch đổi lối)
      for (const s of this.sites) this.enemyHits[s] *= 0.85;
      if (site) this.enemyHits[site] += 1;
      return;
    }
  }
}

/** Độ dài đường đi từ điểm đầu qua các điểm của path. */
function NavGridLen(from: P, path: P[]): number {
  let len = 0, px = from.x, pz = from.z;
  for (const q of path) { len += Math.hypot(q.x - px, q.z - pz); px = q.x; pz = q.z; }
  return len;
}

/**
 * Điểm ném xuống mặt đất tại p: độ cao p.y nếu có, không thì chỗ đứng thấp nhất của ô trên lưới đi lại
 * (bản đồ nâng cả lên như Đà Nẵng: mặt phố cao 4 m, y = 0 nằm dưới đất).
 */
export function groundAt(w: Pick<BotWorld, 'nav'>, p: { x: number; z: number; y?: number }): Vector3 {
  return new Vector3(p.x, p.y ?? w.nav.heightsAt(p.x, p.z)[0] ?? 0, p.z);
}
