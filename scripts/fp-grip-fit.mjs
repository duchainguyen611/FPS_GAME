// Đo chỗ cầm của mọi súng góc nhìn thứ nhất (tools/hand-lab/fit.ts) → JSON.
// node scripts/fp-grip-fit.mjs <out.json> [súng...]
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const V3 = new Set(['ak47', 'awp', 'g3sg1', 'galil', 'negev', 'sg553', 'ssg08', 'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9']);
const ALL = ['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'sg553', 'aug', 'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9',
  'ump45', 'mp7', 'bizon', 'p90', 'mp9', 'mac10', 'mp5sd', 'ssg08', 'awp', 'g3sg1', 'scar20', 'nova', 'xm1014', 'sawedoff', 'mag7', 'm249', 'negev'];
const [outFile, ...pick] = process.argv.slice(2);
const guns = pick.length ? pick : ALL;
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge' });
const res = {};
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  for (const g of guns) {
    const f = `${g}_${V3.has(g) ? 'v3' : 'v2'}`;
    await page.goto(server.resolvedUrls.local[0] + 'tools/hand-lab/fit.html?f=' + f, { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__fit, null, { timeout: 60000 });
    res[g] = await page.evaluate(() => window.__fit);
    console.log('ok', g);
  }
} finally { await browser.close(); await server.close(); }
writeFileSync(outFile, JSON.stringify(res, null, 1));
