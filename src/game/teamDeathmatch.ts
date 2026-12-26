/**
 * Chế độ Đấu đội (Diem_Nong_Cap_Nhat_Dau_Doi_16_Nguoi.md mục 2–4): 8 đấu 8, 12 phút, hồi sinh sau 3 giây,
 * cả phòng dùng chung một nhóm súng, mỗi 2 phút đổi nhóm, chết rồi bấm B chọn khẩu như Vua súng (người dùng 2026-12-24,
 * thay cho shop hai giai đoạn ở mục 4 của đặc tả).
 * File này chỉ có cấu hình và luật thuần (không đụng tới Three.js / Game) để test được.
 */
import type { Team } from './character';
import { LEVELS, type GunGameLevel } from './gunGame';
import { GRENADE_LIMIT, GRENADE_MAX, type GrenadeId } from './weapons';

/** Số người tối đa (tính cả bot) theo chế độ. Đặt bom giữ 5 đấu 5. */
export const MAX_PLAYERS = { bomb: 10, dm: 16, gg: 16, tdm: 16, inf: 16, vd: 5 } as const;

/** Mọi nhóm súng của Vua súng trừ Lựu đạn và Dao, từ súng lục lên súng trường (người dùng 2026-12-24). */
const GUN_GROUPS: GunGameLevel[] = ['pistol', 'shotgun', 'smg', 'mg', 'sniper', 'rifle'];
const GROUP_SECONDS = 120;

/** Cấu hình Đấu đội (mục 7 của đặc tả). Dòng ghi "đề xuất" là mặc định, đổi ở đây là đủ. */
export const TDM = {
  maxPlayers: MAX_PLAYERS.tdm,
  teamSize: 8,
  durationSeconds: GUN_GROUPS.length * GROUP_SECONDS,
  countdownSeconds: 5,          // đứng yên, bấm B đổi súng (người dùng 2026-12-25)
  respawnSeconds: 3,
  /** Mỗi nhóm súng dùng bao lâu, và thứ tự nhóm (tên theo LEVELS của Vua súng). Hết nhóm cuối là hết trận. */
  groupSeconds: GROUP_SECONDS,
  gunGroups: GUN_GROUPS,
  autoRefillHealth: true,
  autoRefillAmmo: true,
  /** Cần chủ dự án xác nhận (mục 3): true = mỗi lần hồi sinh cấp đủ 4 lựu. */
  autoRefillGrenades: true,
  grenadeSlots: 4,
  /** Bốn loại lựu cấp lại (mỗi loại một quả, theo GRENADE_LIMIT / GRENADE_MAX). */
  grenades: ['luuNo', 'luuChop', 'luuKhoi', 'luuChay'] as GrenadeId[],
  autoRefillArmor: true,        // đủ giáp người và giáp đầu mỗi lần hồi sinh (người dùng 2026-12-24)
  autoRefillHelmet: true,
  friendlyFire: false,          // đề xuất
  spawnProtectionSeconds: 1,    // người dùng 2026-12-24; hết ngay khi khai hỏa
  /** Chỗ hồi sinh: không ai đứng trong bán kính này (m); địch gần hơn `enemyNear` thì tránh nếu còn chỗ khác. */
  spawnClearance: 1.4,
  enemyNear: 18,
  /** Bot nói bộ đàm: mỗi đội cách nhau ít nhất chừng này giây; hô ném lựu chỉ theo tỉ lệ (16 người, mỗi mạng 4 quả). */
  radioGapSeconds: 3.5,
  nadeCallChance: 0.35,
  /** Bot gõ chat: cả phòng cách nhau ngẫu nhiên trong khoảng này (giây); tỉ lệ bot vừa chết gõ một câu. */
  chatGapSeconds: [9, 18] as readonly [number, number],
  deathChatChance: 0.4,
  /** Hạ liên tiếp chừng này mạng (không chết) thì bot khoe. */
  streakChat: [4, 7] as readonly number[],
  /** Giây cuối trận: nhắc đội, rồi chào 'gg'. */
  lastCallSeconds: 60,
  ggSeconds: 6,
  /** Đồng đội bot tới chỗ gọi hỗ trợ: đi tối đa chừng này giây rồi thôi. */
  rallySeconds: 14,
} as const;

/** Câu bộ đàm khi cả phòng đổi sang nhóm súng mới: [giọng tiếng Anh, chữ tiếng Việt]. */
export const TDM_GROUP_CALL: Partial<Record<GunGameLevel, [string, string]>> = {
  shotgun: ['Shotguns now, get in close!', 'Tới shotgun rồi, áp sát mà bắn!'],
  smg: ['SMGs now, keep moving!', 'Tới SMG rồi, chạy liên tục vào!'],
  mg: ['Machine guns now, hold the lanes!', 'Tới súng máy rồi, giữ đường mà xả!'],
  sniper: ['Snipers now, watch the long angles!', 'Tới súng ngắm rồi, coi chừng góc xa!'],
  rifle: ['Rifles now, final push!', 'Súng trường, nhóm cuối rồi, dồn lên!'],
};

/** Nhóm súng cả phòng dùng ở giây thứ `elapsed` của trận: số thứ tự trong TDM.gunGroups. */
export function tdmGroupAt(elapsed: number): number {
  // Bù sai số dấu phẩy động của việc cộng dồn 1/60 giây
  return Math.max(0, Math.min(TDM.gunGroups.length - 1, Math.floor((elapsed + 1e-6) / TDM.groupSeconds)));
}

/** Cùng nhóm đó, dạng chỉ số trong LEVELS của Vua súng (Character.gg.level, bảng chọn súng dùng chung). */
export const tdmLevelAt = (elapsed: number): number => LEVELS.findIndex((l) => l.id === TDM.gunGroups[tdmGroupAt(elapsed)]);

/** Lựu cấp khi hồi sinh: đủ số ô, không vượt giới hạn từng loại và tổng số quả mang được. */
export function tdmGrenades(): GrenadeId[] {
  if (!TDM.autoRefillGrenades) return [];
  const out: GrenadeId[] = [];
  const max = Math.min(TDM.grenadeSlots, GRENADE_MAX);
  for (const g of TDM.grenades) if (out.length < max && out.filter((x) => x === g).length < GRENADE_LIMIT[g]) out.push(g);
  return out;
}

/** Mạng này có cộng điểm đội không: phải hạ người phe kia, lúc trận đang chạy (tự sát, hạ đồng đội, hết giờ thì không). */
export function tdmKillScores(killer: { id: number; team: Team } | null, victim: { id: number; team: Team }, phase: string): boolean {
  return phase === 'live' && !!killer && killer.id !== victim.id && killer.team !== victim.team;
}

/** Đội thắng khi hết giờ; null = hòa. */
export function tdmWinner(score: Record<Team, number>): Team | null {
  return score.blue === score.orange ? null : score.blue > score.orange ? 'blue' : 'orange';
}

interface At { x: number; y?: number; z: number }
const dist = (a: At, b: At) => Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z);

/**
 * Chọn chỗ hồi sinh trong khu của phe mình. Loại chỗ đang có người đứng; ưu tiên chỗ không bị địch nhìn thấy và không có
 * địch ở gần; chật quá thì lấy chỗ ít nguy hiểm nhất (chưa từng chọn chỗ chồng người trừ khi mọi chỗ đều có người).
 * @param sees địch `e` có nhìn thấy điểm `p` không.
 */
export function pickTeamSpawn<T extends At>(points: readonly T[], everyone: readonly At[], enemies: readonly At[],
  sees: (e: At, p: T) => boolean, random: () => number = Math.random): T | undefined {
  const free = points.filter((p) => everyone.every((o) => dist(o, p) >= TDM.spawnClearance));
  const pool = free.length ? free : points;
  const safe = pool.filter((p) => enemies.every((e) => dist(e, p) >= TDM.enemyNear && !sees(e, p)));
  if (safe.length) return safe[Math.floor(random() * safe.length)];
  let best: T | undefined, bestScore = -Infinity;
  for (const p of pool) {
    let near = 200, seen = 0;
    for (const e of enemies) { near = Math.min(near, dist(e, p)); if (sees(e, p)) seen++; }
    const score = near - seen * 25;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}
