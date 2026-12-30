/**
 * Kiểm bảng chọn súng của 5 chế độ giải trí (gunShop.ts): hàng tab tên loại súng + ô tìm, bên dưới 4 khẩu một hàng, không chữ phím tắt, thanh cuộn (lăn, kéo), ô tìm,
 * đủ súng mới, chữ không tràn / đè, bấm khẩu nào cầm khẩu đó (1920×1080 và 1366×768). Bấm bằng con trỏ của game như lúc chơi.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/new-guns-panels.mjs <deathmatch|gungame|teamdeathmatch|infection|vucda|bomb>  (máy chủ: scripts/shot-server.mjs)
 * Ảnh: production/qa/evidence/gun-shop/<chế độ>_<bảng>_<cỡ>.jpg
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
const mode = process.argv[2], base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/gun-shop'; mkdirSync(dir, { recursive: true });
/** Cỡ bảng Tử chiến (đo thật) theo bề ngang màn hình: mọi chế độ phải bằng đúng cỡ này. */
const SIZE = { 1920: '1060×515', 1366: '1060×476.2' };
const SIZES = [[1920, 1080], [1366, 768]], NEW = ['barrett', 'm200', 'kar98k', 'vsk94', 'scar_l', 'scar_h', 'xm8', 'ktr08', 'ar70', 'kriss', 'kriss_mk5', 'kriss_dual', 'thompson', 'gatling', 'm240b', 'm240_tesla', 'rpk'];
let b; for (const channel of ['msedge', undefined, 'chrome']) { try { b = await chromium.launch({ channel, ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await b.newPage({ viewport: { width: 1920, height: 1080 } }); page.setDefaultTimeout(90000);
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
page.on('pageerror', (e) => ok(false, 'lỗi trang: ' + e.stack?.slice(0, 300)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(base + 'play/', { waitUntil: 'load' }); await page.waitForFunction(() => !!window.__game);
const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms), shot = (n) => page.screenshot({ path: `${dir}/${mode}_${n}.jpg`, type: 'jpeg', quality: 86 });
if (mode !== 'bomb') { await page.click('#tab-fun'); await page.click('#' + mode); await wait(600); if (mode === 'deathmatch') { ok(!(await page.isVisible('text=Khủng bố')), 'sảnh Tử chiến không còn chọn phe'); await shot('sanh'); } await page.click('#dm-start'); }
else { await page.waitForSelector('#play:not([disabled])'); await page.click('#play'); }
await page.waitForFunction(() => window.__game.running && window.__game.player); await wait(900);
// Giữ giai đoạn chọn súng cho kịp kiểm (chỉ kéo dài đồng hồ, không đổi điều kiện mở bảng)
await ev((mode) => { const g = window.__game; g.paused = false; g.input.locked = true;
  setInterval(() => { g.paused = false; g.input.locked = true; if (g.inf) g.inf.rules.timeLeft = Math.max(g.inf.rules.timeLeft, 15); else if (g.vuc) g.vuc.until = Math.max(g.vuc.until, g.vuc.time + 15); else if (mode !== 'bomb') { g.match.timeLeft = Math.max(g.match.timeLeft, 4); if (g.ggPicker) g.ggPicker.until = Math.max(g.ggPicker.until, g.time + 4); } }, 20); }, mode);
const press = async (k) => { await page.keyboard.press(k, { delay: 60 }); await wait(200); };
if (mode === 'bomb') {
  await press('KeyB'); await wait(400);
  const r = await ev(async () => { const { checkBuy } = await import('/src/game/economy.ts'); const vis = (e) => e.getBoundingClientRect().width > 0;
    return { shop: [...document.querySelectorAll('.gshop')].some(vis), items: [...document.querySelectorAll('#buymenu .bm-item')].filter(vis).map((e) => e.dataset.id), chk: checkBuy('barrett', { money: 16000, side: 'attack', fun: false, armor: 0, helmet: false, kit: false, grenades: [] }) }; });
  ok(!r.shop && r.items.length > 0, 'Đặt bom: B mở menu mua cũ'); ok(r.items.length > 10 && !r.items.some((i) => NEW.includes(i)), `Đặt bom: ${r.items.length} món, không có súng mới`); ok(!r.chk.ok, `mua thử Dung Nham bị từ chối: ${r.chk.reason}`); await shot('1920'); const g1 = await ev(() => String(window.__game.player.grenades)); await press('Digit5'); await press('Digit1'); ok(await ev(() => String(window.__game.player.grenades)) !== g1, 'Đặt bom: phím số vẫn mua như cũ (5 rồi 1)'); await press('KeyB'); ok(!(await ev(() => window.__game.buyMenu.open)), 'Đặt bom: B đóng menu');
} else {
  const P = { deathmatch: '#buymenu', infection: '.inf-panel', vucda: '.vd-panel', gungame: '.gg-picker', teamdeathmatch: '.gg-picker' }[mode], direct = P === '.gg-picker', cards = `${P} .gs-grid button`, tabs = `${P} .gs-tabs button`;
  const look = (sel = cards) => ev(([cards, P]) => {
    const box = (e) => e.getBoundingClientRect(), list = document.querySelector(`${P} .gs-list`), L = box(list), all = [...document.querySelectorAll(cards)], err = [], text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
    const rows = {}; for (const c of all) { const k = box(c), tab = 'tab' in c.dataset, t = c.querySelector('span') ?? c, n = t.textContent, a = text(t), im = tab || c.querySelector('img'), s = c.querySelector('small:not(:empty)'); (rows[Math.round(k.top)] ??= []).push(n);
      if (a.left < k.left || a.right > k.right || a.bottom > k.bottom) err.push(`chữ tràn: ${n}`); if (!tab && !im?.naturalWidth) err.push(`không có hình: ${n}`); if (c.querySelector('kbd')) err.push(`còn chữ phím: ${n}`); if (s && text(s).left < a.right + 6) err.push(`chữ nhỏ đè tên: ${n}`); if (L.width && k.right > L.right + 1) err.push(`thẻ lọt ra ngoài: ${n}`); }
    const w = box(document.querySelector(P)); if (w.left < 0 || w.top < 0 || w.right > innerWidth || w.bottom > innerHeight) err.push('bảng lọt khỏi màn hình');
    return { n: all.length, perRow: Math.max(0, ...Object.values(rows).map((r) => r.length)), scroll: list.scrollHeight - list.clientHeight, title: document.querySelector(`${P} .gs-tabs .on`)?.textContent, bar: list.offsetWidth - list.clientWidth, size: `${Math.round(w.width * 10) / 10}×${Math.round(w.height * 10) / 10}`, err };
  }, [sel, P]);
  const open = () => ev(() => window.__game.shopOpen);
  /** Bấm bằng con trỏ của game: đưa mũi tên tới giữa phần tử rồi nhấn chuột thật. */
  const at = (sel, fx = 0.5, fy = 0.5) => ev(async ([sel, P, fx, fy]) => { const e = document.querySelector(sel); if (!e) throw new Error('không thấy ' + sel); await Promise.all(document.querySelector(P).getAnimations().map((a) => a.finished));   // bảng đang phóng to lúc mở thì đợi xong mới đo chỗ bấm
    if (sel.includes('button')) e.scrollIntoView({ block: 'nearest' }); const c = window.__game.panelCursor, frame = () => new Promise((q) => requestAnimationFrame(q));
    // Bảng vừa mở thì game đặt con trỏ về giữa ở khung hình kế: máy chậm phải đợi, chỉ bấm khi con trỏ đã nằm yên trên đúng nút như người chơi thấy
    for (let i = 0; i < 30; i++) { const r = e.getBoundingClientRect(), x = r.left + r.width * fx, y = r.top + r.height * fy; if (i && Math.hypot(c.x - x, c.y - y) < 1 && e.contains(document.elementFromPoint(x, y))) return; c.x = x; c.y = y; window.__game.input.mouseDX = window.__game.input.mouseDY = 0; await frame(); await frame(); await frame(); }
    throw new Error('con trỏ không tới được ' + sel); }, [sel, P, fx, fy]);
  const tap = async (sel) => { await at(sel); await page.mouse.down(); await wait(60); await page.mouse.up(); await wait(120); };
  const both = async (tag) => { for (const [w, h] of SIZES) { await page.setViewportSize({ width: w, height: h }); await wait(400); const r = await look(), t = await look(tabs); r.err.push(...t.err); if (t.perRow !== t.n) r.err.push('tab xuống dòng'); if (r.size !== SIZE[w]) r.err.push(`cỡ bảng ${r.size}, Tử chiến là ${SIZE[w]}`); ok(!r.err.length && r.perRow === 4, `${tag} ${w}×${h}: ${r.n} thẻ, ${r.perRow} một hàng, cuộn ${r.scroll}px ${r.err.join('; ')}`); await shot(`${tag}_${w}`); } await page.setViewportSize({ width: 1920, height: 1080 }); await wait(200); };
  const held = () => ev(() => { const s = window.__game.player.slots; return [s.primary?.def.id, s.secondary?.def.id]; });
  if (direct) await ev(() => { window.__game.player.gg.level = 0; });
  if (!(await open())) await press('KeyB'); ok(await open(), 'B mở bảng');
  const n = direct ? 1 : mode === 'vucda' ? 6 : 7, T = await look(tabs), S = await ev((P) => { const a = document.querySelector(`${P} .gs-tabs`).lastElementChild.getBoundingClientRect(), f = document.querySelector(`${P} .gs-find`).getBoundingClientRect(), h = document.querySelector(`${P} .gs-head`).getBoundingClientRect(); return { gap: Math.round(f.left - a.right), row: Math.abs(a.top - f.top) < 2, end: Math.abs(f.right - h.right) < 2 }; }, P);
  ok(T.n === n && T.perRow === n && !T.err.length, `${n} tab trên một hàng ${T.err.join('; ')}`); ok(S.row && S.end && S.gap >= 0, `ô tìm cùng hàng, ở cuối (cách tab ${S.gap}px)`); ok(!(await page.$(`${tabs} img`)), 'tab chỉ có tên');
  const end = await ev((P) => document.querySelector(`${P} .gs-end`).innerText.replace(/\s+/g, ' ').trim(), P); ok(await page.isVisible(`${P} .gs-end`) && { deathmatch: /^Chọn súng để sử dụng$/, vucda: /^Chọn súng để sử dụng Sẵn sàng \S+ Đóng sau \d+ giây$/ }[mode]?.test(end) !== false && (mode === 'deathmatch' || /^Chọn súng để sử dụng .*Đóng sau \d+ giây$/.test(end)), `thanh dưới: "${end}"`);
  if (!direct) {
    const want = await ev(async (n) => { const { GUN_TABS, itemsOf } = await import('/src/ui/gunTabs.ts'), { SOLO_SHOP } = await import('/src/ui/buyMenu.ts'), { SHOP_ITEMS } = await import('/src/ui/infectionHud.ts'); return (n === 6 ? itemsOf(GUN_TABS) : window.__game.inf ? SHOP_ITEMS : SOLO_SHOP.map((l) => l.items)).flat(); }, n), seen = () => ev((c) => [...document.querySelectorAll(c)].map((e) => e.dataset.gun), cards);
    const all = await seen(); ok((await look()).title === undefined && String(all) === String(want), `chưa chọn tab: hiện cả ${all.length} món, từ ${all[0]} tới ${all.at(-1)}`); await both('tat_ca');
    await tap(`${tabs}[data-tab="4"]`); const q = await look(); ok(q.n === 6 && q.title === 'Súng máy', `bấm tab ${q.title}: ${q.n} khẩu`); await tap(`${tabs}[data-tab="4"]`); ok((await seen()).length === all.length, 'bấm lại tab đang chọn: về tất cả'); await tap(`${tabs}[data-tab="0"]`);
  }
  let r = await look(); ok(r.n === 12 && r.title === 'Súng trường', `tab Súng trường: ${r.n} khẩu`); await both('danh_sach');
  // Thanh cuộn: lăn chuột rồi kéo
  const top = () => ev((P) => Math.round(document.querySelector(`${P} .gs-list`).scrollTop), P);
  const whole = () => ev(([cards, P]) => { const L = document.querySelector(`${P} .gs-list`).getBoundingClientRect(); return [...document.querySelectorAll(cards)].every((c) => { const k = c.getBoundingClientRect(); return k.bottom <= L.top + 1 || k.top >= L.bottom - 1 || (k.top >= L.top && k.bottom <= L.bottom); }); }, [cards, P]);
  ok(r.scroll <= 1 && await whole(), `12 khẩu của tab hiện trọn vẹn, không phải cuộn (${r.scroll}px)`);
  if (!direct) {   // danh sách tất cả súng: mỗi nấc lăn đúng một hàng, kéo thanh cuộn
    await tap(`${tabs}[data-tab="0"]`); const all = await look(); await page.mouse.wheel(0, 120); await wait(450); const t1 = await top(), row = await ev((c) => { const e = document.querySelectorAll(c); return e[4].offsetTop - e[0].offsetTop; }, cards);
    ok(all.bar >= 10, `thanh cuộn hiện rõ (${all.bar}px)`); ok(all.scroll > 500 && t1 === row && await whole(), `lăn một nấc: đi đúng một hàng (${t1}px), không hàng nào bị cắt`); await page.mouse.wheel(0, 120); await wait(40); await page.mouse.wheel(0, 120); await wait(40); await page.mouse.wheel(0, 120); await wait(600); ok(await top() === row * 4, `lăn nhanh ba nấc: thêm ba hàng (${await top()}px)`); await shot('cuon_1920');
    await page.mouse.wheel(0, -5000); await wait(900); ok(await top() === 0, 'lăn ngược: về đầu');
    await ev((P) => { const e = document.querySelector(`${P} .gs-list`), q = e.getBoundingClientRect(), c = window.__game.panelCursor; c.x = q.right - 5; c.y = q.top + 20; }, P); await page.mouse.down(); await wait(80); await ev((P) => { const q = document.querySelector(`${P} .gs-list`).getBoundingClientRect(); window.__game.panelCursor.y = q.bottom - 6; }, P); await wait(120); const t2 = await top(); await page.mouse.up(); ok(t2 >= all.scroll - 2 && await open(), `kéo thanh cuộn tới cuối: ${t2}px`);
  }
  // Ô tìm: gõ không lọt sang điều khiển, Enter lấy khẩu đầu
  const pos = await ev(() => { const g = window.__game, w = window.__go = { keys: new Set(), near: 9 }; w.id = setInterval(() => { for (const k of ['forward', 'back', 'left', 'right', 'jump']) if (g.input.isDown({ forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space' }[k])) w.keys.add(k); for (const c of g.chars) if (c !== g.player && c.alive) w.near = Math.min(w.near, c.pos.distanceTo(g.player.pos)); }, 8); return { ...g.player.pos }; }), q = direct ? 'ga choi' : 'than cong', want = direct ? 'ktr08' : 'gatling'; await tap(`${P} .gs-find`); ok(await ev((P) => document.activeElement === document.querySelector(`${P} input`), P), 'bấm ô tìm là gõ được');
  await page.keyboard.type(direct ? 'go kien' : q, { delay: 40 }); await wait(200); r = await look(); ok(r.n === 1 && await open(), `tìm "${direct ? 'go kien' : q}": ${r.n} khẩu`); await shot('tim_1920');
  await page.keyboard.press('Enter'); await wait(250); ok((await held()).includes(want), `Enter lấy ${want} (${await held()})`);
  const after = await ev(() => { clearInterval(window.__go.id); return { ...window.__game.player.pos, keys: [...window.__go.keys], near: window.__go.near }; }), gone = Math.hypot(after.x - pos.x, after.z - pos.z); ok(!after.keys.length && (gone < 0.01 || after.near < 1), `gõ chữ không lọt sang phím di chuyển (${after.keys.join() || 'không phím nào'}; dời ${gone.toFixed(3)} m, người gần nhất ${after.near.toFixed(1)} m)`);
  // Không thấy
  if (!(await open())) await press('KeyB'); await tap(`${P} .gs-find`); await page.keyboard.type('zzz'); await wait(150); ok((await look()).n === 0 && await page.isVisible(`${P} .gs-grid p`), 'tìm không ra: có dòng báo'); await tap(`${P} .gs-x`); ok((await look()).n > 0 && !(await page.isVisible(`${P} .gs-x`)), 'bấm × xóa chữ tìm, danh sách hiện lại'); await tap(`${P} .gs-find`); await page.keyboard.press('Escape'); await wait(150); ok(await ev(() => document.activeElement === document.body), 'Esc thoát ô tìm');
  // Bấm từng khẩu mới bằng chuột
  const wrong = [], lists = await ev(async (direct) => { const { GUN_TABS, itemsOf } = await import('/src/ui/gunTabs.ts'), { LEVELS } = await import('/src/game/gunGame.ts'); return direct ? LEVELS.map((l) => l.weapons) : itemsOf(GUN_TABS); }, direct);
  for (const id of NEW) { const i = lists.findIndex((l) => l.includes(id)); if (direct) await ev((i) => { const g = window.__game; g.ggPicker = null; g.player.gg.level = i; }, i); if (!(await open())) await press('KeyB'); if (!direct && (await look()).title !== ['Súng trường', 'Tiểu liên', 'Súng săn', 'Súng ngắm', 'Súng máy', 'Súng lục'][i]) await tap(`${tabs}[data-tab="${i}"]`); await tap(`${cards}[data-gun="${id}"]`); if (!(await held()).includes(id)) wrong.push(`${id}→${await held()}`); }
  ok(!wrong.length, `bấm chuột lấy đủ ${NEW.length} súng mới ${wrong.join(', ')}`);
  if (!direct) { if (!(await open())) await press('KeyB'); const h = String(await held()); await press('Digit3'); ok(String(await held()) === h && await open(), 'bấm số không đổi súng'); }
  if (direct) { await ev(() => { const g = window.__game; g.ggPicker = null; g.player.gg.level = 5; }); await press('KeyB'); r = await look(); ok(r.title === 'Súng lục' && r.n === 10, `đang nhóm nào vào thẳng nhóm đó: ${r.title}, ${r.n} khẩu`); }
  if (!(await open())) await press('KeyB'); await press('KeyB'); ok(!(await open()), 'B đóng bảng'); ok(await ev(() => !window.__game.input.typing), 'đóng bảng thì phím trở lại điều khiển');
}
console.log(bad ? `${bad} mục hỏng` : 'Đạt hết'); await b.close(); process.exit(bad ? 1 : 0);
