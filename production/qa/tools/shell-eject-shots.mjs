// Ảnh bằng chứng vỏ đạn văng ra khi bắn (góc nhìn thứ nhất). Chạy: [SIDE=attack|defend] node production/qa/tools/shell-eject-shots.mjs ak47,glock18,nova,awp
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'ak47,glock18,nova,awp').split(',');
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const dir = 'production/qa/evidence/shell-eject'; mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(({ side }) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), { side });
await page.goto('http://localhost:5173/play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
await page.evaluate(({ side }) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, { side });
await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
await page.waitForTimeout(1500);
for (const gun of guns) {
  await page.evaluate(async (id) => { const g = window.__game, me = g.player; const mod = await import('/src/game/character.ts'); const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, gun);
  await page.waitForTimeout(2500);
  for (const ms of [30, 90, 700]) {
    await page.evaluate(() => window.__game.viewmodel.onShot());
    await page.waitForTimeout(ms);
    await page.screenshot({ path: `${dir}/${team}-${gun}-${ms}ms.png` });
    await page.waitForTimeout(1200);
  }
  console.log('ok', gun);
}
await browser.close();
