// Ảnh biến hình nhìn bằng mắt mình (Đại Dịch), theo từng mốc giây. Chạy: node scripts/morph-view-shot.mjs [thư mục ra]
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/infection/bien-hinh-goc-nhin-1'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.message.slice(0, 200)));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/');
  await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game?.running && window.__game.inf); await page.waitForTimeout(2500);
  await page.evaluate(() => { window.__game.paused = true; });
  const pics = [];
  for (const [name, hex, hero] of [['nhiem', 0x7dff5a, false], ['cuong-thi', 0x4aa3ff, false], ['ho-ve', 0xffc845, true], ['luoi-kiem', 0x4affc0, true]]) {
    await page.evaluate(([c, h]) => window.__game.infHud.morph(c, h), [hex, hero]);
    for (const t of [150, 350, 480, 700, 1000]) {
      await page.evaluate((ms) => { for (const a of document.querySelector('.inf-morph').getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; } }, t);
      pics.push([`${name} ${t} ms`, (await page.screenshot({ type: 'jpeg', quality: 80 })).toString('base64')]);
    }
  }
  const sheet = await browser.newPage({ viewport: { width: 2000, height: 980 } });
  await sheet.setContent('<body style="margin:0;background:#222;color:#fff;font:13px sans-serif">' + pics.map(([n, d]) => `<div style="float:left;width:400px;height:245px"><img style="width:396px" src="data:image/jpeg;base64,${d}"><br>${n}</div>`).join(''));
  await sheet.waitForTimeout(300); await sheet.screenshot({ path: `${dir}/bang.jpg`, type: 'jpeg', quality: 82 });
} finally { await browser.close(); await server.close(); }
