/**
 * Hộp trúng đạn vừa theo hình của 8 quái vật và 3 Chiến Giáp (người dùng 2026-12-29: "check hit box của cả 2 xem đã chuẩn chưa").
 * Số đo lấy trên mô hình đang hiện trong game bằng scripts/infection-hitbox-check.mjs (FIT=1): khối đặc của đầu, thân, chân; sừng, bờm, cánh, đuôi, áo choàng không tính.
 * Đổi mô hình, cỡ (`look.scale`, `HERO_LOOK`) hay dáng đứng (`STANCE`) thì đo lại.
 */
import type { BodyFit } from '../character';
import type { HeroId, ZombieId } from './config';

export const HIT_FIT: Record<ZombieId | HeroId, BodyFit> = {
  boss: { head: [1.94, 2.46], headCrouch: [1.54, 2.06], lean: [0.0, -0.04], headW: 0.2, torsoW: 0.34, legW: 0.45, legD: 0.28, run: [0.06, 0] },
  mutant: { head: [1.54, 1.86], headCrouch: [1.22, 1.53], lean: [0.11, 0.01], headW: 0.155, torsoW: 0.25, legW: 0.3, legD: 0.2 },
  armored: { head: [1.54, 1.86], headCrouch: [1.22, 1.53], lean: [0.05, -0.03], headW: 0.16, torsoW: 0.27, legW: 0.33, legD: 0.21 },
  shade: { head: [1.58, 1.93], headCrouch: [1.26, 1.58], lean: [0.1, 0.04], headW: 0.13, torsoW: 0.23, legW: 0.19, legD: 0.16 },
  healer: { head: [1.5, 1.81], headCrouch: [1.18, 1.48], lean: [0.06, -0.01], headW: 0.17, torsoW: 0.25, legW: 0.28, legD: 0.19 },
  mist: { head: [1.56, 1.9], headCrouch: [1.24, 1.55], lean: [0.03, -0.07], headW: 0.14, torsoW: 0.22, legW: 0.28, legD: 0.22, run: [0, 0.02] },
  ape: { head: [1.44, 1.73], headCrouch: [1.12, 1.42], lean: [0.15, 0.06], headW: 0.15, torsoW: 0.25, legW: 0.31, legD: 0.18 },
  frenzy: { head: [1.6, 1.94], headCrouch: [1.29, 1.6], lean: [0.12, 0.02], headW: 0.15, torsoW: 0.24, legW: 0.3, legD: 0.19 },
  guardian: { head: [1.6, 1.97], headCrouch: [1.24, 1.6], lean: [0.02, -0.06], headW: 0.15, torsoW: 0.26, legW: 0.28, legD: 0.19 },
  blade: { head: [1.6, 1.96], headCrouch: [1.22, 1.58], lean: [0.01, -0.08], headW: 0.15, torsoW: 0.22, legW: 0.24, legD: 0.18 },
  thunder: { head: [1.62, 1.97], headCrouch: [1.27, 1.6], lean: [0.1, 0.02], headW: 0.16, torsoW: 0.24, legW: 0.32, legD: 0.2 },
};
/** Chiến Giáp cao hơn người thường (chân dài): tỉ lệ [bề ngang, chiều cao] cho tầm cào trúng, tên nổi trên đầu. */
export const HERO_TALL: [number, number] = [1, 1.06];
