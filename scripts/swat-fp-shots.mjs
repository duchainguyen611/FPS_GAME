// Tay góc nhìn thứ nhất của cảnh sát (đặc nhiệm mới vs cảnh sát cũ): idle, kiểm súng, nạp đạn 50 %.
// Chạy: node scripts/swat-fp-shots.mjs <nhãn> [súng=m4a4] [--v2off]  → production/qa/evidence/police-swat/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'after';
const gun = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'm4a4';
const off = process.argv.includes('--v2off');
const dir = `production/qa/evidence/police-swat/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((off) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' }));
    if (off) localStorage.setItem('diem-nong-char-v2', 'off'); else localStorage.removeItem('diem-nong-char-v2');
  }, off);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(async (gun) => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    const w = mod.newWeapon(gun); me.slots[w.def.slot] = w;
    me.switchTo(w.def.slot, g.time);
  }, gun);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/fp_idle.png` });
  await page.evaluate(() => window.__game.viewmodel.inspect());
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${dir}/fp_inspect.png` });
  await page.waitForTimeout(2500);
  const rt = await page.evaluate(() => { const g = window.__game, me = g.player; me.weapon.mag = 5; me.startReload(g.time); return me.weapon.def.reloadTime; });
  await page.waitForTimeout(rt * 500);
  await page.screenshot({ path: `${dir}/fp_reload_50.png` });
} finally { await browser.close(); await server.close(); }
console.log('xong', dir);
