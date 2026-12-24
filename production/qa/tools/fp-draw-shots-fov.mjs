// Như fp-draw-shots.mjs nhưng đặt FOV cài đặt qua env FOV (65–100). Chạy: FOV=100 SIDE=attack OUT=... FR=... MODES=sau node production/qa/tools/fp-draw-shots-fov.mjs <súng,…>
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
// Server riêng tắt HMR: agent khác sửa mã giữa chừng không làm trang tải lại
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const side = process.env.SIDE ?? 'attack', team = side === 'attack' ? 'thief' : 'police';
const guns = (process.argv[2] ?? 'glock18,ak47,m4a4,mp9,awp,g3sg1,nova,xm1014,m249').split(',');
const out = process.env.OUT ? `${process.env.OUT}/${team}` : `production/qa/evidence/fp-draw/${team}`; mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(([side, process_fov]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ fov: Number(process_fov), side, map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), [side, process.env.FOV ?? '74']);
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
await page.evaluate((side) => { const g = window.__game; g.startPractice('hue', 0, side); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
await page.waitForTimeout(3000); console.log('cam fov', await page.evaluate(() => window.__game.camera.fov));
const fr = process.env.FR ? process.env.FR.split(',').map(Number) : [0.04, 0.12, 0.2, 0.28, 0.36, 0.44, 0.52, 0.6, 0.68, 0.76, 0.84, 0.92];
for (const gun of guns) for (const mode of (process.env.MODES ?? 'truoc,sau').split(',')) {
  // Dừng đồng hồ game tại từng phần của thời gian rút: đặt drawEnd sao cho tiến độ = f
  for (const f of fr) {
    await page.evaluate(async ({ gun, mode, f }) => {
      const g = window.__game, me = g.player; globalThis.__noDrawFx = mode === 'truoc';
      const mod = await import('/src/game/character.ts');
      if (me.weapon.def.id !== gun) { const w = mod.newWeapon(gun); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time); }
      window.__hold = () => { me.drawEnd = g.time + (1 - f) * me.weapon.def.drawTime; };
      clearInterval(window.__hi); window.__hi = setInterval(window.__hold, 4);
    }, { gun, mode, f });
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${out}/${gun}_${mode}_${Math.round(f * 100)}.png` });
  }
  console.log('ok', gun, mode);
}
await page.evaluate(() => clearInterval(window.__hi));
await browser.close(); await server.close();
