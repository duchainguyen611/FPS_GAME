// Độ an toàn của người đặt bom ở mọi khu: chỗ quỳ trong ô đỏ bị bao nhiêu % chỗ đứng quanh khu của phe Thủ nhìn thấy.
// Chỗ của Thủ: ô đi được cách ô đỏ ≤ 12 m mà Thủ tới sớm hơn Công ≥ 1/4 quãng (gần phía Thủ), không ở trong ô. Chạy: node scripts/plant-safety.mjs [map…]
import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { prepareMap } = await s.ssrLoadModule('/src/world/mapAuto.ts'), { lineOfSight, underWater } = await s.ssrLoadModule('/src/world/collision.ts');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['hue', 'ha_noi', 'sai_gon', 'da_nang'];
for (const id of ids) {
  const { map, nav } = prepareMap(id), c = (k) => { const p = map.spawns[k]; return nav.distanceField(p.reduce((a, q) => a + q.x, 0) / 5, p.reduce((a, q) => a + q.z, 0) / 5); }, fd = c('defend'), ft = c('attack');
  for (const k of map.sites) {
    const r = map.bombsites[k], y = map.siteCenters[k].y ?? 0, inR = (x, z) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;
    const near = map.boxes.filter((b) => b.maxX > r.minX - 14 && b.minX < r.maxX + 14 && b.maxZ > r.minZ - 14 && b.minZ < r.maxZ + 14 && b.maxY > y + .5 && b.minY < y + 4);
    const cd = nav.distanceAt(fd, map.siteCenters[k].x, map.siteCenters[k].z, y), ct = nav.distanceAt(ft, map.siteCenters[k].x, map.siteCenters[k].z, y);
    const D = [], T = [], P = [];
    for (let x = r.minX - 12; x <= r.maxX + 12; x += 2) for (let z = r.minZ - 12; z <= r.maxZ + 12; z += 2) {
      if (inR(x, z) || !nav.isFree(x, z, y) || underWater(x, z)) continue;
      const d = nav.distanceAt(fd, x, z, y), t = nav.distanceAt(ft, x, z, y); if (!isFinite(d) || !isFinite(t)) continue;
      if (d < cd && t > ct - 6) D.push({ x, z }); else if (t < ct && d > cd - 6) T.push({ x, z });
    }
    for (let x = r.minX + .6; x < r.maxX; x += 1.2) for (let z = r.minZ + .6; z < r.maxZ; z += 1.2) if (nav.isFree(x, z, y) && !underWater(x, z)) P.push({ x, z });
    const see = (p, l) => l.filter((e) => lineOfSight(near, { x: e.x, y: y + 1.65, z: e.z }, { x: p.x, y: y + 1, z: p.z })).length / (l.length || 1);
    const v = P.map((p) => ({ p, d: see(p, D) })).sort((a, b) => a.d - b.d), avg = Math.round(100 * v.reduce((a, q) => a + q.d, 0) / v.length), best = v.slice(0, 5), hold = Math.round(100 * best.reduce((a, q) => a + see(q.p, T), 0) / best.length);
    const safe = v.filter((q) => q.d <= .15);
    console.log(`${id} ${k} (${r.maxX - r.minX}×${r.maxZ - r.minZ} m): lộ TB ${avg}% | chỗ kín (≤15%) ${safe.length}/${P.length} | kín nhất ${Math.round(100 * v[0].d)}% ở ${v.slice(0, 3).map((q) => `(${q.p.x.toFixed(0)},${q.p.z.toFixed(0)})`).join(' ')} | Công giữ được từ ${hold}% chỗ | Công tới ${ct.toFixed(0)} m, Thủ ${cd.toFixed(0)} m | mẫu Thủ ${D.length}, Công ${T.length}`);
  }
}
await s.close(); process.exit(0);
