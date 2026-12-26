import { describe, expect, it } from 'vitest';
import { Match } from '../src/game/match';
import { hasPicker, LEVELS } from '../src/game/gunGame';
import { MAX_PLAYERS, pickTeamSpawn, TDM, tdmGrenades, tdmGroupAt, tdmKillScores, tdmLevelAt, tdmWinner } from '../src/game/teamDeathmatch';

const alive = { blue: 8, orange: 8 };
const live = () => { const m = new Match('defend', false, true, true); m.tick(TDM.countdownSeconds, alive); return m; };

describe('Đấu đội: số người và đồng hồ', () => {
  it('16 người ở bốn chế độ giải trí, đặt bom giữ 10', () => expect(MAX_PLAYERS).toEqual({ bomb: 10, dm: 16, gg: 16, tdm: 16, inf: 16, vd: 5 }));

  it('không kết thúc sớm khi một đội chết hết hoặc dẫn xa', () => {
    const m = live();
    m.score.blue = 500;
    expect(m.tick(719, { blue: 0, orange: 0 })).toEqual([]);
    expect(m.phase).toBe('live');
  });

  it.each([[3, 2, 'blue'], [2, 3, 'orange'], [4, 4, null]] as const)('hết 12 phút, tỉ số %i-%i → %s', (blue, orange, winner) => {
    const m = live();
    m.score.blue = blue; m.score.orange = orange;
    expect(m.tick(720, alive)).toEqual(['matchOver']);
    expect(m.matchWinner).toBe(winner);
    expect(tdmWinner({ blue, orange })).toBe(winner);
  });

  it('Tử chiến vẫn đấu đơn, Đấu đội thì không', () => {
    expect(new Match('defend', false, true).ffa).toBe(true);
    expect(new Match('defend', false, true, true).ffa).toBe(false);
  });
});

describe('Đấu đội: nhóm súng theo giờ', () => {
  it.each([[0, 'pistol'], [119.999, 'pistol'], [120, 'shotgun'], [240, 'smg'], [360, 'mg'], [480, 'sniper'], [599.999, 'sniper'], [600, 'rifle'], [719.999, 'rifle'], [720, 'rifle']] as const)('giây %f → %s', (t, id) => {
    expect(TDM.gunGroups[tdmGroupAt(t)]).toBe(id);
    expect(LEVELS[tdmLevelAt(t)].id).toBe(id);
  });

  it('đủ mọi nhóm súng của Vua súng trừ Lựu đạn và Dao', () => {
    expect([...TDM.gunGroups].sort()).toEqual(LEVELS.map((l) => l.id).filter((id) => id !== 'grenade' && id !== 'knife').sort());
  });

  it('hết 2 phút của nhóm cuối là hết trận', () => expect(TDM.gunGroups.length * TDM.groupSeconds).toBe(TDM.durationSeconds));

  it('cộng dồn 60 nhịp/giây vẫn đổi đúng ở giây 120', () => {
    let t = 0;
    for (let i = 0; i < 120 * 60 - 1; i++) t += 1 / 60;
    expect(tdmGroupAt(t)).toBe(0);
    expect(tdmGroupAt(t + 1 / 60)).toBe(1);
  });

  it('nhóm nào cũng có súng để chọn bằng B; bất tử 1 giây', () => {
    for (let g = 0; g < TDM.gunGroups.length; g++) expect(hasPicker(tdmLevelAt(g * TDM.groupSeconds))).toBe(true);
    expect(TDM.spawnProtectionSeconds).toBe(1);
  });
});

describe('Đấu đội: điểm, lựu, chỗ hồi sinh', () => {
  const a = { id: 1, team: 'blue' as const }, b = { id: 2, team: 'orange' as const }, c = { id: 3, team: 'blue' as const };
  it('chỉ cộng khi hạ địch lúc trận đang chạy', () => {
    expect(tdmKillScores(a, b, 'live')).toBe(true);
    expect(tdmKillScores(a, a, 'live')).toBe(false);
    expect(tdmKillScores(a, c, 'live')).toBe(false);
    expect(tdmKillScores(null, b, 'live')).toBe(false);
    expect(tdmKillScores(a, b, 'over')).toBe(false);
  });

  it('mỗi lần hồi sinh đúng 4 lựu khác loại, danh sách mới mỗi lần', () => {
    const g = tdmGrenades();
    expect(new Set(g).size).toBe(4);
    g.push('luuNo');
    expect(tdmGrenades()).toHaveLength(4);
  });

  const pts = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 60, z: 0 }];
  it('tránh chỗ có người đứng và chỗ địch ở gần', () => {
    for (const r of [0, 0.5, 0.999]) expect(pickTeamSpawn(pts, [{ x: 0, z: 0 }], [{ x: 8, z: 0 }], () => false, () => r)).toBe(pts[2]);
  });
  it('mọi chỗ đều bị nhìn thấy: lấy chỗ xa địch nhất', () => {
    expect(pickTeamSpawn(pts, [], [{ x: 10, z: 0 }], () => true, () => 0)).toBe(pts[2]);
  });
});
