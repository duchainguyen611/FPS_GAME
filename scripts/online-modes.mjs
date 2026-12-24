// Kiểm tra chơi online Tử chiến / Vua súng + độ khó bot ở phòng chờ (người dùng 2026-12-22).
// Mỗi chế độ một phòng mới, hai cửa sổ: chủ phòng tạo phòng, "Khách" vào bằng mã. Cần mạng (máy chủ tìm phòng PeerJS công cộng).
// Chạy: node scripts/online-modes.mjs [gg|dm|bomb ...] → ảnh ở production/qa/evidence/online-modes/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/online-modes';
mkdirSync(dir, { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['bomb', 'gg', 'dm'];
const server = await createServer({ server: { port: 0 }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử trình duyệt tiếp theo */ }
}
let fails = 0;
const ok = (cond, msg) => { if (!cond) fails++; console.log(cond ? 'ĐẠT ' : 'HỎNG', msg); };
const errors = [];
async function open(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[${name}] ${e.message}`); console.warn(`[${name}] pageerror:`, e.message); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#open-online');
  await page.fill('#on-name', name);
  return page;
}
/** Phòng mới với 2 người. */
async function room() {
  const host = await open('Chủ');
  await host.click('#on-create');
  await host.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5, null, { timeout: 30000 });
  const code = await host.textContent('#on-code-v');
  const guest = await open('Khách');
  await guest.fill('#on-code', code);
  await guest.click('#on-join');
  await host.waitForFunction(() => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2, null, { timeout: 30000 });
  return { host, guest, close: () => Promise.all([host.context().close(), guest.context().close()]) };
}
const until = (page, fn, arg, ms = 10000) => page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
/** Chủ phòng cho nhân vật `name` hạ n người (bot) bằng súng đang cầm. */
const giveKills = (host, name, n) => host.evaluate(({ name, n }) => {
  const g = window.__game, a = g.chars.find((c) => c.name === name);
  for (let i = 0; i < n; i++) {
    const v = g.chars.find((c) => c.alive && !c.human && c !== a);
    v.spawnProtectedUntil = 0;
    g.applyDamage(a, v, a.weapon.def, 999, 1, 'chest', 5);
  }
}, { name, n });

async function bomb() {
  const { host, guest, close } = await room();
  // Sảnh mới (SANH_GAME.md 3.3): một ô độ khó chung cho cả phòng
  await host.click('#on-diffseg button[data-v="nightmare"]');
  ok(await until(host, () => { const v = [...document.querySelectorAll('#on-blue .on-diff-v, #on-orange .on-diff-v')].map((x) => x.textContent); return v.length >= 8 && v.every((t) => t === 'Ác mộng'); }), 'Đặt bom: chọn Ác mộng cho cả phòng → mọi bot Ác mộng');
  ok(await until(guest, () => { const v = [...document.querySelectorAll('#on-blue .on-diff-v, #on-orange .on-diff-v')].map((x) => x.textContent); return v.length >= 8 && v.every((t) => t === 'Ác mộng'); }), 'Đặt bom: máy khách thấy độ khó từng bot');
  await host.screenshot({ path: `${dir}/phong_dat_bom_chu.png` });
  await guest.screenshot({ path: `${dir}/phong_dat_bom_khach.png` });
  await host.click('#on-go');
  ok(await until(host, () => window.__game.running && window.__game.chars.length === 10, null, 120000), 'Đặt bom: vào trận 10 người');
  ok(await host.evaluate(() => window.__game.botDifficulty === 'nightmare'), 'Đặt bom: bot trong trận ở mức Ác mộng');
  await close();
}

async function ffa(mode) {
  const name = mode === 'gg' ? 'Vua súng' : 'Tử chiến';
  const { host, guest, close } = await room();
  await host.click(`#on-modeseg button[data-v="${mode}"]`);
  await host.click('#on-diffseg button[data-v="easy"]');
  const seen = await until(guest, () => !document.getElementById('on-ffa').classList.contains('hidden') && document.getElementById('on-diffname').textContent === 'Dễ');
  ok(seen, `${name}: máy khách thấy chế độ + độ khó Dễ${seen ? '' : ' — ' + await guest.evaluate(() => JSON.stringify({ ffaHidden: document.getElementById('on-ffa').classList.contains('hidden'), diff: document.getElementById('on-diffname').textContent, mode: document.getElementById('on-modename').textContent }))} / chủ: ${await host.evaluate(() => document.querySelector('#on-diffseg button.on')?.dataset.v)}`);
  const slots = await guest.$$eval('#on-ffa-list li', (l) => l.map((x) => x.textContent));
  ok(slots.length === 5, `${name}: 5 chỗ (${slots.join(' | ')})`);
  await host.screenshot({ path: `${dir}/phong_${mode}_chu.png` });
  await guest.screenshot({ path: `${dir}/phong_${mode}_khach.png` });

  await host.click('#on-go');
  for (const p of [host, guest]) await until(p, () => window.__game.running && window.__game.chars.length > 0, null, 120000);
  await until(guest, () => window.__game.match.phase === 'live', null, 30000);
  await host.waitForTimeout(4500);   // hết bảng chọn súng đầu trận
  const hs = await host.evaluate(() => { const g = window.__game; return { n: g.chars.length, gg: g.gunGame, dm: g.deathmatch, diff: g.botDifficulty }; });
  ok(hs.n === 15 && hs.gg === (mode === 'gg') && hs.dm && hs.diff === 'easy', `${name}: chủ phòng ${hs.n} người, bot ${hs.diff}`);
  const gs = await guest.evaluate(() => { const g = window.__game; return { n: g.chars.length, gg: g.gunGame, dm: g.deathmatch, hud: !document.getElementById('gg-hud')?.classList.contains('hidden') }; });
  ok(gs.n === 15 && gs.gg === (mode === 'gg') && gs.dm && gs.hud === (mode === 'gg'), `${name}: máy khách ${gs.n} người, Tử chiến=${gs.dm}, Vua súng=${gs.gg}`);

  if (mode === 'gg') {
    // Mỗi người cấp riêng: Khách hạ 5 (lên cấp 2), Chủ hạ 2 (vẫn cấp 1, 2 mạng)
    // Bot đứng yên (không bắn) để kết quả không phụ thuộc may rủi: bỏ bất tử đầu trận của 2 người thật
    await host.evaluate(() => { const g = window.__game; g.bots.length = 0; for (const c of g.chars) if (c.human) c.spawnProtectedUntil = 0; });
    await giveKills(host, 'Khách', 5);
    await giveKills(host, 'Chủ', 2);
    const want = { kl: 1, kk: 0, hl: 0, hk: 2 };
    const read = (p) => p.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), h = g.chars.find((c) => c.name === 'Chủ'); return { kl: k.gg.level, kk: k.gg.kills, hl: h.gg.level, hk: h.gg.kills }; });
    await until(guest, (w) => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), h = g.chars.find((c) => c.name === 'Chủ'); return k.gg.level === w.kl && h.gg.kills === w.hk; }, want);
    const onHost = await read(host), onGuest = await read(guest);
    ok(JSON.stringify(onHost) === JSON.stringify(want), `Vua súng: cấp riêng từng người trên máy chủ (Khách cấp ${onHost.kl + 1}·${onHost.kk} mạng, Chủ cấp ${onHost.hl + 1}·${onHost.hk} mạng)`);
    ok(JSON.stringify(onGuest) === JSON.stringify(want), `Vua súng: máy khách thấy đúng như vậy (Khách cấp ${onGuest.kl + 1}, Chủ cấp ${onGuest.hl + 1}·${onGuest.hk} mạng)`);
    // Khách lên cấp: bảng chọn súng mở trên máy khách, máy chủ cho Khách bất tử tới khi chọn
    ok(await until(guest, () => !document.querySelector('#gg-hud .gg-picker')?.classList.contains('hidden')), 'Vua súng: máy khách mở bảng chọn súng khi lên cấp');
    const sh = await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'); return { left: +(k.spawnProtectedUntil - g.time).toFixed(2), alive: k.alive, deaths: k.deaths, np: g.ggNetPicker.get(k.id) && { until: +(g.ggNetPicker.get(k.id).until - g.time).toFixed(2) }, lv: k.gg.level, killer: g.chars.find((c) => c.id === k.ggLastKiller)?.name, died: +(g.time - k.deathTime).toFixed(2), hp: k.health, y: +k.pos.y.toFixed(1) }; });
    ok(sh.left > 0.5, `Vua súng: Khách bất tử trong lúc chọn súng (còn ${sh.left} s · ${JSON.stringify(sh)})`);
    await guest.screenshot({ path: `${dir}/khach_len_cap_chon_sung.png` });
    await guest.keyboard.press('Digit2');
    ok(await until(host, () => window.__game.chars.find((c) => c.name === 'Khách').weapon.def.id === 'negev'), 'Vua súng: chọn khẩu 2 → máy chủ đổi Khách sang Negev');
    ok(await until(guest, () => window.__game.player.weapon.def.id === 'negev'), 'Vua súng: máy khách cầm Negev');
    ok(await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'); return k.spawnProtectedUntil <= g.time + 0.1; }), 'Vua súng: chọn xong thì hết bất tử');
    await guest.waitForTimeout(500);
    await guest.screenshot({ path: `${dir}/khach_cam_sung_moi.png` });
    await host.screenshot({ path: `${dir}/tran_vua_sung_chu.png` });
  } else {
    // Bot đứng yên (không bắn) để kết quả không phụ thuộc may rủi: bỏ bất tử đầu trận của 2 người thật
    await host.evaluate(() => { const g = window.__game; g.bots.length = 0; for (const c of g.chars) if (c.human) c.spawnProtectedUntil = 0; });
    await giveKills(host, 'Khách', 3);
    await giveKills(host, 'Chủ', 1);
    ok(await until(guest, () => { const g = window.__game; return g.player.kills === 3 && g.chars.find((c) => c.name === 'Chủ').kills === 1; }), 'Tử chiến: máy khách thấy mạng riêng từng người (Khách 3, Chủ 1)');
    await guest.screenshot({ path: `${dir}/tran_tu_chien_khach.png` });
    // Khách chết → hồi sinh lại (máy chủ quyết, máy khách thấy sống lại)
    await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), b = g.chars.find((c) => c.alive && !c.human); k.spawnProtectedUntil = 0; g.applyDamage(b, k, b.weapon.def, 999, 1, 'chest', 5); });
    ok(await until(guest, () => !window.__game.player.alive, null, 5000), 'Tử chiến: máy khách thấy mình bị hạ');
    ok(await until(guest, () => window.__game.player.alive, null, 8000), 'Tử chiến: máy khách hồi sinh');
    await host.screenshot({ path: `${dir}/tran_tu_chien_chu.png` });
  }
  await close();
}

try {
  for (const m of want) { console.log(`── ${m}`); if (m === 'bomb') await bomb(); else await ffa(m); }
  ok(!errors.length, `không có lỗi trang (${errors.length})`);
} finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} mục HỎNG` : 'Tất cả ĐẠT');
process.exitCode = fails ? 1 : 0;
