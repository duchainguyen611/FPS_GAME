import { describe, expect, it } from 'vitest';
import { BOSS_BODY } from '../../src/game/vucDa/bosses/bodies';
import { BossRoom, type Hull } from '../../src/game/vucDa/bossRoom';
import { BOSSES } from '../../src/game/vucDa/config';
import { filmFrame, sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import { deviceBoxes } from '../../src/game/vucDa/devices';
import { FALLEN, leapSecs } from '../../src/game/vucDa/moves';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { raycastWorld } from '../../src/world/collision';
import { inRoom, overHole, room, toWorld } from '../../src/world/kheVong/layout';
import { bench } from './drive';
import { Bench } from './host';

/** Người dùng 2026-12-29: "di chuyển, tung chiêu của boss có bị xiên qua tường hay nhà gì không hay bị phi logic không". */
const WALKERS = BOSS_IDS.filter((k) => k !== 'hac_long_dia_tam');   // rồng đứng yên trong giếng
const torso = (kind: BossKind, phase: number) => BOSS_BODY[kind].phases[phase].parts.map(([, ...q]) => q as unknown as Hull);
/** Đưa cả đội tới chỗ ngẫu nhiên có lặp lại được, để boss phải đi và lao khắp sân. */
function scatter(m: ReturnType<typeof bench>['mode'], seed: number) {
  const r = room(m.stage), spots: { x: number; z: number }[] = []; let s = seed * 977;
  const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let x = 1.5; x < r.width; x += 1.5) for (let y = 1.5; y < r.depth; y += 1.5) { const w = toWorld(m.stage, x, y); if (inRoom(m.stage, w.x, w.z, 0.5) && m.fits(w.x, m.floorAt(w.x, w.z), w.z) && !overHole(w.x, w.z)) spots.push(w); }
  return () => { for (const c of m.host.chars) { const w = spots[Math.floor(rnd() * spots.length)]; c.pos.set(w.x, m.floorAt(w.x, w.z), w.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } };
}

describe('Vượt ải: boss không xuyên tường, nhà, vật che', () => {
  it.each(WALKERS)('%s: đi lại và ra chiêu cả ba pha không kẹt trong vật, không nhảy cóc, không xoay phắt', (kind) => {
    const b = bench('thuong', 7), m = b.mode; m.jump(1, kind, 'boss'); const boss = m.boss!, R = boss['place'] as BossRoom, move = scatter(m, 7), T = BOSSES[kind].thresholds; boss.skipIntro(); b.run(0.1);
    let stuck = 0, worst = 0, fast = 0, spin = 0;
    for (let ph = 0; ph < 3; ph++) {
      if (ph) { boss.hp = (boss.max * T[ph - 1]) / 100 - 1; boss['due'] = true; }
      let next = 0;
      for (const end = m.time + 24; m.time < end;) {
        if (m.time > next) { next = m.time + 6; move(); }
        for (const c of b.chars) { m.slot(c).guard = 1e9; c.health = Math.max(c.health, 60); }
        boss.hp = Math.max(boss.hp, ph < 2 ? (boss.max * T[ph]) / 100 + 40 : 400);
        const was = { x: boss.x, z: boss.z, yaw: boss.yaw }; b.step();
        const deep = R.push(torso(kind, boss.phase), boss.x, boss.z, boss.yaw, boss.y).deep;
        stuck = deep > 0.5 ? stuck + b.dt : 0; worst = Math.max(worst, stuck);
        if (!(kind === 'mao' && boss.action === 'A')) fast = Math.max(fast, Math.hypot(boss.x - was.x, boss.z - was.z) / b.dt);   // Mão nhảy lùi một nhịp, phần hình tự vẽ cú nhảy
        if (boss.state !== 'shift') spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(boss.yaw - was.yaw), Math.cos(boss.yaw - was.yaw))) / b.dt);
      }
    }
    expect(worst, 'giây liền thân chìm quá nửa mét').toBeLessThan(0.7);
    expect(fast, 'm/s').toBeLessThan(32);
    expect(spin, 'rad/s').toBeLessThan(16);
  });
  it.each(WALKERS)('%s: gục ở góc sân thì dời tới chỗ đủ rộng cho cả thân nằm xuống', (kind) => {
    const b = bench(), m = b.mode; m.jump(1, kind, 'boss'); const boss = m.boss!, R = boss['place'] as BossRoom, r = room(m.stage); boss.skipIntro(); b.run(0.1);
    for (const [x, y] of [[4, 4], [r.width - 4, 4], [r.width / 2, r.depth / 2]]) {
      const w = toWorld(m.stage, x, y); boss.x = w.x; boss.z = w.z; boss['layDown']();
      expect(R.push([FALLEN[kind]], boss.x, boss.z, boss.yaw, undefined, 0.05).deep, `${x},${y}`).toBeLessThan(0.35);
    }
  });
  it.each(WALKERS)('%s: gục ở đâu trong sân thì phim cũng quay trước mặt, không bị nhà, cột, đạo cụ che', (kind) => {
    const m = bench().mode; m.jump(1, kind, 'boss'); const boss = m.boss!, r = room(m.stage), id = `chet_${kind}` as const; boss.skipIntro(); boss.phase = 2; boss.puzzle.load(2); boss.hp = 0;   // gục thật: máu đã hết, món nhiệm vụ được cất
    const all = [...m.host.boxes.filter((q) => !q.noShot), ...deviceBoxes(m.devices)]; let spots = 0, poor = 0, turned = 0;
    for (let x = 3; x < r.width - 2; x += 6) for (let y = 3; y < r.depth - 2; y += 6) {
      const w = toWorld(m.stage, x, y); if (!m.fits(w.x, m.floorAt(w.x, w.z), w.z) || overHole(w.x, w.z)) continue;
      boss.x = w.x; boss.z = w.z; boss.yaw = Math.sin(x * 7 + y) * Math.PI; boss['layDown'](); const at = filmFrame(id, boss, m.host.boxes, m.devices)!, turn = at.yaw - boss.yaw; spots++;
      if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > 1.75) turned++;
      let veil = 0, n = 0;
      for (let t = 0.05; t < SCENES[id].secs; t += 0.2) { const c = sceneCam(id, t, at), dx = c.lx - c.x, dy = c.ly - c.y, dz = c.lz - c.z, l = Math.hypot(dx, dy, dz), h = raycastWorld(all, c, { x: dx / l, y: dy / l, z: dz / l }, l); n++; if (h && h.t < l - 2) veil++; }
      if (veil / n > 0.15) poor++;
    }
    expect(spots).toBeGreaterThan(10); expect(turned, 'lần quay từ sau lưng').toBe(0); expect(poor / spots, 'phần chỗ gục bị che').toBeLessThan(0.08);
  });
  it('chiêu bắn thẳng dừng ở nhà và vách, bay qua vật thấp', () => {
    const m = bench().mode; m.jump(1, 'than', 'boss'); const R = m.boss!['place'] as BossRoom, from = toWorld(m.stage, 24, 26), house = toWorld(m.stage, 38, 26), yaw = Math.atan2(-(house.x - from.x), -(house.z - from.z));
    const d = R.beam(from, yaw, 40, 2); expect(d).toBeGreaterThan(9); expect(d).toBeLessThan(10.6);   // băng tải cao 1 m ở 31, nhà bắt đầu từ 34
    expect(R.beam(from, 0, 200, 2)).toBeLessThan(room(m.stage).depth);
  });
  it('trụ là đích của cú lao thì không tính là vật cản đường', () => {
    const m = bench().mode; m.jump(1, 'tuat', 'boss'); const boss = m.boss!, R = boss['place'] as BossRoom, d = m.devices.find((q) => q.tag === '1A')!, home = boss.home, yaw = Math.atan2(-(d.x - home.x), -(d.z - home.z)), far = Math.hypot(d.x - home.x, d.z - home.z);
    expect(R.run(boss.hulls, home, yaw, 40)).toBeLessThan(far);
    expect(R.run(boss.hulls, home, yaw, 40, d)).toBeGreaterThan(far - 3);
  });
  it.each([1, 3, 17])('Hợi húc trụ xong thì chìa khoá trên nanh ra cho người bắn được (hạt giống %i)', (seed) => {
    const b = new Bench('thuong', seed, { standIn: true, dt: 1 / 30 }), m = b.mode; m.jump(1, 'thiet_giac', 'boss'); b.run(30, () => m.phase === 'boss'); const boss = m.boss!; boss.skipIntro(); const from = m.time;
    b.run(40, () => { for (const c of b.chars) c.health = m.maxHp; boss.hp = Math.max(boss.hp, boss.max * 0.9); return boss.opened > 0; });
    expect(boss.opened).toBe(1); expect(m.time - from).toBeLessThan(25);
  });
  it('cú vồ bay nhanh nhất cũng chỉ cỡ 25 m/s, vồ gần thì không lơ lửng lâu', () => {
    for (let d = 1; d <= 27; d++) expect(d / leapSecs(d)).toBeLessThan(25);
    expect(leapSecs(2)).toBeLessThan(0.6);
  });
});
