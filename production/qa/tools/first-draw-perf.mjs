// Đo khựng LẦN RÚT ĐẦU của từng vũ khí trong trận luyện tập (Huế): sau khi vào trận, lần lượt cầm từng khẩu lần đầu,
// ghi khung lớn nhất trong 0,8 s sau khi rút + thời gian ViewModel.build / buildGlb / renderer.render lớn nhất.
// Cũng in thời gian startPractice (tải trận). Chạy từ gốc dự án (hoặc worktree khác):
// NOSWITCH=1: không đổi súng (đo khựng nền để so).
//   node production/qa/tools/first-draw-perf.mjs [quality=high] [side=attack]
import { chromium } from 'playwright';
import { createServer } from 'vite';
const quality = process.argv[2] ?? 'high', side = process.argv[3] ?? 'attack';
const server = await createServer({ root: process.cwd(), server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] });
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((q) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })); }, quality);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && window.__game.map.id === 'hue', null, { timeout: 180000 });
  await page.waitForTimeout(3000);
  const load = await page.evaluate((side) => { const g = window.__game; const t0 = performance.now(); g.startPractice('hue', 0, side); const ms = performance.now() - t0; for (const id of ['menu', 'practice-setup']) document.getElementById(id)?.classList.add('hidden'); return ms; }, side);
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(4000);
  const rows = await page.evaluate(async (NOSWITCH) => {
    const g = window.__game, me = g.player;
    const mod = await import('/src/game/character.ts'), { WEAPONS } = await import('/src/game/weapons.ts');
    const vmP = Object.getPrototypeOf(g.viewmodel);
    const cost = { build: 0, glb: 0, render: 0 };
    const wrap = (o, n, k) => { const f = o[n]; o[n] = function (...a) { const t0 = performance.now(); try { return f.apply(this, a); } finally { cost[k] = Math.max(cost[k], performance.now() - t0); } }; };
    wrap(vmP, 'build', 'build'); wrap(vmP, 'buildGlb', 'glb'); wrap(g.renderer, 'render', 'render');
    const out = [];
    const frames = (ms) => new Promise((res) => { const fr = []; let last = performance.now(); const end = last + ms; const f = (t) => { fr.push(t - last); last = t; if (t < end) requestAnimationFrame(f); else res(fr); }; requestAnimationFrame(f); });
    for (const id of Object.keys(WEAPONS)) {
      const w = mod.newWeapon(id); if (w.def.slot === 'bomb') continue;
      me.slots[w.def.slot] = w;
      await frames(300);
      cost.build = cost.glb = cost.render = 0; const p0 = g.renderer.info.programs.length, t0 = g.renderer.info.memory.textures;
      if (!NOSWITCH) me.switchTo(w.def.slot, g.time);
      const fr = await frames(800);
      out.push({ id, max: +Math.max(...fr).toFixed(1), build: +cost.build.toFixed(1), glb: +cost.glb.toFixed(1), render: +cost.render.toFixed(1), progs: g.renderer.info.programs.slice(p0).map((p) => p.name).join(','), tex: g.renderer.info.memory.textures - t0 });
    }
    return out;
  }, !!process.env.NOSWITCH);
  console.log('startPractice ms', load.toFixed(0));
  console.table(rows);
  const worst = rows.reduce((a, b) => (b.max > a.max ? b : a));
  console.log('worst', JSON.stringify(worst), 'over20', rows.filter((r) => r.max > 20).length);
} finally { await browser.close(); await server.close(); }
