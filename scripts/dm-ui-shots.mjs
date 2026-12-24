// Chụp bảng chọn độ khó Tử chiến và thẻ đếm hạ gục sau khi chết.
// Chạy: node scripts/dm-ui-shots.mjs <nhãn>  → production/qa/evidence/dm-ui/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'truoc';
const dir = `production/qa/evidence/dm-ui/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* tiếp */ }
}
let errors = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { errors++; console.warn('pageerror:', e.message); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#deathmatch');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/chon_do_kho.png` });
  if (process.argv.includes('--play')) {
    await page.click('#dm-start');
    await page.waitForFunction(() => window.__game.running && window.__game.deathmatch, null, { timeout: 120000 });
    await page.waitForTimeout(2500);
    const start = await page.evaluate(() => { const g = window.__game, p = g.player; return { chinh: p.slots.primary?.def.id ?? 'không', phu: p.slots.secondary?.def.id, botCoSungChinh: g.chars.filter((c) => c !== p && c.slots.primary).length + '/' + (g.chars.length - 1) }; });
    console.log('lúc vào:', JSON.stringify(start));
    await page.evaluate(() => { const g = window.__game; console.log(g.buy(g.player, 'awp', true), g.buy(g.player, 'deagle', true)); });
    const voice = await page.evaluate(async () => { const r = await fetch(new URL('../assets/audio/announcer/monster_kill.wav', location.href)); return r.status + ' ' + r.headers.get('content-type'); });
    console.log('file giọng:', voice);
    const kill = () => page.evaluate(() => {
      const g = window.__game, p = g.player;
      const v = g.chars.find((c) => c.alive && c !== p);
      v.isSpawnProtected = () => false;
      g.applyDamage(p, v, p.weapon.def, 999, 1, 'chest', 5);
    });
    await kill(); await page.waitForTimeout(200); await kill(); await page.waitForTimeout(200); await kill();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/ha_3_mang.png` });
    const before = await page.evaluate(() => window.__game.player.roundKills);
    // Người chơi chết rồi chờ hồi sinh
    await page.evaluate(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.isSpawnProtected = () => false; g.applyDamage(k, p, k.weapon.def, 999, 1, 'chest', 5); });
    await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 20000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${dir}/sau_hoi_sinh.png` });
    const after = await page.evaluate(() => window.__game.player.roundKills);
    console.log('sau hồi sinh súng:', await page.evaluate(() => { const p = window.__game.player; return (p.slots.primary?.def.id ?? 'không') + ' + ' + p.slots.secondary?.def.id + ', đang cầm ' + p.current; }));
    console.log(`số hạ trước khi chết ${before}, sau hồi sinh ${after}`);
  }
} finally { await browser.close(); await server.close(); console.log('lỗi trang:', errors); }
