// Ảnh pha rút / nạp góc nhìn thứ nhất (so bản cũ 80c4bbe và bản hiện tại: chạy với cwd = worktree tương ứng).
// Chạy: SIDE=attack|defend OUT=<thư mục> node <đường dẫn>/fp-oldclip-shots.mjs ak47,glock18,…,knife
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const guns = (process.argv[2] ?? 'ak47').split(',');
const side = process.env.SIDE ?? 'attack', out = process.env.OUT ?? 'shots';
mkdirSync(out, { recursive: true });
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
const clip = { x: 480, y: 260, width: 800, height: 460 };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((s) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: s, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), side);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate((s) => { const g = window.__game; g.startPractice('hue', 0, s); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const shoot = async (name, times, act) => {
    await page.evaluate(act);
    const t0 = Date.now();
    for (const ms of times) { await page.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); await page.screenshot({ path: `${out}/${name}_${String(ms).padStart(4, '0')}.png`, clip }); }
  };
  for (const id of guns) {
    await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
      me.yaw = 0; me.pitch = 0.05;
      if (id === 'knife') { me.switchTo('primary', g.time); return; }
      const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo('knife', g.time); window.__slot = w.def.slot;
    }, id);
    await page.waitForTimeout(1500);
    if (id === 'knife') {
      await shoot('knife_draw', [60, 150, 250, 400, 1200], () => { const g = window.__game; g.player.switchTo('knife', g.time); });
      await shoot('knife_slash', [60, 130, 200, 300], () => window.__game.viewmodel.knifeSwing(false));
      await page.waitForTimeout(800);
      await shoot('knife_stab', [100, 250, 400, 600], () => window.__game.viewmodel.knifeSwing(true));
      continue;
    }
    await shoot(`${id}_draw`, [60, 150, 300, 500, 800, 1300], () => { const g = window.__game; g.player.switchTo(window.__slot, g.time); });
    await page.waitForTimeout(1500);
    await shoot(`${id}_reload`, [100, 400, 800, 1300, 1900, 2600, 3400], () => { const g = window.__game, me = g.player; me.weapon.mag = 1; me.weapon.reserve = Math.max(me.weapon.reserve, me.weapon.def.mag); me.reloadEnd = 0; me.startReload(g.time); });
    await page.waitForTimeout(1500);
  }
} finally { await browser.close(); await server.close(); }
