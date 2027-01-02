// Chụp dao góc nhìn thứ nhất: đứng yên, chém, đâm, các pha xem dao (F). Chạy: SIDE=attack|defend OUT=... node production/qa/tools/knife-shots.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const side = process.env.SIDE ?? 'attack', team = side === 'attack' ? 'thief' : 'police';
const out = `${process.env.OUT ?? 'production/qa/evidence/knife-hands-2026-12-24'}/${team}`; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
await page.waitForTimeout(3000);
await page.evaluate(async () => {
  const g = window.__game, me = g.player;
  const mod = await import('/src/game/character.ts');
  const w = mod.newWeapon('dao'); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
});
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/idle.png` });
const only = process.env.ONLY ?? 'slash,stab,inspect';
for (const [name, heavy] of [['slash', false], ['slash2', false], ['stab', true]]) {
  if (!only.includes(name.replace('2', ''))) continue;
  for (const ms of heavy ? [120, 300, 500] : [80, 180, 300]) {
    await page.evaluate((h) => window.__game.viewmodel.knifeSwing(h), heavy);
    await page.waitForTimeout(ms);
    await page.screenshot({ path: `${out}/${name}_${ms}ms.png` });
    await page.waitForTimeout(1200);
  }
}
if (only.includes('inspect')) {
  const fr = process.env.FR ? process.env.FR.split(',').map(Number) : [0.05, 0.12, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 0.97];
  for (const f of fr) {
    await page.evaluate((f) => { const vm = window.__game.viewmodel; clearInterval(window.__hi); window.__hi = setInterval(() => { vm.inspectT = f; }, 2); }, f);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/inspect_${String(Math.round(f * 100)).padStart(2, '0')}.png` });
  }
  await page.evaluate(() => { clearInterval(window.__hi); window.__game.viewmodel.inspectT = -1; });
}
await browser.close(); await server.close();
