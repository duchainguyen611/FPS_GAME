/**
 * Bản cài bằng launcher, đo như người chơi thật: cài một lần, tắt hẳn trình duyệt, mở lại nhiều lần. Mỗi lần: mất mạng hẳn, vào sảnh rồi
 * vào một trận, ghi thời gian từng chặng.
 *   DIST=<thư mục đã build + make-manifest> node scripts/launcher-reopen-check.mjs [chế độ,…] [số lần mở lại] [mức đồ họa]
 * NGHI=8: ngồi yên ở sảnh từng ấy giây rồi mới bấm vào trận (đo phần chuẩn bị trước ở sảnh)
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', webmanifest: 'application/manifest+json' };
const DIST = process.env.DIST ?? 'dist', kinds = (process.argv[2] ?? 'bomb').split(','), times = Number(process.argv[3] ?? 2), quality = process.argv[4] ?? 'high';
let online = true;
const server = createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  if (!online) { q.socket.destroy(); return; }
  if (p.includes('..') || !existsSync(DIST + p)) { r.writeHead(404).end(); return; }
  const b = readFileSync(DIST + p); r.writeHead(200, { 'Content-Type': types[p.split('.').pop()] ?? 'application/octet-stream', 'Content-Length': b.length }).end(b);
}).listen(0);
const root = `http://localhost:${server.address().port}/`, profile = mkdtempSync(join(tmpdir(), 'dn-launcher-'));
const start = async () => {
  const c = await chromium.launchPersistentContext(profile, { channel: 'msedge', headless: true, viewport: { width: 1600, height: 900 }, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
  await c.addInitScript((q) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0.3, difficulty: 'normal' }));
    // Ghi giờ mỗi khi dòng chữ của màn hình chờ, màn hình tải trận đổi
    window.__log = []; addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const l = document.getElementById('loading'), m = document.getElementById('match-load'); const on = l && !l.classList.contains('hidden') ? l : m && !m.classList.contains('hidden') ? m.querySelector('.ml-text') : null; const t = on ? on.textContent.replace(/\d+ ?%/g, '').replace(/\s+/g, ' ').trim().slice(0, 60) : '-'; if (window.__log.at(-1)?.[0] !== t) window.__log.push([t, Math.round(performance.now())]); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] }));
  }, quality);
  const p = c.pages()[0] ?? await c.newPage(); p.setDefaultTimeout(60000); p.on('pageerror', (e) => console.log('LỖI TRANG', e.message.slice(0, 200)));
  return { c, p };
};
const btn = (p, t) => p.waitForFunction((x) => { const b = document.getElementById('btn-main'); return b && !b.disabled && b.textContent === x; }, t);
const steps = (l, from) => l.map((x, i) => (l[i + 1] ? `${x[0] || '…'} ${((l[i + 1][1] - x[1]) / 1000).toFixed(1)}` : null)).filter((x) => x && !/ 0\.0$/.test(x) && !x.startsWith('- ')).join(' | ');
let bad = 0;
try {
  { const { c, p } = await start(); await p.goto(root + 'app/'); await btn(p, 'CÀI ĐẶT'); const at = Date.now(); await p.click('#btn-main'); await btn(p, 'CHƠI'); console.log(`cài xong ${((Date.now() - at) / 1000).toFixed(1)} giây`); await c.close(); }
  for (let n = 1; n <= times; n++) {
    online = n === 1;   // từ lần thứ hai: mất mạng hẳn
    const { c, p } = await start(); await p.goto(root + 'app/'); await btn(p, 'CHƠI'); await p.click('#btn-main'); await p.waitForURL('**/app/g/play/**');
    await p.waitForFunction(() => document.getElementById('loading')?.classList.contains('hidden'));
    let l = await p.evaluate(() => window.__log.splice(0)); console.log(`lần mở ${n}${online ? '' : ' (mất mạng)'}: vào sảnh ${(l.at(-1)[1] / 1000).toFixed(1)} giây :: ${steps(l)}`);
    for (const kind of kinds) for (const turn of [1, 2]) {
      await p.click(kind === 'bomb' ? '#tab-normal' : kind === 'aim' ? '#open-aim' : '#tab-fun'); if (kind !== 'bomb' && kind !== 'aim') await p.click(`#${kind}`);
      await p.waitForTimeout(turn === 1 ? 400 + 1000 * Number(process.env.NGHI ?? 0) : 400); await p.evaluate(() => { window.__log = []; Math.__r ??= Math.random; let k = 0; Math.random = () => (k++ < 1 ? 0.6 : Math.__r()); });
      const at = Date.now(); await p.click(kind === 'bomb' ? '#play' : kind === 'aim' ? '#aim .go' : '#dm-start'); await p.evaluate(() => { Math.random = Math.__r; });
      await p.waitForFunction(() => document.getElementById('match-load').classList.contains('hidden') && document.body.classList.contains('playing') || !document.querySelector('.ml-acts').classList.contains('hidden'));
      const took = Date.now() - at; if (await p.evaluate(() => !document.querySelector('.ml-acts').classList.contains('hidden'))) { bad++; console.log('HỎNG', kind, await p.textContent('.ml-text')); await p.click('.ml-back'); break; }
      const f = await p.evaluate(() => new Promise((r) => { const d = []; let a = performance.now(), end = a + 3000; const k = () => { const n = performance.now(); d.push(n - a); a = n; n < end ? requestAnimationFrame(k) : r([Math.round(d.length / 3), Math.round(Math.max(...d))]); }; requestAnimationFrame(k); }));
      l = await p.evaluate(() => window.__log.splice(0)); console.log(`   ${kind} ${turn === 1 ? 'trận đầu' : 'chơi lại'}: ${(took / 1000).toFixed(1)} giây, ${f[0]} FPS, khung chậm nhất ${f[1]} ms${turn === 1 ? ` :: ${steps(l)}` : ''}`);
      await p.evaluate(() => document.getElementById('quit').click()); await p.waitForTimeout(400);
    }
    await p.waitForTimeout(500); await c.close();
  }
} catch (e) { bad++; console.log('HỎNG', e.message.slice(0, 300)); } finally { server.close(); server.closeAllConnections(); await new Promise((r) => setTimeout(r, 500)); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { console.log('chưa xoá được', profile); } }
process.exit(bad ? 1 : 0);
