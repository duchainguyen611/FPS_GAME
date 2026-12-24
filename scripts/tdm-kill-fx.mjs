// Đấu đội: hạ địch có hiện biểu tượng, có tiếng và giọng xướng chuỗi không. Chạy: node scripts/tdm-kill-fx.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'on', music: 'off', ambient: 'off', volume: 0.5 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#teamdeathmatch'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live');
await page.evaluate(() => {
  const g = window.__game; g.bots.length = 0; window.__fx = { kill: [], voice: [], sting: 0 };
  const k = g.audio.killSound, v = g.audio.playAnnouncer, s = g.audio.streakSting;
  g.audio.killSound = function (...a) { window.__fx.kill.push(a); return k.apply(this, a); };
  g.audio.streakSting = function (...a) { window.__fx.sting++; return s.apply(this, a); };
  g.audio.playAnnouncer = async function (f) { const r = await v.call(this, f); window.__fx.voice.push(`${String(f).split('/').pop()}=${r}`); return r; };
});
for (let i = 0; i < 3; i++) {
  await page.evaluate((i) => { const g = window.__game, p = g.player, v = g.chars.find((c) => c.team !== p.team && c.alive); v.spawnProtectedUntil = 0; g.applyDamage(p, v, p.weapon.def, 999, 1, i === 2 ? 'head' : 'chest', 5); }, i);
  await page.waitForTimeout(350);
  if (i === 2) await page.screenshot({ path: 'production/qa/evidence/tdm/13_bieu_tuong_ha_guc.png' });
  await page.waitForTimeout(900);
}
await page.waitForTimeout(800);
const fx = await page.evaluate(() => window.__fx);
ok(fx.kill.length === 3 && fx.kill[2][0] === 3, `tiếng hạ gục: ${JSON.stringify(fx.kill)}`);
ok(fx.voice.length >= 2 && fx.voice.every((x) => x.endsWith('=true')), `giọng xướng chuỗi đã phát: ${fx.voice}`);
console.log(fails ? `CÓ ${fails} MỤC HỎNG` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close();
