import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { BALANCE, MOB_KINDS, MOBS, RULES, type MobKind } from '../../src/game/vucDa/config';
import { lairSpeed, lineUp, type Mob } from '../../src/game/vucDa/mobs';
import type { Boar } from '../../src/game/vucDa/boss';
import type { VucDaMode } from '../../src/game/vucDa/mode';
import { mapCaveGates } from '../../src/world/kheVong/data';
import { CAVE, CAVES, cavesOf, inCave, inRoom, marks, ROOMS, type Cave } from '../../src/world/kheVong/layout';
import type { Bench } from './host';
import { bench, idle } from './drive';

const STAGES = ROOMS.map((r) => r.id), at = (c: Cave) => `ải ${c.stage} hang ${c.wall}, ${c.z.toFixed(1)}`;
/** Vào ải, đợt đầu, không có nhóm nào chờ; người đứng yên và được bảo vệ. */
function field(stage: number, seed = 7) { const b = bench('thuong', seed), m = b.mode; m['enterStage'](stage, true); m['startWave'](0); m['groups'] = []; return { b, m }; }
const guard = (b: Bench) => { for (const c of b.chars) b.mode.slot(c).guard = b.time + 9; };
/** Quãng đã đi vào sân tính từ mặt vách (âm: còn trong hang). */
const deep = (c: Cave, o: { x: number }) => (c.wall - o.x) * c.side;
const fine = (stage: number, o: Mob) => inRoom(stage, o.x, o.z) || inCave(o.x, o.z);
/** Theo dõi mọi lần thả quái. */
function births(m: VucDaMode, f: (o: Mob, others: Mob[]) => void) { const add = m.mobs.add.bind(m.mobs); m.mobs.add = (...a) => { const others = [...m.mobs.list], o = add(...a); f(o, others); return o; }; }

describe('Hang quái: chạy ra sân', () => {
  it('có 22 hang', () => { expect(CAVES.length).toBe(22); });
  // Mỗi ải một bàn thử; mỗi lượt một loại quái, ra cùng lúc ở mọi hang của ải
  it.each(STAGES)('ải %i, mỗi hang, mỗi loại quái: ra khỏi hang đúng giờ, không lọt vách, đi tiếp vào sân', (stage) => {
    const { b, m } = field(stage);
    for (const kind of MOB_KINDS) {
      m.mobs.clear();
      const all = cavesOf(stage).map((c) => ({ c, o: m.mobs.add(kind, c.back.x, c.back.z), where: `${at(c)} ${kind}`, left: 0, x: 0, z: 0 }));
      expect(all.length).toBeGreaterThan(0); for (const q of all) expect(q.o.lair, q.where).toBe(q.c);
      idle(b, 5, () => { guard(b); for (const q of all) { if (!fine(stage, q.o)) expect.fail(`${q.where} lọt vách`); if (!q.left && !q.o.lair) { q.left = b.time - q.o.born; q.x = q.o.x; q.z = q.o.z; } } return false; });
      for (const { o, where, left, x, z } of all) {
        expect(left, where).toBeGreaterThan(0); expect(left, where).toBeLessThan((CAVE.from + RULES.lair.exit) / lairSpeed(kind) + 0.2);
        expect(Math.hypot(o.x - x, o.z - z), where).toBeGreaterThan(2); expect(m.stats.mobStuck, where).toBe(0);
      }
    }
  });
  it.each(STAGES)('ải %i, nhóm to nhất ra cùng một hang: không chồng nhau lúc ra đời, không ai vào sân trước khi hết báo, con đầu tới miệng đúng giờ', (stage) => {
    const groups: MobKind[][] = [['be_tru', 'mai_da', 'mai_da', 'bat_nhay'], ['goi_bay', 'keo_cap', 'phun_bun', 'tho_lo'], ['bat_nhay', 'bat_nhay', 'bat_nhay', 'bat_nhay'], ['mai_da', 'mai_da', 'mai_da', 'mai_da']];
    for (const c of cavesOf(stage)) for (const g of groups) {
      const { b, m } = field(stage), where = `${at(c)} ${g}`, born: Mob[] = []; let first = 0;
      m.pickCave = () => c;
      births(m, (o, others) => { born.push(o); for (const q of others) expect(Math.hypot(o.x - q.x, o.z - q.z), where).toBeGreaterThan(MOBS[o.kind].radius + MOBS[q.kind].radius - 0.05); });
      const door = b.time; m['sendGroup'](g, false);
      idle(b, 6, () => { guard(b); for (const o of m.mobs.list) { if (!fine(stage, o)) expect.fail(`${where} lọt vách`); if (!first && deep(c, o) >= 0) first = b.time - door; } return false; });
      expect(m.stats.logs, where).toEqual([]); expect(born.length, where).toBe(4); expect(m.mobs.list.every((o) => !o.lair), where).toBe(true); expect(m.stats.mobStuck, where).toBe(0);
      expect(Math.abs(first - BALANCE.spawn.warningS), where).toBeLessThan(0.15);
    }
  });
  it('hàng quái vừa lòng hang: không chạm vách bên, không ra đời trước lúc báo', () => {
    for (const a of MOB_KINDS) for (const b of MOB_KINDS) for (const s of lineUp([a, b, a, b])) {
      expect(Math.abs(s.lat) + MOBS[s.kind].radius).toBeLessThanOrEqual(CAVE.width / 2); expect(s.deep + MOBS[s.kind].radius).toBeLessThan(CAVE.depth); expect(s.deep).toBeGreaterThanOrEqual(CAVE.from); expect(s.at).toBeGreaterThan(-BALANCE.spawn.warningS);
    }
  });
  it('Bẻ Trụ cao 4 m khom lại dưới trần hang 3,4 m, ra sân thì đứng thẳng', () => {
    const c = cavesOf(1)[0], { m } = field(1), top = (x: number) => { const o = m.mobs.add('be_tru', x, c.z); return Math.max(...m.mobs.unit(o).parts.map((p) => p.box.maxY)); };
    expect(top(c.back.x)).toBeLessThan(CAVE.height); expect(top(c.wall - c.side * 3)).toBe(MOBS.be_tru.height);
  });
  it('không còn ai để săn: quái trong hang vẫn ra sân', () => {
    const { b, m } = field(1), c = cavesOf(1)[0], o = m.mobs.add('mai_da', c.back.x, c.back.z);
    m.up = () => []; for (const x of b.chars) x.alive = false;
    for (let i = 0; i < 90; i++) { b.time += b.dt; m.mobs.update(b.dt); }
    expect(o.lair).toBeNull(); expect(deep(c, o)).toBeGreaterThanOrEqual(RULES.lair.exit);
  });
});

describe('Hang quái: mọi con đều ra từ hang', () => {
  it.each(STAGES)('chơi thật ải %i và boss của ải: không con nào ra đời ngoài hang hay chồng lên con khác', (stage) => {
    for (const boss of [false, true]) {
      if (boss && ![2, 3, 5].includes(stage)) continue;
      const { b, m } = field(stage, 3); let n = 0;
      births(m, (o, others) => { n++; const w = `ải ${stage} ${o.kind}`; expect(o.lair?.stage, w).toBe(stage); expect(inCave(o.x, o.z), w).toBe(true); for (const q of others) expect(Math.hypot(o.x - q.x, o.z - q.z), w).toBeGreaterThan(0.4); });
      if (boss) { m['startBoss'](); m.boss!.skipIntro(); b.run(0.1); for (const p of [70, 65, 60]) { m.boss!.hurt(m.boss!.hp - (m.boss!.max * p) / 100 + 1); b.run(12, () => m.phase !== 'boss'); } } else { m['startWave'](0); b.run(30); }
      expect(n, `ải ${stage}`).toBeGreaterThan(0);
    }
  });
  it('Gọi Bầy hú: quái phụ ra từ hang gần nó nhất, cách người ít nhất 6 m', () => {
    const { b, m } = field(1), o = m.mobs.add('goi_bay', 16, cavesOf(1)[2].z), kids: Mob[] = [];
    births(m, (k) => kids.push(k));
    idle(b, 11, () => { guard(b); return false; });
    expect(kids.length).toBe(3); expect(o.howls).toBe(1);
    for (const k of kids) expect(k.born).toBeGreaterThan(0);
    const cave = cavesOf(1).filter((c) => b.chars.every((p) => Math.hypot(p.pos.x - c.mouth.x, p.pos.z - c.mouth.z) >= 6));
    expect(cave.length).toBeGreaterThan(0); expect(new Set(kids.map((k) => k.born.toFixed(1))).size).toBeLessThanOrEqual(2);
  });
  it('chọn hang: không lấy hang có người đứng cách miệng dưới 6 m, có hang rảnh thì không dồn hai nhóm một hang', () => {
    for (const stage of STAGES) {
      const { b, m } = field(stage), caves = cavesOf(stage), near = caves[0];
      for (const c of b.chars) c.pos.set(near.mouth.x, 0, near.mouth.z);
      for (let i = 0; i < 30; i++) expect(m.pickCave()).not.toBe(near);
      expect(m.pickCave(near.mouth)).not.toBe(near);
      if (stage === 4) continue;   // sân dài 100 m: chỉ lấy hang trong 48 m quanh xe, đầu ải chỉ còn một
      const used = new Set<Cave>(), pick = m.pickCave.bind(m); m.pickCave = (n) => { const c = pick(n); used.add(c); return c; };
      m['sendGroup'](['bat_nhay'], false); m['sendGroup'](['tho_lo'], false); expect(used.size, `ải ${stage}`).toBe(2);
    }
  });
  it('quái kẹt được đưa về hang gần nhất, giữ máu và số lần hú', () => {
    for (const stage of STAGES) {
      const { b, m } = field(stage), c = cavesOf(stage)[0], o = m.mobs.add('goi_bay', c.mouth.x, c.mouth.z), left = m.enemies;
      o.hp = 321; o.howls = 1; o.howlAt = 1e9; o.busy = b.time - RULES.idleMob - 1;
      idle(b, 0.1, () => { guard(b); return false; }); expect(m.mobs.get(o.id)).toBeUndefined(); expect(m.enemies).toBe(left); expect(m.stats.mobStuck).toBe(1);
      idle(b, 2, () => { guard(b); return m.mobs.list.length > 0; });
      const n = m.mobs.list[0]; expect(n.lair).toBe(c); expect([n.kind, n.hp, n.howls]).toEqual(['goi_bay', 321, 1]); expect(m.stats.spawned).toBe(0);
    }
  });
});

describe('Hang quái: trùm không dùng hang', () => {
  /** Vào thẳng trận trùm, đang chiếu phim ra mắt. */
  const fight = (stage: number, seed: number) => { const b = bench('thuong', seed), m = b.mode; m['enterStage'](stage, true); m['startBoss'](); return { b, m, o: m.boss! }; };
  const outside = (stage: number, o: { x: number; z: number }, w: string) => { expect(inCave(o.x, o.z), w).toBe(false); expect(inRoom(stage, o.x, o.z), w).toBe(true); };
  it('ba trùm ra mắt ở chỗ cũ trong sân và không bao giờ vào hang, dù người đứng ngay miệng hang', () => {
    for (const stage of [2, 3, 5]) for (const c of cavesOf(stage)) {
      const { b, m, o } = fight(stage, 5), w = at(c);
      if (stage !== 5) { const p = marks(stage, 'B')[0]; expect([o.x, o.z], w).toEqual([p.x, p.z]); }
      idle(b, 1, () => { outside(stage, o, w); return false; }); expect(o.state, w).toBe('intro');
      o.skipIntro();
      idle(b, 45, () => { guard(b); for (const p of b.chars) p.pos.set(c.mouth.x, 0, c.z); outside(stage, o, w); return false; });
      expect(m.phase, w).toBe('boss');
    }
  });
  it('Thiết Giác húc thẳng vào miệng hang: dừng lại ở mép sân', () => {
    for (const c of cavesOf(2)) for (const from of [8, 14, 20]) for (const slant of [-3, 0, 3]) {
      const { b, m, o } = fight(2, 5), w = `${at(c)} từ ${from}`, boar = o as Boar; o.skipIntro(); idle(b, 0.1); guard(b);
      for (const p of boar.pillars) p.ready = 1e9;
      o.x = c.wall - c.side * from; o.z = c.z + slant; for (const p of b.chars) p.pos.set(c.wall - c.side, 0, c.z);
      o.yaw = Math.atan2(-(c.wall - o.x), -(c.z - o.z)); o['begin']('rush');
      idle(b, 7, () => { guard(b); outside(2, o, w); return o.state === 'recover' && m.stats.rush > 0; });
      expect(m.stats.rush, w).toBe(1); expect(deep(c, o), w).toBeGreaterThan(0);
      for (const p of b.chars) expect(inCave(p.pos.x, p.pos.z), w).toBe(false);
    }
  });
  it('quái phụ do trùm gọi thì ra từ hang', () => {
    for (const [stage, pct] of [[2, 59], [3, 64], [5, 69]] as const) {
      const { b, m, o } = fight(stage, 5); o.skipIntro(); idle(b, 0.1); guard(b); let n = 0;
      births(m, (k) => { n++; expect(inCave(k.x, k.z), `ải ${stage}`).toBe(true); });
      o.hurt(o.hp - (o.max * pct) / 100); idle(b, 14, () => { guard(b); return false; });
      expect(n, `ải ${stage}`).toBeGreaterThanOrEqual(4); expect(m.mobs.list.length).toBeLessThanOrEqual(BALANCE.bossAddsAliveCap);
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

describe('Hang quái: bắn và đánh qua miệng hang', () => {
  it('quái còn trong hang không ra đòn dù người đứng ngay trước miệng', () => {
    for (const kind of MOB_KINDS) {
      const { b, m } = field(1), c = cavesOf(1)[0], o = m.mobs.add(kind, c.back.x, c.back.z);
      for (const p of b.chars) p.pos.set(c.mouth.x, 0, c.z);
      o.next = 0; o.howlAt = 0;
      idle(b, 3, () => { guard(b); if (o.lair) { expect(m.strikes.length, kind).toBe(0); expect(o.state, kind).toBe('walk'); } return !o.lair; });
      expect(o.lair, kind).toBeNull();
    }
  });
  it('đạn bắn thẳng vào miệng hang thì trúng quái, bắn xuyên vách đá thì không', () => {
    for (const c of CAVES) {
      const { m } = field(c.stage), o = m.mobs.add('mai_da', c.back.x, c.back.z);
      const shoot = (z: number) => { const from = new Vector3(c.wall - c.side * 8, 1.6, z), d = new Vector3(o.x, 1.2, o.z).sub(from).normalize(); return m.trace(from, d, 60); };
      expect(shoot(c.z)?.id, at(c)).toBe(o.id); expect(shoot(c.z + 14), at(c)).toBeNull();
    }
  });
});

describe('Hang quái: máy khách', () => {
  it('ảnh chụp trạng thái giữ đúng chỗ quái đang ở trong hang', () => {
    const { b, m } = field(2), c = cavesOf(2)[1]; m.pickCave = () => c; m['sendGroup'](['tho_lo', 'keo_cap', 'mai_da'], false);
    idle(b, BALANCE.spawn.warningS - 0.2, () => { guard(b); return false; });
    const inside = m.mobs.list.filter((o) => inCave(o.x, o.z)); expect(inside.length).toBeGreaterThan(0);
    const v = bench('thuong', 2).mode; (v as { client: boolean }).client = true; v.applyNet(JSON.parse(JSON.stringify(m.net())));
    for (const o of inside) { const q = v.mobs.get(o.id)!; expect(inCave(q.x, q.z)).toBe(true); expect(q.x).toBeCloseTo(o.x, 1); expect(q.z).toBeCloseTo(o.z, 1); expect(v.mobs.unit(q).parts.length).toBeGreaterThan(0); }
  });
});
