import { Vector3 } from 'three';
import { clamp, lerp, wrapAngle } from '../core/math';
import { inWater, moveCharacter, WADE, type AABB } from '../world/collision';
import type { HitGroup } from './damage';
import { KNEEL_TOP, KNEEL_ZONES, kneelEase, WorkBreak, type KneelSpot } from './kneel';
import { DEFAULT_PISTOL, GRENADES, suppressorOf, WEAPONS, type GrenadeId, type GunId, type Slot, type WeaponDef, type WeaponId } from './weapons';

export type Team = 'blue' | 'orange';
export type Side = 'attack' | 'defend';

/** Tên đội theo phe đang chơi. Không dùng "Khủng bố" / "Đặc nhiệm" (người dùng 2026-12-30). */
export const SIDE_NAME: Record<Side, string> = { attack: 'Phe tấn công', defend: 'Phe phòng thủ' };

/** Món mua trong vòng: còn trong thời gian mua thì bán lại / đổi được, hoàn tiền cho người trả. */
/** prev: giáp / mũ trước khi mua giáp (chỉ máy chủ phòng giữ) — bán lại thì trả về đúng như cũ. */
export interface Purchase { id: string; cost: number; payer: Character; round: number; prev?: { armor: number; helmet: boolean } }

export interface WeaponState {
  def: WeaponDef; mag: number; reserve: number; bought?: Purchase;
  burstMode?: boolean; suppressorOff?: boolean;
  /** Sức chứa băng khi khác cỡ gốc của súng (Vượt ải: băng to dần theo số ải đã qua). */ cap?: number;
}
/** Sức chứa băng đang lắp. */
export const magOf = (w: WeaponState) => w.cap ?? w.def.mag;

/** Lóa mắt: trắng kín rồi tan dần ở cuối. Đoạn tan dài `tail` giây, lóa ngắn thì bằng phần `share` của cả lần lóa. */
export const BLIND_FADE = { tail: 1.5, share: 0.5 };

export const RADIUS = 0.4;
export const STAND_H = 1.8;
export const CROUCH_H = 1.3;
export const GRAVITY = 20;
export const JUMP_V = 7;
const FRICTION = 5.2;
const STOP_SPEED = 1.9;
const ACCEL = 5.5;
const AIR_ACCEL = 12;
const AIR_WISH_CAP = 0.8;

export interface HitBox { group: HitGroup; box: AABB }

/** Một vùng trúng đạn: đáy/nóc (m, tính từ chân) khi đứng và khi ngồi hẳn, nửa bề ngang (m). */
export interface HitZone { group: HitGroup; stand: [number, number]; crouch: [number, number]; hw: number }

/**
 * Hộp trúng đạn theo vùng, dùng chung cho mọi nhân vật. Nóc hộp đầu khi đứng 1,86 m (2026-12-20, theo yêu cầu
 * người dùng): bao cả mũ cảnh sát (đỉnh mũ đo trong trận Tử chiến 1,82–1,86 m; khủng bố đã thu đầu 1,80–1,83 m).
 * Số "crouch" đặt theo tư thế CrouchIdle đo trên 9 mô hình GLB (2026-12-19, scripts/head-hitbox-shots.mjs):
 * xương Neck ≈1,16 m, đỉnh đầu (không mũ) ≈1,47 m, xương Chest ≈0,93 m, Hips ≈0,64 m.
 * Đầu khi ngồi chỉ hạ ≈0,30 m nên không nhân tỉ lệ height()/STAND_H nữa; giữa hai tư thế nội suy theo crouchAmt.
 */
export const HIT_ZONES: readonly HitZone[] = [
  { group: 'head', stand: [1.5, 1.86], crouch: [1.18, 1.48], hw: 0.14 },
  { group: 'chest', stand: [1.08, 1.5], crouch: [0.74, 1.18], hw: 0.23 },
  { group: 'stomach', stand: [0.82, 1.08], crouch: [0.49, 0.74], hw: 0.21 },
  { group: 'legs', stand: [0, 0.82], crouch: [0, 0.49], hw: 0.2 },
];

/**
 * Khuôn trúng đạn riêng của một mô hình không đứng thẳng như người (quái vật, Chiến Giáp Đại Dịch), đơn vị m. `head`, `headCrouch`: đáy và nóc đầu khi đứng, khi ngồi;
 * `lean`: đầu chìa ra trước bao xa [đứng, ngồi]; `headW`, `torsoW`, `legW`: nửa bề ngang; `legD`: nửa bề dày của chân;
 * `run`: chạy hết tốc độ thì đầu [ra trước, hạ xuống] thêm bao nhiêu, khi khác mức chung (con lướt đi thì không chúi).
 */
export interface BodyFit { head: [number, number]; headCrouch: [number, number]; lean: [number, number]; headW: number; torsoW: number; legW: number; legD: number; run?: [number, number] }
/** Chạy hết tốc độ (m/s) thì người chúi thêm: đầu ra trước và hạ xuống (m); ngồi thì chân gập trải từ gót tới đầu gối: tâm nhích ra trước, nửa chiều dài (m). */
const RUN_LEAN = 0.06, RUN_DIP = 0.06, RUN_SPEED = 6, KNEE = 0.12, SQUAT = 0.34;

/** Độ cao (m, từ chân) của tâm hộp đầu ở mức ngồi `crouchAmt` (0 = đứng, 1 = ngồi hẳn). */
export function headCenterY(crouchAmt: number): number {
  const h = HIT_ZONES[0];
  return (lerp(h.stand[0], h.crouch[0], crouchAmt) + lerp(h.stand[1], h.crouch[1], crouchAmt)) / 2;
}

/** Độ cao (m, từ chân) của đỉnh đầu kể cả mũ ở mức ngồi `crouchAmt`: tên nổi trên đầu đặt ngay trên mốc này. */
export const headTopY = (crouchAmt: number) => lerp(HIT_ZONES[0].stand[1], HIT_ZONES[0].crouch[1], crouchAmt);

/** Hành động giữ phím: đặt bom / gỡ bom. */
export interface Action { kind: 'plant' | 'defuse'; start: number; end: number }

let nextId = 1;

export const newWeapon = (id: WeaponId): WeaponState => ({ def: WEAPONS[id], mag: WEAPONS[id].mag, reserve: WEAPONS[id].reserve });

/** Nhân vật dùng chung cho người chơi và bot — chỉ khác nguồn điều khiển. */
export class Character {
  readonly id: number;
  /** Do người thật điều khiển (người chơi trên máy này hoặc người chơi online), không phải bot. */
  human: boolean;
  pos = new Vector3();
  prevPos = new Vector3();
  vel = new Vector3();
  yaw = 0;
  pitch = 0;
  health = 100;
  armor = 0;
  helmet = false;
  alive = true;
  onGround = true;
  crouchAmt = 0;
  /** Quỳ đặt / gỡ bom: mức quỳ (0 đứng … 1 quỳ hẳn) và chỗ quỳ; vùng trúng đạn đi theo. Game cập nhật mỗi nhịp (máy chủ phòng). */
  kneel = 0;
  kneelAt: KneelSpot = { x: 0, y: 0, z: 0, yaw: 0 };
  readonly workBreak = new WorkBreak();
  /** Vai trò trong đội (bot), hiện ở bảng điểm của đội mình. */
  roleName = '';
  wantCrouch = false;
  walking = false;
  /** Bị bắn trúng thì khựng lại: phần tốc độ bị mất (0..1), hồi dần trong ~0,4 giây. */
  tag = 0;
  /** Vừa tiếp đất: tốc độ rơi lúc chạm (m/s), game đọc rồi đặt lại 0. */
  landImpact = 0;
  /** Bảng sát thương trong vòng: đã gây cho / đã nhận từ từng người (theo id). */
  dmgGiven = new Map<number, { dmg: number; hits: number }>();
  dmgTaken = new Map<number, { dmg: number; hits: number }>();
  slots: Partial<Record<Slot, WeaponState>> = {};
  /** Súng chính thứ hai đang cất (Vượt ải: súng tạo tác hoặc khẩu thường, bấm 1 lần nữa để đổi). Ô `slots.primary` luôn là khẩu đang dùng. */
  stowed: WeaponState | null = null;
  current: Slot = 'secondary';
  lastSlot: Slot = 'knife';
  /** Lựu đang mang (theo thứ tự mua). */
  grenades: GrenadeId[] = [];
  kit = false;
  money = 800;
  /** Súng đang nhờ đồng đội mua giúp trong vòng này (hiện trên thẻ ở menu mua), null = không nhờ. */
  buyReq: { id: WeaponId; at: number } | null = null;
  /** Giáp / bộ gỡ bom mua trong vòng này (để bán lại). */
  gearBuys: Purchase[] = [];
  /** Chỉ số giật (số phát đã bắn liên tục, giảm dần khi ngừng bắn). */
  recoil = 0;
  lastShotTime = -10;
  nextFire = 0;
  reloadEnd = 0;
  drawEnd = 0;
  /** Đang tháo / lắp ống giảm thanh của khẩu `w`; xong mới đổi `suppressorOff`. Đổi súng, chết hay làm việc khác thì bỏ dở. */
  muffle: { w: WeaponState; start: number; end: number } | null = null;
  semiReady = true;
  /** Ống ngắm: 0 = không ngắm, 1–2 = nấc phóng. */
  scope = 0;
  rescopeAt = 0;
  rescopeLevel = 0;
  /** Súng quay nòng: mức nhanh dần khi giữ cò (0..1). */
  spin = 0;
  burstLeft = 0;
  burstNext = 0;
  /** Lựu: đã rút chốt, chờ thả chuột để ném (1 = ném xa, 0.5 = vừa, 0.25 = lăn). */
  pinPulled = false;
  throwStrength = 1;
  blindUntil = 0;
  blindDur = 0;
  action: Action | null = null;
  /** Chữ số mã vừa gõ khi đặt bom (để phát tiếng bíp mỗi chữ số). */
  plantDigit = -1;
  kills = 0;
  deaths = 0;
  assists = 0;
  /** Thống kê cả trận: tổng sát thương gây ra, số lần hạ bằng phát vào đầu, số lần MVP, số hạ trong vòng này. */
  damageDealt = 0;
  headshots = 0;
  /** Tính cách của bot (hiện trên bảng điểm); người chơi để trống. */
  persona = '';
  /** Tử chiến: súng đã mua (giữ qua các lần hồi sinh). Mới vào chỉ có súng lục. */
  dmLoadout: { primary?: GunId; secondary?: GunId } = {};
  /** Vua súng (VuaSung.md): cấp hiện tại 0..7, số mạng ở cấp này, khẩu đã chọn theo từng cấp, lúc ném lựu gần nhất. */
  gg = { level: 0, kills: 0 };
  ggPick: Partial<Record<number, WeaponId>> = {};
  ggNadeAt = -1e9;
  /** Vua súng bản 2: số mạng liên tiếp chưa chết, hết tăng tốc chuỗi lúc nào, id người vừa giết mình (trả thù). */
  ggStreak = 0;
  ggStreakUntil = -1e9;
  ggLastKiller = -1;
  /** Hệ số tốc độ chạy thêm từ luật chế độ (Vua súng: cấp Dao chạy nhanh hơn). */
  speedMul = 1;
  /** Độ bám sàn: dưới 1 thì trượt thêm một đoạn khi thả phím (băng ở Vượt ải). */
  slip = 1;
  /** Thời gian nạp đạn còn bấy nhiêu phần (Vượt ải: ấn nạp nhanh). */
  reloadMul = 1;
  /** Đại Dịch: hộp trúng đạn to nhỏ theo dáng zombie [bề ngang, chiều cao]. */
  hitScale: [number, number] = [1, 1];
  /** Đại Dịch: khuôn trúng đạn vừa theo mô hình đang mang; null: hộp người thường. */
  hitFit: BodyFit | null = null;
  /** Hệ số trọng lực từ luật chế độ (Vua súng: sự kiện Trọng lực thấp). */
  gravityMul = 1;
  /** Hệ số vận tốc bật nhảy và tốc độ ngang lúc bật (Đại Dịch: Ẩn Ảnh, Vượn Dịch). */
  jumpMul = 1;
  jumpForward = 1;
  /** Số lần đã bật nhảy từ mặt đất; nhịp này có bấm đi / nhảy không (Đại Dịch: hồi máu khi đứng yên). */
  jumpCount = 0;
  wishing = false;
  /** Đang lướt (Lưỡi Kiếm): giữ nguyên vận tốc ngang, bỏ qua phím đi, ma sát và trần tốc độ; vẫn va chạm như thường. */
  glide = false;
  mvps = 0;
  roundKills = 0;
  /** Tiền lúc vào vòng (trước khi mua): đội địch chỉ thấy được con số này. */
  roundStartMoney = 0;
  damageThisRound = new Map<number, number>();
  footTimer = 0;
  deathTime = 0;
  spawnProtectedUntil = 0;

  isSpawnProtected(time: number) { return time < this.spawnProtectedUntil; }
  lastHurtTime = -10;
  lastHurtFrom = new Vector3();
  side: Side = 'attack';

  /**
   * isPlayer: người chơi đang ngồi trước máy này (camera, HUD, tay súng theo người này).
   * id: chơi online thì máy khách dùng đúng id do máy chủ phòng cấp.
   */
  constructor(public name: string, public team: Team, public isPlayer: boolean, id?: number) {
    this.id = id ?? nextId++;
    if (id !== undefined && id >= nextId) nextId = id + 1;
    this.human = isPlayer;
  }

  get weapon(): WeaponState { return this.slots[this.current] ?? this.slots.knife!; }
  get hasBomb() { return !!this.slots.bomb; }

  height() { return lerp(STAND_H, CROUCH_H, this.crouchAmt); }
  eyeHeight() { return this.height() - 0.15; }
  eye(out = new Vector3()) { return out.set(this.pos.x, this.pos.y + this.eyeHeight(), this.pos.z); }

  hSpeed() { return Math.hypot(this.vel.x, this.vel.z); }

  maxSpeed() {
    const d = this.weapon.def;
    let s = d.speed;
    if (this.scope > 0 && d.scope) s *= d.scope.speedMul;
    if (this.walking) s *= 0.52;
    if (this.crouchAmt > 0.5) s *= 0.34;
    // Lội nước: chậm hơn
    if (inWater(this.pos.x, this.pos.y, this.pos.z)) s *= WADE.speedMul;
    return s * this.speedMul * (1 - this.tag);
  }

  isReloading(time: number) { return time < this.reloadEnd; }
  isBlind(time: number) { return time < this.blindUntil; }
  /** Độ trắng màn hình khi lóa: 1 = trắng kín, tan êm về 0 đúng lúc hết lóa. */
  blindness(time: number) {
    const k = clamp((this.blindUntil - time) / Math.max(1e-3, Math.min(BLIND_FADE.tail, this.blindDur * BLIND_FADE.share)), 0, 1);
    return k * k * (3 - 2 * k);
  }

  /** Độ tản hiện tại (độ). */
  inaccuracy(): number {
    const d = this.weapon.def;
    let inacc = lerp(d.spreadStand, d.spreadCrouch, this.crouchAmt);
    if (d.scope && this.scope > 0) inacc = d.scope.spread;
    const moveFrac = clamp((this.hSpeed() - d.speed * 0.34) / (d.speed * 0.66), 0, 1);
    inacc += d.spreadMove * moveFrac;
    if (!this.onGround) inacc += d.spreadAir;
    inacc += d.spreadPerShot * Math.min(this.recoil, 12);
    if (this.weapon.burstMode && d.burst) inacc += 0.6;
    if (this.weapon.suppressorOff) inacc += 0.22;
    return inacc;
  }

  /**
   * Chuẩn bị đầu vòng. keep = còn sống từ vòng trước (giữ súng, giáp, lựu).
   * Người chết hoặc đầu hiệp chỉ còn súng lục mặc định + dao.
   */
  prepareRound(side: Side, keep: boolean) {
    this.side = side;
    this.health = 100;
    this.alive = true;
    this.spawnProtectedUntil = 0;
    this.vel.set(0, 0, 0);
    this.crouchAmt = 0;
    this.kneel = 0;
    this.wantCrouch = false;
    this.walking = false;
    this.recoil = 0;
    this.reloadEnd = 0;
    this.drawEnd = 0;
    this.muffle = null;
    this.nextFire = 0;
    this.scope = 0;
    this.rescopeLevel = 0;
    this.burstLeft = 0;
    this.pinPulled = false;
    this.blindUntil = 0;
    this.action = null;
    this.damageThisRound.clear();
    this.roundKills = 0;
    this.roundStartMoney = this.money;
    this.buyReq = null;
    this.tag = 0;
    this.landImpact = 0;
    this.dmgGiven.clear();
    this.dmgTaken.clear();
    delete this.slots.bomb;
    if (!keep) {
      this.armor = 0;
      this.helmet = false;
      this.kit = false;
      this.grenades = [];
      this.slots = { secondary: newWeapon(DEFAULT_PISTOL[side]), knife: newWeapon('dao') };
      this.stowed = null;
    } else {
      // Người sống sót giữ súng; đạn dự trữ được bù đầy
      for (const s of ['primary', 'secondary'] as Slot[]) {
        const w = this.slots[s];
        if (w) { w.mag = w.def.mag; w.reserve = w.def.reserve; }
      }
      if (side === 'attack') this.kit = false;
    }
    this.slots.knife ??= newWeapon('dao');
    this.refreshGrenadeSlot();
    this.current = this.slots.primary ? 'primary' : this.slots.secondary ? 'secondary' : 'knife';
    this.lastSlot = this.current === 'primary' && this.slots.secondary ? 'secondary' : 'knife';
  }

  /** Ô lựu luôn trỏ tới loại lựu đang chọn (hoặc bị xóa nếu hết lựu). */
  refreshGrenadeSlot(prefer?: GrenadeId) {
    if (!this.grenades.length) { delete this.slots.grenade; return; }
    const cur = this.slots.grenade?.def.id as GrenadeId | undefined;
    const pick = prefer && this.grenades.includes(prefer) ? prefer
      : cur && this.grenades.includes(cur) ? cur
        : GRENADES.find((g) => this.grenades.includes(g))!;
    this.slots.grenade = newWeapon(pick);
  }

  /**
   * Bấm phím 4 nhiều lần: xoay vòng các loại lựu đang có. Truyền `time` khi đang cầm lựu:
   * mỗi lần đổi là cất quả cũ, rút quả mới lên (drawEnd = time + drawTime của quả mới, chốt cắm lại).
   */
  cycleGrenade(time?: number) {
    const have = GRENADES.filter((g) => this.grenades.includes(g));
    if (have.length < 2 || !this.slots.grenade) return;
    if (time !== undefined && this.action) return;
    const i = have.indexOf(this.slots.grenade.def.id as GrenadeId);
    this.slots.grenade = newWeapon(have[(i + 1) % have.length]);
    if (time !== undefined && this.current === 'grenade') {
      this.pinPulled = false;
      this.drawEnd = time + this.weapon.def.drawTime;
      this.nextFire = Math.max(this.nextFire, this.drawEnd);
    }
  }

  /** Vũ khí tốt nhất còn lại (khi súng đang cầm bị vứt/ném). */
  bestSlot(): Slot {
    return this.slots.primary ? 'primary' : this.slots.secondary ? 'secondary' : 'knife';
  }

  switchTo(slot: Slot, time: number) {
    if (!this.slots[slot] || slot === this.current) return;
    if (this.action) return;
    this.lastSlot = this.current;
    this.current = slot;
    this.raise(time);
  }
  /** Đang cầm súng chính: cất nó, rút khẩu súng chính thứ hai. false: không có khẩu thứ hai, đang cầm thứ khác hoặc đang dở tay. */
  swapPrimary(time: number): boolean {
    if (!this.stowed || !this.slots.primary || this.current !== 'primary' || this.action) return false;
    [this.slots.primary, this.stowed] = [this.stowed, this.slots.primary];
    this.raise(time);
    return true;
  }
  /** Bắt đầu rút vũ khí ở ô đang cầm: bỏ mọi việc dở của món trước. */
  private raise(time: number) {
    this.muffle = null;
    this.reloadEnd = 0;
    this.recoil = 0;
    this.scope = 0;
    this.rescopeLevel = 0;
    this.burstLeft = 0;
    this.pinPulled = false;
    this.spin = 0; this.trigAt = -1; this.spinning = false;
    this.drawEnd = time + this.weapon.def.drawTime;
    this.nextFire = Math.max(this.nextFire, this.drawEnd);
  }

  /** Lần cuối bóp cò súng 6 nòng (giây trận), và nòng đang được quay hay đang chậm lại. */
  trigAt = -1;
  spinning = false;
  /**
   * Súng 6 nòng ({@link WeaponDef.spinUp}.hold): còn giữ cò thì `spin` lên 1 trong `time` giây, thả cò thì chậm dần (lâu gấp rưỡi).
   * Bot bắn từng loạt nên được giữ đà lâu hơn. Trả về lúc nòng bắt đầu quay / bắt đầu dừng để phát tiếng.
   */
  tickSpin(time: number, dt: number): 'spinUp' | 'spinDown' | null {
    const s = this.weapon.def.spinUp;
    if (!s?.hold) return null;
    const on = this.trigAt >= 0 && time - this.trigAt < (this.human ? 0.15 : 0.9) && !this.isReloading(time) && time >= this.drawEnd, was = this.spinning;
    this.spinning = on;
    this.spin = Math.min(1, Math.max(0, this.spin + (on ? dt / s.time : -dt / (s.time * 1.5))));
    return on === was ? null : on ? 'spinUp' : 'spinDown';
  }

  /** Giây nạp khẩu này (súng nạp từng viên: mỗi viên), đã tính ấn nạp nhanh. */
  loadTime(def: { reloadTime: number }) { return def.reloadTime * this.reloadMul; }
  /** Bắt đầu tháo / lắp ống giảm thanh: khoá bắn tới khi xong (cùng khoá với lúc rút súng). */
  startMuffle(time: number): boolean {
    const s = suppressorOf(this.weapon.def.id);
    if (!s || this.muffle || !this.alive || this.action || this.reloadEnd > 0 || time < Math.max(this.drawEnd, this.nextFire)) return false;
    this.muffle = { w: this.weapon, start: time, end: time + s.swap };
    this.drawEnd = this.muffle.end;
    return true;
  }
  /** Bỏ dở việc tháo / lắp ống (ống giữ nguyên như trước), bắn lại được ngay. */
  dropMuffle(time: number) {
    if (!this.muffle) return;
    if (this.drawEnd === this.muffle.end) this.drawEnd = time;
    this.muffle = null;
  }
  /** Tiến độ hoạt ảnh (muffleSwap.ts): 0 = ống trên nòng … 1 = đã cất ống; lắp thì đi ngược. undefined = không tháo lắp. */
  muffleU(time: number): number | undefined {
    const m = this.muffle;
    if (!m) return undefined;
    const p = clamp((time - m.start) / (m.end - m.start), 0, 1);
    return m.w.suppressorOff ? 1 - p : p;
  }
  /** Mỗi nhịp: xong thì đổi trạng thái ống và trả true; khẩu trên tay đã khác hoặc người đã chết thì bỏ dở. */
  tickMuffle(time: number): boolean {
    const m = this.muffle;
    if (!m) return false;
    if (!this.alive || this.action || m.w !== this.weapon) { this.dropMuffle(time); return false; }
    if (time < m.end) return false;
    m.w.suppressorOff = !m.w.suppressorOff;
    this.muffle = null;
    return true;
  }

  startReload(time: number): boolean {
    const w = this.weapon;
    if (this.muffle || (w.def.slot !== 'primary' && w.def.slot !== 'secondary')) return false;
    // reloadEnd > 0 kể cả khi đã hết giờ: lượt nạp đó chưa cộng đạn vào băng (tickWeapon làm) — không nạp lại từ đầu
    if (w.mag >= magOf(w) || w.reserve <= 0 || this.isReloading(time) || this.reloadEnd > 0) return false;
    this.scope = 0;
    this.rescopeLevel = 0;
    this.reloadEnd = time + this.loadTime(w.def) + (w.def.shellReload ? 0.3 : 0);
    return true;
  }

  /** Cập nhật hẹn giờ vũ khí; trả về true khi vừa nạp xong. */
  tickWeapon(time: number, dt: number, firing: boolean): boolean {
    let finished = false;
    if (this.reloadEnd > 0 && time >= this.reloadEnd) {
      const w = this.weapon;
      if (w.def.shellReload) {
        // Nạp từng viên — bắn được ngay giữa chừng
        if (w.mag < magOf(w) && w.reserve > 0) { w.mag++; w.reserve--; }
        if (w.mag < magOf(w) && w.reserve > 0 && !firing) this.reloadEnd = time + this.loadTime(w.def);
        else { this.reloadEnd = 0; finished = true; }
      } else {
        const take = Math.min(magOf(w) - w.mag, w.reserve);
        w.mag += take;
        w.reserve -= take;
        this.reloadEnd = 0;
        finished = true;
      }
    }
    // Súng nạp từng viên: bóp cò thì dừng nạp
    if (firing && this.reloadEnd > 0 && this.weapon.def.shellReload && this.weapon.mag > 0) this.reloadEnd = 0;
    // Hồi giật khi không bắn
    const interval = 60 / (this.weapon.def.fan?.rpm ?? this.weapon.def.rpm);   // R8: bắn từng phát thì phát sau đã hồi hết
    if (!firing || time - this.lastShotTime > interval * 1.6) {
      if (time - this.lastShotTime > interval * 1.1) this.recoil = Math.max(0, this.recoil - dt * 11);
    }
    // Ngắm lại sau khi kéo khóa nòng
    if (this.rescopeLevel > 0 && time >= this.rescopeAt && !this.isReloading(time)) {
      if (this.weapon.def.scope) this.scope = this.rescopeLevel;
      this.rescopeLevel = 0;
    }
    return finished;
  }

  canFire(time: number) {
    const w = this.weapon;
    const k = w.def.kind;
    if (!this.alive || this.action || time < this.nextFire || time < this.drawEnd) return false;
    if (k === 'knife' || k === 'grenade') return true;
    if (k === 'bomb') return false;
    if (this.isReloading(time) && !(w.def.shellReload && w.mag > 0)) return false;
    return w.mag > 0;
  }

  /** Di chuyển kiểu CS: ma sát + gia tốc. wish là vector hướng muốn đi (độ dài 0..1). */
  move(wishX: number, wishZ: number, jump: boolean, dt: number, boxes: AABB[]) {
    if (this.action) { wishX = 0; wishZ = 0; jump = false; }
    this.wishing = jump || Math.hypot(wishX, wishZ) > 1e-4;
    this.tag = Math.max(0, this.tag - dt * 1.8);
    // Ngồi
    const targetCrouch = this.wantCrouch ? 1 : 0;
    if (targetCrouch < this.crouchAmt) {
      // Đứng dậy chỉ khi trên đầu trống
      const h = STAND_H;
      let free = true;
      for (const b of boxes) {
        if (this.pos.x + RADIUS > b.minX && this.pos.x - RADIUS < b.maxX && this.pos.z + RADIUS > b.minZ && this.pos.z - RADIUS < b.maxZ && this.pos.y + h > b.minY && this.pos.y + this.height() <= b.minY + 0.01) { free = false; break; }
      }
      if (free) this.crouchAmt = Math.max(0, this.crouchAmt - dt * 8);
    } else if (targetCrouch > this.crouchAmt) this.crouchAmt = Math.min(1, this.crouchAmt + dt * 8);

    const wishLen = Math.hypot(wishX, wishZ);
    let wdx = 0, wdz = 0;
    if (wishLen > 1e-4) { wdx = wishX / wishLen; wdz = wishZ / wishLen; }
    const wishSpeed = this.maxSpeed() * Math.min(1, wishLen);

    if (this.glide) { /* giữ đà */ } else if (this.onGround) {
      const speed = this.hSpeed();
      if (speed > 0) {
        const control = Math.max(speed, STOP_SPEED);
        const drop = control * FRICTION * this.slip * dt;
        const ns = Math.max(0, speed - drop) / speed;
        this.vel.x *= ns; this.vel.z *= ns;
      }
      this.accelerate(wdx, wdz, wishSpeed, ACCEL, dt);
      if (jump && this.crouchAmt < 0.5) { this.vel.y = JUMP_V * this.jumpMul; this.jumpCount++; this.onGround = false; this.leapAhead(); }
    } else {
      this.accelerate(wdx, wdz, Math.min(wishSpeed, AIR_WISH_CAP), AIR_ACCEL, dt);
    }
    // Không vượt tốc độ tối đa trên mặt đất
    if (this.onGround && !this.glide) {
      const sp = this.hSpeed(), mx = this.maxSpeed();
      if (sp > mx) { this.vel.x *= mx / sp; this.vel.z *= mx / sp; }
    }
    this.vel.y -= GRAVITY * this.gravityMul * dt;
    const wasGround = this.onGround, fall = -this.vel.y;
    this.onGround = moveCharacter(boxes, this.pos, this.vel, dt, RADIUS, this.height(), this.onGround);
    if (!wasGround && this.onGround && fall > 3) this.landImpact = fall;
  }

  /** Bật nhảy có tăng tốc ngang: không vượt tốc độ chạy × hệ số, nhảy liền không cộng dồn. */
  private leapAhead() {
    if (this.jumpForward === 1) return;
    const sp = this.hSpeed(), k = sp > 0 ? Math.min(sp, this.maxSpeed()) * this.jumpForward / sp : 1;
    this.vel.x *= k; this.vel.z *= k;
  }

  private accelerate(dx: number, dz: number, wishSpeed: number, accel: number, dt: number) {
    if (wishSpeed <= 0) return;
    const cur = this.vel.x * dx + this.vel.z * dz;
    const add = wishSpeed - cur;
    if (add <= 0) return;
    const acc = Math.min(accel * dt * Math.max(wishSpeed, 4), add);
    this.vel.x += acc * dx;
    this.vel.z += acc * dz;
  }

  /** Đầu chìa ra trước chân bao xa lúc này (m, theo hướng nhìn). */
  headLean() { const f = this.hitFit; return f ? lerp(f.lean[0], f.lean[1], this.crouchAmt) + (f.run?.[0] ?? RUN_LEAN) * this.runFrac() : 0; }
  private runFrac() { return Math.min(1, this.hSpeed() / RUN_SPEED); }
  /** Hộp vừa theo mô hình: đầu đặt đúng chỗ khuôn mặt, chân đứng dạng là hai hộp cạnh nhau, ngồi thì một hộp ở gót, một hộp ở đầu gối. */
  private fittedBoxes(f: BodyFit): HitBox[] {
    const k = this.crouchAmt, { x, y, z } = this.pos, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), sh = this.hitScale[1], out: HitBox[] = [];
    const add = (group: HitGroup, lo: number, hi: number, hw: number, ahead: number, side: number) => {
      const cx = x - sin * ahead + cos * side, cz = z - cos * ahead - sin * side;
      out.push({ group, box: { minX: cx - hw, maxX: cx + hw, minZ: cz - hw, maxZ: cz + hw, minY: y + lo, maxY: y + hi, kind: 'crate' } });
    };
    const dip = (f.run?.[1] ?? RUN_DIP) * sh * this.runFrac() * (1 - k), neck = lerp(f.head[0], f.headCrouch[0], k) - dip, lean = this.headLean(), zone = (i: number) => lerp(HIT_ZONES[i].stand[0], HIT_ZONES[i].crouch[0], k) * sh, waist = zone(1), hip = zone(2);
    add('head', neck, lerp(f.head[1], f.headCrouch[1], k) - dip, f.headW, lean, 0);
    add('chest', waist, neck, f.torsoW, lean * 0.4, 0);
    add('stomach', hip, waist, f.torsoW, 0, 0);
    const hw = lerp(f.legD, f.legW, k), off = f.legW - hw, mid = KNEE * k * sh, half = Math.max(0, SQUAT * sh - f.legW) * k;
    add('legs', 0, hip, hw, mid + half, off); add('legs', 0, hip, hw, mid - half, -off);
    return out;
  }

  /** Các hộp trúng đạn theo vùng (đầu, ngực, bụng, chân). */
  hitboxes(): HitBox[] {
    const up = this.hitFit ? this.fittedBoxes(this.hitFit) : this.uprightBoxes();
    return this.kneel > 0 ? this.kneelBoxes(up) : up;
  }

  /** Đang quỳ đặt / gỡ bom: từng hộp hạ dần từ dáng đứng hoặc ngồi (`up`) xuống dáng quỳ, nằm đúng chỗ hình đang quỳ. */
  private kneelBoxes(up: HitBox[]): HitBox[] {
    const e = kneelEase(this.kneel), s = this.kneelAt, yaw = this.yaw + wrapAngle(s.yaw - this.yaw) * e, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const x = this.pos.x + s.x * e, y = this.pos.y + s.y * e, z = this.pos.z + s.z * e;
    return KNEEL_ZONES.map(({ group, from, ahead, side, hw, y: [lo, hi] }) => {
      const b = up[from].box, r = lerp((b.maxX - b.minX) / 2, hw, e), cx = x + (cos * side - sin * ahead) * e, cz = z - (cos * ahead + sin * side) * e;
      return { group, box: { minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r, minY: y + lerp(b.minY - this.pos.y, lo, e), maxY: y + lerp(b.maxY - this.pos.y, hi, e), kind: 'crate' } };
    });
  }

  /** Chỗ chân và chiều cao để mắt bot dò người này: đang quỳ đặt / gỡ bom thì là chỗ thân đang cúi thấp, không phải chỗ đứng. */
  sightFeet(out: Vector3): Vector3 {
    if (this.kneel <= 0) return out.copy(this.pos);
    this.aimAt('chest', out); return out.setY(this.pos.y + this.kneelAt.y * kneelEase(this.kneel));
  }
  sightHeight() { return lerp(this.height(), KNEEL_TOP, kneelEase(this.kneel)); }
  /** Tâm hộp đầu hoặc ngực lúc này (thế giới). */
  aimAt(group: 'head' | 'chest', out: Vector3): Vector3 {
    const { box: b } = this.hitboxes().find((h) => h.group === group)!;
    return out.set((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, (b.minZ + b.maxZ) / 2);
  }

  private uprightBoxes(): HitBox[] {
    const k = this.crouchAmt;
    const { x, y, z } = this.pos, [sw, sh] = this.hitScale;
    return HIT_ZONES.map(({ group, stand, crouch, hw }) => ({
      group,
      box: { minX: x - hw * sw, maxX: x + hw * sw, minZ: z - hw * sw, maxZ: z + hw * sw, minY: y + lerp(stand[0], crouch[0], k) * sh, maxY: y + lerp(stand[1], crouch[1], k) * sh, kind: 'crate' },
    }));
  }
}
