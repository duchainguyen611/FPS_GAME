import { lineOfSight } from '../src/world/collision';
import { beforeAll, describe, expect, it } from 'vitest';
import { ATTACK_PLAYS, Learner, resetLearning, roundReward } from '../src/ai/learning';
import { AngleChecker, TeamAngles } from '../src/ai/tactics/angleCheck';
import { estimateWinProb, fallbackReason, localForceRatio, retreatThreshold, type ForceUnit } from '../src/ai/tactics/forceRatio';
import { flashSafe, lethalSafe } from '../src/ai/tactics/nadeSafety';
import { CalloutQueue, killText, spotText } from '../src/ai/team/callouts';
import { TacticalMap } from '../src/ai/world/tacticalMap';
import { buildMapData } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';
import type { AABB } from '../src/world/collision';
import { Vector3 } from 'three';

const u = (x: number, z: number, hp = 100, weapon = 'rifle'): ForceUnit => ({ x, z, hp, armor: true, weapon });

describe('rút lui theo lực lượng cục bộ', () => {
  it('1 chọi 3 thì R < 0,6 (rút); 3 chọi 1 thì R > 1', () => {
    expect(localForceRatio(u(0, 0), [], [u(8, 0), u(10, 2), u(9, -2)])).toBeLessThan(0.6);
    expect(localForceRatio(u(0, 0), [u(2, 0), u(-2, 1)], [u(10, 0)])).toBeGreaterThan(1);
  });

  it('máu thấp đấu 1 chọi 1 với địch đầy máu cũng là thế yếu', () => {
    expect(localForceRatio(u(0, 0, 30), [], [u(6, 0)])).toBeLessThan(0.6);
  });

  it('đồng đội ở xa không tính, địch ngoài bán kính không tính', () => {
    expect(localForceRatio(u(0, 0), [u(40, 0)], [u(8, 0), u(9, 0)])).toBeLessThan(0.6);
    expect(localForceRatio(u(0, 0), [], [u(80, 0)])).toBe(Infinity);
  });

  it('còn đồng đội mà địch đông trước mặt thì rút; chỉ còn mình thì đánh', () => {
    const R = localForceRatio(u(0, 0), [], [u(8, 0), u(10, 2), u(9, -2)]);
    expect(fallbackReason({ matesAlive: 2, R, aggression: 0.5 })).toBe('odds');
    expect(fallbackReason({ matesAlive: 0, R, aggression: 0.5 })).toBeNull();
    expect(fallbackReason({ matesAlive: 0, R, aggression: 0.5, lowHp: true, exposedCarrier: true })).toBeNull();
  });

  it('đấu súng sát mặt thì không quay lưng; thế mạnh thì không rút; máu thấp thì rút', () => {
    expect(fallbackReason({ matesAlive: 3, R: 0.2, aggression: 0.5, engagedClose: true })).toBeNull();
    expect(fallbackReason({ matesAlive: 3, R: 1.5, aggression: 0.5 })).toBeNull();
    expect(fallbackReason({ matesAlive: 3, R: 1.5, aggression: 0.5, lowHp: true })).toBe('lowHp');
  });

  it('người liều lĩnh chịu được thế yếu hơn', () => {
    expect(retreatThreshold(1)).toBeLessThan(retreatThreshold(0));
  });

  it('P(thắng): đông hơn thì cao hơn; bom sắp nổ mà không kịp gỡ thì 0', () => {
    const base = { side: 'attack' as const, timeLeft: 80, planted: false, bombTimeLeft: 0 };
    expect(estimateWinProb({ ...base, my: 4, enemy: 2 })).toBeGreaterThan(estimateWinProb({ ...base, my: 2, enemy: 4 }));
    expect(estimateWinProb({ ...base, my: 1, enemy: 4 })).toBeLessThan(0.15);
    expect(estimateWinProb({ side: 'defend', my: 3, enemy: 1, timeLeft: 20, planted: true, bombTimeLeft: 6, defuseNeed: 8 })).toBe(0);
  });
});

describe('lựu đạn không hại đồng đội', () => {
  const mate = { pos: { x: 0, y: 0, z: 0 }, eye: { x: 0, y: 1.6, z: 0 }, yaw: 0 }; // nhìn về −Z

  it('không ném chớp nổ ngay trước mặt đồng đội', () => {
    expect(flashSafe([], { x: 0, y: 2, z: -10 }, [mate])).toBe(false);
  });

  it('chớp nổ sau lưng đồng đội hoặc bị tường che thì được', () => {
    expect(flashSafe([], { x: 0, y: 2, z: 10 }, [mate])).toBe(true);
    const wall: AABB[] = [{ minX: -3, minY: 0, minZ: -6, maxX: 3, maxY: 5, maxZ: -5, kind: 'wall' }];
    expect(flashSafe(wall, { x: 0, y: 2, z: -10 }, [mate])).toBe(true);
  });

  it('lựu nổ / lửa không rơi gần đồng đội dưới 6 m', () => {
    expect(lethalSafe({ x: 4, y: 0, z: 0 }, [mate])).toBe(false);
    expect(lethalSafe({ x: 7, y: 0, z: 0 }, [mate])).toBe(true);
  });
});

describe('bản đồ chiến thuật và kiểm tra góc', () => {
  let tm: TacticalMap;
  const map = buildMapData();
  beforeAll(() => {
    const nav = new NavGrid(map.boxes);
    const t0 = performance.now();
    tm = new TacticalMap(map, nav);
    // Tính sẵn phải nhanh (< 3 giây theo tiêu chí, ở đây chặt hơn nhiều)
    expect(performance.now() - t0).toBeLessThan(1500);
  });

  it('sinh đủ góc nguy hiểm, tất cả nằm trên ô đi được', () => {
    expect(tm.corners.length).toBeGreaterThan(30);
    const nav = new NavGrid(map.boxes);
    for (const c of tm.corners) expect(nav.isFree(c.x, c.z)).toBe(true);
  });

  it('thời gian chạy từ khu xuất phát: gần 0 ở chỗ xuất phát, khu bom tới được từ cả hai phe', () => {
    const sp = map.spawns.attack[0];
    expect(tm.eta('attack', sp.x, sp.z)).toBeLessThan(1);
    for (const s of ['A', 'B'] as const) {
      const c = map.siteCenters[s];
      const ta = tm.eta('attack', c.x, c.z), td = tm.eta('defend', c.x, c.z);
      expect(Number.isFinite(ta) && Number.isFinite(td)).toBe(true);
      // Phòng thủ tới khu bom trước phe Tấn công
      expect(td).toBeLessThan(ta);
    }
  });

  it('đầu vòng góc ở xa khu địch có xác suất thấp, sau đó tăng; nhìn thấy trống thì về 0', () => {
    const team = new TeamAngles();
    const c = [...tm.corners].sort((a, b) => b.eta.defend - a.eta.defend)[0];
    expect(team.prob(c, 1, 1, 'defend')).toBeLessThan(0.1);
    expect(team.prob(c, 100, 100, 'defend')).toBeGreaterThan(0.3);
    team.clear(c.id, 100);
    expect(team.prob(c, 100.5, 100.5, 'defend')).toBeLessThan(0.05);
  });

  it('bot ngắm góc nguy hiểm phía trước, kiểm tra xong thì chuyển; đồng đội không ngắm trùng góc', () => {
    const team = new TeamAngles();
    // Một góc cụ thể và một chỗ đứng (đi được, cách 8 m về phía nam) nhìn thấy nó
    const nav = new NavGrid(map.boxes);
    const target = tm.corners.find((c) => Math.abs(c.x) < 50 && Math.abs(c.z) < 40 && nav.isFree(c.x, c.z + 8)
      && lineOfSight(map.boxes, { x: c.x, y: 1.6, z: c.z + 8 }, { x: c.x, y: 1.2, z: c.z }))!;
    const eye = { x: target.x, y: 1.6, z: target.z + 8 };
    const ctx = (me: number, yaw: number, t: number) => ({ t, elapsed: 200, me, eye, groundY: 0, yaw, moveYaw: 0, enemySide: 'defend' as const, rearmost: false });
    const a = new AngleChecker(); a.reset(0);
    const aim = a.update(tm, team, map.boxes, ctx(1, 0, 0.1));
    expect(aim).not.toBeNull();
    const first = a.focus!;
    // Bot thứ hai không chọn đúng góc bot đầu đang ngắm
    const b = new AngleChecker(); b.reset(0);
    b.update(tm, team, map.boxes, ctx(2, 0, 0.1));
    expect(b.focus?.id).not.toBe(first.id);
    // Nhìn thẳng vào góc đó đủ lâu → coi như đã kiểm tra
    const yaw = Math.atan2(-(first.x - eye.x), -(first.z - eye.z));
    for (let t = 0.2; t < 0.8; t += 0.1) a.update(tm, team, map.boxes, ctx(1, yaw, t));
    expect(team.clearedAt.has(first.id)).toBe(true);
    expect(a.focus?.id).not.toBe(first.id);
  });
});

describe('học chiến thuật (bandit)', () => {
  it('không dùng một bài quá 3 vòng liên tiếp khi bài đó không thắng liên tục', () => {
    resetLearning();
    const l = new Learner();
    // Học rằng A-default hay thắng (toàn cục), rồi trong trận thua 1 / thắng 2 với nó
    for (let i = 0; i < 40; i++) l.record('attack', 'A-default', 1, 1, true);
    l.record('attack', 'A-default', 1, 1, true);
    l.record('attack', 'A-default', 0, 1, false);
    l.record('attack', 'A-default', 1, 1, true);
    for (let i = 0; i < 100; i++) expect(l.choose('attack', ATTACK_PLAYS)).not.toBe('A-default');
  });

  it('bài thắng liên tục vẫn được dùng tiếp', () => {
    resetLearning();
    const l = new Learner();
    for (let i = 0; i < 40; i++) l.record('attack', 'B-split', 1, 1, true);
    const count: Record<string, number> = {};
    for (let i = 0; i < 300; i++) { const p = l.choose('attack', ATTACK_PLAYS); count[p] = (count[p] ?? 0) + 1; }
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
    expect(top).toBe('B-split');
    expect(count['B-split']).toBeGreaterThan(100);
  });

  it('điểm thưởng vòng theo công thức và kẹp 0..1', () => {
    expect(roundReward(true, 5, 0, true)).toBe(1);
    expect(roundReward(false, 0, 5, false)).toBe(0);
    expect(roundReward(false, 3, 5, true)).toBeCloseTo(0.2 - 0.12);
    expect(roundReward(true, 1, 4, false)).toBeCloseTo(1 - 0.18);
  });
});

describe('câu báo bộ đàm (tiếng Anh)', () => {
  it('đếm số địch theo nơi', () => {
    expect(spotText(1, 'Alley', false)).toBe('One Alley!');
    expect(spotText(2, 'A site', true)).toBe('Two pushing A site!');
    expect(killText(1, 'A Connector')).toBe('Got one, last one is weak, A Connector!');
  });

  it('báo sau độ trễ 0,3–0,8 giây, gộp các địch cùng nơi', () => {
    const q = new CalloutQueue();
    const who = { alive: true } as never;
    q.sighting(who, 1, 'A site', true, new Vector3(), 10, 1);
    q.sighting(who, 2, 'A site', true, new Vector3(), 10.1, 1);
    expect(q.due(10.29)).toHaveLength(0);
    const out = q.due(10.9);
    expect(out).toHaveLength(1);
    expect(out[0].text).toBe('Two pushing A site!');
    // Cùng nơi không báo lại ngay
    q.sighting(who, 3, 'A site', true, new Vector3(), 11, 1);
    expect(q.due(12)).toHaveLength(0);
  });
});
