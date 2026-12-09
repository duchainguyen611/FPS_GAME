// Chụp radar (góc màn hình) và bản đồ lớn (giữ M) trong trận thật để xem: bản đồ xoay theo hướng nhìn,
// biểu tượng người cầm bom.
// Chạy: node scripts/radar-shots.mjs <nhãn> [--map=hue] → production/qa/evidence/radar/<nhãn>/<map>_*.png
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'radar';
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = `production/qa/evidence/radar/${label}`;
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt (cài: npx playwright install chromium)');
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript((m) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'medium', map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, map);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  // Bom cho người chơi để thấy biểu tượng trên chính mình; giả như đang khoá chuột (headless không khoá được)
  await page.evaluate(() => {
    const g = window.__game, inp = g.input;
    Object.defineProperty(inp, 'locked', { get: () => true, configurable: true });
    const down = inp.isDown.bind(inp);
    window.__holdM = false;
    inp.isDown = (k) => (k === 'KeyM' && window.__holdM) || down(k);
  });
  // Đợi qua giờ mua đồ, bot tản ra
  await page.waitForFunction(() => window.__game.match.phase === 'live', null, { timeout: 60000 });
  await page.waitForTimeout(6000);
  for (const [name, yaw] of [['huong_1', 0.0], ['huong_2', 2.2]]) {
    await page.evaluate((y) => { window.__game.player.yaw = y; }, yaw);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${dir}/${map}_radar_${name}.png`, clip: { x: 0, y: 0, width: 420, height: 420 } });
    await page.evaluate(() => { window.__holdM = true; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${dir}/${map}_bando_${name}.png` });
    await page.evaluate(() => { window.__holdM = false; });
    await page.waitForTimeout(200);
  }
  const info = await page.evaluate(() => {
    const g = window.__game;
    return g.chars.filter((c) => c.hasBomb).map((c) => `${c.name} (${c.team === g.player.team ? 'đồng đội' : 'địch'})`);
  });
  console.log('Người cầm bom:', info.join(', ') || 'không ai');
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.log(errors.join('\n'));
console.log(`Ảnh ở ${dir}/`);
