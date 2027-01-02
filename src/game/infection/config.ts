/**
 * Chế độ Đại Dịch: mọi con số chỉnh cân bằng nằm ở đây. Bản đang dùng: V4.1.1 (Diem_Nong_Dai_Dich_V4_1_1_Update.md).
 * Bản V4 (Diem_Nong_Dai_Dich_16_Player_V4_Balanced_Bots.md) giữ ở {@link V4}, bật theo trận bằng {@link setInfectionVersion}.
 * Không đụng Three.js / Game để test được. Mục ghi trong ngoặc là mục của đặc tả.
 */
import type { GrenadeId, GunId } from '../weapons';

/** 8 chủng zombie (mục 4); `boss` là Quái Trùm, không tự chọn được. */
export type ZombieId = 'boss' | 'mutant' | 'armored' | 'shade' | 'healer' | 'mist' | 'ape' | 'frenzy';
/** Ba Hero cuối vòng (V4.1.1 mục 4). */
export type HeroId = 'guardian' | 'blade' | 'thunder';
export type InfVersion = '4.1.1' | '4';
/** Cách chạy của kỹ năng zombie; năm loại cuối chỉ V4 dùng. */
export type SkillKind = 'shield' | 'dash' | 'rush' | 'veil' | 'parasite' | 'smoke' | 'jump' | 'impulse' | 'rage' | 'shell' | 'heal' | 'leap' | 'grit';

/** Luật trận và nhịp vòng (mục 2, 3, 11). */
export const INFECTION = {
  /** Hero hết máu: bị loại tới hết vòng, giữ phe người (V4.1.1 mục 4.0); 'infect' = luật V4, hoá zombie. */
  heroDeath: 'eliminate' as 'eliminate' | 'infect',
  /** Đòn thường và E của Hero dùng chung khoá đòn; Q lướt huỷ nhát chưa ra. */
  heroShareLock: true as boolean,
  /** Quái Trùm (người chơi, góc nhìn thứ nhất) thấy mọi người còn sống xuyên tường, như Đột Kích (người dùng 2026-12-25). */
  bossSight: true as boolean,
  players: 16,
  rounds: 12,            // 12 × (20 + 180 + 5) giây: tối đa 41 phút một trận (người dùng 2026-12-26)
  prepSeconds: 20,
  roundSeconds: 180,
  resultSeconds: 5,
  initialZombies: 3,                 // 1 Boss + 2 zombie thường
  /** Người tự biến thành quái lúc hết giờ chuẩn bị (cả Quái Trùm) vào thẳng cấp này của {@link EVOLUTION}; bị cào lây hay hồi sinh thì cấp 1 (người dùng 2027-01-02). */
  pickedLevel: 2,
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
  /** Lựu phát một lần đầu vòng, không cấp lại. Người chơi không chọn trong cửa hàng thì mang đủ 4 quả mặc định (người dùng 2026-12-26); bot tự chọn 2 quả. */
  grenadeSlots: 4,
  /** Mỗi loại lựu mang được chừng này quả (người dùng 2026-12-26). */
  grenadePerType: 2,
  defaultGrenades: ['luuNo', 'luuKhoi', 'luuChop', 'luuChay'] as GrenadeId[],
  /** Lựu không có trong chế độ này. */
  bannedGrenades: ['luuMoi'] as GrenadeId[],
  defaultPrimary: 'm4a4' as GunId,
  defaultSecondary: 'deagle' as GunId,
  /** Sát thương súng vào zombie nhân thêm chừng này (máu zombie tính bằng nghìn); trên hệ số này mới tới buff theo số người nhiễm. Trước là 1,7 (người dùng 2026-12-31: phe người thắng quá nhiều nên cho súng yếu đi). */
  gunVsZombie: 1.5,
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
  /** Dưới phần máu này: gân sáng lên theo nhịp nhẹ (lần / giây). */
  lowFrac: 0.2, lowHz: 1,
} as const;

/** Bot nói bộ đàm và gõ chat (talk.ts): thưa, tin quan trọng thì không đợi. */
export const TALK = {
  /** Mỗi phe nói bộ đàm cách nhau ít nhất chừng này giây (bùng dịch, còn ít người, dính ký sinh, Hero thì nói ngay). */
  radioGapSeconds: 7,
  /** Cả phòng gõ chat cách nhau ngẫu nhiên trong khoảng này (giây). */
  chatGapSeconds: [14, 26] as readonly [number, number],
  /** Nói sau sự kiện chừng này giây. */
  radioDelay: [0.5, 1.1] as readonly [number, number],
  /** Lúc bùng dịch: đợi thêm chừng này giây cho tiếng kêu mở màn và giọng báo phát xong. */
  outbreakWait: 3.1,
  chatDelay: [0.9, 2.2] as readonly [number, number],
  /** Mỗi bot báo "đi nhặt đạn" cách nhau ít nhất chừng này giây; bạn bảo kê đáp sau chừng này giây. */
  fetchGapSeconds: 25, coverDelay: 3.2,
  /** Còn từ chừng này người trở xuống thì nhắc nhau, một lần mỗi vòng. */
  few: 3,
  /** Tỉ lệ nói: có người bị nhiễm, hòm đạn tới, cảm ơn, đáp ping, đáp chat đội không rõ ý; gõ chat khi bị nhiễm, khi thua vòng. */
  lostChance: 0.4, supplyChance: 0.6, thanksChance: 0.6, pingReply: 0.6, teamReply: 0.5, infectedChat: 0.3, loseChat: 0.5,
} as const;

/** Lực đẩy của đạn lên zombie, có trần. Người dùng 2026-12-26: lúc nào trúng đạn cũng phải thấy bị đẩy lùi (mạnh hơn V4.1.1 mục 2.1); AK trúng liên tục thì đẩy quái lùi. */
export const KNOCKBACK = {
  perDamage: 0.094,      // m/s mỗi điểm sát thương; 0,083 × 1,7 / 1,5 để súng yếu đi mà lực đẩy mỗi phát giữ nguyên
  maxPerHit: 5,          // m/s mỗi phát
  maxSpeed: 5,           // đẩy lùi không nhanh hơn chừng này
  slow: 0,               // phần tốc độ chạy mất khi trúng đạn: đạn không huỷ lệnh chạy
  heroMul: 0.88,         // đòn Hero: 4,4 m/s mỗi nhát
  /** Gộp lực đẩy của đạn theo cửa sổ (giây), tổng không quá chừng này × V. Thấp hơn 2,5 thì loạt đầu của 13 khẩu dùng hết trần, càng đông người bắn quái càng tiến được. */
  window: 0.25, windowCap: 2.5,
  /** Kỹ năng bớt đẩy lùi có tác dụng cả với đòn Hero (luật V4); bản mới chỉ với đạn. */
  resistAll: false as boolean,
};

/** Hỗ trợ zombie khi còn đông người và sàn tốc độ bám đuổi (V4.1.1 mục 2.1). Tốc độ tính theo V = {@link HUMAN_SPEED}. */
export const CHASE = {
  /** Theo số người đã nhiễm trong vòng: phần sát thương súng, lực đẩy còn nhận, sàn tốc độ khi bám đúng một người. Người dùng 2026-12-26: đẩy lùi đủ ở mọi mức, chỉ nhanh hơn người một chút. */
  tiers: [{ min: 0, gun: 0.8, push: 1, floor: 1.08 }, { min: 1, gun: 0.9, push: 1, floor: 1.08 }, { min: 3, gun: 1, push: 1, floor: 1.08 }],
  floor: 1.05, cap: 1.45,
  /** Bám sau chừng này giây thấy và chạy về cùng một người, trong tầm (m), lệch hướng tối đa (độ); mất dấu quá `lose` giây thì thôi. */
  after: 1, range: 25, angle: 60, lose: 0.4,
  /** Nhanh hơn chừng này (m/s) mới tính là đang chạy về phía họ; xét lại sau mỗi chừng này giây. */
  moving: 1.5, every: 0.05,
};

/** Hồi máu khi đứng yên (V4.1.1 mục 2.2): chờ, nhịp (giây), máu mỗi nhịp, tốc độ coi là đứng yên (m/s). */
export const REGEN = { wait: 3, period: 1, hp: 1000, still: 0.1 };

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
  kind: SkillKind;
  cooldown: number;
  duration: number;
  /** Khi kỹ năng đang bật: hệ số tốc độ, phần sát thương súng / cận chiến / lựu và lực đẩy còn nhận. */
  mods?: { speed?: number; gun?: number; melee?: number; nade?: number; push?: number };
  look: BodyLook;
}

/** Bảng 8 chủng. Ngoại hình giữ nguyên từ V4; HP 7 quái thường +20% so với V4 (người dùng 2026-12-29, bù tầm cào ngắn lại), Quái Trùm giữ 12000; kỹ năng theo V4.1.1 mục 3; tốc độ chạy là số thử nghiệm. */
export const ZOMBIES: Record<ZombieId, ZombieDef> = {
  boss: { id: 'boss', name: 'Quái Trùm', role: 'Mở đường', hp: 12000, speed: 6.35, skill: 'Khiên sét', tip: 'Chạy nhanh thêm 25%, giảm 65% sát thương súng, 25% cận chiến, 50% lực đẩy trong 3 giây', kind: 'shield', cooldown: 18, duration: 3, mods: { speed: 1.25, gun: 0.35, melee: 0.75, push: 0.5 },
    look: { scale: [1.42, 1.3, 1.4], arm: 1.12, head: 0.92, skin: 0x6a2224, dark: 0x260e10, glow: 0xff3a24 } },
  mutant: { id: 'mutant', name: 'Đột Biến', role: 'Cơ động', hp: 5400, speed: 6.4, skill: 'Cuồng tốc', tip: 'Chạy nhanh thêm 45% trong 4 giây, cào không mất tốc', kind: 'dash', cooldown: 12, duration: 4, mods: { speed: 1.45 },
    look: { scale: [1.12, 1.0, 1.1], arm: 1.12, head: 0.94, skin: 0x2c7c88, dark: 0x0e2430, glow: 0x3fe4f0 } },
  armored: { id: 'armored', name: 'Thiết Giáp', role: 'Chống chịu', hp: 7800, speed: 5.95, skill: 'Xung phong', tip: 'Chạy nhanh thêm 25%, giảm 45% sát thương súng, 20% cận chiến, 50% lực đẩy trong 4 giây', kind: 'rush', cooldown: 16, duration: 4, mods: { speed: 1.25, gun: 0.55, melee: 0.8, push: 0.5 },
    look: { scale: [1.2, 1.0, 1.18], arm: 1.0, head: 0.95, skin: 0xa8b2ba, dark: 0x2a3038, glow: 0xc4e2ff } },
  shade: { id: 'shade', name: 'Ẩn Ảnh', role: 'Tiếp cận', hp: 4200, speed: 6.5, skill: 'Ẩn thân', tip: 'Gần như tàng hình 5 giây, bị bắn thì lộ thoáng qua, cào thì hiện hẳn. Nhảy cao hơn 15%', kind: 'veil', cooldown: 17, duration: 5,
    look: { scale: [0.86, 1.03, 0.84], arm: 1.1, head: 0.95, skin: 0x4a3a62, dark: 0x140f1f, glow: 0xb070ff } },
  healer: { id: 'healer', name: 'Dược Thi', role: 'Hỗ trợ', hp: 4800, speed: 6.3, skill: 'Bom ký sinh', tip: 'Bấm E cầm bom, ném như lựu đạn: chuột trái ném xa, chuột phải ném gần. Chiến Binh hết huyết thanh trúng dấu sẽ hoá quái vật sau 5 giây nếu đồng đội không cứu', kind: 'parasite', cooldown: 24, duration: 0,
    look: { scale: [1.04, 0.98, 1.12], arm: 1.0, head: 1.0, skin: 0x5e7a4a, dark: 0x1e2a18, glow: 0x7dff5a } },
  mist: { id: 'mist', name: 'Hắc Vụ', role: 'Hỗ trợ', hp: 4800, speed: 6.3, skill: 'Phun khói', tip: 'Phun màn khói phía trước, bán kính 3,5 m trong 5 giây, che mắt cả hai phe', kind: 'smoke', cooldown: 16, duration: 5,
    look: { scale: [1.0, 1.02, 1.0], arm: 1.04, head: 0.96, skin: 0x4b5054, dark: 0x121416, glow: 0xc8d4dc } },
  ape: { id: 'ape', name: 'Vượn Dịch', role: 'Vượt địa hình', hp: 4560, speed: 6.45, skill: 'Siêu nhảy', tip: 'Trong 5 giây, hai cú nhảy kế tiếp cao hơn gấp đôi người và xa hơn', kind: 'jump', cooldown: 14, duration: 5,
    look: { scale: [1.06, 0.93, 1.04], arm: 1.34, head: 0.98, skin: 0x8c6a24, dark: 0x2a1c0e, glow: 0xffd83a } },
  frenzy: { id: 'frenzy', name: 'Cuồng Thi', role: 'Áp sát', hp: 6000, speed: 6.3, skill: 'Bom xung lực', tip: 'Bấm E cầm bom, ném như lựu đạn: chuột trái ném xa, chuột phải ném gần. Hất Chiến Binh quanh chỗ nổ, đẩy họ khỏi bục cao', kind: 'impulse', cooldown: 15, duration: 0,
    look: { scale: [1.14, 1.03, 1.12], arm: 1.05, head: 0.92, skin: 0x34343e, dark: 0x08080c, glow: 0x35a4ff } },
};
/** Chủng người chơi chọn được (mọi chủng trừ Boss), thứ tự phím 1–7. */
export const PICKABLE: ZombieId[] = ['mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy'];
export const DEFAULT_CLASS: ZombieId = 'mutant';

/** Mức tác dụng của kỹ năng zombie. Nhóm đầu là V4.1.1 (mục 3), nhóm sau chỉ dùng khi bật lại V4. */
export const SKILL = {
  shadeOpacity: 0.18,
  /** Ẩn Ảnh trúng đạn khi đang ẩn: lộ chừng này giây; nhảy thường cao hơn chừng này lần. */
  shadeReveal: 0.4, shadeJump: 1.15,
  /** Ẩn Ảnh đang ẩn: bot người chỉ nhận ra khi gần hơn chừng này (m). */
  shadeBotSight: 6,
  /** Hắc Vụ: phun tới trước tối đa (m), bán kính khói (m). */
  smokeReach: 5, smokeRadius: 3.5,
  /** Vượn Dịch: số cú nhảy, độ cao gấp mấy lần (người dùng 2026-12-27: nhảy cao hơn gấp đôi người), tốc độ ngang gấp mấy lần. */
  jumps: 2, jumpHeight: 2.2, jumpForward: 1.15,
  healFrac: 0.15, healRadius: 8, healGap: 1,
  /** Lưỡi Kiếm lướt: dừng trước mép có hố sâu hơn chừng này (m). */
  dashDrop: 1.3,
  leapUp: 9.8, leapForward: 9.5,
};

/**
 * Hai quả ném của Dược Thi và Cuồng Thi, ném y như người ném lựu đạn (người dùng 2026-12-27; công thức ở Game.throwGrenade): tốc độ = `min` + `gain` × lực,
 * hướng bay ngẩng thêm `lift` (rad), cộng `carry` phần đà của người ném; chuột trái / phải / cả hai là ba mức lực. `range`: quãng bay tối đa (m), `radius`: bán kính quả (m).
 */
export const THROW = { min: 4, gain: 15, lift: 0.06, carry: 0.9, far: 1, near: 0.35, both: 0.6, range: 60, radius: 0.12, handSide: 0.28, handFront: 0.45, handDrop: 0.12, /** Rút bom lên tay rồi mới ném được; tay còn vươn sau khi quả rời tay (giây). */ draw: 0.22, follow: 0.3 };
/** Bom xung lực: nổ sau khi chạm (giây), bán kính (m), đẩy ngang / lên tối đa (m), phần Hero chịu, giây giữa hai xung trên một người. */
export const IMPULSE = { fuse: 0.55, radius: 3.8, push: 5.5, up: 1, heroMul: 0.35, gap: 2 };
/** Bom ký sinh: nổ sau khi chạm, bán kính, số người tối đa, giây tới lúc hoá zombie; số phát đồng đội phải bắn, bán kính lựu của đồng đội gỡ được (người dính KHÔNG tự gỡ được, người dùng 2026-12-27); giây miễn nhiễm sau khi chặn / gỡ. */
export const PARASITE = { fuse: 0.65, radius: 3, max: 2, seconds: 5, hits: 3, hitPad: 0.12, nadeRadius: 3, immune: 8 };

export interface ClawHit { range: number; /** Giây từ lúc bấm tới từng nhát. */ hits: number[]; interval: number; /** Máu Hero mất mỗi nhát. */ dmg: number }
/**
 * Đòn cào (V4.1.1 mục 4.1): lây người thường, trừ máu Hero. Tầm theo từng con ở `reach` (người dùng 2026-12-29: vết cào và hiệu ứng phải bằng tầm
 * trúng tính từ tay, không kéo ra xa); `range` của từng đòn là số chung, chỉ luật V4 dùng. Đo lại: scripts/infection-reach-probe.mjs.
 */
export const CLAW = {
  light: { range: 1.25, hits: [0.16], interval: 0.52, dmg: 800 } as ClawHit,
  heavy: { range: 1.3, hits: [0.35], interval: 0.9, dmg: 1200 } as ClawHit,
  bossLight: { range: 1.5, hits: [0.19], interval: 0.65, dmg: 1500 } as ClawHit,
  bossHeavy: { range: 1.55, hits: [0.38, 0.66], interval: 1.35, dmg: 2200 } as ClawHit,
  /** Tầm gốc [cào thường, cào mạnh] của từng con (m) = đầu vuốt vươn tới đâu khi cào, thêm chừng 0,1 m. Tầm thật xem {@link clawRange}. */
  reach: { boss: [1.5, 1.55], mutant: [1.15, 1.25], armored: [1.15, 1.2], shade: [0.85, 0.9], healer: [1.1, 1.1], mist: [0.95, 0.95], ape: [1.1, 1.1], frenzy: [1.1, 1.1] } as Record<ZombieId, [number, number]>,
  /** 7 quái thường cào xa hơn tầm gốc chừng này (m), Quái Trùm không (người dùng 2026-12-29, cho cân hai phe): tầm trúng và vệt ở cả hai góc nhìn cùng dài thêm. */
  longer: 0.1,
  /** Tầm đo tới mặt gần nhất của thân (true) hay tới tâm người như V4 (false); hộp trúng nới thêm (m). */
  edge: true as boolean, pad: 0,
  /** Nửa góc quét (độ): cuối tầm, cộng bề ngang thân địch, vừa tới mép màn hình 16:9 mà vệt cào quét qua (2026-12-29); chênh cao tối đa (m). */
  arc: 42, reachY: 1.75,
};
export const clawOf = (boss: boolean, heavy: boolean): ClawHit => (boss ? (heavy ? CLAW.bossHeavy : CLAW.bossLight) : heavy ? CLAW.heavy : CLAW.light);
/** Phần cào dài thêm của chủng `cls` (m), dùng chung cho tầm trúng và vệt trước mắt. */
export const clawLonger = (cls: ZombieId): number => (CLAW.edge && cls !== 'boss' ? CLAW.longer : 0);
/** Tầm cào của chủng `cls` (m): vệt cào, hiệu ứng và chỗ trúng đều theo số này. */
export const clawRange = (cls: ZombieId, heavy: boolean): number => (CLAW.edge ? CLAW.reach[cls][heavy ? 1 : 0] + clawLonger(cls) : clawOf(cls === 'boss', heavy).range);

/** Tiến hoá theo số người tự mình lây (mục 5). */
export const EVOLUTION = {
  /** Người dùng chốt 2026-12-27: lên cấp sớm hơn (trước là 2 / 4 / 6) vì bị hạ là về cấp 1. */
  at: [0, 1, 3, 5],
  hp: [1, 1.3, 1.6, 2],
  bossHp: [1, 1.1, 1.2, 1.3],
} as const;

export interface HeroHit { /** Sát thương mỗi nhát. */ dmg: number; /** Giây từ lúc bấm tới từng nhát. */ hits: number[]; /** Khoá đòn (giây). */ interval: number; range: number; /** Nửa góc quét (độ). */ arc: number; /** Số địch tối đa mỗi nhát. */ max: number }
export interface HeroDef {
  id: HeroId;
  name: string;
  weapon: string;
  role: string;
  hp: number;
  speedMul: number;
  light: HeroHit;
  heavy: HeroHit;
  e: HeroHit & { name: string; tip: string; cooldown: number; /** Phá Khiên sét / Xung phong trước khi trừ máu. */ breaks?: boolean };
  /** guard: giảm sát thương; dash: lướt; parry: chặn đúng một nhát từ phía trước. */
  q: { name: string; tip: string; kind: 'guard' | 'dash' | 'parry'; cooldown: number; duration: number; takenMul: number; dashSpeed: number; arc: number };
  tip: string;
}
/** V: tốc độ chạy ngang ổn định của người thường cầm vũ khí nhẹ (dao). Mọi % tốc độ Hero, zombie tính theo số này. */
export const HUMAN_SPEED = 6.35;
/** Ba Hero (V4.1.1 mục 4.2, 4.3). Tầm = mũi lưỡi vươn tới đâu khi chém, thêm chừng 0,1–0,2 m (2026-12-29, cùng lý do với {@link CLAW}). */
export const HEROES: Record<HeroId, HeroDef> = {
  guardian: { id: 'guardian', name: 'Hộ Vệ', weapon: 'Đại kiếm', role: 'Giữ cửa, cứu đồng đội bị vây', hp: 12000, speedMul: 0.95, tip: 'Giáp nặng, đại kiếm năng lượng',
    light: { dmg: 2800, hits: [0.26], interval: 0.8, range: 1.95, arc: 43, max: 1 }, heavy: { dmg: 4800, hits: [0.55], interval: 1.4, range: 2, arc: 30, max: 1 },
    e: { name: 'Trấn môn', tip: 'Quét 130° trước mặt, 5.400 sát thương, tối đa 4 con', dmg: 5400, hits: [0.48], interval: 1.15, range: 2, arc: 65, max: 4, cooldown: 14 },
    q: { name: 'Thủ thế', tip: 'Khiên giảm 50% sát thương trong 4 giây', kind: 'guard', cooldown: 20, duration: 4, takenMul: 0.5, dashSpeed: 0, arc: 180 } },
  blade: { id: 'blade', name: 'Lưỡi Kiếm', weapon: 'Song kiếm', role: 'Lách đòn nặng, kết liễu liên hoàn', hp: 10000, speedMul: 1.15, tip: 'Giáp nhẹ, song kiếm',
    light: { dmg: 1150, hits: [0.12, 0.34], interval: 0.65, range: 1.4, arc: 43, max: 1 }, heavy: { dmg: 1300, hits: [0.24, 0.51, 0.78, 1.05], interval: 1.5, range: 1.45, arc: 43, max: 1 },
    e: { name: 'Liên trảm', tip: 'Bốn nhát liên tiếp, mỗi nhát 2.000 sát thương', dmg: 2000, hits: [0.15, 0.42, 0.69, 0.96], interval: 1.3, range: 1.45, arc: 43, max: 1, cooldown: 14 },
    q: { name: 'Lướt né', tip: 'Lướt 4 m theo hướng đang đi, không bất tử', kind: 'dash', cooldown: 9, duration: 0.22, takenMul: 1, dashSpeed: 4 / 0.22, arc: 0 } },
  thunder: { id: 'thunder', name: 'Lôi Kích', weapon: 'Song rìu', role: 'Phá khiên, đấu Quái Trùm', hp: 11000, speedMul: 1.05, tip: 'Giáp đồng, song rìu sét',
    light: { dmg: 1400, hits: [0.19, 0.47], interval: 0.85, range: 1.2, arc: 43, max: 1 }, heavy: { dmg: 5400, hits: [0.6], interval: 1.6, range: 1.25, arc: 30, max: 1 },
    e: { name: 'Phá giáp', tip: 'Bổ 5.600 sát thương, phá Khiên sét và Xung phong', dmg: 5600, hits: [0.42], interval: 1.2, range: 1.25, arc: 43, max: 1, cooldown: 16, breaks: true },
    q: { name: 'Gạt đòn', tip: 'Giơ rìu 0,65 giây, chặn một nhát cào phía trước', kind: 'parry', cooldown: 10, duration: 0.65, takenMul: 0, dashSpeed: 0, arc: 60 } },
};
/** Thứ tự thẻ chọn Hero (phím 1/2/3). */
export const HERO_LIST: HeroId[] = ['guardian', 'blade', 'thunder'];
/** Hero tự kết liễu hẳn một zombie: hồi máu, tối đa một lần mỗi `gap` giây, nhiều con cùng nhịp lấy mức lớn nhất. */
export const HERO_HEAL = { normal: 600, boss: 1200, gap: 2 };

/** Biến Chiến Giáp: mở khi còn từ 1 tới `maxAlive` người chưa nhiễm, giữ tới hết vòng, biến lúc nào cũng được (người dùng 2026-12-26; trước chỉ 5 giây). */
export const HERO_WINDOW = { maxAlive: 3, maxHeroes: 3, seconds: 1e9 };

/** Điểm cá nhân (V4.1.1 mục 6). Mục bằng 0 là luật của V4, đang tắt. */
export const SCORE = {
  /** Người thường: mỗi chừng này máu thật gây lên zombie được 1 điểm. 0 = tắt. */
  damagePer: 1000,
  gunKill: 1, knifeKill: 2, heroKill: 2, heroBossKill: 4,
  infect: 1, heroDown: 3,
  /** Còn sống khi phe người thắng; thuộc phe zombie khi zombie thắng. */
  surviveWin: 2, zombieWin: 1,
  survive: 0, humanWin: 0, assist: 0, assistDamage: 400,
};

/** Hòm đạn (V4.1.1 mục 5.1): mốc giây của vòng chính, 5 cụm × 2 hòm mỗi đợt. */
export const SUPPLY = {
  at: [25, 50, 75, 100, 125, 150], perWave: 10, life: 25, radius: 1.3, height: 1.6,
  /** Chia theo cụm (coLang/layout.ts SUPPLY_CLUSTERS), hai hòm trong đợt cách nhau ít nhất `gap` m nếu được, tránh chỗ có từ `crowd` người trong `crowdRadius` m. */
  clustered: true as boolean, perCluster: 2, gap: 8, crowd: 3, crowdRadius: 4,
  /** HUD: báo trước (giây), chỉ đường tới bao nhiêu hòm gần nhất. */
  warn: 3, nearest: 2,
};

/** Chỗ zombie hồi sinh (mục 12): xa người gần nhất, cách zombie khác, tầm nhìn cần khuất, vùng tính là "đông người" (m, số người). */
export const ZOMBIE_SPAWN = { minHuman: 16, clearance: 1.6, sight: 45, crowdRadius: 26, crowdCount: 3 } as const;

/**
 * Bot Đại Dịch, cả người lẫn zombie, luôn ở mức Khó: chế độ này không chia độ khó (người dùng 2026-12-25).
 * Giây phản ứng, sai số ngắm (độ), tốc độ xoay, giây giữa hai lần nghĩ, mức phối hợp. Không đụng tới chỉ số nhân vật.
 */
export const BOT = { react: [0.15, 0.3] as [number, number], aimErr: 2.2, turn: 10, think: 0.12, teamwork: 0.85 } as const;

/**
 * Vóc dáng Hero so với người thường, chỉ đổi hình (vùng trúng đạn của Hero vẫn 1:1). `legs`: chân dài thêm so với thân (người dùng
 * 2026-12-26: "chân hơi ngắn"). Tỉ lệ cao chọn để ba Hero cao bằng nhau: đứng yên đỉnh mũ 1,93 m, không tính sừng, mào, gai
 * (người dùng 2026-12-27); Lôi Kích đứng chúi người nên tỉ lệ lớn hơn.
 */
export const HERO_LOOK: Record<HeroId, { scale: [number, number, number]; arm: number; legs: number; /** Màu sáng nhận diện. */ glow: number }> = { guardian: { scale: [1.05, 0.954, 1.05], arm: 1, legs: 1.15, glow: 0xffc34a }, blade: { scale: [0.97, 0.951, 0.97], arm: 1, legs: 1.17, glow: 0x35e6a4 }, thunder: { scale: [1.04, 0.958, 1.04], arm: 1, legs: 1.15, glow: 0xffa126 } };
/** Hiệu ứng biến hình (morph.ts): thời lượng từng loại (giây), số hiệu ứng cùng lúc, số cụm khói, số mảnh. */
export const MORPH = { /** Màu lúc vừa bị nhiễm (xanh độc, khác hẳn ánh sáng Hero). */ infect: 0x7dff5a, seconds: { infect: 1.25, form: 0.9, hero: 1.2 }, pool: 8, puffs: 22, shards: 34 };
/** Đòn Hero: chênh cao tối đa (m). */
export const HERO_REACH_Y = 1.9;

/** Ngưỡng quyết định của bot, chung mọi độ khó (mục 13.2–13.5). */
export const AI = {
  sight: 60, fovCos: 0.42,
  memory: 7, sharedMemory: 3.5,          // giây nhớ chỗ thấy / nghe; tin đồng đội
  pathsPerTick: 3,
  dangerRange: 6.5, crowdRange: 11, crowdCount: 3, escapeRepick: 1.6,
  lowReserve: 0.3, supplyRange: 26,
  heroThink: [0.8, 3.2] as [number, number], heroNeed: 0.55,
  /**
   * Bot khôn hơn (người dùng 2026-12-26), mỗi phần một công tắc để đo riêng: dao kết liễu zombie nháy đỏ, Hero đứng đánh
   * khi chạy cũng không thoát, người leo nóc để thoát, zombie dồn vào một Hero, dùng kỹ năng đúng lúc và leo nhiều lối, người đi nhặt đạn sớm.
   */
  smart: { knife: true as boolean, hero: true as boolean, parkour: true as boolean, pack: true as boolean, supply: true as boolean },
  /** Dao kết liễu: còn huyết thanh thì liều lao ra trong tầm `range` m, đã lao thì đuổi tới `chase` m; hết huyết thanh thì đứng thủ, chỉ chém con đã vào sát `bare` m (người dùng 2026-12-26). Số zombie khoẻ được phép ở gần con mồi khi còn / hết huyết thanh, bán kính tính (m). */
  finisher: { range: 6.5, bare: 2.2, chase: 8, others: 2, bareOthers: 0, crowd: 3.5 },
  /**
   * Hero săn zombie: dưới phần máu `low` mới tính chuyện rút, và chỉ khi zombie gần nhất còn cách hơn `headStart` m (sát rồi thì chạy không kịp).
   * Con chém một đòn là gục được "gần" hơn `kill` m, đang yếu máu thì `heal` m (hạ được thì hồi máu). Từ `guard` con ở sát thì Thủ thế;
   * từ `pack` con quanh `ring` m thì vừa chém vừa lùi để cả đàn ở trước mặt. Lướt tới khi quanh đó không quá `dash` con.
   */
  heroHunt: { low: 0.2, headStart: 4, kill: 3, heal: 6, guard: 2, pack: 3, ring: 4, dash: 5 },
  /** Leo nóc thoát thân: nóc cao hơn chỗ bật chừng này (m) thì vuốt không với tới; tầm tìm (m); phải tới chân bậc trước zombie chừng này (m); điểm an toàn (ngang chỗ cách zombie chừng đó mét, vì vuốt không với tới) và điểm thêm cho bot thích chạy nhảy; chênh cao (m) để coi là zombie đã lên cùng mặt. */
  nest: { height: 1.8, range: 18, lead: 2, safe: 25, bonus: 9, level: 1.2 },
  /** Đàn đánh Hero: mỗi bạn đang đuổi cùng Hero (tối đa `max`) làm Hero đó "gần" hơn `mate` m thay vì tản ra; Hero mất hết máu "gần" hơn `hurt` m. */
  heroFocus: { mate: 2, max: 6, hurt: 10 },
  /** Kỹ năng chạy nhanh: chỉ bật khi tính ra đuổi kịp trong lúc còn hiệu lực (nhân `sure` cho chắc), mục tiêu xa hơn `min` m và trong `max` m. */
  chase: { sure: 0.85, min: 3.5, max: 18 },
  /** Leo bệ: lối nào đã có bạn đang leo thì "xa" thêm chừng này mét mỗi con, để đàn lên từ nhiều phía. */
  climbShare: 9,
  /** Đi nhặt đạn: đạn dự trữ còn dưới phần này thì đi, tầm tìm (m), rời chỗ thủ khi zombie gần nhất cách hơn (m), phạt mỗi zombie chắn đường (m); súng rỗng hoặc đang nạp thì giữ khoảng cách xa hơn mấy lần. */
  /** Bảo kê người đi nhặt đạn: bạn gần nhất trong `range` m, còn hơn phần đạn `ammo`, đi theo cách `keep` m; zombie quanh người đó `guard` m được ưu tiên bắn thêm `focus` m. */
  escort: { range: 16, ammo: 0.5, keep: 5, guard: 9, focus: 8 },
  refill: { low: 0.45, range: 34, calm: 12, block: 14, unarmed: 1.4 },
  /** Còn chừng này giây thì cả đàn bỏ tụ, bỏ hồi máu, cùng xông. */
  lastRush: 40,
  /** Bot người thích chỗ thủ một cửa thêm chừng này điểm (nhân cá tính giữ chỗ). */
  strongBonus: 14,
  /** Bệ cao: zombie tới gần chừng này (m) trên mặt bệ thì người nhảy xuống; số bot cùng leo; giây cho mỗi cú nhảy. */
  /** Bot người rút dao kết liễu zombie nhấp nháy khi gần hơn chừng này (m) và quanh đó không quá chừng này zombie khác. */
  knifeRange: 3.4, knifeCrowd: 1,
  /** Bot chọn chủng xong sau chừng này giây (không nhanh hơn người thật). */
  turnPick: [1.2, 2.8] as [number, number],
  perchBail: 3, perchClimbers: 3, climbSpread: 14, jumpSeconds: 1.8,
  /** Lái cú nhảy: tầm bật (m), đà tối thiểu (m/s, và phần của đà cần), trôi ngang cho phép (m/s), tự nắn thẳng, phanh khi tới, khoảng áp sát thành bục, khoảng dò mép (m); khe ngang tầm rộng hơn `gap` (m) và thấp hơn không quá `level` (m) thì cũng bật nhảy. */
  jumpSteer: { reach: 1.95, run: 2.6, speed: 0.85, drift: 0.7, straighten: 1.2, brake: 5, wall: 1.15, edge: 0.18, gap: 1.7, level: 0.4 },
  /** Dò nóc nhảy tới được (hops.ts): bậc cao nhất, tầm xa, khoảng giữa hai điểm dò, số chặng, số lối mỗi nóc, độ cao tối đa, giây thử, ưu tiên đáp gần đích, tốc độ thử. */
  hop: { rise: 1.12, reach: 3.1, spacing: 1.2, steps: 7, ways: 6, maxY: 5.2, trySeconds: 1.6, landWeight: 6, speeds: [0.8, 1, 1.3] },
  /** Chiến thuật (tactics.ts): giây đổi chỗ khi chạy vòng; bán kính tính "có đồng đội bên cạnh"; tụ đàn (m, giây). */
  /** Chạy lắt léo: còn nhớ bị bắn trong (giây), cách mục tiêu hơn (m), nhịp đổi bên (rad/giây). */
  weave: { memory: 1.2, min: 4, rate: 5.5 },
  roamSeconds: 16, loneRadius: 7, rally: { min: 9, max: 26, radius: 5, wait: 7, again: 15 },
  /** Zombie tụ chừng này con mới xông vào một Hero. */
  heroPack: 4,
  heroLow: 0.35, heroCrowd: 4, heroChase: 26,
  /** Zombie yếu lui về hồi (mục 7): dưới phần máu này, hồi tới chừng này rồi quay lại; tối đa phần đàn cùng lui; không lui khi mục tiêu gần hơn (m) hoặc vòng còn ít hơn (giây). */
  mend: { below: 0.3, until: 0.65, share: 0.34, near: 4, time: 12, search: 24 },
  /** Giây chờ đàn chịu đợt bắn đầu trước khi con thứ hai bật khiên. */
  shieldStagger: 2.5,
  /** Ném: sai số (m), tầm gần nhất / xa nhất (m), số góc thử. */
  lob: { err: 0.7, min: 4, max: 18, good: 0.5 },
  /** Đón đầu: đã có chừng này bạn cùng đuổi, mục tiêu còn cách hơn (m), xét lại sau (giây), hướng chạy nhanh hơn (m/s) mới đoán. */
  cut: { hunters: 2, min: 9, again: 5, speed: 2 },
  /** Bị bắn lùi: chừng này giây không tới gần thêm (m) thì đổi nhánh. */
  stall: { seconds: 3.5, gain: 1.5, min: 7 },
  /** Người bị dấu ký sinh: không ai trong tầm này (m) thì chạy lại chỗ đồng đội gần nhất; cứu bạn trong tầm (m), trừ khi zombie gần hơn (m). */
  rescue: { mate: 14, range: 26, busy: 4.5 },
  /** Chọn Hero: trừ điểm mỗi Hero cùng loại đã có, cộng cho Lôi Kích khi còn Quái Trùm, độ ngẫu nhiên. Hộ Vệ không đuổi xa đồng đội quá (m). */
  heroPick: { taken: 0.7, boss: 0.3, jitter: 0.6 }, guardLeash: 12,
  /** Người né quả sắp nổ khi trong chừng này lần bán kính. */
  fleeBlast: 1.25,
} as const;

// ───────── Quay lại V4 theo trận ─────────

type Patch<T> = { [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? Patch<T[K]> : T[K] };
const heroV4 = (dmg: number, hits: number[], interval: number, range: number, arc: number): HeroHit => ({ dmg, hits, interval, range, arc, max: 99 });
/** Các số của V4 khác V4.1.1. Đủ để chạy lại đúng luật cũ: điểm, Hero, kỹ năng, hòm đạn. */
export const V4 = {
  INFECTION: { heroDeath: 'infect', heroShareLock: false, bossSight: false, gunVsZombie: 1.7, pickedLevel: 1 },
  KNOCKBACK: { perDamage: 0.03, maxPerHit: 2, heroMul: 2.2, slow: 0.4, windowCap: 1e9, resistAll: true },
  CHASE: { tiers: [{ min: 0, gun: 1, push: 1, floor: 0 }], floor: 0, cap: 99 },
  REGEN: { hp: 0 },
  ZOMBIES: {
    boss: { skill: 'Cuồng nộ', tip: 'Chạy nhanh thêm 25%, bớt bị đẩy lùi 50% trong 5 giây', kind: 'rage', cooldown: 25, duration: 5, mods: { speed: 1.25, gun: 1, melee: 1, push: 0.5 } },
    mutant: { hp: 4500, skill: 'Bứt tốc', tip: 'Chạy nhanh thêm 35% trong 4 giây', cooldown: 18, mods: { speed: 1.35 } },
    armored: { hp: 6500, skill: 'Hoá giáp', tip: 'Nhận ít hơn 40% sát thương trong 4 giây', kind: 'shell', cooldown: 22, mods: { speed: 1, gun: 0.6, melee: 0.6, nade: 0.6, push: 0.6 } },
    shade: { hp: 3500, skill: 'Ẩn mình', tip: 'Gần như tàng hình 5 giây, lộ ra khi tấn công', cooldown: 22 },
    healer: { hp: 4000, skill: 'Tái sinh', tip: 'Hồi 15% máu cho mình và quái vật quanh 8 m', kind: 'heal', cooldown: 25, duration: 0.6 },
    mist: { hp: 4000, skill: 'Phun sương', tip: 'Tạo màn sương che tầm nhìn 5 giây, sương không lây nhiễm', cooldown: 25 },
    ape: { hp: 3800, skill: 'Đại nhảy', tip: 'Một cú nhảy vọt lên cao và ra trước', kind: 'leap', cooldown: 18, duration: 1.2 },
    frenzy: { hp: 5000, skill: 'Lì đòn', tip: 'Bớt bị đẩy lùi 60% trong 3 giây', kind: 'grit', cooldown: 20, duration: 3, mods: { push: 0.4 } },
  },
  SKILL: { shadeOpacity: 0.12, shadeReveal: 0, shadeJump: 1, smokeReach: 0, smokeRadius: 3.6 },
  CLAW: {
    light: { range: 1.75, hits: [0.16], interval: 0.85, dmg: 250 }, heavy: { range: 2.05, hits: [0.3], interval: 1.35, dmg: 250 },
    bossLight: { range: 2.05, hits: [0.16], interval: 1, dmg: 400 }, bossHeavy: { range: 2.35, hits: [0.3], interval: 1.35, dmg: 400 }, edge: false, pad: 0.15, arc: 36,
  },
  HEROES: {
    guardian: { hp: 2500, light: heroV4(650, [0.14], 0.8, 2.6, 38), heavy: heroV4(1400, [0.34], 1.6, 2.9, 30),
      e: { ...heroV4(1800, [0.14], 0.34, 3.6, 110), name: 'Chém quét', tip: 'Quét mọi quái vật quanh mình, 1.800 sát thương', cooldown: 18 }, q: { name: 'Thế thủ', tip: 'Nhận ít hơn 40% sát thương trong 4 giây', cooldown: 25, takenMul: 0.6 } },
    blade: { hp: 2500, light: heroV4(420, [0.14], 0.45, 2.2, 34), heavy: heroV4(950, [0.34], 1, 2.4, 30),
      e: { ...heroV4(400, [0.14, 0.26, 0.38, 0.5], 0.82, 2.9, 60), name: 'Liên hoàn', tip: 'Bốn nhát liên tiếp, tổng 1.600 sát thương', cooldown: 16 }, q: { name: 'Lướt', tip: 'Lướt nhanh về hướng đang đi', cooldown: 12, duration: 0.28, dashSpeed: 17 } },
  },
  HERO_LIST: ['guardian', 'blade'] as HeroId[],
  HERO_HEAL: { normal: 0, boss: 0 },
  HERO_WINDOW: { seconds: 1e9 },   // tới hết vòng
  SCORE: { damagePer: 0, gunKill: 1, knifeKill: 3, heroKill: 3, heroBossKill: 3, infect: 3, heroDown: 3, surviveWin: 0, zombieWin: 3, survive: 5, humanWin: 3, assist: 1 },
  SUPPLY: { at: [30, 60, 90, 120, 150], perWave: 3, clustered: false, warn: 0, nearest: 99 },
} satisfies {
  INFECTION: Patch<{ heroDeath: string; heroShareLock: boolean; bossSight: boolean; gunVsZombie: number; pickedLevel: number }>; KNOCKBACK: Patch<typeof KNOCKBACK>; CHASE: Patch<typeof CHASE>; REGEN: Patch<typeof REGEN>; ZOMBIES: Patch<typeof ZOMBIES>; SKILL: Patch<typeof SKILL>;
  CLAW: Patch<typeof CLAW>; HEROES: Patch<typeof HEROES>; HERO_LIST: HeroId[]; HERO_HEAL: Patch<typeof HERO_HEAL>; HERO_WINDOW: Patch<typeof HERO_WINDOW>; SCORE: Patch<typeof SCORE>; SUPPLY: Patch<typeof SUPPLY>;
};

const LIVE: Record<keyof typeof V4, object> = { INFECTION, KNOCKBACK, CHASE, REGEN, ZOMBIES, SKILL, CLAW, HEROES, HERO_LIST, HERO_HEAL, HERO_WINDOW, SCORE, SUPPLY };
const BASE = structuredClone(LIVE);
/** Chép `from` vào `to` tại chỗ; mảng thay nguyên. `exact`: bỏ khoá thừa để trả về đúng bản gốc. */
function merge(to: any, from: any, exact: boolean) {
  if (Array.isArray(from)) { to.splice(0, to.length, ...structuredClone(from)); return; }
  if (exact) for (const k of Object.keys(to)) if (!(k in from)) delete to[k];
  for (const [k, v] of Object.entries(from)) {
    if (v && typeof v === 'object' && to[k] && typeof to[k] === 'object' && Array.isArray(v) === Array.isArray(to[k])) merge(to[k], v, exact);
    else to[k] = structuredClone(v);
  }
}
let version: InfVersion = '4.1.1';
/** Bản luật của trận đang chơi. */
export const infectionVersion = () => version;
/** Đặt bản luật cho trận sắp dựng; máy khách nhận bản của chủ phòng. Không đụng dữ liệu lưu của người chơi. */
export function setInfectionVersion(v: InfVersion) {
  if (v === version) return;
  version = v;
  merge(LIVE, BASE, true);
  if (v === '4') merge(LIVE, V4, false);
}
/** Bản luật người chơi muốn dùng: địa chỉ trang `?daidich=4`, hoặc localStorage 'diemNong.daiDich' = '4'. Mặc định 4.1.1. */
export function preferredInfectionVersion(): InfVersion {
  try { return (new URLSearchParams(location.search).get('daidich') ?? localStorage.getItem('diemNong.daiDich')) === '4' ? '4' : '4.1.1'; } catch { return '4.1.1'; }
}

// ───────── Cân bằng V4.2 (Diem_Nong_Dai_Dich_V4_2_Can_Bang.md): mỗi mục một cờ, tắt hết là luật V4.1.1 ─────────

export const BALANCE_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12', 'M13'] as const;
export type BalanceId = (typeof BALANCE_IDS)[number];
/** Cờ bật sẵn. Đổi theo số đo, xem production/qa/dai-dich-v4-2.md. */
export const BALANCE_DEFAULT: readonly BalanceId[] = ['M1', 'M2', 'M4', 'M9', 'M12'];
/** Số của từng mục (mục 4, 5 của file V4.2). M1 không có số riêng: trần đẩy × phần lực đẩy còn nhận. */
export const V42 = {
  /** Sàn tốc độ zombie trong pha Hero; Lưỡi Kiếm lúc thường / sau khi chém trúng (× V), kéo dài (giây). */
  M2: { floor: 1.05, blade: 1.05, bladeHit: 1.15, seconds: 3 },
  /** Mỗi Hero mất tối đa chừng này máu vì zombie thường trong mọi khoảng `window` giây, tính trước Thủ thế. */
  M3: { cap: 2400, window: 1 },
  M4: { mutant: 3, armored: 3, shade: 3, healer: 2, mist: 2, ape: 3, frenzy: 3 } as Record<ZombieId, number>,
  M5: { none: 3, normal: 5, swarm: 7, swarmCount: 10 },
  M6: { after: 45, mul: 0.7 },
  M7: { max: 75 },
  M8: { count: 1, hp: 1.25 },
  M9: { lock: 1.2 },
  M10: { at: [0, 1, 3, 5], hp: [1, 1.2, 1.4, 1.6], bossHp: [1, 1.1, 1.2, 1.3] },
  M11: { infect: 4, serum: 1, heroDown: 5, zombieWin: 3 },
  M12: { bonus: 2 },
  M13: { refill: 0.6 },
};
let balance: ReadonlySet<BalanceId> = new Set(BALANCE_DEFAULT);
/** Cờ đang có hiệu lực? Luật V4 cũ thì mọi cờ đều tắt. */
export const flag = (id: BalanceId) => version !== '4' && balance.has(id);
/** Đặt cờ cho trận sắp dựng (máy khách nhận của chủ phòng). Mã lạ bị bỏ qua. */
export function setBalance(ids: readonly string[]) { balance = new Set(BALANCE_IDS.filter((x) => ids.includes(x))); }
/** Các cờ đang bật, để gửi mạng và ghi báo cáo. */
export const balanceFlags = () => BALANCE_IDS.filter((x) => balance.has(x));
/** Cờ người chơi muốn: `?canbang=M1,M4` hoặc localStorage 'diemNong.canBang' ('' hay 'tat' = tắt hết). Không đặt thì dùng {@link BALANCE_DEFAULT}. */
export function preferredBalance(): readonly string[] {
  try { return (new URLSearchParams(location.search).get('canbang') ?? localStorage.getItem('diemNong.canBang'))?.toUpperCase().split(/[\s,]+/) ?? BALANCE_DEFAULT; } catch { return BALANCE_DEFAULT; }
}
/** Mốc tiến hoá và hệ số máu đang dùng. */
export const evolution = () => (flag('M10') ? V42.M10 : EVOLUTION);
/** Tốc độ chạy của Hero (× V); `hit`: Lưỡi Kiếm vừa chém trúng. */
export const heroSpeed = (id: HeroId, hit = false) => (id === 'blade' && flag('M2') ? (hit ? V42.M2.bladeHit : V42.M2.blade) : HEROES[id].speedMul);

/** Bấm một loại lựu trong cửa hàng: thêm một quả; đã đủ số của loại đó thì bỏ hết loại đó. Quá số quả mang được thì quả khác loại chọn trước nhất bị thay. */
export function pickGrenade(list: readonly GrenadeId[], id: GrenadeId): GrenadeId[] {
  if (list.filter((x) => x === id).length >= INFECTION.grenadePerType) return list.filter((x) => x !== id);
  const out = [...list, id];
  if (out.length > INFECTION.grenadeSlots) out.splice(Math.max(0, out.findIndex((x) => x !== id)), 1);
  return out;
}
