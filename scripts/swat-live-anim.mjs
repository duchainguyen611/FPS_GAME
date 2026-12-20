// Trận thật (bot tự chơi): ghi lại clip đang chạy trên 5 đặc nhiệm theo trạng thái (đi/chạy/nhảy/nạp/gỡ bom/bắn).
// Chạy: node scripts/swat-live-anim.mjs [giây=150] → in bảng tổng hợp, ảnh cận tay cầm vào police-swat/codex-check/live/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const secs = +(process.argv[2] ?? 150);
const dir = `production/qa/evidence/police-swat/${process.argv[3] ?? 'codex-check'}/live`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game; window.__log = {};
    const p = g.player; p.health = 1e9;           // người chơi không chết, đứng yên để bot tự đánh
    setInterval(() => {
      p.health = 1e9;
      for (const c of g.chars) {
        if (c === p || c.side !== 'defend' || !c.alive) continue;
        const m = g.models.get(c.id); const mx = m?.mixer; if (!mx) continue;
        const sp = Math.hypot(c.vel.x, c.vel.z);
        const st = c.action?.kind === 'defuse' ? 'gobom' : !c.onGround ? 'nhay' : c.isReloading(g.time) ? 'nap' : g.time - c.lastShotTime < 0.15 ? 'ban' : c.crouchAmt > 0.5 ? 'ngoi' : sp < 0.3 ? 'dung' : (c.walking || sp < 3) ? 'di' : 'chay';
        const clips = mx._actions.filter((a) => a.isRunning() && a.getEffectiveWeight() > 0.3).map((a) => a.getClip().name).sort().join('+');
        const L = (window.__log[st] ??= {}); L[clips] = (L[clips] ?? 0) + 1;
      }
    }, 100);
  });
  const t0 = Date.now(); let shot = 0;
  while (Date.now() - t0 < secs * 1000) {
    await page.waitForTimeout(15000);
    // ảnh cận tay cầm của 1 đặc nhiệm đang sống: đặt camera người chơi trước mặt 1,6 m
    const ok = await page.evaluate((k) => {
      const g = window.__game, p = g.player;
      const cs = g.chars.filter((c) => c !== p && c.side === 'defend' && c.alive);
      const c = cs[k % Math.max(1, cs.length)]; if (!c) return false;
      const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw);
      p.pos.set(c.pos.x + fx * 1.4 + sx * 0.5, c.pos.y, c.pos.z + fz * 1.4 + sz * 0.5); p.prevPos.copy(p.pos);
      const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = -0.15;
      return true;
    }, shot);
    if (ok) { await page.waitForTimeout(60); await page.screenshot({ path: `${dir}/tay_${shot}.png` }); shot++; }
  }
  const log = await page.evaluate(() => window.__log);
  for (const [st, m] of Object.entries(log)) console.log(st.padEnd(6), Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k || '(không clip)'}×${n}`).join('  '));
  console.log('console errors', errs.length, JSON.stringify(errs.slice(0, 5)));
} finally { await browser.close(); await server.close(); }
