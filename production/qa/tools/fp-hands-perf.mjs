// Đo chi phí FpHands.update (tay góc nhìn thứ nhất) và nhịp khung khi đứng yên / bắn / nạp đạn / rút súng.
// Dùng dev server đang chạy (URL mặc định http://localhost:5173/). Chạy: node production/qa/tools/fp-hands-perf.mjs [ak47,awp,glock18] [TAG]
// In: mỗi súng × hành động — ms FpHands.update trung bình / p95 / tối đa mỗi khung, pushOut ms/khung, FPS trung bình, khung p95.
import { chromium } from 'playwright';
import { createServer } from 'vite';
const guns = (process.argv[2] ?? 'ak47,awp,glock18').split(',');
const tag = process.argv[3] ?? '';
// Server riêng không HMR: agent khác đang sửa mã song song, HMR của dev server chung tải lại trang giữa lúc đo
const server = process.env.URL ? null : await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server?.listen();
const url = process.env.URL ?? server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(url + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const { FpHands } = await import('/src/game/fpHandRig.ts');
    const P = (window.__hp = { upd: [], push: 0, frames: [], on: false });
    const wrap = (name, cb) => { const f = FpHands.prototype[name]; FpHands.prototype[name] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { cb(performance.now() - t0); } }; };
    let cur = 0;
    wrap('update', (d) => { cur += d; });
    wrap('pushOut', (d) => { if (P.on) P.push += d; });
    let last = performance.now();
    const loop = (t) => { if (P.on) { P.frames.push(t - last); P.upd.push(cur); } cur = 0; last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await page.waitForTimeout(2000);
  const rows = [];
  for (const id of guns) {
    for (const act of ['idle', 'fire', 'reload', 'draw']) {
      await page.evaluate(async ({ id }) => {
        const g = window.__game, me = g.player;
        const mod = await import('/src/game/character.ts');
        const w = mod.newWeapon(id); me.slots[w.def.slot] = w; me.switchTo(w.def.slot, g.time);
      }, { id });
      await page.waitForTimeout(2000);
      await page.evaluate(() => { const P = window.__hp; P.upd = []; P.frames = []; P.push = 0; P.on = true; });
      const t0 = Date.now();
      while (Date.now() - t0 < 3000) {
        await page.evaluate(({ act }) => {
          const g = window.__game, me = g.player;
          if (act === 'fire') { me.weapon.mag = 30; g.viewmodel.onShot(); }
          else if (act === 'reload' && !me.reloading) { me.weapon.mag = 1; me.startReload(g.time); }
          else if (act === 'draw') { const sl = me.weapon.def.slot; me.switchTo('knife', g.time); me.switchTo(sl, g.time + 0.001); }
        }, { act });
        await page.waitForTimeout(act === 'fire' ? 120 : act === 'draw' ? 1400 : 300);
      }
      const r = await page.evaluate(() => {
        const P = window.__hp; P.on = false;
        const s = (a) => [...a].sort((x, y) => x - y), q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))] ?? 0;
        const u = s(P.upd), f = s(P.frames), n = f.length || 1;
        const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
        return { n: f.length, updAvg: avg(u), updP95: q(u, 0.95), updMax: u[u.length - 1] ?? 0, push: P.push / n, fps: 1000 / avg(f), frameP95: q(f, 0.95) };
      });
      rows.push({ gun: id, act, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, +v.toFixed(2)])) });
    }
  }
  console.log(`--- fp-hands-perf ${tag} ---`);
  console.table(rows);
} finally { await browser.close(); await server?.close(); }
