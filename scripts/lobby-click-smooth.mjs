/**
 * Đo độ mượt khi bấm ở sảnh: rê chuột thật, bấm lần lượt mọi tab, chế độ, bản đồ, Cài đặt; 
 * PART=1: tải bị kẹt phải vào sảnh trước, bản đồ còn thiếu; PART=2: như người chơi thật, mọi thứ xong ở màn hình chờ (`?taihet`).
 *   URL=http://localhost:5317/ node scripts/lobby-click-smooth.mjs
 * Mỗi lần bấm in: nhấn chuột → khung hình kế hiện ra (ms), khung chậm nhất trong 0,5 giây sau đó, và hàm gây khựng (Long Animation Frames).
 * ALL=1: in cả lần bấm mượt. Đạt khi không lần nào > 50 ms.
 */
import { chromium } from 'playwright';
const url = process.env.URL ?? 'http://localhost:5317/', LIMIT = 50;
let b;
for (const channel of ['chrome', 'msedge', undefined]) try { b = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
p.setDefaultTimeout(180000);
p.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await p.addInitScript(() => {
  localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0.3 }));
  window.__loaf = [];
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__loaf.push({ t: e.startTime, d: e.duration, s: e.scripts.map((s) => ({ d: Math.round(s.duration), f: `${s.sourceFunctionName || s.invoker} ${s.sourceURL.split('/').pop().split('?')[0]}:${s.sourceCharPosition}`, layout: Math.round(s.forcedStyleAndLayoutDuration) })).sort((x, y) => y.d - x.d).slice(0, 3) }); }).observe({ type: 'long-animation-frame', buffered: true });
  } catch { /* trình duyệt cũ */ }
});
const TAB = (s) => `.hub-tab[data-screen="${s}"]`, MAP = (id) => `#scr-normal .seg[data-key="map"] button[data-v="${id}"]`;
const STEPS = [
  ['tab Đấu giải trí', TAB('fun')], ['Vua súng', '#gungame'], ['Đấu đội', '#teamdeathmatch'], ['Đại Dịch', '#infection'], ['Vượt ải', '#vucda'], ['Tử chiến', '#deathmatch'],
  ['tab Chơi online', TAB('online')], ['tab Bộ sưu tập', TAB('guns')], ['tab Khởi động', TAB('aim')], ['bài Ghìm súng', '#aim [data-drill="spray"]'], ['bài Hạ bia', '#aim [data-drill="clear"]'], ['tab Đặt bom', TAB('normal')],
  ['bản đồ Ngõ Nhỏ', MAP('ha_noi')], ['bản đồ Thành Phố', MAP('sai_gon')], ['bản đồ Phố Biển', MAP('da_nang')], ['bản đồ Cung Đình', MAP('hue')],
  ['mở Cài đặt', TAB('settings')], ['đóng Cài đặt', '#close-settings'],
];
/** Mở game, chờ vào sảnh, gắn đồng hồ đo mỗi lần nhấn chuột. */
const open = async (query) => { await p.goto(url + 'play/' + query); await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden')); await p.evaluate(() => {
  // Từ lúc hệ điều hành báo nhấn chuột (timeStamp) tới khung hình kế, rồi khung chậm nhất trong 0,5 giây sau
  addEventListener('pointerdown', (e) => {
    const r = window.__r = { t0: e.timeStamp, wait: performance.now() - e.timeStamp, first: 0, max: 0, done: false }; let last = performance.now();
    const tick = () => { const now = performance.now(); if (!r.first) r.first = now - r.t0; r.max = Math.max(r.max, now - last); last = now; if (now - r.t0 < 500) requestAnimationFrame(tick); else r.done = true; };
    requestAnimationFrame(tick);
  }, true);
}); };
let bad = 0, at = [800, 450];
/** Bấm hết các bước bằng chuột thật: rê tới nút rồi nhấn, nghỉ `rest` ms giữa hai lần. `still`: để yên chuột trên nút chừng đó rồi mới nhấn. */
async function round(name, { rest = 100, still = 0, count = true } = {}) {
  const rows = [];
  for (const [label, sel] of STEPS) {
    const box = await p.locator(sel).first().boundingBox();
    if (!box) { console.log(`  ?? không thấy nút ${label}`); continue; }
    const to = [box.x + Math.min(box.width / 2, 60), box.y + box.height / 2];
    for (let i = 1; i <= 8; i++) { await p.mouse.move(at[0] + (to[0] - at[0]) * i / 8, at[1] + (to[1] - at[1]) * i / 8); await p.waitForTimeout(12); }
    at = to;
    if (still) await p.waitForTimeout(still);
    await p.mouse.down(); await p.mouse.up();
    await p.waitForFunction(() => window.__r?.done);
    const r = await p.evaluate(() => { const r = window.__r; r.loaf = window.__loaf.filter((e) => e.t + e.d > r.t0 - 5 && e.t < r.t0 + 500).map((e) => `${Math.round(e.d)} ms @${Math.round(e.t - r.t0)}: ${e.s.map((s) => `${s.d} ${s.f}${s.layout > 5 ? ` (bố cục ${s.layout})` : ''}`).join(' + ')}`); return r; });
    const slow = Math.max(r.first, r.max) > LIMIT;
    if (slow && count) bad++;
    rows.push(r);
    if (slow || process.env.ALL) console.log(`  ${slow ? 'CHẬM' : 'mượt'} ${label}: khung kế ${r.first.toFixed(0)} ms, chậm nhất ${r.max.toFixed(0)} ms${r.loaf.length ? '\n       ' + r.loaf.join('\n       ') : ''}`);
    await p.waitForTimeout(rest);
  }
  const worst = (k) => Math.max(...rows.map((r) => r[k])).toFixed(0), left = await p.evaluate((l) => l.filter((id) => window.__game && !window.__game.mapBuilt(id)).length, MAPS_ALL);
  console.log(`${name}: ${rows.length} lần bấm, bấm → khung kế chậm nhất ${worst('first')} ms, khung chậm nhất ${worst('max')} ms, còn ${left} bản đồ chưa dựng`);
}
const MAPS_ALL = ['da_nang', 'sai_gon', 'ha_noi', 'co_lang', 'sa_pa', 'khe_vong', 'hue'];
const PART = process.env.PART ?? 'all';
if (PART !== '2') {
  await open('');
  await round('Lượt 1 (vừa vào sảnh)');
  await round('Lượt 2 (để yên chuột trên nút 1,2 giây rồi bấm, máy đang dựng ngầm)', { still: 1200 });
}
if (PART !== '1') {
  await open('?taihet');
  await round('Lượt cuối (mọi thứ đã xong ở màn hình chờ)');
}
console.log(bad ? `CHƯA ĐẠT: ${bad} lần > ${LIMIT} ms` : `ĐẠT: không lần nào > ${LIMIT} ms`);
await b.close();
process.exit(bad ? 1 : 0);
