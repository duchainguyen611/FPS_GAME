import { describe, expect, it } from 'vitest';
import { BODY, RULES } from '../../src/game/vucDa/config';
import type { Boar, Dragon, Shrimp } from '../../src/game/vucDa/boss';
import { mapPropBoxes } from '../../src/world/kheVong/data';
import { marks, type PropBox } from '../../src/world/kheVong/layout';
import type { Bench } from './host';
import { bench, idle, sidesOf } from './drive';

const isUp = (p: PropBox) => p.box.minY === p.y && p.box.maxY === p.top, isDown = (p: PropBox) => p.box.maxY < 0;
/** Hộp đang dựng phải đúng là: mọi thùng đạn, và máy loại `mark` của ải `stage`. */
function expectUp(b: Bench, stage: number, mark: string, where: string) {
  for (const p of mapPropBoxes(b.boxes)) { const on = p.mark === 'A' || (p.stage === stage && p.mark === mark); expect(on ? isUp(p) : isDown(p), `${where}: hộp ${p.mark} ải ${p.stage} phải ${on ? 'dựng' : 'hạ'}`).toBe(true); }
}
/** Có lồng vào hộp nào đang dựng không (chừa 1 cm). */
const within = (b: Bench, o: { x: number; y: number; z: number }, pad = 0) => mapPropBoxes(b.boxes).some((p) => isUp(p) && o.y < p.top - 0.05 && o.x > p.box.minX - pad + 0.01 && o.x < p.box.maxX + pad - 0.01 && o.z > p.box.minZ - pad + 0.01 && o.z < p.box.maxZ + pad - 0.01);
const guard = (b: Bench) => { for (const c of b.chars) b.mode.slot(c).guard = b.time + 9; };
const wave = (b: Bench, stage: number, i = 0) => { const m = b.mode; m['enterStage'](stage, true); m['startWave'](i); m['groups'] = []; };
const boss = (b: Bench, stage: number) => { const m = b.mode; m['enterStage'](stage, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1); return m.boss!; };
/** Mỗi loại máy: ải, có phải lúc đánh trùm, mốc trên bản đồ. */
const KINDS = [[1, false, 'F'], [3, false, 'V'], [3, true, 'F'], [4, false, 'F'], [5, false, 'W'], [5, true, 'W']] as const;

describe('Hộp chặn của thùng đạn và máy', () => {
  it('máy vắng mặt thì hộp hạ xuống: từng ải, lúc đánh trùm, chơi lại', () => {
    const b = bench(), m = b.mode, waves = ['F', '', 'V', 'F', 'W'], fights: Record<number, string> = { 2: '', 3: 'F', 5: 'W' };
    for (const stage of [1, 2, 3, 4, 5]) {
      m['enterStage'](stage, false); expectUp(b, stage, waves[stage - 1], `ải ${stage}`);
      m['restore'](); expectUp(b, stage, waves[stage - 1], `ải ${stage} chơi lại`);
      if (!(stage in fights)) continue;
      m['startBoss'](); expectUp(b, stage, fights[stage], `trùm ải ${stage}`);
      m['restore'](); expect(m.phase).toBe('boss'); expectUp(b, stage, fights[stage], `trùm ải ${stage} chơi lại`);
    }
    m.dispose(); expect(mapPropBoxes(b.boxes).every(isUp)).toBe(true);
  });
  it('máy khách: hộp theo ảnh chụp trạng thái chủ phòng gửi', () => {
    for (const [stage, fight, mark] of KINDS) {
      const b = bench(), m = b.mode; if (fight) boss(b, stage); else wave(b, stage);
      const pack = JSON.parse(JSON.stringify(m.net())), other = bench(), v = other.mode; (v as { client: boolean }).client = true;
      v.applyNet(pack); expectUp(other, stage, mark, `máy khách ải ${stage}`); v.applyNet(pack); expectUp(other, stage, mark, `máy khách ải ${stage}, gói sau`);
    }
  });
  it('dựng hộp không nhốt người, bot hay quái đang đứng ở đó', () => {
    for (const p of mapPropBoxes(bench().boxes)) for (const [dx, dz] of [[0, 0], [0.5, 0], [-0.5, 0.3], [0, 0.6], [0.3, -0.6]]) {
      if (p.mark === 'A') continue;
      const b = bench(), m = b.mode, w = `ải ${p.stage} ${p.mark} lệch ${dx}, ${dz}`; m['enterStage'](p.stage === 1 ? 2 : p.stage - 1, true);
      const a = b.chars[0]; a.pos.set(p.x + dx, p.y, p.z + dz); m['enterStage'](p.stage, false);
      if (p.stage === 3 && p.mark === 'F') m['startBoss']();
      expect(isUp(p), w).toBe(true); expect(within(b, a.pos, BODY.radius), w).toBe(false); expect(m.fits(a.pos.x, a.pos.y, a.pos.z), w).toBe(true);
      // Quái đứng sẵn ở đó lúc hộp dựng lên
      m['machines'].length = 0; m['syncProps'](); expect(isDown(p), w).toBe(true);
      const o = m.mobs.add('tho_lo', p.x + dx, p.z + dz); o.y = p.y; a.pos.set(p.x + dx, p.y, p.z + dz);
      m.addMachine('breaker', p, 'thử', 'off'); m['syncProps']();
      expect(isUp(p), w).toBe(true); expect(within(b, o, BODY.radius), w).toBe(false); expect(within(b, a.pos, BODY.radius), w).toBe(false);
    }
  });
});

describe('Người thao tác máy có hộp chặn', () => {
  it('đi áp sát từ mọi phía rồi giữ F: phía nào đứng được thì phía đó bấm xong', () => {
    for (const [stage, fight, mark] of KINDS) for (const p of marks(stage, mark)) {
      const b = bench('thuong', 7, 1), m = b.mode, a = b.chars[0], w = `ải ${stage}${fight ? ' trùm' : ''} ${mark} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`; if (fight) boss(b, stage); else wave(b, stage);
      const open = sidesOf(m, p), o = m.machines.find((v) => Math.hypot(v.x - p.x, v.z - p.z) < 0.5)!; expect(o, w).toBeTruthy(); expect(open.length, w).toBeGreaterThanOrEqual(2);
      if (m.cart) { m.cart.went = RULES.cart.steps[2]; m.wave = m.machines.indexOf(o); }
      for (const s of open) {
        a.pos.set(s.x, s.y, s.z); a.vel.set(0, 0, 0); a.onGround = true;
        const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
        for (let i = 0; i < 30; i++) a.move(dx / d, dz / d, false, b.dt, b.boxes);   // tì người vào máy
        expect(within(b, a.pos), `${w} ${s.side}`).toBe(false);
        o.state = 'ready'; const u = m.usable(a, { kind: 'machine', id: o.id }); expect(u?.kind, `${w} ${s.side}`).toBe('machine'); expect(u!.id).toBe(o.id);
        let done = false; const fx = m.fx.bind(m); m.fx = (e) => { if (e.k === 'machine') done = true; fx(e); };
        for (let t = 0; t < RULES.hold[o.kind] + 0.3 && !done; t += b.dt) { b.time += b.dt; m.use(a, true, b.dt, { kind: 'machine', id: o.id }); }
        expect(done, `${w} ${s.side}`).toBe(true); m.fx = fx; m.use(a, false, b.dt);
      }
    }
  });
  it('bot tự đi tới từng loại máy và làm xong, không lồng vào hộp nào', () => {
    /** Chạy bot thật, dọn quái mỗi nhịp để chỉ thử việc đi lại và bấm máy. */
    const run = (b: Bench, secs: number, w: string, done: () => boolean) => {
      const m = b.mode;
      b.run(secs, () => { guard(b); m['groups'] = []; m['pendingMobs'] = []; m.mobs.list.length = 0; for (const c of m.up()) if (within(b, c.pos)) expect.fail(`${w}: ${c.name} lồng vào hộp`); return done(); });
      expect(done(), w).toBe(true); expect(m.stats.botStuck, w).toBeLessThanOrEqual(1);
    };
    const all = (b: Bench, n: number) => () => b.mode.machines.filter((o) => o.state === 'done').length >= n;
    for (const [stage, i, n] of [[1, 1, 2], [3, 0, 1], [3, 1, 1], [5, 0, 2]] as const) { const b = bench('thuong', 11); wave(b, stage, i); run(b, 60, `ải ${stage} đợt ${i}`, all(b, n)); }
    for (const i of [0, 1, 2]) { const b = bench('thuong', 11), m = b.mode; wave(b, 4, i); m.cart!.went = i ? RULES.cart.steps[i - 1] : 0; m.cart!.z = marks(4, 'C')[0].z - m.cart!.went; for (const c of b.chars) c.pos.set(m.cart!.x + 2, 0, m.cart!.z); run(b, 90, `ải 4 chốt ${i}`, all(b, 1)); }
    { const b = bench('thuong', 11), o = boss(b, 3) as Shrimp; run(b, 150, 'tủ điện', () => o.cabinet > 0); }
    { const b = bench('thuong', 11), o = boss(b, 5) as Dragon; run(b, 150, 'tời', () => b.mode.stats.winch > 0 && o.winches.length === 2); }
  });
});

describe('Hộp chặn với xe đẩy và trùm', () => {
  it('ải 4: người đi lọt giữa xe goòng và chốt, thùng đạn; xe chạy hết đường', () => {
    const x = marks(4, 'C')[0].x;
    for (const p of mapPropBoxes(bench().boxes)) if (p.stage === 4) expect(Math.max(p.box.minX - x, x - p.box.maxX) - 1.6, `${p.mark} z ${p.z}`).toBeGreaterThanOrEqual(BODY.radius * 2);
  });
  it('Thiết Giác húc vào thùng đạn từ bốn phía: không kẹt, đánh tiếp', () => {
    const c = marks(2, 'A')[0];
    for (const [dx, dz] of [[0, -1], [1, -1], [-1, -1], [1, 0], [-1, 0]]) for (const far of [8, 14]) {
      const b = bench('thuong', 5), m = b.mode, o = boss(b, 2) as Boar, w = `từ ${dx}, ${dz} xa ${far}`, k = far / Math.hypot(dx, dz);
      o.x = c.x + dx * k; o.z = c.z + dz * k; for (const q of o.pillars) q.ready = 1e9;
      for (const p of b.chars) p.pos.set(c.x + (dx * k * 1.5) / far, 0, c.z + (dz * k * 1.5) / far); guard(b);   // đứng trước thùng, còn đường né
      o.yaw = Math.atan2(-(c.x - o.x), -(c.z - o.z)); o['begin']('rush');
      idle(b, 9, () => { guard(b); return m.stats.rush > 0 && o.state !== 'active' && o.state !== 'warn'; }); expect(m.stats.rush, w).toBe(1);
      const at = { x: o.x, z: o.z }; let far2 = 0, acts = 0, last = o.state;
      for (const p of b.chars) p.pos.set(0, 0, c.z - 25);
      idle(b, 20, () => { guard(b); far2 = Math.max(far2, Math.hypot(o.x - at.x, o.z - at.z)); if (o.state !== last) { last = o.state; if (last === 'active') acts++; } return false; });
      expect(far2, w).toBeGreaterThan(3); expect(acts, w).toBeGreaterThan(0);
    }
  });
  it('ba trùm đi lại bình thường khi hộp đang dựng', () => {
    for (const stage of [2, 3, 5]) {
      const b = bench('thuong', 9), o = boss(b, stage), seen = new Set<string>(); let acts = 0, last = o.state, dist = 0, px = o.x, pz = o.z;
      b.run(60, () => { guard(b); dist += Math.hypot(o.x - px, o.z - pz); px = o.x; pz = o.z; seen.add(`${Math.round(o.x / 4)},${Math.round(o.z / 4)}`); if (o.state !== last) { last = o.state; if (last === 'active') acts++; } return b.mode.phase !== 'boss'; });
      expect(acts, `ải ${stage}`).toBeGreaterThan(3); if (stage !== 5) expect(dist, `ải ${stage}`).toBeGreaterThan(5); expect(seen.size).toBeGreaterThan(0);
    }
  });
});
