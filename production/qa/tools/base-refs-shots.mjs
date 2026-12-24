import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const guns = process.argv[2].split(','); const side = process.env.SIDE, out = process.env.OUT;
mkdirSync(out, { recursive: true });
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const clip = { x: 480, y: 260, width: 800, height: 460 };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((s) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: s, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((s) => { const g = window.__game; g.startPractice('hue', 0, s); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const shoot = async (name, pre, times, act) => {
    if (pre) await page.screenshot({ path: `${out}/${name}_pre200.png`, clip });
    if (pre) await page.waitForTimeout(200);
    await page.evaluate(act); const t0 = Date.now();
    for (const ms of times) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); await page.screenshot({ path: `${out}/${name}_${String(ms).padStart(4, '0')}.png`, clip }); }
  };
  for (const id of guns) {
    const d = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
      me.yaw = 0; me.pitch = 0.05;
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo('knife', g.time); window.__slot = w.def.slot;
      return { dr: w.def.drawTime * 1000, rt: w.def.reloadTime * 1000, shell: !!w.def.shellReload, mag: w.def.mag };
    }, id);
    await page.waitForTimeout(1500);
    const D = d.dr;
    await shoot(`${id}_${side}_drawend`, false, [0.8, 0.9, 1].map((f) => Math.round(f * D)).concat(Math.round(D + 200)), () => { const g = window.__game; g.player.switchTo(window.__slot, g.time); });
    await page.waitForTimeout(1500);
    const shells = d.shell ? 3 : 1, T = d.rt * shells;
    const act = new Function(`const g = window.__game, me = g.player; me.weapon.mag = ${d.shell ? d.mag - 3 : 1}; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time);`);
    const start = [0, 0.1, 0.2].map((f) => Math.round(f * T));
    const mid = d.shell ? [1, 2].flatMap((k) => [k * d.rt - 100, k * d.rt, k * d.rt + 100]).map(Math.round) : [];
    await shoot(`${id}_${side}_reload`, true, [...start, ...mid, ...[0.8, 0.9, 1].map((f) => Math.round(f * T)), Math.round(T + 200)], act);
    await page.waitForTimeout(1500);
    console.log(id, side, JSON.stringify(d));
  }
} finally { await browser.close(); await server.close(); }
