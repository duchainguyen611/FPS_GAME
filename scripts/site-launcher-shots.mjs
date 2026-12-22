// Chụp trang web giới thiệu (/) và giao diện launcher (launcher/index.html, chạy như trang tĩnh) để xem phần chế độ chơi.
// Chạy: node scripts/site-launcher-shots.mjs <nhãn> → production/qa/evidence/site-launcher/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'thu1';
const dir = `production/qa/evidence/site-launcher/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel }); break; } catch { /* tiếp */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'load' });
  await page.locator('.facts').scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${dir}/web.png` });
  await page.goto(server.resolvedUrls.local[0] + 'app/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${dir}/app.png`, fullPage: true });
  await page.goto(server.resolvedUrls.local[0] + 'launcher/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/launcher.png` });
} finally { await browser?.close(); await server.close(); }
