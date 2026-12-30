// Đo cảnh ngoài 4 map đặt bom, xen kẽ trong cùng một trang: MỚI (outside/) và CŨ (di tích landmarks.ts + dãy nhà xa).
//   SHOT_URL=http://localhost:5231/ node scripts/canh-ngoai-do.mjs [map,…] [chất lượng=high] [số vòng=24]
// In: lệnh vẽ / tam giác, mili giây vẽ một khung (chờ GPU xong), và số điểm ảnh của cảnh ngoài đổi màu khi máy quay xê dịch dưới 0,05 điểm ảnh (nháy hình).
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [list = 'hue,ha_noi,sai_gon,da_nang', quality = 'high', rounds = '24'] = process.argv.slice(2);
let base = process.env.SHOT_URL, server;
if (!base) { server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
for (const map of list.split(',')) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', map, e.stack?.slice(0, 500)));
  await page.addInitScript(([m, q]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [map, quality]);
  await page.goto(base + 'play/', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction((m) => { const g = window.__game; return g?.map?.id === m && g.mapRoot?.getObjectByName('canh-ngoai') && g.nav; }, map, { timeout: 120000 });
  await page.waitForTimeout(2500);
  console.log(map, quality, JSON.stringify(await page.evaluate(async (rounds) => (await import('/scripts/canh-ngoai-do.page.js')).measure(rounds), Number(rounds))));
  await page.close();
}
await browser.close(); await server?.close();
