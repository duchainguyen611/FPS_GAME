// Chụp cảnh thiên nhiên ngoài 4 map đặt bom: [SHOT_URL=http://localhost:5231/] node scripts/canh-ngoai-shots.mjs <nhãn> [map,map…] [chất lượng=high] [nhóm góc: cao,dinh,mep,pho]
// cao: nhìn từ y 34 bốn hướng; dinh: hai chỗ ĐỨNG ĐƯỢC cao nhất trong map, bốn hướng; mep: bốn chỗ đứng sát bốn mép map nhìn ra; thoang: tám chỗ đứng nhìn ra ngoài thoáng nhất;
// pho: chỗ xuất phát hai phe ngang tầm mắt. Mỗi nhóm một ảnh ghép → production/qa/evidence/canh-ngoai-map/<nhãn>_<map>_<nhóm>.jpg, in lệnh vẽ / tam giác từng góc.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [label = 'thu', list = 'hue,ha_noi,sai_gon,da_nang', quality = 'high', groups = 'cao,dinh,mep,pho'] = process.argv.slice(2), dir = process.env.RA ?? 'production/qa/evidence/canh-ngoai-map';
mkdirSync(dir, { recursive: true });
let base = process.env.SHOT_URL, server;
if (!base) { server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
for (const map of list.split(',')) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', map, e.stack?.slice(0, 700)));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) console.log('LỖI', m.text().slice(0, 900)); });
  await page.addInitScript(([m, q]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [map, quality]);
  await page.goto(base + 'play/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction((m) => { const g = window.__game ?? window.game; return g?.map?.id === m && g.mapRoot?.getObjectByName('sky') && g.nav; }, map, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const out = await page.evaluate(async (groups) => {
    const g = window.__game ?? window.game;
    g.frame = () => {}; g.update = () => {};
    g.scene.traverse((o) => { if (o.isSkinnedMesh) o.visible = false; });
    const nav = g.nav, y0 = g.map.id === 'da_nang' ? 4 : 0, D = [[0, -1], [1, 0], [0, 1], [-1, 0]], NAME = ['bắc', 'đông', 'nam', 'tây'], look = (e, [x, z], up) => [e, [e[0] + x * 10, e[1] + up, e[2] + z * 10]];
    const free = []; for (let i = 0; i < nav.nodeY.length; i++) { const c = nav.centerOf(nav.nodeCell[i]); if (nav.isFree(c.x, c.z, nav.nodeY[i])) free.push([c.x, nav.nodeY[i], c.z]); }
    free.sort((a, b) => b[1] - a[1]);
    const tops = []; for (const p of free) if (tops.every((t) => Math.hypot(t[0] - p[0], t[2] - p[2]) > 22)) { tops.push(p); if (tops.length === 2) break; }
    const S = { cao: D.map(([x, z], i) => [NAME[i], [-x * 40, y0 + 34, -z * 40], [x * 100, y0 + 14, z * 100]]) };
    S.dinh = tops.flatMap((p, k) => D.map((d, i) => [`${NAME[i]} đỉnh ${k + 1} (${p.map((v) => v.toFixed(0))})`, ...look([p[0], p[1] + 1.64, p[2]], d, 2)]));
    S.mep = D.map(([x, z], i) => { const p = free.reduce((a, b) => (b[0] * x + b[2] * z + b[1] * 1.5 > a[0] * x + a[2] * z + a[1] * 1.5 ? b : a)); return [`${NAME[i]} mép (${p.map((v) => v.toFixed(0))})`, ...look([p[0], p[1] + 1.64, p[2]], [x, z], 2.4)]; });
    // Chỗ nhìn ra ngoài thoáng nhất: tia ngang thấp nhất không đụng hộp nào
    const B = g.map.boxes.filter((b) => b.kind !== 'boundary' && b.maxY > y0 + 1.2), hits = (o, d) => B.some((b) => { let lo = 0.05, hi = 400; for (const [a, v, n, m] of [[o[0], d[0], b.minX, b.maxX], [o[1], d[1], b.minY, b.maxY], [o[2], d[2], b.minZ, b.maxZ]]) { if (Math.abs(v) < 1e-6) { if (a < n || a > m) return false; continue; } const p = (n - a) / v, q = (m - a) / v; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); if (lo > hi) return false; } return true; });
    const seen = []; for (let i = 0; i < free.length; i += Math.ceil(free.length / 700)) { const p = free[i], o = [p[0], p[1] + 1.64, p[2]]; for (let a = 0; a < 16; a++) { const th = (a / 16) * 6.2832, c = Math.cos(th), s = Math.sin(th); for (const el of [0, 2, 4, 7, 10, 14, 18, 23]) { const t = Math.tan(el / 57.3); if ([-0.12, 0, 0.12].every((k) => !hits(o, [Math.cos(th + k), t, Math.sin(th + k)]))) { seen.push([el, a, p]); break; } } } }
    seen.sort((a, b) => a[0] - b[0] || b[2][1] - a[2][1]); const best = []; for (const v of seen) if (best.every((b) => b[1] !== v[1] || Math.hypot(b[2][0] - v[2][0], b[2][2] - v[2][2]) > 45) && best.filter((b) => b[1] === v[1]).length < 1) { best.push(v); if (best.length === 8) break; }
    S.thoang = best.map(([el, a, p]) => { const th = (a / 16) * 6.2832; return [`${el}° góc ${Math.round(a * 22.5)} (${p.map((v) => v.toFixed(0))})`, ...look([p[0], p[1] + 1.64, p[2]], [Math.cos(th), Math.sin(th)], 1.2)]; });
    S.pho = ['attack', 'defend'].flatMap((k) => { const s = g.map.spawns[k][0]; return D.map((d, i) => [`${NAME[i]} ${k}`, ...look([s.x, (s.y ?? 0) + 1.64, s.z], d, 2.6)]); });
    const res = {}, stat = {};
    for (const id of groups.split(',')) {
      const W = 960, H = 480, L = S[id], cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * Math.ceil(L.length / 2); const c2 = cv.getContext('2d'); stat[id] = [];
      L.forEach(([name, e, t], i) => {
        const cam = g.camera; cam.position.set(...e); cam.lookAt(...t); cam.fov = 75; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
        if (g.sky) g.sky.position.set(...e);
        for (let r = 0; r < 2; r++) { g.renderer.info.autoReset = false; g.renderer.info.reset(); g.postfx.render(false, g.time); }
        stat[id].push(g.renderer.info.render.calls + '/' + Math.round(g.renderer.info.render.triangles / 1000) + 'k');
        const c = g.renderer.domElement; c2.drawImage(c, 0, 0, c.width, c.height, (i % 2) * W, Math.floor(i / 2) * H, W, H);
        c2.fillStyle = '#ff0'; c2.font = '18px sans-serif'; c2.fillText(name, (i % 2) * W + 8, Math.floor(i / 2) * H + 22);
      });
      res[id] = cv.toDataURL('image/jpeg', 0.9);
    }
    return { res, stat };
  }, groups);
  for (const [id, png] of Object.entries(out.res)) writeFileSync(`${dir}/${label}_${map}_${id}.jpg`, Buffer.from(png.split(',')[1], 'base64'));
  console.log(map, JSON.stringify(out.stat));
  await page.close();
}
await browser.close(); if (server) await server.close();
