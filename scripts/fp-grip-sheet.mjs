// Ảnh nhìn ngang mọi súng kèm điểm đo (tools/hand-lab/fit.ts img=1) → <dir>/<súng>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const V3 = new Set(['ak47', 'awp', 'g3sg1', 'galil', 'negev', 'sg553', 'ssg08', 'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9']);
const ALL = ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'sg553', 'aug', 'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9',
  'ump45', 'mp7', 'bizon', 'p90', 'mp9', 'mac10', 'mp5sd', 'ssg08', 'awp', 'g3sg1', 'scar20', 'nova', 'xm1014', 'sawedoff', 'mag7', 'm249', 'negev'];
const [dir, ...pick] = process.argv.slice(2);
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 520 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  for (const g of pick.length ? pick : ALL) {
    await page.goto(server.resolvedUrls.local[0] + `tools/hand-lab/fit.html?img=1&f=${g}_${V3.has(g) ? 'v3' : 'v2'}`, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__img, null, { timeout: 60000 });
    await page.locator('canvas').screenshot({ path: `${dir}/${g}.png` });
  }
} finally { await browser.close(); await server.close(); }
