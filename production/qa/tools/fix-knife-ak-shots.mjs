// Chụp rút dao (tay trái úp, cùng nhịp tay phải) + cuối nạp AK47. Chạy: SIDE=attack|defend node production/qa/tools/fix-knife-ak-shots.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const side = process.env.SIDE ?? 'attack', team = side === 'attack' ? 'thief' : 'police';
const out = `production/qa/evidence/fix-2026-12-24-knife-ak/${team}`; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
await page.waitForTimeout(3000);
const give = (gun) => page.evaluate(async (gun) => { const g = window.__game, me = g.player, mod = await import('/src/game/character.ts'); const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }, gun);
await give('ak47'); await page.waitForTimeout(1500);
await give('dao'); await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/dao_nghi.png` });
for (const ms of [60, 130, 200, 280, 380, 520]) {
  await page.evaluate(() => { const g = window.__game, me = g.player; me.switchTo(Object.keys(me.slots).find((k) => me.slots[k]?.def?.id === 'ak47'), g.time); });
  await page.waitForTimeout(700);
  await page.evaluate(() => { const g = window.__game, me = g.player; me.switchTo(Object.keys(me.slots).find((k) => me.slots[k]?.def?.id === 'dao'), g.time); });
  await page.waitForTimeout(ms);
  await page.screenshot({ path: `${out}/dao_rut_${String(ms).padStart(3, '0')}ms.png` });
}
const ai = await page.evaluate(() => { const g = window.__game, me = g.player; const i = Object.keys(me.slots).find((k) => me.slots[k]?.def?.id === 'ak47'); me.switchTo(i, g.time); return i; });
await page.waitForTimeout(1500);
for (const f of [0.6, 0.72, 0.8, 0.88, 0.94, 1.05]) {
  const rt = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.weapon.reserve = 90; me.reloadEnd = 0; me.startReload(g.time); return me.weapon.def.reloadTime; });
  await page.waitForTimeout(rt * 1000 * f);
  await page.screenshot({ path: `${out}/ak47_nap_${String(Math.round(f * 100)).padStart(3, '0')}.png` });
  await page.waitForTimeout(rt * 1000 * Math.max(0, 1.1 - f) + 400);
}
console.log('ak slot', ai);
await browser.close(); await server.close();
