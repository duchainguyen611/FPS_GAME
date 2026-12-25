// Ảnh Quái Trùm nhìn xuyên tường thấy người (Đại Dịch), và zombie thường cùng chỗ thì không: node scripts/boss-sight-shot.mjs
// → production/qa/evidence/job-b-2026-12-25/quai_trum_nhin_xuyen_{1,2}.png, zombie_thuong_nhin.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 500)); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, showFps: 'on' })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.evaluate(() => { const g = window.__game; g.inf.bots.update = () => {}; g.inf.rules.prepEnds !== undefined && (g.inf.rules.prepEnds = 0); });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
const pose = (boss, x, z, tx, tz) => page.evaluate(([boss, x, z, tx, tz]) => {
  const g = window.__game, p = g.player, m = g.inf;
  for (const s of m.rules.all()) { s.role = 'human'; s.boss = false; s.hero = null; s.turnUntil = 0; const c = g.chars.find((q) => q.id === s.id); c.team = 'blue'; c.alive = true; c.health = 100; }
  const s = m.slot(p); s.role = 'zombie'; s.boss = boss; s.cls = boss ? 'boss' : 'mutant'; s.turnUntil = 0; p.team = 'orange'; p.health = 9000; p.pos.set(x, 0, z); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.yaw = Math.atan2(-(tx - x), -(tz - z)); p.pitch = 0;
  const h = g.chars.find((c) => c !== p); const hs = m.slot(h); hs.role = 'hero'; hs.hero = 'guardian';
}, [boss, x, z, tx, tz]);
for (const [n, boss, ...v] of [['quai_trum_nhin_xuyen_1', true, 0, -31, 0, 0], ['quai_trum_nhin_xuyen_2', true, -20, 9, 20, 9], ['zombie_thuong_nhin', false, 0, -31, 0, 0]]) { await pose(boss, ...v); await page.waitForTimeout(1500); await page.screenshot({ path: `${dir}/${n}.png` }); }
console.log('xong'); await browser.close(); await server.close();
