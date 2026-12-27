import { describe, expect, it } from 'vitest';
import { BOSSES, MOB_KINDS, PACE, RULES, TIERS, type Tier } from '../../src/game/vucDa/config';
import { maxHp, nadeDamage, noUps, planWave, points, seeded, TOTAL_MOBS, WAVES, waveSize } from '../../src/game/vucDa/rules';
import { cavesOf, inCave, inRoom, marks, room, toWorld } from '../../src/world/kheVong/layout';
import { beatsBetween, sceneCam, sceneFrame, SCENES, type SceneId } from '../../src/game/vucDa/cutscene';
import { FUN_MODES } from '../../src/ui/hubData';
import { inside } from '../../src/game/vucDa/strikes';
import { bench, idle, sidesOf } from './drive';
import { blockedAt } from '../../src/world/collision';
import type { VucImpact } from '../../src/game/vucDa/mode';
import { WEAPONS } from '../../src/game/weapons';
import { GUN_TABS, itemsOf } from '../../src/ui/gunTabs';

describe('Vực Đá: số liệu', () => {
  it('nằm trong Đấu giải trí', () => { expect(FUN_MODES.some((m) => m.id === 'vucda')).toBe(true); });
  it('10 đợt, đúng 212 quái gốc, chia nhóm không mất con nào', () => {
    expect(WAVES.length).toBe(10); expect(TOTAL_MOBS).toBe(212);
    for (const w of WAVES) { const all = planWave(w, seeded(3)).flat(); expect(all.length).toBe(waveSize(w)); for (const k of MOB_KINDS) expect(all.filter((v) => v === k).length).toBe(w.count[k]); }
  });
  it('lựu đạn giảm dần theo khoảng cách', () => { expect(nadeDamage(0)).toBe(RULES.nade.damage); expect(nadeDamage(RULES.nade.radius)).toBe(0); expect(nadeDamage(1)).toBeGreaterThan(nadeDamage(2)); });
  it('máu và điểm theo nâng cấp', () => { expect(maxHp({ ...noUps(), life: 1 })).toBe(RULES.hp + 20); expect(points({ damage: 0, rescues: 1, objectives: 0, stages: 0 })).toBe(RULES.score.rescue); });
});

describe('Vực Đá: vòng đời trận', () => {
  it('Thiết Giác gục cạnh trụ hãm: trụ không che thân nó trong phim', () => {
    const boxes = bench().boxes, clear = (x: number, y: number, z: number) => !blockedAt(boxes, x, y - 0.2, z, 0.25, 0.4);
    for (const p of marks(2, 'R')) {
      const q = boxes.find((v) => p.x > v.minX && p.x < v.maxX && p.z > v.minZ && p.z < v.maxZ && v.maxY > 1)!;
      for (let a = 0; a < 32; a++) {
        const yaw = (a * Math.PI) / 16, b = { x: p.x + Math.sin(yaw) * 4, z: p.z + Math.cos(yaw) * 4, yaw };
        if (!inRoom(2, b.x, b.z, 3)) continue;
        const f = sceneFrame('chet_thiet_giac', b, clear);
        for (let t = 0; t < 5; t += 0.2) {
          const c = sceneCam('chet_thiet_giac', t, f);
          for (let k = 0.02; k < 0.98; k += 0.02) {
            const x = c.x + (b.x - c.x) * k, y = c.y + (2.5 - c.y) * k, z = c.z + (b.z - c.z) * k;
            expect(x > q.minX && x < q.maxX && z > q.minZ && z < q.maxZ && y < q.maxY, `góc ${a}, giây ${t.toFixed(1)}`).toBe(false);
          }
        }
      }
    }
  });
  it('bắn đầu bọc giáp Thiết Giác: báo trúng giáp, không báo trúng đầu', () => {
    const b = bench(), hits: (VucImpact | undefined)[] = [];
    b.mode['enterStage'](2, true); b.mode['startBoss']();
    const o = b.mode.boss!; o.state = 'ready';
    b.vucHit = ((...a: [unknown, boolean, boolean, number, VucImpact?]) => { hits.push(a[4]); }) as typeof b.vucHit;
    const f = { x: -Math.sin(o.yaw), z: -Math.cos(o.yaw) }, d = { x: -f.x, y: 0, z: -f.z }, c = b.chars[0];
    const ref = b.mode.trace({ x: o.x + f.x * 9, y: 2, z: o.z + f.z * 9 }, d, 20)!;
    expect(ref.part).toBe('head');
    b.mode.shot(c, ref, WEAPONS.ak47, 1, d);
    expect(hits[0]).toMatchObject({ head: false, dull: true, rank: 'boss' });
  });
  it('quái trên sân không vượt trần của đợt', () => {
    const b = bench(); let top = 0;
    b.mode['enterStage'](1, true); b.mode['startWave'](0);
    idle(b, 25, () => { top = Math.max(top, b.mode.mobs.list.length); for (const c of b.chars) b.mode.slot(c).guard = b.time + 9; return false; });
    expect(top).toBeGreaterThan(0); expect(top).toBeLessThanOrEqual(WAVES[0].cap + PACE[b.mode.tier].capAdd[0]);
  });
  it('quái chen nhau sát tường không bị hất ra ngoài sân và hang', () => {
    for (const seed of [7, 8, 9]) {
      const b = bench('thuong', seed); let far = 0;
      b.mode['enterStage'](1, true); b.mode['startWave'](0);
      idle(b, 25, () => { for (const o of b.mode.mobs.list) if (!inRoom(1, o.x, o.z) && !inCave(o.x, o.z)) far++; for (const c of b.chars) b.mode.slot(c).guard = b.time + 9; return false; });
      expect(far).toBe(0);
    }
  });
  it('cửa ải đóng không kẹp người đang đứng ở khung cửa', () => {
    const b = bench(), m = b.mode, [a, c] = b.chars;
    a.pos.set(4.7, 0, 0.6);   // khung cửa ải 4 (trận bot thật từng kẹt ở đây)
    const p = toWorld(4, room(4).width / 2, 8); c.pos.set(p.x, 0, p.z);
    m['enterStage'](4, false);
    expect(m.fits(a.pos.x, a.pos.y, a.pos.z)).toBe(true); expect([c.pos.x, c.pos.z]).toEqual([p.x, p.z]);
  });
  it('còn một bot sống: bỏ xe để mở chốt, xe chạy tiếp', () => {
    const b = bench(), m = b.mode;
    m['enterStage'](4, true); m['startWave'](0); m['groups'] = [];
    b.chars.slice(1).forEach((c) => { m.slot(c).state = 'out'; c.alive = false; });
    b.run(60, () => { m['groups'] = []; m['pendingMobs'] = []; for (const o of [...m.mobs.list]) o.hp = 0; m.mobs.list.length = 0; return m.wave > 0 || m.machines.some((x) => x.state === 'done'); });
    expect(m.wave > 0 || m.machines.some((x) => x.state === 'done')).toBe(true);
  });
  it('mọi cửa quái: quái thả ra là đi được ngay', () => {
    for (const stage of [1, 2, 3, 4, 5]) for (const e of marks(stage, 'E')) {
      const b = bench(), m = b.mode; m['enterStage'](stage, true); m['startWave'](0); m['groups'] = [];
      const o = m.mobs.add('tho_lo', e.x, e.z); idle(b, 2.5);
      expect(Math.hypot(o.x - e.x, o.z - e.z), `ải ${stage} cửa ${e.x}, ${e.z}`).toBeGreaterThan(2); expect(m.stats.mobStuck).toBe(0);
    }
  });
  it('mỗi ải đúng một thùng đạn: xa hang, không ngập, đi tới được và một lần lấy là đầy kho', () => {
    for (const stage of [1, 2, 3, 4, 5]) {
      const b = bench(), m = b.mode, a = b.chars[0]; m['enterStage'](stage, true); m['startWave'](0); m['groups'] = [];
      const spots = m.ammoSpots(), from = marks(stage, 'P')[2]; expect(spots.length).toBe(1);
      spots.forEach((p, i) => {
        const where = `ải ${stage} thùng ${i}`;
        for (const c of cavesOf(stage)) expect(Math.hypot(p.x - c.mouth.x, p.z - c.mouth.z), where).toBeGreaterThanOrEqual(15);
        if (stage === 3) expect(inside({ k: 'flood', stage: 3 }, p.x, p.z, p.y), where).toBe(false);
        expect(inRoom(stage, p.x, p.z, 1), where).toBe(true); 
        // Tâm thùng là hộp chặn: đo chỗ đứng cạnh thùng, ít nhất ba phía tới được và lấy được đạn thật
        const open = sidesOf(m, p); expect(open.length, where).toBeGreaterThanOrEqual(3);
        for (const s of open) {
          const w = `${where} phía ${s.side}`;
          m['enterStage'](stage, true); m['startWave'](0); m['groups'] = [];
          expect(b.nav.findPath(from.x, from.z, s.x, s.z, from.y, s.y), w).toBeTruthy();
          a.pos.set(s.x, s.y, s.z); const full = a.slots.primary!.reserve; expect(full).toBeGreaterThan(0); a.slots.primary!.reserve = 0;
          idle(b, RULES.ammo.hold + 0.3, () => { m.slot(a).guard = b.time + 9; m.use(a, true, b.dt); return a.slots.primary!.reserve > 0; });
          m.use(a, false, b.dt);
          expect(a.slots.primary!.reserve, w).toBe(full); expect(m.ammoLeft(a, i), w).toBeGreaterThan(RULES.ammo.cooldown - 1);
        }
      });
    }
  });
  it('tiếp đạn đầy luôn băng đang lắp, và mỗi phút một lần', () => {
    const b = bench(), m = b.mode, a = b.chars[0]; m['enterStage'](1, true); m['startWave'](0); m['groups'] = [];
    const s = sidesOf(m, m.ammoSpots()[0])[0], p = a.slots.primary!, q = a.slots.secondary!, full = [p.reserve, q.reserve];
    const take = (secs: number) => idle(b, secs, () => { a.pos.set(s.x, s.y, s.z); m.slot(a).guard = b.time + 9; m.use(a, true, b.dt); return p.mag === p.def.mag; });
    p.mag = 1; q.mag = 0;   // kho còn đầy, chỉ vơi băng: vẫn lấy được
    take(RULES.ammo.hold + 0.3);
    expect([p.mag, q.mag, p.reserve, q.reserve]).toEqual([p.def.mag, q.def.mag, ...full]);
    p.mag = p.reserve = 1; take(55); expect(p.mag).toBe(1);
    take(8); expect([p.mag, p.reserve]).toEqual([p.def.mag, full[0]]);
  });
  it('cạn sạch đạn ở xa thùng: 5 giây sau có một băng súng phụ, rồi mỗi 20 giây một băng', () => {
    const b = bench(), m = b.mode, a = b.chars[0]; m['enterStage'](4, true); m['startWave'](0); m['groups'] = [];
    const p = toWorld(4, 14, 95), q = a.slots.secondary!, empty = () => { a.pos.set(p.x, 0, p.z); m.slot(a).guard = b.time + 9; a.slots.primary!.mag = a.slots.primary!.reserve = q.mag = q.reserve = 0; };
    expect(Math.hypot(p.x - m.ammoSpots()[0].x, p.z - m.ammoSpots()[0].z)).toBeGreaterThan(40);
    empty(); idle(b, RULES.ammo.dryWait - 0.3); expect(q.reserve).toBe(0); idle(b, 0.6); expect(q.reserve).toBe(q.def.mag);
    empty(); idle(b, RULES.ammo.dryEvery - 1); expect(q.reserve).toBe(0); idle(b, 1.5); expect(q.reserve).toBe(q.def.mag);
  });
  it('bot hết đạn: đi lấy tối đa hai người một lượt, rồi cả đội đều được nạp đầy', () => {
    for (const stage of [1, 3, 5]) {
      const b = bench('thuong', 4), m = b.mode; m['enterStage'](stage, true); m['startWave'](0); m['groups'] = [];
      for (const c of b.chars) c.slots.primary!.reserve = 0;
      let most = 0; m.hold = -1;
      b.run(75, () => { m['groups'] = []; m['nextGroup'] = 1e9; most = Math.max(most, b.chars.filter((c) => m.slot(c).task === 'Tiếp đạn').length); return b.chars.every((c) => m.ammoShare(c) > 0.9); });
      expect(most, `ải ${stage}`).toBe(2); expect(b.chars.every((c) => m.ammoShare(c) > 0.9), `ải ${stage}`).toBe(true);
    }
  });
  it('bot áp tải xe đang bị vây thì không bỏ xe đi lấy đạn khi còn đạn', () => {
    const b = bench('thuong', 4), m = b.mode; m['enterStage'](4, true); m['startWave'](0); m['groups'] = [];
    const c = b.chars[0], mind = m.bots['mind'](c), p = c.slots.primary!; p.reserve = 0; p.mag = 5;
    for (let i = 0; i < 3; i++) m.mobs.add('tho_lo', c.pos.x + i, c.pos.z - 6);
    expect(m.bots['wantAmmo'](mind)).toBe(false); p.mag = 0; expect(m.bots['wantAmmo'](mind)).toBe(true);
    p.mag = 5; m.mobs.clear(); expect(m.bots['wantAmmo'](mind)).toBe(true);
  });
  it('kho súng có đủ mọi súng, và lấy được từng khẩu', () => {
    const all = Object.values(WEAPONS).filter((d) => d.slot === 'primary' || d.slot === 'secondary').map((d) => d.id), list = itemsOf(GUN_TABS).flat();
    expect([...list].sort()).toEqual([...all].sort()); expect(Math.max(...itemsOf(GUN_TABS).map((l) => l.length))).toBeLessThanOrEqual(10);
    const b = bench(), a = b.chars[0];
    for (const id of list) { expect(b.mode.request(a, 'gun', id), id).toBe(true); expect(a.slots[WEAPONS[id].slot as 'primary' | 'secondary']!.def.id).toBe(id); }
  });
  it('gục, cứu dậy, rồi bị loại nếu không ai cứu', () => {
    const b = bench(), m = b.mode, [a, c] = b.chars;
    m['enterStage'](1, true); m['startWave'](0); m['groups'] = [];
    m.hurt(a, 999, 'vuot', c.pos); expect(m.slot(a).state).toBe('down');
    c.pos.set(a.pos.x + 0.8, a.pos.y, a.pos.z);
    idle(b, 6, () => { m.use(c, true, b.dt, { kind: 'revive', id: a.id }); return m.slot(a).state === 'up'; });
    expect(m.slot(a).state).toBe('up'); expect(a.health).toBe(RULES.reviveHp); expect(m.hurt(a, 10, 'vuot', c.pos)).toBe(false);
    m.slot(a).guard = m.slot(a).big = 0; m.hurt(a, 999, 'vuot', c.pos);
    idle(b, RULES.bleed + 0.5, () => { for (const o of b.chars) if (o !== a) m.slot(o).guard = b.time + 9; return false; });   // đợt sau vẫn ra: đồng đội đứng yên không được gục theo
    expect(m.slot(a).state).toBe('out');
  });
  it('cả đội gục: trừ vé, trở lại mốc và trả lại điểm; hết vé thì thua', () => {
    const b = bench(), m = b.mode, start = m.tickets;
    const wipe = () => { for (const c of b.chars) { m.slot(c).guard = m.slot(c).big = 0; m.hurt(c, 9999, 'vuot', c.pos); } idle(b, 0.05); };
    m['enterStage'](2, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
    m.slot(b.chars[0]).score.damage = 5000;
    for (let i = 0; i < start; i++) {
      wipe(); expect(m.phase).toBe('retry'); expect(m.tickets).toBe(start - 1 - i);
      idle(b, RULES.retry + 0.2); expect(m.phase).toBe('boss'); expect(m.boss!.hp).toBe(m.boss!.max); expect(m.slot(b.chars[0]).score.damage).toBe(0);
      m.boss!.skipIntro(); idle(b, 0.1);
    }
    wipe(); expect(m.phase).toBe('defeat'); expect(m.won).toBe(false);
  });
  it('hạ boss cuối cùng lúc cả đội gục: thắng; ở boss trước: tính là gục', () => {
    for (const [stage, want] of [[5, 'victory'], [2, 'retry']] as const) {
      const b = bench(), m = b.mode;
      m['enterStage'](stage, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
      for (const c of b.chars) { m.slot(c).guard = 0; m.hurt(c, 9999, 'vuot', c.pos); }
      m.boss!.hurt(1e9); idle(b, b.dt); expect(m.phase).toBe(want);
    }
  });
  it('sát thương theo độ khó', () => {
    for (const t of Object.keys(TIERS) as Tier[]) { const b = bench(t), c = b.chars[0], hp = c.health; b.mode.slot(c).guard = 0; b.mode.hurt(c, 20, 'vuot', c.pos); expect(hp - c.health).toBe(Math.floor(20 * TIERS[t].dmg + 0.5)); }
  });
});

describe('Vực Đá: phim cắt cảnh', () => {
  for (const stage of [2, 3, 5]) it(`boss ải ${stage}: đứng yên, không ai mất máu, boss không trúng đạn; hết phim thì đánh`, () => {
    const b = bench('thuong', 1), m = b.mode;
    m['enterStage'](stage, true); m['startBoss']();
    const o = m.boss!, hp = b.chars.map((c) => c.health);
    expect(m.scene).toBe(true); expect(o.hurt(500)).toBe(0); expect(m.canShoot(b.chars[0])).toBe(false);
    idle(b, BOSSES[o.kind].intro - 0.1); expect(m.scene).toBe(true); expect(b.chars.map((c) => c.health)).toEqual(hp); expect(b.chars[0].speedMul).toBe(0);
    idle(b, 0.3); expect(m.scene).toBe(false); expect(o.hurt(5)).toBe(5);
  });
  it('không bỏ qua được: mọi người đều bấm thì phim boss và phim kết vẫn chiếu hết', () => {
    const b = bench('thuong', 1, 2), m = b.mode, press = () => { for (const c of b.chars) m.request(c, 'ready', null); };
    m['enterStage'](5, true); m['startBoss'](); press(); idle(b, BOSSES[m.boss!.kind].intro - 0.2); expect(m.scene).toBe(true);
    idle(b, 0.4); expect(m.scene).toBe(false);
    m.boss!.hurt(1e9); idle(b, 0.1); expect(m.phase).toBe('victory');
    press(); idle(b, RULES.outro - 0.5); expect(m.phase).toBe('victory'); idle(b, 0.6); expect(m.phase).toBe('over');
  });
  for (const stage of [2, 3]) it(`boss ải ${stage} gục: chiếu hết phim, không bỏ qua, không ai chảy máu, rồi mới mở cửa`, () => {
    const b = bench('thuong', 1, 2), m = b.mode; m['enterStage'](stage, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
    const s = m.slot(b.chars[2]); s.guard = s.big = 0; m.hurt(b.chars[2], 9999, 'vuot', b.chars[2].pos); idle(b, 0.1);
    m.boss!.hurt(1e9); idle(b, 0.05); expect(m.phase).toBe('slain'); expect(m.scene).toBe(true); const bleed = s.bleed;
    for (const c of b.chars) m.request(c, 'ready', null);
    idle(b, RULES.slain - 0.3); expect(m.phase).toBe('slain'); expect(s.bleed).toBe(bleed); expect(m.canShoot(b.chars[0])).toBe(false);
    idle(b, 0.5); expect(m.phase).toBe('gather'); expect(m.scene).toBe(false);
  });
  it('phim boss gục: boss ngã ở đâu trong sân thì máy quay vẫn ở trong sân', () => {
    for (const id of ['chet_thiet_giac', 'chet_liem_trieu'] as const) {
      const s = SCENES[id], r = room(s.stage);
      for (const [u, v] of [[0.12, 0.12], [0.5, 0.5], [0.88, 0.2], [0.9, 0.9], [0.1, 0.8]]) for (const yaw of [0, 1.6, 3.1, -1.6]) {
        const at = toWorld(s.stage, r.width * u, r.depth * v), f = sceneFrame(id, { x: at.x, z: at.z, yaw }, () => true);
        for (let t = 0; t < s.secs; t += 0.1) { const p = sceneCam(id, t, f); expect(inRoom(s.stage, p.x, p.z, 0.3), `${id} ${u},${v} hướng ${yaw} giây ${t}`).toBe(true); }
      }
    }
  });
  it('máy quay liền số, nhịp cảnh không lặp không sót', () => {
    for (const id of Object.keys(SCENES) as SceneId[]) {
      const s = SCENES[id]; let n = 0, was = -0.001;
      for (let t = 0; t < s.secs; t += 1 / 30) { const p = sceneCam(id, t); expect(Object.values(p).every(Number.isFinite)).toBe(true); expect(p.y).toBeGreaterThan(0.3); n += beatsBetween(id, was, t).length; was = t; }
      expect(n).toBe(s.beats.length); expect(s.title).toBeLessThan(s.secs);
    }
  });
});
