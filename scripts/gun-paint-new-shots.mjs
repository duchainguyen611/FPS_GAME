// Chụp icon màu của Sấm Sét, Voi Rừng, Bò Tót (bảng chọn súng Vua súng) và súng cầm tay.
// Chạy: node scripts/gun-paint-new-shots.mjs <nhãn> → production/qa/evidence/gun-paint-new/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'thu1';
const dir = `production/qa/evidence/gun-paint-new/${label}`;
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
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#gungame'); await page.waitForTimeout(300); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 120000 });
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const p = window.__game.player; p.isSpawnProtected = () => true; });
  for (const [lv, name, ids] of [[0, 'mg', ['m249', 'negev']], [3, 'shotgun', ['mag7']]]) {
    await page.evaluate((lv) => { const g = window.__game, p = g.player; p.gg.level = lv; p.gg.kills = 4; g.ggEquip(p);
      const v = g.chars.find((c) => c.alive && c !== p); v.isSpawnProtected = () => false; g.applyDamage(p, v, p.weapon.def, 999, 1, 'chest', 5); }, lv);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${dir}/bang_chon_${name}.png` });
    for (const id of ids) {
      await page.keyboard.press(`Digit${name === 'mg' ? ids.indexOf(id) + 1 : 3}`);
      await page.evaluate((id) => { const g = window.__game, p = g.player; p.ggPick[p.gg.level] = id; g.ggEquip(p); }, id);
      await page.waitForTimeout(900);
      await page.screenshot({ path: `${dir}/cam_${id}.png` });
    }
  }
} finally { await browser?.close(); await server.close(); }
