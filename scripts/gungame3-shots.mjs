// Chơi thử Vua súng bản 3: 5 sự kiện đặc biệt, khắc tinh, huy hiệu, chiếu chậm cú hạ cuối, danh hiệu.
// Chạy: node scripts/gungame3-shots.mjs <nhãn> → production/qa/evidence/gungame3/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const label = process.argv[2] ?? 'thu1';
const dir = `production/qa/evidence/gungame3/${label}`;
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
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__game.player.isSpawnProtected = () => true; });
  // 1. Sự kiện: ép kế hoạch rồi tua đồng hồ
  for (const [i, ev] of [['0', 'low_gravity'], ['0', 'headshot_only'], ['0', 'speed'], ['0', 'lifesteal'], ['0', 'reveal']]) {
    const r = await page.evaluate(async (ev) => {
      const g = window.__game, p = g.player;
      g.ggEventPlan = [ev, 'speed'];
      g.ggEventNow = null;
      g.match.timeLeft = 600 - 177;   // 3 giây trước 3:00
      await new Promise((r) => setTimeout(r, 400));
      const warn = document.querySelector('#hud')?.innerText.includes('SỰ KIỆN');
      g.match.timeLeft = 600 - 181;
      await new Promise((r) => setTimeout(r, 300));
      const o = g.chars.find((c) => c.alive && c !== p);
      o.isSpawnProtected = () => false;
      const hp0 = o.health; p.health = 50;
      g.applyDamage(p, o, p.weapon.def, 20, 1, 'chest', 5);
      const bodyHit = hp0 - o.health;
      const marks = document.querySelectorAll('#gg-hud .gg-mark:not([style*="none"])').length;
      return { ev, now: g.ggEventNow, bao_truoc: warn, toc_do: p.speedMul, trong_luc: p.gravityMul, ban_than_mat_mau: bodyHit, mau_nguoi_choi: Math.round(p.health), dau_lo_dien: marks, dong_su_kien: document.querySelector('#gg-hud .gg-event').textContent };
    }, ev);
    console.log(r);
    await page.screenshot({ path: `${dir}/1_su_kien_${ev}.png` });
  }
  await page.evaluate(() => { const g = window.__game; g.ggEventPlan = ['speed', 'reveal']; g.match.timeLeft = 500; });
  await page.waitForTimeout(300);
  // 2. Khắc tinh: một bot hạ người chơi 3 lần liên tiếp (ghi qua ggNemesisTrack), rồi người chơi hạ nó
  const nem = await page.evaluate(() => { const g = window.__game, p = g.player; const b = g.chars.find((c) => c.alive && c !== p); for (let i = 0; i < 3; i++) g.ggNemesisTrack(b, p); window.__nem = b; return { ten: b.name, ...g.ggNemesis }; });
  console.log('khắc tinh:', nem);
  // Thử nhiều hướng quanh người chơi tới khi chữ "Khắc tinh" hiện trên màn hình (khắc tinh trong tầm nhìn)
  let shown = false;
  for (let k = 0; k < 16 && !shown; k++) {
    await page.evaluate((k) => { const g = window.__game, p = g.player, b = window.__nem; const a = p.yaw + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.25;
      b.pos.set(p.pos.x - Math.sin(a) * 7, p.pos.y, p.pos.z - Math.cos(a) * 7); b.prevPos.copy(b.pos); b.vel.set(0, 0, 0); }, k);
    await page.waitForTimeout(250);
    shown = await page.evaluate(() => [...document.querySelectorAll('#gg-hud .gg-mark.nemesis')].some((e) => e.style.display !== 'none'));
  }
  console.log('chữ khắc tinh hiện:', shown);
  await page.screenshot({ path: `${dir}/2_khac_tinh.png` });
  console.log('trước khi hạ khắc tinh:', await page.evaluate(() => { const g = window.__game, p = g.player, b = window.__nem; return { b_song: b.alive, p_song: p.alive, cam: p.weapon.def.id, cap: p.gg.level, phase: g.match.phase }; }));
  await page.evaluate(() => { const g = window.__game, p = g.player, b = window.__nem; b.isSpawnProtected = () => false; p.onGround = false; g.applyDamage(p, b, p.weapon.def, 999, 1, 'head', 5, false, true); window.__bAlive = b.alive; });
  console.log('khắc tinh còn sống sau phát bắn:', await page.evaluate(() => window.__bAlive));
  await page.waitForTimeout(300);
  console.log('huy hiệu:', await page.evaluate(() => [...document.querySelectorAll('#gg-hud .gg-badge')].map((e) => e.textContent)));
  await page.screenshot({ path: `${dir}/3_huy_hieu.png` });
  // 3. Cú hạ cuối chiếu chậm + danh hiệu
  await page.evaluate(() => { const g = window.__game, p = g.player; p.gg.level = 7; p.gg.kills = 4; g.ggEquip(p);
    const o = g.chars.find((c) => c.alive && c !== p); o.isSpawnProtected = () => false; g.applyDamage(p, o, p.slots.knife.def, 999, 1, 'chest', 1); });
  await page.waitForTimeout(500);
  console.log('chiếu chậm:', await page.evaluate(() => ({ timeScale: window.__game.timeScale, running: window.__game.running })));
  await page.screenshot({ path: `${dir}/4_cu_ha_cuoi.png` });
  await page.waitForTimeout(3000);
  console.log('kết thúc:', await page.textContent('#end-title'), '|', await page.evaluate(() => document.getElementById('end-rounds').innerText.replace(/\n/g, ' · ')));
  await page.screenshot({ path: `${dir}/5_danh_hieu.png` });
} finally {
  await browser?.close();
  await server.close();
  console.log('lỗi trang:', errors);
}
