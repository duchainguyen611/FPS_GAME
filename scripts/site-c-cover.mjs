// Khu C map Thành Phố: đo độ lộ của người đặt bom (quỳ) trước phe Thủ, có / không có vật che giữa khu; thời gian tới khu của hai phe.
// Chạy: node scripts/site-c-cover.mjs [--thu]   (--thu: so thêm các phương án thử)
import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { buildMapData } = await s.ssrLoadModule('/src/world/mapData.ts'), { lineOfSight } = await s.ssrLoadModule('/src/world/collision.ts'), { NavGrid } = await s.ssrLoadModule('/src/world/nav.ts'), { MAP_PROPS } = await s.ssrLoadModule('/src/world/maps/mapProps.ts');
const map = buildMapData('sai_gon'), props = MAP_PROPS.sai_gon ?? [], own = (b) => props.some((p) => b.minX === p.min[0] && b.minZ === p.min[2] && b.maxX === p.max[0] && b.maxZ === p.max[2]);
const bare = map.boxes.filter((b) => !own(b)), R = map.bombsites.C, B = (x0, x1, z0, z1, h) => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: 0, maxY: h, kind: 'wall' });
const sets = { 'không che': bare, 'đang có trong game': map.boxes };
if (process.argv.includes('--thu')) Object.assign(sets, {
  'container z31': [...bare, B(-7.1, -1, 31, 33.4, 2.6)],
  'container z29': [...bare, B(-7.1, -1, 28.8, 31.2, 2.6)],
  'container z31 + thùng đông': [...bare, B(-7.1, -1, 31, 33.4, 2.6), B(-1, .4, 28.8, 31.6, 1.4)],
  'container z31 + thùng hai đầu': [...bare, B(-7.1, -1, 31, 33.4, 2.6), B(-1, .4, 28.8, 31.6, 1.4), B(-8.5, -7.1, 28.8, 31.6, 1.4)],
  'thùng thấp 4x3': [...bare, B(-6, -2, 29, 32, 1.4)] });
// Chỗ phe Thủ hay đứng / đi vào: nam, hẻm C (tây), ngõ thủ (đông). Công: từ cầu kênh và lối bắc
const pt = (x0, x1, z0, z1, st = 2) => { const o = []; for (let x = x0; x <= x1; x += st) for (let z = z0; z <= z1; z += st) o.push({ x, z }); return o; };
const free = (bs, p) => !bs.some((b) => b.minY < 1.5 && b.maxY > .3 && p.x > b.minX - .4 && p.x < b.maxX + .4 && p.z > b.minZ - .4 && p.z < b.maxZ + .4);
const G = { nam: pt(-16, 10, 40, 47), tây: pt(-23, -17, 29, 38), đông: pt(8, 14, 28, 38) }, N = { 'Công (bắc)': pt(-15, 12, 20, 22) };
for (const [n, bs] of Object.entries(sets)) {
  const D = Object.fromEntries(Object.entries({ ...G, ...N }).map(([k, v]) => [k, v.filter((p) => free(bs, p))])), spots = pt(R.minX + .7, R.maxX - .7, R.minZ + .7, R.maxZ - .7, 1).filter((p) => free(bs, p));
  const seen = (p, list) => list.filter((e) => lineOfSight(bs, { x: e.x, y: 1.65, z: e.z }, { x: p.x, y: 1.0, z: p.z })).length / list.length;
  const all = [...D.nam, ...D.tây, ...D.đông], rate = spots.map((p) => ({ p, v: seen(p, all) })).sort((a, b) => a.v - b.v), avg = (l) => Math.round(100 * l.reduce((a, r) => a + r, 0) / l.length);
  const b = rate[0].p;
  console.log(`${n}: chỗ đặt ${spots.length}, lộ với Thủ TB ${avg(rate.map((r) => r.v))}%, 10 chỗ kín nhất ${avg(rate.slice(0, 10).map((r) => r.v))}% | kín nhất (${b.x.toFixed(1)}, ${b.z.toFixed(1)}): nam ${avg([seen(b, D.nam)])}% tây ${avg([seen(b, D.tây)])}% đông ${avg([seen(b, D.đông)])}% | chỗ lộ < 35%: ${rate.filter((r) => r.v < .35).length} | Công bắc giữ bom TB ${avg(rate.slice(0, 10).map((r) => seen(r.p, D['Công (bắc)'])))}%`);
}
const mid = (ps) => ({ x: ps.reduce((a, p) => a + p.x, 0) / ps.length, z: ps.reduce((a, p) => a + p.z, 0) / ps.length });
for (const [n, bs] of [['không che', bare], ['trong game', map.boxes]]) { const nav = new NavGrid(bs); console.log(n, ['attack', 'defend'].map((k) => { const c = mid(map.spawns[k]), f = nav.distanceField(c.x, c.z); return `${k}: mép bắc khu C ${nav.distanceAt(f, -4, 25, 0).toFixed(1)} m, mép nam ${nav.distanceAt(f, -4, 36, 0).toFixed(1)} m`; }).join(' | ')); }
await s.close(); process.exit(0);
