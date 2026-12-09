// Đo thời gian đổi bản đồ ở menu: từ lúc bấm nút tới lúc cảnh nền đổi xong.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {}
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('console', (m) => { if (m.text().startsWith('[t]')) console.log(m.text()); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'hue', quality: 'medium', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(1500);
  for (const id of ['ha_noi', 'sai_gon', 'hue', 'ha_noi']) {
    const t = await page.evaluate(async (id) => {
      const g = window.__game, t0 = performance.now();
      const orig = g.useMap.bind(g); let tU = 0, tStart = 0;
      g.useMap = (m) => { tStart = performance.now(); orig(m); tU = performance.now() - tStart; };
      document.querySelector(`.seg[data-key="map"] button[data-v="${id}"]`).click();
      const tClick = performance.now() - t0;
      await new Promise((r) => { const f = () => (g.map.id === id ? r() : setTimeout(f, 5)); f(); });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      g.useMap = orig;
      return { id, click: Math.round(tClick), waitLoad: Math.round(tStart - t0), useMap: Math.round(tU), total: Math.round(performance.now() - t0) };
    }, id);
    console.log(JSON.stringify(t));
  }
} finally { await browser.close(); await server.close(); }
