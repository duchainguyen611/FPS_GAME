import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { blockedAt, floorAt, insideSolid, moveCharacter, STEP_HEIGHT, supportBelow } from '../src/world/collision';
import { mapCaveGates, mapDoors } from '../src/world/kheVong/data';
import { CAVE, CAVES, cavesOf, inCave, nextRoom, LINK, marks, overHole, room, ROOMS, setCaveGate, setDoor, toWorld } from '../src/world/kheVong/layout';
import { prepareMap } from '../src/world/mapAuto';
import { JUMP_V, RADIUS, STAND_H } from '../src/game/character';
import { BODY, MOBS } from '../src/game/vucDa/config';

/** Va chạm và lối đi của map Khe Vọng (Vực Đá Thức Giấc). Phần soi hình: scripts/vuc-da-map-check.mjs. */
const { map, nav } = prepareMap('khe_vong'), boxes = map.boxes, gates = mapCaveGates(boxes), doors = mapDoors(boxes);
const GRID = 0.5;
const world = (o: { gates: boolean; doors: boolean }) => { for (const g of gates) setCaveGate(g, o.gates); for (const d of doors) setDoor(d, o.doors); };
const name = (s: number, x: number, y: number) => `sân ${s} (${x.toFixed(1)}, ${y.toFixed(1)})`;
/** Độ cao đứng được tại một điểm của sân; null: vướng hoặc hố. */
function stand(x: number, z: number): number | null {
  if (overHole(x, z)) return null;
  const y = supportBelow(boxes, x, 0.7, z, RADIUS, 0.75, 0);
  return y === -Infinity || y > 0.65 || blockedAt(boxes, x, y + 0.01, z, RADIUS, STAND_H) ? null : y;
}

/** Hộp chặn của chính món đồ đặt ở mốc `m` (tâm trùng mốc, cạnh dưới 2,6 m), nếu layout có: không phải vật cản của nó. */
const own = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, m: { x: number; z: number }) => Math.abs((b.minX + b.maxX) / 2 - m.x) < 0.3 && Math.abs((b.minZ + b.maxZ) / 2 - m.z) < 0.3 && b.maxX - b.minX < 2.6 && b.maxZ - b.minZ < 2.6;

describe('Khe Vọng: va chạm và lối đi', () => {
  beforeAll(() => world({ gates: true, doors: false }));
  afterAll(() => world({ gates: false, doors: false }));

  it('mọi chỗ đứng được trong sân đều đi tới cổng ra', () => {
    for (const r of ROOMS) {
      const goal = marks(r.id, 'OUT')[0] ?? marks(r.id, 'P')[2], key = (i: number, j: number) => i * 1000 + j, free = new Set<number>();
      const at = (i: number, j: number) => toWorld(r.id, i * GRID, j * GRID), nx = r.width / GRID, ny = r.depth / GRID;
      for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const p = at(i, j); if (stand(p.x, p.z) !== null) free.add(key(i, j)); }
      const start = key(Math.round((goal.x - r.cx + r.width / 2) / GRID), Math.round((toWorld(r.id, 0, 0).z - goal.z) / GRID)), todo = [start], seen = new Set(todo);
      expect(free.has(start), `cổng ra sân ${r.id}`).toBe(true);
      while (todo.length) { const k = todo.pop()!; for (const d of [1, -1, 1000, -1000]) if (free.has(k + d) && !seen.has(k + d)) { seen.add(k + d); todo.push(k + d); } }
      const lost = [...free].filter((k) => !seen.has(k)).map((k) => name(r.id, Math.floor(k / 1000) * GRID, (k % 1000) * GRID));
      expect(lost, 'ô bị cô lập').toEqual([]);
    }
  });

  it('rìa sân và hành lang chặn kín, chỉ hở ở miệng hang', () => {
    world({ gates: false, doors: false });
    const open: string[] = [], shut = (x: number, z: number) => [0.5, 2.5, 6].every((h) => boxes.some((b) => insideSolid(b, x, h, z, 0.02)));
    for (const r of ROOMS) {
      for (const side of [-1, 1]) for (let y = 0; y <= r.depth; y += 0.25) { const p = toWorld(r.id, 0, y), x = r.cx + side * (r.width / 2 + 0.6); if (!inCave(x, p.z, 0.05) && !shut(x, p.z)) open.push(name(r.id, x + r.width / 2, y)); }
      if (nextRoom(r.id)) for (const side of [-1, 1]) for (let y = 0; y <= LINK.len; y += 0.25) { const p = toWorld(r.id, 0, r.depth + y); if (!shut(r.cx + side * (LINK.half + 0.6), p.z)) open.push(`hành lang ${r.id} (${side}, ${y})`); }
    }
    world({ gates: true, doors: false });
    expect(open).toEqual([]);
  });

  it('người không đi, không nhảy vào hang được; quái từ hang đi ra tới người', () => {
    for (const c of CAVES) {
      for (const jump of [false, true]) for (const dz of [-1.2, 0, 1.2]) {
        const y0 = Math.max(0, supportBelow(boxes, c.wall - c.side * 1.5, 0.7, c.z + dz, RADIUS, 0.75, 0)), p = { x: c.wall - c.side * 1.5, y: y0, z: c.z + dz }, v = { x: 0, y: jump ? JUMP_V : 0, z: 0 };
        let ground = !jump;
        for (let t = 0; t < 90; t++) { v.x = c.side * 5; v.y -= 20 / 60; ground = moveCharacter(boxes, p, v, 1 / 60, RADIUS, STAND_H, ground); }
        expect(Math.abs(p.x - room(c.stage).cx), `hang sân ${c.stage} z ${c.z}`).toBeLessThan(Math.abs(c.wall - room(c.stage).cx));
      }
    }
    world({ gates: false, doors: false });
    for (const r of ROOMS) for (const c of cavesOf(r.id)) {
      expect(blockedAt(boxes, c.back.x, 0.01, c.back.z, BODY.radius, BODY.height)).toBe(false);
      for (const to of marks(r.id, 'P')) { const e = nav.findPath(c.back.x, c.back.z, to.x, to.z, 0, to.y)?.at(-1); expect(e && Math.hypot(e.x - to.x, e.z - to.z), `hang sân ${r.id} z ${c.z}`).toBeLessThan(1.6); }
    }
    world({ gates: true, doors: false });
    expect(CAVE.width).toBeGreaterThan(2 * Math.max(...Object.values(MOBS).map((m) => m.radius)) + 0.4);
  });

  it('thùng đạn và máy đặt trên sàn, không chìm vào khối, không chìa ra hố, có chỗ đứng để thao tác', () => {
    const size: Record<string, [number, number]> = { A: [1.5, 1.3], F: [1.1, 1.1], V: [1.15, 0.9], W: [2.4, 1.3] };
    for (const r of ROOMS) for (const [id, [w, d]] of Object.entries(size)) for (const m of marks(r.id, id)) {
      const tag = `sân ${r.id} ${id} (${(m.x + r.width / 2).toFixed(1)}, ${(toWorld(r.id, 0, 0).z - m.z).toFixed(1)})`;
      expect(supportBelow(boxes.filter((b) => !own(b, m)), m.x, m.y + 0.4, m.z, 0.05, 1), tag).toBeCloseTo(m.y, 1);
      expect(map.shapes.some((b) => !own(b, m) && m.x + w / 2 > b.minX && m.x - w / 2 < b.maxX && m.z + d / 2 > b.minZ && m.z - d / 2 < b.maxZ && b.maxY > m.y + 0.05), `${tag} chìm vào khối`).toBe(false);
      for (const a of [-1, 1]) for (const b of [-1, 1]) expect(floorAt(m.x + (a * w) / 2, m.z + (b * d) / 2), `${tag} trên hố`).toBe(0);
      const around = Array.from({ length: 16 }, (_, k) => stand(m.x + Math.sin(k * 0.3927) * 1.5, m.z + Math.cos(k * 0.3927) * 1.5)).filter((y) => y !== null && Math.abs(y - m.y) < 0.9);
      expect(around.length, `${tag} chỗ đứng quanh máy`).toBeGreaterThanOrEqual(5);
    }
  });

  it('ô đi lại trong sân không nằm trong khối, không nằm trên hố', () => {
    world({ gates: false, doors: false });
    const bad: string[] = [];
    for (const r of ROOMS) for (let x = 0.5; x < r.width; x++) for (let y = 0.5; y < r.depth; y++) {
      const p = toWorld(r.id, x, y);
      if (!nav.isFree(p.x, p.z, 0)) continue;
      const c = nav.centerOf(nav.cellOf(p.x, p.z)), h = nav.heightsAt(p.x, p.z)[0];
      if (h < 1 && (overHole(c.x, c.z) || blockedAt(boxes, c.x, h + STEP_HEIGHT + 0.02, c.z, BODY.radius - 0.02, BODY.height - STEP_HEIGHT))) bad.push(name(r.id, x, y));
    }
    world({ gates: true, doors: false });
    expect(bad).toEqual([]);
  });

  it('cửa hai đầu sân đóng thì kín cả bề ngang', () => {
    world({ gates: true, doors: true });
    const open: string[] = [];
    for (const d of doors) for (let x = -LINK.half; x <= LINK.half; x += 0.1) for (const h of [0.02, 2, 6]) if (!blockedAt(boxes, room(d.stage).cx + x, h, d.z, 0.05, 1)) open.push(`cửa ${d.end} sân ${room(d.stage).id} x ${x.toFixed(1)} cao ${h}`);
    world({ gates: true, doors: false });
    expect(open).toEqual([]);
  });
});
