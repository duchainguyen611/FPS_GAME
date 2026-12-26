import { describe, expect, it } from 'vitest';
import { abilities, BOSSES, RULES, type BossKind } from '../../src/game/vucDa/config';
import type { Boar, Dragon, Shrimp } from '../../src/game/vucDa/boss';
import { escape } from '../../src/game/vucDa/strikes';
import { marks, toWorld } from '../../src/world/kheVong/layout';
import { Vector3 } from 'three';
import { bench, idle } from './drive';

const toWorldVec = (s: number, x: number, y: number) => { const p = toWorld(s, x, y); return new Vector3(p.x, 0, p.z); };

/** Vào thẳng trận boss, mở chiêu `a`, một người bị nhắm (bốn người kia được bảo vệ). */
function open(kind: BossKind, a: string) {
  const b = bench(), m = b.mode;
  m['enterStage'](BOSSES[kind].stage, true); m['startBoss']();
  m.boss!.skipIntro(); idle(b, 0.1);
  const o = m.boss!, c = b.chars[0];
  for (const x of b.chars.slice(1)) m.slot(x).guard = 1e9;
  if (kind === 'liem_trieu') { const p = toWorld(3, 25, 29); c.pos.set(p.x, 0.6, p.z); o.yaw = Math.atan2(-(c.pos.x - o.x), -(c.pos.z - o.z)); } else { const p = toWorld(BOSSES[kind].stage, kind === 'thiet_giac' ? 25 : 32, kind === 'thiet_giac' ? 26 : 12); c.pos.set(p.x, 0, p.z); }
  if (a === 'tusk') { const f = { x: -Math.sin(o.yaw), z: -Math.cos(o.yaw) }; c.pos.set(o.x + f.x * 5, 0, o.z + f.z * 5); }
  o['last'] = ''; expect(o['begin'](a)).toBe(true);
  idle(b, 6, () => o.state === 'warn');
  expect(o.state).toBe('warn');
  if (a === 'rails') { const s = m.strikes[0].shape as { x: number }; c.pos.x = s.x; }
  if (a === 'breath') { const s = m.strikes[0].shape as { x: number }; c.pos.x = s.x; }
  if (a === 'dive') { const s = m.strikes.find((v) => !v.mark)!.shape as { x: number; z: number }; c.pos.set(s.x, 0, s.z); }
  if (a === 'discharge') c.pos.copy(toWorldVec(3, 25, 5));   // sân thấp, ngập nước
  c.health = 100; m.slot(c).guard = m.slot(c).big = 0;
  return { b, m, o, c };
}
const CASES: [BossKind, string][] = (Object.keys(BOSSES) as BossKind[]).flatMap((k) => Object.keys(abilities(k)).map((a) => [k, a] as [BossKind, string]));

describe('Boss: từng chiêu trúng và né', () => {
  for (const [k, a] of CASES) {
    it(`${k} ${a}: đứng yên thì trúng đúng một lần`, () => {
      const { b, m, o, c } = open(k, a), dmg = o.spec[a].damageNormal, left = o.until - b.time;
      idle(b, left - 0.1); expect(c.health).toBe(100);
      const seen: number[] = []; let hp = c.health;
      idle(b, Math.max(0.6, o.spec[a].activeMax + 0.4), () => { if (c.health !== hp) { seen.push(hp - c.health); hp = c.health; } return seen.length > 0 && a !== 'claw'; });
      expect(seen).toEqual([dmg]);
      expect(m.stats.hits[a]).toBe(1);
    });
    it(`${k} ${a}: đủ giờ đi bộ ra chỗ an toàn thì không mất máu`, () => {
      const { b, m, o, c } = open(k, a), left = o.until - b.time;
      let to: { x: number; y?: number; z: number; d: number } | null;
      if (a === 'discharge') to = m.dryGoal(c); else if (a === 'eclipse') to = m.shelterPath(c);
      else to = escape(b.nav, c.pos, m.strikes.filter((s) => !s.mark).map((s) => s.shape));
      expect(to).not.toBeNull();
      // Bài thử có thể dời người sau lúc khoá vùng, nên chỉ xét quãng đi bộ còn nằm trong giờ báo
      expect(RULES.reaction + to!.d / RULES.walk).toBeLessThanOrEqual(left + 0.1);
      c.pos.set(to!.x, to!.y ?? 0, to!.z); c.onGround = true;
      const n = { slash: 1, breath: 1 }[a] ?? 0;
      idle(b, left + (n ? 0.2 : o.spec[a].activeMax + 0.3));
      expect(c.health).toBe(100);
    });
  }
});

describe('Boss: cách phá chiêu', () => {
  it('Thiết Giác húc vào trụ sáng thì lộ lỗ thoát khí; trụ tối thì không', () => {
    for (const lit of [true, false]) {
      const b = bench(), m = b.mode; m['enterStage'](2, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
      const o = m.boss as Boar, p = marks(2, 'R')[0], c = b.chars[0];
      for (const x of b.chars) m.slot(x).guard = 1e9;
      o.x = p.x; o.z = p.z - 9; c.pos.set(p.x, 0, p.z + 4); o.yaw = Math.PI;
      o['begin']('rush'); o.target = c.id;
      idle(b, 5, () => o.state === 'warn'); if (!lit) o['pillars'][0].ready = b.time + 99;
      idle(b, 8, () => o.state === 'exposed' || o.state === 'recover');
      expect(o.state).toBe(lit ? 'exposed' : 'recover'); expect(o.weak?.id).toBe(lit ? 'vent' : undefined);
      if (lit) expect(o.until - b.time).toBeCloseTo(BOSSES.thiet_giac.expose, 1);
    }
  });
  it('Liêm Triều: đóng tủ điện đúng lúc thì huỷ triều điện và mở mang', () => {
    const { b, m, o, c } = open('liem_trieu', 'discharge'), box = m.machines.find((v) => v.state === 'ready')!;
    c.pos.set(box.x, box.y, box.z + 0.9);
    idle(b, 6, () => { m.use(c, true, b.dt, { kind: 'machine', id: box.id }); return o.state === 'exposed'; });
    expect(o.state).toBe('exposed'); expect(o.weak!.id).toBe('gill'); expect(m.strikes.filter((s) => s.src === 'discharge').length).toBe(0); expect(c.health).toBe(100);
    expect((o as Shrimp).cabinet).toBe(1);
  });
  it('Hắc Long: hai tời kéo gần nhau thì mở lõi, kéo lẻ thì tuột', () => {
    for (const both of [true, false]) {
      const b = bench(), m = b.mode; m['enterStage'](5, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
      for (const x of b.chars) m.slot(x).guard = 1e9;
      const o = m.boss as Dragon; o.machineDone(o.winches[0]); expect(o.winches[0].state).toBe('latched');
      if (both) { o.machineDone(o.winches[1]); expect(o.weak!.id).toBe('core'); expect(o.mul('core')).toBeGreaterThan(o.mul('scale')); } else { idle(b, 13, () => m.stats.winchMiss > 0); expect(m.stats.winchMiss).toBe(1); expect(o.weak).toBeNull(); }
    }
  });
  it('đổi pha đúng ngưỡng máu', () => {
    for (const k of Object.keys(BOSSES) as BossKind[]) {
      const b = bench(), m = b.mode; m['enterStage'](BOSSES[k].stage, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 0.1);
      for (const x of b.chars) m.slot(x).guard = 1e9;
      const o = m.boss!; BOSSES[k].thresholds.forEach((v, i) => { o.hurt(o.hp - (o.max * v) / 100); idle(b, 60, () => o.phase === i + 1); expect(o.phase).toBe(i + 1); });
    }
  });
});

describe('Đồng bộ mạng', () => {
  it('máy khách dựng lại đúng trạng thái chủ phòng gửi', () => {
    for (const stage of [2, 3, 5]) {
      const b = bench(), m = b.mode; m['enterStage'](stage, true); m['startBoss'](); m.boss!.skipIntro(); idle(b, 6);
      const other = bench(), pack = JSON.parse(JSON.stringify(m.net()));
      other.chars.forEach((c, i) => { (c as { id: number }).id = b.chars[i].id; });
      const v = other.mode; (v as { client: boolean }).client = true; v['slots'].clear(); v.applyNet(pack);
      expect(v.phase).toBe(m.phase); expect(v.stage).toBe(stage); expect(v.boss!.kind).toBe(m.boss!.kind); expect(v.boss!.state).toBe(m.boss!.state); expect(v.boss!.hp).toBe(Math.ceil(m.boss!.hp));
      expect(v.mobs.list.length).toBe(m.mobs.list.length); expect(v.strikes.length).toBe(m.strikes.length); expect(v.machines.length).toBe(m.machines.length); expect(v.tickets).toBe(m.tickets);
      expect(JSON.stringify(pack).length).toBeLessThan(16000);
      expect(() => v.applyNet({ m: 1 })).not.toThrow();
    }
  });
});
