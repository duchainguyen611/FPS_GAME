// Chụp lựu mồi: cầm trên tay (góc nhìn thứ nhất), nằm trên đất, chấm giả trên radar của đối phương.
// Chạy: node scripts/decoy-shots.mjs [map=hue] → production/qa/evidence/decoy/*.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/decoy';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  // 1. Cầm lựu mồi
  await page.evaluate(async () => {
    const g = window.__game, me = g.player;
    me.grenades = ['luuMoi']; me.refreshGrenadeSlot('luuMoi'); me.switchTo('grenade', g.time);
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/hand.png` });
  // 2. Đứng yên, nhìn xuống, ném nhẹ ra trước mặt: quả lựu nằm trên đất
  await page.evaluate(() => { const g = window.__game, me = g.player; g.bots.forEach((b) => { b.c.alive = false; }); me.pitch = -0.55; g.throwFor(me, 0.25); });
  await page.waitForTimeout(3500);
  const st = await page.evaluate(() => { const g = window.__game; return { decoys: g.grenades.decoys.map((d) => ({ gun: d.gun, shot: +(g.time - d.lastShot).toFixed(2) })), proj: g.grenades.projectiles.length }; });
  console.log('sau khi ném', JSON.stringify(st));
  await page.screenshot({ path: `${dir}/ground.png` });
  // 3. Radar phía đối phương: cho một kẻ địch ném lựu mồi cách mình ~15 m
  const r = await page.evaluate(() => {
    const g = window.__game, me = g.player;
    const foe = g.chars.find((c) => c.team !== me.team);
    foe.alive = true; foe.grenades = ['luuMoi']; foe.refreshGrenadeSlot('luuMoi'); foe.switchTo('grenade', g.time);
    foe.pos.set(me.pos.x + 12, me.pos.y, me.pos.z + 9); foe.yaw = me.yaw; foe.pitch = -0.4;
    foe.drawEnd = 0;
    g.throwFor(foe, 0.2);
    return { foe: foe.name, gun: foe.slots.primary?.def.id ?? foe.slots.secondary?.def.id };
  });
  await page.waitForTimeout(3000);
  // Kẻ địch ra khỏi tầm (ẩn chấm thật) để chỉ còn chấm giả
  const st2 = await page.evaluate(() => { const g = window.__game, me = g.player; const foe = g.chars.find((c) => c.team !== me.team); foe.pos.set(foe.pos.x + 60, foe.pos.y, foe.pos.z); g.spotted[me.team].clear(); return g.grenades.decoys.map((d) => ({ owner: d.owner.name, gun: d.gun, shot: +(g.time - d.lastShot).toFixed(2) })); });
  console.log('địch ném', JSON.stringify(r), JSON.stringify(st2));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/radar.png` });
} finally { await browser.close(); await server.close(); }
