// Chụp góc nhìn thứ nhất khi cầm súng (cả HUD). Chạy: [K=số mạng hạ] node scripts/fp-shot.mjs <tên> [súng=ak47] [map=hue]
// → production/qa/evidence/fp-view/<tên>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [name = 'fp', gun = 'ak47', map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/fp-view';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async ({ gun, kills, armor, helmet }) => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    const w = mod.newWeapon(gun); me.slots[w.def.slot] = w;
    me.money = 14750; me.roundKills = kills; if (armor !== null) { me.armor = armor; me.helmet = helmet; }
    me.switchTo(w.def.slot, g.time);
  }, { gun, kills: +(process.env.K ?? 0), armor: process.env.AP ? +process.env.AP : null, helmet: process.env.HELMET === "1" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/${name}.png` });
} finally { await browser.close(); await server.close(); }
