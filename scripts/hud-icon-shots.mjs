// Chụp thông báo hạ (góc phải trên) và bảng điểm Tab để xem icon súng/lựu có màu giống menu mua.
// Chạy: node scripts/hud-icon-shots.mjs [map=hue] → production/qa/evidence/hud-icons/killfeed.png, scoreboard.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/hud-icons';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const res = await page.evaluate(() => {
    const g = window.__game, cs = g.chars;
    const a = cs.filter((c) => c.team === g.player.team), b = cs.filter((c) => c.team !== g.player.team);
    const ids = ['ak47', 'awp', 'mp9', 'deagle', 'luuNo', 'luuChay', 'dao'];
    ids.forEach((id, i) => g.hud.kill(a[i % a.length], b[i % b.length], id, i % 2 === 0, i === 0));
    // Trang bị cho bảng điểm: súng chính + lựu khác nhau

    cs.forEach((c, i) => { c.grenades = ['luuNo', 'luuKhoi', 'luuChop', 'luuChay', 'luuMoi'].slice(0, 1 + (i % 5)); });
    return { kills: document.querySelectorAll('.kf img.wi').length };
  });
  await page.waitForTimeout(800);
  const srcs = await page.$$eval('.kf img.wi', (els) => els.map((e) => e.src.slice(0, 22)));
  console.log('killfeed icons', res.kills, srcs.length ? 'ok' : 'none');
  await page.screenshot({ path: `${dir}/killfeed.png`, clip: { x: 900, y: 0, width: 700, height: 360 } });
  // Giữ Tab giả (trình duyệt tự động không bắt phím Tab vào game)
  await page.evaluate(() => { const i = window.__game.input, o = i.isDown.bind(i); i.isDown = (k) => k === 'Tab' || o(k); });
  await page.waitForTimeout(800);
  const sb = await page.$$eval('#scoreboard img', (els) => els.length);
  console.log('scoreboard imgs', sb);
  await page.screenshot({ path: `${dir}/scoreboard.png` });
} finally { await browser.close(); await server.close(); }
