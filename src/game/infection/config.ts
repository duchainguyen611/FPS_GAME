/**
 * Chế độ Đại Dịch (Diem_Nong_Dai_Dich_16_Player_V4_Balanced_Bots.md): mọi con số chỉnh cân bằng nằm ở đây.
 * Không đụng Three.js / Game để test được. Mục ghi trong ngoặc là mục của đặc tả.
 */
import type { GrenadeId, GunId } from '../weapons';

/** 8 chủng zombie (mục 4); `boss` là Chúa Dịch, không tự chọn được. */
export type ZombieId = 'boss' | 'mutant' | 'armored' | 'shade' | 'healer' | 'mist' | 'ape' | 'frenzy';
/** Hai Hero cuối vòng (mục 3). */
export type HeroId = 'guardian' | 'blade';

/** Luật trận và nhịp vòng (mục 2, 3, 11). */
export const INFECTION = {
  players: 16,
  rounds: 9,             // 9 × (20 + 180 + 5) giây ≈ 30 phút một trận (người dùng 2026-12-25)
  prepSeconds: 20,
  roundSeconds: 180,
  resultSeconds: 5,
  initialZombies: 3,                 // 1 Boss + 2 zombie thường
  respawnSeconds: 5,
  /** Vừa bị cào nhiễm: đứng yên, không bị thương, chừng này giây để chọn chủng rồi mới hoá zombie; chọn xong hoá ngay (người dùng 2026-12-25). */
  turnSeconds: 3,
  spawnProtectionSeconds: 1,         // mất ngay khi tấn công
  humanHealth: 100,
  humanArmor: 100,
  /** Mỗi người bị nhiễm: súng phe người mạnh thêm chừng này, tới trần. */
  gunBuffPerInfection: 0.1,
  gunBuffMax: 1,
  /** Đạn dự trữ = số băng này × cỡ băng (vẫn phải nạp). */
  reserveMags: 7,
  reserveShellMags: 9,               // súng nạp từng viên: băng nhỏ nên cho nhiều hơn
  /** Lựu phát một lần đầu vòng, không cấp lại. */
  grenadeSlots: 2,
  defaultGrenades: ['luuNo', 'luuChay'] as GrenadeId[],
  defaultPrimary: 'm4a4' as GunId,
  defaultSecondary: 'deagle' as GunId,
  /** Sát thương súng vào zombie nhân thêm chừng này (máu zombie tính bằng nghìn); trên hệ số này mới tới buff theo số người nhiễm. */
  gunVsZombie: 1.7,
  /** Nhân tốc độ chạy của mọi chủng zombie. */
  zombieSpeed: 0.88,
  /** 3 zombie đầu vòng biến đổi chừng này giây rồi mới cào được. */
  emergeSeconds: 1.5,
  /** Lựu nổ / cháy vào zombie nhân thêm chừng này (máu zombie tính bằng nghìn). */
  grenadeVsZombie: 9,
  /** Dao của người thường vào zombie. */
  knifeVsZombie: 6,
  /** Zombie còn từ chừng này máu trở xuống: nhấp nháy, trúng một nhát dao là chết hẳn, không hồi sinh (người dùng 2026-12-25). */
  knifeFinish: 800,
  /** Nhịp nhấp nháy (lần / giây): dưới 3 để không gây chói cho người nhạy cảm ánh sáng. */
  blinkHz: 2.5,
} as const;

/** Lực đẩy của đạn lên zombie: có trần, không khoá cứng mục tiêu (mục 3, 5). */
export const KNOCKBACK = {
  perDamage: 0.03,      // m/s mỗi điểm sát thương
  maxPerHit: 2,          // m/s mỗi phát
  maxSpeed: 5,           // đẩy lùi không nhanh hơn chừng này
  slow: 0.4,             // phần tốc độ mất khi trúng đạn (tự hồi trong ~0,1 s)
  heroMul: 2.2,          // đòn Hero đẩy mạnh hơn
} as const;

/** Ánh sáng nhận diện, dáng (nhìn bóng dáng biết chủng, mục 4). */
export interface BodyLook {
  /** Tỉ lệ thân (rộng, cao, sâu) và tay dài thêm. */
  scale: [number, number, number];
  arm: number;
  head: number;
  skin: number;
  dark: number;
  glow: number;
}

export interface ZombieDef {
  id: ZombieId;
  name: string;
  role: string;
  hp: number;
  /** Tốc độ chạy (m/s) khi không dùng kỹ năng. */
  speed: number;
  skill: string;
  tip: string;
  cooldown: number;
  duration: number;
  look: BodyLook;
}

/** Bảng 8 chủng (mục 4). HP, hồi chiêu, hiệu lực theo bảng đặc tả; tốc độ chạy là số thử nghiệm. */
export const ZOMBIES: Record<ZombieId, ZombieDef> = {
  boss: { id: 'boss', name: 'Chúa Dịch', role: 'Mở đường', hp: 12000, speed: 6.35, skill: 'Cuồng nộ', tip: 'Chạy nhanh thêm 25%, bớt bị đẩy lùi 50% trong 5 giây', cooldown: 25, duration: 5,
    look: { scale: [1.26, 1.14, 1.24], arm: 1.12, head: 0.92, skin: 0x6a2224, dark: 0x260e10, glow: 0xff3a24 } },
  mutant: { id: 'mutant', name: 'Đột Biến', role: 'Cơ động', hp: 4500, speed: 6.4, skill: 'Bứt tốc', tip: 'Chạy nhanh thêm 35% trong 4 giây', cooldown: 18, duration: 4,
    look: { scale: [1.12, 1.0, 1.1], arm: 1.12, head: 0.94, skin: 0x8c5c44, dark: 0x3a2018, glow: 0xffa040 } },
  armored: { id: 'armored', name: 'Thiết Giáp', role: 'Chống chịu', hp: 6500, speed: 5.95, skill: 'Hoá giáp', tip: 'Nhận ít hơn 40% sát thương trong 4 giây', cooldown: 22, duration: 4,
    look: { scale: [1.2, 1.0, 1.18], arm: 1.0, head: 0.95, skin: 0x7d7f82, dark: 0x33363a, glow: 0x9fd4ff } },
  shade: { id: 'shade', name: 'Ẩn Ảnh', role: 'Tiếp cận', hp: 3500, speed: 6.5, skill: 'Ẩn mình', tip: 'Gần như tàng hình 5 giây, lộ ra khi tấn công', cooldown: 22, duration: 5,
    look: { scale: [0.86, 1.03, 0.84], arm: 1.1, head: 0.95, skin: 0x4a3a62, dark: 0x140f1f, glow: 0xb070ff } },
  healer: { id: 'healer', name: 'Dược Thi', role: 'Hỗ trợ', hp: 4000, speed: 6.3, skill: 'Tái sinh', tip: 'Hồi 15% máu cho mình và quái vật quanh 8 m', cooldown: 25, duration: 0.6,
    look: { scale: [1.04, 0.98, 1.12], arm: 1.0, head: 1.0, skin: 0x5e7a4a, dark: 0x1e2a18, glow: 0x7dff5a } },
  mist: { id: 'mist', name: 'Hắc Vụ', role: 'Hỗ trợ', hp: 4000, speed: 6.3, skill: 'Phun sương', tip: 'Tạo màn sương che tầm nhìn 5 giây, sương không lây nhiễm', cooldown: 25, duration: 5,
    look: { scale: [1.0, 1.02, 1.0], arm: 1.04, head: 0.96, skin: 0x4b5054, dark: 0x121416, glow: 0xc8d4dc } },
  ape: { id: 'ape', name: 'Vượn Dịch', role: 'Vượt địa hình', hp: 3800, speed: 6.45, skill: 'Đại nhảy', tip: 'Một cú nhảy vọt lên cao và ra trước', cooldown: 18, duration: 1.2,
    look: { scale: [1.06, 0.93, 1.04], arm: 1.34, head: 0.98, skin: 0x6b5a44, dark: 0x231b12, glow: 0xffe08a } },
  frenzy: { id: 'frenzy', name: 'Cuồng Thi', role: 'Áp sát', hp: 5000, speed: 6.3, skill: 'Lì đòn', tip: 'Bớt bị đẩy lùi 60% trong 3 giây', cooldown: 20, duration: 3,
    look: { scale: [1.14, 1.03, 1.12], arm: 1.05, head: 0.92, skin: 0x6e4a3e, dark: 0x1f120e, glow: 0xff5a1f } },
};
/** Chủng người chơi chọn được (mọi chủng trừ Boss), thứ tự phím 1–7. */
export const PICKABLE: ZombieId[] = ['mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy'];
export const DEFAULT_CLASS: ZombieId = 'mutant';

/** Mức tác dụng của kỹ năng zombie (mục 4). */
export const SKILL = {
  rageSpeed: 1.25, rageKnock: 0.5,
  dashSpeed: 1.35,
  shellTaken: 0.6,
  shadeOpacity: 0.12,
  /** Ẩn Ảnh đang ẩn: bot người chỉ nhận ra khi gần hơn chừng này (m). */
  shadeBotSight: 6,
  healFrac: 0.15, healRadius: 8, healGap: 1,   // cùng một người không nhận hai lần hồi trong healGap giây
  leapUp: 9.8, leapForward: 9.5,
  grit: 0.4,
} as const;

/** Đòn cào (mục 3): lây người thường, trừ máu Hero. */
export const CLAW = {
  range: 1.75, bossRange: 2.05,
  interval: 0.85, bossInterval: 1.0,
  heavyInterval: 1.35, heavyRangeAdd: 0.3,
  /** Hộp trúng nới thêm (m) cho dễ cào, như dao. */
  pad: 0.15,
  /** Nửa góc quét (độ), chênh cao tối đa (m) và giây vung tay trước khi trúng. */
  arc: 36, reachY: 1.75, windup: 0.16, heavyWindup: 0.3,
  heroDamage: 250, bossHeroDamage: 400,
} as const;

/** Tiến hoá theo số người tự mình lây (mục 5). */
export const EVOLUTION = {
  at: [0, 2, 4, 6],
  hp: [1, 1.3, 1.6, 2],
  bossHp: [1, 1.1, 1.2, 1.3],
} as const;

export interface HeroDef {
  id: HeroId;
  name: string;
  weapon: string;
  hp: number;
  speedMul: number;
  light: { dmg: number; interval: number; range: number; arc: number };
  heavy: { dmg: number; interval: number; range: number; arc: number };
  e: { name: string; tip: string; dmg: number; hits: number; gap: number; range: number; arc: number; cooldown: number };
  q: { name: string; tip: string; cooldown: number; duration: number; takenMul: number; dashSpeed: number };
  tip: string;
}
/** Tốc độ chạy "người thường" (cầm dao) để tính % tốc độ Hero. */
export const HUMAN_SPEED = 6.35;
/** Hai Hero (mục 3). arc: nửa góc quét (độ). */
export const HEROES: Record<HeroId, HeroDef> = {
  guardian: { id: 'guardian', name: 'Hộ Vệ', weapon: 'Đại kiếm', hp: 2500, speedMul: 0.95, tip: 'Giáp nặng, đại kiếm năng lượng',
    light: { dmg: 650, interval: 0.8, range: 2.6, arc: 38 }, heavy: { dmg: 1400, interval: 1.6, range: 2.9, arc: 30 },
    e: { name: 'Chém quét', tip: 'Quét mọi quái vật quanh mình, 1.800 sát thương', dmg: 1800, hits: 1, gap: 0, range: 3.6, arc: 110, cooldown: 18 },
    q: { name: 'Thế thủ', tip: 'Nhận ít hơn 40% sát thương trong 4 giây', cooldown: 25, duration: 4, takenMul: 0.6, dashSpeed: 0 } },
  blade: { id: 'blade', name: 'Lưỡi Kiếm', weapon: 'Song kiếm', hp: 2500, speedMul: 1.15, tip: 'Giáp nhẹ, song kiếm',
    light: { dmg: 420, interval: 0.45, range: 2.2, arc: 34 }, heavy: { dmg: 950, interval: 1, range: 2.4, arc: 30 },
    e: { name: 'Liên hoàn', tip: 'Bốn nhát liên tiếp, tổng 1.600 sát thương', dmg: 400, hits: 4, gap: 0.12, range: 2.9, arc: 60, cooldown: 16 },
    q: { name: 'Lướt', tip: 'Lướt nhanh về hướng đang đi', cooldown: 12, duration: 0.28, takenMul: 1, dashSpeed: 17 } },
};

/** Cửa sổ biến hình (mục 3): còn từ 1 tới `maxAlive` người chưa nhiễm. */
export const HERO_WINDOW = { maxAlive: 3, maxHeroes: 3 } as const;

/** Điểm cá nhân (mục 6). */
export const SCORE = { kill: 1, infect: 3, assist: 1, survive: 5, win: 3, permanent: 2, assistDamage: 400 } as const;

/** Hộp đạn (mục 11.3): mốc giây của vòng chính. */
export const SUPPLY = { at: [30, 60, 90, 120, 150], perWave: 3, life: 25, radius: 1.3, height: 1.6 } as const;

/** Chỗ zombie hồi sinh (mục 12): xa người gần nhất, cách zombie khác, tầm nhìn cần khuất, vùng tính là "đông người" (m, số người). */
export const ZOMBIE_SPAWN = { minHuman: 16, clearance: 1.6, sight: 45, crowdRadius: 26, crowdCount: 3 } as const;

/**
 * Bot Đại Dịch, cả người lẫn zombie, luôn ở mức Khó: chế độ này không chia độ khó (người dùng 2026-12-25).
 * Giây phản ứng, sai số ngắm (độ), tốc độ xoay, giây giữa hai lần nghĩ, mức phối hợp. Không đụng tới chỉ số nhân vật.
 */
export const BOT = { react: [0.15, 0.3] as [number, number], aimErr: 2.2, turn: 10, think: 0.12, teamwork: 0.85 } as const;

/** Đòn Hero: giây vung kiếm trước khi trúng; chênh cao tối đa (m). */
/** Vóc dáng Hero so với người thường. */
export const HERO_LOOK: Record<HeroId, { scale: [number, number, number]; arm: number }> = { guardian: { scale: [1.08, 1.04, 1.08], arm: 1 }, blade: { scale: [1, 1.02, 1], arm: 1 } };
export const HERO_SWING = { light: 0.14, heavy: 0.34, reachY: 1.9 } as const;

/** Ngưỡng quyết định của bot, chung mọi độ khó (mục 13.2–13.5). */
export const AI = {
  sight: 60, fovCos: 0.42,
  memory: 7, sharedMemory: 3.5,          // giây nhớ chỗ thấy / nghe; tin đồng đội
  pathsPerTick: 3,
  dangerRange: 6.5, crowdRange: 11, crowdCount: 3, escapeRepick: 1.6,
  lowReserve: 0.3, supplyRange: 26,
  heroThink: [0.8, 3.2] as [number, number], heroNeed: 0.55,
  /** Bot người thích chỗ thủ một cửa thêm chừng này điểm (nhân cá tính giữ chỗ). */
  strongBonus: 14,
  /** Bệ cao: zombie tới gần chừng này (m) trên mặt bệ thì người nhảy xuống; số bot cùng leo; giây cho mỗi cú nhảy. */
  /** Bot người rút dao kết liễu zombie nhấp nháy khi gần hơn chừng này (m) và quanh đó không quá chừng này zombie khác. */
  knifeRange: 3.4, knifeCrowd: 1,
  /** Bot chọn chủng xong sau chừng này giây (không nhanh hơn người thật). */
  turnPick: [1.2, 2.8] as [number, number],
  perchBail: 3, perchClimbers: 3, climbSpread: 14, jumpSeconds: 1.8,
  /** Lái cú nhảy: tầm bật (m), đà tối thiểu (m/s, và phần của đà cần), trôi ngang cho phép (m/s), tự nắn thẳng, phanh khi tới, khoảng áp sát thành bục, khoảng dò mép (m). */
  jumpSteer: { reach: 1.95, run: 2.6, speed: 0.85, drift: 0.7, straighten: 1.2, brake: 5, wall: 1.15, edge: 0.18 },
  /** Dò nóc nhảy tới được (hops.ts): bậc cao nhất, tầm xa, khoảng giữa hai điểm dò, số chặng, số lối mỗi nóc, độ cao tối đa, giây thử, ưu tiên đáp gần đích, tốc độ thử. */
  hop: { rise: 1.12, reach: 3.1, spacing: 1.2, steps: 7, ways: 6, maxY: 5.2, trySeconds: 1.6, landWeight: 6, speeds: [0.8, 1, 1.3] },
  /** Chiến thuật (tactics.ts): giây đổi chỗ khi chạy vòng; bán kính tính "có đồng đội bên cạnh"; tụ đàn (m, giây). */
  /** Chạy lắt léo: còn nhớ bị bắn trong (giây), cách mục tiêu hơn (m), nhịp đổi bên (rad/giây). */
  weave: { memory: 1.2, min: 4, rate: 5.5 },
  roamSeconds: 16, loneRadius: 7, rally: { min: 9, max: 26, radius: 5, wait: 7, again: 15 },
  heroLow: 0.6, heroCrowd: 2, heroChase: 26,
} as const;
