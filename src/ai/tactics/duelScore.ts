import { DUEL } from '../config';

/**
 * Điểm giao tranh (cẩm nang D1): có nên peek / đuổi / đi tìm địch không.
 * Mọi đầu vào phải là thông tin hợp lệ (C-FAIR-01): bot thấy, nghe, đồng đội báo, hoặc tự biết (máu mình, sát thương mình gây).
 */
export interface DuelInput {
  /** Có chớp hỗ trợ (tự ném hoặc đồng đội vừa ném vào khu đó). */
  flash?: boolean;
  /** Đồng đội đủ gần để đổi mạng. */
  tradeable?: boolean;
  /** Tâm đã đặt sẵn vào chỗ địch có thể đứng. */
  preaimed?: boolean;
  /** Địch đang nạp đạn / bị lóa / đang đặt-gỡ bom (đã thấy hoặc nghe). */
  enemyWeak?: boolean;
  /** Địch dưới 50 máu (mình đã bắn trúng đủ). */
  enemyLowHp?: boolean;
  /** Máu mình. */
  hp: number;
  /** Súng mình mạnh hơn (1), ngang (0), yếu hơn (-1) rõ rệt ở tầm này. */
  gunEdge?: -1 | 0 | 1;
  /** Số hướng địch có thể nhìn vào mình khi ló ra. */
  angles?: number;
  /** Số địch đã biết trong khu vực − số người phe mình ở đó (kể cả mình). */
  extraEnemies?: number;
  /** Mình là người ló ra (lợi thế người peek). */
  peeker?: boolean;
  /** Mình đang mang bom (phe Công). */
  carrier?: boolean;
  /** Cầm AWP mà không có đường lui / địch đã áp sát. */
  awpNoExit?: boolean;
  /** Không đánh thì mất khu / mất bom / hết giờ. */
  mustFight?: boolean;
  /** Điểm ngôi sao (0..3) khi đang trong cửa sổ ngôi sao, không thì 0. */
  star?: number;
}

/** Tổng điểm D1. */
export function duelScore(i: DuelInput): number {
  const w = DUEL.w;
  let s = 0;
  if (i.flash) s += w.flash;
  if (i.tradeable) s += w.trade;
  if (i.preaimed) s += w.preaim;
  if (i.enemyWeak) s += w.enemyWeak;
  if (i.enemyLowHp) s += w.enemyLowHp;
  if (i.hp < 50) s += w.selfLowHp;
  if (i.gunEdge === 1) s += w.gunBetter;
  else if (i.gunEdge === -1) s += w.gunWorse;
  if ((i.angles ?? 1) >= 2) s += w.multiAngle;
  if ((i.extraEnemies ?? 0) > 0) s += w.perExtraEnemy * (i.extraEnemies ?? 0);
  if (i.peeker) s += w.peeker;
  if (i.carrier) s += w.carrier;
  if (i.awpNoExit) s += w.awpNoExit;
  if (i.mustFight) s += w.mustFight;
  s += i.star ?? 0;
  return s;
}

export type DuelVerdict = 'fight' | 'maybe' | 'avoid';

/** Đấu nếu ≥ DUEL.fight, tránh nếu ≤ DUEL.avoid, còn lại cân nhắc (để luật / bộ học quyết). */
export function duelVerdict(score: number): DuelVerdict {
  return score >= DUEL.fight ? 'fight' : score <= DUEL.avoid ? 'avoid' : 'maybe';
}

/** Hệ số mạnh của loại súng theo tầm: gần / trung / xa. */
const RANGE_POWER: Record<string, [number, number, number]> = {
  shotgun: [1.3, 0.5, 0.1],
  smg: [1.1, 0.8, 0.5],
  pistol: [0.8, 0.6, 0.4],
  rifle: [1, 1, 1],
  sniper: [0.5, 1.1, 1.4],
  knife: [0.3, 0, 0],
};

/** So súng hai bên ở khoảng cách `dist` (m): 1 mình mạnh hơn rõ, -1 yếu hơn rõ, 0 ngang. */
export function gunEdge(mine: string, theirs: string, dist: number): -1 | 0 | 1 {
  const k = dist < DUEL.closeRange ? 0 : dist > DUEL.farRange ? 2 : 1;
  const a = RANGE_POWER[mine]?.[k] ?? 0.8, b = RANGE_POWER[theirs]?.[k] ?? 0.8;
  return a > b * 1.3 ? 1 : b > a * 1.3 ? -1 : 0;
}
