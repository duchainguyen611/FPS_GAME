// Chụp ngắm (ADS / ống ngắm) cho các khẩu có scope, bản gốc (v2=off) và bản v2, phe cảnh sát.
// Chạy: node scripts/weapon-ads-shots.mjs awp ssg08 ... → production/qa/evidence/weapon-ads/<súng>_<off|on>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = process.argv.slice(2);
const dir = 'production/qa/evidence/weapon-ads';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const v2 of ['off', 'on']) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((v2) => {
      localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
      localStorage.setItem('diem-nong-gun-v2', v2);
    }, v2);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    for (const gun of guns) {
      await page.evaluate(async (gun) => {
        const g = window.__game, me = g.player;
        const mod = await import('/src/game/character.ts');
        const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.scope = 0;
        me.switchTo(w.def.slot, g.time);
      }, gun);
      await page.waitForTimeout(2500);
      await page.evaluate(() => { window.__game.player.scope = 1; });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${dir}/${gun}_${v2}.png` });
      await page.evaluate(() => { window.__game.player.scope = 0; });
    }
    await page.close();
  }
} finally { await browser?.close(); await server.close(); }
