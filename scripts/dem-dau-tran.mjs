/**
 * Số đếm lùi đầu trận: ghi mọi lần hiện số và đọc số từ lúc bấm vào trận, xem có số nào đếm hai lần hoặc đếm khi màn hình tải còn che.
 *   node scripts/dem-dau-tran.mjs [tu,vua,doi,dich,vuc,bom]  (mỗi chế độ một trang, chạy song song hai trang)
 * on:tu, on:dich…: phòng online, chủ phòng và một khách (cần mạng, máy chủ tìm phòng PeerJS công cộng).
 * Nối hai chế độ bằng dấu + (vd. tu+dich): chơi chế độ đầu, về sảnh rồi vào chế độ sau, chỉ in chế độ sau.
 */
import { createServer } from 'vite'; import { chromium } from 'playwright';
const want = (process.argv[2] ?? 'tu,vua,doi,dich,vuc,bom').split(','), TAB = { vuc: '#vucda', vua: '#gungame', doi: '#teamdeathmatch', tu: '#deathmatch', dich: '#infection' };
const server = await createServer({ cacheDir: 'node_modules/.vite-dem', server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen();
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const SEG = { tu: 'dm', vua: 'gg', doi: 'tdm', dich: 'inf', vuc: 'vd', bom: 'bomb' };
/** Mở game và gắn bộ ghi: mọi lần hiện số, đọc số, lúc mở màn. */
async function page() {
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), err = []; p.setDefaultTimeout(110000); p.on('pageerror', (e) => err.push(e.message.slice(0, 160)));
  await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'on', music: 'off', ambient: 'off', volume: 0.5, difficulty: 'normal' })));
  await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' }); await p.waitForFunction(() => !!window.__game);
  await p.evaluate(() => {
    const g = __game, names = new Map(), log = window.__log = []; window.__gaps = [];
    const cover = () => { const e = document.querySelector('#match-load'); if (!e || e.classList.contains('hidden') || !e.checkVisibility()) return 0; return +getComputedStyle(e).opacity; };
    const put = (what) => log.push({ t: performance.now(), what, che: +cover().toFixed(2), nhap: g.rehearsing, giu: g.hold, ctx: g.audio.ctx?.state });
    const real = g.audio.playAnnouncer.bind(g.audio);
    g.audio.playAnnouncer = (n, k) => { const r = real(n, k); void g.audio.clips.get(n)?.then((x) => x && names.set(x, n)); if (k !== 0) put('gọi đọc ' + n); return r; };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { const me = this; queueMicrotask(() => { const n = names.get(me.buffer); if (n && /^num_|^go$/.test(n)) put('LOA ' + n); }); return start.apply(this, a); };
    const msg = g.hud.message.bind(g.hud); g.hud.message = (h, s) => { if (/^(\d+|Bắt đầu!)</.test(h)) put('chữ ' + h.split('<')[0]); return msg(h, s); };
    let last = -1; const obs = () => { const n = document.querySelector('.inf-count')?.textContent ?? ''; if (n !== last) { last = n; if (n) put('chữ quái ' + n); } requestAnimationFrame(obs); }; obs();
    let was = true, at = 0, prev = performance.now(); const watch = (t) => { const c = cover() > 0.02; if (was && !c && g.running && !g.rehearsing) { put('MỞ MÀN'); at = t; } was = c; if (at && t - at < 4000) window.__gaps.push([Math.round(t - at), Math.round(t - prev)]); prev = t; requestAnimationFrame(watch); }; requestAnimationFrame(watch);
  });
  return { p, err };
}
async function report(name, { p, err }) {
  const { log, gaps } = await p.evaluate(() => ({ log: window.__log, gaps: window.__gaps })), t0 = log.find((x) => x.what === 'MỞ MÀN').t, heard = log.filter((x) => x.what.startsWith('LOA ')).map((x) => x.what);
  console.log(`== ${name} (giây tính từ lúc mở màn)\n` + log.map((x) => `  ${((x.t - t0) / 1000).toFixed(2).padStart(7)}  ${x.what}${x.nhap ? '  [chạy nháp]' : ''}${x.giu ? '  [đang giữ]' : ''}${x.che ? `  [màn hình tải che ${x.che}]` : ''} ${x.ctx}`).join('\n')
    + `\n  số đọc hai lần: ${heard.filter((n, i) => heard.indexOf(n) !== i).join(', ') || 'không'} | khung chậm nhất 4 giây đầu: ${gaps.map((g) => g[1]).sort((a, c) => c - a).slice(0, 4).join(', ')} ms${err.length ? ' | LỖI ' + err.join(' / ') : ''}`);
  await p.context().close();
}
async function one(pair) {
  if (pair.startsWith('on:')) return online(pair.slice(3));
  const list = pair.split('+'), mode = list.at(-1), it = await page(), { p } = it;
  const enter = async (m) => { if (m === 'bom') { await p.evaluate(() => document.querySelector('#tab-play, #tab-normal, #tab-bomb')?.click()); await p.click('#play'); } else { await p.click('#tab-fun'); await p.click(TAB[m]); await p.click('#dm-start'); } await p.waitForFunction(() => window.__log.some((x) => x.what === 'MỞ MÀN')); };
  for (const m of list.slice(0, -1)) { await enter(m); await p.waitForTimeout(1500); await p.evaluate(() => { window.__game.input.onUnlock?.(); document.querySelector('#quit').click(); window.__log.length = window.__gaps.length = 0; }); await p.waitForTimeout(600); }
  await enter(mode); await p.waitForTimeout(5500);

  await report(pair, it);
}
async function online(mode) {
  const host = await page(), guest = await page(), at = async (x, name) => { await x.p.click('#open-online'); await x.p.fill('#on-name', name); };
  await at(host, 'Chủ'); await host.p.click('#on-create'); await host.p.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5);
  await at(guest, 'Khách'); await guest.p.fill('#on-code', await host.p.textContent('#on-code-v')); await guest.p.click('#on-join');
  await host.p.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2);
  await host.p.click(`#on-modeseg button[data-v="${SEG[mode]}"]`); await host.p.waitForTimeout(400); await host.p.click('#on-go');
  await Promise.all([host, guest].map((x) => x.p.waitForFunction(() => window.__log.some((v) => v.what === 'MỞ MÀN')))); await host.p.waitForTimeout(5500);
  await report(`${mode} online, chủ phòng`, host); await report(`${mode} online, khách`, guest);
}
const q = [...want]; await Promise.all([0, 1].map(async () => { for (let m; (m = q.shift());) await one(m).catch((e) => console.log('==', m, 'HỎNG', e.message.slice(0, 200))); }));
await b.close(); await server.close(); process.exit(0);
