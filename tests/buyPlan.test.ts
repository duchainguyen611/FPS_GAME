import { describe, expect, it } from 'vitest';
import { buyPlan, teamCanFull, type BuyMember } from '../src/ai/tactics/buyPlan';
import { Learner, resetLearning } from '../src/ai/learning';

/** Đội 5 người cùng mức tiền, chưa có súng tốt, giáp hỏng. */
const team = (money: number, n = 5): BuyMember[] => Array.from({ length: n }, () => ({ money, hasGood: false, armorOk: false }));
const FULL = 2700 + 1000;

describe('bot tính tiền: eco để vòng sau full buy', () => {
  it('đủ tiền thì full buy', () => {
    expect(buyPlan({ members: team(4500), fullCost: FULL, lossStreak: 0, lastChance: false }).mode).toBe('full');
  });

  it('thiếu tiền nhưng eco một vòng là đủ full → eco, báo vòng sau full', () => {
    // 2000 − 300 tiêu eco + 2400 tiền thua (chuỗi thua lên 3) = 4100 ≥ 3700
    const p = buyPlan({ members: team(2000), fullCost: FULL, lossStreak: 2, lastChance: false });
    expect(p.mode).toBe('eco');
    expect(p.fullNext).toBe(true);
  });

  it('vòng cuối hiệp / địch match point → force hết, không giữ tiền', () => {
    expect(buyPlan({ members: team(2000), fullCost: FULL, lossStreak: 2, lastChance: true }).mode).toBe('force');
  });

  it('nghèo mà eco một vòng vẫn chưa đủ → vẫn eco (dồn tiền)', () => {
    const p = buyPlan({ members: team(800), fullCost: FULL, lossStreak: 0, lastChance: false });
    expect(p.mode).toBe('eco');
    expect(p.fullNext).toBe(false);
  });

  it('khá tiền mà eco cũng không đủ full vòng sau → force', () => {
    const p = buyPlan({ members: team(2500), fullCost: FULL, lossStreak: 0, lastChance: false });
    expect(p.fullNext).toBe(false);
    expect(p.mode).toBe('force');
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
