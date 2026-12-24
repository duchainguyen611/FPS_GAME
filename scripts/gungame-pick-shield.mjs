// Kiểm tra: đang mở bảng chọn súng thì bất tử, chọn xong thì hết. Chạy: node scripts/gungame-pick-shield.mjs .
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#gungame'); await page.waitForTimeout(300); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 120000 });
  await page.waitForTimeout(4000);   // hết bảng chọn đầu trận
  const hurt = () => page.evaluate(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.health = 100; g.applyDamage(k, p, k.weapon.def, 30, 1, 'chest', 5); return 100 - p.health; });
  console.log('không chọn súng, bị bắn mất:', await hurt());
  await page.evaluate(() => { const g = window.__game, p = g.player; p.gg.kills = 4; const v = g.chars.find((c) => c.alive && c !== p); v.isSpawnProtected = () => false; g.applyDamage(p, v, p.weapon.def, 999, 1, 'chest', 5); });
  await page.waitForTimeout(200);
  console.log('đang chọn súng (lên cấp), bị bắn mất:', await hurt());
  await page.keyboard.press('Digit2'); await page.waitForTimeout(200);
  console.log('chọn xong, bị bắn mất:', await hurt());
} finally { await browser.close(); await server.close(); }
