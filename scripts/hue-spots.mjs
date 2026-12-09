// Chụp ảnh các chỗ cụ thể trên bản đồ (để soát vật lơ lửng / đi xuyên). Danh sách chỗ trong file JSON:
// [{ "name": "...", "at": {x,y,z}, "look": {x,y,z} }]  (at.y: độ cao chân người đứng)
// Chạy: node scripts/hue-spots.mjs <file.json> <nhãn> [--map=hue] [--raw] → production/qa/evidence/hue-fix/<nhãn>/<name>.png
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const spots = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const label = process.argv[3] ?? 'shots';
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const dir = `production/qa/evidence/hue-fix/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: m, voice: 'off', music: 'off', ambient: 'off', volume: 0 })), map);
  // --raw: dựng map như file gốc, không áp danh sách gắn vật lơ lửng (hueFloatFix.json) — để so trước / sau
  if (process.argv.includes('--raw')) await page.addInitScript(() => { globalThis.__hueRawFloat = true; });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  // Bot đứng yên, không ai bắn: chỉ để chụp
  await page.evaluate(() => { const g = window.__game; g.bots.forEach((b) => { b.update = () => {}; }); g.chars.filter((c) => c !== g.player).forEach((c) => c.pos.set(0, -50, 0)); });
  await page.waitForTimeout(2500);
  for (const s of spots) {
    await page.evaluate((s) => {
      const g = window.__game, p = g.player;
      p.pos.set(s.at.x, s.at.y, s.at.z); p.vel?.set?.(0, 0, 0);
      const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z, d = Math.hypot(dx, dz) || 1;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(s.look.y - (s.at.y + 1.6), d);
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
    }, s);
    await page.waitForTimeout(500);
    await page.evaluate((s) => { const p = window.__game.player; p.pos.set(s.at.x, s.at.y, s.at.z); }, s);
    await page.screenshot({ path: `${dir}/${s.name}.png` });
  }
  console.log(`${spots.length} ảnh ở ${dir}/`);
} finally { await browser.close(); await server.close(); }
