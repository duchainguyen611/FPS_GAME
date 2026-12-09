// Soát bản đồ Huế (map_hue.glb sau các bước sửa trong game): tách khối hình hue2_* thành từng vật rời (tam giác
// dính nhau qua đỉnh chung), rồi in ra:
// - vật LƠ LỬNG: đáy cao hơn mặt đỡ ngay bên dưới (mặt đất / đỉnh hộp va chạm / vật khác) và không bám tường bên cạnh;
// - vật CÓ HÌNH MÀ ĐI XUYÊN: nằm trong tầm người (0,1–1,8 m), đủ lớn, nhưng ít hộp va chạm phủ lên;
// - vị trí cá koi (bể cá).
// Chạy: node scripts/hue-audit.mjs → production/qa/hue-audit.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'hue', quality: 'medium', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue' && !!window.__game.mapRoot.getObjectByName('hue_glb'), null, { timeout: 180000 });
  const res = await page.evaluate(() => {
    const g = window.__game, root = g.mapRoot.getObjectByName('hue_glb');
    const boxes = g.boxes.filter((b) => b.kind !== 'boundary');
    const comps = [];
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.visible || /^(col_|koi)/.test(o.name)) return;
      let hid = false; for (let q = o; q; q = q.parent) if (!q.visible || /^(Collision|Markers|decals|sky|backdrop)/.test(q.name)) hid = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (hid || mats.some((mt) => /water|decal|lake/i.test(mt.name ?? '') || mt.transparent && mt.opacity < 0.6)) return;
      const geo = o.geometry, pos = geo.getAttribute('position'), idx = geo.index;
      const n = idx ? idx.count : pos.count;
      const e = o.matrixWorld.elements;
      const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; };
      // Union-find trên đỉnh (gộp đỉnh trùng vị trí)
      const key = (p) => `${Math.round(p[0]*200)},${Math.round(p[1]*200)},${Math.round(p[2]*200)}`;
      const id = new Map(); const par = [];
      const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
      const vid = (p) => { const k = key(p); let v = id.get(k); if (v === undefined) { v = par.length; par.push(v); id.set(k, v); } return v; };
      const tri = [];
      for (let t = 0; t < n; t += 3) {
        const ps = [0,1,2].map((k) => W(idx ? idx.getX(t+k) : t+k));
        const vs = ps.map(vid);
        if (vs[0] === vs[1] && vs[1] === vs[2]) continue;   // tam giác đã bỏ
        par[find(vs[1])] = find(vs[0]); par[find(vs[2])] = find(vs[0]);
        tri.push([vs[0], ps]);
      }
      const byRoot = new Map();
      for (const [v, ps] of tri) {
        const r = find(v); let c = byRoot.get(r);
        if (!c) { c = { mesh: o.name || o.parent?.name || '?', min: [1e9,1e9,1e9], max: [-1e9,-1e9,-1e9], tris: 0 }; byRoot.set(r, c); }
        c.tris++;
        for (const p of ps) for (let k = 0; k < 3; k++) { c.min[k] = Math.min(c.min[k], p[k]); c.max[k] = Math.max(c.max[k], p[k]); }
      }
      comps.push(...byRoot.values());
    });
    const r2 = (v) => Math.round(v * 100) / 100;
    const ov = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
    const out = { comps: comps.length, floating: [], passable: [] };
    const inMap = (c) => c.max[0] > -80 && c.min[0] < 80 && c.max[2] > -80 && c.min[2] < 80;
    const live = comps.filter(inMap);
    // Lưới 2 m để tìm hộp / vật lân cận
    const G = 2, cellsOf = (a0, a1, b0, b1) => { const r = []; for (let i = Math.floor(a0 / G); i <= Math.floor(a1 / G); i++) for (let k = Math.floor(b0 / G); k <= Math.floor(b1 / G); k++) r.push(i * 10007 + k); return r; };
    const gB = new Map(), gC = new Map();
    const put = (gm, it, x0, x1, z0, z1) => { for (const k of cellsOf(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1)) { let l = gm.get(k); if (!l) gm.set(k, l = []); l.push(it); } };
    for (const b of boxes) if (b.maxX - b.minX < 60 && b.maxZ - b.minZ < 60) put(gB, b, b.minX, b.maxX, b.minZ, b.maxZ);
    const bigB = boxes.filter((b) => b.maxX - b.minX >= 60 || b.maxZ - b.minZ >= 60);
    for (const c of live) if (c.max[0] - c.min[0] < 30 && c.max[2] - c.min[2] < 30) put(gC, c, c.min[0], c.max[0], c.min[2], c.max[2]);
    const near = (gm, x0, x1, z0, z1) => { const s = new Set(); for (const k of cellsOf(x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1)) for (const it of gm.get(k) ?? []) s.add(it); return [...s]; };
    for (const c of live) {
      const [x0, y0, z0] = c.min, [x1, y1, z1] = c.max;
      const boxesN = [...near(gB, x0, x1, z0, z1), ...bigB], compsN = near(gC, x0, x1, z0, z1);
      const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
      if (sx > 30 || sz > 30) continue;   // vỏ nhà lớn
      // Mặt đỡ: đỉnh cao nhất (≤ đáy vật + 2 cm) của hộp / vật khác dưới chân, hoặc mặt đất 0
      let support = 0;
      for (const b of boxesN) if (ov(x0, x1, b.minX, b.maxX) > 0.01 && ov(z0, z1, b.minZ, b.maxZ) > 0.01 && b.maxY <= y0 + 0.02) support = Math.max(support, b.maxY);
      for (const d of compsN) if (d !== c && ov(x0, x1, d.min[0], d.max[0]) > 0.01 && ov(z0, z1, d.min[2], d.max[2]) > 0.01 && d.max[1] <= y0 + 0.02 && d.max[1] > y0 - 3) support = Math.max(support, d.max[1]);
      const gap = y0 - support;
      // Bám tường: hộp hay vật khác chạm cạnh (cách < 5 cm) trong cùng tầm cao
      const touch = (b0, b1) => ov(y0, y1, b0[1], b1[1]) > 0.01
        && ov(x0 - 0.05, x1 + 0.05, b0[0], b1[0]) > 0 && ov(z0 - 0.05, z1 + 0.05, b0[2], b1[2]) > 0;
      const attached = boxesN.some((b) => touch([b.minX, b.minY, b.minZ], [b.maxX, b.maxY, b.maxZ]))
        || compsN.some((d) => d !== c && touch(d.min, d.max) && d.min[1] <= y0 + 0.02);
      c.gap = gap;
      // Gắn trực tiếp: đứng trên mặt đỡ, hoặc chạm hộp va chạm (tường) ở cạnh
      c.anchored = gap <= 0.04 || boxesN.some((b) => touch([b.minX, b.minY, b.minZ], [b.maxX, b.maxY, b.maxZ]));
      c.nbr = compsN.filter((d) => d !== c && ov(x0 - 0.03, x1 + 0.03, d.min[0], d.max[0]) > 0 && ov(y0 - 0.03, y1 + 0.03, d.min[1], d.max[1]) > 0 && ov(z0 - 0.03, z1 + 0.03, d.min[2], d.max[2]) > 0);
      // Đi xuyên: phần trong tầm người (0,1..1,8 m) đủ lớn mà hộp va chạm phủ < 40% thể tích
      const ly0 = Math.max(y0, 0.1), ly1 = Math.min(y1, 1.8);
      if (ly1 - ly0 > 0.25 && sx > 0.25 && sz > 0.25 && sx * sz > 0.15) {
        const vol = sx * sz * (ly1 - ly0);
        let cov = 0;
        for (const b of boxesN) cov += ov(x0, x1, b.minX, b.maxX) * ov(z0, z1, b.minZ, b.maxZ) * ov(ly0, ly1, b.minY, b.maxY);
        if (cov / vol < 0.4) out.passable.push({ mesh: c.mesh, cover: r2(cov / vol), min: c.min.map(r2), max: c.max.map(r2), tris: c.tris });
      }
    }
    // Lan từ vật đã gắn sang vật chạm nó; vật không được lan tới là lơ lửng thật
    const q = live.filter((c) => c.anchored); const seen = new Set(q);
    while (q.length) { const c = q.pop(); for (const d of c.nbr ?? []) if (!seen.has(d)) { seen.add(d); q.push(d); } }
    for (const c of live) if (!seen.has(c) && c.gap !== undefined) out.floating.push({ mesh: c.mesh, gap: r2(c.gap), min: c.min.map(r2), max: c.max.map(r2), tris: c.tris });
    // Cá koi
    const koi = [];
    root.traverse((o) => { if (/^koi_\d+$/.test(o.name)) { const p = o.getWorldPosition(new o.position.constructor()); koi.push([r2(p.x), r2(p.y), r2(p.z)]); } });
    out.koi = koi;
    const sp = g.map.spawns; out.spawns = { attack: sp.attack.slice(0, 2), defend: sp.defend.slice(0, 2) };
    out.sites = g.map.bombsites;
    return out;
  });
  mkdirSync('production/qa', { recursive: true });
  writeFileSync('production/qa/hue-audit.json', JSON.stringify(res, null, 1));
  console.log('vật:', res.comps, '| lơ lửng:', res.floating.length, '| đi xuyên:', res.passable.length);
} finally { await browser.close(); await server.close(); }
