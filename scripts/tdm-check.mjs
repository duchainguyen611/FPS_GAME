// Đấu đội 8 đấu 8 (Diem_Nong_Cap_Nhat_Dau_Doi_16_Nguoi.md mục 8): vào trận thật từ sảnh, thử sổ trang bị, điểm, hồi sinh, đổi giai đoạn, hết giờ.
// Chạy: node scripts/tdm-check.mjs → ảnh ở production/qa/evidence/tdm/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/tdm';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errors = [];
page.setDefaultTimeout(120000);
const T0 = Date.now(), lap = (m) => console.log(`[${((Date.now() - T0) / 1000).toFixed(1)}s] ${m}`);
page.on('pageerror', (e) => { errors.push(e.message); console.log('LỖI TRANG', e.message); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
// Ghi mọi lần khung hình đứng > 400 ms: `nghen` = luồng chính bị chặn lâu nhất trong lúc đó (hẹn giờ 20 ms cũng đứng) → lỗi game;
// nhỏ hơn nhiều so với `ms` → trình duyệt tự ngưng vẽ cửa sổ (mất tiêu điểm, bị che), không phải lỗi game
await page.addInitScript(() => { window.__gaps = []; window.__frames = 0; let l = performance.now(), tk = l, block = 0; setInterval(() => { const n = performance.now(); block = Math.max(block, n - tk); tk = n; }, 20);
  const f = () => { window.__frames++; const n = performance.now(); if (n - l > 400 && window.__game?.running) window.__gaps.push({ ms: Math.round(n - l), nghen: Math.round(Math.max(block, n - tk)), t: +window.__game.time.toFixed(1), focus: document.hasFocus(), vis: document.visibilityState }); l = n; block = 0; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
const shot = (n) => page.screenshot({ path: `${dir}/${n}.png` });
const ev = (f, a) => page.evaluate(f, a);
lap('trang sẵn sàng');
await page.click('#tab-fun');
await page.click('#teamdeathmatch');
await page.waitForTimeout(6000);
lap('sảnh');
await shot('01_sanh');
await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0, null, { timeout: 180000 });
lap('vào trận');
const s = await ev(() => { const g = window.__game, c = g.chars; return { n: c.length, blue: c.filter((x) => x.team === 'blue').length, map: g.map.id, teams: g.match.teams, nades: c.map((x) => x.grenades.length), armor: c.map((x) => x.armor), helmet: c.every((x) => x.helmet), prim: c.filter((x) => x.slots.primary).length, ids: new Set(c.map((x) => x.id)).size }; });
ok(s.n === 16 && s.blue === 8 && s.ids === 16 && s.map === 'sa_pa' && s.teams, `16 người, 8 mỗi đội, ở Sa Pa (${s.n}/${s.blue}/${s.map})`);
ok(s.nades.every((n) => n === 4) && s.armor.every((a) => a === 100) && s.helmet && s.prim === 0, `đầu trận 4 lựu, đủ giáp người + giáp đầu, không súng chính (lựu ${s.nades})`);
const looks = await ev(async () => { const { rosterOf } = await import('/src/game/roster.ts'); const c = window.__game.chars; return ['blue', 'orange'].map((t) => new Set(c.filter((x) => x.team === t).map((x) => rosterOf(x.side === 'defend' ? 'police' : 'thief', x.id).id)).size); });
ok(looks.join() === '8,8', `mỗi đội 8 người không trùng mẫu (${looks})`);
await page.waitForFunction(() => window.__game.match.phase === 'live', null, { timeout: 30000 });
await shot('02_vao_tran');
// Đứng yên cho kiểm thử: bot thôi nghĩ
await ev(() => { const g = window.__game; g.__bots = g.bots.splice(0); g.player.health = 100; });
const pick = () => ev(() => ({ open: !document.querySelector('.gg-picker').classList.contains('hidden'), n: document.querySelectorAll('.gg-picker .gs-grid button').length, title: document.querySelector('.gg-picker .gs-tabs .on')?.textContent }));
const gunNow = () => ev(() => { const s = window.__game.player.slots; return s.primary?.def.id ?? s.secondary?.def.id; });
ok(await gunNow() === 'deagle', `2 phút đầu: súng lục (${await gunNow()})`);
await page.keyboard.press('KeyB'); await page.waitForTimeout(300);
ok(!(await pick()).open, 'còn sống bấm B: không mở bảng');
// Điểm + hồi sinh
const kill = (a, b, guard = true) => ev(([a, b, guard]) => { const g = window.__game, f = (k) => k === 'me' ? g.player : g.chars.filter((c) => c !== g.player && (c.team === g.player.team) === (k === 'ally') && c.alive)[0]; const x = f(a), y = f(b); if (guard) y.spawnProtectedUntil = 0; const s0 = { ...g.match.score }; g.applyDamage(x, y, x.weapon.def, 999, 1, 'chest', 5); return { alive: y.alive, id: y.id, d: g.match.score[g.player.team] - s0[g.player.team], e: g.match.score[g.player.team === 'blue' ? 'orange' : 'blue'] - s0[g.player.team === 'blue' ? 'orange' : 'blue'] }; }, [a, b, guard]);
let k = await kill('me', 'enemy');
ok(!k.alive && k.d === 1 && k.e === 0, 'hạ địch: đội mình +1 đúng một lần');
k = await kill('me', 'ally');
ok(k.d === 0 && k.e === 0, 'hạ đồng đội (ép thẳng sát thương): không điểm');
k = await kill('me', 'me');
ok(k.d === 0 && k.e === 0, `tự sát: không điểm (${JSON.stringify(k)})`);
if (await ev(() => window.__game.player.alive)) await kill('enemy', 'me');
const t0 = await ev(() => window.__game.time);
await page.waitForTimeout(500);
await page.keyboard.press('KeyB'); await page.waitForTimeout(300);
const pk = await pick();
ok(pk.open && pk.n === 10, `chết bấm B: mở bảng ${pk.n} súng lục`);
await shot('04_chet_bam_B');
await page.evaluate(() => document.querySelector('.gg-picker .gs-grid button:nth-child(3)').click()); await page.waitForTimeout(200);
ok(!(await pick()).open, 'bấm 3: chọn xong bảng đóng');
const got = 'usp_s';
await page.waitForFunction(() => window.__game.player.alive, null, { timeout: 8000 }).catch(async () => ok(false, 'không hồi sinh: ' + JSON.stringify(await ev(() => { const g = window.__game; return { paused: g.paused, t: g.time, dead: g.player.deathTime, pk: g.ggPicker, phase: g.match.phase, left: g.match.timeLeft, focus: document.hasFocus(), khung: window.__frames, dung: window.__gaps }; }))));
const re = await ev(() => { const p = window.__game.player; return { t: window.__game.time, hp: p.health, n: p.grenades.length, giap: p.armor === 100 && p.helmet, sec: p.slots.secondary?.def.id, prot: p.spawnProtectedUntil - window.__game.time }; });
ok(Math.abs(re.t - t0 - 3) < 0.2, `hồi sinh sau ${(re.t - t0).toFixed(2)} s`);
ok(re.hp === 100 && re.n === 4 && re.giap && re.sec === got && re.prot > 0.6 && re.prot <= 1, `hồi sinh đầy máu, đủ giáp + mũ, 4 lựu, giữ ${re.sec}, máu ${re.hp}, lựu ${re.n}, bảo vệ ${re.prot.toFixed(1)} s`);
await page.bringToFront(); await page.mouse.click(800, 700); await page.waitForTimeout(500);
await page.keyboard.down('Tab'); await page.waitForTimeout(400); ok(await ev(() => !document.getElementById('scoreboard').classList.contains('hidden') && document.querySelectorAll('#scoreboard .br[data-id]').length === 16), `giữ Tab: bảng điểm 16 người (${await ev(() => JSON.stringify({ khoaChuot: window.__game.input.locked, tamDung: window.__game.paused, tab: window.__game.input.isDown('Tab'), focus: document.hasFocus() }))})`); await shot('05_bang_diem'); await page.keyboard.up('Tab');
// Đổi nhóm súng theo giờ (tua đồng hồ trận)
for (const [at, id] of [[120, 'nova'], [240, 'mp7'], [360, 'm249'], [480, 'awp'], [600, 'ak47']]) {
  await ev((at) => { const g = window.__game; g.player.health = 100; g.match.roundElapsed = at - 0.4; g.match.timeLeft = 720 - at + 0.4; }, at);
  const before = await gunNow();
  await page.waitForTimeout(900);
  const all = await ev(() => new Set(window.__game.chars.filter((c) => c.alive).map((c) => c.gg.level)).size);
  ok(await gunNow() === id && before !== id && all === 1, `giây ${at}: ${before} → ${await gunNow()}, cả phòng chung nhóm`);
  await shot(`06_nhom_${at}`);
}
// Trả bot lại, đo khung hình 20 giây
await ev(() => { const g = window.__game; g.bots.push(...g.__bots); });
const fps = await ev(() => new Promise((res) => { const d = []; let l = performance.now(); const end = l + 20000; const f = (t) => { d.push(t - l); l = t; if (t < end) requestAnimationFrame(f); else { d.shift(); const sum = d.reduce((a, b) => a + b, 0); d.sort((a, b) => a - b); res({ fps: +(d.length / sum * 1000).toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), p99: +d[Math.floor(d.length * 0.99)].toFixed(1), max: +d.at(-1).toFixed(1), heapMB: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6) }); } }; requestAnimationFrame(f); }));
console.log('KHUNG HÌNH 16 người, Sa Pa, mức Cao, 1600x900:', JSON.stringify(fps));
await shot('08_giao_tranh');
// Hết giờ khi đang chờ hồi sinh
await ev(() => { const g = window.__game; g.match.timeLeft = 1; g.match.roundElapsed = 719; });
if (await ev(() => window.__game.player.alive)) await kill('enemy', 'me');
await page.waitForTimeout(6000);
const end = await ev(() => { const g = window.__game; return { over: g.match.phase, alive: g.player.alive, score: g.match.score, win: g.match.matchWinner, shown: !document.getElementById('end').classList.contains('hidden'), text: document.getElementById('end').innerText.slice(0, 120) }; });
ok(end.over === 'over' && !end.alive, `hết giờ lúc chờ hồi sinh: không hồi sinh nữa (${JSON.stringify(end)})`);
await shot('09_ket_qua');
console.log('KHUNG ĐỨNG > 400 ms:', JSON.stringify(await ev(() => window.__gaps)));
ok(!errors.length, `không lỗi trang (${errors.length})`);
console.log(fails ? `${fails} mục HỎNG` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close();
process.exit(fails ? 1 : 0);
