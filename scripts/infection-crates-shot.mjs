// Đại Dịch: hòm đạn trên bản đồ nhỏ / bản đồ lớn và câu bộ đàm "đi nhặt băng đạn", trong game thật có vẽ hình.
// Chạy: node scripts/infection-crates-shot.mjs → production/qa/evidence/infection/hom_dan_*.png; in ra số hòm vẽ cho từng vai.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/infection';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 400)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.rules.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
await page.evaluate(() => {
  const g = window.__game, m = g.inf, r = m.rules, p = g.player, s = r.get(p.id);
  m.bots.update = () => {};   // đứng yên cho dễ chụp
  s.role = 'human'; s.boss = false; s.hero = null; s.turnUntil = 0; s.offer = false; p.team = 'blue'; p.alive = true; p.health = 100;
  r.timeLeft = 180 - 24.9;   // sắp tới đợt hòm đầu tiên
});
await page.waitForFunction(() => window.__game.inf.rules.supplies.length > 0);
const count = () => page.evaluate(() => window.__game.inf.cratesFor(window.__game.player).length);
console.log('người thường, số hòm trên bản đồ nhỏ:', await count(), '/', await page.evaluate(() => window.__game.inf.rules.supplies.length));
await page.waitForTimeout(6500);   // hết thông báo và khoảng cách bộ đàm
await page.evaluate(() => { const g = window.__game, [a, b] = g.chars.filter((c) => c !== g.player && g.inf.isHuman(c) && c.alive); g.inf.bots.onFetch(a, b); });
await page.waitForTimeout(3900);
console.log('bộ đàm:', await page.evaluate(() => document.querySelector('#radio')?.innerText));
await page.screenshot({ path: `${dir}/hom_dan_ban_do_nho.png` });
const box = await page.locator('#radar').boundingBox();
await page.screenshot({ path: `${dir}/hom_dan_ban_do_nho_gan.png`, clip: box });
await page.keyboard.down('KeyM'); await page.waitForTimeout(500);
await page.screenshot({ path: `${dir}/hom_dan_ban_do_lon.png` });
await page.keyboard.up('KeyM');
await page.evaluate(() => { const g = window.__game; g.inf.rules.get(g.player.id).role = 'hero'; g.inf.rules.get(g.player.id).hero = 'blade'; });
console.log('Hero:', await count());
await page.evaluate(() => { const g = window.__game, s = g.inf.rules.get(g.player.id); s.role = 'zombie'; s.hero = null; });
console.log('quái vật:', await count());
await browser.close(); await server.close();
