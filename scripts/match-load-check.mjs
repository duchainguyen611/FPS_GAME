/**
 * Kiểm đường tải của người chơi thật: vào sảnh mất bao lâu, mỗi chế độ tải lần 1 và chơi lại mất bao lâu, và N giây đầu trận có khựng không.
 *   node scripts/serve-static.mjs 5391   rồi   node scripts/match-load-check.mjs [chế độ,…] [mức đồ họa] [thư mục ảnh]
 * Chế độ: bomb, deathmatch, gungame, teamdeathmatch, infection, vucda, aim. URL=…: địa chỉ khác; SEC=5: số giây đo trong trận; NET=20: giả mạng N Mbit/giây.
 * Khung chậm đo lúc máy đang bận (phiên khác chạy mô phỏng) không dùng được: xem dòng "tải CPU".
 */
import { chromium } from 'playwright';
import os from 'node:os';
const kinds = (process.argv[2] ?? 'bomb,deathmatch,gungame,teamdeathmatch,infection,vucda,aim').split(','), quality = process.argv[3] ?? 'high', dir = process.argv[4];
const url = process.env.URL ?? 'http://localhost:5391/play/?taihet', sec = Number(process.env.SEC ?? 5);
const cpu = async () => { const at = () => os.cpus().reduce((s, c) => { const t = Object.values(c.times).reduce((a, b) => a + b); return [s[0] + c.times.idle, s[1] + t]; }, [0, 0]); const a = at(); await new Promise((r) => setTimeout(r, 1000)); const b = at(); return Math.round(100 * (1 - (b[0] - a[0]) / (b[1] - a[1]))); };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(60000);
p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 400)));
p.on('console', (m) => { if (m.type() === 'error' || /Không|Chưa/.test(m.text())) console.log('   ·', m.text().slice(0, 200)); });
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0.3, difficulty: 'normal' })), quality);
let files = []; p.on('requestfinished', async (r) => { try { const s = await r.sizes(); if (/\/assets\//.test(r.url())) files.push([new URL(r.url()).pathname, s.responseBodySize]); } catch { /* trang đã đóng */ } });
if (process.env.NET) { const c = await p.context().newCDPSession(p); await c.send('Network.enable'); await c.send('Network.emulateNetworkConditions', { offline: false, latency: 30, downloadThroughput: process.env.NET * 125000, uploadThroughput: 1e6 }); }
const mb = () => { const s = files.reduce((a, f) => a + f[1], 0) / 1e6; files = []; return `${s.toFixed(0)} MB`; };
console.log('tải CPU của máy lúc bắt đầu', await cpu(), '%');
const t0 = Date.now();
await p.goto(url);
if (dir) { await p.waitForTimeout(700); await p.screenshot({ path: `${dir}/man-hinh-cho.png` }); }
await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
await p.waitForTimeout(300);
const heap = () => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
console.log(`vào sảnh ${((Date.now() - t0) / 1000).toFixed(1)} giây, ${mb()}, bộ nhớ ${await heap()} MB`);
if (dir) await p.screenshot({ path: `${dir}/sanh.png` });
for (const kind of kinds) for (const turn of [1, 2]) {
  await p.click(kind === 'bomb' ? '#tab-normal' : kind === 'aim' ? '#open-aim' : '#tab-fun');
  if (kind !== 'bomb' && kind !== 'aim') await p.click(`#${kind}`);
  await p.waitForTimeout(500);
  // Tử chiến, Vua súng bốc bản đồ ngẫu nhiên: giữ một bản đồ để lần 2 đúng là chơi lại
  await p.evaluate(() => { Math.__r ??= Math.random; let n = 0; Math.random = () => (n++ < 1 ? 0.6 : Math.__r()); });
  const at = Date.now();
  await p.click(kind === 'bomb' ? '#play' : kind === 'aim' ? '#aim .go' : '#dm-start');
  await p.evaluate(() => { Math.random = Math.__r; });
  if (dir && turn === 1) { await p.waitForTimeout(900); await p.screenshot({ path: `${dir}/tai-${kind}.png` }); }
  await p.waitForFunction(() => document.getElementById('match-load')?.classList.contains('hidden') && window.__game.running);
  const load = (Date.now() - at) / 1000;
  const run = await p.evaluate((ms) => new Promise((r) => {
    const g = window.__game, pg = g.renderer.info.programs.length, tx = g.renderer.info.memory.textures, d = []; let l = performance.now(); const end = l + ms;
    const go = () => { const n = performance.now(); d.push(n - l); l = n; if (n < end) requestAnimationFrame(go); else { d.sort((a, b) => a - b); r({ fps: Math.round(1000 * d.length / ms), max: Math.round(d.at(-1)), slow: d.filter((x) => x > 50).length, p99: Math.round(d[Math.floor(d.length * 0.99)]), pg: g.renderer.info.programs.length - pg, tx: g.renderer.info.memory.textures - tx }); } };
    requestAnimationFrame(go);
  }), sec * 1000);
  console.log(`${kind} lần ${turn}: tải ${load.toFixed(1)} giây, ${mb()} | ${sec} giây đầu: ${run.fps} FPS, chậm nhất ${run.max} ms, ${run.slow} khung > 50 ms, 1% chậm ${run.p99} ms, thêm ${run.pg} shader ${run.tx} ảnh | bộ nhớ ${await heap()} MB`);
  if (dir && turn === 1) await p.screenshot({ path: `${dir}/tran-${kind}.png` });
  await p.evaluate(() => document.getElementById('quit').click());
  await p.waitForTimeout(600);
}
console.log('tải CPU của máy lúc xong', await cpu(), '%');
await b.close();
