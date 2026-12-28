/** Bấm phím H thật ở Vượt ải rồi chụp bảng sức mạnh: node scripts/vuc-da-powers-shot.mjs [rộng] [cao] */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const W = +(process.argv[2] ?? 1280), H = +(process.argv[3] ?? 720), dir = 'production/qa/evidence/vuc-da-suc-manh'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(90000); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
const live = () => p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; });
const open = () => p.evaluate(() => !document.querySelector('.mine').classList.contains('hidden'));
const press = async (k) => { await live(); await p.keyboard.press(k, { delay: 80 }); await p.waitForTimeout(500); };
const shot = (n) => p.screenshot({ path: `${dir}/${n}_${W}x${H}.png` });
await live(); await p.waitForTimeout(400); await shot('hud');
await press('KeyH'); ok(await open(), 'H mở bảng ở ải 1'); await shot('ai_1');
await press('KeyH'); ok(!(await open()), 'H đóng bảng');
await press('KeyH'); await press('KeyB'); ok(!(await open()), 'mở kho súng thì bảng sức mạnh đóng'); await press('KeyH'); ok(await open() && await p.evaluate(() => document.querySelector('.vd-panel').classList.contains('hidden')), 'H từ kho súng: chỉ còn bảng sức mạnh');
await p.keyboard.down('KeyW'); const at = await p.evaluate(() => { const q = window.__game.player.pos; return [q.x, q.z]; }); await p.waitForTimeout(700); await p.keyboard.up('KeyW');
ok(await p.evaluate(([x, z]) => { const q = window.__game.player.pos; return Math.hypot(q.x - x, q.z - z) > 0.5; }, at), 'đang mở bảng vẫn đi được'); await press('KeyH');
// Bốn kỹ năng: E Q C X, phím bấm thật
const state = (f) => p.evaluate(f);
await state(() => { const g = window.__game, m = g.vuc; m.jump(5); m.run.seals = 4; m.startWave(0); m.slot(g.player).took = ['sealbreaker', 'ward', 'tether', 'loader', 'belt', 'rapid_aid', 'counter_ngo']; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.vuc.time + 9; }, 50); });
await p.waitForTimeout(600); const gun = await state(() => window.__game.player.current); ok(await state(() => document.querySelectorAll('.vd-skills .none').length === 4), 'chỉ có món tự chạy: bốn ô vẫn trống'); await state(() => { window.__game.vuc.slot(window.__game.player).took.push('bull_horn', 'med_beacon', 'cat_bell', 'hunter'); }); await p.waitForTimeout(400); await shot('hang_ky_nang');
for (const [k, id, does] of [['KeyE', 'bull_horn', 1], ['KeyQ', 'med_beacon', 1], ['KeyC', 'cat_bell', 1], ['KeyX', 'hunter', 1]]) { await press(k); const cd = await p.evaluate((id) => { const m = window.__game.vuc; return (m.slot(window.__game.player).g[id]?.cd ?? 0) - m.time; }, id); ok(does ? cd > 0 : cd <= 0, `${k.slice(3)}: ${does ? 'dùng ' + id : 'ô tự chạy, không làm gì'}`); }
ok(await state(() => window.__game.player.current) === gun, 'Q không đổi súng'); ok(await state(() => !window.__game.player.wantCrouch), 'C không ngồi'); await shot('dang_hoi');
await p.keyboard.down('ControlLeft'); await p.waitForTimeout(300); ok(await state(() => window.__game.player.wantCrouch), 'Ctrl vẫn ngồi'); await p.keyboard.up('ControlLeft');
const boxes = await state(() => { const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && [b.left, b.top, b.right, b.bottom]; }, a = r('.vd-skills'); return ['.vd-bag', '#vitals', '#ammo', '#emblem', '#weaponbox', '#chat-row', '.vd-use', '#radio'].filter((q) => { const b = r(q); return b && b[2] > b[0] && b[3] > b[1] && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); }); ok(!boxes.length, 'hàng kỹ năng không đè ô nào ' + boxes);
const tops = await state(() => [...document.querySelectorAll('.vd-skills > div')].map((e) => Math.round(e.getBoundingClientRect().top))); ok(tops.length === 4 && new Set(tops).size === 1, 'bốn ô nằm trên một hàng');
ok(await state(() => document.querySelector('.vd-bag').getBoundingClientRect().bottom <= document.querySelector('.vd-skills').getBoundingClientRect().top), 'hàng kỹ năng nằm dưới dòng G / 4 / ấn / H');
ok(await state(() => [...document.querySelectorAll('.vd-team em')].every((e) => /^url/.test(getComputedStyle(e).backgroundImage) && !e.textContent)), 'năm người đều có ảnh đại diện');
await press('KeyH'); await shot('bang_h'); { const f = await state(() => { const e = document.querySelector('.mine'); return [e.scrollHeight - e.clientHeight, e.querySelectorAll('li').length]; }); ok(f[0] <= 0 && f[1] === 11, 'bảng H đủ 11 món, không bị cắt ' + f); } await press('KeyH');
// Màn chọn: chưa đủ 4 thì có món bấm phím; đủ 4 thì món bấm phím của boss (Sửu, ải 6) bị khoá
const choose = (own) => p.evaluate((own) => { const m = window.__game.vuc; window.__game.vucHud.close(); window.__game.vucHud.seenRest = ''; m.jump(m.run.order.indexOf('suu') + 1); const s = m.slot(window.__game.player); s.took = own; m.reward(); m.setPhase('gift', 25); }, own);
await choose(['med_beacon', 'ward']); await p.waitForTimeout(600); await shot('chon'); ok(await state(() => !document.querySelector('.vd-panel .ups button:disabled')), 'chưa đủ 4: cả bốn món đều chọn được');
await choose(['med_beacon', 'ward', 'cat_bell', 'hunter', 'fog_bomb']); await p.waitForTimeout(600); await shot('chon_da_du'); ok(await state(() => document.querySelectorAll('.vd-panel .ups button:disabled').length === 1), 'đủ 4: món bấm phím bị khoá');
await press('Digit1'); ok(await state(() => window.__game.vuc.slot(window.__game.player).pick < 0 && !!window.__game.vucHud.panel), 'bấm món bị khoá: không lấy, bảng vẫn mở');
await press('Digit2'); ok(await state(() => window.__game.vuc.slot(window.__game.player).pick === 1), 'món tự chạy vẫn lấy được');
await state(() => { window.__game.vuc.until = 0; }); await p.waitForTimeout(700);
const names = await state(async () => { const { GIFTS } = await import('/src/game/vucDa/relics.ts'), s = window.__game.vuc.slot(window.__game.player), out = [], ids = Object.keys(GIFTS).filter((id) => GIFTS[id].manual); for (let i = 0; i < ids.length; i += 4) { s.took = ids.slice(i, i + 4); await new Promise((r) => setTimeout(r, 120)); for (const e of document.querySelectorAll('.vd-skills span')) if (e.scrollWidth > e.clientWidth) out.push(e.textContent); } return out; }); ok(!names.length, 'mọi tên kỹ năng không bị cắt ' + names);
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close();
