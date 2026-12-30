// Đo tầm nhìn trục giữa map Cung Đình khi đứng / nhảy, có và không có bình phong đầu nam cầu; chỗ giữ giữa; quãng đường phe tới khu bom.
// Chạy: node scripts/hue-mid-sight.mjs
import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { buildMapData } = await s.ssrLoadModule('/src/world/mapData.ts'), { lineOfSight } = await s.ssrLoadModule('/src/world/collision.ts');
const { BRIDGE_SCREEN: B, MID_HOLDS } = await s.ssrLoadModule('/src/world/hue/layout.ts'), { NavGrid } = await s.ssrLoadModule('/src/world/nav.ts');
const map = buildMapData('hue'), boxes = map.boxes, isB = (b) => b.maxY === 4.5 && b.minX < B.x && b.maxX > B.x && b.minZ < B.z && b.maxZ > B.z;
const without = boxes.filter((b) => !isB(b));
console.log(`hộp bình phong: ${boxes.length - without.length}`);
const grid = (x0, x1, z0, z1, st = 2.5) => { const o = []; for (let x = x0; x <= x1; x += st) for (let z = z0; z <= z1; z += st) o.push({ x, z }); return o; };
const free = (p, y) => !boxes.some((b) => p.x > b.minX - .3 && p.x < b.maxX + .3 && p.z > b.minZ - .3 && p.z < b.maxZ + .3 && b.maxY > y + .05 && b.minY < y + 1.7);
const Z = { 'Cổng Rồng': [[-11, -7, 27, 35], 0], 'Đường giữa': [[-14, -4, -2, 24], 0], 'Trên cầu': [[-11, -7, -19, -14], 1.8], 'Sân Hồ sen': [[-29, 11, -26, -8], 0], 'Sân bình phong': [[-24, 6, -46, -33], 0], 'Bến sông': [[-26, 8, -62, -50], 0], 'Sân Rồng': [[-26, 14, 36, 46], 0] };
const pts = Object.fromEntries(Object.entries(Z).map(([k, [r, y]]) => [k, grid(...r).filter((p) => free(p, y)).map((p) => ({ ...p, y }))]));
const see = (bs, e, t) => lineOfSight(bs, e, { x: t.x, y: t.y + 1.6, z: t.z }) || lineOfSight(bs, e, { x: t.x, y: t.y + 1.1, z: t.z });
const pct = (bs, A, T, up) => { let v = 0; for (const a of A) for (const t of T) if (see(bs, { x: a.x, y: a.y + 1.65 + up, z: a.z }, t)) v++; return Math.round(100 * v / (A.length * T.length)); };
for (const [f, t] of [['Cổng Rồng', 'Sân bình phong'], ['Cổng Rồng', 'Bến sông'], ['Cổng Rồng', 'Sân Hồ sen'], ['Cổng Rồng', 'Đường giữa'], ['Sân Rồng', 'Sân bình phong'], ['Sân bình phong', 'Cổng Rồng'], ['Sân bình phong', 'Đường giữa'], ['Sân Hồ sen', 'Cổng Rồng'], ['Trên cầu', 'Cổng Rồng'], ['Trên cầu', 'Đường giữa'], ['Trên cầu', 'Sân Rồng']])
  console.log(`${f} → ${t}: trước ${pct(without, pts[f], pts[t], 0)}→${pct(without, pts[f], pts[t], 1.225)}% | sau ${pct(boxes, pts[f], pts[t], 0)}→${pct(boxes, pts[f], pts[t], 1.225)}% (đứng→nhảy)`);
for (const h of [...MID_HOLDS, { x: -4.4, z: -3, y: 0 }]) console.log(`giữ (${h.x}, ${h.z}): thấy Sân Hồ sen ${pct(boxes, [h], pts['Sân Hồ sen'], 0)}%, cầu ${pct(boxes, [h], pts['Trên cầu'], 0)}%, trống ${free(h, 0)}`);
const mid = (ps) => ({ x: ps.reduce((a, p) => a + p.x, 0) / ps.length, z: ps.reduce((a, p) => a + p.z, 0) / ps.length });
for (const [n, bs] of [['trước', without], ['sau', boxes]]) {
  const nav = new NavGrid(bs), row = [];
  for (const side of ['attack', 'defend']) { const c = mid(map.spawns[side]), f = nav.distanceField(c.x, c.z); for (const [k, x, z, y] of [['A', 36, 25, 2], ['B', -40.5, 26.5, 0], ['Cổng Rồng', -9, 29, 0], ['Hồ sen', -9, -7.5, 0]]) row.push(`${side}→${k} ${nav.distanceAt(f, x, z, y).toFixed(1)} m`); }
  console.log(n, row.join(' | '));
}
await s.close(); process.exit(0);
