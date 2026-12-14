// Đo và chụp menu mua ở vài cỡ màn hình: không cột nào bị thanh cuộn, nội dung không bị cắt.
// Chạy: node scripts/buymenu-size-shots.mjs [map=hue] → production/qa/evidence/buymenu-size/<w>x<h>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/buymenu-size';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
let fails = 0;
const check = (ok, what) => { console.log(ok ? 'PASS' : 'FAIL', what); if (!ok) fails++; };
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const g = window.__game;
    const mates = g.chars.filter((c) => c.team === g.player.team && c !== g.player);
    g.player.money = 9000;
    ['ak47', 'awp', 'galil', 'ak47'].forEach((id, i) => { mates[i].buyReq = { id, at: g.time }; });
    g.buyMenu.show(true);
  });
  for (const [w, h] of [[1600, 900], [1920, 1080], [1366, 768], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(800);
    // Rê qua món có bảng thông tin dài nhất (súng có bảng sát thương)
    const m = await page.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect();
      const sc = (el) => el.scrollHeight > el.clientHeight + 1;
      const menu = r('buymenu');
      return { menu: [Math.round(menu.width), Math.round(menu.height)], cols: sc(document.getElementById('bm-cols')), team: sc(document.getElementById('bm-team')), info: sc(document.getElementById('bm-info')),
        colsH: document.getElementById('bm-cols').scrollHeight, infoH: document.getElementById('bm-info').scrollHeight, teamH: document.getElementById('bm-team').scrollHeight };
    });
    await page.hover('.bm-item[data-id="awp"]', { force: true }).catch(() => {});
    await page.screenshot({ path: `${dir}/${w}x${h}.png` });
    check(!m.cols && !m.team && !m.info, `${w}x${h}: ${JSON.stringify(m)}`);
  }
  await page.close();
} finally { await browser.close(); await server.close(); }
process.exitCode = fails ? 1 : 0;
