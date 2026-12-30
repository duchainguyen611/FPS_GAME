// Chụp cảnh bao quanh ngoài 4 map đặt bom: node scripts/outskirts-shots.mjs <nhãn> [map,map…] [chất lượng=high]
// Mỗi map một ảnh ghép: 4 hướng nhìn từ trên cao, rồi 4 hướng ở tầm mắt tại chỗ xuất phát hai phe → production/qa/evidence/ngoai-map/<nhãn>_<map>.jpg
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [label = 'thu', list = 'hue,ha_noi,sai_gon,da_nang', quality = 'high'] = process.argv.slice(2), dir = 'production/qa/evidence/ngoai-map';
mkdirSync(dir, { recursive: true });
let base = process.env.SHOT_URL, server;   // SHOT_URL=http://localhost:…/ để dùng máy chủ dev đang mở
if (!base) { server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
for (const map of list.split(',')) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', map, e.message));
  await page.addInitScript(([m, q]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [map, quality]);
  await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((m) => window.__game?.map.id === m && window.__game.mapRoot?.children.length > 0, map, { timeout: 180000 });
  await page.waitForTimeout(2500);
  await page.click('#play', { timeout: 120000 });
  await page.waitForTimeout(6000);
  const out = await page.evaluate(() => {
    const g = window.__game;
    g.paused = true; g.frame = () => {}; g.update = () => {};
    const W = 960, H = 480, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 6; const c2 = cv.getContext('2d');
    const by = {}; for (const c of g.chars) (by[c.side ?? c.team] ??= []).push(c.pos ?? c.position);
    const eyes = Object.values(by).slice(0, 2).map((l) => l[0]);
    g.chars.forEach((c) => { const r = c.model?.root ?? c.root ?? g.models?.get?.(c.id)?.root; if (r) r.visible = false; });
    const base = g.map.id === 'da_nang' ? 4 : 0, shots = [];
    for (const [x, z] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) shots.push([[-x * 40, base + 34, -z * 40], [x * 100, base + 14, z * 100]]);
    for (const e of eyes) for (const [x, z] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) shots.push([[e.x, e.y + 1.7, e.z], [e.x + x * 10, e.y + 4.2, e.z + z * 10]]);
    const stat = [];
    shots.forEach(([e, t], i) => {
      const cam = g.camera; cam.position.set(...e); cam.lookAt(...t); cam.fov = 75; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      if (g.sky) g.sky.position.set(...e);
      g.renderer.info.autoReset = false; g.renderer.info.reset();
      g.postfx.render(false, g.time);
      stat.push(g.renderer.info.render.calls + '/' + Math.round(g.renderer.info.render.triangles / 1000) + 'k');
      const cw = g.renderer.domElement.width, ch = g.renderer.domElement.height;
      c2.drawImage(g.renderer.domElement, 0, 0, cw, ch, (i % 2) * W, Math.floor(i / 2) * H, W, H);
      c2.fillStyle = '#ff0'; c2.font = '18px sans-serif'; c2.fillText(`${['bắc', 'đông', 'nam', 'tây'][i % 4]} ${i < 4 ? 'trên cao' : 'phe ' + (1 + (i > 7))}`, (i % 2) * W + 8, Math.floor(i / 2) * H + 22);
    });
    return { png: cv.toDataURL('image/jpeg', 0.88), stat, eyes: eyes.map((e) => [e.x, e.y, e.z]) };
  });
  writeFileSync(`${dir}/${label}_${map}.jpg`, Buffer.from(out.png.split(',')[1], 'base64'));
  console.log(map, out.stat.join(' '), JSON.stringify(out.eyes));
  await page.close();
}
await browser.close(); await server?.close();
