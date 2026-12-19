import { REACTION, VISION } from '../config';
import type { Difficulty } from '../types';

/** Gauss chuẩn dùng nguồn ngẫu nhiên cho trước (để kiểm thử tất định). */
export function gaussWith(rnd: () => number): number {
  let u = 0, v = 0;
  while (u === 0) u = rnd();
  while (v === 0) v = rnd();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Mẫu log-normal có TRUNG BÌNH đúng bằng `mean`. */
export function lognormal(mean: number, sigma: number, rnd: () => number = Math.random): number {
  return mean * Math.exp(sigma * gaussWith(rnd) - (sigma * sigma) / 2);
}

export interface AwarenessInput {
  dist: number;
  /** Góc lệch giữa hướng nhìn của bot và hướng tới địch (độ). */
  offDeg: number;
  enemyMoving: boolean;
  enemyFiring: boolean;
}

/**
 * Tốc độ tích luỹ "awareness" (0 → 1) mỗi giây (§3.1): nhanh hơn khi địch gần,
 * nằm giữa tầm nhìn, đang di chuyển hoặc đang bắn. Trả về Infinity nếu ở rất gần.
 */
export function awarenessRate(a: AwarenessInput): number {
  if (a.dist <= VISION.instantDist) return Infinity;
  const half = VISION.fovDeg / 2;
  if (a.offDeg > half && a.dist > 2.5) return 0;
  const distF = Math.min(1.6, Math.max(0.25, 1.6 - a.dist / 45));
  const centerF = 1 - 0.65 * Math.min(1, a.offDeg / half);
  let r = VISION.awarenessRate * distF * centerF;
  if (a.enemyFiring) r *= VISION.firingBoost;
  else if (a.enemyMoving) r *= VISION.movingBoost;
  return r;
}

export interface ReactionInput {
  difficulty: Difficulty;
  /** Góc lệch giữa tâm ngắm và địch lúc phát hiện (độ). */
  offDeg: number;
  botMoving: boolean;
  recentlyBlind: boolean;
}

/**
 * Thời gian phản xạ (giây) theo log-normal, trung bình theo độ khó (§9):
 * rìa tầm nhìn +30%, đang di chuyển +15%, vừa bị lóa chậm thêm, ngắm sẵn đúng chỗ −40%.
 */
export function sampleReaction(r: ReactionInput, rnd: () => number = Math.random): number {
  const mean = REACTION.mean[r.difficulty];
  if (mean === 0) return 0;
  let t = lognormal(mean, REACTION.sigma, rnd);
  if (r.offDeg <= REACTION.preAimDeg) t *= 1 - REACTION.preAimBonus;
  else if (r.offDeg >= REACTION.edgeDeg) t *= 1 + REACTION.edgePenalty;
  if (r.botMoving) t *= 1 + REACTION.movingPenalty;
  if (r.recentlyBlind) t *= 1 + REACTION.blindPenalty;
  return Math.max(REACTION.min, t);
}
