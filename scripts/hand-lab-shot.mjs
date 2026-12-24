// Chụp trang soi tay: node scripts/hand-lab-shot.mjs <tên> "<query>" … → production/qa/evidence/fp-hands5/<tên>.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const dir = 'production/qa/evidence/fp-hands5';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('DBG BEND') || (process.env.DBGALL && m.text().startsWith('DBG'))) && console.log('console', m.text()));
  for (let i = 0; i < args.length; i += 2) {
    await page.goto(server.resolvedUrls.local[0] + 'tools/hand-lab/?' + args[i + 1], { waitUntil: 'load', timeout: 120000 });
    await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
    await page.screenshot({ path: `${dir}/${args[i]}.png` });
    console.log('ok', args[i]);
  }
} finally { await browser.close(); await server.close(); }
