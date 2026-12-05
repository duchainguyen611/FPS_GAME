import { lineOfSight } from '../src/world/collision';
import { describe, expect, it } from 'vitest';
import { buildMapData, inRect } from '../src/world/mapData';
import { NavGrid } from '../src/world/nav';
import { PENETRABLE, blockedAt } from '../src/world/collision';

const map = buildMapData();
const nav = new NavGrid(map.boxes);

describe('bản đồ Phố Chợ', () => {
  it('điểm xuất phát không nằm trong vật cản', () => {
    for (const s of [...map.spawns.attack, ...map.spawns.defend]) {
      expect(blockedAt(map.boxes, s.x, 0.01, s.z, 0.4, 1.8)).toBe(false);
    }
  });
  it('mỗi phe tới được cả hai khu bom; Phòng thủ tới nhanh hơn nhiều', () => {
    const t = map.spawns.attack[0], d = map.spawns.defend[0];
    for (const site of ['A', 'B'] as const) {
      const c = map.siteCenters[site];
      const pa = nav.findPath(t.x, t.z, c.x, c.z);
      const pd = nav.findPath(d.x, d.z, c.x, c.z);
      expect(pa).not.toBeNull();
      expect(pd).not.toBeNull();
      const la = NavGrid.pathLength(t.x, t.z, pa!), ld = NavGrid.pathLength(d.x, d.z, pd!);
      // Chạy ~5,5 m/s: Tấn công 20–25 s, Phòng thủ 8–10 s (cho phép dung sai)
      expect(la / 5.5).toBeGreaterThan(14);
      expect(la / 5.5).toBeLessThan(30);
      expect(ld / 5.5).toBeLessThan(12);
    }
  });
  it('mọi điểm tuyến đường và điểm giữ đều đi tới được', () => {
    const d = map.spawns.defend[0];
    const pts = [...map.holds.A, ...map.holds.B, ...map.holds.mid, ...map.routes.A.flat(), ...map.routes.B.flat()];
    for (const p of pts) {
      expect(nav.isFree(p.x, p.z), `${p.x},${p.z}`).toBe(true);
      expect(nav.findPath(d.x, d.z, p.x, p.z)).not.toBeNull();
    }
  });
  it('điểm đặt bom nằm trong vùng đặt bom và đi tới được', () => {
    const t = map.spawns.attack[0];
    for (const s of ['A', 'B'] as const) {
      for (const p of map.plantSpots[s]) {
        expect(inRect(map.bombsites[s], p.x, p.z)).toBe(true);
        expect(nav.isFree(p.x, p.z), `${s} ${p.x},${p.z}`).toBe(true);
        expect(nav.findPath(t.x, t.z, p.x, p.z)).not.toBeNull();
      }
      // Tâm khu và các điểm giữ đều nằm trong vùng đặt bom
      expect(inRect(map.bombsites[s], map.siteCenters[s].x, map.siteCenters[s].z)).toBe(true);
    }
  });
  it('điểm xuất phát nằm trong vùng mua đồ của phe mình', () => {
    for (const s of map.spawns.attack) expect(inRect(map.buyZones.attack, s.x, s.z)).toBe(true);
    for (const s of map.spawns.defend) expect(inRect(map.buyZones.defend, s.x, s.z)).toBe(true);
  });
  it('có vật cản mỏng đạn xuyên được (ván gỗ, sạp, thùng)', () => {
    expect(map.boxes.filter((b) => PENETRABLE[b.kind]).length).toBeGreaterThanOrEqual(5);
  });

  it('không nhìn thẳng được từ chỗ xuất phát bên này sang bên kia', () => {
    for (const a of map.spawns.attack) for (const d of map.spawns.defend) {
      expect(lineOfSight(map.boxes, { x: a.x, y: 1.65, z: a.z }, { x: d.x, y: 1.6, z: d.z })).toBe(false);
    }
  });
});
