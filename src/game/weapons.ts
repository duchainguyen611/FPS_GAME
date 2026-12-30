/** Bảng thông số vũ khí — chỉnh cân bằng ở đây, không cần sửa code. */
export type GunId =
  | 'ak47' | 'm4a4' | 'm4a1s' | 'galil' | 'famas' | 'sg553' | 'aug'
  | 'mp7' | 'mp9' | 'mac10' | 'bizon' | 'mp5sd' | 'ump45' | 'p90'
  | 'nova' | 'sawedoff' | 'mag7' | 'xm1014' | 'm249' | 'negev'
  | 'awp' | 'ssg08' | 'g3sg1' | 'scar20'
  | 'barrett' | 'm200' | 'kar98k' | 'vsk94' | 'scar_l' | 'scar_h' | 'xm8' | 'ktr08' | 'ar70'
  | 'kriss' | 'kriss_mk5' | 'kriss_dual' | 'thompson' | 'gatling' | 'm240b' | 'm240_tesla' | 'rpk'
  | 'forge_crossbow' | 'forge_cannon' | 'forge_flame' | 'forge_drum' | 'forge_ray'
  | 'glock18' | 'usp_s' | 'p2000' | 'p250' | 'tec9' | 'five_seven' | 'cz75' | 'deagle' | 'r8' | 'dual_berettas';
export type GrenadeId = 'luuNo' | 'luuKhoi' | 'luuChop' | 'luuChay' | 'luuMoi';
export type WeaponId = GunId | GrenadeId | 'dao' | 'bom';
export type Slot = 'primary' | 'secondary' | 'knife' | 'grenade' | 'bomb';
export type WeaponKind = 'rifle' | 'smg' | 'shotgun' | 'sniper' | 'pistol' | 'knife' | 'grenade' | 'bomb';
export type BuySide = 'both' | 'attack' | 'defend';
export type ShotSound = 'rifle' | 'rifle2' | 'smg' | 'shotgun' | 'sniper' | 'pistol' | 'heavy' | 'silenced' | 'knife';

export const SUPPRESSORS = {
  usp_s: { bareMuzzle: 0.181, muzzle: 0.331, sound: 'pistol', radius: 57 },
  m4a1s: { bareMuzzle: 0.500, muzzle: 0.700, sound: 'rifle2', radius: 72 },
} as const;

export function suppressorOf(id: WeaponId) {
  return id === 'usp_s' || id === 'm4a1s' ? SUPPRESSORS[id] : undefined;
}

export function shotDefinition(def: WeaponDef, suppressorOff?: boolean): WeaponDef {
  const suppressor = suppressorOff ? suppressorOf(def.id) : undefined;
  return suppressor ? { ...def, sound: suppressor.sound, soundRadius: suppressor.radius } : def;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  slot: Slot;
  kind: WeaponKind;
  price: number;
  buySide: BuySide;
  damage: number;
  armorPen: number;     // tỉ lệ sát thương vào máu khi trúng chỗ có giáp
  rangeMod: number;     // hệ số giảm sát thương mỗi 12,7 m (500 unit)
  penetration: number;  // sức xuyên vật mỏng (CS: súng trường 2, súng lục 1)
  rpm: number;
  automatic: boolean;
  mag: number;
  reserve: number;
  reloadTime: number;   // nạp cả băng; với súng nạp từng viên là thời gian mỗi viên
  shellReload?: boolean;
  drawTime: number;
  speed: number;        // tốc độ chạy tối đa khi cầm (m/s)
  /** Độ tản (độ): đứng yên, ngồi, cộng thêm khi chạy tối đa, khi nhảy, mỗi phát bắn cộng dồn. */
  spreadStand: number;
  spreadCrouch: number;
  spreadMove: number;
  spreadAir: number;
  spreadPerShot: number;
  /** Súng săn: số viên chì mỗi phát và độ tỏa thêm của chùm (độ). */
  pellets?: number;
  pelletSpread?: number;
  /** Súng có ống ngắm: góc nhìn dọc (độ) của từng nấc và độ tản khi ngắm. */
  scope?: {
    fov: number[]; spread: number; speedMul: number;
    /** Bắn không bỏ ống (súng trường có ống, bắn tỉa bán tự động). */ keep?: boolean;
    /**
     * 'iron': ngắm qua thước ngắm (phóng nhẹ, vẫn thấy súng, không che màn hình bằng ống kính).
     * 'dot': kính ngắm điểm đỏ (red dot / holo) — phóng nhẹ, ẩn súng, khung kính tròn mỏng với chấm đỏ ở giữa.
     */ sight?: 'lens' | 'iron' | 'dot';
  };
  /**
   * Súng máy "quay nòng": phát đầu bắn chậm (rpmStart), giữ cò thì nhanh dần lên rpm trong `time` giây.
   * Đang ngắm thì bắn ngay ở tốc độ tối đa.
   * hold: súng 6 nòng — giữ cò cho nòng quay đủ `time` giây rồi đạn mới ra (chưa đủ thì chỉ quay, không bắn).
   */
  spinUp?: { rpmStart: number; time: number; hold?: boolean };
  /** Đạn hạng nặng: xuyên được bao nhiêu mét TƯỜNG ĐẶC (cộng dồn cả đường đạn); súng khác không xuyên được tường. */
  wallPierce?: number;
  /** Tia điện nảy sang quái đứng gần con vừa trúng: tầm (m), số con, phần sát thương mỗi con. */
  arc?: { range: number; count: number; mul: number };
  /** Vệt đạn màu riêng (mã màu). */
  tracer?: number;
  /**
   * Súng lò rèn: chỉ có từ Ấn Kim Cương của Vượt ải (mã súng = mã ấn), không bán ở đâu. Số là sát thương bền so với súng thường
   * của chế độ đó; phần nổ, xuyên, đốt, dội sóng nằm ở `p` của ấn trong vucDa/data/an.json.
   */
  forge?: number;
  /** Hệ số sát thương thêm lên quái vật (Đại Dịch, Vượt ải). */
  monster?: number;
  /** Quạt cò (R8, giữ chuột phải): tốc độ bắn (phát/phút) và độ tản cộng thêm (độ). */
  fan?: { rpm: number; spread: number };
  /** Có chế độ bắn loạt 3 viên (chuột phải để bật/tắt). */
  burst?: boolean;
  /** Mẫu giật cố định: độ lệch tích lũy [ngang, dọc] (độ) theo phát bắn thứ i. */
  pattern: [number, number][];
  range: number;
  killReward: number;
  sound: ShotSound;
  soundRadius: number;  // bán kính bot nghe được tiếng súng (m)
}

/** Sinh mẫu giật xác định: lên mạnh 10 viên đầu rồi lắc trái/phải. */
function makePattern(n: number, up: number, side: number, phase: number): [number, number][] {
  const out: [number, number][] = [];
  let pitch = 0;
  for (let i = 0; i < n; i++) {
    pitch += i < 9 ? up * (1 - i * 0.04) : up * 0.12;
    let yaw: number;
    if (i < 9) yaw = side * 0.15 * Math.sin(i * 0.8 + phase);
    else yaw = side * Math.sin((i - 9) / 3.2 + phase) * Math.min(1, (i - 8) / 4);
    out.push([yaw, pitch]);
  }
  return out;
}

/** Tốc độ bắn hiện tại (phát/phút): súng quay nòng nhanh dần theo spin (0..1), đang ngắm thì tối đa. */
export function currentRpm(def: WeaponDef, spin: number, scoped: boolean): number {
  if (!def.spinUp || scoped) return def.rpm;
  return def.spinUp.rpmStart + (def.rpm - def.spinUp.rpmStart) * Math.min(1, Math.max(0, spin));
}

const NONE = { spreadStand: 0, spreadCrouch: 0, spreadMove: 0, spreadAir: 0, spreadPerShot: 0, pattern: [[0, 0]] as [number, number][] };

function grenade(id: GrenadeId, name: string, price: number): WeaponDef {
  return {
    id, name, slot: 'grenade', kind: 'grenade', price, buySide: 'both',
    damage: 0, armorPen: 1, rangeMod: 1, penetration: 0, rpm: 60, automatic: false,
    mag: 1, reserve: 0, reloadTime: 0, drawTime: 0.5, speed: 6.22, ...NONE,
    range: 0, killReward: 300, sound: 'knife', soundRadius: 0,
  };
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // ─── Súng trường ───
  ak47: {
    id: 'ak47', name: 'Cọp Vằn', slot: 'primary', kind: 'rifle', price: 2700, buySide: 'attack',
    damage: 36, armorPen: 0.775, rangeMod: 0.98, penetration: 2, rpm: 600, automatic: true,
    mag: 30, reserve: 90, reloadTime: 2.45, drawTime: 1.0, speed: 5.45,
    spreadStand: 0.28, spreadCrouch: 0.18, spreadMove: 5.5, spreadAir: 9, spreadPerShot: 0.11,
    pattern: makePattern(30, 0.62, 1.9, 0.0), range: 200, killReward: 300, sound: 'rifle', soundRadius: 70,
  },
  m4a4: {
    id: 'm4a4', name: 'Gấu Ngựa', slot: 'primary', kind: 'rifle', price: 3100, buySide: 'defend',
    damage: 33, armorPen: 0.7, rangeMod: 0.97, penetration: 2, rpm: 666, automatic: true,
    mag: 30, reserve: 90, reloadTime: 3.05, drawTime: 1.0, speed: 5.65,
    spreadStand: 0.22, spreadCrouch: 0.14, spreadMove: 4.8, spreadAir: 8.5, spreadPerShot: 0.08,
    scope: { fov: [55], spread: 0.12, speedMul: 0.85, keep: true, sight: 'dot' },
    pattern: makePattern(30, 0.48, 1.3, 1.2), range: 200, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  m4a1s: {
    id: 'm4a1s', name: 'Mèo Rừng', slot: 'primary', kind: 'rifle', price: 2900, buySide: 'defend',
    damage: 38, armorPen: 0.7, rangeMod: 0.99, penetration: 2, rpm: 600, automatic: true,
    mag: 20, reserve: 60, reloadTime: 3.1, drawTime: 1.0, speed: 5.65,
    spreadStand: 0.18, spreadCrouch: 0.12, spreadMove: 4.6, spreadAir: 8.5, spreadPerShot: 0.07,
    pattern: makePattern(20, 0.42, 1.0, 0.8), range: 200, killReward: 300, sound: 'silenced', soundRadius: 25,
  },
  galil: {
    id: 'galil', name: 'Sói Xám', slot: 'primary', kind: 'rifle', price: 1800, buySide: 'attack',
    damage: 30, armorPen: 0.775, rangeMod: 0.98, penetration: 2, rpm: 666, automatic: true,
    mag: 35, reserve: 90, reloadTime: 3.0, drawTime: 1.0, speed: 5.5,
    spreadStand: 0.32, spreadCrouch: 0.22, spreadMove: 5.6, spreadAir: 9, spreadPerShot: 0.12,
    pattern: makePattern(35, 0.5, 1.6, 2.2), range: 200, killReward: 300, sound: 'rifle', soundRadius: 70,
  },
  famas: {
    id: 'famas', name: 'Cáo Lửa', slot: 'primary', kind: 'rifle', price: 2050, buySide: 'defend',
    damage: 30, armorPen: 0.7, rangeMod: 0.96, penetration: 2, rpm: 666, automatic: true,
    mag: 25, reserve: 90, reloadTime: 3.3, drawTime: 1.0, speed: 5.55,
    spreadStand: 0.3, spreadCrouch: 0.2, spreadMove: 5.2, spreadAir: 9, spreadPerShot: 0.12,
    burst: true,
    pattern: makePattern(25, 0.5, 1.5, 0.4), range: 200, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  sg553: {
    id: 'sg553', name: 'Chim Cắt', slot: 'primary', kind: 'rifle', price: 3000, buySide: 'attack',
    damage: 30, armorPen: 1.0, rangeMod: 0.98, penetration: 2, rpm: 666, automatic: true,
    mag: 30, reserve: 90, reloadTime: 2.8, drawTime: 1.0, speed: 5.3,
    spreadStand: 0.25, spreadCrouch: 0.16, spreadMove: 5.4, spreadAir: 9, spreadPerShot: 0.1,
    scope: { fov: [45], spread: 0.1, speedMul: 0.8, keep: true },
    pattern: makePattern(30, 0.5, 1.4, 1.0), range: 220, killReward: 300, sound: 'rifle', soundRadius: 70,
  },
  aug: {
    id: 'aug', name: 'Ó Biển', slot: 'primary', kind: 'rifle', price: 3300, buySide: 'defend',
    damage: 28, armorPen: 0.9, rangeMod: 0.98, penetration: 2, rpm: 600, automatic: true,
    mag: 30, reserve: 90, reloadTime: 3.8, drawTime: 1.0, speed: 5.5,
    spreadStand: 0.22, spreadCrouch: 0.14, spreadMove: 5.0, spreadAir: 9, spreadPerShot: 0.09,
    scope: { fov: [45], spread: 0.09, speedMul: 0.8, keep: true },
    pattern: makePattern(30, 0.45, 1.2, 2.8), range: 220, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  // ─── Tiểu liên ───
  mp7: {
    id: 'mp7', name: 'Chim Sẻ', slot: 'primary', kind: 'smg', price: 1250, buySide: 'both',
    damage: 26, armorPen: 0.6, rangeMod: 0.87, penetration: 1, rpm: 857, automatic: true,
    mag: 30, reserve: 120, reloadTime: 2.1, drawTime: 1.0, speed: 6.1,
    spreadStand: 0.55, spreadCrouch: 0.45, spreadMove: 2.2, spreadAir: 7, spreadPerShot: 0.16,
    scope: { fov: [60], spread: 0.36, speedMul: 0.9, keep: true, sight: 'dot' },
    pattern: makePattern(30, 0.42, 1.5, 0.7), range: 150, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  mp9: {
    id: 'mp9', name: 'Cánh Cam', slot: 'primary', kind: 'smg', price: 1250, buySide: 'defend',
    damage: 26, armorPen: 0.6, rangeMod: 0.87, penetration: 1, rpm: 857, automatic: true,
    mag: 30, reserve: 120, reloadTime: 2.1, drawTime: 1.0, speed: 6.0,
    spreadStand: 0.55, spreadCrouch: 0.45, spreadMove: 1.9, spreadAir: 7, spreadPerShot: 0.17,
    pattern: makePattern(30, 0.45, 1.4, 1.9), range: 150, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  mac10: {
    id: 'mac10', name: 'Ong Bắp Cày', slot: 'primary', kind: 'smg', price: 1050, buySide: 'attack',
    damage: 29, armorPen: 0.575, rangeMod: 0.8, penetration: 1, rpm: 800, automatic: true,
    mag: 30, reserve: 100, reloadTime: 2.6, drawTime: 1.0, speed: 6.1,
    spreadStand: 0.7, spreadCrouch: 0.6, spreadMove: 1.6, spreadAir: 7, spreadPerShot: 0.2,
    pattern: makePattern(30, 0.5, 1.8, 0.3), range: 130, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  bizon: {
    id: 'bizon', name: 'Chuột Chũi', slot: 'primary', kind: 'smg', price: 1400, buySide: 'both',
    damage: 27, armorPen: 0.575, rangeMod: 0.8, penetration: 1, rpm: 750, automatic: true,
    mag: 64, reserve: 120, reloadTime: 2.4, drawTime: 1.0, speed: 6.1,
    spreadStand: 0.65, spreadCrouch: 0.55, spreadMove: 2.0, spreadAir: 7, spreadPerShot: 0.12,
    pattern: makePattern(64, 0.3, 1.2, 2.6), range: 130, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  mp5sd: {
    id: 'mp5sd', name: 'Dơi Muỗi', slot: 'primary', kind: 'smg', price: 1500, buySide: 'both',
    damage: 29, armorPen: 0.65, rangeMod: 0.85, penetration: 1, rpm: 666, automatic: true,
    mag: 30, reserve: 120, reloadTime: 2.9, drawTime: 1.0, speed: 6.1,
    spreadStand: 0.45, spreadCrouch: 0.37, spreadMove: 2.0, spreadAir: 7, spreadPerShot: 0.13,
    pattern: makePattern(30, 0.38, 1.1, 1.5), range: 150, killReward: 600, sound: 'silenced', soundRadius: 22,
  },
  ump45: {
    id: 'ump45', name: 'Cà Cuống', slot: 'primary', kind: 'smg', price: 1200, buySide: 'both',
    damage: 35, armorPen: 0.65, rangeMod: 0.75, penetration: 1, rpm: 666, automatic: true,
    mag: 25, reserve: 100, reloadTime: 3.5, drawTime: 1.0, speed: 5.9,
    spreadStand: 0.6, spreadCrouch: 0.5, spreadMove: 2.4, spreadAir: 7, spreadPerShot: 0.2,
    pattern: makePattern(25, 0.5, 1.6, 2.6), range: 150, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  p90: {
    id: 'p90', name: 'Nhím Rừng', slot: 'primary', kind: 'smg', price: 2350, buySide: 'both',
    damage: 26, armorPen: 0.69, rangeMod: 0.86, penetration: 1, rpm: 857, automatic: true,
    mag: 50, reserve: 100, reloadTime: 3.3, drawTime: 1.0, speed: 5.9,
    spreadStand: 0.55, spreadCrouch: 0.45, spreadMove: 2.4, spreadAir: 7, spreadPerShot: 0.13,
    scope: { fov: [60], spread: 0.36, speedMul: 0.9, keep: true, sight: 'dot' },
    pattern: makePattern(50, 0.36, 1.3, 0.8), range: 150, killReward: 300, sound: 'smg', soundRadius: 60,
  },
  // ─── Hạng nặng ───
  nova: {
    id: 'nova', name: 'Búa Tạ', slot: 'primary', kind: 'shotgun', price: 1100, buySide: 'both',
    damage: 26, armorPen: 0.6, rangeMod: 0.7, penetration: 1, rpm: 68, automatic: false,
    mag: 8, reserve: 32, reloadTime: 0.5, shellReload: true, drawTime: 1.0, speed: 5.59,
    spreadStand: 1.6, spreadCrouch: 1.4, spreadMove: 2.5, spreadAir: 6, spreadPerShot: 0,
    pellets: 9, pelletSpread: 3.2,
    pattern: makePattern(8, 2.4, 0.3, 0.2), range: 60, killReward: 900, sound: 'shotgun', soundRadius: 65,
  },
  sawedoff: {
    id: 'sawedoff', name: 'Cuốc Chim', slot: 'primary', kind: 'shotgun', price: 1300, buySide: 'attack',
    damage: 32, armorPen: 0.75, rangeMod: 0.45, penetration: 1, rpm: 70, automatic: false,
    mag: 7, reserve: 32, reloadTime: 0.55, shellReload: true, drawTime: 1.0, speed: 5.6,
    spreadStand: 2.0, spreadCrouch: 1.8, spreadMove: 2.8, spreadAir: 6, spreadPerShot: 0,
    pellets: 8, pelletSpread: 4.0,
    pattern: makePattern(7, 2.6, 0.3, 0.5), range: 40, killReward: 900, sound: 'shotgun', soundRadius: 65,
  },
  mag7: {
    id: 'mag7', name: 'Sấm Sét', slot: 'primary', kind: 'shotgun', price: 1300, buySide: 'defend',
    damage: 30, armorPen: 0.75, rangeMod: 0.6, penetration: 1, rpm: 70, automatic: false,
    mag: 5, reserve: 32, reloadTime: 2.5, drawTime: 1.0, speed: 5.6,
    spreadStand: 1.6, spreadCrouch: 1.4, spreadMove: 2.5, spreadAir: 6, spreadPerShot: 0,
    pellets: 8, pelletSpread: 3.6,
    pattern: makePattern(5, 2.4, 0.3, 1.2), range: 50, killReward: 900, sound: 'shotgun', soundRadius: 65,
  },
  xm1014: {
    id: 'xm1014', name: 'Gió Lốc', slot: 'primary', kind: 'shotgun', price: 2000, buySide: 'both',
    damage: 20, armorPen: 0.8, rangeMod: 0.7, penetration: 1, rpm: 240, automatic: false,
    mag: 7, reserve: 32, reloadTime: 0.45, shellReload: true, drawTime: 1.0, speed: 5.5,
    spreadStand: 1.7, spreadCrouch: 1.5, spreadMove: 2.6, spreadAir: 6, spreadPerShot: 0.3,
    pellets: 6, pelletSpread: 3.4,
    pattern: makePattern(7, 1.6, 0.4, 0.1), range: 55, killReward: 600, sound: 'shotgun', soundRadius: 65,
  },
  m249: {
    id: 'm249', name: 'Voi Rừng', slot: 'primary', kind: 'rifle', price: 5200, buySide: 'both',
    damage: 33, armorPen: 0.8, rangeMod: 0.97, penetration: 2, rpm: 750, automatic: true,
    mag: 100, reserve: 200, reloadTime: 5.7, drawTime: 1.2, speed: 4.9,
    spreadStand: 0.65, spreadCrouch: 0.45, spreadMove: 6, spreadAir: 10, spreadPerShot: 0.11,
    scope: { fov: [58], spread: 0.4, speedMul: 0.76, keep: true, sight: 'dot' },
    pattern: makePattern(100, 0.42, 2.0, 0.6), range: 200, killReward: 300, sound: 'heavy', soundRadius: 80,
  },
  negev: {
    id: 'negev', name: 'Bò Tót', slot: 'primary', kind: 'rifle', price: 2000, buySide: 'both',
    damage: 32, armorPen: 0.75, rangeMod: 0.97, penetration: 2, rpm: 800, automatic: true,
    mag: 150, reserve: 200, reloadTime: 5.0, drawTime: 1.2, speed: 5.0,
    spreadStand: 0.8, spreadCrouch: 0.6, spreadMove: 6.5, spreadAir: 10, spreadPerShot: 0.12,
    spinUp: { rpmStart: 450, time: 1.0 },
    scope: { fov: [62], spread: 0.35, speedMul: 0.76, keep: true, sight: 'iron' },
    pattern: makePattern(150, 0.4, 2.3, 1.7), range: 200, killReward: 300, sound: 'heavy', soundRadius: 80,
  },
  // ─── Bắn tỉa ───
  awp: {
    id: 'awp', name: 'Diều Hâu', slot: 'primary', kind: 'sniper', price: 4750, buySide: 'both',
    damage: 115, armorPen: 0.975, rangeMod: 0.99, penetration: 2.5, rpm: 41, automatic: false,
    mag: 5, reserve: 30, reloadTime: 3.7, drawTime: 1.15, speed: 5.08,
    spreadStand: 4.5, spreadCrouch: 3.5, spreadMove: 11, spreadAir: 15, spreadPerShot: 0,
    scope: { fov: [32, 9], spread: 0.02, speedMul: 0.5 },
    pattern: makePattern(5, 2.6, 0.2, 0), range: 300, killReward: 100, sound: 'sniper', soundRadius: 85,
  },
  ssg08: {
    id: 'ssg08', name: 'Én Bạc', slot: 'primary', kind: 'sniper', price: 1700, buySide: 'both',
    damage: 88, armorPen: 0.85, rangeMod: 0.98, penetration: 2.5, rpm: 48, automatic: false,
    mag: 10, reserve: 90, reloadTime: 2.9, drawTime: 1.0, speed: 5.9,
    spreadStand: 2.2, spreadCrouch: 1.8, spreadMove: 6, spreadAir: 3, spreadPerShot: 0,
    scope: { fov: [40, 15], spread: 0.03, speedMul: 0.9 },
    pattern: makePattern(10, 1.6, 0.2, 0), range: 300, killReward: 300, sound: 'sniper', soundRadius: 80,
  },
  g3sg1: {
    id: 'g3sg1', name: 'Quạ Đen', slot: 'primary', kind: 'sniper', price: 5000, buySide: 'attack',
    damage: 80, armorPen: 0.825, rangeMod: 0.98, penetration: 2.5, rpm: 240, automatic: false,
    mag: 20, reserve: 90, reloadTime: 3.1, drawTime: 1.2, speed: 4.6,
    spreadStand: 3, spreadCrouch: 2.4, spreadMove: 9, spreadAir: 14, spreadPerShot: 0.4,
    scope: { fov: [40, 15], spread: 0.05, speedMul: 0.5, keep: true },
    pattern: makePattern(20, 1.3, 0.5, 0.3), range: 300, killReward: 300, sound: 'sniper', soundRadius: 85,
  },
  scar20: {
    id: 'scar20', name: 'Kền Kền', slot: 'primary', kind: 'sniper', price: 5000, buySide: 'defend',
    damage: 79, armorPen: 0.825, rangeMod: 0.98, penetration: 2.5, rpm: 240, automatic: false,
    mag: 20, reserve: 90, reloadTime: 3.1, drawTime: 1.2, speed: 4.6,
    spreadStand: 3, spreadCrouch: 2.4, spreadMove: 9, spreadAir: 14, spreadPerShot: 0.4,
    scope: { fov: [40, 15], spread: 0.05, speedMul: 0.5, keep: true },
    pattern: makePattern(20, 1.3, 0.5, 2.1), range: 300, killReward: 300, sound: 'sniper', soundRadius: 85,
  },
  // ─── Chỉ ở chế độ giải trí (gunRigs.ts), kiểu súng Đột Kích, người dùng 2026-12-29 ───
  // Cân bằng: không khẩu nào hạ người nhanh hơn khẩu nhanh nhất cùng loại đang có quá 10% (tests/unit/funGuns/funGuns.test.ts); khẩu mạnh
  // chỗ này phải trả giá chỗ khác (nặng, chậm, giật, nạp lâu).
  // Barrett: trúng tay chân cũng chết, đạn xuyên cả tường đặc dày tới 0,9 m; đổi lại nặng nhất, lên đạn và nạp chậm nhất
  barrett: {
    id: 'barrett', name: 'Dung Nham', slot: 'primary', kind: 'sniper', price: 5700, buySide: 'both',
    damage: 140, armorPen: 1, rangeMod: 0.99, penetration: 4, wallPierce: 0.9, rpm: 34, automatic: false,
    mag: 10, reserve: 20, reloadTime: 4.4, drawTime: 1.5, speed: 4.3,
    spreadStand: 5.5, spreadCrouch: 4.2, spreadMove: 13, spreadAir: 17, spreadPerShot: 0.8,
    scope: { fov: [32, 9], spread: 0.02, speedMul: 0.4 },
    pattern: makePattern(10, 3.6, 0.6, 0.4), range: 300, killReward: 100, sound: 'sniper', soundRadius: 95,
  },
  // CheyTac M200: khoá nòng có giảm thanh, xa mấy cũng không giảm sát thương, nạp nhanh hơn Diều Hâu; giữa hai phát lâu hơn
  m200: {
    id: 'm200', name: 'Sếu Đầu Đỏ', slot: 'primary', kind: 'sniper', price: 5000, buySide: 'both',
    damage: 110, armorPen: 0.98, rangeMod: 1, penetration: 3.5, rpm: 36, automatic: false,
    mag: 7, reserve: 28, reloadTime: 3.2, drawTime: 1.25, speed: 4.9,
    spreadStand: 4.8, spreadCrouch: 3.8, spreadMove: 11, spreadAir: 15, spreadPerShot: 0,
    scope: { fov: [28, 7], spread: 0.012, speedMul: 0.5 },
    pattern: makePattern(7, 2.4, 0.2, 0.3), range: 300, killReward: 100, sound: 'silenced', soundRadius: 30,
  },
  // Kar98k: nhẹ, rút nhanh, 5 viên; trúng ngực trở lên là hạ người không giáp
  kar98k: {
    id: 'kar98k', name: 'Hươu Cao Cổ', slot: 'primary', kind: 'sniper', price: 2600, buySide: 'both',
    damage: 97, armorPen: 0.88, rangeMod: 0.985, penetration: 2.5, rpm: 45, automatic: false,
    mag: 5, reserve: 30, reloadTime: 2.8, drawTime: 0.95, speed: 5.7,
    spreadStand: 2.6, spreadCrouch: 2, spreadMove: 7, spreadAir: 6, spreadPerShot: 0,
    scope: { fov: [36, 14], spread: 0.03, speedMul: 0.8 },
    pattern: makePattern(5, 2, 0.2, 0.6), range: 300, killReward: 200, sound: 'sniper', soundRadius: 82,
  },
  // VSK-94: bắn tỉa liên thanh có giảm thanh, 20 viên, sát thương thấp nhất nhóm bắn tỉa
  vsk94: {
    id: 'vsk94', name: 'Mèo Mun', slot: 'primary', kind: 'sniper', price: 3600, buySide: 'both',
    damage: 50, armorPen: 0.82, rangeMod: 0.93, penetration: 2, rpm: 360, automatic: true,
    mag: 20, reserve: 60, reloadTime: 2.8, drawTime: 1, speed: 5.5,
    spreadStand: 1.4, spreadCrouch: 1.1, spreadMove: 6, spreadAir: 9, spreadPerShot: 0.24,
    scope: { fov: [36], spread: 0.08, speedMul: 0.7, keep: true },
    pattern: makePattern(20, 0.85, 0.9, 1.3), range: 180, killReward: 300, sound: 'silenced', soundRadius: 24,
  },
  // SCAR Light: nhẹ, chuẩn, bắn nhanh nên mau cạn băng, giật vừa tới mạnh
  scar_l: {
    id: 'scar_l', name: 'Kỳ Đà', slot: 'primary', kind: 'rifle', price: 3000, buySide: 'both',
    damage: 31, armorPen: 0.74, rangeMod: 0.975, penetration: 2, rpm: 700, automatic: true,
    mag: 30, reserve: 90, reloadTime: 2.75, drawTime: 1, speed: 5.65,
    spreadStand: 0.2, spreadCrouch: 0.13, spreadMove: 4.8, spreadAir: 8.5, spreadPerShot: 0.09,
    scope: { fov: [55], spread: 0.11, speedMul: 0.85, keep: true, sight: 'dot' },
    pattern: makePattern(30, 0.54, 1.5, 0.5), range: 200, killReward: 300, sound: 'rifle2', soundRadius: 74,
  },
  // SCAR Heavy: đạn 7,62 mạnh từng viên; băng 20, rút và nạp chậm hơn bản nhẹ
  scar_h: {
    id: 'scar_h', name: 'Hà Mã', slot: 'primary', kind: 'rifle', price: 3300, buySide: 'both',
    damage: 40, armorPen: 0.82, rangeMod: 0.985, penetration: 2.4, rpm: 520, automatic: true,
    mag: 20, reserve: 60, reloadTime: 3.1, drawTime: 1.15, speed: 5.3,
    spreadStand: 0.26, spreadCrouch: 0.17, spreadMove: 5.6, spreadAir: 9, spreadPerShot: 0.13,
    pattern: makePattern(20, 0.72, 1.6, 1.6), range: 220, killReward: 300, sound: 'rifle', soundRadius: 74,
  },
  // XM8: ống ngắm liền thân
  xm8: {
    id: 'xm8', name: 'Cá Heo', slot: 'primary', kind: 'rifle', price: 3200, buySide: 'both',
    damage: 30, armorPen: 0.78, rangeMod: 0.98, penetration: 2, rpm: 680, automatic: true,
    mag: 30, reserve: 90, reloadTime: 2.8, drawTime: 1, speed: 5.55,
    spreadStand: 0.23, spreadCrouch: 0.15, spreadMove: 5, spreadAir: 8.8, spreadPerShot: 0.085,
    scope: { fov: [40], spread: 0.08, speedMul: 0.8, keep: true },
    pattern: makePattern(30, 0.42, 1.2, 2.4), range: 220, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  // KTR-08: thay đạn nhanh nhất nhóm súng trường, băng 35 viên; sát thương thấp hơn Cọp Vằn, càng xa càng yếu
  ktr08: {
    id: 'ktr08', name: 'Gõ Kiến', slot: 'primary', kind: 'rifle', price: 3000, buySide: 'both',
    damage: 34, armorPen: 0.76, rangeMod: 0.97, penetration: 2, rpm: 600, automatic: true,
    mag: 35, reserve: 105, reloadTime: 2.1, drawTime: 0.9, speed: 5.5,
    spreadStand: 0.28, spreadCrouch: 0.19, spreadMove: 5.4, spreadAir: 9, spreadPerShot: 0.11,
    pattern: makePattern(35, 0.56, 1.7, 2.9), range: 200, killReward: 300, sound: 'rifle', soundRadius: 70,
  },
  // AR-70: chuột phải đổi sang bắn loạt 3 viên
  ar70: {
    id: 'ar70', name: 'Nhái Bén', slot: 'primary', kind: 'rifle', price: 2700, buySide: 'both',
    damage: 32, armorPen: 0.72, rangeMod: 0.975, penetration: 2, rpm: 650, automatic: true,
    mag: 30, reserve: 90, reloadTime: 2.75, drawTime: 0.95, speed: 5.6,
    spreadStand: 0.24, spreadCrouch: 0.16, spreadMove: 5, spreadAir: 8.8, spreadPerShot: 0.095,
    burst: true,
    pattern: makePattern(30, 0.5, 1.3, 3.4), range: 200, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  // Kriss: bắn rất nhanh mà giật nhẹ, từng viên yếu, xa là đuối
  kriss: {
    id: 'kriss', name: 'Kiến Lửa', slot: 'primary', kind: 'smg', price: 1900, buySide: 'both',
    damage: 23, armorPen: 0.6, rangeMod: 0.82, penetration: 1, rpm: 1050, automatic: true,
    mag: 35, reserve: 105, reloadTime: 2.2, drawTime: 0.95, speed: 6.1,
    spreadStand: 0.55, spreadCrouch: 0.45, spreadMove: 2, spreadAir: 7, spreadPerShot: 0.1,
    pattern: makePattern(35, 0.26, 1, 0.9), range: 140, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  // MK5: bản nâng cấp — băng 45 viên, kính điểm đỏ, vệt đạn hổ phách; nặng hơn, nạp lâu hơn bản thường
  kriss_mk5: {
    id: 'kriss_mk5', name: 'Than Hồng', slot: 'primary', kind: 'smg', price: 2600, buySide: 'both',
    damage: 24, armorPen: 0.63, rangeMod: 0.84, penetration: 1, rpm: 1000, automatic: true,
    mag: 45, reserve: 135, reloadTime: 2.8, drawTime: 1, speed: 5.9, tracer: 0xe8a040,
    spreadStand: 0.5, spreadCrouch: 0.4, spreadMove: 2.1, spreadAir: 7, spreadPerShot: 0.095,
    scope: { fov: [58], spread: 0.34, speedMul: 0.9, keep: true, sight: 'dot' },
    pattern: makePattern(45, 0.26, 1, 2), range: 150, killReward: 600, sound: 'smg', soundRadius: 60,
  },
  // Hai khẩu hai tay: xả nhanh nhất, tản rộng gấp đôi nên chỉ mạnh khi áp sát, thay đạn lâu
  kriss_dual: {
    id: 'kriss_dual', name: 'Cua Đá', slot: 'primary', kind: 'smg', price: 2800, buySide: 'both',
    damage: 21, armorPen: 0.58, rangeMod: 0.76, penetration: 1, rpm: 1400, automatic: true,
    mag: 70, reserve: 140, reloadTime: 3.9, drawTime: 1.1, speed: 5.8,
    spreadStand: 1.2, spreadCrouch: 1.05, spreadMove: 1.5, spreadAir: 7, spreadPerShot: 0.05,
    pattern: makePattern(70, 0.2, 1.2, 0.4), range: 110, killReward: 600, sound: 'smg', soundRadius: 62,
  },
  // Thompson: băng trống 50 viên, đạn to nặng ký ở gần, tản rộng và đuối nhanh khi xa
  thompson: {
    id: 'thompson', name: 'Bói Cá', slot: 'primary', kind: 'smg', price: 2300, buySide: 'both',
    damage: 28, armorPen: 0.6, rangeMod: 0.78, penetration: 1, rpm: 800, automatic: true,
    mag: 50, reserve: 150, reloadTime: 3.2, drawTime: 1, speed: 5.8,
    spreadStand: 0.65, spreadCrouch: 0.52, spreadMove: 2.1, spreadAir: 7.5, spreadPerShot: 0.1,
    pattern: makePattern(50, 0.32, 1.2, 1.6), range: 140, killReward: 600, sound: 'smg', soundRadius: 62,
  },
  // Gatling: giữ cò 0,9 giây cho 6 nòng quay đủ mới ra đạn, chậm nhất khi mang; mạnh hơn khi bắn quái
  gatling: {
    id: 'gatling', name: 'Thần Công', slot: 'primary', kind: 'rifle', price: 6500, buySide: 'both',
    damage: 22, armorPen: 0.75, rangeMod: 0.96, penetration: 2, rpm: 1200, automatic: true, monster: 1.15,
    mag: 200, reserve: 400, reloadTime: 6.5, drawTime: 1.5, speed: 4.2,
    spreadStand: 1.15, spreadCrouch: 0.85, spreadMove: 5, spreadAir: 10, spreadPerShot: 0.03,
    spinUp: { rpmStart: 1200, time: 0.9, hold: true },
    pattern: makePattern(200, 0.26, 1.9, 0.2), range: 200, killReward: 300, sound: 'heavy', soundRadius: 85,
  },
  // M240B: từng viên mạnh nhất nhóm súng máy, giật mạnh
  m240b: {
    id: 'm240b', name: 'Trăn Gấm', slot: 'primary', kind: 'rifle', price: 5400, buySide: 'both',
    damage: 37, armorPen: 0.8, rangeMod: 0.98, penetration: 2.4, rpm: 580, automatic: true, monster: 1.08,
    mag: 100, reserve: 200, reloadTime: 5.6, drawTime: 1.25, speed: 4.8,
    spreadStand: 0.65, spreadCrouch: 0.45, spreadMove: 6.2, spreadAir: 10, spreadPerShot: 0.11,
    pattern: makePattern(100, 0.52, 2.1, 1.1), range: 220, killReward: 300, sound: 'heavy', soundRadius: 82,
  },
  // Bản Tesla: phát trúng quái phóng tia điện sang tối đa 3 con đứng gần
  m240_tesla: {
    id: 'm240_tesla', name: 'Lươn Điện', slot: 'primary', kind: 'rifle', price: 6200, buySide: 'both',
    damage: 32, armorPen: 0.8, rangeMod: 0.98, penetration: 2, rpm: 600, automatic: true,
    arc: { range: 4.5, count: 3, mul: 0.35 }, tracer: 0x5fc8e6,
    mag: 100, reserve: 200, reloadTime: 5.4, drawTime: 1.25, speed: 4.8,
    spreadStand: 0.65, spreadCrouch: 0.45, spreadMove: 6, spreadAir: 10, spreadPerShot: 0.1,
    pattern: makePattern(100, 0.46, 1.9, 2.5), range: 200, killReward: 300, sound: 'heavy', soundRadius: 82,
  },
  // RPK: súng máy nhẹ, băng 75 viên, nạp nhanh, càn quét khi đang di chuyển
  rpk: {
    id: 'rpk', name: 'Gà Chọi', slot: 'primary', kind: 'rifle', price: 3900, buySide: 'both',
    damage: 33, armorPen: 0.77, rangeMod: 0.975, penetration: 2, rpm: 600, automatic: true, monster: 1.05,
    mag: 75, reserve: 150, reloadTime: 3.8, drawTime: 1.1, speed: 5.15,
    spreadStand: 0.45, spreadCrouch: 0.3, spreadMove: 4.8, spreadAir: 9.5, spreadPerShot: 0.1,
    pattern: makePattern(75, 0.5, 1.9, 3.1), range: 200, killReward: 300, sound: 'heavy', soundRadius: 76,
  },
  // ─── Súng lò rèn của Vượt ải (Ấn Kim Cương) ───
  // Nỏ Năm Tên: mỗi phát năm mũi tên xòe ngang, mỗi mũi xuyên thêm quái phía sau
  forge_crossbow: {
    id: 'forge_crossbow', name: 'Nỏ Năm Tên', slot: 'primary', kind: 'rifle', price: 0, buySide: 'both', forge: 1.3,
    damage: 24, armorPen: 0.8, rangeMod: 0.97, penetration: 1, rpm: 150, automatic: true,
    mag: 20, reserve: 80, reloadTime: 2.6, drawTime: 1, speed: 5.6, pellets: 5, pelletSpread: 1.5, tracer: 0xffd070,
    spreadStand: 0.3, spreadCrouch: 0.2, spreadMove: 2, spreadAir: 6, spreadPerShot: 0.2,
    pattern: makePattern(20, 0.7, 0.5, 0.7), range: 120, killReward: 300, sound: 'silenced', soundRadius: 40,
  },
  // Pháo Rung Núi: bắn chậm, đạn nổ
  forge_cannon: {
    id: 'forge_cannon', name: 'Pháo Rung Núi', slot: 'primary', kind: 'rifle', price: 0, buySide: 'both', forge: 1.1,
    damage: 200, armorPen: 0.9, rangeMod: 1, penetration: 0, rpm: 75, automatic: true,
    mag: 8, reserve: 32, reloadTime: 3.2, drawTime: 1.2, speed: 5, tracer: 0xff9a40,
    spreadStand: 0.3, spreadCrouch: 0.2, spreadMove: 2, spreadAir: 6, spreadPerShot: 0.4,
    pattern: makePattern(8, 1.6, 0.6, 1.3), range: 120, killReward: 300, sound: 'heavy', soundRadius: 85,
  },
  // Họng Lửa: phun lửa gần, trúng mọi quái phía trước
  forge_flame: {
    id: 'forge_flame', name: 'Họng Lửa', slot: 'primary', kind: 'rifle', price: 0, buySide: 'both', forge: 1.35,
    damage: 26, armorPen: 0.8, rangeMod: 1, penetration: 0, rpm: 600, automatic: true,
    mag: 100, reserve: 300, reloadTime: 3.4, drawTime: 1.1, speed: 5.6, tracer: 0xff7a1a,
    spreadStand: 0.8, spreadCrouch: 0.8, spreadMove: 1, spreadAir: 3, spreadPerShot: 0,
    pattern: makePattern(100, 0.1, 0.5, 0.3), range: 10, killReward: 300, sound: 'heavy', soundRadius: 60,
  },
  // Rền Vang: súng trường băng tròn, đủ số viên trúng thì dội sóng
  forge_drum: {
    id: 'forge_drum', name: 'Rền Vang', slot: 'primary', kind: 'rifle', price: 0, buySide: 'both', forge: 1.15,
    damage: 34, armorPen: 0.8, rangeMod: 0.98, penetration: 2, rpm: 600, automatic: true,
    mag: 60, reserve: 240, reloadTime: 2.8, drawTime: 1, speed: 5.4, tracer: 0xffc65a,
    spreadStand: 0.35, spreadCrouch: 0.25, spreadMove: 3.4, spreadAir: 8, spreadPerShot: 0.09,
    pattern: makePattern(60, 0.42, 1.5, 2.2), range: 200, killReward: 300, sound: 'rifle', soundRadius: 72,
  },
  // Tia Xuyên Mây: tia sáng xuyên cả hàng, bắn xa không giảm
  forge_ray: {
    id: 'forge_ray', name: 'Tia Xuyên Mây', slot: 'primary', kind: 'rifle', price: 0, buySide: 'both', forge: 1.3,
    damage: 75, armorPen: 0.95, rangeMod: 1, penetration: 2, rpm: 240, automatic: true,
    mag: 24, reserve: 96, reloadTime: 2.4, drawTime: 1, speed: 5.6, tracer: 0x9fe8ff,
    spreadStand: 0.12, spreadCrouch: 0.08, spreadMove: 2.4, spreadAir: 6, spreadPerShot: 0.06,
    pattern: makePattern(24, 0.55, 0.5, 1.8), range: 250, killReward: 300, sound: 'rifle2', soundRadius: 70,
  },
  // ─── Súng lục ───
  glock18: {
    id: 'glock18', name: 'Chào Mào', slot: 'secondary', kind: 'pistol', price: 200, buySide: 'attack',
    damage: 30, armorPen: 0.47, rangeMod: 0.85, penetration: 1, rpm: 400, automatic: false,
    mag: 20, reserve: 120, reloadTime: 2.2, drawTime: 0.6, speed: 6.1,
    spreadStand: 0.45, spreadCrouch: 0.38, spreadMove: 2.2, spreadAir: 6, spreadPerShot: 0.35,
    burst: true,
    pattern: makePattern(20, 0.55, 0.4, 0.5), range: 120, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  usp_s: {
    id: 'usp_s', name: 'Cú Mèo', slot: 'secondary', kind: 'pistol', price: 200, buySide: 'defend',
    damage: 35, armorPen: 0.505, rangeMod: 0.91, penetration: 1, rpm: 352, automatic: false,
    mag: 12, reserve: 24, reloadTime: 2.2, drawTime: 0.6, speed: 6.1,
    spreadStand: 0.32, spreadCrouch: 0.26, spreadMove: 2.0, spreadAir: 6, spreadPerShot: 0.4,
    pattern: makePattern(12, 0.7, 0.4, 2.0), range: 120, killReward: 300, sound: 'silenced', soundRadius: 20,
  },
  p2000: {
    id: 'p2000', name: 'Sáo Sậu', slot: 'secondary', kind: 'pistol', price: 200, buySide: 'defend',
    damage: 35, armorPen: 0.505, rangeMod: 0.91, penetration: 1, rpm: 352, automatic: false,
    mag: 13, reserve: 52, reloadTime: 2.2, drawTime: 0.6, speed: 6.1,
    spreadStand: 0.34, spreadCrouch: 0.28, spreadMove: 2.1, spreadAir: 6, spreadPerShot: 0.42,
    pattern: makePattern(13, 0.7, 0.5, 2.6), range: 120, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  deagle: {
    id: 'deagle', name: 'Bọ Cạp', slot: 'secondary', kind: 'pistol', price: 700, buySide: 'both',
    damage: 63, armorPen: 0.932, rangeMod: 0.81, penetration: 2, rpm: 267, automatic: false,
    mag: 7, reserve: 35, reloadTime: 2.2, drawTime: 0.7, speed: 5.84,
    spreadStand: 0.42, spreadCrouch: 0.32, spreadMove: 4.6, spreadAir: 9, spreadPerShot: 1.4,
    pattern: makePattern(7, 2.0, 0.7, 0.3), range: 150, killReward: 300, sound: 'heavy', soundRadius: 65,
  },
  r8: {
    id: 'r8', name: 'Cối Xay', slot: 'secondary', kind: 'pistol', price: 600, buySide: 'both',
    // Bấm là đạn ra ngay tại tâm (người dùng 2026-12-25: trễ 0,24 s lên cò làm đạn bay lệch khi đang rê tâm); nhịp bắn giữ như
    // cũ: 0,5 s + 0,24 s lên cò = 81 phát/phút
    damage: 86, armorPen: 0.932, rangeMod: 0.94, penetration: 2, rpm: 81, automatic: false, fan: { rpm: 260, spread: 1.6 },
    mag: 8, reserve: 8, reloadTime: 2.3, drawTime: 0.7, speed: 5.5,
    spreadStand: 0.4, spreadCrouch: 0.32, spreadMove: 2.4, spreadAir: 6, spreadPerShot: 0.25,
    pattern: makePattern(8, 0.6, 0.4, 0.9), range: 150, killReward: 300, sound: 'heavy', soundRadius: 65,
  },
  p250: {
    id: 'p250', name: 'Chích Bông', slot: 'secondary', kind: 'pistol', price: 300, buySide: 'both',
    damage: 38, armorPen: 0.64, rangeMod: 0.85, penetration: 1, rpm: 400, automatic: false,
    mag: 13, reserve: 26, reloadTime: 2.2, drawTime: 0.6, speed: 6.0,
    spreadStand: 0.4, spreadCrouch: 0.33, spreadMove: 2.3, spreadAir: 6, spreadPerShot: 0.5,
    pattern: makePattern(13, 0.75, 0.5, 1.1), range: 120, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  tec9: {
    id: 'tec9', name: 'Ong Ruồi', slot: 'secondary', kind: 'pistol', price: 500, buySide: 'attack',
    damage: 33, armorPen: 0.905, rangeMod: 0.83, penetration: 1, rpm: 500, automatic: false,
    mag: 18, reserve: 90, reloadTime: 2.5, drawTime: 0.6, speed: 6.0,
    spreadStand: 0.42, spreadCrouch: 0.35, spreadMove: 1.9, spreadAir: 6, spreadPerShot: 0.45,
    pattern: makePattern(18, 0.6, 0.6, 1.5), range: 120, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  cz75: {
    id: 'cz75', name: 'Tắc Kè', slot: 'secondary', kind: 'pistol', price: 500, buySide: 'both',
    damage: 31, armorPen: 0.776, rangeMod: 0.85, penetration: 1, rpm: 500, automatic: true,
    mag: 12, reserve: 12, reloadTime: 2.8, drawTime: 0.6, speed: 6.0,
    spreadStand: 0.6, spreadCrouch: 0.5, spreadMove: 2.5, spreadAir: 6, spreadPerShot: 0.32,
    pattern: makePattern(12, 0.6, 0.9, 0.4), range: 110, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  dual_berettas: {
    id: 'dual_berettas', name: 'Bọ Ngựa', slot: 'secondary', kind: 'pistol', price: 400, buySide: 'both',
    damage: 38, armorPen: 0.575, rangeMod: 0.79, penetration: 1, rpm: 500, automatic: false,
    mag: 30, reserve: 120, reloadTime: 3.8, drawTime: 0.6, speed: 6.0,
    spreadStand: 0.5, spreadCrouch: 0.42, spreadMove: 2.4, spreadAir: 6, spreadPerShot: 0.45,
    pattern: makePattern(30, 0.6, 0.7, 0.9), range: 110, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  five_seven: {
    id: 'five_seven', name: 'Chuồn Chuồn', slot: 'secondary', kind: 'pistol', price: 500, buySide: 'defend',
    damage: 32, armorPen: 0.912, rangeMod: 0.81, penetration: 1, rpm: 400, automatic: false,
    mag: 20, reserve: 100, reloadTime: 2.2, drawTime: 0.6, speed: 6.0,
    spreadStand: 0.38, spreadCrouch: 0.3, spreadMove: 2.1, spreadAir: 6, spreadPerShot: 0.42,
    pattern: makePattern(20, 0.65, 0.5, 2.4), range: 120, killReward: 300, sound: 'pistol', soundRadius: 55,
  },
  // ─── Dao ───
  dao: {
    id: 'dao', name: 'Dao', slot: 'knife', kind: 'knife', price: 0, buySide: 'both',
    damage: 40, armorPen: 0.85, rangeMod: 1, penetration: 0, rpm: 150, automatic: true,
    mag: 0, reserve: 0, reloadTime: 0, drawTime: 0.5, speed: 6.35, ...NONE,
    range: 1.9, killReward: 1500, sound: 'knife', soundRadius: 8,
  },
  // ─── Lựu đạn ───
  luuNo: grenade('luuNo', 'Lựu nổ', 300),
  luuKhoi: grenade('luuKhoi', 'Lựu khói', 300),
  luuChop: grenade('luuChop', 'Lựu chớp', 200),
  luuChay: grenade('luuChay', 'Lựu cháy', 400),
  luuMoi: grenade('luuMoi', 'Lựu mồi', 50),
  // ─── Bom ───
  bom: {
    id: 'bom', name: 'Lõi Nóng', slot: 'bomb', kind: 'bomb', price: 0, buySide: 'attack',
    damage: 0, armorPen: 1, rangeMod: 1, penetration: 0, rpm: 60, automatic: false,
    mag: 0, reserve: 0, reloadTime: 0, drawTime: 0.5, speed: 6.35, ...NONE,
    range: 0, killReward: 0, sound: 'knife', soundRadius: 0,
  },
};

/** Mỗi khẩu súng có 3 băng đạn dự trữ (ngoài băng đang lắp): đạn dự trữ = 3 × sức chứa băng. */
export const SPARE_MAGS = 3;
for (const def of Object.values(WEAPONS)) {
  const gun = def.kind !== 'knife' && def.kind !== 'grenade' && def.kind !== 'bomb' && def.mag > 0;
  if (gun) def.reserve = def.mag * SPARE_MAGS;
}

export const GRENADES: GrenadeId[] = ['luuNo', 'luuChop', 'luuKhoi', 'luuChay', 'luuMoi'];
/** Số lựu tối đa mỗi loại (chớp được 2) và tổng tối đa. */
export const GRENADE_LIMIT: Record<GrenadeId, number> = { luuNo: 1, luuKhoi: 1, luuChop: 2, luuChay: 1, luuMoi: 1 };
export const GRENADE_MAX = 4;
/**
 * Lựu mồi giả tiếng súng của khẩu mạnh nhất người ném đang mang: súng chính, không có thì súng lục,
 * không có súng nào thì súng lục mặc định của phe.
 */
export function decoyGun(c: { side: 'attack' | 'defend'; slots: Partial<Record<Slot, { def: WeaponDef }>> }): WeaponId {
  return (c.slots.primary?.def.id ?? c.slots.secondary?.def.id ?? DEFAULT_PISTOL[c.side]) as WeaponId;
}

/** Súng lục mặc định theo phe. */
export const DEFAULT_PISTOL = { attack: 'glock18', defend: 'usp_s' } as const;

/** Giá theo phe (lựu cháy của phe Phòng thủ đắt hơn). */
export function priceOf(id: WeaponId, side: 'attack' | 'defend'): number {
  if (id === 'luuChay' && side === 'defend') return 600;
  return WEAPONS[id].price;
}

export const isGun = (def: WeaponDef) => def.slot === 'primary' || def.slot === 'secondary';

/** Giật súng tại chỉ số phát (có thể lẻ, nội suy). */
export function patternAt(def: WeaponDef, index: number): [number, number] {
  if (index <= 0) return [0, 0];
  const pat = def.pattern;
  const i = Math.min(index, pat.length) - 1;
  const i0 = Math.max(0, Math.floor(i));
  const i1 = Math.min(pat.length - 1, i0 + 1);
  const t = i - i0;
  if (index < 1) return [pat[0][0] * index, pat[0][1] * index];
  return [pat[i0][0] + (pat[i1][0] - pat[i0][0]) * t, pat[i0][1] + (pat[i1][1] - pat[i0][1]) * t];
}
