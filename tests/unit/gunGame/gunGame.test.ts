import { describe, expect, it } from 'vitest';
import { addKill, GUN_GAME, gunGameStandings, hasPicker, killCounts, LAST_LEVEL, LEVELS, tiedLeaders, totalOf, pickEvents, eventAt, eventWarning, finalRanking } from '../../../src/game/gunGame';
import { WEAPONS } from '../../../src/game/weapons';

const lv = (id: string) => LEVELS.findIndex((l) => l.id === id);

describe('Vua súng — cấp vũ khí', () => {
  it('có 8 cấp đúng thứ tự VuaSung.md, mọi vũ khí đều tồn tại', () => {
    expect(LEVELS.map((l) => l.id)).toEqual(['rifle', 'mg', 'sniper', 'smg', 'shotgun', 'pistol', 'grenade', 'knife']);
    for (const l of LEVELS) for (const w of l.weapons) expect(WEAPONS[w], w).toBeDefined();
  });

  it('cấp Lựu đạn và Dao không có bảng chọn', () => {
    expect(hasPicker(lv('grenade'))).toBe(false);
    expect(hasPicker(lv('knife'))).toBe(false);
    expect(hasPicker(lv('rifle'))).toBe(true);
  });

  it('chỉ tính mạng hạ bằng vũ khí của cấp hiện tại; dao ở cấp Lựu đạn không tính', () => {
    expect(killCounts(lv('rifle'), WEAPONS.ak47)).toBe(true);
    expect(killCounts(lv('rifle'), WEAPONS.awp)).toBe(false);
    expect(killCounts(lv('grenade'), WEAPONS.dao)).toBe(false);
    expect(killCounts(lv('grenade'), WEAPONS.luuNo)).toBe(true);
    expect(killCounts(lv('knife'), WEAPONS.dao)).toBe(true);
  });
});

describe('Vua súng — đếm mạng', () => {
  it('đủ mạng thì lên cấp và mạng về 0', () => {
    const p = { level: 0, kills: 0 };
    for (let i = 1; i < GUN_GAME.killsPerLevel; i++) expect(addKill(p)).toBe('kill');
    expect(addKill(p)).toBe('levelUp');
    expect(p).toEqual({ level: 1, kills: 0 });
  });

  it('đủ mạng ở cấp cuối thì thắng', () => {
    const p = { level: LAST_LEVEL, kills: GUN_GAME.killsPerLevel - 1 };
    expect(addKill(p)).toBe('win');
  });

  it('xếp hạng: cấp cao trước, bằng cấp thì nhiều mạng hơn', () => {
    const a = { level: 3, kills: 1 }, b = { level: 3, kills: 4 }, c = { level: 5, kills: 0 };
    expect(gunGameStandings([a, b, c])).toEqual([c, b, a]);
  });
});

describe('Vua súng — hòa và đấu dao', () => {
  it('hai người bằng cấp bằng mạng ở đầu bảng thì cùng vào đấu dao', () => {
    const a = { level: 7, kills: 2 }, b = { level: 7, kills: 2 }, c = { level: 6, kills: 4 };
    expect(tiedLeaders([c, a, b])).toEqual([a, b]);
  });

  it('một người dẫn đầu rõ ràng thì không có đấu dao', () => {
    const a = { level: 7, kills: 3 }, b = { level: 7, kills: 2 };
    expect(tiedLeaders([a, b])).toEqual([a]);
  });

  it('tổng mạng tính cả cấp đã qua', () => {
    expect(totalOf({ level: 2, kills: 3 })).toBe(2 * GUN_GAME.killsPerLevel + 3);
  });
});

describe('Vua súng — sự kiện đặc biệt', () => {
  it('bốc 2 sự kiện không trùng nhau', () => {
    const seq = [0, 0];
    const plan = pickEvents(() => seq.shift() ?? 0);
    expect(plan).toHaveLength(2);
    expect(plan[0]).not.toBe(plan[1]);
  });

  it('sự kiện chạy đúng 30 giây từ 3:00 và 6:00', () => {
    const plan = ['speed', 'reveal'] as const;
    expect(eventAt([...plan], 179.9)).toBeNull();
    expect(eventAt([...plan], 180)).toBe('speed');
    expect(eventAt([...plan], 209.9)).toBe('speed');
    expect(eventAt([...plan], 210)).toBeNull();
    expect(eventAt([...plan], 365)).toBe('reveal');
  });

  it('báo trước 5 giây trước khi sự kiện bắt đầu', () => {
    expect(eventWarning(['lifesteal', 'speed'], 176)).toEqual({ id: 'lifesteal', inSeconds: 4 });
    expect(eventWarning(['lifesteal', 'speed'], 170)).toBeNull();
  });
});

describe('Vua súng — bảng xếp hạng cuối trận', () => {
  const p = (id: number, kills: number, deaths: number, damageDealt: number) => ({ id, kills, deaths, damageDealt });

  it('người thắng game đứng đầu dù ít mạng hơn', () => {
    const order = finalRanking([p(1, 10, 0, 900), p(2, 3, 5, 300)], 2, () => 0);
    expect(order.map((x) => x.id)).toEqual([2, 1]);
  });

  it('so mạng hạ, rồi chết ít hơn, rồi sát thương nhiều hơn', () => {
    const order = finalRanking([p(1, 5, 4, 500), p(2, 5, 2, 400), p(3, 5, 2, 700), p(4, 8, 9, 100)], null, () => 0);
    expect(order.map((x) => x.id)).toEqual([4, 3, 2, 1]);
  });

  it('bằng hết thì xếp theo số ngẫu nhiên', () => {
    const r = [0.9, 0.1];
    const order = finalRanking([p(1, 5, 2, 400), p(2, 5, 2, 400)], null, () => r.shift()!);
    expect(order.map((x) => x.id)).toEqual([2, 1]);
  });
});
