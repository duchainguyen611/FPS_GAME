import { STAR } from './config';

/**
 * Kỹ năng ngôi sao (cẩm nang Phần Q): ngôi sao không liều bừa, họ liều đúng lúc.
 * Chỉ thay đổi QUYẾT ĐỊNH (cộng điểm vào D1 trong cửa sổ ngôi sao), không bao giờ đổi độ chính xác (Q-FORM-02, Q-LIM-04).
 */
export type Archetype = 'awp' | 'rifler' | 'clutch' | 'lurk' | 'pistol';

export const ARCHETYPE_NAME: Record<Archetype, string> = {
  awp: 'AWP ngôi sao', rifler: 'rifler bùng nổ', clutch: 'vua clutch', lurk: 'sát thủ lurk', pistol: 'tay súng lục',
};

export interface StarProfile {
  /** 0..1, cố định cả trận. */
  rating: number;
  /** −1..+1, thay đổi theo từng vòng (Q6). */
  form: number;
  archetype: Archetype;
  /** Số pha ngôi sao thất bại liên tiếp. */
  failStreak: number;
  /** Còn bao nhiêu vòng bị khoá cửa sổ ngôi sao (phanh an toàn Q-FORM-01). */
  brake: number;
}

/** Vai trò của bot (bot.ts) → kiểu ngôi sao hợp (Q2). */
export function archetypeFor(role: string, rnd: () => number = Math.random): Archetype {
  if (role === 'sniper') return 'awp';
  if (role === 'entry') return 'rifler';
  if (role === 'lurker') return rnd() < 0.5 ? 'lurk' : 'clutch';
  const pool: Archetype[] = ['rifler', 'clutch', 'pistol'];
  return pool[Math.floor(rnd() * pool.length)];
}

/**
 * Chia mức ngôi sao cho một đội (Q1): 1–2 người ≥ 0,7, còn lại 0,2–0,5.
 * skill[i]: độ giỏi sẵn có của người thứ i (vd. tay ngắm + liều) — người giỏi nhất được làm ngôi sao.
 */
export function assignStars(skill: number[], roles: string[], rnd: () => number = Math.random): StarProfile[] {
  const n = skill.length;
  const [lo, hi] = STAR.perTeam;
  const stars = Math.min(n, lo + Math.floor(rnd() * (hi - lo + 1)));
  const order = skill.map((s, i) => [s, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  const top = new Set(order.slice(0, stars));
  const span = (r: [number, number]) => r[0] + rnd() * (r[1] - r[0]);
  return skill.map((_, i) => ({
    rating: top.has(i) ? span(STAR.starRating) : span(STAR.normalRating),
    form: 0,
    archetype: archetypeFor(roles[i] ?? 'flex', rnd),
    failStreak: 0,
    brake: 0,
  }));
}

/** Hồ sơ mức thường (bot vào thay người chơi giữa trận). */
export function normalStar(role: string, rnd: () => number = Math.random): StarProfile {
  const [lo, hi] = STAR.normalRating;
  return { rating: lo + rnd() * (hi - lo), form: 0, archetype: archetypeFor(role, rnd), failStreak: 0, brake: 0 };
}

/** Điểm ngôi sao = round(rating × 2 + form), kẹp [0, STAR.maxPoints]. */
export function starPoints(p: Pick<StarProfile, 'rating' | 'form'>): number {
  return Math.max(0, Math.min(STAR.maxPoints, Math.round(p.rating * 2 + p.form)));
}

/** Tình huống để xét cửa sổ ngôi sao (Q3) và giới hạn (Q7). */
export interface StarCtx {
  /** Vòng eco của đội và mình đang cầm súng lục. */
  ecoPistol: boolean;
  /** Mình là người cuối cùng còn sống. */
  lastAlive: boolean;
  /** Vòng quyết định (cuối hiệp, match point, hiệp phụ). */
  keyRound: boolean;
  /** Xác suất thắng vòng (D2). */
  winProb: number;
  /** Địch vừa lộ điểm yếu (nạp đạn, gỡ bom, bị lóa, tách lẻ). */
  enemyWeak: boolean;
  /** Đầu vòng, vai trò AWP / entry. */
  openingRole: boolean;
  roundElapsed: number;
  /** Đang mang bom. */
  carrier: boolean;
  /** Người phe mình − người phe địch. */
  advantage: number;
  /** Giá súng đang cầm. */
  gunPrice: number;
  /** Đã bị luật thời gian / bom cấm (vd. không kịp gỡ). */
  timeForbids: boolean;
}

export type StarWindow = 'eco' | 'clutch' | 'key' | 'form' | 'desperate' | 'weak' | 'opening';

/**
 * Cửa sổ ngôi sao đang mở (null: không được bùng nổ). Kiểm tra giới hạn Q7 và phanh an toàn Q-FORM-01 trước.
 */
export function starWindow(p: StarProfile, c: StarCtx): StarWindow | null {
  const clutch = c.lastAlive;
  if (c.timeForbids) return null;                                   // Q-LIM-03
  if (c.carrier && !clutch) return null;                            // Q-LIM-01
  if (c.advantage >= STAR.limAdvantage) return null;                // Q-LIM-02
  if (p.brake > 0 && !clutch) return null;                          // Q-FORM-01
  const big = p.rating >= STAR.starMin;
  if (clutch) return 'clutch';                                      // Q-WIN-02
  // Q-LIM-05: súng đắt chỉ liều khi clutch hoặc vòng quyết định (ngôi sao)
  if (c.gunPrice >= STAR.expensiveGun && !(c.keyRound && big)) return null;
  if (c.keyRound && big) return 'key';                              // Q-WIN-03
  if (c.enemyWeak) return 'weak';                                   // Q-WIN-06
  if (c.ecoPistol) return 'eco';                                    // Q-WIN-01
  if (c.roundElapsed < STAR.openingTime && c.openingRole) return 'opening'; // Q-WIN-07
  if (p.form >= STAR.hotForm) return 'form';                        // Q-WIN-04
  if (c.winProb < STAR.desperateP) return 'desperate';              // Q-WIN-05
  return null;
}

/** Điểm cộng vào D1: điểm ngôi sao nếu cửa sổ mở, không thì 0. */
export function starBonus(p: StarProfile, c: StarCtx): number {
  return starWindow(p, c) ? starPoints(p) : 0;
}

/** Kết quả một vòng của bot (để cập nhật phong độ). */
export interface RoundStats {
  openingKill: boolean;
  kills: number;
  clutchWon: boolean;
  diedFirstUntraded: boolean;
  damage: number;
  starWins: number;
  starFails: number;
}

/** Cập nhật phong độ sau một vòng (Q6). Trả về hồ sơ mới. */
export function updateForm(p: StarProfile, r: RoundStats): StarProfile {
  const f = STAR.form;
  let form = p.form;
  if (r.openingKill) form += f.openingKill;
  if (r.kills >= 2) form += f.extraKill * (r.kills - 1);
  if (r.clutchWon) form += f.clutchWin;
  form += f.starWin * r.starWins + f.starFail * r.starFails;
  if (r.diedFirstUntraded) form += f.firstDeathUntraded;
  if (r.damage <= 0) form += f.noDamage;
  form *= 1 - f.regress; // phong độ không kéo dài mãi
  return { ...p, form: Math.max(-1, Math.min(1, form)), brake: Math.max(0, p.brake - 1) };
}

/** Ghi kết quả một pha ngôi sao; thất bại liên tiếp STAR.brakeFails lần thì khoá cửa sổ STAR.brakeRounds vòng. */
export function notePlay(p: StarProfile, success: boolean): StarProfile {
  if (success) return { ...p, failStreak: 0 };
  const failStreak = p.failStreak + 1;
  // brake + 1 vì updateForm cuối vòng này trừ đi 1: vẫn khoá đủ STAR.brakeRounds vòng sau
  if (failStreak >= STAR.brakeFails) return { ...p, failStreak: 0, brake: STAR.brakeRounds + 1 };
  return { ...p, failStreak };
}
