// Ảnh sảnh Đấu giải trí của Đại Dịch (1 người đứng trước bầy quái vật): node scripts/lobby-horde-shot.mjs
// → production/qa/evidence/job-b-2026-12-25/sanh_dai_dich_{1280,1920}.png và sanh_tu_chien.png (chế độ khác không đổi)
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.setDefaultTimeout(100000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun');
await page.waitForTimeout(6000);   // chụp xong ảnh nền các thẻ rồi mới đổi chế độ
const crew = (n) => page.waitForFunction((k) => window.__game.lobbyCrewCount === k, n);
await page.click('#infection'); await crew(9); await page.waitForTimeout(2500);
await page.screenshot({ path: `${dir}/sanh_dai_dich_1920.png` });
await page.setViewportSize({ width: 1280, height: 720 }); await page.waitForTimeout(800);
await page.screenshot({ path: `${dir}/sanh_dai_dich_1280.png` });
await page.click('#deathmatch'); await crew(7); await page.waitForTimeout(2500);
await page.screenshot({ path: `${dir}/sanh_tu_chien.png` });
console.log('xong');
await browser.close(); await server.close();
