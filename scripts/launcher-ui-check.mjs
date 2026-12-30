// Soi launcher (/app/) với bản game giả: chụp đủ tình trạng ở nhiều cỡ cửa sổ, tìm chữ tràn hoặc đè nhau, thử phím, đo độ mượt lúc đổi thẻ, thử vào game.
// Chạy: node scripts/launcher-ui-check.mjs [thư mục ảnh]   (khoảng một phút, không cần build)
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/launcher-moi';
mkdirSync(dir, { recursive: true });
const sum = (b) => createHash('sha256').update(b).digest('hex'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const files = { 'play/index.html': Buffer.from('<!doctype html><title>game</title><body style="background:#0c1016">game giả') };
for (let i = 0; i < 24; i++) files[`assets/gia-${i}.bin`] = Buffer.alloc(500000 + i * 40000, i);
const list = Object.entries(files).map(([path, b]) => ({ path, size: b.length, sha256: sum(b) }));
const notes = ['feat: Vượt ải có 4 kỹ năng riêng và băng đạn to dần', 'docs: sửa tài liệu', 'fix: Di Tích Cổ hết nháy hình, vết cào đúng tay', 'feat: Đại Dịch có hiệu ứng biến hình nhìn từ mắt mình khi hồi sinh thành chủng mới', 'feat: bảng điểm mới', 'fix: tiếng súng rõ hơn'];
const net = { mode: 'ok', build: 'a1b2c3d', slow: 0, delay: 20 };
/** Máy chủ giả đứng trước Vite: manifest.json và file game giả; net.mode đổi giữa chừng để giả mất mạng, lỗi. */
const fake = { name: 'fake', configureServer(s) { s.middlewares.use(async (q, r, next) => {
  const p = new URL(q.url, 'http://x').pathname.slice(1);
  if (p === 'manifest.json') {
    if (net.mode === 'down') { q.destroy(); return; }
    if (net.slow) await wait(net.slow);
    r.setHeader('Content-Type', 'application/json');
    r.end(JSON.stringify({ version: '1.0.0', build: net.build, date: '2026-12-30T07:00:00Z', notes, entry: 'play/index.html', files: net.build === 'a1b2c3d' ? list : list.map((f, i) => (i > 18 ? { ...f, sha256: sum(Buffer.concat([files[f.path], Buffer.from('2')])), size: f.size + 1 } : f)) })); return;
  }
  const b = files[p]; if (!b) return next();
  const body = net.build !== 'a1b2c3d' && list.findIndex((f) => f.path === p) > 18 ? Buffer.concat([b, Buffer.from('2')]) : b;
  r.setHeader('Content-Type', p.endsWith('html') ? 'text/html' : 'application/octet-stream');
  for (let i = 0; i < body.length; i += 65536) { r.write(body.subarray(i, i + 65536)); await wait(net.delay); }
  r.end();
}); } };
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'error', plugins: [fake] });
await server.listen();
const url = server.resolvedUrls.local[0] + 'app/';
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0; const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'ĐẠT ' : 'HỎNG', name, more); };
const SIZES = [[1920, 1080], [1600, 900], [1366, 768], [1280, 720], [1000, 600], [480, 800]];
/** Chữ bị cắt, tràn khỏi cửa sổ hoặc hai khối chữ đè lên nhau. */
const faults = () => {
  const out = [], vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.hidden');
  const text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const els = [...document.querySelectorAll('.logo, .link, .kicker, h1, .blurb, .group h2, #status-text, #status-sub, #btn-main')].filter((e) => vis(e) && e.textContent.trim());
  const boxes = els.map((e) => [e, text(e)]), strip = document.getElementById('strip').getBoundingClientRect(), scroll = document.getElementById('strip').scrollWidth > strip.width + 2;
  for (const [e, r] of boxes) if (!(scroll && e.closest('.strip')) && (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > document.documentElement.scrollHeight + 1)) out.push(`tràn: ${e.textContent.slice(0, 24)}`);
  for (const c of document.querySelectorAll('.card span')) if (c.offsetWidth > c.parentElement.clientWidth - 8) out.push(`thẻ cắt chữ: ${c.textContent}`);
  // Khung dòng của chữ to có khoảng trống trên dưới: bớt đi mỗi đầu 16% mới là nét chữ
  const ink = ([, r]) => ({ l: r.left, r: r.right, t: r.top + r.height * 0.16, b: r.bottom - r.height * 0.16 });
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = ink(boxes[i]), b = ink(boxes[j]); if (a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) out.push(`đè: ${boxes[i][0].textContent.slice(0, 18)} / ${boxes[j][0].textContent.slice(0, 18)}`); }
  if (document.documentElement.scrollWidth > innerWidth) out.push('cuộn ngang cả trang');
  if (document.documentElement.scrollHeight > innerHeight + 1) out.push(`cuộn dọc ${document.documentElement.scrollHeight - innerHeight}px`);
  return out;
};
const errors = [];
const open = async (w, h) => { const c = await browser.newContext({ viewport: { width: w, height: h } }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on('pageerror', (e) => errors.push(e.message)); return p; };
const btn = (p, t) => p.waitForFunction((x) => { const b = document.getElementById('btn-main'); return !b.disabled && b.textContent === x; }, t);
const settled = (p) => p.waitForFunction(() => { const a = document.getElementById('art'); return a.childElementCount === 1 && a.firstChild.className === 'on'; });
try {
  // 1. Mọi thẻ ở mọi cỡ cửa sổ
  await Promise.all(SIZES.map(async ([w, h]) => {
    const p = await open(w, h); await p.goto(url); await btn(p, 'CÀI ĐẶT'); await settled(p);
    const found = new Set();
    for (let i = 0; i < 9; i++) { await p.evaluate((k) => document.querySelectorAll('.card')[k].click(), i); await wait(330); for (const f of await p.evaluate(faults)) found.add(f); if ([0, 7, 8].includes(i) || (w === 1920 && i !== 4)) { await settled(p); await wait(700); await p.screenshot({ path: `${dir}/${w}_the_${i}.png` }); } }
    ok(`${w}x${h}: 9 thẻ không tràn, không đè chữ`, !found.size, [...found].join(' | ')); await p.context().close();
  }));
  // Nhẹ: cộng mọi thứ launcher tải lúc mở (bỏ mã nguồn vì bản chạy thử không nén), rồi lúc để yên không được tự vẽ hay tải thêm
  const l = await open(1600, 900); const got = []; l.on('response', async (r) => { const b = await r.body().catch(() => null); if (b && /\.(webp|png|jpg|ttf|woff2)$/.test(new URL(r.url()).pathname)) got.push([r.url().split('/').pop(), b.length]); });
  await l.goto(url); await btn(l, 'CÀI ĐẶT'); await settled(l); await wait(2500);
  const kb = Math.round(got.reduce((s, g) => s + g[1], 0) / 1024); ok('mở lên chỉ tải một ảnh nền, tổng ảnh và phông dưới 450 KB', kb < 450 && got.filter((g) => g[0].endsWith('webp')).length === 1, `${kb} KB: ${got.map((g) => `${g[0]} ${Math.round(g[1] / 1024)}`).join(', ')}`);
  ok('để yên thì không có gì chuyển động', (await l.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)) === 0); await l.context().close();
  // 2. Một lượt chơi trọn: cài → chơi → bản mới → mất mạng
  const p = await open(1600, 900); await p.goto(url); await btn(p, 'CÀI ĐẶT'); await settled(p);
  await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft');
  ok('phím mũi tên đổi thẻ', (await p.textContent('#show-name')) === 'Ngõ Nhỏ', await p.textContent('#show-name'));
  net.delay = 90; await p.click('.card:nth-child(2)'); await p.keyboard.press('Enter'); await wait(2200); await p.screenshot({ path: `${dir}/dang_tai.png` });
  const during = await p.evaluate(faults); ok('chọn thẻ rồi Enter: bắt đầu tải, chữ gọn', !during.length && /^Đang cài game… \d+%$/.test(await p.textContent('#status-text')), during.join(' | ') + ' ' + (await p.textContent('#status-text')) + ' ' + (await p.textContent('#status-sub')));
  ok('tên cửa sổ có phần trăm', /^\d+% · Điểm Nóng$/.test(await p.title()), await p.title());
  net.delay = 0; await btn(p, 'CHƠI'); await wait(900); await p.screenshot({ path: `${dir}/san_sang.png` }); ok('cài xong thì sẵn sàng', (await p.title()) === 'Điểm Nóng');
  await p.click('#btn-news'); await wait(300); await p.screenshot({ path: `${dir}/co_gi_moi.png` });
  await p.keyboard.press('Escape'); await wait(250); ok('Esc đóng bảng Có gì mới', await p.locator('#news').isHidden());
  // Độ mượt: bấm lần lượt 9 thẻ, ghi thời gian từng khung hình
  await wait(2500);
  const f = await p.evaluate(async () => { const d = []; let t = performance.now(), run = true; const loop = (n) => { d.push(n - t); t = n; if (run) requestAnimationFrame(loop); }; requestAnimationFrame(loop); for (const c of document.querySelectorAll('.card')) { c.click(); await new Promise((r) => setTimeout(r, 450)); } run = false; return d.slice(2).sort((a, b) => a - b); });
  ok('đổi thẻ mượt', f[Math.floor(f.length * 0.99)] < 34, `${f.length} khung, giữa ${f[f.length >> 1].toFixed(1)} ms, 99% dưới ${f[Math.floor(f.length * 0.99)].toFixed(1)} ms, lâu nhất ${f.at(-1).toFixed(1)} ms`);
  net.build = 'e4f5a6b'; await p.click('#btn-main'); await btn(p, 'CẬP NHẬT'); await wait(400); await p.screenshot({ path: `${dir}/co_ban_moi.png` });
  ok('bấm CHƠI mà có bản mới: báo cập nhật, tự mở bảng', await p.locator('#news').isVisible());
  await p.click('#btn-main'); await btn(p, 'CHƠI');
  net.mode = 'down'; await p.reload(); await p.waitForFunction(() => /mất mạng/.test(document.getElementById('status-sub').textContent)); await settled(p); await wait(600); await p.screenshot({ path: `${dir}/mat_mang.png` });
  ok('mất mạng vẫn chơi được', await p.locator('#btn-main').isEnabled());
  // Bấm CHƠI ngay lúc còn đang kiểm tra: tự vào khi kiểm tra xong, mang theo thẻ đang xem
  net.mode = 'ok'; net.slow = 1500; await p.reload(); await btn(p, 'CHƠI'); await p.click('.card:nth-child(4)'); await p.locator('#btn-main').click(); await p.waitForURL('**/app/g/play/**');
  ok('bấm CHƠI lúc đang kiểm tra: tự vào game, đúng thẻ', p.url().endsWith('?chon=da_nang') || p.url().endsWith('?chon=infection'), p.url().split('/').pop());
  await p.context().close(); net.slow = 0;
  // 3. Lỗi: chưa cài mà mất mạng
  net.mode = 'down'; const e = await open(1280, 720); await e.goto(url); await btn(e, 'THỬ LẠI'); await settled(e); await wait(600); await e.screenshot({ path: `${dir}/loi_mang.png` });
  const ef = await e.evaluate(faults); ok('báo lỗi mạng: chữ gọn, có Thử lại', !ef.length, ef.join(' | '));
  net.mode = 'ok'; await e.click('#btn-main'); await btn(e, 'CÀI ĐẶT'); ok('Thử lại được', true);
  ok('không lỗi trang', !errors.length, errors.slice(0, 3).join(' | '));
} catch (e) { ok('chạy hết', false, e.message.slice(0, 300)); } finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} mục hỏng` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
