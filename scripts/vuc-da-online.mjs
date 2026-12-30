// Kiểm tra online Vượt ải: chủ phòng + khách, 3 bot; phim, boss, thao tác, gục/cứu, bảng, khách rời.
// Cần mạng (máy chủ tìm phòng PeerJS công cộng, như online-modes.mjs). URL=… để dùng máy chủ Vite có sẵn.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuot-ai/online'; mkdirSync(dir, { recursive: true });
const server = process.env.URL ? null : await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server?.listen();
const url = (process.env.URL ?? server.resolvedUrls.local[0]) + 'play/', T0 = Date.now();
let browser; for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
let fails = 0; const errors = [];
const ok = (c, m) => { if (!c) fails++; console.log(((Date.now() - T0) / 1000).toFixed(0), c ? 'ĐẠT ' : 'HỎNG', m); };
async function open(name) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log(`[${name}]`, e.stack?.slice(0, 400)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 }); await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#open-online'); await page.fill('#on-name', name); return page;
}
const until = (p, f, a = null, ms = 20000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false);
const [host, guest] = await Promise.all([open('Chủ'), open('Khách')]);
await host.click('#on-create'); await until(host, () => document.getElementById('on-code-v')?.textContent?.length >= 5, null, 30000);
await guest.fill('#on-code', await host.textContent('#on-code-v')); await guest.click('#on-join');
ok(await until(host, () => document.querySelectorAll('#on-blue li:not(.bot):not(.empty), #on-orange li:not(.bot):not(.empty)').length === 2, null, 30000), 'hai người vào phòng');
await host.click('#on-modeseg button[data-v="vd"]');
ok(await until(guest, () => /Vượt ải/.test(document.getElementById('on-modename').textContent)), 'khách thấy chế độ Vượt ải');
await host.screenshot({ path: `${dir}/online_phong_chu.png` });
await host.click('#on-go');
const inGame = () => window.__game.running && window.__game.vuc && window.__game.chars.length === 5;
ok((await Promise.all([until(host, inGame, null, 150000), until(guest, inGame, null, 150000)])).every(Boolean), 'cả hai vào trận 5 người');
ok(await host.evaluate(() => window.__game.chars.filter((c) => c.human).length === 2 && window.__game.chars.every((c) => c.team === window.__game.player.team)), 'hai người thật, ba bot, cùng phe');
await host.evaluate(() => { const m = window.__game.vuc; window.__god = setInterval(() => { if (!window.__open) for (const c of window.__game.chars) window.__game.vuc?.slot(c) && (window.__game.vuc.slot(c).guard = window.__game.time + 9); }, 50); m.jump(1, 'than'); m.startWave(0); });
ok(await until(guest, () => window.__game.vuc.phase === 'wave' && window.__game.vuc.mobs.list.length > 0, null, 15000), 'khách thấy quái');
await guest.screenshot({ path: `${dir}/online_khach_quai.png` });
const cap = await guest.evaluate(async () => { const g = window.__game, o = g.vuc.mobs.list[0], a = { x: o.x, z: o.z }; await new Promise((r) => setTimeout(r, 1500)); const p = g.vuc.mobs.list.find((v) => v.id === o.id); return p ? Math.hypot(p.x - a.x, p.z - a.z) : 1; });
ok(cap > 0.05, `quái di chuyển bên máy khách (${cap.toFixed(2)} m)`);
// Khách đi lại: chủ phòng nhận được
const before = await host.evaluate(() => { const c = window.__game.chars.find((v) => v.name === 'Khách'); return [c.pos.x, c.pos.z]; });
await guest.evaluate(() => { window.__game.input.locked = true; }); await guest.keyboard.down('KeyW'); await guest.waitForTimeout(900); await guest.keyboard.up('KeyW');
const after = await host.evaluate(() => { const c = window.__game.chars.find((v) => v.name === 'Khách'); return [c.pos.x, c.pos.z]; });
console.log('  khách đi', Math.hypot(after[0] - before[0], after[1] - before[1]).toFixed(2), 'm (thông tin: phụ thuộc khoá chuột trong trình duyệt ẩn)');
// Phim boss trên cả hai máy
await host.evaluate(() => { const m = window.__game.vuc; m.jump(2, 'thiet_giac', 'boss'); });
ok((await Promise.all([host, guest].map((p) => until(p, () => document.body.classList.contains('vuc-scene'), null, 6000)))).every(Boolean), 'phim boss chiếu trên cả hai máy');
await guest.waitForTimeout(2500); await guest.screenshot({ path: `${dir}/online_khach_phim.png` });
ok((await Promise.all([host, guest].map((p) => until(p, () => !document.body.classList.contains('vuc-scene') && window.__game.vuc.boss?.state !== 'intro', null, 12000)))).every(Boolean), 'hết phim, cả hai về trận');
const d = await Promise.all([host, guest].map((p) => p.evaluate(() => { const b = window.__game.vuc.boss; return [b.x, b.z, b.hp]; })));
ok(Math.hypot(d[0][0] - d[1][0], d[0][1] - d[1][1]) < 2.5, `vị trí boss hai máy lệch ${Math.hypot(d[0][0] - d[1][0], d[0][1] - d[1][1]).toFixed(2)} m`);
// Khách gục rồi được cứu
await host.evaluate(() => { window.__open = true; const g = window.__game, c = g.chars.find((v) => v.name === 'Khách'); g.vuc.slot(c).guard = 0; g.vuc.slot(c).big = 0; g.vuc.hurt(c, 9999, 'fall', c.pos); });
ok(await until(guest, () => document.body.classList.contains('vuc-down'), null, 5000), 'khách thấy mình gục');
await guest.screenshot({ path: `${dir}/online_khach_guc.png` });
// Giờ nghỉ: bốn ấn mời của khách giống nhau ở hai máy; chủ lấy mất một ấn khách đang thấy thì ô đó đổi ngay ở cả hai máy
await host.evaluate(() => { window.__open = false; const m = window.__game.vuc; m.jump(3, 'mao', 'boss'); m.reward(); m.phase = 'gift'; m.until = m.time + 25; });
ok(await until(guest, () => window.__game.vuc.phase === 'gift' && !document.body.classList.contains('vuc-down'), null, 20000), 'khách sang giờ nghỉ, đứng dậy');
const mine = () => window.__game.vuc.slot(window.__game.player).offer, his = () => { const g = window.__game; return g.vuc.slot(g.chars.find((c) => c.name === 'Khách')).offer; }, same = (l) => JSON.stringify(window.__game.vuc.slot(window.__game.player).offer) === l;
await host.evaluate(() => { const g = window.__game, m = g.vuc, a = m.slot(g.player), b = m.slot(g.chars.find((c) => c.name === 'Khách')); b.offer = [...b.offer.filter((id) => id !== a.offer[0]).slice(0, 2), a.offer[0], b.offer.filter((id) => id !== a.offer[0])[2]]; });
const was = await host.evaluate(his); ok(await until(guest, same, JSON.stringify(was), 5000), 'khách thấy đúng bốn ấn mời riêng mình ' + was);
ok(await until(guest, () => window.__game.vucHud.panel === 'up' && document.querySelectorAll('.an-card').length === 4, null, 5000), 'bảng chọn ấn tự mở bên khách');
const seen = guest.evaluate(async (old) => { while (window.__game.vuc.slot(window.__game.player).offer.includes(old)) await new Promise((r) => setTimeout(r, 5)); return Date.now(); }, was[2]);
const took = await host.evaluate(() => { const g = window.__game; return { done: g.vuc.choose(g.player, 0), at: Date.now() }; }), lag = await seen - took.at, now = await host.evaluate(his), theirs = await guest.evaluate(mine);
ok(took.done && JSON.stringify(now) === JSON.stringify(theirs) && !now.includes(was[2]) && now.every((id, i) => i === 2 || id === was[i]), `chủ lấy ${was[2]}: ô 3 của khách đổi sang ${now[2]} ở cả hai máy, khách thấy sau ${lag} ms, ba ô kia giữ nguyên`);
ok(await until(guest, () => document.querySelectorAll('.an-card')[2]?.classList.contains('new') && /^Chủ đã lấy .*, ô 3 đổi sang ấn khác\.$/.test(document.querySelector('.vd-panel footer span').textContent), null, 3000), 'bảng của khách báo ai lấy và ô nào đổi: ' + await guest.evaluate(() => document.querySelector('.vd-panel footer span').textContent));
await guest.screenshot({ path: `${dir}/online_khach_doi_an.png` });
await guest.evaluate(() => { window.__game.input.locked = true; }); await guest.keyboard.down('Digit3'); await guest.waitForTimeout(150); await guest.keyboard.up('Digit3');
ok(await until(host, () => { const g = window.__game; return g.vuc.slot(g.chars.find((c) => c.name === 'Khách')).pick === 2; }, null, 5000), 'khách bấm phím 3: chủ phòng nhận đúng ấn vừa đổi');
ok((await Promise.all([host, guest].map((p) => until(p, (id) => { const g = window.__game, c = g.chars.find((v) => v.name === 'Khách'); return g.vuc.slot(c).took.includes(id); }, now[2], 8000)))).every(Boolean), `hai máy cùng ghi khách có ấn ${now[2]}`);
await host.evaluate(() => { const g = window.__game, m = g.vuc; m.jump(4); m.startWave(0); m.slot(g.chars.find((c) => c.name === 'Khách')).took = ['ward', 'bull_horn', 'med_beacon']; });
ok(await until(guest, () => window.__game.vuc.slot(window.__game.player).took[2] === 'med_beacon', null, 5000), 'khách thấy ấn của mình');
await guest.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; }); await guest.bringToFront(); await guest.keyboard.press('KeyQ', { delay: 90 });
ok(await until(host, () => { const g = window.__game; return g.vuc.slot(g.chars.find((c) => c.name === 'Khách')).g.med_beacon?.cd > g.vuc.time; }, null, 5000), 'khách bấm Q: chủ phòng dùng đúng ô 2');
await guest.context().close();
ok(await until(host, () => window.__game.vuc && window.__game.chars.length === 5 && window.__game.chars.filter((c) => c.human).length === 1, null, 20000), 'khách rời: còn đủ 5 người, bot thay chỗ');
ok(!errors.length, `không lỗi trang (${errors.length})`);
console.log(fails ? `HỎNG ${fails}` : 'ĐẠT HẾT'); await browser.close(); await server?.close(); process.exit(fails ? 1 : 0);
