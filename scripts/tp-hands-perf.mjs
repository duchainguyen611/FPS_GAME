// A/B hiệu năng bàn tay 5 ngón TP (tpHands.ts) ở Vua súng: TP_HANDS=off|all node scripts/tp-hands-perf.mjs gungame 40 high
// (bản chép của gungame-perf.mjs, thêm biến TP_HANDS và in gọn).
import { createServer } from 'vite';
import { chromium, _electron } from 'playwright';
const inLauncher = process.argv.includes('--launcher');
const noWarm = process.argv.includes('--no-prewarm');   // tắt nạp sẵn súng đầu trận để so sánh
process.argv = process.argv.filter((a) => a !== '--no-prewarm');
process.argv = process.argv.filter((a) => a !== '--launcher');
const mode = process.argv[2] ?? 'gungame';
const secs = Number(process.argv[3] ?? 60);
const quality = process.argv[4] ?? 'high';
const server = inLauncher ? null : await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' });
await server?.listen();
let browser, app;
if (inLauncher) {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  app = await _electron.launch({ args: ['.', '--local-build'], env });
  browser = { close: () => app.close() };
} else for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
}
try {
  let page;
  if (inLauncher) {
    const lw = await app.firstWindow();
    await lw.waitForSelector('#btn-main:not([disabled])', { timeout: 120000 });
    const gameWin = app.waitForEvent('window', { timeout: 120000 });
    await lw.click('#btn-main');
    page = await gameWin;
    await page.waitForLoadState('load');
    // launcher chặn tải lại trang: đo bằng cài đặt đang lưu trong launcher (cài đặt thật của người chơi)
  } else {
    page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.addInitScript((q) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q.q, voice: 'off', music: 'off', ambient: 'off', volume: 0 })); localStorage.setItem('diem-nong-tp-hands', q.hands); if (q.off) localStorage.setItem('diem-nong-prewarm', 'off'); }, { q: quality, off: noWarm, hands: process.env.TP_HANDS ?? 'off' });
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  }
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  page.on('console', (m) => { if (m.text().startsWith('prewarmMatch')) console.log(m.text()); });
  // Bản dựng (launcher) không có window.__game: chỉ bấm menu và đo nhịp khung hình
  if (!inLauncher) await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  else await page.waitForSelector('#tab-fun', { state: 'visible', timeout: 180000 });
  await page.click('#tab-fun'); await page.click(mode === 'gungame' ? '#gungame' : '#deathmatch'); await page.waitForTimeout(300); await page.click('#dm-start');
  if (!inLauncher) await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 180000 });
  else await page.waitForSelector('#dm-setup', { state: 'hidden', timeout: 180000 }).catch(() => {}), await page.waitForTimeout(8000);
  await page.waitForTimeout(3000);
  await page.evaluate(() => {
    const g = window.__game ?? { player: {} };
    const P = (window.__perf = { frames: [], parts: {}, spikes: [], evts: [] });
    const wrap = (obj, name, label = name) => {
      const f = obj[name]; if (typeof f !== 'function') return;
      P.parts[label] = 0;
      obj[name] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { P.parts[label] += performance.now() - t0; } };
    };
    for (const n of ['ggEquip', 'ggKill', 'respawnDeathmatch', 'switchWeapon', 'throwGrenade', 'explodeGrenade', 'detonate']) { const f = g[n]; if (typeof f === 'function') g[n] = function (...a) { const t0 = performance.now(); const r = f.apply(this, a); const d = performance.now() - t0; P.evts.push({ n, at: t0, ms: +d.toFixed(1), w: a[0]?.weapon?.def?.id, pl: !!a[0]?.isPlayer }); return r; }; }
    for (const n of ['tick', 'ggTick', 'updateActions', 'renderWater', 'updateShieldRings']) wrap(g, n);
    if (g.ggHud) wrap(g.ggHud, 'update', 'ggHud.update');
    if (g.hud) for (const n of ['update', 'scoreboard', 'killfeed']) wrap(g.hud, n, 'hud.' + n);
    if (g.renderer) wrap(g.renderer, 'render', 'renderer.render');
    // Khung hình dài (LoAF): đoạn script nào chạy trong khung > 100 ms
    P.loaf = []; P.newProgs = [];
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > 100) P.loaf.push({ at: +(e.startTime / 1000).toFixed(2), ms: Math.round(e.duration), block: Math.round(e.blockingDuration), render: Math.round(e.renderStart ? e.startTime + e.duration - e.renderStart : 0), style: Math.round(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0),
        scripts: e.scripts.map((x) => `${x.invoker}|${x.sourceFunctionName}@${(x.sourceURL || '').split('/').pop()}:${x.sourceCharPosition} ${Math.round(x.duration)}ms`) }); }).observe({ type: 'long-animation-frame', buffered: false });
    } catch { /* trình duyệt không hỗ trợ */ }
    // Thời gian lâu nhất của từng hàm (mọi phương thức của Game, postfx, renderer) để tìm hàm gây khựng
    P.max = {};
    const wrapMax = (obj, label) => {
      if (!obj) return;
      const proto = Object.getPrototypeOf(obj);
      for (const n of Object.getOwnPropertyNames(proto)) {
        if (n === 'constructor' || n === 'frame') continue;
        const d = Object.getOwnPropertyDescriptor(proto, n);
        if (!d || typeof d.value !== 'function') continue;
        const f = obj[n], key = label + '.' + n;
        obj[n] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { const dt = performance.now() - t0; if (dt > (P.max[key]?.ms ?? 20)) P.max[key] = { ms: Math.round(dt), at: +(t0 / 1000).toFixed(2) }; } };
      }
    };
    if (window.__game) { wrapMax(g, 'game'); wrapMax(g.postfx, 'postfx'); wrapMax(g.renderer, 'renderer'); wrapMax(g.viewmodel, 'vm'); wrapMax(g.hud, 'hud'); wrapMax(g.audio, 'audio'); wrapMax(g.effects, 'fx'); wrapMax(g.shadows, 'shadows'); }
    let last = performance.now();
    const loop = (t) => { const d = t - last; P.frames.push(d); const progs = g.renderer?.info.programs ?? []; if (progs.length !== P.np) { if (P.np !== undefined) P.newProgs.push({ at: +(t / 1000).toFixed(2), frameMs: Math.round(d), names: progs.slice(P.np).map((x) => x.name + '#' + x.cacheKey.slice(0, 40)) }); P.np = progs.length; } if (d > 40) P.spikes.push({ at: +(t / 1000).toFixed(2), ms: Math.round(d), near: P.evts.filter((e) => e.at > t - d - 50 && e.at <= t) .map((e) => `${e.n}${e.pl ? '*' : ''}:${e.w ?? ''}:${e.ms}`).slice(-6) }); last = t; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    // người chơi bất tử để luôn có góc nhìn trận đấu (không chết nằm chờ)
    g.player.isSpawnProtected = () => true;
  });
  await page.waitForTimeout(secs * 1000);
  const r = await page.evaluate(() => {
    const P = window.__perf, f = P.frames.slice(5).sort((a, b) => a - b), n = f.length, sum = f.reduce((a, b) => a + b, 0);
    const q = (p) => f[Math.min(n - 1, Math.floor(n * p))].toFixed(1);
    const parts = Object.fromEntries(Object.entries(P.parts).map(([k, v]) => [k, +(v / n).toFixed(2)]));
    return { frames: n, fps: +(n * 1000 / sum).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: f[n - 1].toFixed(0),
      over25: f.filter((x) => x > 25).length, over33: f.filter((x) => x > 33).length, over50: f.filter((x) => x > 50).length,
      msPerFrame: parts, spikes: P.spikes, loaf: P.loaf, newProgs: P.newProgs, max: P.max, alive: window.__game?.chars.filter((c) => c.alive).length, total: window.__game?.chars.length };
  });
  const q = inLauncher ? await page.evaluate(() => JSON.parse(localStorage.getItem('diem-nong-settings') || '{}').quality ?? 'mặc định') : quality;
  console.log('TP_HANDS=' + (process.env.TP_HANDS ?? 'off'), mode, q, JSON.stringify({ fps: r.fps, p50: r.p50, p95: r.p95, p99: r.p99, over33: r.over33, frames: r.frames, alive: r.alive, total: r.total, tick: r.msPerFrame.tick, render: r.msPerFrame['renderer.render'] }));
} finally { await browser?.close(); await server?.close(); }
