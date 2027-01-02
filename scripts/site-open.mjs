// Khu đặt lõi rộng hay hẹp: diện tích sân đi được quanh khu và đường chạy của hai phe, trước và sau khi kéo dãy nhà vào (maps/houseRows.ts).
// Chạy: node scripts/site-open.mjs [map]
import { createServer } from 'vite';
const s = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
const id = process.argv[2] ?? 'sai_gon', { buildMapData } = await s.ssrLoadModule('/src/world/mapData.ts'), H = await s.ssrLoadModule('/src/world/maps/houseRows.ts'), { NavGrid } = await s.ssrLoadModule('/src/world/nav.ts'), { lineOfSight } = await s.ssrLoadModule('/src/world/collision.ts');
const keep = H.HOUSE_ROWS[id], fills = H.HOUSE_FILLS[id];
for (const [name, on] of [['trước', false], ['sau', true]]) {
  if (on) { H.HOUSE_ROWS[id] = keep; H.HOUSE_FILLS[id] = fills; } else { delete H.HOUSE_ROWS[id]; delete H.HOUSE_FILLS[id]; }
  const map = buildMapData(id), nav = new NavGrid(map.boxes), sv = nav.save(), ground = new Set();
  // Ô đi tới được từ chỗ xuất phát
  const q = [...map.spawns.attack, ...map.spawns.defend].map((p) => nav.nodeAt(nav.nearestFree(p.x, p.z, p.y), p.y)), seen = new Set(q);
  for (let i = 0; i < q.length; i++) { ground.add(sv.nodeCell[q[i]]); for (let e = sv.edgeStart[q[i]]; e < sv.edgeStart[q[i] + 1]; e++) { const t = sv.edgeTo[e]; if (!seen.has(t)) { seen.add(t); q.push(t); } } }
  // Ngược lại: ô nào không đường về chỗ xuất phát (kẹt dưới sông…)
  const back = new Map(); for (const u of seen) for (let e = sv.edgeStart[u]; e < sv.edgeStart[u + 1]; e++) { const t = sv.edgeTo[e]; if (!back.has(t)) back.set(t, []); back.get(t).push(u); }
  const ok = new Set([q[0]]), r = [q[0]]; for (let i = 0; i < r.length; i++) for (const t of back.get(r[i]) ?? []) if (!ok.has(t)) { ok.add(t); r.push(t); }
  const stuck = [...seen].filter((u) => !ok.has(u)).length;
  for (const k of map.sites) {
    const c = map.siteCenters[k], R = map.bombsites[k]; let near = 0, sight = 0, far = 0;
    for (const cell of ground) { const x = nav.origin + (cell % nav.n) + .5, z = nav.origin + Math.floor(cell / nav.n) + .5, d = Math.hypot(x - c.x, z - c.z); if (d > 40) continue; if (d < 30) near++; if (lineOfSight(map.boxes, { x: c.x, y: 1.65, z: c.z }, { x, y: 1.65, z })) { sight++; far = Math.max(far, d); } }
    const run = Object.fromEntries(['attack', 'defend'].map((t) => { const p = map.spawns[t][0], path = nav.findPath(p.x, p.z, c.x, c.z); let L = 0, a = p; for (const w of path ?? []) { L += Math.hypot(w.x - a.x, w.z - a.z); a = w; } return [t, path ? +L.toFixed(0) : 'không tới']; }));
    console.log(`${name} ${k}: ô đặt ${R.maxX - R.minX}×${R.maxZ - R.minZ} m, sân đi được trong 30 m: ${near} m², đứng giữa khu nhìn thấy ${sight} m² (xa nhất ${far.toFixed(0)} m), đường chạy công ${run.attack} m, thủ ${run.defend} m`);
  }
  console.log(`${name}: ô đi được ${ground.size}, chỗ vào được mà không ra được: ${stuck}`);
}
await s.close(); process.exit(0);
