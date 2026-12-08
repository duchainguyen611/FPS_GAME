import { describe, expect, it } from 'vitest';
import { LineupDB, type Lineup } from '../src/ai/lineups';
import data from '../src/ai/lineups_pho_cho.json';
import { generateLineups } from '../src/ai/sim/genLineups';
import { simulateGrenade } from '../src/game/grenadePhysics';
import { prepareMap } from '../src/world/mapAuto';
import { NavGrid } from '../src/world/nav';

// Huế tự tính chiến thuật từ lưới đường đi (như game và scripts/gen-lineups.mjs)
const { map } = prepareMap('pho_cho');
const list = data as Lineup[];

/** Ném lại đúng như game: hướng bay từ yaw/pitch, tốc độ 4 + 15 × lực, ra từ mắt + 0,35 m. */
function replay(l: Lineup) {
  const cp = Math.cos(l.pitch);
  const d = { x: -Math.sin(l.yaw) * cp, y: Math.sin(l.pitch), z: -Math.cos(l.yaw) * cp };
  const v = 4 + 15 * l.strength;
  const eye = { x: l.from.x, y: l.from.y + 1.65, z: l.from.z };
  return simulateGrenade(l.type, { x: eye.x + d.x * 0.35, y: eye.y + d.y * 0.35, z: eye.z + d.z * 0.35 }, { x: d.x * v, y: d.y * v, z: d.z * v }, map.boxes);
}

/** Kho trong bộ nhớ (không đụng localStorage). */
function memStore(): Storage {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; } };
}

describe('kho điểm ném (LineupDB)', () => {
  it('kho đã sinh có đủ cho cả hai khu và hai phe', () => {
    for (const site of ['A', 'B'] as const) {
      for (const side of ['T', 'CT'] as const) {
        const n = list.filter((l) => l.site === site && l.side === side);
        expect(n.length, `${site}/${side}`).toBeGreaterThan(5);
        expect(n.some((l) => l.type === 'luuKhoi'), `khói ${site}/${side}`).toBe(true);
      }
    }
  });

  it('ném lại đúng thông số trong kho thì rơi đúng điểm đã ghi', () => {
    for (const l of list) {
      const r = replay(l);
      expect(r, l.id).not.toBeNull();
      expect(Math.hypot(r!.pos.x - l.land.x, r!.pos.z - l.land.z), l.id).toBeLessThan(0.05);
      expect(Math.hypot(l.land.x - l.target.x, l.land.z - l.target.z), l.id).toBeLessThan(2.6);
    }
  });

  it('chỗ đứng ném đều đi tới được', () => {
    const nav = new NavGrid(map.boxes);
    for (const l of list) expect(nav.isFree(l.from.x, l.from.z), l.id).toBe(true);
  });

  it('kho sinh ra khớp với file đã commit (chạy lại npm run gen:lineups nếu đổi bản đồ)', () => {
    const nav = new NavGrid(map.boxes);
    const fresh = generateLineups(map, nav, { only: (t) => t.purpose === 'molly_choke0_A' });
    const saved = list.filter((l) => l.purpose === 'molly_choke0_A');
    expect(fresh.map((l) => l.id)).toEqual(saved.map((l) => l.id));
    expect(fresh[0].from).toEqual(saved[0].from);
  });

  it('chọn điểm ném theo mục đích và chỗ đứng gần', () => {
    const db = new LineupDB(list, memStore());
    const any = list.find((l) => l.side === 'T' && l.type === 'luuKhoi')!;
    const near = { x: any.from.x + 1, z: any.from.z };
    const l = db.pick({ side: 'T', type: 'luuKhoi', site: any.site, near, maxWalk: 3 }, () => 0.5);
    expect(l).not.toBeNull();
    expect(Math.hypot(l!.from.x - near.x, l!.from.z - near.z)).toBeLessThanOrEqual(3);
    expect(db.pick({ side: 'T', type: 'luuKhoi', near: { x: 999, z: 999 }, maxWalk: 3 })).toBeNull();
  });

  it('ngưng dùng điểm ném có tỉ lệ thành công dưới 20% sau 10 lần, và nhớ qua lần mở lại', () => {
    const store = memStore();
    const db = new LineupDB(list, store);
    const id = list[0].id;
    for (let i = 0; i < 10; i++) db.record(id, i === 0);
    expect(db.stats(id)).toEqual({ used: 10, success: 1 });
    expect(db.usable(id)).toBe(false);
    const again = new LineupDB(list, store);
    expect(again.usable(id)).toBe(false);
    const ok = list[1].id;
    for (let i = 0; i < 10; i++) db.record(ok, i < 5);
    expect(db.usable(ok)).toBe(true);
  });

  it('ưu tiên điểm ném hay thành công', () => {
    const db = new LineupDB(list, memStore());
    const pool = list.filter((l) => l.purpose === list.find((x) => list.filter((y) => y.purpose === x.purpose).length >= 2)!.purpose);
    const [good, bad] = pool;
    for (let i = 0; i < 8; i++) { db.record(good.id, true); db.record(bad.id, i < 2); }
    let wins = 0;
    for (let i = 0; i < 200; i++) if (db.pick({ side: good.side, type: good.type, purpose: good.purpose, exclude: new Set() })?.id === good.id) wins++;
    expect(wins).toBeGreaterThan(140);
  });
});
