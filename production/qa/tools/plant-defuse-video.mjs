// Quay video đặt bom rồi gỡ bom (góc nhìn thứ nhất), chạy theo thời gian thật như trong ván.
// Chạy: node production/qa/tools/plant-defuse-video.mjs → production/qa/evidence/plant-defuse-video-2026-12-24/
// Tiến độ đặt / gỡ được điều khiển bằng p.action theo g.time (giống plant-defuse-shots.mjs) nhưng tăng dần thật,
// không đóng băng; bot bị bỏ để cảnh yên.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const OUT = 'production/qa/evidence/plant-defuse-video-2026-12-24';
mkdirSync(OUT, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0, showFps: 'off' })));
await page.goto(url, { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.click('#play', { timeout: 120000 });
await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.evaluate(async () => {
  const g = window.__game;
  g.updateActions = () => {};
  g.bots.length = 0;
  const { newWeapon } = await import('/src/game/character.ts');
  window.__bomb = newWeapon('bom');
  window.__pinFn = null;
  const loop = () => { try { window.__pinFn?.(g); } catch (e) { console.error(String(e)); } requestAnimationFrame(loop); };
  loop();
  const p = g.player; p.slots.bomb = window.__bomb; p.current = 'bomb'; p.pitch = -0.15;
});
// Máy không có ffmpeg (không tự cài): chụp liên tục JPEG, ghi kèm mốc thời gian, rồi ghép trang HTML phát lại
const frames = []; const T0 = Date.now();
const film = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { const n = String(frames.length).padStart(4, '0'); await page.screenshot({ path: `${OUT}/f${n}.jpg`, type: 'jpeg', quality: 70 }); frames.push(Date.now() - T0); } };
await film(1500);   // cầm bom
// Chạy một động tác dài d giây theo thời gian thật rồi thả
const run = async (kind, d, kit) => {
  await page.evaluate(([kind, d, kit]) => {
    const g = window.__game, t0 = g.time;
    window.__pinFn = (g) => {
      const p = g.player; p.kit = kit; p.current = kind === 'plant' ? 'bomb' : 'knife';
      p.action = g.time - t0 < d ? { kind, start: t0, end: t0 + d } : null; p.vel.x = p.vel.z = 0;
    };
  }, [kind, d, kit]);
  await film(d * 1000 + 1200);
  await page.evaluate(() => { window.__pinFn = (g) => { g.player.action = null; }; });
};
await run('plant', 3, false);         // đặt bom 3 s
await film(800);
await run('defuse', 10, false);       // gỡ tay không 10 s
await film(800);
await run('defuse', 5, true);         // gỡ có bộ gỡ 5 s
await film(1000);
await ctx.close();
await browser.close(); await server.close();
const html = `<!DOCTYPE html><meta charset=utf-8><title>Đặt bom, gỡ bom</title><body style="margin:0;background:#000;color:#fff;font:14px sans-serif"><img id=v style="width:100%;max-width:1280px;display:block;margin:auto"><p style="text-align:center">Đặt bom 3 s · Gỡ tay không 10 s · Gỡ có bộ gỡ 5 s — <button onclick="play()">Xem lại</button></p><script>const T=${JSON.stringify(frames)};const v=document.getElementById('v');let s;function play(){s=performance.now();step()}function step(){const t=performance.now()-s;let i=T.findIndex(x=>x>t);if(i<0){v.src='f'+String(T.length-1).padStart(4,'0')+'.jpg';return}v.src='f'+String(Math.max(0,i-1)).padStart(4,'0')+'.jpg';requestAnimationFrame(step)}for(let i=0;i<T.length;i++){new Image().src='f'+String(i).padStart(4,'0')+'.jpg'}play()</script>`;
writeFileSync(`${OUT}/video.html`, html);
console.log('xong', frames.length, 'khung', `${OUT}/video.html`);
