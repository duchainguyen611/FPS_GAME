// Lần nạp đạn ĐẦU TIÊN của từng khẩu có sinh shader mới / khựng không (Đà Nẵng, Tử chiến), và khung hình 10 s đầu trận.
// Chạy từ gốc dự án: node production/qa/tools/first-reload-perf.mjs [quality=high] [súng,…=r8,p90,ak47]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const quality = process.argv[2] ?? 'high', ids = (process.argv[3] ?? 'r8,p90,ak47').split(',');
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.text().startsWith('prewarmMatch')) console.log(m.text()); });
  await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
  const t0 = Date.now();
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  console.log('mở game (máy chủ dev)', ((Date.now() - t0) / 1000).toFixed(1), 's');
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const F = (window.__F = []); let last = performance.now();
    const loop = (t) => { F.push({ t, d: t - last, p: window.__game.renderer.info.programs.length, run: window.__game.running }); last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  });
  await page.click('#tab-fun'); await page.click('#deathmatch'); await page.waitForTimeout(300); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 180000 });
  await page.waitForTimeout(10000);
  console.log('đầu trận', JSON.stringify(await page.evaluate(() => {
    const F = window.__F, i = F.findIndex((x) => x.run), r = F.slice(i), a = r[0].t;
    return { khung: r.length, tren33ms: r.filter((x) => x.d > 33).map((x) => ({ giay: +((x.t - a) / 1000).toFixed(2), ms: Math.round(x.d) })), shader: [r[0].p, r[r.length - 1].p] };
  })));
  for (const id of ids) console.log(id, JSON.stringify(await page.evaluate(async (id) => {
    const g = window.__game, me = g.player, { newWeapon } = await import('/src/game/character.ts');
    me.isSpawnProtected = () => true;
    const nw = newWeapon(id), slot = nw.def.slot;
    me.slots[slot] = nw; me.switchTo(slot, g.time);
    const has = () => { let n = 0; g.vmScene.traverse((o) => { if (o.name === 'R8Loader') n++; }); return n; }, seen = () => { let v = false; g.vmScene.traverse((o) => { if (o.name === 'R8Loader' && o.visible) v = true; }); return v; };
    const had = has(); let shown = false;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(1800);
    const p0 = g.renderer.info.programs.map((p) => p.cacheKey), n0 = window.__F.length;
    const w = me.slots[slot]; w.mag = 0; w.reserve = 90;
    const ok = me.startReload(g.time); for (let i = 0; i < 36; i++) { await wait(100); shown ||= seen(); }
    const f = window.__F.slice(n0).map((x) => x.d), now = g.renderer.info.programs;
    return { slot, dangCam: me.slots[me.current]?.def.id, vatPhuR8: [had, has(), shown], nap: ok, shaderMoi: now.filter((p) => !p0.includes(p.cacheKey)).map((p) => p.name), maxMs: Math.round(Math.max(...f)), tren33: f.filter((x) => x > 33).length };
  }, id)));
} finally { await browser.close(); await server.close(); }
