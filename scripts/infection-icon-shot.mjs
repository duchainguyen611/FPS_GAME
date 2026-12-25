// Ảnh soi icon cào và icon Hero chém (cỡ thật + phóng to): node scripts/infection-icon-shot.mjs → production/qa/evidence/job-b-2026-12-25/icon_cao_chem.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1300, height: 760 } });
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'domcontentloaded' });
await page.evaluate(async () => {
  const { CLAW, heroIcon } = await import('/src/ui/infectionHud.ts'), list = [CLAW, heroIcon('guardian'), heroIcon('blade'), heroIcon('thunder')];
  const row = (h) => list.map((s) => `<span style="--h:${h}px" class="t">${s}</span>`).join('');
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:linear-gradient(90deg,#20252b 50%,#b98a5a 50%);padding:20px;color:#fff';
  el.innerHTML = `<style>.t{margin:14px 26px;display:inline-block}.big .t svg{height:var(--h)}</style><div class="big">${row(210)}</div><div class="big">${row(66)}</div>`
    + list.map((s, i) => `<div class="kf inf-kf" style="position:static;display:inline-flex;margin:8px"><span class="orange">Quân</span><span class="w">${s}</span><span class="blue">Tuấn ${i}</span></div>`).join('')
    + '<div id="cuts" style="display:flex"></div>';
  document.body.append(el);
});
await page.screenshot({ path: 'production/qa/evidence/job-b-2026-12-25/icon_cao_chem.png' });
await browser.close(); await server.close();
