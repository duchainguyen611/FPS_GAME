// Phòng online một mình, không có bot (người dùng 2027-01-01: tạo phòng để xem map), và tên mới "Khởi động" ở sảnh.
// Các phòng chạy cùng lúc cho nhanh: Đặt lõi + Tử chiến, Đấu đội + Vua súng, hai người cùng đội. Cần mạng (máy chủ tìm phòng PeerJS công cộng).
// Chạy: node scripts/online-solo.mjs [bomb|tdm|two|vd|five|three] (bỏ trống: tất cả) → ảnh ở production/qa/evidence/online-mot-minh/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/online-mot-minh';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
}
let fails = 0;
const ok = (cond, msg) => { if (!cond) fails++; console.log(cond ? 'ĐẠT ' : 'HỎNG', msg); };
const errors = [];
const until = (page, fn, arg, ms = 10000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);

async function open(name, code) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => errors.push(`[${name}] ${e.message}`));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
  await page.click('#open-online');
  if (code) { await page.fill('#on-name', name); await page.fill('#on-code', code); await page.click('#on-join'); }
  else await page.click('#on-create');
  await page.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5, null, { timeout: 30000 });
  return page;
}
const fits = (page) => page.evaluate(() => { const e = document.querySelector('.on-side'); return e.scrollHeight <= e.clientHeight + 1; });
/** Chọn chế độ, bỏ hết bot, vào trận một mình, chạy tới lúc được di chuyển. */
async function play(page, mode, label) {
  await page.click(`#on-modeseg button[data-v="${mode}"]`);
  await page.click('#on-nobots');
  ok(await page.evaluate(() => !document.querySelector('.on-slots li.bot') && document.getElementById('on-nobots').classList.contains('on')), `${label}: phòng chờ không còn bot nào`);
  ok(await fits(page), `${label}: cột trái phòng chờ không phải cuộn`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/phong_${mode}.png` });
  await page.click('#on-go');
  ok(await until(page, () => window.__game.running && window.__game.match.phase === 'freeze' && document.getElementById('menu').classList.contains('hidden'), null, 90000), `${label}: vào trận được`);
  ok(await page.evaluate(() => window.__game.chars.length === 1), `${label}: trong trận chỉ có mình`);
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__game.match.timeLeft = 0.1; });
  ok(await until(page, () => window.__game.match.phase === 'live'), `${label}: hết giờ đứng yên`);
}
const quit = async (page) => {
  await page.evaluate(() => { document.getElementById('quit').click(); });
  if (!await until(page, () => !window.__game.running && !document.getElementById('menu').classList.contains('hidden'))) throw new Error('không về được sảnh');
  if (await page.evaluate(() => document.getElementById('on-lobby').classList.contains('hidden'))) { await page.click('#open-online'); await page.click('#on-create'); await page.waitForFunction(() => !document.getElementById('on-lobby').classList.contains('hidden'), null, { timeout: 30000 }); }
};

async function bombThenDm() {
  const p = await open('Đặt lõi');
  ok((await p.textContent('#open-aim')).trim() === 'Khởi động', 'Sảnh: thẻ tên "Khởi động"');
  await play(p, 'bomb', 'Đặt lõi');
  const t0 = await p.evaluate(() => { window.__game.match.timeLeft = 3; return window.__game.time; });
  await until(p, (t) => window.__game.time > t + 5, t0, 20000);
  ok(await p.evaluate(() => { const m = window.__game.match; return m.phase === 'live' && m.round === 1 && m.score.blue + m.score.orange === 0 && document.getElementById('timer').textContent === '∞'; }), 'Đặt lõi: để hơn 5 giây (đồng hồ còn 3) vòng vẫn chạy, hiện ∞');
  const from = await p.evaluate(() => window.__game.player.pos.toArray());
  await p.keyboard.down('w'); await p.waitForTimeout(1200); await p.keyboard.up('w');
  ok(await p.evaluate((a) => { const q = window.__game.player.pos; return Math.hypot(q.x - a[0], q.z - a[2]) > 1; }, from), 'Đặt lõi: đi lại được');
  await p.screenshot({ path: `${dir}/tran_bomb.png` });
  await p.evaluate(() => { const g = window.__game; g.applyDamage(g.player, g.player, g.player.weapon.def, 999, 1, 'chest', 5); });
  ok(await until(p, () => window.__game.match.round === 2 && window.__game.player.alive, null, 20000), 'Đặt lõi: tự chết thì sang vòng mới, sống lại');
  await quit(p);
  await play(p, 'dm', 'Tử chiến');
  await p.waitForTimeout(3000);
  ok(await p.evaluate(() => window.__game.running && window.__game.match.phase === 'live'), 'Tử chiến: trận vẫn chạy');
}
async function tdmThenGg() {
  const p = await open('Đấu đội');
  for (const [mode, label] of [['tdm', 'Đấu đội'], ['gg', 'Vua súng']]) {
    await play(p, mode, label);
    await p.waitForTimeout(3000);
    ok(await p.evaluate(() => window.__game.running && window.__game.match.phase === 'live'), `${label}: trận vẫn chạy`);
    await p.screenshot({ path: `${dir}/tran_${mode}.png` });
    if (mode === 'tdm') await quit(p);
  }
}
/** Hai người cùng đội, không bot: máy khách cũng phải thấy vòng không tính giờ. */
async function twoSameTeam() {
  const host = await open('Chủ'), guest = await open('Khách', await host.textContent('#on-code-v'));
  await guest.click('.on-team button[data-team="blue"]');
  await host.click('#on-nobots');
  ok(await until(guest, () => document.getElementById('on-diffname').textContent === 'Không có bot' && document.querySelectorAll('#on-blue li.human').length === 2), 'Máy khách: phòng chờ báo không có bot');
  await host.click('#on-go');
  ok(await until(guest, () => window.__game.running && window.__game.chars.length === 2, null, 90000), 'Máy khách: vào trận hai người');
  await host.evaluate(() => { window.__game.match.timeLeft = 0.1; });
  ok(await until(guest, () => window.__game.match.phase === 'live' && document.getElementById('timer').textContent === '∞'), 'Máy khách: vòng chạy, hiện ∞');
}
/** Vượt ải một mình: không đồng đội, quái vẫn ra ở hiệp thường và trong trận boss (người dùng 2027-01-01). */
async function stagesAlone() {
  const p = await open('Vượt ải');
  await p.click('#on-modeseg button[data-v="vd"]');
  await p.click('#on-diffseg button[data-v="normal"]');
  await p.click('#on-nobots');
  ok(await p.evaluate(() => { const on = [...document.querySelectorAll('#on-diffseg button.on')].map((b) => b.dataset.v).join(); return on === 'normal,none' && !document.querySelector('.on-slots li.bot'); }), 'Vượt ải: chọn không bot vẫn giữ độ khó riêng');
  ok(await fits(p), 'Vượt ải: cột trái phòng chờ không phải cuộn');
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${dir}/phong_vd.png` });
  await p.click('#on-go');
  ok(await until(p, () => window.__game.running && window.__game.vuc?.phase === 'prep' && document.getElementById('menu').classList.contains('hidden'), null, 90000), 'Vượt ải: vào trận được');
  ok(await p.evaluate(() => window.__game.chars.length === 1), 'Vượt ải: đội chỉ có mình');
  const safe = () => p.evaluate(() => { const m = window.__game.vuc; m.slot(window.__game.player).guard = m.time + 600; });
  await p.evaluate(() => { const k = setInterval(() => { const q = window.__game.vuc; if (q?.phase === 'prep' || q?.phase === 'gift') q.until = q.time; else clearInterval(k); }, 100); });   // qua phim, lần chọn ấn mở màn, giờ chuẩn bị
  await safe();
  ok(await until(p, () => window.__game.vuc.phase === 'wave' && window.__game.vuc.mobs.list.length > 0, null, 20000), 'Vượt ải: hiệp thường có quái');
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${dir}/tran_vd.png` });
  await p.evaluate(() => { const m = window.__game.vuc; m.jump(1, m.kind, 'boss'); });
  await safe();
  ok(await until(p, () => window.__game.vuc.boss && window.__game.vuc.mobs.list.length > 0, null, 45000), 'Vượt ải: trận boss vẫn có quái con');
  await p.screenshot({ path: `${dir}/boss_vd.png` });
}
/** Vượt ải bình thường (không bấm nút không bot): vẫn đủ đội 5 người, cả online lẫn chơi đơn. */
async function stagesOfFive() {
  const five = (p) => p.evaluate(() => { const g = window.__game; return g.chars.length === 5 && g.chars.filter((c) => c.human).length === 1; });
  const inPrep = (p) => until(p, () => window.__game.running && window.__game.vuc?.phase === 'prep' && document.getElementById('menu').classList.contains('hidden'), null, 90000);
  const p = await open('Đủ đội');
  await p.click('#on-modeseg button[data-v="vd"]');
  await p.click('#on-go');
  ok(await inPrep(p) && await five(p), 'Vượt ải online có bot: đủ 5 người (1 người thật, 4 bot)');
  await p.waitForTimeout(3000);   // màn hình tải mở ra xong mới thoát, như người chơi
  await p.evaluate(() => document.getElementById('quit').click());
  ok(await until(p, () => !window.__game.running && !document.getElementById('menu').classList.contains('hidden')), 'Vượt ải online: thoát về sảnh được');
  await p.click('#tab-fun'); await p.click('#vucda'); await p.click('#dm-start');
  ok(await inPrep(p) && await five(p), 'Vượt ải chơi đơn: đủ 5 người');
}
/** Ba người thật cùng một đội ở phòng chờ: đổi sang Vượt ải, không bot, cả ba cùng vào và cùng thấy quái. */
async function stagesOfThree() {
  const host = await open('Chủ'), code = await host.textContent('#on-code-v');
  const mates = await Promise.all(['Bạn A', 'Bạn B'].map((n) => open(n, code)));
  for (const m of mates) await m.click('.on-team button[data-team="blue"]');
  ok(await until(host, () => document.querySelectorAll('#on-blue li.human').length === 3), 'Phòng ba người, cùng Đội Xanh');
  await host.click('#on-modeseg button[data-v="vd"]');
  await host.click('#on-nobots');
  ok(await until(mates[0], () => document.getElementById('on-modename').textContent === 'Vượt ải'), 'Đổi sang Vượt ải được');
  await host.click('#on-go');
  const all = [host, ...mates];
  ok((await Promise.all(all.map((p) => until(p, () => window.__game.running && window.__game.chars.length === 3 && !!window.__game.vuc, null, 90000)))).every(Boolean), 'Vượt ải: cả ba máy vào trận, đội đúng 3 người');
  await host.evaluate(() => { const g = window.__game, m = g.vuc; for (const c of g.chars) m.slot(c).guard = m.time + 600; const k = setInterval(() => { const q = window.__game.vuc; if (q?.phase === 'prep' || q?.phase === 'gift') q.until = q.time; else clearInterval(k); }, 100); });
  ok((await Promise.all(all.map((p) => until(p, () => window.__game.vuc.phase === 'wave' && window.__game.vuc.mobs.list.length > 0, null, 30000)))).every(Boolean), 'Vượt ải: cả ba máy đều thấy quái');
}
const guard = (f) => f().catch((e) => { fails++; console.log('HỎNG', f.name, e.message.split('\n')[0]); });
const only = process.argv[2];
await Promise.all([...[['bomb', bombThenDm], ['tdm', tdmThenGg], ['two', twoSameTeam], ['vd', stagesAlone], ['five', stagesOfFive], ['three', stagesOfThree]].filter(([k]) => !only || k === only).map(([, f]) => guard(f))]);
ok(!errors.length, `không có lỗi trang${errors.length ? ': ' + [...new Set(errors)].slice(0, 5).join(' | ') : ''}`);
await browser.close();
await server.close();
process.exit(fails ? 1 : 0);
