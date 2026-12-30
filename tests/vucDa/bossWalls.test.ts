import { describe, expect, it } from 'vitest';
import { BOSS_BODY } from '../../src/game/vucDa/bosses/bodies';
import type { BossRoom } from '../../src/game/vucDa/bossRoom';
import { BOSSES } from '../../src/game/vucDa/config';
import { MOVES } from '../../src/game/vucDa/moves';
import { inside } from '../../src/game/vucDa/strikes';
import { BOSS_IDS, type BossKind } from '../../src/game/vucDa/zodiac';
import { inRoom, overHole, room, toRoom, toWorld } from '../../src/world/kheVong/layout';
import { bench } from './drive';

/** Người dùng 2026-12-30: "đừng cho boss đi sát tường nhé". */
const WALKERS = BOSS_IDS.filter((k) => k !== 'hac_long_dia_tam');   // rồng đứng yên trong giếng
/** Đòn áp sát nhằm thẳng người trước mặt. Bỏ hai chiêu quét hai bên hông: đứng ngay trước mặt vốn là chỗ né. */
const melee = (k: BossKind) => (['A', 'D', 'B', 'E', 'C'] as const).find((a) => { const r = MOVES[k][a]?.reach; return r && r < 6 && !(a === 'E' && (k === 'dan' || k === 'thiet_giac')); });
type M = ReturnType<typeof bench>['mode'];
const place = (m: M) => m.boss!['place'] as BossRoom;
/** Thân hở vách sân bao nhiêu mét, tính cả bốn góc của từng khối. */
function gap(kind: BossKind, m: M) {
  const b = m.boss!, r = room(m.stage), c = Math.cos(b.yaw), s = Math.sin(b.yaw); let d = Infinity;
  for (const [, x0, , z0, x1, , z1] of BOSS_BODY[kind].phases[b.phase].parts) for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const p = toRoom(m.stage, b.x + x * c + z * s, b.z - x * s + z * c); d = Math.min(d, p.x, p.y, r.width - p.x, r.depth - p.y); }
  return d;
}
/** Chỗ người đứng được mà lưng sát vách sân (cách mép không quá `far` mét). */
function edges(m: M, far: number) {
  const r = room(m.stage), out: { x: number; z: number }[] = [];
  for (let x = 1; x < r.width; x++) for (let y = 1; y < r.depth; y++) { if (Math.min(x, y, r.width - x, r.depth - y) > far) continue; const w = toWorld(m.stage, x, y); if (inRoom(m.stage, w.x, w.z, 0.5) && m.fits(w.x, m.floorAt(w.x, w.z), w.z) && !overHole(w.x, w.z)) out.push(w); }
  return out;
}
const put = (m: M, w: { x: number; z: number }) => { for (const c of m.host.chars) { c.pos.set(w.x, m.floorAt(w.x, w.z), w.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); m.slot(c).guard = 1e9; c.health = 100; } };
function start(kind: BossKind) { const b = bench('thuong', 7), m = b.mode; m.jump(1, kind, 'boss'); m.boss!.skipIntro(); b.run(0.1); return { b, m, boss: m.boss! }; }

describe('Vượt ải: boss không đi sát tường', () => {
  it.each(WALKERS)('%s: chỗ gốc của cả ba pha đủ xa vách, lọt thân và nằm gọn trên nền phẳng', (kind) => {
    const { m, boss } = start(kind), R = place(m), h = boss.home;
    for (let p = 0; p < 3; p++) { boss.phase = p; const far = Math.max(...boss['torso'].flatMap((q) => [-q[0], -q[2], q[3], q[5]])); expect(R.rim(h) - far, `pha ${p + 1}: mét hở vách`).toBeGreaterThanOrEqual(1.4); expect(R['level'](boss['torso'], h.x, h.z, Math.PI), `pha ${p + 1}: nền phẳng`).toBe(true); expect(R.fits(boss.hulls, h.x, h.z, Math.PI), `pha ${p + 1}`).toBe(true); }
  });
  it.each(WALKERS)('%s: cả đội cứ nép dọc vách thì boss vẫn giữ khoảng cách, lúc chuyển pha cũng vậy', (kind) => {
    const { b, m, boss } = start(kind), T = BOSSES[kind].thresholds, spots = edges(m, 3); let n = 0, near = 0, k = 11, shift = Infinity;
    for (let ph = 0; ph < 3; ph++) {
      if (ph) { boss.hp = (boss.max * T[ph - 1]) / 100 - 1; boss['due'] = true; }
      let next = 0, w = spots[0];
      for (const end = m.time + 24; m.time < end;) {
        if (m.time > next) { next = m.time + 6; k = (k * 733 + 91) % 9973; w = spots[k % spots.length]; }
        put(m, w); boss.hp = Math.max(boss.hp, ph < 2 ? (boss.max * T[ph]) / 100 + 40 : 400); b.step();
        const g = gap(kind, m); if (boss.state === 'shift') shift = Math.min(shift, g);
        n++; if (g < 1.2) near++;
      }
    }
    expect(near / n, 'phần thời gian thân cách vách dưới 1,2 m').toBeLessThan(0.05);
    expect(shift, 'mét hở vách lúc chuyển pha').toBeGreaterThan(1);
  });
  it.each(WALKERS.filter(melee))('%s: nép sát vách không thành chỗ an toàn trước đòn áp sát', (kind) => {
    const { b, m, boss } = start(kind), all = edges(m, 1.5), a = melee(kind)!; let casts = 0, hit = 0;
    for (let i = 0; i < 6; i++) {
      // Boss đứng cách 14 m rồi đi tới: chỉ xét chuyện vách, không xét sân rộng
      const w = all[Math.floor(((i + 0.5) / 6) * all.length)], from = place(m).inward({ x: w.x + Math.sign(boss.home.x - w.x) * 10, z: w.z + Math.sign(boss.home.z - w.z) * 10 }, 9, 5);
      boss.x = from.x; boss.z = from.z; boss['next'] = a; boss['begin'](); let cast = false, got = false;
      // Xét trọn chiêu: có đòn quét hai bên trước rồi mới tới nhịp trúng
      for (const end = m.time + 13; m.time < end;) {
        put(m, w); boss.hp = boss.max; b.step(); if (boss.state !== 'warn' && boss.state !== 'active') { if (cast) break; continue; }
        cast = true; got ||= m.strikes.some((s) => s.owner === -1 && b.chars.some((c) => inside(s.shape, c.pos.x, c.pos.z, c.pos.y, 0.35)));
      }
      if (cast) casts++; if (got) hit++;
      boss['rest']();
    }
    expect(casts).toBeGreaterThanOrEqual(5); expect(hit / casts).toBeGreaterThanOrEqual(0.8);
  });
  it('đường đi vòng qua đạo cụ của câu đố, không húc vào rồi đứng ì', () => {
    const { m, boss } = start('suu'), R = place(m), d = m.devices.find((q) => R['extra']().some((e) => e.x === q.x && e.z === q.z))!; expect(d).toBeTruthy();
    const f = (z: number) => ({ x: d.x, z: d.z + z }), r = boss['girth'], a = f(8), way = [a, ...R.path(a, f(-8), r, 3)];
    expect(R.open(a, f(-8), r, 3)).toBe(false); expect(way.length).toBeGreaterThan(2);
    for (let i = 1; i < way.length; i++) for (let t = 0; t <= 1; t += 0.05) expect(Math.hypot(way[i - 1].x + (way[i].x - way[i - 1].x) * t - d.x, way[i - 1].z + (way[i].z - way[i - 1].z) * t - d.z)).toBeGreaterThan(r - 0.8);
  });
});
