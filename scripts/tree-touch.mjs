// Cây có chạm tường, mái, ban công không: xét từng tam giác thân, cành, lá của cây trong map (và cây 3D ngoài map) với hình nhà cửa.
// Chạy: SHOT_URL=http://localhost:5231/ node scripts/tree-touch.mjs [hue,ha_noi,sai_gon,da_nang]   → in số chỗ chạm theo từng cây.
import { chromium } from 'playwright';
const url = (process.env.SHOT_URL ?? 'http://localhost:5231/') + 'play/', maps = (process.argv[2] ?? 'hue,ha_noi,sai_gon,da_nang').split(',');
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
await Promise.all(maps.map(async (map) => {
  const c = await b.newContext({ viewport: { width: 320, height: 180 } }), p = await c.newPage(); p.on('pageerror', (e) => console.log(map, 'LỖI', e.message));
  await p.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await p.goto(url, { waitUntil: 'load', timeout: 100000 }); await p.waitForFunction((m) => window.__game?.map.id === m, map, { timeout: 100000 });
  const res = await p.evaluate(() => {
    const g = window.__game, V = g.camera.position.constructor, TREE = /^(cay-(pho|chau)-|dua-pho-)/, SKIP = /^(cay-|dua-pho|ngoai|dat-trong|site-paint|sky|bong-cay)|^char/;
    const tris = (o, each) => { const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, v = new V(); o.updateWorldMatrix(true, false); const W = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; } for (let i = 0; i + 2 < n; i += 3) { const t = new Float32Array(9); for (let k = 0; k < 3; k++) { const q = (I ? I.getX(i + k) : i + k) * 3; t[k * 3] = W[q]; t[k * 3 + 1] = W[q + 1]; t[k * 3 + 2] = W[q + 2]; } each(t, i / 3); } };
    const box = (t) => [Math.min(t[0], t[3], t[6]), Math.min(t[1], t[4], t[7]), Math.min(t[2], t[5], t[8]), Math.max(t[0], t[3], t[6]), Math.max(t[1], t[4], t[7]), Math.max(t[2], t[5], t[8])];
    const trees = [], still = []; g.scene.traverse((o) => { if (!o.isMesh || !o.visible || (() => { for (let q = o; q; q = q.parent) if (!q.visible) return true; return false; })() || !o.geometry?.attributes.position || o.isSkinnedMesh) return; if (TREE.test(o.name)) trees.push(o); else if (!SKIP.test(o.name) && !o.isInstancedMesh) still.push(o); });
    // Lưới ô 1 m chỉ giữ ô có cây
    const S = 1, key = (x, y, z) => (x + 512) * 1048576 + (y + 64) * 1024 + (z + 512), cells = new Map(), T = [];
    const span = (b, f) => { for (let x = Math.floor(b[0] / S); x <= Math.floor(b[3] / S); x++) for (let y = Math.floor(b[1] / S); y <= Math.floor(b[4] / S); y++) for (let z = Math.floor(b[2] / S); z <= Math.floor(b[5] / S); z++) f(key(x, y, z)); };
    for (const o of trees) tris(o, (t) => { const bx = box(t); T.push({ t, bx, o: o.name }); span(bx, (k) => { if (!cells.has(k)) cells.set(k, []); }); });
    for (const o of still) tris(o, (t) => { const bx = box(t); if (bx[3] - bx[0] > 200) return; const e = { t, bx, n: o.name || o.material?.name || '?' }; if ((bx[3] - bx[0]) * (bx[4] - bx[1] + 1) * (bx[5] - bx[2]) > 60000) return; span(bx, (k) => cells.get(k)?.push(e)); });
    // Cạnh p→q cắt tam giác t?
    const cut = (px, py, pz, qx, qy, qz, t) => { const dx = qx - px, dy = qy - py, dz = qz - pz, e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2], hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, a = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(a) < 1e-10) return false; const f = 1 / a, sx = px - t[0], sy = py - t[1], sz = pz - t[2], u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) return false; const rx = sy * e1z - sz * e1y, ry = sz * e1x - sx * e1z, rz = sx * e1y - sy * e1x, v = f * (dx * rx + dy * ry + dz * rz); if (v < 0 || u + v > 1) return false; const w = f * (e2x * rx + e2y * ry + e2z * rz); return w >= 0 && w <= 1; };
    const hits = (a, t) => { for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (cut(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], a[j * 3], a[j * 3 + 1], a[j * 3 + 2], t) || cut(t[i * 3], t[i * 3 + 1], t[i * 3 + 2], t[j * 3], t[j * 3 + 1], t[j * 3 + 2], a)) return true; } return false; };
    const out = {}; let n = 0;
    for (const { t, bx, o } of T) { let hit = null; const seen = new Set(); span(bx, (k) => { if (hit) return; for (const e of cells.get(k)) { if (seen.has(e)) continue; seen.add(e); const q = e.bx; if (q[0] > bx[3] || q[3] < bx[0] || q[1] > bx[4] || q[4] < bx[1] || q[2] > bx[5] || q[5] < bx[2]) continue; if (hits(t, e.t)) { hit = e; break; } } }); if (!hit) continue;
      const h = hit.t, nx = (h[4] - h[1]) * (h[8] - h[2]) - (h[5] - h[2]) * (h[7] - h[1]), ny = (h[5] - h[2]) * (h[6] - h[0]) - (h[3] - h[0]) * (h[8] - h[2]), nz = (h[3] - h[0]) * (h[7] - h[1]) - (h[4] - h[1]) * (h[6] - h[0]), flat = Math.abs(ny) / Math.hypot(nx, ny, nz) > 0.9;
      if (flat && (h[1] + h[4] + h[7]) / 3 < (/-than$/.test(o) ? 99 : (bx[1] + bx[4]) / 2)) continue;   // thân, chậu, gốc lá cắm xuống nền hoặc mặt đất trong bồn là đúng
      n++; const k = o + ' ' + Math.round((bx[0] + bx[3]) / 6) * 3 + ',' + Math.round((bx[2] + bx[5]) / 6) * 3; const r = (out[k] ??= { n: 0, y: [99, -99], with: {} }); r.n++; r.y = [Math.min(r.y[0], bx[1]), Math.max(r.y[1], bx[4])]; const w = hit.n.slice(0, 26); r.with[w] = (r.with[w] ?? 0) + 1; }
    return { tris: T.length, n, out };
  });
  const L = Object.entries(res.out).sort((a, b) => b[1].n - a[1].n), big = L.filter(([k]) => !k.startsWith('cay-chau')), pots = L.filter(([k]) => k.startsWith('cay-chau')); bad += res.n;
  console.log(`== ${map}: ${res.tris} tam giác cây, ${res.n} chạm (cây lớn ${big.reduce((s, [, r]) => s + r.n, 0)}, cây chậu ${pots.reduce((s, [, r]) => s + r.n, 0)} ở ${pots.length} chỗ)`);
  for (const [k, r] of [...big.slice(0, 24), ...pots.slice(0, 8)]) console.log('  ', k, 'x' + r.n, 'cao', r.y.map((v) => v.toFixed(1)).join('…'), JSON.stringify(r.with));
  await c.close();
})); await b.close(); process.exitCode = bad ? 1 : 0;
