// Chụp bảng mua của hai phe (khủng bố / cảnh sát). Chạy: node scripts/buymenu-shots.mjs [map=hue]
// → production/qa/evidence/buymenu/attack.png, defend.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/buymenu';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const side of ['attack', 'defend']) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript(({ map, side }) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), { map, side });
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const g = window.__game;
      g.player.money = 16000;
      g.buyMenu.show(true);
      return { side: g.player.side, pistol: g.player.slots.secondary?.def.id };
    });
    await page.waitForTimeout(2500);
    const cols = await page.$$eval('#bm-cols .bm-col', (els) => els.map((c) => c.querySelector('h3').textContent + ': '
      + [...c.querySelectorAll('.bm-item')].filter((b) => b.style.display !== 'none').map((b) => b.querySelector('.bm-nm').textContent).join(', ')));
    console.log(side, info, '\n  ' + cols.join('\n  '));
    await page.screenshot({ path: `${dir}/${side}.png` });
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
