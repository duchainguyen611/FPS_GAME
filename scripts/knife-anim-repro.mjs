// Tái hiện lỗi dao: ghi clip thân trên của bot cầm dao theo trạng thái (có chém gần đây hay không).
// Chạy: node scripts/knife-anim-repro.mjs [giây=40] [thư mục ảnh]
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const secs = +(process.argv[2] ?? 40);
const dir = process.argv[3];
if (dir) mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.__game; window.__log = {};
    const p = g.player; p.health = 1e9;
    setInterval(() => {
      p.health = 1e9;
      for (const c of g.chars) {
        if (c === p || !c.alive) continue;
        if (c.weapon.def.id !== 'dao') c.switchTo('knife', g.time);
        const m = g.models.get(c.id); const mx = m?.mixer; if (!mx) continue;
        const sp = Math.hypot(c.vel.x, c.vel.z);
        const st = (g.time - c.lastShotTime < 0.5 ? 'chem_' : '') + (sp < 0.3 ? 'dung' : sp < 3 ? 'di' : 'chay');
        const up = m.up?.getClip().name ?? '-';
        const L = (window.__log[st] ??= {}); L[up] = (L[up] ?? 0) + 1;
      }
    }, 100);
  });
  const t0 = Date.now(); const want = new Set(['di', 'chay', 'chem']);
  while (Date.now() - t0 < secs * 1000) {
    await page.waitForTimeout(250);
    if (!dir || !want.size) continue;
    // Đặt camera người chơi trước mặt 1 bot cầm dao đang ở trạng thái còn thiếu ảnh, chụp ngay
    const got = await page.evaluate((ws) => {
      const g = window.__game, p = g.player;
      for (const c of g.chars) {
        if (c === p || !c.alive || c.weapon.def.id !== 'dao') continue;
        const sp = Math.hypot(c.vel.x, c.vel.z);
        const st = g.time - c.lastShotTime < 0.3 ? 'chem' : sp > 3.5 ? 'chay' : sp > 0.8 ? 'di' : '';
        if (!ws.includes(st)) continue;
        const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw);
        p.pos.set(c.pos.x + fx * 2.2 + sx * 1.6, c.pos.y, c.pos.z + fz * 2.2 + sz * 1.6); p.prevPos.copy(p.pos);
        const dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = -0.2;
        return st + ' ' + (g.models.get(c.id).up?.getClip().name ?? '-');
      }
      return null;
    }, [...want]);
    if (!got) continue;
    await page.waitForTimeout(40);
    const [st, clip] = got.split(' ');
    await page.screenshot({ path: `${dir}/${st}_${clip}.png` });
    console.log('ảnh', st, clip);
    want.delete(st);
  }
  const log = await page.evaluate(() => window.__log);
  for (const [st, m] of Object.entries(log)) console.log(st.padEnd(10), Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}×${n}`).join('  '));
} finally { await browser.close(); await server.close(); }
