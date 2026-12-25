/**
 * Chế độ Đại Dịch: nối luật thuần (rules.ts) với nhân vật, súng, lựu, mạng của Game.
 * Máy chủ phòng / chơi đơn chạy {@link InfectionMode.tick}; máy khách chỉ nhận {@link InfectionMode.applyNet} và vẽ.
 * Đặc tả: Diem_Nong_Dai_Dich_16_Player_V4_Balanced_Bots.md mục 2–6, 8, 11.
 */
import type { Finish, FormId, SwingPose } from './creature';
import { Vector3 } from 'three';
import { DEG, dirFromAngles, shuffle, yawTo } from '../../core/math';
import type { InputSource } from '../../net/netInput';
import { SOUND } from '../../ai/config';
import { lineOfSight, rayAABB } from '../../world/collision';
import { pickZombieSpawn } from './spawns';
import { GRILLES, HUMAN_SPAWNS, SUPPLY_POINTS, ZOMBIE_SPAWNS } from '../../world/coLang/layout';
import { newWeapon, type Character, type WeaponState } from '../character';
import { computeDamage, type HitGroup } from '../damage';
import type { Game, Human } from '../game';
import { GRENADE_LIMIT, WEAPONS, type GrenadeId, type GunId, type WeaponDef, type WeaponId } from '../weapons';
import { InfectionBots } from './bots';
import {
  CLAW, HERO_SWING, HEROES, INFECTION, KNOCKBACK, SCORE, SKILL, SUPPLY, ZOMBIES, ZOMBIE_SPAWN, type HeroId, type ZombieId,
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

/** Đòn đang vung: trúng ở `at`. */
interface Swing { at: number; kind: 'light' | 'heavy' | 'skill' }
/** Hiệu ứng nhìn / nghe của một đòn, kỹ năng (gửi cho mọi máy). */
/** Mọi thứ phần vẽ cần để dựng một zombie / Hero ở khung này (creature.ts, vmCreature.ts). */
export interface CreatureLook { form: FormId; scale: [number, number, number]; arm: number; head: number; finish: Finish; swing: SwingPose | null; cast: number; guard: boolean }
/** Độ dài hoạt ảnh vung [nhẹ, mạnh] (giây); chỉ là hình, nhịp trúng nằm ở CLAW / HERO_SWING. */
const SWING_ANIM: Record<'zombie' | HeroId, [number, number]> = { zombie: [0.52, 0.85], guardian: [0.55, 1.0], blade: [0.4, 0.75] };
export type InfFx = { k: 'swing'; heavy: boolean } | { k: 'skill'; key: 'E' | 'Q' };
/** Việc người chơi yêu cầu (giao diện hoặc mạng); máy chủ kiểm tra lại hết. */
export type InfAction = 'equip' | 'class' | 'hero' | 'decline';

export interface InfNet {
  h: unknown[];
  s?: unknown[][];
  b?: number[][];
}

const ROLES: Role[] = ['human', 'zombie', 'respawning', 'hero', 'eliminated', 'spectator'];
const r2 = (x: number) => Math.round(x * 100) / 100;

export class InfectionMode {
  readonly rules: InfectionRules;
  readonly bots: InfectionBots;
  /** Lựu đã chọn của từng người (giữ qua các vòng). */
  private nades = new Map<number, GrenadeId[]>();
  private swings = new Map<number, Swing[]>();
  /** Q của Lưỡi Kiếm: hướng lướt. */
  private dash = new Map<number, { x: number; z: number; until: number }>();
  /** Lúc vung đòn gần nhất và loại đòn (hoạt ảnh góc nhìn thứ nhất / thứ ba, mọi máy). */
  readonly lastSwing = new Map<number, { at: number; heavy: boolean; n: number }>();
  /** Lần dùng kỹ năng gần nhất (cho hoạt ảnh). */
  readonly lastCast = new Map<number, { at: number; key: 'E' | 'Q' }>();
  /** Số đo cho script cân bằng (không gửi mạng). */
  readonly log = { firstInfection: 0, heroAt: 0, infectionsAt: [] as { id: number; t: number; x: number; y: number; z: number }[], supplyTaken: 0, supplySpawned: 0 };
  /** Phần hiển thị gắn vào đây (game.ts). */
  onEvent: (e: InfEvent) => void = () => {};
  onFx: (c: Character, fx: InfFx) => void = () => {};
  private netCache = '';

  constructor(readonly g: Game, readonly client = false, ids: number[] = g.chars.map((c) => c.id), rounds: number = INFECTION.rounds) {
    this.rules = new InfectionRules(ids, () => Math.random(), SUPPLY_POINTS, rounds);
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
  isHero(c: Character) { return this.role(c) === 'hero'; }
  isHuman(c: Character) { return this.role(c) === 'human'; }
  /** Người thường bắn được chỉ trong vòng chính. */
  canShoot(c: Character) { return this.rules.combat && this.isHuman(c); }
  maxHp(c: Character) { return this.rules.maxHp(c.id); }
  char(id: number | null) { return id === null ? null : this.g.chars.find((c) => c.id === id) ?? null; }
  /** Đang ẩn mình (Ẩn Ảnh). */
  hidden(c: Character) { const s = this.slot(c); return s.role === 'zombie' && s.cls === 'shade' && this.rules.skillActive(c.id); }

  // ───────── Vòng ─────────

  /** Game gọi đầu trận (startRound): phát đồ vòng 1. */
  begin() { this.flush(); this.syncMatch(); }

  /** Cuối nhịp mô phỏng: đòn đánh → tiếp tế → luật → sự kiện. */
  tick(dt: number) {
    this.landSwings();
    this.updateSpeeds();
    this.pickSupplies();
    this.rules.tick(dt);
    this.flush();
    this.syncMatch();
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
        this.swings.clear();
        this.dash.clear();
        g.clearInfectionRound();
        this.log.firstInfection = this.log.heroAt = 0;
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
      case 'selected': for (const id of e.zombies) { const c = this.char(id)!; this.makeZombie(c, false); c.drawEnd = c.nextFire = this.g.time + INFECTION.emergeSeconds; if (this.turning(c)) this.startTurn(c); } this.bots.outbreak(); break;
      case 'infected': {
        const v = this.char(e.id)!, by = this.char(e.by);
        if (!this.log.firstInfection) this.log.firstInfection = this.rules.elapsed;
        this.log.infectionsAt.push({ id: v.id, t: this.rules.elapsed, x: v.pos.x, y: v.pos.y, z: v.pos.z });
        if (!this.client) this.bots.infected(v, by);
        v.deaths++;
        if (by) { by.kills++; by.roundKills++; }
        this.makeZombie(v, false);
        this.startTurn(v);
        this.bots.changed(v);
        break;
      }
      case 'turned': {
        const c = this.char(e.id)!, look = ZOMBIES[this.slot(c).cls].look;
        c.health = this.maxHp(c);
        c.hitScale = [look.scale[0], look.scale[1]];
        c.spawnProtectedUntil = 0;
        c.drawEnd = c.nextFire = this.g.time + 0.35;
        this.bots.turned(c);
        break;
      }
      case 'evolved': { const c = this.char(e.id)!; c.health = this.maxHp(c); break; }
      case 'down': this.bots.changed(this.char(e.id)!); break;
      case 'respawn': this.respawn(this.char(e.id)!); break;
      case 'hero': if (!this.log.heroAt) this.log.heroAt = this.rules.elapsed; this.makeHero(this.char(e.id)!); break;
      case 'supplies': this.log.supplySpawned += e.list.length; break;
      case 'supplyGone': if (e.by !== null) this.log.supplyTaken++; break;
      case 'result':
        if (!this.client) this.bots.result(e.winner);
        this.swings.clear();
        g.grenades.clear();
        for (const c of g.chars) { c.pinPulled = false; c.scope = 0; c.burstLeft = 0; }
        if (e.mvp !== null) this.char(e.mvp)!.mvps++;
        break;
      case 'over': g.match.phase = 'over'; break;
    }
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
    this.swings.delete(c.id);
    this.dash.delete(c.id);
  }

  private makeHuman(c: Character) {
    c.team = 'blue';
    c.prepareRound(c.side, false);
    c.hitScale = [1, 1];
    c.speedMul = 1;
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
  /** Bot chọn lựu qua cùng chỗ chứa với shop. */
  setNades(c: Character, list: GrenadeId[]) { this.nades.set(c.id, list.slice(0, INFECTION.grenadeSlots)); }
  private gun(id: GunId): WeaponState { const w = newWeapon(id); w.reserve = fullReserve(w.def); return w; }

  private makeZombie(c: Character, respawned: boolean) {
    this.strip(c);
    const s = this.slot(c), look = ZOMBIES[s.cls].look;
    c.team = 'orange';
    c.alive = true;
    c.health = this.maxHp(c);
    c.hitScale = [look.scale[0], look.scale[1]];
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
    this.strip(c);
    c.health = this.maxHp(c);
    c.spawnProtectedUntil = 0;
    c.hitScale = [1, 1];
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

  private updateSpeeds() {
    for (const c of this.g.chars) {
      const s = this.rules.slots.get(c.id);
      if (!s) continue;
      if (s.role === 'zombie') {
        const on = this.rules.skillActive(c.id);
        c.speedMul = this.turning(c) ? 0 : ((ZOMBIES[s.cls].speed * INFECTION.zombieSpeed) / BASE_SPEED) * (on && s.cls === 'boss' ? SKILL.rageSpeed : on && s.cls === 'mutant' ? SKILL.dashSpeed : 1);
      } else if (s.role === 'hero') {
        const h = HEROES[s.hero!], d = this.dash.get(c.id);
        if (d && this.g.time < d.until && c.alive) {
          c.speedMul = h.q.dashSpeed / BASE_SPEED;
          c.vel.x = d.x * h.q.dashSpeed;
          c.vel.z = d.z * h.q.dashSpeed;
          c.tag = 0;
        } else { if (d) this.dash.delete(c.id); c.speedMul = h.speedMul; }
      } else c.speedMul = 1;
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
      case 'hero': { const ok = this.rules.chooseHero(c.id, v); if (ok) this.flush(); return ok; }
      case 'decline': this.rules.declineHero(c.id); return true;
      default: return false;
    }
  }

  /** Shop B (mục 11.2): chỉ trong 20 giây chuẩn bị, mỗi ô một lựa chọn, không tiền. */
  equip(c: Character, v: unknown): boolean {
    if (this.rules.phase !== 'prep' || this.rules.timeLeft <= 0 || !this.isHuman(c)) return false;
    const def = typeof v === 'string' && Object.hasOwn(WEAPONS, v) ? WEAPONS[v as WeaponId] : null;
    if (!def || def.kind === 'bomb') return false;
    if (def.kind === 'knife') { this.g.switchWeapon(c, 'knife'); return true; }
    if (def.kind === 'grenade') {
      const id = def.id as GrenadeId, list = c.grenades, held = c.current === 'grenade';
      if (list.filter((x) => x === id).length >= GRENADE_LIMIT[id]) list.splice(list.lastIndexOf(id), 1);
      else { list.push(id); if (list.length > INFECTION.grenadeSlots) list.shift(); }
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
      if (this.rules.combat) return false;
      // Chuẩn bị / hết vòng: đổi súng, nạp đạn được, không tấn công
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
    if (inp.wasPressed('KeyE')) this.skill(c, 'E');
    if (inp.wasPressed('KeyQ')) this.skill(c, 'Q', inp);
    if (inp.mouseLeft) this.attack(c, false);
    else if (inp.wasRightClicked() || inp.mouseRight) this.attack(c, true);
    return true;
  }

  // ───────── Đòn đánh ─────────

  /** Bắt đầu một đòn cào / chém. Dùng chung cho người và bot. */
  attack(c: Character, heavy: boolean): boolean {
    const t = this.g.time, s = this.slot(c);
    if (!this.rules.combat || !c.alive || this.turning(c) || t < c.nextFire || t < c.drawEnd) return false;
    let wind: number, gap: number;
    if (s.role === 'zombie') {
      gap = heavy ? CLAW.heavyInterval : s.boss ? CLAW.bossInterval : CLAW.interval;
      wind = heavy ? CLAW.heavyWindup : CLAW.windup;
      if (s.cls === 'shade') s.activeE = Math.min(s.activeE, this.rules.time);   // tấn công là lộ
    } else if (s.role === 'hero') {
      gap = HEROES[s.hero!][heavy ? 'heavy' : 'light'].interval;
      wind = heavy ? HERO_SWING.heavy : HERO_SWING.light;
    } else return false;
    c.spawnProtectedUntil = 0;
    c.nextFire = t + gap;
    c.lastShotTime = t;
    this.push(c, { at: t + wind, kind: heavy ? 'heavy' : 'light' });
    this.fx(c, { k: 'swing', heavy });
    return true;
  }
  private push(c: Character, s: Swing) { const l = this.swings.get(c.id); if (l) l.push(s); else this.swings.set(c.id, [s]); }

  /** Hiệu ứng ở máy này và gửi cho máy khách. */
  private fx(c: Character, fx: InfFx) {
    this.presentFx(c, fx);
    this.g.emit({ t: 'infx', c: c.id, fx });
  }
  presentFx(c: Character, fx: InfFx) {
    if (fx.k === 'swing') this.lastSwing.set(c.id, { at: this.g.time, heavy: fx.heavy, n: (this.lastSwing.get(c.id)?.n ?? 0) + 1 });
    else this.lastCast.set(c.id, { at: this.g.time, key: fx.key });
    this.onFx(c, fx);
  }

  /** Dáng để vẽ (null: người thường, vẽ như mọi chế độ). Máy khách tính từ trạng thái nhận được. */
  look(c: Character): CreatureLook | null {
    const s = this.slot(c);
    if (s.role === 'human') return null;
    const form: FormId = s.role === 'hero' ? s.hero! : s.cls, hero = s.role === 'hero', t = this.g.time, last = this.lastSwing.get(c.id), cast = this.lastCast.get(c.id);
    const el = last ? t - last.at : 9, dur = SWING_ANIM[hero ? (form as HeroId) : 'zombie'][last?.heavy ? 1 : 0], hit = hero ? (last?.heavy ? HERO_SWING.heavy : HERO_SWING.light) : last?.heavy ? CLAW.heavyWindup : CLAW.windup;
    let swing: SwingPose | null = last && el >= 0 && el < dur ? { k: el / dur, hit: hit / dur, heavy: last.heavy, arm: last.n % 2 ? 'R' : 'L' } : null;
    const ce = cast ? t - cast.at : 9;
    if (hero && cast?.key === 'E' && ce >= 0) {   // Chém quét: một vòng lớn; Liên hoàn: bốn nhát đổi tay
      const e = HEROES[s.hero!].e, one = e.hits > 1 ? e.gap + 0.04 : 0.6, i = Math.min(e.hits - 1, Math.floor(ce / one));
      if (ce < one * e.hits) swing = { k: (ce - i * one) / one, hit: 0.3, heavy: false, arm: i % 2 ? 'L' : 'R' };
    }
    const blink = this.finishable(c) && (t * INFECTION.blinkHz) % 1 < 0.5;
    const on = this.rules.skillActive(c.id), guard = hero && this.rules.skillActive(c.id, 'Q');
    return { form, scale: hero ? (form === 'guardian' ? [1.08, 1.04, 1.08] : [1, 1.02, 1]) : ZOMBIES[s.cls].look.scale, arm: hero ? 1 : ZOMBIES[s.cls].look.arm, head: hero ? 1 : ZOMBIES[s.cls].look.head,
      finish: this.hidden(c) ? 'veil' : blink ? 'weak' : on || guard ? 'active' : 'base', swing, cast: hero ? 0 : Math.max(0, 1 - ce / 0.7), guard };
  }

  private landSwings() {
    for (const [id, list] of this.swings) {
      const c = this.char(id)!;
      for (const s of [...list]) {
        if (this.g.time < s.at) continue;
        list.splice(list.indexOf(s), 1);
        if (!c.alive || !this.rules.combat) continue;
        const h = this.g.humanOf(c), run = () => (this.isZombie(c) ? this.clawHit(c, s.kind === 'heavy') : this.isHero(c) ? this.swordHit(c, s.kind) : undefined);
        if (h) this.g.withRewind(h, run); else run();
      }
      if (!list.length) this.swings.delete(id);
    }
  }

  /** Kẻ địch trong tầm, trong góc quét, không bị tường chắn; gần nhất trước. */
  inReach(c: Character, range: number, arcDeg: number, reachY: number, foe: 'blue' | 'orange'): Character[] {
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), cos = Math.cos(arcDeg * DEG), out: { o: Character; d: number }[] = [];
    c.eye(_a);
    for (const o of this.g.chars) {
      if (o === c || !o.alive || o.team !== foe) continue;
      const dx = o.pos.x - c.pos.x, dz = o.pos.z - c.pos.z, d = Math.hypot(dx, dz);
      if (d > range + CLAW.pad || Math.abs(o.pos.y - c.pos.y) > reachY) continue;
      if (d > 0.45 && (dx * fx + dz * fz) / d < cos) continue;
      if (!lineOfSight(this.g.boxes, _a, _b.set(o.pos.x, o.pos.y + 1.15, o.pos.z)) && !lineOfSight(this.g.boxes, _a, _b.set(o.pos.x, o.pos.y + 1.6, o.pos.z))) continue;
      if (barred(_a, { x: o.pos.x, y: o.pos.y + 1.15, z: o.pos.z })) continue;
      out.push({ o, d });
    }
    return out.sort((x, y) => x.d - y.d).map((x) => x.o);
  }

  private clawHit(c: Character, heavy: boolean) {
    const s = this.slot(c), v = this.inReach(c, (s.boss ? CLAW.bossRange : CLAW.range) + (heavy ? CLAW.heavyRangeAdd : 0), CLAW.arc, CLAW.reachY, 'blue')[0];
    if (!v) return;
    const r = this.rules.claw(c.id, v.id);
    if (r === 'none') return;
    this.g.ui(v, 'hurt', c.pos.x, c.pos.z, 0);
    v.lastHurtTime = this.g.time;
    v.lastHurtFrom.copy(c.pos);
    if (r === 'hero') {
      const h = HEROES[this.slot(v).hero!], guard = this.rules.skillActive(v.id, 'Q') ? h.q.takenMul : 1;
      const dmg = Math.round((s.boss ? CLAW.bossHeroDamage : CLAW.heroDamage) * guard);
      v.health -= dmg;
      c.damageDealt += dmg;
      this.g.ui(c, 'hit', false, v.health <= 0, false, dmg);
      if (v.health <= 0) { v.health = 0; this.rules.heroDown(v.id, c.id); }
    } else this.g.ui(c, 'hit', false, r === 'infected', false, 60);
    this.flush();   // chuyển phe ngay trong nhịp: đòn sau cùng nhịp không cào trúng người đã nhiễm
  }

  private swordHit(c: Character, kind: Swing['kind']) {
    const h = HEROES[this.slot(c).hero!], a = kind === 'skill' ? h.e : h[kind];
    for (const v of this.inReach(c, a.range, a.arc, HERO_SWING.reachY, 'orange')) this.hurtZombie(c, v, a.dmg, 'hero', WEAPONS.dao, false);
  }

  // ───────── Kỹ năng ─────────

  skill(c: Character, key: 'E' | 'Q', inp?: InputSource): boolean {
    const s = this.slot(c), t = this.g.time;
    if (!c.alive || !this.rules.useSkill(c.id, key)) return false;
    c.spawnProtectedUntil = 0;
    if (s.role === 'hero') {
      const h = HEROES[s.hero!];
      if (key === 'E') {
        for (let i = 0; i < h.e.hits; i++) this.push(c, { at: t + HERO_SWING.light + i * h.e.gap, kind: 'skill' });
        c.nextFire = Math.max(c.nextFire, t + HERO_SWING.light + h.e.hits * h.e.gap + 0.2);
        c.lastShotTime = t;
      } else if (h.q.dashSpeed > 0) {
        // Lướt theo hướng đang bấm (không bấm thì theo hướng nhìn), vẫn va chạm tường như đi bộ
        let f = inp ? (inp.isDown('KeyW') ? 1 : 0) - (inp.isDown('KeyS') ? 1 : 0) : 0;
        const r = inp ? (inp.isDown('KeyD') ? 1 : 0) - (inp.isDown('KeyA') ? 1 : 0) : 0;
        if (!f && !r) f = 1;
        const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), x = -sy * f + cy * r, z = -cy * f - sy * r, l = Math.hypot(x, z);
        this.dash.set(c.id, { x: x / l, z: z / l, until: t + h.q.duration });
      }
    } else if (s.cls === 'healer') this.heal(c);
    else if (s.cls === 'mist') this.g.grenades.smokeAt(c.pos, t, ZOMBIES.mist.duration);
    else if (s.cls === 'ape') {
      dirFromAngles(c.yaw, 0, _dir);
      c.vel.set(_dir.x * SKILL.leapForward, SKILL.leapUp, _dir.z * SKILL.leapForward);
      c.onGround = false;
    }
    this.updateSpeeds();
    this.fx(c, { k: 'skill', key });
    if (s.role === 'zombie') this.g.sounds.push({ pos: c.pos.clone(), radius: SOUND.reload * 1.5, team: c.team, sourceId: c.id, time: t, kind: 'step' });
    return true;
  }

  /** Dược Thi: 15% máu tối đa cho mình và zombie trong 8 m; không cộng dồn hai lần hồi sát nhau. */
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
    else dmg *= this.rules.gunBuff * INFECTION.gunVsZombie;
    const knife = def.kind === 'knife';
    if (knife && this.finishable(vic)) dmg = vic.health * 2;   // đang nhấp nháy: một nhát là xong, kể cả Hoá giáp
    this.hurtZombie(att, vic, dmg, knife ? 'knife' : 'gun', def, group === 'head' && !raw, wallbang, raw);
  }

  private hurtZombie(att: Character, vic: Character, base: number, cause: DownCause, def: WeaponDef, head: boolean, wallbang = false, raw = false) {
    if (!vic.alive || vic.isSpawnProtected(this.g.time)) return;
    const s = this.slot(vic), on = this.rules.skillActive(vic.id);
    const dmg = Math.max(1, Math.round(base * (on && s.cls === 'armored' ? SKILL.shellTaken : 1)));
    const dealt = Math.min(dmg, vic.health);
    vic.health -= dmg;
    vic.lastHurtTime = this.g.time;
    vic.lastHurtFrom.copy(att.pos);
    att.damageDealt += dealt;
    vic.damageThisRound.set(att.id, (vic.damageThisRound.get(att.id) ?? 0) + dealt);
    if (!raw && isGunOrSword(def)) this.knock(att, vic, dmg, cause, on && s.cls === 'boss' ? SKILL.rageKnock : on && s.cls === 'frenzy' ? SKILL.grit : 1);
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
    const add = Math.min(push, Math.max(0, KNOCKBACK.maxSpeed - along));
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
        if (d < bd && this.needsAmmo(c)) { bd = d; best = c; }
      }
      if (best && this.rules.takeSupply(best.id, b.id, true)) {
        for (const w of [best.slots.primary, best.slots.secondary]) if (w) w.reserve = fullReserve(w.def);
        this.g.ui(best, 'buySound', 'gear');
        this.g.ui(best, 'msg', '<small>Đã đầy đạn dự trữ</small>', 1.4);
      }
    }
  }
  needsAmmo(c: Character) { return [c.slots.primary, c.slots.secondary].some((w) => !!w && isGun(w.def) && w.reserve < fullReserve(w.def)); }

  // ───────── Mạng (mục 8: máy chủ quyết định, máy khách nhận ảnh chụp) ─────────

  /** Phần đầu gửi mọi lần; danh sách 16 chỗ và hộp đạn chỉ gửi khi đổi. */
  net(force = false): InfNet {
    const r = this.rules;
    const h = [r.phase, r.round, r2(r.timeLeft), r2(r.time), r.infectedCount, r2(r.offerUntil), r.winner ?? 0, r.roundWins.human, r.roundWins.zombie, r.roundWins.draw, r.mvp ?? 0, r.heroOpened ? 1 : 0];
    const s = r.all().map((x) => [x.id, ROLES.indexOf(x.role), x.boss ? 1 : 0, x.cls, x.nextCls, x.hero ?? 0, x.level, x.infections, x.serum ? 1 : 0, x.offer ? 1 : 0, r2(x.respawnAt), r2(x.readyE), r2(x.readyQ), r2(x.activeE), r2(x.activeQ), x.score, x.roundScore,
      x.stats.infected, x.stats.zombieKills, x.stats.permanent, x.stats.survived, x.stats.heroTimes, x.stats.ammo, r2(x.turnUntil)]);
    const b = r.supplies.map((x) => [x.id, x.x, x.y, x.z, r2(x.until)]);
    const key = JSON.stringify([s, b]);
    if (key === this.netCache && !force) return { h };
    this.netCache = key;
    return { h, s, b };
  }

  applyNet(n: InfNet | undefined) {
    if (!n || !Array.isArray(n.h)) return;
    const r = this.rules, h = n.h as any[];
    r.phase = h[0]; r.round = h[1]; r.timeLeft = h[2]; r.time = h[3]; r.infectedCount = h[4]; r.offerUntil = h[5];
    r.winner = (h[6] || null) as RoundWinner | null;
    r.roundWins = { human: h[7], zombie: h[8], draw: h[9] };
    r.mvp = h[10] || null;
    r.heroOpened = !!h[11];
    if (n.b) r.supplies = n.b.map(([id, x, y, z, until]) => ({ id, x, y, z, until }));
    for (const a of (n.s ?? []) as any[][]) {
      const s = r.slots.get(a[0]);
      if (!s) continue;
      s.role = ROLES[a[1]]; s.boss = !!a[2]; s.cls = a[3] as ZombieId; s.nextCls = a[4] as ZombieId; s.hero = (a[5] || null) as HeroId | null;
      [s.level, s.infections] = [a[6], a[7]];
      s.serum = !!a[8]; s.offer = !!a[9];
      [s.respawnAt, s.readyE, s.readyQ, s.activeE, s.activeQ, s.score, s.roundScore] = a.slice(10, 17);
      [s.stats.infected, s.stats.zombieKills, s.stats.permanent, s.stats.survived, s.stats.heroTimes, s.stats.ammo] = a.slice(17, 23);
      s.turnUntil = a[23] ?? 0;
      const c = this.char(s.id);
      if (c) {
        c.team = r.isZombieSide(s) ? 'orange' : 'blue';
        const k: readonly number[] = s.role === 'zombie' ? ZOMBIES[s.cls].look.scale : [1, 1];
        c.hitScale = [k[0], k[1]];
      }
    }
  }
}
/** Có song sắt giữa hai điểm: đạn lọt qua nhưng vuốt và kiếm thì không. */
function barred(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, len = Math.hypot(x, y, z);
  return len > 1e-6 && GRILLES.some((g) => rayAABB(a, { x: x / len, y: y / len, z: z / len }, { ...g, kind: 'wall' }, len) >= 0);
}
const isGunOrSword = (d: WeaponDef) => d.kind !== 'grenade';
