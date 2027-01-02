import { describe, expect, it } from 'vitest';
import { RULES } from '../../src/game/vucDa/config';
import { dropPose, jumpAt, LAND, landing, landsAt, liftHeard, openPath, rescuePath } from '../../src/game/vucDa/chopperPath';
import { castOpening, sceneCam, SCENES } from '../../src/game/vucDa/cutscene';
import long from '../../src/game/vucDa/data/mo_man_dai.json';
import { CREATURE_FILES } from '../../src/game/vucDa/lines';
import { opening, OPENING_FILES } from '../../src/game/vucDa/opening';
import { LADDER_DOWN, REST, restSpot } from '../../src/game/vucDa/rest';
import { room, ROUTE, toRoom, toWorld } from '../../src/world/kheVong/layout';
import { bench, idle } from './drive';

const gap = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

const nodeFs = 'node:fs', { existsSync } = (await import(/* @vite-ignore */ nodeFs)) as { existsSync: (p: string) => boolean };

describe('Trực thăng · đường bay', () => {
  it.each(ROUTE.slice(0, -1))('sân %i: bay liền mạch tới chỗ treo, mũi quay về cổng, thang buông đúng chỗ lưu', (stage) => {
    let p = rescuePath(stage, 0); expect(p.y).toBeGreaterThan(30);
    for (let t = 1 / 60; t < LADDER_DOWN + 2; t += 1 / 60) { const q = rescuePath(stage, t); expect(gap(p, q)).toBeLessThan(0.75); expect(Math.abs(q.yaw - p.yaw)).toBeLessThan(0.06); p = q; }
    const w = restSpot(stage), h = rescuePath(stage, LADDER_DOWN), d = toRoom(stage, h.x, h.z), a = toRoom(stage, w.x, w.z); expect(Math.abs(d.x - a.x)).toBeCloseTo(0.15, 5); expect(d.y - a.y).toBeCloseTo(REST.off, 5); expect(h.y).toBeCloseTo(REST.height, 0);
    expect(Math.sign(-Math.sin(h.yaw))).toBe(-w.side);
    for (let t = 1 / 60, q = rescuePath(stage, 9, 0); t < 5; t += 1 / 60) { const n = rescuePath(stage, 9, t); expect(gap(q, n)).toBeLessThan(0.6); q = n; }
  });
  it.each(ROUTE.slice(0, -1))('sân %i: đứng chờ cạnh thang thì nghe máy bay, bước qua cổng là hết', (stage) => {
    const w = restSpot(stage), r = room(stage), at = (y: number) => { const p = toWorld(stage, r.width / 2, y); return liftHeard(stage, p.x, p.z); };
    expect(liftHeard(stage, w.x, w.z)).toBe(true); expect(at(r.depth - 0.5)).toBe(true); expect(at(r.depth + 0.5)).toBe(false);
  });
  it('phim mở màn: bay liền mạch, treo yên suốt lúc cả đội nhảy', () => {
    for (const n of [1, 5]) {
      let p = openPath(0, n); for (let t = 1 / 60; t < opening(n).gone; t += 1 / 60) { const q = openPath(t, n); expect(gap(p, q)).toBeLessThan(0.85); p = q; }
      for (let t = jumpAt(n - 1, n) - 0.4; t < jumpAt(0, n) + 0.3; t += 0.05) expect(gap(openPath(t, n), openPath(jumpAt(n - 1, n), n))).toBeLessThan(0.2);
    }
  });
});

describe('Phim mở màn', () => {
  it.each([1, 2, 3, 4, 5])('đội %i người: cả đội nhảy liền nhau, câu nào cũng đủ giờ nói và không chồng nhau', (n) => {
    const o = opening(n); expect(o.jumps.map((t) => t.i)).toEqual(Array.from({ length: n }, (_, k) => n - 1 - k)); expect(o.down - o.jumps[0].land).toBeLessThan(1.3);
    for (const t of o.jumps) expect(Math.abs(landsAt(t.i, n) - t.land)).toBeLessThan(0.06);
    o.cues.forEach((c, k) => { const next = o.cues[k + 1], secs = long[c.file.split('/').pop() as keyof typeof long]; expect(c.vi.length).toBeGreaterThan(5); expect(c.who).toBeLessThan(n); expect(c.at + secs).toBeLessThanOrEqual((next?.at ?? o.title) + 1e-6); });
    expect(o.leave).toBeGreaterThan(o.jumps[n - 1].jump + 1); expect(o.secs - o.title).toBeGreaterThan(1.8); expect(o.secs).toBeLessThan(13.5);
    for (const f of OPENING_FILES) { expect(CREATURE_FILES).toContain(f); expect(existsSync(`public/assets/audio/creatures/${f}.wav`)).toBe(true); }
  });
  it.each([1, 2, 3, 4, 5])('đội %i người: đúng từng ấy người nhảy, mỗi người một chỗ đáp, rơi liền mạch, đáp xong trước khi hết phim', (n) => {
    const spots = Array.from({ length: n }, (_, i) => landing(i, n)); for (const a of spots) for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.5);
    for (let i = 0; i < n; i++) {
      expect(landsAt(i, n)).toBeLessThan(opening(n).secs - 1); let p = dropPose(i, n, 4.4);
      for (let t = 4.4 + 1 / 60; t < opening(n).secs; t += 1 / 60) { const q = dropPose(i, n, t); expect(gap(p, q)).toBeLessThan(0.24); expect(q.y).toBeGreaterThan(-0.17); expect(q.crouch).toBeGreaterThanOrEqual(0); expect(q.crouch).toBeLessThanOrEqual(1); p = q; }
      expect(gap(p, { ...spots[i], y: 0 })).toBeLessThan(0.01); expect(p.crouch).toBe(0);
    }
  });
  it('bắt đầu lượt có phim: đội đứng sẵn chỗ đáp, đứng yên hết phim là chọn ấn đầu tiên, chọn xong mới đếm giờ chuẩn bị', () => {
    const b = bench('thuong', 7, 1), m = b.mode, c = b.chars[0]; m.begin(true); expect(m.openT).toBeCloseTo(0); expect(m.scene).toBe(true); expect(m.stage).toBe(LAND.stage);
    b.chars.forEach((o, i) => { const p = landing(i, b.chars.length); expect(Math.hypot(o.pos.x - p.x, o.pos.z - p.z)).toBeLessThan(0.01); expect(m.fits(p.x, m.floorAt(p.x, p.z), p.z)).toBe(true); });
    m.request(c, 'ready', null); expect(m.slot(c).ready).toBe(false);
    const guest = bench('thuong', 3).mode; guest.applyNet(JSON.parse(JSON.stringify(m.net()))); expect(guest.openT).toBeCloseTo(m.openT, 1); expect(guest.openN).toBe(b.chars.length); expect(guest.scene).toBe(true);
    idle(b, opening(b.chars.length).secs + 0.1); expect(m.scene).toBe(false); expect(m.phase).toBe('gift'); expect(m.left).toBeGreaterThan(RULES.gift - 0.5);
    m.request(c, 'gift', 0); idle(b, 2, () => m.phase === 'prep'); expect(m.phase).toBe('prep'); expect(m.left).toBeGreaterThan(RULES.ready - 0.5);
    m.request(c, 'ready', null); expect(m.slot(c).ready).toBe(true);
  });
  it('đo độ khó và chơi tiếp thì không có phim', () => { const m = bench('thuong', 7).mode; expect(m.openT).toBe(-1); expect(m.phase).toBe('gift'); expect(m.left).toBeLessThanOrEqual(RULES.gift); });
  it('máy quay không chui xuống đất, tên hiện trước khi hết phim', () => {
    for (const n of [1, 2, 3, 4, 5]) { castOpening(n); const s = SCENES.mo_dau; expect(s.secs).toBe(opening(n).secs); expect(s.title).toBeLessThan(s.secs - 1); for (let t = 0; t < s.secs; t += 0.1) expect(sceneCam('mo_dau', t).y).toBeGreaterThan(0.4); }
  });
});
