/**
 * Chế độ Đại Dịch: nối luật thuần (rules.ts) với nhân vật, súng, lựu, mạng của Game.
 * Máy chủ phòng / chơi đơn chạy {@link InfectionMode.tick}; máy khách chỉ nhận {@link InfectionMode.applyNet} và vẽ.
 * Đặc tả: Diem_Nong_Dai_Dich_V4_1_1_Update.md (mục 2–5); phần không đổi theo Diem_Nong_Dai_Dich_16_Player_V4_Balanced_Bots.md.
 */
import type { Finish, FormId, SwingPose } from './creature';
import { Vector3 } from 'three';
import { DEG, dirFromAngles, shuffle, yawTo } from '../../core/math';
import type { InputSource } from '../../net/netInput';
import { SOUND } from '../../ai/config';
import { lineOfSight, rayAABB, raycastWorld, supportBelow } from '../../world/collision';
import { pickZombieSpawn } from './spawns';
import { GRILLES, HUMAN_SPAWNS, SUPPLY_CLUSTERS, SUPPLY_POINTS, ZOMBIE_SPAWNS } from '../../world/coLang/layout';
import { GRAVITY, newWeapon, RADIUS, type Character, type WeaponState } from '../character';
import { computeDamage, type HitGroup } from '../damage';
import type { Game, Human } from '../game';
import { WEAPONS, type GrenadeId, type GunId, type WeaponDef, type WeaponId } from '../weapons';
import { InfectionBots } from './bots';
import { HERO_TALL, HIT_FIT } from './hitFit';
import { launch, stepOrb, type Orb, type OrbKind } from './orbs';
import {
  balanceFlags, CHASE, CLAW, clawOf, clawRange, flag, HERO_LIST, HERO_LOOK, HERO_REACH_Y, HEROES, heroSpeed, setBalance, V42, HUMAN_SPEED, IMPULSE, INFECTION, infectionVersion, KNOCKBACK, PARASITE, pickGrenade, REGEN, SCORE, setInfectionVersion, SKILL, SUPPLY, THROW, ZOMBIES, ZOMBIE_SPAWN,
  type HeroHit, type HeroId, type InfVersion, type ZombieId,
} from './config';
import { InfectionRules, type DownCause, type InfEvent, type InfSlot, type Role, type RoundWinner } from './rules';

const _a = new Vector3(), _b = new Vector3(), _dir = new Vector3();
const BASE_SPEED = WEAPONS.dao.speed;
const isGun = (d: WeaponDef) => d.slot === 'primary' || d.slot === 'secondary';

/** Đạn dự trữ đầy của một khẩu trong chế độ này. */
export const fullReserve = (d: WeaponDef) => d.mag * (d.shellReload ? INFECTION.reserveShellMags : INFECTION.reserveMags);
/** Phần đạn dự trữ còn lại của súng chính và phụ (0..1). */
export function reserveFrac(c: Character): number {
  let have = 0, max = 0;
  for (const w of [c.slots.primary, c.slots.secondary]) if (w) { have += w.reserve; max += fullReserve(w.def); }
  return max ? have / max : 1;
}

/** Một nhát sẽ trúng ở `at`. Các nhát của cùng một đòn chung `id` và danh sách người đã xét lây. */
interface Swing { at: number; kind: 'light' | 'heavy' | 'skill'; id: number; index: number; checked: Set<number> }
/** Mọi thứ phần vẽ cần để dựng một zombie / Hero ở khung này (creature.ts, vmCreature.ts). */
export interface CreatureLook { form: FormId; scale: [number, number, number]; arm: number; head: number; finish: Finish; swing: SwingPose | null; cast: number; guard: boolean; /** Lưỡi Kiếm đang lướt: 0 → 1 → 0. */ dash?: number; bomb?: BombLook | null }
/** Quả bom của Dược Thi / Cuồng Thi trên tay phải. Còn vẽ trên tay khi `thrown` = 0; > 0 là quả đã rời tay, tay còn vươn theo đà. */
export interface BombLook { kind: OrbKind; /** Đang ngắm (giữ chuột trái). */ aim: boolean; /** 0 → 1 lúc đang rút lên. */ draw: number; /** 1 → 0 ngay sau khi ném. */ thrown: number; /** Ném gần: vung tay thấp từ dưới lên. */ low?: boolean }
/** held: cầm trên tay; on: đang ngắm; sent: máy khách vừa ném, chờ máy chủ phòng báo; off: vừa cất, chờ nhả chuột để khỏi cào nhầm. */
interface Hold { st: 'held' | 'on' | 'sent' | 'off'; /** Lúc bắt đầu rút (hoặc lúc gửi). */ at: number; /** Chuột trái đã nhả từ lúc rút; đã bấm để ngắm. */ up: boolean; want: boolean; /** Lực ném đang chọn; từ lúc nào chỉ còn giữ một nút. */ power: number; single?: number }
/** Vai cao bằng chừng này phần chiều cao người. */
const SHOULDER_AT = 0.75;
/** Độ dài hoạt ảnh vung [nhẹ, mạnh] của zombie và phần đuôi sau nhát cuối của Hero (giây); chỉ là hình, nhịp trúng nằm ở CLAW / HEROES. */
const ZOMBIE_ANIM: [number, number] = [0.52, 0.85], HERO_TAIL = { blade: 0.45, thunder: 0.7 } as const;
/** Hết lướt thì hai kiếm khép về trong bao lâu (giây). */
const DASH_OUT = 0.16;
/** Đại kiếm nặng: thu về chậm hơn cho thấy sức nặng, vẫn xong trước đòn kế (giây sau lúc trúng). */
const GUARDIAN_TAIL = { light: 0.5, heavy: 0.68, e: 0.6 } as const;
/** Nghỉ tay lâu hơn chừng này (giây) thì nhát sau bắt đầu lại từ tay phải. */
const SWING_COMBO = 1.2;
/** Số thứ tự nhát mới (lẻ: tay phải, chẵn: tay trái): cào nhẹ liên tiếp thì phải rồi trái; nghỉ lâu, vừa cào mạnh / ném bom, hay `fresh` (hai tay, ném) thì về tay phải. */
export function nextSwing(last: { at: number; heavy: boolean; n: number; toss?: boolean } | undefined, now: number, fresh: boolean): number {
  const n = (last?.n ?? 0) + 1;
  return n % 2 === 0 && (fresh || !last || last.heavy || last.toss || now - last.at > SWING_COMBO) ? n + 1 : n;
}
/** Hiệu ứng nhìn / nghe của một đòn, kỹ năng (gửi cho mọi máy). */
export type InfFx = { k: 'swing'; heavy: boolean }
  /** Chạm tường: [x, y, z, nx, ny, nz, loại mặt]. Không có hero là vết vuốt. */
  | { k: 'scratch'; heavy: boolean; left: boolean; hero?: HeroId; skill?: boolean; /** Nhát thứ mấy của đòn (Chiến Giáp). */ step?: number; at: (number | string)[] }
  | { k: 'skill'; key: 'E' | 'Q'; /** Bom ném gần: vung tay thấp. */ low?: 1 } | /** Vừa rút bom ra tay (chỉ máy của người cầm, không gửi mạng). */ { k: 'hold' } | { k: 'parry' } | /** Nhát cào / chém vừa trúng người này; `by`: người đánh. */ { k: 'hit'; by: number; heavy: boolean } | { k: 'orb'; what: 'land' | 'boom' | 'fizz'; kind: OrbKind; x: number; y: number; z: number };
/** Việc người chơi yêu cầu (giao diện hoặc mạng); máy chủ kiểm tra lại hết. */
export type InfAction = 'equip' | 'class' | 'hero';

export interface InfNet {
  h: unknown[];
  /** Chỉ những chỗ vừa đổi. */
  s?: unknown[][];
  b?: number[][];
  /** Quả đang bay / chờ nổ, và màn khói của Hắc Vụ. */
  o?: number[][];
  m?: number[][];
  /** Ai đang cầm bom trên tay: [mã, 1 cầm / 2 đang ngắm / 3 ngắm ném gần, lúc rút]. Chỉ gửi khi đổi. */
  a?: number[][];
}

const ROLES: Role[] = ['human', 'zombie', 'respawning', 'hero', 'eliminated', 'spectator'];
const r2 = (x: number) => Math.round(x * 100) / 100;

export class InfectionMode {
  readonly rules: InfectionRules;
  readonly bots: InfectionBots;
  /** Lựu đã chọn của từng người (giữ qua các vòng). */
  private nades = new Map<number, GrenadeId[]>();
  private swings = new Map<number, Swing[]>();
  /** Q của Lưỡi Kiếm: hướng lướt, còn bao xa, chỗ nhịp trước. */
  private dash = new Map<number, { x: number; z: number; until: number; left: number; px: number; pz: number }>();
  /** Bom của Dược Thi / Cuồng Thi đang bay hoặc chờ nổ. */
  orbs: Orb[] = [];
  /** Màn khói của Hắc Vụ còn trên map (máy khách dựng theo danh sách này). */
  mists: { id: number; x: number; y: number; z: number; end: number }[] = [];
  private nextId = 1;
  /** Quả sắp rời tay (chờ đỉnh động tác vung). */
  private throwing = new Map<number, number>();
  /** Lực của quả sắp rời tay. */
  private power = new Map<number, number>();
  /** Bom đang cầm trên tay (bấm E rút, giữ chuột ngắm, thả để ném). */
  private aim = new Map<number, Hold>();
  /** Máy khách: ai đang cầm bom theo máy chủ phòng, và lúc người chơi máy này đổi trạng thái gần nhất. */
  private netHold = new Map<number, Hold>();
  private heldAt = -9;
  /** Bám đuổi (V4.1.1 mục 2.1): mục tiêu, bám từ lúc nào, lần cuối còn đúng điều kiện, lần xét kế. */
  private chase = new Map<number, { target: number; since: number; seen: number; next: number }>();
  /** Lực đẩy của đạn trong cửa sổ hiện tại. */
  private knocks = new Map<number, { from: number; used: number; nx: number; nz: number; until: number }>();
  /** Đang bị bom xung lực hất: hướng, vận tốc và quãng còn lại; lúc bị hất gần nhất. */
  private shoves = new Map<number, { x: number; z: number; v: number; left: number }>();
  private shovedAt = new Map<number, number>();
  private heroWants: { id: number; hero: unknown }[] = [];
  private jumps = new Map<number, number>();
  /** Lúc vung đòn gần nhất và loại đòn (hoạt ảnh góc nhìn thứ nhất / thứ ba, mọi máy). */
  readonly lastSwing = new Map<number, { at: number; heavy: boolean; n: number; /** Động tác ném bom; ném gần thì vung thấp. */ toss?: boolean; low?: boolean }>();
  /** Lần dùng kỹ năng gần nhất (cho hoạt ảnh). */
  readonly lastCast = new Map<number, { at: number; key: 'E' | 'Q' }>();
  /** Số đo cho script cân bằng (không gửi mạng). */
  readonly log = {
    firstInfection: 0, firstSerum: 0, heroAt: 0, infectionsAt: [] as { id: number; t: number; x: number; y: number; z: number }[], supplyTaken: 0, supplySpawned: 0,
    /** Quãng đường zombie bị đạn đẩy lùi (m), số lần nhiễm do bom ký sinh, số dấu đã gắn / đã gỡ. */
    pushed: 0, parasite: 0, marks: 0, cleansed: 0,
    waves: [] as { round: number; at: number; ids: number[]; spots: string[] }[],
    heroes: [] as { round: number; id: number; hero: HeroId; from: number; to: number; kills: number }[],
  };
  /** Phần hiển thị gắn vào đây (game.ts). */
  onEvent: (e: InfEvent) => void = () => {};
  onFx: (c: Character, fx: InfFx) => void = () => {};
  /** Lúc vừa biến hình thành Hero (hoạt ảnh, mọi máy). */
  private formedAt = new Map<number, number>();
  private netCache = new Map<number, string>();
  private netBoxes = '';
  private netOrbs = false;
  private netMists = '';
  private netHolds = '[]';
  /** Sát thương gây ra trong nhịp này, gộp theo người đánh và người trúng (shotgun nhiều viên thành một số). */
  private dealt = new Map<string, { att: Character; vic: Character; dmg: number; head: boolean }>();

  constructor(readonly g: Game, readonly client = false, ids: number[] = g.chars.map((c) => c.id), rounds: number = INFECTION.rounds) {
    this.rules = new InfectionRules(ids, () => Math.random(), SUPPLY.clustered ? SUPPLY_CLUSTERS : SUPPLY_POINTS, rounds);
    this.rules.crowded = (p) => g.chars.filter((c) => c.alive && this.isHuman(c) && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < SUPPLY.crowdRadius).length >= SUPPLY.crowd;
    this.bots = new InfectionBots(this);
    if (client) this.rules.drain();
  }

  slot(c: Character): InfSlot { return this.rules.get(c.id); }
  role(c: Character): Role { return this.rules.slots.get(c.id)?.role ?? 'spectator'; }
  isZombie(c: Character) { return this.role(c) === 'zombie'; }
  /** Yếu tới mức một nhát dao là kết liễu (đang nhấp nháy). */
  finishable(c: Character) { return c.alive && this.isZombie(c) && !this.turning(c) && c.health <= INFECTION.knifeFinish; }
  /** Đang đứng biến đổi, chọn chủng. */
  turning(c: Character) { return this.rules.turning(c.id); }
  /** `view` là Quái Trùm còn sống và `c` là người / Hero còn sống: hiện icon trên đầu `c`, thấy qua tường. */
  bossSees(view: Character, c: Character) { return INFECTION.bossSight && view.alive && c.alive && this.slot(view).boss && this.isZombie(view) && !this.isZombie(c); }
  isHero(c: Character) { return this.role(c) === 'hero'; }
  isHuman(c: Character) { return this.role(c) === 'human'; }
  /** Người thường dùng súng, dao, lựu được trong vòng chính và cả lúc đếm lùi (người dùng 2026-12-27; lúc đếm chưa ai bị thương). */
  get armsFree() { return this.rules.combat || this.rules.phase === 'prep'; }
  canShoot(c: Character) { return this.armsFree && this.isHuman(c); }
  maxHp(c: Character) { return this.rules.maxHp(c.id); }
  char(id: number | null) { return id === null ? null : this.g.chars.find((c) => c.id === id) ?? null; }
  /** Đang ẩn mình (Ẩn Ảnh); vừa trúng đạn thì lộ một thoáng. */
  hidden(c: Character) { const s = this.slot(c); return s.role === 'zombie' && s.cls === 'shade' && this.rules.skillActive(c.id) && this.rules.time >= s.revealUntil; }
  marked(c: Character) { return this.rules.marked(c.id); }

  // ───────── Vòng ─────────

  /** Game gọi đầu trận (startRound): phát đồ vòng 1. */
  begin() { this.flush(); this.syncMatch(); }

  /**
   * Cuối nhịp mô phỏng (đạn, lựu đã tính trước đó). Thứ tự theo V4.1.1 mục 5: đòn cận chiến → xác nhận Hero → bom →
   * hồi máu khi hạ địch → tiếp tế → hồi tĩnh → luật (dấu hết hạn, thắng thua, cửa sổ Hero, hồi sinh) → sự kiện.
   */
  tick(dt: number) {
    if (this.rules.combat) {
      this.landSwings();
      this.confirmHeroes();
      this.updateThrows(dt);
      for (const h of this.rules.heroHeals()) { const c = this.char(h.id)!; if (c.alive) c.health = Math.min(this.maxHp(c), c.health + h.hp); }
      this.flush();
      this.updateChase();
      this.updateMotion(dt);
    }
    this.updateSpeeds();
    if (this.rules.combat) { this.pickSupplies(); this.regen(); }
    this.rules.tick(dt);
    this.flush();
    this.sendDamage();
    this.syncMatch();
  }

  /** Cận chiến sát mặt dễ đưa ngực đối phương ra ngoài khung hình. Hiện riêng từng nhát trên HUD hai bên. */
  private meleeDamage(att: Character, vic: Character, dealt: number) {
    if (dealt <= 0) return;
    const offset = (vic.pos.x - att.pos.x) * Math.cos(att.yaw) - (vic.pos.z - att.pos.z) * Math.sin(att.yaw);
    this.g.ui(att, 'infMelee', dealt, Math.abs(offset) > 0.3 ? Math.sign(offset) : 0);
    this.g.ui(vic, 'infMelee', -dealt);
  }

  /** Gộp sát thương súng, lựu và dao trong cùng nhịp để vẽ lên vị trí trúng. */
  private noteDamage(att: Character, vic: Character, dmg: number, head: boolean) {
    if (!att.human || !(dmg > 0)) return;
    const key = `${att.id}:${vic.id}`, d = this.dealt.get(key);
    if (d) { d.dmg += dmg; d.head ||= head; } else this.dealt.set(key, { att, vic, dmg, head });
  }
  private sendDamage() {
    for (const { att, vic, dmg, head } of this.dealt.values()) this.g.ui(att, 'damage', { x: r2(vic.pos.x), y: r2(vic.pos.y + vic.height() * vic.hitScale[1] * (head ? 0.92 : 0.66)), z: r2(vic.pos.z), head, rank: 'mob' }, Math.round(dmg));
    this.dealt.clear();
  }

  /** Hồi tĩnh cho từng zombie (mục 2.2), sau mọi đòn đánh của nhịp. */
  private regen() {
    for (const c of this.g.chars) {
      if (!c.alive || !this.isZombie(c)) continue;
      const idle = c.onGround && c.hSpeed() < REGEN.still && !c.wishing && !this.rules.skillActive(c.id) && !this.swings.has(c.id) && !this.throwing.has(c.id) && !this.aiming(c) && !c.isSpawnProtected(this.g.time);
      c.health += this.rules.regen(c.id, idle, c.health);
    }
  }

  /** Match chỉ là chỗ chứa để HUD / mạng cũ đọc: phase, đồng hồ, vòng, số người mỗi bên. */
  private syncMatch() {
    const m = this.g.match, r = this.rules;
    m.round = r.round;
    m.timeLeft = Math.max(0, r.timeLeft);
    m.roundElapsed = r.elapsed;
    m.phase = r.phase === 'over' ? 'over' : r.phase === 'result' ? 'end' : 'live';
    m.score.blue = r.survivors;
    m.score.orange = r.infectedLeft;
  }

  private heroLog(id: number) { return this.log.heroes.filter((x) => x.id === id).at(-1) ?? null; }

  private flush() {
    for (const e of this.rules.drain()) {
      this.apply(e);
      this.g.emit({ t: 'inf', ev: e });
      this.onEvent(e);
    }
  }

  private apply(e: InfEvent) {
    const g = this.g;
    switch (e.t) {
      case 'prep': {
        this.clearTemp();
        g.clearInfectionRound();
        this.log.firstInfection = this.log.firstSerum = this.log.heroAt = 0;
        this.log.infectionsAt = [];
        const spots = shuffle([...HUMAN_SPAWNS]);
        g.chars.forEach((c, i) => {
          this.makeHuman(c);
          const p = spots[i % spots.length];
          this.place(c, p, yawTo(-p.x, -9.6 - p.z));
        });
        this.bots.newRound();
        break;
      }
      case 'selected': this.rearm(); for (const id of e.zombies) { const c = this.char(id)!; this.makeZombie(c, false); c.drawEnd = c.nextFire = this.g.time + INFECTION.emergeSeconds; if (this.turning(c)) this.startTurn(c); } this.bots.outbreak(); break;
      case 'infected': {
        const v = this.char(e.id)!, by = this.char(e.by);
        if (!this.log.firstInfection) this.log.firstInfection = this.rules.elapsed;
        this.log.infectionsAt.push({ id: v.id, t: this.rules.elapsed, x: v.pos.x, y: v.pos.y, z: v.pos.z });
        if (e.how === 'parasite') this.log.parasite++;
        if (!this.client) this.bots.infected(v, by);
        v.deaths++;
        if (by) { by.kills++; by.roundKills++; }
        this.makeZombie(v, false);
        this.startTurn(v);
        this.bots.changed(v);
        break;
      }
      case 'turned': {
        const c = this.char(e.id)!;
        c.health = this.maxHp(c);
        this.fitBody(c);
        c.spawnProtectedUntil = 0;
        c.drawEnd = c.nextFire = this.g.time + 0.35;
        this.bots.turned(c);
        break;
      }
      case 'evolved': { const c = this.char(e.id)!; if (c.alive) c.health = this.maxHp(c); break; }
      case 'serum': if (!this.log.firstSerum) this.log.firstSerum = this.rules.elapsed; break;
      case 'mark': this.log.marks++; break;
      case 'cleansed': this.log.cleansed++; break;
      case 'heroDown': {
        // Hero ngã: chết tại chỗ, vẫn phe người, chỉ còn quan sát tới hết vòng
        const v = this.char(e.id)!, by = this.char(e.by);
        this.forget(v.id);
        const h = this.heroLog(v.id);
        if (h) h.to = this.rules.elapsed;
        g.infectionKill(by ?? v, v, WEAPONS.dao, false, false);
        this.bots.changed(v);
        break;
      }
      case 'down': {
        this.forget(e.id);
        const h = e.by !== null && e.cause === 'hero' ? this.heroLog(e.by) : null;
        if (h) h.kills++;
        this.bots.changed(this.char(e.id)!);
        break;
      }
      case 'respawn': this.respawn(this.char(e.id)!); break;
      case 'hero': if (!this.log.heroAt) this.log.heroAt = this.rules.elapsed; this.log.heroes.push({ round: this.rules.round, id: e.id, hero: e.hero, from: this.rules.elapsed, to: 0, kills: 0 }); this.makeHero(this.char(e.id)!); break;
      case 'supplies': this.log.supplySpawned += e.list.length; this.log.waves.push({ round: this.rules.round, at: r2(this.rules.elapsed), ids: e.list.map((x) => x.id), spots: e.list.map((x) => `${x.x},${x.y},${x.z}`) }); break;
      case 'supplyGone': if (e.by !== null) this.log.supplyTaken++; break;
      case 'result':
        if (!this.client) this.bots.result(e.winner);
        this.clearTemp();
        g.grenades.clear();
        for (const h of this.log.heroes) if (!h.to) h.to = this.rules.elapsed;
        for (const c of g.chars) { c.pinPulled = false; c.scope = 0; c.burstLeft = 0; }
        if (e.mvp !== null) this.char(e.mvp)!.mvps++;
        break;
      case 'over': g.match.phase = 'over'; break;
    }
  }

  /** Hết vòng: huỷ bom, khói, đòn chưa ra và mọi hiệu ứng tạm. */
  private clearTemp() {
    for (const m of [this.swings, this.dash, this.throwing, this.aim, this.power, this.chase, this.knocks, this.shoves, this.shovedAt, this.jumps]) m.clear();
    for (const c of this.g.chars) c.glide = false;
    this.orbs = [];
    this.mists = [];
    this.heroWants = [];
  }
  /** Chết / đổi vai: huỷ đòn, chiêu chưa phát và mọi trạng thái điều khiển của nhân vật. */
  private forget(id: number) {
    this.char(id)!.glide = false;
    for (const m of [this.swings, this.dash, this.throwing, this.aim, this.power, this.chase, this.knocks, this.shoves]) m.delete(id);
  }

  // ───────── Đổi vai (nguyên tử: trang bị, máu, tốc độ, phe cùng một lúc) ─────────

  private place(c: Character, p: { x: number; y?: number; z: number }, yaw: number) {
    c.pos.set(p.x, p.y ?? 0, p.z);
    c.prevPos.copy(c.pos);
    c.vel.set(0, 0, 0);
    c.onGround = true;
    c.yaw = yaw;
    c.pitch = 0;
  }

  private strip(c: Character) {
    c.action = null;
    c.grenades = [];
    c.pinPulled = false;
    c.scope = c.rescopeLevel = c.burstLeft = c.reloadEnd = c.recoil = 0;
    c.armor = 0;
    c.helmet = false;
    c.slots = { knife: newWeapon('dao') };
    c.current = c.lastSlot = 'knife';
    c.damageThisRound.clear();
    c.tag = 0;
    c.drawEnd = this.g.time + 0.35;
    c.nextFire = c.drawEnd;
    c.jumpMul = c.jumpForward = 1;
    this.forget(c.id);
  }

  private makeHuman(c: Character) {
    c.team = 'blue';
    c.prepareRound(c.side, false);
    this.fitBody(c, 'human');
    c.speedMul = c.jumpMul = c.jumpForward = 1;
    c.armor = INFECTION.humanArmor;
    c.helmet = INFECTION.humanArmor > 0;
    c.health = INFECTION.humanHealth;
    if (!c.human) this.bots.pickLoadout(c);
    const load = c.dmLoadout;
    c.slots.primary = this.gun(load.primary ?? INFECTION.defaultPrimary);
    c.slots.secondary = this.gun(load.secondary ?? INFECTION.defaultSecondary);
    c.grenades = [...(this.nades.get(c.id) ?? INFECTION.defaultGrenades)];
    c.refreshGrenadeSlot();
    c.current = 'primary';
    c.lastSlot = 'secondary';
    c.drawEnd = c.nextFire = this.g.time + c.weapon.def.drawTime;
  }
  /** Hết đếm lùi: đạn và lựu đã bắn thử được trả lại đủ, khói lửa còn sót thì dọn, ai cũng vào vòng như nhau. */
  private rearm() {
    this.g.grenades.clear();
    for (const c of this.g.chars) {
      if (!this.isHuman(c)) continue;
      this.refill(c);
      c.burstLeft = c.blindUntil = 0;
      const want = this.nades.get(c.id) ?? INFECTION.defaultGrenades;
      if (c.grenades.length === want.length) continue;
      c.grenades = [...want];
      const cur = c.slots.grenade?.def.id as GrenadeId | undefined;
      c.refreshGrenadeSlot(cur);
    }
  }
  /** Súng chính và phụ đầy như chưa bắn: cả băng đang lắp lẫn đạn dự trữ, thôi nạp dở. */
  private refill(c: Character) {
    for (const w of [c.slots.primary, c.slots.secondary]) if (w) { w.mag = w.def.mag; w.reserve = fullReserve(w.def); }
    c.reloadEnd = 0;
  }
  /** Bot chọn lựu qua cùng chỗ chứa với shop. */
  setNades(c: Character, list: GrenadeId[]) { this.nades.set(c.id, list.slice(0, INFECTION.grenadeSlots)); }
  private gun(id: GunId): WeaponState { const w = newWeapon(id); w.reserve = fullReserve(w.def); return w; }

  /** Hộp trúng đạn theo hình đang mang (host và máy khách như nhau). */
  private fitBody(c: Character, role: Role = this.slot(c).role) {
    const s = this.slot(c), form: FormId | null = role === 'zombie' ? s.cls : role === 'hero' ? s.hero : null, look = ZOMBIES[s.cls].look.scale;
    c.hitScale = role === 'zombie' ? [look[0], look[1]] : form ? [...HERO_TALL] : [1, 1];
    c.hitFit = form ? HIT_FIT[form] : null;
  }

  private makeZombie(c: Character, respawned: boolean) {
    this.strip(c);
    c.team = 'orange';
    c.alive = true;
    c.health = this.maxHp(c);
    this.fitBody(c, 'zombie');
    c.spawnProtectedUntil = respawned ? this.g.time + INFECTION.spawnProtectionSeconds : 0;
    this.updateSpeeds();
  }

  /** Vừa bị nhiễm: đã mang thân zombie (mặc định số 1), đứng yên chọn chủng, chưa đánh được và súng chưa làm bị thương. */
  private startTurn(c: Character) {
    c.spawnProtectedUntil = this.g.time + INFECTION.turnSeconds;
    c.vel.set(0, 0, 0);
    this.updateSpeeds();
  }

  private makeHero(c: Character) {
    this.formedAt.set(c.id, this.g.time);
    this.strip(c);
    c.health = this.maxHp(c);
    c.spawnProtectedUntil = 0;
    this.fitBody(c, 'hero');
    this.updateSpeeds();
    this.bots.changed(c);
  }

  private respawn(c: Character) {
    const p = this.zombieSpawn(c);
    c.prepareRound(c.side, false);
    this.makeZombie(c, true);
    this.place(c, p, yawTo(-p.x, -p.z));
    this.bots.changed(c);
  }

  /** Mục 12: bốc ngẫu nhiên trong các điểm cố định đạt điều kiện ({@link pickZombieSpawn}). */
  zombieSpawn(c: Character) {
    const g = this.g, foes = g.chars.filter((o) => o.alive && o.team === 'blue'), mates = g.chars.filter((o) => o.alive && o !== c && o.team === 'orange');
    const seen = (p: { x: number; y: number; z: number }) => foes.some((f) => Math.hypot(f.pos.x - p.x, f.pos.z - p.z) < ZOMBIE_SPAWN.sight
      && lineOfSight(g.boxes, _a.set(f.pos.x, f.pos.y + 1.6, f.pos.z), _b.set(p.x, p.y + 1.2, p.z)));
    return pickZombieSpawn(ZOMBIE_SPAWNS, foes.map((f) => f.pos), mates.map((m) => m.pos), seen, Math.random);
  }

  /** Tốc độ chạy và lực bật của từng vai. V = {@link HUMAN_SPEED}; vận tốc bị đẩy, bị hất tính riêng sau. */
  private updateSpeeds() {
    const r = this.rules, V = HUMAN_SPEED;
    for (const c of this.g.chars) {
      const s = r.slots.get(c.id);
      if (!s) continue;
      c.jumpMul = c.jumpForward = 1;
      if (s.role === 'zombie') {
        const z = ZOMBIES[s.cls], own = z.speed * INFECTION.zombieSpeed * r.mods(c.id).speed, floor = r.support ? V * (this.chasing(c) ? r.tier!.floor : CHASE.floor) : r.heroOpened && flag('M2') ? V * V42.M2.floor : 0;
        c.speedMul = this.turning(c) ? 0 : Math.min(CHASE.cap * V, Math.max(own, floor)) / BASE_SPEED;
        if (z.kind === 'veil') c.jumpMul = Math.sqrt(SKILL.shadeJump);
        else if (z.kind === 'jump' && r.skillActive(c.id)) {
          // Siêu nhảy: mỗi lần rời đất bằng cú nhảy tốn một lượt
          const last = this.jumps.get(c.id);
          if (last !== undefined && c.jumpCount > last && s.hops > 0) s.hops--;
          if (s.hops > 0) { c.jumpMul = Math.sqrt(SKILL.jumpHeight); c.jumpForward = SKILL.jumpForward; }
        }
        this.jumps.set(c.id, c.jumpCount);
      } else if (s.role === 'hero') c.speedMul = heroSpeed(s.hero!, r.hasted(c.id));
      else c.speedMul = 1;
    }
  }

  /** Đang bám đúng một người đủ lâu để hưởng sàn tốc độ bám đuổi. */
  chasing(c: Character) { const k = this.chase.get(c.id); return !!k && this.g.time - k.since >= CHASE.after; }

  /**
   * Bám đuổi (mục 2.1), chung cho người và bot: thấy người thường trong tầm và đang chạy về phía họ. Mất điều kiện quá `lose` giây
   * hoặc đổi mục tiêu thì tính lại từ đầu. Xét thưa hơn nhịp mô phỏng cho nhẹ.
   */
  private updateChase() {
    if (!this.rules.support || !CHASE.floor) { this.chase.clear(); return; }
    const t = this.g.time, cos = Math.cos(CHASE.angle * DEG);
    for (const c of this.g.chars) {
      const k = this.chase.get(c.id);
      if (!c.alive || !this.isZombie(c) || this.turning(c)) { if (k) this.chase.delete(c.id); continue; }
      if (k && t < k.next) continue;
      const sp = c.hSpeed(), run = (o: Character) => {
        const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz);
        return o.alive && this.isHuman(o) && d < CHASE.range && sp > CHASE.moving && (d < 0.5 || (dx * c.vel.x + dz * c.vel.z) / (d * sp) >= cos) ? d : Infinity;
      };
      const now = k && this.char(k.target);
      if (k && now && run(now) < Infinity && this.sees(c, now)) { k.seen = t; k.next = t + CHASE.every; continue; }
      if (k && t - k.seen <= CHASE.lose) { k.next = t + CHASE.every; continue; }
      const o = this.g.chars.map((x) => ({ x, d: run(x) })).filter((x) => x.d < Infinity).sort((a, b) => a.d - b.d).find(({ x }) => this.sees(c, x))?.x;
      if (o) this.chase.set(c.id, { target: o.id, since: t, seen: t, next: t + CHASE.every }); else if (k) this.chase.delete(c.id);
    }
  }
  /** Mắt `c` thấy thân hoặc đầu `o`: không vướng tường, không khuất khói. */
  private sees(c: Character, o: Character) {
    c.eye(_a);
    return [1.2, 1.65].some((h) => lineOfSight(this.g.boxes, _a, _b.set(o.pos.x, o.pos.y + h * (o.height() / 1.8), o.pos.z)) && !this.g.grenades.smokeBlocks(_a, _b, this.g.time));
  }

  /** Chuyển động cưỡng bức: lướt của Lưỡi Kiếm, cú hất của bom xung lực; đo quãng bị đạn đẩy. */
  private updateMotion(dt: number) {
    const g = this.g;
    for (const [id, d] of this.dash) {
      const c = this.char(id)!, h = HEROES[this.slot(c).hero ?? 'blade'], went = (c.pos.x - d.px) * d.x + (c.pos.z - d.pz) * d.z, first = d.left === h.q.dashSpeed * h.q.duration;
      if (!first || went > 0) d.left -= Math.max(0, went);
      const step = Math.min(h.q.dashSpeed * dt, d.left), nx = c.pos.x + d.x * (step + RADIUS), nz = c.pos.z + d.z * (step + RADIUS);
      const edge = c.onGround && supportBelow(g.boxes, nx, c.pos.y + 0.3, nz, RADIUS, SKILL.dashDrop + 0.3) === -Infinity, stuck = !first && went < step * 0.2;
      if (!c.alive || d.left < 0.02 || g.time > d.until || edge || stuck) {
        this.dash.delete(id);
        c.glide = false;
        const v = edge ? 0 : BASE_SPEED * heroSpeed(h.id, this.rules.hasted(id));
        c.vel.x = d.x * v; c.vel.z = d.z * v;
        continue;
      }
      const v = step / dt;
      c.glide = true;
      c.vel.x = d.x * v; c.vel.z = d.z * v;
      c.tag = 0;
      d.px = c.pos.x; d.pz = c.pos.z;
    }
    for (const [id, p] of this.shoves) {
      const c = this.char(id)!, along = c.vel.x * p.x + c.vel.z * p.z;
      p.left -= Math.max(0, along) * dt;
      if (c.alive && p.left > 0 && !c.onGround && along > 0.1) continue;
      // Đủ quãng hoặc đã chạm đất: bỏ phần vận tốc do cú hất, không trượt / trôi thêm
      if (c.alive && along > 0) { const off = Math.min(along, p.v); c.vel.x -= p.x * off; c.vel.z -= p.z * off; }
      this.shoves.delete(id);
    }
    for (const [id, k] of this.knocks) {
      if (g.time > k.until) { this.knocks.delete(id); continue; }
      const c = this.char(id)!;
      this.log.pushed += Math.max(0, (c.pos.x - c.prevPos.x) * k.nx + (c.pos.z - c.prevPos.z) * k.nz);
    }
  }

  // ───────── Yêu cầu của người chơi / bot ─────────

  /** Giao diện trên máy này gọi: máy khách gửi lên máy chủ phòng, còn lại làm ngay. */
  act(a: InfAction, v: unknown) {
    if (this.g.netCmd) this.g.netCmd({ k: 'inf', a, v });
    else this.request(this.g.player, a, v);
  }

  /** Máy chủ phòng xử lý một yêu cầu; trả false khi không hợp lệ (sai giai đoạn, sai id, gửi lại nhiều lần…). */
  request(c: Character, a: unknown, v: unknown): boolean {
    if (this.client) return false;
    switch (a) {
      case 'equip': return this.equip(c, v);
      case 'class': return this.rules.chooseClass(c.id, v);
      case 'hero': {
        // Xét ở cuối nhịp, sau đòn cào: cùng một mốc thì cào thắng (V4.1.1 mục 5.2)
        if (!this.isHuman(c) || !this.slot(c).offer || !HERO_LIST.includes(v as HeroId) || this.heroWants.some((w) => w.id === c.id)) return false;
        this.heroWants.push({ id: c.id, hero: v });
        return true;
      }
      default: return false;
    }
  }

  private confirmHeroes() {
    for (const w of this.heroWants.splice(0)) if (this.rules.chooseHero(w.id, w.hero)) this.flush();
  }

  /** Shop B (mục 11.2): chỉ trong 20 giây chuẩn bị, mỗi ô một lựa chọn, không tiền. */
  equip(c: Character, v: unknown): boolean {
    if (this.rules.phase !== 'prep' || this.rules.timeLeft <= 0 || !this.isHuman(c)) return false;
    const def = typeof v === 'string' && Object.hasOwn(WEAPONS, v) ? WEAPONS[v as WeaponId] : null;
    if (!def || def.kind === 'bomb' || def.forge) return false;   // súng lò rèn chỉ có trong Vượt ải
    if (def.kind === 'knife') { this.g.switchWeapon(c, 'knife'); return true; }
    if (def.kind === 'grenade') {
      const id = def.id as GrenadeId, held = c.current === 'grenade';
      if (INFECTION.bannedGrenades.includes(id)) return false;
      const list = c.grenades = pickGrenade(c.grenades, id);
      this.nades.set(c.id, [...list]);
      c.pinPulled = false;
      c.refreshGrenadeSlot(list.includes(id) ? id : undefined);
      if (held && !c.slots.grenade) { c.current = c.bestSlot(); c.drawEnd = this.g.time + c.weapon.def.drawTime; }
      return true;
    }
    const slot = def.slot as 'primary' | 'secondary';
    c.dmLoadout[slot] = def.id as GunId;
    if (c.slots[slot]?.def.id === def.id) return true;
    c.slots[slot] = this.gun(def.id as GunId);
    c.current = slot;
    c.lastSlot = slot === 'primary' ? 'secondary' : 'primary';
    c.scope = c.rescopeLevel = c.reloadEnd = c.burstLeft = c.recoil = 0;
    c.pinPulled = false;
    c.drawEnd = c.nextFire = this.g.time + def.drawTime;
    return true;
  }

  // ───────── Điều khiển người thật ─────────

  /** Trả true khi đã xử lý hết phím của nhịp này (zombie, Hero, hoặc người đang bị khoá bắn). */
  control(h: Human, inp: InputSource): boolean {
    const c = h.c, role = this.role(c);
    if (role === 'human') {
      if (this.armsFree) return false;
      // Hết vòng: đổi súng, nạp đạn được, không tấn công
      const t = this.g.time;
      if (inp.wasPressed('Digit1')) this.g.switchWeapon(c, 'primary');
      if (inp.wasPressed('Digit2')) this.g.switchWeapon(c, 'secondary');
      if (inp.wasPressed('Digit3')) this.g.switchWeapon(c, 'knife');
      if (inp.wasPressed('Digit4')) { if (c.current === 'grenade') c.cycleGrenade(t); else this.g.switchWeapon(c, 'grenade'); }
      if (inp.wasPressed('KeyQ')) this.g.switchWeapon(c, c.slots[c.lastSlot] ? c.lastSlot : c.bestSlot());
      if (h.local && inp.wasPressed('KeyF')) this.g.viewmodel.inspect();
      return true;
    }
    if (!this.rules.combat) return true;
    const aim = this.aimInput(c, inp);
    if (aim === 'throw') this.skill(c, 'E');
    else if (!this.throws(c) && (inp.wasPressed('KeyE') || inp.wasPressed('KeyG'))) this.skill(c, 'E');
    if (inp.wasPressed('KeyQ')) this.skill(c, 'Q', inp);
    if (this.aim.has(c.id)) return true;   // đang cầm bom (hoặc vừa cất, chưa nhả chuột): không cào
    if (inp.mouseLeft) this.attack(c, false);
    else if (inp.wasRightClicked() || inp.mouseRight) this.attack(c, true);
    return true;
  }

  /** Chủng có kỹ năng ném (cầm bom lên tay, ngắm rồi ném). */
  throws(c: Character) { const s = this.slot(c), k = ZOMBIES[s.cls].kind; return s.role === 'zombie' && (k === 'parasite' || k === 'impulse'); }
  /** Đang ngắm ném: để vẽ đường bay trên máy người chơi. */
  aiming(c: Character) { return this.aim.get(c.id)?.st === 'on'; }
  /** Bom trên tay: đang cầm, đang ngắm, hay không có. */
  holding(c: Character): 'held' | 'on' | null { const s = this.aim.get(c.id)?.st; return this.mayHold(c) && (s === 'held' || s === 'on') ? s : null; }
  private mayHold(c: Character) { return c.alive && this.rules.combat && this.throws(c) && !this.turning(c) && this.rules.time >= this.slot(c).readyE; }
  /** Rút bom ra tay (người và bot). Chưa hồi chiêu thì không có gì để rút. */
  holdBomb(c: Character, mouse = false): boolean {
    if (!this.mayHold(c)) return false;
    if (this.holding(c)) return true;
    this.aim.set(c.id, { st: 'held', at: this.g.time, up: !mouse, want: false, power: THROW.far });
    this.onFx(c, { k: 'hold' });
    return true;
  }
  /** Lực của quả đang ngắm hoặc sắp rời tay. */
  throwPower(c: Character) { return this.aim.get(c.id)?.power ?? this.power.get(c.id) ?? THROW.far; }
  /** Bot chọn lực trước khi ném. */
  setPower(c: Character, power: number) { this.power.set(c.id, power); const h = this.aim.get(c.id); if (h) h.power = power; }
  /** Cất bom, không tốn hồi chiêu. */
  stowBomb(c: Character) { this.aim.delete(c.id); }
  /** Đã cầm chắc tay, ném được. */
  bombReady(c: Character) { return !!this.holding(c) && this.g.time - this.aim.get(c.id)!.at >= THROW.draw; }
  /** Mở bảng giữa lúc ngắm: hạ tay về thế cầm, khỏi ném nhầm khi đóng bảng. */
  lowerBomb(c: Character) { const h = this.aim.get(c.id); if (h?.st === 'on' || h?.want) { h.st = 'held'; h.want = h.up = false; } }
  /**
   * Bom của một người thật, bấm như lựu đạn: E (hoặc G) rút ra tay; giữ chuột trái là ném xa, chuột phải ném gần, cả hai ném vừa, thả ra thì ném;
   * bấm E lần nữa là cất. Bấm chuột nhanh thì ném ngay khi bom vừa lên tay. Máy khách cũng gọi để vẽ, chỉ máy chủ phòng mới ném.
   */
  aimInput(c: Character, inp: InputSource): 'throw' | null {
    const t = this.g.time, key = inp.wasPressed('KeyE') || inp.wasPressed('KeyG');
    let h = this.aim.get(c.id);
    if (h?.st === 'sent') { if (t - h.at > 0.5 || !c.alive) this.aim.delete(c.id); return null; }
    if (!this.mayHold(c)) { this.aim.delete(c.id); return null; }
    if (this.client && t - this.heldAt > 0.6) {   // lệch với máy chủ phòng quá lâu (rớt nhịp): theo máy chủ
      const sv = this.netHold.get(c.id), mine = h?.st === 'held' || h?.st === 'on';
      if (mine && !sv) { this.aim.delete(c.id); return null; }
      if (!mine && h?.st !== 'off' && sv) { h = { ...sv, up: !inp.mouseLeft && !inp.mouseRight }; this.aim.set(c.id, h); this.heldAt = t; }
    }
    if (!h || h.st === 'off') {
      if (key) { this.aim.delete(c.id); this.holdBomb(c, inp.mouseLeft || inp.mouseRight); this.heldAt = t; }
      else if (h && !inp.mouseLeft && !inp.mouseRight) this.aim.delete(c.id);
      return null;
    }
    if (key) { h.st = 'off'; this.heldAt = t; return null; }
    const L = inp.mouseLeft, R = inp.mouseRight;
    if (!L && !R) h.up = true;   // chuột còn giữ từ cú cào trước không tính là ngắm
    if (!h.want && (inp.wasClicked() || inp.wasRightClicked() || ((L || R) && h.up))) { h.want = true; h.power = L || inp.wasClicked() ? THROW.far : THROW.near; }
    // Lực theo nút đang giữ; vừa nhả một trong hai nút thì đợi một thoáng, kẻo nhả lệch nhịp thành ném xa / gần
    if (h.want && L && R) { h.power = THROW.both; h.single = undefined; }
    else if (h.want && (L || R)) { h.single ??= t; if (h.power !== THROW.both || t - h.single >= 0.12) h.power = L ? THROW.far : THROW.near; }
    if (h.st === 'held') { if (!h.want || t - h.at < THROW.draw) return null; h.st = 'on'; }
    if (L || R) return null;
    this.heldAt = t;
    this.power.set(c.id, h.power);
    if (this.client) this.aim.set(c.id, { ...h, st: 'sent', at: t }); else this.aim.delete(c.id);
    return 'throw';
  }

  // ───────── Đòn đánh ─────────

  /** Bắt đầu một đòn cào / chém. Dùng chung cho người và bot. */
  attack(c: Character, heavy: boolean): boolean {
    const t = this.g.time, s = this.slot(c);
    if (!this.rules.combat || !c.alive || this.turning(c) || t < c.nextFire || t < c.drawEnd) return false;
    let a: { hits: number[]; interval: number };
    if (s.role === 'zombie') {
      a = clawOf(s.boss, heavy);
      if (s.cls === 'shade') s.activeE = Math.min(s.activeE, this.rules.time);   // tấn công là lộ
      this.rules.interrupt(c.id);
    } else if (s.role === 'hero') {
      if (this.parrying(c)) return false;
      a = HEROES[s.hero!][heavy ? 'heavy' : 'light'];
    } else return false;
    c.spawnProtectedUntil = 0;
    this.aim.delete(c.id);   // bot bỏ ngang để cào: cất bom
    c.nextFire = t + a.interval;
    c.lastShotTime = t;
    this.strike(c, a.hits, heavy ? 'heavy' : 'light');
    this.fx(c, { k: 'swing', heavy });
    return true;
  }
  /** Xếp các nhát của một đòn; mã đòn do máy chủ cấp. */
  private strike(c: Character, hits: number[], kind: Swing['kind']) {
    const id = this.nextId++, checked = new Set<number>();
    hits.forEach((h, index) => this.push(c, { at: this.g.time + h, kind, id, index, checked }));
  }
  /** Đang giơ rìu gạt đòn. */
  parrying(c: Character) { const s = this.slot(c); return s.role === 'hero' && HEROES[s.hero!].q.kind === 'parry' && this.rules.skillActive(c.id, 'Q'); }
  private push(c: Character, s: Swing) { const l = this.swings.get(c.id); if (l) l.push(s); else this.swings.set(c.id, [s]); }

  /** Hiệu ứng ở máy này và gửi cho máy khách. */
  private fx(c: Character, fx: InfFx) {
    this.presentFx(c, fx);
    this.g.emit({ t: 'infx', c: c.id, fx });
  }
  presentFx(c: Character, fx: InfFx) {
    const swing = (heavy: boolean, toss = false, low = false) => {
      const last = this.lastSwing.get(c.id), both = !heavy && !toss && this.slot(c).hero === 'guardian';   // Hộ Vệ: chém thường luôn đổi bên, kể cả khi nghỉ tay lâu
      this.lastSwing.set(c.id, { at: this.g.time, heavy, n: both ? (last?.n ?? 0) + 1 : nextSwing(last, this.g.time, heavy || toss), toss, low });
    };
    if (fx.k === 'swing') swing(fx.heavy);
    else if (fx.k === 'skill') { if (this.throws(c)) { swing(false, true, !!fx.low); this.aim.delete(c.id); } else this.lastCast.set(c.id, { at: this.g.time, key: fx.key }); }   // ném: dùng động tác vung tay sẵn có
    this.onFx(c, fx);
  }

  /** Dáng để vẽ (null: người thường, vẽ như mọi chế độ). Máy khách tính từ trạng thái nhận được. */
  look(c: Character): CreatureLook | null {
    const s = this.slot(c);
    if (s.role === 'human') return null;
    // `hero` chỉ còn ở Chiến Giáp đang sống hoặc đã ngã: xác nằm lại vẫn là Chiến Giáp, không hoá xác quái vật
    const hero = !!s.hero, form: FormId = s.hero ?? s.cls, t = this.g.time, last = this.lastSwing.get(c.id), cast = this.lastCast.get(c.id);
    const ce = cast ? t - cast.at : 9, el = last ? t - last.at : 9;
    let swing: SwingPose | null = null;
    if (hero) {
      const h = HEROES[s.hero!], e = cast?.key === 'E' && ce < el ? h.e : null, a: HeroHit = e ?? h[last?.heavy ? 'heavy' : 'light'];
      swing = swingPose(e ? ce : el, a.hits, Math.min(a.interval, a.hits.at(-1)! + (form === 'guardian' ? GUARDIAN_TAIL[e ? 'e' : last?.heavy ? 'heavy' : 'light'] : HERO_TAIL[form as 'blade' | 'thunder'])), a === h.heavy, e || a.hits.length > 1 ? 1 : last?.n ?? 0);
      if (swing && form === 'guardian' && a !== h.light) swing.arm = 'R';   // chém thường đổi bên, hai đòn kia chỉ một kiểu
      if (swing && e) swing.skill = true;
    } else if (last) { const a = clawOf(s.boss, last.heavy); swing = swingPose(el, a.hits, a.hits.length > 1 ? a.interval : ZOMBIE_ANIM[last.heavy ? 1 : 0], last.heavy, last.n); }
    if (swing && last?.toss) swing.arm = 'R';   // bom luôn ở tay phải
    const low = !hero && c.alive && !this.turning(c) && c.health < this.maxHp(c) * INFECTION.lowFrac && (t * INFECTION.lowHz) % 1 < 0.5;
    const blink = this.finishable(c) && (t * INFECTION.blinkHz) % 1 < 0.5;
    const on = this.rules.skillActive(c.id), guard = hero && this.rules.skillActive(c.id, 'Q');
    const D = hero && HEROES[s.hero!].q.kind === 'dash' ? HEROES[s.hero!].q.duration : 0, gone = D && s.activeQ > 0 ? this.rules.time - s.activeQ + D : -1;   // giây từ lúc bật Lướt né
    return { form, scale: hero ? [...HERO_LOOK[form as HeroId].scale] : ZOMBIES[s.cls].look.scale, arm: hero ? HERO_LOOK[form as HeroId].arm : ZOMBIES[s.cls].look.arm, head: hero ? 1 : ZOMBIES[s.cls].look.head,
      finish: this.hidden(c) ? 'veil' : blink ? 'weak' : on || guard || low ? 'active' : 'base', swing, cast: hero ? Math.max(0, 1 - (t - (this.formedAt.get(c.id) ?? -9)) / 0.9) : Math.max(0, 1 - ce / 0.7), guard, dash: gone >= 0 ? Math.min(1, gone / 0.05) * Math.max(0, 1 - Math.max(0, gone - D) / DASH_OUT) : 0, bomb: hero ? null : this.bombLook(c) };
  }
  /** Bom trên tay để vẽ, mọi máy: rút lên → cầm / ngắm → vung (quả rời tay ở đỉnh động tác) → tay còn vươn theo đà. */
  private bombLook(c: Character): BombLook | null {
    if (!c.alive || !this.throws(c) || this.turning(c)) return null;
    const t = this.g.time, kind: OrbKind = ZOMBIES[this.slot(c).cls].kind === 'impulse' ? 'impulse' : 'parasite', last = this.lastSwing.get(c.id), h = this.aim.get(c.id);
    const el = last?.toss ? t - last.at - CLAW.light.hits[0] : 9;
    if (el < 0) return { kind, aim: false, draw: 1, thrown: 0, low: last!.low };
    if (h && h.st !== 'off' && (h.st === 'sent' || this.mayHold(c))) return { kind, aim: h.st === 'on', draw: h.st === 'sent' ? 1 : Math.min(1, Math.max(0, (t - h.at) / THROW.draw)), thrown: 0, low: h.power < THROW.both };
    return el < THROW.follow ? { kind, aim: false, draw: 1, thrown: 1 - el / THROW.follow, low: last!.low } : null;
  }

  /**
   * Mọi nhát tới lúc trúng trong nhịp này, của những ai còn sống lúc bắt đầu xét, theo thứ tự thời điểm rồi mã đòn: hai bên cùng
   * hạ nhau thì cả hai đòn đều tính (mục 5.2, ca 20).
   */
  private landSwings() {
    const due: { c: Character; s: Swing; role: Role }[] = [];
    for (const [id, list] of this.swings) {
      const c = this.char(id)!;
      for (const s of [...list]) if (this.g.time >= s.at) { list.splice(list.indexOf(s), 1); if (c.alive) due.push({ c, s, role: this.role(c) }); }
      if (!list.length) this.swings.delete(id);
    }
    due.sort((a, b) => a.s.at - b.s.at || a.s.id - b.s.id);
    for (const { c, s, role } of due) {
      if (!this.rules.combat) return;
      const h = this.g.humanOf(c), run = () => (role === 'zombie' ? this.clawHit(c, s) : role === 'hero' ? this.swordHit(c, s) : undefined);
      if (h) this.g.withRewind(h, run); else run();
    }
  }

  /**
   * Kẻ địch trong tầm, trong góc quét, không bị tường chắn; gần nhất trước. Góc quét tính theo hướng nhìn thật (cả ngẩng, cúi) tới chỗ thân địch
   * gần đường nhìn nhất; chiều cao thân theo dáng đang đứng / ngồi và vóc chủng, nên khớp hình đang thấy (người dùng 2026-12-27).
   * Tay với ra từ vai: thân địch nằm cao hoặc thấp hơn vai thì tầm ngang ngắn lại, nên cào trên không không trúng người dưới đất ngoài tầm tay (2026-12-29).
   */
  inReach(c: Character, range: number, arcDeg: number, reachY: number, foe: 'blue' | 'orange'): Character[] {
    const look = dirFromAngles(c.yaw, c.pitch, _dir), slope = Math.tan(c.pitch), arm = c.pos.y + c.height() * c.hitScale[1] * SHOULDER_AT, out: { o: Character; d: number }[] = [];
    c.eye(_a);
    for (const o of this.g.chars) {
      if (o === c || !o.alive || o.team !== foe) continue;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      const tall = o.height() * o.hitScale[1], off = CLAW.edge ? Math.max(0, o.pos.y - arm, arm - o.pos.y - tall) : 0;
      if (Math.hypot(Math.max(0, d - (CLAW.edge ? RADIUS * o.hitScale[0] : 0)), off) > range + CLAW.pad || Math.abs(o.pos.y - c.pos.y) > reachY) continue;
      const y = Math.min(o.pos.y + tall, Math.max(o.pos.y + 0.2, _a.y + slope * d)) - _a.y;
      if (d > 0.45 && (dx * look.x + y * look.y + dz * look.z) / Math.hypot(d, y) < Math.cos(arcDeg * DEG + Math.asin(Math.min(1, (RADIUS * o.hitScale[0]) / d)))) continue;   // quét chạm mép thân là trúng, như tầm đo tới mép
      const chest = o.pos.y + tall * 0.64;
      if (!lineOfSight(this.g.boxes, _a, _b.set(o.pos.x, chest, o.pos.z)) && !lineOfSight(this.g.boxes, _a, _b.set(o.pos.x, o.pos.y + tall * 0.89, o.pos.z))) continue;
      if (barred(_a, { x: o.pos.x, y: chest, z: o.pos.z })) continue;
      out.push({ o, d });
    }
    return out.sort((x, y) => x.d - y.d).map((x) => x.o);
  }

  private clawHit(c: Character, sw: Swing) {
    const s = this.slot(c), a = clawOf(s.boss, sw.kind === 'heavy'), range = clawRange(s.boss ? 'boss' : s.cls, sw.kind === 'heavy');
    // Người thường chỉ bị xét một lần mỗi đòn, dù đòn có nhiều nhát
    const v = this.inReach(c, range, CLAW.arc, CLAW.reachY, 'blue').find((o) => !sw.checked.has(o.id));
    if (!v) {
      // Cào hụt mà vuốt chạm tường, vật: để lại vết (một vết mỗi nhát)
      const at = sw.checked.size ? null : this.g.wallMark(c, range);
      if (at && at[6] !== 'water') this.fx(c, { k: 'scratch', heavy: sw.kind === 'heavy', left: (this.lastSwing.get(c.id)?.n ?? 0) % 2 === 0, step: sw.index, at });
      return;
    }
    const hero = this.isHero(v), r = this.rules.claw(c.id, v.id, true);
    if (r === 'none') return;
    if (!hero) sw.checked.add(v.id);
    if (hero && this.parried(v, c)) return;
    this.fx(v, { k: 'hit', by: c.id, heavy: sw.kind === 'heavy' });
    this.g.ui(v, 'hurt', c.pos.x, c.pos.z, 0);
    v.lastHurtTime = this.g.time;
    v.lastHurtFrom.copy(c.pos);
    if (r === 'hero') {
      const h = HEROES[this.slot(v).hero!], guard = this.rules.skillActive(v.id, 'Q') ? h.q.takenMul : 1;
      const dmg = Math.round(this.rules.heroDamage(v.id, c.id, a.dmg) * guard);
      this.meleeDamage(c, v, Math.min(dmg, v.health));
      v.health -= dmg;
      c.damageDealt += dmg;
      this.g.ui(c, 'hit', false, v.health <= 0, false, Math.min(60, dmg / 20));
      if (v.health <= 0) { v.health = 0; this.rules.heroDown(v.id, c.id); }
    } else this.g.ui(c, 'hit', false, r === 'infected', false, 60);
    this.flush();   // chuyển phe ngay trong nhịp: đòn sau cùng nhịp không cào trúng người đã nhiễm
  }

  /** Lôi Kích giơ rìu đúng hướng: chặn trọn nhát này rồi hết gạt. */
  private parried(v: Character, from: Character) {
    if (!this.parrying(v)) return false;
    const dx = from.pos.x - v.pos.x, dz = from.pos.z - v.pos.z, d = Math.hypot(dx, dz) || 1;
    if ((-Math.sin(v.yaw) * dx - Math.cos(v.yaw) * dz) / d < Math.cos(HEROES[this.slot(v).hero!].q.arc * DEG) || !this.rules.parry(v.id)) return false;
    this.fx(v, { k: 'parry' });
    return true;
  }

  private swordHit(c: Character, sw: Swing) {
    const id = this.slot(c).hero;
    if (!id) return;   // luật V4: vừa hoá zombie ngay trong nhịp này
    const h = HEROES[id], a = sw.kind === 'skill' ? h.e : h[sw.kind];
    const targets = this.inReach(c, a.range, a.arc, HERO_REACH_Y, 'orange').filter((o) => !o.isSpawnProtected(this.g.time)).slice(0, a.max);
    if (!targets.length) {
      const at = this.g.wallMark(c, a.range);
      if (!at || at[6] === 'water') return;
      // Liên trảm có thể xử lý nhiều nhát trong một khung. Lấy tay theo thứ tự nhát, không theo hình đang vẽ.
      const left = a.hits.length > 1 ? sw.index % 2 === 1 : (this.lastSwing.get(c.id)?.n ?? 1) % 2 === 0;
      this.fx(c, { k: 'scratch', hero: id, heavy: sw.kind !== 'light', skill: sw.kind === 'skill', left, step: sw.index, at });
      return;
    }
    for (const v of targets) {
      if (sw.kind === 'skill' && h.e.breaks) this.rules.breakGuard(v.id);
      this.fx(v, { k: 'hit', by: c.id, heavy: sw.kind !== 'light' });
      this.hurtZombie(c, v, a.dmg, 'hero', WEAPONS.dao, false);
    }
  }

  // ───────── Kỹ năng ─────────

  skill(c: Character, key: 'E' | 'Q', inp?: InputSource): boolean {
    const s = this.slot(c), t = this.g.time;
    if (!c.alive) return false;
    if (s.role === 'hero' && INFECTION.heroShareLock) {
      // Đòn thường và E chung khoá đòn; gạt đòn không bật giữa đòn của mình
      if (key === 'E' ? t < c.nextFire || t < c.drawEnd || this.parrying(c) : HEROES[s.hero!].q.kind === 'parry' && t < c.nextFire) return false;
    }
    if (!this.rules.useSkill(c.id, key)) return false;
    c.spawnProtectedUntil = 0;
    if (s.role === 'hero') {
      const h = HEROES[s.hero!];
      if (key === 'E') {
        this.strike(c, h.e.hits, 'skill');
        c.nextFire = Math.max(c.nextFire, t + h.e.interval);
        c.lastShotTime = t;
      } else if (h.q.kind === 'dash') {
        if (INFECTION.heroShareLock) this.swings.delete(c.id);   // lướt giữa chuỗi: bỏ nhát chưa ra, khoá đòn vẫn giữ
        // Lướt theo hướng đang bấm (không bấm thì theo hướng nhìn), vẫn va chạm tường như đi bộ
        let f = inp ? (inp.isDown('KeyW') ? 1 : 0) - (inp.isDown('KeyS') ? 1 : 0) : 0;
        const r = inp ? (inp.isDown('KeyD') ? 1 : 0) - (inp.isDown('KeyA') ? 1 : 0) : 0;
        if (!f && !r) f = 1;
        const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), x = -sy * f + cy * r, z = -cy * f - sy * r, l = Math.hypot(x, z);
        this.dash.set(c.id, { x: x / l, z: z / l, until: t + h.q.duration * 1.5, left: h.q.dashSpeed * h.q.duration, px: c.pos.x, pz: c.pos.z });
      }
    } else switch (ZOMBIES[s.cls].kind) {
      case 'heal': this.heal(c); break;
      case 'smoke': this.smoke(c); break;
      case 'parasite': case 'impulse': this.throwing.set(c.id, t + CLAW.light.hits[0]); break;   // rời tay ở đỉnh động tác vung
      case 'jump': this.jumps.set(c.id, c.jumpCount); break;
      case 'leap':
        dirFromAngles(c.yaw, 0, _dir);
        c.vel.set(_dir.x * SKILL.leapForward, SKILL.leapUp, _dir.z * SKILL.leapForward);
        c.onGround = false;
        break;
    }
    this.updateSpeeds();
    this.fx(c, this.throws(c) && this.throwPower(c) < THROW.both ? { k: 'skill', key, low: 1 } : { k: 'skill', key });
    if (s.role === 'zombie') this.g.sounds.push({ pos: c.pos.clone(), radius: SOUND.reload * 1.5, team: c.team, sourceId: c.id, time: t, kind: 'step' });
    return true;
  }

  /** Hắc Vụ: phun ra trước, dừng ở phía gần của vật cản đầu tiên; khói không tràn qua tường. */
  private smoke(c: Character) {
    dirFromAngles(c.yaw, 0, _dir);
    const from = { x: c.pos.x, y: c.pos.y + 1.1, z: c.pos.z }, hit = SKILL.smokeReach ? raycastWorld(this.g.boxes, from, _dir, SKILL.smokeReach) : null;
    const d = hit ? Math.max(0, hit.t - RADIUS) : SKILL.smokeReach, x = c.pos.x + _dir.x * d, z = c.pos.z + _dir.z * d;
    const y = supportBelow(this.g.boxes, x, from.y, z, 0.2, 5);
    const m = { id: this.nextId++, x, y: Number.isFinite(y) ? y : c.pos.y, z, end: this.g.time + ZOMBIES.mist.duration };
    this.mists.push(m);
    this.spawnMist(m);
  }
  private spawnMist(m: InfectionMode['mists'][number]) {
    const { g } = this, up = raycastWorld(g.boxes, { x: m.x, y: m.y + 0.1, z: m.z }, { x: 0, y: 1, z: 0 }, 1.6), core = { x: m.x, y: m.y + (up ? Math.max(0.2, up.t - 0.1) : 1.6), z: m.z };
    const clip = (_from: Vector3, b: Vector3) => {
      const dx = b.x - core.x, dy = b.y - core.y, dz = b.z - core.z, l = Math.hypot(dx, dy, dz) || 1;
      return raycastWorld(g.boxes, core, { x: dx / l, y: dy / l, z: dz / l }, l)?.t ?? 1e9;
    };
    g.grenades.smokeAt(new Vector3(m.x, m.y, m.z), g.time, Math.max(0.1, m.end - g.time), undefined, SKILL.smokeRadius, SKILL.smokeReach ? clip : undefined);
  }

  // ───────── Bom ký sinh, bom xung lực (V4.1.1 mục 3.1) ─────────

  /** Quả vừa rời tay `c` theo hướng nhìn; dùng cho cả đường ngắm. */
  aimOrb(c: Character, power = this.throwPower(c), carry = true): Orb { return launch(c, ZOMBIES[this.slot(c).cls].kind === 'impulse' ? 'impulse' : 'parasite', this.g.boxes, 0, power, carry); }

  private updateThrows(dt: number) {
    const g = this.g, t = g.time;
    for (const [id, h] of this.aim) if (h.st !== 'off' && !this.mayHold(this.char(id)!)) this.aim.delete(id);
    for (const [id, at] of this.throwing) {
      if (t < at) continue;
      this.throwing.delete(id);
      const c = this.char(id)!;
      if (c.alive && this.throws(c)) { const o = this.aimOrb(c, this.power.get(id) ?? THROW.far, c.human); o.id = this.nextId++; this.orbs.push(o); }
      this.power.delete(id);
    }
    for (const o of [...this.orbs]) {
      const by = this.char(o.by)!;
      if (!o.boom) {
        const r = stepOrb(o, dt, g.boxes, g.chars.filter((c) => c.alive && c.team === 'blue'));
        if (r === 'gone') { this.orbs.splice(this.orbs.indexOf(o), 1); this.fx(by, { k: 'orb', what: 'fizz', kind: o.kind, x: r2(o.x), y: r2(o.y), z: r2(o.z) }); }
        else if (r === 'hit') { o.boom = t + (o.kind === 'impulse' ? IMPULSE : PARASITE).fuse; this.fx(by, { k: 'orb', what: 'land', kind: o.kind, x: r2(o.x), y: r2(o.y), z: r2(o.z) }); }
        continue;
      }
      const host = o.on === null ? null : this.char(o.on);
      if (host?.alive) { o.x = host.pos.x + o.ox; o.y = host.pos.y + o.oy; o.z = host.pos.z + o.oz; }
      if (t < o.boom) continue;
      this.orbs.splice(this.orbs.indexOf(o), 1);
      this.fx(by, { k: 'orb', what: 'boom', kind: o.kind, x: r2(o.x), y: r2(o.y), z: r2(o.z) });
      const near = this.inBlast(o, (o.kind === 'impulse' ? IMPULSE : PARASITE).radius);
      if (o.kind === 'impulse') for (const v of near) this.shove(o, v.c, v.d);
      else for (const v of near.filter((x) => this.isHuman(x.c)).slice(0, PARASITE.max)) this.rules.expose(o.by, v.c.id);
      this.flush();
    }
    this.mists = this.mists.filter((m) => t < m.end);
  }

  /** Phe người trong bán kính nổ (đo tới thân), có đường thông từ tâm; gần trước, bằng nhau thì mã nhỏ trước. */
  private inBlast(o: { x: number; y: number; z: number }, radius: number): { c: Character; d: number }[] {
    const out: { c: Character; d: number }[] = [];
    for (const c of this.g.chars) {
      if (!c.alive || c.team !== 'blue') continue;
      const h = c.height(), y = Math.min(c.pos.y + h - RADIUS, Math.max(c.pos.y + RADIUS, o.y)), d = Math.max(0, Math.hypot(c.pos.x - o.x, y - o.y, c.pos.z - o.z) - RADIUS);
      if (d <= radius && [0.3, h * 0.6, h * 0.92].some((k) => lineOfSight(this.g.boxes, o, { x: c.pos.x, y: c.pos.y + k, z: c.pos.z }))) out.push({ c, d });
    }
    return out.sort((a, b) => a.d - b.d || a.c.id - b.c.id);
  }

  /** Hất ra xa tâm nổ: bay theo cung ngắn bằng đúng vật lý di chuyển, không dịch chuyển tức thì, không cộng dồn với đà nhảy. */
  private shove(o: Orb, c: Character, d: number) {
    const t = this.g.time;
    if (t - (this.shovedAt.get(c.id) ?? -1e9) < IMPULSE.gap) return;
    const k = Math.max(0, 1 - d / IMPULSE.radius) * (this.isHero(c) ? IMPULSE.heroMul : 1);
    if (k < 0.02) return;
    let x = c.pos.x - o.x, z = c.pos.z - o.z, l = Math.hypot(x, z);
    if (l < 0.05) { x = o.vx; z = o.vz; l = Math.hypot(x, z) || 1; }
    const up = Math.sqrt(2 * GRAVITY * IMPULSE.up * k), v = (IMPULSE.push * k) / ((2 * up) / GRAVITY);
    this.shovedAt.set(c.id, t);
    this.dash.delete(c.id);
    c.glide = false;
    c.vel.set((x / l) * v, Math.max(up, Math.min(c.vel.y, up)), (z / l) * v);
    c.onGround = false;
    this.shoves.set(c.id, { x: x / l, z: z / l, v, left: IMPULSE.push * k });
  }

  /** Đồng đội bắn trúng lớp ký sinh trên người bị đánh dấu; `shot`: mã phát súng. */
  rescueShot(by: Character, victim: Character, shot: number) {
    if (!this.rules.rescueHit(victim.id, by.id, shot)) return;
    this.g.ui(by, 'hit', false, !this.marked(victim), false, 20);
    this.flush();
  }
  /** Lựu nổ của phe người gỡ dấu quanh đó nếu có đường thông. */
  rescueBlast(owner: Character, pos: Vector3) {
    if (!this.rules.combat || this.rules.isZombieSide(this.slot(owner))) return;
    for (const { c } of this.inBlast({ x: pos.x, y: pos.y + 0.3, z: pos.z }, PARASITE.nadeRadius)) this.rules.cleanse(c.id, owner.id);
    this.flush();
  }

  /** Dược Thi (V4): 15% máu tối đa cho mình và zombie trong 8 m; không cộng dồn hai lần hồi sát nhau. */
  private heal(c: Character) {
    for (const o of this.g.chars) {
      if (!o.alive || !this.isZombie(o) || o.pos.distanceTo(c.pos) > SKILL.healRadius) continue;
      const s = this.slot(o);
      if (this.rules.time - s.healedAt < SKILL.healGap) continue;
      s.healedAt = this.rules.time;
      o.health = Math.min(this.maxHp(o), o.health + this.maxHp(o) * SKILL.healFrac);
    }
  }

  // ───────── Sát thương súng / lựu ─────────

  /** Game.applyDamage chuyển hết sang đây: không có sát thương đồng đội, người chỉ mất máu vì đòn cào. */
  damage(att: Character, vic: Character, def: WeaponDef, base: number, armorPen: number, group: HitGroup, dist: number, raw: boolean, wallbang = false) {
    if (!this.rules.combat || !vic.alive || !this.isZombie(vic) || !this.isHuman(att) || vic.isSpawnProtected(this.g.time)) return;
    let dmg = raw ? base : computeDamage({ base, armorPen, rangeMod: def.rangeMod, distance: dist, group, armor: 0, helmet: false }).health;
    if (def.kind === 'grenade') dmg *= INFECTION.grenadeVsZombie;
    else if (def.kind === 'knife') dmg *= INFECTION.knifeVsZombie;
    else dmg *= this.rules.gunBuff * INFECTION.gunVsZombie * (def.monster ?? 1);
    const knife = def.kind === 'knife', sure = knife && this.finishable(vic);   // đang nhấp nháy: một nhát là xong, kể cả đang bật khiên
    this.hurtZombie(att, vic, sure ? vic.health * 9 : dmg, knife ? 'knife' : 'gun', def, group === 'head' && !raw, wallbang, raw);
  }

  private hurtZombie(att: Character, vic: Character, base: number, cause: DownCause, def: WeaponDef, head: boolean, wallbang = false, raw = false) {
    if (!vic.alive || vic.isSpawnProtected(this.g.time)) return;
    // Hiệu ứng cá nhân và hỗ trợ đội: lấy phần nhận thấp hơn, không nhân chồng; kháng súng không áp lên đòn Hero, lựu, dao
    const s = this.slot(vic), mods = this.rules.mods(vic.id), tier = this.rules.tier, bullet = cause === 'gun' && def.kind !== 'grenade';
    const taken = cause !== 'gun' ? mods.melee : bullet ? Math.min(mods.gun, tier?.gun ?? 1) : mods.nade;
    const dmg = Math.max(1, Math.round(base * taken));
    this.rules.interrupt(vic.id);
    if (SKILL.shadeReveal && this.hidden(vic)) s.revealUntil = this.rules.time + SKILL.shadeReveal;
    const dealt = Math.min(dmg, vic.health);
    if (cause === 'hero') this.meleeDamage(att, vic, dealt);
    else this.noteDamage(att, vic, dealt, head);
    vic.health -= dmg;
    vic.lastHurtTime = this.g.time;
    vic.lastHurtFrom.copy(att.pos);
    att.damageDealt += dealt;
    vic.damageThisRound.set(att.id, (vic.damageThisRound.get(att.id) ?? 0) + dealt);
    if (cause !== 'hero') {
      const points = this.rules.dealt(att.id, dealt);
      if (points) this.g.ui(att, 'infScore', points);
    } else if (dealt > 0) this.rules.bladeHit(att.id);
    if (!raw && def.kind !== 'grenade') this.knock(att, vic, base, cause, bullet ? Math.min(mods.push, tier?.push ?? 1) : KNOCKBACK.resistAll ? mods.push : 1);
    const dead = vic.health <= 0;
    this.g.ui(att, 'hit', head, dead, false, Math.min(60, dmg / (cause === 'hero' ? 20 : 1)));
    this.g.ui(vic, 'hurt', att.pos.x, att.pos.z, 1);
    this.bots.hurt(vic, att, dmg);
    if (!dead) return;
    const helpers = [...vic.damageThisRound].filter(([id, d]) => id !== att.id && d >= SCORE.assistDamage).map(([id]) => id);
    if (!this.rules.zombieDown(vic.id, att.id, cause, helpers)) return;
    vic.health = 0;
    this.g.infectionKill(att, vic, def, head, wallbang);
  }

  /** Đẩy lùi có trần (mục 3, 5): cộng vận tốc ra xa người bắn, không vượt maxSpeed, chậm lại một chút rồi hồi ngay. */
  private knock(att: Character, vic: Character, dmg: number, cause: DownCause, resist: number) {
    const dx = vic.pos.x - att.pos.x, dz = vic.pos.z - att.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
    const along = vic.vel.x * nx + vic.vel.z * nz;
    const push = Math.min(KNOCKBACK.maxPerHit, dmg * KNOCKBACK.perDamage) * (cause === 'hero' ? KNOCKBACK.heroMul : 1) * resist;
    let add = Math.min(push, Math.max(0, KNOCKBACK.maxSpeed - along));
    if (cause === 'gun') {
      const t = this.g.time;
      let w = this.knocks.get(vic.id);
      if (!w || t - w.from >= KNOCKBACK.window) this.knocks.set(vic.id, (w = { from: t, used: 0, nx, nz, until: 0 }));
      add = Math.max(0, Math.min(add, KNOCKBACK.windowCap * HUMAN_SPEED * (flag('M1') ? resist : 1) - w.used));
      w.used += add; w.nx = nx; w.nz = nz; w.until = t + KNOCKBACK.window;
    }
    vic.vel.x += nx * add;
    vic.vel.z += nz * add;
    vic.tag = Math.max(vic.tag, KNOCKBACK.slow * resist);
  }

  // ───────── Tiếp tế ─────────

  private pickSupplies() {
    for (const b of [...this.rules.supplies]) {
      let best: Character | null = null, bd: number = SUPPLY.radius;
      for (const c of this.g.chars) {
        if (!c.alive || !this.isHuman(c) || Math.abs(c.pos.y - b.y) > SUPPLY.height) continue;
        const d = Math.hypot(c.pos.x - b.x, c.pos.z - b.z);
        if (d < bd && this.needsAmmo(c) && this.rules.canTake(c.id, b.id)) { bd = d; best = c; }
      }
      if (best && this.rules.takeSupply(best.id, b.id, true)) {
        // Đầy cả băng đang lắp lẫn dự trữ (người dùng 2026-12-27); cờ M13 thử nghiệm chỉ thêm một phần dự trữ
        if (flag('M13')) for (const w of [best.slots.primary, best.slots.secondary]) { if (w) w.reserve = Math.min(fullReserve(w.def), w.reserve + Math.ceil(fullReserve(w.def) * V42.M13.refill)); } else this.refill(best);
        this.g.ui(best, 'buySound', 'gear');
        this.g.ui(best, 'msg', this.needsAmmo(best) ? '<small>Đã nhận thêm đạn dự trữ</small>' : '<small>Đã đầy đạn</small>', 1.4);
      }
    }
  }
  /** Hòm đạn người này còn nhặt được, để vẽ lên bản đồ nhỏ. Chỉ người thường còn sống: quái vật và Hero không dùng súng. */
  cratesFor(c: Character) { return c.alive && this.isHuman(c) && this.rules.combat ? this.rules.supplies.filter((x) => this.rules.canTake(c.id, x.id)) : []; }
  needsAmmo(c: Character) { return [c.slots.primary, c.slots.secondary].some((w) => !!w && isGun(w.def) && (w.reserve < fullReserve(w.def) || (!flag('M13') && w.mag < w.def.mag))); }

  // ───────── Mạng (mục 8: máy chủ quyết định, máy khách nhận ảnh chụp) ─────────

  /** Phần đầu gửi mọi lần; danh sách 16 chỗ và hộp đạn chỉ gửi khi đổi. */
  net(force = false): InfNet {
    const r = this.rules;
    const h = [r.phase, r.round, r2(r.timeLeft), r2(r.time), r.infectedCount, r2(r.offerUntil), r.winner ?? 0, r.roundWins.human, r.roundWins.zombie, r.roundWins.draw, r.mvp ?? 0, r.heroOpened ? 1 : 0, r.wave, infectionVersion(), balanceFlags().join(','), r2(r.cutSeconds), r.stalled ? 1 : 0];
    const out: InfNet = { h }, rows: unknown[][] = [];
    for (const x of r.all()) {
      const row = [x.id, ROLES.indexOf(x.role), x.boss ? 1 : 0, x.cls, x.nextCls, x.hero ?? 0, x.level, x.infections, x.serum ? 1 : 0, x.offer ? 1 : 0, r2(x.respawnAt), r2(x.readyE), r2(x.readyQ), r2(x.activeE), r2(x.activeQ), x.score, x.roundScore,
        x.stats.infected, x.stats.zombieKills, x.stats.permanent, x.stats.survived, x.stats.heroTimes, x.stats.ammo, r2(x.turnUntil),
        r2(x.brokenUntil), r2(x.revealUntil), x.hops, r2(x.regenAt), r2(x.markUntil), x.markBy, x.markHits, r2(x.immuneUntil), Math.round(x.damageLeft), r2(x.hasteUntil), x.solo ? 1 : 0, x.tookWave];
      const key = JSON.stringify(row);
      if (key !== this.netCache.get(x.id) || force) { this.netCache.set(x.id, key); rows.push(row); }
    }
    if (rows.length) out.s = rows;
    const b = r.supplies.map((x) => [x.id, x.x, x.y, x.z, r2(x.until)]), bk = JSON.stringify(b);
    if (bk !== this.netBoxes || force) { this.netBoxes = bk; out.b = b; }
    if (this.orbs.length || this.netOrbs || force) { this.netOrbs = this.orbs.length > 0; out.o = this.orbs.map((o) => [o.id, o.kind === 'impulse' ? 1 : 0, o.by, r2(o.x), r2(o.y), r2(o.z), r2(o.boom), r2(o.vx), r2(o.vy), r2(o.vz)]); }
    const m = this.mists.map((x) => [x.id, r2(x.x), r2(x.y), r2(x.z), r2(x.end)]), mk = JSON.stringify(m);
    if (mk !== this.netMists || force) { this.netMists = mk; out.m = m; }
    const a = this.g.chars.flatMap((c) => { const st = this.holding(c); return st ? [[c.id, st === 'on' ? (this.throwPower(c) < THROW.both ? 3 : 2) : 1, r2(this.aim.get(c.id)!.at)]] : []; }), ak = JSON.stringify(a);
    if (ak !== this.netHolds || force) { this.netHolds = ak; out.a = a; }
    return out;
  }

  applyNet(n: InfNet | undefined) {
    if (!n || !Array.isArray(n.h)) return;
    const r = this.rules, h = n.h as any[];
    r.phase = h[0]; r.round = h[1]; r.timeLeft = h[2]; r.time = h[3]; r.infectedCount = h[4]; r.offerUntil = h[5];
    r.winner = (h[6] || null) as RoundWinner | null;
    r.roundWins = { human: h[7], zombie: h[8], draw: h[9] };
    r.mvp = h[10] || null;
    r.heroOpened = !!h[11];
    r.wave = h[12] ?? 0;
    if (h[13]) setInfectionVersion(h[13] as InfVersion);   // chơi theo bản luật của chủ phòng
    setBalance(String(h[14] ?? '').split(','));
    r.cutSeconds = h[15] ?? 0; r.stalled = !!h[16];
    if (n.o) this.orbs = n.o.map(([id, kind, by, x, y, z, boom, vx, vy, vz]) => ({ id, kind: kind ? 'impulse' : 'parasite', by, x, y, z, boom, vx, vy, vz, went: 0, on: null, ox: 0, oy: 0, oz: 0 }));
    if (n.m) {
      const had = new Set(this.mists.map((x) => x.id));
      this.mists = n.m.map(([id, x, y, z, end]) => ({ id, x, y, z, end }));
      for (const x of this.mists) if (!had.has(x.id)) this.spawnMist(x);
    }
    if (n.b) r.supplies = n.b.map(([id, x, y, z, until]) => ({ id, x, y, z, until }));
    for (const a of (n.s ?? []) as any[][]) {
      const s = r.slots.get(a[0]);
      if (!s) continue;
      if (ROLES[a[1]] === 'hero' && s.role !== 'hero') this.formedAt.set(s.id, this.g.time);
      s.role = ROLES[a[1]]; s.boss = !!a[2]; s.cls = a[3] as ZombieId; s.nextCls = a[4] as ZombieId; s.hero = (a[5] || null) as HeroId | null;
      [s.level, s.infections] = [a[6], a[7]];
      s.serum = !!a[8]; s.offer = !!a[9];
      [s.respawnAt, s.readyE, s.readyQ, s.activeE, s.activeQ, s.score, s.roundScore] = a.slice(10, 17);
      [s.stats.infected, s.stats.zombieKills, s.stats.permanent, s.stats.survived, s.stats.heroTimes, s.stats.ammo] = a.slice(17, 23);
      s.turnUntil = a[23] ?? 0;
      [s.brokenUntil, s.revealUntil, s.hops, s.regenAt, s.markUntil, s.markBy, s.markHits, s.immuneUntil, s.damageLeft] = a.slice(24, 33);
      s.hasteUntil = a[33] ?? 0; s.solo = !!a[34]; s.tookWave = a[35] ?? 0;
      const c = this.char(s.id);
      if (c) {
        c.team = r.isZombieSide(s) ? 'orange' : 'blue';
        this.fitBody(c);
      }
    }
    if (n.a) {
      this.netHold = new Map(n.a.map(([id, st, at]) => [id, { st: st >= 2 ? 'on' : 'held', at, up: true, want: false, power: st === 3 ? THROW.near : THROW.far }]));
      const me = this.g.player?.id;   // người chơi máy này tự tính theo phím của mình cho kịp tay (aimInput)
      for (const id of [...this.aim.keys()]) if (id !== me && !this.netHold.has(id)) this.aim.delete(id);
      for (const [id, h] of this.netHold) if (id !== me) this.aim.set(id, h);
    }
    for (const [id, h] of this.aim) { const c = this.char(id); if (h.st !== 'off' && h.st !== 'sent' && (!c || !this.mayHold(c))) this.aim.delete(id); }
  }
}
/** Có song sắt giữa hai điểm: đạn lọt qua nhưng vuốt và kiếm thì không. */
function barred(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, len = Math.hypot(x, y, z);
  return len > 1e-6 && GRILLES.some((g) => rayAABB(a, { x: x / len, y: y / len, z: z / len }, { ...g, kind: 'wall' }, len) >= 0);
}
/** Giữa hai nhát, dành 55% thời gian cho cú vung hết đà và thu tay, phần sau để lấy đà nhát kế. */
export const swingStart = (hits: readonly number[], i: number) => i ? hits[i - 1] + (hits[i] - hits[i - 1]) * 0.55 : 0;
/** Khung hoạt ảnh của một đòn đã vung `el` giây; đòn nhiều nhát là nhiều lần vung nối nhau, đổi tay từng nhát. `n` lẻ: bắt đầu tay phải. */
function swingPose(el: number, hits: number[], dur: number, heavy: boolean, n: number): SwingPose | null {
  if (el < 0 || el >= dur) return null;
  if (hits.length === 1) return { k: el / dur, hit: hits[0] / dur, heavy, arm: n % 2 ? 'R' : 'L' };
  let i = 0;
  while (i < hits.length - 1 && el >= swingStart(hits, i + 1)) i++;
  const from = swingStart(hits, i), to = i < hits.length - 1 ? swingStart(hits, i + 1) : dur, at = hits[i];
  // Giữ thời gian tuyến tính cả sau khi trúng để phần vung tiếp khớp vệt nhìn từ ngoài.
  return { k: (el - from) / (to - from), hit: (at - from) / (to - from), heavy, arm: (n + i) % 2 ? 'R' : 'L', step: i };
}
