
import { describe, expect, it } from 'vitest';
import { MOB_KINDS, MOBS, RULES } from '../../src/game/vucDa/config';
import { lairSpeed, type Mob } from '../../src/game/vucDa/mobs';
import type { VucDaMode } from '../../src/game/vucDa/mode';
import { mapCaveGates } from '../../src/world/kheVong/data';
import { CAVE, CAVES, cavesOf, inCave, inRoom, ROOMS, type Cave } from '../../src/world/kheVong/layout';
import type { Bench } from './host';
import { bench, idle, yard } from './drive';

const STAGES = ROOMS.map((r) => r.id), at = (c: Cave) => `ải ${c.stage} hang ${c.wall}, ${c.z.toFixed(1)}`;
/** Vào ải, đợt đầu, không có nhóm nào chờ; người đứng yên và được bảo vệ. */
function field(stage: number, seed = 7) { const b = bench('thuong', seed), m = b.mode; yard(m, stage); if (stage !== 13) m['startWave'](0); else { m['startBoss'](); m.boss!.skipIntro(); } m['groups'] = []; return { b, m }; }
const guard = (b: Bench) => { for (const c of b.chars) b.mode.slot(c).guard = b.time + 9; };
/** Quãng đã đi vào sân tính từ mặt vách (âm: còn trong hang). */
const deep = (c: Cave, o: { x: number }) => (c.wall - o.x) * c.side;
const fine = (stage: number, o: Mob) => inRoom(stage, o.x, o.z) || inCave(o.x, o.z);

describe('Hang của ba khe mỏ', () => {
  it('giữ 16 hang của bốn sân gốc còn dùng, mỗi sân có hang hai bên', () => {
    expect(CAVES.filter((c) => c.stage <= 5)).toHaveLength(16);
    for (const s of STAGES) expect(new Set(cavesOf(s).map((c) => c.side)).size).toBe(2);
  });
  it.each(STAGES)('sân %i, từng loài của tầng ra khỏi mọi miệng hang đúng giờ', (stage) => {
    const { b, m } = field(stage);
    for (const kind of MOB_KINDS.filter((k) => MOBS[k].boss === m.kind)) {
      m.mobs.clear();
      const all = m.caves.map((c) => ({ c, o: m.mobs.add(kind, c.back.x, c.back.z) }));
      for (const { c, o } of all) expect(CAVES[o.lair]).toBe(c);
      idle(b, (CAVE.from + RULES.lair.exit) / lairSpeed(kind) + 0.16, () => {
        guard(b);
        for (const { o } of all) if (!fine(stage, o)) expect.fail(kind + ' lọt vách');
        return false;
      });
      for (const { c, o } of all) {
        expect(o.lair, at(c) + kind).toBe(-1);
        expect(deep(c, o)).toBeGreaterThanOrEqual(RULES.lair.exit);
      }
    }
  });
  it('báo trước khi ra, không vượt trần và không dùng hang có người nếu còn lựa chọn', () => {
    const { b, m } = field(2), c = m.caves[0];
    b.chars[0].pos.set(c.mouth.x, 0, c.mouth.z);
    expect(m.pickCave(c.mouth)).not.toBe(c);
    m['startWave'](0);
    idle(b, 1.01 + RULES.spawn.warn - 0.2);
    expect(m.mobs.list.length).toBeGreaterThan(0);
    for (const o of m.mobs.list) expect(o.lair).toBeGreaterThanOrEqual(0);
    idle(b, 12, () => { guard(b); expect(m['aliveCount']()).toBeLessThanOrEqual(m.squadNow.cap); return false; });
  });
  it('không bắn xuyên vách cạnh miệng hang', () => {
    for (const c of CAVES) {
      const { m } = field(c.stage), point = { ...c.back, y: 1 };
      const clear = (dz: number) => m.throughMouth({ x: c.wall - c.side * 7, y: 1.6, z: c.z + dz }, point);
      expect(clear(0)).toBe(true); expect(clear(14)).toBe(false);
    }
  });
});

describe('Hang quái: người và bot ở ngoài', () => {
  it('đi thẳng, chạy nhảy, đi men vách vào miệng hang đều bị chặn', () => {
    for (const c of CAVES) for (const jump of [false, true]) for (const slant of [-0.7, 0, 0.7]) {
      const { b } = field(c.stage), p = b.chars[0], w = Math.hypot(1, slant);
      p.pos.set(c.mouth.x, 0, c.z); p.vel.set(0, 0, 0);
      for (let i = 0; i < 60; i++) p.move(c.side / w, slant / w, jump, b.dt, b.boxes);
      expect(deep(c, p.pos), at(c)).toBeGreaterThan(0); expect(inCave(p.pos.x, p.pos.z), at(c)).toBe(false);
    }
  });
  it('lòng hang và miệng hang không phải chỗ đứng của người; bị hất, bị kéo cũng không lọt vào', () => {
    for (const c of CAVES) { const { m } = field(c.stage); for (let d = -0.3; d < 6; d += 0.5) { const x = c.wall + c.side * d; expect(m.ground.isFree(x, c.z, 0)).toBe(false); expect(m.fits(x, 0, c.z)).toBe(false); expect(m.fitsLair(x, 0, c.z), `${at(c)} ${d}`).toBe(true); } }
  });
  it('bot đánh thật: không bot nào đứng chờ trong vòng 2 m trước miệng hang', () => {
    for (const stage of [1, 2, 3, 5]) {
      const { b, m } = field(stage, 5); let near = 0, all = 0;
      m['startWave'](0); b.run(40, () => { for (const c of m.up()) if (!m.slot(c).use) { all++; if (cavesOf(stage).some((v) => Math.hypot(c.pos.x - v.mouth.x, c.pos.z - v.mouth.z) < 2)) near++; } return m.phase !== 'wave'; });
      expect(near / all, `ải ${stage}`).toBeLessThan(0.05);
    }
  });
  it('lưới chắn: nâng lên khi vào trận ở cả máy chủ và máy khách, hạ xuống khi rời chế độ', () => {
    const b = bench(), gates = mapCaveGates(b.boxes), up = () => gates.every((g) => g.minY <= 0 && g.maxY > 3), down = () => gates.every((g) => g.maxY < 0);
    expect(gates.length).toBe(CAVES.length); expect(up()).toBe(true); b.mode.dispose(); expect(down()).toBe(true);
    new (b.mode.constructor as typeof VucDaMode)(b, 'thuong', 1, true); expect(up()).toBe(true);
    for (const g of gates) expect(b.mode.lairBoxes.includes(g)).toBe(false);
  });
});
