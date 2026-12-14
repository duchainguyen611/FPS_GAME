import { beforeAll, describe, expect, it } from 'vitest';
import { glbTris, type WorldTri } from '../scripts/lib/glbTris.mjs';
import { TriGrid, triHitsObb, signShifts, flagFixes, signDupes } from '../scripts/lib/dnFix.mjs';
import { flagFrame, type MeshFlag } from '../src/world/meshFlags';
import DN from '../src/world/maps/daNang.json';

// Bản Đà Nẵng đã nhập (scripts/import-mesh-map.mjs → map_da_nang.glb gộp theo vật liệu, toạ độ game): những chỗ người
// dùng chỉ ra 2026-12-13 — biển bị gờ / ban công che, lan can bến vỡ thành mũi nhọn, thúng chai chìm, cột điện và cờ
// đâm vào nhà, quả tròn ở chỗ xuất phát.
const GLB = 'public/assets/map/map_da_nang.glb';
/** Hộp [x0, x1, y0, y1, z0, z1]. */
type Box = number[];
const inBox = (t: WorldTri, b: Box) => [0, 1, 2].every((v) => t.p[v * 3] >= b[0] && t.p[v * 3] <= b[1] && t.p[v * 3 + 1] >= b[2] && t.p[v * 3 + 1] <= b[3] && t.p[v * 3 + 2] >= b[4] && t.p[v * 3 + 2] <= b[5]);
const area = (t: WorldTri) => {
  const p = t.p, u = [p[3] - p[0], p[4] - p[1], p[5] - p[2]], w = [p[6] - p[0], p[7] - p[1], p[8] - p[2]];
  return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
};
/** Chỗ quả tròn (Auto_Street_30 bên Công, Auto_Street_20 bên Thủ) trong DaNang.glb gốc. */
const BALLS: Box[] = [[-16.95, -13.45, 4.04, 6.26, -54.8, -54.01], [-11.25, -7.75, 4.04, 6.26, 58.7, 59.49]];
/** Ba đoạn lan can đá bến kênh có mặt thiếu nửa (BenA, Sân Chợ, Chợ Cá). */
const RAILS: Box[] = [[47.99, 50.05, 3.9, 5.1, -4.4, -3.9], [-48.01, -45.95, 3.9, 5.1, -4.4, -3.9], [-48.01, -45.95, 3.9, 5.1, 7.9, 8.4]];
/** Mặt bằng [x0, x1, z0, z1] mười thúng chai trên kênh và bến cá. */
const THUNG = [[-33.15, -30.85, -0.66, 1.9], [18.84, 21.16, -0.14, 2.4], [50.84, 53.16, 0.6, 3.13], [58.85, 61.15, -2.65, -0.35], [66.6, 69.14, 2.84, 5.16],
  [-56.65, -54.35, 4.34, 6.66], [-21.16, -18.84, 69.1, 71.63], [-9.23, -6.85, 69.35, 71.65], [6.69, 9.14, 69.34, 71.66], [18.85, 21.15, 69.34, 71.9]];
/** Vật liệu mặt nhà (giữ tên trong bản gộp) — cột điện không được xuyên qua. */
const HOUSE = /^(concrete_wall|plaster_\w+|signs|canopy_\w+|rolling|roof\w*|shop_\w+|glass\w*|shutter_\w+|wood_door)$/;

describe('Đà Nẵng: vật không đâm vào nhau', () => {
  let tris: WorldTri[] = [];
  let grid: TriGrid;
  beforeAll(() => {
    tris = glbTris(GLB).filter((t) => area(t) > 1e-6 && !/^(flag)$/.test(t.mat));
    grid = new TriGrid(tris.filter((t) => !/water|sea/.test(t.mat)));
  }, 120_000);

  it('removes the giant ball at both spawns', () => {
    for (const b of BALLS) expect(tris.filter((t) => inBox(t, b)).length, `${b}`).toBe(0);
  });

  it('removes the half-built stone railings at the three canal landings (no spikes)', () => {
    for (const b of RAILS) expect(tris.filter((t) => t.mat === 'sandstone' && inBox(t, b)).length, `${b}`).toBe(0);
  });

  it('floats every thúng chai at least 10 cm above the canal water', () => {
    for (const [x0, x1, z0, z1] of THUNG) {
      const water = tris.filter((t) => t.mat === 'water' && [0, 1, 2].some((v) => t.p[v * 3] > x0 && t.p[v * 3] < x1) || false);
      const wy = Math.max(...tris.filter((t) => t.mat === 'water' && Math.min(t.p[0], t.p[3], t.p[6]) < x1 && Math.max(t.p[0], t.p[3], t.p[6]) > x0
        && Math.min(t.p[2], t.p[5], t.p[8]) < z1 && Math.max(t.p[2], t.p[5], t.p[8]) > z0).map((t) => t.p[1]));
      expect(water.length + wy, `nước ở ${x0},${z0}`).toBeGreaterThan(0);
      const boat = tris.filter((t) => t.mat !== 'water' && inBox(t, [x0, x1, wy - 0.5, wy + 1, z0, z1]));
      expect(boat.length, `thúng ở ${x0},${z0}`).toBeGreaterThan(0);
      expect(Math.min(...boat.map((t) => Math.min(t.p[1], t.p[4], t.p[7]))) - wy, `thúng ở ${x0},${z0}`).toBeGreaterThanOrEqual(0.1);
    }
  });

  it('draws every thúng chai double-sided so the canal water does not show through its hull', () => {
    // Đáy nón tre + thành thúng chỉ có mặt quay ra ngoài: nhìn vào lòng thúng thấy nước bên dưới (người dùng 2026-12-14)
    for (const [x0, x1, z0, z1] of THUNG) {
      const boat = tris.filter((t) => !/water|sea/.test(t.mat) && inBox(t, [x0, x1, 1, 3, z0, z1]));
      expect(boat.length, `thúng ở ${x0},${z0}`).toBeGreaterThan(0);
      expect(boat.filter((t) => !t.ds).length, `thúng ở ${x0},${z0}`).toBe(0);
    }
  });

  it('leaves no shop sign with a ledge or balcony slab across it, and no sign buried behind one', () => {
    const { fixes, deep } = signShifts(tris, grid);
    expect(fixes.map((f) => f.c.map((v) => v.toFixed(1)).join(','))).toEqual([]);
    // biển nằm sâu trong góc nhà lõm / dưới mái hầm Chợ Cá (HẢI SẢN TƯƠI, BÚN CHẢ CÁ…): người dùng bảo xoá hết (2026-12-13)
    expect(deep.map((f) => f.c.map((v) => v.toFixed(1)).join(','))).toEqual([]);
  });

  it('draws every ghe hull wall from both sides so the canal water never shows through the boat', () => {
    // Người dùng báo thuyền lỗi hình khắp map: vỏ ghe chỉ một lớp, thành loe ra nên mặt ngoài chúc xuống — nhìn từ trên
    // (từ bờ, từ cầu) không thấy mặt nào, thấy nước kênh xuyên qua thân. Mặt bằng [x0, x1, z0, z1] sáu chiếc ghe.
    const GHE = [[-65.3, -58.76, 0.96, 3.14], [-23.25, -16.75, 3.75, 5.85], [30.72, 37.25, 3.75, 5.85],
      [-18.53, -9.5, 70.95, 73.08], [-4.5, 4.53, 71.95, 74.06], [9.45, 18.49, 70.88, 73.21]];
    for (const [x0, x1, z0, z1] of GHE) {
      const walls = tris.filter((t) => {
        if (t.mat === 'water' || !inBox(t, [x0 - 0.01, x1 + 0.01, 1.5, 3.05, z0 - 0.01, z1 + 0.01])) return false;
        const u = [t.p[3] - t.p[0], t.p[4] - t.p[1], t.p[5] - t.p[2]], w = [t.p[6] - t.p[0], t.p[7] - t.p[1], t.p[8] - t.p[2]];
        const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], len = Math.hypot(...n);
        return len / 2 > 0.1 && Math.abs(n[1] / len) < 0.9;   // mặt không nằm ngang (bỏ sàn ván, mảnh trang trí nhỏ)
      });
      expect(walls.length, `ghe ở ${x0},${z0}`).toBeGreaterThan(8);
      expect(walls.filter((t) => !t.ds).length, `ghe ở ${x0},${z0}: thành vỏ một mặt`).toBe(0);
    }
  });

  it('leaves no two shop signs stacked on the same spot (two layers of text flicker)', () => {
    // Người dùng báo biển nhấp nháy (2026-12-13): hai tấm cùng mặt phẳng / cách 7 mm, khung đè lên nhau
    expect(signDupes(tris).map((q) => q.c.map((v) => v.toFixed(1)).join(','))).toEqual([]);
  });

  it('shows the whole CHỢ HÀN sign on the open stretch of the market front, left of the Sân Chợ house', () => {
    // Nhà 2 tầng Sân Chợ (x −48,5…−42) che nửa phải biển, nhà ống TubeHouses_0_1 sát bên trái (x −62)
    const sign = tris.filter((t) => t.mat === 'signs' && inBox(t, [-64, -40, 8.3, 10.5, -13.9, -13.6]));
    expect(sign.length).toBeGreaterThan(0);
    const xs = sign.flatMap((t) => [t.p[0], t.p[3], t.p[6]]);
    expect(Math.min(...xs)).toBeGreaterThan(-62);
    expect(Math.max(...xs)).toBeLessThan(-48.5);
  });

  it('removes the steel pole standing at every fruit stall in Chợ Hàn', () => {
    // Cột thép 5 cm cao 1,6 m ở góc mỗi sạp (Stall_00…11, mặt sạp y 4,8 → 6,4); người dùng bảo xoá (2026-12-13)
    const poles = tris.filter((t) => inBox(t, [-70, -34, 4.75, 6.45, -46, -14]) && [1, 4, 7].some((k) => t.p[k] > 6.3)
      && Math.max(t.p[0], t.p[3], t.p[6]) - Math.min(t.p[0], t.p[3], t.p[6]) < 0.08 && Math.max(t.p[2], t.p[5], t.p[8]) - Math.min(t.p[2], t.p[5], t.p[8]) < 0.08);
    expect(poles.length).toBe(0);
  });

  it('cuts the lantern string where it ran from the balcony through the wall into the Sân Chợ house', () => {
    // (cả ba lồng đèn treo trên đoạn đó: dây treo + đèn, y 7,8 → 9,3)
    const inHouse = tris.filter((t) => /cable|lantern/.test(t.mat) && inBox(t, [-50.1, -42.05, 7.7, 9.7, -10.25, -9.75]));
    expect(inHouse.length).toBe(0);
  });

  it('removes the neighbour tube house balconies that poked through the wall into the Sân Chợ house', () => {
    // Ban công TubeHouses_1_1 (sàn, lan can sắt đen, chậu hoa) nhô vào trong nhà, ngay trên cầu thang trong nhà
    const inHouse = tris.filter((t) => inBox(t, [-42.95, -42.12, 7.5, 10.2, -12.5, -6]));
    expect(inHouse.length).toBe(0);
  });

  it('flies every flag clear of the houses', () => {
    const flags = DN.flags as MeshFlag[];
    expect(flagFixes(flags, tris, flagFrame, grid).map((r) => `#${r.i} ${flags[r.i].top}`)).toEqual([]);
  });

  it('keeps the power poles out of the house fronts (except the one through the Chợ Cá market roof)', () => {
    // thân, xà cột (pole_concrete) gom thành từng khối liền → hộp mỗi khối; đếm mặt nhà chạm hộp
    const own = tris.filter((t) => t.mat === 'pole_concrete');
    const key = (i: number, k: number) => own[i].p.slice(k * 3, k * 3 + 3).map((v) => Math.round(v * 1000)).join(',');
    const id = new Map<string, number>(), P: number[] = [];
    const f = (a: number): number => (P[a] === a ? a : (P[a] = f(P[a])));
    const tv = own.map((_, i) => [0, 1, 2].map((k) => { const s = key(i, k); if (!id.has(s)) { id.set(s, P.length); P.push(P.length); } return id.get(s)!; }));
    for (const q of tv) { P[f(q[1])] = f(q[0]); P[f(q[2])] = f(q[0]); }
    const parts = new Map<number, { lo: number[]; hi: number[] }>();
    own.forEach((t, i) => {
      const r = f(tv[i][0]); let b = parts.get(r); if (!b) parts.set(r, b = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] });
      for (let k = 0; k < 9; k++) { b.lo[k % 3] = Math.min(b.lo[k % 3], t.p[k]); b.hi[k % 3] = Math.max(b.hi[k % 3], t.p[k]); }
    });
    const bad: string[] = [];
    for (const b of parts.values()) {
      const cx = (b.lo[0] + b.hi[0]) / 2, cz = (b.lo[2] + b.hi[2]) / 2;
      if (Math.hypot(cx + 42.8, cz - 22) < 2) continue;   // PowerPole_02: mái hầm Chợ Cá phủ kín 8,6 m quanh cột
      const c = [cx, (b.lo[1] + b.hi[1]) / 2, cz], h = [0, 1, 2].map((k) => (b.hi[k] - b.lo[k]) / 2 + 0.01);
      const n = [...grid.near(c[0] - h[0], c[0] + h[0], c[2] - h[2], c[2] + h[2])]
        .filter((t) => HOUSE.test(t.mat) && Math.max(t.p[1], t.p[4], t.p[7]) > 4.3 && triHitsObb(t, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], h)).length;
      if (n) bad.push(`${cx.toFixed(1)},${cz.toFixed(1)}: ${n}`);
    }
    expect(bad).toEqual([]);
  });
});
