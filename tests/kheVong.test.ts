import { describe, expect, it } from 'vitest';
import { ALL_MAPS, isAnyMapId, isMapId } from '../src/world/mapData';
import { blockedAt, floorAt, lineOfSight } from '../src/world/collision';
import { RULES } from '../src/game/vucDa/config';
import { mapDoors } from '../src/world/kheVong/data';
import { KV, marks, ROOMS, setDoor, toRoom, toWorld } from '../src/world/kheVong/layout';
import { prepareMap } from '../src/world/mapAuto';

const { map, nav } = prepareMap('khe_vong');
const len = (p: { x: number; z: number }[]) => p.slice(1).reduce((s, q, i) => s + Math.hypot(q.x - p[i].x, q.z - p[i].z), 0);

describe('Khe Vọng', () => {
  it('chỉ dùng cho chế độ riêng, không lẫn vào bản đồ đặt bom', () => {
    expect(ALL_MAPS.map((m) => m.id)).toContain('khe_vong');
    expect([isMapId('khe_vong'), isAnyMapId('khe_vong'), map.bombless]).toEqual([false, true, true]);
  });
  it('đổi toạ độ sân ↔ thế giới khớp nhau', () => {
    const w = toWorld(5, 24, 21), r = toRoom(5, w.x, w.z);
    expect(r.x).toBeCloseTo(24); expect(r.y).toBeCloseTo(21);
  });
  it('mọi điểm xuất phát, cửa quái, trạm đạn, máy đều đi tới được từ đầu sân', () => {
    for (const r of ROOMS) {
      const from = marks(r.id, 'P')[2];
      for (const m of r.marks) {
        if (m.id === 'B' || m.id === 'R' || m.id === 'S') continue;
        const to = toWorld(r.id, m.x, m.y, m.h), p = nav.findPath(from.x, from.z, to.x, to.z, from.y, to.y);
        expect(p?.length, `ải ${r.id} ${m.id} (${m.x}, ${m.y})`).toBeTruthy();
        const e = p!.at(-1)!;
        expect(Math.hypot(e.x - to.x, e.z - to.z), `ải ${r.id} ${m.id} (${m.x}, ${m.y})`).toBeLessThan(m.id === 'A' ? RULES.useRange : 1.6);
      }
    }
  });
  it('các sân trong một khe thông nhau khi cửa mở, đóng cửa thì chặn người', () => {
    for (const [from, to] of [[1, 13], [6, 9], [10, 5]] as const) { const a = marks(from, 'P')[2], b = marks(to, 'P')[2]; expect(nav.findPath(a.x, a.z, b.x, b.z, 0, 0)?.length).toBeTruthy(); }
    const d = mapDoors(map.boxes);
    expect(d).toHaveLength(24);   // cửa ra và cửa vào của mọi sân, trừ hai đầu tuyến
    expect(blockedAt(map.boxes, 0, 0.01, d[0].z, 0.4, 1.8)).toBe(false);
    setDoor(d[0], true);
    expect(blockedAt(map.boxes, 0, 0.01, d[0].z, 0.4, 1.8)).toBe(true);
    setDoor(d[0], false);
  });
  it('hai tời cách nhau 16 m đi bộ', () => {
    const [l, r] = marks(5, 'W');
    expect(len(nav.findPath(l.x, l.z, r.x, r.z, 0, 0)!)).toBeLessThan(17.5);
  });
  it('khe ray và miệng giếng là hố, cầu nối là sàn', () => {
    const at = (s: number, x: number, y: number) => { const w = toWorld(s, x, y); return floorAt(w.x, w.z); };
    expect([at(4, 7.5, 12), at(4, 20.5, 27), at(5, 32, 36)]).toEqual([KV.pitY, KV.pitY, KV.pitY]);
    expect([at(4, 7.5, 20), at(4, 14, 50), at(5, 32, 12)]).toEqual([0, 0, 0]);
  });
  it('bệ đá che được tia từ lõi rồng', () => {
    const core = toWorld(5, 32, 36.5, 7), behind = toWorld(5, 22, 13.4, 1.2);
    expect(lineOfSight(map.boxes, core, behind)).toBe(false);
  });
});
