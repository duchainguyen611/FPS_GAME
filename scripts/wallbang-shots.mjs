// Liệt kê và chụp ảnh các vật BẮN XUYÊN được (gỗ, sạp, thùng, xe máy) trên các bản đồ.
// Mỗi vật (cụm hộp xuyên được dính nhau) được bắn thử bằng đúng hàm đạn của game (traceBullet) theo 16 hướng
// ngang ở tầm ngực: súng lục (sức xuyên 1), súng trường (2), súng bắn tỉa (2,5); ghi hướng thẳng (vuông góc mặt)
// và hướng xiên 45° có lọt qua không, sát thương còn lại bao nhiêu.
// Ảnh: vật tô khung vàng, một đường đạn xiên lọt qua vẽ màu xanh.
// Chạy: node scripts/wallbang-shots.mjs [--map=hue,ha_noi,sai_gon] [--max=12]
//   → production/qa/evidence/wallbang/<map>_<số>.png + wallbang.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const maps = (process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue,ha_noi,sai_gon').split(',');
const MAX = Number(process.argv.find((a) => a.startsWith('--max='))?.slice(6) ?? 12);
const dir = 'production/qa/evidence/wallbang';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const all = {};
try {
  for (const map of maps) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: m, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((m) => !!window.__game && window.__game.map.id === m, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
    await page.waitForTimeout(2500);
    // ── Tìm vật, bắn thử, chọn chỗ đặt máy ảnh ──
    const items = await page.evaluate(async (MAX) => {
      const col = await import('/src/world/collision.ts');
      const g = window.__game, B = g.boxes;
      const pen = B.filter((b) => col.PENETRABLE[b.kind] && !b.noShot && b.maxY > 0.4);
      // Gom cụm: hộp chạm nhau (cách < 5 cm)
      const par = pen.map((_, i) => i), find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
      const G = 2, grid = new Map();
      pen.forEach((b, i) => { for (let x = Math.floor(b.minX / G); x <= Math.floor(b.maxX / G); x++) for (let z = Math.floor(b.minZ / G); z <= Math.floor(b.maxZ / G); z++) { const k = x * 9973 + z; (grid.get(k) ?? grid.set(k, []).get(k)).push(i); } });
      const E = 0.05;
      for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let c = a + 1; c < l.length; c++) {
        const p = pen[l[a]], q = pen[l[c]];
        if (p.minX < q.maxX + E && q.minX < p.maxX + E && p.minY < q.maxY + E && q.minY < p.maxY + E && p.minZ < q.maxZ + E && q.minZ < p.maxZ + E) par[find(l[a])] = find(l[c]);
      }
      const cl = new Map();
      pen.forEach((b, i) => { const r = find(i); let c = cl.get(r); if (!c) cl.set(r, c = { boxes: [], min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], kinds: {} }); c.boxes.push(b); c.kinds[b.kind] = (c.kinds[b.kind] ?? 0) + 1;
        c.min = [Math.min(c.min[0], b.minX), Math.min(c.min[1], b.minY), Math.min(c.min[2], b.minZ)]; c.max = [Math.max(c.max[0], b.maxX), Math.max(c.max[1], b.maxY), Math.max(c.max[2], b.maxZ)]; });
      const r2 = (v) => Math.round(v * 100) / 100;
      const callouts = g.map.callouts ?? [];
      const solid = B.filter((b) => !b.noShot && b.kind !== 'boundary');
      const POW = { pistol: 1, rifle: 2, sniper: 2.5 };
      const out = [];
      for (const c of cl.values()) {
        const [x0, y0, z0] = c.min, [x1, y1, z1] = c.max, sx = x1 - x0, sz = z1 - z0, sy = y1 - y0;
        if (Math.max(sx, sz) < 0.5 || sy < 0.5 || y0 > 3) continue;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = Math.min(y1 - 0.15, y0 + Math.min(1.3, sy * 0.6));
        // Bắn thử: 16 hướng, ngắm giữa vật; lọt = đạn qua hết vật (qua mọi hộp của cụm) rồi bay tiếp ≥ 0,5 m
        const D = Math.max(sx, sz) / 2 + 2.5;
        const test = (ang, power) => {
          const d = { x: Math.cos(ang), y: 0, z: Math.sin(ang) }, o = { x: cx - d.x * D, y: h, z: cz - d.z * D };
          if (solid.some((b) => col.insideSolid(b, o.x, o.y, o.z))) return null;
          let tIn = Infinity, tOut = -1;
          for (const b of c.boxes) { const s = col.rayAABBSpan(o, d, b, D * 2); if (s) { tIn = Math.min(tIn, s[0]); tOut = Math.max(tOut, s[1]); } }
          if (tOut < 0) return null;
          const pre = col.raycastWorld(B.filter((b) => !c.boxes.includes(b)), o, d, tIn);
          if (pre && pre.t < tIn - 0.02) return null;                     // vật khác chắn trước
          const tr = col.traceBullet(B, o, d, D * 2 + 5, power);
          const ok = tr.stopT > tOut + 0.5;
          return { ok, mul: ok ? r2(col.traceMulAt(tr, tOut + 0.4)) : 0, o, d, tIn, tOut };
        };
        const res = {};
        for (const [w, p] of Object.entries(POW)) {
          const straight = [], diag = [];
          for (let a = 0; a < 16; a++) {
            const t = test(a * Math.PI / 8, p); if (!t) continue;
            (a % 2 === 0 ? (a % 4 === 0 ? straight : diag) : diag).push(t);
          }
          const best = (l) => l.filter((t) => t.ok).reduce((m, t) => Math.max(m, t.mul), 0);
          res[w] = { straight: straight.length ? r2(straight.filter((t) => t.ok).length / straight.length) : null, diag: diag.length ? r2(diag.filter((t) => t.ok).length / diag.length) : null,
            dmgStraight: best(straight), dmgDiag: best(diag) };
        }
        if (!res.sniper.straight && !res.sniper.diag) continue;          // không lọt ở hướng nào (hộp vỏ quá nhiều lớp / quá dày)
        let nm = null, bd = 1e9; for (const k of callouts) { const dd = Math.hypot(k.x - cx, k.z - cz); if (dd < bd) { bd = dd; nm = k.name; } }
        // Đường đạn xiên mẫu (súng trường, lọt)
        let line = null;
        for (const a of [2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) { const t = test(a * Math.PI / 8, 2); if (t?.ok) { line = [[t.o.x, h, t.o.z], [t.o.x + t.d.x * (t.tOut + 2.5), h, t.o.z + t.d.z * (t.tOut + 2.5)]]; break; } }
        const score = (res.rifle.straight ?? 0) + (res.rifle.diag ?? 0) + Math.min(2, sx * sy * sz / 2);
        out.push({ callout: nm, kinds: c.kinds, n: c.boxes.length, min: c.min.map(r2), max: c.max.map(r2), size: [r2(sx), r2(sy), r2(sz)], res, line, score, boxes: c.boxes.map((b) => [b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ]) });
      }
      // Chọn ảnh: mỗi vị trí (callout) lấy vật điểm cao nhất, rồi đến các vật còn lại, tối đa MAX
      out.sort((a, b) => b.score - a.score);
      const seen = new Set(), pick = [];
      for (const it of out) if (!seen.has(it.callout)) { seen.add(it.callout); pick.push(it); }
      for (const it of out) if (pick.length < MAX && !pick.includes(it)) pick.push(it);
      const chosen = new Set(pick.slice(0, MAX));
      // Máy ảnh: thử 12 hướng quanh vật, cách 4–7 m, ở tầm mắt, không trong hộp, nhìn thấy vật
      for (const it of chosen) {
        const [x0, y0, z0] = it.min, [x1, y1, z1] = it.max, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, cy = (y0 + Math.min(y1, y0 + 1.8)) / 2;
        let best = null;
        for (const dist of [4.5, 6, 7.5, 3.5]) for (let a = 0; a < 12 && !best; a++) {
          const ang = a * Math.PI / 6 + 0.3, r = dist + Math.max(x1 - x0, z1 - z0) / 2;
          const e = { x: cx + Math.cos(ang) * r, y: y0 + 1.7, z: cz + Math.sin(ang) * r };
          if (B.some((b) => b.kind !== 'boundary' && col.insideSolid(b, e.x, e.y, e.z, 0.2))) continue;
          const d = { x: cx - e.x, y: cy - e.y, z: cz - e.z }, L = Math.hypot(d.x, d.y, d.z); d.x /= L; d.y /= L; d.z /= L;
          const hit = col.raycastWorld(B.filter((b) => !it.boxes.some((q) => q[0] === b.minX && q[1] === b.minY && q[2] === b.minZ && q[3] === b.maxX)), e, d, L);
          if (hit && hit.t < L - Math.max(x1 - x0, z1 - z0) / 2 - 0.2) continue;
          best = { eye: [e.x, e.y, e.z], at: [cx, cy, cz] };
        }
        it.cam = best;
      }
      return { total: out.length, pick: pick.slice(0, MAX).map((it, i) => ({ ...it, i })), byCallout: Object.entries(out.reduce((m, it) => (m[it.callout] = (m[it.callout] ?? 0) + 1, m), {})) };
    }, MAX);
    // ── Chụp ──
    for (const it of items.pick) {
      if (!it.cam) { it.img = null; continue; }
      await page.evaluate(async ({ it }) => {
        const g = window.__game;
        const src = await (await fetch('/src/game/meshes.ts')).text();
        const THREE = await import(src.match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
        g.render = () => {};
        for (const c of g.chars) { const md = g.models?.get?.(c.id); if (md) md.root.visible = false; }
        for (const n of ['wb_box', 'wb_line']) { const o = g.scene.getObjectByName(n); if (o) o.parent.remove(o); }
        const pos = [];
        for (const [x0, y0, z0, x1, y1, z1] of it.boxes) {
          const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
          for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) pos.push(...c[a], ...c[b]);
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const box = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffd21f, depthTest: false, transparent: true, opacity: 0.8 }));
        box.name = 'wb_box'; box.renderOrder = 998; g.scene.add(box);
        if (it.line) {
          const [a, b] = it.line, d = [b[0] - a[0], b[2] - a[2]], L = Math.hypot(...d);
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L, 6), new THREE.MeshBasicMaterial({ color: 0x2ef2ff, depthTest: false }));
          tube.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2);
          tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(d[0] / L, 0, d[1] / L));
          tube.name = 'wb_line'; tube.renderOrder = 999; g.scene.add(tube);
        }
        const cam = g.camera.clone();
        cam.position.set(...it.cam.eye); cam.lookAt(new THREE.Vector3(...it.cam.at)); cam.fov = 62; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
        g.renderer.render(g.scene, cam);
      }, { it });
      it.img = `${map}_${String(it.i + 1).padStart(2, '0')}.jpg`;
      await page.screenshot({ path: `${dir}/${it.img}`, type: 'jpeg', quality: 82 });
    }
    all[map] = { name: await page.evaluate(() => window.__game.map.name), total: items.total, byCallout: items.byCallout, pick: items.pick.map(({ boxes, line, score, ...r }) => r) };
    console.log(map, '| vật xuyên được:', items.total, '| chụp:', items.pick.filter((p) => p.img).length);
    await page.close();
  }
  writeFileSync(`${dir}/wallbang.json`, JSON.stringify(all, null, 1));
} finally { await browser.close(); await server.close(); }
