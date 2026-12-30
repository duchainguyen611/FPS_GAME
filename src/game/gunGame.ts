/**
 * Chế độ Vua súng (VuaSung.md): đấu đơn, hạ địch để đi qua 8 nhóm vũ khí, đủ 5 mạng ở cấp Dao trước thì thắng.
 * File này chỉ có dữ liệu và luật thuần (không đụng tới Three.js / Game) để test được.
 */
import type { WeaponDef, WeaponId } from './weapons';

/** Cấu hình — khớp mục 11 của VuaSung.md. */
export const GUN_GAME = {
  matchSeconds: 600,
  killsPerLevel: 5,
  respawnSeconds: 3,
  /** Chết mà mở bảng chọn súng (B): nghĩ tối đa 5 giây kể từ lúc chết, chọn xong mà chưa đủ 3 giây thì vẫn chờ đủ 3 (người dùng 2026-12-23). */
  pickMaxSeconds: 5,
  spawnProtectionSeconds: 1,   // bất tử 1 giây đầu sau hồi sinh (người dùng 2026-12-22)
  levelUpHeal: 30,
  knifeSpeedMultiplier: 1.15,
  grenadeRefillSeconds: 1.5,
  /** Bản 2 (VuaSung.md mục 5, 6, 8) */
  revengeHeal: 30,
  streakKills: 3,
  streakSpeedSeconds: 5,
  /** Mức tăng tốc chuỗi 3 mạng chưa chốt (mục 13): tạm 10%. */
  streakSpeedMultiplier: 1.1,
  /** Phút cuối điên cuồng: còn bao nhiêu giây (mục 6: từ 8:00 tức còn 2 phút). */
  frenzyLastSeconds: 120,
  frenzyRespawnSeconds: 0.3,
  /** Đấu dao khi hòa: tối đa bao lâu (chưa chốt). */
  duelSeconds: 60,
  /** Bản 3 (mục 7, 9) */
  nemesisKills: 3,
  /** Cú hạ cuối chiếu chậm: tốc độ game và thời gian (giây thật). */
  finalSlowMoScale: 0.25,
  finalSlowMoSeconds: 2.5,
  /** Số người: giữ 15 như Tử chiến (người dùng 2026-12-22), dùng DEATHMATCH.perOutfit. */
} as const;

/** Sự kiện đặc biệt (mục 7): 2 lần mỗi trận, mỗi lần 30 giây, không trùng nhau. */
export type GunGameEventId = 'low_gravity' | 'headshot_only' | 'speed' | 'lifesteal' | 'reveal';

export const GUN_GAME_EVENTS = {
  startAtSeconds: [180, 360],
  durationSeconds: 30,
  warningSeconds: 5,
  pool: ['low_gravity', 'headshot_only', 'speed', 'lifesteal', 'reveal'] as GunGameEventId[],
  lifestealRatio: 0.5,
  /** Hai mức dưới chưa chốt (mục 13): tạm trọng lực còn 45%, tốc độ +25%. */
  lowGravityMultiplier: 0.45,
  speedMultiplier: 1.25,
  names: {
    low_gravity: 'Trọng lực thấp', headshot_only: 'Chỉ headshot', speed: 'Tốc độ', lifesteal: 'Hút máu', reveal: 'Lộ diện',
  } as Record<GunGameEventId, string>,
  hints: {
    low_gravity: 'Nhảy cao, rơi chậm', headshot_only: 'Đạn chỉ gây sát thương khi trúng đầu', speed: 'Cả phòng chạy nhanh hơn',
    lifesteal: 'Hồi máu bằng nửa sát thương gây ra', reveal: 'Thấy nhau xuyên tường',
  } as Record<GunGameEventId, string>,
};

/** Bốc 2 sự kiện khác nhau. rnd: hàm ngẫu nhiên 0..1 (truyền vào để test cố định). */
export function pickEvents(rnd: () => number = Math.random): GunGameEventId[] {
  const pool = [...GUN_GAME_EVENTS.pool];
  const out: GunGameEventId[] = [];
  for (let i = 0; i < GUN_GAME_EVENTS.startAtSeconds.length && pool.length; i++) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

/** Sự kiện đang diễn ra ở giây thứ `elapsed` của trận (null nếu không có). */
export function eventAt(plan: GunGameEventId[], elapsed: number): GunGameEventId | null {
  const at = GUN_GAME_EVENTS.startAtSeconds;
  for (let i = 0; i < plan.length; i++) if (elapsed >= at[i] && elapsed < at[i] + GUN_GAME_EVENTS.durationSeconds) return plan[i];
  return null;
}

/** Sự kiện sắp tới trong khoảng báo trước: trả { id, inSeconds } hoặc null. */
export function eventWarning(plan: GunGameEventId[], elapsed: number): { id: GunGameEventId; inSeconds: number } | null {
  const at = GUN_GAME_EVENTS.startAtSeconds;
  for (let i = 0; i < plan.length; i++) {
    const left = at[i] - elapsed;
    if (left > 0 && left <= GUN_GAME_EVENTS.warningSeconds) return { id: plan[i], inSeconds: left };
  }
  return null;
}

export type GunGameLevel = 'rifle' | 'mg' | 'sniper' | 'smg' | 'shotgun' | 'pistol' | 'grenade' | 'knife';

export interface LevelDef {
  id: GunGameLevel;
  name: string;
  /** Vũ khí chọn được ở cấp này (khẩu đầu tiên là mặc định). */
  weapons: WeaponId[];
}

/**
 * 8 cấp. "Súng ẩn" (mục 2) chưa có danh sách nên chưa thêm. Game không có kiểu 'mg' riêng:
 * súng máy mang kind 'rifle' nên được tách tay sang nhóm MG.
 */
export const LEVELS: LevelDef[] = [
  { id: 'rifle', name: 'Súng trường', weapons: ['ak47', 'm4a1s', 'm4a4', 'galil', 'famas', 'sg553', 'aug', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70'] },
  { id: 'mg', name: 'Súng máy', weapons: ['m249', 'negev', 'gatling', 'm240b', 'm240_tesla', 'rpk'] },
  { id: 'sniper', name: 'Súng ngắm', weapons: ['awp', 'ssg08', 'g3sg1', 'scar20', 'barrett', 'm200', 'kar98k', 'vsk94'] },
  { id: 'smg', name: 'Tiểu liên', weapons: ['mp7', 'mp9', 'mac10', 'bizon', 'mp5sd', 'ump45', 'p90', 'kriss', 'kriss_mk5', 'kriss_dual', 'thompson'] },
  { id: 'shotgun', name: 'Shotgun', weapons: ['nova', 'xm1014', 'mag7', 'sawedoff'] },
  { id: 'pistol', name: 'Súng lục', weapons: ['deagle', 'glock18', 'usp_s', 'p2000', 'p250', 'tec9', 'cz75', 'five_seven', 'dual_berettas', 'r8'] },
  { id: 'grenade', name: 'Lựu đạn', weapons: ['luuNo'] },
  { id: 'knife', name: 'Dao', weapons: ['dao'] },
];

export const LAST_LEVEL = LEVELS.length - 1;

/** Cấp có bảng chọn súng không (Lựu đạn và Dao thì không — mục 3). */
export const hasPicker = (level: number) => LEVELS[level].weapons.length > 1;

/**
 * Mạng có hợp lệ không: phải hạ bằng vũ khí thuộc cấp hiện tại.
 * Cấp Lựu đạn: chỉ lựu nổ mới tính, dao tự vệ không tính (mục 2).
 */
export function killCounts(level: number, def: WeaponDef): boolean {
  return LEVELS[level].weapons.includes(def.id);
}

export interface GunGameProgress { level: number; kills: number }

export type KillResult = 'none' | 'kill' | 'levelUp' | 'win';

/**
 * Ghi một mạng (đã biết hợp lệ). Mạng dư không chuyển sang cấp sau (mục 2, chưa chốt): lên cấp thì về 0.
 * Đủ mạng ở cấp cuối thì thắng.
 */
export function addKill(p: GunGameProgress): KillResult {
  p.kills++;
  if (p.kills < GUN_GAME.killsPerLevel) return 'kill';
  if (p.level >= LAST_LEVEL) return 'win';
  p.level++;
  p.kills = 0;
  return 'levelUp';
}

/** Xếp hạng (mục 8): cấp cao hơn trước, bằng cấp thì nhiều mạng hơn. Cùng hạng thì giữ thứ tự cũ. */
export function gunGameStandings<T extends GunGameProgress>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => b.level - a.level || b.kills - a.kills);
}

export interface RankStats { id: number; kills: number; deaths: number; damageDealt: number }

/**
 * Bảng xếp hạng cuối trận Vua súng (người dùng 2026-12-22): người thắng game (Vua súng) đứng đầu;
 * còn lại so mạng hạ nhiều hơn → chết ít hơn → sát thương nhiều hơn → bằng hết thì ngẫu nhiên.
 * rnd: hàm ngẫu nhiên 0..1 (truyền vào để test cố định).
 */
export function finalRanking<T extends RankStats>(list: readonly T[], winnerId: number | null, rnd: () => number = Math.random): T[] {
  const tie = new Map(list.map((p) => [p.id, rnd()]));
  return [...list].sort((a, b) =>
    (b.id === winnerId ? 1 : 0) - (a.id === winnerId ? 1 : 0)
    || b.kills - a.kills || a.deaths - b.deaths || b.damageDealt - a.damageDealt || tie.get(a.id)! - tie.get(b.id)!);
}

/** Tổng số mạng đã đi được (để so ai hơn ai). */
export const totalOf = (p: GunGameProgress) => p.level * GUN_GAME.killsPerLevel + p.kills;

/** Những người cùng dẫn đầu (bằng cấp, bằng mạng) — từ 2 người trở lên thì phải đấu dao (mục 8). */
export function tiedLeaders<T extends GunGameProgress>(list: readonly T[]): T[] {
  const ranked = gunGameStandings(list);
  if (!ranked.length) return [];
  return ranked.filter((p) => p.level === ranked[0].level && p.kills === ranked[0].kills);
}

/** Tổng tiến độ 0..1 (thanh đua 8 nấc). */
export const progressOf = (p: GunGameProgress) =>
  Math.min(1, (p.level * GUN_GAME.killsPerLevel + p.kills) / (LEVELS.length * GUN_GAME.killsPerLevel));
