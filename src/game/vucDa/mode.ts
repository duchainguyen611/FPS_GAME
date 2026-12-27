import type { Vector3 } from 'three';
import { blockedAt, lineOfSight, raycastWorld, STEP_HEIGHT, supportBelow, type AABB } from '../../world/collision';
import { mapCaveGates, mapDoors, mapPropBoxes } from '../../world/kheVong/data';
import { CAVE, cavesOf, inRoom, marks, overHole, room, ROOMS, setCaveGate, setDoor, setPropBox, toRoom, toWorld, type Cave, type Door, type PropBox } from '../../world/kheVong/layout';
import type { NavGrid } from '../../world/nav';
import { newWeapon, type Character } from '../character';
import type { InputSource } from '../../net/netInput';
import { WEAPONS, type GrenadeId, type Slot as GunSlot, type WeaponDef, type WeaponId } from '../weapons';
import { makeBoss, type Boss, type BossState, Dragon } from './boss';
import { VucDaBots } from './bots';
import { BODY, BALANCE, BOSS_RULES, BOTS, DODGE, isTier, LOADOUT, MOB_KINDS, MOBS, PACE, pveMul, RULES, TIERS, type BossKind, type Machine, type MobKind, type Tier, type UpKind } from './config';
import { lineUp, stoop, Mobs, rayUnit, part, type Mob, type MobState, type Unit } from './mobs';
import { canUp, defaultUp, enemyDamage, enemyHp, gunMul, maxHp, nadeDamage, noScore, noUps, planWave, points, reserveMul, reviveHp, reviveTime, seeded, wavesOf, type Score, type Ups } from './rules';
import { along, dist, fwd, inside, type Shape, type Strike } from './strikes';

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

export type Phase = 'prep' | 'wave' | 'gap' | 'boss' | 'slain' | 'gather' | 'rest' | 'retry' | 'victory' | 'defeat' | 'over';
export interface MachineObj {
  id: number; kind: Machine; x: number; y: number; z: number; label: string;
  /** off: chưa dùng; ready: đang cần; latched: tời đã chốt; cool: đang hồi; done: xong. */
  state: 'off' | 'ready' | 'latched' | 'cool' | 'done'; until: number; held: number; user: number;
}
export interface Use { kind: 'revive' | 'machine' | 'ammo'; id: number; held: number; need: number; label: string }
export interface Slot {
  id: number; name: string; state: 'up' | 'down' | 'out'; bleed: number;
  /** Bảo vệ sau khi được cứu; miễn sát thương ngắn sau đòn lớn; miễn kéo; chậm; trói. */
  guard: number; big: number; pullFree: number; slow: number; cocoon: number; root: number;
  use: Use | null; heal: { until: number; target: number } | null; kits: number;
  ups: Ups; pick: UpKind | null; ready: boolean; score: Score;
  gun: { primary: WeaponId; secondary: WeaponId }; ammoAt: number[]; dryAt: number; dryNext: number;
  hit: { src: string; at: number } | null; task: string; seen: number; safe: { x: number; y: number; z: number };
  tally: { winch: number; rescue: number; cocoon: number; core: number };
}
/** Sự kiện chỉ để trình diễn (mọi máy). */
export type VucFx = { k: string } & Record<string, any>;
/** Riêng cho HUD của người bắn. Không dùng để tính hệ số sát thương. */
export interface VucImpact { x: number; y: number; z: number; head: boolean; rank: 'mob' | 'elite' | 'boss'; /** Trúng chỗ bọc giáp của boss, ăn dưới nửa sát thương. */ dull?: boolean }
export interface UnitRef { kind: 'mob' | 'boss' | 'rope' | 'cocoon'; id: number; part: string; t: number; impact?: VucImpact }

// Hộp đầu bám theo kích thước mô hình. Chỉ thử trên tia đã trúng, không thêm vùng trúng đạn.
const FACES: Record<MobKind, ReturnType<typeof part>[]> = {
  bat_nhay: [part('head', -0.22, 0.29, -0.56, 0.22, 0.65, -0.14)],
  tho_lo: [part('head', -0.22, 1.39, -0.34, 0.22, 1.84, 0.12)],
  phun_bun: [part('head', -0.27, 0.78, -0.73, 0.27, 1.2, -0.11)],
  keo_cap: [part('head', -0.21, 1.88, -0.37, 0.21, 2.3, 0.05)],
  mai_da: [part('head', -0.36, 2.17, -1.07, 0.36, 2.81, -0.47)],
  be_tru: [part('head', -0.39, 3.15, -0.66, 0.39, 3.95, 0.14)],
  goi_bay: [part('head', -0.29, 2.16, -0.65, 0.29, 2.62, 0.06)],
};

interface Checkpoint { stage: number; boss: boolean; slots: Map<number, { ups: Ups; score: Score; gun: Slot['gun'] }> }

const PHASES: Phase[] = ['prep', 'wave', 'gap', 'boss', 'slain', 'gather', 'rest', 'retry', 'victory', 'defeat', 'over'];
const MSTATES: MachineObj['state'][] = ['off', 'ready', 'latched', 'cool', 'done'];
const MOB_STATES: MobState[] = ['walk', 'wind', 'act', 'howl', 'pull'];
const BSTATES: BossState[] = ['intro', 'ready', 'select', 'track', 'warn', 'active', 'recover', 'exposed', 'shift', 'dead'];
const MKINDS: Machine[] = ['breaker', 'valve', 'cabinet', 'latch', 'winch', 'power'];
const BOSS_KINDS: BossKind[] = ['thiet_giac', 'liem_trieu', 'hac_long_dia_tam'];
/** Quãng đi bộ từ chỗ đứng qua hết các mốc (findPath không kèm điểm xuất phát). */
const pathLen = (from: { x: number; z: number }, path: { x: number; z: number }[]) => path.reduce((n, q, i) => n + dist(q, i ? path[i - 1] : from), 0);
/** Hang quái của từng ải (chỉ số ải − 1). */
const LAIRS = ROOMS.map((r) => cavesOf(r.id));
/** Hộp va chạm của quái còn trong hang: như của người nhưng không có lưới chắn miệng hang; tính một lần cho mỗi bản đồ. */
const lairBoxesOf = new WeakMap<AABB[], AABB[]>();
function lairBoxes(boxes: AABB[], gates: AABB[]): AABB[] {
  let l = lairBoxesOf.get(boxes);
  if (!l) { const cut = new Set(gates); lairBoxesOf.set(boxes, l = boxes.filter((b) => !cut.has(b))); blockedAt(l, 0, 0, 0, 0.1, 0.1); }   // hỏi thử một lần: dựng sẵn lưới tra, khỏi khựng lúc quái đầu tiên ra
  return l;
}
interface Pending { kind: MobKind; x: number; z: number; at: number; summoned: boolean; old?: Mob }
const r1 = (v: number) => Math.round(v * 10) / 10, r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Bộ điều khiển trận Vực Đá Thức Giấc (Diem_Nong_Vuc_Da_5P.md mục 02–05, 11). Máy chủ phòng chạy toàn bộ luật ở đây;
 * máy khách giữ cùng lớp này nhưng chỉ chép ảnh chụp trạng thái (applyNet) để HUD và hình đọc chung một nguồn.
 */
export class VucDaMode {
  phase: Phase = 'prep';
  stage = 1; wave = 0; until = 0; attempt = 0;
  tickets: number;
  won = false;
  readonly mobs = new Mobs(this);
  strikes: Strike[] = [];
  boss: Boss | null = null;
  machines: MachineObj[] = [];
  readonly slots = new Map<number, Slot>();
  cart: { x: number; z: number; went: number; moving: boolean } | null = null;
  /** Giây đã giữ vòng ở 1C; −1: không có nhiệm vụ này. */
  hold = -1;
  /** Mức nước nhà bơm 1 → 0. */
  water = 1;
  waterWant = 1;
  bots: VucDaBots;
  onFx: (e: VucFx) => void = () => {};
  /** Lệnh chuột giữa của người thật: bot nghe theo trong 8 giây. */
  order: { by: number; kind: 'attack' | 'use' | 'revive' | 'go'; id: number; x: number; z: number; y: number; until: number; taken: number } | null = null;
  defeatInfo = '';
  readonly stats = { mobStuck: 0, skipped: 0, rush: 0, pillar: 0, discharge: 0, cabinet: 0, winch: 0, winchMiss: 0, spawned: 0, base: 0, downs: {} as Record<string, number>, hits: {} as Record<string, number>, rescues: 0, retries: 0, dry: 0, falls: 0, botStuck: 0, times: [] as { s: string; t: number }[], logs: [] as string[] };
  private groups: MobKind[][] = [];
  private pendingMobs: Pending[] = [];
  /** Lúc hang rảnh lại sau nhóm vừa ra: hai nhóm không chồng nhau trong một hang. */
  private lairFree = new Map<Cave, number>();
  private nextGroup = 0;
  private strikeId = 1;
  private machineId = 1;
  private doors: Door[];
  private gates: AABB[];
  /** Hộp chặn của thùng đạn và máy móc cả năm sân. */
  private props: PropBox[];
  private propKey = -1;
  /** Hộp va chạm cho quái còn trong hang (không có lưới chắn miệng). */
  readonly lairBoxes: AABB[];
  /** Lưới đi lại của người và bot: như host.nav, nhưng trong hang và sát miệng hang coi như không có chỗ đứng. */
  readonly ground: NavGrid;
  private save!: Checkpoint;
  private rng: () => number;
  private shelter: { x: number; z: number }[] | null = null;
  private bossGone = false;
  private phaseAt = 0;

  constructor(readonly host: VucHost, public tier: Tier, readonly seed: number, readonly client = false) {
    this.rng = seeded(seed);
    this.tickets = TIERS[tier].tickets;
    this.doors = mapDoors(host.boxes);
    this.gates = mapCaveGates(host.boxes);
    this.props = mapPropBoxes(host.boxes);
    this.lairBoxes = lairBoxes(host.boxes, this.gates);
    for (const g of this.gates) setCaveGate(g, true);   // lưới đi lại đã dựng lúc lưới chắn còn hạ, nên quái vẫn có đường từ hang ra
    const nav = host.nav, open = (x: number, z: number, y?: number) => !this.caveAt(x, z, RULES.lair.near) && nav.isFree(x, z, y);
    this.ground = Object.assign(Object.create(nav) as NavGrid, {
      isFree: open, findPath: ((...a) => nav.findPath(...a)) as NavGrid['findPath'],
      walkable: ((ax, az, bx, bz, ay, by) => !this.caveAt(bx, bz, RULES.lair.near) && nav.walkable(ax, az, bx, bz, ay, by)) as NavGrid['walkable'],
    });
    this.bots = new VucDaBots(this);
  }

  /** Rời chế độ: hạ lưới chắn miệng hang, dựng lại mọi hộp máy, trả bản đồ như lúc mới dựng. */
  dispose() { for (const g of this.gates) setCaveGate(g, false); for (const p of this.props) setPropBox(p, true); this.propKey = -1; }
  /** Gọi sau mỗi lần đổi danh sách máy: thùng đạn luôn chặn, máy chỉ chặn khi đang có mặt trên sân (không để lại tường vô hình). Ai đứng ở chỗ hộp vừa dựng thì dời ra cạnh. */
  private syncProps() {
    const key = this.stage * 1e6 + (this.machines[this.machines.length - 1]?.id ?? 0) * 10 + this.machines.length;
    if (key === this.propKey) return;   // máy khách gọi hàm này mỗi gói mạng
    this.propKey = key;
    for (const p of this.props) {
      const on = p.mark === 'A' || (p.stage === this.stage && this.machines.some((o) => dist(o, p) < 0.5)), was = p.box.maxY > p.y;
      setPropBox(p, on);
      if (!on || was || this.client) continue;
      for (const o of [...this.host.chars.filter((c) => c.alive).map((c) => c.pos), ...this.mobs.list]) if (o.y < p.top && o.x > p.box.minX - BODY.radius && o.x < p.box.maxX + BODY.radius && o.z > p.box.minZ - BODY.radius && o.z < p.box.maxZ + BODY.radius) this.stepAside(o);
    }
  }
  /** Dời một thân ra chỗ trống gần nhất quanh đó. */
  private stepAside(o: { x: number; y: number; z: number }) {
    for (let r = 0.5; r <= 4; r += 0.25) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = o.x + Math.sin(a) * r, z = o.z + Math.cos(a) * r; if (this.fits(x, o.y, z)) { o.x = x; o.z = z; return; } }
  }
  /** Các hang quái của ải đang đánh. */
  get caves(): readonly Cave[] { return LAIRS[this.stage - 1] ?? []; }
  /** Hang chứa điểm này (từ mặt vách trở vào; `pad` nới ra mọi phía); null: đang ở ngoài sân. */
  caveAt(x: number, z: number, pad = 0): Cave | null {
    if (Math.abs(x) < room(this.stage).width / 2 - pad) return null;   // hầu hết câu hỏi dừng ở đây
    for (const c of this.caves) if (c.side * x > 0 && Math.abs(z - c.z) < CAVE.width / 2 + pad) return c;
    return null;
  }
  /** Vách đá là hộp vô hình với đạn và tầm nhìn: điểm `b` nằm trong hang thì đường từ `a` phải lọt đúng miệng hang. */
  throughMouth(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }): boolean {
    const c = this.caveAt(b.x, b.z);
    if (!c || (a.x - c.wall) * c.side >= 0) return true;
    const k = (c.wall - a.x) / (b.x - a.x), z = a.z + (b.z - a.z) * k;
    return z > c.minZ && z < c.maxZ && a.y + (b.y - a.y) * k < CAVE.height;
  }
  get time() { return this.host.time; }
  rand = () => this.rng();
  chars() { return this.host.chars; }
  char(id: number): Character | null { return this.host.chars.find((c) => c.id === id) ?? null; }
  slot(c: Character): Slot {
    let s = this.slots.get(c.id);
    if (!s) this.slots.set(c.id, s = {
      id: c.id, name: c.name, state: 'up', bleed: 0, guard: 0, big: 0, pullFree: 0, slow: 0, cocoon: 0, root: 0, use: null, heal: null, kits: 1, ups: noUps(), pick: null, ready: false, score: noScore(),
      gun: { primary: BOTS.find((b) => b.name === c.name)?.gun ?? LOADOUT.primary, secondary: LOADOUT.secondary }, ammoAt: this.freshAmmo(), dryAt: 0, dryNext: 0, hit: null, task: '', seen: 0, safe: { x: c.pos.x, y: 0, z: c.pos.z },
      tally: { winch: 0, rescue: 0, cocoon: 0, core: 0 },
    });
    return s;
  }
  /** Kéo đủ hai tời: người chốt mỗi bên được tính một thao tác mục tiêu. */
  creditWinch(o: MachineObj) { const s = this.slots.get(o.user); if (s) { s.score.objectives++; s.tally.winch++; } }
  standing(c: Character) { return c.alive && this.slot(c).state === 'up'; }
  /** Những người còn đứng. */
  up() { return this.host.chars.filter((c) => this.standing(c)); }
  /**
   * Chỗ trống thật cho một thân người / quái: lưới đi lại trống và thân không chạm hộp nào cao hơn một bậc.
   * Mọi chỗ đẩy, kéo phải hỏi hàm này: lún vào tường dài dù 1 cm thì bộ va chạm gỡ ra ở đầu tường, cách hang cả trăm mét.
   */
  fits(x: number, y: number, z: number) { return this.ground.isFree(x, z, y) && !blockedAt(this.host.boxes, x, y + STEP_HEIGHT, z, BODY.radius, BODY.height - STEP_HEIGHT); }
  /** Như `fits`, cho quái còn trong hang: lòng hang và miệng hang đều đứng được. */
  fitsLair(x: number, y: number, z: number) { return this.host.nav.isFree(x, z, y) && !blockedAt(this.lairBoxes, x, y + STEP_HEIGHT, z, BODY.radius, BODY.height - STEP_HEIGHT); }
  /** Độ cao mặt sàn / dốc / bệ thấp tại một điểm. */
  floor(x: number, z: number) { return Math.max(0, supportBelow(this.host.boxes, x, 1.3, z, 0.25, 3)); }
  hpOf(base: number) { return enemyHp(base, this.tier); }
  /** Đang chiếu phim ra mắt boss. */
  get scene() { return this.phase === 'slain' || (this.phase === 'boss' && this.boss?.state === 'intro'); }
  /** Đang được mua súng / chọn nâng cấp. */
  get shopping() { return this.phase === 'prep' || this.phase === 'rest'; }
  get fighting() { return this.phase === 'wave' || this.phase === 'boss' || this.phase === 'gap'; }
  get left() { return Math.max(0, this.until - this.time); }
  get enemies() { return this.mobs.list.length + this.pendingMobs.length + this.groups.reduce((n, g) => n + g.length, 0); }
  get waveDef() { return wavesOf(this.stage)[this.wave]; }
  log(s: string) { if (this.stats.logs.length < 200) this.stats.logs.push(`[${this.time.toFixed(1)} s] ải ${this.stage} ${s}`); }
  fx(e: VucFx) { this.onFx(e); if (!this.client) this.host.emit({ t: 'vuc', ev: e }); }
  private setPhase(p: Phase, secs = 0) {
    this.stats.times.push({ s: `${this.stage}:${this.phase}${this.phase === 'wave' ? this.waveDef?.id : ''}`, t: +(this.time - this.phaseAt).toFixed(1) });
    this.phaseAt = this.time;
    this.phase = p; this.until = this.time + secs;
    this.fx({ k: 'state', p, s: this.stage, w: this.wave, boss: !!this.boss });
  }

  // ───────────────────────── Vòng đời trận ─────────────────────────

  begin() {
    this.phaseAt = this.time;
    for (const c of this.host.chars) { c.prepareRound('defend', false); this.slot(c); }
    this.enterStage(1, true);
    this.setPhase('prep', RULES.ready);
  }

  /** Sang ải: đưa người về chỗ xuất phát (ai đã tự đi vào sân thì giữ chỗ), hồi đầy, lưu mốc. */
  private enterStage(stage: number, placeAll: boolean) {
    this.stage = stage; this.wave = 0;
    this.clearField();
    for (const d of this.doors) setDoor(d, true);   // đóng trước khi xét chỗ đứng: ai đang ở khung cửa thì về chỗ xuất phát, không bị kẹp
    const spots = marks(stage, 'P');
    this.host.chars.forEach((c, i) => {
      const s = this.slot(c), stay = !placeAll && s.state === 'up' && inRoom(stage, c.pos.x, c.pos.z, 0.6) && this.fits(c.pos.x, c.pos.y, c.pos.z);
      if (!stay) this.place(c, spots[i % spots.length]);
      this.refill(c);
    });
    this.machines = []; this.cart = null; this.hold = -1; this.water = this.waterWant = 1;
    if (stage === 1) marks(1, 'F').forEach((p, i) => this.addMachine('breaker', p, i ? 'Cầu dao phải' : 'Cầu dao trái', 'off'));
    if (stage === 3) marks(3, 'V').forEach((p, i) => this.addMachine('valve', p, i ? 'Van đông' : 'Van tây', 'off'));
    if (stage === 4) { marks(4, 'F').forEach((p, i) => this.addMachine('latch', p, `Chốt ${i + 1}`, 'off')); const p = marks(4, 'C')[0]; this.cart = { x: p.x, z: p.z, went: 0, moving: false }; }
    if (stage === 5) marks(5, 'W').forEach((p, i) => this.addMachine('power', p, i ? 'Nguồn tời phải' : 'Nguồn tời trái', 'off'));
    this.syncProps();
    this.checkpoint(false);
  }
  private place(c: Character, p: { x: number; y: number; z: number }) {
    c.pos.set(p.x, p.y, p.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = 0; c.pitch = 0; c.onGround = true;
    this.slot(c).safe = { x: p.x, y: p.y, z: p.z };
  }
  /** Hồi đầy máu, đạn, túi, lựu đạn và dựng dậy. */
  private refill(c: Character) {
    const s = this.slot(c);
    s.state = 'up'; s.bleed = 0; s.use = null; s.heal = null; s.cocoon = s.root = s.slow = s.guard = s.big = 0; s.kits = 1; s.hit = null; s.ready = false; s.dryAt = 0;
    s.ammoAt = this.freshAmmo();
    const yaw = c.yaw;
    c.alive = true;
    c.prepareRound('defend', false);
    c.yaw = yaw;
    c.health = maxHp(s.ups);
    this.arm(c);
    c.grenades = Array<GrenadeId>(RULES.grenades).fill('luuNo');
    c.refreshGrenadeSlot();
    c.current = 'primary'; c.lastSlot = 'secondary';
  }
  private maxReserve(c: Character, slot: 'primary' | 'secondary') { const w = c.slots[slot]; return w ? Math.round(w.def.mag * RULES.ammo[slot] * reserveMul(this.slot(c).ups)) : 0; }
  private arm(c: Character) {
    const g = this.slot(c).gun;
    c.slots.primary = newWeapon(g.primary); c.slots.secondary = newWeapon(g.secondary);
    for (const k of ['primary', 'secondary'] as const) c.slots[k]!.reserve = this.maxReserve(c, k);
  }
  private checkpoint(boss: boolean) {
    const copy = (u: Slot) => ({ ups: { ...u.ups }, score: { ...u.score }, gun: { ...u.gun } });
    this.save = { stage: this.stage, boss, slots: new Map([...this.slots].map(([id, s]) => [id, copy(s)])) };
  }
  get checkpointName() { return this.save ? `${room(this.save.stage).name}${this.save.boss ? ' · trước trận Boss' : ' · đầu ải'}` : ''; }

  /** Dọn hết thứ của lượt đánh cũ: quái, vùng sát thương, boss, quyền thao tác. */
  private clearField() {
    this.mobs.clear(); this.strikes = []; this.groups = []; this.pendingMobs = []; this.lairFree.clear(); this.boss = null; this.bossGone = false; this.order = null;
    for (const s of this.slots.values()) { s.use = null; s.cocoon = s.root = 0; }
    this.bots.reset();
  }
  private startWave(i: number) {
    this.wave = i;
    const w = this.waveDef;
    this.groups = planWave(w, this.rand);
    this.stats.base += this.groups.reduce((n, g) => n + g.length, 0);
    this.nextGroup = this.time + 1;
    this.setPhase('wave');
    const open = (k: Machine, n?: number) => this.machines.filter((o) => o.kind === k).forEach((o, j) => { if (n === undefined || j === n) o.state = 'ready'; });
    if (w.id === '1B') open('breaker');
    if (w.id === '1C') this.hold = 0;
    if (w.id === '3A') open('valve', 0);
    if (w.id === '3B') open('valve', 1);
    if (w.id === '5A') open('power');
  }
  /** Nhiệm vụ của đợt đã xong chưa. */
  get objectiveDone(): boolean {
    const id = this.waveDef?.id ?? '';
    if (id === '1C') return this.hold >= RULES.circle.seconds;
    if (this.stage === 4) return this.machines.filter((o) => o.kind === 'latch')[this.wave]?.state === 'done';
    return !this.machines.some((o) => o.state === 'ready');
  }
  private startBoss() {
    this.clearField();
    const spots = marks(this.stage, 'P');
    this.host.chars.forEach((c, i) => { this.place(c, spots[i % spots.length]); this.refill(c); });
    this.machines = [];
    this.checkpoint(true);
    this.boss = makeBoss(this.stage, this);
    this.syncProps();
    this.water = this.waterWant = this.stage === 3 ? 0.35 : 1;
    this.setPhase('boss');
    this.fx({ k: 'bossIn', b: this.boss.kind });
  }
  private stageClear() {
    for (const s of this.slots.values()) s.score.stages++;
    this.mobs.clear(); this.strikes = []; this.pendingMobs = []; this.groups = [];
    if (this.stage === 3) this.waterWant = 0;
    if (this.stage === 5) { this.won = true; for (const s of this.slots.values()) s.ready = false; this.setPhase('victory', RULES.outro); return; }
    for (const d of this.doors) if ((d.stage === this.stage && d.end === 'exit') || (d.stage === this.stage + 1 && d.end === 'entry')) setDoor(d, false);
    this.setPhase('gather', RULES.gather);
  }
  private wipe() {
    this.strikes = [];
    if (this.tickets > 0) { this.tickets--; this.stats.retries++; this.setPhase('retry', RULES.retry); return; }
    const last = [...this.slots.values()].filter((s) => s.hit).sort((a, b) => b.hit!.at - a.hit!.at)[0];
    this.defeatInfo = last ? DODGE[last.hit!.src] ?? '' : '';
    this.setPhase('defeat', 4);
  }
  private restore() {
    const cp = this.save;
    this.attempt++;
    for (const [id, v] of cp.slots) { const s = this.slots.get(id); if (s) { s.ups = { ...v.ups }; s.score = { ...v.score }; s.gun = { ...v.gun }; } }
    if (cp.boss) { this.stage = cp.stage; this.startBoss(); return; }
    this.enterStage(cp.stage, true);
    this.setPhase('prep', RULES.retry);
  }

  tick(dt: number) {
    if (this.client || this.phase === 'over') return;
    const t = this.time;
    this.water += Math.max(-dt * 0.25, Math.min(dt * 0.25, this.waterWant - this.water));
    for (const c of this.host.chars) this.tickSlot(c, dt);
    if (this.fighting) {
      this.spawner();
      this.mobs.update(dt);
      this.boss?.update(dt);
      this.tickStrikes();
      this.tickCart(dt);
      this.tickHold(dt);
      this.pushOut(dt);
    }
    if (this.order && (t > this.order.until || this.orderDone())) this.order = null;
    // Boss cuối hạ xong thì thắng trước khi xét cả đội gục; các ải trước thì ngược lại (mục 02.7)
    const dead = this.boss?.state === 'dead' && !this.bossGone;
    if (dead && this.stage === 5) { this.bossDown(); return; }
    if (this.fighting && !this.up().length) { this.wipe(); return; }
    if (dead) { this.bossDown(); return; }
    switch (this.phase) {
      case 'prep': case 'rest': {
        const people = this.host.chars.filter((c) => c.human);
        if (t >= this.until || (people.length > 0 && people.every((c) => this.slot(c).ready))) {
          if (this.phase === 'rest') this.settleUpgrades();
          this.startWave(0);
        }
        break;
      }
      case 'wave':
        if (!this.groups.length && !this.pendingMobs.length && !this.mobs.list.length && this.objectiveDone) {
          this.returnOut();
          this.setPhase('gap', RULES.waveGap);
          if (this.stage === 3) this.waterWant = Math.max(0.35, this.water - 0.33);
        }
        break;
      case 'gap':
        if (t < this.until) break;
        if (this.wave + 1 < wavesOf(this.stage).length) this.startWave(this.wave + 1);
        else if (BALANCE.bosses.some((b) => b.stage === this.stage)) this.startBoss();
        else this.stageClear();
        break;
      case 'slain': if (t >= this.until) this.stageClear(); break;
      case 'gather':
        if (t >= this.until || this.up().every((c) => inRoom(this.stage + 1, c.pos.x, c.pos.z, 0.6))) {
          this.enterStage(this.stage + 1, false);
          for (const s of this.slots.values()) s.pick = null;
          this.setPhase('rest', RULES.rest);
        }
        break;
      case 'retry': if (t >= this.until) this.restore(); break;
      case 'victory': if (t >= this.until) this.setPhase('over'); break;   // phim kết chiếu hết, không bỏ qua
      case 'defeat': if (t >= this.until || this.host.chars.some((c) => c.human) && this.host.chars.filter((c) => c.human).every((c) => this.slot(c).ready)) this.setPhase('over'); break;
    }
  }
  private bossDown() {
    this.bossGone = true;
    this.fx({ k: 'bossDie', b: this.boss!.kind, x: this.boss!.x, y: this.boss!.y, z: this.boss!.z });
    for (const s of this.slots.values()) { s.cocoon = s.root = 0; }
    for (const o of this.machines) o.state = 'off';
    this.stats.times.push({ s: `hạ ${this.boss!.kind}`, t: +(this.time - this.boss!.born).toFixed(1) });
    if (this.stage === 5) { this.stageClear(); return; }
    // Boss giữa trận: dọn sân rồi chiếu phim gục xuống trước khi mở cửa sang ải
    this.mobs.clear(); this.strikes = []; this.pendingMobs = []; this.groups = [];
    for (const s of this.slots.values()) { s.use = null; s.heal = null; }
    if (this.stage === 3) this.waterWant = 0;
    this.setPhase('slain', RULES.slain);
  }
  onBossPhase() { this.returnOut(); }
  /** Người đang quan sát được trở lại 60 máu tại mốc an toàn (hết đợt thường hoặc boss sang pha). */
  private returnOut() {
    if (!this.up().length) return;
    for (const c of this.host.chars) if (this.slot(c).state === 'out') {
      const s = this.slot(c), spots = marks(this.stage, 'P'), kits = s.kits, nades = [...c.grenades];
      this.place(c, this.stage === 4 && this.cart ? { x: this.cart.x, y: 0, z: this.cart.z + 3 } : spots[this.host.chars.indexOf(c) % spots.length]);
      this.refill(c);
      s.kits = kits; c.grenades = nades; c.refreshGrenadeSlot();
      c.health = RULES.reviveHp; s.guard = this.time + RULES.reviveGuard;
      this.fx({ k: 'back', c: c.id });
    }
  }
  private settleUpgrades() {
    for (const c of this.host.chars) {
      const s = this.slot(c), bot = BOTS[this.bots.roleIndex(c)];
      this.upgrade(c, s.pick ?? (c.human ? defaultUp(s.ups) : defaultUp(s.ups, bot.ups)));
    }
  }
  private upgrade(c: Character, k: UpKind) {
    const s = this.slot(c);
    if (!canUp(s.ups, k)) return;
    s.ups[k]++;
    if (this.shopping) { c.health = maxHp(s.ups); this.fillAmmo(c); }
    this.checkpoint(false);
  }

  // ───────────────────────── Sinh quái ─────────────────────────

  /** Trần quái cùng sống của đợt ở mức đang chơi. */
  private get cap() { return this.waveDef.cap + PACE[this.tier].capAdd[this.stage - 1]; }
  private aliveCount() { return this.mobs.list.length + this.pendingMobs.length; }
  private spawner() {
    const t = this.time;
    for (const p of this.pendingMobs.filter((x) => t >= x.at)) { this.pendingMobs.splice(this.pendingMobs.indexOf(p), 1); this.mobs.add(p.kind, p.x, p.z, p.summoned, p.old); if (!p.old) this.stats.spawned++; }
    if (this.phase !== 'wave' || !this.groups.length || t < this.nextGroup || this.aliveCount() + this.groups[0].length > this.cap) return;
    this.sendGroup(this.groups.shift()!, false);
    this.nextGroup = t + PACE[this.tier].intervalS;
  }
  /** Báo miệng hang rồi cho cả nhóm ra đời trong lòng hang, chạy ra tới miệng đúng lúc hết giờ báo. Mọi con quái trên sân đều qua đây. */
  private sendGroup(g: MobKind[], summoned: boolean, near?: { x: number; z: number }, old?: Mob) {
    const t = this.time, cave = this.pickCave(near), out = Math.max(t, this.lairFree.get(cave) ?? 0) + BALANCE.spawn.warningS, line = lineUp(g);
    for (const s of line) this.pendingMobs.push({ kind: s.kind, x: cave.wall + cave.side * s.deep, z: cave.z + s.lat, at: Math.max(t, out + s.at), summoned, old });
    this.lairFree.set(cave, out + line[line.length - 1].at - line[0].at);
    this.fx({ k: 'door', x: cave.mouth.x, z: cave.mouth.z, at: t, until: out, big: g.some((k) => MOBS[k].elite) });
  }
  /**
   * Hang để thả quái: miệng cách mọi người đứng ít nhất 6 m, chưa có nhóm khác đang ra; có `near` thì lấy hang gần đó nhất, không thì ngẫu nhiên.
   * Người đứng sát mọi miệng hang thì lấy hang xa người nhất.
   */
  pickCave(near?: { x: number; z: number }): Cave {
    const t = this.time, up = this.up(), focus = this.cart ?? (up[0] ? { x: up[0].pos.x, z: up[0].pos.z } : toWorld(this.stage, 0, 0));
    const all = this.caves.map((c) => ({ c, near: up.length ? Math.min(...up.map((o) => dist(o.pos, c.mouth))) : 99, v: near ? dist(c.mouth, near) : this.rand() }));
    const ok = all.filter((o) => o.near >= BALANCE.spawn.minDistanceM && (this.stage !== 4 || dist(o.c.mouth, focus) < 48)), idle = ok.filter((o) => t >= (this.lairFree.get(o.c) ?? 0));
    return (idle.length ? idle : ok).sort((a, b) => a.v - b.v)[0]?.c ?? all.sort((a, b) => b.near - a.near)[0].c;
  }
  /** Quái kẹt: thay bằng con cùng máu ra từ hang gần nhất. */
  resend(o: Mob) { this.sendGroup([o.kind], o.summoned, o, o); }
  /** Quái gọi thêm: chiếm trần cùng sống, phần vượt trần bị bỏ. */
  summon(kind: MobKind, n: number, near?: { x: number; z: number }) {
    const cap = this.boss ? BOSS_RULES.adds : this.cap, k = Math.min(n, cap - this.aliveCount());
    if (k > 0) this.sendGroup(Array<MobKind>(k).fill(kind), true, near);
  }

  // ───────────────────────── Vùng đánh ─────────────────────────

  strike(src: string, shape: Shape, o: { fire: number; active: number; dmg: number; owner: number; from?: Strike['from']; hits?: Set<number>; mark?: boolean }): Strike {
    const s: Strike = { id: this.strikeId++, src, shape, start: this.time, fire: o.fire, until: o.fire + o.active, dmg: o.dmg, owner: o.owner, hits: o.hits ?? new Set(), from: o.from, mark: o.mark };
    this.strikes.push(s);
    return s;
  }
  cancelStrikes(f: (s: Strike) => boolean) { this.strikes = this.strikes.filter((s) => !f(s)); }
  /** Boss sắp đánh trúng chỗ người này đứng (không kéo, không trói thêm lúc đó). */
  bossBusy(c: Character) { return this.strikes.some((s) => s.owner === -1 && !s.mark && inside(s.shape, c.pos.x, c.pos.z, c.pos.y, 1)); }
  private tickStrikes() {
    const t = this.time;
    for (const s of [...this.strikes]) {
      if (t >= s.fire && !s.mark) for (const c of this.up()) {
        if (s.hits.has(c.id) || !inside(s.shape, c.pos.x, c.pos.z, c.pos.y)) continue;
        if (s.sweep && s.shape.k === 'strip') { const a = along(s.shape, c.pos.x, c.pos.z).a; if (a < s.sweep[0] || a > s.sweep[1]) continue; }
        if (s.from && !this.reaches(s.from, c)) continue;
        s.hits.add(c.id);
        this.landed(s, c);
      }
      if (t > s.until) { const i = this.strikes.indexOf(s); if (i >= 0) this.strikes.splice(i, 1); }
    }
  }
  /** Tia từ điểm phát chạm được thân người (không khuất vật cản). */
  private reaches(from: { x: number; y: number; z: number }, c: Character) { return [0.5, 1.2].some((h) => lineOfSight(this.host.boxes, from, { x: c.pos.x, y: c.pos.y + h * (c.height() / 1.8), z: c.pos.z })); }
  private landed(s: Strike, c: Character) {
    const o = s.owner >= 0 ? this.mobs.get(s.owner) : null;
    if (!this.hurt(c, s.dmg, s.src, o ?? this.boss ?? c.pos)) return;
    const slot = this.slot(c);
    if (s.src === 'phun_bun') slot.slow = this.time + RULES.slow.seconds;
    if (s.src === 'keo_cap' && o && slot.state === 'up') this.mobs.hook(o, c);
    if (s.owner === -1 && slot.state === 'up') this.boss?.onHit(s, c);
  }
  /** Gây sát thương cho người; false: đang được bảo vệ. */
  hurt(c: Character, base: number, src: string, from: { x: number; z: number }): boolean {
    const s = this.slot(c), t = this.time;
    if (!this.standing(c) || t < s.guard || t < s.big) return false;
    const dmg = src === 'fall' ? base : enemyDamage(base, this.tier);
    c.health -= dmg; c.lastHurtTime = t; c.tag = Math.max(c.tag, 0.15);
    s.hit = { src, at: t };
    this.stats.hits[src] = (this.stats.hits[src] ?? 0) + 1;
    if (base >= RULES.bigHit) s.big = t + RULES.bigGuard;
    this.host.vucHurt(c, from.x, from.z);
    if (c.health <= 0) this.down(c, src);
    return true;
  }
  private down(c: Character, src: string) {
    const s = this.slot(c);
    c.health = 0; s.state = 'down'; s.bleed = RULES.bleed; s.use = null; s.heal = null; s.cocoon = s.root = 0;
    c.reloadEnd = 0; c.scope = 0; c.pinPulled = false;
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
      if (s.bleed <= 0) { s.state = 'out'; c.alive = false; c.health = 0; c.deathTime = t; this.fx({ k: 'out', c: c.id }); }
    }
    if (s.cocoon > 0 && t >= s.root) s.cocoon = 0;
    if (c.alive && this.standing(c) && t < s.root) { c.vel.x = c.vel.z = 0; }
    c.speedMul = this.scene ? 0 : s.state === 'down' ? RULES.crawl : t < s.root ? 0 : (t < s.slow ? RULES.slow.mul : 1) * (s.use || s.heal ? 0.001 : 1);
    // Rơi khỏi sàn: mất máu, về mép an toàn gần nhất
    if (c.alive) {
      if (c.pos.y < RULES.fallY) {
        this.stats.falls++;
        this.place(c, s.safe); this.hurt(c, RULES.fallDamage, 'fall', c.pos);
      } else if (c.onGround && c.pos.y > -0.1 && !overHole(c.pos.x, c.pos.z) && this.ground.isFree(c.pos.x, c.pos.z, c.pos.y)) s.safe = { x: c.pos.x, y: c.pos.y, z: c.pos.z };
    }
    if (s.state !== 'up') return;
    if (s.heal) {
      const o = this.char(s.heal.target);
      if (!o || !this.standing(o) || (o !== c && dist(o.pos, c.pos) > RULES.medkit.range)) s.heal = null;
      else if (t >= s.heal.until) { o.health = Math.min(maxHp(this.slot(o).ups), o.health + RULES.medkit.heal); s.kits--; s.heal = null; this.fx({ k: 'heal', c: o.id }); }
    }
    // Cạn sạch đạn: 5 giây sau cấp một băng phụ, mỗi 20 giây tối đa một lần
    const p = c.slots.primary, q = c.slots.secondary;
    if (p && q && p.mag + p.reserve + q.mag + q.reserve === 0) {
      if (!s.dryAt) { s.dryAt = t; this.stats.dry++; }
      if (t - s.dryAt >= RULES.ammo.dryWait && t >= s.dryNext) { q.reserve = q.def.mag; s.dryNext = t + RULES.ammo.dryEvery; s.dryAt = 0; }
    } else s.dryAt = 0;
  }
  canShoot(c: Character) { const s = this.slot(c); return this.standing(c) && !s.use && !s.heal && this.phase !== 'over' && !this.scene; }
  attackEnds(c: Character) { this.slot(c).guard = 0; }
  wrap(c: Character, secs: number, hp: number) { const s = this.slot(c); s.cocoon = hp; s.root = this.time + secs; s.use = null; }
  /** Huỷ trói, kéo trước Triều điện và Nhật thực. */
  freeAll() { for (const s of this.slots.values()) s.cocoon = s.root = 0; for (const o of this.mobs.list) if (o.pull) this.mobs.cutRope(o); }

  // ── Thao tác giữ F ──
  addMachine(kind: Machine, p: { x: number; y: number; z: number }, label: string, state: MachineObj['state']): MachineObj {
    const o: MachineObj = { id: this.machineId++, kind, x: p.x, y: p.y, z: p.z, label, state, until: 0, held: 0, user: -1 };
    this.machines.push(o);
    return o;
  }
  /** Thùng đạn của ải đang đánh. */
  ammoSpots() { return marks(this.stage, 'A'); }
  private freshAmmo() { return this.ammoSpots().map(() => -1e3); }
  /** Phần đạn dự trữ của súng chính so với kho đầy (0–1). */
  ammoShare(c: Character) { const m = this.maxReserve(c, 'primary'); return m ? c.slots.primary!.reserve / m : 1; }
  ammoLeft(c: Character, i: number) { return Math.max(0, (this.slot(c).ammoAt[i] ?? -1e3) + RULES.ammo.cooldown - this.time); }
  private userOf(kind: Use['kind'], id: number, not: Character) { return this.host.chars.find((o) => o !== not && this.slots.get(o.id)?.use?.kind === kind && this.slots.get(o.id)!.use!.id === id) ?? null; }
  /** Việc giữ F đang làm được ở chỗ này: cứu người trong tâm nhìn trước, rồi tới máy, rồi trạm đạn. */
  usable(c: Character, prefer?: { kind: Use['kind']; id: number }): Use | null {
    if (!this.standing(c) || this.time < this.slot(c).root) return null;
    const ups = this.slot(c).ups, eye = { x: c.pos.x, y: c.pos.y + 1.3, z: c.pos.z }, f = fwd(c.yaw), out: (Use & { v: number })[] = [];
    for (const o of this.host.chars) {
      if (o === c || this.slots.get(o.id)?.state !== 'down' || dist(o.pos, c.pos) > RULES.reviveRange || !lineOfSight(this.host.boxes, eye, { x: o.pos.x, y: o.pos.y + 0.5, z: o.pos.z })) continue;
      const d = dist(o.pos, c.pos), look = d < 0.9 || ((o.pos.x - c.pos.x) * f.x + (o.pos.z - c.pos.z) * f.z) / d > 0.4;
      out.push({ kind: 'revive', id: o.id, held: 0, need: reviveTime(ups), label: `Cứu ${o.name}`, v: look ? 0 : 20 });
    }
    for (const o of this.machines) if (this.machineOpen(o) && Math.abs(o.y - c.pos.y) < 0.9 && dist(o, c.pos) <= RULES.useRange) out.push({ kind: 'machine', id: o.id, held: 0, need: RULES.hold[o.kind], label: o.label, v: 10 + dist(o, c.pos) });
    this.ammoSpots().forEach((p, i) => { if (dist(p, c.pos) <= RULES.useRange && this.ammoLeft(c, i) <= 0 && this.needsAmmo(c)) out.push({ kind: 'ammo', id: i, held: 0, need: RULES.ammo.hold, label: 'Tiếp đạn', v: 30 }); });
    const free = out.filter((u) => { const by = u.kind === 'ammo' ? null : this.userOf(u.kind, u.id, c); return !by || (c.human && !by.human); });
    const pick = (prefer && free.find((u) => u.kind === prefer.kind && u.id === prefer.id)) || free.sort((a, b) => a.v - b.v)[0];
    return pick ? { kind: pick.kind, id: pick.id, held: 0, need: pick.need, label: pick.label } : null;
  }
  machineOpen(o: MachineObj) {
    if (o.state !== 'ready') return false;
    if (o.kind === 'latch') { const i = this.machines.filter((x) => x.kind === 'latch').indexOf(o); return i === this.wave && !!this.cart && this.cart.went >= RULES.cart.steps[i]; }
    return true;
  }
  needsAmmo(c: Character) { return (['primary', 'secondary'] as const).some((k) => { const w = c.slots[k]; return !!w && (w.mag < w.def.mag || w.reserve < this.maxReserve(c, k)); }); }
  /** Đầy đạn dự trữ và băng đang lắp của cả hai súng. */
  private fillAmmo(c: Character) {
    for (const k of ['primary', 'secondary'] as const) { const w = c.slots[k]; if (w) { w.reserve = this.maxReserve(c, k); w.mag = w.def.mag; } }
    c.reloadEnd = 0;
  }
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
      c.reloadEnd = 0; c.scope = 0; c.pinPulled = false;
      this.attackEnds(c);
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
      v.state = 'up'; v.bleed = 0; v.guard = t + RULES.reviveGuard; o.health = Math.min(maxHp(v.ups), reviveHp(s.ups)); o.wantCrouch = false;
      s.score.rescues++; s.tally.rescue++; this.stats.rescues++;
      this.fx({ k: 'revive', c: o.id, by: c.id });
    } else if (u.kind === 'ammo') {
      s.ammoAt[u.id] = t;
      this.fillAmmo(c);
      this.fx({ k: 'ammo', c: c.id });
    } else {
      const o = this.machines.find((x) => x.id === u.id);
      if (!o || !this.machineOpen(o)) return;
      o.held = 0;
      if (o.kind !== 'cabinet' && o.kind !== 'winch') o.state = 'done';
      o.user = c.id;
      if (o.kind !== 'winch') s.score.objectives++;   // tời: chỉ tính khi đủ hai bên (Dragon.open), kéo hụt không có điểm
      this.fx({ k: 'machine', id: o.id, kind: o.kind, x: o.x, y: o.y, z: o.z, by: c.id });
      if (o.kind === 'valve') this.waterWant = Math.max(0.35, this.waterWant - 0.33);
      this.boss?.machineDone(o);
    }
  }
  startHeal(c: Character): boolean {
    const s = this.slot(c), t = this.time;
    if (!this.standing(c) || s.heal || s.kits <= 0 || t < s.root) return false;
    const f = fwd(c.yaw), hurt = (o: Character) => o.health < maxHp(this.slot(o).ups) - 1;
    const mate = this.up().filter((o) => o !== c && hurt(o) && dist(o.pos, c.pos) <= RULES.medkit.range && ((o.pos.x - c.pos.x) * f.x + (o.pos.z - c.pos.z) * f.z) / (dist(o.pos, c.pos) || 1) > 0.75)[0];
    const who = mate ?? (hurt(c) ? c : null);
    if (!who) return false;
    s.use = null; c.reloadEnd = 0;
    s.heal = { until: t + RULES.medkit.time, target: who.id };
    return true;
  }
  throwNade(c: Character): boolean {
    if (!this.canShoot(c) || !c.grenades.length || this.time < c.nextFire || !this.fighting) return false;
    const cur = c.current, draw = c.drawEnd;
    c.refreshGrenadeSlot('luuNo');
    this.host.throwFor(c, 1);
    c.current = cur; c.drawEnd = draw;
    return true;
  }
  /** Phím của người thật (máy chủ phòng). true: nhịp này không xử lý bắn súng nữa. */
  control(c: Character, inp: InputSource, dt: number): boolean {
    if (!this.standing(c) || this.scene) { this.slot(c).use = null; return true; }
    if (inp.wasPressed('KeyG')) this.startHeal(c);   // lựu ở phím 4 như mọi chế độ (người dùng 2026-12-26: 4 và G không được cùng là lựu)
    this.use(c, inp.isDown('KeyF'), dt);
    return !this.canShoot(c);
  }
  /** Yêu cầu từ bảng (máy này hoặc gửi qua mạng). */
  request(c: Character, a: unknown, v: unknown): boolean {
    const s = this.slot(c);
    if (a === 'ready') { if (this.shopping || this.phase === 'defeat') s.ready = !s.ready; return true; }
    if (a === 'up' && this.phase === 'rest' && typeof v === 'string' && v in s.ups && canUp(s.ups, v as UpKind)) { s.pick = v as UpKind; return true; }
    if (a === 'gun' && this.shopping && typeof v === 'string' && v in WEAPONS) {
      const def = WEAPONS[v as WeaponId];
      if (def.slot !== 'primary' && def.slot !== 'secondary') return false;
      s.gun[def.slot] = def.id;
      this.arm(c);   // đổi súng không nhân thêm đạn: luôn đúng kho ban đầu
      c.current = def.slot; c.drawEnd = this.time + def.drawTime; c.reloadEnd = 0;
      this.checkpoint(false);
      return true;
    }
    if (a === 'ping') { this.ping(c); return true; }
    return false;
  }

  // ───────────────────────── Đạn trúng quái ─────────────────────────

  /** Vùng trúng đầu tiên trên đường đạn trong `maxT`. */
  trace(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, maxT: number): UnitRef | null {
    let best: UnitRef | null = null;
    const test = (u: Unit, kind: UnitRef['kind'], id: number, mob?: MobKind) => {
      const h = rayUnit(u, o, d, best?.t ?? maxT);
      if (!h) return;
      const x = o.x + d.x * h.t, y = o.y + d.y * h.t, z = o.z + d.z * h.t;
      if (mob && !this.throughMouth(o, { x, y, z })) return;
      best = { kind, id, part: h.part, t: h.t };
      if (mob) {
        const k = stoop(mob, this.stage, u.x);
        const parts = k === 1 ? FACES[mob] : FACES[mob].map(({ id, box }) => ({ id, box: { ...box, minY: box.minY * k, maxY: box.maxY * k } }));
        const head = h.part === 'lamp' || ((h.part === 'body' || h.part === 'shell') && !!rayUnit({ ...u, parts }, o, d, h.t + MOBS[mob].radius));
        best.impact = { x, y, z, head, rank: MOBS[mob].big || MOBS[mob].elite ? 'elite' : 'mob' };
      } else if (kind === 'boss') {
        const head = h.part === 'head' || h.part === 'eye' || (h.part === 'scale' && y - u.y >= 14.6)
          || (this.boss?.kind === 'liem_trieu' && h.part === 'body' && y - u.y >= 4.6);
        best.impact = { x, y, z, head, rank: 'boss' };
      }
    };
    for (const m of this.mobs.list) {
      test(this.mobs.unit(m), 'mob', m.id, m.kind);
      const c = m.pull && this.char(m.pull.id);
      if (c) { const len = dist(c.pos, m), yaw = Math.atan2(-(c.pos.x - m.x), -(c.pos.z - m.z)); test({ x: m.x, y: m.y + 1.2, z: m.z, yaw, reach: len + 1, parts: [part('rope', -0.18, -0.18, -len, 0.18, 0.18, -0.6)] }, 'rope', m.id); }
    }
    if (this.boss && this.boss.state !== 'dead') for (const u of this.boss.units()) test(u, 'boss', 0);
    for (const c of this.host.chars) if (this.slots.get(c.id) && this.slot(c).cocoon > 0) test({ x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: 0, reach: 2.2, parts: [part('cocoon', -0.6, 0, -0.6, 0.6, 1.5, 0.6)] }, 'cocoon', c.id);
    return best;
  }
  /** Phát này trúng chỗ yếu đang ăn đủ sát thương (tia vàng thay vì bụi đá). */
  hot(ref: UnitRef) { if (ref.kind === 'boss') return !!this.boss && this.boss.mul(ref.part) > 1; const m = ref.kind === 'mob' ? this.mobs.get(ref.id) : null; return !!m && (ref.part === 'head' || ref.part === 'weak' || m.openUntil > this.time); }
  /** Tính một phát trúng. `mul`: phần sát thương còn lại sau khi xuyên vật; `d`: hướng đạn. */
  shot(att: Character, ref: UnitRef, def: WeaponDef, mul: number, d: { x: number; z: number }) {
    const s = this.slot(att), gun = def.slot === 'primary' || def.slot === 'secondary';
    const base = def.damage * pveMul(def) * mul * Math.pow(def.rangeMod, ref.t / 12.7) * (gun ? gunMul(s.ups) : 1);
    this.damageUnit(att, ref, base, d, gun);
  }
  private damageUnit(att: Character, ref: UnitRef, base: number, d: { x: number; z: number }, zones = true) {
    const s = this.slot(att);
    let real = 0, weak = false, killed = false;
    let impact = ref.impact;
    if (ref.kind === 'mob') {
      const m = this.mobs.get(ref.id);
      if (!m) return;
      impact ??= { x: m.x, y: m.y + MOBS[m.kind].height * 0.65, z: m.z, head: false, rank: MOBS[m.kind].big || MOBS[m.kind].elite ? 'elite' : 'mob' };
      const k = zones || ref.part === 'shell' ? this.mobs.mul(m, ref.part, d) : 1;
      real = this.mobs.hurt(m, base * k, ref.part); weak = k > 1.2; killed = m.hp <= 0;
      if (killed) { att.kills++; att.roundKills++; }
    } else if (ref.kind === 'boss' && this.boss) {
      impact ??= { x: this.boss.x, y: this.boss.y + 2, z: this.boss.z, head: ref.part === 'head' || ref.part === 'eye', rank: 'boss' };
      const k = zones ? this.boss.mul(ref.part) : Math.min(1, this.boss.mul(ref.part));
      if (zones && k < 0.5) impact = { ...impact, head: false, dull: true };
      real = this.boss.hurt(base * k); weak = k > 1.2; killed = this.boss.hp <= 0;
      if (ref.part === 'core' && this.boss.weak) s.tally.core += real;
    } else if (ref.kind === 'rope') {
      const m = this.mobs.get(ref.id);
      if (m?.pull) { m.pull.hp -= base; if (m.pull.hp <= 0) { this.fx({ k: 'cut', x: (m.x + m.pull.x) / 2, y: 1.2, z: (m.z + m.pull.z) / 2 }); this.mobs.cutRope(m); } }
      this.host.vucHit(att, false, false, 0);
      return;
    } else {
      const c = this.char(ref.id);
      if (!c) return;
      const v = this.slot(c);
      v.cocoon -= base;
      if (v.cocoon <= 0) { v.cocoon = 0; v.root = 0; s.tally.cocoon++; this.fx({ k: 'burst', c: c.id, x: c.pos.x, y: c.pos.y + 0.8, z: c.pos.z }); }
      this.host.vucHit(att, false, false, 0);
      return;
    }
    if (real <= 0) return;
    s.score.damage += real; att.damageDealt += real;
    this.host.vucHit(att, weak, killed, real, impact);
  }
  /** Dao: chém thứ gần nhất trong tầm trước mặt. */
  stab(c: Character, eye: Vector3, dir: Vector3, range: number, heavy: boolean): boolean {
    const wall = raycastWorld(this.host.boxes, eye, dir, range + 0.6), ref = this.trace(eye, dir, wall?.t ?? range + 0.6);
    if (!ref) return false;
    const def = c.slots.knife!.def;
    this.damageUnit(c, ref, def.damage * pveMul(def) * (heavy ? 2.2 : 1), { x: dir.x, z: dir.z }, false);
    return true;
  }
  /** Lựu đạn nổ: tối đa 360 trong 4 m, bị vật cản chặn, không kích cơ chế boss, không phá thiết bị. */
  blast(owner: Character, at: { x: number; y: number; z: number }) {
    const src = { x: at.x, y: at.y + 0.35, z: at.z }, hit = (u: Unit, ref: UnitRef, pad: number) => {
      const d = Math.max(0, Math.hypot(u.x - src.x, u.z - src.z) - pad), dmg = nadeDamage(d);
      if (dmg <= 0 || !lineOfSight(this.host.boxes, src, { x: u.x, y: u.y + 1, z: u.z }) || !this.throughMouth(src, { x: u.x, y: u.y + 1, z: u.z })) return;
      this.damageUnit(owner, ref, dmg, { x: u.x - src.x, z: u.z - src.z }, false);
    };
    for (const m of [...this.mobs.list]) hit(this.mobs.unit(m), { kind: 'mob', id: m.id, part: m.kind === 'mai_da' ? 'shell' : 'body', t: 0 }, MOBS[m.kind].radius);
    const b = this.boss;
    if (b && b.vulnerable && b.solid) hit(b.units()[0], { kind: 'boss', id: 0, part: 'body', t: 0 }, 2);
  }

  // ───────────────────────── Mục tiêu của ải ─────────────────────────

  get holdSpot() { return marks(1, 'H')[0]; }
  private tickHold(dt: number) {
    if (this.hold < 0 || this.phase !== 'wave' || this.hold >= RULES.circle.seconds) return;
    if (this.up().some((c) => dist(c.pos, this.holdSpot) <= RULES.circle.radius)) this.hold = Math.min(RULES.circle.seconds, this.hold + dt);
  }
  private tickCart(dt: number) {
    const k = this.cart;
    if (!k) return;
    k.moving = false;
    const stop = RULES.cart.steps[this.wave];
    if (this.phase !== 'wave') return;
    if (k.went >= stop) { const o = this.machines.filter((x) => x.kind === 'latch')[this.wave]; if (o.state === 'off') o.state = 'ready'; return; }
    if (!this.up().some((c) => dist(c.pos, k) <= RULES.cart.escort)) return;
    if (this.mobs.list.some((m) => (m.kind === 'mai_da' || m.kind === 'be_tru') && dist(m, k) <= RULES.cart.block)) return;
    k.moving = true;
    k.went = Math.min(stop, k.went + RULES.cart.speed * dt);
    k.z = marks(4, 'C')[0].z - k.went;
  }
  /** Người không đứng lồng vào thân boss, thùng xe. */
  private pushOut(dt: number) {
    const out = (c: Character, x: number, z: number, r: number) => { const dx = c.pos.x - x, dz = c.pos.z - z, d = Math.hypot(dx, dz) || 0.01; if (d >= r) return; const k = Math.min(r - d, 6 * dt), nx = c.pos.x + (dx / d) * k, nz = c.pos.z + (dz / d) * k; if (this.fits(nx, c.pos.y, nz)) { c.pos.x = nx; c.pos.z = nz; } };
    const b = this.boss && this.boss.state !== 'dead' && !this.boss.hidden ? this.boss : null;
    for (const c of this.host.chars) {
      if (!c.alive) continue;
      if (b?.solid) out(c, b.x, b.z, b.solid);
      if (this.cart) out(c, this.cart.x, this.cart.z, 1.6);
    }
  }
  /** Quãng đường (m) tới mặt đảo khô gần nhất; 0 nếu đang khô. */
  dryPath(c: Character): number { return c.pos.y >= 0.55 ? 0 : this.dryGoal(c)?.d ?? Infinity; }
  dryGoal(c: Character): { x: number; y: number; z: number; d: number } | null {
    const p = toRoom(3, c.pos.x, c.pos.z);
    let best: { x: number; y: number; z: number; d: number } | null = null;
    for (const cx of [8, 25, 42]) {
      const x = Math.min(cx + 3, Math.max(cx - 3, p.x)), y = Math.min(33.5, Math.max(10.5, p.y)), w = toWorld(3, x, y, 0.6);
      const path = this.host.nav.findPath(c.pos.x, c.pos.z, w.x, w.z, c.pos.y, 0.6);
      if (!path?.length) continue;
      const d = pathLen(c.pos, path);
      if (!best || d < best.d) best = { ...w, d };
    }
    return best;
  }
  /** Các chỗ khuất sau bệ đá so với lõi rồng (đo bằng tia thật, một lần). */
  shelters() {
    if (this.shelter) return this.shelter;
    const b = this.boss instanceof Dragon ? this.boss : null, core = b?.core(Math.PI) ?? toWorld(5, 32, 33.3, 7), out: { x: number; z: number }[] = [];
    for (const s of marks(5, 'S')) for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
      const x = s.x + i * 0.8, z = s.z + j * 0.8;
      if (this.host.nav.isFree(x, z, 0) && [0.3, 1.2, 1.8].every((h) => [-0.5, 0.5].every((o) => !lineOfSight(this.host.boxes, core, { x: x + o, y: h, z }) && !lineOfSight(this.host.boxes, core, { x, y: h, z: z + o })))) out.push({ x, z });
    }
    return (this.shelter = out);
  }
  shelterPath(c: Character): { x: number; z: number; d: number } | null {
    const near = this.shelters().map((p) => ({ ...p, d: dist(p, c.pos) })).sort((a, b) => a.d - b.d);
    if (!near.length) return null;
    if (near[0].d < 0.7) return { ...near[0], d: 0 };
    for (const p of near.slice(0, 4)) {
      const path = this.host.nav.findPath(c.pos.x, c.pos.z, p.x, p.z, c.pos.y, 0);
      if (path?.length) return { x: p.x, z: p.z, d: pathLen(c.pos, path) };
    }
    return null;
  }

  // ───────────────────────── Đánh dấu ─────────────────────────

  /** Chuột giữa: quái / boss → tập trung bắn, máy → thao tác, người gục → cứu, đất → tập kết. */
  private ping(c: Character) {
    const eye = { x: c.pos.x, y: c.pos.y + c.eyeHeight(), z: c.pos.z }, cp = Math.cos(c.pitch), dir = { x: -Math.sin(c.yaw) * cp, y: Math.sin(c.pitch), z: -Math.cos(c.yaw) * cp };
    const wall = raycastWorld(this.host.boxes, eye, dir, 80), t = wall?.t ?? 80, ref = this.trace(eye, dir, t), at = { x: eye.x + dir.x * t, y: Math.max(0, eye.y + dir.y * t), z: eye.z + dir.z * t };
    const near = <T extends { x: number; z: number }>(l: T[], r: number) => l.map((o) => ({ o, d: dist(o, at) })).filter((x) => x.d < r).sort((a, b) => a.d - b.d)[0]?.o;
    const until = this.time + RULES.ping, base = { by: c.id, until, taken: -1 };
    const downed = near(this.host.chars.filter((o) => this.slot(o).state === 'down').map((o) => ({ id: o.id, x: o.pos.x, y: o.pos.y, z: o.pos.z })), 1.8), mach = near(this.machines.filter((o) => this.machineOpen(o)), 2.2);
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
    return o.kind === 'use' && !this.machines.some((x) => x.id === o.id && this.machineOpen(x));
  }

  ranking() { return [...this.slots.values()].filter((s) => this.char(s.id)).sort((a, b) => points(b.score) - points(a.score)); }

  // ───────────────────────── Mạng ─────────────────────────

  /** Ảnh chụp đầy đủ: máy khách vào lại cũng dựng được từ đúng một gói. Thời gian gửi dạng "còn bao lâu". */
  net(): Record<string, unknown> {
    const t = this.time, L = (v: number) => (v > t ? r2(v - t) : 0), b = this.boss;
    return {
      p: PHASES.indexOf(this.phase), s: this.stage, w: this.wave, l: L(this.until), tk: this.tickets, ti: this.tier, won: this.won ? 1 : 0, en: this.enemies, h: r1(this.hold), wa: r2(this.water), di: this.defeatInfo, cp: this.checkpointName,
      c: this.cart ? [r2(this.cart.x), r2(this.cart.z), r1(this.cart.went), this.cart.moving ? 1 : 0] : 0,
      m: this.mobs.list.map((o) => [o.id, MOB_KINDS.indexOf(o.kind), r2(o.x), r2(o.y), r2(o.z), r2(o.yaw), r2(o.hp / o.max), MOB_STATES.indexOf(o.state), L(o.until), L(o.openUntil), o.pull ? o.pull.id : 0, r2(o.seed)]),
      k: this.strikes.map((k) => [k.id, k.src, k.shape, r2(t - k.start), r2(k.fire - t), r2(k.until - t), k.mark ? 1 : 0, k.owner]),
      b: b ? [BOSS_KINDS.indexOf(b.kind), r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), Math.ceil(b.hp), BSTATES.indexOf(b.state), b.action, r2(t - b.at), L(b.until), b.phase, b.weak ? b.weak.id : '', b.weak ? L(b.weak.until) : 0, b.target, b.extra()] : 0,
      o: this.machines.map((o) => [o.id, MKINDS.indexOf(o.kind), r2(o.x), o.y, r2(o.z), o.label, MSTATES.indexOf(o.state), L(o.until)]),
      u: [...this.slots.values()].map((u) => [u.id, ['up', 'down', 'out'].indexOf(u.state), r1(u.bleed), L(u.guard), L(u.slow), Math.ceil(u.cocoon), L(u.root), u.use ? [u.use.kind, u.use.id, r2(u.use.held), u.use.need, u.use.label] : 0, u.heal ? [L(u.heal.until), u.heal.target] : 0, u.kits, [u.ups.fire, u.ups.life, u.ups.supply, u.ups.rescue], u.pick ?? 0, u.ready ? 1 : 0, [Math.round(u.score.damage), u.score.rescues, u.score.objectives, u.score.stages], [u.gun.primary, u.gun.secondary], u.ammoAt.map((a) => L(a + RULES.ammo.cooldown)), u.hit ? u.hit.src : 0, u.task, [u.tally.winch, u.tally.rescue, u.tally.cocoon, Math.round(u.tally.core)]]),
    };
  }
  applyNet(n: any) {
    if (!n || !Array.isArray(n.m) || !Array.isArray(n.u)) return;
    const t = this.time;
    this.phase = PHASES[n.p] ?? 'prep'; this.stage = n.s; this.wave = n.w; this.until = t + n.l; this.tickets = n.tk; if (isTier(n.ti)) this.tier = n.ti; this.won = !!n.won; this.netEnemies = n.en; this.hold = n.h; this.water = n.wa; this.defeatInfo = n.di; this.netCheckpoint = n.cp;
    this.cart = n.c ? { x: n.c[0], z: n.c[1], went: n.c[2], moving: !!n.c[3] } : null;
    const old = new Map(this.mobs.list.map((o) => [o.id, o]));
    this.mobs.list = n.m.map((a: any[]) => {
      const o = old.get(a[0]) ?? ({ id: a[0], kind: MOB_KINDS[a[1]], vel: { x: 0, y: 0, z: 0 }, max: 1, x: a[2], y: a[3], z: a[4] } as Mob), state = MOB_STATES[a[7]];
      if (o.state !== state) o.at = t;
      Object.assign(o, { x: a[2], y: a[3], z: a[4], yaw: a[5], hp: a[6], state, until: t + a[8], openUntil: t + a[9], seed: a[11], pull: a[10] ? { id: a[10], hp: 1, left: 1, x: 0, z: 0 } : null });
      return o;
    });
    this.strikes = n.k.map((a: any[]) => ({ id: a[0], src: a[1], shape: a[2], start: t - a[3], fire: t + a[4], until: t + a[5], mark: !!a[6], owner: a[7], dmg: 0, hits: new Set() }));
    this.machines = n.o.map((a: any[]) => ({ id: a[0], kind: MKINDS[a[1]], x: a[2], y: a[3], z: a[4], label: a[5], state: MSTATES[a[6]], until: t + a[7], held: 0, user: -1 }));
    if (!n.b) this.boss = null;
    else {
      const b = n.b, kind = BOSS_KINDS[b[0]];
      if (this.boss?.kind !== kind) { const keep = [...this.machines]; this.boss = makeBoss([2, 3, 5][b[0]], this); this.machines = keep; }
      const o = this.boss!;
      Object.assign(o, { x: b[1], y: b[2], z: b[3], yaw: b[4], hp: b[5], state: BSTATES[b[6]], action: b[7], at: t - b[8], until: t + b[9], phase: b[10], weak: b[11] ? { id: b[11], until: t + b[12] } : null, target: b[13] });
      o.applyExtra(b[14]);
    }
    this.syncProps();
    for (const a of n.u) {
      const c = this.char(a[0]);
      if (!c) continue;
      const s = this.slot(c);
      s.state = (['up', 'down', 'out'] as const)[a[1]]; s.bleed = a[2]; s.guard = t + a[3]; s.slow = t + a[4]; s.cocoon = a[5]; s.root = t + a[6];
      s.use = a[7] ? { kind: a[7][0], id: a[7][1], held: a[7][2], need: a[7][3], label: a[7][4] } : null; s.heal = a[8] ? { until: t + a[8][0], target: a[8][1] } : null; s.kits = a[9];
      [s.ups.fire, s.ups.life, s.ups.supply, s.ups.rescue] = a[10]; s.pick = a[11] || null; s.ready = !!a[12];
      s.score = { damage: a[13][0], rescues: a[13][1], objectives: a[13][2], stages: a[13][3] }; s.gun = { primary: a[14][0], secondary: a[14][1] };
      s.ammoAt = a[15].map((v: number) => t + v - RULES.ammo.cooldown); s.hit = a[16] ? { src: a[16], at: t } : null; s.task = a[17]; s.tally = { winch: a[18][0], rescue: a[18][1], cocoon: a[18][2], core: a[18][3] };
      c.speedMul = this.scene ? 0 : s.state === 'down' ? RULES.crawl : t < s.root ? 0 : (t < s.slow ? RULES.slow.mul : 1) * (s.use || s.heal ? 0.001 : 1);
    }
    for (const d of this.doors) setDoor(d, !(this.phase === 'gather' && ((d.stage === this.stage && d.end === 'exit') || (d.stage === this.stage + 1 && d.end === 'entry'))));
  }
  netEnemies = 0;
  netCheckpoint = '';
}
