/**
 * Chụp thùng đạn, kho súng, quái trên bản đồ nhỏ và bản đồ lớn của Vực Đá (production/qa/evidence/vuc-da).
 *   URL=http://localhost:5317/ node scripts/vuc-da-radar-shot.mjs [rộng] [cao]
 */
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuc-da', W = +(process.argv[2] ?? 1280), H = +(process.argv[3] ?? 720);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(90000); let errs = 0;
p.on('pageerror', (e) => { errs++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(process.env.URL + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(4000); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
const shot = (n) => p.screenshot({ path: `${dir}/${n}_${W}.png` });
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); });
await p.keyboard.press('KeyB'); await p.waitForTimeout(500); await shot('kho_nhom');
const names = await p.evaluate(() => [...document.querySelectorAll('.vd-panel .guns span')].map((e) => e.textContent)); console.log('nhóm:', names.join(', '));
for (let n = 1; n <= names.length; n++) { await p.keyboard.press(`Digit${n}`); await p.waitForTimeout(250); console.log(' ', names[n - 1], await p.evaluate(() => [...document.querySelectorAll('.vd-panel .guns button')].map((e) => e.querySelector('span').textContent + (e.querySelector('img') ? '' : ' (THIẾU ẢNH)')).join(', '))); if (n === 5) await shot('kho_sung_may'); if (n === 6) await shot('kho_sung_luc'); await p.keyboard.press('KeyB'); await p.waitForTimeout(150); }
await p.keyboard.press('KeyB'); await p.waitForTimeout(200);
for (const s of [1, 2, 3, 4, 5]) {
  await p.evaluate((s) => { const g = window.__game, m = g.vuc; m.attempt = 0; m.phase = 'wave'; m.enterStage(s, true); m.startWave(0); }, s);
  await p.waitForFunction(() => window.__game.vuc.mobs.list.length >= 4); await p.evaluate(() => { window.__game.player.slots.primary.reserve = 5; }); await p.waitForTimeout(900);
  await shot(`dan_radar_ai${s}`);
}
await p.keyboard.down('KeyM'); await p.waitForTimeout(500); await shot('ban_do_lon'); await p.keyboard.up('KeyM');
console.log('lỗi trang', errs); await b.close();
