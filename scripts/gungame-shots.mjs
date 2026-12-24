// Chơi thử Vua súng (VuaSung.md): vào trận, chụp HUD, hạ đủ 5 mạng để lên cấp, chụp bảng chọn súng,
// nhảy tới cấp Dao rồi thắng. Chạy: node scripts/gungame-shots.mjs <nhãn> → production/qa/evidence/gungame/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'thu1';
const dir = `production/qa/evidence/gungame/${label}`;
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
  await page.screenshot({ path: `${dir}/0_menu.png` });
  await page.click('#tab-fun'); await page.click('#gungame');
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/1_bang_vao.png` });
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.gunGame, null, { timeout: 120000 });
  await page.waitForTimeout(800);
  console.log('bảng chọn đầu trận:', await page.evaluate(() => !document.querySelector('#gg-hud .gg-picker').classList.contains('hidden')));
  await page.screenshot({ path: `${dir}/1b_chon_dau_tran.png` });
  await page.waitForTimeout(3700);
  const info = () => page.evaluate(() => { const g = window.__game, p = g.player; return { so_nguoi: g.chars.length, cap: p.gg.level, mang: p.gg.kills, cam: p.weapon.def.id, slots: Object.keys(p.slots).join(','), botSung: [...new Set(g.chars.filter((c) => c !== p).map((c) => c.weapon.def.id))].join(',') }; });
  console.log('đầu trận:', await info());
  await page.screenshot({ path: `${dir}/2_dau_tran.png` });
  const kill = (wid) => page.evaluate((wid) => {
    const g = window.__game, p = g.player;
    const v = g.chars.find((c) => c.alive && c !== p);
    v.isSpawnProtected = () => false;
    g.applyDamage(p, v, wid ? window.__W[wid] : p.weapon.def, 999, 1, 'chest', 5);
  }, wid);
  for (let i = 0; i < 5; i++) { await kill(); await page.waitForTimeout(150); }
  await page.waitForTimeout(300);
  console.log('sau 5 mạng:', await info());
  console.log('bảng chọn khi lên cấp:', await page.evaluate(() => !document.querySelector('#gg-hud .gg-picker').classList.contains('hidden')));
  await page.screenshot({ path: `${dir}/3_len_cap.png` });
  await page.waitForTimeout(3200);
  await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 20000 });
  await page.evaluate(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.isSpawnProtected = () => false; g.applyDamage(k, p, k.weapon.def, 999, 1, 'chest', 5); });
  await page.waitForTimeout(500);
  console.log('bảng chọn mở:', await page.evaluate(() => !document.querySelector('#gg-hud .gg-picker').classList.contains('hidden')));
  await page.screenshot({ path: `${dir}/3b_chet_bang_chon.png` });
  await page.keyboard.press('Digit2');
  await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 20000 });
  await page.waitForTimeout(500);
  console.log('chọn phím 2:', await info());
  // Cấp Súng lục (10 khẩu) — bảng chọn khi chết
  await page.evaluate(() => { const g = window.__game, p = g.player; p.gg.level = 5; p.gg.kills = 0; g.ggEquip(p); });
  await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 20000 });
  await page.evaluate(() => { const g = window.__game, p = g.player; const k = g.chars.find((c) => c.alive && c !== p); p.isSpawnProtected = () => false; g.applyDamage(k, p, k.weapon.def, 999, 1, 'chest', 5); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${dir}/3c_chet_bang_chon_sung_luc.png` });
  await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 20000 });
  // Nhảy tới cấp Lựu đạn, kiểm tra dao không tính
  await page.evaluate(() => { const g = window.__game, p = g.player; p.gg.level = 6; p.gg.kills = 0; g.ggEquip(p); });
  await page.waitForTimeout(300);
  await page.evaluate(() => { const g = window.__game, p = g.player; const v = g.chars.find((c) => c.alive && c !== p); v.isSpawnProtected = () => false; g.applyDamage(p, v, p.slots.knife.def, 999, 1, 'chest', 2); });
  console.log('cấp lựu, hạ bằng dao (không tính):', await info());
  await page.screenshot({ path: `${dir}/4_cap_luu.png` });
  await page.evaluate(() => { const g = window.__game, p = g.player; p.gg.level = 7; p.gg.kills = 4; g.ggEquip(p); });
  await page.waitForTimeout(300);
  console.log('cấp dao:', await info(), 'tốc độ x', await page.evaluate(() => window.__game.player.speedMul));
  await page.screenshot({ path: `${dir}/5_cap_dao.png` });
  await kill();
  await page.waitForTimeout(3000);
  console.log('trận còn chạy:', await page.evaluate(() => window.__game.running), 'tiêu đề:', await page.textContent('#end-title'), '|', await page.textContent('#end-score'));
  await page.screenshot({ path: `${dir}/6_ket_thuc.png` });
} finally {
  await browser?.close();
  await server.close();
  console.log('lỗi trang:', errors);
}
