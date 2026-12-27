/**
 * Bảng ảnh đạo cụ của Vượt ải, không cần vào trận: mỗi loại một hàng, mỗi trạng thái một cột.
 *   node scripts/vuot-ai-device-shot.mjs <thư mục ảnh> [loại,loại…|all] [cột,cột…] [--box] [--cell=300x240] [--rows=8] [--zoom=1]
 * Cột: off ready held done broken | next (bước hai) tell (dấu hiệu) hurt (còn 30% máu) use (đang giữ F) back side top close far (20 m). In số tam giác, số lượt vẽ nhiều nhất từng loại.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2), opt = (k, d) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, [dir, only = 'all', cols = 'off,ready,held,done,broken'] = args.filter((a) => !a.startsWith('--'));
if (!dir) { console.log('thiếu thư mục ảnh'); process.exit(1); }
mkdirSync(dir, { recursive: true });
const ALL = 'breaker lever railswitch latch winch valve hotvalve brake button padlock post brace lamppost lamp heater rod pole insulator horn bell scale weight hook belt crackbox cart pillar plate cover grid plank slab sand beacon mound vase shell mirror bronze bellshadow crystal crystalHigh feather'.split(' ');
const list = only === 'all' ? ALL : only.split(','), per = +opt('rows', 8), cell = opt('cell', '300x240').split('x').map(Number);
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: 'node_modules/.vite-view-daocu' }); await server.listen();
const base = server.resolvedUrls.local[0]; let browser, code = 0;
for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); break; } catch { /* thử tiếp */ }
try {
  for (let i = 0; i < list.length; i += per) {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); page.setDefaultTimeout(90000);
    page.on('pageerror', (e) => { code = 1; console.log('LỖI TRANG', e.stack?.slice(0, 900)); }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('console:', m.text().slice(0, 900)); });
    await page.route('**/__view', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf8"><body><script type="module" src="/tools/vuot-ai/device-view.js"></script>' }));
    await page.goto(`${base}__view#${encodeURIComponent(JSON.stringify({ list: list.slice(i, i + per), cols: cols.split(','), box: args.includes('--box'), cell, zoom: +opt('zoom', 1) }))}`);
    await page.waitForFunction(() => window.__done, null, { timeout: 60000 }); const d = await page.evaluate(() => window.__done), out = `${dir}/dao_cu_${only === 'all' || list.length > per ? i / per + 1 : list[0]}.png`;
    await page.setViewportSize({ width: d.w, height: d.h }); await page.screenshot({ path: out }); console.log(out, `${d.w}×${d.h}, ${d.programs} chương trình`); for (const n of d.notes) console.log(' ', n); if (args.includes('--time')) console.log('  dựng:', d.build.join(', ')); await page.close();
  }
} catch (e) { code = 1; console.log(String(e).slice(0, 600)); } finally { await browser?.close(); await server.close(); }
process.exit(code);
