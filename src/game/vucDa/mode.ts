import type { Vector3 } from 'three';
import { blockedAt, lineOfSight, raycastWorld, STEP_HEIGHT, supportBelow, type AABB } from '../../world/collision';
import { mapCaveGates, mapDoors, mapPropBoxes } from '../../world/kheVong/data';
import { CAVE, CAVES, cavesOf, crosses, followOf, inJoint, inRoom, jointShift, LINK, marks, overHole, railAt, RAIL_YARD, room, ROOMS, setCaveGate, setDoor, setPropBox, toRoom, toWorld, type Cave, type Door, type PropBox } from '../../world/kheVong/layout';
import type { NavGrid } from '../../world/nav';
import type { InputSource } from '../../net/netInput';
import { magOf, newWeapon, type Character, type WeaponState } from '../character';
import { pickBotGun } from '../botGuns';
import { WEAPONS, type GrenadeId, type Slot as GunSlot, type WeaponDef, type WeaponId } from '../weapons';
import { Beast } from './beast';
import { homeOf } from './bossHome';
import { BOT, VucDaBots } from './bots';
import { BODY, BOSSES, BOSS_RULES, BOT_POOL, BOTS, dodge, isTier, LOADOUT, MOB_KINDS, MOBS, pveMul, RULES, SIDE, SPOTS, squad, TASKS, TIERS, type MobKind, type Tier } from './config';
import { DEVICE_ACTS, DEVICE_STATES, LOOKS, stands, type Device, type DeviceLook } from './devices';
import { ACTS } from './mobActs';
import { lineUp, MOB_STATES, Mobs, part, rayUnit, type Mob, type Unit } from './mobs';
import { mainOf } from './moves';
import { isLock } from './puzzles';
import { GIFT_IDS, GIFTS, keyed, might, offers, OLD_IDS, redraw, SKILL_MAX, tierAt, TIER_ORDER } from './an';
import { COUNTED, Gifts, noGift, type Field, type GiftState, type Shield } from './relics';
import { ForgeGuns } from './forgeGuns';
import { isElite, nadeDamage, noScore, PHASE_ADDS, PHASE_MORE, planGroups, points, squadAt, WAVES, type Score, type Squad } from './rules';
import { bossHpAt, damageAt, FLOORS, half, mobHpAt, newRun, fullTiers, Rng, sealGun, sealHp, sealMag, sealReserve, shuffle, wavesAt, YARDS, type Run, type RunStatus } from './run';
import { LADDER_DOWN, REST, restSpot, seatsFor } from './rest';
import { landing } from './chopperPath';
import { opening } from './opening';
import { SideQuest } from './side';
import type { Side } from './sideTypes';
import { dist, fwd, inside, strikes, type Shape, type Strike } from './strikes';
import { BOSS_IDS, type BossKind } from './zodiac';

/** Chỗ dựa của chế độ vào Game (Game thoả sẵn). Test và bộ chạy thử không cần trình duyệt chỉ dựng đúng từng này. */
export interface VucHost {
  time: number; boxes: AABB[]; nav: NavGrid; chars: Character[];
  tryFire(c: Character, press: boolean): void;
  throwFor(c: Character, strength?: number): void;
  switchWeapon(c: Character, slot: GunSlot): void;
  startReload(c: Character): void;
  emit(e: Record<string, unknown> & { t: string }): void;
  /** Máy này báo trúng cho người bắn (dấu X, số máu) và báo hướng bị đánh. */
  vucHit(att: Character, weak: boolean, killed: boolean, dmg: number, impact?: VucImpact): void;
  vucHurt(c: Character, x: number, z: number): void;
}

/**
 * prep: chuẩn bị; wave, gap: hiệp và nghỉ giữa hiệp; station: trạm nghỉ trước boss; boss; slain: phim boss gục;
 * hint: điềm báo boss kế; gift: chọn ấn; march: cả đội đi bộ qua cổng sang sân kế; victory, defeat: màn kết; over: hết lượt.
 */
export type Phase = 'prep' | 'wave' | 'gap' | 'station' | 'boss' | 'slain' | 'hint' | 'gift' | 'march' | 'victory' | 'defeat' | 'over';
const PHASES: Phase[] = ['prep', 'wave', 'gap', 'station', 'boss', 'slain', 'hint', 'gift', 'march', 'victory', 'defeat', 'over'];
export interface Use { kind: 'revive' | 'machine' | 'ammo' | 'side'; id: number; held: number; need: number; label: string }
/** Việc của hiệp: use giữ F ở máy; circle đứng giữ vòng; guard bảo vệ vòng (dừng khi có quái trong vòng); clear dọn sân rồi mở chốt; cart đẩy toa. `got` / `need`: giây hoặc mét. */
export interface Task { kind: 'use' | 'circle' | 'guard' | 'clear' | 'cart'; name: string; x: number; y: number; z: number; r: number; got: number; need: number; /** Đang có người đứng giữ / quái tràn vào. */ on: boolean; foe: boolean }
export interface Slot {
  id: number; name: string; state: 'up' | 'down' | 'out'; bleed: number;
  /** Bảo vệ sau khi được cứu; miễn sát thương ngắn và miễn đẩy kéo sau đòn boss; chậm, mờ, dính phấn tới lúc này; miễn ba thứ đó tới lúc này. */
  guard: number; big: number; cc: number; slow: number; grey: number; scent: number; clean: number;
  use: Use | null; /** Đang tự băng bó tới lúc này. */ heal: { until: number } | null; kits: number;
  /** Ấn mới lấy gần nhất; bộ đếm của từng ấn đang có; ô đã chốt ở màn chọn ấn (−1: chưa). */ gift: string | null; g: Record<string, GiftState>; pick: number;
  /** Mọi ấn đang có; ấn bấm phím nhiều nhất 4 (xem `keyed`), ấn tự chạy không giới hạn. */ took: string[];
  /** Bốn ấn đang mời riêng người này. */ offer: string[];
  shield: Shield; haste: { mul: number; until: number }; /** Sát thương quái đã ăn trong giây này. */ recent: { at: number; sum: number };
  ready: boolean; score: Score;
  /** `relic`: đang dùng súng tạo tác làm súng chính (khẩu `primary` cất đi); không có ấn súng thì luôn sai. */
  gun: { primary: WeaponId; secondary: WeaponId; relic: boolean }; ammoAt: number[]; dryAt: number; dryNext: number;
  hit: { src: string; at: number } | null; task: string; seen: number; safe: { x: number; y: number; z: number };
  tally: { steps: number; rescue: number; cuts: number; core: number };
}
/** Sự kiện chỉ để trình diễn (mọi máy). */
export type VucFx = { k: string } & Record<string, any>;
/** Riêng cho HUD của người bắn. Không dùng để tính hệ số sát thương. */
export interface VucImpact { x: number; y: number; z: number; head: boolean; rank: 'mob' | 'elite' | 'boss'; /** Trúng chỗ bọc giáp của boss. */ dull?: boolean }
export interface UnitRef { kind: 'mob' | 'boss' | 'device' | 'barrier' | 'side'; id: number; part: string; t: number; impact?: VucImpact }
/** Vách quái dựng: chặn đạn của đội tới hết giờ hoặc tới khi con dựng nó chết. */
export interface Barrier { id: number; x: number; z: number; yaw: number; w: number; h: number; until: number; owner: number; look: string }
export interface Guardian { state: 'none' | 'due' | 'out' | 'away' | 'dead'; hp: number; max: number; id: number; called: boolean }
interface Pending { kind: MobKind; x: number; z: number; at: number; summoned: boolean; old?: Pick<Mob, 'hp' | 'max' | 'id' | 'called'> }
/** Bản lưu giữa trận; `v` đổi khi cấu trúc đổi, bản khác số không nạp. */
export interface Snapshot { v: number; run: Run; tier: Tier; [k: string]: any }
export const SNAP_VERSION = 3;
/**
 * Cả đội đi bộ từ sân `from` sang sân `to`. `step` 0: cổng ra đang mở; hai sân khác khe thì cả đội vào hầm nối, 1: cổng sau lưng hạ xuống,
 * rồi 2: cổng trước mở, đội đang ở hầm giống hệt đầu khe sau. `then`: tới nơi thì vào tầng mới hay nghỉ trước boss.
 */
export interface March { from: number; to: number; then: 'floor' | 'station'; step: 0 | 1 | 2; at: number }
/** Chờ cổng sau lưng khép hẳn rồi mới mở cổng trước (giây). */
const SEAL = 2.2;

const STATES = ['up', 'down', 'out'] as const;
const PULSE: Partial<Record<BossKind, number>> = { suu: 3.2, mui: 3, dau: 3.2, hac_long_dia_tam: 7 };
/** Quãng đi bộ từ chỗ đứng qua hết các mốc (findPath không kèm điểm xuất phát). */
const pathLen = (from: { x: number; z: number }, path: { x: number; z: number }[]) => path.reduce((n, q, i) => n + dist(q, i ? path[i - 1] : from), 0);
const LAIRS = new Map(ROOMS.map((r) => [r.id, cavesOf(r.id)]));
/** Hộp va chạm của quái còn trong hang: như của người nhưng không có lưới chắn miệng hang; tính một lần cho mỗi bản đồ. */
const lairBoxesOf = new WeakMap<AABB[], AABB[]>();
function lairBoxes(boxes: AABB[], gates: AABB[]): AABB[] {
  let l = lairBoxesOf.get(boxes);
  if (!l) { const cut = new Set(gates); lairBoxesOf.set(boxes, l = boxes.filter((b) => !cut.has(b))); blockedAt(l, 0, 0, 0, 0.1, 0.1); }   // hỏi thử một lần: dựng sẵn lưới tra, khỏi khựng lúc quái đầu tiên ra
  return l;
}
const r1 = (v: number) => Math.round(v * 10) / 10, r2 = (v: number) => Math.round(v * 100) / 100;
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));

/**
 * Bộ điều khiển một lượt Vượt ải 12 tầng (KheVong_23.md mục 1–6). Máy chủ phòng chạy toàn bộ luật ở đây;
 * máy khách giữ cùng lớp này nhưng chỉ chép ảnh chụp trạng thái (applyNet) để HUD và hình đọc chung một nguồn.
 */
export class VucDaMode {
  run: Run;
  phase: Phase = 'prep';
  /** Tầng 1…12 và sân đang đứng (mã trong layout.ts). */ floor = 1; stage = 1; wave = 0; until = 0;
  won = false;
  /** Lượt khép lại vì sao; '' khi còn chơi. */ ended: '' | 'failed' | 'cleared' | 'suspended' = '';
  readonly mobs = new Mobs(this);
  readonly gifts = new Gifts(this);
  /** Luật bắn của năm súng lò rèn. */ readonly forge = new ForgeGuns(this);
  strikes: Strike[] = [];
  boss: Beast | null = null;
  devices: Device[] = [];
  barriers: Barrier[] = [];
  fields: Field[] = [];
  /** Bóng dụ của Chuông Ảo Ảnh. */ decoy: { x: number; z: number; until: number; c: number } | null = null;
  /** Thùng đạn Hộ vệ làm rơi. */ crate: { x: number; y: number; z: number; until: number; taken: number[] } | null = null;
  readonly slots = new Map<number, Slot>();
  task: Task | null = null;
  /** Việc riêng của sân đang đánh (sideTypes.ts); null: ngoài hiệp. */ side: Side | null = null;
  /** Luật của việc riêng (side.ts). */ readonly quest = new SideQuest(this);
  /** Toa hàng trên vòng ray (chỉ sân 13): chỗ, hướng (0 là về −Z), số mét đã lăn. */
  cart: { x: number; z: number; yaw: number; went: number; moving: boolean } | null = null;
  guardian: Guardian = { state: 'none', hp: 0, max: 0, id: 0, called: false };
  /** Giây báo sớm thêm cho nhóm quái kế (Đồng Xu Đổi Đạn). */ early = 0;
  /** Mức nước nhà bơm 1 → 0 (chỉ để vẽ). */ water = 1; waterWant = 1;
  /** Giây đóng băng còn lại sau khi nạp lượt đã lưu. */ thaw = 0;
  bots: VucDaBots;
  onFx: (e: VucFx) => void = () => {};
  /** Ghi lượt xuống ổ của máy chủ phòng; false: ghi hỏng, trận đi tiếp. */
  onSave: (run: Run, snap: Snapshot | null) => boolean = () => true;
  /** Lệnh chuột giữa của người thật: bot nghe theo trong 8 giây. */
  order: { by: number; kind: 'attack' | 'use' | 'revive' | 'go'; id: number; x: number; z: number; y: number; until: number; taken: number } | null = null;
  defeatInfo: { name: string; tip: string } | null = null;
  readonly stats = { mobStuck: 0, skipped: 0, spawned: 0, cuts: 0, crates: 0, used: {} as Record<string, number>, opened: {} as Record<string, number>, misses: {} as Record<string, number>, downs: {} as Record<string, number>, hits: {} as Record<string, number>, rescues: 0, dry: 0, falls: 0, botStuck: 0, times: [] as { s: string; t: number }[], logs: [] as string[] };
  private groups: MobKind[][] = [];
  private pendingMobs: Pending[] = [];
  /** Lúc hang rảnh lại sau nhóm vừa ra: hai nhóm không chồng nhau trong một hang. */
  private lairFree = new Map<Cave, number>();
  private nextGroup = 0; private addsAt = 0; private waveKills = 0;
  private strikeId = 1; private deviceId = 1; private extraId = 1;
  private doors: Door[]; private gates: AABB[]; private props: PropBox[];
  /** Hộp va chạm cho quái còn trong hang (không có lưới chắn miệng). */
  readonly lairBoxes: AABB[];
  /** Lưới đi lại của người và bot: như host.nav, nhưng trong hang và sát miệng hang coi như không có chỗ đứng. */
  readonly ground: NavGrid;
  /** Đang đi sang sân kế. */ march: March | null = null;
  private rng: Rng;
  private shelter: { stage: number; list: { x: number; z: number }[] } | null = null;
  private bossGone = false; private phaseAt = 0;
  /** Lệch giữa đồng hồ của lượt và đồng hồ của máy: lượt nạp lại chạy tiếp đúng giờ cũ. */
  private skew = 0;

  constructor(readonly host: VucHost, public tier: Tier, readonly seed: number, readonly client = false) {
    this.run = newRun(seed, tier);
    this.rng = new Rng(seed);
    this.stage = YARDS[this.kind].waves;
    this.doors = mapDoors(host.boxes);
    this.gates = mapCaveGates(host.boxes);
    this.props = mapPropBoxes(host.boxes);
    this.lairBoxes = lairBoxes(host.boxes, this.gates);
    for (const g of this.gates) setCaveGate(g, true);   // lưới đi lại đã dựng lúc lưới chắn còn hạ, nên quái vẫn có đường từ hang ra
    for (const p of this.props) setPropBox(p, p.mark === 'A');   // máy của bản cũ không còn: chỉ thùng đạn chặn người
    this.setDoors();
    const nav = host.nav, open = (x: number, z: number, y?: number) => !this.caveAt(x, z, RULES.lair.near) && nav.isFree(x, z, y);
    this.ground = Object.assign(Object.create(nav) as NavGrid, {
      isFree: open, findPath: ((...a) => nav.findPath(...a)) as NavGrid['findPath'],
      walkable: ((ax, az, bx, bz, ay, by) => !this.caveAt(bx, bz, RULES.lair.near) && nav.walkable(ax, az, bx, bz, ay, by)) as NavGrid['walkable'],
    });
    this.bots = new VucDaBots(this);
  }
  /** Rời chế độ: hạ lưới chắn miệng hang, trả bản đồ như lúc mới dựng. */
  dispose() { for (const g of this.gates) setCaveGate(g, false); for (const p of this.props) setPropBox(p, true); for (const c of this.host.chars) c.slip = c.reloadMul = 1; }

  /** Nhảy thẳng tới một tầng với một boss chọn trước (bộ đo cân bằng, ảnh chụp, kiểm thử). */
  jump(floor: number, kind: BossKind = this.run.order[floor - 1], to: 'prep' | 'boss' = 'prep') {
    const o = this.run.order, i = o.indexOf(kind);
    [o[floor - 1], o[i]] = [o[i], o[floor - 1]];
    this.run.seals = floor - 1; this.boss = null; this.openEnd = -1; this.firstDue = false;
    this.enterFloor(floor);
    if (to === 'prep') { this.setPhase('prep', 1); return; }
    this.moveTo(YARDS[kind].boss); this.startStation(); this.startBoss();
  }

  // ───────────────────────── Hỏi trạng thái ─────────────────────────

  get time() { return this.host.time + this.skew + this.lag; }
  /** Chỉ lúc vẽ: lùi về giữa hai nhịp luật (between.ts); ngoài lúc vẽ luôn bằng 0. */ lag = 0;
  rand = () => this.rng.next();
  shuffled = <T>(l: readonly T[]) => shuffle(l, this.rand);
  shuffledIf = <T>(on: boolean, l: readonly T[]) => (on ? this.shuffled(l) : [...l]);
  /** Con giáp trấn tầng đang đánh. */
  get kind(): BossKind { return this.run.order[this.floor - 1]; }
  /** Tên tầng: sân của boss. */
  get yardName() { return BOSSES[this.kind].yard; }
  get waves() { return wavesAt(this.floor); }
  get squadNow(): Squad { return squadAt(WAVES[this.wave], this.floor, undefined, undefined, this.swarm); }
  /** Số quái con thêm vào mỗi đợt theo độ khó. */ private get swarm() { return TIERS[this.tier].swarm; }
  /** Máu tối đa gốc của cả đội, chưa tính ấn riêng của ai; trần sát thương một đòn tính theo số này. */
  get maxHp() { return sealHp(this.run.seals); }
  /** Máu tối đa của một người. */
  hpMax(c: Character) { return this.gifts.maxHp(this.slot(c), this.maxHp); }
  get frozen() { return this.thaw > 0; }
  get caves(): readonly Cave[] { return LAIRS.get(this.stage) ?? []; }
  /** Hang chứa điểm này (từ mặt vách trở vào; `pad` nới ra mọi phía); null: đang ở ngoài sân. */
  caveAt(x: number, z: number, pad = 0): Cave | null {
    const r = room(this.stage);
    if (Math.abs(x - r.cx) < r.width / 2 - pad) return null;   // hầu hết câu hỏi dừng ở đây
    for (const c of this.caves) if (c.side * (x - r.cx) > 0 && Math.abs(z - c.z) < CAVE.width / 2 + pad) return c;
    return null;
  }
  /** Vách đá là hộp vô hình với đạn và tầm nhìn: điểm `b` nằm trong hang thì đường từ `a` phải lọt đúng miệng hang. */
  throughMouth(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
    const c = this.caveAt(b.x, b.z);
    if (!c || (a.x - c.wall) * c.side >= 0) return true;
    const k = (c.wall - a.x) / (b.x - a.x), z = a.z + (b.z - a.z) * k;
    return z > c.minZ && z < c.maxZ && a.y + (b.y - a.y) * k < CAVE.height;
  }
  char(id: number): Character | null { return this.host.chars.find((c) => c.id === id) ?? null; }
  slot(c: Character): Slot {
    let s = this.slots.get(c.id);
    const who = s ? undefined : BOTS.find((b) => b.name === c.name);
    if (!s) this.slots.set(c.id, s = {
      id: c.id, name: c.name, state: 'up', bleed: 0, guard: 0, big: 0, cc: 0, slow: 0, grey: 0, scent: 0, clean: 0, use: null, heal: null, kits: 1, gift: null, g: {}, pick: -1, took: [], offer: [], shield: { hp: 0, until: 0 }, haste: { mul: 1, until: 0 }, recent: { at: 0, sum: 0 }, ready: false, score: noScore(),
      gun: { primary: who ? who.gun ?? pickBotGun(BOT_POOL, this.rand) : LOADOUT.primary, secondary: LOADOUT.secondary, relic: false }, ammoAt: this.freshAmmo(), dryAt: 0, dryNext: 0, hit: null, task: '', seen: 0, safe: { x: c.pos.x, y: 0, z: c.pos.z }, tally: { steps: 0, rescue: 0, cuts: 0, core: 0 },
    });
    return s;
  }
  standing(c: Character) { return c.alive && this.slot(c).state === 'up'; }
  /** Những người còn đứng. */
  up() { return this.host.chars.filter((c) => this.standing(c)); }
  /** Bot đóng vai người thật khi đo độ khó (−1: không có). */
  standIn = -1;
  isPerson(c: Character) { return c.human || c.id === this.standIn; }
  /** Người thật còn đứng. */
  people() { return this.up().filter((c) => this.isPerson(c)); }
  /** Điểm (x, y) của sân đang đứng → thế giới. */
  spot(x: number, y: number) { const p = toWorld(this.stage, x, y); return { x: p.x, z: p.z }; }
  midYard() { const r = room(this.stage); return this.spot(r.width / 2, r.depth / 2); }
  /**
   * Chỗ trống thật cho một thân người / quái: lưới đi lại trống và thân không chạm hộp nào cao hơn một bậc.
   * Mọi chỗ đẩy, kéo phải hỏi hàm này: lún vào tường dài dù 1 cm thì bộ va chạm gỡ ra ở đầu tường, cách hang cả trăm mét.
   */
  fits(x: number, y: number, z: number) { return this.ground.isFree(x, z, y) && !blockedAt(this.host.boxes, x, y + STEP_HEIGHT, z, BODY.radius, BODY.height - STEP_HEIGHT); }
  /** Như `fits`, cho quái còn trong hang: lòng hang và miệng hang đều đứng được. */
  fitsLair(x: number, y: number, z: number) { return this.host.nav.isFree(x, z, y) && !blockedAt(this.lairBoxes, x, y + STEP_HEIGHT, z, BODY.radius, BODY.height - STEP_HEIGHT); }
  /** Độ cao mặt sàn / dốc / bệ thấp tại một điểm. */
  floorAt(x: number, z: number) { return Math.max(0, supportBelow(this.host.boxes, x, 1.3, z, 0.25, 3)); }
  /** Phim mở màn chạy tới lúc này (theo giờ trận). */ private openEnd = -1; /** Phim xếp cho bấy nhiêu người (có người rời phòng giữa phim cũng không xếp lại). */ openN = 1;
  /** Giây của phim mở màn: trực thăng thả đội xuống sân đầu; −1: không chiếu. */
  get openT() { return this.phase === 'prep' && this.openEnd > this.time ? opening(this.openN).secs - (this.openEnd - this.time) : -1; }
  /** Đang chiếu phim (mở màn, boss ra mắt, boss gục): không ai cử động. */
  get scene() { return this.openT >= 0 || this.phase === 'slain' || (this.phase === 'boss' && this.boss?.state === 'intro'); }
  /** Đang được mở cửa hàng súng. */
  get shopping() { return this.phase === 'prep' || this.phase === 'station' || this.phase === 'hint' || this.phase === 'gift'; }
  /** Đang chọn ấn lúc mở màn, trước ải 1. */
  get firstPick() { return this.phase === 'gift' && this.run.seals === 0; }
  /** Lần chọn ấn đang mở: 0 là lúc mở màn, còn lại là số ải vừa qua. */
  get pickNo() { return this.firstPick ? 0 : this.floor; }
  /** Mỗi người đã lấy bao nhiêu ấn. */
  get picks() { return Math.max(0, ...[...this.slots.values()].map((s) => s.took.length)); }
  get fighting() { return this.phase === 'wave' || this.phase === 'boss' || this.phase === 'gap'; }
  get left() { return Math.max(0, this.until - this.time); }
  get enemies() { return this.client ? this.netEnemies : this.mobs.list.length + this.pendingMobs.length + this.groups.reduce((n, g) => n + g.length, 0) + (this.phase === 'wave' && this.wave === RULES.elite.wave - 1 && (this.guardian.state === 'none' || this.guardian.state === 'due') ? 1 : 0); }
  /** Sân kế sẽ dùng (để dựng hình trước khi đội tới). */
  get nextStage(): number | null { if (this.march) return this.march.to; if (this.phase === 'hint' || (this.phase === 'gift' && !this.firstPick)) return YARDS[this.run.order[this.floor]]?.waves ?? null; const y = YARDS[this.kind]; return this.stage === y.waves && y.boss !== y.waves ? y.boss : null; }
  /** Sức đội đang có từ ấn (phần công, phần thủ trung bình mỗi người). */
  get might() { return might(this.host.chars.map((c) => this.slot(c))); }
  /** Cứ `every` tầng đã qua được một. */
  per(every: number) { return Math.floor((this.floor - 1) / every); }
  /** Súng tạo tác (lò rèn) của người này, mang thêm bên cạnh súng chính; null: chưa có ấn súng. */
  forged(s: Slot): WeaponId | null { return (s.took.find((id) => GIFTS[id]?.set === 'forge') as WeaponId | undefined) ?? null; }
  bossHp() { return half(bossHpAt(this.floor, TIERS[this.tier].hp) * TIERS[this.tier].boss * (RULES.tune[this.kind]?.bossHp ?? 1) * (1 + RULES.foe.bossHp * this.might.attack)); }
  mobHp(kind: MobKind) { return isElite(kind) ? half(RULES.elite.hp * this.bossHp()) : half((this.boss ? RULES.spawn.weak.hp : 1) * MOBS[kind].hp * (RULES.tune[MOBS[kind].boss]?.hp ?? 1) * mobHpAt(this.floor) * TIERS[this.tier].hp * TIERS[this.tier].mob * (1 + RULES.foe.mobHp * this.might.attack)); }
  /** Hệ số sát thương của mọi địch ở tầng này, trước độ khó: theo tầng và theo sức thủ của đội. */
  get foeDmg() { return damageAt(this.floor) * (1 + RULES.foe.hit * (this.floor - 1)) * (1 + RULES.foe.dmg * this.might.guard); }
  get foeSpeed() { return 1 + RULES.foe.speed * (this.floor - 1); }
  /** Giây nghỉ giữa hai đòn của địch theo độ khó. */
  pause(secs: number) { return secs * TIERS[this.tier].pace; }
  /** Sát thương của một con quái ở tầng này, trước độ khó. */
  mobDmg(o: Mob) { return MOBS[o.kind].dmg * this.foeDmg; }
  log(s: string) { if (this.stats.logs.length < 200) this.stats.logs.push(`[${this.time.toFixed(1)} s] tầng ${this.floor} ${this.kind} ${s}`); }
  fx(e: VucFx) { this.onFx(e); if (!this.client) this.host.emit({ t: 'vuc', ev: e }); }
  private setPhase(p: Phase, secs = 0) {
    this.stats.times.push({ s: `${this.floor}:${this.kind}:${this.phase}${this.phase === 'wave' ? this.wave + 1 : ''}`, t: +(this.time - this.phaseAt).toFixed(1) });
    this.phaseAt = this.time; this.phase = p; this.until = this.time + secs;
    for (const s of this.slots.values()) s.ready = false;
    this.fx({ k: 'state', p, s: this.stage, f: this.floor, w: this.wave });
  }

  // ───────────────────────── Vòng đời lượt ─────────────────────────

  /** Chưa mời ấn mở màn: phim xong là mời ngay. */ private firstDue = false;
  /** Bắt đầu lượt leo mới từ tầng 1: hết phim là chọn ấn đầu tiên, chọn xong mới tới lúc chuẩn bị. `film`: chiếu phim mở màn, đội đứng sẵn ở chỗ đáp dưới máy bay. */
  begin(film = false) {
    this.phaseAt = this.time;
    for (const c of this.host.chars) { c.prepareRound('defend', false); this.slot(c); }
    this.enterFloor(1);
    const team = this.host.chars, secs = film ? opening(this.openN = team.length).secs : 0;
    if (film) { team.forEach((c, i) => { const p = landing(i, team.length); this.place(c, { ...p, y: this.floorAt(p.x, p.z) }); }); this.openEnd = this.time + secs; }
    this.firstDue = true;
    if (film) this.setPhase('prep', secs); else this.firstGift();
  }
  /** Mời ấn lúc mở màn; mốc theo mức chơi. */
  private firstGift() {
    this.firstDue = false;
    this.host.chars.forEach((c, i) => { const s = this.slot(c); s.pick = -1; s.offer = offers(this.run, 0, i, s.took); });
    this.setPhase('gift', RULES.gift);
  }
  /** `walked`: đội đã tự đi tới sân, chỉ hồi đầy chứ không xếp lại chỗ. */
  private enterFloor(floor: number, walked = false) {
    this.floor = floor; this.wave = 0; this.gifts.floorStart();
    this.guardian = { state: 'none', hp: 0, max: 0, id: 0, called: false };
    if (walked) for (const c of this.host.chars) this.refill(c); else this.moveTo(YARDS[this.kind].waves);
    if (this.stage === RAIL_YARD) this.cart = { ...railAt(0), went: 0, moving: false };
    this.water = this.waterWant = 1;
  }
  /** Đưa cả đội sang một sân: về chỗ xuất phát, hồi đầy. */
  private moveTo(stage: number) {
    this.stage = stage; this.march = null; this.setDoors(); this.clearField(); this.devices = []; this.cart = null; this.task = null;
    const spots = marks(stage, 'P');
    this.host.chars.forEach((c, i) => { this.place(c, spots[i % spots.length]); this.refill(c); });
  }

  // ───────────────────────── Đi bộ sang sân kế ─────────────────────────

  /** Mở cổng cho đội đi tiếp. Hai sân không liền nhau trên tuyến (chỉ có khi nhảy tầng để đo, thử) thì xếp thẳng sang. */
  private setOut(to: number, then: March['then']) {
    this.clearField(); this.devices = []; this.task = null; this.cart = null; this.waterWant = Math.min(this.waterWant, 0.35);
    if (followOf(this.stage) !== to) { this.moveTo(to); this.arrive(then); return; }
    for (const c of this.host.chars) { if (this.slot(c).state === 'out') this.place(c, marks(this.stage, 'P')[this.host.chars.indexOf(c) % 5]); this.refill(c); }
    this.march = { from: this.stage, to, then, step: 0, at: this.time };
    this.setDoors(); this.setPhase('march', RULES.march);
  }
  /** Cổng nào mở là do chặng đi quyết định; ngoài lúc đi thì mọi cổng đóng. */
  private setDoors() {
    const g = this.march, cross = !!g && crosses(g.from, 'exit');
    for (const d of this.doors) setDoor(d, !(g && ((d.end === 'exit' && d.stage === g.from && g.step === 0) || (d.end === 'entry' && d.stage === g.to && (!cross || g.step === 2)))));
  }
  /** Người này đã qua chặng đang đi chưa: vào hẳn hầm nối, hoặc vào hẳn sân mới. */
  past(c: Character) { const g = this.march!; return crosses(g.from, 'exit') && g.step < 2 ? inJoint(g.from, c.pos.x, c.pos.z, 1) : toRoom(g.to, c.pos.x, c.pos.z).y > 1; }
  /** Bao nhiêu người đã qua (HUD). */
  walked() { const team = this.host.chars.filter((c) => c.alive); return { in: this.march ? team.filter((c) => this.past(c)).length : 0, all: team.length }; }
  /** Chỗ bot thứ `i` đi tới trong chặng này. */
  marchSpot(i: number): { x: number; y: number; z: number } {
    const g = this.march!, r = room(g.from);
    return crosses(g.from, 'exit') && g.step < 2 ? toWorld(g.from, r.width / 2 + ((i % 3) - 1) * 2, r.depth + LINK.len - 2.2 - Math.floor(i / 3) * 2) : marks(g.to, 'P')[i % 5];
  }
  /** Chỗ mọi người phải tới, để HUD chỉ đường. */
  get marchAim() { const g = this.march; if (!g) return null; const r = room(g.step === 2 ? g.to : g.from); return toWorld(r.id, r.width / 2, g.step === 2 ? 0 : r.depth); }
  private tickMarch() {
    const g = this.march!, t = this.time, team = this.host.chars.filter((c) => c.alive);
    if (g.step === 1) {
      if (t - g.at < SEAL) return;
      const d = jointShift(g.from, g.to);
      for (const c of team) { c.pos.x += d.x; c.pos.z += d.z; c.prevPos.x += d.x; c.prevPos.z += d.z; const s = this.slot(c).safe; s.x = c.pos.x; s.y = c.pos.y; s.z = c.pos.z; }
      this.bots.reset(); this.stage = g.to; g.step = 2; g.at = t; this.until = Math.max(this.until, t + RULES.march / 2); this.setDoors();
      return;
    }
    if (g.step === 0 && !crosses(g.from, 'exit') && this.stage !== g.to && team.some((c) => this.past(c))) this.stage = g.to;
    if (t >= this.until) team.forEach((c, i) => { if (!this.past(c)) { const yaw = c.yaw; this.place(c, this.marchSpot(i)); c.yaw = yaw; } });   // hết hạn: kéo người còn sót theo đội
    if (!team.every((c) => this.past(c))) return;
    if (g.step === 0 && crosses(g.from, 'exit')) { g.step = 1; g.at = t; this.setDoors(); } else this.arrive(g.then);
  }
  private arrive(then: March['then']) {
    this.march = null; this.setDoors(); this.bots.reset();
    if (then === 'station') this.startStation(); else { this.enterFloor(this.floor + 1, true); this.setPhase('prep', RULES.arrive); }
  }
  private place(c: Character, p: { x: number; y: number; z: number }) {
    c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = 0; c.pitch = 0; c.onGround = true;
    this.slot(c).safe = { x: p.x, y: p.y, z: p.z };
  }
  /** Hồi đầy máu, đạn, túi, lựu đạn và dựng dậy. */
  private refill(c: Character) {
    const s = this.slot(c), yaw = c.yaw;
    s.state = 'up'; s.bleed = 0; s.use = null; s.heal = null; s.slow = s.grey = s.scent = s.guard = s.big = s.cc = 0; s.kits = this.gifts.kits(s); s.hit = null; s.ready = false; s.dryAt = 0; s.ammoAt = this.freshAmmo();
    c.alive = true; c.prepareRound('defend', false); c.yaw = yaw; c.health = this.hpMax(c);
    this.arm(c);
    c.grenades = Array<GrenadeId>(RULES.grenades).fill('luuNo');
    c.refreshGrenadeSlot();
    c.current = 'primary'; c.lastSlot = 'secondary';
  }
  /** Kho gốc của súng, và kho tối đa sau khi cộng ấn. */
  private baseReserve(w: WeaponState) { return w.def.mag * RULES.ammo[w.def.slot as 'primary' | 'secondary']; }
  private maxReserve(c: Character, w: WeaponState) { return half(this.baseReserve(w) * sealReserve(this.run.seals) * this.gifts.reserve(this.slot(c))); }
  /** Mọi khẩu súng trên người: súng chính đang dùng, súng chính đang cất, súng lục. */
  private guns(c: Character) { return [c.slots.primary, c.stowed, c.slots.secondary].filter((w) => !!w); }
  /** Cỡ băng theo số ấn; chạy cả ở máy khách để thanh đạn và lệnh nạp hiểu đúng băng đầy. */
  private fitMags(c: Character) { for (const w of this.guns(c)) w.cap = half(w.def.mag * sealMag(this.run.seals) * (w.def.slot === 'primary' ? this.gifts.mag(this.slot(c)) : 1)); }
  private arm(c: Character) {
    const s = this.slot(c), g = s.gun, relic = this.forged(s);
    if (relic && !c.human) g.relic = true;   // bot vào trận nào cũng cầm súng tạo tác trước
    c.slots.primary = newWeapon(relic && g.relic ? relic : g.primary); c.slots.secondary = newWeapon(g.secondary);
    c.stowed = relic ? newWeapon(g.relic ? g.primary : relic) : null;
    this.fitMags(c);
    for (const w of this.guns(c)) this.fillGun(c, w);
  }
  /** Băng đầy và đúng kho tối đa; `keep`: dự trữ đang có nhiều hơn thì giữ. */
  private fillGun(c: Character, w: WeaponState, keep = 0) { w.reserve = Math.max(keep, this.maxReserve(c, w)); w.mag = magOf(w); }
  /** Bấm 1 khi đang cầm súng chính: đổi qua lại giữa súng thường và súng tạo tác (người dùng 2026-12-31). false: không đổi được. */
  swapGun(c: Character): boolean {
    if (!c.swapPrimary(this.host.time)) return false;
    const s = this.slot(c);
    s.gun.relic = !!c.slots.primary!.def.forge;
    for (const g of Object.values(s.g)) g.re = 0;   // nạp dở khẩu kia rồi đổi súng không tính là vừa nạp xong
    return true;
  }
  /** Dọn quái, vùng sát thương, vách, boss và quyền thao tác. */
  private clearField() {
    this.forge.clear(); this.mobs.clear(); this.strikes = []; this.groups = []; this.pendingMobs = []; this.lairFree.clear(); this.barriers = []; this.fields = []; this.decoy = null; this.crate = null; this.boss = null; this.bossGone = false; this.order = null;
    for (const s of this.slots.values()) s.use = null;
    this.quest.clear();
    this.bots.reset();
  }
  private startWave(i: number) {
    this.wave = i; this.waveKills = 0;
    this.groups = planGroups(this.kind, this.squadNow, this.rand);
    this.nextGroup = this.time + 1;
    this.setTask(i);
    this.setPhase('wave');
    this.quest.start();
    this.gifts.sectionStart();
  }
  /** Đặt máy và việc của hiệp thứ i (0…4). */
  private setTask(i: number) {
    const spec = SPOTS[this.kind], names = [...spec.jobs, 'Bảo vệ điểm tập kết', 'Dọn sạch sân rồi mở chốt'], T = TASKS;
    this.devices = this.devices.filter((d) => d.state === 'done');
    if (this.cart) {
      if (i < 3) this.task = { kind: 'cart', name: names[i], x: this.cart.x, y: 0, z: this.cart.z, r: T.cart.escort, got: this.cart.went, need: T.cart.steps[i], on: false, foe: false };
      else if (i === 3) this.task = { kind: 'guard', name: 'Bảo vệ toa', x: this.cart.x, y: 0, z: this.cart.z, r: T.guard.radius, got: 0, need: T.guard.seconds, on: false, foe: false };
      else { const w = this.spot(...spec.at[2]), p = { ...w, y: this.floorAt(w.x, w.z) }; this.devices.push(this.newDevice('W3', 'latch', p, names[4], 'off')); this.task = { kind: 'clear', name: names[4], ...p, r: 0, got: 0, need: 1, on: false, foe: false }; }
      return;
    }
    const n = Math.min(i, 2), [x, y] = spec.at[n], w = this.spot(x, y), p = { ...w, y: this.floorAt(w.x, w.z) }, tag = `W${n + 1}`;
    this.devices = this.devices.filter((d) => d.tag !== tag);
    if (i < 2) { this.devices.push(this.newDevice(tag, 'breaker', p, names[i], 'ready')); this.task = { kind: 'use', name: names[i], ...p, r: 0, got: 0, need: 1, on: false, foe: false }; }
    else if (i === 4) { this.devices.push(this.newDevice(tag, 'breaker', p, names[4], 'off')); this.task = { kind: 'clear', name: names[4], ...p, r: 0, got: 0, need: 1, on: false, foe: false }; }
    else { const g = i === 2 ? T.circle : T.guard; this.devices.push({ ...this.newDevice(tag, 'beacon', p, names[i], 'ready'), act: 'none' }); this.task = { kind: i === 2 ? 'circle' : 'guard', name: names[i], ...p, r: g.radius, got: 0, need: g.seconds, on: false, foe: false }; }
  }
  /** Đạo cụ thật sự đang đứng trên sân lúc quay phim: phim ra mắt thì chưa có món nào, hết phim chúng mới trồi lên. */
  get filmDevices(): Device[] { return this.devices.filter((d) => stands(d, this.time)); }
  private newDevice(tag: string, look: DeviceLook, p: { x: number; y: number; z: number }, label: string, state: Device['state']): Device { return { id: this.deviceId++, tag, look, act: 'use', label, x: p.x, y: p.y, z: p.z, state, hp: 1, until: 0, user: -1, tell: 0 }; }
  /** Đạo cụ giải giáp của boss (toạ độ sân). */
  addDevice(tag: string, look: DeviceLook, x: number, y: number, label: string) { const w = this.spot(x, y); this.devices.push({ ...this.newDevice(tag, look, { ...w, y: this.floorAt(w.x, w.z) }, label, 'off'), act: 'none' }); }
  private tickTask(dt: number) {
    const k = this.task, W = TASKS;
    if (!k || this.phase !== 'wave') return;
    if (this.cart) { k.x = this.cart.x; k.z = this.cart.z; this.cart.moving = false; }
    k.on = this.up().some((c) => dist(c.pos, k) <= k.r && Math.abs(c.pos.y - k.y) < 1.5);
    k.foe = k.kind === 'guard' && this.mobs.list.some((o) => o.lair < 0 && dist(o, k) <= k.r);
    if (k.kind === 'clear') { const d = this.devices.find((x) => x.tag === 'W3'); if (d?.state === 'off' && !this.mobs.list.length && !this.pendingMobs.length && !this.groups.length) d.state = 'ready'; return; }
    if (k.kind === 'use' || k.got >= k.need || !k.on || k.foe) return;
    if (k.kind === 'cart') { const c = this.cart!; c.moving = true; c.went = Math.min(k.need, c.went + W.cart.speed * dt); Object.assign(c, railAt(c.went)); k.got = c.went; } else k.got = Math.min(k.need, k.got + dt);
    if (k.got >= k.need) { const d = this.devices.find((x) => x.look === 'beacon' && x.state === 'ready'); if (d) d.state = 'done'; for (const c of this.up()) if (dist(c.pos, k) <= k.r) this.slot(c).score.objectives++; this.fx({ k: 'taskDone', x: k.x, y: k.y, z: k.z }); }
  }
  get taskDone() { return !this.task || this.task.got >= this.task.need; }
  private get waveDone() { return !this.groups.length && !this.pendingMobs.length && !this.mobs.list.length && this.taskDone && (this.wave !== RULES.elite.wave - 1 || this.guardian.state === 'away' || this.guardian.state === 'dead'); }

  /** Trạm nghỉ trước boss: hồi đầy, đổi súng. Boss nào có sân riêng thì đội đi bộ sang đó trước. */
  private startStation() {
    const y = YARDS[this.kind];
    if (y.boss !== this.stage) { this.setOut(y.boss, 'station'); return; }
    for (const c of this.host.chars) { if (this.slot(c).state === 'out') this.place(c, marks(this.stage, 'P')[this.host.chars.indexOf(c) % 5]); this.refill(c); }
    this.devices = []; this.task = null; this.cart = null; this.waterWant = Math.min(this.waterWant, 0.35);
    this.setPhase('station', RULES.station);
  }
  private startBoss() {
    const spots = marks(this.stage, 'P');
    this.clearField(); this.devices = [];
    this.host.chars.forEach((c, i) => { this.place(c, spots[i % spots.length]); this.refill(c); });
    this.boss = new Beast(this.kind, this);
    this.shelters();
    this.addsAt = this.boss.until + BOSS_RULES.ready + RULES.spawn.phaseDelay;
    this.planAdds(0);
    if (this.stage === RAIL_YARD) this.cart = { ...railAt(SIDE.ray.start), went: SIDE.ray.start, moving: false };   // toa ở lại cho đòn kết liễu
    this.setPhase('boss');
    this.quest.start();
    this.gifts.sectionStart();
    this.fx({ k: 'bossIn', b: this.kind });
  }
  private planAdds(phase: number) { this.groups = planGroups(this.kind, squadAt(PHASE_ADDS[phase], this.floor, RULES.foe.adds, undefined, this.swarm), this.rand); if (phase > 0 && this.guardian.state === 'away') this.groups.unshift([squad(this.kind, 'E')]); }
  onBossPhase() {
    // Lính chưa ra của pha cũ thì bỏ; Hộ vệ chưa ra được ở pha 2 thì đứng đầu pha 3
    for (const p of this.pendingMobs) if (isElite(p.kind) && this.guardian.state === 'out') this.guardian.state = 'away';
    this.pendingMobs = [];
    this.addsAt = this.time + BOSS_RULES.shift + RULES.spawn.phaseDelay;
    this.planAdds(this.boss!.phase);
    this.returnOut();
    this.gifts.sectionStart();
  }
  /** Boss hoá điên, chỉ còn chờ kết liễu: bày việc riêng, người đã gục hẳn được trở lại như một lần sang hình thái, quái ra tiếp ngay. */
  onBossFinal() {
    this.returnOut(); this.gifts.sectionStart(); this.quest.finale();
    this.addsAt = this.time + SIDE.fin.foes[0]; this.nextGroup = Math.min(this.nextGroup, this.addsAt);
  }
  /** Đòn kết liễu của việc riêng tới nơi: boss gục, phần máu còn lại ghi cho người làm xong việc. */
  fell(att: Character | null) {
    const b = this.boss, real = b?.fall() ?? 0; if (!b || !att) return;
    this.slot(att).score.damage += real; att.damageDealt += real; this.host.vucHit(att, true, true, real, { x: b.x, y: b.y + 2, z: b.z, head: false, rank: 'boss' });
  }
  private bossDown() {
    const b = this.boss!;
    this.bossGone = true;
    this.stats.times.push({ s: `hạ ${this.floor}:${b.kind}`, t: +(this.time - b.born).toFixed(1) });
    this.fx({ k: 'bossDie', b: b.kind, x: b.x, y: b.y, z: b.z, last: this.floor === FLOORS });
    this.mobs.clear(); this.strikes = []; this.pendingMobs = []; this.groups = []; this.barriers = []; this.fields = []; this.decoy = null; this.crate = null;
    this.run.seals = Math.max(this.run.seals, this.floor);
    for (const s of this.slots.values()) { s.use = null; s.heal = null; s.score.stages++; }
    if (this.floor === FLOORS) { this.won = true; this.close('cleared'); }
    this.setPhase('slain', RULES.slain);
  }
  /** Sau phim: hồi đội, mời mỗi người bốn ấn. */
  private reward() {
    this.run.seals = Math.max(this.run.seals, this.floor); this.boss = null; this.devices = [];
    for (const c of this.host.chars) { const s = this.slot(c); s.shield = { hp: 0, until: 0 }; s.haste = { mul: 1, until: 0 }; s.pick = -1; s.offer = offers(this.run, this.floor, this.host.chars.indexOf(c), s.took); if (s.state === 'out') this.place(c, marks(this.stage, 'P')[this.host.chars.indexOf(c) % 5]); this.refill(c); }
    this.setPhase('hint', RULES.hint);
  }
  /** Lấy được ô mời `i` không: chọn rồi thì thôi; đủ 4 kỹ năng bấm phím thì chỉ còn lấy được ấn tự chạy. */
  canTake(s: Slot, i: number) { const g = GIFTS[s.offer[i]]; return s.pick < 0 && !!g && (!g.manual || keyed(s).length < SKILL_MAX); }
  /** Ấn đã có người chốt ở lượt chọn này. */
  private gone() { return [...this.slots.values()].flatMap((s) => (s.pick >= 0 ? [s.offer[s.pick]] : [])); }
  /** Chốt ô `i`. Một ấn chỉ một người lấy trong cùng lượt chọn: ai còn đang thấy ấn đó thì ô của họ đổi ngay sang ấn khác. */
  private choose(c: Character, i: number): boolean {
    const s = this.slot(c), id = s.offer[i];
    if (!this.canTake(s, i)) return false;
    s.pick = i;
    const gone = this.gone();
    this.host.chars.forEach((o, who) => {
      const v = this.slot(o), k = v.offer.indexOf(id);
      if (o === c || v.pick >= 0 || k < 0) return;
      v.offer = v.offer.map((q, j) => (j === k ? redraw(this.run, this.pickNo, who, v.took, v.offer, k, gone) : q));
      this.fx({ k: 'swapped', c: o.id, by: c.id, id, i: k });
    });
    return true;
  }
  /** Hết giờ chọn: người thật chưa chọn thì lấy ô đầu còn lấy được, rồi tới lượt bot; xong thì cả đội nhận ấn. */
  private takeGifts() {
    for (const c of this.host.chars) if (c.human) { const s = this.slot(c); this.choose(c, s.offer.findIndex((_, i) => this.canTake(s, i))); }
    for (const c of this.host.chars) if (!c.human) this.choose(c, this.bots.pickGift(c));
    const relics: VucFx[] = [];
    for (const c of this.host.chars) {
      const s = this.slot(c), id = s.offer[s.pick];
      if (!GIFTS[id]) continue;
      s.took.push(id); s.gift = id; this.gifts.taken(s, id);
      if (GIFTS[id].set === 'forge') { s.gun.relic = true; relics.push({ k: 'relicGun', c: c.id, id }); }
    }
    if (this.firstPick) { for (const c of this.host.chars) this.refill(c); this.setPhase('prep', RULES.ready); } else this.setOut(YARDS[this.run.order[this.floor]].waves, 'floor');   // hồi đầy ở đây nên khẩu mới có ngay trên tay
    for (const e of relics) { const c = this.char(e.c)!; c.drawEnd = this.host.time + c.weapon.def.drawTime; this.fx(e); }
  }
  private wipe() {
    this.strikes = [];
    const last = [...this.slots.values()].filter((s) => s.hit).sort((a, b) => b.hit!.at - a.hit!.at)[0];
    this.defeatInfo = last ? dodge(last.hit!.src) : null;
    this.close('failed');
    this.setPhase('defeat', 4);
  }
  /** Khép lượt vĩnh viễn: mọi bản lưu của lượt này hết hiệu lực. */
  private close(status: Extract<RunStatus, 'failed' | 'cleared'>) { this.run.status = status; this.run.revision++; this.ended = status; this.onSave(copy(this.run), null); }

  tick(dt: number) {
    if (this.client || this.phase === 'over') return;
    if (this.thaw > 0) { this.thaw = Math.max(0, this.thaw - dt); this.skew -= dt; for (const c of this.host.chars) { c.speedMul = 0; c.vel.x = c.vel.z = 0; } return; }
    const t = this.time;
    this.water += Math.max(-dt * 0.25, Math.min(dt * 0.25, this.waterWant - this.water));
    for (const c of this.host.chars) this.tickSlot(c, dt);
    if (this.fighting) {
      this.spawner();
      this.mobs.update(dt);
      this.boss?.update(dt);
      this.tickStrikes();
      this.gifts.fields(dt);
      this.forge.tick();
      this.barriers = this.barriers.filter((b) => b.until > t);
      this.tickTask(dt);
      this.tickCrate();
      this.pushOut(dt);
    }
    this.quest.tick(dt);
    if (this.order && (t > this.order.until || this.orderDone())) this.order = null;
    // Boss gục cùng nhịp với người cuối cùng: tính là qua tầng
    if (this.boss?.state === 'dead' && !this.bossGone) { this.bossDown(); return; }
    if (this.fighting && !this.up().length) { if (this.boss?.fin === 2) { this.fell(null); this.bossDown(); } else this.wipe(); return; }   // đòn kết liễu đã tung ra thì vẫn tính
    const people = this.host.chars.filter((c) => c.human), ready = people.length > 0 && people.every((c) => this.slot(c).ready), late = t >= this.until;
    switch (this.phase) {
      case 'prep': if (late || ready) { if (this.firstDue) this.firstGift(); else this.startWave(0); } break;
      case 'wave': if (this.waveDone) { this.returnOut(); if (this.stage === 3) this.waterWant = Math.max(0.35, this.waterWant - 0.33); this.setPhase('gap', RULES.waveGap); } break;
      case 'gap': if (late) { if (this.wave + 1 < this.waves) this.startWave(this.wave + 1); else this.startStation(); } break;
      case 'station': if (late || ready) this.startBoss(); break;
      case 'slain': if (late) { if (this.won) this.setPhase('victory', RULES.outro); else this.reward(); } break;
      case 'hint': if (late) this.setPhase('gift', RULES.gift); break;
      case 'gift': if (late || (people.length > 0 && people.every((c) => this.slot(c).pick >= 0) && (this.until = Math.min(this.until, t + 1.2)) <= t)) this.takeGifts(); break;
      case 'march': this.tickMarch(); break;
      case 'victory': if (late) this.setPhase('over'); break;
      case 'defeat': if (late || ready) this.setPhase('over'); break;
    }
  }
  /** Chỗ và hướng của toa sau khi lăn `went` mét (mặc định: chỗ đang đứng). */
  cartSpot(went = this.cart?.went ?? 0) { return railAt(went); }
  /** Chỗ cạnh toa: `inner` mét vào lòng vòng ray (bên trái hướng lăn, luôn trống), `back` mét về phía đuôi toa. */
  byCart(inner: number, back: number) { const c = this.cart!, s = Math.sin(c.yaw), k = Math.cos(c.yaw); return { x: c.x - k * inner + s * back, z: c.z + s * inner + k * back }; }
  /** Người đang quan sát được trở lại 60 máu tại mốc an toàn (hết hiệp hoặc boss sang pha). */
  private returnOut() {
    if (!this.up().length) return;
    for (const c of this.host.chars) if (this.slot(c).state === 'out') {
      const s = this.slot(c), spots = marks(this.stage, 'P'), kits = s.kits, nades = [...c.grenades], at = [...s.ammoAt];
      this.place(c, this.cart && !this.boss ? { ...this.byCart(2.4, 3), y: 0 } : spots[this.host.chars.indexOf(c) % spots.length]);
      this.refill(c);
      s.kits = kits; c.grenades = nades; c.refreshGrenadeSlot(); s.ammoAt = at;
      c.health = RULES.reviveHp; s.guard = this.time + RULES.reviveGuard;
      this.fx({ k: 'back', c: c.id });
    }
  }

  // ───────────────────────── Sinh quái ─────────────────────────

  private aliveCount() { return this.mobs.list.length + this.pendingMobs.length; }
  /** Trần quái cùng sống: theo hiệp, 8 khi đang đẩy toa và trong trận boss, 3 khi chỉ còn một người đứng. */
  private get cap() { const S = RULES.spawn; let n: number = this.boss ? S.bossCap + this.per(RULES.foe.adds) + Math.ceil(this.swarm / 2) : this.squadNow.cap; if (this.cart && !this.boss) n = Math.min(n, S.railCap); return this.up().length < 2 ? Math.min(n, S.soloCap) : n; }
  private spawner() {
    const t = this.time, S = RULES.spawn;
    for (const p of this.pendingMobs.filter((x) => t >= x.at)) { this.pendingMobs.splice(this.pendingMobs.indexOf(p), 1); this.mobs.add(p.kind, p.x, p.z, p.summoned, p.old); if (!p.old) this.stats.spawned++; }
    if (t < this.nextGroup) return;
    if (this.boss) {
      const b = this.boss;
      // Đồng đội gục hết còn một người thì quái con ngừng ra; vào ải một mình từ đầu thì vẫn ra đủ (người dùng 2027-01-01)
      if (t < this.addsAt || !b.vulnerable || b.state === 'dead' || (this.up().length < 2 && this.host.chars.length > 1 && !b.fin) || b.solving || (b.attacking && b.action === mainOf(b.phase))) return;
      if (!this.groups.length) { if (this.aliveCount() <= S.thin) { this.addsAt = t + this.pause(b.fin ? SIDE.fin.foes[1] : S.refill); this.groups = planGroups(this.kind, squadAt(PHASE_MORE, this.floor, RULES.foe.adds, undefined, Math.ceil(this.swarm / 2)), this.rand); } return; }
    } else {
      if (this.phase !== 'wave') return;
      const g = this.guardian;
      if (this.wave === RULES.elite.wave - 1 && g.state === 'none' && this.waveKills >= RULES.elite.kills) g.state = 'due';
      if (g.state === 'due' && this.aliveCount() < this.cap) { this.sendGroup([squad(this.kind, 'E')], false); this.nextGroup = t + this.pause(S.every); return; }
    }
    const g = this.groups[0];
    if (!g || this.aliveCount() + g.length > this.cap) return;
    this.groups.shift();
    this.sendGroup(g, false);
    this.nextGroup = t + this.pause(S.every);
  }
  /** Báo miệng hang rồi cho nhóm ra đời trong lòng hang, mỗi con một hang nếu đủ chỗ, chạy ra tới miệng đúng lúc hết giờ báo. Mọi con quái trên sân đều qua đây. */
  private sendGroup(g: MobKind[], summoned: boolean, near?: { x: number; z: number }, old?: Pending['old']) {
    const t = this.time, lots = new Map<Cave, MobKind[]>();
    for (const k of g) { const c = this.pickCave(near, [...lots.keys()]); lots.set(c, [...(lots.get(c) ?? []), k]); }
    for (const [cave, kinds] of lots) {
      const out = Math.max(t, this.lairFree.get(cave) ?? 0) + RULES.spawn.warn + this.early, line = lineUp(kinds);
      for (const s of line) {
        let keep = old;
        if (isElite(s.kind) && !old) { const G = this.guardian; if (G.state === 'away') keep = { hp: G.hp, max: G.max, id: G.id, called: G.called }; G.state = 'out'; }
        this.pendingMobs.push({ kind: s.kind, x: cave.wall + cave.side * s.deep, z: cave.z + s.lat, at: Math.max(t, out + s.at), summoned, old: keep });
      }
      this.lairFree.set(cave, out + line[line.length - 1].at - line[0].at);
      this.fx({ k: 'door', x: cave.mouth.x, z: cave.mouth.z, at: t, until: out, big: kinds.some(isElite) });
    }
    this.early = 0;
  }
  /**
   * Hang để thả quái: miệng cách mọi người (đứng hay gục) ít nhất 6 m, chưa có nhóm khác đang ra, chưa dùng trong nhóm này; có `near` thì lấy hang gần đó nhất, không thì ngẫu nhiên.
   * Người đứng sát mọi miệng hang thì lấy hang xa người nhất.
   */
  pickCave(near?: { x: number; z: number }, used: Cave[] = []): Cave {
    const t = this.time, team = this.host.chars.filter((c) => c.alive);
    const all = this.caves.map((c) => ({ c, near: team.length ? Math.min(...team.map((o) => dist(o.pos, c.mouth))) : 99, v: near ? dist(c.mouth, near) : this.rand() }));
    const ok = all.filter((o) => o.near >= RULES.spawn.away), idle = ok.filter((o) => t >= (this.lairFree.get(o.c) ?? 0) && !used.includes(o.c));
    return (idle.length ? idle : ok).sort((a, b) => a.v - b.v)[0]?.c ?? all.sort((a, b) => b.near - a.near)[0].c;
  }
  /** Quái kẹt: thay bằng con cùng máu ra từ hang gần nhất. */
  resend(o: Mob) { this.sendGroup([o.kind], o.summoned, o, o); }
  /** Quái gọi thêm: chiếm trần cùng sống, phần vượt trần bị bỏ. */
  summon(kind: MobKind, n: number) { const k = Math.min(n, this.cap - this.aliveCount()); if (k > 0) this.sendGroup(Array<MobKind>(k).fill(kind), true); }
  /** Hộ vệ rút lui ở hiệp 3: cất đúng máu và mã để trả lại ở pha 2 của boss. */
  keepGuardian(o: Mob) { this.guardian = { state: 'away', hp: o.hp, max: o.max, id: o.id, called: o.called }; this.fx({ k: 'guardianGone', x: o.x, z: o.z }); }
  mobGone(o: Mob) {
    this.waveKills++;
    this.quest.mobGone(o);
    if (!isElite(o.kind)) return;
    this.guardian.state = 'dead'; this.stats.crates++;
    this.crate = { x: o.x, y: this.floorAt(o.x, o.z), z: o.z, until: this.time + RULES.ammo.drop.secs, taken: [] };
    this.fx({ k: 'crate', x: o.x, z: o.z });
  }
  private tickCrate() {
    const k = this.crate;
    if (!k) return;
    if (this.time >= k.until) { this.crate = null; return; }
    for (const c of this.up()) if (!k.taken.includes(c.id) && dist(c.pos, k) < 1.5) { k.taken.push(c.id); this.fillAmmo(c); this.gifts.event('pickup', c, undefined, k); this.fx({ k: 'ammo', c: c.id }); }
  }
  /** Khi chỉ còn một người đứng, Hộ vệ chờ tới lúc còn nhiều nhất một con khác. */
  mobsMayAct(o: Mob) { return !(isElite(o.kind) && this.up().length < 2 && this.mobs.list.length > 2); }
  /** Quái không chen chiêu riêng vào lúc boss báo chiêu lớn hay đội đang giải giáp. */
  mobsMayCast(o: Mob) { const b = this.boss; void o; return !b || !(b.solving || (b.attacking && b.action === mainOf(b.phase))); }
  sees(o: Mob, c: Character) { return this.mobs.see(o, c.pos); }
  /** Máy gần nhất mà Khỉ Khóa Máy có thể khoá. */
  stallable(o: Mob) { return this.up().length < 2 ? null : this.devices.filter((d) => this.openDevice(d) && dist(d, o) < 14).sort((a, b) => dist(a, o) - dist(b, o))[0] ?? null; }
  stall(o: Mob, secs: number) { const d = this.stallable(o); if (d) { d.until = this.time + secs; this.fx({ k: 'stall', x: d.x, y: d.y + 1, z: d.z, secs }); } }
  barrier(b: { x: number; z: number; yaw: number; w: number; h: number; secs: number; owner: number; look: string }) { const { secs, ...o } = b; this.barriers = this.barriers.filter((q) => q.owner !== b.owner); this.barriers.push({ ...o, id: this.extraId++, until: this.time + secs }); }
  addField(f: Omit<Field, 'id' | 'yaw' | 'len' | 'done'> & { yaw?: number; len?: number }) { this.fields.push({ id: this.extraId++, yaw: 0, len: 0, done: {}, ...f }); }
  smoked(p: { x: number; z: number }) { return this.fields.some((f) => f.k === 'smoke' && dist(f, p) <= f.r); }

  // ───────────────────────── Vùng đánh ─────────────────────────

  strike(src: string, shape: Shape, o: { fire: number; active: number; dmg: number; owner: number; from?: Strike['from']; hits?: Set<number>; mark?: boolean; slow?: boolean; melee?: boolean }): Strike {
    const s: Strike = { id: this.strikeId++, src, shape, start: this.time, fire: o.fire, until: o.fire + o.active, dmg: o.dmg, owner: o.owner, hits: o.hits ?? new Set(), from: o.from, mark: o.mark, slow: o.slow, melee: o.melee };
    this.strikes.push(s);
    return s;
  }
  cancelStrikes(f: (s: Strike) => boolean) { this.strikes = this.strikes.filter((s) => !f(s)); }
  private tickStrikes() {
    const t = this.time;
    for (const s of [...this.strikes]) {
      if (t >= s.fire && !s.mark) for (const c of this.up()) {
        if (s.hits.has(c.id) || !strikes(s, c.pos.x, c.pos.z, t) || (s.from && !this.reaches(s.from, c))) continue;
        s.hits.add(c.id);
        this.landed(s, c);
      }
      if (t > s.until) { const i = this.strikes.indexOf(s); if (i >= 0) this.strikes.splice(i, 1); }
    }
  }
  /** Tia từ điểm phát chạm được thân người (không khuất vật cản). */
  private reaches(from: { x: number; y: number; z: number }, c: Character) { return [0.5, 1.2].some((h) => lineOfSight(this.host.boxes, from, { x: c.pos.x, y: c.pos.y + h * (c.height() / 1.8), z: c.pos.z })); }
  private landed(s: Strike, c: Character) {
    if (s.slow) this.slowDown(c);
    if (!s.dmg) return;
    if (s.owner === -1) {
      const b = this.boss;
      if (!this.hurt(c, s.dmg, s.src, b ?? c.pos, true) || !b || this.slot(c).state !== 'up') return;
      const push = s.src === 'suu:A' || s.src === 'suu:D', pull = s.src === 'than:D';
      if ((push || pull) && this.time >= this.slot(c).cc) { const d = dist(b, c.pos) || 1, k = push ? 1 : -1; this.shove(c, ((c.pos.x - b.x) / d) * k, ((c.pos.z - b.z) / d) * k, 2 * this.gifts.shoveMul(this.slot(c)), true); }
      this.slot(c).cc = this.time + RULES.guard.cc;
      return;
    }
    const o = this.mobs.get(s.owner) ?? null;
    if (this.hurt(c, s.dmg * this.foeDmg, s.src, o ?? c.pos) && !s.melee) ACTS[s.src]?.hit?.(this, o, c);
  }
  /**
   * Gây sát thương cho người; false: không mất gì. `base` đã nhân hệ số tầng (và pha); ở đây nhân độ khó và ấn, làm tròn một lần rồi áp trần:
   * ở tầng 1 boss tối đa 55 % máu tối đa một chiêu, quái 25 % một đòn và 30 % mỗi giây; trần nới dần theo tầng (RULES.foe).
   */
  hurt(c: Character, base: number, src: string, from: { x: number; z: number }, boss = false): boolean {
    const s = this.slot(c), t = this.time, G = RULES.guard, F = RULES.foe, n = this.floor - 1, max = this.maxHp, fall = src === 'fall', loose = (TIERS[this.tier].cap * n) / (FLOORS - 1);
    if (!this.standing(c) || t < s.guard || (t < s.big && !fall) || this.gifts.immortal(s)) return false;
    const tune = RULES.tune[boss ? this.kind : MOBS[src]?.boss];
    let dmg = fall ? base : half(base * (!boss && this.boss && MOBS[src] && !isElite(src) ? RULES.spawn.weak.dmg : 1) * ((boss ? tune?.bossDmg : tune?.dmg) ?? 1) * TIERS[this.tier].dmg * this.gifts.armour(c, s, !boss));
    if (boss) dmg = Math.min(dmg, Math.floor(max * Math.min(G.boss, G.bossCap + TIERS[this.tier].blow + F.bossCap * n + loose + (tune?.bossCap ?? 0))));
    else if (!fall) {
      if (t - s.recent.at >= 1) s.recent = { at: t, sum: 0 };
      dmg = Math.min(dmg, Math.floor(max * Math.min(G.mob, G.mobCap + F.mobCap * n + loose + (tune?.mobCap ?? 0))), Math.floor(max * Math.min(G.mob, G.mobPerSecond + F.mobPerSecond * n + loose + (tune?.mobCap ?? 0))) - s.recent.sum);
      if (dmg <= 0) return false;
      s.recent.sum += dmg;
    }
    if (boss) s.big = t + G.after;
    const real = fall ? dmg : this.gifts.absorb(c, s, dmg, from);
    s.hit = { src, at: t };
    this.stats.hits[src] = (this.stats.hits[src] ?? 0) + 1;
    c.lastHurtTime = this.host.time;
    if (real > 0) { c.health -= real; c.tag = Math.max(c.tag, 0.15); this.gifts.hurt(c, s, real); }
    this.host.vucHurt(c, from.x, from.z);
    this.fx({ k: 'took', c: c.id, src, dmg: real });
    if (c.health <= 0 && !this.gifts.cheat(c, s)) this.down(c, src);
    return true;
  }
  slowDown(c: Character) { const s = this.slot(c), t = this.time; if (t >= s.clean && t >= s.cc && !this.gifts.steady(s)) s.slow = t + RULES.slow.seconds; }
  heal(c: Character, hp: number) { c.health = Math.min(this.hpMax(c), c.health + hp); this.fx({ k: 'heal', c: c.id }); }
  /** Đẩy một người theo hướng (đơn vị) tối đa `len` mét: dừng trước tường, mép hố và (đòn đẩy kéo) trước vùng sắp đánh. */
  shove(c: Character, dx: number, dz: number, len: number, forced: boolean): boolean {
    let went = 0;
    for (; went < len - 1e-6; went += 0.2) {
      const x = c.pos.x + dx * 0.2, z = c.pos.z + dz * 0.2;
      if (!this.fits(x, c.pos.y, z) || overHole(x, z) || !inRoom(this.stage, x, z, 0.5) || (this.boss?.solid && dist(this.boss, { x, z }) < this.boss.solid)) break;
      if (forced && this.strikes.some((s) => !s.mark && s.owner === -1 && !s.hits.has(c.id) && inside(s.shape, x, z, c.pos.y))) break;
      c.pos.x = x; c.pos.z = z;
    }
    if (went > 0) this.fx({ k: 'dash', c: c.id, x: c.pos.x, z: c.pos.z });
    return went > 0;
  }
  private down(c: Character, src: string) {
    const s = this.slot(c);
    c.health = 0; s.state = 'down'; s.bleed = RULES.bleed; s.use = null; s.heal = null; s.shield = { hp: 0, until: 0 };
    c.reloadEnd = 0; c.dropMuffle(this.host.time); c.scope = 0; c.pinPulled = false;
    this.stats.downs[src] = (this.stats.downs[src] ?? 0) + 1;
    c.deaths++;
    this.fx({ k: 'down', c: c.id, src });
  }

  // ───────────────────────── Người chơi ─────────────────────────

  private tickSlot(c: Character, dt: number) {
    const s = this.slot(c), t = this.time;
    if (s.state === 'down') {
      const helped = this.host.chars.some((o) => this.slots.get(o.id)?.use?.kind === 'revive' && this.slots.get(o.id)!.use!.id === c.id);
      if (!helped && !this.scene) s.bleed -= dt;
      c.wantCrouch = true;
      c.health = 1;   // giữ nhân vật sống để bò; máu hiện trên HUD là 0
      if (s.bleed <= 0) { s.state = 'out'; c.alive = false; c.health = 0; c.deathTime = this.host.time; this.fx({ k: 'out', c: c.id }); }
    }
    this.pace(c, s);
    // Rơi khỏi sàn: mất máu, về mép an toàn gần nhất
    if (c.alive) {
      if (c.pos.y < RULES.fallY) { this.stats.falls++; this.place(c, s.safe); this.hurt(c, RULES.fallDamage, 'fall', c.pos); }
      else if (c.onGround && c.pos.y > -0.1 && !overHole(c.pos.x, c.pos.z) && this.ground.isFree(c.pos.x, c.pos.z, c.pos.y)) s.safe = { x: c.pos.x, y: c.pos.y, z: c.pos.z };
    }
    if (s.state !== 'up') return;
    this.gifts.tick(c, s, dt);
    if (s.heal && t >= s.heal.until) { s.kits--; s.heal = null; this.heal(c, this.gifts.kitHeal(s)); this.gifts.event('bandage', c); }
    // Cạn sạch đạn: 5 giây sau cấp một băng phụ, mỗi 20 giây tối đa một lần
    const p = c.slots.primary, q = c.slots.secondary;
    if (p && q && this.guns(c).every((w) => w.mag + w.reserve === 0)) {
      if (!s.dryAt) { s.dryAt = t; this.stats.dry++; }
      if (t - s.dryAt >= RULES.ammo.dryWait && t >= s.dryNext) { q.reserve = q.def.mag; s.dryNext = t + RULES.ammo.dryEvery; s.dryAt = 0; }
    } else s.dryAt = 0;
  }
  /** Tốc độ và độ trượt của một người ở nhịp này (máy khách tính y hệt để đoán chuyển động). */
  private pace(c: Character, s: Slot) {
    const t = this.time; this.fitMags(c);
    c.speedMul = this.scene || this.frozen ? 0 : s.state === 'down' ? RULES.crawl : (t < s.slow && !this.gifts.steady(s) ? RULES.slow.mul : 1) * (s.use || s.heal ? 0.001 : 1) * this.gifts.speed(c, s) * this.quest.pace(c.id) * (c.human ? 1 : Math.max(1, BOT.pace / c.weapon.def.speed));
    c.slip = this.boss?.kind === 'mui' && this.phase === 'boss' && !this.gifts.grip(s) ? RULES.ice : 1;
    c.reloadMul = this.gifts.reload(c, s);
  }
  canShoot(c: Character) { const s = this.slot(c); return this.standing(c) && !s.use && !s.heal && this.phase !== 'over' && !this.scene && !this.frozen; }
  attackEnds(c: Character) { this.slot(c).guard = 0; }
  /** Nhịp bắn nhanh hơn bao nhiêu lần nhờ ấn. */
  fireRate(c: Character) { return this.gifts.rate(c); }

  // ── Thao tác giữ F ──
  /** Thùng đạn của sân đang đánh. */
  ammoSpots() { return marks(this.stage, 'A'); }
  private freshAmmo() { return this.ammoSpots().map(() => -1e3); }
  /** Phần đạn dự trữ của súng chính so với kho đầy (0–1); mang hai khẩu thì tính trung bình cả hai. */
  ammoShare(c: Character) { const l = this.guns(c).filter((w) => w.def.slot === 'primary'); return l.length ? l.reduce((n, w) => n + w.reserve / this.maxReserve(c, w), 0) / l.length : 1; }
  ammoLeft(c: Character, i: number) { const s = this.slot(c); return Math.max(0, (s.ammoAt[i] ?? -1e3) + this.gifts.ammoCool(s) - this.time); }
  private userOf(kind: Use['kind'], id: number, not: Character) { return this.host.chars.find((o) => o !== not && this.slots.get(o.id)?.use?.kind === kind && this.slots.get(o.id)!.use!.id === id) ?? null; }
  /** Máy đang giữ F được (chưa bị quái khoá). */
  openDevice(d: Device) { return d.state === 'ready' && d.act === 'use' && this.time >= d.until; }
  /** Việc giữ F đang làm được ở chỗ này: cứu người trong tâm nhìn trước, rồi tới máy, rồi thùng đạn. */
  usable(c: Character, prefer?: { kind: Use['kind']; id: number }): Use | null {
    if (!this.standing(c) || this.frozen) return null;
    const s = this.slot(c), eye = { x: c.pos.x, y: c.pos.y + 1.3, z: c.pos.z }, f = fwd(c.yaw), out: (Use & { v: number })[] = [], clear = (x: number, y: number, z: number) => lineOfSight(this.host.boxes, eye, { x, y, z });
    for (const o of this.host.chars) {
      if (o === c || this.slots.get(o.id)?.state !== 'down' || dist(o.pos, c.pos) > RULES.reviveRange || !clear(o.pos.x, o.pos.y + 0.5, o.pos.z)) continue;
      const d = dist(o.pos, c.pos), look = d < 0.9 || ((o.pos.x - c.pos.x) * f.x + (o.pos.z - c.pos.z) * f.z) / d > 0.4;
      out.push({ kind: 'revive', id: o.id, held: 0, need: this.gifts.reviveTime(s), label: `Cứu ${o.name}`, v: look ? 0 : 20 });
    }
    for (const o of this.devices) if (this.openDevice(o) && Math.abs(o.y - c.pos.y) < 0.9 && dist(o, c.pos) <= RULES.useRange) { const base = o.tag[0] === 'W' ? TASKS.hold : this.boss?.puzzle.holdOf(o) ?? TASKS.hold; out.push({ kind: 'machine', id: o.id, held: 0, need: this.gifts.hold(s, base), label: o.label, v: 10 + dist(o, c.pos) }); }
    for (const q of this.quest.usable(c, RULES.useRange)) out.push({ kind: 'side', id: q.id, held: 0, need: this.gifts.hold(s, q.need), label: q.label, v: 15 + q.d });
    const far = this.gifts.ammoRange(s);
    this.ammoSpots().forEach((p, i) => { const d = dist(p, c.pos); if (d <= far && this.ammoLeft(c, i) <= 0 && this.needsAmmo(c) && (d <= RULES.useRange || clear(p.x, p.y + 1.15, p.z))) out.push({ kind: 'ammo', id: i, held: 0, need: this.gifts.hold(s, RULES.ammo.hold), label: 'Tiếp đạn', v: 30 }); });
    const free = out.filter((u) => { const by = u.kind === 'ammo' ? null : this.userOf(u.kind, u.id, c); return !by || (c.human && !by.human); });
    const pick = (prefer && free.find((u) => u.kind === prefer.kind && u.id === prefer.id)) || free.sort((a, b) => a.v - b.v)[0];
    return pick ? { kind: pick.kind, id: pick.id, held: 0, need: pick.need, label: pick.label } : null;
  }
  needsAmmo(c: Character) { return this.guns(c).some((w) => w.mag < magOf(w) || w.reserve < this.maxReserve(c, w)); }
  /** Đầy đạn dự trữ và băng đang lắp của mọi khẩu, kể cả khẩu đang cất. */
  private fillAmmo(c: Character) {
    for (const w of this.guns(c)) this.fillGun(c, w, w.reserve);
    c.reloadEnd = 0;
  }
  /** Thêm một phần kho gốc cho mọi khẩu, không vượt sức chứa. */
  giveAmmo(c: Character, share: number) { for (const w of this.guns(c)) w.reserve = Math.max(w.reserve, Math.min(this.maxReserve(c, w), w.reserve + half(this.baseReserve(w) * share))); }
  /** Mỗi nhịp: `hold` = đang giữ F. */
  use(c: Character, hold: boolean, dt: number, prefer?: { kind: Use['kind']; id: number }) {
    const s = this.slot(c);
    if (!hold || !this.standing(c) || s.heal) { s.use = null; return; }
    const now = this.usable(c, s.use ?? prefer);
    if (!now) { s.use = null; return; }
    if (!s.use || s.use.kind !== now.kind || s.use.id !== now.id) {
      const by = now.kind === 'ammo' ? null : this.userOf(now.kind, now.id, c);
      if (by) this.slot(by).use = null;   // người thật được ưu tiên hơn bot
      s.use = now;
      c.reloadEnd = 0; c.dropMuffle(this.host.time); c.scope = 0; c.pinPulled = false; s.guard = 0;
    }
    s.use.held += dt;
    if (s.use.held >= s.use.need) this.finishUse(c, s.use);
  }
  private finishUse(c: Character, u: Use) {
    const s = this.slot(c), t = this.time;
    s.use = null;
    if (u.kind === 'revive') {
      const o = this.char(u.id)!, v = this.slot(o);
      if (v.state !== 'down') return;
      this.raise(o, this.gifts.reviveHp(s), c.id);
      s.score.rescues++; s.tally.rescue++; this.stats.rescues++;
      this.gifts.event('revive', c, o);
      return;
    }
    if (u.kind === 'ammo') { s.ammoAt[u.id] = t; this.fillAmmo(c); this.fx({ k: 'ammo', c: c.id }); this.gifts.event('pickup', c, undefined, this.ammoSpots()[u.id]); return; }
    if (u.kind === 'side') { this.quest.used(u.id, c); return; }
    const o = this.devices.find((x) => x.id === u.id);
    if (!o || !this.openDevice(o)) return;
    o.user = c.id; s.score.objectives++; s.tally.steps++;
    if (o.tag[0] === 'W') { o.state = 'done'; if (this.task) this.task.got = this.task.need; } else this.boss?.puzzle.used(o, c.id);
    this.fx({ k: 'machine', id: o.id, look: o.look, x: o.x, y: o.y, z: o.z, by: c.id });
  }
  /** Dựng một người gục dậy với `hp` máu; `by`: người cứu hoặc chủ của ấn. */
  raise(o: Character, hp: number, by: number) {
    const v = this.slot(o);
    v.state = 'up'; v.bleed = 0; v.guard = this.time + RULES.reviveGuard; o.health = Math.min(this.hpMax(o), hp); o.wantCrouch = false;
    this.fx({ k: 'revive', c: o.id, by });
  }
  startHeal(c: Character): boolean {
    const s = this.slot(c), t = this.time;
    if (!this.standing(c) || s.heal || s.kits <= 0) return false;
    if (c.health >= this.hpMax(c) - 1) return false;
    s.use = null; c.reloadEnd = 0; c.dropMuffle(this.host.time); c.scope = 0; c.pinPulled = false;
    s.heal = { until: t + RULES.medkit.time };
    this.fx({ k: 'bandage', c: c.id });
    return true;
  }
  throwNade(c: Character): boolean {
    if (!this.canShoot(c) || !c.grenades.length || this.host.time < c.nextFire || !this.fighting) return false;
    const cur = c.current, draw = c.drawEnd;
    c.refreshGrenadeSlot('luuNo');
    this.host.throwFor(c, 1);
    c.current = cur; c.drawEnd = draw;
    return true;
  }
  /** Phím của người thật (máy chủ phòng). true: nhịp này không xử lý bắn súng nữa. */
  control(c: Character, inp: InputSource, dt: number): boolean {
    if (!this.standing(c) || this.scene || this.frozen) { this.slot(c).use = null; return true; }
    if (inp.wasPressed('KeyG')) this.startHeal(c);   // lựu ở phím 4 như mọi chế độ (người dùng 2026-12-26: 4 và G không được cùng là lựu)
    this.use(c, inp.isDown('KeyF'), dt);
    return !this.canShoot(c);
  }
  /** Yêu cầu từ bảng (máy này hoặc gửi qua mạng). */
  request(c: Character, a: unknown, v: unknown): boolean {
    const s = this.slot(c);
    if (a === 'ready') { if (this.scene) return true; if (this.phase === 'prep' || this.phase === 'station' || this.phase === 'defeat') s.ready = !s.ready; return true; }
    if (a === 'gift' && this.phase === 'gift') {
      return typeof v === 'number' && this.choose(c, v);
    }
    if (a === 'skill' && typeof v === 'number') return this.gifts.use(c, v);
    if (a === 'save') return this.saveAt(c);
    if (a === 'gun' && this.shopping && typeof v === 'string' && v in WEAPONS) {
      const def = WEAPONS[v as WeaponId];
      if (def.slot !== 'primary' && def.slot !== 'secondary') return false;
      if (def.forge && this.forged(s) !== def.id) return false;   // súng tạo tác chỉ có từ ấn
      if (!def.forge) s.gun[def.slot] = def.id;
      if (def.slot === 'primary') s.gun.relic = !!def.forge;   // khẩu vừa chọn lên tay, khẩu kia vẫn mang theo
      this.arm(c);   // đổi súng không nhân thêm đạn: luôn đúng kho ban đầu
      c.current = def.slot; c.drawEnd = this.host.time + def.drawTime; c.reloadEnd = 0;
      return true;
    }
    if (a === 'ping') { this.ping(c); return true; }
    return false;
  }

  // ───────────────────────── Đạn trúng ─────────────────────────

  /** Vùng trúng đầu tiên trên đường đạn trong `maxT`. `skip`: các con đạn đã xuyên qua. */
  trace(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, maxT: number, skip?: ReadonlySet<number>): UnitRef | null {
    let best: UnitRef | null = null;
    const test = (u: Unit, kind: UnitRef['kind'], id: number, rank: VucImpact['rank'] = 'mob', cave = false) => {
      const h = rayUnit(u, o, d, best?.t ?? maxT);
      if (!h) return;
      const x = o.x + d.x * h.t, y = o.y + d.y * h.t, z = o.z + d.z * h.t;
      if (cave && !this.throughMouth(o, { x, y, z })) return;
      best = { kind, id, part: h.part, t: h.t, impact: { x, y, z, head: h.part === 'head' || h.part === 'cut' || h.part === 'weak', rank } };
    };
    for (const m of this.mobs.list) if (!skip?.has(m.id)) test(this.mobs.unit(m), 'mob', m.id, isElite(m.kind) ? 'elite' : 'mob', true);
    if (this.boss && this.boss.state !== 'dead') for (const u of this.boss.units()) test(u, 'boss', 0, 'boss');
    for (const v of this.devices) if (v.act === 'shoot' && v.state === 'ready') { const L = LOOKS[v.look]; test({ x: v.x, y: v.y, z: v.z, yaw: 0, reach: L.y1 + L.r, parts: [part('device', -L.r, L.y0, -L.r, L.r, L.y1, L.r)] }, 'device', v.id); }
    for (const b of this.barriers) test({ x: b.x, y: this.floorAt(b.x, b.z), z: b.z, yaw: b.yaw, reach: b.w, parts: [part('wall', -b.w / 2, 0, -0.12, b.w / 2, b.h, 0.12)] }, 'barrier', b.id);
    for (const q of this.quest.targets()) test(q.unit, 'side', q.id);
    return best;
  }
  /** Hai con quái nhìn thấy nhau (đòn bắn nảy không xuyên vật che). */
  clear(a: Mob, b: Mob) { return lineOfSight(this.host.boxes, { x: a.x, y: a.y + 1, z: a.z }, { x: b.x, y: b.y + 1, z: b.z }); }
  /** Từ `a` thấy được điểm `b` không: không khuất vật che, và nằm trong hang thì phải qua đúng miệng hang. */
  seesFrom(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) { return lineOfSight(this.host.boxes, a, b) && this.throughMouth(a, b); }
  /** Phát này trúng chỗ yếu đang ăn đủ sát thương (tia vàng thay vì bụi đá). */
  hot(ref: UnitRef) { return ref.part === 'weak' || ref.part === 'head' || ref.part === 'cut' || ref.kind === 'device' || ref.kind === 'side' || (ref.kind === 'boss' && isLock(ref.part)); }
  /** Phần súng của một người mạnh hơn số gốc bao nhiêu lần ở phát này: ấn đã qua, ấn tăng súng; bot bắn chính yếu hơn người. */
  gunScale(att: Character, def: WeaponDef, ref: UnitRef) { return (!att.human && att.id !== this.standIn && def.slot === 'primary' ? BOT.gun : 1) * (def.slot === 'primary' || def.slot === 'secondary' ? this.quest.power * sealGun(this.run.seals) * this.gifts.gunMul(this.slot(att), ref, def) : 1); }
  /** Tính một phát trúng. `mul`: phần sát thương còn lại sau khi xuyên vật; `d`: hướng đạn. */
  shot(att: Character, ref: UnitRef, def: WeaponDef, mul: number, d: { x: number; z: number }) {
    const s = this.slot(att), gun = def.slot === 'primary' || def.slot === 'secondary';
    const base = def.damage * pveMul(def) * mul * Math.pow(def.rangeMod, ref.t / 12.7) * this.gunScale(att, def, ref), o = ref.kind === 'mob' ? this.mobs.get(ref.id) ?? null : null;
    const res = this.damageUnit(att, ref, base, d, gun);
    if (res) this.gifts.hit(att, s, ref, def, base, d, o, res);
  }
  private damageUnit(att: Character, ref: UnitRef, base: number, d: { x: number; z: number }, zones = true): { killed: boolean; cut: boolean } | null {
    const s = this.slot(att);
    let real = 0, weak = false, killed = false, cut = false, impact = ref.impact;
    if (ref.kind === 'mob' || ref.kind === 'boss') base *= this.gifts.power(att, s, ref);
    if (ref.kind === 'mob') {
      const m = this.mobs.get(ref.id);
      if (!m) return null;
      impact ??= { x: m.x, y: m.y + MOBS[m.kind].fly + MOBS[m.kind].height * 0.65, z: m.z, head: false, rank: isElite(m.kind) ? 'elite' : 'mob' };
      const k = zones ? this.mobs.mul(m, ref.part, d) : 1, r = this.mobs.hurt(m, base * k, ref.part, zones ? base : 0);
      real = r.real; cut = r.cut; weak = k > 1.2 || ref.part === 'cut'; killed = m.hp <= 0;
      if (killed) { att.kills++; att.roundKills++; }
      if (cut) s.tally.cuts++;
    } else if (ref.kind === 'boss' && this.boss) {
      const b = this.boss, k = zones ? b.mul(ref.part) : Math.min(1, b.mul(ref.part));
      impact ??= { x: b.x, y: b.y + 2, z: b.z, head: false, rank: 'boss' };
      if (zones && isLock(ref.part)) b.puzzle.shot(ref.part, base, att.id);
      weak = k > 1.2 || isLock(ref.part);
      if (zones && !weak) impact = { ...impact, head: false, dull: true };
      real = b.hurt(base * k); killed = b.hp <= 0;
      if (ref.part === 'weak') s.tally.core += real;
    } else if (ref.kind === 'device') {
      const o = this.devices.find((x) => x.id === ref.id);
      if (!o || !this.boss) return null;
      const got = this.boss.puzzle.shot(o.tag, base, att.id);
      if (got > 0) this.host.vucHit(att, true, o.state !== 'ready', got, impact);
      return null;
    } else if (ref.kind === 'side') {
      const gone = this.quest.shot(ref.id, base, att);
      if (gone !== null) this.host.vucHit(att, true, gone, base, impact);
      return null;
    } else return null;
    if (real <= 0) return { killed, cut };
    s.score.damage += real; att.damageDealt += real;
    this.host.vucHit(att, weak, killed, real, impact);
    return { killed, cut };
  }
  /** Sát thương phụ: không nhân hệ số vùng trúng, không tính là một phát trúng. `gun`: do chính viên đạn sinh ra (nổ, cháy, xuyên, nảy), nên hạ quái vẫn là hạ bằng súng. */
  direct(att: Character, o: Mob, dmg: number, gun = false) {
    if (o.hp <= 0 || !this.mobs.get(o.id)) return;
    const wind = o.state === 'wind';
    this.damageUnit(att, { kind: 'mob', id: o.id, part: 'body', t: 0 }, dmg, { x: 0, z: 0 }, false);
    if (o.hp <= 0) this.gifts.felled(att, this.slot(att), o, wind, gun);
  }
  /** Tia điện của súng (`WeaponDef.arc`) nảy sang quái đứng gần con vừa trúng, không xuyên tường. Trả về các tia để vẽ. */
  arc(att: Character, ref: UnitRef, def: WeaponDef, at: { x: number; y: number; z: number }): number[][] {
    const a = def.arc, o = a && ref.kind === 'mob' ? this.mobs.get(ref.id) : null;
    if (!a || !o) return [];
    const d = (q: Mob) => Math.hypot(q.x - o.x, q.z - o.z), r = (v: number) => Math.round(v * 100) / 100, dmg = def.damage * pveMul(def) * a.mul;
    return this.mobs.list.filter((q) => q !== o && q.hp > 0 && d(q) <= a.range && this.clear(o, q)).sort((x, y) => d(x) - d(y)).slice(0, a.count)
      .map((q) => { const k = MOBS[q.kind], ray = [at.x, at.y, at.z, q.x, q.y + k.fly + k.height * 0.6, q.z].map(r); this.direct(att, q, dmg, def.slot === 'primary'); return ray; });
  }
  directBoss(att: Character, dmg: number) { const b = this.boss; if (!b) return; const real = b.hurt(dmg * this.gifts.power(att, this.slot(att), { kind: 'boss', id: 0 })); this.slot(att).score.damage += real; att.damageDealt += real; if (real > 0) this.host.vucHit(att, false, b.hp <= 0, real, { x: b.x, y: b.y + 2, z: b.z, head: false, rank: 'boss' }); }
  /** Dao: chém thứ gần nhất trong tầm trước mặt. */
  stab(c: Character, eye: Vector3, dir: Vector3, range: number, heavy: boolean): boolean {
    const wall = raycastWorld(this.host.boxes, eye, dir, range + 0.6), ref = this.trace(eye, dir, wall?.t ?? range + 0.6);
    if (!ref) return false;
    const def = c.slots.knife!.def;
    this.damageUnit(c, ref, def.damage * pveMul(def) * (heavy ? 2.2 : 1), { x: dir.x, z: dir.z }, ref.kind === 'device');
    return true;
  }
  /** Lựu đạn nổ: tối đa 360 trong 4 m, bị vật cản chặn, không mở giáp, không phá đạo cụ. */
  blast(owner: Character, at: { x: number; y: number; z: number }) {
    const src = { x: at.x, y: at.y + 0.35, z: at.z }, hit = (u: { x: number; y: number; z: number }, ref: UnitRef, pad: number) => {
      const d = Math.max(0, Math.hypot(u.x - src.x, u.z - src.z) - pad), dmg = nadeDamage(d);
      if (dmg <= 0 || !lineOfSight(this.host.boxes, src, { x: u.x, y: u.y + 1, z: u.z }) || !this.throughMouth(src, { x: u.x, y: u.y + 1, z: u.z })) return;
      this.damageUnit(owner, ref, dmg, { x: u.x - src.x, z: u.z - src.z }, false);
    };
    for (const m of [...this.mobs.list]) hit(m, { kind: 'mob', id: m.id, part: 'body', t: 0 }, MOBS[m.kind].radius);
    const b = this.boss;
    if (b?.vulnerable && b.state !== 'dead') hit(b, { kind: 'boss', id: 0, part: 'body', t: 0 }, RULES.nade.boss);
    this.gifts.blast(owner, at);
  }

  /** Người không đứng lồng vào thân boss, toa xe, đạo cụ đặc. */
  private pushOut(dt: number) {
    const out = (c: Character, x: number, z: number, r: number, v = 6) => { const dx = c.pos.x - x, dz = c.pos.z - z, d = Math.hypot(dx, dz) || 0.01; if (d >= r) return; const k = Math.min(r - d, v * dt), nx = c.pos.x + (dx / d) * k, nz = c.pos.z + (dz / d) * k; if (this.fits(nx, c.pos.y, nz)) { c.pos.x = nx; c.pos.z = nz; } };
    const b = this.boss && this.boss.state !== 'dead' ? this.boss : null;
    for (const c of this.host.chars) {
      if (!c.alive) continue;
      if (b?.solid) out(c, b.x, b.z, b.solid);
      if (this.cart) out(c, this.cart.x, this.cart.z, 1.6);
      for (const d of this.devices) { const s = LOOKS[d.look].solid; if (s && d.state !== 'broken' && Math.abs(d.y - c.pos.y) < 1.5 && stands(d, this.time)) out(c, d.x, d.z, s + 0.32, 12); }
    }
  }
  /** Các chỗ khuất sau vật chắn so với ngực boss lúc ra chiêu cả sân (đo bằng tia thật, một lần mỗi sân). */
  shelters() {
    if (this.shelter?.stage === this.stage) return this.shelter.list;
    const h = PULSE[this.kind], b = homeOf(this.kind, this.stage), list: { x: number; z: number }[] = [];
    if (h) {
      const src = { x: b.x, y: h, z: b.z }, blind = (x: number, y: number, z: number) => !lineOfSight(this.host.boxes, src, { x, y, z });
      for (const p of room(this.stage).pieces) {
        if (p.kind !== 'solid' || p.top < 1.6 || p.name === 'wall' || p.name === 'edge') continue;
        const c = this.spot(p.x, p.y), l = dist(c, b) || 1, f = { x: (c.x - b.x) / l, z: (c.z - b.z) / l }, wide = Math.max(p.w, p.d) / 2;
        for (let a = 0.6; a <= wide + 2.6; a += 0.7) for (let s = -wide; s <= wide; s += 0.7) {
          const x = c.x + f.x * a - f.z * s, z = c.z + f.z * a + f.x * s;
          if (inRoom(this.stage, x, z, 0.8) && this.ground.isFree(x, z, 0) && [0.3, 0.5, 1.2, 1.8].every((y) => blind(x, y, z) && blind(x + 0.45, y, z) && blind(x - 0.45, y, z) && blind(x, y, z + 0.45) && blind(x, y, z - 0.45))) list.push({ x, z });
        }
      }
    }
    this.shelter = { stage: this.stage, list };
    return list;
  }
  shelterPath(c: Character): { x: number; z: number; d: number } | null {
    const near = this.shelters().map((p) => ({ ...p, d: dist(p, c.pos) })).sort((a, b) => a.d - b.d);
    if (!near.length) return null;
    if (near[0].d < 0.7) return { ...near[0], d: 0 };
    for (const p of near.slice(0, 4)) { const path = this.host.nav.findPath(c.pos.x, c.pos.z, p.x, p.z, c.pos.y, 0); if (path?.length) return { x: p.x, z: p.z, d: pathLen(c.pos, path) }; }
    return null;
  }

  // ───────────────────────── Đánh dấu ─────────────────────────

  /** Chuột giữa: quái / boss → tập trung bắn, máy → thao tác, người gục → cứu, đất → tập kết. */
  private ping(c: Character) {
    const eye = { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }, cp = Math.cos(c.pitch), dir = { x: -Math.sin(c.yaw) * cp, y: Math.sin(c.pitch), z: -Math.cos(c.yaw) * cp };
    const wall = raycastWorld(this.host.boxes, eye, dir, 80), t = wall?.t ?? 80, ref = this.trace(eye, dir, t), at = { x: eye.x + dir.x * t, y: Math.max(0, eye.y + dir.y * t), z: eye.z + dir.z * t };
    const near = <T extends { x: number; z: number }>(l: T[], r: number) => l.map((o) => ({ o, d: dist(o, at) })).filter((x) => x.d < r).sort((a, b) => a.d - b.d)[0]?.o;
    const base = { by: c.id, until: this.time + RULES.ping, taken: -1 };
    const downed = near(this.host.chars.filter((o) => this.slot(o).state === 'down').map((o) => ({ id: o.id, x: o.pos.x, y: o.pos.y, z: o.pos.z })), 1.8), mach = near(this.devices.filter((o) => this.openDevice(o)), 2.2);
    if (ref && (ref.kind === 'mob' || ref.kind === 'boss')) { const m = ref.kind === 'mob' ? this.mobs.get(ref.id)! : this.boss!; this.order = { ...base, kind: 'attack', id: ref.kind === 'mob' ? ref.id : -1, x: m.x, y: 1.5, z: m.z }; }
    else if (downed) this.order = { ...base, kind: 'revive', id: downed.id, x: downed.x, y: downed.y, z: downed.z };
    else if (mach) this.order = { ...base, kind: 'use', id: mach.id, x: mach.x, y: mach.y, z: mach.z };
    else if (wall && this.ground.isFree(at.x, at.z, at.y)) this.order = { ...base, kind: 'go', id: -1, x: at.x, y: at.y, z: at.z };
    else return;
    this.fx({ k: 'ping', c: c.id, p: this.order.kind, x: this.order.x, y: this.order.y, z: this.order.z });
  }
  private orderDone() {
    const o = this.order!;
    if (o.kind === 'attack') return o.id >= 0 && !this.mobs.get(o.id);
    if (o.kind === 'revive') { const c = this.char(o.id); return !c || this.slot(c).state !== 'down'; }
    return o.kind === 'use' && !this.devices.some((x) => x.id === o.id && this.openDevice(x));
  }
  ranking() { return [...this.slots.values()].filter((s) => this.char(s.id)).sort((a, b) => points(b.score) - points(a.score)); }

  // ───────────────────────── Tạm nghỉ và chơi tiếp ─────────────────────────

  /**
   * Thang dây của trực thăng cứu hộ: có từ lúc hạ xong boss tới lúc cả đội qua khỏi cổng. `t`: giây từ lúc máy bay bắt đầu tới
   * (thang thả xong ở `LADDER_DOWN`), tính theo đồng hồ của trận nên máy nào cũng thấy như nhau.
   */
  get ladder(): { x: number; y: number; z: number; stage: number; t: number } | null {
    const g = this.march; if (this.ended || this.floor >= FLOORS || this.firstPick || !(this.phase === 'hint' || this.phase === 'gift' || (this.phase === 'march' && g?.then === 'floor' && g.step === 0))) return null;
    const stage = g?.from ?? this.stage, p = restSpot(stage); return { x: p.x, y: this.floorAt(p.x, p.z), z: p.z, stage, t: this.phase === 'hint' ? Math.max(0, RULES.hint - this.left) : LADDER_DOWN };
  }
  /** Thang đã thả xong và người này đứng đủ gần để lưu. */
  byLadder(c: Character): boolean { const l = this.ladder; return !!l && l.t >= LADDER_DOWN && c.alive && dist(c.pos, l) <= REST.reach && Math.abs(c.pos.y - l.y) < 1.5; }
  /**
   * Lưu game ở chân thang dây rồi khép phiên: cả đội về sảnh, lần sau chủ phòng bấm "Tiếp tục" là vào lại đúng chỗ này.
   * Người nào trong phòng tới gần cũng lưu được; bản lưu nằm ở máy chủ phòng. Đồng hồ của bản lưu được trả đủ, để lúc vào lại còn thời gian chọn ấn, đi qua cổng.
   */
  private saveAt(c: Character): boolean {
    if (this.client || this.ended || !c.human) return false;
    if (!this.byLadder(c)) { this.fx({ k: 'saveFar', c: c.id }); return false; }
    const run: Run = { ...copy(this.run), status: 'suspended', revision: this.run.revision + 1 }, until = this.time + (this.phase === 'march' ? RULES.march : this.phase === 'gift' ? RULES.gift : RULES.hint);
    if (!this.onSave(run, { ...this.dump(), run, until })) { this.fx({ k: 'saveFail', c: c.id }); return false; }
    this.run = run; this.ended = 'suspended'; this.fx({ k: 'saved', c: c.id, f: this.floor }); this.setPhase('over');
    return true;
  }
  /** Toàn bộ trạng thái của lượt ở ranh giới một nhịp, chỉ gồm dữ liệu thuần. */
  dump(): Snapshot {
    const ht = this.host.time;
    return copy({
      v: SNAP_VERSION, run: this.run, tier: this.tier, floor: this.floor, stage: this.stage, phase: this.phase, wave: this.wave, time: this.time, until: this.until, phaseAt: this.phaseAt, rng: this.rng.s,
      groups: this.groups, pending: this.pendingMobs, lairs: [...this.lairFree].map(([c, v]) => [CAVES.indexOf(c), v]), nextGroup: this.nextGroup, addsAt: this.addsAt, waveKills: this.waveKills, ids: [this.strikeId, this.deviceId, this.extraId, this.mobs.nextId],
      mobs: this.mobs.list.map((o) => ({ ...o, path: null })), strikes: this.strikes.map((s) => ({ ...s, hits: [...s.hits] })), boss: this.boss?.dump() ?? null, bossKind: this.boss?.kind ?? null, devices: this.devices, barriers: this.barriers, fields: this.fields, decoy: this.decoy, crate: this.crate, guardian: this.guardian,
      march: this.march, task: this.task, side: this.quest.dump(), cart: this.cart, early: this.early, water: [this.water, this.waterWant], won: this.won,
      team: this.host.chars.map((c) => ({ id: c.id, human: c.human, slot: this.slot(c), pos: [c.pos.x, c.pos.y, c.pos.z], vel: [c.vel.x, c.vel.y, c.vel.z], yaw: c.yaw, pitch: c.pitch, health: c.health, alive: c.alive, crouch: c.wantCrouch, ground: c.onGround, current: c.current, last: c.lastSlot, grenades: c.grenades, guns: [c.slots.primary!, c.slots.secondary!, ...(c.stowed ? [c.stowed] : [])].map((w) => [w.def.id, w.mag, w.reserve]), reload: Math.max(0, c.reloadEnd - ht), fire: Math.max(0, c.nextFire - ht), draw: Math.max(0, c.drawEnd - ht), kills: c.kills, deaths: c.deaths, dealt: c.damageDealt })),
    }) as Snapshot;
  }
  /** Chạy tiếp một lượt đã lưu, đúng nhịp cũ; đội đứng yên 3 giây để nhìn lại sân. Ai ngồi chỗ nào: xem {@link seatsFor}. */
  resume(s: Snapshot) {
    const ht = this.host.time, team = s.team as any[], seat = seatsFor(team.map((o) => ({ name: o.slot.name, human: o.human })), this.host.chars), to = new Map<number, number>(team.map((o, i) => [o.id, this.host.chars[seat[i]]?.id ?? -9])), id = (v: number) => to.get(v) ?? v;
    this.clearField();
    this.run = { ...s.run, tiers: fullTiers(s.run.tiers), status: 'active', revision: s.run.revision + 1 }; this.firstDue = false;   // lượt lưu từ bản trước chạy tiếp lịch mốc cũ
    this.tier = s.tier; this.floor = s.floor; this.stage = s.stage; this.phase = s.phase; this.wave = s.wave; this.skew = s.time - ht; this.until = s.until; this.phaseAt = s.phaseAt; this.rng.s = s.rng;
    this.groups = s.groups; this.pendingMobs = s.pending; this.lairFree = new Map(s.lairs.map(([i, v]: [number, number]) => [CAVES[i], v])); this.nextGroup = s.nextGroup; this.addsAt = s.addsAt; this.waveKills = s.waveKills; [this.strikeId, this.deviceId, this.extraId, this.mobs.nextId] = s.ids;
    this.mobs.list = s.mobs.map((o: Mob) => ({ ...o, target: id(o.target) }));
    this.strikes = s.strikes.map((k: any) => ({ ...k, hits: new Set((k.hits as number[]).map(id)) }));
    this.devices = s.devices.map((d: Device) => ({ ...d, user: id(d.user) })); this.barriers = s.barriers; this.fields = s.fields.map((f: Field) => ({ ...f, owner: id(f.owner), done: f.k === 'med' || f.k === 'lotus' ? Object.fromEntries(Object.entries(f.done).map(([k, v]) => [id(+k), v])) : f.done }));
    this.decoy = s.decoy && { ...s.decoy, c: id(s.decoy.c) }; this.crate = s.crate && { ...s.crate, taken: s.crate.taken.map(id) }; this.guardian = s.guardian; this.task = s.task; this.cart = s.cart; this.early = s.early; [this.water, this.waterWant] = s.water; this.won = s.won;
    this.quest.load(s.side, id);
    if (s.boss) {
      const keep = this.devices;
      this.boss = new Beast(s.bossKind, this);
      this.boss.load(s.boss, id);
      this.devices = keep;
      this.deviceId = s.ids[1];
      this.bossGone = this.boss.state === 'dead';
    }
    team.forEach((o, i) => {
      const c = this.host.chars[seat[i]];
      if (!c) return;
      const v: Slot = { ...o.slot, id: c.id, name: c.name, ready: false };
      if (typeof v.g.cd === 'number') v.g = v.gift ? { [v.gift]: v.g as unknown as GiftState } : {};   // lượt lưu từ bản một món
      v.took ??= v.gift ? [v.gift] : [];
      if (v.use?.kind === 'revive') v.use.id = id(v.use.id);
      v.took = [...new Set(v.took.map((g) => OLD_IDS[g] ?? g))].filter((g) => GIFTS[g]);
      { const drop = keyed(v).slice(0, -SKILL_MAX); v.took = v.took.filter((g) => !drop.includes(g)); }
      if (!v.offer?.length || v.offer.some((g) => !GIFTS[g])) { v.offer = this.phase === 'hint' || this.phase === 'gift' ? offers(this.run, this.pickNo, i, v.took) : []; v.pick = -1; }   // lượt lưu từ bản 48 bảo vật
      for (const g of Object.values(v.g)) g.re = 0;
      v.gun.relic ??= false;
      if (WEAPONS[v.gun.primary].forge) v.gun = { ...v.gun, primary: LOADOUT.primary, relic: true };   // lượt lưu lúc súng tạo tác còn thay hẳn súng chính
      this.slots.set(c.id, v);
      c.prepareRound('defend', false);
      c.pos.set(o.pos[0], o.pos[1], o.pos[2]); c.prevPos.copy(c.pos); c.vel.set(o.vel[0], o.vel[1], o.vel[2]); c.yaw = o.yaw; c.pitch = o.pitch; c.health = o.health; c.alive = o.alive; c.wantCrouch = o.crouch; c.onGround = o.ground; c.grenades = o.grenades; c.refreshGrenadeSlot();
      (['primary', 'secondary'] as const).forEach((k, j) => { const [gun, mag, reserve] = o.guns[j]; const w = newWeapon(gun); w.mag = mag; w.reserve = reserve; c.slots[k] = w; });
      const relic = this.forged(v), [gun, mag, reserve] = o.guns[2] ?? [];
      c.stowed = relic ? newWeapon(gun ?? (v.gun.relic ? v.gun.primary : relic)) : null;
      this.fitMags(c);
      if (c.stowed) { if (gun) { c.stowed.mag = mag; c.stowed.reserve = reserve; } else this.fillGun(c, c.stowed); }
      c.current = o.current; c.lastSlot = o.last; const T = RULES.thaw; c.reloadEnd = o.reload ? ht + T + o.reload : 0; c.nextFire = ht + T + o.fire; c.drawEnd = ht + T + o.draw; c.kills = o.kills; c.deaths = o.deaths; c.damageDealt = o.dealt;
      if (!c.alive) c.deathTime = ht;
    });
    // Phòng có thêm người so với lúc lưu (lượt đi một mình, nay rủ bạn): vào cạnh người đầu tiên với đồ ban đầu
    const lead = this.host.chars[0];
    for (const c of this.host.chars.filter((_, k) => !seat.includes(k))) { this.refill(c); this.place(c, lead.pos); c.yaw = lead.yaw; }
    if (this.boss) this.shelters();
    this.march = s.march; this.setDoors();
    this.thaw = RULES.thaw;
    this.fx({ k: 'resume', f: this.floor });
  }

  // ───────────────────────── Mạng ─────────────────────────

  /** Ảnh chụp đầy đủ: máy khách vào lại cũng dựng được từ đúng một gói. Thời gian gửi dạng "còn bao lâu". Không gửi tên các boss và lá quà chưa tới lượt. */
  net(): Record<string, unknown> {
    const t = this.time, L = (v: number) => (v > t ? r2(Math.min(999, v - t)) : 0), k = this.task, ahead = this.phase === 'hint' || (this.phase === 'gift' && !this.firstPick) || this.phase === 'march' ? 1 : 0;
    return {
      mr: this.march ? [this.march.from, this.march.to, this.march.then === 'station' ? 1 : 0, this.march.step] : 0,
      p: PHASES.indexOf(this.phase), f: this.floor, s: this.stage, w: this.wave, l: L(this.until), ti: this.tier, won: this.won ? 1 : 0, ed: this.ended, en: this.enemies, wa: r2(this.water), di: this.defeatInfo, th: r1(this.thaw), se: this.run.seals, op: this.openT >= 0 ? [L(this.openEnd), this.openN] : 0, gt: TIER_ORDER.indexOf(tierAt(this.run, this.pickNo)), id: this.run.id, o: this.run.order.slice(0, this.floor + ahead).map((b) => BOSS_IDS.indexOf(b)),
      ta: k ? [k.kind, k.name, r2(k.x), r2(k.y), r2(k.z), k.r, r1(k.got), k.need, k.on ? 1 : 0, k.foe ? 1 : 0] : 0, c: this.cart ? [r2(this.cart.x), r2(this.cart.z), r1(this.cart.went), this.cart.moving ? 1 : 0, r2(this.cart.yaw)] : 0, g: [this.guardian.state, this.guardian.max ? r2(this.guardian.hp / this.guardian.max) : 0],
      m: this.mobs.list.map((o) => [o.id, MOB_KINDS.indexOf(o.kind), r2(o.x), r2(o.y), r2(o.z), r2(o.yaw), r2(o.hp / o.max), MOB_STATES.indexOf(o.state), r2(t - o.at), L(o.until), r2(o.seed), L(o.chill), L(o.shield), r2(Math.max(-9, o.struck - t)), L(o.burn ?? 0), r2(Math.max(-9, o.swung - t))]), bb: L(this.forge.bossBurn),
      k: this.strikes.map((q) => [q.id, q.src, q.shape, r2(t - q.start), r2(q.fire - t), r2(q.until - t), q.mark ? 1 : 0, q.owner, q.sweep ?? 0]),
      b: this.boss ? [BOSS_IDS.indexOf(this.boss.kind), this.boss.net()] : 0,
      d: this.devices.map((o) => [o.id, o.tag, o.look, DEVICE_ACTS.indexOf(o.act), o.label, r2(o.x), r2(o.y), r2(o.z), DEVICE_STATES.indexOf(o.state), r2(o.hp), L(o.until), o.tell, o.born === undefined ? null : r2(Math.max(-99, o.born - t)), o.up === undefined ? null : r2(Math.max(-99, o.up - t))]),
      bw: this.barriers.map((b) => [b.id, r2(b.x), r2(b.z), r2(b.yaw), b.w, b.h, L(b.until), b.look]), si: this.quest.net(), fi: this.fields.filter((f) => f.k !== 'lob').map((f) => [f.id, f.k, r2(f.x), r2(f.z), r2(f.yaw), f.r, f.len, L(f.until)]), dc: this.decoy ? [r2(this.decoy.x), r2(this.decoy.z), L(this.decoy.until), this.decoy.c] : 0, cr: this.crate ? [r2(this.crate.x), r2(this.crate.y), r2(this.crate.z), L(this.crate.until), this.crate.taken] : 0,
      u: [...this.slots.values()].map((u) => [u.id, STATES.indexOf(u.state), r1(u.bleed), L(u.guard), L(u.slow), L(u.grey), L(u.scent), u.use ? [u.use.kind, u.use.id, r2(u.use.held), u.use.need, u.use.label] : 0, u.heal ? L(u.heal.until) : 0, u.kits, u.gift ?? 0, Object.entries(u.g).filter(([k, g]) => GIFTS[k] && (g.cd > t || g.until > t || (COUNTED.has(k) && g.n > 0))).map(([k, g]) => [GIFT_IDS.indexOf(k), L(g.cd), L(g.until), COUNTED.has(k) ? g.n : 0]), u.pick, L(u.shield.until) ? r1(u.shield.hp) : 0, L(u.haste.until) ? [u.haste.mul, L(u.haste.until)] : 0, u.ready ? 1 : 0, 0, [Math.round(u.score.damage), u.score.rescues, u.score.objectives, u.score.stages], [u.gun.primary, u.gun.secondary], u.ammoAt.map((a) => L(a + this.gifts.ammoCool(u))), u.hit ? u.hit.src : 0, u.task, [u.tally.steps, u.tally.rescue, u.tally.cuts, Math.round(u.tally.core)], u.took.map((g) => GIFT_IDS.indexOf(g)), this.phase === 'gift' ? u.offer.map((g) => GIFT_IDS.indexOf(g)) : 0, this.netStowed(u.id)]),
    };
  }
  applyNet(n: any) {
    if (!n || !Array.isArray(n.m) || !Array.isArray(n.u)) return;
    const t = this.time;
    this.phase = PHASES[n.p] ?? 'prep'; this.floor = n.f; this.stage = n.s; this.wave = n.w; this.until = t + n.l; if (isTier(n.ti)) this.tier = n.ti; this.won = !!n.won; this.ended = n.ed; this.openEnd = n.op ? t + n.op[0] : -1; if (n.op) this.openN = n.op[1]; this.netEnemies = n.en; this.water = n.wa; this.defeatInfo = n.di; this.thaw = n.th;
    this.march = n.mr ? { from: n.mr[0], to: n.mr[1], then: n.mr[2] ? 'station' : 'floor', step: n.mr[3], at: t } : null; this.setDoors();
    this.run.seals = n.se; if (this.floor < FLOORS) this.run.tiers[this.pickNo] = TIER_ORDER[n.gt] ?? 'bac'; this.run.id = n.id; this.run.order = n.o.map((i: number) => BOSS_IDS[i]);
    this.task = n.ta ? { kind: n.ta[0], name: n.ta[1], x: n.ta[2], y: n.ta[3], z: n.ta[4], r: n.ta[5], got: n.ta[6], need: n.ta[7], on: !!n.ta[8], foe: !!n.ta[9] } : null;
    this.cart = n.c ? { x: n.c[0], z: n.c[1], yaw: n.c[4] ?? railAt(n.c[2]).yaw, went: n.c[2], moving: !!n.c[3] } : null; this.guardian.state = n.g[0]; this.guardian.hp = n.g[1]; this.guardian.max = 1;
    this.quest.applyNet(n.si);
    const old = new Map(this.mobs.list.map((o) => [o.id, o]));
    this.mobs.list = n.m.map((a: any[]) => {
      const o = old.get(a[0]) ?? ({ id: a[0], kind: MOB_KINDS[a[1]], vel: { x: 0, y: 0, z: 0 }, max: 1, lair: -1, target: -1, chillMul: 1 } as unknown as Mob);
      return Object.assign(o, { x: a[2], y: a[3], z: a[4], yaw: a[5], hp: a[6], state: MOB_STATES[a[7]], at: t - a[8], until: t + a[9], seed: a[10], chill: t + a[11], shield: t + a[12], struck: t + a[13], burn: t + (a[14] ?? 0), swung: t + (a[15] ?? -9) });
    });
    this.strikes = n.k.map((a: any[]) => ({ id: a[0], src: a[1], shape: a[2], start: t - a[3], fire: t + a[4], until: t + a[5], mark: !!a[6], owner: a[7], sweep: a[8] || undefined, dmg: 0, hits: new Set() }));
    this.devices = n.d.map((a: any[]) => ({ id: a[0], tag: a[1], look: a[2], act: DEVICE_ACTS[a[3]], label: a[4], x: a[5], y: a[6], z: a[7], state: DEVICE_STATES[a[8]], hp: a[9], until: t + a[10], user: -1, tell: a[11], ...(a[12] == null ? {} : { born: t + a[12] }), ...(a[13] == null ? {} : { up: t + a[13] }) }));
    this.barriers = n.bw.map((a: any[]) => ({ id: a[0], x: a[1], z: a[2], yaw: a[3], w: a[4], h: a[5], until: t + a[6], owner: 0, look: a[7] }));
    this.fields = n.fi.map((a: any[]) => ({ id: a[0], k: a[1], x: a[2], z: a[3], yaw: a[4], r: a[5], len: a[6], until: t + a[7], owner: 0, done: {} }));
    this.decoy = n.dc ? { x: n.dc[0], z: n.dc[1], until: t + n.dc[2], c: n.dc[3] } : null; this.crate = n.cr ? { x: n.cr[0], y: n.cr[1], z: n.cr[2], until: t + n.cr[3], taken: n.cr[4] } : null;
    this.forge.bossBurn = t + (n.bb ?? 0);
    if (!n.b) this.boss = null;
    else { const kind = BOSS_IDS[n.b[0]]; if (this.boss?.kind !== kind) this.boss = new Beast(kind, this); this.boss.applyNet(n.b[1]); }
    for (const a of n.u) {
      const c = this.char(a[0]);
      if (!c) continue;
      const s = this.slot(c);
      s.state = STATES[a[1]]; s.bleed = a[2]; s.guard = t + a[3]; s.slow = t + a[4]; s.grey = t + a[5]; s.scent = t + a[6];
      s.use = a[7] ? { kind: a[7][0], id: a[7][1], held: a[7][2], need: a[7][3], label: a[7][4] } : null; s.heal = a[8] ? { until: t + a[8] } : null; s.kits = a[9];
      s.gift = a[10] && GIFTS[a[10]] ? a[10] : null; s.took = (a[23] ?? []).map((i: number) => GIFT_IDS[i] ?? ''); s.offer = (a[24] || []).map((i: number) => GIFT_IDS[i] ?? ''); s.g = Object.fromEntries(a[11].map(([i, cd, until, n]: number[]) => [GIFT_IDS[i], { ...noGift(), cd: t + cd, until: t + until, n: n ?? 0 }])); s.pick = a[12]; s.shield = { hp: a[13], until: a[13] ? t + 1 : 0 }; s.haste = a[14] ? { mul: a[14][0], until: t + a[14][1] } : { mul: 1, until: 0 }; s.ready = !!a[15];
      s.score = { damage: a[17][0], rescues: a[17][1], objectives: a[17][2], stages: a[17][3] }; s.gun = { primary: a[18][0], secondary: a[18][1], relic: !!a[25] && !WEAPONS[a[25][0] as WeaponId]?.forge };
      { const id = a[25]?.[0] as WeaponId | undefined; c.stowed = id && WEAPONS[id] ? (c.stowed?.def.id === id ? c.stowed : newWeapon(id)) : null; if (c.stowed) { c.stowed.mag = a[25][1]; c.stowed.reserve = a[25][2]; } }
      s.ammoAt = a[19].map((v: number) => t + v - this.gifts.ammoCool(s)); s.hit = a[20] ? { src: a[20], at: t } : null; s.task = a[21]; s.tally = { steps: a[22][0], rescue: a[22][1], cuts: a[22][2], core: a[22][3] };
      this.pace(c, s);
    }
  }
  /** Súng chính đang cất, gửi cho máy khách; 0: không có. Khẩu đang dùng đi cùng nhân vật (session.ts). */
  private netStowed(id: number) { const w = this.char(id)?.stowed; return w ? [w.def.id, w.mag, w.reserve] : 0; }
  private netEnemies = 0;
}
