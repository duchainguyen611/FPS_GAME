// Đo khung khi rút súng + nạp đạn liên tục (luyện tập, Huế): xen kẽ đổi AK47 <-> Glock18 và nạp (mag=0 -> startReload).
// In: số khung, FPS, frame p95/p99/max, tick/render/FpHands.update ms trung bình mỗi khung, FpHands p99 mỗi khung.
// Chạy từ gốc dự án: node production/qa/tools/draw-reload-perf.mjs [giây=15] [quality=high]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const secs = Number(process.argv[2] ?? 15), quality = process.argv[3] ?? 'high';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((q) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })); }, quality);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.evaluate(() => { const g = window.__game; g.startPractice('hue', 0, 'attack'); for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(async () => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts');
    for (const id of ['ak47', 'glock18']) { const w = mod.newWeapon(id); me.slots[w.def.slot] = w; }
    me.switchTo(mod.newWeapon('ak47').def.slot, g.time); me.yaw = 0; me.pitch = 0;
  });
  await page.waitForTimeout(4000);
  const r = await page.evaluate(async (secs) => {
    const g = window.__game, me = g.player, mod = await import('/src/game/character.ts');
    const slots = ['ak47', 'glock18'].map((id) => mod.newWeapon(id).def.slot);
    const parts = { tick: 0, render: 0, hands: 0 }; const handsF = []; let handsCur = 0;
    const wrap = (o, n, k) => { const f = o[n]; o[n] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { const d = performance.now() - t0; parts[k] += d; if (k === 'hands') handsCur += d; } }; };
    wrap(g, 'tick', 'tick'); wrap(g.renderer, 'render', 'render');
    let hasHands = false; try { const { FpHands } = await import('/src/game/fpHandRig.ts'); wrap(FpHands.prototype, 'update', 'hands'); hasHands = true; } catch { /* không có */ }
    let i = 0, draws = 0, reloads = 0;
    const timer = setInterval(() => {   // chu kỳ 1.4 s: rút súng kia, 0.5 s sau nạp
      const w = me.slots[slots[i % 2]]; me.switchTo(slots[i % 2], g.time); draws++; i++;
      setTimeout(() => { const cw = me.slots[slots[(i - 1) % 2]]; if (cw) { cw.mag = 0; cw.reserve = 90; if (me.startReload(g.time)) reloads++; } }, 500);
    }, 1400);
    const fr = []; let last = performance.now(); const end = last + secs * 1000;
    await new Promise((res) => { const f = (t) => { fr.push(t - last); handsF.push(handsCur); handsCur = 0; last = t; if (t < end) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    clearInterval(timer);
    const n = fr.length, s = [...fr].sort((a, b) => a - b), hs = [...handsF].sort((a, b) => a - b), avg = fr.reduce((a, b) => a + b, 0) / n;
    return { n, fps: 1000 / avg, p95: s[Math.floor(n * 0.95)], p99: s[Math.floor(n * 0.99)], max: s[n - 1], tick: parts.tick / n, render: parts.render / n, hands: parts.hands / n, handsP99: hs[Math.floor(n * 0.99)], hasHands, draws, reloads };
  }, secs);
  console.log(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(2) : v]))));
} finally { await browser.close(); await server.close(); }
