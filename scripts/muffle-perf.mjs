/**
 * Tháo / lắp ống giảm thanh có làm chậm khung hình không: đo thời gian xử lý mỗi khung (CPU, và CPU + chờ GPU vẽ xong) lúc đứng yên và lúc tháo lắp, xen kẽ nhau;
 * tính riêng các khung của lần bấm ĐẦU TIÊN (dựng ống rời). Dùng: SHOT_URL=http://localhost:5199/ node scripts/muffle-perf.mjs [low|high]
 */
import { chromium } from 'playwright';
const quality = process.argv[2] ?? 'high', base = process.env.SHOT_URL ?? 'http://localhost:5199/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map: 'hue', quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await page.goto(base + 'play/', { timeout: 100000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 60000 });
const out = await page.evaluate(async () => {
  const g = window.__game; g.startPractice('hue', 0, 'defend'); const { newWeapon } = await import('/src/game/character.ts');
  await new Promise((r) => setTimeout(r, 2500));
  const real = performance.now.bind(performance); let now = real(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  const gl = g.renderer.getContext(), px = new Uint8Array(4);
  const step = () => { now += 1000 / 60; const a = real(); g.frame(now); const b = real(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [b - a, real() - a]; };
  const stat = (l) => { const f = (k) => { const s = l.map((x) => x[k]).sort((a, b) => a - b); return [s[Math.floor(s.length / 2)], s[Math.floor(s.length * 0.95)], s[s.length - 1]].map((x) => +x.toFixed(2)); }; return { cpu: f(0), tong: f(1), n: l.length }; };
  const res = {}, me = g.player, dev = gl.getExtension('WEBGL_debug_renderer_info');
  res.may = dev ? gl.getParameter(dev.UNMASKED_RENDERER_WEBGL) : '?';
  for (const id of ['usp_s', 'm4a1s']) {
    const w = newWeapon(id); me.slots[w.def.slot] = w; me.current = 'knife'; me.switchTo(w.def.slot, g.time);
    for (let i = 0; i < w.def.drawTime * 60 + 90; i++) step();
    const idle = [], swap = []; let first = null;
    for (let r = 0; r < 4; r++) {
      const one = []; for (let i = 0; i < 80; i++) idle.push(step());
      const shaders = g.renderer.info.programs.length; if (!me.startMuffle(g.time)) throw new Error('không bắt đầu được');
      while (me.muffle) one.push(step());
      if (r === 0) first = one.slice(0, 5).map((x) => `${x[1].toFixed(1)} (CPU ${x[0].toFixed(1)})`); else swap.push(...one);
      if (r === 0) first.push('shader mới ' + (g.renderer.info.programs.length - shaders));
      for (let i = 0; i < 20; i++) step();
    }
    res[id] = { 'đứng yên': stat(idle), 'tháo lắp': stat(swap), '5 khung đầu lần bấm đầu': first };
  }
  return res;
});
for (const [k, v] of Object.entries(out)) { if (typeof v === 'string') { console.log(quality, '·', v); continue; } console.log(k); for (const [n, s] of Object.entries(v)) console.log('  ', n, Array.isArray(s) ? s.join(' · ') : `CPU giữa/95%/tệ nhất ${s.cpu.join(' / ')} ms · CPU+GPU ${s.tong.join(' / ')} ms (${s.n} khung)`); }
await browser.close();
