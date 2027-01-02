// Khu A map Thành Phố: đo độ lộ của người quỳ đặt bom trước phe Thủ khi dời thùng hàng xanh ở góc bến vào giữa khu.
// Chạy: node scripts/site-a-cover.mjs [--thu]   (--thu: so thêm các chỗ đặt khác)
import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { buildMapData } = await s.ssrLoadModule('/src/world/mapData.ts'), { lineOfSight } = await s.ssrLoadModule('/src/world/collision.ts'), { NavGrid } = await s.ssrLoadModule('/src/world/nav.ts');
const map = buildMapData('sai_gon'), R = map.bombsites.A;
// Thùng xanh: bỏ khỏi mọi chỗ nó từng / đang đứng (hộp dài 6 m rộng 2,4 m, cao 2,6 m, không phải ba thùng khác của bến)
const KEEP = [[-71, 10.8], [-47.2, 10], [-53, 19.3]];
const box = (b) => b.maxY > 2.4 && b.maxY < 2.8 && Math.abs((b.maxX - b.minX) * (b.maxZ - b.minZ) - 14.6) < 1.2 && b.maxX < -50 && b.minZ > 8 && b.maxZ < 40 && !KEEP.some(([x, z]) => Math.abs(b.minX - x) < 0.3 && Math.abs(b.minZ - z) < 0.3);
const bare = map.boxes.filter((b) => !box(b)), B = (cx, cz, ns = true) => ({ minX: cx - (ns ? 1.22 : 3.03), maxX: cx + (ns ? 1.22 : 3.03), minZ: cz - (ns ? 3.03 : 1.22), maxZ: cz + (ns ? 3.03 : 1.22), minY: 0, maxY: 2.6, kind: 'wall' });
const sets = { 'chưa có thùng giữa khu': bare, 'đang có trong game': map.boxes };
if (process.argv.includes('--thu')) for (const cx of [-66, -64, -62, -60, -58]) for (const cz of [18, 20, 22, 24]) for (const ns of [true, false]) sets[`${ns ? 'dọc bắc nam' : 'ngang đông tây'} (${cx}, ${cz})`] = [...bare, B(cx, cz, ns)];
const pt = (x0, x1, z0, z1, st = 2) => { const o = []; for (let x = x0; x <= x1; x += st) for (let z = z0; z <= z1; z += st) o.push({ x, z }); return o; };
const free = (bs, p) => !bs.some((b) => b.minY < 1.5 && b.maxY > .3 && p.x > b.minX - .4 && p.x < b.maxX + .4 && p.z > b.minZ - .4 && p.z < b.maxZ + .4);
// Thủ vào từ Kho hàng (đông), cầu tàu, kè tây nam; Công từ Dốc lên A (bắc) và Bờ kè (đông bắc)
const THU = { 'kho hàng': pt(-43, -29, 24, 31), 'cầu tàu': pt(-51, -45, 29, 43), 'chân dãy nhà nam': pt(-75, -62, 29, 31) }, CONG = { 'dốc': pt(-50, -42, 1, 9), 'bờ kè': pt(-38, -30, 12, 19) };
const out = [];
for (const [n, bs] of Object.entries(sets)) {
  const pick = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.filter((p) => free(bs, p))])), T = pick(THU), C = pick(CONG);
  const spots = pt(R.minX + .7, R.maxX - .7, R.minZ + .7, R.maxZ - .7, 1).filter((p) => free(bs, p));
  const seen = (p, l) => l.filter((e) => lineOfSight(bs, { x: e.x, y: 1.65, z: e.z }, { x: p.x, y: 1.0, z: p.z })).length / l.length;
  const rate = spots.map((p) => { const by = Object.fromEntries(Object.entries(T).map(([k, l]) => [k, seen(p, l)])), v = Object.values(by); return { p, by, v: v.reduce((a, x) => a + x, 0) / v.length }; }).sort((a, b) => a.v - b.v);
  const pc = (l, f) => Math.round(100 * l.reduce((a, r) => a + f(r), 0) / l.length), top = rate.slice(0, 20), b = rate[0];
  out.push({ n, top: pc(top, (r) => r.v), line: `${n}: lộ TB ${pc(rate, (r) => r.v)}%, 20 chỗ kín nhất ${pc(top, (r) => r.v)}% | kín dưới 15%: ${rate.filter((r) => r.v < .15).length} chỗ | kín nhất (${b.p.x.toFixed(1)}, ${b.p.z.toFixed(1)}) ${Object.entries(b.by).map(([k, v]) => `${k} ${Math.round(100 * v)}%`).join(', ')}; đồng đội ở ${Object.entries(C).map(([k, l]) => `${k} thấy ${Math.round(100 * seen(b.p, l))}%`).join(', ')}` });
}
for (const o of [...out.slice(0, 2), ...out.slice(2).sort((a, b) => a.top - b.top).slice(0, 12)]) console.log(o.line);
for (const [n, bs] of [['không thùng', bare], ['trong game', map.boxes]]) { const nav = new NavGrid(bs); console.log(n, ['attack', 'defend'].map((k) => { const l = map.spawns[k], f = nav.distanceField(l.reduce((a, p) => a + p.x, 0) / 5, l.reduce((a, p) => a + p.z, 0) / 5); return `${k}: tới mép đông khu A ${nav.distanceAt(f, -55, 15, 0).toFixed(1)} m`; }).join(', ')); }
await s.close(); process.exit(0);
