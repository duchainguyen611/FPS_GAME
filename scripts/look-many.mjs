// Chụp nhiều góc nhìn trong một lần mở trình duyệt: node scripts/look-many.mjs <map> <views.json> <thư mục trong production/qa/evidence>
// [mức đồ hoạ: low|medium|high|ultra, mặc định high]
// views.json: [{ "name": "ten_anh", "e": [x, y, z], "t": [x, y, z], "near"?: m }, ...] — e là mắt máy ảnh, t là điểm nhìn,
// near: bỏ mọi thứ gần mắt hơn chừng ấy mét (chụp xuyên mái).
import { readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map, viewsFile, out, quality = 'high'] = process.argv.slice(2);
const views = JSON.parse(readFileSync(viewsFile, 'utf8'));
const dir = `production/qa/evidence/${out}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((a) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: a.map, quality: a.quality, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), { map, quality });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, #buy-menu, .overlay { display: none !important; }' });
  await page.evaluate(async () => {
    const g = window.__game;
    window.__THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    g.render = () => {};
  });
  for (const v of views) {
    await page.evaluate(({ e, t, near }) => {
      const g = window.__game, THREE = window.__THREE;
      const cam = g.camera.clone(); cam.position.set(...e); cam.lookAt(new THREE.Vector3(...t)); cam.fov = 60; cam.aspect = innerWidth / innerHeight;
      if (near) cam.near = near;   // cắt bỏ phần gần mắt (mái che khu khi chụp từ trên xuống)
      cam.updateProjectionMatrix();
      g.renderer.render(g.scene, cam);
    }, v);
    await page.screenshot({ path: `${dir}/${v.name}.png` });
  }
} finally { await browser.close(); await server.close(); }
