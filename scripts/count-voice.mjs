// Giọng đếm lùi đầu trận Tử chiến, Vua súng, Đấu đội: mỗi số đọc đúng một lần, khớp số trên màn hình; cả máy khách online.
// Chạy: node scripts/count-voice.mjs [online]   (online cần mạng: mã phòng PeerJS)
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of ['msedge', 'chrome', undefined]) { try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ } }
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
async function open() {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => ok(false, e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'on', music: 'off', ambient: 'off', volume: 0.3 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => { const a = window.__game.audio, p = a.playAnnouncer.bind(a); window.__said = []; window.__gap = []; let l = performance.now(); const tick = () => { const n = performance.now(); if (n - l > 400) window.__gap.push([Math.round(l), Math.round(n - l)]); l = n; requestAnimationFrame(tick); }; requestAnimationFrame(tick); a.playAnnouncer = async (n, g) => { if (g !== 0) { const e = [n, document.getElementById('center-msg')?.textContent?.slice(0, 8) ?? '', false, Math.round(performance.now())]; window.__said.push(e); e[2] = await p(n, g); return e[2]; } return p(n, g); }; });
  return page;
}
async function check(page, who) {
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live');
  await page.waitForTimeout(600);
  const said = (await page.evaluate(() => window.__said)).filter((x) => /^(num_|go$)/.test(x[0]));
  if (said.length !== 6) console.log(who, 'lúc đọc', said.map((x) => x[3]).join(' '), '| khung hình khựng [lúc, ms]:', JSON.stringify(await page.evaluate(() => window.__gap)));
  const match = said.every(([n, m]) => (n === 'go' ? true : m.startsWith(n.slice(4))));
  ok(said.map((x) => x[0]).join() === 'num_5,num_4,num_3,num_2,num_1,go' && said.every((x) => x[2]) && match, `${who}: ${said.map((x) => `${x[0]}[${x[1]}]${x[2] ? '' : '!'}`).join(' ')}`);
}
try {
  if (process.argv[2] !== 'online') for (const id of ['deathmatch', 'gungame', 'teamdeathmatch']) {
    const page = await open();
    await page.click('#tab-fun'); await page.waitForSelector(`#${id}`, { state: 'visible' }); await page.click(`#${id}`); await page.waitForTimeout(500); await page.click('#dm-start');
    await check(page, id);
    await page.context().close();
  } else {
    const host = await open(), guest = await open();
    for (const [p, n] of [[host, 'Chủ'], [guest, 'Khách']]) { await p.click('#open-online'); await p.fill('#on-name', n); }
    await host.click('#on-create'); await host.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5);
    await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join');
    await host.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2);
    await host.click('#on-modeseg button[data-v="gg"]'); await host.waitForTimeout(500); await host.click('#on-go');
    await Promise.all([check(host, 'chủ phòng'), check(guest, 'máy khách')]);
  }
} catch (e) { ok(false, e.message); } finally { await browser.close(); await server.close(); }
process.exit(fails ? 1 : 0);
