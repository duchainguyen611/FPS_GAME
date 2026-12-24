// Chụp tay khoá AK (fpBolt.ts): nghỉ + các mốc 0–70 ms sau phát bắn, cả 2 phe.
// Chạy: node production/qa/tools/ak-bolt-shots.mjs [súng=ak47] → production/qa/evidence/ak-charging-handle/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [gun = 'ak47', only = ''] = process.argv.slice(2);
const dir = 'production/qa/evidence/ak-charging-handle';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const side of (only ? [only] : ['attack', 'defend'])) {
    const tag = side === 'attack' ? 'thief' : 'police'; console.log('start', tag);
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
    await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    await page.evaluate(async (gun) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
    }, gun);
    console.log('running'); await page.waitForTimeout(3000);
    const has = await page.evaluate((gun) => !!window.__game.viewmodel.guns.get(gun)?.glb?.bolt, gun);
    console.log(tag, 'bolt', has);
    for (const ms of [-1, 10, 25, 40, 55, 70]) {
      await page.evaluate(({ gun, ms }) => {
        const b = window.__game.viewmodel.guns.get(gun).glb.bolt;
        if (!b._upd) b._upd = b.update;
        b.update = b._upd; b.t = Infinity; b.update(0);
        if (ms >= 0) { b.fire(); b.update(ms / 1000); }
        window.__boltOff = b.offset;
        b.update = () => {}; // giữ khung để chụp
      }, { gun, ms });
      await page.waitForTimeout(150);
      const off = await page.evaluate(() => window.__boltOff);
      console.log(tag, ms, 'offset', off.toFixed(3));
      await page.screenshot({ path: `${dir}/${gun}_${tag}_${ms < 0 ? 'nghi' : ms + 'ms'}.png`, clip: { x: 800, y: 380, width: 800, height: 520 } });
    }
    await page.close();
  }
} finally { await browser.close(); await server.close(); }
