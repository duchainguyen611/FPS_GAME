// Vẽ mặt bằng khu đặt bom bằng chữ (cao độ vật che), cỡ ô đỏ và chỗ giữ của phe Thủ. Chạy: node scripts/site-plan.mjs <map> <khu> [lề=12]
import { createServer } from 'vite';
const [id, site, padArg] = process.argv.slice(2), pad = Number(padArg ?? 12);
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const { prepareMap } = await s.ssrLoadModule('/src/world/mapAuto.ts'), { map, nav } = prepareMap(id);
for (const k of map.sites) { const r = map.bombsites[k]; console.log(`${id} ${k}: ô đỏ x ${r.minX}..${r.maxX} z ${r.minZ}..${r.maxZ} = ${r.maxX - r.minX} × ${r.maxZ - r.minZ} m, tâm ${JSON.stringify(map.siteCenters[k])}`); }
if (site) {
  const r = map.bombsites[site], y0 = map.siteCenters[site].y ?? 0;
  console.log(`cột = x từ ${Math.floor(r.minX - pad)}; , trong ô đỏ · trống 1 <1,25 m 2 <2,1 m # cao _ thấp hơn nền; H chỗ Thủ giữ`);
  const holds = map.holds[site];
  for (let z = Math.floor(r.minZ - pad); z <= r.maxZ + pad; z++) { let l = '';
    for (let x = Math.floor(r.minX - pad); x <= r.maxX + pad; x++) { let h = -9; for (const b of map.boxes) if (b.kind !== 'boundary' && x + .5 > b.minX && x + .5 < b.maxX && z + .5 > b.minZ && z + .5 < b.maxZ && b.minY < y0 + 1.6) h = Math.max(h, b.maxY); h = (h < 0 ? 0 : h) - y0;
      l += holds.some((p) => Math.floor(p.x) === x && Math.floor(p.z) === z) ? 'H' : h < -.4 ? '_' : h < .35 ? (x + .5 > r.minX && x + .5 < r.maxX && z + .5 > r.minZ && z + .5 < r.maxZ ? ',' : '.') : h < 1.25 ? '1' : h < 2.1 ? '2' : '#'; }
    console.log(String(z).padStart(4), l); }
  const f = (k) => { const p = map.spawns[k], c = { x: p.reduce((a, q) => a + q.x, 0) / 5, z: p.reduce((a, q) => a + q.z, 0) / 5 }; return nav.distanceField(c.x, c.z); }, c = map.siteCenters[site];
  console.log('tới khu: Công', nav.distanceAt(f('attack'), c.x, c.z, c.y ?? 0).toFixed(0), 'm, Thủ', nav.distanceAt(f('defend'), c.x, c.z, c.y ?? 0).toFixed(0), 'm');
  console.log('giữ', JSON.stringify(holds)); console.log('gọi tên', map.callouts.filter((c) => c.x > r.minX - 25 && c.x < r.maxX + 25 && c.z > r.minZ - 25 && c.z < r.maxZ + 25).map((c) => `${c.name} (${c.x},${c.z})`).join('; '));
}
await s.close(); process.exit(0);
