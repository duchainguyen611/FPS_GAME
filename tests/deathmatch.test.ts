import { describe, expect, it } from 'vitest';
import { areOpponents, deathmatchStandings, DEATHMATCH, Match } from '../src/game/match';

describe('deathmatch roster size', () => {
  it('has 15 players split 10 police and 5 thief', () => {
    expect(DEATHMATCH.playerCount).toBe(15);
    expect(DEATHMATCH.perOutfit.police + DEATHMATCH.perOutfit.thief).toBe(DEATHMATCH.playerCount);
    expect(DEATHMATCH.perOutfit).toEqual({ police: 10, thief: 5 });
  });
});
import { Character } from '../src/game/character';
import { Game } from '../src/game/game';
import { WEAPONS } from '../src/game/weapons';
import { deathmatchSpawns, pickDeathmatchSpawn, SPAWN_CLEARANCE } from '../src/game/deathmatchSpawns';
import { blockedAt } from '../src/world/collision';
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

  it('xếp theo mạng hạ và cho người bằng mạng đồng hạng', () => {
    const players = [{ id: 1, kills: 3, deaths: 1 }, { id: 2, kills: 4, deaths: 2 }, { id: 3, kills: 4, deaths: 1 }];
    expect(deathmatchStandings(players).map(({ player, rank }) => [player.id, rank])).toEqual([[3, 1], [2, 1], [1, 3]]);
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
