// Kiểm tra chơi online Tử chiến / Vua súng + độ khó bot ở phòng chờ (người dùng 2026-12-22).
// Mỗi chế độ một phòng mới, hai cửa sổ: chủ phòng tạo phòng, "Khách" vào bằng mã. Cần mạng (máy chủ tìm phòng PeerJS công cộng).
// Chạy: node scripts/online-modes.mjs [gg|dm|bomb|tdm|inf ...] → ảnh ở production/qa/evidence/online-modes/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/online-modes';
mkdirSync(dir, { recursive: true });
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['bomb', 'gg', 'dm', 'tdm', 'inf'];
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

/** Khách bị hạ → bấm B trên máy khách → bấm thẻ thứ 2 → hồi sinh cầm khẩu `id` (cả hai máy cùng thấy). */
async function pickWhenDead(host, guest, name, id, shot) {
  // Bot có thể đã hạ khách trước khi bị cho đứng yên: chờ khách sống lại ở cả hai máy rồi mới thử
  await until(host, () => window.__game.chars.find((c) => c.name === 'Khách').alive, null, 15000);
  await until(guest, () => window.__game.player.alive, null, 15000);
  await guest.keyboard.press('KeyB'); await guest.waitForTimeout(200);
  const isOpen = () => !document.querySelector('#gg-hud .gg-picker').classList.contains('hidden');
  ok(!(await guest.evaluate(isOpen)), `${name}: còn sống bấm B không mở bảng`);
  await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), v = g.chars.find((c) => c.team !== k.team); k.spawnProtectedUntil = 0; g.applyDamage(v, k, v.weapon.def, 999, 1, 'chest', 5); });
  await until(guest, () => !window.__game.player.alive);
  await guest.keyboard.press('KeyB');
  ok(await until(guest, isOpen, null, 1500), `${name}: máy khách chết bấm B mở bảng chọn súng`);
  await guest.screenshot({ path: `${dir}/${shot}.png` });
  await guest.evaluate(() => document.querySelector('.gg-picker .gs-grid button:nth-child(2)').click());
  ok(await until(host, (id) => { const k = window.__game.chars.find((c) => c.name === 'Khách'); return k.alive && k.weapon.def.id === id; }, id, 7000), `${name}: chọn khẩu 2 → hồi sinh cầm ${id}`);
  ok(await until(guest, (id) => window.__game.player.weapon.def.id === id, id), `${name}: máy khách cầm ${id}`);
  const left = await host.evaluate(() => { const g = window.__game; return g.chars.find((c) => c.name === 'Khách').spawnProtectedUntil - g.time; });
  ok(left <= 1, `${name}: bất tử không quá 1 giây (còn ${left.toFixed(2)})`);
}

async function tdm() {
  const { host, guest, close } = await room();
  await host.click('#on-modeseg button[data-v="tdm"]');
  ok(await until(guest, () => document.getElementById('on-modename').textContent === 'Đấu đội' && document.querySelectorAll('#on-blue li').length === 8 && document.querySelectorAll('#on-orange li').length === 8), 'Đấu đội: máy khách thấy chế độ, 8 chỗ mỗi đội');
  await host.click('#on-diffseg button[data-v="nightmare"]');
  ok(await until(guest, () => document.getElementById('on-diffname').textContent === 'Ác mộng'), 'Đấu đội: khách thấy độ khó bot chủ phòng chọn');
  await host.screenshot({ path: `${dir}/phong_tdm_chu.png` });
  await host.click('#on-go');
  for (const p of [host, guest]) await until(p, () => window.__game.running && window.__game.chars.length > 0, null, 120000);
  ok(await until(guest, () => window.__game.match.phase === 'live' && window.__game.chars.length === 16 && window.__game.match.teams && window.__game.map.id === 'sa_pa', null, 30000), 'Đấu đội: máy khách vào trận 16 người ở Sa Pa');
  ok(await host.evaluate(() => window.__game.botDifficulty === 'nightmare' && window.__game.bots.length === 14), 'Đấu đội: 14 bot trong trận ở mức Ác mộng');
  const worn = (pg) => pg.evaluate(async () => { const { rosterOf } = await import('/src/game/roster.ts'); return window.__game.chars.map((c) => `${c.name}:${rosterOf(c.side === 'defend' ? 'police' : 'thief', c.id).id}`).sort().join(' '); });
  const [wa, wb] = [await worn(host), await worn(guest)];
  ok(wa === wb, `Đấu đội: hai máy thấy cùng nhân vật (${wb.slice(0, 60)}…)`);
  ok(await until(guest, () => document.getElementById('radio').childElementCount > 0, null, 40000), 'Đấu đội: máy khách thấy bộ đàm của bot');
  ok(await until(guest, () => document.querySelectorAll('.cl').length > 0, null, 40000), 'Đấu đội: máy khách thấy bot chat');
  await host.evaluate(() => { window.__game.bots.length = 0; });
  // Máy khách gửi thẳng lệnh mua (bỏ qua giao diện): không có cửa hàng nên bị từ chối. Rồi chọn khẩu trong nhóm
  const gun = () => host.evaluate(() => { const k = window.__game.chars.find((c) => c.name === 'Khách'); return [k.slots.primary?.def.id ?? null, k.slots.secondary?.def.id ?? null]; });
  await guest.evaluate(() => { const g = window.__game; g.netCmd({ k: 'buy', id: 'ak47' }); g.netCmd({ k: 'buy', id: 'm4a4' }); });
  await host.waitForTimeout(500);
  ok((await gun())[0] === null, 'Đấu đội: chủ phòng từ chối máy khách mua súng ngoài nhóm');
  await guest.evaluate(() => window.__game.netCmd({ k: 'ggpick', i: 2, eq: 1 }));
  await host.waitForTimeout(500);
  ok((await gun())[1] === 'deagle', 'Đấu đội: còn sống thì lệnh chọn khẩu không đổi súng ngay');
  await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), v = g.chars.find((c) => c.team !== k.team); k.spawnProtectedUntil = 0; g.applyDamage(v, k, v.weapon.def, 999, 1, 'chest', 5); });
  await host.waitForTimeout(3600);
  ok((await gun())[1] === 'usp_s', 'Đấu đội: máy khách hồi sinh với khẩu đã chọn');
  await pickWhenDead(host, guest, 'Đấu đội', 'glock18', 'khach_tdm_chon_sung');
  const score = (p) => p.evaluate(() => JSON.stringify(window.__game.match.score));
  await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), v = g.chars.find((c) => c.team !== k.team && !c.human); v.spawnProtectedUntil = 0; g.applyDamage(k, v, k.weapon.def, 999, 1, 'chest', 5); });
  await host.waitForTimeout(500);
  ok(await score(host) === await score(guest) && (await score(host)).includes('1'), `Đấu đội: điểm hai máy khớp ${await score(host)}`);
  // Máy khách rời phòng lúc chờ hồi sinh
  await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), v = g.chars.find((c) => c.team !== k.team); k.spawnProtectedUntil = 0; g.applyDamage(v, k, v.weapon.def, 999, 1, 'chest', 5); });
  await guest.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await host.waitForTimeout(4500);
  const left = await host.evaluate(() => { const g = window.__game; return { run: g.running, names: g.chars.filter((c) => c.human).map((c) => c.name) }; });
  ok(left.run, `Đấu đội: khách rời lúc chờ hồi sinh, trận vẫn chạy (${JSON.stringify(left)})`);
  await close();
}

/** Đại Dịch: chủ phòng quyết định mọi luật, máy khách chỉ gửi lệnh và thấy đúng như chủ phòng. */
async function infection() {
  const { host, guest, close } = await room();
  await host.click('#on-modeseg button[data-v="inf"]');
  ok(await until(guest, () => document.getElementById('on-modename').textContent === 'Đại Dịch'), 'Đại Dịch: máy khách thấy chế độ');
  for (const p of [host, guest]) ok(await p.evaluate(() => ['on-diffseg', 'on-diffname', 'on-difflabel'].every((id) => document.getElementById(id).classList.contains('hidden'))), 'Đại Dịch: phòng chờ không có mục độ khó');
  await host.screenshot({ path: `${dir}/phong_inf_chu.png` });
  await guest.screenshot({ path: `${dir}/phong_inf_khach.png` });
  await host.click('#on-go');
  for (const p of [host, guest]) await until(p, () => window.__game.running && window.__game.inf && window.__game.chars.length === 16, null, 120000);
  ok(await until(guest, () => window.__game.inf?.rules.phase === 'prep' && window.__game.map.id === 'co_lang' && window.__game.chars.every((c) => c.team === 'blue'), null, 15000), 'Đại Dịch: máy khách vào Di Tích Cổ, 16 người chung phe');
  const worn = (pg) => pg.evaluate(async () => { const { rosterOf } = await import('/src/game/roster.ts'); return window.__game.chars.map((c) => `${c.name}:${rosterOf(c.side === 'defend' ? 'police' : 'thief', c.id).id}`).sort(); });
  const [wa, wb] = [await worn(host), await worn(guest)];
  ok(wa.join() === wb.join() && new Set(wb.map((x) => x.split(':')[1])).size === 16, 'Đại Dịch: hai máy thấy cùng 16 nhân vật, không trùng');
  await guest.evaluate(() => window.__game.inf.act('equip', 'ak47'));
  ok(await until(host, () => window.__game.chars.find((c) => c.name === 'Khách').slots.primary?.def.id === 'ak47', null, 3000), 'Đại Dịch: khách đổi súng lúc chuẩn bị');
  // Bot đứng yên, hai người thật không thành zombie đầu vòng: kết quả không phụ thuộc may rủi
  await host.evaluate(() => { const g = window.__game, r = g.inf.rules; g.inf.bots.update = () => {}; for (const c of g.chars) if (c.human) r.get(c.id).startedZombie = 99; r.timeLeft = 0.1; });
  ok(await until(guest, () => window.__game.inf.rules.phase === 'active' && window.__game.inf.rules.infectedLeft === 3, null, 5000), 'Đại Dịch: khách thấy bùng dịch, 3 zombie');
  await guest.evaluate(() => window.__game.inf.act('equip', 'awp'));
  await host.waitForTimeout(400);
  ok(await host.evaluate(() => window.__game.chars.find((c) => c.name === 'Khách').slots.primary?.def.id === 'ak47'), 'Đại Dịch: chủ phòng từ chối đổi súng khi đang đánh');
  // Luật M9 (V4.2): con vừa phá huyết thanh chưa cào nhiễm ngay được, nên nhát hai do con khác cào
  const claw = (n) => host.evaluate((n) => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), r = g.inf.rules; for (const x of r.all()) if (x.id !== k.id) x.turnUntil = 0; return r.claw(g.chars.filter((c) => g.inf.isZombie(c))[n].id, k.id); }, n);
  console.log('    cào:', await claw(0));
  ok(await until(guest, () => window.__game.inf.isHuman(window.__game.player) && !window.__game.inf.slot(window.__game.player).serum, null, 3000), 'Đại Dịch: cào lần 1, khách mất huyết thanh, vẫn là người');
  console.log('    cào:', await claw(1));
  ok(await until(guest, () => window.__game.inf.turning(window.__game.player) && window.__game.infHud.panel === 'class', null, 2000), 'Đại Dịch: cào lần 2, máy khách tự mở bảng chọn zombie');
  await guest.keyboard.press('Digit7');
  ok(await until(host, () => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'); return !g.inf.turning(k) && g.inf.slot(k).cls === 'frenzy' && k.team === 'orange'; }, null, 2000), 'Đại Dịch: khách chọn Cuồng Thi, chủ phòng nhận');
  // Chat đội tách theo phe sau khi biến đổi: khách là quái vật, chủ phòng là người
  const heard = (page, text) => page.evaluate((x) => document.querySelector('#chat-log').textContent.includes(x), text);
  const talk = (page, text, sc) => page.evaluate(([x, s]) => window.__game.chat.onSend(x, s), [text, sc]);
  await talk(guest, 'quai-noi-doi', 'team'); await talk(host, 'nguoi-noi-doi', 'team'); await talk(guest, 'quai-noi-chung', 'all'); await talk(host, 'nguoi-noi-chung', 'all');
  await guest.waitForTimeout(700);
  ok(await host.evaluate(() => window.__game.player.team === 'blue') && await heard(guest, 'quai-noi-doi') && !(await heard(host, 'quai-noi-doi')), 'Đại Dịch: quái vật chat đội, người không thấy');
  ok(await heard(host, 'nguoi-noi-doi') && !(await heard(guest, 'nguoi-noi-doi')), 'Đại Dịch: người chat đội, quái vật không thấy');
  ok(await heard(host, 'quai-noi-chung') && await heard(guest, 'nguoi-noi-chung'), 'Đại Dịch: chat tất cả, hai phe cùng thấy');
  await guest.waitForTimeout(500);
  await guest.screenshot({ path: `${dir}/tran_inf_khach.png` });
  await host.screenshot({ path: `${dir}/tran_inf_chu.png` });
  await host.evaluate(() => { const g = window.__game, k = g.chars.find((c) => c.name === 'Khách'), h = g.player; k.spawnProtectedUntil = 0; g.applyDamage(h, k, h.weapon.def, 99999, 1, 'chest', 5); });
  ok(await until(guest, () => window.__game.inf.role(window.__game.player) === 'respawning', null, 2000), 'Đại Dịch: khách bị súng hạ, chờ hồi sinh');
  await guest.evaluate(() => window.__game.inf.act('class', 'ape'));
  ok(await until(guest, () => window.__game.inf.role(window.__game.player) === 'zombie' && window.__game.inf.slot(window.__game.player).cls === 'ape', null, 7500), 'Đại Dịch: khách hồi sinh đúng chủng đã chọn');
  // V4.1.1: quả ném của khách hiện ở cả hai máy; cửa sổ Hero, chọn Lôi Kích, ngã thì ngồi xem phe người
  await host.evaluate(() => { const g = window.__game, m = g.inf, k = g.chars.find((c) => c.name === 'Khách'); m.slot(k).cls = 'frenzy'; m.slot(k).readyE = 0; k.pitch = 0.3; m.skill(k, 'E'); });
  ok(await until(guest, () => window.__game.inf.orbs.length > 0, null, 2500), 'Đại Dịch: khách thấy bom xung lực đang bay / sắp nổ');
  // Khách tự bấm: E cầm bom lên tay (chưa mất hồi chiêu), giữ rồi thả chuột trái để ném; chủ phòng phải thấy đúng từng bước
  await until(guest, () => window.__game.inf.orbs.length === 0, null, 6000);
  await host.evaluate(() => { const g = window.__game; g.inf.slot(g.chars.find((c) => c.name === 'Khách')).readyE = 0; });
  await guest.waitForTimeout(400); await guest.bringToFront(); await guest.keyboard.press('KeyE');
  const held = () => { const g = window.__game; return !!g.inf.holding(g.chars.find((c) => c.name === 'Khách')); };
  ok(await until(guest, held, null, 1500) && await until(host, held, null, 1500), 'Đại Dịch: khách bấm E, hai máy cùng thấy bom trên tay');
  await guest.waitForTimeout(600);
  ok(await host.evaluate(() => { const g = window.__game; return g.inf.orbs.length === 0 && g.inf.slot(g.chars.find((c) => c.name === 'Khách')).readyE <= g.inf.rules.time; }), 'Đại Dịch: mới cầm bom thì chưa ném, chưa tính hồi chiêu');
  await guest.screenshot({ path: `${dir}/tran_inf_khach_cam_bom.png` });
  await guest.mouse.move(640, 360); await guest.mouse.down(); await guest.waitForTimeout(250); await guest.mouse.up();
  const flying = (p) => until(p, () => window.__game.inf.orbs.length === 1, null, 2000);
  ok((await Promise.all([flying(host), flying(guest)])).every(Boolean), 'Đại Dịch: khách thả chuột, đúng một quả bom bay ở cả hai máy');
  ok(await host.evaluate(() => { const g = window.__game; return g.inf.slot(g.chars.find((c) => c.name === 'Khách')).readyE > g.inf.rules.time; }), 'Đại Dịch: ném xong mới tính hồi chiêu');
  // Huy hiệu hạ gục: chỉ máy của người hạ hiện
  const badge = (p) => until(p, () => !document.querySelector('.inf-badge').hidden, null, 1500), quiet = (p) => p.evaluate(() => document.querySelector('.inf-badge').hidden);
  for (const [name, mine, other] of [['Chủ', host, guest], ['Khách', guest, host]]) {
    await Promise.all([host, guest].map((p) => until(p, () => document.querySelector('.inf-badge').hidden, null, 4000)));
    await host.evaluate((name) => { const g = window.__game, m = g.inf, k = g.chars.find((c) => (name === 'Khách' ? c.name === name : c === g.player)), s = m.rules.get(k.id); s.role = 'human'; k.team = 'blue'; k.alive = true; k.health = 100;
      const v = g.chars.find((c) => !c.human && c.alive && m.isZombie(c)) ?? g.chars.find((c) => !c.human && c.alive); const z = m.rules.get(v.id); z.role = 'zombie'; z.turnUntil = 0; v.team = 'orange'; v.spawnProtectedUntil = 0; g.applyDamage(k, v, k.weapon.def, 99999, 1, 'head', 5); }, name);
    ok(await badge(mine) && await quiet(other), `Đại Dịch: ${name} hạ quái, huy hiệu hiện đúng máy đó`);
    await mine.screenshot({ path: `${dir}/tran_inf_huy_hieu_${name === 'Chủ' ? 'chu' : 'khach'}.png` });
  }
  await host.evaluate(() => { const g = window.__game, m = g.inf, r = m.rules, k = g.chars.find((c) => c.name === 'Khách'), s = r.get(k.id); s.role = 'human'; s.serum = true; k.team = 'blue'; k.alive = true; k.health = 100; for (const x of r.all()) x.turnUntil = 0; const z = r.all().find((x) => x.role === 'zombie').id; for (const x of r.all()) if (x.role === 'human' && x.id !== k.id && r.survivors > 3) { r.claw(z, x.id); r.locks.clear(); r.claw(z, x.id); } });
  ok(await until(guest, () => window.__game.inf.slot(window.__game.player).offer, null, 3000), 'Đại Dịch: khách được mời hoá Hero');
  await guest.evaluate(() => window.__game.inf.act('hero', 'thunder'));
  ok(await until(guest, () => window.__game.inf.isHero(window.__game.player) && window.__game.player.health > 10000, null, 2500), 'Đại Dịch: khách hoá Lôi Kích 11.000 máu');
  await guest.waitForTimeout(1300); await guest.screenshot({ path: `${dir}/tran_inf_khach_loi_kich.png` });
  await host.evaluate(() => { const g = window.__game, m = g.inf, k = g.chars.find((c) => c.name === 'Khách'); k.health = 0; m.rules.heroDown(k.id, m.rules.all().find((x) => x.role === 'zombie').id); m.flush(); });
  ok(await until(guest, () => { const g = window.__game, s = g.inf.slot(g.player); return s.role === 'eliminated' && s.hero === 'thunder' && !g.player.alive && g.player.team === 'blue'; }, null, 2500), 'Đại Dịch: Hero của khách ngã, giữ phe người, không hồi sinh');
  const state = (p) => p.evaluate(() => { const r = window.__game.inf.rules; return JSON.stringify([r.phase, r.round, r.survivors, r.infectedLeft, r.all().map((x) => [x.id, x.role, x.score]).sort((a, b) => a[0] - b[0])]); });
  await host.waitForTimeout(500);
  const [sa, sb] = [await state(host), await state(guest)];
  ok(sa === sb, `Đại Dịch: vai, điểm, số người hai máy khớp${sa === sb ? '' : `\n  ${sa}\n  ${sb}`}`);
  await guest.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await host.waitForTimeout(4000);
  ok(await host.evaluate(() => window.__game.running && window.__game.chars.length === 16), 'Đại Dịch: khách rời, trận vẫn chạy đủ 16');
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
  ok(slots.length === 16, `${name}: 16 chỗ (${slots.join(' | ')})`);
  await host.screenshot({ path: `${dir}/phong_${mode}_chu.png` });
  await guest.screenshot({ path: `${dir}/phong_${mode}_khach.png` });

  await host.click('#on-go');
  for (const p of [host, guest]) await until(p, () => window.__game.running && window.__game.chars.length > 0, null, 120000);
  await until(guest, () => window.__game.match.phase === 'live', null, 30000);
  await host.waitForTimeout(4500);   // hết bảng chọn súng đầu trận
  const hs = await host.evaluate(() => { const g = window.__game; return { n: g.chars.length, gg: g.gunGame, dm: g.deathmatch, diff: g.botDifficulty }; });
  ok(hs.n === 16 && hs.gg === (mode === 'gg') && hs.dm && hs.diff === 'easy', `${name}: chủ phòng ${hs.n} người, bot ${hs.diff}`);
  const gs = await guest.evaluate(() => { const g = window.__game; return { n: g.chars.length, gg: g.gunGame, dm: g.deathmatch, hud: !document.getElementById('gg-hud')?.classList.contains('hidden') }; });
  ok(gs.n === 16 && gs.gg === (mode === 'gg') && gs.dm && gs.hud === (mode === 'gg'), `${name}: máy khách ${gs.n} người, Tử chiến=${gs.dm}, Vua súng=${gs.gg}`);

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
    await pickWhenDead(host, guest, 'Vua súng', 'negev', 'khach_chet_chon_sung');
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
    // Bảng súng chung (gunShop.ts): khách lấy một khẩu giải trí và một khẩu vốn của phe kia, chủ phòng nhận lệnh
    await guest.keyboard.press('KeyB'); await guest.waitForTimeout(300);
    for (const id of ['gatling', 'ak47', 'm4a4']) {
      await guest.evaluate((id) => document.querySelector(`#buymenu .gs-grid [data-gun="${id}"]`).click(), id);
      ok(await until(host, (id) => window.__game.chars.find((c) => c.name === 'Khách').slots.primary?.def.id === id, id, 3000) && await until(guest, (id) => window.__game.player.slots.primary?.def.id === id, id, 3000), `Tử chiến: khách lấy ${id} trong bảng, hai máy cùng thấy`);
    }
    await guest.screenshot({ path: `${dir}/tu_chien_khach_bang_sung.png` });
    await host.screenshot({ path: `${dir}/tran_tu_chien_chu.png` });
  }
  await close();
}

try {
  for (const m of want) { console.log(`── ${m}`); if (m === 'bomb') await bomb(); else if (m === 'tdm') await tdm(); else if (m === 'inf') await infection(); else await ffa(m); }
  ok(!errors.length, `không có lỗi trang (${errors.length})`);
} finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} mục HỎNG` : 'Tất cả ĐẠT');
process.exitCode = fails ? 1 : 0;
