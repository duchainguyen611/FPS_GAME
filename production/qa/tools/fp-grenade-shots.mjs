// Chụp lựu đạn góc nhìn thứ nhất: rút 10/30/60/100%, nghỉ, rút chốt, ném 20/40/60%.
// Chạy: [SIDE=attack|defend] [TAG=after] [NADES=luuNo,luuChay] node production/qa/tools/fp-grenade-shots.mjs
// → production/qa/evidence/cs2-draw-impl/grenade/<tag>/<phe>/<lựu>_<pha>.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const side = process.env.SIDE ?? 'attack';
const team = side === 'attack' ? 'thief' : 'police';
const dir = `production/qa/evidence/cs2-draw-impl/grenade/${process.env.TAG ?? 'after'}/${team}`;
mkdirSync(dir, { recursive: true });
const nades = (process.env.NADES ?? 'luuNo,luuChop,luuKhoi,luuChay,luuMoi').split(',');
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.stack?.split('\n').slice(0, 4).join(' | ')));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const shot = async (n) => writeFileSync(`${dir}/${n}.png`, await page.screenshot());
  const at = async (t0, ms) => page.waitForTimeout(Math.max(0, ms - (Date.now() - t0)));
  for (const id of nades) {
    await page.evaluate((id) => { const g = window.__game, p = g.player; p.grenades = [id]; p.refreshGrenadeSlot(id); p.pinPulled = false; g.switchWeapon(p, 'knife'); }, id);
    await page.waitForTimeout(900);
    let t0 = Date.now();
    await page.evaluate(() => { const g = window.__game; g.switchWeapon(g.player, 'grenade'); });
    for (const f of [0.1, 0.3, 0.6, 1.0]) { await at(t0, f * 500); await shot(`${id}_draw${String(Math.round(f * 100)).padStart(3, '0')}`); }
    await page.waitForTimeout(600); await shot(`${id}_idle`);
    await page.evaluate(() => { window.__game.input.mouseLeft = true; });
    await page.waitForTimeout(150); await shot(`${id}_pin50`);
    await page.waitForTimeout(400); await shot(`${id}_pinned`);
    t0 = Date.now();
    await page.evaluate(() => { window.__game.input.mouseLeft = false; });
    for (const f of [0.2, 0.4, 0.6]) { await at(t0, f * 320); await shot(`${id}_throw${f * 100}`); }
    await page.waitForTimeout(1200);
  }
} finally { await browser.close(); await server.close(); }
