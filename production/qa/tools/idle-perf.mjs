// Đo FPS cả game khi đứng yên (luyện tập, Huế, cầm AK) — tick / render / FpHands ms mỗi khung + FPS, khung p95.
// LS=khoá=giá_trị,… đặt thêm localStorage (vd. LS=diem-nong-prewarm=off,diem-nong-fp-hands=off)
// Chạy từ gốc dự án (dùng cây mã của thư mục hiện tại, server Vite riêng không HMR):
//   node production/qa/tools/idle-perf.mjs [giây=12] [quality=high]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const secs = Number(process.argv[2] ?? 12), quality = process.argv[3] ?? 'high';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((q) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: q.q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })); for (const [k, v] of q.ls) localStorage.setItem(k, v); }, { q: quality, ls: (process.env.LS ?? '').split(',').filter(Boolean).map((x) => x.split('=')) });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    const w = mod.newWeapon('ak47'); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
    me.yaw = 0; me.pitch = 0;   // hướng nhìn cố định: số draw call giữa các lần đo so được
  });
  await page.waitForTimeout(4000);
  if (process.env.EVAL) await page.evaluate(process.env.EVAL);   // thí nghiệm: mã chạy trong trang trước khi đo
  const r = await page.evaluate(async (secs) => {
    const g = window.__game, parts = { tick: 0, render: 0, hands: 0 };
    const wrap = (o, n, k) => { const f = o[n]; o[n] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { parts[k] += performance.now() - t0; } }; };
    wrap(g, 'tick', 'tick'); wrap(g.renderer, 'render', 'render');
    try { const { FpHands } = await import('/src/game/fpHandRig.ts'); wrap(FpHands.prototype, 'update', 'hands'); } catch { /* không có */ }
    const fr = []; let last = performance.now(); const end = last + secs * 1000;
    await new Promise((res) => { const f = (t) => { fr.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const n = fr.length, s = [...fr].sort((a, b) => a - b), avg = fr.reduce((a, b) => a + b, 0) / n;
    const info = g.renderer.info?.render ?? {};
    return { n, fps: 1000 / avg, p95: s[Math.floor(n * 0.95)], tick: parts.tick / n, render: parts.render / n, hands: parts.hands / n, calls: info.calls, tris: info.triangles };
  }, secs);
  console.log(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v]))));
} finally { await browser.close(); await server.close(); }
