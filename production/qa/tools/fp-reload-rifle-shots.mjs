// Chụp các pha nạp đạn súng trường (giữ đồng hồ nạp ở phần f của reloadTime), trước (__noRifleStyle, chỉ clip) / sau.
// Chạy: SIDE=attack|defend [MODES=truoc,sau] node production/qa/tools/fp-reload-rifle-shots.mjs [súng,…]
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const side = process.env.SIDE ?? 'attack', team = side === 'attack' ? 'thief' : 'police';
const guns = (process.argv[2] ?? 'ak47,galil,sg553,m4a4,m4a1s,famas,aug').split(',');
const modes = (process.env.MODES ?? 'truoc,sau').split(',');
const fr = (process.env.FR ?? '0.06,0.15,0.25,0.33,0.45,0.55,0.62,0.72,0.79,0.88').split(',').map(Number);
const out = `production/qa/evidence/fp-reload/rifle/${team}`; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
await page.waitForTimeout(3000);
for (const gun of guns) {
  await page.evaluate(async ({ gun }) => {
    const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
    const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
  }, { gun });
  await page.waitForTimeout(1500);
  for (const mode of modes) for (const f of fr) {
    // Nạp tự nhiên từ tư thế nghỉ, chụp ở phần f của reloadTime (sai ±1–3 khung do độ trễ chụp)
    const d = await page.evaluate(({ mode }) => {
      const g = window.__game, me = g.player; globalThis.__noRifleStyle = mode === 'truoc'; globalThis.__rifleZero = mode === 'zero';
      me.weapon.mag = 1; me.weapon.reserve = 90; me.reloadEnd = 0; return me.weapon.def.reloadTime;
    }, { mode });
    await page.waitForTimeout(500);
    await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.reloadEnd = 0; me.startReload(g.time); });
    await page.waitForTimeout(Math.max(0, f * d * 1000 - 40));
    await page.screenshot({ path: `${out}/${gun}_${mode}_${String(Math.round(f * 100)).padStart(2, '0')}.png` });
    await page.waitForTimeout((1 - f) * d * 1000 + 200);
  }
  await page.evaluate(() => { clearInterval(window.__hi); const g = window.__game; g.player.reloadEnd = 0; });
  console.log('ok', gun);
}
await browser.close(); await server.close();
