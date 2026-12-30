// Soi đặt / gỡ bom góc nhìn thứ ba và cách xác nằm (đất phẳng, cầu thang, sát tường, nhiều xác một chỗ).
//   [SHOT_URL=http://localhost:5231/] node scripts/bomb-corpse-check.mjs [bom|xac|het|tên cảnh] [thư mục ra]
// Ảnh: production/qa/evidence/dat-go-bom-xac/. Không cần vào trận; ảnh trong trận thật do bomb-corpse-game.mjs chụp.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const what = process.argv[2] ?? 'het', OUT = process.argv[3] ?? 'production/qa/evidence/dat-go-bom-xac';
mkdirSync(OUT, { recursive: true });
// Có sẵn máy chủ (SHOT_URL) thì dùng chung, không dựng thêm Vite và không tắt nó
let server = null, url = process.env.SHOT_URL;
if (!url) { const { createServer } = await import('vite'); server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); url = server.resolvedUrls.local[0]; }
if (!url.endsWith('/')) url += '/';
let browser;
for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* kênh khác */ } }
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
  page.on('pageerror', (e) => console.log('LỖI', e.message)); page.on('console', (m) => { if (m.type() === 'error' || process.env.LOG) console.log('console', m.text()); });
  await page.route('**/scripts/__trong.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.goto(url + 'scripts/__trong.html');
  await page.evaluate(async () => { window.P = await import('/scripts/bomb-corpse.page.js'); window.C = await import('/scripts/bomb-corpse.cases.js'); await P.init(); });
  const save = (n, d) => { writeFileSync(`${OUT}/${n}.jpg`, Buffer.from(d.split(',')[1], 'base64')); };
  const names = await page.evaluate((w) => C.list(w), what);
  for (const n of names) {
    const r = await page.evaluate((n) => C.run(n), n);
    if (r.img) save(n, r.img);
    console.log(n, JSON.stringify(r.data ?? ''));
  }
} finally { await browser?.close(); await server?.close(); }
