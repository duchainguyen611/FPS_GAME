import type { WeaponDef, WeaponId } from '../weapons';
import ENEMIES from './data/enemies.json';
import ZOD from './data/zodiac.json';
import { BODIES } from './species/bodies';
import { BOSS_IDS, type BossKind, type Role } from './zodiac';

/**
 * Số liệu chế độ Vượt ải 2.3 (KheVong_23.md, So_Quai.md): boss, quái, quà đọc từ data/*.json;
 * phần dưới là các số đặc tả ghi bằng chữ gom về một chỗ để chỉnh.
 */
export type { BossKind } from './zodiac';
export type Tier = 'de' | 'thuong' | 'kho';
/** Hệ số của địch theo độ khó: hp máu chung; mob nhân thêm cho máu lính thường (không tính Hộ vệ); dmg sát thương; pace giây nghỉ giữa hai đòn (nhỏ = dồn dập hơn), không rút thời gian báo đòn; grit sát thương cần để ngắt chiêu quái; crowd số quái được đánh thêm vào một người cùng lúc. Không có vé thử lại: cả đội gục là hết lượt. */
export const TIERS: Record<Tier, { name: string; /** Lời ở sảnh. */ note: string; hp: number; mob: number; dmg: number; pace: number; grit: number; crowd: number }> = {
  de: { name: 'Dễ', note: 'quái yếu, đánh thưa', hp: 0.8, mob: 1.5, dmg: 1.2, pace: 0.5, grit: 2, crowd: 0 },
  thuong: { name: 'Thường', note: 'quái đông, đánh dồn, phải che cho nhau', hp: 1, mob: 2, dmg: 2.2, pace: 0.22, grit: 6, crowd: 3 },
  kho: { name: 'Khó', note: 'quái lì, đòn đau, dễ thua', hp: 1.2, mob: 1.65, dmg: 2.5, pace: 0.2, grit: 6, crowd: 3 },
};
export const isTier = (v: unknown): v is Tier => v === 'de' || v === 'thuong' || v === 'kho';
/** Độ khó bot của sảnh → bậc của chế độ. */
export const tierOf = (d: string): Tier => (d === 'easy' ? 'de' : d === 'normal' ? 'thuong' : 'kho');
/** Khối thân dùng để va chạm và hỏi chỗ trống, chung cho người và quái (m). */
export const BODY = { radius: 0.4, height: 1.7 };

export const RULES = {
  slots: 5, bleed: 25, revive: 3, reviveHp: 60, reviveRange: 2, reviveGuard: 2, crawl: 0.22,
  /** Nhịp của một tầng (giây): chuẩn bị, nghỉ giữa hiệp, trạm trước boss, boss gục, điềm báo, chọn quà, hạn đi sang sân kế, đoạn kết. */
  ready: 20, waveGap: 8, station: 20, slain: 5, hint: 5, gift: 25, march: 75, outro: 9, /** Tầng 2 trở đi vào sân là đánh sau chừng này giây. */ arrive: 8, /** Nạp lại lượt đã lưu: đóng băng cho cả đội nhìn. */ thaw: 3,
  fallDamage: 30, fallY: -1.5, emptySession: 90, useRange: 2.2,
  medkit: { time: 1.5, heal: 55, range: 2 }, grenades: 2, nade: { damage: 360, radius: 4 },
  /** Mỗi lần tiếp đạn là đầy cả kho lẫn băng đang lắp, mỗi người mỗi phút một lần (người dùng 2026-12-27). Thùng của Hộ vệ rơi ra cũng đầy như vậy. */
  ammo: { primary: 6, secondary: 4, hold: 1, cooldown: 60, dryWait: 5, dryEvery: 20, drop: { secs: 20 } },
  score: { perDamage: 100, rescue: 30, objective: 20, stage: 100 },
  slow: { mul: 0.85, seconds: 2 }, /** Lực hãm chân trên băng của Mùi so với sàn thường. */ ice: 0.6, idleMob: 25,
  /** Đòn boss: trần theo máu tối đa mỗi lượt chiêu, giây miễn sát thương và miễn khống chế sau khi trúng. Đòn quái: trần mỗi đòn, trần tổng mỗi giây. */
  guard: { bossCap: 0.55, after: 1, cc: 2, mobCap: 0.25, mobPerSecond: 0.3 },
  /**
   * Quái ra đời trong hang rồi lao ra (người dùng 2026-12-26). rush: tốc độ chạy trong hang ít nhất (m/s); gap: khe giữa hai con lúc xếp hàng (m);
   * exit: vào sân bao xa thì mới săn người và ra đòn (m); grace: giây nghỉ trước đòn đầu; giveUp: ở trong hang quá chừng này giây thì đổi hang;
   * near: người cách miệng hang bao xa thì điểm đứng coi như lọt vào hang (m).
   */
  lair: { rush: 4, gap: 0.3, exit: 1, grace: 0.8, giveUp: 6, near: 0.6 },
  /** Sinh quái (So_Quai.md): báo cửa, cách người, cỡ nhóm, khoảng cách nhóm, đợt trong trận boss, còn một người đứng. */
  spawn: { warn: 1.5, away: 6, group: 3, every: 3.5, phaseDelay: 5, soloCap: 3, railCap: 8, bossCap: 6 },
  /** Hộ vệ: ra ở hiệp mấy, sau bao nhiêu mạng; máu theo boss; chạm phần máu này thì rút. */
  elite: { wave: 3, kills: 8, hp: 0.05, retreat: 0.6, leave: 1 },
  /** Đánh thường khi áp sát: [sát thương, chu kỳ, báo]. */
  melee: { small: [7, 2.2, 0.8], mid: [12, 2.5, 1], elite: [16, 2, 0.8], reach: 1.6 } as Record<'small' | 'mid' | 'elite', readonly [number, number, number]> & { reach: number },
  /** Choáng khi bị ngắt chiêu; nghỉ ít nhất sau một đòn. */ stun: { small: 1, mid: 1.8, elite: 3 }, mobRest: 0.7,
  /**
   * Địch mạnh lên theo sức đội (người dùng 2026-12-28: giữ sức mạnh qua các ải nên quái phải tương xứng). Ải 1 giữ nguyên số gốc.
   * Theo số món trung bình mỗi người: mobHp, bossHp cho mỗi món công; dmg cho mỗi món thủ (`half`: món khắc chế một boss tính bấy nhiêu món thủ).
   * Theo mỗi ải đã qua: hit sát thương; speed tốc độ chạy; mobCap, mobPerSecond, bossCap nới trần sát thương.
   * Cứ bấy nhiêu ải thêm một: more con mỗi hiệp; cap con cùng sống; adds lính mỗi pha boss.
   */
  foe: { mobHp: 0.02, bossHp: 0.02, dmg: 0.02, half: 0.5, hit: 0.01, speed: 0.006, mobCap: 0.004, mobPerSecond: 0.005, bossCap: 0.005, more: 4, cap: 6, adds: 6 },
  ping: 8, reaction: 0.75, margin: 0.2, walk: 3.6,
} as const;

/** Nhiệm vụ của hiệp (KheVong_23.md, Maps.md): giữ F ở W1, W2; đứng giữ W3; bảo vệ W3; dọn sân rồi mở chốt W3. Dậu: đẩy toa. */
export const TASKS = { hold: 1.5, circle: { radius: 3, seconds: 20 }, guard: { radius: 4, seconds: 15 }, cart: { speed: 2, escort: 4, steps: [30, 60, 90] } } as const;

/** Ba mốc nhiệm vụ của sân đánh hiệp (toạ độ sân) và tên việc của ba hiệp đầu. Dậu đánh hiệp trên đường ray treo nên không có mốc. */
export const SPOTS: Record<BossKind, { at: [[number, number], [number, number], [number, number]]; jobs: [string, string, string] }> = {
  ty_rat: { at: [[14, 22], [38, 22], [26, 22]], jobs: ['Hạ cổng đá phía tây', 'Đánh thức bia hồn', 'Giữ đàn tế giữa sân'] },
  suu: { at: [[16, 24], [40, 24], [28, 24]], jobs: ['Bật lò tây', 'Nạp lò đông', 'Cố thủ trước đền'] },
  dan: { at: [[14, 26], [38, 26], [26, 26]], jobs: ['Nối lưới điện', 'Thắp đèn săn', 'Giữ điện thờ hổ'] },
  mao: { at: [[23, 31], [33, 31], [28, 22]], jobs: ['Đánh thức chuông', 'Rọi gương', 'Giữ cầu trăng'] },
  hac_long_dia_tam: { at: [[14, 24], [50, 24], [32, 18]], jobs: ['Cấp điện tời trái', 'Cấp điện tời phải', 'Hiệu chuẩn gương'] },
  ti_snake: { at: [[8, 19], [42, 19], [25, 22]], jobs: ['Mở van trái', 'Rút nước bên phải', 'Giữ đảo giữa'] },
  ngo: { at: [[20, 24], [44, 24], [32, 24]], jobs: ['Đổi ghi ray', 'Mở phanh', 'Giữ tâm đường đua'] },
  mui: { at: [[14, 24], [38, 24], [26, 24]], jobs: ['Rã băng phía tây', 'Khởi động sưởi', 'Giữ khu quạt'] },
  than: { at: [[12, 18], [36, 18], [24, 18]], jobs: ['Bật cầu dao trái', 'Bật cầu dao phải', 'Giữ vòng cân'] },
  dau: { at: [[0, 0], [0, 0], [0, 0]], jobs: ['Đẩy toa tới mốc 30 m', 'Đẩy toa tới mốc 60 m', 'Đẩy toa tới mốc 90 m'] },
  tuat: { at: [[16, 24], [40, 24], [28, 24]], jobs: ['Nối đất', 'Đổi cực', 'Giữ giao điểm'] },
  thiet_giac: { at: [[17, 23], [41, 23], [29, 23]], jobs: ['Dọn ray phía tây', 'Bật nguồn nam', 'Thử phanh giữa sân'] },
};

export type MobKind = string;
type Size = 'small' | 'mid' | 'elite';
export interface MobSpec { id: MobKind; boss: BossKind; role: Role; size: Size; name: string; skill: string; look: string; hp: number; speed: number; warn: number; cool: number; dmg: number; range: number; breakHP: number; fly: number; height: number; radius: number; turn: number; tip: string }
interface RawMob { speciesId: string; role: string; name: string; look: string; skill: string; baseHP: number | null; speedMps: number; warningS: number; cooldownS: number; damage: number; rangeM: number; counter: string; breakHP: number; flight: boolean }
/** 60 loài quái theo mã `<boss>_<vai>`. */
export const MOBS: Record<MobKind, MobSpec> = Object.fromEntries(BOSS_IDS.flatMap((boss) => (ENEMIES.families as Record<string, RawMob[]>)[boss].map((m) => {
  const b = BODIES[m.speciesId], size: Size = m.role === 'E' ? 'elite' : m.role[0] === 'V' ? 'mid' : 'small';
  return [m.speciesId, { id: m.speciesId, boss, role: m.role as Role, size, name: m.name, skill: m.skill, look: m.look, hp: m.baseHP ?? 0, speed: m.speedMps, warn: m.warningS, cool: m.cooldownS, dmg: m.damage, range: m.rangeM, breakHP: m.breakHP, fly: b.fly ?? 0, height: b.height, radius: b.radius, turn: size === 'small' ? 8 : size === 'mid' ? 4.5 : 4, tip: m.counter }];
})));
export const MOB_KINDS = Object.keys(MOBS);
export const squad = (boss: BossKind, role: Role): MobKind => `${boss}_${role.toLowerCase()}`;

/** Lời của 12 boss. `sign`: con giáp; `name`: tên riêng. */
export interface BossSpec { sign: string; name: string; hint: string; death: string; yard: string; thresholds: readonly number[]; expose: readonly number[]; phases: { attack: string; warn: number; dmg: number; cue: string; unlock: string; spot: string; second: { key: string; name: string; warn: number; dmg: number; cue: string; tip: string } }[] }
export const BOSSES: Record<BossKind, BossSpec> = Object.fromEntries(ZOD.bosses.map((b) => {
  const [sign, name] = b.name.split(' · ');
  return [b.id, { sign, name, hint: b.hint, death: b.death, yard: b.mapName, thresholds: ZOD.thresholds, expose: ZOD.exposure, phases: b.phases.map((p) => ({ attack: p.attack, warn: p.warningSeconds, dmg: p.damage, cue: p.cue, unlock: p.unlock, spot: p.weakSpot, second: { key: p.secondary.key, name: p.secondary.name, warn: p.secondary.warningSeconds, dmg: p.secondary.damage, cue: p.secondary.cue, tip: p.secondary.counter } })) } satisfies BossSpec];
})) as unknown as Record<BossKind, BossSpec>;
/** Luật chung của trận boss (KheVong_23.md mục 6). */
export const BOSS_RULES = {
  ready: 3, shift: 2, rest: 2.5, wait: 0.5, /** Đạo cụ sẵn trước báo chiêu. */ prep: 5, /** Giây làm nốt bước sau. */ solve: 10, /** Hụt bấy nhiêu lần liền thì vẽ tuyến dẫn và thêm giây. */ misses: 2, help: 3,
  /** Sát thương vào điểm yếu lúc lộ, và chỗ khác trong lúc đó. */ spot: [2, 2.25, 2.5], dull: 0.55, phaseDmg: ZOD.phaseDamageMultiplier, lockHp: 150,
  use: 1.5, winch: { hold: 2, latch: 12, solo: 18 }, soloWarn: { hac_long_dia_tam: 14, dau: 12 } as Partial<Record<BossKind, number>>, walk: 4.2, rush: 14, turn: 2.2, armour: 0.85,
  /** Không chọn được chiêu nào trong chừng này giây thì đánh phụ. */ stall: 5, spare: { X: { warn: 1.8, dmg: 18 }, Y: { warn: 2, dmg: 18 } },
} as const;

const REF_DPS = 200;
/** Bộ súng mặc định và danh mục kho vũ khí (chỉ súng có trong game). */
export const LOADOUT = { primary: 'ak47' as WeaponId, secondary: 'usp_s' as WeaponId };
/** Sát thương bền (đạn/giây đã tính nạp) nhắm tới theo loại súng: súng trường tham chiếu 200 (mục 04). Chỉ dùng trong chế độ này. */
const TARGET_DPS: Partial<Record<WeaponDef['kind'], number>> = { rifle: REF_DPS, smg: 190, shotgun: 200, sniper: 190, pistol: 110, knife: 110 };
const memo = new Map<string, number>();
/** Hệ số PvE của một khẩu: kéo sát thương bền về mức nhắm tới, không sửa sát thương của game. */
export function pveMul(def: WeaponDef): number {
  let m = memo.get(def.id);
  if (m === undefined) {
    const target = TARGET_DPS[def.kind] ?? REF_DPS, shot = def.damage * (def.pellets ?? 1), gun = def.mag > 0 && def.reloadTime > 0;
    const reload = def.shellReload ? def.reloadTime * def.mag : def.reloadTime;
    const dps = gun ? (shot * def.mag) / ((def.mag * 60) / def.rpm + reload) : (shot * def.rpm) / 60;
    memo.set(def.id, m = Math.min(4, Math.max(0.6, target / Math.max(1, dps))));
  }
  return m;
}

/** Bốn bot: tên, vai, súng (mục 6, AI đồng đội). Người thứ năm chỉ có ở chế độ kiểm thử 5 bot. */
export type BotRole = 'front' | 'medic' | 'tech' | 'gunner';
export const BOTS: { name: string; role: BotRole; label: string; gun: WeaponId }[] = [
  { name: 'Sơn', role: 'front', label: 'Tiền tuyến', gun: 'm4a4' as WeaponId },
  { name: 'Bình', role: 'medic', label: 'Cứu hộ', gun: 'ak47' as WeaponId },
  { name: 'Khải', role: 'tech', label: 'Kỹ thuật', gun: 'ak47' as WeaponId },
  { name: 'Duy', role: 'gunner', label: 'Hỏa lực', gun: 'ak47' as WeaponId },
  { name: 'Hải', role: 'gunner', label: 'Hỏa lực', gun: 'ak47' as WeaponId },
];

/** Tên đòn và cách né hiện khi trúng đòn / ở màn thua. Nguồn đòn: mã quái, hoặc `<boss>:<chiêu>`. */
export function dodge(src: string): { name: string; tip: string } | null {
  if (src === 'fall') return { name: 'Rơi khỏi sàn', tip: 'Tránh khe hở cạnh ray và miệng giếng.' };
  if (MOBS[src]) return { name: MOBS[src].skill, tip: MOBS[src].tip };
  const [id, a] = src.split(':'), b = BOSSES[id as BossKind];
  if (!b) return null;
  if (a === 'X') return { name: 'Đòn quật gần', tip: 'Lùi khỏi hình quạt trước mặt.' };
  if (a === 'Y') return { name: 'Ném quặng', tip: 'Rời vòng tròn trước khi đá rơi.' };
  const p = b.phases.find((x, i) => a === 'ABC'[i] || a === x.second.key)!;
  return p.second.key === a ? { name: p.second.name, tip: p.second.tip } : { name: p.attack, tip: p.cue };
}
export const roundHalfUp = (v: number) => Math.floor(v + 0.5);
