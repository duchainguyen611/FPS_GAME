/** Bấm phím ~ và H thật ở Vượt ải rồi chụp bảng ấn của đội: node scripts/vuc-da-powers-shot.mjs [rộng] [cao] */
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
const open = () => p.evaluate(() => window.__game.vucHud.panel === 'seals' && !!document.querySelector('.vd-panel:not(.hidden) .ts'));
const press = async (k) => { await live(); await p.keyboard.press(k, { delay: 80 }); await p.waitForTimeout(500); };
const shot = (n) => p.screenshot({ path: `${dir}/${n}_${W}x${H}.png` });
await live(); await p.waitForTimeout(400); await shot('hud');
await press('Backquote'); ok(await open(), '~ mở bảng ở ải 1'); await shot('ai_1');
await press('Backquote'); ok(!(await open()), '~ đóng bảng');
await press('Backquote'); await press('KeyB'); ok(!(await open()), 'mở kho súng thì bảng ấn đóng'); await press('Backquote'); ok(await open() && await p.evaluate(() => !document.querySelector('.vd-panel [data-gun]')), '~ từ kho súng: chỉ còn bảng ấn');
await p.keyboard.down('KeyW'); const at = await p.evaluate(() => { const q = window.__game.player.pos; return [q.x, q.z]; }); ok(await p.waitForFunction(([x, z]) => { const g = window.__game, q = g.player.pos; g.paused = false; g.input.locked = true; return Math.hypot(q.x - x, q.z - z) > 0.5; }, at, { timeout: 5000 }).then(() => true, () => false) && await open(), 'đang mở bảng vẫn đi được'); await p.keyboard.up('KeyW'); await press('Backquote');
// Bốn kỹ năng: E Q C X, phím bấm thật
const state = (f) => p.evaluate(f);
await state(() => { const g = window.__game, m = g.vuc; m.jump(5); m.run.seals = 4; m.startWave(0); m.slot(g.player).took = ['sealbreaker', 'ward', 'tether', 'loader', 'belt', 'rapid_aid', 'quake_lens']; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.vuc.time + 9; }, 50); });
await p.waitForTimeout(600); const gun = await state(() => window.__game.player.current); ok(await state(() => document.querySelectorAll('.vd-skills .none').length === 4), 'chỉ có ấn tự chạy: bốn ô vẫn trống'); await state(() => { window.__game.vuc.slot(window.__game.player).took.push('bull_horn', 'med_beacon', 'cat_bell', 'hunter'); }); await p.waitForTimeout(400); await shot('hang_ky_nang');
for (const [k, id, does] of [['KeyE', 'bull_horn', 1], ['KeyQ', 'med_beacon', 1], ['KeyC', 'cat_bell', 1], ['KeyX', 'hunter', 1]]) { await press(k); const cd = await p.evaluate((id) => { const m = window.__game.vuc; return (m.slot(window.__game.player).g[id]?.cd ?? 0) - m.time; }, id); ok(does ? cd > 0 : cd <= 0, `${k.slice(3)}: ${does ? 'dùng ' + id : 'ô tự chạy, không làm gì'}`); }
ok(await state(() => window.__game.player.current) === gun, 'Q không đổi súng'); ok(await state(() => !window.__game.player.wantCrouch), 'C không ngồi'); await shot('dang_hoi');
await p.keyboard.down('ControlLeft'); await p.waitForTimeout(300); ok(await state(() => window.__game.player.wantCrouch), 'Ctrl vẫn ngồi'); await p.keyboard.up('ControlLeft');
const boxes = await state(() => { const r = (q) => { const b = document.querySelector(q)?.getBoundingClientRect(); return b && [b.left, b.top, b.right, b.bottom]; }, a = r('.vd-skills'); return ['.vd-bag', '#vitals', '#ammo', '#emblem', '#weaponbox', '#chat-row', '.vd-use', '#radio'].filter((q) => { const b = r(q); return b && b[2] > b[0] && b[3] > b[1] && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]; }); }); ok(!boxes.length, 'hàng kỹ năng không đè ô nào ' + boxes);
const tops = await state(() => [...document.querySelectorAll('.vd-skills > div')].map((e) => Math.round(e.getBoundingClientRect().top))); ok(tops.length === 4 && new Set(tops).size === 1, 'bốn ô nằm trên một hàng');
ok(await state(() => document.querySelector('.vd-bag').getBoundingClientRect().bottom <= document.querySelector('.vd-skills').getBoundingClientRect().top), 'hàng kỹ năng nằm dưới dòng G / ấn / ~');
ok(await state(() => [...document.querySelectorAll('.vd-team em')].every((e) => /^url/.test(getComputedStyle(e).backgroundImage) && !e.textContent)), 'năm người đều có ảnh đại diện');
await press('Backquote'); await shot('bang_h'); { const f = await state(() => { const e = document.querySelector('.vd-panel'); return [e.scrollHeight - e.clientHeight, e.querySelectorAll('.ts-row.me [data-seal]').length]; }); ok(f[0] <= 0 && f[1] === 11, 'bảng ấn đủ 11 ấn, không bị cắt ' + f); } await press('Backquote');
// Màn chọn: chưa đủ 4 thì có ấn bấm phím và ghi đúng phím sẽ dùng; đủ 4 thì chỉ mời ấn tự chạy, thẻ nào cũng lấy được
await state(async () => { window.__an = await import('/src/game/vucDa/an.ts'); });
const choose = async (own) => { await p.evaluate((own) => { const g = window.__game, m = g.vuc; g.vucHud.close(); g.vucHud.seenRest = ''; m.jump(3); m.slot(g.player).took = own; m.reward(); m.setPhase('gift', 25); }, own); await p.waitForFunction(() => { const g = window.__game, o = g.vuc.slot(g.player).offer, c = [...document.querySelectorAll('.vd-panel .an-card h3')]; return g.vucHud.panel === 'up' && c.length === 4 && c.every((e, i) => e.textContent === window.__an.GIFTS[o[i]].name); }); await p.waitForTimeout(300); };
const cards = () => state(() => [...document.querySelectorAll('.vd-panel .an-card')].map((e) => ({ off: e.disabled, how: e.querySelector('.how').textContent.trim() })));
await choose(['med_beacon', 'ward']); await shot('chon'); { const c = await cards(); ok(c.every((v) => !v.off) && c.some((v) => v.how === 'Bấm phím Q') && c.every((v) => v.how === 'Tự chạy' || v.how === 'Bấm phím Q'), 'có 1 ấn bấm phím: mời thêm ấn bấm phím, ghi đúng phím Q ' + c.map((v) => v.how)); }
await choose(['med_beacon', 'ward', 'cat_bell', 'hunter', 'fog_bomb']); await shot('chon_da_du'); { const c = await cards(); ok(c.every((v) => !v.off && v.how === 'Tự chạy'), 'đủ 4 ấn bấm phím: cả bốn thẻ đều tự chạy và lấy được'); }
await press('Digit2'); ok(await state(() => window.__game.vuc.slot(window.__game.player).pick === 1 && !window.__game.vucHud.panel), 'bấm 2 thì lấy ấn ở ô 2, bảng đóng');
ok(await p.waitForFunction(() => { const g = window.__game; return g.vuc.slot(g.player).took.length === 6; }, null, { timeout: 15000 }).then(() => true, () => false), 'chọn xong thì ấn vào túi, trận đi tiếp');
const names = await state(async () => { const { GIFTS } = window.__an, s = window.__game.vuc.slot(window.__game.player), out = [], ids = Object.keys(GIFTS).filter((id) => GIFTS[id].manual); for (let i = 0; i < ids.length; i += 4) { s.took = ids.slice(i, i + 4); await new Promise((r) => setTimeout(r, 120)); for (const e of document.querySelectorAll('.vd-skills span')) if (e.scrollWidth > e.clientWidth) out.push(e.textContent); } return out; }); ok(!names.length, 'mọi tên kỹ năng không bị cắt ' + names);
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
