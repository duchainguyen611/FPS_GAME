// Vua súng, cấp Lựu đạn: đứng áp tường ném thẳng vào tường và ném lên cao → lựu phải rơi xuống mặt phẳng rồi mới nổ.
// Chạy: node scripts/gungame-nade-wall.mjs → production/qa/evidence/gungame-nade-wall/*.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/gungame-nade-wall';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* tiếp */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 90000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
  await page.click('#tab-fun'); await page.click('#gungame');
  await page.waitForTimeout(300);
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 90000 });
  const out = await page.evaluate(async () => {
    const g = window.__game, p = g.player, V = p.pos.constructor;
    for (const c of g.chars) if (c !== p) { c.alive = false; c.deathTime = 1e9; }
    p.health = 1e6; p.gg.level = 6; p.gg.kills = 0; g.ggEquip(p);
    // Mặt tường cao ≥ 4 m gần người chơi, có chỗ đứng áp sát
    const spots = [];
    for (const b of g.boxes) {
      if (b.noShot || b.ramp || b.minY > p.pos.y + 0.1 || b.maxY < p.pos.y + 4 || b.maxX - b.minX < 2) continue;
      const x = (b.minX + b.maxX) / 2, z = b.maxZ + 0.36;
      if (g.nav.isFree(x, z + 0.3, p.pos.y)) spots.push({ x, z, d: Math.hypot(x - p.pos.x, z - p.pos.z) });
    }
    spots.sort((a, b) => a.d - b.d);
    const y = p.pos.y, rows = [];
    const orig = g.grenades.ev.detonate; let boom = null;
    g.grenades.ev.detonate = (t, pos, o, f) => { boom = { y: pos.y, z: pos.z, x: pos.x }; orig(t, pos, o, f); };
    for (const s of spots.slice(0, 4)) for (const pitch of [0, 1.0]) {
      p.pos.set(s.x, y, s.z); p.vel.set(0, 0, 0); p.yaw = 0; p.pitch = pitch;
      p.grenades = ['luuNo']; p.refreshGrenadeSlot('luuNo'); p.switchTo('grenade', g.time);
      boom = null; const t0 = g.time; g.throwFor(p, 1);
      const q = g.grenades.projectiles.at(-1);
      while (!boom && g.time - t0 < 8) await new Promise((r) => setTimeout(r, 15));
      rows.push({ pitch, giay: +(g.time - t0).toFixed(2), da_cham_dat: q.grounded, no_cao_m: boom && +(boom.y - y).toFixed(2), cach_tuong_m: boom && +(boom.z - s.z + 0.36).toFixed(2) });
    }
    return { map: g.map.id, spots: spots.length, rows };
  });
  console.log(out.map, 'chỗ đứng:', out.spots); console.table(out.rows);
  await page.screenshot({ path: `${dir}/sau_khi_nem.png` });
} finally { await browser?.close(); await server.close(); }
