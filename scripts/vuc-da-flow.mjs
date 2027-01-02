/** Bấm phím thật kiểm tra luồng Vượt ải: chuẩn bị → hiệp → phim (Space không bỏ qua được) → gục/cứu → hạ boss → chọn ấn → sang ải → thua. Cỡ màn: [rộng] [cao]; URL=… để dùng máy chủ Vite có sẵn. */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuot-ai/luong', W = +(process.argv[2] ?? 1920), H = +(process.argv[3] ?? 1080);
mkdirSync(dir, { recursive: true });
const server = process.env.URL ? null : await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server?.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(90000); let bad = 0; const errs = [];
p.on('pageerror', (e) => { errs.push(e.message); console.log('LỖI', e.stack?.slice(0, 500)); });
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); }, until = (f, a = null, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false), shot = (n) => p.screenshot({ path: `${dir}/luong_${n}.png` });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto((process.env.URL ?? server.resolvedUrls.local[0]) + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
for (let q = 0; q < 3;) { const t = Date.now(); await p.waitForTimeout(600); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); q = Date.now() - t < 1000 ? q + 1 : 0; }
await shot('sanh'); await p.click('#dm-start'); await p.waitForFunction(() => { const g = window.__game; return g.running && g.vuc && !g.rehearsing && !g.hold; });
await p.evaluate(() => { window.__giu = setInterval(() => { const g = window.__game; g.paused = false; g.input.locked = true; }, 30); }); await p.waitForTimeout(700);
await p.evaluate(() => { const m = window.__game.vuc; if (m.phase === 'prep') m.until = m.time; });
ok(await until(() => window.__game.vuc.phase === 'gift' && window.__game.vucHud.panel === 'up'), 'hết phim là mở bảng chọn ấn đầu tiên'); await shot('an_mo_man'); await p.keyboard.press('Digit1', { delay: 90 });
ok(await until(() => window.__game.vuc.phase === 'prep' && !window.__game.vuc.scene && window.__game.vuc.slot(window.__game.player).took.length === 1), 'chọn ấn xong thì tới giờ chuẩn bị'); await shot('chuan_bi');
await p.keyboard.press('KeyB', { delay: 90 }); ok(await until(() => !document.querySelector('.vd-panel').classList.contains('hidden'), null, 4000), 'B mở kho súng');
const gun = await p.evaluate(() => { const g = window.__game, e = [...document.querySelectorAll('.vd-panel [data-gun], [data-gun]')].find((v) => v.offsetParent && v.dataset.gun !== g.player.slots.primary.def.id && v.dataset.gun !== g.player.slots.secondary?.def.id); e?.click(); return e?.dataset.gun; });
ok(!!gun && await until((id) => ['primary', 'secondary'].some((k) => window.__game.player.slots[k]?.def.id === id), gun, 4000), 'bấm một khẩu trong kho thì đổi sang súng đó: ' + gun);
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; }); if (await p.evaluate(() => !!window.__game.vucHud.panel)) await p.keyboard.press('KeyB', { delay: 200 });
ok(await until(() => !window.__game.vucHud.panel && document.querySelector('.vd-panel').classList.contains('hidden'), null, 4000), 'B đóng kho');
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; document.getElementById('menu')?.classList; g.vuc.until = g.vuc.time; });
ok(await until(() => window.__game.vuc.phase === 'wave' && window.__game.vuc.mobs.list.length > 0), 'hết giờ chuẩn bị thì quái ra');
// Bắn thật vào quái
await p.evaluate(() => { const g = window.__game; g.__aim = setInterval(() => { g.paused = false; g.input.locked = true; const m = g.vuc, me = g.player, o = m?.mobs.list.map((v) => ({ v, d: Math.hypot(v.x - me.pos.x, v.z - me.pos.z) })).sort((a, c) => a.d - c.d)[0]; if (!o) return; me.yaw = Math.atan2(-(o.v.x - me.pos.x), -(o.v.z - me.pos.z)); me.pitch = Math.atan2(o.v.y + 0.6 - me.pos.y - 1.6, o.d); if (m.slot(me).state === 'up') me.health = 100; }, 16); });
await p.mouse.move(W / 2, H / 2); await p.mouse.down(); const dmg = await until(() => window.__game.vuc.slot(window.__game.player).score.damage > 50, null, 20000); await p.mouse.up(); ok(dmg, 'giữ chuột bắn: gây sát thương lên quái'); await shot('ban_quai');
await p.evaluate(() => { clearInterval(window.__game.__aim); });
// Phim và Space
await p.evaluate(() => { const m = window.__game.vuc; m.jump(2, m.run.order[1], 'boss'); }); ok(await until(() => document.body.classList.contains('vuc-scene'), null, 4000), 'boss ra: có phim'); await p.waitForTimeout(900);
await p.keyboard.press('Space'); await p.waitForTimeout(1500); ok(await p.evaluate(() => document.body.classList.contains('vuc-scene')), 'Space không bỏ qua phim'); ok(await until(() => !document.body.classList.contains('vuc-scene'), null, 15000), 'phim chiếu hết thì về trận');
// Gục rồi bot tới cứu
await p.evaluate(() => { const g = window.__game, m = g.vuc; setInterval(() => { if (g.vuc?.boss && !window.__die) for (const c of g.chars) if (c !== g.player) g.vuc.slot(c).guard = g.time + 9; }, 50); m.slot(g.player).guard = m.slot(g.player).big = 0; m.hurt(g.player, 9999, 'fall', g.player.pos); });
ok(await until(() => document.body.classList.contains('vuc-down'), null, 3000), 'người chơi gục'); await p.waitForTimeout(400); await shot('guc');
ok(await until(() => window.__game.vuc.slot(window.__game.player).state === 'up', null, 28000), 'bot tới cứu dậy');
// Hạ boss → tập kết → nghỉ → nâng cấp
await p.evaluate(() => { const m = window.__game.vuc; m.fell(null); }); ok(await until(() => window.__game.vuc.phase === 'slain', null, 3000), 'hạ boss: có phim boss gục'); await p.waitForTimeout(1800); await shot('boss_guc'); ok(await until(() => window.__game.vuc.phase === 'gift', null, 20000), 'hết phim và gợi ý: tới giờ chọn ấn');
ok(await until(() => window.__game.vucHud.panel === 'up' && document.querySelectorAll('.an-card').length === 4, null, 4000), 'bảng chọn ấn tự mở, có bốn thẻ'); await p.waitForTimeout(300); await shot('chon_an');
const want = await p.evaluate(() => { const g = window.__game; g.input.locked = true; return g.vuc.slot(g.player).offer[1]; }); await p.keyboard.press('Digit2', { delay: 90 });
ok(await until((id) => { const g = window.__game, q = g.vuc.slot(g.player); return q.took.includes(id) && g.vuc.phase === 'march'; }, want, 8000), 'phím 2 lấy ấn ở ô 2, cả đội sang ải: ' + want);
ok(await p.evaluate(() => { const g = window.__game, l = g.chars.map((c) => g.vuc.slot(c).took.at(-1)); return l.every(Boolean) && new Set(l).size === l.length; }), 'năm người đều có ấn, không ai trùng ai trong lượt chọn này');
// Thua
await p.evaluate(() => { const g = window.__game, m = g.vuc; window.__die = true; m.jump(3); m.startWave(0); for (const c of g.chars) { m.slot(c).guard = m.slot(c).big = 0; m.hurt(c, 9999, 'fall', c.pos); } });
ok(await until(() => window.__game.vuc?.phase === 'defeat', null, 3000), 'cả đội gục: thua'); ok(await until(() => /THẤT BẠI|THUA/i.test(document.body.innerText), null, 12000), 'hiện màn thua'); await p.waitForTimeout(500); await shot('thua');
ok(!errs.length, 'không lỗi trang'); console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server?.close(); process.exit(bad ? 1 : 0);
