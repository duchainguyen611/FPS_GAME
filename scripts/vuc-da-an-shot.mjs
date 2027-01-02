/**
 * Chụp và đo bảng ấn Vượt ải trong game thật: ba mốc, thẻ dài nhất, đã chốt, bị đồng đội lấy mất, đủ 4 kỹ năng, bảng ấn của đội đủ 11 ấn, hàng E Q C X có Song Ấn.
 * node scripts/vuc-da-an-shot.mjs [1280x720 1366x768 …]   (không ghi cỡ: cả bốn cỡ). CANH=chon,mat,h,hang: chỉ chụp cảnh đó.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const sizes = (process.argv.length > 2 ? process.argv.slice(2) : ['1280x720', '1366x768', '1920x1080', '1280x600']).map((s) => s.split('x').map(Number)), dir = 'production/qa/evidence/vuot-ai-an'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda-ui' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
/** Mỗi cỡ màn hình một trang riêng, chạy cùng lúc. */
async function one([W, H]) {
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(180000);
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => { HTMLCanvasElement.prototype.requestPointerLock = async () => {}; localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })); });
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc);
// Sảnh dựng ngầm trận rồi mới vào thật: chờ tới khi vẫn là một trận suốt 2,5 giây
await p.waitForFunction(() => { const g = window.__game, t = performance.now(); if (window.__m !== g.vuc || !g.running || !g.vuc || g.vuc.frozen) { window.__m = g.vuc; window.__t = t; } return t - window.__t > 2500; }, null, { polling: 100 });
await p.evaluate(async () => {
  window.__an = await import('/src/game/vucDa/an.ts');
  setInterval(() => { const g = window.__game; g.paused = false; g.input.locked = true; if (g.vuc) for (const c of g.chars) g.vuc.slot(c).guard = g.vuc.time + 9; }, 50);
  /** Mở màn chọn sau ải `f`; `offer`: ép bốn ấn. */
  window.__pick = (f, own = [], offer) => { const g = window.__game, m = g.vuc, s = m.slot(g.player); g.vucHud.close(); g.vucHud.seenRest = ''; m.jump(f); s.took = own; m.reward(); m.setPhase('gift', 25); if (offer) s.offer = offer; };
});
/** Sân mới dựng xong, bảng đã vẽ đúng bốn ấn đang mời. */
const shown = async () => { await p.waitForFunction(() => { const g = window.__game, s = g.vuc.slot(g.player), c = [...document.querySelectorAll('.an-card h3')]; return g.vucHud.panel === 'up' && c.length === 4 && c.every((e, i) => e.textContent === window.__an.GIFTS[s.offer[i]].name); }, null, { timeout: 20000 }); await p.waitForTimeout(300); };
/** Giữ phím đủ ba khung hình để máy chậm vẫn nhận, rồi chờ bảng vẽ lại. */
const frames = () => p.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); }), press = async (k) => { await p.keyboard.down(k); await frames(); await p.keyboard.up(k); await frames(); await p.waitForTimeout(100); };
/** Chữ nào tràn khỏi thẻ, đè nhau hoặc bị cắt; bảng có lọt màn hình không. */
const measure = () => p.evaluate(() => {
  const out = [], P = document.querySelector('.vd-panel'), r = P.getBoundingClientRect(), box = (e) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
  if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push('bảng ra ngoài màn hình'); if (P.scrollHeight > P.clientHeight + 1 || P.scrollWidth > P.clientWidth + 1) out.push(`bảng phải cuộn ${P.scrollHeight}/${P.clientHeight}`);
  const cards = [...P.querySelectorAll('.an-card')]; if (cards.length !== 4) out.push(`${cards.length} thẻ`);
  for (const c of cards) {
    const q = c.getBoundingClientRect(), name = c.querySelector('h3').textContent, parts = [c.querySelector('.an').getBoundingClientRect(), ...['h3', 'small', 'p', '.how'].map((s) => box(c.querySelector(s)))];
    for (const [i, x] of parts.entries()) { if (x.left < q.left + 6 || x.right > q.right - 6 || x.bottom > q.bottom - 4) out.push(`${name}: phần ${i} tràn`); if (i && x.top < parts[i - 1].bottom - 1) out.push(`${name}: phần ${i} đè phần ${i - 1}`); }
    const k = c.querySelector(':scope > kbd').getBoundingClientRect(); if (k.right > parts[0].left && k.bottom > parts[0].top) out.push(`${name}: số đè hình`);
    const g = Object.values(window.__an.GIFTS).find((v) => v.name === name), how = c.querySelector('.how').textContent.trim(), own = window.__an.keyed(window.__game.vuc.slot(window.__game.player)).length;
    if (c.querySelector('p').textContent.replaceAll('\u00a0', ' ') !== g.effect) out.push(`${name}: sai lời`); if (how !== (g.manual ? `Bấm phím ${'EQCX'[own]}` : 'Tự chạy')) out.push(`${name}: ghi "${how}"`); if (!c.querySelector(`.an.${g.tier}`)) out.push(`${name}: sai khung`);
  }
  return out;
});
const want = (k) => !process.env.CANH || process.env.CANH.split(',').includes(k);
const TIER = [['bac', 1, 'Ấn Bạc'], ['vang', 3, 'Ấn Vàng'], ['kim', 5, 'Ấn Kim Cương']];
  const at = `${W}x${H}`, shot = (n) => p.screenshot({ path: `${dir}/ui_${n}_${at}.png` });
  if (want('chon')) for (const [tier, f, name] of TIER) {
    await p.evaluate((f) => window.__pick(f), f); await shown(); let bugs = await measure(); await shot(`chon_${tier}`);
    ok(!bugs.length && await p.evaluate((n) => document.querySelector('.vd-panel header b').textContent === `Chọn một ${n}`, name), `${at} màn chọn ${name} ${bugs}`);
    // Mọi ấn của mốc này đều phải vừa thẻ, từng bốn cái một; cuối cùng chụp bốn ấn lời dài nhất
    bugs = []; const ids = await p.evaluate((t) => Object.values(window.__an.GIFTS).filter((g) => g.tier === t).sort((a, b) => b.effect.length - a.effect.length).map((g) => g.id), tier);
    for (let i = 0; i < ids.length; i += 4) { const four = ids.slice(i, i + 4); while (four.length < 4) four.push(ids[four.length]); await p.evaluate((l) => { const m = window.__game.vuc, s = m.slot(window.__game.player); m.until = m.time + 25; s.offer = l; }, four); await p.waitForTimeout(90); bugs.push(...await measure()); }
    await p.evaluate((l) => { window.__game.vuc.slot(window.__game.player).offer = l; }, ids.slice(0, 4)); await p.waitForTimeout(150); await shot(`dai_nhat_${tier}`); ok(!bugs.length, `${at} cả ${ids.length} ${name} vừa thẻ ${[...new Set(bugs)]}`);
  }
  // Đồng đội lấy mất ấn ở ô 2: đổi ngay, bảng báo
  if (want('mat')) {
  await p.evaluate(() => window.__pick(1)); await shown();
  const lost = await p.evaluate(async () => { const g = window.__game, m = g.vuc, s = m.slot(g.player), mate = g.chars.find((c) => c !== g.player), was = s.offer.slice(), o = m.slot(mate); o.offer = [was[1], ...window.__an.GIFT_IDS.filter((id) => window.__an.GIFTS[id].tier === 'bac' && !was.includes(id)).slice(0, 3)]; const done = m.choose(mate, 0); for (let i = 0; i < 40 && !document.querySelector('.an-card.new'); i++) await new Promise((r) => setTimeout(r, 50)); return { done, same: s.offer.filter((id, i) => id === was[i]).length, gone: !s.offer.includes(was[1]), badge: [...document.querySelectorAll('.an-card')].findIndex((e) => e.classList.contains('new')), text: document.querySelector('.vd-panel footer span').textContent }; });
  await p.waitForTimeout(900); await shot('bi_lay_mat'); const lb = await measure(); ok(lost.done && lost.same === 3 && lost.gone && lost.badge === 1 && /đã lấy .*ô 2 đổi/.test(lost.text) && !lb.length, `${at} đồng đội lấy mất: ${JSON.stringify(lost)} ${lb}`);
  // Chốt rồi mở lại bảng: thẻ đã chọn sáng, thẻ khác mờ
  // E ở bảng ấn không nhảy sang kho súng (thẻ ghi "Bấm phím E" là phím trong trận); nút Đổi súng vẫn bấm chuột được, E ở kho súng thì về lại bảng ấn
  const panel = () => p.evaluate(() => window.__game.vucHud.panel); await press('KeyE'); const e1 = await panel(); await p.evaluate(() => document.querySelector('.vd-panel [data-go]').click()); await frames(); const e2 = await panel(); await press('KeyE'); const e3 = await panel(); ok(e1 === 'up' && e2 === 'shop' && e3 === 'up', `${at} E ở bảng ấn: ${e1}; nút Đổi súng: ${e2}; E ở kho súng: ${e3}`);
  // Một đồng đội chưa chọn là người thật, nên phải chờ người đó
  await p.evaluate(() => { const g = window.__game; g.chars.find((c) => c !== g.player && g.vuc.slot(c).pick < 0).human = true; }); await press('Digit3'); ok(await p.waitForFunction(() => !window.__game.vucHud.panel && /^Đã chọn /.test(document.querySelector('.vd-top .obj').textContent), null, { timeout: 3000 }).then(() => true, () => false), `${at} bấm 3 thì chốt và đóng bảng`);
  await p.evaluate(() => { const g = window.__game; g.vucHud.open('up', g.vuc, g.player); }); await p.waitForTimeout(300); await shot('da_chot'); ok(await p.evaluate(() => window.__game.vuc.phase === 'gift' && !document.querySelector('.vd-panel').classList.contains('hidden') && getComputedStyle(document.querySelector('.an-card.on')).opacity === '1' && getComputedStyle(document.querySelector('.an-card.on')).borderTopColor === 'rgba(0, 0, 0, 0)' && document.querySelectorAll('.an-card:disabled').length === 4 && /^Bạn đã chọn /.test(document.querySelector('.vd-panel header b').textContent)), `${at} đã chốt: thẻ chọn sáng, không bấm được nữa`);
  await p.evaluate(() => { window.__game.chars.forEach((c) => { c.human = c === window.__game.player; }); });
  // Đủ 4 kỹ năng: cả bốn ấn mời đều tự chạy
  await p.evaluate(() => window.__pick(7, ['med_beacon', 'fog_bomb', 'hunter', 'bull_horn'])); await shown(); await shot('du_4_ky_nang'); const four = await measure(); ok(!four.length && await p.evaluate(() => [...document.querySelectorAll('.an-card .how')].every((e) => e.textContent === 'Tự chạy') && /4\/4/.test(document.querySelector('.vd-panel footer').textContent)), `${at} đủ 4: chỉ mời ấn tự chạy ${four}`);
  }
  // Bảng ấn của đội (phím ~) với 11 ấn lời dài
  if (want('h')) {
  await p.evaluate(() => { const g = window.__game, m = g.vuc, A = window.__an, long = (t, key, n) => Object.values(A.GIFTS).filter((v) => v.tier === t && v.manual === key).sort((a, b) => b.effect.length - a.effect.length).slice(0, n).map((v) => v.id); g.vucHud.close(); m.jump(12); m.startWave(0); m.slot(g.player).took = [...long('bac', true, 2), ...long('vang', true, 1), ...long('kim', true, 1), ...long('bac', false, 4), ...long('vang', false, 2), 'twin_seal']; });
  await p.waitForTimeout(500); await press('Backquote'); await shot('bang_h_11'); const h = await p.evaluate(() => { const e = document.querySelector('.vd-panel'), r = e.getBoundingClientRect(), out = []; if (e.scrollHeight > e.clientHeight + 1) out.push(`cắt ${e.scrollHeight - e.clientHeight}px`); if (r.top < 0 || r.bottom > innerHeight) out.push('ra ngoài màn hình'); const n = e.querySelectorAll('.ts-row.me [data-seal]').length; if (n !== 11) out.push(`${n} ấn`); return out; }); ok(!h.length, `${at} bảng ấn đủ 11 ấn ${h}`); await press('KeyH');
  }
  // Song Ấn: hai lần trữ; dùng một lần còn ×1, dùng hết thì đếm giây
  await p.evaluate(() => { const g = window.__game, m = g.vuc, s = m.slot(g.player); m.jump(6); m.startWave(0); s.took = ['bull_horn', 'med_beacon', 'whirlwind', 'gong', 'twin_seal']; s.g = {}; }); await p.waitForTimeout(500);
  const skill = () => p.evaluate(() => [...document.querySelectorAll('.vd-skills > div')].map((e) => `${e.className}|${e.querySelector('em')?.textContent ?? e.querySelector('i b')?.textContent ?? ''}`)); const s0 = await skill(); await press('KeyE'); await press('KeyQ'); await press('KeyQ'); const s1 = await skill(); await shot('hang_ky_nang');
  ok(s0.every((v) => v.endsWith('×2')) && s1[0].endsWith('×1') && /^(on|cool)\|\d+$/.test(s1[1]) && s1[2].endsWith('×2'), `${at} Song Ấn ${s0} → ${s1}`);
  // Dòng túi cứu thương / số ấn / H: ô giữa đúng giữa màn hình, hai ô bên cách đều, không ô nào đè nhau
  const bag = await p.evaluate(() => [...document.querySelectorAll('.vd-bag > span')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.right]; })), mid = bag.map(([l, r]) => (l + r) / 2 - W / 2); ok(bag.length === 3 && Math.abs(mid[1]) < 1 && Math.abs(mid[0] + mid[2]) < 1 && bag[0][1] < bag[1][0] && bag[1][1] < bag[2][0], `${at} dòng túi cứu thương cân giữa ${mid.map((v) => v.toFixed(1))}`);
  const hit = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), a = [...document.querySelectorAll('.vd-skills > div')], out = []; for (const e of a) { const n = e.querySelector('span'); if (n.scrollWidth > n.clientWidth) out.push('tên bị cắt ' + n.textContent); const k = r(e.querySelector('kbd')), s = r(e.querySelector('.an')); if (k.right > s.left && k.bottom > s.top) out.push('phím đè hình'); if (r(e).bottom > innerHeight) out.push('ra ngoài'); } return out; }); ok(!hit.length, `${at} hàng kỹ năng ${hit}`);
  await p.screenshot({ path: `${dir}/ui_hang_ky_nang_gan_${at}.png`, clip: { x: W / 2 - 330, y: H - 190, width: 660, height: 190 } });
const loops = await p.evaluate(() => { const out = []; for (const s of document.styleSheets) try { for (const r of s.cssRules) if (/\.an|vd-/.test(r.selectorText ?? '') && r.style?.animationIterationCount === 'infinite') out.push(r.selectorText); } catch { /* bảng kiểu ngoài */ } return out; }); ok(!loops.length, `${at} không hiệu ứng lặp mãi ${loops}`); await p.close();
}
await Promise.all(sizes.map(one));
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
