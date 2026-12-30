// ĐÃ THAY bằng scripts/lobby-art.mjs từ 2026-12-29 (ảnh thẻ cắt từ ảnh nền bắn nhau của sảnh). Chạy file này sẽ ghi đè ảnh thẻ mới.
// Chụp ảnh nền các thẻ chế độ ở Đấu giải trí → public/assets/cards/<chế độ>.jpg (480 × 180).
// Chạy lại khi đổi hình bản đồ hay góc máy LOBBY_FUN_VIEWS: node scripts/fun-cards.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { timeout: 180000 });
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 180000 });
mkdirSync('public/assets/cards', { recursive: true });
const shots = await page.evaluate(async () => {
  const g = window.__game, { LOBBY_FUN_VIEWS } = await import('/src/game/lobbyViews.ts'), { loadMapModel } = await import('/src/game/assets.ts');
  const out = {};
  for (const [id, v] of Object.entries(LOBBY_FUN_VIEWS)) {
    await loadMapModel(v.map);
    g.setLobbyCrew(null); g.useMap(v.map); g.setLobbyCrew(null, 'hero', v.view);
    for (let i = 0; i < 20; i++) await new Promise((r) => requestAnimationFrame(r));
    out[id] = g.snapshot(480, 180);
  }
  return out;
});
for (const [id, url] of Object.entries(shots)) { const b = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(`public/assets/cards/${id}.jpg`, b); console.log(id, Math.round(b.length / 1024), 'KB'); }
await browser.close(); await server.close(); process.exit();
