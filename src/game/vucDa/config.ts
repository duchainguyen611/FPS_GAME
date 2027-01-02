import type { WeaponDef, WeaponId } from '../weapons';
import ENEMIES from './data/enemies.json';
import ZOD from './data/zodiac.json';
import type { SideKind, SideLook } from './sideTypes';
import { BODIES } from './species/bodies';
import { BOSS_IDS, type BossKind, type Role } from './zodiac';

/**
 * Số liệu chế độ Vượt ải 2.3 (KheVong_23.md, So_Quai.md): boss, quái, quà đọc từ data/*.json;
 * phần dưới là các số đặc tả ghi bằng chữ gom về một chỗ để chỉnh.
 */
export type { BossKind } from './zodiac';
export type Tier = 'de' | 'thuong' | 'kho';
/** Hệ số của địch theo độ khó: hp máu chung; mob nhân thêm cho máu lính thường (không tính Hộ vệ); dmg sát thương; pace giây nghỉ giữa hai đòn (nhỏ = dồn dập hơn), không rút thời gian báo đòn; grit sát thương cần để ngắt chiêu quái; crowd số quái được đánh thêm vào một người cùng lúc; cap nới trần một đòn của quái và boss, tăng đều từ 0 ở Ải 1 tới đủ số này ở Ải 12 (từ giữa lượt đòn nào cũng chạm trần nên tăng dmg không còn ăn thua); boss nhân thêm cho máu boss và Hộ vệ; blow nới trần một đòn của boss ngay từ Ải 1. Không có vé thử lại: cả đội gục là hết lượt.
 * Đích thắng trọn 12 ải người dùng chốt 2027-01-01: Dễ khoảng 90 %, Thường 60–70 %, Khó 30–40 %; đo bằng `node scripts/vuc-da-sim.mjs <mức> 96 <hạt> ra.json ca-luot`. */
export const TIERS: Record<Tier, { name: string; /** Lời ở sảnh. */ note: string; hp: number; mob: number; dmg: number; pace: number; grit: number; crowd: number; cap: number; boss: number; blow: number; /** Thêm bấy nhiêu quái con mỗi hiệp và mỗi đợt trong trận boss (người dùng 2027-01-02: "dễ cũng nhiều quái con tí nhé"). */ swarm: number }> = {
  de: { name: 'Dễ', note: 'quái đông nhưng yếu, vẫn phải giữ nhau', hp: 0.98, mob: 1.56, dmg: 2.05, pace: 0.235, grit: 4, crowd: 2, cap: 0.16, boss: 0.87, blow: 0.01, swarm: 4 },
  thuong: { name: 'Thường', note: 'quái đông, đánh dồn, phải che cho nhau', hp: 1.14, mob: 2.06, dmg: 2.5, pace: 0.2, grit: 6, crowd: 3, cap: 0.23, boss: 0.97, blow: 0.05, swarm: 0 },
  kho: { name: 'Khó', note: 'quái lì, đòn đau, dễ thua', hp: 1.315, mob: 1.98, dmg: 2.75, pace: 0.19, grit: 6, crowd: 3, cap: 0.28, boss: 1.1, blow: 0.105, swarm: 0 },
};
export const isTier = (v: unknown): v is Tier => v === 'de' || v === 'thuong' || v === 'kho';
/** Độ khó bot của sảnh → bậc của chế độ. */
export const tierOf = (d: string): Tier => (d === 'easy' ? 'de' : d === 'normal' ? 'thuong' : 'kho');
/** Khối thân dùng để va chạm và hỏi chỗ trống, chung cho người và quái (m). */
export const BODY = { radius: 0.4, height: 1.7 };

/** Hệ số sức địch riêng của một ải, xem `RULES.tune`. */
export interface FloorTune { dmg?: number; hp?: number; bossDmg?: number; bossHp?: number; bossCap?: number; mobCap?: number }
export const RULES = {
  slots: 5, bleed: 25, revive: 3, reviveHp: 60, reviveRange: 2, reviveGuard: 2, crawl: 0.22,
  /** Nhịp của một tầng (giây): chuẩn bị, nghỉ giữa hiệp, trạm trước boss, boss gục, điềm báo, chọn quà, hạn đi sang sân kế, đoạn kết. */
  ready: 20, waveGap: 8, station: 20, slain: 5, hint: 5, gift: 25, march: 75, outro: 9, /** Tầng 2 trở đi vào sân là đánh sau chừng này giây. */ arrive: 8, /** Nạp lại lượt đã lưu: đóng băng cho cả đội nhìn. */ thaw: 3,
  /** Giọng Anh đọc lùi mỗi giây ở cuối các đồng hồ này, từ số ghi ở đây về 1 (người dùng 2026-12-30). Trạm trước boss chỉ đọc 10 giây cuối vì đầu trạm có lời dặn; chọn ấn chỉ giục 5 giây cuối. */
  spoken: { prep: 20, gap: 8, station: 10, gift: 5 } as Partial<Record<string, number>>,
  fallDamage: 30, fallY: -1.5, emptySession: 90, useRange: 2.2,
  /** Túi cứu thương (G): chỉ băng cho chính mình (người dùng 2026-12-29). */ medkit: { time: 1.5, heal: 55 }, grenades: 2, nade: { damage: 360, radius: 4, /** Thân boss to: tính khoảng cách từ mặt ngoài. */ boss: 2 },
  /** Mỗi lần tiếp đạn là đầy cả kho lẫn băng đang lắp, mỗi người mỗi phút một lần (người dùng 2026-12-27). Thùng của Hộ vệ rơi ra cũng đầy như vậy. */
  ammo: { primary: 6, secondary: 4, hold: 1, cooldown: 60, dryWait: 5, dryEvery: 20, drop: { secs: 20 } },
  score: { perDamage: 100, rescue: 30, objective: 20, stage: 100 },
  slow: { mul: 0.85, seconds: 2 }, /** Lực hãm chân trên băng của Mùi so với sàn thường. */ ice: 0.6, idleMob: 25,
  /** Đòn boss: trần theo máu tối đa mỗi lượt chiêu, giây miễn sát thương và miễn khống chế sau khi trúng. Đòn quái: trần mỗi đòn, trần tổng mỗi giây. */
  guard: { bossCap: 0.55, after: 1, cc: 2, mobCap: 0.25, mobPerSecond: 0.3, /** Dù nới tới đâu, một đòn (hay một giây quái cắn) cũng không quá chừng này phần máu tối đa. */ boss: 0.74, mob: 0.74 },
  /**
   * Quái ra đời trong hang rồi lao ra (người dùng 2026-12-26). rush: tốc độ chạy trong hang ít nhất (m/s); gap: khe giữa hai con lúc xếp hàng (m);
   * exit: vào sân bao xa thì mới săn người và ra đòn (m); grace: giây nghỉ trước đòn đầu; giveUp: ở trong hang quá chừng này giây thì đổi hang;
   * near: người cách miệng hang bao xa thì điểm đứng coi như lọt vào hang (m).
   */
  lair: { rush: 4, gap: 0.3, exit: 1, grace: 0.8, giveUp: 6, near: 0.6 },
  /** Sinh quái (So_Quai.md): báo cửa, cách người, cỡ nhóm, khoảng cách nhóm, đợt trong trận boss, còn một người đứng. */
  spawn: { warn: 1.5, away: 6, group: 3, every: 3.5, phaseDelay: 5, soloCap: 3, railCap: 8, bossCap: 8, /** Trận boss: hết đợt mà trên sân còn nhiều nhất `thin` con thì sau `refill` giây ra đợt nữa (người dùng 2026-12-31: "ở màn boss quái con ra nhiều"). */ thin: 3, refill: 5,
    /** Quái con gọi ra trong trận boss đông gấp đôi hiệp cũ nên từng con yếu hơn: hệ số máu và sát thương (không tính Hộ vệ). */ weak: { hp: 0.5, dmg: 0.45 } },
  /** Hộ vệ: ra ở hiệp mấy, sau bao nhiêu mạng; máu theo boss; chạm phần máu này thì rút. */
  elite: { wave: 3, kills: 8, hp: 0.05, retreat: 0.6, leave: 1 },
  /** Đánh thường khi áp sát: [sát thương, chu kỳ, báo]. */
  melee: { small: [7, 2.2, 0.8], mid: [12, 2.5, 1], elite: [16, 2, 0.8], reach: 1.6 } as Record<'small' | 'mid' | 'elite', readonly [number, number, number]> & { reach: number },
  /** Choáng khi bị ngắt chiêu; nghỉ ít nhất sau một đòn. */ stun: { small: 1, mid: 1.8, elite: 3 }, mobRest: 0.7,
  /**
   * Địch mạnh lên theo sức đội (người dùng 2026-12-28: giữ sức mạnh qua các ải nên quái phải tương xứng). Ải 1 giữ nguyên số gốc.
   * Theo sức ấn trung bình mỗi người (`might` ở an.ts: bạc 1, vàng 3, kim cương 10 phần trăm): sức công nhân vào máu quái (mobHp) và máu boss (bossHp), sức thủ nhân vào sát thương (dmg).
   * Ba hệ số 4, 5, 6 là số đo bằng bot 2026-12-29: để 1 thì đội thắng 24/24 lượt Thường, các ải cuối ngắn hơn cả ải giữa.
   * Theo mỗi ải đã qua: hit sát thương; speed tốc độ chạy; mobCap, mobPerSecond, bossCap nới trần sát thương.
   * Cứ bấy nhiêu ải thêm một: more con mỗi hiệp; cap con cùng sống; adds lính mỗi pha boss.
   */
  foe: { mobHp: 4, bossHp: 5, dmg: 6, hit: 0.01, speed: 0.006, mobCap: 0.004, mobPerSecond: 0.005, bossCap: 0.005, more: 4, cap: 6, adds: 6 },
  /**
   * Chỉnh sức địch của riêng một ải để càng về cuối càng khó (người dùng 2026-12-29: "giảm sức mạnh ải 8", "giảm ải 10 và tăng sức ải 11, 12", "giảm nhẹ quái con Ải 9 để Ải 12 thành ải khó nhất").
   * dmg, hp: hệ số sát thương và máu quái con (không tính Hộ vệ, máu nó theo boss); bossDmg, bossHp: của boss; bossCap, mobCap: cộng thêm vào trần một đòn boss, trần đòn quái con (một đòn và mỗi giây). Bỏ trống là giữ nguyên.
   */
  tune: {
    than: { dmg: 0.8 }, ti_snake: { dmg: 0.85 }, ty_rat: { dmg: 0.85 }, mao: { dmg: 0.65 }, ngo: { dmg: 0.75 }, mui: { dmg: 1.1, hp: 1.2, bossDmg: 1.2 },
    tuat: { dmg: 2.6, hp: 1.35, bossDmg: 2.4, bossHp: 1.05, bossCap: 0.08, mobCap: 0.08 },
    hac_long_dia_tam: { dmg: 3.8, hp: 1.6, bossDmg: 3, bossHp: 1.15, bossCap: 0.08, mobCap: 0.12 },
  } as Partial<Record<BossKind, FloorTune>>,
  ping: 8, reaction: 0.75, margin: 0.2, walk: 3.6,
} as const;

/** Nhiệm vụ của hiệp (KheVong_23.md, Maps.md): giữ F ở W1, W2; đứng giữ W3; bảo vệ W3; dọn sân rồi mở chốt W3. Dậu: đẩy toa. */
export const TASKS = { hold: 1.5, circle: { radius: 3, seconds: 20 }, guard: { radius: 4, seconds: 15 }, cart: { speed: 2, escort: 4, steps: [30, 60, 90] } } as const;

/** Ba mốc nhiệm vụ của sân đánh hiệp (toạ độ sân) và tên việc của ba hiệp đầu. Dậu đẩy toa quanh vòng ray nên chỉ dùng mốc thứ ba (chốt cuối). */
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
  dau: { at: [[20, 6.5], [20, 13], [20, 19.4]], jobs: ['Đẩy toa tới mốc 30 m', 'Đẩy toa tới mốc 60 m', 'Đẩy toa tới mốc 90 m'] },
  tuat: { at: [[16, 24], [40, 24], [28, 24]], jobs: ['Nối đất', 'Đổi cực', 'Giữ giao điểm'] },
  thiet_giac: { at: [[17, 23], [41, 23], [29, 23]], jobs: ['Dọn ray phía tây', 'Bật nguồn nam', 'Thử phanh giữa sân'] },
};

/** Hại và cản của một việc riêng: phần máu tối đa mất đi (quái thường, Hộ vệ), giây choáng (Hộ vệ không choáng), đi chậm [hệ số, giây]. */
export interface SideBlow { hurt: number; elite: number; stun?: number; chill?: readonly [number, number] }
/**
 * Việc riêng từng ải (design/gdd/vuot-ai-viec-rieng.md, luật ở side.ts). Toạ độ [x, y] là toạ độ sân; `to`: điểm sân mà món đồ hướng tới.
 * need: đủ bấy nhiêu bước là xong; rest: giây nghỉ sau khi xong; hp: sát thương gốc cần để bắn vỡ; hold: giây giữ F một lần.
 */
export const SIDE = {
  /** Thưởng cả đội: phần kho đạn gốc, máu hồi, súng mạnh lên mấy lần trong mấy giây. */ reward: { ammo: 0.25, heal: 25, power: 1.15, keep: 15 },
  /** Hỏng lượt thì nghỉ chừng này giây. */ fail: 4,
  /**
   * Trận boss (người dùng 2027-01-01: "vừa dựa vào điểm yếu vừa dựa vào nhiệm vụ để chiến thắng"). Súng chỉ bào được boss tới `at` phần máu tối đa; từ đó boss hoá điên,
   * không ăn đạn nữa và phải làm xong việc riêng của ải để kết liễu, đứng đâu cũng trúng. `lag`: từ lúc xong việc tới lúc boss gục; `miss`: hỏng lượt thì chờ bấy nhiêu giây.
   * `rage`: hệ số quãng nghỉ giữa hai đòn lúc hoá điên; `foes`: quái ra đợt đầu sau, và nghỉ giữa hai đợt; `need`: số bước lúc kết liễu, khi khác hiệp quái.
   */
  fin: { at: 0.09, lag: 0.9, miss: 1.2, /** Mỗi lần lỡ hạn thì lượt sau được thêm chừng này phần thời gian, nhiều nhất gấp `most` lần: lúc còn ít người vẫn làm nổi. */ ease: 0.3, most: 2, /** Bốn trống trải khắp bề ngang sân: hạn của lượt kết liễu gấp mấy lần hiệp quái. */ slack: { trong: 2 } as Partial<Record<SideKind, number>>, /** Vòng gom hồn rộng gấp mấy lần hiệp quái. */ wide: 2, rage: 0.75, foes: [1.5, 2.5], need: { lat: 2, voi: 2, bay: 4, bang: 4 } as Partial<Record<SideKind, number>>, /** Món bắn được dày gấp mấy lần hiệp quái, để đòn kết liễu không xong trong chớp mắt. */ tough: { voi: 4, ray: 2.5, bay: 2, bang: 2.5, set: 2 } as Partial<Record<SideKind, number>>, /** Gương rọi trúng boss: mỗi nhịp tính bấy nhiêu. */ lit: 2 },
  /** Món đủ to để boss phải tránh trong trận boss: nửa bề ngang, chiều cao (m). Món nhỏ, thấp hoặc treo cao thì bỏ. */
  solid: { ban: [1, 1.6], canLat: [0.45, 1.6], toaLat: [1.4, 2.4], van: [0.55, 1.95], da: [0.95, 1.6], bia: [0.6, 2.3], be: [0.8, 1.6], day: [0.3, 2], guong: [0.6, 2.1], cuon: [0.6, 2.7], trong: [0.8, 2] } as Partial<Record<SideLook, readonly [number, number]>>,
  /** Cổng mốc rộng hơn thân boss: ba khối dọc theo cổng (lệch ngang, nửa bề ngang, chiều cao), để boss đi vòng chứ không chui qua vành. Người chơi vẫn chạy xuyên được. */
  gate: { at: [-1.3, 0, 1.3], r: 0.55, top: 3.4, /** Trận boss chưa tới lúc kết liễu thì cổng lặn xuống đất chừng này mét cho boss chạy thoáng; trồi, lặn mấy mét mỗi giây. */ sink: 4.2, rise: 6 },
  /** Boss giẫm tới sọt nằm đất thì sọt dạt ra ngoài thân thêm chừng này mét. */ kick: 0.45,
  /** Tầm chạm / đứng vào (m), lệch cao cho phép (m). */ touch: 1.5, level: 1,
  /** Bot: vào hiệp bao lâu mới để ý, nghỉ giữa hai lần làm (giây), độ ưa so với quái, số quái đáng để làm. */
  bot: { first: 10, again: 14, /** Boss vừa hoá điên: chừng này giây cho người thật đọc việc rồi bot mới làm. */ lead: 3, want: 58, crowd: 3, /** Ít nhất cho cần lật toa. */ pair: 2, /** Ít nhất cho bẫy, nhũ băng: quái ít khi đi ngang, có con nào là bắn. */ under: 1, /** Bẫy, nhũ băng: bot nghỉ bấy nhiêu giây giữa hai món. */ gap: 4, /** Đã nhận món giữ F thì theo tới cùng trong bấy nhiêu giây. */ hold: 9 },
  /** Hộp trúng đạn của món bắn được: nửa bề ngang, từ cao, tới cao so với gốc (nhũ băng treo xuống nên âm). */
  hit: { van: [0.55, 0.2, 1.95], da: [0.95, 0, 1.6], day: [0.4, 0.5, 2], nhu: [0.6, -2, 0], cuon: [0.6, 0.3, 2.7], trong: [0.8, 0.4, 2] } as Partial<Record<SideLook, readonly [number, number, number]>>,
  can: { yard: 1, at: [[19.5, 26]], need: 5, rest: 34, /** Sọt nằm đất nhiều nhất. */ loose: 4, /** Vác thì chậm. */ slow: 0.88, drop: 2.2, r: 14, ammo: 0.5, blow: { hurt: 0.4, elite: 0.12, stun: 1.2 } },
  lat: { yard: 2, /** Toa đứng ngoài hai trụ hãm: cú lao của boss vào trụ không bị chặn. */ at: [[10, 8.5], [48, 8.5]], cars: [{ at: [8, 11], to: [16, 26] }, { at: [50, 11], to: [42, 26] }], need: 1, rest: 32, hold: 2, len: 16, w: 5, /** Than rơi trễ và kéo dài. */ lag: 0.4, dur: 0.9, blow: { hurt: 0.45, elite: 0.12, stun: 1.5 } },
  voi: { yard: 3, at: [[22.4, 15.5], [27.6, 15.5]], to: [[5, 20.5], [45, 20.5]], need: 1, rest: 34, hp: 200, len: 17, w: 2.6, /** Góc quét (rad). */ arc: 1.1, dur: 3.2, /** Đẩy lùi (m/s). */ push: 7, blow: { hurt: 0.25, elite: 0.08, chill: [0.45, 4] } },
  ray: { yard: 13, /** Trận boss: toa bắt đầu ở mét này của vòng ray; đá cách đạo cụ phá giáp ít nhất chừng này; vỡ đá cuối thì toa bật khỏi ray lao vào boss, lâu nhất chừng này giây. */ start: 90, off: 2.6, ram: 2.2, need: 3, rest: 20, hp: 260, /** Đá nằm trước toa bao xa (m dọc ray); cách mốc hiệp ít nhất `clear`, cách nhau ít nhất `apart`. */ ahead: [6, 12, 18], clear: 3, apart: 4, /** Mũi toa cách tâm đá; toa đẩy bao lâu thì đá tự vỡ. */ nose: 2, grind: 4, /** Lao thêm mỗi đá, đá cuối, tốc độ, tốc độ lùi về. */ dash: 4, last: 7, speed: 9, back: 3, hit: 2, blow: { hurt: 0.55, elite: 0.15, stun: 1 } },
  hon: { yard: 6, at: [[30.5, 12], [19.5, 32], [32.5, 32]], need: 6, rest: 36, /** Vòng gom hồn; Hộ vệ tính bấy nhiêu hồn. */ gather: 6.5, big: 3, r: 13, blow: { hurt: 0.3, elite: 0.1, stun: 0.8 } },
  lo: { yard: 7, at: [[23.5, 14], [32.5, 14]], to: [[7.5, 14], [48.5, 14]], need: 5, rest: 38, hold: 1, /** Bỏ bễ chừng này giây thì mỗi giây nguội một nhịp. */ cold: 4, len: 17, w: 3.4, /** Tới vách thì rẽ dọc qua hai miệng hang bên đó: từ, tới (toạ độ phòng). */ turn: [11.5, 36], dur: 9, every: 0.5, blow: { hurt: 0.06, elite: 0.02, chill: [0.5, 0.8] } },
  bay: { yard: 8, at: [[9, 18.5], [43, 18.5], [9, 33.5], [43, 33.5]], need: 6, rest: 30, hp: 45, r: 3.4, /** Dây tự căng lại sau. */ back: 18, blow: { hurt: 0.3, elite: 0.1, stun: 1.2 } },
  guong: { yard: 9, at: [[17.7, 15], [32.8, 15.5]], need: 24, rest: 36, stand: 1.2, lamp: 1.7, len: 24, w: 1.8, every: 0.5, /** Giây chiếu được khi gương đầy; giây nạp đầy lại. */ charge: 8, refill: 16, blow: { hurt: 0.04, elite: 0.01, chill: [0.5, 1] } },
  dua: { yard: 10, /** Vòng lửa bùng quanh boss lúc kết liễu (m). */ flare: 6, at: [[32, 15], [49.5, 22], [38, 33], [26, 33], [14.5, 22]], need: 5, rest: 60, secs: 17, reach: 1.8, haste: 1.12, /** Nạp đạn nhanh hơn. */ reload: 1.3, keep: 10 },
  bang: { yard: 11, at: [[6.2, 14], [6.2, 34], [45.8, 14], [45.8, 34]], need: 3, rest: 24, hp: 110, /** Chỗ treo cao; rơi mất bao lâu. */ high: 5.2, fall: 0.5, r: 3.4, back: 22, blow: { hurt: 0.35, elite: 0.11, stun: 1.6, chill: [0.5, 5] } },
  set: { yard: 12, at: [[20.5, 17.5], [35.5, 17.5], [31, 33.5]], need: 3, rest: 38, hp: 120, secs: 6, /** Sét ăn ra ngoài tam giác. */ pad: 2.5, blow: { hurt: 0.4, elite: 0.12, stun: 1.2 } },
  trong: { yard: 5, at: [[14.5, 15.5], [28, 11], [37.5, 11], [49.5, 15.5]], need: 4, rest: 42, /** Nhịp nháy; đợi rồi nháy lại; hạn đánh sau tiếng đầu. */ beat: 0.8, lit: 0.55, wait: 12, secs: 10, r: 60, blow: { hurt: 0.3, elite: 0.09, stun: 2 } },
} as const;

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
/**
 * Tên hình thái thứ hai và thứ ba của từng boss, thay cho chữ "pha" người chơi thấy (người dùng 2026-12-30: "sang hình thái gì gì đó theo mỗi boss").
 * Hình thái đầu cố ý không có tên. Đặt theo thứ nhìn thấy trên thân boss ở lúc đó; ngắn để vừa dòng cạnh thanh máu.
 */
export const FORMS: Record<BossKind, readonly [string, string]> = {
  ty_rat: ['Bia Mộ', 'Vạn Hồn'],                 // bia dựng sau vai; hồn ma nhập thân
  suu: ['Nhổ Núi', 'Núi Lửa'],                   // nhổ tầng núi trên lưng làm búa; buồng lò dưới ức
  dan: ['Tu La', 'Hỏa Hồn'],                     // bốn tay; vòng lửa và hai hồn hổ
  mao: ['Trăng Tròn', 'Nguyệt Thực'],
  hac_long_dia_tam: ['Quỷ Long', 'Kim Long'],    // sừng quỷ; vảy vàng
  ti_snake: ['Thoát Xác', 'Tam Ảnh'],
  ngo: ['Bánh Xe Lửa', 'Phần Thiên'],
  mui: ['Rìu Băng', 'Thành Băng'],               // ba tháp băng trên lưng
  than: ['Tứ Thủ', 'Lục Thủ'],                   // bốn rồi sáu tay
  dau: ['Chiến Đao', 'Bạch Nhật'],               // mặt trời trong lồng ngực
  tuat: ['Tam Thủ', 'Thiên Lôi'],                // ba đầu, tụ sét
  thiet_giac: ['Vây Đá', 'Lò Nung'],             // vây vai dựng; sống lưng toả nhiệt
};
/** Tên hình thái ở pha `phase` (đếm từ 0); pha đầu trả chuỗi rỗng. */
export const formOf = (kind: BossKind, phase: number) => FORMS[kind][phase - 1] ?? '';
export const BOSSES: Record<BossKind, BossSpec> = Object.fromEntries(ZOD.bosses.map((b) => {
  const [sign, name] = b.name.split(' · ');
  return [b.id, { sign, name, hint: b.hint, death: b.death, yard: b.mapName, thresholds: ZOD.thresholds, expose: ZOD.exposure, phases: b.phases.map((p) => ({ attack: p.attack, warn: p.warningSeconds, dmg: p.damage, cue: p.cue, unlock: p.unlock, spot: p.weakSpot, second: { key: p.secondary.key, name: p.secondary.name, warn: p.secondary.warningSeconds, dmg: p.secondary.damage, cue: p.secondary.cue, tip: p.secondary.counter } })) } satisfies BossSpec];
})) as unknown as Record<BossKind, BossSpec>;
/** Luật chung của trận boss (KheVong_23.md mục 6). */
export const BOSS_RULES = {
  ready: 3, shift: 2, rest: 2.5, wait: 0.5, /** Boss ra tay làm đạo cụ của nó: sau phim ra mắt chừng này giây; sau lúc bắt đầu đổi hình thái chừng này giây. */ make: { first: 0.2, shift: 0.6, /** Máy móc của sân trồi lên cách nhau; boss ra tay sau đó chừng này. */ gap: 0.14, wait: 0.55, /** Lấy đà trước khi ra tay. */ wind: 0.45 }, /** Đạo cụ sẵn trước báo chiêu. */ prep: 5, /** Có người thật thì chuẩn bị lâu hơn: phải đọc bước, chạy tới chỗ rồi tự tay làm. */ prepMan: 8, /** Giây làm nốt bước sau; có người thật thì thêm `human`. */ solve: 10, human: 4, /** Bước mới hiện ra bấy nhiêu giây thì bot mới tự làm, để người thật kịp đọc. */ read: 1.5, /** Hụt bấy nhiêu lần liền thì vẽ tuyến dẫn và thêm giây. */ misses: 2, help: 3,
  /** Sát thương vào điểm yếu lúc lộ, và chỗ khác trong lúc đó. */ spot: [2, 2.25, 2.5], dull: 0.55, phaseDmg: ZOD.phaseDamageMultiplier, lockHp: 150,
  use: 1.5, winch: { hold: 2, latch: 12, solo: 18 }, soloWarn: { hac_long_dia_tam: 14, dau: 12 } as Partial<Record<BossKind, number>>, walk: 4.2, rush: 14, turn: 2.2, armour: 0.85,
  /**
   * Đuổi để đánh gần: sau `warm` giây chưa kịp thì mỗi giây chạy nhanh thêm `gain` lần, tới `top` lần tốc độ đi. Quá `swap` giây mà có người khác gần hơn `near` mét thì quay sang người đó.
   * Quá `give` giây vẫn ngoài tầm thì ném quặng (đòn Y) thay vì vung vào chỗ trống.
   */
  chase: { warm: 1, gain: 0.35, top: 1.8, swap: 2.2, near: 3, give: 6.5 },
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
    memo.set(def.id, m = Math.min(4, Math.max(0.6, target / Math.max(1, dps))) * (def.monster ?? 1) * (def.forge ?? 1));
  }
  return m;
}

/**
 * Bốn bot: tên, vai (mục 6, AI đồng đội). Người thứ năm chỉ có ở chế độ kiểm thử 5 bot.
 * `gun` chỉ để script đo ép một khẩu cố định; để trống thì mỗi lượt bot bốc trong `BOT_POOL`.
 */
export type BotRole = 'front' | 'medic' | 'tech' | 'gunner';
export const BOTS: { name: string; role: BotRole; label: string; gun?: WeaponId }[] = [
  { name: 'Sơn', role: 'front', label: 'Tiền tuyến' },
  { name: 'Bình', role: 'medic', label: 'Cứu hộ' },
  { name: 'Khải', role: 'tech', label: 'Kỹ thuật' },
  { name: 'Duy', role: 'gunner', label: 'Hỏa lực' },
  { name: 'Hải', role: 'gunner', label: 'Hỏa lực' },
];

/** Súng chính bot Vượt ải bốc mỗi lượt (`pickBotGun`). Người dùng 2026-12-29: súng gì cũng được, trừ shotgun, tiểu liên và bắn tỉa. */
export const BOT_POOL: readonly WeaponId[] = ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'aug', 'sg553', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70',
  'm249', 'negev', 'm240b', 'm240_tesla', 'rpk', 'gatling'];

/** Tên đòn và cách né hiện khi trúng đòn / ở màn thua. Nguồn đòn: mã quái, hoặc `<boss>:<chiêu>`. */
export function dodge(src: string): { name: string; tip: string } | null {
  if (src === 'fall') return { name: 'Rơi khỏi sàn', tip: 'Tránh đứng sát mép hố.' };
  if (MOBS[src]) return { name: MOBS[src].skill, tip: MOBS[src].tip };
  const [id, a] = src.split(':'), b = BOSSES[id as BossKind];
  if (!b) return null;
  if (a === 'X') return { name: 'Đòn quật gần', tip: 'Lùi khỏi hình quạt trước mặt.' };
  if (a === 'Y') return { name: 'Ném quặng', tip: 'Rời vòng tròn trước khi đá rơi.' };
  const p = b.phases.find((x, i) => a === 'ABC'[i] || a === x.second.key)!;
  return p.second.key === a ? { name: p.second.name, tip: p.second.tip } : { name: p.attack, tip: p.cue };
}
export const roundHalfUp = (v: number) => Math.floor(v + 0.5);
/** Số giọng Anh phải đọc khi đồng hồ của `phase` còn `left` giây; 0: chưa tới lúc đọc, hoặc giai đoạn không đọc. */
export function spokenSecond(phase: string, left: number) { const n = Math.ceil(left); return n > 0 && n <= (RULES.spoken[phase] ?? 0) ? n : 0; }
