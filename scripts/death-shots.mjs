// Chụp hoạt ảnh nhân vật ngã xuống (chết) theo từng khoảnh khắc, nhìn ngang và nhìn chéo.
// Chạy: node scripts/death-shots.mjs <nhãn>  → production/qa/evidence/death/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'truoc';
const DIST = +(process.argv.find((x) => x.startsWith('--d='))?.slice(4) ?? 4.2);   // khoảng cách máy quay (m)
const dir = `production/qa/evidence/death/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const view of ['ngang', 'cheo', 'sau']) {
    await page.evaluate(([view, dist]) => {
      const g = window.__game, p = g.player;
      const v = g.chars.find((c) => c !== p && c.alive && c.team !== p.team) ?? g.chars.find((c) => c !== p && c.alive);
      window.__victim = v;
      // Chỗ trống giữa công viên Huế
      const at = { x: 0, z: 34 };
      v.pos.set(at.x, 0, at.z); v.prevPos.copy(v.pos); v.vel.set(0, 0, 0);
      v.yaw = 0;
      const a = view === 'ngang' ? Math.PI / 2 : view === 'cheo' ? Math.PI / 4 : 0;
      const d = dist;
      p.pos.set(at.x + Math.sin(a) * d, 0, at.z + Math.cos(a) * d); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
      p.yaw = Math.atan2(Math.sin(a), Math.cos(a));
      p.pitch = d < 3 ? -0.55 : -0.28;
      g.match.timeLeft = Math.max(g.match.timeLeft, 20);
    }, [view, DIST]);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/${view}_0_dung.png` });
    await page.evaluate(() => {
      const g = window.__game, v = window.__victim;
      g.applyDamage(g.player, v, g.player.weapon.def, 999, 1, 'chest', 3);
    });
    for (const ms of [150, 300, 500, 800, 1300, 2500]) {
      await page.waitForTimeout(ms === 150 ? 150 : ms - [150, 300, 500, 800, 1300, 2500][[150, 300, 500, 800, 1300, 2500].indexOf(ms) - 1]);
      await page.screenshot({ path: `${dir}/${view}_${ms}ms.png` });
    }
    // hồi sinh nạn nhân cho góc chụp sau
    await page.evaluate(() => { const v = window.__victim; v.alive = true; v.health = 100; });
    await page.waitForTimeout(300);
  }
} finally {
  await browser.close();
  await server.close();
}
console.log('Đã chụp vào', dir);
