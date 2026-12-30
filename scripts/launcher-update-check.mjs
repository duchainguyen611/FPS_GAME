// Kiểm tra launcher ứng dụng (/app/) với bản đóng gói thật ở dist/: ra bản mới khi launcher hoặc game đang mở thì phải báo, và file chạy từ máy giống hệt dist.
// Bản đóng gói nằm ở thư mục khác thì đặt biến DIST. Chạy sau `npm run build`: node scripts/launcher-update-check.mjs [thư mục ảnh]
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { chromium } from 'playwright';
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml', webmanifest: 'application/manifest+json' };
const DIST = process.env.DIST ?? 'dist';
const real = JSON.parse(readFileSync(DIST + '/manifest.json', 'utf8')); let build = real.build;
const server = createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = DIST + p; if (p.includes('..') || !existsSync(f)) { r.writeHead(404).end(); return; }
  r.writeHead(200, { 'Content-Type': types[p.split('.').pop()] ?? 'application/octet-stream' });
  r.end(p === '/manifest.json' ? JSON.stringify({ ...real, build }) : readFileSync(f));
}).listen(0);
const root = `http://localhost:${server.address().port}/`, dir = process.argv[2];
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const t0 = Date.now(); let bad = 0; const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(((Date.now() - t0) / 1000).toFixed(0) + 's', pass ? 'ĐẠT ' : 'HỎNG', name, more); };
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.message.slice(0, 200)));
  const btn = (t) => page.waitForFunction((x) => { const b = document.getElementById('btn-main'); return b && !b.disabled && b.textContent === x; }, t);
  await page.goto(root + 'app/'); await btn('CÀI ĐẶT'); await page.click('#btn-main'); await btn('CHƠI'); ok('cài xong', true);
  build = 'ban-moi-1'; await page.click('#btn-main'); await btn('CẬP NHẬT'); ok('launcher mở sẵn, có bản mới: bấm CHƠI thì báo cập nhật', page.url().endsWith('/app/'));
  await page.click('#btn-main'); await btn('CHƠI');
  await page.click('.card:has-text("Đại Dịch")'); if (dir) { await page.waitForTimeout(900); await page.screenshot({ path: `${dir}/launcher.png` }); }
  await page.click('#btn-main'); await page.waitForURL('**/app/g/play/**');
  const sums = await page.evaluate(async (list) => { const out = []; for (const f of list) { const b = await (await fetch(new URL('../' + f.path, location.href))).arrayBuffer(); const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join(''); if (h !== f.sha256) out.push(f.path); } return out; }, real.files);
  ok(`${real.files.length} file game chạy từ máy khớp mã băm`, !sums.length, sums.slice(0, 3).join(' '));
  ok('dist khớp manifest', real.files.every((f) => createHash('sha256').update(readFileSync(DIST + '/' + f.path)).digest('hex') === f.sha256));
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 180000 }); await page.waitForTimeout(1500);
  const lobby = await page.evaluate(() => [document.getElementById('menu').dataset.screen, document.getElementById('dm-title').textContent, location.search]);
  ok('chọn Đại Dịch ở launcher: sảnh mở đúng Đại Dịch', lobby.join() === 'fun,ĐẠI DỊCH,', lobby.join()); if (dir) await page.screenshot({ path: `${dir}/sanh_dai_dich.png` });
  ok('đang bản mới nhất: không hiện nút', await page.locator('#update-game').isHidden());
  build = 'ban-moi-2'; await page.evaluate(() => { const now = performance.now.bind(performance); performance.now = () => now() + 40000; window.dispatchEvent(new Event('focus')); });   // coi như đã qua 40 giây
  await page.waitForSelector('#update-game:visible', { timeout: 15000 }); ok('đang ở sảnh, có bản mới: hiện nút', true);
  if (dir) await page.screenshot({ path: `${dir}/sanh.png` });
  await page.click('#update-game'); await btn('CẬP NHẬT'); ok('bấm nút: về launcher, báo CẬP NHẬT', true);
  await page.close();
  const web = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); web.setDefaultTimeout(60000);
  await web.goto(root + 'play/?chon=da_nang'); await web.waitForSelector('#loading', { state: 'hidden', timeout: 180000 }); await web.waitForTimeout(1500);
  const map = await web.evaluate(() => [document.getElementById('menu').dataset.screen, document.getElementById('hub-mapname').textContent, location.search].join()); ok('chọn bản đồ ở launcher: sảnh mở đúng bản đồ', map === 'normal,PHỐ BIỂN,', map);
  const before = await web.locator('#update-game').isHidden(); build = 'ban-moi-3';
  await web.evaluate(() => { const now = performance.now.bind(performance); performance.now = () => now() + 40000; window.dispatchEvent(new Event('focus')); });
  await web.waitForSelector('#update-game:visible', { timeout: 15000 }); ok('trang web thường: có bản mới thì hiện nút', before);
} catch (e) { ok('chạy hết', false, e.message.slice(0, 300)); } finally { await browser.close(); server.close(); server.closeAllConnections(); }
console.log(bad ? `${bad} mục hỏng` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
