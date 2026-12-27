/**
 * Ảnh tổng hợp mẫu boss / quái của Vượt ải, không cần vào trận:
 *   node scripts/vuot-ai-view.mjs boss  <boss> <ảnh.png> [pha 1|2|3|all] [--box]
 *   node scripts/vuot-ai-view.mjs intro <boss> <ảnh.png>
 *   node scripts/vuot-ai-view.mjs mob   <boss> <ảnh.png> [mã loài|all]   [--box]
 * --box: vẽ vùng trúng đạn (xanh: thân, vàng: điểm yếu, đỏ: chốt / vùng ngắt). In số tam giác, số lượt vẽ của từng mẫu.
 */
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2), box = args.includes('--box'), [kind, id, out, only = 'all'] = args.filter((a) => a !== '--box');
if (!out) { console.log('thiếu tham số: boss|intro|mob <boss> <ảnh.png> [pha|loài] [--box]'); process.exit(1); }
mkdirSync(dirname(out), { recursive: true });
const server = await createServer({ configFile: 'vite.config.ts', server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-view-${id}-${kind}` }); await server.listen();
const base = server.resolvedUrls.local[0]; let browser, code = 0;
for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }); break; } catch { /* thử tiếp */ }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => { code = 1; console.log('LỖI TRANG', e.stack?.slice(0, 900)); }); page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 700)); });
  await page.route('**/__view', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf8"><body><script type="module" src="/tools/vuot-ai/view.js"></script>' }));
  await page.goto(`${base}__view#${encodeURIComponent(JSON.stringify([kind, id, only, box]))}`);
  await page.waitForFunction(() => window.__done, null, { timeout: 60000 }); const d = await page.evaluate(() => window.__done);
  await page.setViewportSize({ width: d.w, height: d.h }); await page.screenshot({ path: out }); console.log(out, `${d.w}×${d.h}`); for (const n of d.notes) console.log(' ', n);
} catch (e) { code = 1; console.log(String(e).slice(0, 400)); } finally { await browser?.close(); await server.close(); }
process.exit(code);
