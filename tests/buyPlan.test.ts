import { describe, expect, it } from 'vitest';
import { buyPlan, teamCanFull, type BuyMember } from '../src/ai/tactics/buyPlan';
import { Learner, resetLearning } from '../src/ai/learning';

/** Đội 5 người cùng mức tiền, chưa có súng tốt, giáp hỏng. */
const team = (money: number, n = 5): BuyMember[] => Array.from({ length: n }, () => ({ money, hasGood: false, armorOk: false }));
const FULL = 2700 + 1000;

describe('bot tính tiền theo Setup Cong Thu.md mục 7', () => {
  const base = { fullCost: FULL, lossStreak: 0, lastChance: false };
  it('đủ tiền thì full buy', () => {
    expect(buyPlan({ ...base, members: team(4500) }).mode).toBe('full');
  });

  it('vòng cuối hiệp / match point dù ít tiền vẫn force', () => {
    expect(buyPlan({ ...base, members: team(2000), lossStreak: 2, lastChance: true }).mode).toBe('force');
  });

  it('vòng 2 thắng súng lục thì force (anti-eco), thua súng lục thì eco', () => {
    expect(buyPlan({ ...base, members: team(2500), afterPistol: 'won' }).reason).toBe('antiEco');
    expect(buyPlan({ ...base, members: team(2500), lossStreak: 2, afterPistol: 'lost' }).mode).toBe('eco');
  });

  it('bậc tiền thua đã tối đa thì force', () => {
    expect(buyPlan({ ...base, members: team(2000), lossStreak: 4 }).reason).toBe('maxLoss');
  });

  it('địch đang yếu tiền thì force', () => {
    expect(buyPlan({ ...base, members: team(2500), enemyAvg: 1500 }).reason).toBe('enemyBroke');
  });

  it('bẫy force: force thua mà vòng sau không đủ full thì eco', () => {
    expect(buyPlan({ ...base, members: team(2500) }).reason).toBe('forceTrap');
  });

  it('force thua vẫn đủ full vòng sau thì force', () => {
    expect(buyPlan({ ...base, members: team(3600), lossStreak: 3 }).reason).toBe('forceOk');
  });

  it('quá nghèo thì eco cả đội', () => {
    expect(buyPlan({ ...base, members: team(800) }).mode).toBe('eco');
  });

  it('người giàu drop súng bù cho đồng đội thiếu', () => {
    const m: BuyMember[] = [...team(9000, 2), ...team(1000, 3)];
    expect(teamCanFull(m, FULL)).toBe(true);   // 2 tự mua + 2 được drop
    expect(teamCanFull([...team(4000, 1), ...team(1000, 4)], FULL)).toBe(false);
  });

  it('người còn giữ súng tốt chỉ cần tiền giáp', () => {
    const m: BuyMember[] = Array.from({ length: 5 }, () => ({ money: 700, hasGood: true, armorOk: false }));
    expect(teamCanFull(m, FULL)).toBe(true);
  });
});

describe('bot học force hay eco', () => {
  it('force hay thua, full buy sau eco hay thắng → nghiêng về eco', () => {
    resetLearning();
    const l = new Learner();
    for (let i = 0; i < 20; i++) { l.recordBuy('attack', 'next|mid', 'force', false); l.recordBuy('attack', 'next|mid', 'eco', true); }
    let eco = 0;
    for (let i = 0; i < 200; i++) if (l.chooseBuy('attack', 'next|mid', 'force') === 'eco') eco++;
    expect(eco).toBeGreaterThan(180);
  });

  it('chưa học gì thì nghiêng theo luật nhưng vẫn thử cách kia', () => {
    resetLearning();
    const l = new Learner();
    let force = 0;
    for (let i = 0; i < 400; i++) if (l.chooseBuy('defend', 'far|mid', 'force') === 'force') force++;
    expect(force).toBeGreaterThan(200);
    expect(force).toBeLessThan(400);
  });

  it('nhớ Thủ hay khói bom rồi gỡ', () => {
    resetLearning();
    const l = new Learner();
    const before = l.smokeDefuseHabit();
    for (let i = 0; i < 4; i++) l.noteSmokeDefuse(true);
    expect(l.smokeDefuseHabit()).toBeGreaterThan(0.7);
    expect(before).toBeLessThan(0.45);
  });
});
