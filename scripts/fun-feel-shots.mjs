// Kiểm tra mục "không dễ chán" (2026-12-19): tính cách bot trên bảng điểm, dấu trúng/hạ gục, chiếu chậm pha cuối vòng.
// Chạy: node scripts/fun-feel-shots.mjs  → production/qa/evidence/fun-feel/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const dir = 'production/qa/evidence/fun-feel';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
let errors = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { errors++; console.warn('pageerror:', e.message); });
  await page.addInitScript(() => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const personas = await page.evaluate(() => window.__game.chars.map((c) => `${c.team}:${c.name}=${c.persona || '(người)'}`));
  console.log('tính cách:', personas.join(' | '));
  // Giữ Tab (giả lập trạng thái phím vì ảnh chụp tự động không khoá chuột)
  await page.evaluate(() => { const i = window.__game.input; window.__isDown = i.isDown.bind(i); i.isDown = (k) => k === 'Tab' || window.__isDown(k); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${dir}/bang_diem.png` });
  await page.evaluate(() => { window.__game.input.isDown = window.__isDown; });
  // Trúng đầu có mũ (không chết), rồi trúng thân, rồi hạ gục — chụp vùng tâm ngắm
  const clip = { x: 560, y: 280, width: 160, height: 160 };
  const shoot = async (name, group, base, helmet) => {
    await page.evaluate(([group, base, helmet]) => {
      const g = window.__game, p = g.player;
      const v = g.chars.find((c) => c.alive && c.team !== p.team);
      v.isSpawnProtected = () => false;
      if (helmet) { v.armor = 100; v.helmet = true; }
      g.applyDamage(p, v, p.weapon.def, base, 1, group, 5);
    }, [group, base, helmet]);
    await page.waitForTimeout(30);
    await page.screenshot({ path: `${dir}/${name}.png`, clip });
    await page.waitForTimeout(700);
  };
  await shoot('trung_mu', 'head', 20, true);
  await shoot('trung_than_nhe', 'chest', 8, false);
  await shoot('trung_than_manh', 'chest', 60, false);
  // Hạ hết địch, người cuối do người chơi hạ → phải chiếu chậm
  const slow = await page.evaluate(() => {
    const g = window.__game, p = g.player;
    const es = g.chars.filter((c) => c.alive && c.team !== p.team);
    for (const v of es) { v.isSpawnProtected = () => false; g.applyDamage(p, v, p.weapon.def, 999, 1, 'head', 5); }
    return g.slowmoUntil - performance.now();
  });
  await page.waitForTimeout(40);
  await page.screenshot({ path: `${dir}/ha_nguoi_cuoi.png` });
  console.log('chiếu chậm còn (ms):', Math.round(slow));
} finally {
  await browser.close();
  await server.close();
  console.log('lỗi trang:', errors);
}
