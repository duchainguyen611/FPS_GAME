import { afterEach, describe, expect, it } from 'vitest';
import type { AABB } from '../../../src/world/collision';
import { addRowBoxes, addRowPots, HOUSE_FILLS, HOUSE_GONE, HOUSE_ROWS, inFill, rowZone } from '../../../src/world/maps/houseRows';
import { buildMapData } from '../../../src/world/mapData';
import { NavGrid } from '../../../src/world/nav';

/** Khu A, B Thành Phố bớt rộng (người dùng 2027-01-02): dãy nhà có sẵn kéo vào sân. */
const M = 4;
describe('dãy nhà kéo vào sân khu A, B Thành Phố', () => {
  const rows = HOUSE_ROWS.sai_gon, fills = HOUSE_FILLS.sai_gon;
  afterEach(() => { HOUSE_ROWS.sai_gon = rows; HOUSE_FILLS.sai_gon = fills; });

  it('dãy chép nằm đúng ô nhà 4 m và lọt trong khối lấp, hoặc nối tiếp nó', () => {
    for (const r of rows) {
      for (const v of r.from) expect(Math.abs(v % M), r.why).toBe(0);
      const [x0, z0, x1, z1] = [r.from[0] + r.dx, r.from[1] + r.dz, r.from[2] + r.dx, r.from[3] + r.dz];
      for (let x = x0 + 1; x < x1; x += 2) for (let z = z0 + 1; z < z1; z += 2) expect(inFill('sai_gon', x, z), `${r.why} (${x}, ${z})`).toBe(true);
    }
  });

  it('hộp va chạm: chép theo dãy, hộp bị vùi thì bỏ, hộp nhỏ của nhà bên không bị cắt, map khác giữ nguyên', () => {
    const r = rows[0], z = rowZone(r), mid = (r.from[1] + r.from[3]) / 2;
    const stall: AABB = { minX: r.from[2], maxX: r.from[2] + 1, minZ: mid, maxZ: mid + 2, minY: 0, maxY: 1.4, kind: 'stall' };
    const beside: AABB = { ...stall, minZ: z[5] - 1, maxZ: z[5] + 1 }, house: AABB = { minX: -84, maxX: -80, minZ: 4, maxZ: 84, minY: 0, maxY: 17, kind: 'wall' };
    const out = addRowBoxes('sai_gon', [stall, beside, house]);
    expect(out).toContainEqual({ ...stall, minX: stall.minX + r.dx, maxX: stall.maxX + r.dx });
    expect(out, 'sạp cũ nằm trong khối nhà mới').not.toContain(stall);
    expect(out.filter((b) => b.kind === 'stall' && b !== beside), 'sạp của nhà bên không bị chép nửa vời').toHaveLength(1);
    expect(out).toContainEqual({ ...house, minX: -80, maxX: -76, minZ: 4, maxZ: 32 });
    const same = [stall, house];
    expect(addRowBoxes('hue', same)).toBe(same);
  });

  it('chậu cây ban công, sân thượng đi theo nhà mới; chậu cũ bị vùi hoặc ở nhà đã bỏ thì hết', () => {
    const pot = [-79.5, 5, 10, 0.3, 0] as const, far = [0, 5, 0, 0.3, 0] as const, roof = [-82, 12, 10, 0.3, 0] as const;
    const out = addRowPots('sai_gon', [pot, far, roof]);
    expect(out).toContainEqual([-75.5, 5, 10, 0.3, 0]);
    expect(out).toContainEqual([-78, 12, 10, 0.3, 0]);
    expect(out).toContain(far);
    expect(out).not.toContain(pot);
    expect(out).not.toContain(roof);
    expect(HOUSE_GONE.sai_gon.length).toBeGreaterThan(0);
  });

  it('sân hẹp lại rõ, không ai kẹt, hai phe vẫn tới đủ ba khu và chỗ đứng không lọt vào nhà', () => {
    const size = () => { const map = buildMapData('sai_gon'), nav = new NavGrid(map.boxes); return { map, nav, open: (x0: number, z0: number, x1: number, z1: number) => { let n = 0; for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) if (!nav.blocked[(z - nav.origin) * nav.n + x - nav.origin]) n++; return n; } }; };
    const now = size(), A = [-80, 4, -54, 48] as const, B = [32, 4, 80, 40] as const, a = now.open(...A), b = now.open(...B);
    for (const t of ['attack', 'defend'] as const) for (const k of now.map.sites) { const p = now.map.spawns[t][0], c = now.map.siteCenters[k]; expect(now.nav.findPath(p.x, p.z, c.x, c.z), `${t} → ${k}`).not.toBeNull(); }
    for (const p of [...now.map.spawns.attack, ...now.map.spawns.defend, ...now.map.callouts, ...Object.values(now.map.siteCenters)]) expect(inFill('sai_gon', p.x, p.z)).toBe(false);
    delete HOUSE_ROWS.sai_gon; delete HOUSE_FILLS.sai_gon;
    const old = size();
    expect(a / old.open(...A), 'khu A').toBeLessThan(0.7);
    expect(b / old.open(...B), 'khu B').toBeLessThan(0.85);
  }, 60000);
});
