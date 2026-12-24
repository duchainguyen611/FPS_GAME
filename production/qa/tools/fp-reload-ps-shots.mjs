// Chụp các pha nạp đạn súng lục + tiểu liên (style fpReloadPistolSmg.ts): mỗi súng ở u = 8%,20%,35%,50%,60%,75%,82%,95%.
// Chạy: [SIDE=attack|defend] node production/qa/tools/fp-reload-ps-shots.mjs <súng,…> → production/qa/evidence/fp-reload/pistol-smg/<phe>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const guns = (process.argv[2] ?? 'glock18').split(',');
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const dir = `production/qa/evidence/fp-reload/pistol-smg/${team}`;
mkdirSync(dir, { recursive: true });
const FR = [8, 20, 35, 50, 60, 75, 82, 95];
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(800);
  for (const id of guns) {
    const dur = await page.evaluate(async ({ id }) => {
      const g = window.__game, me = g.player;
      const mod = await import('/src/game/character.ts');
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      return w.def.reloadTime;
    }, { id });
    await page.waitForTimeout(1800);
    for (const f of FR) {
      await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.startReload(g.time); });
      await page.waitForTimeout(dur * 1000 * f / 100);
      writeFileSync(`${dir}/${id}_${String(f).padStart(2, '0')}.png`, await page.screenshot());
      await page.waitForTimeout(dur * 1000 + 600);
    }
    console.log('xong', id);
  }
} finally { await browser.close(); await server.close(); }
