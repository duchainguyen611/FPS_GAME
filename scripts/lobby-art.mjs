// Vẽ lại ảnh nền tĩnh của sảnh (mỗi chế độ, mỗi bản đồ một cảnh bắn nhau) bằng đúng đồ họa của game.
//   node scripts/lobby-art.mjs            vẽ hết
//   node scripts/lobby-art.mjs hue vucda  chỉ vẽ vài cảnh
// Ra: public/assets/lobby/<cảnh>.webp (2560 × 1440) và, với chế độ giải trí, public/assets/cards/<chế độ>.jpg (480 × 180).
// Sửa cảnh (ai đứng đâu, cầm gì, bắn ai): scripts/lobby-art/scenes.page.js. Chữ đè lên ảnh nằm ở src/ui/hubData.ts, không nằm trong ảnh.
// URL=http://localhost:5317/ để dùng máy chủ dev đang mở.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const only = process.argv.slice(2);
let url = process.env.URL, server;
if (!url) { server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); url = server.resolvedUrls.local[0]; }
let browser;
for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await browser.newPage({ viewport: { width: 2560, height: 1440 } });
page.setDefaultTimeout(180000);
page.on('pageerror', (e) => console.log('LỖI', e.message));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'da_nang', quality: 'ultra', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
await page.goto(`${url}play/`);
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'));
mkdirSync('public/assets/lobby', { recursive: true });
mkdirSync('public/assets/cards', { recursive: true });
const all = await page.evaluate(async () => { window.__art = await import('/scripts/lobby-art/scenes.page.js'); return Object.entries(window.__art.SCENES).map(([id, s]) => [id, s.card ?? null]); });
for (const [id, card] of all) {
  if (only.length && !only.includes(id)) continue;
  const out = await page.evaluate(async ([id, card]) => {
    const cv = await window.__art.drawScene(id, 2560, 1440), res = { big: cv.toDataURL('image/webp', 0.86) };
    if (card) {   // thẻ chế độ: cắt dải ngang quanh nhân vật (x, y, rộng theo tỉ lệ khung)
      const c = document.createElement('canvas'); c.width = 480; c.height = 180;
      const [x, y, w] = card, g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
      g.drawImage(cv, x * cv.width, y * cv.height, w * cv.width, w * cv.width * 0.375, 0, 0, 480, 180); res.card = c.toDataURL('image/jpeg', 0.85);
    }
    return res;
  }, [id, card]);
  const save = (path, data) => { const b = Buffer.from(data.split(',')[1], 'base64'); writeFileSync(path, b); console.log(path, Math.round(b.length / 1024), 'KB'); };
  save(`public/assets/lobby/${id}.webp`, out.big);
  if (out.card) save(`public/assets/cards/${id}.jpg`, out.card);
}
await browser.close(); await server?.close(); process.exit();
