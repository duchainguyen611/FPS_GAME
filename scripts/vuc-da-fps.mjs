/**
 * Đo khung hình Vượt ải trong trình duyệt thật ở 1920×1080, không khoá tốc độ khung (đội được bảo vệ để cảnh không bị ngắt).
 *   URL=http://localhost:5317/ node scripts/vuc-da-fps.mjs [mức đồ họa] [ải,ải]
 * Chỉ tin số khung trung bình: bỏ khoá khung làm hàng đợi GPU đầy nên "chậm nhất" bị thổi lên. Muốn đo khựng thì dùng vuc-da-hitch.mjs.
 */
import { chromium } from 'playwright';
const Q = process.argv[2] ?? 'high', stages = (process.argv[3] ?? '1,4,7,12').split(',').map(Number);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(120000); let errs = 0;
p.on('pageerror', (e) => { errs++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), Q);
await p.goto(process.env.URL + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
for (let q = 0; q < 3;) { const t = Date.now(); await p.waitForTimeout(700); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); q = Date.now() - t < 1000 ? q + 1 : 0; }
await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
console.log('GPU', await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
await p.evaluate(() => { const g = window.__game; g.paused = false; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); });
const measure = (secs) => p.evaluate((secs) => new Promise((done) => { const f = []; let l = performance.now(), end = l + secs * 1000; const go = (n) => { f.push(n - l); l = n; if (n < end) requestAnimationFrame(go); else { f.shift(); f.sort((a, c) => a - c); const s = f.reduce((a, c) => a + c, 0); done(`${(1000 * f.length / s).toFixed(0)} khung/giây, p99 ${f[Math.floor(f.length * 0.99)].toFixed(1)} ms, chậm nhất ${f.at(-1).toFixed(1)} ms, draw ${window.__game.renderer?.info.render.calls}`); } }; requestAnimationFrame(go); }), secs);
for (const s of stages) {
  await p.evaluate(async (s) => { const { BOSS_IDS } = await import('/src/game/vucDa/zodiac.ts'); const m = window.__game.vuc; m.jump(s, BOSS_IDS[s - 1]); m.startWave(0); }, s); await p.waitForTimeout(2500);
  console.log(`ải ${s} đợt 1:`, await measure(5));
  { await p.evaluate(() => { const m = window.__game.vuc; m.startStation(); m.startBoss(); }); console.log(`phim boss ${s}:`, await measure(6)); await p.evaluate(() => window.__game.vuc.boss.skipIntro()); await p.waitForTimeout(600); console.log(`boss ${s}:`, await measure(6)); }
}
console.log('lỗi trang', errs); await b.close(); if (errs) process.exitCode = 1;
