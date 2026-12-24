// Bốc nhân vật theo chế độ: bấm nút sảnh thật nhiều lần, chặn lại ngay trước lúc dựng trận để đếm phe + mẫu.
// Sau đó vào Đấu đội tới khi trúng khủng bố, chụp màu giao diện. Chạy: node scripts/pick-check.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.evaluate(() => {
  const g = window.__game, P = Object.getPrototypeOf(g);
  window.__pick = [];
  for (const k of ['startMatch', 'startDeathmatch', 'startGunGame', 'startTeamDeathmatch']) g[k] = () => window.__pick.push(`${g.settings[k === 'startMatch' ? 'side' : 'dmSide']}-${g.playerVariant}`);
  window.__restore = () => { for (const k of ['startMatch', 'startDeathmatch', 'startGunGame', 'startTeamDeathmatch']) delete g[k]; void P; };
});
const rolls = (setup, again, start, n) => page.evaluate(async ({ setup, again, start, n }) => {
  for (const s of setup) document.querySelector(s).click();
  window.__pick = [];
  const t = performance.now();
  while (window.__pick.length < n && performance.now() - t < 60000) {
    const k = window.__pick.length;
    if (again) document.querySelector(again).click();
    document.querySelector(start).click();
    while (window.__pick.length === k && performance.now() - t < 60000) await new Promise((r) => setTimeout(r, 10));
    while (document.querySelector(start).disabled) await new Promise((r) => setTimeout(r, 10));
  }
  return window.__pick;
}, { setup, again, start, n });
const sum = (a) => ({ side: [...new Set(a.map((x) => x.split('-')[0]))].sort().join('+'), kinds: new Set(a).size, n: a.length });
// Đấu thường: đội đứng ở sảnh đổi mỗi lần mở màn, vào trận thật thì đúng đội hình đó
const crews = await page.evaluate(async () => {
  document.querySelector('[data-key="side"] [data-v="attack"]').click();
  const out = [];
  for (let i = 0; i < 12; i++) { document.querySelector('#tab-normal').click(); out.push(window.__game.lobbySpec.map((s) => s.variant).join()); await new Promise((r) => setTimeout(r, 30)); }
  return out;
});
ok(new Set(crews).size > 8 && crews.every((c) => new Set(c.split(',')).size === 5), `Đấu thường: sảnh bốc 5 mẫu khác nhau, đổi mỗi lần mở: ${crews.slice(0, 4).join(' | ')}`);
await page.waitForTimeout(1500);
await page.screenshot({ path: 'production/qa/evidence/lobby16/dau_thuong_ngau_nhien.png' });
const real = await page.evaluate(async () => {
  const g = window.__game, { rosterOf } = await import('/src/game/roster.ts');
  const lobby = g.lobbySpec.map((s) => rosterOf('thief', s.variant).id);
  window.__stub = g.startMatch; delete g.startMatch;
  document.querySelector('#play').click();
  while (!g.running) await new Promise((r) => setTimeout(r, 50));
  const team = g.chars.filter((c) => c.team === g.player.team);
  return { lobby, match: team.map((c) => rosterOf('thief', c.id).id), first: team[0] === g.player, side: g.player.side };
});
ok(real.first && real.side === 'attack' && real.lobby.join() === real.match.join(), `Đấu thường vào trận đúng đội ở sảnh: ${JSON.stringify(real)}`);
await page.waitForTimeout(2500);
await page.screenshot({ path: 'production/qa/evidence/lobby16/dau_thuong_vao_tran.png' });
await page.evaluate(() => { document.querySelector('#quit').click(); window.__game.startMatch = window.__stub; });
await page.waitForFunction(() => !window.__game.running);
let r;
r = sum(await rolls(['#tab-fun', '#deathmatch', '#fun-side [data-v="defend"]'], '#deathmatch', '#dm-start', 80));
ok(r.side === 'defend' && r.kinds === 8, `Tử chiến chọn Đặc nhiệm: ${JSON.stringify(r)}`);
r = sum(await rolls(['#tab-fun', '#gungame'], '#gungame', '#dm-start', 140));
ok(r.side === 'attack+defend' && r.kinds === 16, `Vua súng: ${JSON.stringify(r)}`);
r = sum(await rolls(['#tab-fun', '#teamdeathmatch'], '#teamdeathmatch', '#dm-start', 140));
ok(r.side === 'attack+defend' && r.kinds === 16, `Đấu đội: ${JSON.stringify(r)}`);
ok(await page.evaluate(() => window.__game.settings.dmSide) === 'defend', 'lựa chọn phe của Tử chiến không bị chế độ khác ghi đè');
// Màu giao diện khi trúng khủng bố
await page.evaluate(async () => { window.__restore(); const x = Math.random; Math.random = () => 0.2; document.querySelector('#teamdeathmatch').click(); Math.random = x; document.querySelector('#dm-start').click(); });
await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live' && window.__game.match.score.blue + window.__game.match.score.orange > 2);
await page.waitForTimeout(3000);
const col = await page.evaluate(() => { const g = window.__game; return { side: g.player.side, mine: document.querySelectorAll('#row-blue .portrait.orange').length, foes: document.querySelectorAll('#row-orange .portrait.blue').length }; });
ok(col.side === 'attack' && col.mine === 8 && col.foes === 8, `đội khủng bố màu cam, địch màu xanh ${JSON.stringify(col)}`);
await page.screenshot({ path: 'production/qa/evidence/tdm/12_mau_khung_bo.png' });
console.log(fails ? `CÓ ${fails} MỤC HỎNG` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close();
