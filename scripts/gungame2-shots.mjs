// Chơi thử Vua súng bản 2: trả thù, chuỗi 3 mạng, cấp Dao + mạng quyết định, phút cuối, đấu dao khi hòa.
// Chạy: node scripts/gungame2-shots.mjs <nhãn> → production/qa/evidence/gungame2/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'thu1';
const dir = `production/qa/evidence/gungame2/${label}`;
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
  await page.click('#tab-fun'); await page.click('#gungame');
  await page.waitForTimeout(300);
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.gunGame && window.__game.match.phase === 'live', null, { timeout: 120000 });
  await page.waitForTimeout(800);
  // Người chơi bất tử trong kịch bản để bot không làm lệch số
  await page.evaluate(() => { const p = window.__game.player; p.isSpawnProtected = () => true; });
  const msg = () => page.evaluate(() => document.getElementById('message')?.innerText.replace(/\n/g, ' · ') ?? '');
  const hit = (attIsPlayer, pick) => page.evaluate(([attIsPlayer, pick]) => {
    const g = window.__game, p = g.player;
    const o = pick === 'killer' ? g.chars.find((c) => c.id === p.ggLastKiller) : g.chars.find((c) => c.alive && c !== p);
    o.isSpawnProtected = () => false;
    if (attIsPlayer) g.applyDamage(p, o, p.weapon.def, 999, 1, 'chest', 5);
    return o.name;
  }, [attIsPlayer, pick]);
  // 1. Trả thù: một bot "giết" người chơi (ghi tay), rồi người chơi hạ đúng bot đó
  const killer = await page.evaluate(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.ggLastKiller = k.id; p.health = 40; return k.name; });
  await page.waitForFunction((n) => window.__game.chars.find((c) => c.name === n).alive, killer, { timeout: 20000 });
  await hit(true, 'killer');
  await page.waitForTimeout(200);
  console.log('trả thù: máu', await page.evaluate(() => window.__game.player.health), '|', await msg());
  await page.screenshot({ path: `${dir}/1_tra_thu.png` });
  // 2. Chuỗi 3 mạng
  await hit(true); await hit(true);
  await page.waitForTimeout(200);
  console.log('chuỗi:', await page.evaluate(() => ({ streak: window.__game.player.ggStreak, speed: window.__game.player.speedMul })), '|', await msg());
  await page.screenshot({ path: `${dir}/2_chuoi.png` });
  // 3. Bot lên cấp Dao + mạng quyết định
  await page.evaluate(() => { const g = window.__game, p = g.player; const b = g.chars.find((c) => c !== p && c.alive); b.gg.level = 6; b.gg.kills = 4; g.ggEquip(b); b.isSpawnProtected = () => false;
    const v = g.chars.find((c) => c !== p && c !== b && c.alive); v.isSpawnProtected = () => false; g.applyDamage(b, v, b.weapon.def, 999, 1, 'chest', 5); window.__b = b; });
  await page.waitForTimeout(250);
  console.log('cấp dao:', await msg());
  await page.screenshot({ path: `${dir}/3_canh_bao_dao.png` });
  await page.evaluate(() => { const g = window.__game, p = g.player, b = window.__b; b.gg.kills = 3; const v = g.chars.find((c) => c !== p && c !== b && c.alive); v.isSpawnProtected = () => false; g.applyDamage(b, v, b.slots.knife.def, 999, 1, 'chest', 1); });
  await page.waitForTimeout(250);
  console.log('mạng quyết định:', await msg());
  await page.screenshot({ path: `${dir}/4_mang_quyet_dinh.png` });
  // 4. Phút cuối
  await page.evaluate(() => { window.__game.match.timeLeft = 121; });
  await page.waitForTimeout(1500);
  console.log('phút cuối:', await msg());
  await page.screenshot({ path: `${dir}/5_phut_cuoi.png` });
  // 5. Đấu dao: người chơi và bot b bằng nhau, hết giờ
  await page.evaluate(() => { const g = window.__game, p = g.player, b = window.__b; for (const c of g.chars) { c.gg.level = 2; c.gg.kills = 0; } p.gg.level = b.gg.level = 7; p.gg.kills = b.gg.kills = 2; g.match.timeLeft = 0.2; });
  await page.waitForTimeout(1200);
  console.log('đấu dao:', await msg(), '| còn sống:', await page.evaluate(() => window.__game.chars.filter((c) => c.alive).map((c) => c.name + ':' + c.weapon.def.id).join(', ')), '| trận:', await page.evaluate(() => window.__game.match.phase));
  await page.screenshot({ path: `${dir}/6_dau_dao.png` });
  await page.evaluate(() => { const g = window.__game, p = g.player, b = window.__b; b.isSpawnProtected = () => false; g.applyDamage(p, b, p.slots.knife.def, 999, 1, 'chest', 1); });
  await page.waitForTimeout(3000);
  console.log('kết thúc:', await page.textContent('#end-title'), '|', await page.textContent('#end-score'));
  await page.screenshot({ path: `${dir}/7_ket_thuc.png` });
} finally {
  await browser?.close();
  await server.close();
  console.log('lỗi trang:', errors);
}
