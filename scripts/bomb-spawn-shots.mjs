// Chụp đầu vòng phe Công ở 3 map: bom phải nằm trước mặt cả đội.
// Chạy: node scripts/bomb-spawn-shots.mjs → production/qa/evidence/bomb-spawn/<map>.png (+ số liệu in ra)
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const dir = 'production/qa/evidence/bomb-spawn';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  for (const map of ['sai_gon', 'ha_noi', 'hue']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: m, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    await page.waitForFunction((m) => !!window.__game && window.__game.map.id === m, map, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction(() => window.__game.running && window.__game.bomb.state === 'dropped', null, { timeout: 60000 });
    await page.waitForTimeout(1500);
    const info = await page.evaluate(() => {
      const g = window.__game, b = g.bomb.pos;
      const att = g.chars.filter((c) => c.team === g.player.team);
      const fx = -Math.sin(att[0].yaw), fz = -Math.cos(att[0].yaw);
      return {
        phase: g.phase, bomb: [b.x, b.y, b.z].map((v) => +v.toFixed(2)),
        // Khoảng cách theo hướng nhìn từ từng người tới bom (> 0: bom ở trước mặt)
        ahead: att.map((c) => +(((b.x - c.pos.x) * fx + (b.z - c.pos.z) * fz)).toFixed(2)),
        dist: att.map((c) => +Math.hypot(b.x - c.pos.x, b.z - c.pos.z).toFixed(2)),
      };
    });
    console.log(map, JSON.stringify(info));
    await page.screenshot({ path: `${dir}/${map}.png` });
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
