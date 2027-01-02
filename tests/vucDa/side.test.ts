import { describe, expect, it } from 'vitest';
import { MOBS, RULES, SIDE, SPOTS, squad } from '../../src/game/vucDa/config';
import { VucDaMode } from '../../src/game/vucDa/mode';
import type { Mob } from '../../src/game/vucDa/mobs';
import { PUZZLES } from '../../src/game/vucDa/puzzles';
import { inTriangle, sideOf } from '../../src/game/vucDa/side';
import { SIDE_BOSS, SIDE_KINDS, SIDE_STATES, SIDE_TEXT, type SideKind, type SideNode } from '../../src/game/vucDa/sideTypes';
import { fwd } from '../../src/game/vucDa/strikes';
import { BOSS_IDS } from '../../src/game/vucDa/zodiac';
import { YARDS } from '../../src/game/vucDa/run';
import { cavesOf, marks, RAIL_LEN, room, toRoom, toWorld } from '../../src/world/kheVong/layout';
import { sideHtml, sideMarks, sideOffer, sidePrize } from '../../src/ui/vucDaSide';
import type { Bench } from './host';
import { bench, idle } from './drive';
import { LOOKS } from '../../src/game/vucDa/devices';

const bossAt = (stage: number) => BOSS_IDS.find((k) => YARDS[k].waves === stage)!;
/** Vào thẳng hiệp đầu của sân có việc `kind`, dọn hết quái chờ để bài kiểm tra tự xếp cảnh. */
function open(kind: SideKind, seed = 7) {
  const h = bench('thuong', seed, 5), m = h.mode;
  m.jump(3, bossAt(SIDE[kind].yard));
  m['startWave'](0);
  hush(m);
  const s = m.side!;
  expect(s.kind).toBe(kind);
  return { h, m, s, a: h.chars[0], b: h.chars[1] };
}
/** Không cho quái tự ra và không cho hiệp tự hết. */
function hush(m: VucDaMode) { m['groups'] = [[squad(m.kind, 'N1')]]; m['nextGroup'] = 1e9; m['pendingMobs'] = []; m.mobs.clear(); }
function mob(m: VucDaMode, x: number, z: number, role: 'N1' | 'V1' | 'E' = 'N1'): Mob { const o = m.mobs.add(squad(m.kind, role), x, z); o.lair = -1; o.next = o.hitAt = 1e9; return o; }
const stand = (c: Bench['chars'][number], n: { x: number; y: number; z: number }) => { c.pos.set(n.x, n.y, n.z); c.vel.set(0, 0, 0); };
const fxOf = (h: Bench, e: string) => h.events.filter((v) => v.ev?.k === 'side' && v.ev.e === e).map((v) => v.ev);
const lost = (o: Mob) => 1 - o.hp / o.max;
/** Bắn vỡ món đồ qua đúng đường đạn của máy chủ phòng. */
function smash(h: Bench, n: SideNode, c = h.chars[0]) {
  const m = h.mode, at = m.quest.aim(n.id)!, o = { x: at.x + 0.3, y: at.y, z: at.z + 5 }, l = Math.hypot(0.3, 5), ref = m.trace(o, { x: -0.3 / l, y: 0, z: -5 / l }, 20)!;
  expect([ref.kind, ref.id]).toEqual(['side', n.id]);
  for (let i = 0; i < 60 && m.quest.aim(n.id); i++) m.shot(c, ref, c.slots.primary!.def, 1, { x: 0, z: -1 });
}
/** Giữ F ở món `n` tới khi xong một lần. */
function hold(h: Bench, n: SideNode, c = h.chars[0]) {
  const m = h.mode, got = m.side!.got, done = m.side!.done;
  stand(c, n);
  expect(m.usable(c)?.kind).toBe('side');
  expect(idle(h, 4, () => { m.use(c, true, h.dt); return m.side!.got !== got || m.side!.done !== done; })).toBe(true);
  m.use(c, false, h.dt);
}
/** Nghỉ đủ giờ thì làm lại được từ đầu. */
function again(h: Bench) {
  const m = h.mode, s = m.side!;
  expect(s.done).toBe(1); expect(s.cool).toBeGreaterThan(m.time);
  expect(m.quest.open).toBe(false); expect(m.quest.targets()).toEqual([]);
  expect(s.cool - m.time).toBeLessThan(SIDE[s.kind].rest + 0.01);
  idle(h, s.cool - m.time - 0.5); expect(m.side!.cool).toBeGreaterThan(0);
  idle(h, 0.7);
  expect(m.side).toMatchObject({ got: 0, cool: 0, done: 1 });
  expect(m.quest.open).toBe(true);
}

describe('Việc riêng · chỗ đặt', () => {
  it('mỗi ải đúng một việc, mười hai việc khác nhau', () => {
    expect(new Set(BOSS_IDS.map((k) => sideOf(YARDS[k].waves))).size).toBe(12);
    expect(SIDE_KINDS.map((k) => sideOf(SIDE[k].yard))).toEqual([...SIDE_KINDS]);
  });
  it.each(SIDE_KINDS.filter((k) => k !== 'ray'))('%s · đứng được, tới được, không chồng vật che, máy, thùng đạn, miệng hang', (kind) => {
    const { h, m, s } = open(kind), r = room(m.stage), from = marks(m.stage, 'P')[2];
    for (const n of s.nodes) {
      const p = toRoom(m.stage, n.x, n.z), y = m.floorAt(n.x, n.z), high = n.look === 'nhu';
      if (high) { expect(n.y).toBeGreaterThanOrEqual(4.8); expect(n.y).toBeLessThanOrEqual(5.5); } else expect(n.y).toBe(y);
      expect(m.fits(n.x, y, n.z)).toBe(true);
      const gap = Math.min(...r.pieces.filter((q) => q.kind === 'solid' || q.kind === 'void').map((q) => Math.hypot(Math.max(0, Math.abs(p.x - q.x) - q.w / 2), Math.max(0, Math.abs(p.y - q.y) - q.d / 2))));
      expect(gap, `${n.look} ${n.id} cách vật che`).toBeGreaterThanOrEqual(0.8);
      for (const c of cavesOf(m.stage)) expect(Math.hypot(c.mouth.x - n.x, c.mouth.z - n.z), `${n.look} ${n.id} cách miệng hang`).toBeGreaterThanOrEqual(3);
      const near = (at: { x: number; z: number }) => Math.hypot(at.x - n.x, at.z - n.z);
      for (const [x, yy] of SPOTS[m.kind].at) expect(near(toWorld(m.stage, x, yy)), `${n.look} ${n.id} cách máy`).toBeGreaterThan(RULES.useRange * 2);
      for (const id of ['A', 'B', 'H']) for (const q of marks(m.stage, id)) expect(near(q), `${n.look} ${n.id} cách ${id}`).toBeGreaterThan(3);
      const end = h.nav.findPath(from.x, from.z, n.x, n.z, from.y, y)?.at(-1);
      expect(end && Math.hypot(end.x - n.x, end.z - n.z), `${n.look} ${n.id} tới được`).toBeLessThan(1.2);
      for (const o of s.nodes) if (o !== n) expect(near(o)).toBeGreaterThan(2);
    }
  });
});

describe('Việc riêng · từng việc', () => {
  it('can · quái gục rơi sọt, vác một sọt chậm đi, đủ năm sọt thì xe cân nện sóng', () => {
    const { h, m, s, a } = open('can'), ban = s.nodes[0];
    const drop = () => { const o = mob(m, ban.x + 5, ban.z); m.direct(h.chars[4], o, 1e6); return m.side!.nodes.at(-1)!; };
    const n = drop(), extra = drop();
    expect(n).toMatchObject({ look: 'sot', act: 'touch', by: -1 });
    stand(a, n); idle(h, 0.1);
    expect(m.side!.nodes.filter((v) => v.by === a.id)).toHaveLength(1);   // hai sọt cùng chỗ, chỉ vác một
    expect(m.quest.pace(a.id)).toBe(SIDE.can.slow); expect(m.quest.pace(h.chars[1].id)).toBe(1);
    expect(a.speedMul).toBeCloseTo(SIDE.can.slow);
    stand(a, ban); idle(h, 0.1);
    expect(m.side).toMatchObject({ got: 1, need: 5 }); expect(ban.hp).toBeCloseTo(0.2); expect(m.quest.pace(a.id)).toBe(1);
    // Người vác gục thì sọt nằm lại
    stand(h.chars[1], extra); idle(h, 0.1); const held = m.side!.nodes.find((v) => v.by === h.chars[1].id)!;
    m.slot(h.chars[1]).state = 'down'; m.slot(h.chars[1]).bleed = 20; idle(h, 0.1); expect(held.by).toBe(-1);
    stand(h.chars[1], ban);
    const foe = mob(m, ban.x + 8, ban.z), far = mob(m, ban.x + 21, ban.z), big = mob(m, ban.x - 8, ban.z, 'E');
    for (let i = 0; i < 6 && !m.side!.done; i++) { const v = m.side!.nodes.find((q) => q.look === 'sot' && q.by < 0) ?? drop(); stand(a, v); idle(h, 0.07); stand(a, ban); idle(h, 0.07); }
    expect(m.side!.done).toBe(1);
    expect(lost(foe)).toBeCloseTo(SIDE.can.blow.hurt); expect(lost(big)).toBeCloseTo(SIDE.can.blow.elite); expect(lost(far)).toBe(0);
    expect(fxOf(h, 'nova')[0]).toMatchObject({ s: 'can', r: SIDE.can.r });
    drop(); expect(m.side!.nodes).toHaveLength(1);   // đang nghỉ thì không rơi sọt
    m.mobs.clear(); again(h);
  });
  it('can · sọt nằm đất có giới hạn, quái chết trong hang không rơi', () => {
    const { h, m, s } = open('can'), ban = s.nodes[0];
    for (let i = 0; i < 9; i++) m.direct(h.chars[4], mob(m, ban.x + 4 + i * 0.3, ban.z), 1e6);
    expect(m.side!.nodes.filter((n) => n.look === 'sot')).toHaveLength(SIDE.can.loose);
    const inside = mob(m, ban.x, ban.z - 5), n = m.side!.nodes.length; inside.lair = 0; m.direct(h.chars[4], inside, 1e6);
    expect(m.side!.nodes).toHaveLength(n);
  });
  it('lat · giữ F ở cần, than đè dải trước toa đó, không đè sau lưng', () => {
    const { h, m, s } = open('lat'), car = s.nodes[2], f = fwd(car.yaw);
    const hit = mob(m, car.x + f.x * 8, car.z + f.z * 8), behind = mob(m, car.x - f.x * 5, car.z - f.z * 5), side = mob(m, car.x + f.x * 8 - f.z * 6, car.z + f.z * 8 + f.x * 6);
    for (const o of [hit, behind, side]) { o.state = 'stun'; o.until = 1e9; }
    hold(h, s.nodes[0]); idle(h, 1);
    expect(lost(hit)).toBeCloseTo(SIDE.lat.blow.hurt); expect(lost(behind)).toBe(0); expect(lost(side)).toBe(0);
    expect(fxOf(h, 'dump')[0]).toMatchObject({ s: 'lat', len: SIDE.lat.len, w: SIDE.lat.w });
    again(h);
  });
  it('voi · bắn vỡ van, vòi nước quét đẩy lùi và làm chậm', () => {
    const { h, m, s } = open('voi'), n = s.nodes[0], f = fwd(n.yaw), o = mob(m, n.x + f.x * 5, n.z + f.z * 5), x0 = Math.hypot(o.x - n.x, o.z - n.z);
    o.state = 'stun'; o.until = 1e9;
    smash(h, n); idle(h, SIDE.voi.dur + 0.2);
    expect(Math.hypot(o.x - n.x, o.z - n.z)).toBeGreaterThan(x0 + 1);
    expect(lost(o)).toBeCloseTo(SIDE.voi.blow.hurt); expect(o.chillMul).toBe(SIDE.voi.blow.chill[0]);
    expect(fxOf(h, 'jet')).toHaveLength(1);
    again(h);
  });
  it('ray · bắn vỡ đá thì toa lao thêm và tông quái, không vượt mốc của hiệp', () => {
    const { h, m, s } = open('ray'), cart = m.cart!;
    for (const c of h.chars) stand(c, toWorld(m.stage, 20, 30));   // không ai đẩy: chỉ còn quãng lao
    const ahead = m.cartSpot(3), o = mob(m, ahead.x, ahead.z); o.state = 'stun'; o.until = 1e9;
    smash(h, s.nodes[0]); idle(h, 1);
    expect(cart.went).toBeCloseTo(SIDE.ray.dash); expect(m.task!.got).toBeCloseTo(cart.went); expect(lost(o)).toBeCloseTo(SIDE.ray.blow.hurt);
    cart.went = m.task!.need - 1; m.quest.work.track = m.quest.work.track.map((_, i) => m.task!.need + 3 + i * 4);
    smash(h, s.nodes[1]); idle(h, 1);
    expect(cart.went).toBeLessThan(m.task!.need); expect(m.taskDone).toBe(false);
    smash(h, s.nodes[2]); expect(m.side!.done).toBe(1); again(h);
    expect(m.side!.nodes.every((n) => n.state === 'ready')).toBe(true);
  });
  it('ray · không ai bắn đá thì đẩy toa vẫn tới mốc cả ba hiệp', () => {
    const { h, m, a } = open('ray');
    for (const need of [30, 60, 90]) {
      expect(m.task!.need).toBe(need);
      idle(h, 60, () => { stand(a, { ...m.byCart(2, 0), y: 0 }); return m.taskDone; });
      expect(m.cart!.went).toBeCloseTo(need); expect(m.taskDone).toBe(true);
      if (need < 90) { m['startWave'](need / 30); hush(m); }
    }
    // Hiệp giữ toa: đá vỡ thì toa lao ra rồi lùi về đúng chỗ
    m['startWave'](3); hush(m); idle(h, SIDE.fail + 1, () => m.quest.targets().length > 0);
    const n = m.side!.nodes.find((v) => v.state === 'ready')!, at = m.cart!.went;
    smash(h, n); idle(h, 0.4); expect(m.cart!.went).toBeGreaterThan(at + 1); idle(h, 4); expect(m.cart!.went).toBeCloseTo(at);
    expect(RAIL_LEN).toBeGreaterThan(90);
  });
  it('hon · chỉ quái gục trong vòng bia sáng mới tính, Hộ vệ tính ba', () => {
    const { h, m, s } = open('hon'), n = s.nodes.find((v) => v.state === 'ready')!, kill = (dx: number, role: 'N1' | 'E' = 'N1') => { const o = mob(m, n.x + dx, n.z, role); o.max = o.hp = 10; m.mobs['die'](o); };
    expect(s.nodes.filter((v) => v.state === 'ready')).toHaveLength(1);
    kill(SIDE.hon.gather + 1); expect(m.side!.got).toBe(0);
    kill(2); kill(-2); expect(m.side!.got).toBe(2); expect(n.hp).toBeCloseTo(2 / 6);
    const o = mob(m, n.x + 9, n.z);
    kill(1, 'E'); kill(1); expect(m.side!.done).toBe(1); expect(lost(o)).toBeCloseTo(SIDE.hon.blow.hurt);
    m.mobs.clear(); again(h);
    expect(m.side!.nodes.find((v) => v.state === 'ready')!.id).not.toBe(n.id);
  });
  it('lo · kéo bễ nhiều nhịp, bỏ lâu thì nguội, đủ nóng thì xỉ chảy đốt quái', () => {
    const { h, m, s, b } = open('lo'), n = s.nodes[0];
    hold(h, n); hold(h, s.nodes[1], b); expect(m.side!.got).toBe(2); expect(n.hp).toBeCloseTo(0.4);
    idle(h, SIDE.lo.cold + 1.5); expect(m.side!.got).toBe(0);
    for (let i = 0; i < SIDE.lo.need; i++) hold(h, n);
    expect(m.side!.done).toBe(1); expect(fxOf(h, 'pour')).toHaveLength(2);
    const f = fwd(n.yaw), o = mob(m, n.x + f.x * 6, n.z + f.z * 6); o.state = 'stun'; o.until = 1e9;
    idle(h, 1.6); expect(lost(o)).toBeGreaterThan(SIDE.lo.blow.hurt * 2 - 1e-6); expect(o.chillMul).toBe(SIDE.lo.blow.chill[0]);
    again(h);
  });
  it.each([0, 1])('lo · nhịp cuối ở bễ %i thì xỉ chắn đúng hai hang bên đó, chỗ hai đoạn giao nhau không bỏng gấp đôi', (last) => {
    const { h, m, s } = open('lo'), n = s.nodes[last], other = s.nodes[1 - last];
    for (let i = 1; i < SIDE.lo.need; i++) hold(h, other);
    hold(h, n);
    const near = (x: number) => Math.sign(x - (n.x + other.x) / 2) === Math.sign(n.x - other.x), [cx, cy] = SIDE.lo.to[last], corner = toWorld(m.stage, cx, cy), y = m.floorAt(n.x, n.z);
    const caves = cavesOf(m.stage), put = (x: number, z: number) => { const o = mob(m, x, z); o.state = 'stun'; o.until = 1e9; return o; };
    const inX = (c: (typeof caves)[number]) => c.mouth.x + Math.sign(n.x - other.x) * -1 * Math.abs(corner.x - c.mouth.x);
    const at = caves.map((c) => ({ on: near(c.mouth.x), o: put(near(c.mouth.x) ? corner.x : inX(c), c.mouth.z) }));
    expect(at.filter((v) => v.on)).toHaveLength(2); expect(at).toHaveLength(4);
    const t0 = m.time; idle(h, 1.6); const beats = Math.floor((m.time - t0) / SIDE.lo.every) + 1;
    for (const v of at) if (v.on) { expect(lost(v.o)).toBeGreaterThan(0); expect(lost(v.o)).toBeLessThanOrEqual(SIDE.lo.blow.hurt * beats + 1e-6); } else expect(lost(v.o)).toBe(0);
    for (const e of fxOf(h, 'pour')) for (let d = 0; d <= e.len - 1; d += 1) { const f = fwd(e.yaw), x = e.x + f.x * d, z = e.z + f.z * d; expect(m.floorAt(x, z), 'rãnh nằm trên sàn phẳng').toBeCloseTo(y, 1); expect(m.fits(x, y, z), 'rãnh không xuyên vật che').toBe(true); }
  });
  it('bay · bẫy chỉ ăn quái trong vùng, dây tự căng lại, bắn hụt không tính', () => {
    const { h, m, s } = open('bay'), n = s.nodes[0];
    smash(h, n); expect(m.side!.got).toBe(0); expect(n.state).toBe('cool');
    idle(h, SIDE.bay.back + 0.1); expect(n.state).toBe('ready');
    const put = (v: SideNode) => [mob(m, v.x + 1, v.z), mob(m, v.x - 1, v.z), mob(m, v.x + SIDE.bay.r + 2, v.z)];
    const [p, , out] = put(n); smash(h, n);
    expect(m.side!.got).toBe(2); expect(lost(p)).toBeCloseTo(SIDE.bay.blow.hurt); expect(p.state).toBe('stun'); expect(lost(out)).toBe(0);
    for (const v of s.nodes.slice(1, 3)) { m.mobs.clear(); put(v); smash(h, v); }
    expect(m.side!.done).toBe(1); m.mobs.clear(); again(h);
  });
  it('guong · đứng vào bệ, luồng sáng theo hướng nhìn; hết sáng phải chờ', () => {
    const { h, m, s, a } = open('guong'), n = s.nodes[0];
    const o = mob(m, n.x, n.z - 8), off = mob(m, n.x + 6, n.z); for (const v of [o, off]) { v.state = 'stun'; v.until = 1e9; }
    stand(a, n); a.yaw = 0; a.pitch = 0; idle(h, 1.2);
    expect(n).toMatchObject({ state: 'lit', by: a.id }); expect(m.side!.beam![5]).toBeLessThan(n.z - 8);
    expect(lost(o)).toBeCloseTo(SIDE.guong.blow.hurt * 2); expect(lost(off)).toBe(0); expect(o.chill).toBeGreaterThan(m.time);
    a.yaw = Math.PI; idle(h, 0.1); expect(m.side!.beam![5]).toBeGreaterThan(n.z);
    idle(h, SIDE.guong.charge); expect(n.state).toBe('cool'); expect(m.side!.beam).toBeNull();
    stand(a, marks(m.stage, 'P')[0]); idle(h, SIDE.guong.refill + 0.2); expect(n.state).toBe('ready');
    m.side!.got = SIDE.guong.need - 1; mob(m, n.x, n.z - 8).state = 'stun'; stand(a, n); a.yaw = 0; idle(h, 0.7);
    expect(m.side!.done).toBe(1); expect(m.side!.beam).toBeNull();
    stand(a, marks(m.stage, 'P')[0]); again(h);
  });
  it('dua · chạm mốc đầu mới bấm giờ, đủ mốc thì cả đội nhanh; trễ thì hỏng lượt', () => {
    const { h, m, s, a, b } = open('dua');
    stand(a, s.nodes[2]); idle(h, 0.1); expect(m.side).toMatchObject({ got: 0, until: 0 });   // mốc chưa tới lượt
    stand(a, s.nodes[0]); idle(h, 0.1); expect(m.side!.got).toBe(1); expect(m.side!.until).toBeGreaterThan(m.time);
    expect(s.nodes.map((n) => n.state)).toEqual(['lit', 'ready', 'off', 'off', 'off']);
    stand(a, marks(m.stage, 'P')[0]); idle(h, SIDE.dua.secs + 0.2); expect(fxOf(h, 'fail')).toHaveLength(0); expect(m.side).toMatchObject({ got: 0, until: 0 }); expect(m.side!.cool).toBeLessThanOrEqual(m.time);   // chỉ chạy ngang mốc 1: không báo hỏng
    for (const k of [0, 1]) { stand(a, s.nodes[k]); idle(h, 0.1); }
    idle(h, SIDE.dua.secs + 0.2); expect(fxOf(h, 'fail')).toHaveLength(1); expect(m.side!.got).toBe(0);
    idle(h, SIDE.fail + 0.2);
    for (const [i, n] of s.nodes.entries()) { stand(i % 2 ? b : a, n); idle(h, 0.1); }   // hai người nối nhau
    expect(m.side!.done).toBe(1); expect(m.slot(h.chars[4]).haste.mul).toBe(SIDE.dua.haste);
    h.chars[4].slots.primary!.mag = 0; h.chars[4].startReload(h.time); const end = h.chars[4].reloadEnd; idle(h, 1);
    expect(h.chars[4].reloadEnd).toBeCloseTo(end - (SIDE.dua.reload - 1), 1);
    for (const c of [a, b]) stand(c, marks(m.stage, 'P')[0]);
    again(h);
  });
  it('dua · quãng đường chạy kịp giờ với súng trường', () => {
    const p = SIDE.dua.at, len = p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0), { a } = open('dua');
    a.speedMul = 1; expect(len / a.maxSpeed()).toBeLessThan(SIDE.dua.secs * 0.85); expect(len / a.maxSpeed()).toBeGreaterThan(SIDE.dua.secs * 0.45);
  });
  it('bang · nhũ rơi trễ, đóng băng quái bên dưới, đủ ba lần trúng', () => {
    const { h, m, s } = open('bang');
    smash(h, s.nodes[3]); idle(h, 1); expect(m.side!.got).toBe(0);   // rơi chỗ trống
    for (const n of s.nodes.slice(0, 3)) {
      const o = mob(m, n.x + 1, n.z); smash(h, n); expect(lost(o)).toBe(0); idle(h, SIDE.bang.fall + 0.1);
      expect(lost(o)).toBeCloseTo(SIDE.bang.blow.hurt); expect(o.state).toBe('stun'); m.mobs.clear();
    }
    expect(m.side!.done).toBe(1); expect(fxOf(h, 'ice')).toHaveLength(4);
    again(h); expect(s.nodes.every((n) => n.state === 'ready')).toBe(true);
  });
  it('set · ba cuộn trong vài giây, sét chỉ ăn quái giữa ba cuộn; chậm thì tắt', () => {
    const { h, m, s } = open('set'), mid = { x: (s.nodes[0].x + s.nodes[1].x + s.nodes[2].x) / 3, z: (s.nodes[0].z + s.nodes[1].z + s.nodes[2].z) / 3 };
    smash(h, s.nodes[0]); expect(s.nodes[0].state).toBe('lit'); idle(h, SIDE.set.secs + 0.2);
    expect(fxOf(h, 'fail')).toHaveLength(1); idle(h, SIDE.fail + 0.2); expect(s.nodes[0].state).toBe('ready');
    const o = mob(m, mid.x, mid.z), out = mob(m, s.nodes[0].x - 8, s.nodes[0].z);
    for (const n of s.nodes) smash(h, n);
    expect(m.side!.done).toBe(1); expect(lost(o)).toBeCloseTo(SIDE.set.blow.hurt); expect(lost(out)).toBe(0);
    expect(fxOf(h, 'chain')[0].pts).toHaveLength(12);
    m.mobs.clear(); again(h);
  });
  it('set · tam giác nới biên', () => {
    const t = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 0, z: 10 }];
    expect([inTriangle(t, 2, 2, 0), inTriangle(t, 8, 8, 0), inTriangle(t, -1, 5, 0.5), inTriangle(t, -1, 5, 1.5)]).toEqual([true, false, false, true]);
    expect(inTriangle([...t].reverse(), 2, 2, 0)).toBe(true);
  });
  it('trong · nháy theo thứ tự, bắn đúng thứ tự thì choáng cả sân, sai thì hỏng lượt', () => {
    const { h, m, s } = open('trong'), T = SIDE.trong, seq = () => m.quest.work.seq;
    const shown: number[] = [];
    idle(h, T.beat * 6, () => { const l = s.nodes.find((n) => n.state === 'lit'); if (l && shown.at(-1) !== l.id) shown.push(l.id); return s.nodes.every((n) => n.state === 'ready'); });
    expect(shown).toEqual(seq()); expect([...shown].sort()).toEqual([0, 1, 2, 3]);
    smash1(h, s.nodes[seq()[2]]); expect(m.side!.got).toBe(0); expect(fxOf(h, 'fail')).toHaveLength(0);   // đạn lạc trước tiếng đầu
    smash1(h, s.nodes[seq()[0]]); expect(m.side!.got).toBe(1); expect(s.nodes[seq()[0]].n).toBe(1);
    smash1(h, s.nodes[seq()[2]]); expect(fxOf(h, 'fail')).toHaveLength(1); expect(m.side!.got).toBe(0);
    const ready = () => idle(h, 20, () => m.quest.open && s.nodes.every((n) => n.state === 'ready'));
    idle(h, SIDE.fail + 0.1); expect(ready()).toBe(true);
    const o = mob(m, s.nodes[0].x, s.nodes[0].z + 6), big = mob(m, s.nodes[3].x, s.nodes[3].z + 6, 'E');
    for (const id of [...seq()]) smash1(h, s.nodes[id]);
    expect(m.side!.done).toBe(1); expect(o.state).toBe('stun'); expect(big.state).not.toBe('stun'); expect(lost(o)).toBeCloseTo(T.blow.hurt); expect(lost(big)).toBeCloseTo(T.blow.elite);
    m.mobs.clear(); idle(h, T.rest + 0.2); expect(m.side).toMatchObject({ got: 0, cool: 0 });
  });
});
/** Đúng một viên vào trống. */
function smash1(h: Bench, n: SideNode) { h.mode.quest.shot(n.id, 30, h.chars[0]); }

describe('Việc riêng · nối với trận', () => {
  it('thưởng cả đội đạn, máu và điểm cho người góp; người không bị hại', () => {
    const { h, m, s, a, b } = open('lat');
    for (const c of h.chars) { c.health = 50; c.slots.primary!.reserve = 0; }
    hold(h, s.nodes[0]);
    for (const c of h.chars) { expect(c.health).toBe(50 + SIDE.reward.heal); expect(c.slots.primary!.reserve).toBeGreaterThan(0); }
    expect(m.slot(a).score.objectives).toBe(1); expect(m.slot(b).score.objectives).toBe(0);
    const car = s.nodes[2], f = fwd(car.yaw); stand(b, { x: car.x + f.x * 4, y: 0, z: car.z + f.z * 4 }); idle(h, 1.5); expect(b.health).toBe(50 + SIDE.reward.heal);
  });
  it('xong việc thì súng cả đội mạnh lên một lúc rồi hết; đòn của việc riêng không được nhân', () => {
    const { h, m, s, b } = open('lat'), gun = b.slots.primary!.def, ref = { kind: 'mob' as const, id: -1, part: 'body', t: 0 }, base = m.gunScale(b, gun, ref), R = SIDE.reward;
    const car = s.nodes[2], f = fwd(car.yaw);
    hold(h, s.nodes[0]); const o = mob(m, car.x + f.x * 4, car.z + f.z * 4); expect(m.gunScale(b, gun, ref) / base).toBeCloseTo(R.power);
    const g = bench('thuong', 7, 5), guest = new VucDaMode(g, 'de', 42, true); g.time = h.time + 90;
    guest.applyNet(JSON.parse(JSON.stringify({ ...m.net(), u: [] }))); expect(guest.side!.boost - guest.time).toBeCloseTo(m.side!.boost - m.time, 1);
    expect(sideHtml(m, b, 0)).toContain('+15% sát thương súng');
    idle(h, 1.5); expect(lost(o)).toBeCloseTo(SIDE.lat.blow.hurt);
    idle(h, R.keep); expect(m.gunScale(b, gun, ref)).toBeCloseTo(base); expect(sideHtml(m, b, 0)).toContain('làm lại sau');
    expect(SIDE_KINDS.every((k) => SIDE[k].rest > R.keep)).toBe(true);   // không cộng dồn
    m['startStation'](); expect(m.quest.power).toBe(1);
  });
  it('dòng thưởng ghi đúng số của từng việc', () => {
    expect(sidePrize('can')).toBe('Cả đội: +50% đạn, +25 máu, +15% sát thương súng (15 giây)');
    expect(sidePrize('lat')).toContain('+25% đạn'); expect(sidePrize('dua')).toContain('+12% tốc chạy, +30% tốc nạp đạn (10 giây)');
  });
  it.each(SIDE_KINDS)('%s · nói trước làm xong được gì, lúc nghỉ và giữa hiệp thì ẩn', (kind) => {
    const { h, m, a } = open(kind), says = (since: number) => sideHtml(m, a, since).includes(sideOffer(kind));
    expect(sideOffer(kind)).toContain(`+${SIDE.reward.heal} máu`); expect(says(0)).toBe(true); expect(says(99)).toBe(true);
    m.quest.done(m.side!.nodes[0]); expect(says(0)).toBe(false); idle(h, SIDE[kind].rest + 0.2); expect(says(99)).toBe(true);
    m['setPhase']('gap', RULES.waveGap); expect(says(0)).toBe(false);
  });
  it('giữ tiến độ qua hiệp, bỏ lượt đang bấm giờ lúc nghỉ, cất hết khi về trạm; vào trận boss thì bày lại', () => {
    const { h, m, s, a } = open('lo'), n = s.nodes[0];
    hold(h, n); m['setPhase']('gap', RULES.waveGap); idle(h, 1); expect(m.side!.got).toBe(1); expect(m.usable(a)).toBeNull();
    idle(h, RULES.waveGap); expect(m.phase).toBe('wave'); expect(m.wave).toBe(1); expect(m.side!.got).toBe(1);
    m['startStation'](); idle(h, 0.1); expect(m.side).toBeNull();
    const d = open('dua'); stand(d.a, d.s.nodes[0]); idle(d.h, 0.1); expect(d.m.side!.until).toBeGreaterThan(0);
    d.m['setPhase']('gap', RULES.waveGap); stand(d.a, marks(d.m.stage, 'P')[0]); idle(d.h, 0.1); expect(d.m.side).toMatchObject({ got: 0, until: 0 });
    d.m['startStation'](); idle(d.h, 0.1); expect(d.m.side).toBeNull(); d.m['startBoss'](); expect(d.m.side).toMatchObject({ kind: 'dua', got: 0, done: 0 });
  });
  it.each(SIDE_KINDS)('%s · không ai làm việc riêng thì hiệp vẫn qua được', (kind) => {
    const { h, m } = open(kind);
    m['groups'] = []; m.task!.got = m.task!.need; m.mobs.clear();
    idle(h, 0.1); expect(m.phase).toBe('gap');
  });
  it.each(SIDE_KINDS)('%s · máy khách dựng lại đủ từ một gói', (kind) => {
    const { h, m, s, a } = open(kind);
    if (kind === 'can') { m.direct(h.chars[4], mob(m, s.nodes[0].x + 5, s.nodes[0].z), 1e6); stand(a, m.side!.nodes[1]); }
    if (kind === 'guong' || kind === 'dua') stand(a, s.nodes[0]);
    idle(h, 1);
    const g = bench('thuong', 7, 5), guest = new VucDaMode(g, 'de', 42, true), pack = m.net();
    g.time = h.time + 90;
    guest.applyNet(JSON.parse(JSON.stringify({ ...pack, u: [] })));
    const x = guest.side!, y = m.side!;
    expect(x).toMatchObject({ kind, yard: y.yard, got: y.got, need: y.need, done: 0 });
    expect(x.nodes.map((n) => [n.id, n.look, n.act, n.state, n.n, n.by])).toEqual(y.nodes.map((n) => [n.id, n.look, n.act, n.state, n.n, n.by]));
    x.nodes.forEach((n, i) => { for (const k of ['x', 'y', 'z', 'yaw', 'hp'] as const) expect(n[k]).toBeCloseTo(y.nodes[i][k], 1); });
    if (y.until) expect(x.until - guest.time).toBeCloseTo(y.until - m.time, 1); else expect(x.until).toBe(0);
    expect(!!x.beam).toBe(!!y.beam); expect(guest.quest.pace(a.id)).toBe(m.quest.pace(a.id));
    expect(guest.quest.targets().map((v) => v.id)).toEqual(m.quest.targets().map((v) => v.id));
    expect(JSON.stringify(pack.si).length).toBeLessThan(900);
    guest.applyNet(JSON.parse(JSON.stringify({ ...pack, u: [], si: 0 }))); expect(guest.side).toBeNull();
    for (const n of y.nodes) expect(SIDE_STATES).toContain(n.state);
  });
  it('lưu giữa lượt rồi chạy tiếp: tiến độ và người đang vác còn nguyên, đổi đúng mã người', () => {
    const { h, m, s, a } = open('can');
    m.direct(h.chars[4], mob(m, s.nodes[0].x + 5, s.nodes[0].z), 1e6); stand(a, m.side!.nodes[1]); idle(h, 0.1);
    m.side!.got = 2;
    const snap = JSON.parse(JSON.stringify(m.dump())), g = bench('thuong', 9, 5), n = g.mode;
    n.resume(snap);
    expect(n.side).toMatchObject({ kind: 'can', got: 2 }); expect(n.side!.nodes[1].by).toBe(g.chars[0].id);
    idle(g, RULES.thaw + 0.2); expect(n.side!.nodes[1].by).toBe(g.chars[0].id);
    delete snap.side; const o = bench('thuong', 9, 5); o.mode.resume(snap); expect(o.mode.side).toBeNull();   // lượt lưu chưa có việc riêng
  });
  it.each(['trong', 'hon'] as const)('%s · cùng seed thì cùng thứ tự, khác seed thì khác', (kind) => {
    const draw = (seed: number) => { const { h, m } = open(kind, seed), w = m.quest.work, out = [[...w.seq], w.live]; m.quest.done(m.side!.nodes[0]); idle(h, SIDE[kind].rest + 0.2); return JSON.stringify([out, w.seq, m.quest.work.live]); };
    const all = [1, 2, 3, 4, 5, 6].map(draw);
    expect([1, 2, 3, 4, 5, 6].map(draw)).toEqual(all); expect(new Set(all).size).toBeGreaterThan(1);
  });
  it('mọi loài lính đều chịu được đòn việc riêng, còn máu dương', () => { for (const k of SIDE_KINDS) { const S = SIDE[k]; if ('blow' in S) { expect(S.blow.hurt).toBeLessThanOrEqual(0.6); expect(S.blow.elite).toBeLessThanOrEqual(0.18); } } expect(Object.keys(MOBS)).toHaveLength(60); });
});

describe('Việc riêng · bot', () => {
  it('đạn lạc của bot không tính; bot chỉ bắn khi đáng, người thật đứng gần vẫn làm', () => {
    const { h, m, s } = open('bay'), bot = h.chars[4], n = s.nodes[0]; bot.human = false;
    for (const c of h.chars) stand(c, marks(m.stage, 'P')[0]);
    expect(m.quest.shot(n.id, 1e3, bot)).toBeNull(); expect(n.state).toBe('ready');
    mob(m, n.x + 1, n.z); mob(m, n.x - 1, n.z);
    expect(m.quest.tempt()).toBeNull();   // mới vào hiệp: để phần cho người thật
    m.quest.work.botAt = 0; expect(m.quest.tempt()?.id).toBe(n.id);
    stand(h.chars[0], n); expect(m.quest.tempt()?.id).toBe(n.id); stand(h.chars[0], marks(m.stage, 'P')[0]);
    expect(m.quest.shot(n.id, 1e3, bot)).toBe(true); expect(m.side!.got).toBe(2);
    expect(m.quest.work.botAt).toBeGreaterThan(m.time);
  });
  it('bot kỹ thuật tự ra kéo cần lật toa khi quái đứng trong dải', () => {
    const h = bench('thuong', 5), m = h.mode;
    m.jump(1, bossAt(SIDE.lat.yard)); m['startWave'](0); hush(m); m.task!.got = m.task!.need; m.quest.work.botAt = 0;
    const car = m.side!.nodes[2], f = fwd(car.yaw);
    for (const d of [9, 12, 14]) { const o = mob(m, car.x + f.x * d, car.z + f.z * d); o.max = o.hp = 1e6; o.state = 'stun'; o.until = 1e9; }
    h.run(25, () => m.side!.done > 0); expect(m.side!.done).toBe(1);
  });
});

/** Người dùng 2026-12-31: "các nhiệm vụ vẫn giữ đến lúc gặp boss và nó giúp mình bắn với boss". */
describe('Việc riêng · kết liễu boss', () => {
  /** Vào thẳng trận boss của ải có việc `kind`; quái không tự ra. `men`: số người thật. */
  function duel(kind: SideKind, men = 5, seed = 7) {
    const h = bench('thuong', seed, men), m = h.mode;
    m.jump(3, bossAt(SIDE[kind].yard), 'boss');
    const boss = m.boss!; boss.skipIntro(); idle(h, 0.1);
    const quiet = () => { m['groups'] = [[squad(m.kind, 'N1')]]; m['nextGroup'] = 1e9; m['addsAt'] = 1e9; m['pendingMobs'] = []; m.mobs.clear(); };
    quiet(); for (const c of h.chars) m.slot(c).guard = 1e9;
    const home = { x: boss.x, z: boss.z };
    expect(m.side!.kind).toBe(kind);
    /** Chạy trận mà boss bị giữ ở `at`. */
    const held = (at: { x: number; z: number }, secs: number, until: () => boolean = () => false) => { for (const end = h.time + secs; h.time < end;) { boss.x = at.x; boss.z = at.z; idle(h, h.dt / 2); if (until()) return true; } return false; };
    return { h, m, boss, home, held, quiet, a: h.chars.find((v) => v.human)! };
  }
  /** Bào boss tới lúc hoá điên. */
  function rage(kind: SideKind, men = 5) {
    const d = duel(kind, men), { h, m, boss, a } = d;
    boss.phase = 2; boss.puzzle.load(2); boss.hp = boss.max * 0.2; m.directBoss(a, 1e9); idle(h, h.dt * 1.5); d.quiet();
    expect(boss.fin).toBe(1); expect(m.quest.open).toBe(true);
    return d;
  }
  /** Làm trọn một lượt; boss bị giữ ở `at`, muốn đứng đâu thì đứng. */
  function turn(kind: SideKind, d: ReturnType<typeof duel>, at = d.home) {
    const { h, m, boss, held, a } = d, s = m.side!, won = () => m.quest.work.kill !== null || boss.state === 'dead';
    const shoot = (n: SideNode) => { for (let i = 0; i < 80 && m.quest.aim(n.id); i++) m.quest.shot(n.id, 90, a); };
    const gather = (n: SideNode, i: number) => { const o = mob(m, n.x + 2 + i * 0.1, n.z + 2); o.max = o.hp = 10; m.mobs['die'](o); };
    switch (kind) {
      case 'can': for (let i = 0; i < SIDE.can.need; i++) { const n = m.side!.nodes[0]; gather({ ...n, x: n.x + 3 }, 0); stand(a, m.side!.nodes.find((v) => v.look === 'sot')!); held(at, 0.1); stand(a, n); held(at, 0.1); } break;
      case 'lat': for (const n of s.nodes.filter((v) => v.act === 'use')) { expect(won(), 'một cần chưa đủ').toBe(false); hold(h, n); } break;
      case 'lo': for (let i = 0; i < SIDE.lo.need; i++) hold(h, m.side!.nodes[0]); break;
      case 'hon': { const n = s.nodes.find((v) => v.state === 'ready')!; stand(a, n); for (let i = 0; i < SIDE.hon.need; i++) gather(n, i); break; }
      case 'voi': case 'bay': case 'bang': case 'ray': for (const n of [...s.nodes]) { expect(won(), 'chưa đủ món').toBe(false); shoot(n); held(at, 0.7); } break;
      case 'set': for (const n of s.nodes) shoot(n); break;
      case 'guong': stand(a, s.nodes[0]); held(at, 12, () => { a.yaw = Math.atan2(-(boss.x - a.pos.x), -(boss.z - a.pos.z)); a.pitch = 0; return won(); }); break;
      case 'dua': for (const n of [...s.nodes]) { stand(a, n); held(at, 0.15); } break;
      case 'trong': held(at, 20, () => { const n = m.side!.nodes.find((v) => m.quest.aim(v.id) && v.id === m.quest.work.seq[m.side!.got]); if (n) m.quest.shot(n.id, 30, a); return won(); }); break;
    }
  }
  it.each(SIDE_KINDS)('%s · boss còn nhiều máu thì việc riêng tắt, thẻ chỉ một dòng, không dấu chỉ chỗ', (kind) => {
    const { m, a } = duel(kind), s = m.side!;
    expect(m.quest.open).toBe(false); expect(m.quest.targets()).toEqual([]); expect(s.nodes.every((n) => n.state === 'off')).toBe(true); expect(sideMarks(m, a, 0)).toEqual([]);
    const html = sideHtml(m, a, 0); expect(html).toContain(SIDE_TEXT[kind].name); expect(html).toContain('9% máu'); expect(html).not.toContain('<small');
    const n = s.nodes[0], o = mob(m, n.x + 2, n.z + 2); o.hp = 1; m.mobs['die'](o); expect(m.side!.got).toBe(0); expect(m.side!.nodes.some((v) => v.look === 'sot')).toBe(false);
  });
  it('súng chỉ bào được tới 9% máu, ở hình thái nào cũng vậy; tới đó thì giáp kín, đạn vô hiệu, boss ra đòn dồn hơn và bỏ chiêu phá giáp', () => {
    const { h, m, boss, a } = duel('voi'), low = boss.max * SIDE.fin.at;
    m.directBoss(a, 1e9); expect(boss.hp).toBeCloseTo(low); expect(boss.fin).toBe(0);
    expect(idle(h, 20, () => boss.fin === 1)).toBe(true); expect(boss.phase).toBe(2);   // sang hình thái cuối đã rồi mới hoá điên
    expect(h.events.some((v) => v.ev?.k === 'final')).toBe(true); expect(boss.hurt(1e9)).toBe(0); expect(boss.weak).toBeNull();
    const used = new Set<string>(); idle(h, 60, () => { for (const c of h.chars) { m.slot(c).guard = 1e9; c.health = 100; } if (boss.action) used.add(boss.action); expect(boss.puzzle.active).toBe(false); return false; });
    expect(used.has('C')).toBe(false); expect(used.size).toBeGreaterThan(1); expect(boss.hp).toBeCloseTo(low); expect(boss.state).not.toBe('dead');
  });
  it.each(SIDE_KINDS)('%s · làm xong một lượt thì boss gục, đứng tít góc sân cũng trúng, điểm ghi cho người làm', (kind) => {
    const d = rage(kind), { h, m, boss, a } = d, R = room(m.stage), far = marks(m.stage, 'P')[0], left = boss.hp, was = m.slot(a).score.damage;
    const at = Math.hypot(far.x - d.home.x, far.z - d.home.z) > 5 ? { x: far.x, z: far.z } : d.home; expect(R).toBeTruthy();
    turn(kind, d, at);
    expect(boss.fin).toBe(2); expect(boss.attacking).toBe(false); if (kind !== 'ray') expect(boss.hp).toBe(left);   // toa có thể đã lao tới nơi rồi
    d.held(at, 3, () => boss.state === 'dead'); idle(h, 0.1);
    expect(boss.state).toBe('dead'); expect(m.phase).toBe('slain'); expect(m.slot(a).score.damage).toBeGreaterThanOrEqual(was + left - 1); expect(m.side).toBeNull();
  });
  it('hỏng lượt thì boss không hồi máu và làm lại được gần như ngay', () => {
    const { h, m, boss } = rage('dua'), hp = boss.hp; m.quest.miss(m.side!.nodes[0]); expect(m.quest.open).toBe(false);
    idle(h, SIDE.fin.miss + 0.2); expect(m.quest.open).toBe(true); expect(boss.hp).toBe(hp); expect(m.side!.got).toBe(0);
  });
  it('hoá điên thì đồng đội đã bị loại được trở lại; chỉ còn một người đứng quái vẫn ra để có sọt than', () => {
    const d = duel('can', 1), { h, m, boss, a } = d; for (const c of h.chars) if (c !== a) m.slot(c).state = 'out';
    boss.phase = 2; boss.puzzle.load(2); boss.hp = boss.max * 0.2; m['groups'] = []; m['nextGroup'] = 0; m.directBoss(a, 1e9); idle(h, h.dt * 1.5);
    expect(h.chars.every((c) => m.slot(c).state === 'up')).toBe(true);
    for (const c of h.chars) if (c !== a) m.slot(c).state = 'out';
    expect(idle(h, 12, () => { m.slot(a).guard = 1e9; a.health = 100; return m.mobs.list.length > 0; })).toBe(true);
  });
  it('boss vừa hoá điên thì bot chờ người đọc việc rồi mới nhận; bot chưa nhận việc thì đạn không tính', () => {
    const { m, h, a } = rage('voi', 1), bot = h.chars.find((c) => !c.human)!, n = m.side!.nodes[0];
    expect(m.quest.tempt()).toBeNull(); expect(m.quest.chore(bot)).toBeNull(); expect(m.quest.shot(n.id, 30, bot)).toBeNull(); expect(m.quest.shot(n.id, 30, a)).toBe(false);
    m.quest.work.botAt = 0; expect(m.quest.chore(bot)).not.toBeNull(); expect(m.quest.shot(n.id, 30, bot)).toBeNull(); m.quest.send(bot); expect(m.quest.shot(n.id, 30, bot)).toBe(false);
  });
  it.each(SIDE_KINDS)('%s · người chơi đứng yên thì bot vẫn kết liễu được', (kind) => {
    const { h, m, boss } = rage(kind, 1); m['groups'] = []; m['nextGroup'] = m['addsAt'] = 0;
    h.run(150, () => { for (const c of h.chars) if (c.alive) { m.slot(c).guard = 1e9; c.health = 100; } return boss.state === 'dead'; });
    expect(boss.state, `${kind} ${m.side?.got}/${m.side?.need}`).toBe('dead');
  }, 60_000);
  it.each(SIDE_KINDS)('%s · không còn người chơi nào đứng thì bot tự kết liễu, trận không kẹt', (kind) => {
    const { h, m, boss, a } = rage(kind, 1); m.slot(a).state = 'out'; m['groups'] = []; m['nextGroup'] = m['addsAt'] = 0;
    h.run(150, () => { for (const c of h.chars) if (c !== a && c.alive) { m.slot(c).guard = 1e9; c.health = 100; } return boss.state === 'dead'; });
    expect(boss.state, `${kind} ${m.side?.got}/${m.side?.need}`).toBe('dead');
  }, 60_000);
  it('đòn kết liễu đã tung ra mà cả đội gục thì vẫn thắng ải', () => {
    const d = rage('set'), { h, m } = d; turn('set', d); for (const c of h.chars) { m.slot(c).guard = 0; m.hurt(c, 999, 'fall', c.pos); }
    idle(h, 0.1); expect(m.phase).toBe('slain');
  });
  it('sân không có việc riêng thì bắn là gục', () => { const { m, a, boss } = duel('voi'); m.side = null; m.directBoss(a, 1e9); expect(boss.state).toBe('dead'); });
  it('lưu lúc boss hoá điên rồi chơi tiếp, và máy khách, đều thấy đúng tình trạng', () => {
    const d = rage('bay'), { h, m, boss, a } = d; m.quest.shot(0, 1e3, a); expect(m.side!.got).toBe(1);
    const g = bench('thuong', 7, 5), guest = new VucDaMode(g, 'de', 42, true); g.time = h.time + 90; guest.applyNet(JSON.parse(JSON.stringify({ ...m.net(), u: [] })));
    expect(guest.boss!.fin).toBe(1); expect(guest.quest.open).toBe(true); expect(guest.side!.need).toBe(SIDE.fin.need.bay); expect(sideHtml(guest, a, 0)).toContain(SIDE_BOSS.bay);
    const snap = JSON.parse(JSON.stringify(boss.dump())); boss.fin = 0; boss.load(snap, (v) => v); expect(boss.fin).toBe(1);
    const side = JSON.parse(JSON.stringify(m.quest.dump())); m.quest.load(side, (v) => v); expect(m.side!.got).toBe(1); expect(m.quest.open).toBe(true);
  });
  it('ray · toa nằm trên ray lúc vào trận, đá né mọi đạo cụ phá giáp', () => {
    const { m } = rage('ray'), S = SIDE.ray, s = m.side!, props = PUZZLES[m.kind].flatMap((p) => Object.values(p.props).map((o) => m.spot(o.x, o.y)));
    expect(m.cart!.went).toBe(S.start); expect(s.nodes).toHaveLength(S.need);
    for (const n of s.nodes) for (const p of props) expect(Math.hypot(n.x - p.x, n.z - p.z)).toBeGreaterThan(S.off - 0.01);
  });
  it('món nhiệm vụ không đứng chồng lên đạo cụ phá giáp', () => {
    for (const kind of SIDE_KINDS) if (kind !== 'ray') {
      const { m } = duel(kind), props = PUZZLES[m.kind].flatMap((p) => Object.values(p.props).map((o) => ({ ...m.spot(o.x, o.y), up: LOOKS[o.look].y0 > 2.5 ? LOOKS[o.look].y0 : 0 })));
      for (const n of m.side!.nodes) for (const p of props) if (SIDE.solid[n.look]) expect(Math.hypot(n.x - p.x, n.z - p.z, p.up), `${kind} ${n.look} ${n.id}`).toBeGreaterThan(3);   // móc treo dưới cầu cao hơn 4 m thì bàn cân đứng dưới không vướng
    }
  });
  it.each(SIDE_KINDS)('%s · hoá điên thì thẻ mở đủ cách làm, có dấu chỉ chỗ kể cả khi đứng xa', (kind) => {
    const { m, a } = rage(kind); if (kind === 'trong') for (const n of m.side!.nodes) n.state = 'ready';
    const html = sideHtml(m, a, 99); expect(html).toContain(kind === 'trong' ? 'Tới lượt bạn' : SIDE_BOSS[kind]); expect(html).toContain('kết liễu boss'); expect(sideOffer(kind, true)).toBe('Hoàn thành: kết liễu boss');
    if (kind === 'can') return;   // chưa quái nào rơi sọt
    const l = sideMarks(m, a, 99); expect(l.length).toBeGreaterThan(0); expect(l.every((o) => o.edge)).toBe(true);
  });
  it('quái con ra liên tục tới khi boss đổi hình thái', () => {
    const h = bench('thuong', 7, 5), m = h.mode; m.jump(3, 'suu', 'boss'); m.boss!.skipIntro(); idle(h, 0.1);
    let born = 0, seen = new Set<number>(), top = 0;
    idle(h, 90, () => { for (const c of h.chars) { m.slot(c).guard = 1e9; c.health = 100; } for (const o of m.mobs.list) if (!seen.has(o.id)) { seen.add(o.id); born++; } top = Math.max(top, m.mobs.list.length); if (m.mobs.list.length > 4) for (const o of [...m.mobs.list]) if (o.lair < 0) m.mobs['die'](o); return false; });
    expect(m.boss!.phase).toBe(0); expect(born).toBeGreaterThan(20); expect(top).toBeLessThanOrEqual(RULES.spawn.bossCap + 1);
  });
});
