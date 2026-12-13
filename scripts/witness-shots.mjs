// Chụp bot thấy đồng đội ngã: người chơi bắn một bot đối phương; bot đứng cạnh (đang nhìn lệch, không thấy người chơi)
// phải quay súng về phía người chơi ngay. Ghi kèm góc lệch giữa hướng nhìn của bot và hướng tới người chơi.
// Chạy: node scripts/witness-shots.mjs <nhãn>  → production/qa/evidence/witness/<nhãn>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'sau';
const dir = `production/qa/evidence/witness/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
const log = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { console.warn('pageerror:', e.message); log.push('pageerror: ' + e.message); });
  await page.addInitScript(() => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  });
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live', null, { timeout: 90000 });
  // Khoảng trống góc đông bắc Huế (đã dò trong tests/witnessDeath.test.ts: ba điểm nhìn thấy nhau)
  const setup = () => page.evaluate(() => {
    const g = window.__game, p = g.player;
    const foes = g.bots.filter((b) => b.c.team !== p.team && b.c.alive);
    const [victim, wit] = foes;
    window.__w = { victim, wit };
    const put = (c, x, z, yaw) => { c.pos.set(x, 0, z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = yaw; };
    // Bot khác của đối phương ra xa, khỏi xen vào cảnh
    foes.slice(2).forEach((b, i) => put(b.c, -60 + i * 3, 60, 0));
    const yawTo = (dx, dz) => Math.atan2(-dx, -dz);
    put(p, 52, -50, yawTo(64 - 52, -32 + 50));
    p.pitch = -0.05;
    put(victim.c, 52, -36, 0);
    // Bot chứng kiến nhìn về phía người ngã nhưng lệch hẳn khỏi người chơi (người chơi ngoài tầm nhìn)
    const toVictim = yawTo(52 - 64, -36 + 32), toPlayer = yawTo(52 - 64, -50 + 32);
    const away = toVictim + Math.sign(Math.atan2(Math.sin(toVictim - toPlayer), Math.cos(toVictim - toPlayer))) * 1.0;
    put(wit.c, 64, -32, away);
    Object.assign(wit, { lookYaw: away, path: [], holdLooks: [], angleAim: null });
    g.match.timeLeft = Math.max(g.match.timeLeft, 40);
  });
  const offPlayer = () => page.evaluate(() => {
    const g = window.__game, p = g.player, c = window.__w.wit.c;
    const want = Math.atan2(-(p.pos.x - c.pos.x), -(p.pos.z - c.pos.z));
    return Math.abs(Math.atan2(Math.sin(want - c.yaw), Math.cos(want - c.yaw))) * 180 / Math.PI;
  });
  // Giữ cảnh đứng yên một chút (bot chứng kiến không thấy người chơi: phải vẫn nhìn lệch)
  for (let i = 0; i < 6; i++) { await setup(); await page.waitForTimeout(100); }
  log.push(`truoc khi ban: lech ${(await offPlayer()).toFixed(0)} do`);
  await page.screenshot({ path: `${dir}/0_truoc.png` });
  await page.evaluate(() => { const g = window.__game; g.applyDamage(g.player, window.__w.victim.c, g.player.weapon.def, 999, 1, 'chest', 3); });
  let prev = 0;
  for (const ms of [200, 400, 700, 1200]) {
    await page.waitForTimeout(ms - prev); prev = ms;
    log.push(`${ms} ms sau: lech ${(await offPlayer()).toFixed(0)} do`);
    await page.screenshot({ path: `${dir}/${ms}ms.png` });
  }
} finally {
  writeFileSync(`${dir}/log.txt`, log.join('\n') + '\n');
  console.log(log.join('\n'));
  await browser?.close();
  await server.close();
}
