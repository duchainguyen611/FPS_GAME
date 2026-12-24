// Cho bot đánh Đấu đội thật trên Sa Pa (không người bấm), ghi vị trí mỗi 0,5 giây: node scripts/sa-pa-bots.mjs [giây]
// In: lượt ghé từng đường, bot đứng im lâu nhất khi còn sống, bot lọt sàn / ra ngoài, điểm số. Người chơi máy đứng yên.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const secs = Number(process.argv[2] ?? 90);
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ } }
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForTimeout(2000);
  const r = await page.evaluate(async (secs) => {
    const g = window.__game;
    g.startTeamDeathmatch('sa_pa');
    await new Promise((f) => setTimeout(f, 6000));
    const zones = { 'nhà gỗ': 0, 'phố gỗ': 0, 'ngõ củi': 0, 'sân chợ': 0, 'nhà đá': 0, 'phố đá': 0, 'ngõ đá': 0, 'hành lang': 0, 'khu hồi sinh': 0, 'khác': 0 };
    const last = new Map(), still = [], bad = [];
    let frames = 0, on = true; const tick = () => { frames++; if (on) requestAnimationFrame(tick); }; tick();
    const t0 = performance.now();
    while (performance.now() - t0 < secs * 1000) {
      await new Promise((f) => setTimeout(f, 500));
      for (const c of g.chars) {
        if (c === g.player || !c.alive) { last.delete(c.id); continue; }
        const { x, y, z } = c.pos, ax = Math.abs(x), az = Math.abs(z);
        if (ax > 32 || az > 39 || y < -0.1 || y > 3) bad.push(`${c.name} ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}`);
        const k = az > 27 ? 'khu hồi sinh' : az > 18 && az < 22 ? 'hành lang' : ax < 7 && az < 18 ? 'sân chợ' : ax > 18 && ax < 28 && az < 6 ? (x < 0 ? 'nhà gỗ' : 'nhà đá') : ax >= 28 && az < 11 ? (x < 0 ? 'ngõ củi' : 'ngõ đá') : ax > 12 && ax < 18 && az < 10 ? (x < 0 ? 'phố gỗ' : 'phố đá') : 'khác';
        zones[k]++;
        const l = last.get(c.id);
        if (!l || Math.hypot(l.x - x, l.z - z) > 0.6) { if (l) still.push([(performance.now() - l.t) / 1000, `${c.name} ${l.x.toFixed(1)},${l.z.toFixed(1)}`]); last.set(c.id, { x, z, t: performance.now() }); }
      }
    }
    on = false;
    for (const [, l] of last) still.push([(performance.now() - l.t) / 1000, `cuối trận ${l.x.toFixed(1)},${l.z.toFixed(1)}`]);
    still.sort((a, b) => b[0] - a[0]);
    return { map: g.map.id, teams: g.match.teams, people: g.chars.length, zones, still: still.slice(0, 6).map((s) => s[0].toFixed(1) + 's ' + s[1]), bad: bad.slice(0, 5), kills: g.chars.reduce((s, c) => s + (c.kills ?? 0), 0), khungMoiGiay: Math.round(frames / secs) };
  }, secs);
  console.log(JSON.stringify(r, null, 1));
} finally { await browser.close(); await server.close(); }
