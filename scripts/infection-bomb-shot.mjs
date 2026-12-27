// Ảnh soi hai quả bom cầm tay của Đại Dịch (cỡ lớn, vài góc): node scripts/infection-bomb-shot.mjs <ảnh ra.png>
import { createServer } from 'vite';
import { chromium } from 'playwright';
const out = process.argv[2] ?? 'production/qa/evidence/infection/bom_cam_tay.png';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 660 } });
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'domcontentloaded' });
await page.evaluate(async () => {
  const [{ handBomb, updateHandBomb }] = await Promise.all([import('/src/game/infection/handBomb.ts')]);
  const T = await import('/node_modules/.vite/deps/three.js').catch(() => import('three'));
  const r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), s = new T.Scene(), c = new T.PerspectiveCamera(30, 1280 / 660, 0.01, 10);
  r.setSize(1280, 660); s.background = new T.Color(0x59616b); r.toneMapping = T.ACESFilmicToneMapping; c.position.set(0, 0.05, 0.95); c.lookAt(0, 0, 0);
  ['parasite', 'impulse'].forEach((k, y) => [0, 0.9, 2.1, 3.6].forEach((a, x) => { const o = handBomb(k); updateHandBomb(o, x * 0.13, false); o.position.set((x - 1.5) * 0.22, 0.12 - y * 0.24, 0); o.rotation.set(0.25 * x, a, 0); s.add(o); }));
  r.render(s, c);
  r.domElement.style.cssText = 'position:fixed;inset:0;z-index:99999';
  document.body.append(r.domElement);
});
await page.screenshot({ path: out });
await browser.close(); await server.close();
