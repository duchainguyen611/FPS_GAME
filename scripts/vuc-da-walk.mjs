/**
 * Người chơi thật giữ W đi từ sân này sang sân kế, chụp dọc đường (production/qa/evidence/vuot-ai/di-bo).
 *   node scripts/vuc-da-walk.mjs <sân đi,sân đi,…> [rộng] [cao]      ví dụ: 1,13,9,4
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const dir = 'production/qa/evidence/vuot-ai/di-bo'; mkdirSync(dir, { recursive: true });
const want = (process.argv[2] ?? 'ai1').split(','), W = +(process.argv[3] ?? 1280), H = +(process.argv[4] ?? 720);
const server = process.env.URL ? null : await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server?.listen();
const T0 = Date.now(), base = process.env.URL ?? server.resolvedUrls.local[0], step = (s) => console.log(((Date.now() - T0) / 1000).toFixed(1), s);
let browser; for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
const page = await browser.newPage({ viewport: { width: W, height: H } }); page.setDefaultTimeout(90000);
page.on('pageerror', (e) => { process.exitCode = 1; console.log('LỖI TRANG', e.stack?.slice(0, 600)); }); page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)); });
await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), process.env.Q ?? 'high');
await page.goto(base + 'play/', { waitUntil: 'load', timeout: 180000 }); step('đã tải trang'); await page.waitForFunction(() => !!window.__game); step('game sẵn sàng');
const shot = async (n) => { await page.screenshot({ path: `${dir}/${n}${W === 1280 ? '' : `_${W}`}.png` }); step('ảnh ' + n); };
await page.click('#tab-fun'); await page.click('#vucda');
if (false) { await page.waitForTimeout(6000); await shot('sanh'); }
if (true) {
  await page.click('#dm-start'); await page.waitForFunction(() => window.__game.running && window.__game.vuc, null, { timeout: 90000 }); step('vào trận'); await page.waitForTimeout(1500);
  await page.evaluate(() => { const g = window.__game; g.paused = false; g.player.health = 100; window.__god = setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); });
  for (const w of want) {
    const from = +w;
    await page.evaluate(async (from) => {
      const g = window.__game, m = g.vuc, { YARDS } = await import('/src/game/vucDa/run.ts'), { followOf, room, toWorld } = await import('/src/world/kheVong/layout.ts');
      const o = m.run.order, f = o.findIndex((k) => YARDS[k].boss === from || YARDS[k].waves === from) + 1, to = followOf(from), st = YARDS[o[f - 1]].boss === to;
      m.jump(f); m.moveTo(from); m.setOut(to, st ? 'station' : 'floor');
      const p = toWorld(from, room(from).width / 2, room(from).depth - 7); g.player.pos.set(p.x, 0, p.z); g.player.prevPos.copy(g.player.pos); g.player.yaw = 0; g.player.pitch = 0;
      window.__gate = toWorld(from, 0, room(from).depth).z; window.__log = []; window.__last = null; clearInterval(window.__w); window.__w = setInterval(() => { const q = g.player.pos, l = window.__last; if (l && Math.hypot(q.x - l.x, q.z - l.z) > 3) window.__log.push(`nhảy ${Math.round(Math.hypot(q.x - l.x, q.z - l.z))} m ở bước ${m.march?.step ?? 'xong'}`); window.__last = { x: q.x, z: q.z }; }, 30);
    }, from);
    await page.waitForTimeout(1600); await shot(`${w}_1_cong`);
    await page.keyboard.down('w');
    const seen = new Set(), t0 = Date.now(); let state;
    while (Date.now() - t0 < 60000) {
      state = await page.evaluate(() => { const g = window.__game, m = g.vuc; return { step: m.march?.step ?? 9, stage: m.stage, phase: m.phase, z: +g.player.pos.z.toFixed(1), out: g.player.pos.z - (window.__gate ?? -1e9) }; });
      if (state.step === 9) break;
      if (!seen.has('ham') && state.step === 0 && state.out < -1.5) { seen.add('ham'); await shot(`${w}_2_trong`); }
      if (!seen.has(state.step)) { seen.add(state.step); if (state.step) { await shot(`${w}_2_buoc${state.step}`); if (state.step === 1) { await page.waitForTimeout(1500); await shot(`${w}_2_buoc1_kin`); } } }
      await page.waitForTimeout(60);
    }
    await page.keyboard.up('w'); await page.waitForTimeout(700); await shot(`${w}_3_toi`);
    console.log(w, JSON.stringify(state), ((Date.now() - t0) / 1000).toFixed(1) + ' s', (await page.evaluate(() => window.__log)).join(' | '));
  }
}
step('xong'); await browser.close(); await server?.close();
