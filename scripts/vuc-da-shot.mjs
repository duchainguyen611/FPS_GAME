/**
 * Chụp Vực Đá Thức Giấc trong trình duyệt thật (ảnh kiểm tra ở production/qa/evidence/vuc-da).
 *   node scripts/vuc-da-shot.mjs <cảnh,cảnh,…> [rộng] [cao]
 * Cảnh: sanh, ai1..ai5, phim2, phim3, phim5, ket, boss2, boss3, boss5, bang, gian, thua
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const dir = 'production/qa/evidence/vuc-da'; mkdirSync(dir, { recursive: true });
const want = (process.argv[2] ?? 'ai1').split(','), W = +(process.argv[3] ?? 1280), H = +(process.argv[4] ?? 720);
const server = process.env.URL ? null : await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server?.listen();
const T0 = Date.now(), base = process.env.URL ?? server.resolvedUrls.local[0], step = (s) => console.log(((Date.now() - T0) / 1000).toFixed(1), s);
let browser; for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.setDefaultTimeout(90000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 600))); page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), process.env.Q ?? 'high');
await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 }); step('đã tải trang'); await page.waitForFunction(() => !!window.__game); step('game sẵn sàng');
const shot = async (n) => { await page.screenshot({ path: `${dir}/${n}${W === 1280 ? '' : `_${W}`}.png` }); step('ảnh ' + n); };
await page.click('#tab-fun'); await page.click('#vucda');
if (want.includes('sanh')) { await page.waitForTimeout(6000); await shot('sanh'); }
if (want.some((w) => w !== 'sanh')) {
  await page.click('#dm-start'); await page.waitForFunction(() => window.__game.running && window.__game.vuc, null, { timeout: 90000 }); step('vào trận'); await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.paused = false; g.player.health = 100; window.__god = setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); });
  /** Nhảy thẳng tới ải: mode vẫn chạy luật thật từ đó. */
  const go = (stage, boss) => page.evaluate(([stage, boss]) => { const m = window.__game.vuc; m.attempt = 0; m.phase = 'wave'; m.enterStage(stage, true); if (boss) m.startBoss(); else m.startWave(0); }, [stage, boss]);
  const film = (s) => page.evaluate((s) => { const m = window.__game.vuc, b = m.boss; b.until = m.time + (b.introT + (b.until - m.time)) - s; }, s);
  for (const w of want) {
    const n = +w.slice(-1);
    if (w.startsWith('ai')) { await go(n, false); await page.waitForTimeout(6500); await shot(w); }
    else if (w.startsWith('phim')) { await go(n, true); const total = { 2: 7.6, 3: 7.4, 5: 9.8 }[n], at = { 2: [1.0, 2.2, 4.4, 6.5], 3: [1.2, 2.8, 4.7, 6.4], 5: [2.2, 3.7, 5.4, 8.6] }[n]; for (const s of at) { await page.waitForFunction((s) => (window.__game.vuc.boss?.introT ?? 99) >= s, s); await shot(`${w}_${s}`); } void total; }
    else if (w.startsWith('boss')) {
      await go(n, true); await film(99); await page.evaluate(() => window.__game.vuc.boss.skipIntro());
      const seen = new Set(), end = Date.now() + 42000;
      while (Date.now() < end && seen.size < 7) { const k = await page.evaluate(() => { const b = window.__game.vuc?.boss; if (!b) return ''; const p = window.__game.player; p.yaw = Math.atan2(-(b.x - p.pos.x), -(b.z - p.pos.z)); p.pitch = Math.atan2((b.kind === 'hac_long_dia_tam' ? 7 : 2.6) - 1.6, Math.hypot(b.x - p.pos.x, b.z - p.pos.z)); return b.state === 'warn' && b.until - window.__game.time < 0.5 ? `bao_${b.action}` : b.state === 'exposed' ? 'lo_diem_yeu' : b.state === 'active' ? `danh_${b.action}` : ''; }); if (k && !seen.has(k)) { seen.add(k); await shot(`${w}_${k}`); } await page.waitForTimeout(60); }
      console.log([...seen].join(' '));
    } else if (w === 'bang') { await page.evaluate(() => { const g = window.__game, m = g.vuc; m.enterStage(2, true); m.phase = 'rest'; m.until = m.time + 25; }); await page.waitForTimeout(500); await shot('bang_nang_cap'); await page.evaluate(() => { const g = window.__game; g.vucHud.close(); g.vucHud.open('shop', g.vuc, g.player); }); await page.waitForTimeout(400); await shot('bang_kho_sung'); }
    else if (w === 'ket') { await go(5, true); await page.evaluate(() => { const b = window.__game.vuc.boss; b.skipIntro(); }); await page.waitForTimeout(700); await page.evaluate(() => { const b = window.__game.vuc.boss; b.hurt(1e9); }); await page.waitForTimeout(2200); await shot('ket_1'); await page.waitForTimeout(2600); await shot('ket_2'); await page.waitForFunction(() => !window.__game.running); await page.waitForTimeout(700); await shot('ket_bang'); }
  }
}
step('xong'); await browser.close(); await server?.close();
