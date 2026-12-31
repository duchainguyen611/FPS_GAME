/**
 * Màn hình tải trận khi chơi online: chủ phòng và một khách, máy khách mạng chậm. Cần mạng (máy chủ tìm phòng PeerJS công cộng).
 *   node scripts/serve-static.mjs 5391   rồi   node scripts/online-load-check.mjs [cho|cham|huy] [thư mục ảnh]
 * cho: chủ phòng chờ khách tải xong, hai máy mở màn cùng lúc, chơi lại nhanh. cham: khách quá giờ chờ vào sau. huy: khách tải lỗi rồi rời, và chủ phòng hủy.
 */
import { chromium } from 'playwright';
const what = process.argv[2] ?? 'cho', dir = process.argv[3], url = process.env.URL ?? 'http://localhost:5391/play/?taihet';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const t0 = Date.now(), sec = (ms) => (ms / 1000).toFixed(1); let bad = 0;
const ok = (pass, name, more = '') => { if (!pass) bad++; console.log(`${sec(Date.now() - t0)}s`, pass ? 'ĐẠT ' : 'HỎNG', name, more); };
async function open(name, hurry) {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); p.setDefaultTimeout(50000);
  p.on('pageerror', (e) => { bad++; console.log(`LỖI [${name}]`, e.stack?.slice(0, 300)); });
  await p.addInitScript((hurry) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    if (hurry) { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 60000 ? 1500 : ms, ...a); }   // rút giờ chờ cả phòng 60 giây còn 1,5
    // Ghi lại mọi dòng chữ đã hiện và lúc mở màn
    window.__log = []; addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const l = document.getElementById('match-load'); if (!l) return; const t = l.classList.contains('hidden') ? '-' : l.querySelector('.ml-text').textContent; if (window.__log.at(-1)?.[0] !== t) window.__log.push([t, Date.now()]); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }));
  }, hurry);
  // Từ lúc ở sảnh game đã tải trước trận đang chọn: muốn khách tải lỗi thì phải chặn ngay từ khi mở trang
  if (what === 'huy' && name === 'Khách') await p.route(/\/assets\/(map|fp\/thief)\//, (r) => r.abort());
  await p.goto(url); await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
  await p.click('#open-online'); await p.fill('#on-name', name); return p;
}
/** Trận xong thì phòng đóng: chủ phòng tạo phòng mới, chờ mã đổi. */
const newRoom = async () => { const was = await host.textContent('#on-code-v'); await host.click('#on-create', { timeout: 8000 }); await host.waitForFunction((was) => { const v = document.getElementById('on-code-v').textContent; return v.length >= 5 && v !== was; }, was, { timeout: 15000 }); };
const [host, guest] = await Promise.all([open('Chủ', what === 'cham'), open('Khách')]);
const state = (p) => p.evaluate(() => ({ chạy: window.__game.running, nhật_ký: window.__log.slice(-5).map((x) => x[0]), phòng: document.getElementById('on-status')?.textContent, giữ: window.__game.hold }));
const inMatch = (p, ms) => p.waitForFunction(() => window.__game.running && document.getElementById('match-load').classList.contains('hidden'), null, { timeout: ms ?? 30000 }).then(() => true, async () => { console.log('   chưa vào trận:', JSON.stringify(await state(p))); return false; });
const texts = (p) => p.evaluate(() => window.__log.map((x) => x[0])), openedAt = (p) => p.evaluate(() => window.__log.filter((x) => x[0] === '-').at(-1)?.[1] ?? 0);
const net = await guest.context().newCDPSession(guest); await net.send('Network.enable');
const slow = (mbit, offline = false) => net.send('Network.emulateNetworkConditions', { offline, latency: 20, downloadThroughput: mbit ? mbit * 125000 : -1, uploadThroughput: -1 });
try {
  await host.click('#on-create'); await host.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5);
  await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join');
  await host.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2);
  console.log(`${sec(Date.now() - t0)}s hai máy trong phòng`);
  if (what === 'cho') {
    await slow(30); let at = Date.now(); await host.click('#on-go');
    ok(await guest.waitForSelector('#match-load:not(.hidden)', { timeout: 3000 }).then(() => true, () => false), 'khách hiện màn hình tải ngay');
    await host.waitForFunction(() => /chờ 1 người/.test(document.querySelector('.ml-text').textContent)); ok(true, 'chủ phòng tải xong, chờ khách', await host.textContent('.ml-text'));
    if (dir) await Promise.all([host.screenshot({ path: `${dir}/online-chu-cho.png` }), guest.screenshot({ path: `${dir}/online-khach-tai.png` })]);
    ok((await Promise.all([inMatch(host), inMatch(guest)])).every(Boolean), `lần 1: cả hai vào trận sau ${sec(Date.now() - at)} giây`);
    const gap = Math.abs(await openedAt(host) - await openedAt(guest)); ok(gap < 1500, 'hai máy mở màn cách nhau', `${gap} ms`);
    ok(await guest.evaluate(() => window.__game.chars.length === 10 && window.__game.player.alive), 'khách: đủ 10 người, còn sống');
    await host.evaluate(() => document.getElementById('quit').click()); await guest.waitForFunction(() => !window.__game.running);
    console.log('   sau trận, khách thấy:', await guest.evaluate(() => document.getElementById('on-status')?.textContent));
    await host.waitForTimeout(500);
    await newRoom();
    if (await guest.isVisible('#on-join')) { await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join'); await host.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2); }
    at = Date.now(); await host.click('#on-go'); ok((await Promise.all([inMatch(host), inMatch(guest)])).every(Boolean), `lần 2: cả hai vào trận sau ${sec(Date.now() - at)} giây`);
  } else if (what === 'cham') {
    await slow(30); await host.click('#on-go'); ok(await inMatch(host), 'hết giờ chờ, chủ phòng vào trận trước');
    ok(await guest.evaluate(() => !document.getElementById('match-load').classList.contains('hidden')), 'khách vẫn đang tải'); ok(await inMatch(guest), 'khách tải xong thì vào trận đang chơi');
    await guest.waitForTimeout(1500); const pos = (p) => p.evaluate(() => { const g = window.__game, c = g.chars.find((c) => c.name === 'Khách'); return [g.chars.length, c.pos.x, c.pos.z, g.match.phase]; });
    const [a, c] = [await pos(host), await pos(guest)]; ok(a[0] === c[0] && Math.hypot(a[1] - c[1], a[2] - c[2]) < 1 && a[3] === c[3], 'hai máy khớp trạng thái', JSON.stringify([a, c]));
  } else {
    await guest.route(/\/assets\/(map|fp\/thief)\//, (r) => r.abort()); await host.click('#on-go'); await guest.waitForSelector('.ml-acts:not(.hidden)');
    ok(true, 'khách không tải được: báo lỗi', await guest.textContent('.ml-text')); await guest.click('.ml-back');
    ok(await inMatch(host), 'khách về sảnh, chủ phòng vào trận không phải chờ'); ok(await guest.isVisible('#on-join') && !(await guest.evaluate(() => window.__game.running)), 'khách ở lại sảnh', await guest.evaluate(() => document.getElementById('on-status')?.textContent));
    await host.evaluate(() => document.getElementById('quit').click()); await host.waitForTimeout(500);
    await newRoom();
    await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join'); await host.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2);
    await host.click('#on-go'); await guest.waitForSelector('.ml-acts:not(.hidden)', { timeout: 15000 }).catch(() => {});
    await host.evaluate(() => dispatchEvent(new Event('pagehide'))); await guest.waitForFunction(() => document.getElementById('match-load').classList.contains('hidden'));
    ok(true, 'chủ phòng biến mất lúc khách đang báo lỗi: màn hình tải tự đóng'); await guest.unroute(/\/assets\/(map|fp\/thief)\//);
    await guest.click('#tab-normal'); await guest.click('#play'); ok(await inMatch(guest), 'khách không bị kẹt, chơi đơn được ngay');
  }
} catch (e) { ok(false, 'chạy hết', e.message.slice(0, 250)); console.log('chủ:', (await texts(host)).slice(-4), 'khách:', (await texts(guest)).slice(-4)); }
await b.close(); console.log(bad ? `${bad} mục hỏng` : 'TẤT CẢ ĐẠT'); process.exit(bad ? 1 : 0);
