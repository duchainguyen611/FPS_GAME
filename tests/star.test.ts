import { describe, expect, it } from 'vitest';
import { STAR } from '../src/ai/config';
import { assignStars, notePlay, starBonus, starPoints, starWindow, updateForm, type StarCtx, type StarProfile } from '../src/ai/star';

/** Bộ sinh số cố định (kết quả test không đổi giữa các lần chạy). */
function seq(...xs: number[]) { let i = 0; return () => xs[i++ % xs.length]; }

const STARP: StarProfile = { rating: 0.8, form: 0, archetype: 'rifler', failStreak: 0, brake: 0 };
const CALM: StarCtx = {
  ecoPistol: false, lastAlive: false, keyRound: false, winProb: 0.5, enemyWeak: false, openingRole: false,
  roundElapsed: 60, carrier: false, advantage: 0, gunPrice: 2700, timeForbids: false,
};
const NO_ROUND = { openingKill: false, kills: 0, clutchWon: false, diedFirstUntraded: false, damage: 50, starWins: 0, starFails: 0 };

describe('chia ngôi sao (Q1)', () => {
  it('người giỏi nhất là ngôi sao, số ngôi sao trong khoảng STAR.perTeam', () => {
    const st = assignStars([0.2, 0.9, 0.5, 0.4, 0.1], ['flex', 'sniper', 'entry', 'support', 'flex'], seq(0.99, 0.5));
    const stars = st.filter((p) => p.rating >= STAR.starMin);
    expect(stars.length).toBeGreaterThanOrEqual(STAR.perTeam[0]);
    expect(stars.length).toBeLessThanOrEqual(STAR.perTeam[1]);
    expect(st[1].rating).toBeGreaterThanOrEqual(STAR.starMin);
    expect(st[1].archetype).toBe('awp');
    expect(st[4].rating).toBeLessThanOrEqual(STAR.normalRating[1]);
  });
});

describe('điểm ngôi sao', () => {
  it('= round(rating × 2 + form), kẹp 0..3', () => {
    expect(starPoints({ rating: 0.8, form: 0 })).toBe(2);
    expect(starPoints({ rating: 0.95, form: 1 })).toBe(3);
    expect(starPoints({ rating: 0.2, form: -1 })).toBe(0);
  });
});

describe('cửa sổ ngôi sao (Q3) và giới hạn (Q7)', () => {
  it('tình huống bình thường: đóng', () => {
    expect(starWindow(STARP, CALM)).toBeNull();
    expect(starBonus(STARP, CALM)).toBe(0);
  });
  it('clutch luôn mở, kể cả đang bị phanh', () => {
    expect(starWindow({ ...STARP, brake: 2 }, { ...CALM, lastAlive: true })).toBe('clutch');
  });
  it('vòng quyết định chỉ mở cho ngôi sao thật', () => {
    expect(starWindow(STARP, { ...CALM, keyRound: true })).toBe('key');
    expect(starWindow({ ...STARP, rating: 0.4 }, { ...CALM, keyRound: true })).toBeNull();
  });
  it('eco cầm súng lục, địch lộ điểm yếu, đầu vòng vai mở đường, phong độ cao, sắp thua: mở', () => {
    expect(starWindow(STARP, { ...CALM, ecoPistol: true, gunPrice: 0 })).toBe('eco');
    expect(starWindow(STARP, { ...CALM, enemyWeak: true })).toBe('weak');
    expect(starWindow(STARP, { ...CALM, openingRole: true, roundElapsed: 10 })).toBe('opening');
    expect(starWindow({ ...STARP, form: 0.6 }, CALM)).toBe('form');
    expect(starWindow(STARP, { ...CALM, winProb: 0.2 })).toBe('desperate');
  });
  it('mang bom, hơn 2 người, không kịp gỡ, AWP ngoài vòng quyết định: đóng', () => {
    const open = { ...CALM, enemyWeak: true };
    expect(starWindow(STARP, { ...open, carrier: true })).toBeNull();
    expect(starWindow(STARP, { ...open, advantage: 2 })).toBeNull();
    expect(starWindow(STARP, { ...open, timeForbids: true })).toBeNull();
    expect(starWindow(STARP, { ...open, gunPrice: 4750 })).toBeNull();
    expect(starWindow(STARP, { ...open, gunPrice: 4750, keyRound: true })).toBe('key');
  });
});

describe('phong độ (Q6) và phanh an toàn (Q-FORM-01)', () => {
  it('kill mở màn + 2 kill tăng phong độ, rồi kéo về 0 thêm 10%', () => {
    const p = updateForm(STARP, { ...NO_ROUND, openingKill: true, kills: 2 });
    expect(p.form).toBeCloseTo((STAR.form.openingKill + STAR.form.extraKill) * (1 - STAR.form.regress));
  });
  it('chết đầu không ai trade + không gây sát thương thì giảm', () => {
    const p = updateForm(STARP, { ...NO_ROUND, diedFirstUntraded: true, damage: 0 });
    expect(p.form).toBeLessThan(0);
  });
  it('phong độ kẹp trong [-1, 1]', () => {
    expect(updateForm({ ...STARP, form: 0.99 }, { ...NO_ROUND, clutchWon: true, kills: 5 }).form).toBeLessThanOrEqual(1);
  });
  it('2 pha ngôi sao thất bại liên tiếp khoá cửa sổ 2 vòng sau (trừ clutch)', () => {
    let p = notePlay(notePlay(STARP, false), false);
    p = updateForm(p, NO_ROUND); // hết vòng có pha thất bại
    const open = { ...CALM, enemyWeak: true };
    expect(starWindow(p, open)).toBeNull();
    p = updateForm(p, NO_ROUND);
    expect(starWindow(p, open)).toBeNull();
    expect(starWindow(p, { ...open, lastAlive: true })).toBe('clutch');
    p = updateForm(p, NO_ROUND);
    expect(starWindow(p, open)).toBe('weak');
  });
  it('thành công xen giữa thì không bị phanh', () => {
    const p = notePlay(notePlay(notePlay(STARP, false), true), false);
    expect(p.brake).toBe(0);
  });
});
