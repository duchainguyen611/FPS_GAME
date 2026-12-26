import type { WeaponDef, WeaponId } from '../weapons';
import BAL from './balance.json';
import ACT from './bossActions.json';

/**
 * Số liệu chế độ Vực Đá Thức Giấc (Diem_Nong_Vuc_Da_5P.md). HP quái, đợt, boss đọc từ balance.json và bossActions.json
 * của gói đặc tả; phần dưới là các số đặc tả ghi bằng chữ (mục 02–13) gom về một chỗ để chỉnh.
 */
export const BALANCE = BAL;
export type Tier = 'de' | 'thuong' | 'kho';
export const TIERS: Record<Tier, { name: string; hp: number; dmg: number; tickets: number }> = {
  de: { name: 'Dễ', hp: BAL.tiers.de[0], dmg: BAL.tiers.de[1], tickets: BAL.tiers.de[2] },
  thuong: { name: 'Thường', hp: BAL.tiers.thuong[0], dmg: BAL.tiers.thuong[1], tickets: BAL.tiers.thuong[2] },
  kho: { name: 'Khó', hp: BAL.tiers.kho[0], dmg: BAL.tiers.kho[1], tickets: BAL.tiers.kho[2] },
};
/**
 * Nhịp ép của từng mức: khoảng cách giữa hai nhóm quái, số quái cùng sống cộng thêm (ải 1..5),
 * hệ số thời gian giữa hai đòn của quái thường, hệ số hồi chiêu của boss (vẫn nghỉ ít nhất 2 giây giữa hai đòn).
 * Dễ bù máu và sát thương thấp, ba vé bằng nhịp dồn hơn Thường: để cùng nhịp với Thường thì đội bot thắng 100 %.
 * Chỉnh bằng vuc-da-sim.mjs cho tỷ lệ thắng vào khoảng mục 11; không đổi máu, sát thương, vé, tổng số quái hay thời gian báo đòn.
 */
export interface Pace { intervalS: number; capAdd: number[]; cycleMul: number; bossCoolMul: number }
export const PACE: Record<Tier, Pace> = BAL.pace;
export const isTier = (v: unknown): v is Tier => v === 'de' || v === 'thuong' || v === 'kho';

/** Độ khó bot của sảnh → bậc của chế độ. */
export const tierOf = (d: string): Tier => (d === 'easy' ? 'de' : d === 'normal' ? 'thuong' : 'kho');

export type MobKind = keyof typeof BAL.enemies;
export const MOB_KINDS = Object.keys(BAL.enemies) as MobKind[];
export type BossKind = 'thiet_giac' | 'liem_trieu' | 'hac_long_dia_tam';
export type Machine = 'breaker' | 'valve' | 'cabinet' | 'latch' | 'winch' | 'power';
/** Khối thân dùng để va chạm và hỏi chỗ trống, chung cho người và quái (m). */
export const BODY = { radius: 0.4, height: 1.7 };

export const RULES = {
  slots: BAL.slots, hp: BAL.baseHP, bleed: BAL.bleedSeconds, revive: BAL.reviveSeconds, reviveHp: BAL.reviveHP, reviveRange: 2, reviveGuard: 2,
  crawl: 0.22, ready: BAL.readySeconds, rest: BAL.interStageSeconds, gather: 10, waveGap: 5, retry: 5, outro: 6, /** Phim boss giữa trận gục xuống (người dùng 2026-12-26). */ slain: 5,
  fallDamage: 30, fallY: -1.5, bigHit: 40, bigGuard: 0.75, emptySession: 90, useRange: 2.2,
  medkit: { time: 1.5, heal: 55, range: 2 }, grenades: 2,
  nade: { damage: 360, radius: 4 },
  /** share 1: mỗi lần lấy đầy kho. Đặc tả để 0,5 với hai thùng một ải; người dùng 2026-12-26 chốt một thùng một ải nên một lượt bằng hai lượt cũ. */
  ammo: { primary: 6, secondary: 4, hold: 1, share: 1, cooldown: 35, dryWait: 5, dryEvery: 20 },
  score: { perDamage: 100, rescue: 30, objective: 20, stage: 100 },
  hold: { breaker: 2, power: 2, valve: 3, cabinet: 1.5, latch: 2, winch: BAL.winch.holdSeconds } as Record<Machine, number>,
  circle: { radius: 5, seconds: 20 }, cart: { speed: 2, escort: 5, block: 4, steps: [30, 60, 90] },
  slow: { mul: 0.8, seconds: 3 }, pullImmune: 4, idleMob: 25,
  /** Quái nhỏ cùng ra đòn vào một người: tối đa `max` con trong `window` giây. */
  commit: { max: 2, window: 0.6 },
  /**
   * Quái ra đời trong hang rồi lao ra (người dùng 2026-12-26). rush: tốc độ chạy trong hang ít nhất (m/s); gap: khe giữa hai con lúc xếp hàng (m);
   * exit: vào sân bao xa thì mới săn người và ra đòn (m); grace: giây nghỉ trước đòn đầu; giveUp: ở trong hang quá chừng này giây thì đổi hang;
   * near: người cách miệng hang bao xa thì điểm đứng coi như lọt vào hang (m); stoop: con cao hơn trần chừa lại chừng này (m) khi khom.
   */
  lair: { rush: 4, gap: 0.3, exit: 1, grace: 0.8, giveUp: 6, near: 0.6, stoop: 0.25 },
  ping: 8, reaction: 0.55, margin: 0.2, walk: 3.6,
} as const;

export type UpKind = 'fire' | 'life' | 'supply' | 'rescue';
export const UPGRADES: Record<UpKind, { name: string; text: string; step: number; step2?: number }> = {
  life: { name: 'Sinh tồn', text: '+20 máu tối đa', step: 20 },
  fire: { name: 'Hỏa lực', text: '+10% sát thương súng', step: 0.1 },
  supply: { name: 'Hậu cần', text: '+25% đạn dự trữ', step: 0.25 },
  rescue: { name: 'Cứu hộ', text: 'Cứu nhanh hơn 0,5 giây, đồng đội dậy thêm 10 máu', step: 0.5, step2: 10 },
};
/** Thứ tự lấy khi không chọn (mục 03). */
export const UP_ORDER: UpKind[] = ['life', 'fire', 'supply', 'rescue'];
export const UP_MAX = 2;

/** Dáng, đòn và vùng trúng đạn của bảy loại quái (mục 04). */
export interface MobSpec {
  name: string; code: string; height: number; radius: number; elite?: boolean; big?: boolean;
  wind: number; reach: number; turn: number;
}
export const MOBS: Record<MobKind, MobSpec> = {
  bat_nhay: { name: 'Bật Nhảy', code: 'N', height: 0.75, radius: 0.38, wind: 0.55, reach: 4, turn: 9 },
  tho_lo: { name: 'Thợ Lò', code: 'T', height: 1.8, radius: 0.42, wind: 0.7, reach: 1.8, turn: 6 },
  phun_bun: { name: 'Phun Bùn', code: 'P', height: 1.5, radius: 0.5, wind: 1, reach: 18, turn: 5 },
  keo_cap: { name: 'Kéo Cáp', code: 'K', height: 2.2, radius: 0.5, wind: 1.2, reach: 12, turn: 5 },
  mai_da: { name: 'Mai Đá', code: 'M', height: 3.2, radius: 0.9, big: true, wind: 1.2, reach: 3, turn: 1.1 },
  be_tru: { name: 'Bẻ Trụ', code: 'B', height: 4, radius: 0.95, big: true, elite: true, wind: 1.5, reach: 4, turn: 2.2 },
  goi_bay: { name: 'Gọi Bầy', code: 'G', height: 2.6, radius: 0.6, elite: true, wind: 0.6, reach: 2, turn: 4 },
};
export const MOB_FX = {
  leapTime: 0.35, leapWidth: 1.2, lamp: 1.5, hump: 1.5, mudRadius: 2, pullSpeed: 6, pullMax: 4, ropeHp: 60, cableWidth: 1.4,
  shell: { front: 0.35, side: 1, back: 1.6 }, elbow: { mul: 1.8, seconds: 2 },
  howl: { first: 6, time: 2, every: 14, max: 2, count: 3, interrupt: 180 }, fan: 2.1, gap: 0.6,
} as const;

export const BOSSES: Record<BossKind, { name: string; title: string; stage: number; hp: number; thresholds: number[]; expose: number; height: number;
  /** Phim ra mắt (giây) và bản rút gọn khi đánh lại: đặc tả ghi 4 giây; kéo dài theo yêu cầu có phim cắt cảnh. */ intro: number; again: number }> = {
  thiet_giac: { name: 'Thiết Giác', title: 'Kẻ bẻ đường ray', stage: 2, hp: BAL.bosses[0].hp, thresholds: BAL.bosses[0].thresholdsPct, expose: BAL.bosses[0].exposeSeconds, height: 5, intro: 7.6, again: 2.3 },
  liem_trieu: { name: 'Liêm Triều', title: 'Lưỡi liềm dưới nước', stage: 3, hp: BAL.bosses[1].hp, thresholds: BAL.bosses[1].thresholdsPct, expose: BAL.bosses[1].exposeSeconds, height: 6, intro: 7.4, again: 3.2 },
  hac_long_dia_tam: { name: 'Hắc Long Địa Tâm', title: 'Vua dưới tầng than', stage: 5, hp: BAL.bosses[2].hp, thresholds: BAL.bosses[2].thresholdsPct, expose: BAL.bosses[2].exposeSeconds, height: 25, intro: 9.8, again: 2.8 },
};
export interface AbilitySpec { tracking: number; lockedWarning: number; activeMax: number; damageNormal: number; recovery: number; cooldown: number }
export const abilities = (k: BossKind) => ACT.bosses[k].abilities as Record<string, AbilitySpec>;
export const cycles = (k: BossKind) => ACT.bosses[k].phaseCycles.map((s) => s.split(' '));
export const BOSS_RULES = { ready: 5, wait: 0.5, shift: 2, rest: 2, adds: BAL.bossAddsAliveCap } as const;

export const BOAR = {
  walk: 3, turn: (75 * Math.PI) / 180, rushSpeed: 16, rushWidth: 5, push: 2, tuskArc: 100, tuskRange: 5, railX: [14, 44], railWidth: 3, pillarCooldown: 16, half: 1.6, nose: 3,
  vent: 2, head: 0.35, side: 0.75, bare: 1, rear: 1, adds: 4,
} as const;
export const SHRIMP = {
  walk: 4, slashLen: 16, slashWidth: 4, slashAngle: 0.32, diveRadius: 2.5, diveMax: 2.5, cocoonRadius: 2.5, cocoonHp: 120, cocoonTime: 3, missExpose: 3, dry: 0.5, dryPad: 0.6,
  gill: 1.9, claw: 0.4, body: 0.8, eye: 1.1, adds: [2, 2], reach: 17,
} as const;
export const DRAGON = {
  clawRadius: 4, clawHold: 3, scaleRadius: 2.5, scaleGap: 5, scaleMax: 3, laneWidth: 16, lanes: [11, 32, 53], laneFire: 1, eclipseAt: 1,
  latch: BAL.winch.latchSeconds, latchSolo: 18, retry: BAL.winch.retrySeconds, recharge: 15, core: 2.2, scale: 0.3, joint: 0.8, wrist: 1.4, neck: 1.2, neckAt: 0.1,
  adds: { first: [4, 2], again: 3, wait: 35 }, coreY: 7, shelterReach: 16,
} as const;

/** Bộ súng mặc định và danh mục kho vũ khí (chỉ súng có trong game). */
export const LOADOUT = { primary: 'ak47' as WeaponId, secondary: 'usp_s' as WeaponId };
/** Sát thương bền (đạn/giây đã tính nạp) nhắm tới theo loại súng: súng trường tham chiếu 200 (mục 04). Chỉ dùng trong chế độ này. */
const TARGET_DPS: Partial<Record<WeaponDef['kind'], number>> = { rifle: BAL.referenceDPS, smg: 190, shotgun: 200, sniper: 190, pistol: 110, knife: 110 };
const memo = new Map<string, number>();
/** Hệ số PvE của một khẩu: kéo sát thương bền về mức nhắm tới, không sửa sát thương của game. */
export function pveMul(def: WeaponDef): number {
  let m = memo.get(def.id);
  if (m === undefined) {
    const target = TARGET_DPS[def.kind] ?? BAL.referenceDPS, shot = def.damage * (def.pellets ?? 1), gun = def.mag > 0 && def.reloadTime > 0;
    const reload = def.shellReload ? def.reloadTime * def.mag : def.reloadTime;
    const dps = gun ? (shot * def.mag) / ((def.mag * 60) / def.rpm + reload) : (shot * def.rpm) / 60;
    memo.set(def.id, m = Math.min(4, Math.max(0.6, target / Math.max(1, dps))));
  }
  return m;
}

/** Bốn bot: tên, vai và nâng cấp ưu tiên (mục 09). Người thứ năm chỉ có ở chế độ kiểm thử 5 bot. */
export type BotRole = 'front' | 'medic' | 'tech' | 'gunner';
export const BOTS: { name: string; role: BotRole; label: string; ups: UpKind[]; gun: WeaponId }[] = [
  { name: 'Sơn', role: 'front', label: 'Tiền tuyến', ups: ['life', 'fire', 'life', 'fire'], gun: 'm4a4' as WeaponId },
  { name: 'Bình', role: 'medic', label: 'Cứu hộ', ups: ['rescue', 'life', 'rescue', 'life'], gun: 'ak47' as WeaponId },
  { name: 'Khải', role: 'tech', label: 'Kỹ thuật', ups: ['life', 'supply', 'life', 'supply'], gun: 'ak47' as WeaponId },
  { name: 'Duy', role: 'gunner', label: 'Hỏa lực', ups: ['fire', 'supply', 'fire', 'supply'], gun: 'ak47' as WeaponId },
  { name: 'Hải', role: 'gunner', label: 'Hỏa lực', ups: ['fire', 'life', 'fire', 'life'], gun: 'ak47' as WeaponId },
];

/** Cách né hiện ở màn thua, theo nguồn đòn. */
export const DODGE: Record<string, string> = {
  bat_nhay: 'Lách ngang khi nó co chân lại.', tho_lo: 'Lùi khỏi tầm tay khi nó giơ xẻng.', phun_bun: 'Rời vòng tròn trước khi bùn rơi.', keo_cap: 'Bước ngang hoặc nấp sau tường, bắn đứt dây.',
  mai_da: 'Đi vòng ra sau lưng, nó xoay chậm.', be_tru: 'Chạy ra ngoài vòng tròn 4 m.', goi_bay: 'Bắn vào họng lúc nó hú.',
  rush: 'Khi vệt sọc ngừng xoay, lách sang bên; để trụ hãm nằm trên đường lao.', tusk: 'Lùi ra khỏi hình quạt.', rails: 'Đứng giữa hai dải ray.',
  slash: 'Bước ngang khỏi dải chéo, càng kia chém sau.', dive: 'Rời vòng tròn cuối vệt bọt.', cocoon: 'Rời vòng, nhờ đồng đội bắn vỡ kén.', discharge: 'Ngắt tủ điện đang sáng hoặc chạy lên đảo khô.',
  claw: 'Đi sang bên khỏi vòng móng.', scales: 'Rời vòng tròn trước khi vảy rơi.', breath: 'Sang dải chưa báo hoặc nấp sau bệ đá.', eclipse: 'Nấp sau bệ đá có hình khiên, hoặc kéo đủ hai tời.',
  fall: 'Tránh khe hở cạnh ray và miệng giếng.',
};
export const roundHalfUp = (v: number) => Math.floor(v + 0.5);
