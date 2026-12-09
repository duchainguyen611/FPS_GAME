// Chụp bản đồ lớn (giữ M) và minimap của từng map. Chạy: node scripts/bigmap-shots.mjs [hậu tố] [map...]
// → production/qa/evidence/bigmap/<map>_ban_do_lon<hậu tố>.png, <map>_minimap<hậu tố>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const tag = process.argv[2] ?? '';
const maps = process.argv.length > 3 ? process.argv.slice(3) : ['sai_gon', 'ha_noi', 'hue'];
const dir = 'production/qa/evidence/bigmap';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const map of maps) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'medium', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${dir}/${map}_minimap${tag}.png`, clip: { x: 0, y: 0, width: 420, height: 320 } });
    await page.evaluate(() => {
      const g = window.__game, h = g.hud, me = g.player;
      const el = h.bigMap; el.style.cssText += ';display:block;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99';
      for (let p = el.parentElement; p; p = p.parentElement) { p.classList?.remove('hidden'); if (p.style) p.style.display ||= ''; }
      h.drawBigMap(me, g.mapYaw ?? 0, g.chars, () => false, null, [], { x: me.pos.x, z: me.pos.z });
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/${map}_ban_do_lon${tag}.png` });
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
