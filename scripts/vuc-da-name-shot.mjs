/** Chụp tên đồng đội trên đầu ở Vực Đá: gần / xa, đứng / ngồi, và đo khe hở tới đỉnh đầu: node scripts/vuc-da-name-shot.mjs [thư mục ra] */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/vuc-da'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'vucda'}` }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); let errs = 0;
p.on('pageerror', (e) => { errs++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
for (const [name, crouch] of [['dung', 0], ['ngoi', 1]]) {
  // Bốn đồng đội đứng yên cách 2, 5, 10, 18 m; người chơi nhìn thẳng vào sân
  await p.evaluate((k) => {
    const g = window.__game, me = g.player, m = g.vuc; g.paused = false; g.input.locked = true; clearInterval(window.__hold);
    m.bots.update = () => {}; window.__hold = setInterval(() => { let i = 0; const D = [2, 5, 10, 18], X = [-1, 0.6, -2.4, 5]; for (const c of g.chars) { if (c === me) { c.pos.set(0, 0, 150); c.yaw = 0; c.pitch = 0; continue; } c.pos.set(X[i], 0, 150 - D[i]); c.vel.set(0, 0, 0); c.crouchAmt = k; c.wantCrouch = !!k; if (c.cmd) c.cmd.crouch = !!k; i++; } }, 5);
  }, crouch);
  await p.waitForTimeout(1500); await p.screenshot({ path: `${dir}/ten_dong_doi_${name}.png` });
  console.log(name, JSON.stringify(await p.evaluate(() => {
    const g = window.__game, cam = g.camera, els = [...document.querySelectorAll('.vd-marks .name')].filter((e) => e.style.display !== 'none');
    return els.map((e) => { const r = e.getBoundingClientRect(), c = g.chars.find((o) => o.name === e.textContent); const v = c.pos.clone(), top = c.pos.clone(); top.y += 1.86 - 0.38 * c.crouchAmt; const q = top.clone().project(cam); return { ten: c.name, cach: +v.distanceTo(g.player.pos).toFixed(1), ngoi: +c.crouchAmt.toFixed(2), khe_px: +(((1 - q.y) / 2) * innerHeight - r.bottom).toFixed(1) }; });
  })));
}
console.log('lỗi trang', errs); await b.close(); await server.close();
