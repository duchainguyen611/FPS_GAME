import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SurfaceGrid, surfaceKindOf } from '../../../src/game/surfaceGrid';
import { BEDS, buildTrees, POTS } from '../../../src/world/trees';
import { BIG, leanAt, moveTrunkBoxes, trunkBoxes, type TreeMap } from '../../../src/world/trees/spots';
import { buildStreetPalms } from '../../../src/world/fiction/streetPalms';
import { STREET_PALMS } from '../../../src/world/fiction/palmSpots';
import { buildMapData } from '../../../src/world/mapData';
import ROOM from '../../../src/world/trees/room.json';
import POTTED from '../../../src/world/trees/potted.json';

const MAPS: readonly TreeMap[] = ['hue', 'ha_noi', 'sai_gon'];
const built = new Map<TreeMap, THREE.Mesh[]>(), trees = (id: TreeMap) => { let m = built.get(id); if (!m) built.set(id, (m = buildTrees(id))); return m; };
const cached = new Map<TreeMap, ReturnType<typeof buildMapData>['boxes']>(), solids = (id: TreeMap) => { let b = cached.get(id); if (!b) cached.set(id, (b = buildMapData(id).boxes.filter((q) => q.kind !== 'boundary'))); return b; };
const part = (id: TreeMap, name: string) => trees(id).find((m) => m.name === name)!;
/** Mọi đỉnh của lưới. */
const verts = (m: THREE.Mesh) => { const p = m.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i)); };

// Người dùng 2026-12-30: "tất cả các cây nhớ không dính tí gì vào tường", "vẫn để chỗ cũ mà xoay hướng khác đi".
// Soát từng tam giác với hình nhà: scripts/tree-touch.mjs (cần trình duyệt). Ở đây giữ phần dữ liệu mà bộ soát dựa vào.
describe('cây trong map: chỗ đứng và khoảng trống', () => {
  it('room.json đo đủ mọi cây: đổi số cây, đổi chậu mà quên chạy scripts/tree-room.mjs thì hỏng ở đây', () => {
    for (const id of MAPS) {
      const r = (ROOM as unknown as Record<TreeMap, { big: { y: number; d: number[][] }[]; pots: number[][] }>)[id];
      expect(r.big, id).toHaveLength(BIG[id].length);
      r.big.forEach((q, i) => expect(q.y, `${id} cây ${i}`).toBeCloseTo(BIG[id][i].y + 2, 2));
      if (id !== 'hue') expect(r.pots, id).toHaveLength(POTS[id].length);
    }
  });

  it('cây giữ chỗ cũ; chỉ hai cây dầu mọc xuyên mái hiên nhích ra dưới 2 m', () => {
    const moved = MAPS.flatMap((id) => BIG[id].filter((t) => t.from).map((t) => Math.hypot(t.x - t.from![0], t.z - t.from![1])));
    expect(moved).toHaveLength(2); for (const d of moved) expect(d).toBeLessThan(2);
  });

  it('tán cây lớn nằm trong khoảng trống đã đo: không lá nào vượt quá mép nhà gần nhất', () => {
    for (const id of MAPS) {
      const room = (ROOM as unknown as Record<TreeMap, { big: { y: number; d: number[][] }[] }>)[id].big, leaves = verts(part(id, 'cay-pho-la'));
      let over = 0;
      for (const v of leaves) {
        // cây gần nhất tính theo trục đã ngả
        let best = 0, bd = Infinity; BIG[id].forEach((t, i) => { const [lx, lz] = leanAt(t, v.y), d = Math.hypot(v.x - t.x - lx, v.z - t.z - lz); if (d < bd) { bd = d; best = i; } });
        const t = BIG[id][best], q = room[best], k = Math.floor((v.y - q.y) / 0.5); if (k < 0 || k >= q.d.length || bd > 5.4) continue;
        const [lx, lz] = leanAt(t, v.y), a = Math.atan2(v.z - t.z - lz, v.x - t.x - lx), n = Math.round((((a % 6.28319) + 6.28319) % 6.28319) / 6.28319 * 24 - 0.5) % 24;
        if (bd > q.d[k][(n + 24) % 24] + 0.02) over++;
      }
      expect(over, id).toBe(0);
    }
  });

  it('lá thấp nhất của cây lớn vẫn trên đầu người đứng dưới gốc', () => {
    for (const id of MAPS) { const low = verts(part(id, 'cay-pho-la')).filter((v) => BIG[id].some((t) => Math.hypot(v.x - t.x, v.z - t.z) < 5)); expect(Math.min(...low.map((v) => v.y)), id).toBeGreaterThan(2); }
  });

  it('gốc cây nào cũng có ô đất trồng', () => {
    for (const id of MAPS) {
      for (const t of BIG[id]) expect(BEDS[id].some((b) => Math.hypot(b.x - t.x, b.z - t.z) < 0.05 && b.r > t.r0), `${id} ${t.x},${t.z}`).toBe(true);
      expect(part(id, 'dat-trong-cay').geometry.attributes.position.count).toBeGreaterThan(100);
    }
    const soil = buildStreetPalms().at(-1)!; expect(soil.name).toBe('dat-trong-cay');
    const v = verts(soil); for (const p of STREET_PALMS) expect(v.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.6 && Math.abs(q.y - p.soil) < 0.1), `dừa ${p.x},${p.z}`).toBe(true);
  });
});

describe('thân cây chắn người, chắn đạn đúng chỗ thấy', () => {
  it('hộp va chạm đi theo thân đã ngả, từ gốc tới ngọn', () => {
    for (const id of MAPS) for (const t of BIG[id].filter((q) => q.from || q.lean[0] || q.lean[1])) for (let y = t.y + 0.2; y < t.y + t.h - 0.1; y += 0.5) {
      const [lx, lz] = leanAt(t, y), x = t.x + lx, z = t.z + lz;
      expect(solids(id).some((b) => !b.noShot && x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ), `${id} ${t.x},${t.z} cao ${y.toFixed(1)}`).toBe(true);
    }
  });

  it('hộp ôm thân không phình quá 30 cm ngoài vỏ cây; hộp thẳng đứng của thân cũ bị thay', () => {
    for (const id of MAPS) for (const t of BIG[id].filter((q) => q.from || q.lean[0] || q.lean[1])) {
      const boxes = trunkBoxes(t); for (const b of boxes) expect(b.maxX - b.minX, `${id} ${t.x},${t.z}`).toBeLessThan(2 * t.r0 + 0.3);
      const [x, z] = t.from ?? [t.x, t.z], old = { minX: x - 0.3, maxX: x + 0.3, minY: t.y, maxY: t.y + 4, minZ: z - 0.3, maxZ: z + 0.3, kind: 'wall' as const };
      const out = moveTrunkBoxes(id, [old]); expect(out).not.toContain(old); expect(out.length).toBeGreaterThanOrEqual(boxes.length);
    }
  });

  it('cây đã dời không để lại cột vô hình ở chỗ cũ: đạn bay ngang qua được', () => {
    for (const t of BIG.sai_gon.filter((q) => q.from)) for (let y = 3.2; y < t.h; y += 0.7) {
      const [x, z] = t.from!; expect(solids('sai_gon').filter((b) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ && b.maxX - b.minX < 1), `${x},${z} cao ${y.toFixed(1)}`).toEqual([]);
    }
  });

  it('tán lá cũ, bụi sân thượng cũ không để lại hộp lơ lửng cho lựu nảy vào', () => {
    const tan = (POTTED as unknown as Record<string, number[][]>).sai_gon_tan, small = solids('sai_gon').filter((b) => Math.max(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ) <= 0.5);
    const left = small.filter((b) => tan.some(([x, y, z, hy, , r]) => (((b.minX + b.maxX) / 2 - x) / r) ** 2 + (((b.minZ + b.maxZ) / 2 - z) / r) ** 2 + (((b.minY + b.maxY) / 2 - y) / hy) ** 2 < 1));
    expect(left.length).toBeLessThan(60);   // còn lại chỉ là hộp bù cho cành cây mới, gờ mái nhà (trước khi gỡ: hơn 2.000)
  });
});

// Người dùng 2026-12-30: "bắn vào cây thì thân cây có vết đạn thôi còn tán lá cây không có nhé và chém dao cũng vậy".
describe('vết đạn, vết dao trên cây', () => {
  it('thân là vỏ cây, tán là lá, ô đất và bồn là vật đặc', () => {
    const kind = (m: THREE.Mesh) => surfaceKindOf(m, [m.material].flat()[0]);
    for (const id of MAPS) for (const m of trees(id)) expect(kind(m), `${id} ${m.name}`).toBe(/-than$/.test(m.name) ? 'bark' : /-la$/.test(m.name) ? 'leaf' : 'solid');
    expect(buildStreetPalms().map(kind)).toEqual(['bark', 'solid', 'leaf', 'solid']);
  });

  it('lá che trước thân: tia xuyên qua lá, vết nằm trên thân; tia chỉ gặp lá thì không có vết', () => {
    const root = new THREE.Group(), quad = (name: string, w: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2), new THREE.MeshBasicMaterial()); m.name = name; m.position.z = z; root.add(m); };
    quad('cay-pho-la', 4, 1); quad('cay-pho-than', 0.6, 0);
    const g = new SurfaceGrid(root); while (!g.build());
    const n = new THREE.Vector3(), d = new THREE.Vector3(0, 0, -1);
    expect(g.along(new THREE.Vector3(0.1, 0.1, 3), d, 5, n)).toBeCloseTo(3, 3);
    expect(g.along(new THREE.Vector3(1.4, 0.1, 3), d, 5, n)).toBeNull();
    expect(g.along(new THREE.Vector3(1.4, 0.1, 3), d, 5, n, true)).toBeCloseTo(2, 3);
  });
});
