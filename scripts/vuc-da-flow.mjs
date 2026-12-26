/** Bấm phím thật kiểm tra luồng Vực Đá: chuẩn bị → đợt → phim (Space không bỏ qua được) → gục/cứu → qua ải → nâng cấp → thua. URL=… như vuc-da-shot.mjs */
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuc-da', W = +(process.argv[2] ?? 1920), H = +(process.argv[3] ?? 1080);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(90000); let bad = 0; const errs = [];
p.on('pageerror', (e) => { errs.push(e.message); console.log('LỖI', e.stack?.slice(0, 500)); });
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); }, until = (f, a = null, ms = 15000) => p.waitForFunction(f, a, { timeout: ms }).then(() => true, () => false), shot = (n) => p.screenshot({ path: `${dir}/luong_${n}.png` });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(process.env.URL + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
for (let q = 0; q < 3;) { const t = Date.now(); await p.waitForTimeout(600); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); q = Date.now() - t < 1000 ? q + 1 : 0; }
await shot('sanh'); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc);
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; }); await p.waitForTimeout(700);
ok(await p.evaluate(() => window.__game.vuc.phase === 'prep'), 'vào trận là giờ chuẩn bị'); await shot('chuan_bi');
await p.keyboard.press('KeyB'); ok(await until(() => !document.querySelector('.vd-panel').classList.contains('hidden'), null, 4000), 'B mở kho súng');
await p.keyboard.press('Digit2'); await p.waitForTimeout(250); await p.keyboard.press('Digit1'); await p.waitForTimeout(400);
console.log('  súng đang cầm:', await p.evaluate(() => window.__game.player.slots.primary.def.id)); ok(await p.evaluate(() => window.__game.player.slots.primary.def.kind === 'smg'), 'phím số chọn được tiểu liên');
await p.keyboard.press('Escape'); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.querySelector('.vd-panel').classList.contains('hidden')), 'Esc đóng kho');
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; document.getElementById('menu')?.classList; g.vuc.until = g.vuc.time; });
ok(await until(() => window.__game.vuc.phase === 'wave' && window.__game.vuc.mobs.list.length > 0), 'hết giờ chuẩn bị thì quái ra');
// Bắn thật vào quái
await p.evaluate(() => { const g = window.__game; g.__aim = setInterval(() => { const m = g.vuc, me = g.player, o = m?.mobs.list.map((v) => ({ v, d: Math.hypot(v.x - me.pos.x, v.z - me.pos.z) })).sort((a, c) => a.d - c.d)[0]; if (!o) return; me.yaw = Math.atan2(-(o.v.x - me.pos.x), -(o.v.z - me.pos.z)); me.pitch = Math.atan2(o.v.y + 0.6 - me.pos.y - 1.6, o.d); if (m.slot(me).state === 'up') me.health = 100; }, 16); });
await p.mouse.move(W / 2, H / 2); await p.mouse.down(); const dmg = await until(() => window.__game.vuc.slot(window.__game.player).score.damage > 50, null, 20000); await p.mouse.up(); ok(dmg, 'giữ chuột bắn: gây sát thương lên quái'); await shot('ban_quai');
await p.evaluate(() => { clearInterval(window.__game.__aim); });
// Phim và Space
await p.evaluate(() => { const m = window.__game.vuc; m.enterStage(2, true); m.startBoss(); }); ok(await until(() => document.body.classList.contains('vuc-scene'), null, 4000), 'boss ra: có phim'); await p.waitForTimeout(900);
await p.keyboard.press('Space'); await p.waitForTimeout(1500); ok(await p.evaluate(() => document.body.classList.contains('vuc-scene')), 'Space không bỏ qua phim'); ok(await until(() => !document.body.classList.contains('vuc-scene'), null, 15000), 'phim chiếu hết thì về trận');
// Gục rồi bot tới cứu
await p.evaluate(() => { const g = window.__game, m = g.vuc; setInterval(() => { if (g.vuc?.boss && !window.__die) for (const c of g.chars) if (c !== g.player) g.vuc.slot(c).guard = g.time + 9; }, 50); m.slot(g.player).guard = m.slot(g.player).big = 0; m.hurt(g.player, 9999, 'rush', g.player.pos); });
ok(await until(() => document.body.classList.contains('vuc-down'), null, 3000), 'người chơi gục'); await p.waitForTimeout(400); await shot('guc');
ok(await until(() => window.__game.vuc.slot(window.__game.player).state === 'up', null, 28000), 'bot tới cứu dậy');
// Hạ boss → tập kết → nghỉ → nâng cấp
await p.evaluate(() => { const m = window.__game.vuc; m.boss.hurt(1e9); }); ok(await until(() => window.__game.vuc.phase === 'slain', null, 3000), 'hạ boss: có phim boss gục'); await p.waitForTimeout(1800); await shot('boss_guc'); ok(await until(() => window.__game.vuc.phase === 'gather', null, 9000), 'hết phim: mở cửa sang ải'); await p.waitForTimeout(1200); await shot('tap_ket');
await p.evaluate(() => { window.__game.vuc.until = 0; }); ok(await until(() => window.__game.vuc.phase === 'rest' && window.__game.vuc.stage === 3, null, 4000), 'tới ải 3, giờ nghỉ'); await p.waitForTimeout(500);
if (await p.evaluate(() => document.querySelector('.vd-panel').classList.contains('hidden'))) await p.keyboard.press('KeyB'); await p.waitForTimeout(300); await shot('nang_cap');
await p.keyboard.press('Digit2'); ok(await until(() => window.__game.vuc.slot(window.__game.player).pick === 'fire', null, 3000), 'phím 2 chọn Hỏa lực');
await p.evaluate(() => { window.__game.vuc.until = 0; }); ok(await until(() => window.__game.vuc.slot(window.__game.player).ups.fire === 1, null, 3000), 'vào đợt: nâng cấp có hiệu lực');
// Thua
await p.evaluate(() => { const g = window.__game, m = g.vuc; window.__die = true; m.tickets = 0; for (const c of g.chars) { m.slot(c).guard = m.slot(c).big = 0; m.hurt(c, 9999, 'vuot', c.pos); } });
ok(await until(() => window.__game.vuc?.phase === 'defeat', null, 3000), 'cả đội gục, hết vé: thua'); ok(await until(() => /THẤT BẠI|THUA/i.test(document.body.innerText), null, 12000), 'hiện màn thua'); await p.waitForTimeout(500); await shot('thua');
ok(!errs.length, 'không lỗi trang'); console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close();
