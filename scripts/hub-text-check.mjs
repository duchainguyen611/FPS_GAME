/** Chữ ở sảnh: mỗi màn chụp một ảnh rồi đo nét chữ thật (kể cả dấu tiếng Việt), báo chỗ hai dòng đè nhau, chữ bị cắt hoặc tràn khỏi nút.
 *  node scripts/hub-text-check.mjs [thư mục ảnh] [rộng=1920] [cao=1080]. Đặt SHOT_URL để dùng máy chủ đang chạy (shot-server.mjs).
 *  Bảng Tạm dừng, Hết trận và màn chờ được mở ngay ở sảnh với số liệu mẫu, chỉ để đo chữ; ảnh của chúng chỉ lưu khi đặt MAU=1. */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const dir = process.argv[2] ?? 'production/qa/evidence/hub-font', W = +(process.argv[3] ?? 1920), H = +(process.argv[4] ?? 1080);
mkdirSync(dir, { recursive: true });
let base = process.env.SHOT_URL, server;
if (!base) { server = await createServer({ server: { port: 0, hmr: false }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } });
p.setDefaultTimeout(90000);
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await p.goto(base + 'play/', { waitUntil: 'load' });
await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'));
await p.evaluate(() => document.fonts.ready);

/** Nét chữ từng dòng đang thấy trên màn, và lỗi đè / cắt / tràn. */
const scan = () => p.evaluate(() => {
  const cx = document.createElement('canvas').getContext('2d'), lines = [], bad = [];
  const st = document.createElement('style');
  st.textContent = '*{pointer-events:auto!important}';
  document.head.append(st);
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = document.createRange();
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const e = n.parentElement;
    if (!n.data.trim() || !e || e.closest('script,style,svg,select')) continue;
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || !e.getClientRects().length) continue;
    // Gom ký tự theo từng dòng
    const rows = [];
    for (let i = 0; i < n.data.length; i++) {
      r.setStart(n, i); r.setEnd(n, i + 1);
      const q = r.getClientRects()[0];
      if (!q || !q.width) continue;
      let cur = rows[rows.length - 1];
      if (!cur || Math.abs(q.top - cur.top) > 2) rows.push(cur = { top: q.top, l: q.left, r: q.right, s: '' });
      cur.r = Math.max(cur.r, q.right); cur.s += n.data[i];
    }
    cx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    for (const c of rows) {
      const s = (cs.textTransform === 'uppercase' ? c.s.toUpperCase() : c.s).trim();
      if (!s) continue;
      const m = cx.measureText(s), y = c.top + m.fontBoundingBoxAscent;
      const k = { e, s, l: c.l, r: c.r, t: y - m.actualBoundingBoxAscent, b: y + m.actualBoundingBoxDescent };
      const hit = document.elementFromPoint((k.l + k.r) / 2, (k.t + k.b) / 2);
      if (!hit || !(hit === e || e.contains(hit) || hit.contains(e))) continue;   // đang bị bảng khác che
      let gone = false;
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const ac = getComputedStyle(a), q = a.getBoundingClientRect(), hide = ac.overflowY !== 'visible' || ac.overflowX !== 'visible';
        if (+ac.opacity < 0.05) gone = true;
        if (hide && a.scrollHeight <= a.clientHeight + 1 && (k.t < q.top - 0.5 || k.b > q.bottom + 0.5)) bad.push(`cắt dấu: "${s}" trong ${a.id || a.className || a.tagName}`);
        if (ac.overflowY === 'auto' && (k.b < q.top || k.t > q.bottom)) gone = true;
      }
      const box = e.closest('button,kbd,.fun-card');
      if (box) {
        const q = box.getBoundingClientRect();
        if (k.l < q.left - 0.5 || k.r > q.right + 0.5 || k.t < q.top || k.b > q.bottom) bad.push(`tràn nút: "${s}"`);
      }
      if (cs.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) bad.push(`bị …: "${s}"`);
      if (!gone && (k.r > innerWidth || k.b > innerHeight || k.t < 0)) bad.push(`ra ngoài màn: "${s}"`);
      if (!gone) lines.push(k);
    }
  }
  st.remove();
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], c = lines[j], x = Math.min(a.r, c.r) - Math.max(a.l, c.l), y = Math.min(a.b, c.b) - Math.max(a.t, c.t);
    if (x > 1 && y > -1) bad.push(`đè nhau ${y.toFixed(1)} px: "${a.s}" × "${c.s}"`);
  }
  // Khối chữ thả tự do đè lên bảng
  const vis = (s) => [...document.querySelectorAll(s)].filter((q) => q.getClientRects().length && getComputedStyle(q).visibility !== 'hidden');
  for (const f of vis('#hub-slogan, .hub-title, .hub-foot')) for (const q of vis('.hub-panel, .hub-bar, .fun-left')) {
    const a = f.getBoundingClientRect(), c = q.getBoundingClientRect(), x = Math.min(a.right, c.right) - Math.max(a.left, c.left), y = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
    if (f.textContent.trim() && x > 1 && y > 1) bad.push(`khối ${f.id || f.className} đè lên ${q.id || q.className} ${x.toFixed(0)}×${y.toFixed(0)}`);
  }
  for (const q of vis('.hub-panel, .hub-modal, .hub-bar, #hub-top')) if (q.scrollWidth > q.clientWidth + 1) bad.push(`tràn ngang: ${q.id || q.className}`);
  const top = [...document.querySelectorAll('#hub-top > *')].map((q) => q.getBoundingClientRect());
  for (let i = 1; i < top.length; i++) if (top[i].left < top[i - 1].right) bad.push('thanh đầu chật');
  return { n: lines.length, bad: [...new Set(bad)] };
});
const shot = async (name, keep = true) => {
  await p.mouse.move(W / 2, H - 2);
  await p.waitForTimeout(450);
  if (keep) await p.screenshot({ path: `${dir}/${name}_${W}.jpg`, quality: 88, type: 'jpeg' });
  const r = await scan();
  ok(!r.bad.length && r.n > 0, `${name}: ${r.n} dòng chữ${r.bad.length ? '\n       ' + r.bad.slice(0, 14).join('\n       ') : ', không dòng nào đè, cắt hay tràn'}`);
};

const sample = process.env.MAU === '1';
for (const m of await p.$$eval('#scr-normal [data-key="map"] button', (q) => q.map((e) => e.dataset.v))) {
  await p.click(`#scr-normal [data-key="map"] button[data-v="${m}"]`);
  await shot(`dau_thuong_${m}`);
}
await p.click('#tab-fun');
const cards = await p.$$('#fun-list .fun-card:not(.soon)');
for (let i = 0; i < cards.length; i++) { await cards[i].click(); await shot(`giai_tri_${i + 1}`); }
await p.click('#open-online'); await shot('online');
await p.click('#open-aim');
for (const d of ['clear', 'reflex', 'spray']) { await p.click(`#aim [data-drill="${d}"]`); await shot(`luyen_aim_${d}`); }
await p.click('#open-guns'); await shot('bo_suu_tap');
await p.click('#open-settings');
const nav = await p.$$('#set-nav button');
for (let i = 0; i < nav.length; i++) { await nav[i].click(); await shot(`cai_dat_${i + 1}`, i < 2 || i === nav.length - 1); }
await p.keyboard.press('Escape');
await p.evaluate(() => {
  document.getElementById('pause-mode').textContent = 'Đặt lõi · Cung Đình';
  document.getElementById('pause').classList.remove('hidden');
});
await shot('mau_tam_dung', sample);
await p.evaluate(() => { document.getElementById('pause-mode').textContent = 'Khởi động · Hạ bia'; document.getElementById('aim-tools').classList.remove('hidden'); document.getElementById('pause').classList.add('aim-open'); });
for (const d of ['spray', 'clear']) { await p.click(`#aim-tools [data-drill="${d}"]`); await shot(`mau_tam_dung_aim_${d}`, sample); }
await p.evaluate(() => {
  const $ = (i) => document.getElementById(i);
  $('pause').classList.add('hidden');
  $('end-mode').textContent = 'Đặt bom · Thành Phố'; $('end-title').textContent = 'ĐẶC NHIỆM THẮNG'; $('end-score').textContent = '13 : 9';
  const row = (n, i) => `<tr class="${i ? '' : 'me'}"><td>${n}</td><td>${20 - i}</td><td>${9 + i}</td><td>${2100 - i * 130}</td></tr>`;
  $('end-table').innerHTML = '<tr><th>Người chơi</th><th>Hạ</th><th>Chết</th><th>Sát thương</th></tr>' + ['Bạn', 'Tuấn', 'Hoàng Ấn', 'Đức Ộp'].map(row).join('');
  $('end').classList.remove('hidden');
});
await shot('mau_het_tran', sample);
await p.evaluate(() => { document.getElementById('end').classList.add('hidden'); document.getElementById('loading').classList.remove('hidden'); });
await shot('mau_man_cho', sample);
console.log(fails ? `${fails} mục HỎNG` : 'Đạt hết');
await b.close();
await server?.close();
process.exit(fails ? 1 : 0);
