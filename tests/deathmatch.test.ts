import { describe, expect, it } from 'vitest';
import { areOpponents, deathmatchStandings, DEATHMATCH, Match } from '../src/game/match';

describe('deathmatch roster size', () => {
  it('has 16 players split 8 police and 8 thief', () => {
    expect(DEATHMATCH.playerCount).toBe(16);
    expect(DEATHMATCH.perOutfit.police + DEATHMATCH.perOutfit.thief).toBe(DEATHMATCH.playerCount);
    expect(DEATHMATCH.perOutfit).toEqual({ police: 8, thief: 8 });
  });
});
import { Character } from '../src/game/character';
import { Game } from '../src/game/game';
import { WEAPONS } from '../src/game/weapons';
import { deathmatchSpawns, pickDeathmatchSpawn, SPAWN_CLEARANCE } from '../src/game/deathmatchSpawns';
import { blockedAt } from '../src/world/collision';
import { TDM } from '../src/game/teamDeathmatch';
import { MAPS } from '../src/world/mapData';
import { prepareMap } from '../src/world/mapAuto';

describe('tử chiến', () => {
  it('chơi đủ 10 phút và kết thúc mà không chọn đội thắng', () => {
    const match = new Match('attack', false, true);
    const alive = { blue: 0, orange: DEATHMATCH.perOutfit.thief };
    // Đếm ngược 3 giây trước: đứng yên nhưng mua được
    expect(match.phase).toBe('freeze');
    expect(match.canBuy).toBe(true);
    expect(match.tick(DEATHMATCH.countdown - 0.5, alive)).toEqual([]);
    expect(match.tick(0.5, alive)).toEqual(['live']);
    expect(match.phase).toBe('live');
    expect(match.timeLeft).toBe(600);
    expect(match.canBuy).toBe(true);
    expect(match.plant()).toBe(false);
    expect(match.tick(599, alive)).toEqual([]);
    expect(match.tick(2, alive)).toEqual(['matchOver']);
    expect(match.timeLeft).toBe(0);
    expect(match.matchWinner).toBeNull();
    expect(match.tick(1, alive)).toEqual([]);
  });

  it('coi mọi người khác là đối thủ dù mặc cùng màu', () => {
    const a = { id: 1, team: 'blue' } as const;
    const b = { id: 2, team: 'blue' } as const;
    expect(areOpponents(a, b, true)).toBe(true);
    expect(areOpponents(a, b)).toBe(false);
    expect(areOpponents(a, a, true)).toBe(false);
  });

  it('5 giây đầu cả ba chế độ đứng yên, vẫn mua được súng', () => {
    expect(DEATHMATCH.countdown).toBe(5);
    expect(TDM.countdownSeconds).toBe(5);
    for (const teams of [false, true]) expect(new Match('attack', false, true, teams).timeLeft).toBe(5);
  });

  const row = (id: number, kills: number, deaths: number, damageDealt: number) => ({ id, kills, deaths, damageDealt });
  it('xếp hạng: mạng hạ, rồi chết ít hơn, rồi sát thương; không ai đồng hạng', () => {
    const players = [row(1, 3, 1, 900), row(2, 4, 2, 100), row(3, 4, 1, 100), row(4, 4, 1, 300)];
    expect(deathmatchStandings(players, 7).map(({ player, rank }) => [player.id, rank])).toEqual([[4, 1], [3, 2], [2, 3], [1, 4]]);
  });
  it('bằng hết thì bốc ngẫu nhiên theo trận: mọi máy cùng thứ tự, trận khác có thể khác', () => {
    const players = Array.from({ length: 6 }, (_, i) => row(i + 1, 2, 2, 200)), order = (seed: number, list = players) => deathmatchStandings(list, seed).map(({ player }) => player.id).join();
    expect(order(11, [...players].reverse())).toBe(order(11));
    expect(new Set(Array.from({ length: 20 }, (_, s) => order(s))).size).toBeGreaterThan(5);
    expect(deathmatchStandings(players, 3).map((x) => x.rank)).toEqual([1, 2, 3, 4, 5, 6]);
    // Máy khách nhận sát thương đã làm tròn: phần lẻ không được đổi thứ tự
    expect(order(5, players.map((p, i) => ({ ...p, damageDealt: 200 + i * 0.05 })))).toBe(order(5));
  });

  it.each(MAPS)('rải điểm hồi sinh khắp phần có đường đi của $name', ({ id }) => {
    const { map, nav } = prepareMap(id);
    const points = deathmatchSpawns(map, nav);
    const outsideStarts = points.filter((point) => [...map.spawns.attack, ...map.spawns.defend]
      .every((spawn) => Math.hypot(point.x - spawn.x, point.z - spawn.z) > 16));
    expect(outsideStarts.length).toBeGreaterThan(100);
    expect(new Set(outsideStarts.map((point) => `${Math.floor(point.x / 24)}:${Math.floor(point.z / 24)}`)).size).toBeGreaterThan(6);
    expect(points.every((point) => nav.isFree(point.x, point.z, point.y))).toBe(true);
  }, 30_000);

  it.each(MAPS)('điểm hồi sinh ở $name không sát tường hay đồ vật', ({ id }) => {
    const { map, nav } = prepareMap(id);
    const points = deathmatchSpawns(map, nav);
    const { radius, stepIgnore } = SPAWN_CLEARANCE;
    expect(points.every((p) => !blockedAt(map.boxes, p.x, p.y + stepIgnore, p.z, radius, 1.4))).toBe(true);
  }, 30_000);

  it('chọn ngẫu nhiên giữa các điểm đủ xa người sống và nơi vừa chết', () => {
    const points = [2, 24, 42, 64].map((x) => ({ x, y: 0, z: 0 }));
    const occupied = [{ x: 0, y: 0, z: 0 }];
    expect(pickDeathmatchSpawn(points, occupied, points[2], () => 0)).toBe(points[1]);
    expect(pickDeathmatchSpawn(points, occupied, points[2], () => 0.99)).toBe(points[3]);
  });

  it('chặn sát thương trước mốc một giây và nhận sát thương ngay tại mốc đó', () => {
    const attacker = new Character('Huy', 'blue', false);
    const victim = new Character('Vinh', 'orange', false);
    victim.armor = 100;
    victim.helmet = true;
    victim.spawnProtectedUntil = 20 + DEATHMATCH.spawnProtection;
    const game = { time: 20.999, deathmatch: true, match: { practice: false }, ui() {} };
    const damage = Game.prototype['applyDamage'].bind(game as unknown as Game);
    damage(attacker, victim, WEAPONS.ak47, 35, 0.5, 'chest', 5);
    expect(victim.health).toBe(100);
    expect(victim.armor).toBe(100);
    expect(attacker.damageDealt).toBe(0);
    game.time = 21;
    damage(attacker, victim, WEAPONS.ak47, 35, 0.5, 'chest', 5);
    expect(victim.health).toBeLessThan(100);
    expect(attacker.damageDealt).toBeGreaterThan(0);
    victim.prepareRound('defend', false);
    expect(victim.isSpawnProtected(20)).toBe(false);
  });
});
