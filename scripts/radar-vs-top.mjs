// So radar với map thật: chụp map từ trên xuống (camera trực giao, cùng khung với nền radar) và nền radar, ghép
// cạnh nhau. Chạy: node scripts/radar-vs-top.mjs [map] → production/qa/evidence/bigmap/<map>_radar_vs_tren.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const map = process.argv[2] ?? 'sai_gon';
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 800 } });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'medium', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '#hud { display: none !important; }' });
  await page.evaluate(async () => {
    const g = window.__game, h = g.hud;
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const { ORIGIN, MAP_SIZE } = await import('/src/world/mapData.ts');
    g.render = () => {};
    const half = MAP_SIZE / 2, c = ORIGIN + half;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 1, 400);
    cam.position.set(c, 200, c); cam.up.set(0, 0, -1); cam.lookAt(c, 0, c);
    g.renderer.setSize(800, 800, false);
    g.renderer.domElement.style.cssText = 'position:fixed;left:0;top:0;width:800px;height:800px;z-index:50';
    g.renderer.render(g.scene, cam);
    const { canvas: bg, floor } = h.minimap, px = (m) => m / MAP_SIZE * 800; bg.style.cssText = `position:fixed;left:${800 + px(floor.origin - ORIGIN)}px;top:${px(floor.origin - ORIGIN)}px;width:${px(floor.size)}px;height:${px(floor.size)}px;z-index:50`;
    document.body.appendChild(bg);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `production/qa/evidence/bigmap/${map}_radar_vs_tren.png` });
} finally { await browser.close(); await server.close(); }
